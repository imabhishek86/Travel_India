import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createIsolatedCloudMemoryStore,
  mergeCloudAndLocalMemories,
} from '../src/utils/cloudMemoryStore.js';

const createSimulatedServer = () => {
  const dbMemories = [];
  let seq = 0;

  const makeApiForSession = (getActiveUserId) => ({
    listCalls: 0,
    list: async (signal) => {
      if (signal?.aborted) {
        const err = new Error('Aborted');
        err.code = 'REQUEST_ABORTED';
        throw err;
      }
      const userId = getActiveUserId();
      await Promise.resolve();
      if (signal?.aborted) {
        const err = new Error('Aborted');
        err.code = 'REQUEST_ABORTED';
        throw err;
      }
      return {
        ok: true,
        data: dbMemories.filter((m) => m.userId === userId),
      };
    },
    create: async (payload) => {
      const userId = getActiveUserId();
      if (payload.clientRequestId) {
        const existing = dbMemories.find(
          (m) => m.userId === userId && m.clientRequestId === payload.clientRequestId
        );
        if (existing) {
          return { ok: true, alreadyExisted: true, data: existing };
        }
      }
      seq += 1;
      const doc = {
        id: `68000000000000000000000${seq}`,
        userId,
        ...payload,
        photos: (payload.photoIds || []).map((pid) => ({
          id: pid,
          secureUrl: `https://res.cloudinary.com/demo/image/upload/${pid}.jpg`,
        })),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      dbMemories.unshift(doc);
      return { ok: true, data: doc };
    },
    update: async (id, payload) => {
      const userId = getActiveUserId();
      const idx = dbMemories.findIndex((m) => m.id === id && m.userId === userId);
      if (idx === -1) throw new Error('Not found');
      dbMemories[idx] = {
        ...dbMemories[idx],
        ...payload,
        updatedAt: new Date().toISOString(),
      };
      return { ok: true, data: dbMemories[idx] };
    },
    remove: async (id) => {
      const userId = getActiveUserId();
      const idx = dbMemories.findIndex((m) => m.id === id && m.userId === userId);
      if (idx === -1) throw new Error('Not found');
      const [removed] = dbMemories.splice(idx, 1);
      return { ok: true, data: removed };
    },
  });

  return { makeApiForSession };
};

describe('Step 11.12 – Reliable Multi-Device Memory Synchronization', () => {
  it('syncs create, edit, and delete across Device A and Device B for the same user and deduplicates concurrent fetches', async () => {
    const server = createSimulatedServer();
    let listCallsA = 0;
    const baseApiA = server.makeApiForSession(() => 'user-a');
    const apiA = {
      ...baseApiA,
      list: async (signal) => {
        listCallsA += 1;
        return baseApiA.list(signal);
      },
    };
    const apiB = server.makeApiForSession(() => 'user-a');

    const deviceA = createIsolatedCloudMemoryStore(apiA);
    const deviceB = createIsolatedCloudMemoryStore(apiB);

    // Deduplicate concurrent initial fetches on Device A
    await Promise.all([deviceA.fetchMemories('user-a'), deviceA.fetchMemories('user-a')]);
    assert.equal(listCallsA, 1);

    await deviceB.fetchMemories('user-a');
    assert.equal(deviceB.getSnapshot().memories.length, 0);

    // Create on Device A
    const created = await deviceA.createMemory('user-a', {
      clientRequestId: 'req-sync-01',
      locationId: 'hampi',
      locationName: 'Hampi',
      title: 'Virupaksha Sunrise',
      description: 'Granite boulders in golden light.',
      visitDate: '2026-12-10',
      photoIds: ['68aa00000000000000000002', '68aa00000000000000000001'],
    });
    assert.equal(deviceA.getSnapshot().memories.length, 1);

    // Sync Device B -> sees created memory & exact photo order
    await deviceB.syncIfStale('user-a', { minIntervalMs: 0 });
    assert.equal(deviceB.getSnapshot().memories.length, 1);
    assert.equal(deviceB.getSnapshot().memories[0].title, 'Virupaksha Sunrise');
    assert.deepEqual(deviceB.getSnapshot().memories[0].photoIds, [
      '68aa00000000000000000002',
      '68aa00000000000000000001',
    ]);

    // Edit on Device B -> sync Device A sees update
    await deviceB.updateMemory(created.id, { title: 'Virupaksha Temple Updated' });
    await deviceA.syncIfStale('user-a', { minIntervalMs: 0 });
    assert.equal(deviceA.getSnapshot().memories[0].title, 'Virupaksha Temple Updated');

    // Delete on Device A -> sync Device B removes it
    await deviceA.removeMemory(created.id);
    await deviceB.syncIfStale('user-a', { minIntervalMs: 0 });
    assert.equal(deviceB.getSnapshot().memories.length, 0);
  });

  it('isolates accounts on logout/switch, prevents auth race conditions, and keeps unsynced local memories intact on offline error', async () => {
    let activeUser = 'user-a';
    let simulateOffline = false;
    const server = createSimulatedServer();
    const baseApi = server.makeApiForSession(() => activeUser);

    const api = {
      ...baseApi,
      list: async (signal) => {
        if (simulateOffline) {
          throw new Error('You appear to be offline. Reconnect to sync your cloud memories.');
        }
        return baseApi.list(signal);
      },
    };

    const store = createIsolatedCloudMemoryStore(api);

    await store.createMemory('user-a', {
      locationId: 'leh',
      locationName: 'Leh',
      title: 'User A Private Memory',
      description: 'Only visible to User A.',
      visitDate: '2026-09-10',
    });
    assert.equal(store.getSnapshot().memories.length, 1);

    // Logout clears in-memory cloud state immediately
    store.clearMemories();
    assert.equal(store.getSnapshot().ownerUserId, null);
    assert.equal(store.getSnapshot().memories.length, 0);

    // Switch to User B -> User A's memory is never exposed
    activeUser = 'user-b';
    await store.fetchMemories('user-b');
    assert.equal(store.getSnapshot().ownerUserId, 'user-b');
    assert.equal(store.getSnapshot().memories.length, 0);

    // Simulate race: start fetch for User B then immediately clear & switch back to User A
    const pendingUserB = store.fetchMemories('user-b', { force: true });
    activeUser = 'user-a';
    store.clearMemories();
    const userAFetch = store.fetchMemories('user-a');
    await Promise.all([pendingUserB, userAFetch]);
    assert.equal(store.getSnapshot().ownerUserId, 'user-a');
    assert.equal(store.getSnapshot().memories.length, 1);
    assert.equal(store.getSnapshot().memories[0].title, 'User A Private Memory');

    // Offline error exposes error state while local unsynced memories remain accessible
    simulateOffline = true;
    await store.fetchMemories('user-a', { force: true });
    assert.match(store.getSnapshot().error, /offline/i);
    const localMemories = [
      { id: 'mem-local-1', title: 'Unsynced Local Note', source: 'local' },
    ];
    const merged = mergeCloudAndLocalMemories(store.getSnapshot().memories, localMemories);
    assert.equal(merged.some((m) => m.id === 'mem-local-1'), true);
  });
});
