import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const MONGOD_PATH = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const TEST_DB_PORT = 27038;
const TEST_SECRET = crypto.randomBytes(48).toString('hex');

process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '7d';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/travelmap_security_test`;
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.TRUST_PROXY = '1';

const { default: app, createApp } = await import('../server.js');
const { connectDatabase } = await import('../config/db.js');
const { validateEnvironment, parseTrustProxySetting, parseCookieSameSite } = await import('../config/env.js');
const { default: Memory } = await import('../models/Memory.js');
const { default: User } = await import('../models/User.js');
const { setCloudinaryServiceAdapter } = await import('../services/cloudinaryService.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const JPEG_SAMPLE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x00,
]);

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

const registerUser = async ({ fullName, email, password = 'StrongPassword123', profileImage }) => {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      email,
      password,
      confirmPassword: password,
      ...(profileImage !== undefined ? { profileImage } : {}),
    }),
  });
  const body = await res.json();
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return {
    status: res.status,
    body,
    setCookies,
    cookieHeader: setCookies.map((c) => c.split(';')[0]).join('; '),
    csrfToken: body?.data?.csrfToken || '',
    userId: body?.data?.user?.id || '',
  };
};

describe('Step 11.14.1 – Full-Stack Security Hardening', () => {
  let ownerUser = null;
  let otherUser = null;

  before(async () => {
    dbTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmi-security-test-'));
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

    ownerUser = await registerUser({ fullName: 'Kavya Nair', email: 'kavya.sec@example.com' });
    assert.equal(ownerUser.status, 201);
    otherUser = await registerUser({ fullName: 'Dev Patel', email: 'dev.sec@example.com' });
    assert.equal(otherUser.status, 201);
  });

  afterEach(() => {
    setCloudinaryServiceAdapter(null);
    delete process.env.RATE_LIMIT_LOGIN_MAX;
    delete process.env.RATE_LIMIT_REGISTER_MAX;
    delete process.env.RATE_LIMIT_UPLOAD_MAX;
    delete process.env.RATE_LIMIT_MEMORY_WRITE_MAX;
    delete process.env.COOKIE_SAME_SITE;
  });

  after(async () => {
    setCloudinaryServiceAdapter(null);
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

  it('sets HTTP security headers, removes X-Powered-By, and applies production HSTS', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-site');
    assert.ok(res.headers.get('permissions-policy'));
    const csp = res.headers.get('content-security-policy') || '';
    assert.ok(csp.includes("frame-ancestors 'none'"));
    assert.ok(csp.includes('https://res.cloudinary.com'));
    assert.ok(csp.includes('https://*.tile.openstreetmap.org'));

    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const prodApp = createApp();
      assert.equal(prodApp.get('trust proxy'), 1);
      const prodServer = await new Promise((resolve) => {
        const s = prodApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const prodRes = await fetch(`http://127.0.0.1:${prodServer.address().port}/api/health`);
        assert.match(
          prodRes.headers.get('strict-transport-security') || '',
          /max-age=31536000/
        );
      } finally {
        await new Promise((resolve) => prodServer.close(resolve));
      }
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
    }
  });

  it('validates COOKIE_SAME_SITE and TRUST_PROXY settings strictly', async () => {
    assert.equal(parseCookieSameSite(undefined), 'lax');
    assert.equal(parseCookieSameSite('strict'), 'strict');
    assert.equal(parseCookieSameSite('NONE'), 'none');
    assert.throws(() => parseCookieSameSite('invalid'), /COOKIE_SAME_SITE/);

    assert.equal(parseTrustProxySetting(undefined), false);
    assert.equal(parseTrustProxySetting('0'), false);
    assert.equal(parseTrustProxySetting('loopback'), 'loopback');
    assert.equal(parseTrustProxySetting('1'), 1);
    assert.throws(() => parseTrustProxySetting('true'), /TRUST_PROXY/);

    const prevEnv = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = TEST_SECRET;
      process.env.MONGODB_URI = prevEnv.MONGODB_URI;
      process.env.COOKIE_SAME_SITE = 'none';
      process.env.FRONTEND_URL = 'http://localhost:5173';
      assert.throws(() => validateEnvironment(), /https:\/\//);

      process.env.FRONTEND_URL = 'https://travelmap.example.com';
      const validProd = validateEnvironment();
      assert.equal(validProd.cookieSameSite, 'none');
      assert.equal(validProd.trustProxy, 1);
    } finally {
      process.env = prevEnv;
    }

    process.env.COOKIE_SAME_SITE = 'none';
    const noneLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kavya.sec@example.com', password: 'StrongPassword123' }),
    });
    assert.equal(noneLogin.status, 200);
    const cookies = noneLogin.headers.getSetCookie ? noneLogin.headers.getSetCookie() : [];
    assert.ok(cookies.some((c) => /SameSite=None/i.test(c) && /;\s*Secure/i.test(c)));
  });

  it('rejects weak passwords on registration', async () => {
    for (const weakPw of ['12345678', 'aaaaaaaa', 'password123', 'abcdefgh']) {
      const attempt = await registerUser({
        fullName: 'Weak Pw User',
        email: `weak.${Date.now()}.${Math.random()}@example.com`,
        password: weakPw,
      });
      assert.equal(attempt.status, 400, `Expected 400 for weak password "${weakPw}"`);
      assert.equal(attempt.body.error.code, 'VALIDATION_ERROR');
    }
  });

  it('rejects unsafe protocol-relative and script profileImage URLs while allowing safe ones', async () => {
    for (const badUrl of [
      '//attacker.example/avatar.png',
      'javascript:alert(1)',
      'data:image/png;base64,iVBORw0KGgo=',
    ]) {
      const badRes = await registerUser({
        fullName: 'Bad Avatar',
        email: `badimg.${Date.now()}.${Math.random()}@example.com`,
        profileImage: badUrl,
      });
      assert.equal(badRes.status, 400, `Expected rejection for ${badUrl}`);
      assert.equal(badRes.body.error.code, 'VALIDATION_ERROR');
    }

    const goodHttps = await registerUser({
      fullName: 'Safe Https',
      email: `goodhttps.${Date.now()}@example.com`,
      profileImage: 'https://res.cloudinary.com/demo/image/upload/avatar.jpg',
    });
    assert.equal(goodHttps.status, 201);

    const goodRel = await registerUser({
      fullName: 'Safe Rel',
      email: `goodrel.${Date.now()}@example.com`,
      profileImage: '/images/default-avatar.png',
    });
    assert.equal(goodRel.status, 201);

    await assert.rejects(
      () =>
        User.create({
          fullName: 'Direct Schema Check',
          email: `schema.${Date.now()}@example.com`,
          password: 'StrongPassword123',
          profileImage: '//evil.example/a.png',
        }),
      /profileImage/
    );
  });

  it('prevents logout CSRF bypass when forged Authorization header accompanies auth cookie', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kavya.sec@example.com', password: 'StrongPassword123' }),
    });
    assert.equal(loginRes.status, 200);
    const cookieHeader = (loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [])
      .map((c) => c.split(';')[0])
      .join('; ');

    const forgedLogout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        Authorization: 'Bearer forged.jwt.header',
      },
    });
    assert.equal(forgedLogout.status, 403);
    assert.equal((await forgedLogout.json()).error.code, 'CSRF_TOKEN_INVALID');
  });

  it('cleans up Memory.photoIds via $pull on photo deletion so memory edits succeed afterwards', async () => {
    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => ({
        public_id: `${folder}/${publicId}`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
        format: detectedFormat,
        bytes: buffer.length,
        width: 800,
        height: 600,
      }),
      destroyAsset: async () => ({ result: 'ok' }),
    });

    const form = new FormData();
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'p1.jpg');
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'p2.jpg');

    const upRes = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: { Cookie: ownerUser.cookieHeader, 'X-CSRF-Token': ownerUser.csrfToken },
      body: form,
    });
    assert.equal(upRes.status, 201);
    const [photo1, photo2] = (await upRes.json()).data;

    const createMem = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: ownerUser.cookieHeader,
        'X-CSRF-Token': ownerUser.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'rishikesh',
        locationName: 'Rishikesh',
        title: 'Lakshman Jhula',
        description: 'Morning river view.',
        visitDate: '2026-10-05',
        photoIds: [photo1.id, photo2.id],
      }),
    });
    assert.equal(createMem.status, 201);
    const memoryId = (await createMem.json()).data.id;

    // Delete photo1 directly via /api/uploads/images/:id
    const delPhoto = await fetch(`${baseUrl}/api/uploads/images/${photo1.id}`, {
      method: 'DELETE',
      headers: { Cookie: ownerUser.cookieHeader, 'X-CSRF-Token': ownerUser.csrfToken },
    });
    assert.equal(delPhoto.status, 200);

    const dbMemAfterPull = await Memory.findById(memoryId).lean();
    assert.deepEqual(dbMemAfterPull.photoIds, [photo2.id]);

    // Editing memory title afterwards without manually knowing photo1 was deleted succeeds cleanly
    const editAfterDel = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      method: 'PUT',
      headers: {
        Cookie: ownerUser.cookieHeader,
        'X-CSRF-Token': ownerUser.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Lakshman Jhula Updated' }),
    });
    assert.equal(editAfterDel.status, 200);
    const editedData = (await editAfterDel.json()).data;
    assert.equal(editedData.title, 'Lakshman Jhula Updated');
    assert.deepEqual(editedData.photoIds, [photo2.id]);
  });

  it('rejects invalid ObjectIds, unauthorized cross-user access, and unauthenticated assistant requests', async () => {
    const badMemId = await fetch(`${baseUrl}/api/memories/invalid-object-id`, {
      headers: { Cookie: ownerUser.cookieHeader },
    });
    assert.equal(badMemId.status, 400);
    assert.equal((await badMemId.json()).error.code, 'INVALID_ID');

    const badPhotoId = await fetch(`${baseUrl}/api/uploads/images/invalid-object-id`, {
      method: 'DELETE',
      headers: { Cookie: ownerUser.cookieHeader, 'X-CSRF-Token': ownerUser.csrfToken },
    });
    assert.equal(badPhotoId.status, 400);
    assert.equal((await badPhotoId.json()).error.code, 'INVALID_ID');

    const unauthAssistant = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Summarize my trips' }),
    });
    assert.equal(unauthAssistant.status, 401);
  });

  it('enforces rate limits on login, register, upload, and memory write endpoints (429 RATE_LIMITED)', async () => {
    process.env.RATE_LIMIT_LOGIN_MAX = '2';
    process.env.RATE_LIMIT_REGISTER_MAX = '4';
    process.env.RATE_LIMIT_UPLOAD_MAX = '3';
    process.env.RATE_LIMIT_MEMORY_WRITE_MAX = '2';

    // 1. Login rate limit (2 attempts allowed for same IP+email)
    const loginEmail = 'ratelimit.login@example.com';
    for (let i = 0; i < 2; i += 1) {
      const r = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: 'WrongPassword123' }),
      });
      assert.equal(r.status, 401);
    }
    const loginLimited = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: loginEmail, password: 'WrongPassword123' }),
    });
    assert.equal(loginLimited.status, 429);
    assert.equal((await loginLimited.json()).error.code, 'RATE_LIMITED');
    assert.ok(loginLimited.headers.get('retry-after'));

    // 2. Upload rate limit (otherUser has 0 prior uploads, limit=3 -> 4th fails with 429)
    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => ({
        public_id: `${folder}/${publicId}`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
        format: detectedFormat,
        bytes: buffer.length,
        width: 500,
        height: 400,
      }),
    });

    for (let i = 0; i < 3; i += 1) {
      const f = new FormData();
      f.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), `rl-${i}.jpg`);
      const up = await fetch(`${baseUrl}/api/uploads/images`, {
        method: 'POST',
        headers: { Cookie: otherUser.cookieHeader, 'X-CSRF-Token': otherUser.csrfToken },
        body: f,
      });
      assert.equal(up.status, 201);
    }
    const uploadLimitedForm = new FormData();
    uploadLimitedForm.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'rl-4.jpg');
    const uploadLimited = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: { Cookie: otherUser.cookieHeader, 'X-CSRF-Token': otherUser.csrfToken },
      body: uploadLimitedForm,
    });
    assert.equal(uploadLimited.status, 429);
    assert.equal((await uploadLimited.json()).error.code, 'RATE_LIMITED');

    // 3. Memory write rate limit (otherUser has 0 prior writes, limit=2 -> 3rd fails with 429)
    for (let i = 0; i < 2; i += 1) {
      const m = await fetch(`${baseUrl}/api/memories`, {
        method: 'POST',
        headers: {
          Cookie: otherUser.cookieHeader,
          'X-CSRF-Token': otherUser.csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          locationId: 'shimla',
          locationName: 'Shimla',
          title: `Mall Road ${i}`,
          description: 'Pine breeze.',
          visitDate: '2026-10-10',
        }),
      });
      assert.equal(m.status, 201);
    }
    const memLimited = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: otherUser.cookieHeader,
        'X-CSRF-Token': otherUser.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'shimla',
        locationName: 'Shimla',
        title: 'Mall Road 3',
        description: 'Blocked by limiter.',
        visitDate: '2026-10-10',
      }),
    });
    assert.equal(memLimited.status, 429);
    assert.equal((await memLimited.json()).error.code, 'RATE_LIMITED');

    // 4. Register rate limit (limit=4, already >4 registrations on 127.0.0.1 in suite -> next fails with 429)
    const regLimited = await registerUser({
      fullName: 'Rate Limited Reg',
      email: `rl.reg.${Date.now()}@example.com`,
    });
    assert.equal(regLimited.status, 429);
    assert.equal(regLimited.body.error.code, 'RATE_LIMITED');
  });
});
