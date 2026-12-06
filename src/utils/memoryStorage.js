import { DEFAULT_DEMO_LOCATIONS } from '../data/locations.js';

export const MEMORIES_STORAGE_KEY = 'travelMapMemories';
export const MEMORIES_CHANGE_EVENT = 'travelmap-memories-changed';

const notifyMemoriesChange = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(MEMORIES_CHANGE_EVENT));
  }
};

const generateMemoryId = () => {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `mem-${Date.now()}-${randomPart}`;
};

const readLocationsReadOnly = () => {
  try {
    const raw = localStorage.getItem('travelMapLocations');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (error) {
    console.error('Error reading travelMapLocations for memory association:', error);
  }
  return DEFAULT_DEMO_LOCATIONS;
};

const getCoordLocationKey = (location) => {
  if (!location || typeof location !== 'object') return '';
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (
    location.lat !== null &&
    location.lat !== undefined &&
    location.lat !== '' &&
    location.lng !== null &&
    location.lng !== undefined &&
    location.lng !== '' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return `coord:${lat.toFixed(4)},${lng.toFixed(4)}`;
  }
  return '';
};

export const resolveLocationId = (location) => {
  if (!location || typeof location !== 'object') return '';

  if (typeof location.id === 'string' && location.id.trim()) {
    return location.id.trim();
  }

  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (
    location.lat !== null &&
    location.lat !== undefined &&
    location.lat !== '' &&
    location.lng !== null &&
    location.lng !== undefined &&
    location.lng !== '' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    const savedLocations = readLocationsReadOnly();
    const matched = savedLocations.find((item) => {
      if (!item || typeof item !== 'object') return false;
      const itemLat = Number(item.lat);
      const itemLng = Number(item.lng);
      return (
        Number.isFinite(itemLat) &&
        Number.isFinite(itemLng) &&
        Math.abs(itemLat - lat) < 0.0001 &&
        Math.abs(itemLng - lng) < 0.0001
      );
    });

    if (matched && typeof matched.id === 'string' && matched.id.trim()) {
      return matched.id.trim();
    }

    return `coord:${lat.toFixed(4)},${lng.toFixed(4)}`;
  }

  if (typeof location.name === 'string' && location.name.trim()) {
    return `name:${location.name.trim().toLowerCase()}`;
  }

  return '';
};

const isValidMemoryRecord = (item) => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return false;
  }
  if (typeof item.id !== 'string' || !item.id.trim()) {
    return false;
  }
  if (typeof item.locationId !== 'string' || !item.locationId.trim()) {
    return false;
  }
  if (typeof item.title !== 'string' || !item.title.trim()) {
    return false;
  }
  return true;
};

const normalizeMemoryRecord = (item) => ({
  id: item.id.trim(),
  locationId: item.locationId.trim(),
  locationName: typeof item.locationName === 'string' ? item.locationName : 'Unknown Location',
  title: item.title.trim(),
  description: typeof item.description === 'string' ? item.description : '',
  visitDate: typeof item.visitDate === 'string' ? item.visitDate : '',
  photoIds: Array.isArray(item.photoIds)
    ? item.photoIds.filter((pid) => typeof pid === 'string' && pid.trim())
    : [],
  createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
  updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
});

export const getAllMemories = () => {
  try {
    const raw = localStorage.getItem(MEMORIES_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const seenIds = new Set();
    const cleaned = [];
    parsed.forEach((item) => {
      if (!isValidMemoryRecord(item)) return;
      const normalized = normalizeMemoryRecord(item);
      if (seenIds.has(normalized.id)) return;
      seenIds.add(normalized.id);
      cleaned.push(normalized);
    });

    return cleaned;
  } catch (error) {
    console.error('Error reading travelMapMemories from localStorage:', error);
    return [];
  }
};

const persistMemories = (memories) => {
  localStorage.setItem(MEMORIES_STORAGE_KEY, JSON.stringify(memories));
  notifyMemoriesChange();
};

export const getMemoriesByLocation = (location) => {
  const primaryId = resolveLocationId(location);
  const coordKey = getCoordLocationKey(location);
  const rawId = location && typeof location.id === 'string' ? location.id.trim() : '';

  const matchingKeys = new Set([primaryId, coordKey, rawId].filter(Boolean));
  if (matchingKeys.size === 0) {
    return [];
  }

  return getAllMemories()
    .filter((memory) => matchingKeys.has(memory.locationId))
    .sort((a, b) => {
      const dateCompare = (b.visitDate || '').localeCompare(a.visitDate || '');
      if (dateCompare !== 0) return dateCompare;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
};

export const createMemory = ({
  location,
  title,
  description,
  visitDate,
  photoIds = [],
}) => {
  const locationId = resolveLocationId(location);
  if (!locationId) {
    throw new Error('Cannot save memory without a valid location.');
  }

  const now = new Date().toISOString();
  const newMemory = {
    id: generateMemoryId(),
    locationId,
    locationName:
      location && typeof location.name === 'string' && location.name.trim()
        ? location.name.trim()
        : 'Selected Location',
    title: title.trim(),
    description: description.trim(),
    visitDate: visitDate.trim(),
    photoIds: Array.isArray(photoIds)
      ? photoIds.filter((pid) => typeof pid === 'string' && pid.trim())
      : [],
    createdAt: now,
    updatedAt: now,
  };

  const existing = getAllMemories();
  const nextMemories = [newMemory, ...existing];
  persistMemories(nextMemories);
  return newMemory;
};

export const updateMemory = (memoryId, { title, description, visitDate, photoIds }) => {
  if (typeof memoryId !== 'string' || !memoryId.trim()) {
    return null;
  }

  const existing = getAllMemories();
  let updatedRecord = null;
  const now = new Date().toISOString();

  const nextMemories = existing.map((memory) => {
    if (memory.id !== memoryId) {
      return memory;
    }

    updatedRecord = {
      ...memory,
      id: memory.id,
      locationId: memory.locationId,
      locationName: memory.locationName,
      createdAt: memory.createdAt,
      title: typeof title === 'string' ? title.trim() : memory.title,
      description: typeof description === 'string' ? description.trim() : memory.description,
      visitDate: typeof visitDate === 'string' ? visitDate.trim() : memory.visitDate,
      photoIds: Array.isArray(photoIds)
        ? photoIds.filter((pid) => typeof pid === 'string' && pid.trim())
        : memory.photoIds,
      updatedAt: now,
    };

    return updatedRecord;
  });

  if (updatedRecord) {
    persistMemories(nextMemories);
  }

  return updatedRecord;
};

export const deleteMemory = (memoryId) => {
  if (typeof memoryId !== 'string' || !memoryId.trim()) {
    return { deletedMemory: null, remainingMemories: getAllMemories() };
  }

  const existing = getAllMemories();
  const deletedMemory = existing.find((memory) => memory.id === memoryId) || null;
  if (!deletedMemory) {
    return { deletedMemory: null, remainingMemories: existing };
  }

  const remainingMemories = existing.filter((memory) => memory.id !== memoryId);
  persistMemories(remainingMemories);
  return { deletedMemory, remainingMemories };
};
