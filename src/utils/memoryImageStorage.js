const DB_NAME = 'travelMapIndiaDB';
const DB_VERSION = 1;
const STORE_NAME = 'memoryImages';

const generatePhotoId = () => {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `img-${Date.now()}-${randomPart}`;
};

const openDatabase = () => {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
};

export const saveMemoryImages = async (files = []) => {
  const validFiles = Array.from(files).filter(
    (file) => file && typeof file === 'object' && typeof file.size === 'number'
  );
  if (validFiles.length === 0) {
    return [];
  }

  const db = await openDatabase();
  const createdAt = new Date().toISOString();
  const savedIds = [];

  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      validFiles.forEach((file) => {
        const id = generatePhotoId();
        savedIds.push(id);
        store.put({
          id,
          blob: file,
          name: file.name || 'photo',
          type: file.type || 'image/jpeg',
          size: file.size,
          createdAt,
        });
      });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save images in IndexedDB.'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB image save aborted.'));
    });

    return savedIds;
  } finally {
    db.close();
  }
};

export const getMemoryImageRecords = async (photoIds = []) => {
  const uniqueIds = Array.from(
    new Set(photoIds.filter((id) => typeof id === 'string' && id.trim()))
  );
  if (uniqueIds.length === 0) {
    return {};
  }

  let db;
  try {
    db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const recordMap = {};
      let pending = uniqueIds.length;

      uniqueIds.forEach((photoId) => {
        const req = store.get(photoId);
        req.onsuccess = () => {
          const record = req.result;
          if (record && record.blob) {
            recordMap[photoId] = {
              id: photoId,
              blob: record.blob,
              name: record.name || `${photoId}.jpg`,
              type: record.type || record.blob.type || 'image/jpeg',
              size: Number(record.size) || Number(record.blob.size) || 0,
              createdAt: record.createdAt || '',
            };
          }
          pending -= 1;
          if (pending === 0) {
            resolve(recordMap);
          }
        };
        req.onerror = () => {
          pending -= 1;
          if (pending === 0) {
            resolve(recordMap);
          }
        };
      });

      tx.onerror = () => reject(tx.error || new Error('Failed to read image records from IndexedDB.'));
    });
  } catch (error) {
    console.error('Error loading memory image records from IndexedDB:', error);
    return {};
  } finally {
    if (db) db.close();
  }
};

export const getMemoryImagesMap = async (photoIds = []) => {
  const uniqueIds = Array.from(
    new Set(photoIds.filter((id) => typeof id === 'string' && id.trim()))
  );
  if (uniqueIds.length === 0) {
    return {};
  }

  let db;
  try {
    db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const urlMap = {};
      let pending = uniqueIds.length;

      uniqueIds.forEach((photoId) => {
        const req = store.get(photoId);
        req.onsuccess = () => {
          const record = req.result;
          if (record && record.blob) {
            urlMap[photoId] = URL.createObjectURL(record.blob);
          }
          pending -= 1;
          if (pending === 0) {
            resolve(urlMap);
          }
        };
        req.onerror = () => {
          pending -= 1;
          if (pending === 0) {
            resolve(urlMap);
          }
        };
      });

      tx.onerror = () => reject(tx.error || new Error('Failed to read images from IndexedDB.'));
    });
  } catch (error) {
    console.error('Error loading memory images from IndexedDB:', error);
    return {};
  } finally {
    if (db) db.close();
  }
};

export const deleteMemoryImages = async (photoIds = []) => {
  const uniqueIds = Array.from(
    new Set(photoIds.filter((id) => typeof id === 'string' && id.trim()))
  );
  if (uniqueIds.length === 0) {
    return;
  }

  let db;
  try {
    db = await openDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      uniqueIds.forEach((photoId) => {
        store.delete(photoId);
      });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete images from IndexedDB.'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB image delete aborted.'));
    });
  } catch (error) {
    console.error('Error deleting memory images from IndexedDB:', error);
  } finally {
    if (db) db.close();
  }
};

export const revokeImageUrls = (urlMap = {}) => {
  Object.values(urlMap).forEach((url) => {
    if (typeof url === 'string' && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  });
};
