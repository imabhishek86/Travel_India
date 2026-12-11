import React, { useState, useEffect, useRef } from 'react';
import PageHeader from '../components/ui/PageHeader';
import DemoCheckoutModal from '../components/DemoCheckoutModal';
import PremiumGate from '../components/PremiumGate';
import AdvancedTravelStats from '../components/AdvancedTravelStats';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  BADGE_SUCCESS_CLASS,
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  CARD_CLASS,
  CONTAINER_WIDE_CLASS,
} from '../styles/designTokens';
import {
  PREMIUM_SUBSCRIPTION_STORAGE_KEY,
  SUBSCRIPTION_CHANGE_EVENT,
  getStoredSubscription,
  isSubscriptionActive,
  resetDemoSubscription,
} from '../utils/subscription';

const FREE_FEATURES = [
  'India travel map',
  'Location search',
  'Travel timeline',
  'Basic location journal',
  'Basic travel statistics',
];

const PLUS_FEATURES = [
  'Unlimited travel memories',
  'Advanced travel statistics',
  'Premium journal experience',
  'Photo gallery',
  'Custom travel themes',
  'More features coming soon',
];

const PLAN_COMPARISON_ROWS = [
  { label: 'Interactive India Atlas & Location Search', free: 'Included', plus: 'Included' },
  { label: 'Travel Timeline & My Travels Dashboard', free: 'Included', plus: 'Included' },
  { label: 'Personal Memories & Photo Storage', free: 'Standard', plus: 'Unlimited' },
  { label: 'Advanced State & Trip Span Statistics', free: 'Preview', plus: 'Unlocked' },
  { label: 'Editorial Journal Themes & Insights', free: '—', plus: 'Early Access' },
];

const ENTITLEMENT_FEATURES = [
  {
    id: 'advanced-stats',
    name: 'Advanced Travel Statistics',
    description: 'State-by-state coverage, trip span, and detailed travel breakdowns.',
    implemented: true,
  },
  {
    id: 'journal-themes',
    name: 'Premium Journal Themes',
    description: 'Curated editorial color palettes and typography presets for your journal.',
    implemented: false,
  },
  {
    id: 'extended-memories',
    name: 'Extended Memories',
    description: 'Rich multi-entry travel logs and detailed trip reflections per location.',
    implemented: false,
  },
  {
    id: 'photo-gallery',
    name: 'Premium Photo Gallery',
    description: 'Organize travel photographs alongside your mapped destinations.',
    implemented: false,
  },
  {
    id: 'travel-insights',
    name: 'Travel Insights',
    description: 'Personalized seasonal patterns and travel habit summaries.',
    implemented: false,
  },
];

const formatSubscriptionDate = (isoDate) => {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const Premium = () => {
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [storedSubscription, setStoredSubscription] = useState(() => getStoredSubscription());
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [selectedFeatureId, setSelectedFeatureId] = useState('advanced-stats');
  const featurePreviewRef = useRef(null);

  const isPremiumActive = isSubscriptionActive(storedSubscription);
  const activeSubscription = isPremiumActive ? storedSubscription : null;
  const hasStoredSubscription = Boolean(storedSubscription);
  const selectedFeature =
    ENTITLEMENT_FEATURES.find((item) => item.id === selectedFeatureId) || ENTITLEMENT_FEATURES[0];

  useEffect(() => {
    const syncSubscription = (event) => {
      if (
        !event ||
        event.type === SUBSCRIPTION_CHANGE_EVENT ||
        !event.key ||
        event.key === PREMIUM_SUBSCRIPTION_STORAGE_KEY
      ) {
        setStoredSubscription(getStoredSubscription());
      }
    };

    window.addEventListener('storage', syncSubscription);
    window.addEventListener(SUBSCRIPTION_CHANGE_EVENT, syncSubscription);
    return () => {
      window.removeEventListener('storage', syncSubscription);
      window.removeEventListener(SUBSCRIPTION_CHANGE_EVENT, syncSubscription);
    };
  }, []);

  const handleOpenCheckout = () => {
    const current = getStoredSubscription();
    if (!isSubscriptionActive(current)) {
      setStoredSubscription(current);
      setShowCheckoutModal(true);
    }
  };

  const handleFeatureCardClick = (feature) => {
    setSelectedFeatureId(feature.id);
    if (featurePreviewRef.current) {
      featurePreviewRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleSubscriptionActivated = (subscription) => {
    setStoredSubscription(subscription || getStoredSubscription());
    setShowResetConfirm(false);
  };

  const handleConfirmReset = () => {
    resetDemoSubscription();
    setStoredSubscription(null);
    setShowResetConfirm(false);
  };

  return (
    <>
      <main className={`${CONTAINER_WIDE_CLASS} max-w-5xl`}>
        <PageHeader
          eyebrow="Journal Membership"
          badge={<span className={BADGE_ACCENT_CLASS}>TravelMap Plus</span>}
          title="TravelMap Plus"
          description="Elevate your travel journal with advanced analytics, richer storytelling space, and curated editorial features."
          rightLinks={[{ to: '/payment-history', label: 'Payment History' }]}
        />

        {/* Current Plan Status Banner */}
        {isPremiumActive && activeSubscription ? (
          <section
            aria-label="Active Subscription Details"
            className={`max-w-4xl mx-auto mb-10 ${CARD_CLASS} border-emerald-300 p-5 sm:p-7 shadow-[0_14px_34px_-16px_rgba(16,185,129,0.2)]`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#F3EFE6]">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight">
                    TravelMap Plus Active
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600">
                    Demo Subscription – No real payment was charged.
                  </p>
                </div>
              </div>

              <span className={`${BADGE_SUCCESS_CLASS} self-start sm:self-center !px-3 !py-1`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                Active
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-5 text-sm">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">Plan</dt>
                <dd className="text-[#292521] font-semibold mt-0.5">TravelMap Plus</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">Status</dt>
                <dd className="text-emerald-700 font-semibold mt-0.5">Active</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">Amount</dt>
                <dd className="text-[#292521] font-semibold mt-0.5">₹{activeSubscription.amount ?? 99}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">Activation Date</dt>
                <dd className="text-[#292521] font-medium mt-0.5">
                  {formatSubscriptionDate(activeSubscription.activatedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">Expiry Date</dt>
                <dd className="text-[#292521] font-medium mt-0.5">
                  {formatSubscriptionDate(activeSubscription.expiresAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold">
                  Demo Transaction Reference
                </dt>
                <dd className="text-[#292521] font-mono text-xs sm:text-sm font-semibold mt-0.5 break-all">
                  {activeSubscription.transactionId || '—'}
                </dd>
              </div>
            </dl>
          </section>
        ) : (
          <section
            aria-label="Current Plan Status"
            className={`max-w-4xl mx-auto mb-10 ${CARD_CLASS} p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4`}
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-stone-500">
                Current Membership
              </span>
              <h2 className="text-xl font-bold font-serif text-[#292521] tracking-tight mt-0.5">
                Free Plan
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-xl">
                Core India map, search, timeline, and location details are included free. Upgrade to unlock TravelMap Plus features.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenCheckout}
              className={`w-full sm:w-auto shrink-0 ${BTN_PRIMARY_CLASS}`}
            >
              Upgrade to Plus
            </button>
          </section>
        )}

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch max-w-4xl mx-auto">
          {/* FREE PLAN */}
          <section
            aria-labelledby="plan-free-title"
            className={`${CARD_CLASS} p-6 sm:p-8 flex flex-col justify-between hover:border-[#d6cdc0] transition-all`}
          >
            <div>
              <div className="flex justify-between items-baseline mb-4">
                <h2
                  id="plan-free-title"
                  className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight"
                >
                  Free
                </h2>
                <span className={BADGE_NEUTRAL_CLASS}>Standard</span>
              </div>

              <div className="flex items-baseline gap-1.5 mb-2">
                <span className="text-4xl sm:text-5xl font-bold font-serif text-[#292521]">
                  ₹0
                </span>
                <span className="text-sm text-stone-500 font-medium">/ forever</span>
              </div>

              <p className="text-xs sm:text-sm text-stone-600 mb-6">
                Essential tools to document your personal journey across India.
              </p>

              <div className="border-t border-[#F3EFE6] pt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-4">
                  Included Features
                </h3>
                <ul className="space-y-3">
                  {FREE_FEATURES.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-stone-700">
                      <svg
                        className="w-5 h-5 text-stone-400 shrink-0 mt-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-8">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full py-3 px-4 rounded-xl font-medium text-sm text-stone-500 bg-[#F8F6F1] border border-[#E9E3D9] cursor-not-allowed select-none text-center"
              >
                {isPremiumActive ? 'Included in Plus' : 'Current Plan'}
              </button>
            </div>
          </section>

          {/* TRAVELMAP PLUS PLAN */}
          <section
            aria-labelledby="plan-plus-title"
            className="relative bg-white border-2 border-[#D93608] rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-[0_20px_50px_-24px_rgba(201,45,0,0.28)] transition-all"
          >
            {/* Most Popular Badge */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white text-xs font-bold tracking-wider uppercase px-4 py-1 rounded-full shadow-xs">
              Most Popular
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-4">
                <h2
                  id="plan-plus-title"
                  className="text-xl sm:text-2xl font-bold font-serif text-[#292521] tracking-tight"
                >
                  TravelMap Plus
                </h2>
                <span className={BADGE_ACCENT_CLASS}>Premium</span>
              </div>

              <div className="flex items-baseline gap-1.5 mb-2">
                <span className="text-4xl sm:text-5xl font-bold font-serif text-[#292521]">
                  ₹99
                </span>
                <span className="text-sm text-stone-500 font-medium">/ month</span>
              </div>

              <p className="text-xs sm:text-sm text-stone-600 mb-6">
                Preserve every journey beautifully with unlimited entries and themes.
              </p>

              <div className="border-t border-[#F3EFE6] pt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#D93608] mb-4">
                  Everything in Free, plus
                </h3>
                <ul className="space-y-3">
                  {PLUS_FEATURES.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-[#292521] font-medium">
                      <svg
                        className="w-5 h-5 text-[#D93608] shrink-0 mt-0.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-8">
              {isPremiumActive ? (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-emerald-800 bg-emerald-50 border border-emerald-300 cursor-not-allowed select-none text-center"
                >
                  Premium Active
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenCheckout}
                  className={`w-full ${BTN_PRIMARY_CLASS} !py-3`}
                  aria-label="Upgrade to Plus"
                >
                  Upgrade to Plus
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Free vs Plus Comparison Table */}
        <section
          aria-labelledby="plan-comparison-heading"
          className={`max-w-4xl mx-auto mt-10 ${CARD_CLASS} overflow-hidden`}
        >
          <div className="px-5 sm:px-6 py-4 border-b border-[#F3EFE6] bg-[#F8F6F1]/60">
            <h2
              id="plan-comparison-heading"
              className="text-lg font-bold font-serif text-[#292521] tracking-tight"
            >
              Free vs TravelMap Plus Comparison
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E9E3D9] text-[11px] uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-5 font-bold">Capability</th>
                  <th className="py-3 px-4 font-bold text-center">Free</th>
                  <th className="py-3 px-4 font-bold text-center text-[#C92D00]">TravelMap Plus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EFE6]">
                {PLAN_COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-[#F8F6F1]/60 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-[#292521]">{row.label}</td>
                    <td className="py-3.5 px-4 text-center text-stone-600">{row.free}</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-[#C92D00]">{row.plus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Unlock Your Travel Experience – Premium Feature Cards */}
        <section
          aria-labelledby="unlock-experience-title"
          className="max-w-4xl mx-auto mt-12 md:mt-16 space-y-6"
        >
          <div className="text-center max-w-xl mx-auto">
            <span className="text-[#D93608] text-xs font-bold uppercase tracking-[0.16em] block mb-1.5">
              Feature Access
            </span>
            <h2
              id="unlock-experience-title"
              className="text-2xl sm:text-3xl font-bold font-serif text-[#292521] tracking-tight"
            >
              Unlock Your Travel Experience
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-2">
              {isPremiumActive
                ? 'Your demo TravelMap Plus subscription is active. Explore unlocked tools or preview planned features.'
                : 'Select any TravelMap Plus feature below to preview access status or upgrade.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ENTITLEMENT_FEATURES.map((feature) => {
              const isSelected = selectedFeatureId === feature.id;
              return (
                <button
                  key={feature.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleFeatureCardClick(feature)}
                  className={`text-left bg-white rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                    isSelected
                      ? 'border-[#D93608] ring-2 ring-[#D93608]/15 shadow-sm'
                      : 'border-[#E9E3D9] hover:border-[#d6cdc0] shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {isPremiumActive ? (
                        <span className={BADGE_SUCCESS_CLASS}>
                          <svg
                            className="w-3.5 h-3.5 text-emerald-600"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
                            />
                          </svg>
                          Unlocked
                        </span>
                      ) : (
                        <span className={BADGE_NEUTRAL_CLASS}>
                          <svg
                            className="w-3.5 h-3.5 text-stone-500"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M16.5 10.5V7.875a4.5 4.5 0 10-9 0V10.5m-1.5 0h12a1.5 1.5 0 011.5 1.5v6a1.5 1.5 0 01-1.5 1.5h-12a1.5 1.5 0 01-1.5-1.5v-6a1.5 1.5 0 011.5-1.5z"
                            />
                          </svg>
                          Locked
                        </span>
                      )}

                      {!feature.implemented && (
                        <span className={BADGE_ACCENT_CLASS}>Coming Soon</span>
                      )}
                    </div>

                    <h3 className="text-base font-bold font-serif text-[#292521] tracking-tight">
                      {feature.name}
                    </h3>

                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <span className="text-xs font-semibold text-[#D93608]">
                    {feature.implemented
                      ? isPremiumActive
                        ? 'Open feature →'
                        : 'Upgrade to unlock →'
                      : 'View status →'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Feature Panel / Gate Preview */}
          <div ref={featurePreviewRef}>
            {selectedFeature.implemented ? (
              <PremiumGate
                feature={selectedFeature.name}
                description={selectedFeature.description}
                onUpgrade={handleOpenCheckout}
              >
                <AdvancedTravelStats />
              </PremiumGate>
            ) : (
              <div className={`${CARD_CLASS} p-6 sm:p-8 text-center space-y-3`}>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className={BADGE_ACCENT_CLASS}>Coming Soon</span>
                  {!isPremiumActive && (
                    <span className={BADGE_NEUTRAL_CLASS}>Requires TravelMap Plus</span>
                  )}
                </div>

                <h3 className="text-lg sm:text-xl font-bold font-serif text-[#292521] tracking-tight">
                  {selectedFeature.name}
                </h3>

                <p className="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
                  {selectedFeature.description} This feature is planned for a future update and is not implemented yet.
                </p>

                {!isPremiumActive && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleOpenCheckout}
                      className={`w-full sm:w-auto ${BTN_PRIMARY_CLASS}`}
                    >
                      Upgrade to Plus
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Demo Subscription Reset Utility */}
        {hasStoredSubscription && (
          <section
            aria-label="Demo Testing Utility"
            className="max-w-4xl mx-auto mt-8 bg-[#F3EFE6] border border-dashed border-[#d6cdc0] rounded-2xl p-4 sm:p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Demo Testing Utility
                </p>
                <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                  Clear only the simulated <span className="font-mono text-[#292521]">travelMapPremiumSubscription</span> entry without affecting saved locations.
                </p>
              </div>

              {!showResetConfirm && (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className={`self-start sm:self-center shrink-0 ${BTN_SECONDARY_CLASS}`}
                >
                  Reset Demo Subscription
                </button>
              )}
            </div>

            {showResetConfirm && (
              <div className="mt-4 pt-3 border-t border-[#E9E3D9] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs sm:text-sm font-medium text-[#292521]">
                  Reset the demo subscription and return to the Free plan?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className={BTN_SECONDARY_CLASS}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Travel Note & Demo Access Limitation */}
        <div className="mt-10 text-center text-xs text-stone-500 max-w-lg mx-auto space-y-2">
          <p>
            Crafted for travelers who want to cherish every mile, monument, and memory across India.
          </p>
          <p className="text-[11px] text-stone-400">
            Frontend demonstration only: LocalStorage subscription status can be edited in browser developer tools. Production entitlement checks must be enforced on a backend server.
          </p>
        </div>
      </main>

      {/* Demo Checkout Modal */}
      {showCheckoutModal && (
        <DemoCheckoutModal
          onClose={() => setShowCheckoutModal(false)}
          onSubscriptionActivated={handleSubscriptionActivated}
        />
      )}
    </>
  );
};

export default Premium;
