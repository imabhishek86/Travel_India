import React from 'react';

const StatusBanner = ({
  message,
  variant = 'success',
  actionLabel = '',
  onAction = null,
  onDismiss,
  className = '',
}) => {
  if (!message) return null;

  const isError = variant === 'error';
  const containerClasses = isError
    ? 'bg-red-50 border-red-200 text-red-900'
    : 'bg-emerald-50 border-emerald-200 text-emerald-900';
  const iconClasses = isError ? 'text-red-600' : 'text-emerald-600';
  const actionClasses = isError
    ? 'text-red-800 bg-white border border-red-200 hover:bg-red-100 focus-visible:ring-red-600'
    : 'text-emerald-800 bg-white border border-emerald-200 hover:bg-emerald-100 focus-visible:ring-emerald-600';
  const dismissClasses = isError
    ? 'text-red-700 hover:text-red-900 focus-visible:ring-red-600'
    : 'text-emerald-700 hover:text-emerald-900 focus-visible:ring-emerald-600';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`border rounded-2xl px-4 py-3 text-sm flex items-center justify-between gap-3 shadow-2xs ${containerClasses} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isError ? (
          <svg
            className={`w-5 h-5 shrink-0 ${iconClasses}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
        ) : (
          <svg
            className={`w-5 h-5 shrink-0 ${iconClasses}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
        <span className="truncate sm:whitespace-normal">{message}</span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {actionLabel && typeof onAction === 'function' && (
          <button
            type="button"
            onClick={onAction}
            className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${actionClasses}`}
          >
            {actionLabel}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className={`text-xs font-semibold px-1.5 py-0.5 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${dismissClasses}`}
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
};

export default StatusBanner;
