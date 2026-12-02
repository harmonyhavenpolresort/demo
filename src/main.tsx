import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {LanguageProvider} from './lib/i18n.tsx';
import './index.css';

declare global {
  interface Window {
    __harmonyDeferredInstallPrompt?: Event | null;
  }
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__harmonyDeferredInstallPrompt = e;
});

if (typeof window !== 'undefined' && window.location.hostname !== 'appassets.androidplatform.net') {
  registerSW({
    immediate: true,
  });
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
);
