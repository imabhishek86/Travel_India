import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import FilterBar from '../components/ui/FilterBar';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import LegacyMigrationModal from '../components/LegacyMigrationModal';
import { useAuth } from '../hooks/useAuth';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import { getOptimizedPhotoUrl } from '../utils/memoryPhotoManager';
import {
  BADGE_ACCENT_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_WIDE_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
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

  const { isAuthenticated } = useAuth();
  const {
    memories,
    cloudMemories,
    localMemories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  } = useMemoriesWithPhotos();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('All');
  const [photosOnly, setPhotosOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [isMigrationOpen, setIsMigrationOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusVariant, setStatusVariant] = useState('success');

  const unmigratedLocalCount = useMemo(() => {
    if (!isAuthenticated) return 0;
    const migratedIds = new Set(
      cloudMemories.map((m) => m.legacyLocalId).filter(Boolean)
    );
    return localMemories.filter((m) => !migratedIds.has(m.id)).length;
  }, [isAuthenticated, cloudMemories, localMemories]);

  const availableLocations = useMemo(() => {
    const names = new Set(
      memories.map((memory) => (memory.locationName || '').trim()).filter(Boolean)
    );
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [memories]);

  const totalPhotosCount = useMemo(() => {
    const uniqueIds = new Set();
    memories.forEach((memory) => {
      if (!Array.isArray(memory.photoIds)) return;
      memory.photoIds.forEach((pid) => {
        if (typeof pid === 'string' && photoUrls[pid]) {
          uniqueIds.add(pid);
        }
      });
    });
    return uniqueIds.size;
  }, [memories, photoUrls]);

  const effectiveSelectedLocation =
    selectedLocation === 'All' || availableLocations.includes(selectedLocation)
      ? selectedLocation
      : 'All';

  const displayedMemories = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filtered = memories.filter((memory) => {
      const titleMatch = (memory.title || '').toLowerCase().includes(normalizedQuery);
      const locationNameMatch = (memory.locationName || '').toLowerCase().includes(normalizedQuery);
      const descMatch = (memory.description || '').toLowerCase().includes(normalizedQuery);
      const matchesSearch = !normalizedQuery || titleMatch || locationNameMatch || descMatch;

      const matchesLocation =
        effectiveSelectedLocation === 'All' || memory.locationName === effectiveSelectedLocation;

      const hasVerifiedPhoto =
        Array.isArray(memory.photoIds) && memory.photoIds.some((pid) => Boolean(photoUrls[pid]));
      const matchesPhotosFilter = !photosOnly || hasVerifiedPhoto;

      return matchesSearch && matchesLocation && matchesPhotosFilter;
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
  }, [memories, searchQuery, effectiveSelectedLocation, photosOnly, photoUrls, sortOrder]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    effectiveSelectedLocation !== 'All' ||
    photosOnly ||
    sortOrder !== 'newest';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedLocation('All');
    setPhotosOnly(false);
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
    setStatusVariant('success');
    setStatusMessage('Memory updated successfully!');
  };

  const handleDeleteMemory = async (memory) => {
    await deleteMemoryWithImages(memory);
    setConfirmDeleteId(null);
    setSelectedMemory(null);
    setStatusVariant('success');
    setStatusMessage('Memory deleted.');
  };

  const handleInlineDeleteMemory = async (memory) => {
    try {
      await handleDeleteMemory(memory);
    } catch (error) {
      setConfirmDeleteId(null);
      setStatusVariant('error');
      setStatusMessage(
        error?.message || 'Unable to delete cloud photos for this memory. Please sign in and try again.'
      );
    }
  };

  return (
    <>
      <main className={CONTAINER_WIDE_CLASS}>
        <PageHeader
          eyebrow="Visual Travel Journal"
          title="My Memories Gallery"
          description="Browse, search, and revisit your saved travel stories and photography across India."
          rightLinks={[
            { to: '/memory-timeline', label: 'Memory Timeline' },
            { to: '/memory-map', label: 'Memory Map' },
            { to: '/my-travels', label: 'My Travels' },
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

        {unmigratedLocalCount > 0 && (
          <div className="mb-6 bg-white border border-[#E9E3D9] rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="text-xs sm:text-sm text-stone-700">
              <strong className="font-serif text-[#292521]">
                {unmigratedLocalCount} local browser{' '}
                {unmigratedLocalCount === 1 ? 'memory' : 'memories'}
              </strong>{' '}
              ready to inspect for safe backup to your MongoDB account and Cloudinary.
            </div>
            <button
              type="button"
              onClick={() => setIsMigrationOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] cursor-pointer shrink-0"
            >
              Preview &amp; Migrate
            </button>
          </div>
        )}

        {isLoadingMemories && memories.length === 0 ? (
          <div className="bg-white border border-[#E9E3D9] rounded-2xl p-10 text-center text-sm text-stone-500">
            Loading your saved memories...
          </div>
        ) : memories.length === 0 ? (
          <EmptyState
            ariaLabel="Empty Memories Gallery"
            icon={
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                />
              </svg>
            }
            title="No memories saved yet"
            description="Select any destination on the India map, open its journal, and save your first travel story with photographs."
            primaryActionLabel="Explore India Map"
            onPrimaryAction={() => navigate('/')}
          />
        ) : (
          <div className="space-y-6">
            {/* Gallery Overview Strip */}
            <section
              aria-label="Gallery Overview"
              className="grid grid-cols-1 sm:grid-cols-3 gap-4"
            >
              <StatCard
                label="Saved Memories"
                value={memories.length}
                sublabel="Stories in your journal"
              />
              <StatCard
                label="Photos Preserved"
                value={totalPhotosCount}
                sublabel="Stored in gallery"
                accent
              />
              <StatCard
                label="Destinations"
                value={availableLocations.length}
                sublabel="Places with memories"
              />
            </section>

            <FilterBar
              ariaLabel="Search and filter memories"
              showingCount={displayedMemories.length}
              totalCount={memories.length}
              itemLabel="memory"
              itemPluralLabel="memories"
              hasActiveFilters={hasActiveFilters}
              onClearFilters={handleClearFilters}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-4 relative">
                  <label htmlFor="memories-search" className="sr-only">
                    Search by memory title, story, or location
                  </label>
                  <input
                    id="memories-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, place, or story..."
                    className={`${INPUT_CLASS} !h-10 pl-9 pr-8`}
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
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-[#292521] text-xs p-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="md:col-span-3">
                  <label htmlFor="memories-location-filter" className="sr-only">
                    Filter by location
                  </label>
                  <select
                    id="memories-location-filter"
                    value={effectiveSelectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="All">All Locations ({memories.length})</option>
                    {availableLocations.map((locName) => (
                      <option key={locName} value={locName}>
                        {locName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label htmlFor="memories-sort-order" className="sr-only">
                    Sort memories
                  </label>
                  <select
                    id="memories-sort-order"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <button
                    type="button"
                    aria-pressed={photosOnly}
                    onClick={() => setPhotosOnly((prev) => !prev)}
                    className={`w-full h-10 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                      photosOnly
                        ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white border-transparent shadow-2xs'
                        : 'bg-[#F8F6F1] text-[#292521] border-[#E9E3D9] hover:border-[#D93608]/45'
                    }`}
                  >
                    With Photos Only
                  </button>
                </div>
              </div>
            </FilterBar>

            {displayedMemories.length === 0 ? (
              <EmptyState
                title="No matching memories found"
                description="No saved memories match your current search or filter settings."
                primaryActionLabel="Clear Filters"
                onPrimaryAction={handleClearFilters}
              />
            ) : (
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
                        <div className="relative aspect-[4/3] bg-[#F3EFE6] border-b border-[#E9E3D9] overflow-hidden">
                          {thumbnailUrl ? (
                            <>
                              <img
                                src={getOptimizedPhotoUrl(thumbnailUrl, 'card')}
                                alt={memory.title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                              />
                              <div
                                className="absolute inset-0 bg-gradient-to-t from-[#1c1713]/55 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity"
                                aria-hidden="true"
                              />
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F8F6F1] via-[#F3EFE6] to-[#EDE5D8] text-stone-400 px-4 text-center">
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

                          {photoIds.length > 0 && (
                            <span className="absolute bottom-2.5 right-2.5 bg-[#292521]/85 backdrop-blur-xs text-[#F8F6F1] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">
                              {photoIds.length} {photoIds.length === 1 ? 'photo' : 'photos'}
                            </span>
                          )}
                        </div>

                        <div className="p-5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className={`${BADGE_ACCENT_CLASS} max-w-[190px]`}>
                              <span className="truncate">{memory.locationName}</span>
                            </span>
                            <span className="font-medium text-stone-500 shrink-0">
                              {formatMemoryDate(memory.visitDate)}
                            </span>
                          </div>

                          <h2 className="text-lg font-bold font-serif text-[#292521] tracking-tight leading-snug line-clamp-2">
                            {memory.title}
                          </h2>

                          {memory.description && (
                            <p className="text-sm text-stone-600 leading-relaxed line-clamp-3">
                              {memory.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-5 py-3 border-t border-[#F3EFE6] bg-[#F8F6F1]/70 space-y-2.5">
                        {confirmDeleteId === memory.id ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex flex-wrap items-center justify-between gap-2 bg-red-50/90 border border-red-200 rounded-xl px-3 py-2"
                          >
                            <span className="text-xs font-medium text-red-900">
                              Delete this memory?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:bg-[#F8F6F1] cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleInlineDeleteMemory(memory)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 cursor-pointer"
                              >
                                Confirm
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(null);
                                  handleStartEdit(memory);
                                }}
                                aria-label={`Edit ${memory.title}`}
                                className="px-2.5 py-1 rounded-lg text-xs font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:bg-[#F3EFE6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(memory.id);
                                }}
                                aria-label={`Delete ${memory.title}`}
                                className="px-2.5 py-1 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                              >
                                Delete
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDetails(memory);
                              }}
                              aria-label={`View details for ${memory.title}`}
                              className="text-xs font-semibold text-[#D93608] hover:text-[#B52800] inline-flex items-center gap-1 cursor-pointer rounded-lg px-2.5 py-1 hover:bg-orange-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                            >
                              <span>View Details</span>
                              <span aria-hidden="true">→</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {selectedMemory && !editingMemory && (
        <MemoryDetailsModal
          memory={selectedMemory}
          photoUrls={photoUrls}
          onClose={() => setSelectedMemory(null)}
          onEdit={handleStartEdit}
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

      {isMigrationOpen && (
        <LegacyMigrationModal
          onClose={() => setIsMigrationOpen(false)}
          onMigrationComplete={(result) => {
            refreshMemories();
            if (result && result.migratedCount > 0) {
              setStatusVariant('success');
              setStatusMessage(
                `Migrated ${result.migratedCount} ${result.migratedCount === 1 ? 'memory' : 'memories'} to MongoDB safely.`
              );
            }
          }}
        />
      )}
    </>
  );
};

export default Memories;
