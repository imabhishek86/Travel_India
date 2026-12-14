const ALLOWED_SAME_SITE = new Set(['lax', 'strict', 'none']);

const PLACEHOLDER_SECRETS = new Set([
  'replace_with_a_long_random_secret_at_least_32_chars',
  'your_jwt_secret',
  'changeme',
  'secret',
]);

export const parseTrustProxySetting = (rawValue) => {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return false;
  }

  const normalized = String(rawValue).trim().toLowerCase();
  if (normalized === 'false' || normalized === '0' || normalized === 'off') {
    return false;
  }
  if (normalized === 'loopback') {
    return 'loopback';
  }
  if (/^\d+$/.test(normalized)) {
    const hops = Number(normalized);
    if (hops >= 1 && hops <= 10) {
      return hops;
    }
  }

  throw new Error(
    'TRUST_PROXY must be false, 0, loopback, or an integer hop count between 1 and 10 (never blindly true).'
  );
};

export const parseCookieSameSite = (rawValue) => {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return 'lax';
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (!ALLOWED_SAME_SITE.has(normalized)) {
    throw new Error('COOKIE_SAME_SITE must be one of: lax, strict, or none.');
  }
  return normalized;
};

export const validateEnvironment = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const mongoUri = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '';
  const jwtSecret = process.env.JWT_SECRET ? process.env.JWT_SECRET.trim() : '';
  const frontendUrl = process.env.FRONTEND_URL ? process.env.FRONTEND_URL.trim() : '';
  const jwtExpiresIn = process.env.JWT_EXPIRES_IN ? process.env.JWT_EXPIRES_IN.trim() : '7d';

  const errors = [];

  if (!mongoUri) {
    errors.push('MONGODB_URI is required.');
  }

  if (!jwtSecret) {
    errors.push('JWT_SECRET is required.');
  } else if (PLACEHOLDER_SECRETS.has(jwtSecret) || jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be a strong secret of at least 32 characters and not a placeholder.');
  }

  if (isProduction && !frontendUrl) {
    errors.push('FRONTEND_URL is required in production for CORS allowlisting.');
  }

  let cookieSameSite = 'lax';
  try {
    cookieSameSite = parseCookieSameSite(process.env.COOKIE_SAME_SITE);
  } catch (err) {
    errors.push(err.message);
  }

  if (isProduction && cookieSameSite === 'none') {
    const origins = frontendUrl
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    const hasNonHttpsOrigin = origins.some((origin) => !origin.startsWith('https://'));
    if (origins.length === 0 || hasNonHttpsOrigin) {
      errors.push('When COOKIE_SAME_SITE=none in production, all FRONTEND_URL origins must use https://.');
    }
  }

  let trustProxy = false;
  try {
    trustProxy = parseTrustProxySetting(process.env.TRUST_PROXY);
  } catch (err) {
    errors.push(err.message);
  }

  if (isProduction && errors.length > 0) {
    throw new Error(`[Env Validation Failed] ${errors.join(' ')}`);
  }

  if (errors.length > 0) {
    console.warn(`[Env] Development configuration notice: ${errors.join(' ')}`);
  }

  return {
    port: Number(process.env.PORT) || 5000,
    mongoUri,
    jwtExpiresIn,
    frontendUrl,
    cookieSameSite,
    trustProxy,
  };
};
