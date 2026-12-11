import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BADGE_ACCENT_CLASS,
  BTN_PRIMARY_CLASS,
  CARD_CLASS,
} from '../styles/designTokens';
import {
  PREMIUM_SUBSCRIPTION_STORAGE_KEY,
  SUBSCRIPTION_CHANGE_EVENT,
  hasPremiumAccess,
} from '../utils/subscription';

const PremiumGate = ({
  feature = 'Premium Feature',
  description = 'Unlock this feature with TravelMap Plus.',
  onUpgrade,
  children,
}) => {
  const navigate = useNavigate();
  const [hasAccess, setHasAccess] = useState(() => hasPremiumAccess());

  useEffect(() => {
    const refreshAccess = (event) => {
      if (
        !event ||
        event.type === SUBSCRIPTION_CHANGE_EVENT ||
        !event.key ||
        event.key === PREMIUM_SUBSCRIPTION_STORAGE_KEY
      ) {
        setHasAccess(hasPremiumAccess());
      }
    };

    window.addEventListener('storage', refreshAccess);
    window.addEventListener(SUBSCRIPTION_CHANGE_EVENT, refreshAccess);

    return () => {
      window.removeEventListener('storage', refreshAccess);
      window.removeEventListener(SUBSCRIPTION_CHANGE_EVENT, refreshAccess);
    };
  }, []);

  if (hasAccess) {
    return <>{children}</>;
  }

  const handleUpgradeClick = () => {
    if (onUpgrade) {
      onUpgrade();
    } else {
      navigate('/premium');
    }
  };

  return (
    <div className={`${CARD_CLASS} p-6 sm:p-8 text-center`}>
      <div className="w-12 h-12 rounded-full bg-[#FFF5F0] border border-[#F5CBBF] text-[#D93608] flex items-center justify-center mx-auto mb-4">
        <svg
          className="w-6 h-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.5 10.5V7.875a4.5 4.5 0 10-9 0V10.5m-1.5 0h12a1.5 1.5 0 011.5 1.5v6a1.5 1.5 0 01-1.5 1.5h-12a1.5 1.5 0 01-1.5-1.5v-6a1.5 1.5 0 011.5-1.5z"
          />
        </svg>
      </div>

      <span className={`${BADGE_ACCENT_CLASS} mb-2`}>
        TravelMap Plus Feature
      </span>

      <h3 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight">
        {feature}
      </h3>

      <p className="text-sm text-[#6B6158] mt-2 max-w-md mx-auto leading-relaxed">
        {description}
      </p>

      <div className="mt-5">
        <button
          type="button"
          onClick={handleUpgradeClick}
          className={`w-full sm:w-auto ${BTN_PRIMARY_CLASS}`}
        >
          Upgrade to Plus
        </button>
      </div>

      <p className="text-[11px] text-[#8E8378] mt-4 max-w-md mx-auto">
        Demo gating uses browser LocalStorage for display only. Real subscription verification requires a backend server.
      </p>
    </div>
  );
};

export default PremiumGate;
