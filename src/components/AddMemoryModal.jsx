import React, { useState, useEffect, useRef } from 'react';
import { createMemory, updateMemory } from '../utils/memoryStorage';
import { saveMemoryImages, deleteMemoryImages } from '../utils/memoryImageStorage';

const AddMemoryModal = ({
  location,
  initialMemory = null,
  existingPhotoUrls = {},
  onClose,
  onMemorySaved,
}) => {
  const isEditMode = Boolean(initialMemory && initialMemory.id);

  const [title, setTitle] = useState(initialMemory?.title || '');
  const [description, setDescription] = useState(initialMemory?.description || '');
  const [visitDate, setVisitDate] = useState(initialMemory?.visitDate || '');
  const [keptPhotoIds, setKeptPhotoIds] = useState(
    Array.isArray(initialMemory?.photoIds) ? initialMemory.photoIds : []
  );
  const [newPhotos, setNewPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const dialogPanelRef = useRef(null);
  const previewUrlsRef = useRef(new Set());

  useEffect(() => {
    if (dialogPanelRef.current) {
      dialogPanelRef.current.focus();
    }

    const activePreviewUrls = previewUrlsRef.current;
    return () => {
      activePreviewUrls.forEach((url) => {
        URL.revokeObjectURL(url);
      });
      activePreviewUrls.clear();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, isSaving]);

  const handlePhotoChange = (event) => {
    const pickedFiles = Array.from(event.target.files || []);
    event.target.value = '';

    if (pickedFiles.length === 0) {
      return;
    }

    const validImageFiles = [];
    let hasInvalidFile = false;

    pickedFiles.forEach((file) => {
      if (file.type && file.type.startsWith('image/')) {
        const previewUrl = URL.createObjectURL(file);
        previewUrlsRef.current.add(previewUrl);
        validImageFiles.push({
          localId: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl,
          name: file.name || 'Selected photo',
        });
      } else {
        hasInvalidFile = true;
      }
    });

    if (validImageFiles.length > 0) {
      setNewPhotos((prev) => [...prev, ...validImageFiles]);
    }

    setErrors((prev) => ({
      ...prev,
      photos: hasInvalidFile
        ? 'Only image files (JPG, PNG, WebP, etc.) are supported.'
        : '',
    }));
  };

  const handleRemoveNewPhoto = (localId) => {
    setNewPhotos((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target && target.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const handleRemoveKeptPhoto = (photoId) => {
    setKeptPhotoIds((prev) => prev.filter((id) => id !== photoId));
  };

  const validateForm = () => {
    const nextErrors = {};

    if (!title.trim()) {
      nextErrors.title = 'Please enter a memory title.';
    }

    if (!description.trim()) {
      nextErrors.description = 'Please share your travel experience or description.';
    }

    if (!visitDate.trim()) {
      nextErrors.visitDate = 'Please select a visit date.';
    }

    setErrors((prev) => ({ ...prev, ...nextErrors, submit: '' }));
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    if (!validateForm()) {
      return;
    }

    setIsSaving(true);
    let newlySavedPhotoIds = [];

    try {
      if (newPhotos.length > 0) {
        newlySavedPhotoIds = await saveMemoryImages(newPhotos.map((item) => item.file));
      }

      const finalPhotoIds = [...keptPhotoIds, ...newlySavedPhotoIds];

      if (isEditMode) {
        const originalPhotoIds = Array.isArray(initialMemory.photoIds)
          ? initialMemory.photoIds
          : [];
        const removedPhotoIds = originalPhotoIds.filter((id) => !keptPhotoIds.includes(id));

        const updated = updateMemory(initialMemory.id, {
          title,
          description,
          visitDate,
          photoIds: finalPhotoIds,
        });

        if (!updated) {
          throw new Error('Could not find the memory to update.');
        }

        if (removedPhotoIds.length > 0) {
          await deleteMemoryImages(removedPhotoIds);
        }

        if (onMemorySaved) {
          onMemorySaved(updated, 'edit');
        }
      } else {
        const created = createMemory({
          location,
          title,
          description,
          visitDate,
          photoIds: finalPhotoIds,
        });

        if (onMemorySaved) {
          onMemorySaved(created, 'add');
        }
      }
    } catch (error) {
      console.error('Failed to save memory:', error);
      if (newlySavedPhotoIds.length > 0) {
        await deleteMemoryImages(newlySavedPhotoIds);
      }
      setErrors((prev) => ({
        ...prev,
        submit: 'Unable to save this memory right now. Please try again.',
      }));
      setIsSaving(false);
    }
  };

  const handleSafeClose = () => {
    if (!isSaving) {
      onClose();
    }
  };

  const totalPreviewCount = keptPhotoIds.length + newPhotos.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-memory-modal-title"
      className="fixed inset-0 z-[1400] flex items-center justify-center p-3 sm:p-4 bg-[#292521]/55 backdrop-blur-xs overflow-y-auto"
      onClick={handleSafeClose}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-[0_24px_60px_-18px_rgba(41,37,33,0.35)] relative my-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E9E3D9] bg-white rounded-t-2xl flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D93608] block">
              Travel Journal
            </span>
            <h2
              id="add-memory-modal-title"
              className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight"
            >
              {isEditMode ? 'Edit Memory' : 'Add Memory'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleSafeClose}
            disabled={isSaving}
            className="text-stone-500 hover:text-[#292521] disabled:opacity-50 transition-colors p-1.5 rounded-xl hover:bg-[#F3EFE6] focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:outline-none cursor-pointer shrink-0"
            aria-label="Close memory modal"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-5">
          {/* Automatically Associated Selected Location */}
          <div className="bg-white border border-[#E9E3D9] rounded-xl p-3.5 shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                Selected Location
              </span>
              <p className="text-sm sm:text-base font-serif font-bold text-[#292521] truncate mt-0.5">
                {location?.name || 'Selected Location'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C92D00] bg-orange-50/90 border border-orange-200/80 px-2.5 py-1 rounded-full shrink-0">
              <span aria-hidden="true">📍</span> Attached
            </span>
          </div>

          {/* Memory Title */}
          <div className="space-y-1.5">
            <label htmlFor="memory-title" className="block text-xs font-semibold uppercase tracking-[0.08em] text-stone-600">
              Memory Title <span className="text-red-600">*</span>
            </label>
            <input
              id="memory-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
              }}
              placeholder="e.g., Sunset walk by the fort"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'memory-title-error' : undefined}
              className={`w-full h-11 px-3.5 rounded-xl border text-sm text-[#292521] bg-white focus:outline-none focus:ring-2 transition-all ${
                errors.title
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-600/15'
                  : 'border-[#E9E3D9] hover:border-[#d6cdc0] focus:border-[#D93608] focus:ring-[#D93608]/15'
              }`}
            />
            {errors.title && (
              <p id="memory-title-error" className="text-xs text-red-600" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          {/* Visit Date */}
          <div className="space-y-1.5">
            <label htmlFor="memory-visit-date" className="block text-xs font-semibold uppercase tracking-[0.08em] text-stone-600">
              Visit Date <span className="text-red-600">*</span>
            </label>
            <input
              id="memory-visit-date"
              type="date"
              value={visitDate}
              onChange={(e) => {
                setVisitDate(e.target.value);
                if (errors.visitDate) setErrors((prev) => ({ ...prev, visitDate: '' }));
              }}
              aria-invalid={Boolean(errors.visitDate)}
              aria-describedby={errors.visitDate ? 'memory-visit-date-error' : undefined}
              className={`w-full h-11 px-3.5 rounded-xl border text-sm text-[#292521] bg-white focus:outline-none focus:ring-2 transition-all ${
                errors.visitDate
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-600/15'
                  : 'border-[#E9E3D9] hover:border-[#d6cdc0] focus:border-[#D93608] focus:ring-[#D93608]/15'
              }`}
            />
            {errors.visitDate && (
              <p id="memory-visit-date-error" className="text-xs text-red-600" role="alert">
                {errors.visitDate}
              </p>
            )}
          </div>

          {/* Travel Experience / Description */}
          <div className="space-y-1.5">
            <label htmlFor="memory-description" className="block text-xs font-semibold uppercase tracking-[0.08em] text-stone-600">
              Travel Experience / Description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="memory-description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
              }}
              placeholder="Write about what you saw, local food, or highlights from this visit..."
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'memory-description-error' : undefined}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#292521] bg-white focus:outline-none focus:ring-2 transition-all resize-y ${
                errors.description
                  ? 'border-red-400 focus:border-red-600 focus:ring-red-600/15'
                  : 'border-[#E9E3D9] hover:border-[#d6cdc0] focus:border-[#D93608] focus:ring-[#D93608]/15'
              }`}
            />
            {errors.description && (
              <p id="memory-description-error" className="text-xs text-red-600" role="alert">
                {errors.description}
              </p>
            )}
          </div>

          {/* Photo Upload & Previews */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="memory-photos" className="block text-xs font-semibold uppercase tracking-[0.08em] text-stone-600">
                Photos <span className="text-[11px] font-normal normal-case tracking-normal text-stone-500">(Optional, multiple supported)</span>
              </label>
              {totalPreviewCount > 0 && (
                <span className="text-xs font-medium text-stone-500">
                  {totalPreviewCount} {totalPreviewCount === 1 ? 'photo' : 'photos'} selected
                </span>
              )}
            </div>

            <label
              htmlFor="memory-photos"
              className="flex flex-col items-center justify-center border border-dashed border-[#d6cdc0] hover:border-[#D93608] bg-white rounded-xl p-4 text-center cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-[#D93608]"
            >
              <svg
                className="w-6 h-6 text-stone-400 mb-1.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.6}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
              <span className="text-xs sm:text-sm font-medium text-stone-700">
                Click to select photos
              </span>
              <span className="text-[11px] text-stone-400 mt-0.5">
                Stored locally in browser IndexedDB
              </span>
              <input
                id="memory-photos"
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>

            {errors.photos && (
              <p className="text-xs text-red-600" role="alert">
                {errors.photos}
              </p>
            )}

            {/* Existing + New Photo Previews */}
            {totalPreviewCount > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                {keptPhotoIds.map((photoId, idx) => (
                  <div
                    key={photoId}
                    className="relative bg-white border border-stone-200 rounded-xl overflow-hidden aspect-square group"
                  >
                    {existingPhotoUrls[photoId] ? (
                      <img
                        src={existingPhotoUrls[photoId]}
                        alt={`Saved memory photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-stone-400 bg-stone-50">
                        Saved photo
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveKeptPhoto(photoId)}
                      aria-label={`Remove saved photo ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-stone-900/75 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}

                {newPhotos.map((photo) => (
                  <div
                    key={photo.localId}
                    className="relative bg-white border border-stone-200 rounded-xl overflow-hidden aspect-square group"
                  >
                    <img
                      src={photo.previewUrl}
                      alt={photo.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveNewPhoto(photo.localId)}
                      aria-label={`Remove ${photo.name}`}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-stone-900/75 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {errors.submit && (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-red-700">
              {errors.submit}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-3 border-t border-[#E9E3D9]">
            <button
              type="button"
              onClick={handleSafeClose}
              disabled={isSaving}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:bg-[#F3EFE6] disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
            >
              {isSaving
                ? 'Saving...'
                : isEditMode
                  ? 'Save Changes'
                  : 'Save Memory'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddMemoryModal;
