import React from 'react';
import { Link } from 'react-router-dom';

const PageHeader = ({
  eyebrow,
  title,
  description,
  backTo = '/',
  backLabel = 'Back to Map',
  onBack = null,
  rightLinks = [],
  badge = null,
  actions = null,
  children = null,
}) => {
  return (
    <>
      {(backTo || onBack || rightLinks.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-[#D93608] transition-colors group rounded-md px-1 py-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              <span
                className="mr-1.5 transform group-hover:-translate-x-0.5 transition-transform"
                aria-hidden="true"
              >
                ←
              </span>
              {backLabel}
            </button>
          ) : backTo ? (
            <Link
              to={backTo}
              className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-[#D93608] transition-colors group rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
            >
              <span
                className="mr-1.5 transform group-hover:-translate-x-0.5 transition-transform"
                aria-hidden="true"
              >
                ←
              </span>
              {backLabel}
            </Link>
          ) : (
            <span />
          )}

          {rightLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              {rightLinks.map((item, idx) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`font-medium transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                    idx === 0
                      ? 'text-[#D93608] hover:text-[#B52800]'
                      : 'text-stone-500 hover:text-[#D93608]'
                  }`}
                >
                  {item.label} →
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <section aria-label={title} className="mb-8 border-b border-[#E9E3D9] pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            {(eyebrow || badge) && (
              <div className="flex flex-wrap items-center gap-2">
                {eyebrow && (
                  <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em]">
                    {eyebrow}
                  </span>
                )}
                {badge}
              </div>
            )}
            <h1 className="text-3xl sm:text-4xl font-bold font-serif text-[#292521] tracking-tight leading-[1.12]">
              {title}
            </h1>
            {description && (
              <p className="text-stone-600 text-sm sm:text-base leading-relaxed">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
        {children}
      </section>
    </>
  );
};

export default PageHeader;
