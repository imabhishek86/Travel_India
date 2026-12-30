import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { uploadApi } from '../services/api';
import { createImagePreviews, revokeImagePreviews } from '../utils/imagePreview';
import {
  createMemory,
  updateMemory,
  resolveLocationId,
  resolveMemoryStateName,
} from '../utils/memoryStorage';
import { createCloudMemory, updateCloudMemory } from '../utils/cloudMemoryStore';
import {
  MAX_IMAGES_PER_UPLOAD,
  MAX_PHOTOS_PER_MEMORY,
  MONGO_OBJECT_ID_PATTERN,
  validateImageFileSelection,
  isCloudPhotoId,
  deleteMemoryPhotosByIds,
  saveEditedMemoryWithPhotoCleanup,
} from '../utils/memoryPhotoManager';

const formatBytesLabel = (bytes) => {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
};

const AddMemoryModal = ({
  location,
  initialMemory = null,
  existingPhotoUrls = {},
  onClose,
  onMemorySaved,
}) => {
  const isEditMode = Boolean(initialMemory && initialMemory.id);
  const isCloudMemoryRecord = Boolean(
    isEditMode &&
      (initialMemory.source === 'cloud' ||
        MONGO_OBJECT_ID_PATTERN.test(String(initialMemory.id || '')))
  );
  const { user, isAuthenticated } = useAuth();

  const [title, setTitle] = useState(initialMemory?.title || '');
  const [description, setDescription] = useState(initialMemory?.description || '');
  const [visitDate, setVisitDate] = useState(initialMemory?.visitDate || '');
  const [keptPhotoIds, setKeptPhotoIds] = useState(
    Array.isArray(initialMemory?.photoIds) ? initialMemory.photoIds : []
  );
  const [keptCloudPhotos, setKeptCloudPhotos] = useState(
    Array.isArray(initialMemory?.photos) ? initialMemory.photos : []
  );
  const [newPhotos, setNewPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ loaded: 0, total: 0, percent: 0 });
  const [authPromptNeeded, setAuthPromptNeeded] = useState(false);

  const dialogPanelRef = useRef(null);
  const previewUrlsRef = useRef(new Set());
  const uploadAbortRef = useRef(null);
  const draftClientRequestIdRef = useRef('');
  const unsavedSessionUploadsRef = useRef([]);
  const committedOriginalPhotoIdsRef = useRef(
    Array.isArray(initialMemory?.photoIds) ? initialMemory.photoIds : []
  );

  const handleSafeClose = useCallback(() => {
    if (!isSaving) {
      const orphanedUploads = unsavedSessionUploadsRef.current;
      if (orphanedUploads.length > 0) {
        unsavedSessionUploadsRef.current = [];
        deleteMemoryPhotosByIds({
          photoIds: orphanedUploads.map((p) => p.id),
          cloudPhotos: orphanedUploads,
        }).catch(() => {});
      }
      onClose();
    }
  }, [isSaving, onClose]);

  useEffect(() => {
    if (dialogPanelRef.current) {
      dialogPanelRef.current.focus();
    }

    const activePreviewUrls = previewUrlsRef.current;
    return () => {
      if (uploadAbortRef.current) {
        uploadAbortRef.current.abort();
        uploadAbortRef.current = null;
      }
      revokeImagePreviews(Array.from(activePreviewUrls));
      activePreviewUrls.clear();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) {
        handleSafeClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleSafeClose, isSaving]);

  const handlePhotoChange = (event) => {
    const pickedFiles = Array.from(event.target.files || []);
    event.target.value = '';

    if (pickedFiles.length === 0) {
      return;
    }

    const validFiles = [];
    const validationErrors = [];

    for (const file of pickedFiles) {
      const errorMsg = validateImageFileSelection(file);
      if (errorMsg) {
        validationErrors.push(errorMsg);
      } else {
        validFiles.push(file);
      }
    }

    const remainingBatchSlots = Math.max(0, MAX_IMAGES_PER_UPLOAD - newPhotos.length);
    const remainingTotalSlots = Math.max(
      0,
      MAX_PHOTOS_PER_MEMORY - (keptPhotoIds.length + newPhotos.length)
    );
    const allowedSlots = Math.min(remainingBatchSlots, remainingTotalSlots);

    let acceptedFiles = validFiles;
    if (validFiles.length > allowedSlots) {
      acceptedFiles = validFiles.slice(0, allowedSlots);
      validationErrors.push(
        remainingBatchSlots < remainingTotalSlots
          ? `At most ${MAX_IMAGES_PER_UPLOAD} new photos can be uploaded per batch.`
          : `Memories support up to ${MAX_PHOTOS_PER_MEMORY} photos total.`
      );
    }

    if (acceptedFiles.length > 0) {
      const createdPreviews = createImagePreviews(acceptedFiles).map((preview, idx) => {
        previewUrlsRef.current.add(preview.previewUrl);
        return {
          localId: `new-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          file: preview.file,
          previewUrl: preview.previewUrl,
          name: preview.name || 'Selected photo',
          size: preview.size,
        };
      });
      setNewPhotos((prev) => [...prev, ...createdPreviews]);
    }

    setErrors((prev) => ({
      ...prev,
      photos: validationErrors.join(' '),
      submit: '',
    }));
  };

  const handleRemoveNewPhoto = (localId) => {
    if (isSaving) return;
    setNewPhotos((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target && target.previewUrl) {
        revokeImagePreviews(target);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const handleRemoveKeptPhoto = (photoId) => {
    if (isSaving) return;
    setKeptPhotoIds((prev) => prev.filter((id) => id !== photoId));
    setKeptCloudPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
  };

  const handleCancelUpload = () => {
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
    }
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

    if ((isCloudMemoryRecord || newPhotos.length > 0) && !isAuthenticated) {
      setAuthPromptNeeded(true);
      setErrors((prev) => ({
        ...prev,
        submit: isCloudMemoryRecord
          ? 'Please sign in to update this cloud memory.'
          : 'Please sign in to upload memory photos to your TravelMap India account.',
      }));
      return;
    }

    setIsSaving(true);
    setAuthPromptNeeded(false);
    setErrors((prev) => ({ ...prev, submit: '' }));

    let uploadedPhotos = [];

    try {
      if (newPhotos.length > 0) {
        const controller = new AbortController();
        uploadAbortRef.current = controller;
        setIsUploading(true);
        setUploadProgress({ loaded: 0, total: 0, percent: 0 });

        const optionalMemoryId = isCloudMemoryRecord ? initialMemory.id : undefined;

        const uploadResponse = await uploadApi.uploadImages(
          newPhotos.map((item) => item.file),
          {
            memoryId: optionalMemoryId,
            onProgress: (progress) => setUploadProgress(progress),
            signal: controller.signal,
          }
        );

        uploadedPhotos = Array.isArray(uploadResponse?.data) ? uploadResponse.data : [];
        if (uploadedPhotos.length !== newPhotos.length) {
          throw new Error('Incomplete photo metadata returned from the upload service.');
        }

        // Promote uploaded photos immediately so retry does not re-upload to Cloudinary
        unsavedSessionUploadsRef.current = [
          ...unsavedSessionUploadsRef.current,
          ...uploadedPhotos,
        ];
        newPhotos.forEach((item) => {
          if (item.previewUrl) {
            revokeImagePreviews(item);
            previewUrlsRef.current.delete(item.previewUrl);
          }
        });
        setNewPhotos([]);
        setKeptPhotoIds((prev) => [...prev, ...uploadedPhotos.map((photo) => photo.id)]);
        setKeptCloudPhotos((prev) => [...prev, ...uploadedPhotos]);

        setIsUploading(false);
        uploadAbortRef.current = null;
      }

      const uploadedPhotoIds = uploadedPhotos.map((photo) => photo.id);
      const finalPhotoIds = [...keptPhotoIds, ...uploadedPhotoIds];
      const finalCloudPhotos = [...keptCloudPhotos, ...uploadedPhotos];

      if (isEditMode) {
        const { updated, cleanupError } = await saveEditedMemoryWithPhotoCleanup({
          originalPhotoIds: committedOriginalPhotoIdsRef.current,
          nextPhotoIds: finalPhotoIds,
          cloudPhotos: Array.isArray(initialMemory.photos) ? initialMemory.photos : [],
          performUpdate: async () =>
            isCloudMemoryRecord
              ? updateCloudMemory(initialMemory.id, {
                  title: title.trim(),
                  description: description.trim(),
                  visitDate: visitDate.trim(),
                  photoIds: finalPhotoIds,
                })
              : updateMemory(initialMemory.id, {
                  title,
                  description,
                  visitDate,
                  photoIds: finalPhotoIds,
                  photos: finalCloudPhotos,
                }),
        });

        committedOriginalPhotoIdsRef.current = finalPhotoIds;
        unsavedSessionUploadsRef.current = [];

        if (cleanupError) {
          setErrors((prev) => ({
            ...prev,
            submit:
              cleanupError?.message ||
              'Your memory was saved, but one or more removed photos could not be deleted from storage right now.',
          }));
          setIsSaving(false);
          return;
        }

        if (onMemorySaved) {
          onMemorySaved(updated, 'edit');
        }
      } else if (isAuthenticated && user?.id) {
        if (!draftClientRequestIdRef.current) {
          const randomPart =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
          draftClientRequestIdRef.current = `req-${randomPart}`;
        }

        const locationId = resolveLocationId(location);
        if (!locationId) {
          throw new Error('Cannot save memory without a valid location.');
        }
        const locationName =
          location && typeof location.name === 'string' && location.name.trim()
            ? location.name.trim()
            : 'Selected Location';
        const stateName = resolveMemoryStateName({
          locationId,
          locationName,
          stateName: location?.stateName,
          lat: location?.lat,
          lng: location?.lng,
        });
        const latNum =
          location && location.lat !== null && location.lat !== undefined && location.lat !== ''
            ? Number(location.lat)
            : NaN;
        const lngNum =
          location && location.lng !== null && location.lng !== undefined && location.lng !== ''
            ? Number(location.lng)
            : NaN;

        const created = await createCloudMemory(user.id, {
          clientRequestId: draftClientRequestIdRef.current,
          locationId,
          locationName,
          stateName,
          ...(Number.isFinite(latNum) ? { lat: latNum } : {}),
          ...(Number.isFinite(lngNum) ? { lng: lngNum } : {}),
          title: title.trim(),
          description: description.trim(),
          visitDate: visitDate.trim(),
          photoIds: finalPhotoIds,
        });

        unsavedSessionUploadsRef.current = [];
        if (onMemorySaved) {
          onMemorySaved(created, 'add');
        }
      } else {
        const created = createMemory({
          location,
          title,
          description,
          visitDate,
          photoIds: finalPhotoIds,
          photos: finalCloudPhotos,
        });

        unsavedSessionUploadsRef.current = [];
        if (onMemorySaved) {
          onMemorySaved(created, 'add');
        }
      }
    } catch (error) {
      uploadAbortRef.current = null;
      setIsUploading(false);

      if (error && error.code === 'REQUEST_ABORTED') {
        setErrors((prev) => ({
          ...prev,
          submit: 'Photo upload was cancelled. Your draft and selected photos are still ready.',
        }));
      } else if (error && error.status === 401) {
        setAuthPromptNeeded(true);
        setErrors((prev) => ({
          ...prev,
          submit: error.message || 'Your session has expired. Please sign in again to upload photos.',
        }));
      } else {
        console.error('Failed to save memory:', error);
        setErrors((prev) => ({
          ...prev,
          submit: error?.message || 'Unable to save this memory right now. Please try again.',
        }));
      }

      setIsSaving(false);
    }
  };

  const totalPreviewCount = keptPhotoIds.length + newPhotos.length;
  const cloudPhotosById = new Map(keptCloudPhotos.map((photo) => [photo.id, photo]));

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
              disabled={isSaving}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
              }}
              placeholder="e.g., Sunset walk by the fort"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? 'memory-title-error' : undefined}
              className={`w-full h-11 px-3.5 rounded-xl border text-sm text-[#292521] bg-white focus:outline-none focus:ring-2 transition-all disabled:opacity-70 ${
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
              disabled={isSaving}
              onChange={(e) => {
                setVisitDate(e.target.value);
                if (errors.visitDate) setErrors((prev) => ({ ...prev, visitDate: '' }));
              }}
              aria-invalid={Boolean(errors.visitDate)}
              aria-describedby={errors.visitDate ? 'memory-visit-date-error' : undefined}
              className={`w-full h-11 px-3.5 rounded-xl border text-sm text-[#292521] bg-white focus:outline-none focus:ring-2 transition-all disabled:opacity-70 ${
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
              disabled={isSaving}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
              }}
              placeholder="Write about what you saw, local food, or highlights from this visit..."
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'memory-description-error' : undefined}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm text-[#292521] bg-white focus:outline-none focus:ring-2 transition-all resize-y disabled:opacity-70 ${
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
                Photos <span className="text-[11px] font-normal normal-case tracking-normal text-stone-500">(Optional, up to {MAX_IMAGES_PER_UPLOAD} per upload)</span>
              </label>
              {totalPreviewCount > 0 && (
                <span className="text-xs font-medium text-stone-500">
                  {totalPreviewCount} {totalPreviewCount === 1 ? 'photo' : 'photos'}
                </span>
              )}
            </div>

            {!isAuthenticated && (
              <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span>Sign in to upload new memory photos securely to Cloudinary.</span>
                <Link
                  to="/login"
                  className="font-semibold text-[#C92D00] hover:underline shrink-0"
                >
                  Sign in →
                </Link>
              </div>
            )}

            <label
              htmlFor="memory-photos"
              className={`flex flex-col items-center justify-center border border-dashed border-[#d6cdc0] bg-white rounded-xl p-4 text-center transition-colors focus-within:ring-2 focus-within:ring-[#D93608] ${
                isSaving ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#D93608] cursor-pointer'
              }`}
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
                JPEG, PNG, WebP or AVIF • Max 10 MB per image • Uploaded to Cloudinary
              </span>
              <input
                id="memory-photos"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                disabled={isSaving}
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
                {keptPhotoIds.map((photoId, idx) => {
                  const cloudMeta = cloudPhotosById.get(photoId);
                  const isCloud = isCloudPhotoId(photoId, keptCloudPhotos);
                  const imgSrc = existingPhotoUrls[photoId] || cloudMeta?.secureUrl || '';

                  return (
                    <div
                      key={photoId}
                      className="relative bg-white border border-stone-200 rounded-xl overflow-hidden aspect-square group"
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={`Saved memory photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-stone-400 bg-stone-50">
                          Saved photo
                        </div>
                      )}
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-900/70 text-white backdrop-blur-xs">
                        {isCloud ? 'Cloud' : 'Local'}
                      </span>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleRemoveKeptPhoto(photoId)}
                        aria-label={`Remove saved photo ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-stone-900/75 hover:bg-red-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}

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
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#D93608]/90 text-white">
                      {formatBytesLabel(photo.size)}
                    </span>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleRemoveNewPhoto(photo.localId)}
                      aria-label={`Remove ${photo.name}`}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-stone-900/75 hover:bg-red-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upload Progress & Cancellation Bar */}
          {isUploading && (
            <div className="bg-white border border-[#E9E3D9] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#292521]">
                <span>
                  Uploading {newPhotos.length} {newPhotos.length === 1 ? 'photo' : 'photos'} to Cloudinary...
                </span>
                <span className="font-semibold text-[#D93608] tabular-nums">
                  {uploadProgress.percent}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#F3EFE6] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E64A19] to-[#C92D00] transition-all duration-150"
                  style={{ width: `${Math.max(4, uploadProgress.percent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
                <span>
                  {uploadProgress.total > 0
                    ? `${formatBytesLabel(uploadProgress.loaded)} / ${formatBytesLabel(uploadProgress.total)}`
                    : 'Preparing upload...'}
                </span>
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                >
                  Cancel Upload
                </button>
              </div>
            </div>
          )}

          {errors.submit && (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-red-700 flex flex-wrap items-center justify-between gap-2">
              <span>{errors.submit}</span>
              {authPromptNeeded && (
                <Link
                  to="/login"
                  className="font-semibold text-[#C92D00] hover:underline shrink-0"
                >
                  Go to Login →
                </Link>
              )}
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
              {isUploading
                ? `Uploading (${uploadProgress.percent}%)...`
                : isSaving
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
