import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let lastConnectionError = null;

export const isDatabaseConnected = () => mongoose.connection.readyState === 1;

export const getDatabaseStatus = () => {
  const configured = Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
  const readyState = mongoose.connection.readyState;

  return {
    configured,
    connected: readyState === 1,
    state: READY_STATE_LABELS[readyState] || 'unknown',
    ...(lastConnectionError ? { lastError: lastConnectionError } : {}),
  };
};

export const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '';

  if (!mongoUri) {
    lastConnectionError = 'MONGODB_URI is not configured in environment variables.';
    console.warn('[DB] MONGODB_URI is not set. Starting server without MongoDB connection.');
    return false;
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    lastConnectionError = null;
    console.log(`[DB] MongoDB connected (${mongoose.connection.name || 'default'})`);
    return true;
  } catch (error) {
    lastConnectionError = 'Unable to connect to MongoDB. Verify MONGODB_URI and database availability.';
    console.error('[DB] MongoDB connection failed:', error.message);
    return false;
  }
};
