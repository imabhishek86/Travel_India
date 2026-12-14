import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import FilterBar from '../components/ui/FilterBar';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_WIDE_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  SELECT_CLASS,
} from '../styles/designTokens';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const parseMemoryYearMonth = (visitDate) => {
  if (!visitDate || typeof visitDate !== 'string') return null;
  const trimmed = visitDate.trim();
  if (!trimmed) return null;

  const parsed = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  const year = parsed.getFullYear();
  const monthIndex = parsed.getMonth();
  return {
    year,
    monthIndex,
    monthLabel: MONTH_NAMES[monthIndex] || 'Unknown Month',
    timestamp: parsed.getTime(),
  };
};

const MemoryTimeline = () => {
  const navigate = useNavigate();
  const {
    memories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  } = useMemoriesWithPhotos();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const availableYears = useMemo(() => {
    const years = new Set();
    memories.forEach((memory) => {
      const parsed = parseMemoryYearMonth(memory.visitDate);
      if (parsed) {
        years.add(String(parsed.year));
      }
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [memories]);

  const availableLocations = useMemo(() => {
    const names = new Set(
      memories.map((memory) => (memory.locationName || '').trim()).filter(Boolean)
    );
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [memories]);

  const totalPhotosCount = useMemo(() => {
    const uniquePhotoIds = new Set();
    memories.forEach((memory) => {
      if (!Array.isArray(memory.photoIds)) return;
      memory.photoIds.forEach((pid) => {
        if (typeof pid === 'string' && photoUrls[pid]) {
          uniquePhotoIds.add(pid);
        }
      });
    });
    return uniquePhotoIds.size;
  }, [memories, photoUrls]);

  const effectiveSelectedYear =
    selectedYear === 'All' || availableYears.includes(selectedYear)
      ? selectedYear
      : 'All';

  const effectiveSelectedLocation =
    selectedLocation === 'All' || availableLocations.includes(selectedLocation)
      ? selectedLocation
      : 'All';

  const filteredMemories = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return memories.filter((memory) => {
      const titleMatch = (memory.title || '').toLowerCase().includes(normalizedQuery);
      const locationTextMatch = (memory.locationName || '').toLowerCase().includes(normalizedQuery);
      const matchesSearch = !normalizedQuery || titleMatch || locationTextMatch;

      const parsed = parseMemoryYearMonth(memory.visitDate);
      const matchesYear =
        effectiveSelectedYear === 'All' ||
        (parsed && String(parsed.year) === effectiveSelectedYear);

      const matchesLocation =
        effectiveSelectedLocation === 'All' ||
        memory.locationName === effectiveSelectedLocation;

      return matchesSearch && matchesYear && matchesLocation;
    });
  }, [memories, searchQuery, effectiveSelectedYear, effectiveSelectedLocation]);

  const { yearGroups, undatedMemories } = useMemo(() => {
    const yearMap = new Map();
    const undated = [];

    filteredMemories.forEach((memory) => {
      const parsed = parseMemoryYearMonth(memory.visitDate);
      if (!parsed) {
        undated.push(memory);
        return;
      }

      if (!yearMap.has(parsed.year)) {
        yearMap.set(parsed.year, new Map());
      }
      const monthMap = yearMap.get(parsed.year);

      if (!monthMap.has(parsed.monthIndex)) {
        monthMap.set(parsed.monthIndex, {
          monthIndex: parsed.monthIndex,
          monthLabel: parsed.monthLabel,
          items: [],
        });
      }

      monthMap.get(parsed.monthIndex).items.push({
        ...memory,
        _timestamp: parsed.timestamp,
      });
    });

    const sortedYears = Array.from(yearMap.keys()).sort((a, b) =>
      sortOrder === 'newest' ? b - a : a - b
    );

    const groups = sortedYears.map((year) => {
      const monthMap = yearMap.get(year);
      const sortedMonthIndices = Array.from(monthMap.keys()).sort((a, b) =>
        sortOrder === 'newest' ? b - a : a - b
      );

      let totalInYear = 0;
      const months = sortedMonthIndices.map((monthIdx) => {
        const bucket = monthMap.get(monthIdx);
        const sortedItems = [...bucket.items].sort((a, b) => {
          if (a._timestamp !== b._timestamp) {
            return sortOrder === 'newest'
              ? b._timestamp - a._timestamp
              : a._timestamp - b._timestamp;
          }
          return sortOrder === 'newest'
            ? (b.updatedAt || '').localeCompare(a.updatedAt || '')
            : (a.updatedAt || '').localeCompare(b.updatedAt || '');
        });

        totalInYear += sortedItems.length;
        return {
          monthIndex: bucket.monthIndex,
          monthLabel: bucket.monthLabel,
          memories: sortedItems,
        };
      });

      return {
        year,
        totalInYear,
        months,
      };
    });

    const sortedUndated = [...undated].sort((a, b) =>
      sortOrder === 'newest'
        ? (b.updatedAt || '').localeCompare(a.updatedAt || '')
        : (a.updatedAt || '').localeCompare(b.updatedAt || '')
    );

    return { yearGroups: groups, undatedMemories: sortedUndated };
  }, [filteredMemories, sortOrder]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    effectiveSelectedYear !== 'All' ||
    effectiveSelectedLocation !== 'All' ||
    sortOrder !== 'newest';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedYear('All');
    setSelectedLocation('All');
    setSortOrder('newest');
  };

  const handleMemorySaved = (savedMemory) => {
    refreshMemories();
    setEditingMemory(null);
    setSelectedMemory(savedMemory || null);
    setStatusMessage('Memory updated successfully!');
  };

  const handleDeleteMemory = async (memory) => {
    await deleteMemoryWithImages(memory);
    setSelectedMemory(null);
    setStatusMessage('Memory deleted.');
  };

  const renderTimelineCard = (memory) => {
    const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];
    const firstAvailablePhotoId = photoIds.find((pid) => Boolean(photoUrls[pid]));
    const thumbnailUrl = firstAvailablePhotoId ? photoUrls[firstAvailablePhotoId] : null;
    const verifiedCount = photoIds.filter((pid) => Boolean(photoUrls[pid])).length;
    const displayPhotoCount = verifiedCount || photoIds.length;

    return (
      <article
        key={memory.id}
        onClick={() => setSelectedMemory(memory)}
        className="relative group cursor-pointer"
        aria-label={`${memory.title}, ${memory.locationName}, visited ${formatMemoryDate(memory.visitDate)}`}
      >
        {/* Editorial Timeline Node */}
        <span
          className="absolute -left-[27px] sm:-left-[39px] top-6 w-4 h-4 rounded-full bg-[#D93608] border-4 border-[#F8F6F1] shadow-2xs group-hover:scale-125 group-hover:bg-[#B52800] transition-all"
          aria-hidden="true"
        />

        <div className={`${CARD_INTERACTIVE_CLASS} p-4 sm:p-5 lg:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6`}>
          {/* Large Responsive Photograph */}
          <div className="relative w-full sm:w-52 md:w-60 lg:w-64 aspect-[16/10] sm:aspect-[4/3] rounded-xl overflow-hidden bg-[#F3EFE6] border border-[#E9E3D9] shrink-0">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={memory.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F8F6F1] via-[#F3EFE6] to-[#EDE5D8] text-stone-400 px-3 text-center">
                <svg
                  className="w-8 h-8 mb-1.5 text-stone-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                  />
                </svg>
                <span className="text-[11px] font-medium text-stone-500">Journal Story</span>
              </div>
            )}

            {displayPhotoCount > 0 && (
              <span className="absolute bottom-2.5 right-2.5 bg-[#292521]/85 backdrop-blur-xs text-[#F8F6F1] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                {displayPhotoCount} {displayPhotoCount === 1 ? 'photo' : 'photos'}
              </span>
            )}
          </div>

          {/* Editorial Story Body */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className={`${BADGE_ACCENT_CLASS} max-w-[230px]`}>
                  <span className="truncate">{memory.locationName}</span>
                </span>
                <time className="text-stone-500 font-semibold tracking-wide shrink-0">
                  {formatMemoryDate(memory.visitDate)}
                </time>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight leading-snug break-words">
                {memory.title}
              </h3>

              {memory.description && (
                <p className="text-sm text-stone-600 leading-relaxed line-clamp-3">
                  {memory.description}
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-[#F3EFE6] flex items-center justify-between gap-2">
              <span className="text-xs text-stone-500 font-medium">
                {displayPhotoCount} {displayPhotoCount === 1 ? 'photograph' : 'photographs'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedMemory(memory);
                }}
                aria-label={`View details for ${memory.title}`}
                className="text-xs sm:text-sm font-semibold text-[#D93608] hover:text-[#B52800] inline-flex items-center gap-1 cursor-pointer rounded-lg px-2.5 py-1 hover:bg-orange-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
              >
                <span>View Details</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <>
      <main className={`${CONTAINER_WIDE_CLASS} max-w-5xl`}>
        <PageHeader
          eyebrow="Chronological Travel Journal"
          title="Your Journey Through Time"
          description="Every place, every photograph and every memory tells a story."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-map', label: 'Memory Map' },
            { to: '/timeline', label: 'Travel Timeline' },
          ]}
        >
          {/* Real Summary Statistics */}
          <div
            aria-label="Memory Timeline Summary"
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mt-6"
          >
            <StatCard
              label="Total Memories"
              value={memories.length}
              sublabel="Preserved stories"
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
              label="Years of Travel"
              value={availableYears.length}
              sublabel="Recorded calendar years"
              accent
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                  />
                </svg>
              }
            />
            <StatCard
              label="Total Photographs"
              value={totalPhotosCount}
              sublabel="Stored in IndexedDB"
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
          </div>
        </PageHeader>

        <StatusBanner
          message={statusMessage}
          onDismiss={() => setStatusMessage('')}
          className="mb-6"
        />

        <StatusBanner
          message={memoriesError}
          variant="error"
          actionLabel="Retry Sync"
          onAction={refreshMemories}
          onDismiss={clearMemoriesError}
          className="mb-6"
        />

        {isLoadingMemories && memories.length === 0 ? (
          <div className="bg-white border border-[#E9E3D9] rounded-2xl p-10 text-center text-sm text-stone-500">
            Loading your memory timeline...
          </div>
        ) : memories.length === 0 ? (
          <EmptyState
            ariaLabel="Empty Memories Timeline"
            icon={
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                />
              </svg>
            }
            title="No memories in your timeline yet"
            description="Select a location on the map and add your first travel memory to see your chronological story unfold here."
            primaryActionLabel="Explore India Map"
            onPrimaryAction={() => navigate('/')}
            secondaryActionLabel="View Memories Gallery"
            onSecondaryAction={() => navigate('/memories')}
          />
        ) : (
          <div className="space-y-8">
            <FilterBar
              ariaLabel="Search, filter, and sort memories timeline"
              showingCount={filteredMemories.length}
              totalCount={memories.length}
              itemLabel="memory"
              itemPluralLabel="memories"
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-2 lg:col-span-5">
                  <label htmlFor="memory-timeline-search" className={LABEL_CLASS}>
                    Search
                  </label>
                  <div className="relative">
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
                      id="memory-timeline-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by title or location..."
                      className={`${INPUT_CLASS} !h-10 pl-9 pr-8`}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#292521] text-xs p-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <label htmlFor="memory-timeline-year" className={LABEL_CLASS}>
                    Year
                  </label>
                  <select
                    id="memory-timeline-year"
                    value={effectiveSelectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="All">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label htmlFor="memory-timeline-location" className={LABEL_CLASS}>
                    Location
                  </label>
                  <select
                    id="memory-timeline-location"
                    value={effectiveSelectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="All">All Locations</option>
                    {availableLocations.map((locName) => (
                      <option key={locName} value={locName}>
                        {locName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-2">
                  <label htmlFor="memory-timeline-sort" className={LABEL_CLASS}>
                    Sort
                  </label>
                  <select
                    id="memory-timeline-sort"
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

            {filteredMemories.length === 0 ? (
              <EmptyState
                title="No memories match these filters"
                description="Try another search term or clear your year and location filters."
                primaryActionLabel="Clear Filters"
                onPrimaryAction={handleClearFilters}
              />
            ) : (
              <div className="space-y-12">
                {yearGroups.map(({ year, totalInYear, months }) => (
                  <section key={year} aria-labelledby={`memory-year-${year}`} className="space-y-6">
                    <div className="flex items-center gap-3">
                      <span className={`${BADGE_ACCENT_CLASS} !px-3 !py-1`}>Chapter</span>
                      <h2
                        id={`memory-year-${year}`}
                        className="font-serif font-bold text-2xl sm:text-3xl text-[#292521] tracking-tight"
                      >
                        {year}
                      </h2>
                      <div className="h-px flex-1 bg-[#E9E3D9]" />
                      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                        {totalInYear} {totalInYear === 1 ? 'memory' : 'memories'}
                      </span>
                    </div>

                    <div className="space-y-8">
                      {months.map(({ monthIndex, monthLabel, memories: monthMemories }) => (
                        <div key={`${year}-${monthIndex}`} className="space-y-4">
                          <div className="flex items-center gap-2.5 pl-1">
                            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#D93608]" aria-hidden="true" />
                            <h3 className="text-sm sm:text-base font-bold uppercase tracking-[0.14em] text-[#C92D00]">
                              {monthLabel} {year}
                            </h3>
                            <span className={BADGE_NEUTRAL_CLASS}>
                              {monthMemories.length}
                            </span>
                          </div>

                          <div className="relative pl-5 sm:pl-8 border-l-2 border-orange-200/90 space-y-5 ml-2.5 sm:ml-4">
                            {monthMemories.map(renderTimelineCard)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}

                {undatedMemories.length > 0 && (
                  <section aria-labelledby="memory-undated-heading" className="pt-8 border-t border-[#E9E3D9] space-y-5">
                    <div className="flex items-center gap-3">
                      <h2
                        id="memory-undated-heading"
                        className="font-serif font-bold text-xl sm:text-2xl text-stone-700 tracking-tight"
                      >
                        Date Not Recorded
                      </h2>
                      <div className="h-px flex-1 bg-[#E9E3D9]" />
                      <span className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                        {undatedMemories.length} {undatedMemories.length === 1 ? 'memory' : 'memories'}
                      </span>
                    </div>

                    <div className="relative pl-5 sm:pl-8 border-l-2 border-[#E9E3D9] space-y-5 ml-2.5 sm:ml-4">
                      {undatedMemories.map(renderTimelineCard)}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Shared Memory Details Modal */}
      {selectedMemory && !editingMemory && (
        <MemoryDetailsModal
          memory={selectedMemory}
          photoUrls={photoUrls}
          onClose={() => setSelectedMemory(null)}
          onEdit={(memory) => setEditingMemory(memory)}
          onDelete={handleDeleteMemory}
        />
      )}

      {/* Shared Add/Edit Memory Modal */}
      {editingMemory && (
        <AddMemoryModal
          location={{
            id: editingMemory.locationId,
            name: editingMemory.locationName,
            lat: editingMemory.lat,
            lng: editingMemory.lng,
          }}
          initialMemory={editingMemory}
          existingPhotoUrls={photoUrls}
          onClose={() => setEditingMemory(null)}
          onMemorySaved={handleMemorySaved}
        />
      )}
    </>
  );
};

export default MemoryTimeline;
