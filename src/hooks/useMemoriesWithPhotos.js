import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MEMORIES_STORAGE_KEY,
  MEMORIES_CHANGE_EVENT,
  getAllMemories,
  deleteMemory,
} from '../utils/memoryStorage';
import {
  getMemoryImagesMap,
  deleteMemoryImages,
  revokeImageUrls,
} from '../utils/memoryImageStorage';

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
  const [memories, setMemories] = useState(() => getAllMemories());
  const [photoUrls, setPhotoUrls] = useState({});
  const activeUrlsRef = useRef({});

  const refreshMemories = useCallback(() => {
    setMemories(getAllMemories());
  }, []);

  useEffect(() => {
    const syncMemories = (event) => {
      if (
        !event ||
        event.type === MEMORIES_CHANGE_EVENT ||
        !event.key ||
        event.key === MEMORIES_STORAGE_KEY
      ) {
        setMemories(getAllMemories());
      }
    };

    window.addEventListener('storage', syncMemories);
    window.addEventListener(MEMORIES_CHANGE_EVENT, syncMemories);
    return () => {
      window.removeEventListener('storage', syncMemories);
      window.removeEventListener(MEMORIES_CHANGE_EVENT, syncMemories);
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;
    const allPhotoIds = memories.flatMap((memory) =>
      Array.isArray(memory.photoIds) ? memory.photoIds : []
    );

    const loadImages = async () => {
      const nextUrlMap = await getMemoryImagesMap(allPhotoIds);
      if (isCancelled) {
        revokeImageUrls(nextUrlMap);
        return;
      }

      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = nextUrlMap;
      setPhotoUrls(nextUrlMap);
    };

    loadImages();

    return () => {
      isCancelled = true;
    };
  }, [memories]);

  useEffect(() => {
    return () => {
      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = {};
    };
  }, []);

  const deleteMemoryWithImages = useCallback(async (memory) => {
    if (!memory || !memory.id) return;
    const photoIdsToDelete = Array.isArray(memory.photoIds) ? memory.photoIds : [];
    deleteMemory(memory.id);
    if (photoIdsToDelete.length > 0) {
      await deleteMemoryImages(photoIdsToDelete);
    }
    setMemories(getAllMemories());
  }, []);

  return {
    memories,
    photoUrls,
    refreshMemories,
    deleteMemoryWithImages,
  };
};
