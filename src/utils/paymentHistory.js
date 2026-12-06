import { generateDemoTransactionId } from './subscription.js';

export const PAYMENT_HISTORY_STORAGE_KEY = 'travelMapPaymentHistory';
export const PAYMENT_HISTORY_CHANGE_EVENT = 'travelmap-payment-history-changed';

const notifyPaymentHistoryChange = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PAYMENT_HISTORY_CHANGE_EVENT));
  }
};

const isValidTransactionRecord = (item) => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return false;
  }

  if (typeof item.id !== 'string' || !item.id.trim()) {
    return false;
  }

  if (item.status !== 'success' && item.status !== 'failed') {
    return false;
  }

  return true;
};

export const getPaymentHistory = () => {
  try {
    const raw = localStorage.getItem(PAYMENT_HISTORY_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const seenIds = new Set();
    return parsed.filter((item) => {
      if (!isValidTransactionRecord(item)) return false;
      const normalizedId = item.id.trim();
      if (seenIds.has(normalizedId)) return false;
      seenIds.add(normalizedId);
      return true;
    });
  } catch (error) {
    console.error('Error reading travelMapPaymentHistory from localStorage:', error);
    return [];
  }
};

export const recordDemoTransaction = ({
  id,
  paymentMethod,
  status,
  amount = 99,
  currency = 'INR',
  product = 'TravelMap Plus',
  plan = 'Monthly Subscription',
} = {}) => {
  if (status !== 'success' && status !== 'failed') {
    return null;
  }

  const resolvedId =
    typeof id === 'string' && id.trim() ? id.trim() : generateDemoTransactionId();

  const existing = getPaymentHistory();
  const duplicate = existing.find((tx) => tx.id === resolvedId);
  if (duplicate) {
    return duplicate;
  }

  const record = {
    id: resolvedId,
    product,
    plan,
    amount:
      typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 ? amount : 99,
    currency,
    paymentMethod:
      typeof paymentMethod === 'string' && paymentMethod.trim()
        ? paymentMethod.trim()
        : 'Demo Payment',
    status,
    paymentType: 'demo',
    createdAt: new Date().toISOString(),
  };

  const nextHistory = [record, ...existing];

  try {
    localStorage.setItem(PAYMENT_HISTORY_STORAGE_KEY, JSON.stringify(nextHistory));
    notifyPaymentHistoryChange();
  } catch (error) {
    console.error('Error saving travelMapPaymentHistory to localStorage:', error);
  }

  return record;
};

export const clearDemoPaymentHistory = () => {
  try {
    localStorage.removeItem(PAYMENT_HISTORY_STORAGE_KEY);
    notifyPaymentHistoryChange();
  } catch (error) {
    console.error('Error removing travelMapPaymentHistory from localStorage:', error);
  }
};
