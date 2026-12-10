import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import {
  CARD_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_WIDE_CLASS,
} from '../styles/designTokens';

const getSortableTime = (memory) => {
  if (memory.visitDate) {
    const visitTs = Date.parse(`${memory.visitDate}T00:00:00`);
    if (!Number.isNaN(visitTs)) return visitTs;
  }
  const fallbackTs = Date.parse(memory.updatedAt || memory.createdAt || '');
  return Number.isNaN(fallbackTs) ? 0 : fallbackTs;
};

const Memories = () => {
  const navigate = useNavigate();

  const { memories, photoUrls, refreshMemories, deleteMemoryWithImages } =
    useMemoriesWithPhotos();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const availableLocations = useMemo(() => {
    const names = new Set(
      memories.map((memory) => (memory.locationName || '').trim()).filter(Boolean)
    );
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [memories]);

  const effectiveSelectedLocation =
    selectedLocation === 'All' || availableLocations.includes(selectedLocation)
      ? selectedLocation
      : 'All';

  const displayedMemories = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = memories.filter((memory) => {
      const titleMatch = (memory.title || '').toLowerCase().includes(normalizedQuery);
      const locationNameMatch = (memory.locationName || '').toLowerCase().includes(normalizedQuery);
      const matchesSearch = !normalizedQuery || titleMatch || locationNameMatch;

      const matchesLocation =
        effectiveSelectedLocation === 'All' || memory.locationName === effectiveSelectedLocation;

      return matchesSearch && matchesLocation;
    });

    return [...filtered].sort((a, b) => {
      const timeA = getSortableTime(a);
      const timeB = getSortableTime(b);
      if (timeA !== timeB) {
        return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
      }
      return sortOrder === 'newest'
        ? (b.updatedAt || '').localeCompare(a.updatedAt || '')
        : (a.updatedAt || '').localeCompare(b.updatedAt || '');
    });
  }, [memories, searchQuery, effectiveSelectedLocation, sortOrder]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || effectiveSelectedLocation !== 'All' || sortOrder !== 'newest';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedLocation('All');
    setSortOrder('newest');
  };

  const handleOpenDetails = (memory) => {
    setSelectedMemory(memory);
  };

  const handleStartEdit = (memory) => {
    setEditingMemory(memory);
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

  return (
    <>
      <main className={CONTAINER_WIDE_CLASS}>
        <PageHeader
          eyebrow="Travel Journal"
          title="My Memories Gallery"
          description="Browse, search, and revisit all your saved travel memories and photos across India."
          rightLinks={[
            { to: '/memory-timeline', label: 'Memory Timeline' },
            { to: '/timeline', label: 'Places Timeline' },
          ]}
        />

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

        {/* Empty State (No saved memories at all) */}
        {memories.length === 0 ? (
          <section
            aria-label="Empty Memories Gallery"
            className={`${CARD_CLASS} p-8 sm:p-14 text-center`}
          >
            <div className="w-16 h-16 rounded-full bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto mb-5">
              <svg
                className="w-7 h-7"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.7}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                />
              </svg>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-800 mb-2">
              No memories saved yet
            </h2>
            <p className="text-sm text-stone-600 max-w-md mx-auto mb-6">
              Select any place on the India map, open its journal, and save your first travel memory with photos.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Explore India Map
            </button>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Search, Filter, Sort Toolbar */}
            <section
              aria-label="Search and filter memories"
              className="bg-white border border-stone-200 rounded-2xl p-4 shadow-2xs space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Search Input */}
                <div className="md:col-span-5 relative">
                  <label htmlFor="memories-search" className="sr-only">
                    Search by memory title or location
                  </label>
                  <input
                    id="memories-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by title or location..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-300 bg-[#faf9f6] focus:bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20 transition-colors"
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
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs p-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Location Filter */}
                <div className="md:col-span-4">
                  <label htmlFor="memories-location-filter" className="sr-only">
                    Filter by location
                  </label>
                  <select
                    id="memories-location-filter"
                    value={effectiveSelectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-[#faf9f6] focus:bg-white text-sm text-stone-800 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20 cursor-pointer"
                  >
                    <option value="All">All Locations ({memories.length})</option>
                    {availableLocations.map((locName) => (
                      <option key={locName} value={locName}>
                        {locName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort Order */}
                <div className="md:col-span-3">
                  <label htmlFor="memories-sort-order" className="sr-only">
                    Sort memories
                  </label>
                  <select
                    id="memories-sort-order"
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
                  Showing <strong className="text-stone-800">{displayedMemories.length}</strong> of{' '}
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

            {/* Empty Search Results */}
            {displayedMemories.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 text-center shadow-2xs space-y-3">
                <h2 className="text-lg font-bold font-serif text-stone-800">
                  No matching memories found
                </h2>
                <p className="text-sm text-stone-500 max-w-sm mx-auto">
                  No saved memories match your current search or location filter.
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
              /* Gallery Card Grid */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedMemories.map((memory) => {
                  const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                  const firstAvailablePhotoId = photoIds.find((pid) => Boolean(photoUrls[pid]));
                  const thumbnailUrl = firstAvailablePhotoId ? photoUrls[firstAvailablePhotoId] : null;

                  return (
                    <article
                      key={memory.id}
                      onClick={() => handleOpenDetails(memory)}
                      className={`${CARD_INTERACTIVE_CLASS} overflow-hidden flex flex-col justify-between cursor-pointer group`}
                    >
                      <div>
                        {/* Thumbnail / Placeholder */}
                        <div className="relative h-48 bg-[#f4f1ea] border-b border-stone-100 overflow-hidden">
                          {thumbnailUrl ? (
                            <img
                              src={thumbnailUrl}
                              alt={memory.title}
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 px-4 text-center">
                              <svg
                                className="w-9 h-9 mb-2 text-stone-300"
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
                              <span className="text-xs font-medium text-stone-400">
                                Travel Journal Memory
                              </span>
                            </div>
                          )}

                          {photoIds.length > 0 && (
                            <span className="absolute bottom-2.5 right-2.5 bg-stone-900/75 text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                              {photoIds.length} {photoIds.length === 1 ? 'photo' : 'photos'}
                            </span>
                          )}
                        </div>

                        {/* Card Content */}
                        <div className="p-5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                            <span className="inline-flex items-center gap-1 font-medium text-orange-800 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md truncate max-w-[180px]">
                              <span aria-hidden="true">📍</span>
                              <span className="truncate">{memory.locationName}</span>
                            </span>
                            <span className="font-medium text-stone-500 shrink-0">
                              {formatMemoryDate(memory.visitDate)}
                            </span>
                          </div>

                          <h2 className="text-lg font-bold font-serif text-stone-800 tracking-tight leading-snug line-clamp-2">
                            {memory.title}
                          </h2>

                          {memory.description && (
                            <p className="text-sm text-stone-600 leading-relaxed line-clamp-3">
                              {memory.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pb-4 pt-2 border-t border-stone-100 flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetails(memory);
                          }}
                          aria-label={`View details for ${memory.title}`}
                          className="text-xs font-semibold text-orange-700 hover:text-orange-800 inline-flex items-center gap-1 cursor-pointer rounded px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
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
        )}
      </main>

      {/* Memory Details Modal */}
      {selectedMemory && !editingMemory && (
        <MemoryDetailsModal
          memory={selectedMemory}
          photoUrls={photoUrls}
          onClose={() => setSelectedMemory(null)}
          onEdit={handleStartEdit}
          onDelete={handleDeleteMemory}
        />
      )}

      {/* Reuse Existing AddMemoryModal for Editing */}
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

export default Memories;
