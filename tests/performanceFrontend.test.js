import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getOptimizedPhotoUrl,
  extractCloudPhotoUrls,
  collectLocalPhotoIds,
} from '../src/utils/memoryPhotoManager.js';
import { isSafeMarkerImageUrl } from '../src/utils/urlSecurity.js';

describe('Step 11.14.2 – Frontend Performance Optimizations', () => {
  it('optimizes only verified res.cloudinary.com /image/upload URLs per variant and preserves others unchanged', () => {
    const originalCloudUrl =
      'https://res.cloudinary.com/travelmap-demo/image/upload/v1730000000/travelmap-india/users/u1/memories/taj.jpg';

    const thumbUrl = getOptimizedPhotoUrl(originalCloudUrl, 'thumbnail');
    assert.equal(
      thumbUrl,
      'https://res.cloudinary.com/travelmap-demo/image/upload/f_auto,q_auto,c_fill,w_120,h_120/v1730000000/travelmap-india/users/u1/memories/taj.jpg'
    );
    assert.equal(isSafeMarkerImageUrl(thumbUrl), true);

    const cardUrl = getOptimizedPhotoUrl(originalCloudUrl, 'card');
    assert.equal(
      cardUrl,
      'https://res.cloudinary.com/travelmap-demo/image/upload/f_auto,q_auto,c_limit,w_800/v1730000000/travelmap-india/users/u1/memories/taj.jpg'
    );

    // Idempotent when transform already exists
    assert.equal(getOptimizedPhotoUrl(cardUrl, 'card'), cardUrl);

    // Original variant returns original URL
    assert.equal(getOptimizedPhotoUrl(originalCloudUrl, 'original'), originalCloudUrl);

    // Non-Cloudinary, blob, lookalike host, and invalid URLs stay untouched
    const blobUrl = 'blob:http://localhost:5173/1234-5678-9abc';
    assert.equal(getOptimizedPhotoUrl(blobUrl, 'thumbnail'), blobUrl);

    const nonCloudinary = 'https://images.example.com/image/upload/v1/taj.jpg';
    assert.equal(getOptimizedPhotoUrl(nonCloudinary, 'card'), nonCloudinary);

    const lookalike = 'https://evil-res.cloudinary.com/demo/image/upload/v1/taj.jpg';
    assert.equal(getOptimizedPhotoUrl(lookalike, 'card'), lookalike);

    assert.equal(getOptimizedPhotoUrl('javascript:alert(1)', 'thumbnail'), 'javascript:alert(1)');
    assert.equal(getOptimizedPhotoUrl('', 'card'), '');
    assert.equal(getOptimizedPhotoUrl(null, 'card'), null);
  });

  it('separates cloud photo URL extraction from local IndexedDB photo IDs', () => {
    const baseLocalMemory = {
      id: 'mem-local-1',
      photoIds: ['local_photo_1', 'local_photo_2'],
    };
    const cloudMemoryA = {
      id: '680000000000000000000001',
      photoIds: ['6800000000000000000000a1'],
      photos: [
        {
          id: '6800000000000000000000a1',
          secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/a1.jpg',
        },
      ],
    };
    const cloudMemoryB = {
      id: '680000000000000000000002',
      photoIds: ['6800000000000000000000b1'],
      photos: [
        {
          id: '6800000000000000000000b1',
          secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/b1.jpg',
        },
      ],
    };

    const cloudMapBefore = extractCloudPhotoUrls([baseLocalMemory, cloudMemoryA]);
    assert.deepEqual(cloudMapBefore, {
      '6800000000000000000000a1': 'https://res.cloudinary.com/demo/image/upload/v1/a1.jpg',
    });

    const localIdsBefore = collectLocalPhotoIds([baseLocalMemory, cloudMemoryA], cloudMapBefore);
    assert.deepEqual(localIdsBefore, ['local_photo_1', 'local_photo_2']);

    // Adding a second cloud memory updates cloudUrlMap but leaves local IndexedDB photo IDs identical
    const cloudMapAfter = extractCloudPhotoUrls([baseLocalMemory, cloudMemoryA, cloudMemoryB]);
    const localIdsAfter = collectLocalPhotoIds(
      [baseLocalMemory, cloudMemoryA, cloudMemoryB],
      cloudMapAfter
    );

    assert.deepEqual(cloudMapAfter, {
      '6800000000000000000000a1': 'https://res.cloudinary.com/demo/image/upload/v1/a1.jpg',
      '6800000000000000000000b1': 'https://res.cloudinary.com/demo/image/upload/v1/b1.jpg',
    });
    assert.deepEqual(localIdsAfter, localIdsBefore);
  });
});
