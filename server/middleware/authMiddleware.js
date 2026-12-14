import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { AppError } from '../utils/appError.js';
import { isTokenRevoked } from '../services/tokenRevocationService.js';

export const AUTH_COOKIE_NAME = 'travelmap_token';
export const CSRF_COOKIE_NAME = 'travelmap_csrf';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const getJwtConfig = () => {
  const secret = process.env.JWT_SECRET ? process.env.JWT_SECRET.trim() : '';
  if (!secret) {
    throw new AppError(
      'Server authentication is not configured. Set JWT_SECRET in environment variables.',
      500,
      'AUTH_NOT_CONFIGURED'
    );
  }

  const expiresIn =
    process.env.JWT_EXPIRES_IN && process.env.JWT_EXPIRES_IN.trim()
      ? process.env.JWT_EXPIRES_IN.trim()
      : '7d';

  return { secret, expiresIn };
};

export const extractTokenFromRequest = (req) => {
  const authHeader = req.get('authorization') || req.headers?.authorization || '';
  if (typeof authHeader === 'string' && authHeader.trim()) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match || !match[1].trim()) {
      return { token: null, source: 'bearer', malformedHeader: true };
    }
    return { token: match[1].trim(), source: 'bearer', malformedHeader: false };
  }

  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return { token: cookieToken.trim(), source: 'cookie', malformedHeader: false };
  }

  return { token: null, source: null, malformedHeader: false };
};

export const verifyJwtAndRevocation = async (token) => {
  const { secret } = getJwtConfig();
  const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });

  if (!decoded || typeof decoded !== 'object' || !decoded.sub || !mongoose.Types.ObjectId.isValid(decoded.sub)) {
    throw new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN');
  }

  if (decoded.jti && (await isTokenRevoked(decoded.jti))) {
    throw new AppError('Session has been logged out. Please log in again.', 401, 'TOKEN_REVOKED');
  }

  return decoded;
};

export const tokensMatchTimingSafe = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

export const requireAuth = async (req, _res, next) => {
  try {
    const { token, source, malformedHeader } = extractTokenFromRequest(req);

    if (malformedHeader) {
      next(new AppError('Invalid Authorization header format. Use Bearer <token>.', 401, 'INVALID_TOKEN'));
      return;
    }

    if (!token) {
      next(new AppError('Authentication required. Please log in.', 401, 'AUTH_REQUIRED'));
      return;
    }

    const decoded = await verifyJwtAndRevocation(token);

    req.userId = String(decoded.sub);
    const decodedName =
      typeof decoded.fullName === 'string'
        ? decoded.fullName
        : typeof decoded.name === 'string'
          ? decoded.name
          : '';
    req.user = {
      id: String(decoded.sub),
      email: typeof decoded.email === 'string' ? decoded.email : '',
      fullName: decodedName,
      name: decodedName,
    };
    req.authSource = source;
    req.authJti = typeof decoded.jti === 'string' ? decoded.jti : null;
    req.authExp = typeof decoded.exp === 'number' ? decoded.exp : null;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    if (error && error.name === 'TokenExpiredError') {
      next(new AppError('Authentication token has expired. Please log in again.', 401, 'TOKEN_EXPIRED'));
      return;
    }

    next(new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN'));
  }
};

export const verifyCsrfForCookieAuth = (req, _res, next) => {
  if (!MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }

  // Bearer token auth is not sent automatically by browsers, so CSRF check applies to cookie auth
  if (req.authSource !== 'cookie') {
    next();
    return;
  }

  const cookieCsrf = req.cookies?.[CSRF_COOKIE_NAME];
  const headerCsrf = req.get('x-csrf-token');

  if (!tokensMatchTimingSafe(cookieCsrf, headerCsrf)) {
    next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_TOKEN_INVALID'));
    return;
  }

  next();
};
