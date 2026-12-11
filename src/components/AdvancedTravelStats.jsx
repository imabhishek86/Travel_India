import React, { useMemo } from 'react';
import { DEFAULT_DEMO_LOCATIONS, parseVisitDate } from '../data/locations';
import { CARD_CLASS } from '../styles/designTokens';

const readLocationsReadOnly = () => {
  try {
    const saved = localStorage.getItem('travelMapLocations');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (error) {
    console.error('Error reading travelMapLocations for statistics:', error);
  }
  return DEFAULT_DEMO_LOCATIONS;
};

const AdvancedTravelStats = () => {
  const stats = useMemo(() => {
    const locations = readLocationsReadOnly();
    const stateCounts = new Map();
    const datedEntries = [];

    locations.forEach((loc) => {
      const stateName = typeof loc.stateName === 'string' ? loc.stateName.trim() : '';
      if (stateName) {
        stateCounts.set(stateName, (stateCounts.get(stateName) || 0) + 1);
      }

      const parsedDate = parseVisitDate(loc.lastVisited);
      if (parsedDate) {
        datedEntries.push({
          name: loc.name || 'Unnamed Place',
          displayDate: parsedDate.displayDate,
          timestamp: parsedDate.timestamp,
        });
      }
    });

    datedEntries.sort((a, b) => b.timestamp - a.timestamp);

    const stateBreakdown = Array.from(stateCounts.entries())
      .map(([stateName, count]) => ({ stateName, count }))
      .sort((a, b) => b.count - a.count || a.stateName.localeCompare(b.stateName));

    const maxStateCount = stateBreakdown.length > 0 ? stateBreakdown[0].count : 1;

    return {
      totalLocations: locations.length,
      uniqueStatesCount: stateBreakdown.length,
      datedCount: datedEntries.length,
      undatedCount: locations.length - datedEntries.length,
      mostRecentVisit: datedEntries[0] || null,
      earliestVisit: datedEntries[datedEntries.length - 1] || null,
      stateBreakdown,
      maxStateCount,
    };
  }, []);

  return (
    <div className={`${CARD_CLASS} p-5 sm:p-6 space-y-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE6] pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            Unlocked
          </span>
          <h3 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight mt-2">
            Advanced Travel Statistics
          </h3>
          <p className="text-xs sm:text-sm text-[#6B6158] mt-0.5">
            Live breakdown calculated from your saved India travel locations.
          </p>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8378]">
            Total Places
          </p>
          <p className="text-2xl font-bold font-serif text-[#292521] mt-1">
            {stats.totalLocations}
          </p>
        </div>

        <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8378]">
            States Recorded
          </p>
          <p className="text-2xl font-bold font-serif text-[#D93608] mt-1">
            {stats.uniqueStatesCount}
          </p>
        </div>

        <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8378]">
            Dated Trips
          </p>
          <p className="text-2xl font-bold font-serif text-[#292521] mt-1">
            {stats.datedCount}
          </p>
        </div>

        <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8378]">
            Undated
          </p>
          <p className="text-2xl font-bold font-serif text-[#6B6158] mt-1">
            {stats.undatedCount}
          </p>
        </div>
      </div>

      {/* Trip Span */}
      {(stats.mostRecentVisit || stats.earliestVisit) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {stats.mostRecentVisit && (
            <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8E8378]">
                Most Recent Recorded Visit
              </p>
              <p className="text-sm font-semibold text-[#292521] mt-1">
                {stats.mostRecentVisit.name}
              </p>
              <p className="text-xs text-[#6B6158] mt-0.5">
                {stats.mostRecentVisit.displayDate}
              </p>
            </div>
          )}

          {stats.earliestVisit && (
            <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8E8378]">
                Earliest Recorded Visit
              </p>
              <p className="text-sm font-semibold text-[#292521] mt-1">
                {stats.earliestVisit.name}
              </p>
              <p className="text-xs text-[#6B6158] mt-0.5">
                {stats.earliestVisit.displayDate}
              </p>
            </div>
          )}
        </div>
      )}

      {/* State-by-state distribution */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#8E8378] mb-3">
          Places by State / Territory
        </h4>
        {stats.stateBreakdown.length === 0 ? (
          <p className="text-xs text-[#6B6158]">
            No state names recorded on your saved locations yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {stats.stateBreakdown.map(({ stateName, count }) => {
              const widthPercent = Math.round((count / stats.maxStateCount) * 100);
              return (
                <div key={stateName} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#292521]">{stateName}</span>
                    <span className="text-[#6B6158] font-medium">
                      {count} {count === 1 ? 'place' : 'places'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#EFECE5] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#E64A19] to-[#C92D00] rounded-full transition-all"
                      style={{ width: `${widthPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdvancedTravelStats;
