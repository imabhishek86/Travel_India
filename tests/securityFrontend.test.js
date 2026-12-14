import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isSafeMarkerImageUrl } from '../src/utils/urlSecurity.js';
import {
  readMigrationCheckpoint,
  saveMigrationCheckpoint,
  clearMigrationCheckpoints,
} from '../src/utils/legacyMigration.js';

const createMockWebStorage = (initialEntries = {}) => {
  const store = new Map(Object.entries(initialEntries));
  return {
    get length() {
      return store.size;
    },
    key: (index) => Array.from(store.keys())[index] ?? null,
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
};

describe('Step 11.14.1 – Frontend Security Hardening', () => {
  it('validates Leaflet marker thumbnail URL schemes strictly', () => {
    assert.equal(
      isSafeMarkerImageUrl('https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'),
      true
    );
    assert.equal(isSafeMarkerImageUrl('blob:http://localhost:5173/1234-abcd'), true);

    assert.equal(isSafeMarkerImageUrl('javascript:alert(1)'), false);
    assert.equal(isSafeMarkerImageUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeMarkerImageUrl('data:image/png;base64,iVBORw0KGgo='), false);
    assert.equal(isSafeMarkerImageUrl('http://insecure.example/photo.jpg'), false);
    assert.equal(isSafeMarkerImageUrl('//attacker.example/photo.jpg'), false);
    assert.equal(isSafeMarkerImageUrl('https://example.com/a" onerror="alert(1)'), false);
  });

  it('isolates migration checkpoints per userId and scrubs them cleanly without deleting legacy memories', () => {
    const legacySnapshot = JSON.stringify([
      { id: 'mem-1', title: 'Jaipur Fort', locationId: 'jaipur', locationName: 'Jaipur' },
    ]);
    const storage = createMockWebStorage({
      travelMapMemories: legacySnapshot,
    });

    saveMigrationCheckpoint(
      'user-a',
      {
        entries: {
          'mem-1': { status: 'completed', migratedMemoryId: '680000000000000000000001' },
        },
      },
      storage
    );

    // User A reads own checkpoint
    const loadedA = readMigrationCheckpoint('user-a', storage);
    assert.equal(loadedA.entries['mem-1'].status, 'completed');

    // User B cannot load User A's checkpoint even if storage key were swapped
    const tamperedStorage = createMockWebStorage({
      'travelMapMigrationState:user-b': storage.getItem('travelMapMigrationState:user-a'),
    });
    const loadedB = readMigrationCheckpoint('user-b', tamperedStorage);
    assert.deepEqual(loadedB.entries, {});

    // Clearing migration checkpoints removes checkpoint keys while preserving travelMapMemories
    clearMigrationCheckpoints(null, storage);
    assert.equal(storage.getItem('travelMapMigrationState:user-a'), null);
    assert.equal(storage.getItem('travelMapMemories'), legacySnapshot);
  });
});
