import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { saveEditedMemoryWithPhotoCleanup } from '../src/utils/memoryPhotoManager.js';
import { createIsolatedCloudMemoryStore, SYNC_BACKOFF_STEPS_MS } from '../src/utils/cloudMemoryStore.js';
import { executeLegacyMigration } from '../src/utils/legacyMigration.js';
import {
  apiRequest,
  uploadApi,
  ApiError,
  resetAuthExpiredBroadcast,
} from '../src/services/api.js';
import {
  createInitialErrorBoundaryState,
  resolveErrorBoundaryDerivedState,
} from '../src/utils/errorBoundaryState.js';

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
const originalXMLHttpRequest = globalThis.XMLHttpRequest;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalWindow === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = originalWindow;
  }
  if (originalXMLHttpRequest === undefined) {
    delete globalThis.XMLHttpRequest;
  } else {
    globalThis.XMLHttpRequest = originalXMLHttpRequest;
  }
  resetAuthExpiredBroadcast();
});

describe('Step 11.14.3 – Frontend Reliability & Error Handling', () => {
  it('Stage 1B: preserves existing photos when update fails and deletes removed photos only after update succeeds', async () => {
    let deleteCalls = 0;
    await assert.rejects(
      () =>
        saveEditedMemoryWithPhotoCleanup({
          originalPhotoIds: ['photo-1', 'photo-2'],
          nextPhotoIds: ['photo-1'],
          cloudPhotos: [],
          performUpdate: async () => {
            throw new Error('Network error while saving');
          },
          performPhotoDelete: async () => {
            deleteCalls += 1;
          },
        }),
      /Network error while saving/
    );
    assert.equal(deleteCalls, 0);

    const events = [];
    const result = await saveEditedMemoryWithPhotoCleanup({
      originalPhotoIds: ['photo-1', 'photo-2'],
      nextPhotoIds: ['photo-1'],
      cloudPhotos: [{ id: 'photo-2' }],
      performUpdate: async () => {
        events.push('updated');
        return { id: 'mem-1', photoIds: ['photo-1'] };
      },
      performPhotoDelete: async ({ photoIds }) => {
        events.push(`deleted:${photoIds.join(',')}`);
      },
    });
    assert.deepEqual(events, ['updated', 'deleted:photo-2']);
    assert.equal(result.cleanupError, null);

    // If post-update photo cleanup fails, memory update is still returned with cleanupError feedback
    const partialResult = await saveEditedMemoryWithPhotoCleanup({
      originalPhotoIds: ['photo-1', 'photo-2'],
      nextPhotoIds: ['photo-1'],
      cloudPhotos: [{ id: 'photo-2' }],
      performUpdate: async () => ({ id: 'mem-1', photoIds: ['photo-1'] }),
      performPhotoDelete: async () => {
        throw new Error('Cloudinary delete temporary failure');
      },
    });
    assert.equal(partialResult.updated.id, 'mem-1');
    assert.match(partialResult.cleanupError.message, /Cloudinary delete temporary failure/);
  });

  it('Stage 2A: enforces bounded API timeouts, respects explicit abort signals, and deduplicates 401 expiry events', async () => {
    // 1. Timeout handling
    globalThis.fetch = (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });

    await assert.rejects(
      () => apiRequest('/api/memories', { timeoutMs: 25 }),
      (err) => err instanceof ApiError && err.code === 'REQUEST_TIMEOUT' && err.status === 408
    );

    // 2. Explicit user abort cancellation
    const userController = new AbortController();
    setTimeout(() => userController.abort(), 15);
    await assert.rejects(
      () => apiRequest('/api/memories', { signal: userController.signal, timeoutMs: 5000 }),
      (err) => err instanceof ApiError && err.code === 'REQUEST_ABORTED' && err.status === 408
    );

    // 3. Initial /api/auth/me 401 excluded; concurrent protected 401 deduplicated to 1 broadcast
    const dispatchedEvents = [];
    globalThis.window = {
      location: { hostname: 'localhost', protocol: 'http:' },
      dispatchEvent: (evt) => dispatchedEvents.push(evt),
    };
    globalThis.CustomEvent = class MockCustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    };

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );

    await assert.rejects(() => apiRequest('/api/auth/me'), (err) => err.status === 401);
    assert.equal(dispatchedEvents.length, 0);

    await Promise.all([
      assert.rejects(() => apiRequest('/api/memories'), (err) => err.status === 401),
      assert.rejects(() => apiRequest('/api/assistant/status'), (err) => err.status === 401),
    ]);
    assert.equal(dispatchedEvents.length, 1);
    assert.equal(dispatchedEvents[0].type, 'travelmap-auth-expired');
  });

  it('Stage 2A: handles XMLHttpRequest upload timeouts cleanly', async () => {
    let capturedTimeout = 0;
    globalThis.XMLHttpRequest = class MockXHR {
      constructor() {
        this.upload = { addEventListener: () => {} };
        this.timeout = 0;
      }
      open() {}
      setRequestHeader() {}
      send() {
        capturedTimeout = this.timeout;
        setTimeout(() => {
          if (typeof this.ontimeout === 'function') {
            this.ontimeout();
          }
        }, 10);
      }
    };

    const fakeFile = new Blob(['abc'], { type: 'image/png' });
    await assert.rejects(
      () =>
        uploadApi.uploadImages([fakeFile], {
          onProgress: () => {},
          timeoutMs: 1200,
        }),
      (err) => err instanceof ApiError && err.code === 'REQUEST_TIMEOUT' && err.status === 408
    );
    assert.equal(capturedTimeout, 1200);
  });

  it('Stage 2B: applies sync backoff after failures, preserves cached memories, and allows forced online recovery', async () => {
    assert.deepEqual(SYNC_BACKOFF_STEPS_MS, [5000, 15000, 30000, 60000]);

    let shouldFail = false;
    let listCalls = 0;
    const mockApi = {
      list: async () => {
        listCalls += 1;
        if (shouldFail) {
          throw new Error('Temporary 503 outage');
        }
        return {
          ok: true,
          data: [
            {
              id: 'mem-cloud-1',
              userId: 'user-1',
              locationId: 'jaipur',
              locationName: 'Jaipur',
              title: 'Amber Fort',
              description: 'Morning view',
              visitDate: '2025-01-10',
              photoIds: [],
              photos: [],
            },
          ],
        };
      },
      create: async () => ({}),
      update: async () => ({}),
      remove: async () => ({}),
    };

    const store = createIsolatedCloudMemoryStore(mockApi);
    await store.fetchMemories('user-1');
    assert.equal(store.getSnapshot().memories.length, 1);
    assert.equal(listCalls, 1);

    // Trigger a forced failure (simulating outage on tab sync)
    shouldFail = true;
    await store.fetchMemories('user-1', { force: true, silent: true });
    assert.equal(listCalls, 2);
    // Cached memories stay preserved
    assert.equal(store.getSnapshot().memories.length, 1);
    assert.match(store.getSnapshot().error, /Temporary 503 outage/);

    // Subsequent focus/visibility syncIfStale is blocked by backoff window
    await store.syncIfStale('user-1');
    await store.syncIfStale('user-1');
    assert.equal(listCalls, 2);

    // Browser online / manual Retry (force: true) recovers immediately and clears error
    shouldFail = false;
    await store.fetchMemories('user-1', { force: true, silent: true });
    assert.equal(listCalls, 3);
    assert.equal(store.getSnapshot().error, '');
  });

  it('Stage 3: resets RouteErrorBoundary when navigation resetKey changes', () => {
    const initialState = createInitialErrorBoundaryState('/profile');
    assert.deepEqual(initialState, {
      hasError: false,
      retryAttempt: 0,
      prevResetKey: '/profile',
    });

    // Navigating to a different pathname resets error state and retryAttempt
    const resetState = resolveErrorBoundaryDerivedState(
      { resetKey: '/memories' },
      { hasError: true, retryAttempt: 2, prevResetKey: '/profile' }
    );
    assert.deepEqual(resetState, {
      hasError: false,
      retryAttempt: 0,
      prevResetKey: '/memories',
    });

    // Same route returns null
    const unchanged = resolveErrorBoundaryDerivedState(
      { resetKey: '/profile' },
      { hasError: true, retryAttempt: 1, prevResetKey: '/profile' }
    );
    assert.equal(unchanged, null);
  });

  it('Stage 1A: handles explicit migration cancellation and completes cleanly on subsequent resume', async () => {
    const store = new Map();
    const mockStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    };

    const preview = {
      readyCount: 2,
      readyToMigrate: [
        {
          id: 'leg-1',
          memory: {
            id: 'leg-1',
            locationId: 'goa',
            locationName: 'Goa',
            title: 'Beach Sunset',
            description: 'Evening breeze',
            visitDate: '2025-01-01',
            photoIds: [],
          },
        },
        {
          id: 'leg-2',
          memory: {
            id: 'leg-2',
            locationId: 'jaipur',
            locationName: 'Jaipur',
            title: 'Hawa Mahal',
            description: 'Morning walk',
            visitDate: '2025-01-02',
            photoIds: [],
          },
        },
      ],
      imageRecordsMap: {},
    };

    const abortController = new AbortController();
    const createdIds = [];
    const firstReport = await executeLegacyMigration(
      {
        userId: 'user-mig',
        preview,
        confirmed: true,
        signal: abortController.signal,
      },
      {
        storage: mockStorage,
        createCloudMemory: async (_uid, payload) => {
          createdIds.push(payload.legacyLocalId);
          abortController.abort();
          return { id: `cloud-${payload.legacyLocalId}` };
        },
      }
    );

    assert.equal(firstReport.migratedCount, 1);
    assert.equal(firstReport.aborted, true);
    assert.deepEqual(createdIds, ['leg-1']);

    // Resuming remaining item completes without failing
    const resumeReport = await executeLegacyMigration(
      {
        userId: 'user-mig',
        preview: { ...preview, readyToMigrate: [preview.readyToMigrate[1]] },
        confirmed: true,
      },
      {
        storage: mockStorage,
        createCloudMemory: async (_uid, payload) => {
          createdIds.push(payload.legacyLocalId);
          return { id: `cloud-${payload.legacyLocalId}` };
        },
      }
    );

    assert.equal(resumeReport.migratedCount, 1);
    assert.equal(resumeReport.aborted, false);
    assert.deepEqual(createdIds, ['leg-1', 'leg-2']);
  });
});
