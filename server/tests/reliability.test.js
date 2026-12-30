import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { errorHandler } from '../middleware/errorHandler.js';
import { registerDatabaseListeners, getDatabaseStatus } from '../config/db.js';
import { createGracefulShutdown } from '../server.js';

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('Step 11.14.3 – Backend Reliability & Error Handling', () => {
  it('classifies MongoDB duplicate key (11000) as 409 DUPLICATE_RECORD without leaking details', () => {
    const res = createMockRes();
    const dupErr = Object.assign(
      new Error('E11000 duplicate key error collection: travelmap.memories index: userId_1_title_1'),
      { code: 11000 }
    );

    errorHandler(dupErr, {}, res, () => {});
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.ok, false);
    assert.equal(res.body.error.code, 'DUPLICATE_RECORD');
    assert.ok(!res.body.error.message.includes('E11000'));
  });

  it('classifies MongoDB network and server selection errors as 503 DATABASE_UNAVAILABLE cleanly', () => {
    for (const errName of ['MongoNetworkError', 'MongoServerSelectionError', 'MongooseServerSelectionError']) {
      const res = createMockRes();
      const dbErr = new Error('connect ECONNREFUSED mongodb+srv://user:secret@cluster0.example');
      dbErr.name = errName;

      errorHandler(dbErr, {}, res, () => {});
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.ok, false);
      assert.equal(res.body.error.code, 'DATABASE_UNAVAILABLE');
      assert.ok(!res.body.error.message.includes('secret'));
      assert.ok(!res.body.error.message.includes('mongodb'));
    }
  });

  it('registers MongoDB connection listeners once and tracks runtime disconnect/reconnect status', () => {
    registerDatabaseListeners();
    const secondCallRegistered = registerDatabaseListeners();
    assert.equal(secondCallRegistered, false);

    assert.equal(mongoose.connection.listenerCount('disconnected'), 1);
    assert.equal(mongoose.connection.listenerCount('reconnected'), 1);
    assert.equal(mongoose.connection.listenerCount('error'), 1);

    mongoose.connection.emit('disconnected');
    assert.match(getDatabaseStatus().lastError || '', /interrupted/i);

    mongoose.connection.emit('reconnected');
    assert.equal(getDatabaseStatus().lastError, undefined);
  });

  it('executes graceful shutdown once, closes HTTP server before DB connection, and enforces timeout guard', async () => {
    const events = [];
    let exitCodeObserved = null;
    const fakeHttpServer = {
      close(cb) {
        events.push('http-close');
        cb();
      },
    };
    const fakeCloseDb = async () => {
      events.push('db-close');
    };

    const shutdown = createGracefulShutdown({
      httpServer: fakeHttpServer,
      closeDb: fakeCloseDb,
      graceTimeoutMs: 500,
      onExit: (code) => {
        exitCodeObserved = code;
        events.push(`exit:${code}`);
      },
    });

    const p1 = shutdown('SIGINT', 0);
    const p2 = shutdown('SIGTERM', 0);
    assert.equal(p1, p2);
    await p1;

    assert.deepEqual(events, ['http-close', 'db-close', 'exit:0']);
    assert.equal(exitCodeObserved, 0);

    // Verify bounded timeout when HTTP server hangs
    let timedOutExit = null;
    const stalledShutdown = createGracefulShutdown({
      httpServer: { close() {} },
      closeDb: async () => {},
      graceTimeoutMs: 25,
      onExit: (code) => {
        timedOutExit = code;
      },
    });
    await stalledShutdown('SIGTERM', 0);
    assert.equal(timedOutExit, 1);
  });
});
