import mongoose from 'mongoose';
import Memory from '../models/Memory.js';
import { AppError } from '../utils/appError.js';

const MAX_SCANNED_MEMORIES = 100;
const MAX_CONTEXT_MEMORIES = 25;
const MAX_DESCRIPTION_CHARS = 450;

const sanitizeExcerpt = (text, maxLength = MAX_DESCRIPTION_CHARS) => {
  if (typeof text !== 'string') return '';
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, maxLength - 3).trim()}...`;
};

const extractQueryTokens = (query) => {
  if (typeof query !== 'string') return [];
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length >= 2)
    )
  ).slice(0, 15);
};

const scoreMemoryRelevance = (memory, queryTokens) => {
  if (queryTokens.length === 0) return 0;
  const haystack = [
    memory.title || '',
    memory.locationName || '',
    memory.stateName || '',
    memory.visitDate || '',
    memory.description || '',
    ...(Array.isArray(memory.tags) ? memory.tags : []),
  ]
    .join(' ')
    .toLowerCase();

  let score = 0;
  for (const token of queryTokens) {
    if (haystack.includes(token)) {
      score += 1;
    }
  }
  return score;
};

const toSafeContextItem = (memory) => ({
  id: String(memory._id),
  title: memory.title || 'Untitled Memory',
  locationName: memory.locationName || 'Unknown Location',
  stateName: memory.stateName || '',
  visitDate: memory.visitDate || '',
  description: sanitizeExcerpt(memory.description),
  tags: Array.isArray(memory.tags) ? memory.tags.slice(0, 10) : [],
  photoCount: Array.isArray(memory.photoIds) ? memory.photoIds.length : 0,
});

export const retrieveUserMemoryContext = async ({ userId, query, memoryIds = null }) => {
  if (!userId || !mongoose.Types.ObjectId.isValid(String(userId))) {
    throw new AppError('Authentication required.', 401, 'AUTH_REQUIRED');
  }

  let baseFilter = { userId };

  if (Array.isArray(memoryIds) && memoryIds.length > 0) {
    const requestedDocs = await Memory.find({ _id: { $in: memoryIds } })
      .select('_id userId')
      .lean();

    for (const doc of requestedDocs) {
      if (String(doc.userId) !== String(userId)) {
        throw new AppError(
          'You do not have permission to query one or more requested memories.',
          403,
          'FORBIDDEN'
        );
      }
    }

    baseFilter = { userId, _id: { $in: memoryIds } };
  }

  const allDocs = await Memory.find(baseFilter)
    .select('_id locationName stateName title description visitDate tags photoIds updatedAt')
    .sort({ visitDate: -1, updatedAt: -1 })
    .limit(MAX_SCANNED_MEMORIES)
    .lean();

  if (allDocs.length === 0) {
    return {
      memoryContext: [],
      summary: {
        totalMemories: 0,
        uniqueLocationsCount: 0,
        topLocations: [],
        yearsVisited: [],
        totalPhotos: 0,
      },
    };
  }

  const locationCounts = new Map();
  const yearsSet = new Set();
  const uniquePhotoIds = new Set();

  for (const doc of allDocs) {
    const locName = typeof doc.locationName === 'string' && doc.locationName.trim()
      ? doc.locationName.trim()
      : 'Unknown Location';
    locationCounts.set(locName, (locationCounts.get(locName) || 0) + 1);

    if (typeof doc.visitDate === 'string' && /^\d{4}/.test(doc.visitDate)) {
      yearsSet.add(doc.visitDate.slice(0, 4));
    }

    if (Array.isArray(doc.photoIds)) {
      for (const pid of doc.photoIds) {
        if (typeof pid === 'string' && pid.trim()) {
          uniquePhotoIds.add(pid.trim());
        }
      }
    }
  }

  const topLocations = Array.from(locationCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([locationName, count]) => ({ locationName, count }));

  const queryTokens = extractQueryTokens(query);
  const scored = allDocs.map((doc, index) => ({
    doc,
    score: scoreMemoryRelevance(doc, queryTokens),
    index,
  }));

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.index - b.index;
  });

  const selectedDocs = scored.slice(0, MAX_CONTEXT_MEMORIES).map((entry) => entry.doc);

  return {
    memoryContext: selectedDocs.map(toSafeContextItem),
    summary: {
      totalMemories: allDocs.length,
      uniqueLocationsCount: locationCounts.size,
      topLocations,
      yearsVisited: Array.from(yearsSet).sort((a, b) => b.localeCompare(a)),
      totalPhotos: uniquePhotoIds.size,
    },
  };
};
