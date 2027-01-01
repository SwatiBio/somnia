import '@fontsource-variable/archivo';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRouter } from './app/router';
import { SomniaProvider } from './hooks/useSomniaData';
import { ToastProvider } from './ui/components/Toast';
import { appStore } from './data/db';

// Dev-only test/demo hook (stripped from production builds).
if (import.meta.env.DEV) {
  (window as unknown as { __somniaSeedDemo?: () => Promise<unknown> }).__somniaSeedDemo = () =>
    import('./data/seedDemo').then((m) => m.seedDemoData(appStore, new Date()));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <SomniaProvider>
        <AppRouter />
      </SomniaProvider>
    </ToastProvider>
  </StrictMode>,
);
