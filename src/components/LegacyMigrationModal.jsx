import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  buildLegacyMigrationPreview,
  executeLegacyMigration,
} from '../utils/legacyMigration';
import { BTN_PRIMARY_CLASS, BTN_SECONDARY_CLASS } from '../styles/designTokens';

const LegacyMigrationModal = ({ onClose, onMigrationComplete }) => {
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id || '';

  const [preview, setPreview] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(true);
  const [previewError, setPreviewError] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const [isMigrating, setIsMigrating] = useState(false);
  const [progress, setProgress] = useState(null);
  const [report, setReport] = useState(null);
  const [runError, setRunError] = useState('');

  const [refreshTick, setRefreshTick] = useState(0);

  const dialogRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    let isCancelled = false;

    if (!isAuthenticated || !userId) {
      Promise.resolve().then(() => {
        if (isCancelled) return;
        setPreviewError('Sign in to preview and migrate local memories to MongoDB.');
        setIsLoadingPreview(false);
      });
      return () => {
        isCancelled = true;
      };
    }

    buildLegacyMigrationPreview({ userId })
      .then((nextPreview) => {
        if (isCancelled) return;
        setPreview(nextPreview);
        setPreviewError('');
      })
      .catch((error) => {
        if (isCancelled) return;
        setPreviewError(error?.message || 'Unable to inspect legacy memories right now.');
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingPreview(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [isAuthenticated, userId, refreshTick]);

  const loadPreview = useCallback(() => {
    setIsLoadingPreview(true);
    setPreviewError('');
    setRefreshTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (dialogRef.current) {
      dialogRef.current.focus();
    }

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isMigrating) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, isMigrating]);

  const runMigration = async (targetIds = null) => {
    if (isMigrating || !preview || !confirmed) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsMigrating(true);
    setRunError('');
    setReport(null);
    setProgress({
      currentIndex: 0,
      total: targetIds ? targetIds.length : preview.readyCount,
      currentTitle: 'Preparing migration...',
      migratedCount: 0,
      failedCount: 0,
      photosUploadedCount: 0,
    });

    try {
      const result = await executeLegacyMigration({
        userId,
        preview,
        targetIds,
        confirmed,
        signal: controller.signal,
        onProgress: setProgress,
      });

      setReport(result);
      await loadPreview();
      if (onMigrationComplete) {
        onMigrationComplete(result);
      }
    } catch (error) {
      setRunError(error?.message || 'Migration failed unexpectedly.');
    } finally {
      abortControllerRef.current = null;
      setIsMigrating(false);
    }
  };

  const handleStopMigration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const summaryCards = preview
    ? [
        { label: 'Total Legacy', value: preview.totalLegacyMemories, tone: 'text-[#292521]' },
        { label: 'Already in MongoDB', value: preview.alreadyMigratedCount, tone: 'text-emerald-700' },
        { label: 'Ready to Migrate', value: preview.readyCount, tone: 'text-[#D93608]' },
        { label: 'Photos to Upload', value: preview.photosRequiringUploadCount, tone: 'text-[#292521]' },
        { label: 'Potential Duplicates', value: preview.potentialDuplicatesCount, tone: 'text-amber-700' },
        { label: 'Invalid Records', value: preview.invalidRecordsCount, tone: 'text-red-700' },
      ]
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legacy-migration-modal-title"
      className="fixed inset-0 z-[1450] flex items-center justify-center p-3 sm:p-4 bg-[#292521]/55 backdrop-blur-xs overflow-y-auto"
      onClick={() => {
        if (!isMigrating) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-[0_24px_60px_-18px_rgba(41,37,33,0.35)] relative my-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E9E3D9] bg-white rounded-t-2xl flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#D93608] block">
              Safe Cloud Backup
            </span>
            <h2
              id="legacy-migration-modal-title"
              className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight"
            >
              Legacy Memory Migration
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isMigrating) onClose();
            }}
            disabled={isMigrating}
            aria-label="Close migration modal"
            className="text-stone-500 hover:text-[#292521] disabled:opacity-50 p-1.5 rounded-xl hover:bg-[#F3EFE6] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Safety Guarantee Notice */}
          <div className="bg-white border border-[#E9E3D9] rounded-xl p-3.5 text-xs sm:text-sm text-stone-600 leading-relaxed">
            This migration copies eligible browser memories (<code className="font-mono text-xs text-[#292521]">localStorage</code> &amp; <code className="font-mono text-xs text-[#292521]">IndexedDB</code>) into your authenticated MongoDB account and Cloudinary folder. Your local data and existing cloud records are <strong>never deleted or overwritten</strong>.
          </div>

          {isLoadingPreview ? (
            <div className="bg-white border border-[#E9E3D9] rounded-xl p-8 text-center text-sm text-stone-500">
              Analyzing browser memories, IndexedDB photos, and existing MongoDB records...
            </div>
          ) : previewError ? (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800 space-y-2">
              <p>{previewError}</p>
              <button
                type="button"
                onClick={loadPreview}
                className="text-xs font-semibold text-[#C92D00] hover:underline cursor-pointer"
              >
                Retry Inspection
              </button>
            </div>
          ) : (
            preview && (
              <>
                {/* Preview Counts */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {summaryCards.map((card) => (
                    <div
                      key={card.label}
                      className="bg-white border border-[#E9E3D9] rounded-xl p-3.5 shadow-2xs"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                        {card.label}
                      </span>
                      <span className={`text-2xl font-bold font-serif mt-1 block tabular-nums ${card.tone}`}>
                        {card.value}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Ready to Migrate List */}
                {preview.readyToMigrate.length > 0 && (
                  <div className="bg-white border border-[#E9E3D9] rounded-xl p-4 space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-stone-500">
                      Memories Ready to Migrate ({preview.readyToMigrate.length})
                    </h3>
                    <ul className="divide-y divide-[#F3EFE6] max-h-44 overflow-y-auto text-xs sm:text-sm">
                      {preview.readyToMigrate.map((item) => (
                        <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#292521] truncate">{item.memory.title}</p>
                            <p className="text-xs text-stone-500 truncate">
                              {item.memory.locationName} • {item.memory.visitDate}
                              {item.previousError ? ` • Previous error: ${item.previousError}` : ''}
                            </p>
                          </div>
                          <span className="text-xs font-medium text-stone-500 shrink-0">
                            {item.pendingLocalPhotoIds.length}{' '}
                            {item.pendingLocalPhotoIds.length === 1 ? 'photo' : 'photos'} to upload
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Potential Duplicates */}
                {preview.potentialDuplicates.length > 0 && (
                  <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-800">
                      Potential Duplicates Skipped ({preview.potentialDuplicates.length})
                    </h3>
                    <ul className="space-y-1.5 text-xs text-amber-900 max-h-36 overflow-y-auto">
                      {preview.potentialDuplicates.map((dup, idx) => (
                        <li key={`${dup.id}-${idx}`}>
                          <strong>{dup.title}</strong>: {dup.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Invalid Records */}
                {preview.invalidRecords.length > 0 && (
                  <div className="bg-red-50/80 border border-red-200 rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-red-800">
                      Invalid or Incomplete Records ({preview.invalidRecords.length})
                    </h3>
                    <ul className="space-y-1.5 text-xs text-red-900 max-h-36 overflow-y-auto">
                      {preview.invalidRecords.map((inv) => (
                        <li key={inv.id}>
                          <strong>{inv.title}</strong>: {inv.reasons.join(' ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Live Migration Progress */}
                {isMigrating && progress && (
                  <div className="bg-white border border-[#E9E3D9] rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#292521]">
                      <span className="truncate">
                        Migrating {progress.currentIndex} of {progress.total}: {progress.currentTitle}
                      </span>
                      <span className="text-[#D93608] shrink-0 tabular-nums">
                        {progress.total > 0
                          ? Math.round((progress.currentIndex / progress.total) * 100)
                          : 0}
                        %
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#F3EFE6] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#E64A19] to-[#C92D00] transition-all duration-200"
                        style={{
                          width: `${
                            progress.total > 0
                              ? Math.max(5, Math.round((progress.currentIndex / progress.total) * 100))
                              : 5
                          }%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Succeeded: {progress.migratedCount} • Photos uploaded: {progress.photosUploadedCount} • Failed: {progress.failedCount}
                    </p>
                  </div>
                )}

                {/* Migration Report */}
                {report && (
                  <div
                    role="status"
                    className={`border rounded-xl p-4 space-y-2.5 text-xs sm:text-sm ${
                      report.failedCount > 0 || report.aborted
                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    }`}
                  >
                    <p className="font-semibold">
                      Migration {report.aborted ? 'paused/stopped' : 'finished'}: {report.migratedCount} of{' '}
                      {report.totalAttempted} migrated • {report.photosUploadedCount} photos uploaded •{' '}
                      {report.failedCount} failed.
                    </p>
                    {report.failedItems.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <ul className="space-y-1 text-xs text-red-800">
                          {report.failedItems.map((failure) => (
                            <li key={failure.id}>
                              <strong>{failure.title}:</strong> {failure.error}
                            </li>
                          ))}
                        </ul>
                        <button
                          type="button"
                          disabled={isMigrating || !confirmed}
                          onClick={() => runMigration(report.failedItems.map((f) => f.id))}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#D93608] hover:bg-[#B52800] disabled:opacity-50 cursor-pointer"
                        >
                          Retry Failed ({report.failedItems.length})
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {runError && (
                  <div role="alert" className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800">
                    {runError}
                  </div>
                )}

                {/* Explicit Confirmation Checkbox */}
                {preview.readyCount > 0 && (
                  <label className="flex items-start gap-2.5 bg-white border border-[#E9E3D9] rounded-xl p-3.5 cursor-pointer text-xs sm:text-sm text-[#292521]">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      disabled={isMigrating}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-stone-300 text-[#D93608] focus:ring-[#D93608]"
                    />
                    <span>
                      I confirm migrating these <strong>{preview.readyCount}</strong> ready{' '}
                      {preview.readyCount === 1 ? 'memory' : 'memories'} to my MongoDB account. My
                      existing <code className="font-mono text-xs">localStorage</code> and IndexedDB
                      records will stay preserved.
                    </span>
                  </label>
                )}
              </>
            )
          )}

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-[#E9E3D9]">
            <button
              type="button"
              onClick={loadPreview}
              disabled={isLoadingPreview || isMigrating}
              className="text-xs font-semibold text-stone-600 hover:text-[#292521] disabled:opacity-50 cursor-pointer self-start sm:self-center"
            >
              Refresh Preview
            </button>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              {isMigrating ? (
                <button
                  type="button"
                  onClick={handleStopMigration}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 cursor-pointer"
                >
                  Stop Migration
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className={BTN_SECONDARY_CLASS}
                  >
                    Close
                  </button>
                  {preview && preview.readyCount > 0 && (
                    <button
                      type="button"
                      disabled={!confirmed || isLoadingPreview}
                      onClick={() => runMigration(null)}
                      className={BTN_PRIMARY_CLASS}
                    >
                      Start Migration ({preview.readyCount})
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LegacyMigrationModal;
