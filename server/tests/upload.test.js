import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const MONGOD_PATH = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const TEST_DB_PORT = 27032;
const TEST_SECRET = crypto.randomBytes(48).toString('hex');

process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '7d';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/travelmap_upload_test`;
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';

const { default: app } = await import('../server.js');
const { connectDatabase } = await import('../config/db.js');
const { default: Photo } = await import('../models/Photo.js');
const { default: Memory } = await import('../models/Memory.js');
const { setCloudinaryServiceAdapter } = await import('../services/cloudinaryService.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const JPEG_SAMPLE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x00,
]);
const PNG_SAMPLE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const WEBP_SAMPLE = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.from('VP8 ', 'ascii'),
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

const extractCookieHeader = (setCookieHeaders) =>
  (setCookieHeaders || []).map((c) => c.split(';')[0]).join('; ');

const registerTestUser = async ({ fullName, email }) => {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      email,
      password: 'StrongPassword123',
      confirmPassword: 'StrongPassword123',
    }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  return {
    userId: body.data.user.id,
    token: body.data.token,
    csrfToken: body.data.csrfToken,
    cookieHeader: extractCookieHeader(setCookies),
  };
};

describe('TravelMap India Cloudinary Upload Integration (Step 11.9)', () => {
  let primaryUser = null;
  let secondaryUser = null;

  before(async () => {
    dbTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmi-upload-test-'));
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

    primaryUser = await registerTestUser({
      fullName: 'Meera Kapoor',
      email: 'meera.upload@example.com',
    });
    secondaryUser = await registerTestUser({
      fullName: 'Kabir Verma',
      email: 'kabir.upload@example.com',
    });
  });

  afterEach(() => {
    setCloudinaryServiceAdapter(null);
    process.env.CLOUDINARY_CLOUD_NAME = '';
    process.env.CLOUDINARY_API_KEY = '';
    process.env.CLOUDINARY_API_SECRET = '';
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

  it('rejects upload without authentication (401)', async () => {
    const form = new FormData();
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'jaipur.jpg');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      body: form,
    });

    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.error.code, 'AUTH_REQUIRED');
  });

  it('rejects cookie-authenticated upload with missing or invalid CSRF token (403)', async () => {
    const form = new FormData();
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'jaipur.jpg');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': 'invalid-csrf-token',
      },
      body: form,
    });

    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.error.code, 'CSRF_TOKEN_INVALID');
  });

  it('rejects unsupported file MIME types (e.g. video/mp4 or text/plain) (400)', async () => {
    const form = new FormData();
    form.append('images', new Blob([Buffer.from('plain text')], { type: 'text/plain' }), 'note.txt');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'UNSUPPORTED_FILE_TYPE');
  });

  it('rejects spoofed extension with invalid image signature bytes (400)', async () => {
    const form = new FormData();
    form.append(
      'images',
      new Blob([Buffer.from('not a real jpeg buffer payload')], { type: 'image/jpeg' }),
      'spoofed.jpg'
    );

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'INVALID_IMAGE_SIGNATURE');
  });

  it('rejects oversized files exceeding 10 MB (400)', async () => {
    const oversized = Buffer.concat([JPEG_SAMPLE, Buffer.alloc(10 * 1024 * 1024 + 64)]);
    const form = new FormData();
    form.append('images', new Blob([oversized], { type: 'image/jpeg' }), 'huge.jpg');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'FILE_TOO_LARGE');
  });

  it('rejects malformed or non-multipart upload requests (400)', async () => {
    const nonMultipart = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ images: [] }),
    });
    assert.equal(nonMultipart.status, 400);
    assert.equal((await nonMultipart.json()).error.code, 'INVALID_CONTENT_TYPE');

    const malformed = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
        'Content-Type': 'multipart/form-data; boundary=broken-boundary',
      },
      body: 'corrupted multipart body without boundary markers',
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error.code, 'MALFORMED_MULTIPART');
  });

  it('returns 503 CLOUDINARY_NOT_CONFIGURED when Cloudinary env vars are missing', async () => {
    // Use real unmocked adapter with empty env vars
    setCloudinaryServiceAdapter(null);

    const form = new FormData();
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'udaipur.jpg');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.ok, false);
    assert.equal(body.error.code, 'CLOUDINARY_NOT_CONFIGURED');
  });

  it('uploads multiple valid images, scopes folder by userId, and persists MongoDB metadata', async () => {
    const uploadCalls = [];
    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => {
        uploadCalls.push({ folder, publicId, detectedFormat });
        return {
          public_id: `${folder}/${publicId}`,
          secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
          format: detectedFormat,
          bytes: buffer.length,
          width: 1280,
          height: 854,
        };
      },
    });

    const memoryId = new mongoose.Types.ObjectId().toString();
    const form = new FormData();
    form.append('memoryId', memoryId);
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'amber.jpg');
    form.append('images', new Blob([PNG_SAMPLE], { type: 'image/png' }), 'hawa.png');
    form.append('images', new Blob([WEBP_SAMPLE], { type: 'image/webp' }), 'stepwell.webp');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.count, 3);
    assert.equal(body.data.length, 3);

    const expectedFolder = `travelmap-india/users/${primaryUser.userId}/memories`;
    assert.equal(uploadCalls.length, 3);
    assert.ok(uploadCalls.every((c) => c.folder === expectedFolder));

    for (const item of body.data) {
      assert.equal(item.userId, primaryUser.userId);
      assert.equal(item.memoryId, memoryId);
      assert.equal(item.resourceType, 'image');
      assert.ok(item.publicId.startsWith(`${expectedFolder}/`));
      assert.ok(item.secureUrl.startsWith('https://'));
      assert.equal(item.width, 1280);
      assert.equal(item.height, 854);
    }

    const dbPhotos = await Photo.find({ userId: primaryUser.userId }).lean();
    assert.equal(dbPhotos.length, 3);
    for (const doc of dbPhotos) {
      assert.equal(doc.buffer, undefined);
      assert.equal(doc.data, undefined);
    }
  });

  it('cleans up partial Cloudinary uploads when a later file in the batch fails', async () => {
    const destroyedPublicIds = [];
    let attempt = 0;

    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => {
        attempt += 1;
        if (attempt === 2) {
          throw new Error('Simulated Cloudinary outage on second file');
        }
        return {
          public_id: `${folder}/${publicId}`,
          secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
          format: detectedFormat,
          bytes: buffer.length,
          width: 800,
          height: 600,
        };
      },
      destroyAsset: async (publicId) => {
        destroyedPublicIds.push(publicId);
        return { result: 'ok' };
      },
    });

    const beforeCount = await Photo.countDocuments({ userId: primaryUser.userId });

    const form = new FormData();
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'first.jpg');
    form.append('images', new Blob([PNG_SAMPLE], { type: 'image/png' }), 'second.png');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.error.code, 'CLOUDINARY_UPLOAD_FAILED');
    assert.equal(destroyedPublicIds.length, 1);

    const afterCount = await Photo.countDocuments({ userId: primaryUser.userId });
    assert.equal(afterCount, beforeCount);
  });

  it('rolls back Cloudinary uploads if MongoDB Photo.insertMany fails', async () => {
    const destroyedPublicIds = [];
    const uploadedPublicIds = [];

    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => {
        const fullId = `${folder}/${publicId}`;
        uploadedPublicIds.push(fullId);
        return {
          public_id: fullId,
          secure_url: `https://res.cloudinary.com/demo/image/upload/${fullId}.${detectedFormat}`,
          format: detectedFormat,
          bytes: buffer.length,
          width: 1024,
          height: 768,
        };
      },
      destroyAsset: async (publicId) => {
        destroyedPublicIds.push(publicId);
        return { result: 'ok' };
      },
    });

    const originalInsertMany = Photo.insertMany;
    Photo.insertMany = async () => {
      throw new Error('Simulated DB write error');
    };

    try {
      const form = new FormData();
      form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'rollback.jpg');

      const res = await fetch(`${baseUrl}/api/uploads/images`, {
        method: 'POST',
        headers: {
          Cookie: primaryUser.cookieHeader,
          'X-CSRF-Token': primaryUser.csrfToken,
        },
        body: form,
      });

      assert.equal(res.status, 500);
      assert.deepEqual(destroyedPublicIds, uploadedPublicIds);
    } finally {
      Photo.insertMany = originalInsertMany;
    }
  });

  it('enforces ownership on DELETE and deletes Cloudinary asset + MongoDB metadata for owner', async () => {
    const destroyedPublicIds = [];
    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => ({
        public_id: `${folder}/${publicId}`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
        format: detectedFormat,
        bytes: buffer.length,
        width: 1000,
        height: 750,
      }),
      destroyAsset: async (publicId) => {
        destroyedPublicIds.push(publicId);
        return { result: 'ok' };
      },
    });

    const form = new FormData();
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'varanasi.jpg');

    const uploadRes = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const uploadedPhoto = (await uploadRes.json()).data[0];

    // Another user cannot delete primaryUser's photo
    const forbiddenRes = await fetch(`${baseUrl}/api/uploads/images/${uploadedPhoto.id}`, {
      method: 'DELETE',
      headers: {
        Cookie: secondaryUser.cookieHeader,
        'X-CSRF-Token': secondaryUser.csrfToken,
      },
    });
    assert.equal(forbiddenRes.status, 403);
    assert.equal((await forbiddenRes.json()).error.code, 'FORBIDDEN');
    assert.equal(destroyedPublicIds.length, 0);
    assert.ok(await Photo.findById(uploadedPhoto.id));

    // Owner deletes photo successfully
    const deleteRes = await fetch(`${baseUrl}/api/uploads/images/${uploadedPhoto.id}`, {
      method: 'DELETE',
      headers: {
        Cookie: primaryUser.cookieHeader,
        'X-CSRF-Token': primaryUser.csrfToken,
      },
    });
    assert.equal(deleteRes.status, 200);
    const deleteBody = await deleteRes.json();
    assert.equal(deleteBody.ok, true);
    assert.equal(deleteBody.data.id, uploadedPhoto.id);
    assert.equal(deleteBody.data.publicId, uploadedPhoto.publicId);
    assert.deepEqual(destroyedPublicIds, [uploadedPhoto.publicId]);
    assert.equal(await Photo.findById(uploadedPhoto.id), null);
  });

  it('rejects attaching uploaded photos to another user memoryId (403)', async () => {
    let uploadCalled = false;
    setCloudinaryServiceAdapter({
      uploadBuffer: async () => {
        uploadCalled = true;
        return {};
      },
    });

    const primaryMemory = await Memory.create({
      userId: primaryUser.userId,
      locationId: 'jaipur',
      locationName: 'Jaipur',
      title: 'Amber Fort Dawn',
      description: 'Early morning walk.',
      visitDate: '2026-10-12',
    });

    const form = new FormData();
    form.append('memoryId', String(primaryMemory._id));
    form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), 'hijack.jpg');

    const res = await fetch(`${baseUrl}/api/uploads/images`, {
      method: 'POST',
      headers: {
        Cookie: secondaryUser.cookieHeader,
        'X-CSRF-Token': secondaryUser.csrfToken,
      },
      body: form,
    });

    assert.equal(res.status, 403);
    assert.equal((await res.json()).error.code, 'FORBIDDEN');
    assert.equal(uploadCalled, false);
  });
});
