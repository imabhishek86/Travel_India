import React from 'react';
import { CARD_CLASS } from '../../styles/designTokens';

const StatCard = ({
  label,
  value,
  sublabel = '',
  icon = null,
  accent = false,
  className = '',
}) => {
  return (
    <div className={`${CARD_CLASS} p-4 sm:p-5 ${className}`}>
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500 truncate">
            {label}
          </p>
          <p
            className={`text-2xl sm:text-3xl font-bold font-serif mt-1.5 tracking-tight ${
              accent ? 'text-[#D93608]' : 'text-[#292521]'
            }`}
          >
            {value}
          </p>
          {sublabel && (
            <p className="text-[11px] text-stone-500 mt-1 truncate">{sublabel}</p>
          )}
        </div>

        {icon && (
          <span
            className="w-9 h-9 rounded-xl bg-[#F8F6F1] border border-[#E9E3D9] text-[#D93608] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
      </div>
    </div>
  );
};

export default StatCard;
