import mongoose from 'mongoose';
import RevokedToken from '../models/RevokedToken.js';
import { isDatabaseConnected } from '../config/db.js';

const inMemoryRevokedJtis = new Map();

const pruneExpiredInMemory = () => {
  const now = Date.now();
  for (const [jti, expiresAtMs] of inMemoryRevokedJtis.entries()) {
    if (expiresAtMs <= now) {
      inMemoryRevokedJtis.delete(jti);
    }
  }
};

export const revokeToken = async ({ jti, userId, exp }) => {
  if (typeof jti !== 'string' || !jti.trim()) {
    return;
  }

  const normalizedJti = jti.trim();
  const expiresAtMs =
    typeof exp === 'number' && Number.isFinite(exp) && exp > 0
      ? exp * 1000
      : Date.now() + 7 * 24 * 60 * 60 * 1000;

  inMemoryRevokedJtis.set(normalizedJti, expiresAtMs);
  if (inMemoryRevokedJtis.size > 5000) {
    pruneExpiredInMemory();
  }

  if (isDatabaseConnected() && mongoose.Types.ObjectId.isValid(String(userId || ''))) {
    await RevokedToken.updateOne(
      { jti: normalizedJti },
      {
        $setOnInsert: {
          jti: normalizedJti,
          userId,
          expiresAt: new Date(expiresAtMs),
        },
      },
      { upsert: true }
    );
  }
};

export const isTokenRevoked = async (jti) => {
  if (typeof jti !== 'string' || !jti.trim()) {
    return false;
  }

  const normalizedJti = jti.trim();
  const cachedExp = inMemoryRevokedJtis.get(normalizedJti);
  if (cachedExp !== undefined) {
    if (cachedExp > Date.now()) {
      return true;
    }
    inMemoryRevokedJtis.delete(normalizedJti);
  }

  if (!isDatabaseConnected()) {
    return false;
  }

  const exists = await RevokedToken.exists({ jti: normalizedJti });
  if (exists) {
    inMemoryRevokedJtis.set(normalizedJti, Date.now() + 60 * 60 * 1000);
    return true;
  }

  return false;
};
