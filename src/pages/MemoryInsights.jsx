import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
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
import {
  BADGE_ACCENT_CLASS,
  CARD_CLASS,
  CONTAINER_WIDE_CLASS,
} from '../styles/designTokens';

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
  const {
    memories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  } = useMemoriesWithPhotos();
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusVariant, setStatusVariant] = useState('success');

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
      const memoryUniquePhotos = new Set();
      if (Array.isArray(memory.photoIds)) {
        memory.photoIds.forEach((pid) => {
          if (typeof pid === 'string' && photoUrls[pid]) {
            memoryUniquePhotos.add(pid);
            verifiedPhotoIdSet.add(pid);
          }
        });
      }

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
    setStatusVariant('success');
    setStatusMessage('Memory updated successfully!');
  };

  const handleDeleteMemory = async (memory) => {
    await deleteMemoryWithImages(memory);
    setSelectedMemory(null);
    setStatusVariant('success');
    setStatusMessage('Memory deleted.');
  };

  return (
    <>
      <main className={CONTAINER_WIDE_CLASS}>
        <PageHeader
          eyebrow="Journal Analytics"
          title="Travel Memories Insights"
          description="Live statistics, monthly and yearly trends, and destination breakdowns calculated from your saved travel memories."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-timeline', label: 'Memory Timeline' },
            { to: '/memory-map', label: 'Memory Map' },
          ]}
        />

        <StatusBanner
          message={statusMessage}
          variant={statusVariant}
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

        {isLoadingMemories && analytics.totalMemories === 0 ? (
          <div className={`${CARD_CLASS} p-10 text-center text-sm text-stone-500`}>
            Syncing your memory insights...
          </div>
        ) : analytics.totalMemories === 0 ? (
          <EmptyState
            ariaLabel="Empty Insights State"
            icon={
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
                />
              </svg>
            }
            title="No memory insights available yet"
            description="Save memories with dates and photos on the India map to unlock real-time statistics, monthly trends, and location breakdowns."
            primaryActionLabel="Explore India Map"
            onPrimaryAction={() => navigate('/')}
          />
        ) : (
          <div className="space-y-8">
            {/* 1. Statistics Cards */}
            <section
              aria-label="Memory Statistics"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4"
            >
              <StatCard
                label="Total Memories"
                value={analytics.totalMemories}
                sublabel="Saved journal entries"
              />
              <StatCard
                label="Total Photos"
                value={analytics.totalPhotos}
                sublabel="Verified in IndexedDB"
                accent
              />
              <StatCard
                label="Unique Locations"
                value={analytics.uniqueLocations}
                sublabel="Places with memories"
              />
              <StatCard
                label="States Covered"
                value={analytics.statesCovered}
                sublabel="Verified state metadata"
              />
              <StatCard
                label="Avg Photos / Memory"
                value={analytics.avgPhotosPerMemory}
                sublabel="Photos per entry"
                className="col-span-2 sm:col-span-1"
              />
            </section>

            {/* 2. Memory Trends Charts */}
            <section aria-label="Memory Trends" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Monthly Memories Chart */}
              <div className={`${CARD_CLASS} p-5 sm:p-6 flex flex-col justify-between space-y-5`}>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F3EFE6] pb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight">
                      Monthly Memories
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Chronological distribution grouped by month.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 bg-[#F8F6F1] border border-[#E9E3D9] px-2.5 py-1 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-[#D93608] inline-block" aria-hidden="true" />
                    Memories count
                  </span>
                </div>

                {analytics.monthlyTrend.length === 0 ? (
                  <p className="text-sm text-stone-500 py-8 text-center">
                    No valid visit dates recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3.5" role="list" aria-label="Memories grouped by month">
                    {analytics.monthlyTrend.map((month) => {
                      const pct = Math.round((month.count / analytics.maxMonthCount) * 100);
                      return (
                        <div key={month.key} role="listitem" className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#292521]">{month.label}</span>
                            <span className="font-semibold text-[#292521] tabular-nums">
                              {month.count} {month.count === 1 ? 'memory' : 'memories'}
                            </span>
                          </div>
                          <div className="w-full h-3 bg-[#F3EFE6] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#E64A19] to-[#C92D00] rounded-full transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {analytics.undatedCount > 0 && (
                  <p className="text-[11px] text-stone-400 pt-3 border-t border-[#F3EFE6]">
                    {analytics.undatedCount} {analytics.undatedCount === 1 ? 'memory' : 'memories'} without a valid visit date excluded from trend charts.
                  </p>
                )}
              </div>

              {/* Yearly Memories Chart */}
              <div className={`${CARD_CLASS} p-5 sm:p-6 flex flex-col justify-between space-y-5`}>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F3EFE6] pb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight">
                      Yearly Memories
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Total memories recorded per calendar year.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 bg-[#F8F6F1] border border-[#E9E3D9] px-2.5 py-1 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-[#292521] inline-block" aria-hidden="true" />
                    Annual total
                  </span>
                </div>

                {analytics.yearlyTrend.length === 0 ? (
                  <p className="text-sm text-stone-500 py-8 text-center">
                    No valid visit dates recorded yet.
                  </p>
                ) : (
                  <div
                    className="flex items-end justify-around gap-3 sm:gap-4 h-52 pt-6 pb-3 px-3 bg-[#F8F6F1] border border-[#E9E3D9] rounded-2xl overflow-x-auto"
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
                          <span className="text-xs font-bold text-[#292521] tabular-nums">
                            {item.count}
                          </span>
                          <div className="w-9 sm:w-11 flex-1 flex items-end">
                            <div
                              className="w-full bg-gradient-to-t from-[#C92D00] to-[#E64A19] rounded-t-xl transition-all"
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

                <p className="text-[11px] text-stone-400 pt-3 border-t border-[#F3EFE6]">
                  Calculated directly from saved memory visit dates.
                </p>
              </div>
            </section>

            {/* 3. Location Analytics */}
            <section aria-label="Location Analytics" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Top 5 Locations */}
              <div className={`${CARD_CLASS} p-5 sm:p-6 space-y-4`}>
                <div className="border-b border-[#F3EFE6] pb-3.5">
                  <h2 className="text-lg font-bold font-serif text-[#292521] tracking-tight">
                    Top 5 Locations
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Most frequently saved places.
                  </p>
                </div>

                <div className="space-y-3.5">
                  {analytics.topLocations.map((loc, index) => {
                    const widthPct = Math.round((loc.count / analytics.maxLocationCount) * 100);
                    return (
                      <div key={loc.key} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#292521] truncate flex items-center gap-2">
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-50 border border-orange-200/80 text-[#C92D00] text-[10px] font-bold shrink-0">
                              {index + 1}
                            </span>
                            <span className="truncate">{loc.locationName}</span>
                          </span>
                          <span className="text-stone-600 font-semibold shrink-0 tabular-nums">
                            {loc.count}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-[#F3EFE6] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#E64A19] to-[#C92D00] rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Memories Grouped by Location */}
              <div className={`${CARD_CLASS} p-5 sm:p-6 space-y-4`}>
                <div className="border-b border-[#F3EFE6] pb-3.5">
                  <h2 className="text-lg font-bold font-serif text-[#292521] tracking-tight">
                    Memories by Location
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    All {analytics.uniqueLocations}{' '}
                    {analytics.uniqueLocations === 1 ? 'location' : 'locations'} with memories.
                  </p>
                </div>

                <ul className="divide-y divide-[#F3EFE6] max-h-64 overflow-y-auto pr-1">
                  {analytics.locationsBreakdown.map((loc) => (
                    <li key={loc.key} className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                      <span className="font-medium text-[#292521] truncate flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D93608] shrink-0" aria-hidden="true" />
                        <span className="truncate">{loc.locationName}</span>
                      </span>
                      <span className="text-xs text-stone-500 shrink-0 tabular-nums">
                        <strong className="text-[#292521]">{loc.count}</strong>{' '}
                        {loc.count === 1 ? 'memory' : 'memories'} • {loc.photoCount}{' '}
                        {loc.photoCount === 1 ? 'photo' : 'photos'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Memories Grouped by State */}
              <div className={`${CARD_CLASS} p-5 sm:p-6 space-y-4`}>
                <div className="border-b border-[#F3EFE6] pb-3.5">
                  <h2 className="text-lg font-bold font-serif text-[#292521] tracking-tight">
                    Memories by State
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Included only when reliable state metadata exists.
                  </p>
                </div>

                {analytics.statesBreakdown.length === 0 ? (
                  <p className="text-xs sm:text-sm text-stone-500 py-6 text-center bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl px-4">
                    No saved memories currently have recorded state metadata.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                    {analytics.statesBreakdown.map((st) => {
                      const widthPct = Math.round((st.count / analytics.maxStateCount) * 100);
                      return (
                        <div key={st.stateName} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[#292521] truncate">
                              {st.stateName}
                            </span>
                            <span className="text-stone-600 font-semibold shrink-0 tabular-nums">
                              {st.count} {st.count === 1 ? 'memory' : 'memories'}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#F3EFE6] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#292521] rounded-full"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {analytics.unstatedCount > 0 && (
                  <p className="text-[11px] text-stone-400 pt-2.5 border-t border-[#F3EFE6]">
                    {analytics.unstatedCount} {analytics.unstatedCount === 1 ? 'memory has' : 'memories have'} no recorded state name and {analytics.unstatedCount === 1 ? 'was' : 'were'} not guessed.
                  </p>
                )}
              </div>
            </section>

            {/* 4. Recent Memories (Latest 5) */}
            <section
              aria-labelledby="recent-memories-heading"
              className={`${CARD_CLASS} p-5 sm:p-6 space-y-4`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE6] pb-4">
                <div>
                  <h2
                    id="recent-memories-heading"
                    className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight"
                  >
                    Recent Memories
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Your latest {analytics.recentMemories.length} recorded travel memories.
                  </p>
                </div>

                <Link
                  to="/memories"
                  className="text-xs sm:text-sm font-semibold text-[#D93608] hover:text-[#B52800] rounded-lg px-2 py-1 hover:bg-orange-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                >
                  View All Memories →
                </Link>
              </div>

              <div className="divide-y divide-[#F3EFE6]">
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
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F3EFE6] border border-[#E9E3D9] shrink-0">
                          {thumbnailUrl ? (
                            <img
                              src={thumbnailUrl}
                              alt={memory.title}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-stone-400">
                              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"
                                />
                              </svg>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm sm:text-base font-bold font-serif text-[#292521] truncate">
                            {memory.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className={BADGE_ACCENT_CLASS}>{memory.locationName}</span>
                            <span className="text-stone-500 font-medium">
                              {formatMemoryDate(memory.visitDate)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedMemory(memory)}
                        className="self-start sm:self-center px-4 py-2 rounded-xl text-xs font-semibold text-[#C92D00] bg-orange-50/90 hover:bg-orange-100 border border-orange-200/80 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        View Details →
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
