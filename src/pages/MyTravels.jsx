import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import FilterBar from '../components/ui/FilterBar';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import AddMemoryModal from '../components/AddMemoryModal';
import { PrimaryButton, SecondaryButton } from '../components/ui/Buttons';
import { DEFAULT_DEMO_LOCATIONS, parseVisitDate } from '../data/locations';
import {
  resolveLocationId,
  resolveMemoryCoordinates,
} from '../utils/memoryStorage';
import { useMemoriesWithPhotos } from '../hooks/useMemoriesWithPhotos';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_WIDE_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
} from '../styles/designTokens';

const loadSavedLocations = () => {
  try {
    const savedLocations = localStorage.getItem('travelMapLocations');
    if (savedLocations) {
      const parsed = JSON.parse(savedLocations);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (error) {
    console.error('Error reading travelMapLocations from localStorage:', error);
  }
  return DEFAULT_DEMO_LOCATIONS;
};

const loadSelectedLocation = () => {
  try {
    const raw = localStorage.getItem('travelMapSelectedLocation');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (error) {
    console.error('Error reading travelMapSelectedLocation from localStorage:', error);
  }
  return null;
};

const isSameLocation = (locA, locB) => {
  if (!locA || !locB) return false;
  if (locA.id && locB.id && locA.id === locB.id) return true;
  if (
    locA.lat !== undefined &&
    locB.lat !== undefined &&
    locA.lng !== undefined &&
    locB.lng !== undefined
  ) {
    return (
      Math.abs(Number(locA.lat) - Number(locB.lat)) < 0.0001 &&
      Math.abs(Number(locA.lng) - Number(locB.lng)) < 0.0001
    );
  }
  return Boolean(locA.name && locB.name && locA.name === locB.name);
};

const getLocationMetaKey = (loc) =>
  loc.id ||
  `${Number(loc.lat || 0).toFixed(4)},${Number(loc.lng || 0).toFixed(4)}-${loc.name || ''}`;

const MyTravels = () => {
  const navigate = useNavigate();
  const { memories, photoUrls, refreshMemories } = useMemoriesWithPhotos();

  const [locations] = useState(loadSavedLocations);
  const [selectedLocation, setSelectedLocation] = useState(loadSelectedLocation);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [sortBy, setSortBy] = useState('date-desc');
  const [addMemoryTarget, setAddMemoryTarget] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const availableStates = useMemo(() => {
    const stateCounts = new Map();
    locations.forEach((loc) => {
      const st = (loc.stateName || '').trim();
      if (st) {
        stateCounts.set(st, (stateCounts.get(st) || 0) + 1);
      }
    });
    return Array.from(stateCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [locations]);

  const effectiveState =
    selectedState === 'All' || availableStates.some((s) => s.name === selectedState)
      ? selectedState
      : 'All';

  const locationMetaMap = useMemo(() => {
    const meta = {};
    const keyById = Object.create(null);
    const keyByName = Object.create(null);

    locations.forEach((loc) => {
      const key = getLocationMetaKey(loc);
      meta[key] = { memoryCount: 0, thumbnailUrl: null, latestMemoryTitle: '' };
      const resolvedId = resolveLocationId(loc);
      if (resolvedId) keyById[resolvedId] = key;
      if (loc.id) keyById[loc.id] = key;
      if (typeof loc.name === 'string' && loc.name.trim()) {
        keyByName[loc.name.trim().toLowerCase()] = key;
      }
    });

    memories.forEach((memory) => {
      let targetKey = null;

      if (memory.locationId && keyById[memory.locationId]) {
        targetKey = keyById[memory.locationId];
      } else {
        const coords = resolveMemoryCoordinates(memory, locations);
        if (coords) {
          const matchedLoc = locations.find(
            (loc) =>
              Math.abs(Number(loc.lat) - coords.lat) < 0.0001 &&
              Math.abs(Number(loc.lng) - coords.lng) < 0.0001
          );
          if (matchedLoc) {
            targetKey = getLocationMetaKey(matchedLoc);
          }
        }
      }

      if (!targetKey && typeof memory.locationName === 'string' && memory.locationName.trim()) {
        targetKey = keyByName[memory.locationName.trim().toLowerCase()] || null;
      }

      if (!targetKey || !meta[targetKey]) return;

      meta[targetKey].memoryCount += 1;
      if (!meta[targetKey].latestMemoryTitle && memory.title) {
        meta[targetKey].latestMemoryTitle = memory.title;
      }
      if (!meta[targetKey].thumbnailUrl && Array.isArray(memory.photoIds)) {
        const firstPhotoId = memory.photoIds.find((pid) => Boolean(photoUrls[pid]));
        if (firstPhotoId) {
          meta[targetKey].thumbnailUrl = photoUrls[firstPhotoId];
        }
      }
    });

    return meta;
  }, [locations, memories, photoUrls]);

  const verifiedPhotosCount = useMemo(() => {
    const uniqueIds = new Set();
    memories.forEach((memory) => {
      if (!Array.isArray(memory.photoIds)) return;
      memory.photoIds.forEach((pid) => {
        if (typeof pid === 'string' && photoUrls[pid]) {
          uniqueIds.add(pid);
        }
      });
    });
    return uniqueIds.size;
  }, [memories, photoUrls]);

  const filteredAndSortedLocations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = locations.filter((loc) => {
      const matchesName = !query || (loc.name || '').toLowerCase().includes(query);
      const matchesStateQuery = !query || (loc.stateName || '').toLowerCase().includes(query);
      const matchesDesc = !query || (loc.description || '').toLowerCase().includes(query);
      const matchesStateFilter =
        effectiveState === 'All' || (loc.stateName || '').trim() === effectiveState;
      return (matchesName || matchesStateQuery || matchesDesc) && matchesStateFilter;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name-asc') {
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'name-desc') {
        return (b.name || '').localeCompare(a.name || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'memories-desc') {
        const countA = locationMetaMap[getLocationMetaKey(a)]?.memoryCount || 0;
        const countB = locationMetaMap[getLocationMetaKey(b)]?.memoryCount || 0;
        if (countB !== countA) return countB - countA;
        return (a.name || '').localeCompare(b.name || '');
      }

      const parsedA = parseVisitDate(a.lastVisited);
      const parsedB = parseVisitDate(b.lastVisited);
      const timeA = parsedA ? parsedA.timestamp : null;
      const timeB = parsedB ? parsedB.timestamp : null;

      if (sortBy === 'date-asc') {
        if (timeA !== null && timeB !== null) {
          if (timeA !== timeB) return timeA - timeB;
          return (a.name || '').localeCompare(b.name || '');
        }
        if (timeA !== null) return -1;
        if (timeB !== null) return 1;
        return (a.name || '').localeCompare(b.name || '');
      }

      // Default: 'date-desc'
      if (timeA !== null && timeB !== null) {
        if (timeB !== timeA) return timeB - timeA;
        return (a.name || '').localeCompare(b.name || '');
      }
      if (timeA !== null) return -1;
      if (timeB !== null) return 1;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [locations, searchQuery, effectiveState, sortBy, locationMetaMap]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || effectiveState !== 'All' || sortBy !== 'date-desc';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedState('All');
    setSortBy('date-desc');
  };

  const handleSelectLocation = (loc) => {
    setSelectedLocation(loc);
    try {
      localStorage.setItem('travelMapSelectedLocation', JSON.stringify(loc));
    } catch (err) {
      console.error('Error saving travelMapSelectedLocation:', err);
    }
  };

  const handleViewOnMap = (loc) => {
    handleSelectLocation(loc);
    navigate('/', { state: { selectedLocation: loc } });
  };

  const handleViewDetails = (loc) => {
    handleSelectLocation(loc);
    navigate('/location/details', { state: loc });
  };

  const handleOpenAddMemory = (loc = null) => {
    const target =
      loc ||
      (selectedLocation && locations.find((l) => isSameLocation(l, selectedLocation))) ||
      filteredAndSortedLocations[0] ||
      locations[0];

    if (!target) {
      navigate('/');
      return;
    }

    handleSelectLocation(target);
    setAddMemoryTarget(target);
  };

  const handleMemorySaved = (savedMemory) => {
    refreshMemories();
    setAddMemoryTarget(null);
    setStatusMessage(
      savedMemory?.locationName
        ? `Memory saved to ${savedMemory.locationName}!`
        : 'Memory saved successfully!'
    );
  };

  return (
    <>
      <main className={CONTAINER_WIDE_CLASS}>
        <PageHeader
          eyebrow="Personal Travel Dashboard"
          title="My Travel Journal"
          description="A curated overview of every destination you have explored, states covered, and memories preserved across India."
          rightLinks={[
            { to: '/timeline', label: 'Travel Timeline' },
            { to: '/memories', label: 'Memories Gallery' },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <SecondaryButton to="/" className="w-full sm:w-auto">
                Explore Map
              </SecondaryButton>
              <PrimaryButton
                onClick={() => handleOpenAddMemory()}
                className="w-full sm:w-auto"
              >
                + Add Memory
              </PrimaryButton>
            </div>
          }
        />

        <StatusBanner
          message={statusMessage}
          onDismiss={() => setStatusMessage('')}
          className="mb-6"
        />

        {locations.length === 0 ? (
          <EmptyState
            icon={
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                />
              </svg>
            }
            title="Your travel journal is ready"
            description="Explore the interactive India map and click any city or landmark to record your first visited destination."
            primaryActionLabel="Explore India Map"
            primaryActionTo="/"
          />
        ) : (
          <div className="space-y-8">
            {/* Travel Statistics Summary */}
            <section
              aria-label="Travel Dashboard Statistics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
            >
              <StatCard
                label="Places Visited"
                value={locations.length}
                sublabel="Saved destinations"
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                    />
                  </svg>
                }
              />
              <StatCard
                label="States Covered"
                value={availableStates.length}
                sublabel="Recorded states"
                accent
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z"
                    />
                  </svg>
                }
              />
              <StatCard
                label="Memories Added"
                value={memories.length}
                sublabel="Journal entries"
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
                    />
                  </svg>
                }
              />
              <StatCard
                label="Photos Saved"
                value={verifiedPhotosCount}
                sublabel="In browser gallery"
                icon={
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                    />
                  </svg>
                }
              />
            </section>

            {/* Quick State Pills */}
            {availableStates.length > 0 && (
              <section aria-label="Filter by visited state" className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedState('All')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                    effectiveState === 'All'
                      ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white shadow-2xs'
                      : 'bg-white border border-[#E9E3D9] text-stone-600 hover:border-[#D93608]/50 hover:text-[#292521]'
                  }`}
                >
                  All States ({locations.length})
                </button>
                {availableStates.map((st) => {
                  const active = effectiveState === st.name;
                  return (
                    <button
                      key={st.name}
                      type="button"
                      onClick={() => setSelectedState(active ? 'All' : st.name)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                        active
                          ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white font-semibold shadow-2xs'
                          : 'bg-white border border-[#E9E3D9] text-stone-600 hover:border-[#D93608]/50 hover:text-[#292521]'
                      }`}
                    >
                      {st.name} ({st.count})
                    </button>
                  );
                })}
              </section>
            )}

            {/* Filter & Sort Controls */}
            <FilterBar
              ariaLabel="Search, filter, and sort visited locations"
              showingCount={filteredAndSortedLocations.length}
              totalCount={locations.length}
              itemLabel="destination"
              itemPluralLabel="destinations"
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-5 relative">
                  <label htmlFor="my-travels-search" className="sr-only">
                    Search destinations by name or state
                  </label>
                  <svg
                    className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    id="my-travels-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search destination, state, or notes..."
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-8`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#292521] text-xs p-1 rounded cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="md:col-span-4">
                  <label htmlFor="my-travels-state" className="sr-only">
                    Filter by state
                  </label>
                  <select
                    id="my-travels-state"
                    value={effectiveState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="All">All States ({locations.length})</option>
                    {availableStates.map((st) => (
                      <option key={st.name} value={st.name}>
                        {st.name} ({st.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label htmlFor="my-travels-sort" className="sr-only">
                    Sort visited destinations
                  </label>
                  <select
                    id="my-travels-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="date-desc">Newest Visit</option>
                    <option value="date-asc">Oldest Visit</option>
                    <option value="name-asc">Name A–Z</option>
                    <option value="name-desc">Name Z–A</option>
                    <option value="memories-desc">Most Memories</option>
                  </select>
                </div>
              </div>
            </FilterBar>

            {/* Visited Location Cards Grid */}
            {filteredAndSortedLocations.length === 0 ? (
              <EmptyState
                title="No matching destinations"
                description="Try adjusting your search query or state filter to see your saved places."
                primaryActionLabel="Clear Filters"
                onPrimaryAction={handleClearFilters}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredAndSortedLocations.map((loc) => {
                  const key = getLocationMetaKey(loc);
                  const isSelected = isSameLocation(loc, selectedLocation);
                  const meta = locationMetaMap[key] || {
                    memoryCount: 0,
                    thumbnailUrl: null,
                    latestMemoryTitle: '',
                  };

                  return (
                    <article
                      key={key}
                      onClick={() => handleSelectLocation(loc)}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`${CARD_INTERACTIVE_CLASS} overflow-hidden flex flex-col justify-between group cursor-pointer ${
                        isSelected
                          ? '!border-[#D93608] ring-2 ring-[#D93608]/15 shadow-[0_12px_28px_-10px_rgba(217,54,8,0.24)]'
                          : ''
                      }`}
                    >
                      <div>
                        {/* Card Image / Editorial Placeholder */}
                        <div className="relative aspect-[16/10] bg-[#F3EFE6] border-b border-[#E9E3D9] overflow-hidden">
                          {meta.thumbnailUrl ? (
                            <img
                              src={meta.thumbnailUrl}
                              alt={loc.name}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F8F6F1] via-[#F3EFE6] to-[#EDE5D8] text-stone-400 px-4 text-center">
                              <div className="w-11 h-11 rounded-full bg-white/90 border border-[#E9E3D9] text-[#D93608] flex items-center justify-center mb-2 shadow-2xs">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                                  />
                                </svg>
                              </div>
                              <span className="text-xs font-medium text-stone-500">
                                {loc.stateName || 'India Destination'}
                              </span>
                            </div>
                          )}

                          {isSelected && (
                            <span className="absolute top-2.5 left-2.5 bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-xs">
                              Selected
                            </span>
                          )}

                          {meta.memoryCount > 0 && (
                            <span className="absolute bottom-2.5 right-2.5 bg-[#292521]/85 backdrop-blur-xs text-[#F8F6F1] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                              {meta.memoryCount} {meta.memoryCount === 1 ? 'memory' : 'memories'}
                            </span>
                          )}
                        </div>

                        {/* Card Content */}
                        <div className="p-5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            {loc.stateName ? (
                              <span className={BADGE_ACCENT_CLASS}>{loc.stateName}</span>
                            ) : (
                              <span className={BADGE_NEUTRAL_CLASS}>India</span>
                            )}
                            <span className="text-stone-500 font-medium truncate">
                              {loc.lastVisited || 'Date not recorded'}
                            </span>
                          </div>

                          <h2
                            className={`font-serif font-bold text-xl tracking-tight leading-snug ${
                              isSelected ? 'text-[#C92D00]' : 'text-[#292521]'
                            }`}
                          >
                            {loc.name}
                          </h2>

                          {loc.description ? (
                            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-2">
                              {loc.description}
                            </p>
                          ) : meta.latestMemoryTitle ? (
                            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-2">
                              Latest story: <span className="font-medium text-[#292521]">{meta.latestMemoryTitle}</span>
                            </p>
                          ) : (
                            <p className="text-xs text-stone-500 leading-relaxed">
                              Open this destination&apos;s journal to add memories and travel photography.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-4 py-3 border-t border-[#F3EFE6] bg-[#F8F6F1]/70 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <SecondaryButton
                            onClick={(e) => {
                              e.stopPropagation();
                              handleViewOnMap(loc);
                            }}
                            className="!px-2.5 !py-1.5 !text-xs"
                            aria-label={`View ${loc.name} on map`}
                          >
                            Map
                          </SecondaryButton>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenAddMemory(loc);
                            }}
                            aria-label={`Add memory for ${loc.name}`}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#C92D00] bg-orange-50/90 hover:bg-orange-100 border border-orange-200/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                          >
                            + Memory
                          </button>
                        </div>

                        <PrimaryButton
                          onClick={(e) => {
                            e.stopPropagation();
                            handleViewDetails(loc);
                          }}
                          className="!px-3 !py-1.5 !text-xs"
                          aria-label={`Open journal for ${loc.name}`}
                        >
                          <span>Open Journal</span>
                          <span aria-hidden="true">→</span>
                        </PrimaryButton>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {addMemoryTarget && (
        <AddMemoryModal
          location={addMemoryTarget}
          existingPhotoUrls={photoUrls}
          onClose={() => setAddMemoryTarget(null)}
          onMemorySaved={handleMemorySaved}
        />
      )}
    </>
  );
};

export default MyTravels;
