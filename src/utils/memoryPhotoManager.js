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

const CLOUDINARY_DELIVERY_TRANSFORMS = {
  thumbnail: 'f_auto,q_auto,c_fill,w_120,h_120',
  'map-thumbnail': 'f_auto,q_auto,c_fill,w_120,h_120',
  card: 'f_auto,q_auto,c_limit,w_800',
  'card-preview': 'f_auto,q_auto,c_limit,w_800',
};

const CLOUDINARY_UPLOAD_PATH_SEGMENT = '/image/upload/';

export const getOptimizedPhotoUrl = (url, variant = 'card') => {
  if (typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:')) {
    return url;
  }

  const normalizedVariant = typeof variant === 'string' ? variant.trim().toLowerCase() : 'card';
  if (normalizedVariant === 'original') {
    return trimmed;
  }

  const transform = CLOUDINARY_DELIVERY_TRANSFORMS[normalizedVariant] || CLOUDINARY_DELIVERY_TRANSFORMS.card;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
      return url;
    }

    const segmentIndex = parsed.pathname.indexOf(CLOUDINARY_UPLOAD_PATH_SEGMENT);
    if (segmentIndex === -1) {
      return url;
    }

    const prefix = parsed.pathname.slice(0, segmentIndex + CLOUDINARY_UPLOAD_PATH_SEGMENT.length);
    const suffix = parsed.pathname.slice(segmentIndex + CLOUDINARY_UPLOAD_PATH_SEGMENT.length);
    if (!suffix || suffix.startsWith(`${transform}/`)) {
      return trimmed;
    }

    return `${parsed.origin}${prefix}${transform}/${suffix}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
};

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

export const extractCloudPhotoUrls = (memories = []) => {
  const cloudUrlMap = {};

  for (const memory of memories) {
    if (!memory || typeof memory !== 'object' || !Array.isArray(memory.photos)) continue;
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

  return cloudUrlMap;
};

export const collectLocalPhotoIds = (memories = [], existingCloudUrlMap = null) => {
  const cloudUrlMap = existingCloudUrlMap || extractCloudPhotoUrls(memories);
  const seenLocalIds = new Set();

  for (const memory of memories) {
    if (!memory || typeof memory !== 'object' || !Array.isArray(memory.photoIds)) continue;
    for (const photoId of memory.photoIds) {
      if (typeof photoId !== 'string' || !photoId.trim()) continue;
      const normalized = photoId.trim();
      if (!cloudUrlMap[normalized] && !MONGO_OBJECT_ID_PATTERN.test(normalized)) {
        seenLocalIds.add(normalized);
      }
    }
  }

  return Array.from(seenLocalIds).sort();
};

export const resolveLocalMemoryPhotoUrls = async (memories = []) => {
  const localPhotoIds = collectLocalPhotoIds(memories);
  if (localPhotoIds.length === 0) {
    return {};
  }
  return getMemoryImagesMap(localPhotoIds);
};

export const resolveMemoriesPhotoUrls = async (memories = []) => {
  const cloudUrlMap = extractCloudPhotoUrls(memories);
  const localPhotoIds = collectLocalPhotoIds(memories, cloudUrlMap);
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

export const saveEditedMemoryWithPhotoCleanup = async ({
  originalPhotoIds = [],
  nextPhotoIds = [],
  cloudPhotos = [],
  performUpdate,
  performPhotoDelete = deleteMemoryPhotosByIds,
}) => {
  const safeOriginalIds = Array.isArray(originalPhotoIds) ? originalPhotoIds : [];
  const safeNextIds = Array.isArray(nextPhotoIds) ? nextPhotoIds : [];
  const removedPhotoIds = safeOriginalIds.filter((id) => !safeNextIds.includes(id));

  const updated = await performUpdate();
  if (!updated) {
    throw new Error('Could not find the memory to update.');
  }

  let cleanupError = null;
  if (removedPhotoIds.length > 0) {
    try {
      await performPhotoDelete({
        photoIds: removedPhotoIds,
        cloudPhotos: Array.isArray(cloudPhotos) ? cloudPhotos : [],
      });
    } catch (error) {
      cleanupError = error;
    }
  }

  return { updated, removedPhotoIds, cleanupError };
};
