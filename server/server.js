import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { connectDatabase, getDatabaseStatus } from './config/db.js';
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

export const createApp = () => {
  const app = express();
  app.disable('x-powered-by');

  const trustProxy = parseTrustProxySetting(process.env.TRUST_PROXY);
  app.set('trust proxy', trustProxy);

  app.use(securityHeaders);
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

const app = createApp();

const isExecutedDirectly = () => {
  if (!process.argv[1]) return false;
  const currentFile = path.resolve(fileURLToPath(import.meta.url));
  const invokedFile = path.resolve(process.argv[1]);
  return currentFile === invokedFile;
};

if (isExecutedDirectly()) {
  const { port } = validateEnvironment();
  connectDatabase().finally(() => {
    app.listen(port, () => {
      console.log(`[Server] TravelMap India API running on port ${port}`);
    });
  });
}

export default app;
