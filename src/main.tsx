import {StrictMode, Suspense, lazy, useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';
import './globals.css';

/*
 * Two pages, loaded separately so the public challenge page stays small:
 * - /challenge (or #/challenge in the preview): the sign-up challenge, no login.
 * - /checkout: plans and extras, paid through Stripe Checkout (test mode).
 * - everything else: the app.
 */
const App = lazy(() => import('./App'));
const ChallengePage = lazy(() => import('./challenge/ChallengePage').then(m => ({default: m.ChallengePage})));
const CheckoutPage = lazy(() => import('./checkout/CheckoutPage').then(m => ({default: m.CheckoutPage})));

const path = () => window.location.pathname.replace(/\/+$/, '');
const isChallengePath = () => path() === '/challenge';
const isChallengeHash = () => window.location.hash === '#/challenge';

function Root() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  if (path() === '/checkout') {
    return (
      <Theme theme={themes[defaultThemeSlug]} mode="light">
        <CheckoutPage />
      </Theme>
    );
  }
  if (isChallengePath()) {
    return (
      <Theme theme={themes[defaultThemeSlug]} mode="light">
        <ChallengePage />
      </Theme>
    );
  }
  if (hash === '#/challenge' || isChallengeHash()) {
    // Opened from the admin's Sales page: offer a way back.
    return (
      <Theme theme={themes[defaultThemeSlug]} mode="light">
        <ChallengePage onExit={() => (window.location.hash = '')} />
      </Theme>
    );
  }
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Root />
    </Suspense>
  </StrictMode>,
);
