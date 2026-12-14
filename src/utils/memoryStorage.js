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
  if (typeof localStorage === 'undefined') {
    return DEFAULT_DEMO_LOCATIONS;
  }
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

const extractValidCoords = (latVal, lngVal) => {
  if (
    latVal === null ||
    latVal === undefined ||
    latVal === '' ||
    lngVal === null ||
    lngVal === undefined ||
    lngVal === ''
  ) {
    return null;
  }

  const lat = Number(latVal);
  const lng = Number(lngVal);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return { lat, lng };
};

export const resolveMemoryCoordinates = (memory, savedLocations = null) => {
  if (!memory || typeof memory !== 'object') {
    return null;
  }

  const directCoords = extractValidCoords(memory.lat, memory.lng);
  if (directCoords) {
    return directCoords;
  }

  const locations = Array.isArray(savedLocations) ? savedLocations : readLocationsReadOnly();
  const allCandidates = [...locations, ...DEFAULT_DEMO_LOCATIONS];

  if (typeof memory.locationId === 'string' && memory.locationId.trim()) {
    const targetId = memory.locationId.trim();
    const byId = allCandidates.find(
      (loc) => loc && typeof loc.id === 'string' && loc.id.trim() === targetId
    );
    if (byId) {
      const coords = extractValidCoords(byId.lat, byId.lng);
      if (coords) return coords;
    }

    const coordMatch = /^coord:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(targetId);
    if (coordMatch) {
      const parsedCoords = extractValidCoords(coordMatch[1], coordMatch[2]);
      if (parsedCoords) return parsedCoords;
    }
  }

  if (typeof memory.locationName === 'string' && memory.locationName.trim()) {
    const normalizedName = memory.locationName.trim().toLowerCase();
    const byName = allCandidates.find(
      (loc) =>
        loc &&
        typeof loc.name === 'string' &&
        loc.name.trim().toLowerCase() === normalizedName
    );
    if (byName) {
      const coords = extractValidCoords(byName.lat, byName.lng);
      if (coords) return coords;
    }
  }

  return null;
};

export const resolveMemoryStateName = (memory, savedLocations = null) => {
  if (!memory || typeof memory !== 'object') {
    return '';
  }

  if (typeof memory.stateName === 'string' && memory.stateName.trim()) {
    return memory.stateName.trim();
  }

  const locations = Array.isArray(savedLocations) ? savedLocations : readLocationsReadOnly();
  const allCandidates = [...locations, ...DEFAULT_DEMO_LOCATIONS];

  if (typeof memory.locationId === 'string' && memory.locationId.trim()) {
    const targetId = memory.locationId.trim();
    const byId = allCandidates.find(
      (loc) =>
        loc &&
        typeof loc.id === 'string' &&
        loc.id.trim() === targetId &&
        typeof loc.stateName === 'string' &&
        loc.stateName.trim()
    );
    if (byId) {
      return byId.stateName.trim();
    }
  }

  const memCoords = resolveMemoryCoordinates(memory, locations);
  if (memCoords) {
    const byCoords = allCandidates.find((loc) => {
      if (!loc || typeof loc.stateName !== 'string' || !loc.stateName.trim()) {
        return false;
      }
      const locCoords = extractValidCoords(loc.lat, loc.lng);
      return (
        locCoords &&
        Math.abs(locCoords.lat - memCoords.lat) < 0.0001 &&
        Math.abs(locCoords.lng - memCoords.lng) < 0.0001
      );
    });
    if (byCoords) {
      return byCoords.stateName.trim();
    }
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

const normalizePhotoMetadata = (photo) => {
  if (!photo || typeof photo !== 'object' || Array.isArray(photo)) {
    return null;
  }

  const id = typeof photo.id === 'string' ? photo.id.trim() : '';
  const publicId = typeof photo.publicId === 'string' ? photo.publicId.trim() : '';
  const secureUrl = typeof photo.secureUrl === 'string' ? photo.secureUrl.trim() : '';
  if (!id || !secureUrl.startsWith('https://')) {
    return null;
  }

  return {
    id,
    userId: typeof photo.userId === 'string' ? photo.userId.trim() : '',
    publicId,
    secureUrl,
    format: typeof photo.format === 'string' ? photo.format.trim().toLowerCase() : 'jpeg',
    bytes: Number.isFinite(Number(photo.bytes)) ? Number(photo.bytes) : 0,
    width: Number.isFinite(Number(photo.width)) ? Number(photo.width) : 0,
    height: Number.isFinite(Number(photo.height)) ? Number(photo.height) : 0,
    resourceType: 'image',
    memoryId: typeof photo.memoryId === 'string' && photo.memoryId.trim() ? photo.memoryId.trim() : null,
    createdAt: typeof photo.createdAt === 'string' ? photo.createdAt : '',
    updatedAt: typeof photo.updatedAt === 'string' ? photo.updatedAt : '',
  };
};

const normalizePhotoMetadataList = (photos) => {
  if (!Array.isArray(photos)) return [];
  const seenIds = new Set();
  const normalized = [];

  for (const item of photos) {
    const clean = normalizePhotoMetadata(item);
    if (!clean || seenIds.has(clean.id)) continue;
    seenIds.add(clean.id);
    normalized.push(clean);
  }

  return normalized;
};

const normalizeTags = (tags) => {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const result = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') continue;
    const trimmed = tag.trim().slice(0, 40);
    if (trimmed && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      result.push(trimmed);
    }
  }
  return result;
};

const normalizeMemoryRecord = (item) => {
  const coords = extractValidCoords(item.lat, item.lng);
  const photos = normalizePhotoMetadataList(item.photos);
  return {
    id: item.id.trim(),
    locationId: item.locationId.trim(),
    locationName: typeof item.locationName === 'string' ? item.locationName : 'Unknown Location',
    title: item.title.trim(),
    description: typeof item.description === 'string' ? item.description : '',
    visitDate: typeof item.visitDate === 'string' ? item.visitDate : '',
    photoIds: Array.isArray(item.photoIds)
      ? item.photoIds.filter((pid) => typeof pid === 'string' && pid.trim())
      : [],
    photos,
    tags: normalizeTags(item.tags),
    source: 'local',
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
    ...(typeof item.stateName === 'string' && item.stateName.trim()
      ? { stateName: item.stateName.trim() }
      : {}),
  };
};

export const getRawLegacyMemories = () => {
  try {
    const raw = localStorage.getItem(MEMORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Error reading raw travelMapMemories from localStorage:', error);
    return [];
  }
};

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

export const getLocationMatchingKeys = (location) => {
  const primaryId = resolveLocationId(location);
  const coordKey = getCoordLocationKey(location);
  const rawId = location && typeof location.id === 'string' ? location.id.trim() : '';

  return new Set([primaryId, coordKey, rawId].filter(Boolean));
};

export const doesMemoryMatchLocation = (memory, location) => {
  if (!memory || typeof memory !== 'object') return false;
  const matchingKeys = getLocationMatchingKeys(location);
  if (matchingKeys.size === 0) return false;
  return matchingKeys.has(memory.locationId);
};

export const getMemoriesByLocation = (location) => {
  const matchingKeys = getLocationMatchingKeys(location);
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
  photos = [],
  tags = [],
}) => {
  const locationId = resolveLocationId(location);
  if (!locationId) {
    throw new Error('Cannot save memory without a valid location.');
  }

  const now = new Date().toISOString();
  const coords = location ? extractValidCoords(location.lat, location.lng) : null;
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
    photos: normalizePhotoMetadataList(photos),
    tags: normalizeTags(tags),
    source: 'local',
    createdAt: now,
    updatedAt: now,
    ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
  };

  const existing = getAllMemories();
  const nextMemories = [newMemory, ...existing];
  persistMemories(nextMemories);
  return newMemory;
};

export const updateMemory = (memoryId, { title, description, visitDate, photoIds, photos }) => {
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
      photos: Array.isArray(photos)
        ? normalizePhotoMetadataList(photos)
        : normalizePhotoMetadataList(memory.photos),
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
