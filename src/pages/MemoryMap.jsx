import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import { resolveMemoryCoordinates } from '../utils/memoryStorage';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';

const DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41],
});

const CENTER_POSITION = [22.9734, 78.6569];
const INDIA_BOUNDS = [
  [6.0, 68.0],
  [37.5, 97.5],
];

const getSortableTime = (memory) => {
  if (memory.visitDate) {
    const visitTs = Date.parse(`${memory.visitDate}T00:00:00`);
    if (!Number.isNaN(visitTs)) return visitTs;
  }
  const fallbackTs = Date.parse(memory.updatedAt || memory.createdAt || '');
  return Number.isNaN(fallbackTs) ? 0 : fallbackTs;
};

const fitMapToGroups = (map, groups, animate = true) => {
  if (!map) return;

  if (groups.length === 0) {
    map.fitBounds(INDIA_BOUNDS, { padding: [20, 20], animate });
    return;
  }

  if (groups.length === 1) {
    const targetZoom = Math.max(map.getMinZoom() || 4, 7);
    map.setView([groups[0].lat, groups[0].lng], targetZoom, { animate });
    return;
  }

  const bounds = L.latLngBounds(groups.map((g) => [g.lat, g.lng]));
  map.fitBounds(bounds, {
    padding: [48, 48],
    maxZoom: 11,
    animate,
  });
};

const MemoryMapController = ({
  markerGroups,
  resetTrigger,
  focusRequest,
  markerRefs,
}) => {
  const map = useMap();
  const initializedRef = useRef(false);
  const lastResetRef = useRef(resetTrigger);
  const lastFocusNonceRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
      if (!initializedRef.current) {
        map.fitBounds(INDIA_BOUNDS, { padding: [20, 20], animate: false });
        map.setMinZoom(map.getZoom());
        initializedRef.current = true;
      }
      fitMapToGroups(map, markerGroups, false);
    }, 100);

    return () => clearTimeout(timer);
  }, [map, markerGroups]);

  useEffect(() => {
    if (!initializedRef.current || lastResetRef.current === resetTrigger) {
      return;
    }
    lastResetRef.current = resetTrigger;
    map.closePopup();
    fitMapToGroups(map, markerGroups, true);
  }, [map, markerGroups, resetTrigger]);

  useEffect(() => {
    if (!focusRequest || lastFocusNonceRef.current === focusRequest.nonce) {
      return;
    }
    lastFocusNonceRef.current = focusRequest.nonce;

    const targetZoom = Math.max(map.getZoom(), 10);
    map.flyTo([focusRequest.lat, focusRequest.lng], targetZoom, {
      animate: true,
      duration: 0.9,
    });

    const openTimer = setTimeout(() => {
      const marker = markerRefs.current[focusRequest.groupKey];
      if (marker && typeof marker.openPopup === 'function') {
        marker.openPopup();
      }
    }, 350);

    return () => clearTimeout(openTimer);
  }, [map, focusRequest, markerRefs]);

  return null;
};

const MemoryMap = () => {
  const navigate = useNavigate();
  const { memories, photoUrls, refreshMemories, deleteMemoryWithImages } =
    useMemoriesWithPhotos();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [focusRequest, setFocusRequest] = useState(null);
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const markerRefs = useRef({});
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Resolve coordinates and group memories by location coordinates (no duplicate markers)
  const { markerGroups, searchableEntries } = useMemo(() => {
    const groupMap = new Map();
    const entries = [];

    memories.forEach((memory) => {
      const coords = resolveMemoryCoordinates(memory);
      if (!coords) return;

      const groupKey = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;
      if (!groupMap.has(groupKey)) {
        groupMap.set(groupKey, {
          key: groupKey,
          locationId: memory.locationId,
          locationName: memory.locationName || 'Saved Location',
          lat: coords.lat,
          lng: coords.lng,
          memories: [],
        });
      }

      const group = groupMap.get(groupKey);
      group.memories.push(memory);

      entries.push({
        memory,
        groupKey,
        lat: coords.lat,
        lng: coords.lng,
      });
    });

    const groups = Array.from(groupMap.values()).map((group) => ({
      ...group,
      memories: [...group.memories].sort((a, b) => getSortableTime(b) - getSortableTime(a)),
    }));

    return { markerGroups: groups, searchableEntries: entries };
  }, [memories]);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];

    return searchableEntries
      .filter(({ memory }) => {
        const titleMatch = (memory.title || '').toLowerCase().includes(query);
        const locationMatch = (memory.locationName || '').toLowerCase().includes(query);
        return titleMatch || locationMatch;
      })
      .slice(0, 8);
  }, [searchableEntries, searchQuery]);

  const handleSelectSearchResult = (result) => {
    setSearchQuery(result.memory.title || result.memory.locationName);
    setIsSearchOpen(false);
    setFocusRequest((prev) => ({
      groupKey: result.groupKey,
      lat: result.lat,
      lng: result.lng,
      nonce: (prev?.nonce || 0) + 1,
    }));
  };

  const handleResetView = () => {
    setResetTrigger((prev) => prev + 1);
  };

  const handleViewLocationMemories = (group) => {
    navigate('/location/details', {
      state: {
        id: group.locationId,
        name: group.locationName,
        lat: group.lat,
        lng: group.lng,
        lastVisited: group.memories[0]?.visitDate
          ? formatMemoryDate(group.memories[0].visitDate)
          : '',
      },
    });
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

  const mappedMemoriesCount = searchableEntries.length;

  return (
    <>
      {/* Top Controls & Header Bar */}
      <section
        aria-label="Travel Memories Map Controls"
        className="bg-[#faf9f6] border-b border-stone-200 px-4 sm:px-6 lg:px-8 py-4"
      >
        <div className="max-w-7xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <Link
              to="/"
              className="inline-flex items-center font-medium text-stone-500 hover:text-orange-700 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
            >
              ← Back to Map
            </Link>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/memories"
                className="font-medium text-orange-700 hover:text-orange-800 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
              >
                Memories Gallery →
              </Link>
              <Link
                to="/memory-timeline"
                className="font-medium text-stone-500 hover:text-orange-700 transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
              >
                Memory Timeline →
              </Link>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 tracking-tight">
                Travel Memories Map
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                {mappedMemoriesCount}{' '}
                {mappedMemoriesCount === 1 ? 'memory' : 'memories'} across{' '}
                {markerGroups.length}{' '}
                {markerGroups.length === 1 ? 'location' : 'locations'} in India
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              {/* Search Saved Memories */}
              <div ref={searchBoxRef} className="relative w-full sm:w-72 md:w-80">
                <label htmlFor="memory-map-search" className="sr-only">
                  Search saved memories by location or title
                </label>
                <input
                  id="memory-map-search"
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  placeholder="Search memories by title or place..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-300 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20"
                />
                <svg
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchOpen(false);
                    }}
                    aria-label="Clear memory search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs p-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                  >
                    ✕
                  </button>
                )}

                {isSearchOpen && searchQuery.trim() !== '' && (
                  <div
                    role="listbox"
                    aria-label="Matching saved memories"
                    className="absolute left-0 right-0 mt-1.5 bg-white border border-stone-200 rounded-xl shadow-xl z-[1100] max-h-64 overflow-y-auto divide-y divide-stone-100"
                  >
                    {searchResults.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-stone-500">
                        No mapped memories match &ldquo;{searchQuery.trim()}&rdquo;.
                      </div>
                    ) : (
                      searchResults.map((result) => (
                        <button
                          key={result.memory.id}
                          type="button"
                          role="option"
                          aria-selected={false}
                          onClick={() => handleSelectSearchResult(result)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-orange-50/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-orange-50"
                        >
                          <p className="text-sm font-semibold text-stone-800 truncate">
                            {result.memory.title}
                          </p>
                          <p className="text-xs text-stone-500 truncate mt-0.5">
                            📍 {result.memory.locationName} • {formatMemoryDate(result.memory.visitDate)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleResetView}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
              >
                Reset Map View
              </button>
            </div>
          </div>

          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-emerald-900 flex items-center justify-between gap-3"
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage('')}
                aria-label="Dismiss notification"
                className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-1.5 py-0.5 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Interactive Map Container */}
      <main className="w-full relative flex-grow h-[calc(100vh-220px)] min-h-[440px]">
        <MapContainer
          center={CENTER_POSITION}
          zoom={5}
          maxZoom={18}
          maxBounds={INDIA_BOUNDS}
          maxBoundsViscosity={1.0}
          scrollWheelZoom={true}
          className="w-full h-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MemoryMapController
            markerGroups={markerGroups}
            resetTrigger={resetTrigger}
            focusRequest={focusRequest}
            markerRefs={markerRefs}
          />

          {markerGroups.map((group) => {
            const firstThumbPhotoId = group.memories
              .flatMap((m) => (Array.isArray(m.photoIds) ? m.photoIds : []))
              .find((pid) => Boolean(photoUrls[pid]));
            const firstThumbnail = firstThumbPhotoId ? photoUrls[firstThumbPhotoId] : null;

            return (
              <Marker
                key={group.key}
                position={[group.lat, group.lng]}
                icon={DefaultIcon}
                ref={(el) => {
                  if (el) {
                    markerRefs.current[group.key] = el;
                  } else {
                    delete markerRefs.current[group.key];
                  }
                }}
              >
                <Popup maxWidth={290} minWidth={230}>
                  <div className="font-sans space-y-2.5 py-0.5">
                    {firstThumbnail && (
                      <div className="w-full h-28 rounded-lg overflow-hidden border border-stone-200 bg-stone-100">
                        <img
                          src={firstThumbnail}
                          alt={group.locationName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="border-b border-stone-100 pb-2">
                      <h2 className="font-serif font-bold text-stone-800 text-base leading-snug">
                        {group.locationName}
                      </h2>
                      <p className="text-xs font-semibold text-orange-700 mt-0.5">
                        {group.memories.length}{' '}
                        {group.memories.length === 1 ? 'memory saved' : 'memories saved'}
                      </p>
                    </div>

                    <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                      {group.memories.map((memory) => (
                        <li key={memory.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedMemory(memory)}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#faf9f6] hover:bg-orange-50 border border-stone-200/80 hover:border-orange-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                          >
                            <p className="text-xs font-semibold text-stone-800 truncate">
                              {memory.title}
                            </p>
                            <p className="text-[11px] text-stone-500 mt-0.5">
                              {formatMemoryDate(memory.visitDate)}
                            </p>
                          </button>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      onClick={() => handleViewLocationMemories(group)}
                      className="w-full py-2 px-3 rounded-lg text-xs font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors cursor-pointer text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                    >
                      View Memories
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        {/* Empty State Overlay when no memories have valid coordinates */}
        {markerGroups.length === 0 && (
          <div className="absolute inset-0 z-[1000] pointer-events-none flex items-center justify-center p-4">
            <div className="pointer-events-auto bg-white/95 backdrop-blur-sm border border-stone-200 rounded-2xl p-6 sm:p-8 max-w-md w-full text-center shadow-xl space-y-3">
              <div className="w-12 h-12 rounded-full bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto text-xl">
                <span aria-hidden="true">🗺️</span>
              </div>
              <h2 className="text-xl font-bold font-serif text-stone-800">
                No memories mapped yet
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Add a memory to any location on the India map and its pin will automatically appear here.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
              >
                Explore India Map
              </button>
            </div>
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

export default MemoryMap;
