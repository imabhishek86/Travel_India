import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const MONGOD_PATH = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const TEST_DB_PORT = 27034;
const TEST_SECRET = crypto.randomBytes(48).toString('hex');

process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '7d';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/travelmap_memory_test`;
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
    csrfToken: body.data.csrfToken,
    cookieHeader: setCookies.map((c) => c.split(';')[0]).join('; '),
  };
};

const uploadSamplePhotoForUser = async (user, filename = 'photo.jpg') => {
  const form = new FormData();
  form.append('images', new Blob([JPEG_SAMPLE], { type: 'image/jpeg' }), filename);
  const res = await fetch(`${baseUrl}/api/uploads/images`, {
    method: 'POST',
    headers: {
      Cookie: user.cookieHeader,
      'X-CSRF-Token': user.csrfToken,
    },
    body: form,
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  return body.data[0];
};

describe('TravelMap India MongoDB Memory CRUD & Ownership (Step 11.10)', () => {
  let userA = null;
  let userB = null;
  const destroyedPublicIds = [];

  before(async () => {
    dbTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmi-memory-test-'));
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

    userA = await registerTestUser({ fullName: 'Asha Menon', email: 'asha.mem@example.com' });
    userB = await registerTestUser({ fullName: 'Rohan Joshi', email: 'rohan.mem@example.com' });
  });

  afterEach(() => {
    destroyedPublicIds.length = 0;
    setCloudinaryServiceAdapter(null);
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

  it('rejects unauthenticated requests and missing CSRF on mutating memory endpoints', async () => {
    const listUnauth = await fetch(`${baseUrl}/api/memories`);
    assert.equal(listUnauth.status, 401);

    const createNoCsrf = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'jaipur',
        locationName: 'Jaipur',
        title: 'Hawa Mahal',
        description: 'Pink facade at sunrise.',
        visitDate: '2026-10-12',
      }),
    });
    assert.equal(createNoCsrf.status, 403);
    assert.equal((await createNoCsrf.json()).error.code, 'CSRF_TOKEN_INVALID');
  });

  it('validates fields, rejects invalid photoIds, and preserves omitted null coordinates', async () => {
    const invalidPayload = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'udaipur',
        locationName: 'Udaipur',
        title: '',
        description: 'Boat ride',
        visitDate: '12-10-2026',
        photoIds: ['img-legacy-local'],
      }),
    });
    assert.equal(invalidPayload.status, 400);
    assert.equal((await invalidPayload.json()).error.code, 'VALIDATION_ERROR');

    const nullCoordsRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'udaipur',
        locationName: 'Udaipur',
        title: 'City Palace Courtyard',
        description: 'Quiet afternoon overlooking Lake Pichola.',
        visitDate: '2026-10-14',
        lat: null,
        lng: null,
      }),
    });
    assert.equal(nullCoordsRes.status, 201);
    const createdBody = await nullCoordsRes.json();
    assert.equal(createdBody.data.lat, undefined);
    assert.equal(createdBody.data.lng, undefined);

    await Memory.deleteOne({ _id: createdBody.data.id });
  });

  it('creates, associates photos, lists, updates, enforces cross-user ownership, and deletes memory + linked photos', async () => {
    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => ({
        public_id: `${folder}/${publicId}`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
        format: detectedFormat,
        bytes: buffer.length,
        width: 1200,
        height: 800,
      }),
      destroyAsset: async (publicId) => {
        destroyedPublicIds.push(publicId);
        return { result: 'ok' };
      },
    });

    const photoA1 = await uploadSamplePhotoForUser(userA, 'kochi-1.jpg');
    const photoA2 = await uploadSamplePhotoForUser(userA, 'kochi-2.jpg');
    const photoB1 = await uploadSamplePhotoForUser(userB, 'munnar.jpg');

    // User A cannot attach User B's photo
    const hijackPhotoRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'kochi',
        locationName: 'Kochi',
        title: 'Fort Kochi',
        description: 'Trying to attach unauthorized photo.',
        visitDate: '2026-11-01',
        photoIds: [photoB1.id],
      }),
    });
    assert.equal(hijackPhotoRes.status, 403);
    assert.equal((await hijackPhotoRes.json()).error.code, 'FORBIDDEN');

    // Nonexistent photoId returns 404
    const missingPhotoRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'kochi',
        locationName: 'Kochi',
        title: 'Fort Kochi',
        description: 'Nonexistent photo ID.',
        visitDate: '2026-11-01',
        photoIds: [new mongoose.Types.ObjectId().toString()],
      }),
    });
    assert.equal(missingPhotoRes.status, 404);
    assert.equal((await missingPhotoRes.json()).error.code, 'PHOTO_NOT_FOUND');

    // User A creates memory with photoA1
    const createRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        locationId: 'kochi',
        locationName: 'Kochi',
        stateName: 'Kerala',
        lat: 9.9312,
        lng: 76.2673,
        title: 'Chinese Fishing Nets',
        description: 'Golden sunset by the harbor.',
        visitDate: '2026-11-02',
        photoIds: [photoA1.id],
      }),
    });
    assert.equal(createRes.status, 201);
    const createdBody = await createRes.json();
    const memoryId = createdBody.data.id;
    assert.equal(createdBody.data.userId, userA.userId);
    assert.equal(createdBody.data.photos.length, 1);
    assert.equal(createdBody.data.photos[0].id, photoA1.id);
    assert.equal(createdBody.data.photos[0].secureUrl, photoA1.secureUrl);

    const linkedPhotoDoc = await Photo.findById(photoA1.id).lean();
    assert.equal(String(linkedPhotoDoc.memoryId), memoryId);

    // User B lists memories -> does not see User A's memory
    const listB = await fetch(`${baseUrl}/api/memories`, {
      headers: { Cookie: userB.cookieHeader },
    });
    assert.equal(listB.status, 200);
    assert.equal((await listB.json()).data.length, 0);

    // User B cannot read, edit, or delete User A's memory
    const getB = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      headers: { Cookie: userB.cookieHeader },
    });
    assert.equal(getB.status, 403);

    const putB = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      method: 'PUT',
      headers: {
        Cookie: userB.cookieHeader,
        'X-CSRF-Token': userB.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Hacked Title' }),
    });
    assert.equal(putB.status, 403);

    const delB = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      method: 'DELETE',
      headers: {
        Cookie: userB.cookieHeader,
        'X-CSRF-Token': userB.csrfToken,
      },
    });
    assert.equal(delB.status, 403);

    // User A updates memory: swaps photoA1 -> photoA2
    const updateRes = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      method: 'PUT',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Fort Kochi Evening',
        photoIds: [photoA2.id],
      }),
    });
    assert.equal(updateRes.status, 200);
    const updatedBody = await updateRes.json();
    assert.equal(updatedBody.data.title, 'Fort Kochi Evening');
    assert.deepEqual(updatedBody.data.photoIds, [photoA2.id]);
    assert.equal(updatedBody.data.photos.length, 1);
    assert.equal(updatedBody.data.photos[0].id, photoA2.id);

    const unlinkedPhotoA1 = await Photo.findById(photoA1.id).lean();
    const attachedPhotoA2 = await Photo.findById(photoA2.id).lean();
    assert.equal(unlinkedPhotoA1.memoryId, null);
    assert.equal(String(attachedPhotoA2.memoryId), memoryId);

    // User A deletes memory -> removes memory, Cloudinary photoA2 asset, and Mongo Photo doc
    const deleteRes = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      method: 'DELETE',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
      },
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(await Memory.findById(memoryId), null);
    assert.equal(await Photo.findById(photoA2.id), null);
    assert.deepEqual(destroyedPublicIds, [photoA2.publicId]);

    const afterDeleteGet = await fetch(`${baseUrl}/api/memories/${memoryId}`, {
      headers: { Cookie: userA.cookieHeader },
    });
    assert.equal(afterDeleteGet.status, 404);
  });

  it('supports idempotent migration via legacyLocalId + tags without overwriting or duplicating across users', async () => {
    const legacyPayload = {
      legacyLocalId: 'mem-legacy-17000001-abc123',
      locationId: 'jaipur',
      locationName: 'Jaipur',
      stateName: 'Rajasthan',
      lat: 26.9124,
      lng: 75.7873,
      title: 'Nahargarh Sunset',
      description: 'Panoramic sunset over the Pink City.',
      visitDate: '2025-12-20',
      tags: ['sunset', 'fort', 'Sunset'],
    };

    const firstRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(legacyPayload),
    });
    assert.equal(firstRes.status, 201);
    const firstBody = await firstRes.json();
    assert.equal(firstBody.data.legacyLocalId, 'mem-legacy-17000001-abc123');
    assert.deepEqual(firstBody.data.tags, ['sunset', 'fort']);

    // Re-running with same legacyLocalId returns existing record (200) without overwriting
    const duplicateRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...legacyPayload,
        title: 'Attempted Overwrite Title',
      }),
    });
    assert.equal(duplicateRes.status, 200);
    const duplicateBody = await duplicateRes.json();
    assert.equal(duplicateBody.alreadyExisted, true);
    assert.equal(duplicateBody.data.id, firstBody.data.id);
    assert.equal(duplicateBody.data.title, 'Nahargarh Sunset');

    // User B can still migrate a memory with the same local ID string into their own isolated account
    const userBRes = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: userB.cookieHeader,
        'X-CSRF-Token': userB.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(legacyPayload),
    });
    assert.equal(userBRes.status, 201);
    const userBBody = await userBRes.json();
    assert.notEqual(userBBody.data.id, firstBody.data.id);
    assert.equal(userBBody.data.userId, userB.userId);
  });

  it('synchronizes memories across two separate sessions of the same account and deduplicates clientRequestId retries', async () => {
    setCloudinaryServiceAdapter({
      uploadBuffer: async ({ folder, publicId, detectedFormat, buffer }) => ({
        public_id: `${folder}/${publicId}`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/${folder}/${publicId}.${detectedFormat}`,
        format: detectedFormat,
        bytes: buffer.length,
        width: 1200,
        height: 800,
      }),
      destroyAsset: async (publicId) => {
        destroyedPublicIds.push(publicId);
        return { result: 'ok' };
      },
    });

    const loginSession = async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'asha.mem@example.com',
          password: 'StrongPassword123',
        }),
      });
      assert.equal(res.status, 200);
      const body = await res.json();
      const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      return {
        userId: body.data.user.id,
        csrfToken: body.data.csrfToken,
        cookieHeader: setCookies.map((c) => c.split(';')[0]).join('; '),
      };
    };

    const deviceA = await loginSession();
    const deviceB = await loginSession();

    const photo1 = await uploadSamplePhotoForUser(deviceA, 'munnar-1.jpg');
    const photo2 = await uploadSamplePhotoForUser(deviceA, 'munnar-2.jpg');

    const payload = {
      clientRequestId: 'req-device-a-retry-001',
      locationId: 'munnar',
      locationName: 'Munnar',
      stateName: 'Kerala',
      title: 'Tea Gardens Mist',
      description: 'Morning drive through Munnar hills.',
      visitDate: '2026-12-05',
      photoIds: [photo2.id, photo1.id],
    };

    // Device A creates memory
    const createA = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: deviceA.cookieHeader,
        'X-CSRF-Token': deviceA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(createA.status, 201);
    const createdA = (await createA.json()).data;
    assert.deepEqual(createdA.photoIds, [photo2.id, photo1.id]);

    // Retrying with same clientRequestId prevents duplicate creation
    const retryA = await fetch(`${baseUrl}/api/memories`, {
      method: 'POST',
      headers: {
        Cookie: deviceA.cookieHeader,
        'X-CSRF-Token': deviceA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(retryA.status, 200);
    const retryBody = await retryA.json();
    assert.equal(retryBody.alreadyExisted, true);
    assert.equal(retryBody.data.id, createdA.id);

    // Device B fetches memories and sees Device A's memory with preserved photo order
    const listB = await fetch(`${baseUrl}/api/memories`, {
      headers: { Cookie: deviceB.cookieHeader },
    });
    assert.equal(listB.status, 200);
    const listBBody = await listB.json();
    const syncedOnB = listBBody.data.find((m) => m.id === createdA.id);
    assert.ok(syncedOnB);
    assert.equal(syncedOnB.title, 'Tea Gardens Mist');
    assert.deepEqual(syncedOnB.photoIds, [photo2.id, photo1.id]);
    assert.deepEqual(
      syncedOnB.photos.map((p) => p.id),
      [photo2.id, photo1.id]
    );

    // Device B edits the memory -> Device A sees updated content after refresh
    const editB = await fetch(`${baseUrl}/api/memories/${createdA.id}`, {
      method: 'PUT',
      headers: {
        Cookie: deviceB.cookieHeader,
        'X-CSRF-Token': deviceB.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Tea Gardens Edited From Device B',
        description: 'Updated notes synced back to Device A.',
      }),
    });
    assert.equal(editB.status, 200);

    const refreshA = await fetch(`${baseUrl}/api/memories`, {
      headers: { Cookie: deviceA.cookieHeader },
    });
    const refreshedAItem = (await refreshA.json()).data.find((m) => m.id === createdA.id);
    assert.equal(refreshedAItem.title, 'Tea Gardens Edited From Device B');
    assert.equal(refreshedAItem.description, 'Updated notes synced back to Device A.');

    // Device A deletes memory -> Device B sees removal cleanly
    const deleteA = await fetch(`${baseUrl}/api/memories/${createdA.id}`, {
      method: 'DELETE',
      headers: {
        Cookie: deviceA.cookieHeader,
        'X-CSRF-Token': deviceA.csrfToken,
      },
    });
    assert.equal(deleteA.status, 200);

    const refreshB = await fetch(`${baseUrl}/api/memories`, {
      headers: { Cookie: deviceB.cookieHeader },
    });
    assert.equal((await refreshB.json()).data.some((m) => m.id === createdA.id), false);
  });
});
