import React from 'react';
import { Link } from 'react-router-dom';

const SectionHeading = ({
  eyebrow,
  title,
  description,
  actionLabel,
  actionTo,
  onActionClick,
  id,
  className = '',
}) => {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 ${className}`}>
      <div className="space-y-1 max-w-2xl">
        {eyebrow && (
          <span className="text-[#D93608] text-[11px] font-bold uppercase tracking-[0.16em] block">
            {eyebrow}
          </span>
        )}
        <h2
          id={id}
          className="font-serif font-bold text-2xl sm:text-3xl text-[#292521] tracking-tight"
        >
          {title}
        </h2>
        {description && (
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="self-start sm:self-auto text-xs sm:text-sm font-semibold text-[#D93608] hover:text-[#B52800] transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
        >
          {actionLabel} →
        </Link>
      )}

      {actionLabel && !actionTo && onActionClick && (
        <button
          type="button"
          onClick={onActionClick}
          className="self-start sm:self-auto text-xs sm:text-sm font-semibold text-[#D93608] hover:text-[#B52800] transition-colors rounded px-1 py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
        >
          {actionLabel} →
        </button>
      )}
    </div>
  );
};

export default SectionHeading;
