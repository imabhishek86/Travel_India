import { memoryApi } from '../services/api.js';

export const CLOUD_MEMORIES_CHANGE_EVENT = 'travelmap-cloud-memories-changed';
export const SYNC_BACKOFF_STEPS_MS = [5000, 15000, 30000, 60000];

export const normalizeCloudMemoryRecord = (item) => {
  if (!item || typeof item !== 'object') return null;
  const id = typeof item.id === 'string' ? item.id.trim() : String(item._id || '').trim();
  if (!id) return null;

  const photos = Array.isArray(item.photos) ? item.photos : [];
  const photoIds = Array.isArray(item.photoIds)
    ? item.photoIds.filter((pid) => typeof pid === 'string' && pid.trim())
    : [];

  return {
    id,
    userId: typeof item.userId === 'string' ? item.userId : String(item.userId || ''),
    locationId: typeof item.locationId === 'string' ? item.locationId : '',
    locationName: typeof item.locationName === 'string' ? item.locationName : 'Selected Location',
    stateName: typeof item.stateName === 'string' ? item.stateName : '',
    title: typeof item.title === 'string' ? item.title : '',
    description: typeof item.description === 'string' ? item.description : '',
    visitDate: typeof item.visitDate === 'string' ? item.visitDate : '',
    ...(typeof item.lat === 'number' && Number.isFinite(item.lat) ? { lat: item.lat } : {}),
    ...(typeof item.lng === 'number' && Number.isFinite(item.lng) ? { lng: item.lng } : {}),
    photoIds,
    photos,
    tags: Array.isArray(item.tags) ? item.tags : [],
    legacyLocalId: typeof item.legacyLocalId === 'string' ? item.legacyLocalId : '',
    clientRequestId: typeof item.clientRequestId === 'string' ? item.clientRequestId : '',
    source: 'cloud',
    createdAt: item.createdAt || '',
    updatedAt: item.updatedAt || '',
  };
};

export const mergeCloudAndLocalMemories = (cloudMemories = [], localMemories = []) => {
  const seenIds = new Set();
  const migratedLegacyIds = new Set();
  const merged = [];

  for (const item of cloudMemories) {
    if (!item || !item.id || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    if (typeof item.legacyLocalId === 'string' && item.legacyLocalId.trim()) {
      migratedLegacyIds.add(item.legacyLocalId.trim());
    }
    merged.push(item);
  }

  for (const item of localMemories) {
    if (!item || !item.id || seenIds.has(item.id) || migratedLegacyIds.has(item.id)) continue;
    seenIds.add(item.id);
    merged.push(item);
  }

  return merged;
};

export const createIsolatedCloudMemoryStore = (apiClient = memoryApi, { dispatchWindowEvents = false } = {}) => {
  const storeState = {
    ownerUserId: null,
    memories: [],
    hasLoadedOnce: false,
    isLoading: false,
    isSyncing: false,
    error: '',
    lastSyncedAt: null,
    lastSyncedMs: 0,
    consecutiveFailures: 0,
    nextRetryAtMs: 0,
    requestGeneration: 0,
    inFlightFetch: null,
    inFlightUserId: null,
    inFlightAbortController: null,
  };

  const listeners = new Set();

  const notifyChange = () => {
    listeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Ignore listener failure
      }
    });
    if (dispatchWindowEvents && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(CLOUD_MEMORIES_CHANGE_EVENT));
    }
  };

  const getSnapshot = () => ({
    ownerUserId: storeState.ownerUserId,
    memories: storeState.memories,
    hasLoadedOnce: storeState.hasLoadedOnce,
    isLoading: storeState.isLoading,
    isSyncing: storeState.isSyncing,
    error: storeState.error,
    lastSyncedAt: storeState.lastSyncedAt,
  });

  const subscribe = (listener) => {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const clearMemories = () => {
    const hadState =
      storeState.ownerUserId !== null ||
      storeState.memories.length > 0 ||
      storeState.hasLoadedOnce ||
      storeState.isLoading ||
      storeState.isSyncing ||
      Boolean(storeState.error) ||
      storeState.lastSyncedAt !== null;

    storeState.requestGeneration += 1;
    if (storeState.inFlightAbortController) {
      storeState.inFlightAbortController.abort();
    }

    storeState.ownerUserId = null;
    storeState.memories = [];
    storeState.hasLoadedOnce = false;
    storeState.isLoading = false;
    storeState.isSyncing = false;
    storeState.error = '';
    storeState.lastSyncedAt = null;
    storeState.lastSyncedMs = 0;
    storeState.consecutiveFailures = 0;
    storeState.nextRetryAtMs = 0;
    storeState.inFlightFetch = null;
    storeState.inFlightUserId = null;
    storeState.inFlightAbortController = null;

    if (hadState) {
      notifyChange();
    }
  };

  const clearError = () => {
    if (storeState.error) {
      storeState.error = '';
      notifyChange();
    }
  };

  const fetchMemories = async (userId, { force = false, silent = false } = {}) => {
    const normalizedUserId = typeof userId === 'string' ? userId.trim() : '';
    if (!normalizedUserId) {
      clearMemories();
      return [];
    }

    if (storeState.ownerUserId !== normalizedUserId) {
      storeState.requestGeneration += 1;
      if (storeState.inFlightAbortController) {
        storeState.inFlightAbortController.abort();
      }
      storeState.ownerUserId = normalizedUserId;
      storeState.memories = [];
      storeState.hasLoadedOnce = false;
      storeState.isLoading = false;
      storeState.isSyncing = false;
      storeState.error = '';
      storeState.lastSyncedAt = null;
      storeState.lastSyncedMs = 0;
      storeState.consecutiveFailures = 0;
      storeState.nextRetryAtMs = 0;
      storeState.inFlightFetch = null;
      storeState.inFlightUserId = null;
      storeState.inFlightAbortController = null;
    }

    if (!force && storeState.hasLoadedOnce) {
      return storeState.memories;
    }

    // Deduplicate concurrent fetches for the same user
    if (storeState.inFlightFetch && storeState.inFlightUserId === normalizedUserId) {
      return storeState.inFlightFetch;
    }

    const generation = storeState.requestGeneration;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    storeState.inFlightAbortController = controller;
    storeState.inFlightUserId = normalizedUserId;

    if (!silent || !storeState.hasLoadedOnce) {
      storeState.isLoading = true;
    }
    storeState.isSyncing = true;
    storeState.error = '';
    notifyChange();

    const requestPromise = apiClient
      .list(controller ? controller.signal : undefined)
      .then((response) => {
        if (
          storeState.requestGeneration !== generation ||
          storeState.ownerUserId !== normalizedUserId
        ) {
          return [];
        }
        const list = Array.isArray(response?.data)
          ? response.data.map(normalizeCloudMemoryRecord).filter(Boolean)
          : [];
        storeState.memories = list;
        storeState.hasLoadedOnce = true;
        storeState.error = '';
        storeState.consecutiveFailures = 0;
        storeState.nextRetryAtMs = 0;
        storeState.lastSyncedMs = Date.now();
        storeState.lastSyncedAt = new Date(storeState.lastSyncedMs).toISOString();
        return list;
      })
      .catch((error) => {
        if (error && error.code === 'REQUEST_ABORTED') {
          return storeState.memories;
        }
        if (
          storeState.requestGeneration === generation &&
          storeState.ownerUserId === normalizedUserId
        ) {
          storeState.consecutiveFailures += 1;
          const stepIndex = Math.min(
            storeState.consecutiveFailures - 1,
            SYNC_BACKOFF_STEPS_MS.length - 1
          );
          storeState.nextRetryAtMs = Date.now() + SYNC_BACKOFF_STEPS_MS[stepIndex];
          storeState.error =
            error?.message || 'Unable to load your saved cloud memories right now.';
        }
        return storeState.memories;
      })
      .finally(() => {
        if (storeState.requestGeneration === generation) {
          storeState.isLoading = false;
          storeState.isSyncing = false;
          storeState.inFlightFetch = null;
          storeState.inFlightUserId = null;
          storeState.inFlightAbortController = null;
          notifyChange();
        }
      });

    storeState.inFlightFetch = requestPromise;
    return requestPromise;
  };

  const syncIfStale = async (userId, { minIntervalMs = 5000 } = {}) => {
    const normalizedUserId = typeof userId === 'string' ? userId.trim() : '';
    if (!normalizedUserId) return [];
    if (storeState.inFlightFetch && storeState.inFlightUserId === normalizedUserId) {
      return storeState.inFlightFetch;
    }
    const now = Date.now();
    if (storeState.consecutiveFailures > 0 && now < storeState.nextRetryAtMs) {
      return storeState.memories;
    }
    const elapsed = now - storeState.lastSyncedMs;
    if (storeState.hasLoadedOnce && !storeState.error && elapsed < minIntervalMs) {
      return storeState.memories;
    }
    return fetchMemories(normalizedUserId, { force: true, silent: true });
  };

  const createMemory = async (userId, memoryPayload) => {
    const normalizedUserId = typeof userId === 'string' ? userId.trim() : '';
    const generation = storeState.requestGeneration;
    const response = await apiClient.create(memoryPayload);
    const created = normalizeCloudMemoryRecord(response?.data);
    if (!created) {
      throw new Error('Unexpected response while saving memory to server.');
    }

    if (storeState.requestGeneration !== generation && storeState.ownerUserId !== normalizedUserId) {
      return created;
    }

    if (normalizedUserId && storeState.ownerUserId !== normalizedUserId) {
      storeState.ownerUserId = normalizedUserId;
    }

    storeState.memories = [
      created,
      ...storeState.memories.filter((item) => item.id !== created.id),
    ];
    storeState.hasLoadedOnce = true;
    storeState.error = '';
    storeState.consecutiveFailures = 0;
    storeState.nextRetryAtMs = 0;
    storeState.lastSyncedMs = Date.now();
    storeState.lastSyncedAt = new Date(storeState.lastSyncedMs).toISOString();
    notifyChange();
    return created;
  };

  const updateMemory = async (memoryId, memoryPayload) => {
    const generation = storeState.requestGeneration;
    const targetOwnerId = storeState.ownerUserId;
    const response = await apiClient.update(memoryId, memoryPayload);
    const updated = normalizeCloudMemoryRecord(response?.data);
    if (!updated) {
      throw new Error('Unexpected response while updating memory on server.');
    }

    if (storeState.requestGeneration === generation && storeState.ownerUserId === targetOwnerId) {
      const exists = storeState.memories.some((item) => item.id === updated.id);
      storeState.memories = exists
        ? storeState.memories.map((item) => (item.id === updated.id ? updated : item))
        : [updated, ...storeState.memories];
      storeState.error = '';
      storeState.consecutiveFailures = 0;
      storeState.nextRetryAtMs = 0;
      storeState.lastSyncedMs = Date.now();
      storeState.lastSyncedAt = new Date(storeState.lastSyncedMs).toISOString();
      notifyChange();
    }
    return updated;
  };

  const removeMemory = async (memoryId) => {
    const generation = storeState.requestGeneration;
    const targetOwnerId = storeState.ownerUserId;
    const response = await apiClient.remove(memoryId);

    if (storeState.requestGeneration === generation && storeState.ownerUserId === targetOwnerId) {
      storeState.memories = storeState.memories.filter((item) => item.id !== memoryId);
      storeState.error = '';
      storeState.consecutiveFailures = 0;
      storeState.nextRetryAtMs = 0;
      storeState.lastSyncedMs = Date.now();
      storeState.lastSyncedAt = new Date(storeState.lastSyncedMs).toISOString();
      notifyChange();
    }
    return response?.data || null;
  };

  return {
    getSnapshot,
    subscribe,
    clearMemories,
    clearError,
    fetchMemories,
    syncIfStale,
    createMemory,
    updateMemory,
    removeMemory,
  };
};

const defaultStore = createIsolatedCloudMemoryStore(memoryApi, { dispatchWindowEvents: true });

export const getCloudMemorySnapshot = defaultStore.getSnapshot;
export const subscribeCloudMemories = defaultStore.subscribe;
export const clearCloudMemories = defaultStore.clearMemories;
export const clearCloudMemoriesError = defaultStore.clearError;
export const fetchCloudMemories = defaultStore.fetchMemories;
export const syncCloudMemoriesIfStale = defaultStore.syncIfStale;
export const createCloudMemory = defaultStore.createMemory;
export const updateCloudMemory = defaultStore.updateMemory;
export const deleteCloudMemory = defaultStore.removeMemory;
