const PLACEHOLDER_SECRETS = new Set([
  'replace_with_a_long_random_secret_at_least_32_chars',
  'your_jwt_secret',
  'changeme',
  'secret',
]);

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
  };
};
