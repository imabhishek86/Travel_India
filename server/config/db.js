import mongoose from 'mongoose';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let lastConnectionError = null;
let listenersRegistered = false;
let shuttingDown = false;

export const isDatabaseConnected = () => mongoose.connection.readyState === 1;

export const registerDatabaseListeners = () => {
  if (listenersRegistered) {
    return false;
  }
  listenersRegistered = true;

  mongoose.connection.on('reconnected', () => {
    lastConnectionError = null;
    console.info('[DB] MongoDB reconnected.');
  });

  mongoose.connection.on('disconnected', () => {
    if (!shuttingDown) {
      lastConnectionError = 'MongoDB connection was interrupted. Attempting to reconnect.';
      console.warn('[DB] MongoDB disconnected.');
    }
  });

  mongoose.connection.on('error', (error) => {
    lastConnectionError = 'Unable to maintain MongoDB connection.';
    console.error('[DB] MongoDB runtime error:', error && error.message ? error.message : 'Unknown error');
  });

  return true;
};

export const closeDatabase = async () => {
  shuttingDown = true;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close(false);
  }
};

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
  shuttingDown = false;
  registerDatabaseListeners();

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
