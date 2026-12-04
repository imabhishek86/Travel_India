import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
    <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 text-center shadow-2xs">
      <div className="w-12 h-12 rounded-full bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto mb-4">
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

      <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full mb-2">
        TravelMap Plus Feature
      </span>

      <h3 className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight">
        {feature}
      </h3>

      <p className="text-sm text-stone-600 mt-2 max-w-md mx-auto leading-relaxed">
        {description}
      </p>

      <div className="mt-5">
        <button
          type="button"
          onClick={handleUpgradeClick}
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
        >
          Upgrade to Plus
        </button>
      </div>

      <p className="text-[11px] text-stone-400 mt-4 max-w-md mx-auto">
        Demo gating uses browser LocalStorage for display only. Real subscription verification requires a backend server.
      </p>
    </div>
  );
};

export default PremiumGate;
