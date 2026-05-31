import { useCallback, useEffect, useState } from 'react';

export type AppRoute = 'landing' | 'analyzer';

function parseHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return hash === 'analyzer' ? 'analyzer' : 'landing';
}

export function useRoute() {
  const [route, setRoute] = useState<AppRoute>(parseHash);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    window.location.hash = next === 'analyzer' ? '#/analyzer' : '#/';
    setRoute(next);
  }, []);

  return { route, navigate };
}
