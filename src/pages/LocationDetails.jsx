import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AddMemoryModal from '../components/AddMemoryModal';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import { PrimaryButton, SecondaryButton } from '../components/ui/Buttons';
import { doesMemoryMatchLocation, resolveLocationId } from '../utils/memoryStorage';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import tajMahalImg from '../assets/taj-mahal.jpg';
import keralaImg from '../assets/kerala-backwaters.jpg';
import himalayasImg from '../assets/himalayas-dusk.jpg';
import rajasthanImg from '../assets/travel-journal-hero.jpg';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  BTN_PRIMARY_CLASS,
  CARD_CLASS,
  CONTAINER_NARROW_CLASS,
} from '../styles/designTokens';

const pickFallbackHeroImage = (locationState) => {
  const text = `${locationState?.name || ''} ${locationState?.stateName || ''}`.toLowerCase();
  if (/kerala|kochi|goa|karnataka|tamil|mumbai|maharashtra|coast|beach/.test(text)) {
    return keralaImg;
  }
  if (/himachal|shimla|ladakh|kashmir|uttarakhand|sikkim|mountain|leh|manali/.test(text)) {
    return himalayasImg;
  }
  if (/agra|taj|varanasi|uttar pradesh|delhi|heritage/.test(text)) {
    return tajMahalImg;
  }
  return rajasthanImg;
};

const LocationDetailsContent = ({ locationState }) => {
  const navigate = useNavigate();

  const {
    memories: allMemories,
    photoUrls,
    isLoadingMemories,
    memoriesError,
    clearMemoriesError,
    refreshMemories,
    deleteMemoryWithImages,
  } = useMemoriesWithPhotos();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingMemoryId, setDeletingMemoryId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusVariant, setStatusVariant] = useState('success');

  const memories = useMemo(() => {
    return allMemories
      .filter((memory) => doesMemoryMatchLocation(memory, locationState))
      .sort((a, b) => {
        const dateCompare = (b.visitDate || '').localeCompare(a.visitDate || '');
        if (dateCompare !== 0) return dateCompare;
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [allMemories, locationState]);

  const heroImageSrc = useMemo(() => {
    for (const memory of memories) {
      if (!Array.isArray(memory.photoIds)) continue;
      const firstVerifiedId = memory.photoIds.find((pid) => Boolean(photoUrls[pid]));
      if (firstVerifiedId) {
        return photoUrls[firstVerifiedId];
      }
    }
    return pickFallbackHeroImage(locationState);
  }, [memories, photoUrls, locationState]);

  const totalLocationPhotos = useMemo(() => {
    const ids = new Set();
    memories.forEach((m) => {
      if (!Array.isArray(m.photoIds)) return;
      m.photoIds.forEach((pid) => {
        if (photoUrls[pid]) ids.add(pid);
      });
    });
    return ids.size;
  }, [memories, photoUrls]);

  const handleOpenAddModal = () => {
    setEditingMemory(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (memory) => {
    setEditingMemory(memory);
    setConfirmDeleteId(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingMemory(null);
  };

  const handleMemorySaved = (_savedMemory, mode) => {
    refreshMemories();
    setIsModalOpen(false);
    setEditingMemory(null);
    setStatusVariant('success');
    setStatusMessage(
      mode === 'edit'
        ? 'Memory updated successfully!'
        : 'Memory saved successfully!'
    );
  };

  const handleConfirmDelete = async (memory) => {
    if (deletingMemoryId) return;
    setDeletingMemoryId(memory.id);
    try {
      await deleteMemoryWithImages(memory);
      setConfirmDeleteId(null);
      setStatusVariant('success');
      setStatusMessage('Memory deleted.');
    } catch (error) {
      setConfirmDeleteId(null);
      setStatusVariant('error');
      setStatusMessage(
        error?.message || 'Unable to delete this memory right now. Please sign in and try again.'
      );
    } finally {
      setDeletingMemoryId(null);
    }
  };

  const { lat, lng, name, stateName, lastVisited, description } = locationState;
  const formattedLat =
    lat !== null && lat !== undefined && lat !== '' && Number.isFinite(Number(lat))
      ? Number(lat).toFixed(4)
      : '—';
  const formattedLng =
    lng !== null && lng !== undefined && lng !== '' && Number.isFinite(Number(lng))
      ? Number(lng).toFixed(4)
      : '—';

  return (
    <>
      <main className="w-full flex-grow bg-[#F8F6F1] text-[#292521]">
        {/* Large Location Hero Banner */}
        <section
          aria-label={`${name} overview`}
          className="relative w-full min-h-[340px] sm:min-h-[400px] flex items-end overflow-hidden bg-[#292521]"
        >
          <img
            src={heroImageSrc}
            alt={name}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#1c1713]/90 via-[#292521]/45 to-[#1c1713]/45"
            aria-hidden="true"
          />

          <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-8 sm:py-12 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs sm:text-sm font-medium text-white hover:bg-white hover:text-[#292521] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span aria-hidden="true">←</span>
                <span>Back to Map</span>
              </button>

              {stateName && (
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-semibold uppercase tracking-[0.16em] text-orange-100">
                  {stateName}
                </span>
              )}
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="space-y-3 max-w-2xl">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif text-white tracking-tight leading-[1.1]">
                  {name}
                </h1>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-stone-200">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20">
                    <span className="text-orange-200 uppercase tracking-wider font-semibold">Visited:</span>
                    <strong className="text-white">{lastVisited || 'Date not recorded'}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 font-mono">
                    {formattedLat}, {formattedLng}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20">
                    {memories.length} {memories.length === 1 ? 'memory' : 'memories'} • {totalLocationPhotos}{' '}
                    {totalLocationPhotos === 1 ? 'photo' : 'photos'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="self-start md:self-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all shadow-[0_10px_24px_-8px_rgba(201,45,0,0.6)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white shrink-0"
              >
                <span aria-hidden="true">+</span>
                <span>Add Memory</span>
              </button>
            </div>
          </div>
        </section>

        {/* Main Content Container */}
        <div className={`${CONTAINER_NARROW_CLASS} max-w-5xl space-y-10`}>
          {/* About this Place Card */}
          <section aria-labelledby="about-place-heading" className={`${CARD_CLASS} p-6 sm:p-8 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em]">
                Destination Overview
              </span>
              {stateName && <span className={BADGE_NEUTRAL_CLASS}>{stateName}</span>}
            </div>
            <h2
              id="about-place-heading"
              className="text-2xl font-bold font-serif text-[#292521] tracking-tight"
            >
              About {name}
            </h2>
            <p className="text-stone-600 leading-relaxed text-sm sm:text-base max-w-3xl">
              {description ||
                'Capture your personal reflections, favorite local stops, and travel photography from this destination in your private TravelMap India journal.'}
            </p>
          </section>

          {/* Memories / Journal Entries Section */}
          <section aria-labelledby="journal-entries-heading" className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E9E3D9] pb-4">
              <div>
                <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em] block mb-1">
                  Personal Stories
                </span>
                <h2
                  id="journal-entries-heading"
                  className="text-2xl sm:text-3xl font-bold font-serif text-[#292521] tracking-tight"
                >
                  Journal Entries
                </h2>
                {memories.length > 0 && (
                  <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                    {memories.length} {memories.length === 1 ? 'memory' : 'memories'} saved for {name}
                  </p>
                )}
              </div>

              <PrimaryButton onClick={handleOpenAddModal}>
                <span aria-hidden="true">+</span>
                <span>Add Memory</span>
              </PrimaryButton>
            </div>

            <StatusBanner
              message={statusMessage}
              variant={statusVariant}
              onDismiss={() => setStatusMessage('')}
            />

            <StatusBanner
              message={memoriesError}
              variant="error"
              actionLabel="Retry Sync"
              onAction={refreshMemories}
              onDismiss={clearMemoriesError}
            />

            {isLoadingMemories && memories.length === 0 ? (
              <div className={`${CARD_CLASS} p-8 text-center text-sm text-stone-500`}>
                Loading your saved memories...
              </div>
            ) : memories.length === 0 ? (
              <EmptyState
                icon={
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
                    />
                  </svg>
                }
                title={`No journal entries for ${name} yet`}
                description={`Record your favorite moments, stories, and photographs from ${name} to preserve them here.`}
                primaryActionLabel="Add Your First Memory"
                onPrimaryAction={handleOpenAddModal}
              />
            ) : (
              <div className="space-y-6">
                {memories.map((memory) => {
                  const memoryPhotos = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                  const isConfirmingDelete = confirmDeleteId === memory.id;

                  return (
                    <article
                      key={memory.id}
                      className={`${CARD_CLASS} p-5 sm:p-7 space-y-5`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[#F3EFE6] pb-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={BADGE_ACCENT_CLASS}>
                              {formatMemoryDate(memory.visitDate)}
                            </span>
                            {memoryPhotos.length > 0 && (
                              <span className={BADGE_NEUTRAL_CLASS}>
                                {memoryPhotos.length} {memoryPhotos.length === 1 ? 'photo' : 'photos'}
                              </span>
                            )}
                          </div>
                          <h3 className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight break-words">
                            {memory.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <SecondaryButton
                            onClick={() => handleOpenEditModal(memory)}
                            className="!px-3.5 !py-1.5 !text-xs"
                          >
                            Edit
                          </SecondaryButton>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(isConfirmingDelete ? null : memory.id)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {memory.description && (
                        <p className="text-sm sm:text-base text-stone-700 leading-relaxed whitespace-pre-line">
                          {memory.description}
                        </p>
                      )}

                      {memoryPhotos.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                          {memoryPhotos.map((photoId, idx) => (
                            <div
                              key={photoId}
                              className="bg-[#F3EFE6] border border-[#E9E3D9] rounded-xl overflow-hidden aspect-[4/3] group"
                            >
                              {photoUrls[photoId] ? (
                                <img
                                  src={photoUrls[photoId]}
                                  alt={`${memory.title} photo ${idx + 1}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-stone-400">
                                  Photo unavailable
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {isConfirmingDelete && (
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-red-50/80 border border-red-200 rounded-xl p-4">
                          <p className="text-xs sm:text-sm font-medium text-red-900">
                            Delete this memory and its saved photos? Your travel location will remain on the map.
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <SecondaryButton
                              onClick={() => setConfirmDeleteId(null)}
                              className="!px-3.5 !py-1.5 !text-xs"
                            >
                              Cancel
                            </SecondaryButton>
                            <button
                              type="button"
                              disabled={deletingMemoryId === memory.id}
                              onClick={() => handleConfirmDelete(memory)}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                            >
                              {deletingMemoryId === memory.id ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {isModalOpen && (
        <AddMemoryModal
          location={locationState}
          initialMemory={editingMemory}
          existingPhotoUrls={photoUrls}
          onClose={handleCloseModal}
          onMemorySaved={handleMemorySaved}
        />
      )}
    </>
  );
};

const LocationDetails = () => {
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!state) {
    return (
      <main className="flex-grow flex flex-col items-center justify-center p-6 bg-[#F8F6F1]">
        <div className={`${CARD_CLASS} text-center max-w-md p-8 space-y-4`}>
          <div className="w-12 h-12 rounded-full bg-[#F8F6F1] border border-[#E9E3D9] text-[#D93608] flex items-center justify-center mx-auto">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold font-serif text-[#292521] tracking-tight">
            Location Not Found
          </h1>
          <p className="text-stone-600 text-sm leading-relaxed">
            Please select a destination from the interactive India map or My Travels to view its details.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className={BTN_PRIMARY_CLASS}
          >
            ← Back to Map
          </button>
        </div>
      </main>
    );
  }

  const locationKey = resolveLocationId(state) || state.name || 'selected-location';
  return <LocationDetailsContent key={locationKey} locationState={state} />;
};

export default LocationDetails;
