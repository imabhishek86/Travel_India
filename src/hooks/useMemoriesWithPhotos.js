import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAuth } from './useAuth';
import {
  MEMORIES_STORAGE_KEY,
  MEMORIES_CHANGE_EVENT,
  getAllMemories,
  deleteMemory,
} from '../utils/memoryStorage';
import { revokeImageUrls, getMemoryImagesMap } from '../utils/memoryImageStorage';
import {
  MONGO_OBJECT_ID_PATTERN,
  extractCloudPhotoUrls,
  collectLocalPhotoIds,
  deleteMemoryPhotosByIds,
} from '../utils/memoryPhotoManager';
import {
  subscribeCloudMemories,
  getCloudMemorySnapshot,
  fetchCloudMemories,
  syncCloudMemoriesIfStale,
  clearCloudMemories,
  clearCloudMemoriesError,
  deleteCloudMemory,
  mergeCloudAndLocalMemories,
} from '../utils/cloudMemoryStore';

export const formatMemoryDate = (visitDate) => {
  if (!visitDate) return 'Date not recorded';
  const parsed = new Date(`${visitDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return visitDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const useMemoriesWithPhotos = () => {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id || '';

  const [localMemories, setLocalMemories] = useState(() => getAllMemories());
  const [cloudSnapshot, setCloudSnapshot] = useState(() => getCloudMemorySnapshot());
  const [localPhotoUrls, setLocalPhotoUrls] = useState({});
  const activeUrlsRef = useRef({});

  const refreshMemories = useCallback(async () => {
    setLocalMemories(getAllMemories());
    if (isAuthenticated && userId) {
      await fetchCloudMemories(userId, { force: true });
    }
  }, [isAuthenticated, userId]);

  useEffect(() => {
    const syncLocalMemories = (event) => {
      if (
        !event ||
        event.type === MEMORIES_CHANGE_EVENT ||
        !event.key ||
        event.key === MEMORIES_STORAGE_KEY
      ) {
        setLocalMemories(getAllMemories());
      }
    };

    const unsubscribeCloud = subscribeCloudMemories(() => {
      setCloudSnapshot(getCloudMemorySnapshot());
    });

    window.addEventListener('storage', syncLocalMemories);
    window.addEventListener(MEMORIES_CHANGE_EVENT, syncLocalMemories);
    return () => {
      unsubscribeCloud();
      window.removeEventListener('storage', syncLocalMemories);
      window.removeEventListener(MEMORIES_CHANGE_EVENT, syncLocalMemories);
    };
  }, []);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (isAuthenticated && userId) {
      fetchCloudMemories(userId);
    } else {
      clearCloudMemories();
    }
  }, [isAuthLoading, isAuthenticated, userId]);

  // Multi-device & offline recovery synchronization on focus, tab visibility, or reconnect
  useEffect(() => {
    if (isAuthLoading || !isAuthenticated || !userId) {
      return undefined;
    }

    const handleSyncTrigger = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      syncCloudMemoriesIfStale(userId, { minIntervalMs: 5000 });
    };

    const handleOnline = () => {
      fetchCloudMemories(userId, { force: true, silent: true });
    };

    window.addEventListener('focus', handleSyncTrigger);
    window.addEventListener('online', handleOnline);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleSyncTrigger);
    }

    return () => {
      window.removeEventListener('focus', handleSyncTrigger);
      window.removeEventListener('online', handleOnline);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleSyncTrigger);
      }
    };
  }, [isAuthLoading, isAuthenticated, userId]);

  const activeCloudMemories = useMemo(() => {
    if (!isAuthenticated || !userId || cloudSnapshot.ownerUserId !== userId) {
      return [];
    }
    return cloudSnapshot.memories;
  }, [isAuthenticated, userId, cloudSnapshot]);

  const memories = useMemo(
    () => mergeCloudAndLocalMemories(activeCloudMemories, localMemories),
    [activeCloudMemories, localMemories]
  );

  const cloudPhotoUrls = useMemo(() => extractCloudPhotoUrls(memories), [memories]);

  const localPhotoIds = useMemo(
    () => collectLocalPhotoIds(memories, cloudPhotoUrls),
    [memories, cloudPhotoUrls]
  );

  const localPhotoIdsJson = useMemo(() => JSON.stringify(localPhotoIds), [localPhotoIds]);

  useEffect(() => {
    let isCancelled = false;
    const localIdsToLoad = JSON.parse(localPhotoIdsJson);

    if (localIdsToLoad.length === 0) {
      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = {};
      return undefined;
    }

    const loadLocalImages = async () => {
      const nextLocalUrlMap = await getMemoryImagesMap(localIdsToLoad);
      if (isCancelled) {
        revokeImageUrls(nextLocalUrlMap);
        return;
      }

      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = nextLocalUrlMap;
      setLocalPhotoUrls(nextLocalUrlMap);
    };

    loadLocalImages();

    return () => {
      isCancelled = true;
    };
  }, [localPhotoIdsJson]);

  const photoUrls = useMemo(
    () => ({
      ...(localPhotoIds.length > 0 ? localPhotoUrls : {}),
      ...cloudPhotoUrls,
    }),
    [localPhotoIds.length, localPhotoUrls, cloudPhotoUrls]
  );

  useEffect(() => {
    return () => {
      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = {};
    };
  }, []);

  const deleteMemoryWithImages = useCallback(async (memory) => {
    if (!memory || !memory.id) return;

    const isCloudRecord =
      memory.source === 'cloud' || MONGO_OBJECT_ID_PATTERN.test(String(memory.id || ''));

    if (isCloudRecord) {
      await deleteCloudMemory(memory.id);
      return;
    }

    const photoIdsToDelete = Array.isArray(memory.photoIds) ? memory.photoIds : [];
    if (photoIdsToDelete.length > 0) {
      await deleteMemoryPhotosByIds({
        photoIds: photoIdsToDelete,
        cloudPhotos: Array.isArray(memory.photos) ? memory.photos : [],
      });
    }
    deleteMemory(memory.id);
    setLocalMemories(getAllMemories());
  }, []);

  const isCloudSynced = Boolean(
    !isAuthLoading &&
      isAuthenticated &&
      userId &&
      cloudSnapshot.ownerUserId === userId &&
      cloudSnapshot.hasLoadedOnce
  );

  return {
    memories,
    cloudMemories: activeCloudMemories,
    localMemories,
    photoUrls,
    isLoadingMemories: Boolean(
      isAuthLoading || (isAuthenticated && (!isCloudSynced && cloudSnapshot.isLoading))
    ),
    isSyncingMemories: Boolean(isAuthenticated && cloudSnapshot.isSyncing),
    isCloudSynced,
    lastSyncedAt: isCloudSynced ? cloudSnapshot.lastSyncedAt : null,
    memoriesError: isAuthenticated ? cloudSnapshot.error : '',
    clearMemoriesError: clearCloudMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  };
};
