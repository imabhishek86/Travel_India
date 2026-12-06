import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AddMemoryModal from '../components/AddMemoryModal';
import {
  MEMORIES_STORAGE_KEY,
  MEMORIES_CHANGE_EVENT,
  getAllMemories,
  deleteMemory,
} from '../utils/memoryStorage';
import {
  getMemoryImagesMap,
  deleteMemoryImages,
  revokeImageUrls,
} from '../utils/memoryImageStorage';

const formatMemoryDate = (visitDate) => {
  if (!visitDate) return 'Date not recorded';
  const parsed = new Date(`${visitDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return visitDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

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

  const [memories, setMemories] = useState(() => getAllMemories());
  const [photoUrls, setPhotoUrls] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const activeUrlsRef = useRef({});
  const detailsDialogRef = useRef(null);

  useEffect(() => {
    const syncMemories = (event) => {
      if (
        !event ||
        event.type === MEMORIES_CHANGE_EVENT ||
        !event.key ||
        event.key === MEMORIES_STORAGE_KEY
      ) {
        setMemories(getAllMemories());
      }
    };

    window.addEventListener('storage', syncMemories);
    window.addEventListener(MEMORIES_CHANGE_EVENT, syncMemories);
    return () => {
      window.removeEventListener('storage', syncMemories);
      window.removeEventListener(MEMORIES_CHANGE_EVENT, syncMemories);
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;
    const allPhotoIds = memories.flatMap((memory) =>
      Array.isArray(memory.photoIds) ? memory.photoIds : []
    );

    const loadImages = async () => {
      const nextUrlMap = await getMemoryImagesMap(allPhotoIds);
      if (isCancelled) {
        revokeImageUrls(nextUrlMap);
        return;
      }

      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = nextUrlMap;
      setPhotoUrls(nextUrlMap);
    };

    loadImages();

    return () => {
      isCancelled = true;
    };
  }, [memories]);

  useEffect(() => {
    return () => {
      revokeImageUrls(activeUrlsRef.current);
      activeUrlsRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (!selectedMemory || editingMemory) return undefined;

    if (detailsDialogRef.current) {
      detailsDialogRef.current.focus();
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedMemory(null);
        setConfirmDeleteId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedMemory, editingMemory]);

  const availableLocations = useMemo(() => {
    const names = new Set(
      memories.map((memory) => (memory.locationName || '').trim()).filter(Boolean)
    );
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [memories]);

  const displayedMemories = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = memories.filter((memory) => {
      const titleMatch = (memory.title || '').toLowerCase().includes(normalizedQuery);
      const locationNameMatch = (memory.locationName || '').toLowerCase().includes(normalizedQuery);
      const matchesSearch = !normalizedQuery || titleMatch || locationNameMatch;

      const matchesLocation =
        selectedLocation === 'All' || memory.locationName === selectedLocation;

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
  }, [memories, searchQuery, selectedLocation, sortOrder]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedLocation !== 'All' || sortOrder !== 'newest';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedLocation('All');
    setSortOrder('newest');
  };

  const handleOpenDetails = (memory) => {
    setSelectedMemory(memory);
    setConfirmDeleteId(null);
  };

  const handleStartEdit = (memory) => {
    setConfirmDeleteId(null);
    setEditingMemory(memory);
  };

  const handleMemorySaved = (savedMemory) => {
    setMemories(getAllMemories());
    setEditingMemory(null);
    setSelectedMemory(savedMemory || null);
    setStatusMessage('Memory updated successfully!');
  };

  const handleConfirmDelete = async (memory) => {
    const photoIdsToDelete = Array.isArray(memory.photoIds) ? memory.photoIds : [];
    deleteMemory(memory.id);
    if (photoIdsToDelete.length > 0) {
      await deleteMemoryImages(photoIdsToDelete);
    }
    setConfirmDeleteId(null);
    setSelectedMemory(null);
    setMemories(getAllMemories());
    setStatusMessage('Memory deleted.');
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#faf9f6]">
      <Header />

      <main className="flex-grow max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 w-full">
        {/* Top Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            to="/"
            className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-orange-700 transition-colors group rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            <span className="mr-1.5 transform group-hover:-translate-x-1 transition-transform" aria-hidden="true">←</span>
            Back to Map
          </Link>

          <Link
            to="/timeline"
            className="inline-flex items-center text-sm font-medium text-orange-700 hover:text-orange-800 transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            Travel Timeline →
          </Link>
        </div>

        {/* Page Header */}
        <header className="mb-8 border-b border-stone-200 pb-6">
          <span className="text-orange-700 text-xs font-bold uppercase tracking-widest block mb-1.5">
            Travel Journal
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif text-stone-800 tracking-tight leading-tight">
            My Memories Gallery
          </h1>
          <p className="text-stone-600 mt-2 text-sm sm:text-base max-w-2xl">
            Browse, search, and revisit all your saved travel memories and photos across India.
          </p>
        </header>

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
            className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-14 text-center shadow-2xs"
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
                    value={selectedLocation}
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
                      className="bg-white border border-stone-200 hover:border-orange-300 rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between cursor-pointer group"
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
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="memory-details-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/50 backdrop-blur-xs overflow-y-auto"
          onClick={() => {
            setSelectedMemory(null);
            setConfirmDeleteId(null);
          }}
        >
          <div
            ref={detailsDialogRef}
            tabIndex={-1}
            className="bg-[#faf9f6] border border-stone-200 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl relative my-auto focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-stone-200 bg-white rounded-t-2xl flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-800 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full">
                  <span aria-hidden="true">📍</span> {selectedMemory.locationName}
                </span>
                <h2
                  id="memory-details-modal-title"
                  className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight break-words pt-1"
                >
                  {selectedMemory.title}
                </h2>
                <p className="text-xs font-medium text-stone-500">
                  Visited: <strong className="text-stone-700">{formatMemoryDate(selectedMemory.visitDate)}</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedMemory(null);
                  setConfirmDeleteId(null);
                }}
                aria-label="Close memory details"
                className="text-stone-500 hover:text-stone-800 transition-colors p-1.5 rounded-lg focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:outline-none cursor-pointer shrink-0"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {/* Full Description */}
              <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">
                  Travel Experience
                </h3>
                <p className="text-sm sm:text-base text-stone-700 leading-relaxed whitespace-pre-line">
                  {selectedMemory.description || 'No description added.'}
                </p>
              </div>

              {/* All Associated Photos */}
              {Array.isArray(selectedMemory.photoIds) && selectedMemory.photoIds.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Photos ({selectedMemory.photoIds.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedMemory.photoIds.map((photoId, idx) => (
                      <div
                        key={photoId}
                        className="bg-white border border-stone-200 rounded-xl overflow-hidden aspect-video"
                      >
                        {photoUrls[photoId] ? (
                          <img
                            src={photoUrls[photoId]}
                            alt={`${selectedMemory.title} photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-stone-400 bg-stone-50">
                            Photo unavailable in this browser
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Delete Confirmation */}
              {confirmDeleteId === selectedMemory.id && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs sm:text-sm font-medium text-red-900">
                    Delete this memory and its saved photos? Your travel location will remain intact.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDelete(selectedMemory)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Actions Footer */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2 border-t border-stone-200">
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(selectedMemory)}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                  >
                    Edit Memory
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeleteId(
                        confirmDeleteId === selectedMemory.id ? null : selectedMemory.id
                      )
                    }
                    className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                  >
                    Delete Memory
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedMemory(null);
                    setConfirmDeleteId(null);
                  }}
                  className="w-full sm:w-auto px-5 py-2 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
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

      <Footer />
    </div>
  );
};

export default Memories;
