import React from 'react';
import { CARD_CLASS } from '../../styles/designTokens';

const FilterBar = ({
  ariaLabel = 'Filter and sort',
  showingCount,
  totalCount,
  itemLabel = 'item',
  itemPluralLabel = 'items',
  hasActiveFilters = false,
  onClearFilters,
  children,
  className = '',
}) => {
  return (
    <section
      aria-label={ariaLabel}
      className={`${CARD_CLASS} p-4 sm:p-5 space-y-3 ${className}`}
    >
      {children}

      {typeof showingCount === 'number' && typeof totalCount === 'number' && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#F3EFE6] text-xs text-stone-500">
          <span>
            Showing <strong className="text-[#292521]">{showingCount}</strong> of{' '}
            <strong className="text-[#292521]">{totalCount}</strong>{' '}
            {totalCount === 1 ? itemLabel : itemPluralLabel}
          </span>

          {hasActiveFilters && onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="font-semibold text-[#D93608] hover:text-[#B52800] transition-colors cursor-pointer rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export default FilterBar;
