import React, { useState, useEffect, useRef } from 'react';
import { formatMemoryDate } from '../hooks/useMemoriesWithPhotos';

const MemoryDetailsModal = ({
  memory,
  photoUrls = {},
  onClose,
  onEdit,
  onDelete,
}) => {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [failedPhotoIds, setFailedPhotoIds] = useState({});
  const dialogRef = useRef(null);

  useEffect(() => {
    if (dialogRef.current) {
      dialogRef.current.focus();
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, isDeleting]);

  if (!memory) {
    return null;
  }

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await onDelete(memory);
    } catch (error) {
      setDeleteError(
        error?.message || 'Unable to delete cloud photos for this memory. Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="memory-details-modal-title"
      className="fixed inset-0 z-[1400] flex items-center justify-center p-3 sm:p-4 bg-[#292521]/55 backdrop-blur-xs overflow-y-auto"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-[0_24px_60px_-18px_rgba(41,37,33,0.35)] relative my-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E9E3D9] bg-white rounded-t-2xl flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#C92D00] bg-orange-50/90 border border-orange-200/80 px-2.5 py-0.5 rounded-full">
                <span aria-hidden="true">📍</span> {memory.locationName}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                  memory.source === 'cloud'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-stone-100 text-stone-600 border-stone-200'
                }`}
              >
                {memory.source === 'cloud' ? 'Cloud Synced' : 'Local Only'}
              </span>
            </div>
            <h2
              id="memory-details-modal-title"
              className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight break-words pt-1"
            >
              {memory.title}
            </h2>
            <p className="text-xs font-medium text-stone-500">
              Visited: <strong className="text-[#292521]">{formatMemoryDate(memory.visitDate)}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isDeleting) onClose();
            }}
            disabled={isDeleting}
            aria-label="Close memory details"
            className="text-stone-500 hover:text-[#292521] hover:bg-[#F3EFE6] disabled:opacity-50 transition-colors p-1.5 rounded-xl focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:outline-none cursor-pointer shrink-0"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Full Description */}
          <div className="bg-white border border-[#E9E3D9] rounded-xl p-4 sm:p-5 shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)]">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-400 mb-2">
              Travel Experience
            </h3>
            <p className="text-sm sm:text-base text-stone-700 leading-relaxed whitespace-pre-line">
              {memory.description || 'No description added.'}
            </p>
          </div>

          {/* All Associated Photos */}
          {photoIds.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-500">
                Photos ({photoIds.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {photoIds.map((photoId, idx) => (
                  <div
                    key={photoId}
                    className="bg-white border border-[#E9E3D9] rounded-xl overflow-hidden aspect-[16/10] shadow-2xs"
                  >
                    {photoUrls[photoId] && !failedPhotoIds[photoId] ? (
                      <img
                        src={photoUrls[photoId]}
                        alt={`${memory.title} photo ${idx + 1}`}
                        onError={() =>
                          setFailedPhotoIds((prev) => ({ ...prev, [photoId]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-stone-400 bg-[#F3EFE6]">
                        {photoUrls[photoId] ? 'Photo asset unavailable' : 'Photo unavailable in this browser'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Delete Confirmation */}
          {isConfirmingDelete && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs sm:text-sm font-medium text-red-900">
                  Delete this memory and its saved photos? Your travel location will remain intact.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setIsConfirmingDelete(false);
                    }}
                    disabled={isDeleting}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:bg-[#F8F6F1] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={isDeleting}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                  >
                    {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
              {deleteError && (
                <p role="alert" className="text-xs text-red-700 font-medium">
                  {deleteError}
                </p>
              )}
            </div>
          )}

          {/* Actions Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-[#E9E3D9]">
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsConfirmingDelete(false);
                  onEdit(memory);
                }}
                disabled={isDeleting}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-[#292521] bg-white border border-[#E9E3D9] hover:bg-[#F3EFE6] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
              >
                Edit Memory
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingDelete((prev) => !prev)}
                disabled={isDeleting}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                Delete Memory
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="w-full sm:w-auto px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemoryDetailsModal;
