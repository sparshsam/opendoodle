import { lazy, Suspense, useEffect, useMemo } from 'react';
import { ServicesContext, createDefaultServices, type Services } from './services';
import { useRoute } from './router';
import { initTheme } from './theme';
import { recordVisit } from './visits';
import { Glyph } from '../icons/Glyphs';

const DeskPage = lazy(() => import('../pages/DeskPage'));
const EditorPage = lazy(() => import('../pages/EditorPage'));
const ColoringSheetsPage = lazy(() => import('../pages/ColoringSheetsPage'));
const AboutPage = lazy(() => import('../pages/AboutPage'));
const PrivacyPage = lazy(() => import('../pages/PrivacyPage'));
const TermsPage = lazy(() => import('../pages/TermsPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="page-fallback" role="status" aria-live="polite">
      <Glyph name="sparkle" size={20} />
      <span>Opening OpenDoodle…</span>
    </div>
  );
}

export function App({ services }: { services?: Services }) {
  const svc = useMemo(() => services ?? createDefaultServices(), [services]);
  const route = useRoute();

  useEffect(() => {
    initTheme();
    svc.pwa.init();
    recordVisit();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void svc.pwa.checkForUpdate();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [svc]);

  let page;
  switch (route.name) {
    case 'desk':
      page = <DeskPage />;
      break;
    case 'editor':
      page = <EditorPage id={route.id ?? ''} />;
      break;
    case 'sheets':
      page = <ColoringSheetsPage />;
      break;
    case 'about':
      page = <AboutPage />;
      break;
    case 'privacy':
      page = <PrivacyPage />;
      break;
    case 'terms':
      page = <TermsPage />;
      break;
    default:
      page = <NotFoundPage />;
  }

  return (
    <ServicesContext.Provider value={svc}>
      <Suspense fallback={<PageFallback />}>{page}</Suspense>
    </ServicesContext.Provider>
  );
}
