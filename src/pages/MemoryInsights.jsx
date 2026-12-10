import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import {
  resolveMemoryCoordinates,
  resolveMemoryStateName,
} from '../utils/memoryStorage';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import { CONTAINER_WIDE_CLASS } from '../styles/designTokens';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const parseValidVisitDate = (visitDate) => {
  if (!visitDate || typeof visitDate !== 'string') return null;
  const trimmed = visitDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;

  const parsed = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  const year = parsed.getFullYear();
  const monthIndex = parsed.getMonth();
  return {
    year,
    monthIndex,
    monthKey: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
    monthLabel: `${SHORT_MONTHS[monthIndex]} ${year}`,
    timestamp: parsed.getTime(),
  };
};

const getSortableTime = (memory) => {
  const parsed = parseValidVisitDate(memory.visitDate);
  if (parsed) return parsed.timestamp;
  const fallbackTs = Date.parse(memory.updatedAt || memory.createdAt || '');
  return Number.isNaN(fallbackTs) ? 0 : fallbackTs;
};

const MemoryInsights = () => {
  const navigate = useNavigate();
  const { memories, photoUrls, refreshMemories, deleteMemoryWithImages } =
    useMemoriesWithPhotos();

  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const analytics = useMemo(() => {
    const totalMemories = memories.length;
    const verifiedPhotoIdSet = new Set();

    const locationMap = new Map();
    const stateMap = new Map();
    const monthMap = new Map();
    const yearMap = new Map();

    let undatedCount = 0;
    let unstatedCount = 0;

    memories.forEach((memory) => {
      // Count only verified IndexedDB photos, avoiding double counting
      const memoryUniquePhotos = new Set();
      if (Array.isArray(memory.photoIds)) {
        memory.photoIds.forEach((pid) => {
          if (typeof pid === 'string' && photoUrls[pid]) {
            memoryUniquePhotos.add(pid);
            verifiedPhotoIdSet.add(pid);
          }
        });
      }

      // Group by canonical location (coordinates if available, otherwise locationId)
      const coords = resolveMemoryCoordinates(memory);
      const locKey = coords
        ? `coord:${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`
        : memory.locationId || `name:${(memory.locationName || 'Unknown').toLowerCase()}`;

      if (!locationMap.has(locKey)) {
        locationMap.set(locKey, {
          key: locKey,
          locationName: memory.locationName || 'Saved Location',
          count: 0,
          photoIds: new Set(),
        });
      }
      const locBucket = locationMap.get(locKey);
      locBucket.count += 1;
      memoryUniquePhotos.forEach((pid) => locBucket.photoIds.add(pid));

      // Group by state ONLY when reliable state information exists
      const reliableState = resolveMemoryStateName(memory);
      if (reliableState) {
        if (!stateMap.has(reliableState)) {
          stateMap.set(reliableState, {
            stateName: reliableState,
            count: 0,
            photoIds: new Set(),
          });
        }
        const stateBucket = stateMap.get(reliableState);
        stateBucket.count += 1;
        memoryUniquePhotos.forEach((pid) => stateBucket.photoIds.add(pid));
      } else {
        unstatedCount += 1;
      }

      // Group by Month and Year using valid visitDate
      const parsedDate = parseValidVisitDate(memory.visitDate);
      if (!parsedDate) {
        undatedCount += 1;
      } else {
        if (!monthMap.has(parsedDate.monthKey)) {
          monthMap.set(parsedDate.monthKey, {
            key: parsedDate.monthKey,
            label: parsedDate.monthLabel,
            sortValue: parsedDate.year * 12 + parsedDate.monthIndex,
            count: 0,
          });
        }
        monthMap.get(parsedDate.monthKey).count += 1;

        if (!yearMap.has(parsedDate.year)) {
          yearMap.set(parsedDate.year, {
            year: parsedDate.year,
            count: 0,
          });
        }
        yearMap.get(parsedDate.year).count += 1;
      }
    });

    const totalPhotos = verifiedPhotoIdSet.size;
    const avgPhotosPerMemory =
      totalMemories > 0 ? (totalPhotos / totalMemories).toFixed(1) : '0.0';

    const locationsBreakdown = Array.from(locationMap.values())
      .map((item) => ({
        key: item.key,
        locationName: item.locationName,
        count: item.count,
        photoCount: item.photoIds.size,
      }))
      .sort((a, b) => b.count - a.count || a.locationName.localeCompare(b.locationName));

    const topLocations = locationsBreakdown.slice(0, 5);

    const statesBreakdown = Array.from(stateMap.values())
      .map((item) => ({
        stateName: item.stateName,
        count: item.count,
        photoCount: item.photoIds.size,
      }))
      .sort((a, b) => b.count - a.count || a.stateName.localeCompare(b.stateName));

    const monthlyTrend = Array.from(monthMap.values()).sort(
      (a, b) => a.sortValue - b.sortValue
    );
    const yearlyTrend = Array.from(yearMap.values()).sort((a, b) => a.year - b.year);

    const maxMonthCount =
      monthlyTrend.length > 0 ? Math.max(...monthlyTrend.map((m) => m.count)) : 1;
    const maxYearCount =
      yearlyTrend.length > 0 ? Math.max(...yearlyTrend.map((y) => y.count)) : 1;
    const maxLocationCount =
      locationsBreakdown.length > 0 ? locationsBreakdown[0].count : 1;
    const maxStateCount =
      statesBreakdown.length > 0 ? statesBreakdown[0].count : 1;

    const recentMemories = [...memories]
      .sort((a, b) => {
        const diff = getSortableTime(b) - getSortableTime(a);
        if (diff !== 0) return diff;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      })
      .slice(0, 5);

    return {
      totalMemories,
      totalPhotos,
      uniqueLocations: locationsBreakdown.length,
      statesCovered: statesBreakdown.length,
      avgPhotosPerMemory,
      undatedCount,
      unstatedCount,
      monthlyTrend,
      yearlyTrend,
      maxMonthCount,
      maxYearCount,
      topLocations,
      locationsBreakdown,
      maxLocationCount,
      statesBreakdown,
      maxStateCount,
      recentMemories,
    };
  }, [memories, photoUrls]);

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

  return (
    <>
      <main className={CONTAINER_WIDE_CLASS}>
        <PageHeader
          eyebrow="Journal Analytics"
          title="Travel Memories Insights"
          description="Live statistics, monthly and yearly trends, and location breakdowns calculated from your saved travel memories."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-timeline', label: 'Memory Timeline' },
            { to: '/memory-map', label: 'Memory Map' },
          ]}
        />

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-3"
          >
            <span>{statusMessage}</span>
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
        {analytics.totalMemories === 0 ? (
          <section
            aria-label="Empty Insights State"
            className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-14 text-center shadow-2xs"
          >
            <div className="w-16 h-16 rounded-full bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto mb-5 text-2xl">
              <span aria-hidden="true">📊</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-800 mb-2">
              No memory insights available yet
            </h2>
            <p className="text-sm text-stone-600 max-w-md mx-auto mb-6">
              Save memories with dates and photos on the India map to unlock real-time statistics, monthly trends, and location breakdowns.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Explore India Map
            </button>
          </section>
        ) : (
          <div className="space-y-8">
            {/* 1. Statistics Cards */}
            <section aria-label="Memory Statistics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Total Memories
                </p>
                <p className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 mt-1.5">
                  {analytics.totalMemories}
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Saved journal entries</p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Total Photos
                </p>
                <p className="text-2xl sm:text-3xl font-bold font-serif text-orange-700 mt-1.5">
                  {analytics.totalPhotos}
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Verified in IndexedDB</p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Unique Locations
                </p>
                <p className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 mt-1.5">
                  {analytics.uniqueLocations}
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Places with memories</p>
              </div>

              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  States Covered
                </p>
                <p className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 mt-1.5">
                  {analytics.statesCovered}
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Verified state metadata</p>
              </div>

              <div className="col-span-2 sm:col-span-1 bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Avg Photos / Memory
                </p>
                <p className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 mt-1.5">
                  {analytics.avgPhotosPerMemory}
                </p>
                <p className="text-[11px] text-stone-400 mt-1">Photos per entry</p>
              </div>
            </section>

            {/* 2. Memory Trends Charts */}
            <section aria-label="Memory Trends" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Monthly Memories Chart */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight">
                      Monthly Memories
                    </h2>
                    <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                      <span className="w-2.5 h-2.5 rounded-xs bg-orange-600 inline-block" aria-hidden="true" />
                      Memories count
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Chronological distribution grouped by month.
                  </p>
                </div>

                {analytics.monthlyTrend.length === 0 ? (
                  <p className="text-sm text-stone-500 py-8 text-center">
                    No valid visit dates recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3" role="list" aria-label="Memories grouped by month">
                    {analytics.monthlyTrend.map((month) => {
                      const pct = Math.round((month.count / analytics.maxMonthCount) * 100);
                      return (
                        <div key={month.key} role="listitem" className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-stone-700">{month.label}</span>
                            <span className="font-semibold text-stone-800">
                              {month.count} {month.count === 1 ? 'memory' : 'memories'}
                            </span>
                          </div>
                          <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden">
                            <svg
                              className="w-full h-full block"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                            >
                              <rect
                                x="0"
                                y="0"
                                width={`${pct}%`}
                                height="100%"
                                rx="6"
                                fill="#ea580c"
                              />
                            </svg>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {analytics.undatedCount > 0 && (
                  <p className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
                    {analytics.undatedCount} {analytics.undatedCount === 1 ? 'memory' : 'memories'} without a valid visit date excluded from trend charts.
                  </p>
                )}
              </div>

              {/* Yearly Memories Chart */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight">
                      Yearly Memories
                    </h2>
                    <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                      <span className="w-2.5 h-2.5 rounded-xs bg-stone-700 inline-block" aria-hidden="true" />
                      Annual total
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Total memories recorded per calendar year.
                  </p>
                </div>

                {analytics.yearlyTrend.length === 0 ? (
                  <p className="text-sm text-stone-500 py-8 text-center">
                    No valid visit dates recorded yet.
                  </p>
                ) : (
                  <div
                    className="flex items-end justify-around gap-3 sm:gap-4 h-48 pt-6 pb-2 px-2 bg-[#faf9f6] border border-stone-100 rounded-xl overflow-x-auto"
                    role="list"
                    aria-label="Memories grouped by year"
                  >
                    {analytics.yearlyTrend.map((item) => {
                      const heightPct = Math.max(
                        12,
                        Math.round((item.count / analytics.maxYearCount) * 100)
                      );
                      return (
                        <div
                          key={item.year}
                          role="listitem"
                          className="flex flex-col items-center justify-end h-full min-w-[56px] flex-1 max-w-[96px] gap-1.5"
                        >
                          <span className="text-xs font-bold text-stone-800">
                            {item.count}
                          </span>
                          <div className="w-8 sm:w-10 flex-1 flex items-end">
                            <div
                              className="w-full bg-orange-700 hover:bg-orange-800 rounded-t-lg transition-all"
                              style={{ height: `${heightPct}%` }}
                              title={`${item.year}: ${item.count} ${item.count === 1 ? 'memory' : 'memories'}`}
                            />
                          </div>
                          <span className="text-xs font-semibold text-stone-600">
                            {item.year}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
                  Calculated directly from saved memory visit dates.
                </p>
              </div>
            </section>

            {/* 3. Location Analytics */}
            <section aria-label="Location Analytics" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Top 5 Locations */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-stone-800 tracking-tight">
                    Top 5 Locations
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Most frequently saved places.
                  </p>
                </div>

                <div className="space-y-3">
                  {analytics.topLocations.map((loc, index) => {
                    const widthPct = Math.round((loc.count / analytics.maxLocationCount) * 100);
                    return (
                      <div key={loc.key} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-stone-800 truncate">
                            <span className="text-orange-700 font-bold mr-1.5">#{index + 1}</span>
                            {loc.locationName}
                          </span>
                          <span className="text-stone-600 font-semibold shrink-0">
                            {loc.count}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-orange-600 rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Memories Grouped by Location */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-stone-800 tracking-tight">
                    Memories by Location
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    All {analytics.uniqueLocations}{' '}
                    {analytics.uniqueLocations === 1 ? 'location' : 'locations'} with memories.
                  </p>
                </div>

                <ul className="divide-y divide-stone-100 max-h-64 overflow-y-auto pr-1">
                  {analytics.locationsBreakdown.map((loc) => (
                    <li key={loc.key} className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                      <span className="font-medium text-stone-800 truncate">
                        📍 {loc.locationName}
                      </span>
                      <span className="text-xs text-stone-500 shrink-0">
                        <strong className="text-stone-800">{loc.count}</strong>{' '}
                        {loc.count === 1 ? 'memory' : 'memories'} • {loc.photoCount}{' '}
                        {loc.photoCount === 1 ? 'photo' : 'photos'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Memories Grouped by State (Reliable State Data Only) */}
              <div className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
                <div>
                  <h2 className="text-lg font-bold font-serif text-stone-800 tracking-tight">
                    Memories by State
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Included only when reliable state metadata exists.
                  </p>
                </div>

                {analytics.statesBreakdown.length === 0 ? (
                  <p className="text-xs sm:text-sm text-stone-500 py-6 text-center bg-[#faf9f6] border border-stone-100 rounded-xl px-4">
                    No saved memories currently have recorded state metadata.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                    {analytics.statesBreakdown.map((st) => {
                      const widthPct = Math.round((st.count / analytics.maxStateCount) * 100);
                      return (
                        <div key={st.stateName} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-stone-800 truncate">
                              {st.stateName}
                            </span>
                            <span className="text-stone-600 font-semibold shrink-0">
                              {st.count} {st.count === 1 ? 'memory' : 'memories'}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-stone-700 rounded-full"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {analytics.unstatedCount > 0 && (
                  <p className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
                    {analytics.unstatedCount} {analytics.unstatedCount === 1 ? 'memory has' : 'memories have'} no recorded state name and {analytics.unstatedCount === 1 ? 'was' : 'were'} not guessed.
                  </p>
                )}
              </div>
            </section>

            {/* 4. Recent Memories (Latest 5) */}
            <section
              aria-labelledby="recent-memories-heading"
              className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                <div>
                  <h2
                    id="recent-memories-heading"
                    className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight"
                  >
                    Recent Memories
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Your latest {analytics.recentMemories.length} recorded travel memories.
                  </p>
                </div>

                <Link
                  to="/memories"
                  className="text-xs sm:text-sm font-semibold text-orange-700 hover:text-orange-800 rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                >
                  View All Memories →
                </Link>
              </div>

              <div className="divide-y divide-stone-100">
                {analytics.recentMemories.map((memory) => {
                  const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                  const firstAvailablePhotoId = photoIds.find((pid) => Boolean(photoUrls[pid]));
                  const thumbnailUrl = firstAvailablePhotoId ? photoUrls[firstAvailablePhotoId] : null;

                  return (
                    <div
                      key={memory.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#f4f1ea] border border-stone-200 shrink-0">
                          {thumbnailUrl ? (
                            <img
                              src={thumbnailUrl}
                              alt={memory.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-stone-300 text-xs">
                              📷
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-sm sm:text-base font-bold font-serif text-stone-800 truncate">
                            {memory.title}
                          </h3>
                          <p className="text-xs text-stone-600 truncate">
                            📍 {memory.locationName}
                          </p>
                          <p className="text-xs text-stone-400">
                            {formatMemoryDate(memory.visitDate)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedMemory(memory)}
                        className="self-start sm:self-center px-4 py-2 rounded-xl text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                      >
                        View Details
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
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

export default MemoryInsights;
