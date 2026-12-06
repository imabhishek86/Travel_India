import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AddMemoryModal from '../components/AddMemoryModal';
import { getMemoriesByLocation, deleteMemory, resolveLocationId } from '../utils/memoryStorage';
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

const LocationDetailsContent = ({ locationState }) => {
  const navigate = useNavigate();

  const [memories, setMemories] = useState(() => getMemoriesByLocation(locationState));
  const [photoUrls, setPhotoUrls] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const activeUrlsRef = useRef({});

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
    setMemories(getMemoriesByLocation(locationState));
    setIsModalOpen(false);
    setEditingMemory(null);
    setStatusMessage(
      mode === 'edit'
        ? 'Memory updated successfully!'
        : 'Memory saved successfully!'
    );
  };

  const handleConfirmDelete = async (memory) => {
    const photoIdsToDelete = Array.isArray(memory.photoIds) ? memory.photoIds : [];
    deleteMemory(memory.id);
    if (photoIdsToDelete.length > 0) {
      await deleteMemoryImages(photoIdsToDelete);
    }
    setConfirmDeleteId(null);
    setMemories(getMemoriesByLocation(locationState));
    setStatusMessage('Memory deleted.');
  };

  const { lat, lng, name, lastVisited } = locationState;
  const formattedLat =
    lat !== null && lat !== undefined && lat !== '' && Number.isFinite(Number(lat))
      ? Number(lat).toFixed(4)
      : '—';
  const formattedLng =
    lng !== null && lng !== undefined && lng !== '' && Number.isFinite(Number(lng))
      ? Number(lng).toFixed(4)
      : '—';

  return (
    <div className="flex flex-col min-h-screen bg-[#faf9f6]">
      <Header />
      
      <main className="flex-grow px-4 sm:px-6 py-8 md:py-12 max-w-4xl mx-auto w-full">
        {/* Back Button */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="group inline-flex items-center text-stone-500 hover:text-orange-700 font-medium mb-8 transition-colors text-sm cursor-pointer rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
        >
          <span className="mr-2 transform group-hover:-translate-x-1 transition-transform">←</span> Back to Map
        </button>

        {/* Header Section */}
        <header className="mb-10 border-b border-stone-200 pb-8">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif text-stone-800 mb-4 tracking-tight leading-tight">
            {name}
          </h1>
          <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs sm:text-sm">
            <span className="text-stone-500 font-medium tracking-wide uppercase">
              Visited: <span className="text-stone-800 ml-1">{lastVisited || 'Date not recorded'}</span>
            </span>
            <span className="hidden md:inline text-stone-300">|</span>
            <span className="text-stone-500 font-medium tracking-wide uppercase">
              Lat: <span className="text-stone-800 font-mono ml-1">{formattedLat}</span>
            </span>
            <span className="text-stone-500 font-medium tracking-wide uppercase">
              Lng: <span className="text-stone-800 font-mono ml-1">{formattedLng}</span>
            </span>
          </div>
        </header>

        <div className="space-y-12">
          {/* Description Section */}
          <section>
            <h2 className="text-2xl font-bold font-serif text-stone-800 mb-3 tracking-tight">About this place</h2>
            <p className="text-stone-600 leading-relaxed max-w-3xl text-base sm:text-lg">
              Explore the memories and experiences from this place. This is a temporary description placeholder that will later be replaced by data stored in your MongoDB database when you connect the backend.
            </p>
          </section>

          {/* Memories Section */}
          <section aria-labelledby="journal-entries-heading">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div>
                <h2
                  id="journal-entries-heading"
                  className="text-2xl font-bold font-serif text-stone-800 tracking-tight"
                >
                  Journal Entries
                </h2>
                {memories.length > 0 && (
                  <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                    {memories.length} {memories.length === 1 ? 'memory' : 'memories'} saved for {name}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="bg-orange-700 hover:bg-orange-800 active:bg-orange-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm hover:shadow flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
              >
                <span aria-hidden="true">+</span> Add Memory
              </button>
            </div>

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

            {memories.length === 0 ? (
              /* Empty State */
              <div className="flex flex-col items-center justify-center py-14 text-center bg-white rounded-2xl border border-stone-200 shadow-2xs px-4">
                <div className="bg-[#faf9f6] border border-stone-200 p-4 rounded-full mb-5">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-stone-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <h3 className="text-lg font-serif font-bold text-stone-800 mb-2">No entries yet</h3>
                <p className="text-stone-500 text-sm max-w-sm mb-6">
                  Start adding memories from {name} to build your travel journal.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="text-orange-700 hover:text-orange-800 text-sm font-semibold transition-colors border-b border-orange-200 hover:border-orange-800 pb-0.5 cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                >
                  Add your first memory
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {memories.map((memory) => {
                  const memoryPhotos = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                  const isConfirmingDelete = confirmDeleteId === memory.id;

                  return (
                    <article
                      key={memory.id}
                      className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-xl font-bold font-serif text-stone-800 tracking-tight break-words">
                            {memory.title}
                          </h3>
                          <p className="text-xs font-medium text-stone-500 flex items-center gap-1.5">
                            <span aria-hidden="true">📅</span>
                            <span>Visited: <strong className="text-stone-700">{formatMemoryDate(memory.visitDate)}</strong></span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(memory)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(isConfirmingDelete ? null : memory.id)}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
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
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-1">
                          {memoryPhotos.map((photoId, idx) => (
                            <div
                              key={photoId}
                              className="bg-[#faf9f6] border border-stone-200 rounded-xl overflow-hidden aspect-square"
                            >
                              {photoUrls[photoId] ? (
                                <img
                                  src={photoUrls[photoId]}
                                  alt={`${memory.title} photo ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-stone-400">
                                  Photo
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {isConfirmingDelete && (
                        <div className="pt-3 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-red-50/70 border border-red-200 rounded-xl p-3.5">
                          <p className="text-xs sm:text-sm font-medium text-red-900">
                            Delete this memory and its saved photos? Your travel location will remain on the map.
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
                              onClick={() => handleConfirmDelete(memory)}
                              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                            >
                              Confirm Delete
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

      <Footer />
    </div>
  );
};

const LocationDetails = () => {
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!state) {
    return (
      <div className="flex flex-col min-h-screen bg-[#faf9f6]">
        <Header />
        <main className="flex-grow flex flex-col items-center justify-center p-6">
          <div className="text-center max-w-md bg-white border border-stone-200 rounded-2xl p-8 shadow-2xs">
            <h1 className="text-2xl font-bold font-serif text-stone-800 mb-3 tracking-tight">Location Not Found</h1>
            <p className="text-stone-600 text-sm mb-6">
              Please select a location from the map to view its details.
            </p>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="bg-orange-700 hover:bg-orange-800 text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              ← Back to Map
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const locationKey = resolveLocationId(state) || state.name || 'selected-location';
  return <LocationDetailsContent key={locationKey} locationState={state} />;
};

export default LocationDetails;
