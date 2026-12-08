import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { useStore } from './store/useStore';
import './styles/app.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline app shell in production builds served over http(s). Sandboxed previews refuse service
// workers, which is harmless: data is stored locally either way.
if (import.meta.env.PROD && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    // When a new version takes over an already-controlled page, offer a reload rather than
    // swapping code under the user mid-task.
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) useStore.getState().toast('A new version of Kinetic is ready.', () => location.reload(), 'Reload');
    });
    navigator.serviceWorker.register('./sw.js').catch(() => { /* not available here */ });
    // Ask the browser to keep local data under storage pressure (Safari may still evict it).
    navigator.storage?.persist?.().catch(() => undefined);
  });
}
