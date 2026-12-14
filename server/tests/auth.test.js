import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

const MONGOD_PATH = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const TEST_DB_PORT = 27029;
const TEST_SECRET = crypto.randomBytes(48).toString('hex');

process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '7d';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/travelmap_auth_test`;
process.env.FRONTEND_URL = 'http://localhost:5173';

const { default: app } = await import('../server.js');
const { connectDatabase } = await import('../config/db.js');
const { validateEnvironment } = await import('../config/env.js');
const { default: User } = await import('../models/User.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let mongodProc = null;
let dbTempDir = '';
let server = null;
let baseUrl = '';

const waitForMongoReady = async (uri, timeoutMs = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    process.env.MONGODB_URI = uri;
    const connected = await connectDatabase();
    if (connected) return;
    await sleep(300);
  }
  throw new Error('Timed out waiting for ephemeral mongod');
};

describe('TravelMap India Backend Authentication (Step 11.8)', () => {
  before(async () => {
    dbTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmi-auth-test-'));
    mongodProc = spawn(
      MONGOD_PATH,
      ['--dbpath', dbTempDir, '--port', String(TEST_DB_PORT), '--bind_ip', '127.0.0.1', '--quiet'],
      { stdio: 'ignore' }
    );

    await waitForMongoReady(process.env.MONGODB_URI);
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongodProc) {
      mongodProc.kill('SIGTERM');
      await sleep(300);
    }
    if (dbTempDir) {
      fs.rmSync(dbTempDir, { recursive: true, force: true });
    }
  });

  let registeredToken = '';
  let registeredUserId = '';
  let registeredCookies = [];

  it('validates production environment variables strictly', () => {
    const prevEnv = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'replace_with_a_long_random_secret_at_least_32_chars';
      assert.throws(() => validateEnvironment(), /JWT_SECRET/);

      process.env.JWT_SECRET = TEST_SECRET;
      process.env.MONGODB_URI = '';
      assert.throws(() => validateEnvironment(), /MONGODB_URI/);

      process.env.MONGODB_URI = prevEnv.MONGODB_URI;
      process.env.FRONTEND_URL = 'http://localhost:5173';
      const cfg = validateEnvironment();
      assert.equal(cfg.mongoUri, prevEnv.MONGODB_URI);
    } finally {
      process.env = prevEnv;
    }
  });

  it('rejects weak passwords, mismatched confirmPassword, and invalid emails on register', async () => {
    const weakRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Aarav',
        email: 'bad-email',
        password: '123',
        confirmPassword: '456',
      }),
    });
    assert.equal(weakRes.status, 400);
    const weakJson = await weakRes.json();
    assert.equal(weakJson.ok, false);
    assert.equal(weakJson.error.code, 'VALIDATION_ERROR');
    assert.ok(weakJson.error.details.length >= 3);
  });

  it('registers a user, hashes password with bcrypt, and returns safe user + JWT', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: '  Aarav Sharma  ',
        email: '  Aarav.Test@Example.COM  ',
        password: 'StrongPassword123',
        confirmPassword: 'StrongPassword123',
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.data.user.fullName, 'Aarav Sharma');
    assert.equal(body.data.user.email, 'aarav.test@example.com');
    assert.equal(body.data.user.password, undefined);
    // Raw JWT must NOT be returned in JSON when HttpOnly cookies are used
    assert.equal(body.data.token, undefined);
    assert.ok(body.data.csrfToken);

    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const authCookie = setCookies.find((c) => c.startsWith('travelmap_token='));
    assert.ok(authCookie && /HttpOnly/i.test(authCookie));
    assert.ok(setCookies.some((c) => c.startsWith('travelmap_csrf=')));

    // Verify stored MongoDB record has bcrypt hash (not plaintext)
    const dbUser = await User.findOne({ email: 'aarav.test@example.com' }).select('+password').lean();
    assert.ok(dbUser);
    assert.equal(dbUser.fullName, 'Aarav Sharma');
    assert.notEqual(dbUser.password, 'StrongPassword123');
    assert.ok(dbUser.password.startsWith('$2'));

    const tokenMatch = /^travelmap_token=([^;]+)/.exec(authCookie || '');
    registeredToken = tokenMatch ? decodeURIComponent(tokenMatch[1]) : '';
    assert.ok(registeredToken);
    registeredUserId = body.data.user.id;
    registeredCookies = setCookies;
  });

  it('rejects duplicate email registration (case-insensitive)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Duplicate User',
        email: 'aarav.test@example.com',
        password: 'StrongPassword123',
        confirmPassword: 'StrongPassword123',
      }),
    });
    assert.equal(res.status, 409);
    const body = await res.json();
    assert.equal(body.error.code, 'EMAIL_ALREADY_EXISTS');
  });

  it('rejects incorrect password with generic error message', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aarav.test@example.com',
        password: 'WrongPassword999',
      }),
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_CREDENTIALS');
    assert.equal(body.error.message, 'Invalid email or password.');

    // Nonexistent email should return exact same generic message
    const resMissing = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nobody@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(resMissing.status, 401);
    const bodyMissing = await resMissing.json();
    assert.equal(bodyMissing.error.message, 'Invalid email or password.');
  });

  it('logs in with valid credentials and sets HttpOnly cookie without returning raw JWT', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'AARAV.TEST@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.data.user.email, 'aarav.test@example.com');
    assert.equal(body.data.user.password, undefined);
    assert.equal(body.data.token, undefined);
    assert.ok(body.data.csrfToken);

    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const authCookie = setCookies.find((c) => c.startsWith('travelmap_token='));
    assert.ok(authCookie && /HttpOnly/i.test(authCookie));
    const tokenMatch = /^travelmap_token=([^;]+)/.exec(authCookie || '');
    registeredToken = tokenMatch ? decodeURIComponent(tokenMatch[1]) : '';
    assert.ok(registeredToken);
    registeredCookies = setCookies;
  });

  it('rejects missing, invalid, and expired tokens on /api/auth/me and protected routes', async () => {
    // Missing token
    const missingMe = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(missingMe.status, 401);
    assert.equal((await missingMe.json()).error.code, 'AUTH_REQUIRED');

    const missingMemories = await fetch(`${baseUrl}/api/memories`);
    assert.equal(missingMemories.status, 401);

    // Invalid token
    const invalidMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer not.a.valid.jwt' },
    });
    assert.equal(invalidMe.status, 401);
    assert.equal((await invalidMe.json()).error.code, 'INVALID_TOKEN');

    // Expired token
    const expiredToken = jwt.sign(
      { sub: registeredUserId, email: 'aarav.test@example.com', fullName: 'Aarav Sharma' },
      TEST_SECRET,
      { expiresIn: -10, algorithm: 'HS256' }
    );
    const expiredMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredMe.status, 401);
    assert.equal((await expiredMe.json()).error.code, 'TOKEN_EXPIRED');
  });

  it('returns current authenticated user profile on GET /api/auth/me and allows protected route access', async () => {
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${registeredToken}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.ok, true);
    assert.equal(meJson.data.user.id, registeredUserId);
    assert.equal(meJson.data.user.fullName, 'Aarav Sharma');
    assert.equal(meJson.data.user.email, 'aarav.test@example.com');
    assert.equal(meJson.data.user.password, undefined);

    const memRes = await fetch(`${baseUrl}/api/memories`, {
      headers: { Authorization: `Bearer ${registeredToken}` },
    });
    assert.equal(memRes.status, 200);
    const memJson = await memRes.json();
    assert.equal(memJson.ok, true);
  });

  it('logs out, clears HttpOnly auth + CSRF cookies, and revokes old JWT immediately', async () => {
    const cookieHeader = registeredCookies.map((c) => c.split(';')[0]).join('; ');
    const csrfMatch = /travelmap_csrf=([^;]+)/.exec(cookieHeader);
    const csrfValue = csrfMatch ? csrfMatch[1] : '';

    // Start a second separate session (Device B) before Device A logs out
    const secondLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'aarav.test@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(secondLogin.status, 200);
    const secondCookies = (secondLogin.headers.getSetCookie ? secondLogin.headers.getSetCookie() : [])
      .map((c) => c.split(';')[0])
      .join('; ');

    // Cookie logout without CSRF token should be rejected with 403
    const badLogout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(badLogout.status, 403);

    // Valid logout with CSRF token clears cookies
    const okLogout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        'X-CSRF-Token': csrfValue,
      },
    });
    assert.equal(okLogout.status, 200);
    const clearedCookies = okLogout.headers.getSetCookie ? okLogout.headers.getSetCookie() : [];
    assert.ok(clearedCookies.some((c) => c.startsWith('travelmap_token=;')));
    assert.ok(clearedCookies.some((c) => c.startsWith('travelmap_csrf=;')));

    // Replaying revoked Device A JWT via Cookie or Bearer is rejected with 401 TOKEN_REVOKED
    const replayBearer = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${registeredToken}` },
    });
    assert.equal(replayBearer.status, 401);
    assert.equal((await replayBearer.json()).error.code, 'TOKEN_REVOKED');

    const replayCookie = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(replayCookie.status, 401);
    assert.equal((await replayCookie.json()).error.code, 'TOKEN_REVOKED');

    // Device B remains authenticated
    const secondMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: secondCookies },
    });
    assert.equal(secondMe.status, 200);
  });
});
