import React, { useState, useEffect, useRef } from 'react';
import {
  generateDemoTransactionId,
  activateDemoSubscription,
} from '../utils/subscription';
import { recordDemoTransaction } from '../utils/paymentHistory';

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI', description: 'Demo UPI ID' },
  { id: 'card', label: 'Debit / Credit Card', description: 'Demo Card' },
  { id: 'netbanking', label: 'Net Banking', description: 'Demo Bank' },
];

const DEMO_BANKS = [
  'SBI',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
];

const DEMO_OUTCOMES = [
  { id: 'success', label: 'Simulate Success' },
  { id: 'failure', label: 'Simulate Failure' },
];

const DemoCheckoutModal = ({ onClose, onSubscriptionActivated }) => {
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [upiId, setUpiId] = useState('');
  const [cardDetails, setCardDetails] = useState({
    holderName: '',
    cardNumber: '',
    expiry: '',
    cvv: '',
  });
  const [selectedBank, setSelectedBank] = useState('');
  const [errors, setErrors] = useState({});
  const [demoOutcome, setDemoOutcome] = useState('success');
  const [paymentStep, setPaymentStep] = useState('form'); // 'form' | 'processing' | 'success' | 'failure'
  const [demoReferenceId, setDemoReferenceId] = useState('');
  const processingTimerRef = useRef(null);
  const dialogPanelRef = useRef(null);

  const selectedMethodLabel =
    PAYMENT_METHODS.find((method) => method.id === selectedMethod)?.label || selectedMethod;

  const clearProcessingTimer = () => {
    if (processingTimerRef.current) {
      clearTimeout(processingTimerRef.current);
      processingTimerRef.current = null;
    }
  };

  const clearSensitiveInputs = () => {
    setUpiId('');
    setCardDetails({
      holderName: '',
      cardNumber: '',
      expiry: '',
      cvv: '',
    });
    setSelectedBank('');
  };

  useEffect(() => {
    if (dialogPanelRef.current) {
      dialogPanelRef.current.focus();
    }
    return () => {
      clearProcessingTimer();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && paymentStep !== 'processing') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, paymentStep]);

  const handleMethodChange = (methodId) => {
    setSelectedMethod(methodId);
    setErrors({});
  };

  const handleCardFieldChange = (field, value) => {
    setCardDetails((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validateCheckout = () => {
    const nextErrors = {};

    if (selectedMethod === 'upi') {
      const trimmedUpi = upiId.trim();
      if (!trimmedUpi) {
        nextErrors.upiId = 'Please enter a demo UPI ID (e.g., demo@upi).';
      } else if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/.test(trimmedUpi)) {
        nextErrors.upiId = 'Please enter a valid demo UPI ID format (e.g., demo@upi).';
      }
    } else if (selectedMethod === 'card') {
      if (!cardDetails.holderName.trim()) {
        nextErrors.holderName = 'Please enter a demo cardholder name.';
      }

      const normalizedCardNumber = cardDetails.cardNumber.replace(/[\s-]+/g, '');
      if (!normalizedCardNumber) {
        nextErrors.cardNumber = 'Please enter a 16-digit demo card number.';
      } else if (!/^\d{16}$/.test(normalizedCardNumber)) {
        nextErrors.cardNumber = 'Demo card number must contain 16 digits.';
      }

      const trimmedExpiry = cardDetails.expiry.trim();
      if (!trimmedExpiry) {
        nextErrors.expiry = 'Please enter a demo expiry date (MM/YY).';
      } else if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(trimmedExpiry)) {
        nextErrors.expiry = 'Enter expiry in MM/YY format (e.g., 12/28).';
      }

      const trimmedCvv = cardDetails.cvv.trim();
      if (!trimmedCvv) {
        nextErrors.cvv = 'Please enter a 3 or 4 digit demo CVV.';
      } else if (!/^\d{3,4}$/.test(trimmedCvv)) {
        nextErrors.cvv = 'Demo CVV must be 3 or 4 digits.';
      }
    } else if (selectedMethod === 'netbanking') {
      if (!selectedBank) {
        nextErrors.selectedBank = 'Please select a demo bank.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (paymentStep !== 'form') {
      return;
    }

    if (!validateCheckout()) {
      return;
    }

    // Clear sensitive demo inputs immediately once validated so credentials are never held during simulation
    clearSensitiveInputs();
    setDemoReferenceId('');
    setPaymentStep('processing');
    clearProcessingTimer();

    const targetOutcome = demoOutcome;
    const methodLabel = selectedMethodLabel;
    processingTimerRef.current = setTimeout(() => {
      processingTimerRef.current = null;
      const refId = generateDemoTransactionId();
      if (targetOutcome === 'success') {
        recordDemoTransaction({
          id: refId,
          paymentMethod: methodLabel,
          status: 'success',
        });
        const activatedSubscription = activateDemoSubscription({ transactionId: refId });
        setDemoReferenceId(refId);
        setPaymentStep('success');
        if (onSubscriptionActivated) {
          onSubscriptionActivated(activatedSubscription);
        }
      } else {
        recordDemoTransaction({
          id: refId,
          paymentMethod: methodLabel,
          status: 'failed',
        });
        setDemoReferenceId('');
        setPaymentStep('failure');
      }
    }, 2000);
  };

  const handleTryAgain = () => {
    clearProcessingTimer();
    clearSensitiveInputs();
    setErrors({});
    setDemoReferenceId('');
    setPaymentStep('form');
  };

  const handleCloseModal = () => {
    if (paymentStep === 'processing') {
      return;
    }
    clearProcessingTimer();
    clearSensitiveInputs();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-[1400] flex items-center justify-center p-3 sm:p-4 bg-[#292521]/55 backdrop-blur-xs overflow-y-auto"
      onClick={handleCloseModal}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="bg-[#F8F6F1] border border-[#E9E3D9] rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-[0_24px_60px_-18px_rgba(41,37,33,0.35)] relative my-auto focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Demo Banner */}
        <div className="bg-[#FFF5F0] border-b border-[#F5CBBF] px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 rounded-t-2xl">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#C92D00]">
            <span
              className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-200/80 text-[#C92D00] shrink-0 text-xs"
              aria-hidden="true"
            >
              !
            </span>
            <span>DEMO PAYMENT – No real money will be charged.</span>
          </div>

          {paymentStep !== 'processing' && (
            <button
              type="button"
              onClick={handleCloseModal}
              className="text-stone-500 hover:text-[#292521] hover:bg-white/60 transition-colors p-1 rounded-lg focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:outline-none cursor-pointer shrink-0"
              aria-label="Close checkout"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {paymentStep === 'form' && (
          <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-5">
          {/* Header */}
          <div>
            <h2
              id="checkout-modal-title"
              className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight"
            >
              Complete Your Upgrade
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              You&apos;re one step away from TravelMap Plus.
            </p>
          </div>

          {/* Order Summary Card */}
          <section
            aria-label="Order Summary"
            className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs"
          >
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-stone-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Order Summary
              </h3>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
                Demo Only
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-stone-500">Product</dt>
              <dd className="text-stone-800 font-semibold text-right">TravelMap Plus</dd>

              <dt className="text-stone-500">Plan</dt>
              <dd className="text-stone-800 font-medium text-right">Monthly Subscription</dd>

              <dt className="text-stone-500">Billing</dt>
              <dd className="text-stone-800 font-medium text-right">Monthly</dd>

              <dt className="text-stone-700 font-semibold pt-2 border-t border-stone-100">Price</dt>
              <dd className="text-stone-900 font-bold text-base font-serif text-right pt-2 border-t border-stone-100">
                ₹99
              </dd>
            </dl>
          </section>

          {/* Payment Method Selection */}
          <section aria-label="Payment Methods" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Select Demo Payment Method
              </h3>
              <span className="text-xs text-stone-500">Simulated inputs only</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((method) => {
                const isSelected = selectedMethod === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleMethodChange(method.id)}
                    className={`text-left px-3.5 py-3 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                      isSelected
                        ? 'bg-orange-50/70 border-orange-600 ring-1 ring-orange-600 shadow-2xs'
                        : 'bg-white border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          isSelected ? 'text-orange-900' : 'text-stone-800'
                        }`}
                      >
                        {method.label}
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-orange-700 bg-orange-700' : 'border-stone-300'
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">{method.description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Payment Method Form */}
          <section className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs space-y-4">
            {/* Simulated Input Notice */}
            <p className="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 leading-relaxed">
              Simulated demo fields only: enter fake placeholder values below. Never enter real card numbers, CVV, UPI IDs, or banking credentials.
            </p>

            {/* A. UPI */}
            {selectedMethod === 'upi' && (
              <div className="space-y-1.5">
                <label htmlFor="demo-upi-id" className="block text-sm font-medium text-stone-700">
                  Demo UPI ID <span className="text-xs font-normal text-stone-500">(Simulated only)</span>
                </label>
                <input
                  id="demo-upi-id"
                  type="text"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.upiId)}
                  aria-describedby={errors.upiId ? 'demo-upi-error' : 'demo-upi-hint'}
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    if (errors.upiId) setErrors((prev) => ({ ...prev, upiId: '' }));
                  }}
                  placeholder="demo@upi"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-stone-800 bg-[#faf9f6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/30 transition-colors ${
                    errors.upiId ? 'border-red-500' : 'border-stone-300 focus:border-orange-600'
                  }`}
                />
                {errors.upiId ? (
                  <p id="demo-upi-error" className="text-xs text-red-600" role="alert">
                    {errors.upiId}
                  </p>
                ) : (
                  <p id="demo-upi-hint" className="text-xs text-stone-500">
                    Example demo UPI ID: <span className="font-mono text-stone-700">demo@upi</span>
                  </p>
                )}
              </div>
            )}

            {/* B. Debit / Credit Card */}
            {selectedMethod === 'card' && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="demo-card-holder" className="block text-sm font-medium text-stone-700">
                    Demo Cardholder Name
                  </label>
                  <input
                    id="demo-card-holder"
                    type="text"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.holderName)}
                    aria-describedby={errors.holderName ? 'demo-card-holder-error' : undefined}
                    value={cardDetails.holderName}
                    onChange={(e) => handleCardFieldChange('holderName', e.target.value)}
                    placeholder="Demo Traveler"
                    className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-stone-800 bg-[#faf9f6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/30 transition-colors ${
                      errors.holderName ? 'border-red-500' : 'border-stone-300 focus:border-orange-600'
                    }`}
                  />
                  {errors.holderName && (
                    <p id="demo-card-holder-error" className="text-xs text-red-600" role="alert">
                      {errors.holderName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="demo-card-number" className="block text-sm font-medium text-stone-700">
                    Demo Card Number <span className="text-xs font-normal text-stone-500">(16 fake digits)</span>
                  </label>
                  <input
                    id="demo-card-number"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={19}
                    aria-invalid={Boolean(errors.cardNumber)}
                    aria-describedby={errors.cardNumber ? 'demo-card-number-error' : undefined}
                    value={cardDetails.cardNumber}
                    onChange={(e) => handleCardFieldChange('cardNumber', e.target.value)}
                    placeholder="4000 0000 0000 0000"
                    className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono text-stone-800 bg-[#faf9f6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/30 transition-colors ${
                      errors.cardNumber ? 'border-red-500' : 'border-stone-300 focus:border-orange-600'
                    }`}
                  />
                  {errors.cardNumber && (
                    <p id="demo-card-number-error" className="text-xs text-red-600" role="alert">
                      {errors.cardNumber}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="demo-card-expiry" className="block text-xs sm:text-sm font-medium text-stone-700">
                      Expiry Date
                    </label>
                    <input
                      id="demo-card-expiry"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={5}
                      aria-invalid={Boolean(errors.expiry)}
                      aria-describedby={errors.expiry ? 'demo-card-expiry-error' : undefined}
                      value={cardDetails.expiry}
                      onChange={(e) => handleCardFieldChange('expiry', e.target.value)}
                      placeholder="12/28"
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono text-stone-800 bg-[#faf9f6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/30 transition-colors ${
                        errors.expiry ? 'border-red-500' : 'border-stone-300 focus:border-orange-600'
                      }`}
                    />
                    {errors.expiry && (
                      <p id="demo-card-expiry-error" className="text-xs text-red-600" role="alert">
                        {errors.expiry}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <label htmlFor="demo-card-cvv" className="block text-xs sm:text-sm font-medium text-stone-700">
                      Demo CVV
                    </label>
                    <input
                      id="demo-card-cvv"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      aria-invalid={Boolean(errors.cvv)}
                      aria-describedby={errors.cvv ? 'demo-card-cvv-error' : undefined}
                      value={cardDetails.cvv}
                      onChange={(e) => handleCardFieldChange('cvv', e.target.value)}
                      placeholder="000"
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono text-stone-800 bg-[#faf9f6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/30 transition-colors ${
                        errors.cvv ? 'border-red-500' : 'border-stone-300 focus:border-orange-600'
                      }`}
                    />
                    {errors.cvv && (
                      <p id="demo-card-cvv-error" className="text-xs text-red-600" role="alert">
                        {errors.cvv}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* C. Net Banking */}
            {selectedMethod === 'netbanking' && (
              <div className="space-y-1.5">
                <label htmlFor="demo-netbanking-bank" className="block text-sm font-medium text-stone-700">
                  Select Demo Bank <span className="text-xs font-normal text-stone-500">(Visual simulation)</span>
                </label>
                <select
                  id="demo-netbanking-bank"
                  aria-invalid={Boolean(errors.selectedBank)}
                  aria-describedby={errors.selectedBank ? 'demo-netbanking-error' : 'demo-netbanking-hint'}
                  value={selectedBank}
                  onChange={(e) => {
                    setSelectedBank(e.target.value);
                    if (errors.selectedBank) setErrors((prev) => ({ ...prev, selectedBank: '' }));
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-stone-800 bg-[#faf9f6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/30 transition-colors ${
                    errors.selectedBank ? 'border-red-500' : 'border-stone-300 focus:border-orange-600'
                  }`}
                >
                  <option value="">-- Select a demo bank --</option>
                  {DEMO_BANKS.map((bank) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>
                {errors.selectedBank ? (
                  <p id="demo-netbanking-error" className="text-xs text-red-600" role="alert">
                    {errors.selectedBank}
                  </p>
                ) : (
                  <p id="demo-netbanking-hint" className="text-xs text-stone-500">
                    This is a visual simulation only and does not connect to any bank.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Demo Testing Outcome Selector */}
          <section
            aria-label="Demo Testing Outcome Selector"
            className="bg-stone-100/80 border border-dashed border-stone-300 rounded-xl p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-600">
                Demo Testing Only – No Real Transaction
              </span>
              <span className="text-[11px] font-medium text-stone-500">
                Test controls
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Demo payment outcome">
              {DEMO_OUTCOMES.map((outcome) => {
                const isSelected = demoOutcome === outcome.id;
                return (
                  <button
                    key={outcome.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setDemoOutcome(outcome.id)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 ${
                      isSelected
                        ? 'bg-white border-stone-700 text-stone-900 shadow-2xs'
                        : 'bg-stone-50 border-stone-200 text-stone-600 hover:border-stone-300'
                    }`}
                  >
                    <span>{outcome.label}</span>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-stone-800 bg-stone-800' : 'border-stone-300'
                      }`}
                      aria-hidden="true"
                    >
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCloseModal}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={paymentStep !== 'form'}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
            >
              Continue to Demo Payment
            </button>
          </div>
        </form>
        )}

        {/* Processing Screen */}
        {paymentStep === 'processing' && (
          <div
            className="p-6 sm:p-8 text-center space-y-6"
            role="status"
            aria-live="polite"
            aria-labelledby="checkout-modal-title"
          >
            <div className="flex justify-center">
              <div
                className="w-14 h-14 rounded-full border-4 border-orange-100 border-t-orange-700 animate-spin"
                aria-hidden="true"
              />
            </div>

            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-0.5 rounded-full">
                Demo Payment Simulation
              </span>
              <h2
                id="checkout-modal-title"
                className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight pt-1"
              >
                Processing Your Demo Payment
              </h2>
              <p className="text-sm text-stone-600">
                Please wait while we simulate your payment.
              </p>
            </div>

            <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs text-left max-w-sm mx-auto">
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-stone-500">Plan</dt>
                <dd className="text-stone-800 font-semibold text-right">TravelMap Plus</dd>

                <dt className="text-stone-500">Amount</dt>
                <dd className="text-stone-900 font-bold font-serif text-right">₹99</dd>

                <dt className="text-stone-500">Payment Method</dt>
                <dd className="text-stone-800 font-medium text-right">{selectedMethodLabel}</dd>
              </dl>
            </div>

            <p className="text-xs text-stone-500">
              No network request or real charge is taking place.
            </p>
          </div>
        )}

        {/* Success Screen */}
        {paymentStep === 'success' && (
          <div className="p-5 sm:p-7 space-y-5" aria-labelledby="checkout-modal-title">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <svg
                  className="w-7 h-7"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2
                id="checkout-modal-title"
                className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight"
              >
                Payment Successful!
              </h2>
              <p className="text-sm text-stone-600">
                Your demo payment simulation was completed successfully.
              </p>
              <p className="text-xs font-medium text-emerald-700">
                Demo TravelMap Plus subscription is now active.
              </p>
            </div>

            <section
              aria-label="Demo Payment Receipt"
              className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs"
            >
              <dl className="grid grid-cols-2 gap-y-2.5 text-sm">
                <dt className="text-stone-500">Product</dt>
                <dd className="text-stone-800 font-semibold text-right">TravelMap Plus</dd>

                <dt className="text-stone-500">Plan</dt>
                <dd className="text-stone-800 font-medium text-right">Monthly Subscription</dd>

                <dt className="text-stone-500">Amount</dt>
                <dd className="text-stone-900 font-bold font-serif text-right">₹99</dd>

                <dt className="text-stone-500">Payment Method</dt>
                <dd className="text-stone-800 font-medium text-right">{selectedMethodLabel}</dd>

                <dt className="text-stone-500 pt-2 border-t border-stone-100">Demo Reference</dt>
                <dd className="text-stone-800 font-mono text-xs sm:text-sm font-semibold text-right pt-2 border-t border-stone-100 break-all">
                  {demoReferenceId}
                </dd>
              </dl>
            </section>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium text-emerald-900 text-center">
              DEMO TRANSACTION – No real money was charged.
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
              >
                Back to TravelMap Plus
              </button>
            </div>
          </div>
        )}

        {/* Failure Screen */}
        {paymentStep === 'failure' && (
          <div className="p-5 sm:p-7 space-y-5" aria-labelledby="checkout-modal-title">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-full bg-red-100 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
                <svg
                  className="w-7 h-7"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
              </div>
              <h2
                id="checkout-modal-title"
                className="text-xl sm:text-2xl font-bold font-serif text-stone-800 tracking-tight"
              >
                Payment Failed
              </h2>
              <p className="text-sm text-stone-600">
                Your demo payment could not be completed.
              </p>
            </div>

            <section
              aria-label="Demo Payment Failure Summary"
              className="bg-white border border-stone-200 rounded-xl p-4 shadow-2xs"
            >
              <dl className="grid grid-cols-2 gap-y-2.5 text-sm">
                <dt className="text-stone-500">Product</dt>
                <dd className="text-stone-800 font-semibold text-right">TravelMap Plus</dd>

                <dt className="text-stone-500">Amount</dt>
                <dd className="text-stone-900 font-bold font-serif text-right">₹99</dd>

                <dt className="text-stone-500">Payment Method</dt>
                <dd className="text-stone-800 font-medium text-right">{selectedMethodLabel}</dd>

                <dt className="text-stone-500 pt-2 border-t border-stone-100">Demo Status</dt>
                <dd className="text-red-700 font-semibold text-right pt-2 border-t border-stone-100">
                  Failed
                </dd>
              </dl>
            </section>

            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium text-red-800 text-center">
              Simulated failure only. No payment details were stored and no money was charged.
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400"
              >
                Back to TravelMap Plus
              </button>
              <button
                type="button"
                onClick={handleTryAgain}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] transition-all shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
              >
                Try Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DemoCheckoutModal;
