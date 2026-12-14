import { uploadApi } from '../services/api.js';
import { getMemoryImagesMap, deleteMemoryImages } from './memoryImageStorage.js';

export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGES_PER_UPLOAD = 10;
export const MAX_PHOTOS_PER_MEMORY = 20;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const MONGO_OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const isCloudPhotoId = (photoId, cloudPhotos = []) => {
  if (typeof photoId !== 'string' || !photoId.trim()) {
    return false;
  }
  const normalized = photoId.trim();
  if (Array.isArray(cloudPhotos) && cloudPhotos.some((p) => p && p.id === normalized)) {
    return true;
  }
  return MONGO_OBJECT_ID_PATTERN.test(normalized);
};

export const validateImageFileSelection = (file) => {
  if (!file || typeof file !== 'object') {
    return 'Invalid file selected.';
  }

  const mime = typeof file.type === 'string' ? file.type.toLowerCase().trim() : '';
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return `"${file.name || 'File'}" is not a supported image format. Use JPEG, PNG, WebP, or AVIF.`;
  }

  if (Number(file.size) > MAX_IMAGE_FILE_SIZE_BYTES) {
    return `"${file.name || 'File'}" exceeds the 10 MB per-image limit.`;
  }

  return '';
};

export const resolveMemoriesPhotoUrls = async (memories = []) => {
  const cloudUrlMap = {};
  const localPhotoIds = [];

  for (const memory of memories) {
    if (!memory || typeof memory !== 'object') continue;

    if (Array.isArray(memory.photos)) {
      for (const photo of memory.photos) {
        if (
          photo &&
          typeof photo.id === 'string' &&
          photo.id.trim() &&
          typeof photo.secureUrl === 'string' &&
          photo.secureUrl.startsWith('https://')
        ) {
          cloudUrlMap[photo.id.trim()] = photo.secureUrl;
        }
      }
    }

    if (Array.isArray(memory.photoIds)) {
      for (const photoId of memory.photoIds) {
        if (typeof photoId !== 'string' || !photoId.trim()) continue;
        const normalized = photoId.trim();
        if (!cloudUrlMap[normalized] && !MONGO_OBJECT_ID_PATTERN.test(normalized)) {
          localPhotoIds.push(normalized);
        }
      }
    }
  }

  const localUrlMap = localPhotoIds.length > 0 ? await getMemoryImagesMap(localPhotoIds) : {};
  return {
    ...localUrlMap,
    ...cloudUrlMap,
  };
};

export const deleteMemoryPhotosByIds = async ({ photoIds = [], cloudPhotos = [] } = {}) => {
  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(photoIds) ? photoIds : [])
        .filter((id) => typeof id === 'string' && id.trim())
        .map((id) => id.trim())
    )
  );

  if (uniqueIds.length === 0) {
    return;
  }

  const cloudIds = [];
  const localIds = [];

  for (const id of uniqueIds) {
    if (isCloudPhotoId(id, cloudPhotos)) {
      cloudIds.push(id);
    } else {
      localIds.push(id);
    }
  }

  if (cloudIds.length > 0) {
    for (const cloudId of cloudIds) {
      try {
        await uploadApi.deleteImage(cloudId);
      } catch (error) {
        // Ignore already-deleted assets (404), propagate auth/ownership/server errors
        if (error && error.status === 404) {
          continue;
        }
        throw error;
      }
    }
  }

  if (localIds.length > 0) {
    await deleteMemoryImages(localIds);
  }
};
