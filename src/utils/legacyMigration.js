import { uploadApi } from '../services/api.js';
import {
  getRawLegacyMemories,
  resolveLocationId,
  resolveMemoryCoordinates,
  resolveMemoryStateName,
} from './memoryStorage.js';
import { getMemoryImageRecords } from './memoryImageStorage.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_FILE_SIZE_BYTES,
  MAX_PHOTOS_PER_MEMORY,
  MONGO_OBJECT_ID_PATTERN,
} from './memoryPhotoManager.js';
import { createCloudMemory, fetchCloudMemories } from './cloudMemoryStore.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MIGRATION_STATE_PREFIX = 'travelMapMigrationState:';

const getStorageSafe = (customStorage) => {
  if (customStorage) return customStorage;
  if (typeof sessionStorage !== 'undefined') return sessionStorage;
  return null;
};

export const readMigrationCheckpoint = (userId, customStorage = null) => {
  const storage = getStorageSafe(customStorage);
  if (!storage || !userId) return { ownerUserId: '', entries: {} };

  try {
    const raw = storage.getItem(`${MIGRATION_STATE_PREFIX}${userId}`);
    if (!raw) return { ownerUserId: userId, entries: {} };
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.entries !== 'object' ||
      (parsed.ownerUserId && parsed.ownerUserId !== userId)
    ) {
      return { ownerUserId: userId, entries: {} };
    }
    return { ownerUserId: userId, entries: parsed.entries };
  } catch {
    return { ownerUserId: userId, entries: {} };
  }
};

export const saveMigrationCheckpoint = (userId, checkpointState, customStorage = null) => {
  const storage = getStorageSafe(customStorage);
  if (!storage || !userId) return;

  try {
    storage.setItem(
      `${MIGRATION_STATE_PREFIX}${userId}`,
      JSON.stringify({
        ownerUserId: userId,
        entries: checkpointState?.entries || {},
      })
    );
  } catch (error) {
    console.error('Failed to persist migration checkpoint:', error);
  }
};

const clearCheckpointKeysFromStore = (storage, targetUserId = null) => {
  if (!storage || typeof storage.length !== 'number' || typeof storage.key !== 'function') {
    if (storage && targetUserId && typeof storage.removeItem === 'function') {
      storage.removeItem(`${MIGRATION_STATE_PREFIX}${targetUserId}`);
    }
    return;
  }

  const keysToRemove = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (typeof key === 'string' && key.startsWith(MIGRATION_STATE_PREFIX)) {
      if (!targetUserId || key === `${MIGRATION_STATE_PREFIX}${targetUserId}`) {
        keysToRemove.push(key);
      }
    }
  }
  for (const key of keysToRemove) {
    storage.removeItem(key);
  }
};

export const clearMigrationCheckpoints = (targetUserId = null, customStorage = null) => {
  try {
    if (customStorage) {
      clearCheckpointKeysFromStore(customStorage, targetUserId);
      return;
    }
    if (typeof sessionStorage !== 'undefined') {
      clearCheckpointKeysFromStore(sessionStorage, targetUserId);
    }
    if (typeof localStorage !== 'undefined') {
      // Also scrub any old localStorage checkpoint keys from earlier builds without touching travelMapMemories
      clearCheckpointKeysFromStore(localStorage, targetUserId);
    }
  } catch {
    // Ignore browser storage cleanup errors
  }
};

const normalizeTags = (tags) => {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const cleaned = [];
  for (const rawTag of tags) {
    if (typeof rawTag !== 'string') continue;
    const trimmed = rawTag.trim().slice(0, 40);
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      cleaned.push(trimmed);
    }
  }
  return cleaned;
};

const buildContentFingerprint = ({ locationId, title, visitDate, description }) => {
  const loc = String(locationId || '').trim().toLowerCase();
  const ttl = String(title || '').trim().toLowerCase();
  const dt = String(visitDate || '').trim();
  const desc = String(description || '').trim().toLowerCase();
  return `${loc}::${ttl}::${dt}::${desc}`;
};

const toUploadableFile = (record) => {
  if (!record || !record.blob) return null;
  const filename = record.name || `${record.id || 'photo'}.jpg`;
  const mimeType = record.type || record.blob.type || 'image/jpeg';

  if (typeof File !== 'undefined' && !(record.blob instanceof File)) {
    try {
      return new File([record.blob], filename, { type: mimeType });
    } catch {
      return record.blob;
    }
  }

  return record.blob;
};

const validateLegacyRecord = (rawRecord, imageRecordsMap, checkpointEntry) => {
  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { valid: false, reasons: ['Record is malformed and not a valid memory object.'] };
  }

  const reasons = [];
  const id = typeof rawRecord.id === 'string' ? rawRecord.id.trim() : '';
  const title = typeof rawRecord.title === 'string' ? rawRecord.title.trim() : '';
  const description = typeof rawRecord.description === 'string' ? rawRecord.description.trim() : '';
  const visitDate = typeof rawRecord.visitDate === 'string' ? rawRecord.visitDate.trim() : '';
  const locationId =
    typeof rawRecord.locationId === 'string' && rawRecord.locationId.trim()
      ? rawRecord.locationId.trim()
      : resolveLocationId({
          name: rawRecord.locationName,
          lat: rawRecord.lat,
          lng: rawRecord.lng,
        });
  const locationName =
    typeof rawRecord.locationName === 'string' && rawRecord.locationName.trim()
      ? rawRecord.locationName.trim()
      : '';

  if (!id) reasons.push('Missing legacy memory ID.');
  if (!locationId) reasons.push('Missing location identifier.');
  if (!locationName) reasons.push('Missing location name.');
  if (!title) reasons.push('Missing memory title.');
  if (!description) reasons.push('Missing description (required in MongoDB).');
  if (!DATE_PATTERN.test(visitDate)) {
    reasons.push('Missing or invalid visit date (must use YYYY-MM-DD).');
  }

  const photoIds = Array.isArray(rawRecord.photoIds)
    ? Array.from(new Set(rawRecord.photoIds.filter((pid) => typeof pid === 'string' && pid.trim()).map((pid) => pid.trim())))
    : [];

  if (photoIds.length > MAX_PHOTOS_PER_MEMORY) {
    reasons.push(`Exceeds ${MAX_PHOTOS_PER_MEMORY} photos per memory limit.`);
  }

  const uploadedPhotosByLocalId = checkpointEntry?.uploadedPhotosByLocalId || {};
  const pendingLocalPhotoIds = [];
  let checkpointedPhotoCount = 0;

  for (const pid of photoIds) {
    if (MONGO_OBJECT_ID_PATTERN.test(pid)) {
      continue;
    }

    if (uploadedPhotosByLocalId[pid]?.id) {
      checkpointedPhotoCount += 1;
      continue;
    }

    const rec = imageRecordsMap[pid];
    if (!rec || !rec.blob) {
      reasons.push(`Photo "${pid}" is missing from browser IndexedDB storage.`);
      continue;
    }

    const mime = String(rec.type || rec.blob.type || '').toLowerCase().trim();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
      reasons.push(`Photo "${rec.name || pid}" has unsupported format (${mime || 'unknown'}).`);
      continue;
    }

    const byteSize = Number(rec.size) || Number(rec.blob.size) || 0;
    if (byteSize <= 0 || byteSize > MAX_IMAGE_FILE_SIZE_BYTES) {
      reasons.push(`Photo "${rec.name || pid}" exceeds the 10 MB size limit or is empty.`);
      continue;
    }

    pendingLocalPhotoIds.push(pid);
  }

  const coords = resolveMemoryCoordinates({ ...rawRecord, locationId, locationName });
  const stateName = resolveMemoryStateName({
    ...rawRecord,
    locationId,
    locationName,
    ...(coords || {}),
  });

  return {
    valid: reasons.length === 0,
    reasons,
    normalizedMemory: {
      id,
      locationId,
      locationName: locationName || 'Selected Location',
      stateName,
      title,
      description,
      visitDate,
      ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      tags: normalizeTags(rawRecord.tags),
      photoIds,
      photos: Array.isArray(rawRecord.photos) ? rawRecord.photos : [],
      createdAt: rawRecord.createdAt || '',
      updatedAt: rawRecord.updatedAt || '',
    },
    pendingLocalPhotoIds,
    checkpointedPhotoCount,
  };
};

export const analyzeLegacyMigration = ({
  userId,
  cloudMemories = [],
  rawLocalMemories = [],
  imageRecordsMap = {},
  checkpoint = null,
}) => {
  const safeCheckpoint = checkpoint || readMigrationCheckpoint(userId);
  const cloudByLegacyId = new Map();
  const cloudById = new Map();
  const cloudByFingerprint = new Map();

  for (const cloudMem of cloudMemories) {
    if (!cloudMem || typeof cloudMem !== 'object') continue;
    if (cloudMem.id) cloudById.set(cloudMem.id, cloudMem);
    if (typeof cloudMem.legacyLocalId === 'string' && cloudMem.legacyLocalId.trim()) {
      cloudByLegacyId.set(cloudMem.legacyLocalId.trim(), cloudMem);
    }
    cloudByFingerprint.set(buildContentFingerprint(cloudMem), cloudMem);
  }

  const alreadyMigrated = [];
  const readyToMigrate = [];
  const potentialDuplicates = [];
  const invalidRecords = [];
  const seenLocalIds = new Set();
  const seenBatchFingerprints = new Map();
  let photosRequiringUploadCount = 0;

  for (let index = 0; index < rawLocalMemories.length; index += 1) {
    const raw = rawLocalMemories[index];
    const rawId = raw && typeof raw.id === 'string' ? raw.id.trim() : '';
    const checkpointEntry = rawId ? safeCheckpoint.entries?.[rawId] : null;

    if (rawId && seenLocalIds.has(rawId)) {
      potentialDuplicates.push({
        id: rawId,
        title: raw?.title || 'Untitled memory',
        reason: 'Duplicate local record ID found in localStorage.',
      });
      continue;
    }
    if (rawId) seenLocalIds.add(rawId);

    const matchedCloudByLegacy = rawId ? cloudByLegacyId.get(rawId) : null;
    const matchedCloudByCheckpoint = checkpointEntry?.migratedMemoryId
      ? cloudById.get(checkpointEntry.migratedMemoryId)
      : null;

    if (matchedCloudByLegacy || matchedCloudByCheckpoint) {
      alreadyMigrated.push({
        localId: rawId,
        cloudId: (matchedCloudByLegacy || matchedCloudByCheckpoint).id,
        title: raw?.title || 'Untitled memory',
        visitDate: raw?.visitDate || '',
      });
      continue;
    }

    const validation = validateLegacyRecord(raw, imageRecordsMap, checkpointEntry);
    if (!validation.valid) {
      invalidRecords.push({
        id: rawId || `row-${index + 1}`,
        title: raw?.title || 'Untitled memory',
        locationName: raw?.locationName || '',
        visitDate: raw?.visitDate || '',
        reasons: validation.reasons,
      });
      continue;
    }

    const fingerprint = buildContentFingerprint(validation.normalizedMemory);
    const matchingCloud = cloudByFingerprint.get(fingerprint);
    if (matchingCloud) {
      potentialDuplicates.push({
        id: validation.normalizedMemory.id,
        title: validation.normalizedMemory.title,
        visitDate: validation.normalizedMemory.visitDate,
        locationName: validation.normalizedMemory.locationName,
        reason: `Matches existing cloud memory "${matchingCloud.title}" on ${matchingCloud.visitDate}.`,
      });
      continue;
    }

    if (seenBatchFingerprints.has(fingerprint)) {
      potentialDuplicates.push({
        id: validation.normalizedMemory.id,
        title: validation.normalizedMemory.title,
        visitDate: validation.normalizedMemory.visitDate,
        locationName: validation.normalizedMemory.locationName,
        reason: 'Duplicate entry within legacy localStorage data.',
      });
      continue;
    }
    seenBatchFingerprints.set(fingerprint, validation.normalizedMemory.id);

    photosRequiringUploadCount += validation.pendingLocalPhotoIds.length;
    readyToMigrate.push({
      id: validation.normalizedMemory.id,
      memory: validation.normalizedMemory,
      pendingLocalPhotoIds: validation.pendingLocalPhotoIds,
      checkpointedPhotoCount: validation.checkpointedPhotoCount,
      previousError: checkpointEntry?.status === 'failed' ? checkpointEntry.lastError || '' : '',
    });
  }

  return {
    totalLegacyMemories: rawLocalMemories.length,
    alreadyMigratedCount: alreadyMigrated.length,
    readyCount: readyToMigrate.length,
    photosRequiringUploadCount,
    potentialDuplicatesCount: potentialDuplicates.length,
    invalidRecordsCount: invalidRecords.length,
    alreadyMigrated,
    readyToMigrate,
    potentialDuplicates,
    invalidRecords,
  };
};

export const buildLegacyMigrationPreview = async (
  { userId, cloudMemories = null } = {},
  deps = {}
) => {
  const readRaw = deps.getRawLegacyMemories || getRawLegacyMemories;
  const readImages = deps.getMemoryImageRecords || getMemoryImageRecords;
  const loadCloud = deps.fetchCloudMemories || fetchCloudMemories;

  const rawLocalMemories = readRaw();
  const allLegacyPhotoIds = [];
  for (const item of rawLocalMemories) {
    if (!item || !Array.isArray(item.photoIds)) continue;
    for (const pid of item.photoIds) {
      if (typeof pid === 'string' && pid.trim() && !MONGO_OBJECT_ID_PATTERN.test(pid.trim())) {
        allLegacyPhotoIds.push(pid.trim());
      }
    }
  }

  const [imageRecordsMap, resolvedCloud] = await Promise.all([
    readImages(allLegacyPhotoIds),
    Array.isArray(cloudMemories) ? Promise.resolve(cloudMemories) : userId ? loadCloud(userId, { force: true }) : Promise.resolve([]),
  ]);

  const checkpoint = readMigrationCheckpoint(userId, deps.storage);
  const analysis = analyzeLegacyMigration({
    userId,
    cloudMemories: resolvedCloud,
    rawLocalMemories,
    imageRecordsMap,
    checkpoint,
  });

  return {
    ...analysis,
    imageRecordsMap,
  };
};

export const executeLegacyMigration = async (
  {
    userId,
    preview,
    targetIds = null,
    confirmed = false,
    signal,
    onProgress,
  } = {},
  deps = {}
) => {
  if (!confirmed) {
    throw new Error('Explicit user confirmation is required before starting migration.');
  }

  const normalizedUserId = typeof userId === 'string' ? userId.trim() : '';
  if (!normalizedUserId) {
    throw new Error('Please sign in to migrate memories to your MongoDB account.');
  }

  if (!preview || !Array.isArray(preview.readyToMigrate)) {
    throw new Error('Migration preview is missing. Refresh preview before starting.');
  }

  const uploadImagesFn = deps.uploadImages || uploadApi.uploadImages;
  const createCloudMemoryFn = deps.createCloudMemory || createCloudMemory;
  const readImagesFn = deps.getMemoryImageRecords || getMemoryImageRecords;
  const customStorage = deps.storage || null;

  const targetIdSet = Array.isArray(targetIds) && targetIds.length > 0 ? new Set(targetIds) : null;
  const itemsToRun = targetIdSet
    ? preview.readyToMigrate.filter((item) => targetIdSet.has(item.id))
    : preview.readyToMigrate;

  const checkpoint = readMigrationCheckpoint(normalizedUserId, customStorage);
  const imageRecordsMap = preview.imageRecordsMap || (await readImagesFn([]));

  const report = {
    totalAttempted: itemsToRun.length,
    migratedCount: 0,
    alreadyExistedCount: 0,
    failedCount: 0,
    photosUploadedCount: 0,
    aborted: false,
    migratedItems: [],
    failedItems: [],
  };

  for (let i = 0; i < itemsToRun.length; i += 1) {
    const item = itemsToRun[i];
    const mem = item.memory;

    if (signal && signal.aborted) {
      report.aborted = true;
      break;
    }

    if (typeof onProgress === 'function') {
      onProgress({
        currentIndex: i + 1,
        total: itemsToRun.length,
        currentTitle: mem.title,
        migratedCount: report.migratedCount,
        failedCount: report.failedCount,
        photosUploadedCount: report.photosUploadedCount,
      });
    }

    const entry = checkpoint.entries[mem.id] || {
      uploadedPhotosByLocalId: {},
      migratedMemoryId: null,
      status: 'pending',
      lastError: '',
      updatedAt: '',
    };
    checkpoint.entries[mem.id] = entry;

    try {
      // 1. Upload each un-checkpointed legacy IndexedDB photo one by one for safe resumability
      for (const localPhotoId of mem.photoIds) {
        if (MONGO_OBJECT_ID_PATTERN.test(localPhotoId)) {
          continue;
        }
        if (entry.uploadedPhotosByLocalId[localPhotoId]?.id) {
          continue;
        }

        const imageRecord = imageRecordsMap[localPhotoId];
        const uploadFile = toUploadableFile(imageRecord);
        if (!uploadFile) {
          throw new Error(`IndexedDB photo "${localPhotoId}" is unavailable for upload.`);
        }

        const uploadResponse = await uploadImagesFn([uploadFile], { signal });
        const uploadedPhoto = Array.isArray(uploadResponse?.data) ? uploadResponse.data[0] : null;
        if (!uploadedPhoto || !uploadedPhoto.id) {
          throw new Error(`Upload did not return valid metadata for photo "${imageRecord.name || localPhotoId}".`);
        }

        entry.uploadedPhotosByLocalId[localPhotoId] = uploadedPhoto;
        entry.updatedAt = new Date().toISOString();
        saveMigrationCheckpoint(normalizedUserId, checkpoint, customStorage);
        report.photosUploadedCount += 1;
      }

      // 2. Assemble ordered MongoDB Photo IDs
      const finalPhotoIds = mem.photoIds.map((pid) => {
        if (MONGO_OBJECT_ID_PATTERN.test(pid)) {
          return pid;
        }
        const uploaded = entry.uploadedPhotosByLocalId[pid];
        if (!uploaded || !uploaded.id) {
          throw new Error(`Missing uploaded photo reference for "${pid}".`);
        }
        return uploaded.id;
      });

      // 3. Create idempotent Memory record in MongoDB
      const created = await createCloudMemoryFn(normalizedUserId, {
        legacyLocalId: mem.id,
        locationId: mem.locationId,
        locationName: mem.locationName,
        stateName: mem.stateName || '',
        ...(typeof mem.lat === 'number' ? { lat: mem.lat } : {}),
        ...(typeof mem.lng === 'number' ? { lng: mem.lng } : {}),
        title: mem.title,
        description: mem.description,
        visitDate: mem.visitDate,
        tags: mem.tags || [],
        photoIds: finalPhotoIds,
      });

      entry.migratedMemoryId = created.id;
      entry.status = 'completed';
      entry.lastError = '';
      entry.updatedAt = new Date().toISOString();
      saveMigrationCheckpoint(normalizedUserId, checkpoint, customStorage);

      report.migratedCount += 1;
      report.migratedItems.push({
        localId: mem.id,
        cloudId: created.id,
        title: mem.title,
      });
    } catch (error) {
      const errorMessage = error?.message || 'Failed to migrate memory.';
      entry.status = 'failed';
      entry.lastError = errorMessage;
      entry.updatedAt = new Date().toISOString();
      saveMigrationCheckpoint(normalizedUserId, checkpoint, customStorage);

      report.failedCount += 1;
      report.failedItems.push({
        id: mem.id,
        title: mem.title,
        error: errorMessage,
        status: error?.status || 0,
      });

      if (error && (error.code === 'REQUEST_ABORTED' || error.status === 401)) {
        report.aborted = true;
        break;
      }
    }
  }

  return report;
};
