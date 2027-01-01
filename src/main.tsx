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
import { deleteAllLocalData } from './data/exportIos';

// One-time reset for this build so the new page tours and onboarding can be checked from scratch.
// After the first run the flag prevents further resets. `?reset=1` forces a reset any time.
const RESET_FLAG = 'somnia.resetForTours.v1';

// Dev-only test/demo hook (stripped from production builds). Defined before the async bootstrap
// so tests can call it as soon as the module loads.
if (import.meta.env.DEV) {
  (window as unknown as { __somniaSeedDemo?: () => Promise<unknown> }).__somniaSeedDemo = () =>
    import('./data/seedDemo').then((m) => m.seedDemoData(appStore, new Date()));
}

async function bootstrap() {
  let forced = false;
  let shouldReset = false;
  try {
    forced = new URLSearchParams(window.location.search).get('reset') === '1';
    shouldReset = forced || localStorage.getItem(RESET_FLAG) !== '1';
  } catch {
    // ignore storage access errors
  }
  if (shouldReset) {
    await deleteAllLocalData().catch(() => undefined);
    try {
      localStorage.setItem(RESET_FLAG, '1');
    } catch {
      // ignore
    }
    if (forced) {
      const url = new URL(window.location.href);
      url.searchParams.delete('reset');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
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
}

void bootstrap();
