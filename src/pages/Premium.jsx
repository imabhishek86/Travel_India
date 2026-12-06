import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import DemoCheckoutModal from '../components/DemoCheckoutModal';
import PremiumGate from '../components/PremiumGate';
import AdvancedTravelStats from '../components/AdvancedTravelStats';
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
    <div className="flex flex-col min-h-screen bg-[#faf9f6]">
      <Header />

      <main className="flex-grow max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-14 w-full">
        {/* Navigation Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-orange-700 transition-colors group rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            <span className="mr-1.5 transform group-hover:-translate-x-1 transition-transform" aria-hidden="true">←</span>
            Back to Map
          </Link>

          <Link
            to="/payment-history"
            className="inline-flex items-center text-sm font-medium text-orange-700 hover:text-orange-800 transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            Payment History →
          </Link>
        </div>

        {/* Page Header */}
        <header className="text-center max-w-2xl mx-auto mb-10 md:mb-14">
          <span className="text-orange-700 text-xs font-bold uppercase tracking-widest block mb-2">
            Journal Membership
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-serif text-stone-800 tracking-tight leading-tight">
            TravelMap Plus
          </h1>
          <p className="text-stone-600 mt-3 text-base sm:text-lg leading-relaxed">
            Unlock more ways to preserve and explore your travel memories.
          </p>
        </header>

        {/* Current Plan Status Banner */}
        {isPremiumActive && activeSubscription ? (
          <section
            aria-label="Active Subscription Details"
            className="max-w-4xl mx-auto mb-8 bg-white border border-emerald-300 rounded-2xl p-5 sm:p-6 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-stone-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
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
                  <h2 className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight">
                    TravelMap Plus Active
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-500">
                    Demo Subscription – No real payment was charged.
                  </p>
                </div>
              </div>

              <span className="self-start sm:self-center inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200">
                Active
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wider text-stone-400 font-semibold">Plan</dt>
                <dd className="text-stone-800 font-semibold mt-0.5">TravelMap Plus</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-stone-400 font-semibold">Status</dt>
                <dd className="text-emerald-700 font-semibold mt-0.5">Active</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-stone-400 font-semibold">Amount</dt>
                <dd className="text-stone-800 font-semibold mt-0.5">₹{activeSubscription.amount ?? 99}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-stone-400 font-semibold">Activation Date</dt>
                <dd className="text-stone-800 font-medium mt-0.5">
                  {formatSubscriptionDate(activeSubscription.activatedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-stone-400 font-semibold">Expiry Date</dt>
                <dd className="text-stone-800 font-medium mt-0.5">
                  {formatSubscriptionDate(activeSubscription.expiresAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-stone-400 font-semibold">
                  Demo Transaction Reference
                </dt>
                <dd className="text-stone-800 font-mono text-xs sm:text-sm font-semibold mt-0.5 break-all">
                  {activeSubscription.transactionId || '—'}
                </dd>
              </div>
            </dl>
          </section>
        ) : (
          <section
            aria-label="Current Plan Status"
            className="max-w-4xl mx-auto mb-8 bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                Current Membership
              </span>
              <h2 className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight mt-0.5">
                Free Plan
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                Core India map, search, timeline, and location details are included free. Upgrade to unlock TravelMap Plus features.
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenCheckout}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 transition-colors shadow-xs cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Upgrade to Plus
            </button>
          </section>
        )}

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-8 items-stretch max-w-4xl mx-auto">
          {/* FREE PLAN */}
          <section
            aria-labelledby="plan-free-title"
            className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-2xs hover:border-stone-300 transition-all"
          >
            <div>
              <div className="flex justify-between items-baseline mb-4">
                <h2
                  id="plan-free-title"
                  className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight"
                >
                  Free
                </h2>
                <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                  Standard
                </span>
              </div>

              <div className="flex items-baseline gap-1 mb-2">
                <span className="text-4xl sm:text-5xl font-bold font-serif text-stone-800">
                  ₹0
                </span>
                <span className="text-sm text-stone-500 font-medium">/ forever</span>
              </div>

              <p className="text-xs sm:text-sm text-stone-500 mb-6">
                Essential tools to document your personal journey across India.
              </p>

              <div className="border-t border-stone-100 pt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-4">
                  Included Features
                </h3>
                <ul className="space-y-3">
                  {FREE_FEATURES.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-stone-700">
                      <svg
                        className="w-5 h-5 text-stone-500 shrink-0 mt-0.5"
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
                className="w-full py-3 px-4 rounded-xl font-medium text-sm text-stone-400 bg-stone-100 border border-stone-200 cursor-not-allowed select-none text-center"
              >
                {isPremiumActive ? 'Included in Plus' : 'Current Plan'}
              </button>
            </div>
          </section>

          {/* TRAVELMAP PLUS PLAN */}
          <section
            aria-labelledby="plan-plus-title"
            className="relative bg-white border-2 border-orange-600 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-md hover:shadow-lg transition-all"
          >
            {/* Most Popular Badge */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-orange-700 text-white text-xs font-bold tracking-wider uppercase px-3 py-1 rounded-full shadow-xs">
              Most Popular
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-4">
                <h2
                  id="plan-plus-title"
                  className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight"
                >
                  TravelMap Plus
                </h2>
                <span className="text-xs font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200 uppercase tracking-wider">
                  Premium
                </span>
              </div>

              <div className="flex items-baseline gap-1 mb-2">
                <span className="text-4xl sm:text-5xl font-bold font-serif text-stone-800">
                  ₹99
                </span>
                <span className="text-sm text-stone-600 font-medium">/ month</span>
              </div>

              <p className="text-xs sm:text-sm text-stone-500 mb-6">
                Preserve every journey beautifully with unlimited entries and themes.
              </p>

              <div className="border-t border-stone-100 pt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-orange-800 mb-4">
                  Everything in Free, plus
                </h3>
                <ul className="space-y-3">
                  {PLUS_FEATURES.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-stone-800 font-medium">
                      <svg
                        className="w-5 h-5 text-orange-600 shrink-0 mt-0.5"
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
                  className="w-full py-3 px-4 rounded-xl font-semibold text-sm text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 transition-all shadow-sm hover:shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
                  aria-label="Upgrade to Plus"
                >
                  Upgrade to Plus
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Unlock Your Travel Experience – Premium Feature Cards */}
        <section
          aria-labelledby="unlock-experience-title"
          className="max-w-4xl mx-auto mt-12 md:mt-16 space-y-6"
        >
          <div className="text-center max-w-xl mx-auto">
            <span className="text-orange-700 text-xs font-bold uppercase tracking-widest block mb-1.5">
              Feature Access
            </span>
            <h2
              id="unlock-experience-title"
              className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 tracking-tight"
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
                  className={`text-left bg-white rounded-2xl p-5 border transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                    isSelected
                      ? 'border-orange-600 ring-1 ring-orange-600 shadow-sm'
                      : 'border-stone-200 hover:border-stone-300 shadow-2xs'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {/* Lock / Unlock Indicator */}
                      {isPremiumActive ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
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
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-600 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-full">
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
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-800 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
                          Coming Soon
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold font-serif text-stone-800 tracking-tight">
                      {feature.name}
                    </h3>

                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>

                  <span className="text-xs font-semibold text-orange-700">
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
              <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 text-center shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-orange-800 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full">
                    Coming Soon
                  </span>
                  {!isPremiumActive && (
                    <span className="inline-block text-[11px] font-semibold text-stone-600 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-full">
                      Requires TravelMap Plus
                    </span>
                  )}
                </div>

                <h3 className="text-lg sm:text-xl font-bold font-serif text-stone-800 tracking-tight">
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
                      className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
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
            className="max-w-4xl mx-auto mt-8 bg-stone-100/80 border border-dashed border-stone-300 rounded-2xl p-4 sm:p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Demo Testing Utility
                </p>
                <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                  Clear only the simulated <span className="font-mono text-stone-700">travelMapPremiumSubscription</span> entry without affecting saved locations.
                </p>
              </div>

              {!showResetConfirm && (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="self-start sm:self-center px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                >
                  Reset Demo Subscription
                </button>
              )}
            </div>

            {showResetConfirm && (
              <div className="mt-4 pt-3 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs sm:text-sm font-medium text-stone-700">
                  Reset the demo subscription and return to the Free plan?
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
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

      <Footer />
    </div>
  );
};

export default Premium;
