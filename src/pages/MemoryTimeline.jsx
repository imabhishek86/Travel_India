import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import { CONTAINER_NARROW_CLASS } from '../styles/designTokens';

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
  const { memories, photoUrls, refreshMemories, deleteMemoryWithImages } =
    useMemoriesWithPhotos();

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

  const effectiveSelectedYear =
    selectedYear === 'All' || availableYears.includes(selectedYear)
      ? selectedYear
      : 'All';

  const effectiveSelectedLocation =
    selectedLocation === 'All' || availableLocations.includes(selectedLocation)
      ? selectedLocation
      : 'All';

  const filteredMemories = useMemo(() => {
    return memories.filter((memory) => {
      const parsed = parseMemoryYearMonth(memory.visitDate);
      const matchesYear =
        effectiveSelectedYear === 'All' ||
        (parsed && String(parsed.year) === effectiveSelectedYear);

      const matchesLocation =
        effectiveSelectedLocation === 'All' ||
        memory.locationName === effectiveSelectedLocation;

      return matchesYear && matchesLocation;
    });
  }, [memories, effectiveSelectedYear, effectiveSelectedLocation]);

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
    effectiveSelectedYear !== 'All' ||
    effectiveSelectedLocation !== 'All' ||
    sortOrder !== 'newest';

  const handleClearFilters = () => {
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

    return (
      <article
        key={memory.id}
        onClick={() => setSelectedMemory(memory)}
        className="relative group cursor-pointer"
        aria-label={`${memory.title}, ${memory.locationName}, visited ${formatMemoryDate(memory.visitDate)}`}
      >
        {/* Timeline Bullet Node */}
        <span
          className="absolute -left-[31px] sm:-left-[39px] top-5 w-4 h-4 rounded-full bg-orange-600 border-4 border-[#faf9f6] shadow-2xs group-hover:scale-125 group-hover:bg-orange-700 transition-all"
          aria-hidden="true"
        />

        <div className="bg-white border border-stone-200 hover:border-orange-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-md transition-all flex flex-col sm:flex-row gap-4">
          {/* Thumbnail */}
          <div className="relative w-full sm:w-40 md:w-44 h-44 sm:h-32 rounded-xl overflow-hidden bg-[#f4f1ea] border border-stone-100 shrink-0">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={memory.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 px-3 text-center">
                <svg
                  className="w-7 h-7 mb-1 text-stone-300"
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
                <span className="text-[11px] font-medium text-stone-400">No photo</span>
              </div>
            )}

            {photoIds.length > 0 && (
              <span className="absolute bottom-2 right-2 bg-stone-900/75 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
                {photoIds.length} {photoIds.length === 1 ? 'photo' : 'photos'}
              </span>
            )}
          </div>

          {/* Card Body */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-orange-800 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md truncate max-w-[210px]">
                  <span aria-hidden="true">📍</span>
                  <span className="truncate">{memory.locationName}</span>
                </span>
                <span className="text-stone-500 font-medium shrink-0">
                  {formatMemoryDate(memory.visitDate)}
                </span>
              </div>

              <h3 className="text-lg font-bold font-serif text-stone-800 tracking-tight leading-snug break-words">
                {memory.title}
              </h3>

              {memory.description && (
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed line-clamp-3">
                  {memory.description}
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
              <span className="text-xs text-stone-500 font-medium">
                <span aria-hidden="true">📷 </span>
                {photoIds.length} {photoIds.length === 1 ? 'photo' : 'photos'}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedMemory(memory);
                }}
                aria-label={`View details for ${memory.title}`}
                className="text-xs font-semibold text-orange-700 hover:text-orange-800 inline-flex items-center gap-1 cursor-pointer rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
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
      <main className={CONTAINER_NARROW_CLASS}>
        <PageHeader
          eyebrow="Chronological Journal"
          title="Travel Memories Timeline"
          description="Relive your recorded India travel memories organized by year and month."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/timeline', label: 'Places Timeline' },
          ]}
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-xs text-stone-500 font-medium">
            <span>
              Total Memories: <strong className="text-stone-800">{memories.length}</strong>
            </span>
            {memories.length > 0 && (
              <>
                <span className="text-stone-300">•</span>
                <span>
                  Showing: <strong className="text-stone-800">{filteredMemories.length}</strong>
                </span>
              </>
            )}
          </div>
        </PageHeader>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <svg
                className="w-5 h-5 text-emerald-600 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              aria-label="Dismiss notification"
              className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-1.5 py-0.5 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              ✕
            </button>
          </div>
        )}

        {/* Empty State */}
        {memories.length === 0 ? (
          <section
            aria-label="Empty Memories Timeline"
            className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-14 text-center shadow-2xs"
          >
            <div className="w-16 h-16 rounded-full bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto mb-5 text-2xl">
              <span aria-hidden="true">🗓️</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-800 mb-2">
              No memories in your timeline yet
            </h2>
            <p className="text-sm text-stone-600 max-w-md mx-auto mb-6">
              Select a location on the map and add your first travel memory to see it appear chronologically here.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
              >
                Explore India Map
              </button>
              <button
                type="button"
                onClick={() => navigate('/memories')}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
              >
                View Memories Gallery
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-8">
            {/* Filter & Sort Bar */}
            <section
              aria-label="Filter and sort memories timeline"
              className="bg-white border border-stone-200 rounded-2xl p-4 shadow-2xs space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Year Filter */}
                <div>
                  <label htmlFor="memory-timeline-year" className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Year
                  </label>
                  <select
                    id="memory-timeline-year"
                    value={effectiveSelectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#faf9f6] focus:bg-white text-sm text-stone-800 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20 cursor-pointer"
                  >
                    <option value="All">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Location Filter */}
                <div>
                  <label htmlFor="memory-timeline-location" className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Location
                  </label>
                  <select
                    id="memory-timeline-location"
                    value={effectiveSelectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#faf9f6] focus:bg-white text-sm text-stone-800 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20 cursor-pointer"
                  >
                    <option value="All">All Locations</option>
                    {availableLocations.map((locName) => (
                      <option key={locName} value={locName}>
                        {locName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort Order */}
                <div>
                  <label htmlFor="memory-timeline-sort" className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1">
                    Sort
                  </label>
                  <select
                    id="memory-timeline-sort"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#faf9f6] focus:bg-white text-sm text-stone-800 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20 cursor-pointer"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs text-stone-500">
                <span>
                  Showing <strong className="text-stone-800">{filteredMemories.length}</strong> of{' '}
                  <strong className="text-stone-800">{memories.length}</strong>{' '}
                  {memories.length === 1 ? 'memory' : 'memories'}
                </span>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="font-semibold text-orange-700 hover:text-orange-800 transition-colors cursor-pointer rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </section>

            {/* Filtered Empty State */}
            {filteredMemories.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 text-center shadow-2xs space-y-3">
                <h2 className="text-lg font-bold font-serif text-stone-800">
                  No memories match these filters
                </h2>
                <p className="text-sm text-stone-500 max-w-sm mx-auto">
                  Try selecting a different year or location filter.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="space-y-12">
                {/* Year -> Month -> Memory Cards */}
                {yearGroups.map(({ year, totalInYear, months }) => (
                  <section key={year} aria-labelledby={`memory-year-${year}`} className="space-y-6">
                    {/* Year Heading */}
                    <div className="flex items-center gap-3">
                      <h2
                        id={`memory-year-${year}`}
                        className="font-serif font-bold text-2xl sm:text-3xl text-stone-800 tracking-tight"
                      >
                        {year}
                      </h2>
                      <div className="h-px flex-1 bg-stone-200" />
                      <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                        {totalInYear} {totalInYear === 1 ? 'memory' : 'memories'}
                      </span>
                    </div>

                    <div className="space-y-8">
                      {months.map(({ monthIndex, monthLabel, memories: monthMemories }) => (
                        <div key={`${year}-${monthIndex}`} className="space-y-4">
                          {/* Month Sub-header */}
                          <div className="flex items-center gap-2.5 pl-1">
                            <span className="inline-block w-2 h-2 rounded-full bg-orange-600" aria-hidden="true" />
                            <h3 className="text-sm sm:text-base font-bold uppercase tracking-wider text-orange-800">
                              {monthLabel} {year}
                            </h3>
                            <span className="text-xs text-stone-400 font-medium">
                              ({monthMemories.length})
                            </span>
                          </div>

                          {/* Vertical Timeline Track */}
                          <div className="relative pl-6 sm:pl-8 border-l-2 border-orange-200 space-y-5 ml-3 sm:ml-4">
                            {monthMemories.map(renderTimelineCard)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}

                {/* Undated Fallback Section */}
                {undatedMemories.length > 0 && (
                  <section aria-labelledby="memory-undated-heading" className="pt-8 border-t border-stone-200 space-y-5">
                    <div className="flex items-center gap-3">
                      <h2
                        id="memory-undated-heading"
                        className="font-serif font-bold text-xl sm:text-2xl text-stone-700 tracking-tight"
                      >
                        Date Not Recorded
                      </h2>
                      <div className="h-px flex-1 bg-stone-200" />
                      <span className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                        {undatedMemories.length} {undatedMemories.length === 1 ? 'memory' : 'memories'}
                      </span>
                    </div>

                    <div className="relative pl-6 sm:pl-8 border-l-2 border-stone-300 space-y-5 ml-3 sm:ml-4">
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
