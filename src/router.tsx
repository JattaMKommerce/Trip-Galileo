import React, { useEffect, useState } from 'react';

/**
 * Minimal client-side router (History API) — no extra dependency.
 * Real URLs like /domestic/kashmir or /package/<slug> so pages can be shared and indexed.
 * The server must fall back to index.html for unknown paths (see public/.htaccess).
 */

const NAV_EVENT = 'tg:navigate';

export function navigate(to: string, opts: { replace?: boolean; keepScroll?: boolean } = {}) {
  const current = window.location.pathname + window.location.search;
  if (to !== current) {
    if (opts.replace) window.history.replaceState({}, '', to);
    else window.history.pushState({}, '', to);
  }
  window.dispatchEvent(new Event(NAV_EVENT));
  // 'instant': the site's CSS scroll-behavior is smooth, which would glide up from the old page's bottom
  if (!opts.keepScroll) window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
}

export interface RouteState {
  path: string;
  query: URLSearchParams;
}

function readLocation(): RouteState {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return { path, query: new URLSearchParams(window.location.search) };
}

export function useRoute(): RouteState {
  const [state, setState] = useState<RouteState>(readLocation);
  useEffect(() => {
    const update = () => setState(readLocation());
    window.addEventListener('popstate', update);
    window.addEventListener(NAV_EVENT, update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener(NAV_EVENT, update);
    };
  }, []);
  return state;
}

/** Match "/package/:slug" style patterns. Returns params or null. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean);
  const s = path.split('/').filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
}

/** Anchor that navigates without a full page reload (ctrl/cmd-click still opens a new tab). */
export const Link: React.FC<LinkProps> = ({ to, onClick, children, ...rest }) => (
  <a
    href={to}
    onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      navigate(to);
    }}
    {...rest}
  >
    {children}
  </a>
);

export function usePageTitle(title: string, description?: string) {
  useEffect(() => {
    document.title = title;
    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', description);
    }
  }, [title, description]);
}
