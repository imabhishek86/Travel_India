import { AppError } from '../utils/appError.js';

export const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

export const errorHandler = (err, _req, res, _next) => {
  if (err && err.type === 'entity.too.large') {
    res.status(413).json({
      ok: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the maximum allowed size.',
      },
    });
    return;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    res.status(400).json({
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      },
    });
    return;
  }

  if (err && err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((item) => item.message);
    res.status(400).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid data provided.',
        details,
      },
    });
    return;
  }

  if (err && err.name === 'CastError') {
    res.status(400).json({
      ok: false,
      error: {
        code: 'INVALID_ID',
        message: 'Invalid identifier format.',
      },
    });
    return;
  }

  if (err && (err.code === 11000 || err.code === 11001)) {
    res.status(409).json({
      ok: false,
      error: {
        code: 'DUPLICATE_RECORD',
        message: 'A matching record already exists.',
      },
    });
    return;
  }

  const dbUnavailableNames = new Set([
    'MongoNetworkError',
    'MongoNetworkTimeoutError',
    'MongoServerSelectionError',
    'MongooseServerSelectionError',
    'MongoNotConnectedError',
  ]);
  const isDbConnectionError = Boolean(
    err &&
      (dbUnavailableNames.has(err.name) ||
        (err.name === 'MongooseError' && /timed out|disconnected/i.test(err.message || '')))
  );
  if (isDbConnectionError) {
    console.error('[Server Error] Database connectivity issue:', err.name);
    res.status(503).json({
      ok: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database service is temporarily unavailable. Please try again shortly.',
      },
    });
    return;
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const code = err instanceof AppError ? err.code : 'INTERNAL_ERROR';
  const message =
    err instanceof AppError
      ? err.message
      : 'An unexpected server error occurred.';

  if (statusCode >= 500) {
    console.error('[Server Error]', err && err.message ? err.message : err);
  }

  res.status(statusCode).json({
    ok: false,
    error: {
      code,
      message,
      ...(err instanceof AppError && err.details ? { details: err.details } : {}),
    },
  });
};
