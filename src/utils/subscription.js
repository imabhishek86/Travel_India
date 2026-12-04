export const PREMIUM_SUBSCRIPTION_STORAGE_KEY = 'travelMapPremiumSubscription';
export const SUBSCRIPTION_CHANGE_EVENT = 'travelmap-subscription-changed';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const notifySubscriptionChange = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SUBSCRIPTION_CHANGE_EVENT));
  }
};

export const generateDemoTransactionId = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `DEMO-TMI-${suffix}`;
};

export const getStoredSubscription = () => {
  try {
    const raw = localStorage.getItem(PREMIUM_SUBSCRIPTION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    return parsed;
  } catch (error) {
    console.error('Error reading travelMapPremiumSubscription from localStorage:', error);
    return null;
  }
};

export const isSubscriptionActive = (subscription = getStoredSubscription()) => {
  if (!subscription || typeof subscription !== 'object' || Array.isArray(subscription)) {
    return false;
  }

  if (subscription.plan && subscription.plan !== 'plus') {
    return false;
  }

  if (subscription.status !== 'active') {
    return false;
  }

  if (typeof subscription.expiresAt !== 'string' || !subscription.expiresAt.trim()) {
    return false;
  }

  const expiresTimestamp = Date.parse(subscription.expiresAt);
  if (Number.isNaN(expiresTimestamp)) {
    return false;
  }

  return expiresTimestamp > Date.now();
};

export const isPremiumActive = () => {
  return isSubscriptionActive(getStoredSubscription());
};

export const hasPremiumAccess = () => {
  return isPremiumActive();
};

export const getSubscriptionStatus = () => {
  const subscription = getStoredSubscription();
  if (isSubscriptionActive(subscription)) {
    return {
      isActive: true,
      status: 'active',
      subscription,
    };
  }

  return {
    isActive: false,
    status: subscription ? 'expired' : 'free',
    subscription: null,
  };
};

export const getActiveSubscription = () => {
  const subscription = getStoredSubscription();
  if (!isSubscriptionActive(subscription)) {
    return null;
  }
  return subscription;
};

export const activateDemoSubscription = ({ transactionId } = {}) => {
  const now = new Date();
  const expires = new Date(now.getTime() + THIRTY_DAYS_MS);
  const resolvedTransactionId =
    typeof transactionId === 'string' && transactionId.trim()
      ? transactionId.trim()
      : generateDemoTransactionId();

  const subscription = {
    plan: 'plus',
    status: 'active',
    paymentType: 'demo',
    amount: 99,
    currency: 'INR',
    billingCycle: 'monthly',
    transactionId: resolvedTransactionId,
    activatedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };

  try {
    localStorage.setItem(PREMIUM_SUBSCRIPTION_STORAGE_KEY, JSON.stringify(subscription));
    notifySubscriptionChange();
  } catch (error) {
    console.error('Error saving travelMapPremiumSubscription to localStorage:', error);
  }

  return subscription;
};

export const resetDemoSubscription = () => {
  try {
    localStorage.removeItem(PREMIUM_SUBSCRIPTION_STORAGE_KEY);
    notifySubscriptionChange();
  } catch (error) {
    console.error('Error removing travelMapPremiumSubscription from localStorage:', error);
  }
};
