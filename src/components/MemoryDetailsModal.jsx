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
    try {
      await onDelete(memory);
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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/50 backdrop-blur-xs overflow-y-auto"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-[#faf9f6] border border-stone-200 rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl relative my-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-stone-200 bg-white rounded-t-2xl flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-800 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full">
              <span aria-hidden="true">📍</span> {memory.locationName}
            </span>
            <h2
              id="memory-details-modal-title"
              className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight break-words pt-1"
            >
              {memory.title}
            </h2>
            <p className="text-xs font-medium text-stone-500">
              Visited: <strong className="text-stone-700">{formatMemoryDate(memory.visitDate)}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isDeleting) onClose();
            }}
            disabled={isDeleting}
            aria-label="Close memory details"
            className="text-stone-500 hover:text-stone-800 disabled:opacity-50 transition-colors p-1.5 rounded-lg focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:outline-none cursor-pointer shrink-0"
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
              {memory.description || 'No description added.'}
            </p>
          </div>

          {/* All Associated Photos */}
          {photoIds.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Photos ({photoIds.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {photoIds.map((photoId, idx) => (
                  <div
                    key={photoId}
                    className="bg-white border border-stone-200 rounded-xl overflow-hidden aspect-video"
                  >
                    {photoUrls[photoId] ? (
                      <img
                        src={photoUrls[photoId]}
                        alt={`${memory.title} photo ${idx + 1}`}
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
          {isConfirmingDelete && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs sm:text-sm font-medium text-red-900">
                Delete this memory and its saved photos? Your travel location will remain intact.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(false)}
                  disabled={isDeleting}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                >
                  {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}

          {/* Actions Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2 border-t border-stone-200">
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsConfirmingDelete(false);
                  onEdit(memory);
                }}
                disabled={isDeleting}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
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
              className="w-full sm:w-auto px-5 py-2 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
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
