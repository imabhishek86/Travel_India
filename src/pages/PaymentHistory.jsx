import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import {
  PAYMENT_HISTORY_STORAGE_KEY,
  PAYMENT_HISTORY_CHANGE_EVENT,
  getPaymentHistory,
  clearDemoPaymentHistory,
} from '../utils/paymentHistory';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'success', label: 'Successful' },
  { id: 'failed', label: 'Failed' },
];

const formatDateTime = (isoDate) => {
  if (!isoDate) return '—';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getTimestamp = (isoDate) => {
  if (!isoDate) return 0;
  const ts = Date.parse(isoDate);
  return Number.isNaN(ts) ? 0 : ts;
};

const PaymentHistory = () => {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState(() => getPaymentHistory());
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'success' | 'failed'
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const detailsDialogRef = useRef(null);

  useEffect(() => {
    const syncHistory = (event) => {
      if (
        !event ||
        event.type === PAYMENT_HISTORY_CHANGE_EVENT ||
        !event.key ||
        event.key === PAYMENT_HISTORY_STORAGE_KEY
      ) {
        setTransactions(getPaymentHistory());
      }
    };

    window.addEventListener('storage', syncHistory);
    window.addEventListener(PAYMENT_HISTORY_CHANGE_EVENT, syncHistory);
    return () => {
      window.removeEventListener('storage', syncHistory);
      window.removeEventListener(PAYMENT_HISTORY_CHANGE_EVENT, syncHistory);
    };
  }, []);

  useEffect(() => {
    if (!selectedTransaction) return undefined;

    if (detailsDialogRef.current) {
      detailsDialogRef.current.focus();
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedTransaction(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedTransaction]);

  const { totalSuccessfulAmount, successfulCount, failedCount } = useMemo(() => {
    let successTotal = 0;
    let successQty = 0;
    let failedQty = 0;

    transactions.forEach((tx) => {
      if (tx.status === 'success') {
        successQty += 1;
        const amt =
          typeof tx.amount === 'number' && Number.isFinite(tx.amount) && tx.amount >= 0
            ? tx.amount
            : 99;
        successTotal += amt;
      } else if (tx.status === 'failed') {
        failedQty += 1;
      }
    });

    return {
      totalSuccessfulAmount: successTotal,
      successfulCount: successQty,
      failedCount: failedQty,
    };
  }, [transactions]);

  const displayedTransactions = useMemo(() => {
    const filtered = transactions.filter((tx) => {
      if (statusFilter === 'all') return true;
      return tx.status === statusFilter;
    });

    return [...filtered].sort((a, b) => {
      const timeA = getTimestamp(a.createdAt);
      const timeB = getTimestamp(b.createdAt);
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });
  }, [transactions, statusFilter, sortOrder]);

  const handleConfirmClearHistory = () => {
    clearDemoPaymentHistory();
    setTransactions([]);
    setSelectedTransaction(null);
    setShowClearConfirm(false);
    setStatusFilter('all');
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#faf9f6]">
      <Header />

      <main className="flex-grow max-w-4xl mx-auto px-4 sm:px-6 py-8 md:py-12 w-full">
        {/* Top Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            to="/"
            className="inline-flex items-center text-sm font-medium text-stone-500 hover:text-orange-700 transition-colors group rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            <span className="mr-1.5 transform group-hover:-translate-x-1 transition-transform" aria-hidden="true">←</span>
            Back to Map
          </Link>

          <Link
            to="/premium"
            className="inline-flex items-center text-sm font-medium text-orange-700 hover:text-orange-800 transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
          >
            TravelMap Plus →
          </Link>
        </div>

        {/* Page Header */}
        <header className="mb-8 border-b border-stone-200 pb-6">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-orange-700 text-xs font-bold uppercase tracking-widest">
              Demo Billing Records
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-800 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
              DEMO ONLY
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold font-serif text-stone-800 tracking-tight leading-tight">
            Payment History
          </h1>
          <p className="text-stone-600 mt-2 text-sm sm:text-base">
            View your TravelMap Plus demo transactions.
          </p>
        </header>

        {/* Summary Metrics */}
        <section aria-label="Demo Payment Summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Total Successful Demo Payments
            </p>
            <p className="text-2xl sm:text-3xl font-bold font-serif text-stone-800 mt-1.5">
              ₹{totalSuccessfulAmount}
            </p>
            <p className="text-[11px] text-stone-400 mt-1">Excludes failed attempts</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Successful Transactions
            </p>
            <p className="text-2xl sm:text-3xl font-bold font-serif text-emerald-700 mt-1.5">
              {successfulCount}
            </p>
            <p className="text-[11px] text-stone-400 mt-1">Simulated completions</p>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Failed Transactions
            </p>
            <p className="text-2xl sm:text-3xl font-bold font-serif text-red-700 mt-1.5">
              {failedCount}
            </p>
            <p className="text-[11px] text-stone-400 mt-1">Simulated failures</p>
          </div>
        </section>

        {/* Empty State or List */}
        {transactions.length === 0 ? (
          <section
            aria-label="Empty Payment History"
            className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-12 text-center shadow-2xs"
          >
            <div className="w-14 h-14 rounded-full bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto mb-4">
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
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold font-serif text-stone-800 mb-2">
              No payment history yet.
            </h2>
            <p className="text-sm text-stone-600 max-w-sm mx-auto mb-6">
              Your demo transactions will appear here after checkout.
            </p>
            <button
              type="button"
              onClick={() => navigate('/premium')}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Explore TravelMap Plus
            </button>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Filter & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-stone-200 rounded-2xl p-3.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter transactions by status">
                {FILTER_OPTIONS.map((option) => {
                  const isActive = statusFilter === option.id;
                  const count =
                    option.id === 'all'
                      ? transactions.length
                      : option.id === 'success'
                        ? successfulCount
                        : failedCount;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setStatusFilter(option.id)}
                      aria-pressed={isActive}
                      className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                        isActive
                          ? 'bg-orange-700 text-white shadow-2xs'
                          : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                      }`}
                    >
                      {option.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto bg-[#faf9f6] border border-stone-200 rounded-lg px-3 py-1.5">
                <label
                  htmlFor="payment-history-sort"
                  className="text-xs font-semibold text-stone-500 uppercase tracking-wider cursor-pointer"
                >
                  Sort:
                </label>
                <select
                  id="payment-history-sort"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="bg-transparent text-xs sm:text-sm font-semibold text-stone-800 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 cursor-pointer pr-1"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
            </div>

            {/* Filtered List */}
            {displayedTransactions.length === 0 ? (
              <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center shadow-2xs space-y-3">
                <p className="text-base font-serif font-bold text-stone-800">
                  No matching demo transactions
                </p>
                <p className="text-xs sm:text-sm text-stone-500">
                  There are no {statusFilter === 'success' ? 'successful' : 'failed'} demo transactions yet.
                </p>
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-orange-700 bg-orange-50 border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer"
                >
                  Show All Transactions
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {displayedTransactions.map((tx) => {
                  const isSuccess = tx.status === 'success';
                  return (
                    <article
                      key={tx.id}
                      onClick={() => setSelectedTransaction(tx)}
                      className="bg-white border border-stone-200 hover:border-orange-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-md transition-all cursor-pointer"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base sm:text-lg font-bold font-serif text-stone-800 tracking-tight">
                              {tx.product || 'TravelMap Plus'}
                            </h2>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-orange-800 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
                              DEMO
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                                isSuccess
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-red-50 text-red-800 border-red-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isSuccess ? 'bg-emerald-600' : 'bg-red-600'
                                }`}
                                aria-hidden="true"
                              />
                              {isSuccess ? 'Success' : 'Failed'}
                            </span>
                          </div>

                          <p className="text-xs sm:text-sm text-stone-600">
                            {tx.plan || 'Monthly Subscription'} • {tx.paymentMethod || 'Demo Payment'}
                          </p>
                        </div>

                        <div className="sm:text-right shrink-0">
                          <p className="text-lg sm:text-xl font-bold font-serif text-stone-900">
                            ₹{tx.amount ?? 99}
                          </p>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {formatDateTime(tx.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-stone-500 break-all">
                          Ref:{' '}
                          <span className="font-mono font-semibold text-stone-700">
                            {tx.id}
                          </span>
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTransaction(tx);
                          }}
                          aria-label={`View details for transaction ${tx.id}`}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                        >
                          Details
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Separate Clear Demo Payment History Utility */}
            <section
              aria-label="Clear Demo Payment History"
              className="bg-stone-100/80 border border-dashed border-stone-300 rounded-2xl p-4 sm:p-5 mt-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Demo Testing Utility
                  </p>
                  <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                    Remove only <span className="font-mono text-stone-700">travelMapPaymentHistory</span> without affecting your subscription or saved map locations.
                  </p>
                </div>

                {!showClearConfirm && (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="self-start sm:self-center px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                  >
                    Clear Demo Payment History
                  </button>
                )}
              </div>

              {showClearConfirm && (
                <div className="mt-4 pt-3 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs sm:text-sm font-medium text-stone-700">
                    Clear all demo transaction records? Only payment history will be deleted.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(false)}
                      className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClearHistory}
                      className="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                    >
                      Confirm Clear
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Transaction Details Modal */}
      {selectedTransaction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="transaction-details-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-900/50 backdrop-blur-xs overflow-y-auto"
          onClick={() => setSelectedTransaction(null)}
        >
          <div
            ref={detailsDialogRef}
            tabIndex={-1}
            className="bg-[#faf9f6] border border-stone-200 rounded-2xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl relative my-auto focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-orange-50 border-b border-orange-200 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 rounded-t-2xl">
              <span className="text-xs sm:text-sm font-semibold text-orange-800">
                DEMO TRANSACTION RECORD
              </span>
              <button
                type="button"
                onClick={() => setSelectedTransaction(null)}
                className="text-stone-500 hover:text-stone-800 transition-colors p-1 rounded-lg focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:outline-none cursor-pointer"
                aria-label="Close transaction details"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              <div>
                <h2
                  id="transaction-details-title"
                  className="text-xl font-bold font-serif text-stone-800 tracking-tight"
                >
                  Transaction Details
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                  Non-sensitive simulated checkout metadata.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs">
                <dl className="grid grid-cols-2 gap-y-3 text-sm">
                  <dt className="text-stone-500">Transaction ID</dt>
                  <dd className="text-stone-800 font-mono text-xs sm:text-sm font-semibold text-right break-all">
                    {selectedTransaction.id}
                  </dd>

                  <dt className="text-stone-500">Product</dt>
                  <dd className="text-stone-800 font-semibold text-right">
                    {selectedTransaction.product || 'TravelMap Plus'}
                  </dd>

                  <dt className="text-stone-500">Plan</dt>
                  <dd className="text-stone-800 font-medium text-right">
                    {selectedTransaction.plan || 'Monthly Subscription'}
                  </dd>

                  <dt className="text-stone-500">Amount</dt>
                  <dd className="text-stone-900 font-bold font-serif text-right">
                    ₹{selectedTransaction.amount ?? 99}
                  </dd>

                  <dt className="text-stone-500">Payment Method</dt>
                  <dd className="text-stone-800 font-medium text-right">
                    {selectedTransaction.paymentMethod || 'Demo Payment'}
                  </dd>

                  <dt className="text-stone-500">Status</dt>
                  <dd
                    className={`font-semibold text-right ${
                      selectedTransaction.status === 'success' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {selectedTransaction.status === 'success' ? 'Success' : 'Failed'}
                  </dd>

                  <dt className="text-stone-500 pt-2 border-t border-stone-100">Date &amp; Time</dt>
                  <dd className="text-stone-800 font-medium text-right pt-2 border-t border-stone-100">
                    {formatDateTime(selectedTransaction.createdAt)}
                  </dd>
                </dl>
              </div>

              <div className="bg-stone-100 border border-stone-200 rounded-xl px-4 py-3 text-xs text-stone-600 leading-relaxed">
                DEMO DISCLAIMER: This is a simulated frontend transaction record for demonstration only. No real money was charged, and no card, CVV, UPI, or bank credentials were stored.
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedTransaction(null)}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default PaymentHistory;
