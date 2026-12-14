import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const MONGOD_PATH = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const TEST_DB_PORT = 27036;
const TEST_SECRET = crypto.randomBytes(48).toString('hex');

process.env.JWT_SECRET = TEST_SECRET;
process.env.JWT_EXPIRES_IN = '7d';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/travelmap_assistant_test`;
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.AI_API_KEY = '';
process.env.AI_MODEL = 'gpt-4o-mini';

const { default: app } = await import('../server.js');
const { connectDatabase } = await import('../config/db.js');
const { default: Memory } = await import('../models/Memory.js');
const { setAIServiceAdapter } = await import('../services/aiService.js');
const { AppError } = await import('../utils/appError.js');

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

describe('TravelMap India Memory Assistant Backend Integration (Step 11.13)', () => {
  let userA = null;
  let userB = null;
  let rateUser = null;

  before(async () => {
    dbTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmi-assistant-test-'));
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

    userA = await registerTestUser({ fullName: 'Nisha Rao', email: 'nisha.ai@example.com' });
    userB = await registerTestUser({ fullName: 'Vikram Dev', email: 'vikram.ai@example.com' });
    rateUser = await registerTestUser({ fullName: 'Rate Limit User', email: 'rate.ai@example.com' });
  });

  afterEach(() => {
    setAIServiceAdapter(null);
    process.env.AI_API_KEY = '';
  });

  after(async () => {
    setAIServiceAdapter(null);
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

  it('rejects unauthenticated requests (401) and missing CSRF token (403)', async () => {
    const unauthStatus = await fetch(`${baseUrl}/api/assistant/status`);
    assert.equal(unauthStatus.status, 401);

    const unauthChat = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Which places have I visited?' }),
    });
    assert.equal(unauthChat.status, 401);

    const noCsrfChat = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Which places have I visited?' }),
    });
    assert.equal(noCsrfChat.status, 403);
    assert.equal((await noCsrfChat.json()).error.code, 'CSRF_TOKEN_INVALID');
  });

  it('validates oversized messages and malformed memoryIds', async () => {
    const tooLong = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'a'.repeat(1001) }),
    });
    assert.equal(tooLong.status, 400);
    assert.equal((await tooLong.json()).error.code, 'VALIDATION_ERROR');

    const badIds = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Summarize', memoryIds: ['not-an-objectid'] }),
    });
    assert.equal(badIds.status, 400);
    assert.equal((await badIds.json()).error.code, 'VALIDATION_ERROR');
  });

  it('returns 503 AI_NOT_CONFIGURED when AI_API_KEY is missing without fabricating answers', async () => {
    process.env.AI_API_KEY = '';

    const statusRes = await fetch(`${baseUrl}/api/assistant/status`, {
      headers: { Cookie: userA.cookieHeader },
    });
    assert.equal(statusRes.status, 200);
    assert.equal((await statusRes.json()).data.configured, false);

    const chatRes = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Summarize my travel memories.' }),
    });
    assert.equal(chatRes.status, 503);
    const body = await chatRes.json();
    assert.equal(body.ok, false);
    assert.equal(body.error.code, 'AI_NOT_CONFIGURED');
  });

  it('handles empty MongoDB memory collections gracefully when AI is configured', async () => {
    process.env.AI_API_KEY = 'test-server-only-key';
    let aiCalled = false;
    setAIServiceAdapter({
      completeChat: async () => {
        aiCalled = true;
        return '{}';
      },
    });

    const res = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Which places have I visited?' }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.data.memoriesCount, 0);
    assert.deepEqual(body.data.referencedMemoryIds, []);
    assert.match(body.data.reply, /don't have any saved travel memories/i);
    assert.equal(aiCalled, false);
  });

  it('retrieves only req.userId MongoDB memories, prevents cross-user access, and returns grounded replies', async () => {
    process.env.AI_API_KEY = 'test-server-only-key';

    const nainiMem = await Memory.create({
      userId: userA.userId,
      locationId: 'nainital',
      locationName: 'Naini Lake, Nainital',
      stateName: 'Uttarakhand',
      title: 'Morning Boat on Naini Lake',
      description: 'Rowed across misty hills in Naini.',
      visitDate: '2026-05-14',
      tags: ['lake', 'hills'],
      photoIds: [new mongoose.Types.ObjectId().toString()],
    });

    const jaipurMem = await Memory.create({
      userId: userA.userId,
      locationId: 'jaipur',
      locationName: 'Jaipur',
      stateName: 'Rajasthan',
      title: 'Hawa Mahal Courtyard',
      description: 'Pink sandstone breeze.',
      visitDate: '2026-02-10',
      tags: ['heritage'],
    });

    const userBMem = await Memory.create({
      userId: userB.userId,
      locationId: 'goa',
      locationName: 'Secret Goa Cove',
      stateName: 'Goa',
      title: 'User B Confidential Trip',
      description: 'Must never leak to User A.',
      visitDate: '2026-07-01',
    });

    // Cross-user memoryIds protection
    const hijackRes = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'Describe this trip',
        memoryIds: [String(userBMem._id)],
      }),
    });
    assert.equal(hijackRes.status, 403);
    assert.equal((await hijackRes.json()).error.code, 'FORBIDDEN');

    let capturedContext = null;
    let capturedSystemPrompt = '';
    setAIServiceAdapter({
      completeChat: async ({ memoryContext, systemPrompt, message }) => {
        capturedContext = memoryContext;
        capturedSystemPrompt = systemPrompt;

        if (message.includes('Ladakh')) {
          return JSON.stringify({
            reply: "I couldn't find any saved memories from Ladakh in your account.",
            referencedMemoryIds: [],
          });
        }

        return JSON.stringify({
          reply: 'You visited Naini Lake, Nainital on 2026-05-14 ("Morning Boat on Naini Lake").',
          referencedMemoryIds: [String(nainiMem._id), String(userBMem._id)], // userB ID must be filtered out
        });
      },
    });

    const res = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'When did I visit Naini?',
        // Untrusted client context must be ignored completely
        memoryContext: [{ id: 'fake', title: 'Forged Paris Trip' }],
      }),
    });

    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.match(body.data.reply, /2026-05-14/);
    // User B's memory ID is NOT allowed in referencedMemoryIds
    assert.deepEqual(body.data.referencedMemoryIds, [String(nainiMem._id)]);
    assert.equal(body.data.memoriesCount, 2);

    // Context sent to AI contains ONLY User A's memories, sanitized
    assert.ok(Array.isArray(capturedContext));
    assert.equal(capturedContext.length, 2);
    assert.equal(capturedContext.some((m) => m.id === String(userBMem._id)), false);
    assert.equal(capturedContext.some((m) => m.id === String(jaipurMem._id)), true);
    assert.equal(capturedContext[0].userId, undefined);
    assert.equal(capturedSystemPrompt.includes('Forged Paris Trip'), false);
    assert.equal(capturedSystemPrompt.includes('Secret Goa Cove'), false);

    // Unavailable trip query
    const unavailableRes = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'When did I visit Ladakh?' }),
    });
    assert.equal(unavailableRes.status, 200);
    assert.deepEqual((await unavailableRes.json()).data.referencedMemoryIds, []);
  });

  it('handles AI provider timeout (504) and provider errors (502)', async () => {
    process.env.AI_API_KEY = 'test-server-only-key';

    setAIServiceAdapter({
      completeChat: async () => {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        throw abortErr;
      },
    });

    const timeoutRes = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'When did I visit Naini?' }),
    });
    assert.equal(timeoutRes.status, 504);
    assert.equal((await timeoutRes.json()).error.code, 'AI_TIMEOUT');

    setAIServiceAdapter({
      completeChat: async () => {
        throw new AppError('AI provider request failed with status 500.', 502, 'AI_PROVIDER_ERROR');
      },
    });

    const providerErrRes = await fetch(`${baseUrl}/api/assistant/chat`, {
      method: 'POST',
      headers: {
        Cookie: userA.cookieHeader,
        'X-CSRF-Token': userA.csrfToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Summarize my memories' }),
    });
    assert.equal(providerErrRes.status, 502);
    assert.equal((await providerErrRes.json()).error.code, 'AI_PROVIDER_ERROR');
  });

  it('enforces per-user rate limiting (429 RATE_LIMITED)', async () => {
    process.env.AI_API_KEY = '';
    let gotRateLimited = false;

    for (let i = 0; i < 27; i += 1) {
      const res = await fetch(`${baseUrl}/api/assistant/chat`, {
        method: 'POST',
        headers: {
          Cookie: rateUser.cookieHeader,
          'X-CSRF-Token': rateUser.csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: `Ping ${i}` }),
      });

      if (res.status === 429) {
        const body = await res.json();
        assert.equal(body.error.code, 'RATE_LIMITED');
        assert.ok(res.headers.get('retry-after'));
        gotRateLimited = true;
        break;
      }
      assert.equal(res.status, 503);
    }

    assert.equal(gotRateLimited, true);
  });
});
