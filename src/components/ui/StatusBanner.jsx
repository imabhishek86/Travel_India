import React from 'react';

const StatusBanner = ({ message, onDismiss, className = '' }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-3 shadow-2xs ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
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
        <span className="truncate sm:whitespace-normal">{message}</span>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-1.5 py-0.5 rounded cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          ✕
        </button>
      )}
    </div>
  );
};

export default StatusBanner;
