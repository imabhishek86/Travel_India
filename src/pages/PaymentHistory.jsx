import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import {
  PAYMENT_HISTORY_STORAGE_KEY,
  PAYMENT_HISTORY_CHANGE_EVENT,
  getPaymentHistory,
  clearDemoPaymentHistory,
} from '../utils/paymentHistory';
import {
  BADGE_ACCENT_CLASS,
  BADGE_ERROR_CLASS,
  BADGE_SUCCESS_CLASS,
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  CARD_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_NARROW_CLASS,
} from '../styles/designTokens';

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
    <>
      <main className={CONTAINER_NARROW_CLASS}>
        <PageHeader
          eyebrow="Demo Billing Records"
          badge={<span className={BADGE_ACCENT_CLASS}>Demo Only</span>}
          title="Payment History"
          description="Inspect your TravelMap Plus demo checkout records and simulated receipts."
          rightLinks={[{ to: '/premium', label: 'TravelMap Plus' }]}
        />

        {/* Summary Metrics */}
        <section aria-label="Demo Payment Summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <StatCard
            label="Total Demo Payments"
            value={`₹${totalSuccessfulAmount}`}
            sublabel="Excludes failed attempts"
          />
          <StatCard
            label="Successful Transactions"
            value={successfulCount}
            sublabel="Simulated completions"
            accent
          />
          <StatCard
            label="Failed Transactions"
            value={failedCount}
            sublabel="Simulated failures"
          />
        </section>

        {/* Empty State or List */}
        {transactions.length === 0 ? (
          <EmptyState
            ariaLabel="Empty Payment History"
            icon={
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 14.25l6-6m4.5-3.493V21.75l-3.75-1.5-3.75 1.5-3.75-1.5-3.75 1.5V4.757c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0c1.1.128 1.907 1.077 1.907 2.185z"
                />
              </svg>
            }
            title="No payment history yet"
            description="Your demo TravelMap Plus transactions and receipts will appear here after checkout."
            primaryActionLabel="Explore TravelMap Plus"
            onPrimaryAction={() => navigate('/premium')}
          />
        ) : (
          <div className="space-y-6">
            {/* Filter & Sort Controls */}
            <div className={`${CARD_CLASS} flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 sm:p-4`}>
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
                      className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] ${
                        isActive
                          ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white shadow-2xs'
                          : 'bg-[#F8F6F1] text-[#292521] border border-[#E9E3D9] hover:border-[#D93608]/45'
                      }`}
                    >
                      {option.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto bg-[#F8F6F1] border border-[#E9E3D9] rounded-xl px-3 py-1.5">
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
                  className="bg-transparent text-xs sm:text-sm font-semibold text-[#292521] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] cursor-pointer pr-1"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </div>
            </div>

            {/* Filtered List */}
            {displayedTransactions.length === 0 ? (
              <EmptyState
                title="No matching demo transactions"
                description={`There are no ${statusFilter === 'success' ? 'successful' : 'failed'} demo transactions yet.`}
                primaryActionLabel="Show All Transactions"
                onPrimaryAction={() => setStatusFilter('all')}
              />
            ) : (
              <div className="space-y-4">
                {displayedTransactions.map((tx) => {
                  const isSuccess = tx.status === 'success';
                  return (
                    <article
                      key={tx.id}
                      onClick={() => setSelectedTransaction(tx)}
                      className={`${CARD_INTERACTIVE_CLASS} p-4 sm:p-5 cursor-pointer`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base sm:text-lg font-bold font-serif text-[#292521] tracking-tight">
                              {tx.product || 'TravelMap Plus'}
                            </h2>
                            <span className={BADGE_ACCENT_CLASS}>DEMO</span>
                            <span className={isSuccess ? BADGE_SUCCESS_CLASS : BADGE_ERROR_CLASS}>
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
                          <p className="text-xl font-bold font-serif text-[#292521]">
                            ₹{tx.amount ?? 99}
                          </p>
                          <p className="text-xs text-stone-500 mt-0.5">
                            {formatDateTime(tx.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#F3EFE6] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-stone-500 break-all">
                          Ref:{' '}
                          <span className="font-mono font-semibold text-[#292521]">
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
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#C92D00] bg-orange-50/90 hover:bg-orange-100 border border-orange-200/80 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
                        >
                          View Receipt →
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
              className="bg-[#F3EFE6] border border-dashed border-[#d6cdc0] rounded-2xl p-4 sm:p-5 mt-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Demo Testing Utility
                  </p>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                    Remove only <span className="font-mono text-[#292521]">travelMapPaymentHistory</span> without affecting your subscription or saved map locations.
                  </p>
                </div>

                {!showClearConfirm && (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className={`self-start sm:self-center shrink-0 ${BTN_SECONDARY_CLASS}`}
                  >
                    Clear Demo Payment History
                  </button>
                )}
              </div>

              {showClearConfirm && (
                <div className="mt-4 pt-3 border-t border-[#E9E3D9] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs sm:text-sm font-medium text-[#292521]">
                    Clear all demo transaction records? Only payment history will be deleted.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(false)}
                      className={BTN_SECONDARY_CLASS}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClearHistory}
                      className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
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
      <Modal
        isOpen={Boolean(selectedTransaction)}
        onClose={() => setSelectedTransaction(null)}
        ariaLabelledBy="transaction-details-title"
        maxWidthClass="max-w-md"
      >
        {selectedTransaction && (
          <>
            <div className="bg-[#FFF5F0] border-b border-[#F5CBBF] px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 rounded-t-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C92D00]">
                Demo Transaction Record
              </span>
              <button
                type="button"
                onClick={() => setSelectedTransaction(null)}
                className="text-stone-500 hover:text-[#292521] transition-colors p-1 rounded-lg focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:outline-none cursor-pointer"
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
                  className="text-xl font-bold font-serif text-[#292521] tracking-tight"
                >
                  Transaction Details
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                  Non-sensitive simulated checkout metadata.
                </p>
              </div>

              <div className={`${CARD_CLASS} p-4`}>
                <dl className="grid grid-cols-2 gap-y-3 text-sm">
                  <dt className="text-stone-500">Transaction ID</dt>
                  <dd className="text-[#292521] font-mono text-xs sm:text-sm font-semibold text-right break-all">
                    {selectedTransaction.id}
                  </dd>

                  <dt className="text-stone-500">Product</dt>
                  <dd className="text-[#292521] font-semibold text-right">
                    {selectedTransaction.product || 'TravelMap Plus'}
                  </dd>

                  <dt className="text-stone-500">Plan</dt>
                  <dd className="text-[#292521] font-medium text-right">
                    {selectedTransaction.plan || 'Monthly Subscription'}
                  </dd>

                  <dt className="text-stone-500">Amount</dt>
                  <dd className="text-[#292521] font-bold font-serif text-right">
                    ₹{selectedTransaction.amount ?? 99}
                  </dd>

                  <dt className="text-stone-500">Payment Method</dt>
                  <dd className="text-[#292521] font-medium text-right">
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

                  <dt className="text-stone-500 pt-2 border-t border-[#F3EFE6]">Date &amp; Time</dt>
                  <dd className="text-[#292521] font-medium text-right pt-2 border-t border-[#F3EFE6]">
                    {formatDateTime(selectedTransaction.createdAt)}
                  </dd>
                </dl>
              </div>

              <div className="bg-[#F3EFE6] border border-[#E9E3D9] rounded-xl px-4 py-3 text-xs text-stone-600 leading-relaxed">
                DEMO DISCLAIMER: This is a simulated frontend transaction record for demonstration only. No real money was charged, and no card, CVV, UPI, or bank credentials were stored.
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedTransaction(null)}
                  className={`w-full sm:w-auto ${BTN_PRIMARY_CLASS}`}
                >
                  Close
                </button>
              </div>
            </div>
          </>
        )}
      </Modal>
    </>
  );
};

export default PaymentHistory;
