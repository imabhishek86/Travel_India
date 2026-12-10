import { resolveMemoryCoordinates } from './memoryStorage.js';

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'in',
  'on',
  'at',
  'to',
  'for',
  'from',
  'by',
  'with',
  'about',
  'my',
  'me',
  'i',
  'did',
  'do',
  'does',
  'have',
  'has',
  'had',
  'was',
  'were',
  'is',
  'are',
  'can',
  'you',
  'please',
  'tell',
  'show',
  'find',
  'search',
  'list',
  'get',
  'give',
  'what',
  'which',
  'where',
  'when',
  'how',
  'many',
  'all',
  'any',
  'some',
  'memory',
  'memories',
  'travel',
  'travels',
  'trip',
  'trips',
  'place',
  'places',
  'location',
  'locations',
  'visit',
  'visited',
]);

const getSortableTime = (memory) => {
  if (memory && typeof memory.visitDate === 'string' && memory.visitDate.trim()) {
    const visitTs = Date.parse(`${memory.visitDate.trim()}T00:00:00`);
    if (!Number.isNaN(visitTs)) return visitTs;
  }
  const fallbackTs = Date.parse((memory && (memory.updatedAt || memory.createdAt)) || '');
  return Number.isNaN(fallbackTs) ? 0 : fallbackTs;
};

const sortNewestFirst = (list) =>
  [...list].sort((a, b) => {
    const diff = getSortableTime(b) - getSortableTime(a);
    if (diff !== 0) return diff;
    return ((b && b.updatedAt) || '').localeCompare((a && a.updatedAt) || '');
  });

const getCanonicalLocationKey = (memory) => {
  const coords = resolveMemoryCoordinates(memory);
  if (coords) {
    return `coord:${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
  }
  if (memory && typeof memory.locationId === 'string' && memory.locationId.trim()) {
    return memory.locationId.trim();
  }
  return `name:${((memory && memory.locationName) || 'unknown').trim().toLowerCase()}`;
};

const getMemoryYear = (memory) => {
  if (!memory || typeof memory.visitDate !== 'string') return null;
  const trimmed = memory.visitDate.trim();
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(trimmed);
  if (!match) return null;
  const parsed = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return Number(match[1]);
};

const countVerifiedPhotos = (memories, photoUrls = {}) => {
  const uniqueIds = new Set();
  memories.forEach((memory) => {
    if (!memory || !Array.isArray(memory.photoIds)) return;
    memory.photoIds.forEach((pid) => {
      if (typeof pid === 'string' && pid.trim() && photoUrls[pid]) {
        uniqueIds.add(pid);
      }
    });
  });
  return uniqueIds.size;
};

const extractLocationPhrase = (normalizedQuery) => {
  const match =
    /(?:memories|places|trips|visited|travel(?:ed|led)?)\s+(?:from|in|at|to|around)\s+([a-z0-9\s,.-]+)$/.exec(
      normalizedQuery
    ) || /(?:from|in|at)\s+([a-z0-9\s,.-]+)$/.exec(normalizedQuery);

  if (!match || !match[1]) return '';
  return match[1].replace(/[?!.]+$/g, '').trim();
};

const SUPPORTED_HELP_TEXT =
  'I am a rule-based demo assistant and can answer questions about your saved memories, including:\n' +
  '• Total memory count ("How many memories did I save?")\n' +
  '• Total uploaded photo count ("How many photos have I uploaded?")\n' +
  '• Latest memories ("Show my latest travel memories")\n' +
  '• Memories by year ("Which places did I visit in 2026?")\n' +
  '• Memories by location ("Show memories from Mumbai")\n' +
  '• Most frequently visited place ("Where did I travel most frequently?")\n' +
  '• Keyword search by memory title or description';

export const processMemoryQuery = (rawQuery, memories = [], photoUrls = {}) => {
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (!query) {
    return {
      intent: 'empty_input',
      reply: 'Please type a question about your saved travel memories.',
      memories: [],
    };
  }

  const safeMemories = Array.isArray(memories) ? memories : [];

  if (/^(hi|hello|hey|help|what can you do)\b/i.test(query)) {
    return {
      intent: 'help',
      reply: SUPPORTED_HELP_TEXT,
      memories: [],
    };
  }

  if (safeMemories.length === 0) {
    return {
      intent: 'empty_dataset',
      reply:
        "You haven't saved any travel memories yet. Select a location on the India map and add your first memory so I can explore your trips with you!",
      memories: [],
    };
  }

  const normalized = query.toLowerCase().replace(/[?!]+$/g, '').trim();

  // 1. Total photo count
  if (
    /\b(photo|photos|picture|pictures|image|images)\b/.test(normalized) &&
    /\b(how many|total|count|number|uploaded|saved|have i)\b/.test(normalized)
  ) {
    const totalPhotos = countVerifiedPhotos(safeMemories, photoUrls);
    const memoriesWithPhotos = safeMemories.filter(
      (m) => Array.isArray(m.photoIds) && m.photoIds.some((pid) => Boolean(photoUrls[pid]))
    );
    const avg = (totalPhotos / safeMemories.length).toFixed(1);

    if (totalPhotos === 0) {
      return {
        intent: 'total_photos',
        reply: `You currently have 0 verified photos stored across your ${safeMemories.length} saved ${safeMemories.length === 1 ? 'memory' : 'memories'}.`,
        memories: [],
      };
    }

    return {
      intent: 'total_photos',
      reply: `You have ${totalPhotos} verified ${totalPhotos === 1 ? 'photo' : 'photos'} across ${memoriesWithPhotos.length} ${memoriesWithPhotos.length === 1 ? 'memory' : 'memories'} (an average of ${avg} photos per memory).`,
      memories: sortNewestFirst(memoriesWithPhotos).slice(0, 5),
    };
  }

  // 2. Most frequently saved location
  if (
    /(most frequent|most visited|most often|travel(?:ed|led)? most|visit(?:ed)? most|top location|favorite place|favourite place|most memories)/.test(
      normalized
    )
  ) {
    const groups = new Map();
    safeMemories.forEach((memory) => {
      const key = getCanonicalLocationKey(memory);
      if (!groups.has(key)) {
        groups.set(key, {
          locationName: memory.locationName || 'Saved Location',
          items: [],
        });
      }
      groups.get(key).items.push(memory);
    });

    const sortedGroups = Array.from(groups.values()).sort(
      (a, b) => b.items.length - a.items.length
    );
    const topCount = sortedGroups[0].items.length;
    const topGroups = sortedGroups.filter((g) => g.items.length === topCount);
    const topNames = topGroups.map((g) => g.locationName).join(', ');
    const topMemories = sortNewestFirst(topGroups.flatMap((g) => g.items));

    return {
      intent: 'most_frequent_location',
      reply:
        topGroups.length === 1
          ? `Your most frequently saved destination is ${topNames} with ${topCount} ${topCount === 1 ? 'memory' : 'memories'}.`
          : `You have a tie for your most frequently saved destination (${topCount} memories each): ${topNames}.`,
      memories: topMemories,
    };
  }

  // 3. Total memory count
  if (
    /\b(how many|total|count|number of)\b/.test(normalized) &&
    /\b(memor(?:y|ies)|entries|trips|places|locations)\b/.test(normalized) &&
    !/\b(19\d{2}|20\d{2})\b/.test(normalized)
  ) {
    const uniqueLocations = new Set(safeMemories.map(getCanonicalLocationKey)).size;
    return {
      intent: 'total_memories',
      reply: `You have saved ${safeMemories.length} travel ${safeMemories.length === 1 ? 'memory' : 'memories'} across ${uniqueLocations} unique ${uniqueLocations === 1 ? 'location' : 'locations'}.`,
      memories: [],
    };
  }

  // 4. Recent / latest memories
  if (/\b(latest|recent|newest|most recent|last)\b/.test(normalized)) {
    const latest = sortNewestFirst(safeMemories).slice(0, 5);
    return {
      intent: 'recent_memories',
      reply: `Here ${latest.length === 1 ? 'is' : 'are'} your ${latest.length} most recent travel ${latest.length === 1 ? 'memory' : 'memories'}:`,
      memories: latest,
    };
  }

  // 5. Memories by year
  const yearMatch = /\b(19\d{2}|20\d{2})\b/.exec(normalized);
  if (yearMatch) {
    const targetYear = Number(yearMatch[1]);
    const matchingYear = sortNewestFirst(
      safeMemories.filter((memory) => getMemoryYear(memory) === targetYear)
    );

    if (matchingYear.length === 0) {
      return {
        intent: 'memories_by_year',
        reply: `I couldn't find any saved memories dated in ${targetYear}.`,
        memories: [],
      };
    }

    const uniquePlaces = Array.from(
      new Set(matchingYear.map((m) => m.locationName).filter(Boolean))
    );

    return {
      intent: 'memories_by_year',
      reply: `In ${targetYear}, you recorded ${matchingYear.length} ${matchingYear.length === 1 ? 'memory' : 'memories'} across ${uniquePlaces.join(', ')}.`,
      memories: matchingYear,
    };
  }

  // 6. All memories shortcut
  if (/^(show\s+)?all\s+memories$/i.test(normalized)) {
    const allSorted = sortNewestFirst(safeMemories);
    return {
      intent: 'all_memories',
      reply: `Showing all ${allSorted.length} saved travel ${allSorted.length === 1 ? 'memory' : 'memories'}:`,
      memories: allSorted,
    };
  }

  // 7. Memories by location (match known saved location names first, then explicit preposition phrase)
  const matchedKnownLocation = safeMemories.filter((memory) => {
    const locName = (memory.locationName || '').trim().toLowerCase();
    if (!locName) return false;
    const primaryCity = locName.split(',')[0].trim();
    return (
      normalized.includes(locName) ||
      (primaryCity.length >= 3 && normalized.includes(primaryCity))
    );
  });

  if (matchedKnownLocation.length > 0) {
    const sortedMatches = sortNewestFirst(matchedKnownLocation);
    const placeLabels = Array.from(
      new Set(sortedMatches.map((m) => m.locationName).filter(Boolean))
    ).join(', ');
    return {
      intent: 'memories_by_location',
      reply: `Found ${sortedMatches.length} saved ${sortedMatches.length === 1 ? 'memory' : 'memories'} for ${placeLabels}:`,
      memories: sortedMatches,
    };
  }

  const requestedPlace = extractLocationPhrase(normalized);
  if (requestedPlace && !STOP_WORDS.has(requestedPlace)) {
    const placeMatches = sortNewestFirst(
      safeMemories.filter((memory) =>
        (memory.locationName || '').toLowerCase().includes(requestedPlace)
      )
    );

    if (placeMatches.length > 0) {
      return {
        intent: 'memories_by_location',
        reply: `Found ${placeMatches.length} saved ${placeMatches.length === 1 ? 'memory' : 'memories'} matching "${requestedPlace}":`,
        memories: placeMatches,
      };
    }

    return {
      intent: 'memories_by_location',
      reply: `I couldn't find any saved memories for "${requestedPlace}". Try another destination name or view all locations in the Memories Gallery.`,
      memories: [],
    };
  }

  // 8. Keyword search by memory title or description (and location fallback)
  const keywords = normalized
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word));

  if (keywords.length > 0) {
    const keywordMatches = sortNewestFirst(
      safeMemories.filter((memory) => {
        const haystack = `${memory.title || ''} ${memory.description || ''} ${memory.locationName || ''}`.toLowerCase();
        return keywords.some((kw) => haystack.includes(kw));
      })
    );

    if (keywordMatches.length > 0) {
      return {
        intent: 'keyword_search',
        reply: `Found ${keywordMatches.length} ${keywordMatches.length === 1 ? 'memory' : 'memories'} matching "${keywords.join(' ')}":`,
        memories: keywordMatches,
      };
    }

    return {
      intent: 'no_results',
      reply: `I couldn't find any saved memories matching "${keywords.join(' ')}".\n\n${SUPPORTED_HELP_TEXT}`,
      memories: [],
    };
  }

  // 9. Fallback for unrecognized query
  return {
    intent: 'unsupported',
    reply: `I didn't quite understand that question.\n\n${SUPPORTED_HELP_TEXT}`,
    memories: [],
  };
};
