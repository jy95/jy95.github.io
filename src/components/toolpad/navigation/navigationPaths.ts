import type { Navigation, NavigationItem } from '../types';

const ROUTE_ALIASES = [
  { pattern: /^\/games\/[^/]+\/dlcs\/?$/, path: '/dlcs' },
  { pattern: /^\/dlcs\/[^/]+\/?$/, path: '/dlcs' },
  { pattern: /^\/(video|playlist)\/[^/]+\/?$/, path: '/games' },
  { pattern: /^\/companies\/[^/]+\/?$/, path: '/companies' },
  { pattern: /^\/series\/[^/]+\/?$/, path: '/series' },
];

export function resolveNavigationPath(item: NavigationItem, parentPath = ''): string {
  return item.path ?? (item.segment ? `${parentPath}/${item.segment}` : parentPath);
}

export function navigationKey(item: NavigationItem, parentPath = ''): string {
  if (item.kind === 'group') return `group:${item.id}`;
  if (item.kind === 'section') return `section:${item.titleKey}`;
  return `${resolveNavigationPath(item, parentPath)}:${item.titleKey}`;
}

export function leafPaths(items: Navigation, parentPath = ''): string[] {
  return items.flatMap(item => {
    if (item.kind === 'section') return [];
    const path = resolveNavigationPath(item, parentPath);
    return item.children?.length ? leafPaths(item.children, path) : [path];
  });
}

const resolveRouteAlias = (pathname: string): string =>
  ROUTE_ALIASES.find(alias => alias.pattern.test(pathname))?.path ?? pathname;

const matchesTarget = (path: string, target: string): boolean =>
  target === path || target.startsWith(`${path}/`);

/** Finds the deepest matching leaf without allocating an intermediate path array. */
function findSelectedLeafPath(
  items: Navigation,
  target: string,
  parentPath = '',
): string | undefined {
  let best: string | undefined;

  for (const item of items) {
    if (item.kind === 'section') continue;

    const path = resolveNavigationPath(item, parentPath);
    const candidate = item.children?.length
      ? findSelectedLeafPath(item.children, target, path)
      : path;

    if (
      candidate
      && candidate !== ''
      && matchesTarget(candidate, target)
      && (best === undefined || candidate.length > best.length)
    ) {
      best = candidate;
    }
  }

  return best;
}

export function selectedNavigationPath(
  items: Navigation,
  pathname: string,
  parentPath = '',
): string | undefined {
  return findSelectedLeafPath(items, resolveRouteAlias(pathname), parentPath);
}
