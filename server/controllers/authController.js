import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isDatabaseConnected } from '../config/db.js';
import { parseCookieSameSite } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { revokeToken } from '../services/tokenRevocationService.js';
import {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  getJwtConfig,
  tokensMatchTimingSafe,
  verifyJwtAndRevocation,
} from '../middleware/authMiddleware.js';

const DEFAULT_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const ensureDatabaseReady = () => {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'Database is not connected. Configure MONGODB_URI to use authentication APIs.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
};

const parseDurationToMs = (expiresIn) => {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
    return expiresIn * 1000;
  }
  if (typeof expiresIn !== 'string') {
    return DEFAULT_COOKIE_MAX_AGE_MS;
  }

  const match = /^(\d+)([smhd])$/i.exec(expiresIn.trim());
  if (!match) {
    return DEFAULT_COOKIE_MAX_AGE_MS;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] || 1000);
};

export const getCookieOptions = ({ httpOnly, maxAge }) => {
  const isProd = process.env.NODE_ENV === 'production';
  const sameSite = parseCookieSameSite(process.env.COOKIE_SAME_SITE);
  const secure = isProd || sameSite === 'none';

  return {
    httpOnly,
    secure,
    sameSite,
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
};

const issueAuthSession = (res, user) => {
  const { secret, expiresIn } = getJwtConfig();
  const safeUser = user.toSafeObject();
  const jti = crypto.randomUUID();

  const token = jwt.sign(
    {
      sub: safeUser.id,
      email: safeUser.email,
      fullName: safeUser.fullName,
      name: safeUser.name,
      jti,
    },
    secret,
    { expiresIn, algorithm: 'HS256' }
  );

  const csrfToken = crypto.randomBytes(32).toString('hex');
  const maxAge = parseDurationToMs(expiresIn);

  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions({ httpOnly: true, maxAge }));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions({ httpOnly: false, maxAge }));

  // Keep raw JWT in HttpOnly cookie only (never expose token in JSON responses)
  return { user: safeUser, csrfToken };
};

export const register = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const { fullName, email, password, profileImage } = req.validatedRegister;

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      throw new AppError(
        'Unable to complete registration with this email address. Please sign in or use a different email.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const createdUser = await User.create({
      fullName,
      email,
      password,
      ...(profileImage ? { profileImage } : {}),
    });

    const session = issueAuthSession(res, createdUser);

    res.status(201).json({
      ok: true,
      data: session,
    });
  } catch (error) {
    if (error && error.code === 11000) {
      next(
        new AppError(
          'Unable to complete registration with this email address. Please sign in or use a different email.',
          409,
          'EMAIL_ALREADY_EXISTS'
        )
      );
      return;
    }
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const { email, password } = req.validatedLogin;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const session = issueAuthSession(res, user);

    res.status(200).json({
      ok: true,
      data: session,
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const user = await User.findById(req.userId);
    if (!user) {
      throw new AppError('Authenticated user account not found.', 401, 'USER_NOT_FOUND');
    }

    let csrfToken = req.cookies?.[CSRF_COOKIE_NAME];
    if (!csrfToken || typeof csrfToken !== 'string') {
      csrfToken = crypto.randomBytes(32).toString('hex');
      const { expiresIn } = getJwtConfig();
      res.cookie(
        CSRF_COOKIE_NAME,
        csrfToken,
        getCookieOptions({ httpOnly: false, maxAge: parseDurationToMs(expiresIn) })
      );
    }

    res.status(200).json({
      ok: true,
      data: {
        user: user.toSafeObject(),
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const authHeader = req.get('authorization') || req.headers?.authorization || '';
    const bearerMatch = typeof authHeader === 'string' ? /^Bearer\s+(.+)$/i.exec(authHeader.trim()) : null;
    const bearerToken = bearerMatch && bearerMatch[1] ? bearerMatch[1].trim() : '';

    let verifiedBearerPayload = null;
    if (bearerToken) {
      try {
        verifiedBearerPayload = await verifyJwtAndRevocation(bearerToken);
      } catch {
        verifiedBearerPayload = null;
      }
    }

    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    const hasAuthCookie = typeof cookieToken === 'string' && Boolean(cookieToken.trim());

    // Prevent CSRF bypass via forged/invalid Authorization headers when an auth cookie is present
    if (hasAuthCookie && !verifiedBearerPayload) {
      const cookieCsrf = req.cookies?.[CSRF_COOKIE_NAME];
      const headerCsrf = req.get('x-csrf-token');
      if (!tokensMatchTimingSafe(cookieCsrf, headerCsrf)) {
        next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_TOKEN_INVALID'));
        return;
      }
    }

    const tokenToRevoke = verifiedBearerPayload
      ? bearerToken
      : hasAuthCookie
        ? cookieToken.trim()
        : '';

    if (tokenToRevoke) {
      try {
        const { secret } = getJwtConfig();
        const decoded = jwt.verify(tokenToRevoke, secret, { algorithms: ['HS256'] });
        if (decoded && typeof decoded === 'object' && decoded.jti) {
          await revokeToken({
            jti: decoded.jti,
            userId: decoded.sub,
            exp: decoded.exp,
          });
        }
      } catch {
        // Ignore already-invalid/expired tokens during cookie cleanup
      }
    }

    res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions({ httpOnly: true }));
    res.clearCookie(CSRF_COOKIE_NAME, getCookieOptions({ httpOnly: false }));

    res.status(200).json({
      ok: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    next(error);
  }
};
