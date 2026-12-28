import { useCallback, useEffect, useState, type AnchorHTMLAttributes } from 'react';

export type RouteName = 'desk' | 'editor' | 'sheets' | 'about' | 'privacy' | 'terms' | 'notfound';

export interface Route {
  name: RouteName;
  id?: string;
}

export function parseRoute(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'desk' };
  if (clean === '/sheets') return { name: 'sheets' };
  if (clean === '/about') return { name: 'about' };
  if (clean === '/privacy') return { name: 'privacy' };
  if (clean === '/terms') return { name: 'terms' };
  const match = clean.match(/^\/draw\/([^/]+)$/);
  if (match) return { name: 'editor', id: decodeURIComponent(match[1]) };
  return { name: 'notfound' };
}

const NAV_EVENT = 'opendoodle:navigate';

export function navigate(to: string, opts: { replace?: boolean } = {}): void {
  if (opts.replace) window.history.replaceState({}, '', to);
  else window.history.pushState({}, '', to);
  window.dispatchEvent(new Event(NAV_EVENT));
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onChange);
    window.addEventListener(NAV_EVENT, onChange);
    return () => {
      window.removeEventListener('popstate', onChange);
      window.removeEventListener(NAV_EVENT, onChange);
    };
  }, []);
  return route;
}

interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
}

export function Link({ to, onClick, children, ...rest }: LinkProps) {
  const handle = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      navigate(to);
    },
    [to, onClick],
  );
  return (
    <a href={to} onClick={handle} {...rest}>
      {children}
    </a>
  );
}
