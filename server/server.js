import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { gzip as gzipCallback } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { connectDatabase, closeDatabase, getDatabaseStatus } from './config/db.js';
import { validateEnvironment, parseTrustProxySetting } from './config/env.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { getAIServiceStatus } from './services/aiService.js';
import { getCloudinaryStatus } from './config/cloudinary.js';
import authRoutes from './routes/authRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import memoryRoutes from './routes/memoryRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { AppError } from './utils/appError.js';

const parseAllowedOrigins = () => {
  const raw = process.env.FRONTEND_URL || 'http://localhost:5173,http://127.0.0.1:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const GZIP_MIN_BYTES = 1024;
const COMPRESSIBLE_CONTENT_TYPE_PATTERN =
  /^(?:application\/(?:json|javascript|xml|xhtml\+xml)|text\/|image\/svg\+xml)/i;

const acceptsGzipEncoding = (acceptEncodingHeader = '') => {
  if (typeof acceptEncodingHeader !== 'string' || !acceptEncodingHeader.trim()) {
    return false;
  }
  const tokens = acceptEncodingHeader.split(',');
  for (const rawToken of tokens) {
    const [encoding, ...params] = rawToken.trim().toLowerCase().split(';');
    if (encoding !== 'gzip' && encoding !== '*') continue;
    const qParam = params.find((p) => p.trim().startsWith('q='));
    if (!qParam) {
      return encoding === 'gzip';
    }
    const qValue = Number.parseFloat(qParam.split('=')[1]);
    if (Number.isFinite(qValue) && qValue > 0 && encoding === 'gzip') {
      return true;
    }
  }
  return false;
};

export const gzipResponseMiddleware = (req, res, next) => {
  if (req.method === 'HEAD' || !acceptsGzipEncoding(req.headers['accept-encoding'])) {
    next();
    return;
  }

  const originalSend = res.send.bind(res);

  res.send = (body) => {
    if (res.headersSent || res.writableEnded) {
      return originalSend(body);
    }

    const status = res.statusCode;
    if (status === 204 || status === 304 || (status >= 100 && status < 200)) {
      return originalSend(body);
    }

    if (res.getHeader('Content-Encoding')) {
      return originalSend(body);
    }

    const cacheControl = String(res.getHeader('Cache-Control') || '');
    if (/\bno-transform\b/i.test(cacheControl)) {
      return originalSend(body);
    }

    // Defer object serialization to Express res.json so we compress once at the string stage
    if (typeof body !== 'string' && !Buffer.isBuffer(body)) {
      return originalSend(body);
    }

    const rawBuffer = Buffer.isBuffer(body) ? body : Buffer.from(body, 'utf8');
    if (rawBuffer.length < GZIP_MIN_BYTES) {
      return originalSend(body);
    }

    const existingContentType = res.getHeader('Content-Type');
    if (
      existingContentType &&
      !COMPRESSIBLE_CONTENT_TYPE_PATTERN.test(String(existingContentType).trim())
    ) {
      return originalSend(body);
    }

    if (!existingContentType && Buffer.isBuffer(body)) {
      return originalSend(body);
    }

    if (!existingContentType && typeof body === 'string') {
      res.type('html');
    }

    res.vary('Accept-Encoding');

    gzipCallback(rawBuffer, (err, compressed) => {
      if (res.writableEnded || res.destroyed || res.headersSent) {
        return;
      }
      if (err || !compressed || compressed.length >= rawBuffer.length) {
        originalSend(body);
        return;
      }

      res.setHeader('Content-Encoding', 'gzip');
      res.removeHeader('Content-Length');
      originalSend(compressed);
    });

    return res;
  };

  next();
};

export const createApp = () => {
  const app = express();
  app.disable('x-powered-by');

  const trustProxy = parseTrustProxySetting(process.env.TRUST_PROXY);
  app.set('trust proxy', trustProxy);

  app.use(securityHeaders);
  app.use(gzipResponseMiddleware);
  const allowedOrigins = parseAllowedOrigins();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError('Origin not allowed by CORS.', 403, 'CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      ok: true,
      service: 'travelmap-india-server',
      timestamp: new Date().toISOString(),
      database: getDatabaseStatus(),
      ai: getAIServiceStatus(),
      storage: getCloudinaryStatus(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/memories', memoryRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export const createGracefulShutdown = ({
  httpServer,
  closeDb = closeDatabase,
  graceTimeoutMs = 10000,
  onExit = (code) => process.exit(code),
} = {}) => {
  let shutdownPromise = null;

  return (reason = 'SIGNAL', exitCode = 0) => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    console.info(`[Server] Initiating graceful shutdown (${reason})...`);

    shutdownPromise = new Promise((resolve) => {
      const forceTimer = setTimeout(() => {
        console.warn('[Server] Graceful shutdown timed out; forcing exit.');
        onExit(exitCode || 1);
        resolve();
      }, graceTimeoutMs);

      const finalize = async () => {
        try {
          await closeDb();
        } catch (dbErr) {
          console.error('[Server] Error closing MongoDB connection:', dbErr?.message || dbErr);
        } finally {
          clearTimeout(forceTimer);
          onExit(exitCode);
          resolve();
        }
      };

      if (httpServer && typeof httpServer.close === 'function') {
        httpServer.close(() => {
          finalize();
        });
      } else {
        finalize();
      }
    });

    return shutdownPromise;
  };
};

const app = createApp();

const isExecutedDirectly = () => {
  if (!process.argv[1]) return false;
  const currentFile = path.resolve(fileURLToPath(import.meta.url));
  const invokedFile = path.resolve(process.argv[1]);
  return currentFile === invokedFile;
};

if (isExecutedDirectly()) {
  const { port } = validateEnvironment();
  let shutdownHandler = null;

  process.on('unhandledRejection', (reason) => {
    console.error(
      '[Process Error] Unhandled rejection:',
      reason && reason.message ? reason.message : 'Unknown error'
    );
    if (shutdownHandler) {
      shutdownHandler('UNHANDLED_REJECTION', 1);
    } else {
      process.exit(1);
    }
  });

  process.on('uncaughtException', (error) => {
    console.error(
      '[Process Error] Uncaught exception:',
      error && error.message ? error.message : 'Unknown error'
    );
    if (shutdownHandler) {
      shutdownHandler('UNCAUGHT_EXCEPTION', 1);
    } else {
      process.exit(1);
    }
  });

  connectDatabase().finally(() => {
    const httpServer = app.listen(port, () => {
      console.log(`[Server] TravelMap India API running on port ${port}`);
    });
    shutdownHandler = createGracefulShutdown({ httpServer });

    process.on('SIGINT', () => shutdownHandler('SIGINT', 0));
    process.on('SIGTERM', () => shutdownHandler('SIGTERM', 0));
  });
}

export default app;
