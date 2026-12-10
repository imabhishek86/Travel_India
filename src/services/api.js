const rawBaseUrl =
  typeof import.meta !== 'undefined' &&
  import.meta.env &&
  typeof import.meta.env.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL
    : '';

const getDefaultApiBaseUrl = () => {
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${window.location.hostname}:5000`;
  }
  return 'http://localhost:5000';
};

export const API_BASE_URL = (rawBaseUrl.trim() || getDefaultApiBaseUrl()).replace(/\/+$/, '');

// Keep CSRF token only in memory (never in localStorage); auth JWT stays in HttpOnly cookie
let inMemoryCsrfToken = '';

const readCookie = (name) => {
  if (typeof document === 'undefined' || !document.cookie) {
    return '';
  }
  const cookies = document.cookie.split(';');
  for (const part of cookies) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return '';
};

const getCsrfToken = () => inMemoryCsrfToken || readCookie('travelmap_csrf');

export const setInMemoryCsrfToken = (token) => {
  inMemoryCsrfToken = typeof token === 'string' ? token : '';
};

export class ApiError extends Error {
  constructor(message, status = 500, code = 'API_ERROR', details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const apiRequest = async (endpoint, options = {}) => {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;
  const method = (options.method || 'GET').toUpperCase();
  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  const csrfToken = isMutating ? getCsrfToken() : '';

  const headers = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw new ApiError('Request was cancelled or timed out.', 408, 'REQUEST_ABORTED');
    }
    throw new ApiError(
      'Unable to connect to the TravelMap India backend server.',
      0,
      'NETWORK_ERROR'
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorMessage =
      payload?.error?.message ||
      payload?.message ||
      `Request failed with status ${response.status}.`;
    const errorCode = payload?.error?.code || 'HTTP_ERROR';
    const errorDetails = payload?.error?.details;
    throw new ApiError(errorMessage, response.status, errorCode, errorDetails);
  }

  return payload;
};

export const checkBackendHealth = () => apiRequest('/api/health');

export const authApi = {
  register: async ({ name, email, password, profileImage }, signal) => {
    const response = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name,
        email,
        password,
        ...(profileImage ? { profileImage } : {}),
      },
      signal,
    });
    if (response?.data?.csrfToken) {
      setInMemoryCsrfToken(response.data.csrfToken);
    }
    return response;
  },
  login: async ({ email, password }, signal) => {
    const response = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      signal,
    });
    if (response?.data?.csrfToken) {
      setInMemoryCsrfToken(response.data.csrfToken);
    }
    return response;
  },
  me: async (signal) => {
    const response = await apiRequest('/api/auth/me', { signal });
    if (response?.data?.csrfToken) {
      setInMemoryCsrfToken(response.data.csrfToken);
    }
    return response;
  },
  logout: async (signal) => {
    const response = await apiRequest('/api/auth/logout', {
      method: 'POST',
      signal,
    });
    setInMemoryCsrfToken('');
    return response;
  },
};

export const sendAssistantChat = ({ message, memoryContext = [], signal } = {}) =>
  apiRequest('/api/assistant/chat', {
    method: 'POST',
    body: { message, memoryContext },
    signal,
  });

export const memoryApi = {
  list: (signal) => apiRequest('/api/memories', { signal }),
  getById: (id, signal) => apiRequest(`/api/memories/${encodeURIComponent(id)}`, { signal }),
  create: (memoryPayload, signal) =>
    apiRequest('/api/memories', { method: 'POST', body: memoryPayload, signal }),
  update: (id, memoryPayload, signal) =>
    apiRequest(`/api/memories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: memoryPayload,
      signal,
    }),
  remove: (id, signal) =>
    apiRequest(`/api/memories/${encodeURIComponent(id)}`, { method: 'DELETE', signal }),
};
