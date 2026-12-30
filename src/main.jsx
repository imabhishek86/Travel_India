import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

if (typeof window !== 'undefined' && !window.__travelMapGlobalHandlersRegistered) {
  window.__travelMapGlobalHandlersRegistered = true;

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    if (reason && (reason.name === 'AbortError' || reason.code === 'REQUEST_ABORTED')) {
      event.preventDefault();
      return;
    }
    console.error('[Unhandled Rejection]', reason?.name || 'Error');
  });

  window.addEventListener('error', (event) => {
    if (event?.error?.name === 'AbortError') {
      return;
    }
    console.error('[Global Error]', event?.error?.name || event?.message || 'Error');
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
