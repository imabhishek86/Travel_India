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

const createHttpApiError = (status, payload, normalizedEndpoint) => {
  const errorMessage =
    payload?.error?.message ||
    payload?.message ||
    `Request failed with status ${status}.`;
  const errorCode = payload?.error?.code || 'HTTP_ERROR';
  const errorDetails = payload?.error?.details;

  if (
    status === 401 &&
    normalizedEndpoint !== '/api/auth/login' &&
    normalizedEndpoint !== '/api/auth/register'
  ) {
    setInMemoryCsrfToken('');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('travelmap-auth-expired', {
          detail: { code: errorCode, message: errorMessage },
        })
      );
    }
  }

  return new ApiError(errorMessage, status, errorCode, errorDetails);
};

export const apiRequest = async (endpoint, options = {}) => {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;
  const method = (options.method || 'GET').toUpperCase();
  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  const csrfToken = isMutating ? getCsrfToken() : '';
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(options.body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'include',
      body:
        options.body !== undefined
          ? isFormData
            ? options.body
            : JSON.stringify(options.body)
          : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw new ApiError('Request was cancelled or timed out.', 408, 'REQUEST_ABORTED');
    }
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new ApiError(
      isOffline
        ? 'You appear to be offline. Reconnect to sync your cloud memories.'
        : 'Unable to connect to the TravelMap India backend server.',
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
    throw createHttpApiError(response.status, payload, normalizedEndpoint);
  }

  return payload;
};

export const checkBackendHealth = () => apiRequest('/api/health');

export const authApi = {
  register: async ({ fullName, name, email, password, confirmPassword, profileImage }, signal) => {
    const resolvedFullName = (fullName || name || '').trim();
    const response = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        fullName: resolvedFullName,
        name: resolvedFullName,
        email,
        password,
        ...(confirmPassword !== undefined ? { confirmPassword } : {}),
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

export const getAssistantStatus = (signal) =>
  apiRequest('/api/assistant/status', { signal });

export const sendAssistantChat = ({ message, memoryIds, signal } = {}) =>
  apiRequest('/api/assistant/chat', {
    method: 'POST',
    body: {
      message,
      ...(Array.isArray(memoryIds) && memoryIds.length > 0 ? { memoryIds } : {}),
    },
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

const uploadFormDataWithProgress = (endpoint, formData, { onProgress, signal } = {}) => {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;
  const csrfToken = getCsrfToken();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.withCredentials = true;

    if (csrfToken) {
      xhr.setRequestHeader('X-CSRF-Token', csrfToken);
    }

    const cleanupSignal = () => {
      if (signal && onAbort) {
        signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      xhr.abort();
    };

    if (signal) {
      if (signal.aborted) {
        reject(new ApiError('Request was cancelled or timed out.', 408, 'REQUEST_ABORTED'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    if (typeof onProgress === 'function' && xhr.upload) {
      xhr.upload.addEventListener('progress', (event) => {
        if (!event.lengthComputable) {
          onProgress({ loaded: event.loaded || 0, total: 0, percent: 0 });
          return;
        }
        const percent = event.total > 0 ? Math.min(100, Math.round((event.loaded / event.total) * 100)) : 0;
        onProgress({ loaded: event.loaded, total: event.total, percent });
      });
    }

    xhr.onload = () => {
      cleanupSignal();
      let payload = null;
      const contentType = xhr.getResponseHeader('content-type') || '';
      if (contentType.includes('application/json') && xhr.responseText) {
        try {
          payload = JSON.parse(xhr.responseText);
        } catch {
          payload = null;
        }
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload);
        return;
      }

      reject(createHttpApiError(xhr.status, payload, normalizedEndpoint));
    };

    xhr.onerror = () => {
      cleanupSignal();
      reject(
        new ApiError(
          'Unable to connect to the TravelMap India backend server.',
          0,
          'NETWORK_ERROR'
        )
      );
    };

    xhr.onabort = () => {
      cleanupSignal();
      reject(new ApiError('Request was cancelled or timed out.', 408, 'REQUEST_ABORTED'));
    };

    xhr.send(formData);
  });
};

export const uploadApi = {
  uploadImages: (files, { memoryId, onProgress, signal } = {}) => {
    const fileList = Array.from(files || []).filter(Boolean);
    if (fileList.length === 0) {
      return Promise.reject(
        new ApiError('Select at least one image file to upload.', 400, 'NO_FILES_SELECTED')
      );
    }

    const formData = new FormData();
    for (const file of fileList) {
      formData.append('images', file);
    }
    if (typeof memoryId === 'string' && memoryId.trim()) {
      formData.append('memoryId', memoryId.trim());
    }

    if (typeof onProgress === 'function' && typeof XMLHttpRequest !== 'undefined') {
      return uploadFormDataWithProgress('/api/uploads/images', formData, { onProgress, signal });
    }

    return apiRequest('/api/uploads/images', {
      method: 'POST',
      body: formData,
      signal,
    });
  },
  deleteImage: (photoId, signal) =>
    apiRequest(`/api/uploads/images/${encodeURIComponent(photoId)}`, {
      method: 'DELETE',
      signal,
    }),
};
