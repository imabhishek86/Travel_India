import React from 'react';
import { CARD_CLASS } from '../../styles/designTokens';
import { PrimaryButton, SecondaryButton } from './Buttons';

const EmptyState = ({
  icon = null,
  title,
  description,
  primaryActionLabel,
  onPrimaryAction,
  primaryActionTo,
  secondaryActionLabel,
  onSecondaryAction,
  secondaryActionTo,
  ariaLabel,
  className = '',
}) => {
  return (
    <section
      aria-label={ariaLabel || title}
      className={`${CARD_CLASS} p-8 sm:p-14 text-center ${className}`}
    >
      {icon && (
        <div className="w-14 h-14 rounded-full bg-[#F8F6F1] border border-[#E9E3D9] text-[#D93608] flex items-center justify-center mx-auto mb-5 text-2xl">
          <span aria-hidden="true">{icon}</span>
        </div>
      )}

      <h2 className="text-xl sm:text-2xl font-bold font-serif text-[#292521] mb-2 tracking-tight">
        {title}
      </h2>

      {description && (
        <p className="text-sm text-stone-600 max-w-md mx-auto mb-6 leading-relaxed">
          {description}
        </p>
      )}

      {(primaryActionLabel || secondaryActionLabel) && (
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {primaryActionLabel && (
            <PrimaryButton
              to={primaryActionTo}
              onClick={onPrimaryAction}
              className="w-full sm:w-auto"
            >
              {primaryActionLabel}
            </PrimaryButton>
          )}
          {secondaryActionLabel && (
            <SecondaryButton
              to={secondaryActionTo}
              onClick={onSecondaryAction}
              className="w-full sm:w-auto"
            >
              {secondaryActionLabel}
            </SecondaryButton>
          )}
        </div>
      )}
    </section>
  );
};

export default EmptyState;
