import React, { useRef, useEffect, useState } from 'react';

const isMatchingLocation = (locA, locB) => {
  if (!locA || !locB) return false;
  if (locA.id && locB.id && locA.id === locB.id) return true;
  return (
    Math.abs(Number(locA.lat) - Number(locB.lat)) < 0.0001 &&
    Math.abs(Number(locA.lng) - Number(locB.lng)) < 0.0001
  );
};

const getLocationKey = (loc) =>
  loc?.id || `${Number(loc?.lat || 0).toFixed(4)},${Number(loc?.lng || 0).toFixed(4)}-${loc?.name || ''}`;

const LocationFilterPanel = ({
  locations = [],
  filteredLocations = [],
  selectedLocation = null,
  onSelectLocation,
  searchQuery = '',
  setSearchQuery,
  selectedState = 'All',
  setSelectedState,
  availableStates = [],
  sortBy = 'name-asc',
  setSortBy,
  onClearFilters,
  isFilterActive = false,
  onViewDetails,
  locationMetaMap = {},
  stats = { placesVisited: 0, statesCovered: 0, memoriesAdded: 0 },
  onEmptyAddAction,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const cardRefs = useRef({});
  const totalCount = locations.length;
  const matchCount = filteredLocations.length;

  // Keep selected card scrolled into view smoothly when map marker changes selection
  useEffect(() => {
    if (!selectedLocation) return;
    const match = filteredLocations.find((loc) => isMatchingLocation(loc, selectedLocation));
    if (!match) return;
    const key = getLocationKey(match);
    const el = cardRefs.current[key];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedLocation, filteredLocations]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen]);

  const handleSelectCard = (loc) => {
    if (onSelectLocation) {
      onSelectLocation(loc);
    }
    setIsMobileOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full min-h-0 bg-[#F8F6F1]">
      {/* Sidebar Header + Travel Statistics + Search/Filters */}
      <div className="p-4 sm:p-5 border-b border-[#E9E3D9] bg-[#F8F6F1] space-y-3.5 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#D93608] block mb-0.5">
              India Map Dashboard
            </span>
            <h1 className="font-serif font-bold text-[#292521] text-xl sm:text-[22px] leading-tight tracking-tight">
              Your Travel Journal
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 bg-white border border-[#E9E3D9] text-[#C92D00] text-xs font-semibold px-2.5 py-1 rounded-full shadow-2xs">
              {totalCount} {totalCount === 1 ? 'Place' : 'Places'}
            </span>

            {isMobileDrawer && (
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Close saved locations drawer"
                className="p-1.5 rounded-xl bg-white border border-[#E9E3D9] text-stone-500 hover:text-[#292521] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Compact Travel Statistics Summary */}
        <section
          aria-label="Travel Statistics Summary"
          className="bg-white border border-[#E9E3D9] rounded-2xl p-2.5 grid grid-cols-3 divide-x divide-[#E9E3D9] shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)]"
        >
          <div className="px-2 text-center">
            <p className="font-serif font-bold text-base sm:text-lg text-[#292521] leading-none">
              {stats.placesVisited}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-1 truncate">
              Places Visited
            </p>
          </div>
          <div className="px-2 text-center">
            <p className="font-serif font-bold text-base sm:text-lg text-[#292521] leading-none">
              {stats.statesCovered}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-1 truncate">
              States Covered
            </p>
          </div>
          <div className="px-2 text-center">
            <p className="font-serif font-bold text-base sm:text-lg text-[#D93608] leading-none">
              {stats.memoriesAdded}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 mt-1 truncate">
              Memories Added
            </p>
          </div>
        </section>

        {/* Search & Filter Controls */}
        <div className="space-y-2">
          <div className="relative flex items-center">
            <svg
              className="w-4 h-4 text-stone-400 absolute left-3 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>

            <input
              type="text"
              placeholder="Filter by location or state..."
              value={searchQuery}
              onChange={(e) => setSearchQuery && setSearchQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-8 bg-white border border-[#E9E3D9] rounded-xl text-xs sm:text-sm text-[#292521] placeholder:text-stone-400 outline-none focus:border-[#D93608] focus:ring-2 focus:ring-[#D93608]/15 transition-all font-sans"
              aria-label="Filter saved locations by name or state"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery && setSearchQuery('')}
                className="absolute right-2 text-stone-400 hover:text-[#292521] p-1 rounded-lg hover:bg-[#F8F6F1] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                title="Clear filter"
                aria-label="Clear filter"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by state"
              value={selectedState}
              onChange={(e) => setSelectedState && setSelectedState(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-[#E9E3D9] rounded-xl text-xs font-medium text-[#292521] outline-none focus:border-[#D93608] cursor-pointer truncate"
            >
              <option value="All">All States</option>
              {availableStates.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort locations"
              value={sortBy}
              onChange={(e) => setSortBy && setSortBy(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-[#E9E3D9] rounded-xl text-xs font-medium text-[#292521] outline-none focus:border-[#D93608] cursor-pointer"
            >
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="date-desc">Newest Visit</option>
              <option value="date-asc">Oldest Visit</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone-500 px-0.5">
            <span>
              Showing <strong className="text-[#292521]">{matchCount}</strong> of {totalCount}{' '}
              {totalCount === 1 ? 'location' : 'locations'}
            </span>
            {isFilterActive && (
              <button
                type="button"
                onClick={onClearFilters}
                className="font-semibold text-[#D93608] hover:text-[#B52800] cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Location Cards List */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2.5">
        {totalCount === 0 ? (
          <div className="bg-white border border-[#E9E3D9] rounded-2xl p-6 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-orange-50 border border-orange-200/80 text-[#D93608] flex items-center justify-center mx-auto">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                />
              </svg>
            </div>
            <div className="space-y-1">
              <h2 className="font-serif font-bold text-base text-[#292521]">
                No saved locations yet
              </h2>
              <p className="text-xs text-stone-500 leading-relaxed">
                Click anywhere on the India map or search a city to record your first travel memory.
              </p>
            </div>
            {onEmptyAddAction && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileOpen(false);
                  onEmptyAddAction();
                }}
                className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all cursor-pointer"
              >
                Add Memory
              </button>
            )}
          </div>
        ) : filteredLocations.length === 0 ? (
          <div className="bg-white border border-[#E9E3D9] rounded-2xl p-6 text-center space-y-2.5">
            <p className="font-serif font-bold text-sm text-[#292521]">
              No matching locations
            </p>
            <p className="text-xs text-stone-500">
              Try a different location or state name, or reset your active filters.
            </p>
            {isFilterActive && (
              <button
                type="button"
                onClick={onClearFilters}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#C92D00] bg-orange-50 border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          filteredLocations.map((loc) => {
            const key = getLocationKey(loc);
            const isSelected = isMatchingLocation(loc, selectedLocation);
            const meta = locationMetaMap[key] || { memoryCount: 0, thumbnailUrl: null };

            return (
              <article
                key={key}
                ref={(el) => {
                  if (el) {
                    cardRefs.current[key] = el;
                  } else {
                    delete cardRefs.current[key];
                  }
                }}
                onClick={() => handleSelectCard(loc)}
                className={`group rounded-2xl bg-white border p-2.5 sm:p-3 flex items-center gap-3 cursor-pointer transition-all duration-150 ${
                  isSelected
                    ? 'border-[#D93608] ring-2 ring-[#D93608]/15 shadow-[0_10px_24px_-10px_rgba(217,54,8,0.25)]'
                    : 'border-[#E9E3D9] hover:border-[#D93608]/45 hover:shadow-[0_8px_22px_-12px_rgba(41,37,33,0.14)]'
                }`}
              >
                {/* Thumbnail or Tasteful Placeholder */}
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#F3EFE6] border border-[#E9E3D9] shrink-0 relative">
                  {meta.thumbnailUrl ? (
                    <img
                      src={meta.thumbnailUrl}
                      alt={loc.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-stone-400">
                      <svg
                        className={`w-6 h-6 ${isSelected ? 'text-[#D93608]' : 'text-stone-400'}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={1.6}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
                        />
                      </svg>
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2
                        className={`font-serif font-bold text-sm sm:text-[15px] leading-snug truncate ${
                          isSelected ? 'text-[#C92D00]' : 'text-[#292521]'
                        }`}
                      >
                        {loc.name}
                      </h2>
                      {meta.memoryCount > 0 && (
                        <span className="shrink-0 text-[10px] font-semibold text-[#C92D00] bg-orange-50 border border-orange-200/80 px-2 py-0.5 rounded-full">
                          {meta.memoryCount} {meta.memoryCount === 1 ? 'memory' : 'memories'}
                        </span>
                      )}
                    </div>

                    {loc.stateName && (
                      <p className="text-xs text-stone-500 truncate mt-0.5">
                        {loc.stateName}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F3EFE6]">
                    <span className="text-[11px] text-stone-500 truncate">
                      {loc.lastVisited ? loc.lastVisited : 'Date not recorded'}
                    </span>

                    {onViewDetails && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsMobileOpen(false);
                          onViewDetails(loc);
                        }}
                        aria-label={`View details for ${loc.name}`}
                        className="shrink-0 text-[11px] font-semibold text-[#D93608] hover:text-[#B52800] px-1.5 py-0.5 rounded-md hover:bg-orange-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        Details →
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop & Tablet Persistent Left Sidebar */}
      <aside
        aria-label="Travel Journal Sidebar"
        className="hidden md:flex flex-col w-[300px] lg:w-[35%] lg:min-w-[340px] lg:max-w-[440px] h-full shrink-0 border-r border-[#E9E3D9] bg-[#F8F6F1] z-20"
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Floating Drawer Trigger */}
      {!isMobileOpen && (
        <div className="md:hidden absolute bottom-5 left-3 z-[1050]">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E9E3D9] text-[#292521] shadow-[0_12px_28px_-8px_rgba(41,37,33,0.24)] text-xs font-semibold hover:bg-[#F8F6F1] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            aria-label="Open saved locations journal"
          >
            <svg className="w-4 h-4 text-[#D93608] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
              />
            </svg>
            <span>Saved Locations</span>
            <span className="bg-orange-50 border border-orange-200/80 text-[#C92D00] px-1.5 py-0.5 rounded-full text-[10px] font-bold">
              {matchCount}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Collapsible Bottom Sheet */}
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-[1150] flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-[#292521]/35 backdrop-blur-[1px]"
            onClick={() => setIsMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Travel Journal Mobile Drawer"
            className="relative z-10 w-full h-[78vh] max-h-[640px] rounded-t-3xl overflow-hidden border-t border-[#E9E3D9] shadow-2xl bg-[#F8F6F1]"
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};

export default LocationFilterPanel;
