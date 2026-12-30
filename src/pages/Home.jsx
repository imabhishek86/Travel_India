import React, { useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Map from '../components/Map';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import AddMemoryModal from '../components/AddMemoryModal';
import StatusBanner from '../components/ui/StatusBanner';
import heroImg from '../assets/travel-journal-hero.jpg';
import { DEFAULT_DEMO_LOCATIONS } from '../data/locations';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import { getOptimizedPhotoUrl } from '../utils/memoryPhotoManager';

const getInitialLocationStats = () => {
  let base = DEFAULT_DEMO_LOCATIONS;
  try {
    const saved = localStorage.getItem('travelMapLocations');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        base = parsed;
      }
    }
  } catch {
    // Fallback to defaults if localStorage is unavailable
  }

  return {
    placesVisited: base.length,
    statesCovered: new Set(base.map((loc) => loc.stateName).filter(Boolean)).size,
  };
};

const getSortableTime = (memory) => {
  if (memory && memory.visitDate) {
    const visitTs = Date.parse(`${memory.visitDate}T00:00:00`);
    if (!Number.isNaN(visitTs)) return visitTs;
  }
  const fallbackTs = Date.parse((memory && (memory.updatedAt || memory.createdAt)) || '');
  return Number.isNaN(fallbackTs) ? 0 : fallbackTs;
};

const Home = () => {
  const {
    memories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  } = useMemoriesWithPhotos();

  const [locationStats, setLocationStats] = useState(getInitialLocationStats);
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);

  const handleLocationsStatsChange = useCallback((nextStats) => {
    setLocationStats((prev) =>
      prev.placesVisited === nextStats.placesVisited &&
      prev.statesCovered === nextStats.statesCovered
        ? prev
        : nextStats
    );
  }, []);

  const verifiedPhotosCount = useMemo(() => {
    const uniquePhotoIds = new Set();
    memories.forEach((memory) => {
      if (!memory || !Array.isArray(memory.photoIds)) return;
      memory.photoIds.forEach((pid) => {
        if (typeof pid === 'string' && photoUrls[pid]) {
          uniquePhotoIds.add(pid);
        }
      });
    });
    return uniquePhotoIds.size;
  }, [memories, photoUrls]);

  const showcaseMemories = useMemo(() => {
    return [...memories]
      .sort((a, b) => {
        const diff = getSortableTime(b) - getSortableTime(a);
        if (diff !== 0) return diff;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      })
      .slice(0, 6);
  }, [memories]);

  const scrollToExplore = () => {
    const exploreSection = document.getElementById('explore-india');
    if (exploreSection && typeof exploreSection.scrollIntoView === 'function') {
      exploreSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleMemorySaved = (savedMemory) => {
    refreshMemories();
    setEditingMemory(null);
    setSelectedMemory(savedMemory || null);
  };

  const handleDeleteMemory = async (memory) => {
    await deleteMemoryWithImages(memory);
    setSelectedMemory(null);
  };

  const statItems = [
    {
      label: 'Places Visited',
      value: locationStats.placesVisited,
    },
    {
      label: 'States Covered',
      value: locationStats.statesCovered,
    },
    {
      label: 'Memories Added',
      value: memories.length,
    },
    {
      label: 'Photos Saved',
      value: verifiedPhotosCount,
    },
  ];

  return (
    <main className="w-full flex-grow bg-[#F8F6F1] text-[#292521]">
      {/* 1. Cinematic Full-Width Hero (Adams & Butler Inspiration) */}
      <section
        aria-label="TravelMap India Introduction"
        className="relative w-full min-h-[540px] h-[82vh] max-h-[820px] flex items-end sm:items-center overflow-hidden bg-[#292521]"
      >
        <img
          src={heroImg}
          alt="Carved sandstone arches overlooking Udaipur lake palace in warm golden hour light"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1c1713]/85 via-[#292521]/40 to-[#1c1713]/45"
          aria-hidden="true"
        />
        <div
          className="hidden sm:block absolute inset-0 bg-gradient-to-r from-[#1c1713]/75 via-[#292521]/30 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full pt-24 pb-12 sm:py-20">
          <div className="max-w-2xl space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-100">
              Personal India Travel Journal
            </span>

            <h1 className="font-serif font-bold text-4xl sm:text-5xl lg:text-6xl text-white tracking-tight leading-[1.08]">
              Every Journey Has a Story.
            </h1>

            <p className="text-base sm:text-lg text-stone-200 leading-relaxed max-w-xl">
              Discover India, preserve your memories and relive the places that make every journey unforgettable.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={scrollToExplore}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all duration-150 shadow-[0_10px_24px_-8px_rgba(201,45,0,0.6)] hover:-translate-y-[1px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#292521]"
              >
                <span>Explore India</span>
                <span aria-hidden="true">→</span>
              </button>

              <Link
                to="/memories"
                className="inline-flex items-center justify-center px-6 py-3 rounded-xl text-sm font-semibold text-white bg-white/15 backdrop-blur-md border border-white/35 hover:bg-white hover:text-[#292521] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                My Travel Journal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Refined Travel Statistics Strip */}
      <section
        aria-label="Travel Overview Statistics"
        className="bg-white border-b border-[#E9E3D9]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E9E3D9]">
            {statItems.map((item) => (
              <div key={item.label} className="py-3 sm:py-1 px-4 text-center">
                <p className="font-serif font-bold text-2xl sm:text-3xl text-[#292521] tracking-tight">
                  {item.value}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500 mt-1">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Interactive Split-Screen Explore Section (Roadtrippers Inspiration) */}
      <section
        id="explore-india"
        aria-labelledby="explore-india-heading"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 scroll-mt-16"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div className="space-y-1.5 max-w-2xl">
            <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em] block">
              Interactive Atlas
            </span>
            <h2
              id="explore-india-heading"
              className="font-serif font-bold text-3xl sm:text-4xl text-[#292521] tracking-tight"
            >
              Explore Your India
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
              Select a saved destination in your journal sidebar or click anywhere on the map to pin new places and open memories.
            </p>
          </div>

          <Link
            to="/memory-map"
            className="self-start sm:self-auto text-sm font-semibold text-[#D93608] hover:text-[#B52800] transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
          >
            Open Memory Pins Map →
          </Link>
        </div>

        <div className="relative w-full h-[560px] md:h-[640px] lg:h-[680px] rounded-3xl overflow-hidden border border-[#E9E3D9] shadow-[0_20px_50px_-24px_rgba(41,37,33,0.16)] bg-[#F8F6F1]">
          <Map
            memories={memories}
            photoUrls={photoUrls}
            onLocationsStatsChange={handleLocationsStatsChange}
          />
        </div>
      </section>

      {/* 4. Editorial Travel Memories Showcase */}
      <section
        aria-labelledby="memories-showcase-heading"
        className="bg-white border-t border-[#E9E3D9] py-14 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E9E3D9] pb-6">
            <div className="space-y-1.5 max-w-2xl">
              <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em] block">
                Saved Journal Entries
              </span>
              <h2
                id="memories-showcase-heading"
                className="font-serif font-bold text-3xl sm:text-4xl text-[#292521] tracking-tight"
              >
                Your Journeys, Beautifully Remembered.
              </h2>
            </div>

            <Link
              to="/memories"
              className="self-start sm:self-auto text-sm font-semibold text-[#D93608] hover:text-[#B52800] transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              View All Memories →
            </Link>
          </div>

          <StatusBanner
            message={memoriesError}
            variant="error"
            actionLabel="Retry Sync"
            onAction={refreshMemories}
            onDismiss={clearMemoriesError}
          />

          {isLoadingMemories && showcaseMemories.length === 0 ? (
            <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-3xl p-8 sm:p-12 text-center text-sm text-stone-500">
              Syncing your saved memories...
            </div>
          ) : showcaseMemories.length === 0 ? (
            <div className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-3xl p-8 sm:p-12 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-white border border-[#E9E3D9] text-[#D93608] flex items-center justify-center mx-auto shadow-2xs">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                  />
                </svg>
              </div>
              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="font-serif font-bold text-xl text-[#292521]">
                  No travel memories saved yet
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Select any destination in the Explore Your India map above and add your first story and photographs.
                </p>
              </div>
              <button
                type="button"
                onClick={scrollToExplore}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
              >
                Explore Your India ↑
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcaseMemories.map((memory) => {
                const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                const firstAvailablePhotoId = photoIds.find((pid) => Boolean(photoUrls[pid]));
                const thumbnailUrl = firstAvailablePhotoId ? photoUrls[firstAvailablePhotoId] : null;

                return (
                  <article
                    key={memory.id}
                    className="group bg-[#F8F6F1] border border-[#E9E3D9] hover:border-[#D93608]/45 rounded-2xl overflow-hidden shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)] hover:shadow-[0_14px_32px_-12px_rgba(41,37,33,0.14)] transition-all duration-200 flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-52 bg-[#E9E3D9]/70 overflow-hidden border-b border-[#E9E3D9]">
                        {thumbnailUrl ? (
                          <img
                            src={getOptimizedPhotoUrl(thumbnailUrl, 'card')}
                            alt={memory.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 px-4 text-center">
                            <svg
                              className="w-9 h-9 mb-2 text-stone-400"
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
                            <span className="text-xs font-medium text-stone-500">
                              Travel Journal Memory
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#C92D00] truncate">
                            {memory.locationName}
                          </span>
                          <span className="text-stone-500 shrink-0">
                            {formatMemoryDate(memory.visitDate)}
                          </span>
                        </div>

                        <h3 className="font-serif font-bold text-lg text-[#292521] leading-snug line-clamp-2">
                          {memory.title}
                        </h3>
                      </div>
                    </div>

                    <div className="px-5 pb-4 pt-2 border-t border-[#E9E3D9]/80 flex justify-end bg-white/60">
                      <button
                        type="button"
                        onClick={() => setSelectedMemory(memory)}
                        aria-label={`View details for ${memory.title}`}
                        className="text-xs font-semibold text-[#D93608] hover:text-[#B52800] inline-flex items-center gap-1 cursor-pointer rounded px-2 py-1 hover:bg-orange-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                      >
                        <span>View Details</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Memory Modals */}
      {selectedMemory && !editingMemory && (
        <MemoryDetailsModal
          memory={selectedMemory}
          photoUrls={photoUrls}
          onClose={() => setSelectedMemory(null)}
          onEdit={(memory) => setEditingMemory(memory)}
          onDelete={handleDeleteMemory}
        />
      )}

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
    </main>
  );
};

export default Home;
