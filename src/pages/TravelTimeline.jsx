import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import FilterBar from '../components/ui/FilterBar';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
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
  CONTAINER_NARROW_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
} from '../styles/designTokens';

const getLocationMetaKey = (loc) =>
  loc.id ||
  `${Number(loc.lat || 0).toFixed(4)},${Number(loc.lng || 0).toFixed(4)}-${loc.name || ''}`;

const TravelTimeline = () => {
  const navigate = useNavigate();
  const {
    memories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
  } = useMemoriesWithPhotos();

  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedState, setSelectedState] = useState('All');

  // Load locations from the single existing source of truth (localStorage or DEFAULT_DEMO_LOCATIONS)
  const [locations] = useState(() => {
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
  });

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

  const availableStates = useMemo(() => {
    const states = new Set(
      locations.map((loc) => (loc.stateName || '').trim()).filter(Boolean)
    );
    return Array.from(states).sort((a, b) => a.localeCompare(b));
  }, [locations]);

  const effectiveState =
    selectedState === 'All' || availableStates.includes(selectedState)
      ? selectedState
      : 'All';

  const filteredLocations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      const matchesName = !query || (loc.name || '').toLowerCase().includes(query);
      const matchesStateQuery =
        !query || (loc.stateName || '').toLowerCase().includes(query);
      const matchesStateFilter =
        effectiveState === 'All' || (loc.stateName || '').trim() === effectiveState;
      return (matchesName || matchesStateQuery) && matchesStateFilter;
    });
  }, [locations, searchQuery, effectiveState]);

  const { datedLocations, undatedLocations } = useMemo(() => {
    const dated = [];
    const undated = [];

    filteredLocations.forEach((loc) => {
      const parsed = parseVisitDate(loc.lastVisited);
      if (parsed) {
        dated.push({ ...loc, _parsedDate: parsed });
      } else {
        undated.push(loc);
      }
    });

    return { datedLocations: dated, undatedLocations: undated };
  }, [filteredLocations]);

  const groupedByYear = useMemo(() => {
    const yearMap = new Map();

    datedLocations.forEach((loc) => {
      const y = loc._parsedDate.year;
      if (!yearMap.has(y)) {
        yearMap.set(y, []);
      }
      yearMap.get(y).push(loc);
    });

    for (const [, locs] of yearMap.entries()) {
      locs.sort((a, b) => {
        if (sortOrder === 'newest') {
          return b._parsedDate.timestamp - a._parsedDate.timestamp;
        }
        return a._parsedDate.timestamp - b._parsedDate.timestamp;
      });
    }

    const sortedYears = Array.from(yearMap.keys()).sort((a, b) =>
      sortOrder === 'newest' ? b - a : a - b
    );

    return sortedYears.map((year) => ({
      year,
      locations: yearMap.get(year),
    }));
  }, [datedLocations, sortOrder]);

  const handleViewOnMap = (loc) => {
    try {
      localStorage.setItem('travelMapSelectedLocation', JSON.stringify(loc));
    } catch (err) {
      console.error('Error saving travelMapSelectedLocation:', err);
    }

    if (window.dataLayer) {
      window.dataLayer.push({
        event: 'view_on_map',
        location_name: loc.name,
      });
    }

    navigate('/', { state: { selectedLocation: loc } });
  };

  const handleViewDetails = (loc) => {
    if (window.dataLayer) {
      window.dataLayer.push({
        event: 'view_location',
        location_name: loc.name,
      });
    }

    navigate('/location/details', { state: loc });
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || effectiveState !== 'All' || sortOrder !== 'newest';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedState('All');
    setSortOrder('newest');
  };

  const totalPlaces = locations.length;
  const totalDatedPlaces = useMemo(
    () => locations.filter((loc) => Boolean(parseVisitDate(loc.lastVisited))).length,
    [locations]
  );

  const renderLocationCard = (loc, isDated) => {
    const key = getLocationMetaKey(loc);
    const meta = locationMetaMap[key] || { memoryCount: 0, thumbnailUrl: null };

    return (
      <article
        key={key}
        className="relative group"
        aria-label={`${loc.name}, ${isDated ? `visited ${loc.lastVisited}` : 'date not recorded'}`}
      >
        <span
          className={`absolute -left-[31px] sm:-left-[39px] top-6 w-4 h-4 rounded-full border-4 border-[#F8F6F1] shadow-2xs group-hover:scale-125 transition-all ${
            isDated
              ? 'bg-[#D93608] group-hover:bg-[#B52800]'
              : 'bg-stone-400 group-hover:bg-stone-600'
          }`}
          aria-hidden="true"
        />

        <div className={`${CARD_INTERACTIVE_CLASS} p-4 sm:p-5 flex flex-col sm:flex-row gap-4`}>
          {/* Thumbnail */}
          <div
            onClick={() => handleViewDetails(loc)}
            className="relative w-full sm:w-40 h-40 sm:h-auto sm:min-h-[132px] rounded-xl overflow-hidden bg-[#F3EFE6] border border-[#E9E3D9] shrink-0 cursor-pointer"
          >
            {meta.thumbnailUrl ? (
              <img
                src={meta.thumbnailUrl}
                alt={loc.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F8F6F1] to-[#EDE5D8] text-stone-400 px-3 text-center">
                <svg
                  className={`w-6 h-6 mb-1 ${isDated ? 'text-[#D93608]' : 'text-stone-400'}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.7}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                  />
                </svg>
                <span className="text-[11px] font-medium text-stone-500 truncate max-w-full">
                  {loc.stateName || 'India'}
                </span>
              </div>
            )}

            {meta.memoryCount > 0 && (
              <span className="absolute bottom-2 right-2 bg-[#292521]/85 backdrop-blur-xs text-[#F8F6F1] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                {meta.memoryCount} {meta.memoryCount === 1 ? 'memory' : 'memories'}
              </span>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {isDated ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C92D00] bg-orange-50/90 border border-orange-200/80 px-2.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D93608]" aria-hidden="true" />
                    {loc.lastVisited}
                  </span>
                ) : (
                  <span className={`${BADGE_NEUTRAL_CLASS} italic`}>
                    Date not recorded
                  </span>
                )}

                {loc.stateName && (
                  <span className={`${BADGE_NEUTRAL_CLASS} shrink-0`}>
                    {loc.stateName}
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight leading-snug">
                  {loc.name}
                </h3>
              </div>

              {loc.description ? (
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-2">
                  {loc.description}
                </p>
              ) : meta.latestMemoryTitle ? (
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-2">
                  Journal entry: <span className="font-medium text-[#292521]">{meta.latestMemoryTitle}</span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#F3EFE6]">
              <SecondaryButton
                onClick={() => handleViewOnMap(loc)}
                className="!px-3.5 !py-1.5 !text-xs"
                aria-label={`View ${loc.name} on map`}
              >
                View on Map
              </SecondaryButton>

              <PrimaryButton
                onClick={() => handleViewDetails(loc)}
                className="!px-3.5 !py-1.5 !text-xs"
                aria-label={`View details for ${loc.name}`}
              >
                <span>View Details</span>
                <span aria-hidden="true">→</span>
              </PrimaryButton>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <main className={CONTAINER_NARROW_CLASS}>
      <PageHeader
        eyebrow="Chronological Atlas"
        title="Travel Timeline"
        description="Trace every destination you have explored across India, organized year by year."
        rightLinks={[
          { to: '/my-travels', label: 'My Travels' },
          { to: '/memory-timeline', label: 'Memory Timeline' },
          { to: '/memories', label: 'Memories Gallery' },
        ]}
      />

      <StatusBanner
        message={memoriesError}
        variant="error"
        actionLabel="Retry Sync"
        onAction={refreshMemories}
        onDismiss={clearMemoriesError}
        className="mb-6"
      />

      {isLoadingMemories && (
        <div className="mb-4 text-xs text-stone-500">Syncing cloud memory highlights...</div>
      )}

      {locations.length === 0 ? (
        <EmptyState
          icon={
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          title="No travel timeline entries yet"
          description="Start exploring India on the interactive map and your visited destinations will appear chronologically here."
          primaryActionLabel="Explore India Map"
          onPrimaryAction={() => navigate('/')}
        />
      ) : (
        <div className="space-y-8">
          {/* Travel Statistics Summary */}
          <section
            aria-label="Travel Timeline Statistics"
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            <StatCard
              label="Places Visited"
              value={totalPlaces}
              sublabel="Saved destinations"
            />
            <StatCard
              label="States Covered"
              value={availableStates.length}
              sublabel="Recorded states"
              accent
            />
            <StatCard
              label="Dated Trips"
              value={totalDatedPlaces}
              sublabel="With visit dates"
            />
          </section>

          {/* Search, Filter & Sort Toolbar */}
          <FilterBar
            ariaLabel="Filter and sort travel locations"
            showingCount={filteredLocations.length}
            totalCount={locations.length}
            itemLabel="place"
            itemPluralLabel="places"
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-5 relative">
                <label htmlFor="timeline-search" className="sr-only">
                  Search by destination or state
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
                  id="timeline-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search place or state..."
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

              <div className="sm:col-span-4">
                <label htmlFor="timeline-state-filter" className="sr-only">
                  Filter by state
                </label>
                <select
                  id="timeline-state-filter"
                  value={effectiveState}
                  onChange={(e) => setSelectedState(e.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="All">All States ({locations.length})</option>
                  {availableStates.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="timeline-sort" className="sr-only">
                  Sort timeline locations
                </label>
                <select
                  id="timeline-sort"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
            </div>
          </FilterBar>

          {filteredLocations.length === 0 ? (
            <EmptyState
              title="No matching destinations"
              description="Try another search query or clear your state filter."
              primaryActionLabel="Clear Filters"
              onPrimaryAction={handleClearFilters}
            />
          ) : (
            <div className="space-y-12">
              {/* Chronological Year Groups */}
              {groupedByYear.map(({ year, locations: yearLocs }) => (
                <section key={year} aria-labelledby={`year-heading-${year}`}>
                  <div className="flex items-center gap-3 mb-6">
                    <span className={`${BADGE_ACCENT_CLASS} !text-xs !px-3 !py-1`}>
                      Year
                    </span>
                    <h2
                      id={`year-heading-${year}`}
                      className="font-serif font-bold text-2xl md:text-3xl text-[#292521] tracking-tight"
                    >
                      {year}
                    </h2>
                    <div className="h-px flex-1 bg-[#E9E3D9]" />
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                      {yearLocs.length} {yearLocs.length === 1 ? 'place' : 'places'}
                    </span>
                  </div>

                  <div className="relative pl-6 sm:pl-8 border-l-2 border-orange-200/90 space-y-5 ml-3 sm:ml-4">
                    {yearLocs.map((loc) => renderLocationCard(loc, true))}
                  </div>
                </section>
              ))}

              {/* Locations without Recorded Dates */}
              {undatedLocations.length > 0 && (
                <section className="pt-8 border-t border-[#E9E3D9]" aria-labelledby="undated-heading">
                  <div className="flex items-center gap-3 mb-6">
                    <h2
                      id="undated-heading"
                      className="font-serif font-bold text-xl md:text-2xl text-stone-700 tracking-tight"
                    >
                      Date Not Recorded
                    </h2>
                    <div className="h-px flex-1 bg-[#E9E3D9]" />
                    <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                      {undatedLocations.length}{' '}
                      {undatedLocations.length === 1 ? 'place' : 'places'}
                    </span>
                  </div>

                  <div className="relative pl-6 sm:pl-8 border-l-2 border-[#E9E3D9] space-y-5 ml-3 sm:ml-4">
                    {undatedLocations.map((loc) => renderLocationCard(loc, false))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
};

export default TravelTimeline;
