import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLegacyMigrationPreview,
  executeLegacyMigration,
  readMigrationCheckpoint,
} from '../src/utils/legacyMigration.js';
import { mergeCloudAndLocalMemories } from '../src/utils/cloudMemoryStore.js';

const createMockStorage = (initialEntries = {}) => {
  const store = new Map(Object.entries(initialEntries));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    dump: () => Object.fromEntries(store.entries()),
  };
};

const JPEG_BLOB = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], {
  type: 'image/jpeg',
});

describe('Step 11.11 – Safe Legacy Memory Migration', () => {
  it('analyzes legacy records accurately, flags duplicates/invalid records, and requires explicit confirmation', async () => {
    const legacyRows = [
      {
        id: 'mem-already-1',
        locationId: 'jaipur',
        locationName: 'Jaipur',
        title: 'Amber Fort',
        description: 'Elephant ramp and mirror palace.',
        visitDate: '2025-11-10',
        photoIds: [],
      },
      {
        id: 'mem-ready-1',
        locationId: 'udaipur',
        locationName: 'Udaipur',
        stateName: 'Rajasthan',
        lat: 24.5854,
        lng: 73.7125,
        title: 'Lake Pichola Boat Ride',
        description: 'Evening view of Jag Mandir.',
        visitDate: '2025-11-12',
        tags: ['lake', 'heritage'],
        photoIds: ['img-valid-1', 'img-valid-2'],
      },
      {
        id: 'mem-dup-content',
        locationId: 'goa',
        locationName: 'Goa',
        title: 'Palolem Beach',
        description: 'Calm crescent bay.',
        visitDate: '2025-12-01',
        photoIds: [],
      },
      {
        id: 'mem-invalid-missing-blob',
        locationId: 'kochi',
        locationName: 'Kochi',
        title: 'Missing Photo Memory',
        description: 'Has missing IndexedDB photo.',
        visitDate: '2025-12-05',
        photoIds: ['img-missing-999'],
      },
      {
        id: 'mem-invalid-empty-desc',
        locationId: 'leh',
        locationName: 'Leh',
        title: 'Pangong Lake',
        description: '',
        visitDate: 'bad-date',
        photoIds: [],
      },
    ];

    const cloudMemories = [
      {
        id: '67a000000000000000000001',
        legacyLocalId: 'mem-already-1',
        locationId: 'jaipur',
        locationName: 'Jaipur',
        title: 'Amber Fort',
        description: 'Elephant ramp and mirror palace.',
        visitDate: '2025-11-10',
      },
      {
        id: '67a000000000000000000002',
        legacyLocalId: '',
        locationId: 'goa',
        locationName: 'Goa',
        title: 'Palolem Beach',
        description: 'Calm crescent bay.',
        visitDate: '2025-12-01',
      },
    ];

    const imageRecordsMap = {
      'img-valid-1': { id: 'img-valid-1', blob: JPEG_BLOB, name: 'lake-1.jpg', type: 'image/jpeg', size: JPEG_BLOB.size },
      'img-valid-2': { id: 'img-valid-2', blob: JPEG_BLOB, name: 'lake-2.jpg', type: 'image/jpeg', size: JPEG_BLOB.size },
    };

    const storage = createMockStorage({
      travelMapMemories: JSON.stringify(legacyRows),
    });

    const preview = await buildLegacyMigrationPreview(
      { userId: 'user-123', cloudMemories },
      {
        storage,
        getRawLegacyMemories: () => legacyRows,
        getMemoryImageRecords: async () => imageRecordsMap,
      }
    );

    assert.equal(preview.totalLegacyMemories, 5);
    assert.equal(preview.alreadyMigratedCount, 1);
    assert.equal(preview.readyCount, 1);
    assert.equal(preview.photosRequiringUploadCount, 2);
    assert.equal(preview.potentialDuplicatesCount, 1);
    assert.equal(preview.invalidRecordsCount, 2);

    await assert.rejects(
      () =>
        executeLegacyMigration(
          { userId: 'user-123', preview, confirmed: false },
          { storage }
        ),
      /Explicit user confirmation is required/
    );
  });

  it('handles partial photo upload failure, checkpoints progress, retries without re-uploading, and preserves localStorage', async () => {
    const legacyRows = [
      {
        id: 'mem-partial-retry',
        locationId: 'varanasi',
        locationName: 'Varanasi',
        stateName: 'Uttar Pradesh',
        lat: 25.3176,
        lng: 82.9739,
        title: 'Dashashwamedh Ghat Aarti',
        description: 'Evening lamps on the Ganges.',
        visitDate: '2025-10-18',
        tags: ['ghats', 'evening'],
        photoIds: ['img-p1', 'img-p2'],
      },
    ];

    const originalSnapshot = JSON.stringify(legacyRows);
    const storage = createMockStorage({
      travelMapMemories: originalSnapshot,
    });

    const imageRecordsMap = {
      'img-p1': { id: 'img-p1', blob: JPEG_BLOB, name: 'ghat-1.jpg', type: 'image/jpeg', size: JPEG_BLOB.size },
      'img-p2': { id: 'img-p2', blob: JPEG_BLOB, name: 'ghat-2.jpg', type: 'image/jpeg', size: JPEG_BLOB.size },
    };

    const cloudRecords = [];
    const uploadedFilenames = [];
    let shouldFailSecondPhoto = true;
    let photoCounter = 0;

    const mockUploadImages = async (files) => {
      const file = files[0];
      uploadedFilenames.push(file.name || 'blob');
      if (shouldFailSecondPhoto && uploadedFilenames.length === 2) {
        throw new Error('Simulated Cloudinary timeout on second photo');
      }
      photoCounter += 1;
      const oid = `67b00000000000000000000${photoCounter}`;
      return {
        ok: true,
        count: 1,
        data: [
          {
            id: oid,
            publicId: `travelmap-india/users/user-1/memories/${oid}`,
            secureUrl: `https://res.cloudinary.com/demo/image/upload/${oid}.jpg`,
            format: 'jpeg',
            bytes: JPEG_BLOB.size,
            width: 800,
            height: 600,
            resourceType: 'image',
          },
        ],
      };
    };

    const mockCreateCloudMemory = async (_userId, payload) => {
      const created = {
        id: `67c00000000000000000000${cloudRecords.length + 1}`,
        userId: 'user-1',
        ...payload,
        photos: payload.photoIds.map((pid) => ({
          id: pid,
          secureUrl: `https://res.cloudinary.com/demo/image/upload/${pid}.jpg`,
        })),
      };
      cloudRecords.push(created);
      return created;
    };

    const preview1 = await buildLegacyMigrationPreview(
      { userId: 'user-1', cloudMemories: cloudRecords },
      {
        storage,
        getRawLegacyMemories: () => JSON.parse(storage.getItem('travelMapMemories')),
        getMemoryImageRecords: async () => imageRecordsMap,
      }
    );

    const firstRunReport = await executeLegacyMigration(
      { userId: 'user-1', preview: preview1, confirmed: true },
      {
        storage,
        uploadImages: mockUploadImages,
        createCloudMemory: mockCreateCloudMemory,
        getMemoryImageRecords: async () => imageRecordsMap,
      }
    );

    // First photo uploaded and checkpointed; second failed -> memory NOT created yet
    assert.equal(firstRunReport.migratedCount, 0);
    assert.equal(firstRunReport.failedCount, 1);
    assert.equal(firstRunReport.photosUploadedCount, 1);
    assert.equal(cloudRecords.length, 0);

    const checkpointAfterFail = readMigrationCheckpoint('user-1', storage);
    assert.ok(checkpointAfterFail.entries['mem-partial-retry'].uploadedPhotosByLocalId['img-p1']);
    assert.equal(checkpointAfterFail.entries['mem-partial-retry'].status, 'failed');

    // Retry: only photo 2 should upload now!
    shouldFailSecondPhoto = false;
    uploadedFilenames.length = 0;

    const preview2 = await buildLegacyMigrationPreview(
      { userId: 'user-1', cloudMemories: cloudRecords },
      {
        storage,
        getRawLegacyMemories: () => JSON.parse(storage.getItem('travelMapMemories')),
        getMemoryImageRecords: async () => imageRecordsMap,
      }
    );
    assert.equal(preview2.readyCount, 1);
    assert.equal(preview2.photosRequiringUploadCount, 1);

    const retryReport = await executeLegacyMigration(
      {
        userId: 'user-1',
        preview: preview2,
        targetIds: firstRunReport.failedItems.map((f) => f.id),
        confirmed: true,
      },
      {
        storage,
        uploadImages: mockUploadImages,
        createCloudMemory: mockCreateCloudMemory,
        getMemoryImageRecords: async () => imageRecordsMap,
      }
    );

    assert.equal(retryReport.migratedCount, 1);
    assert.equal(retryReport.failedCount, 0);
    assert.equal(retryReport.photosUploadedCount, 1);
    assert.equal(uploadedFilenames.length, 1); // Did NOT re-upload img-p1!
    assert.equal(cloudRecords.length, 1);
    assert.equal(cloudRecords[0].legacyLocalId, 'mem-partial-retry');
    assert.deepEqual(cloudRecords[0].tags, ['ghats', 'evening']);
    assert.equal(cloudRecords[0].photoIds.length, 2);

    // Re-running preview shows 0 ready and 1 already migrated
    const preview3 = await buildLegacyMigrationPreview(
      { userId: 'user-1', cloudMemories: cloudRecords },
      {
        storage,
        getRawLegacyMemories: () => JSON.parse(storage.getItem('travelMapMemories')),
        getMemoryImageRecords: async () => imageRecordsMap,
      }
    );
    assert.equal(preview3.alreadyMigratedCount, 1);
    assert.equal(preview3.readyCount, 0);

    // LocalStorage original data remains completely untouched
    assert.equal(storage.getItem('travelMapMemories'), originalSnapshot);

    // Merged UI list deduplicates cloud + legacy local without deleting localStorage
    const merged = mergeCloudAndLocalMemories(cloudRecords, legacyRows);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, cloudRecords[0].id);
  });
});
