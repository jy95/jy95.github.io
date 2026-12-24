import { describe, expect, it } from 'vitest';
import NavigationMenu from '@/components/dashboard/MenuEntries';
import { leafPaths, navigationKey, resolveNavigationPath, selectedNavigationPath } from './navigationPaths';

describe('navigation paths', () => {
  it('traverses relative groups, excludes sections and preserves keys', () => {
    const section = { kind: 'section', titleKey: 'sections.browse' } as const;
    const child = { titleKey: 'gamesKey', segment: 'games' } as const;
    const group = { titleKey: 'tierTabs', segment: 'tier', children: [section, child] } as const;
    const navigation = [{ ...group, children: [...group.children] }];
    expect(leafPaths(navigation)).toEqual(['/tier/games']);
    expect(selectedNavigationPath(navigation, '/tier/games/detail')).toBe('/tier/games');
    expect(navigationKey(section)).toBe('section:sections.browse');
    expect(navigationKey(child, '/tier')).toBe('/tier/games:gamesKey');
    expect(navigationKey(NavigationMenu()[0])).toBe('group:browse');
  });

  it('excludes empty paths and keeps the first equal-length match', () => {
    const navigation = [
      { titleKey: 'gamesKey', path: '' },
      { titleKey: 'gamesKey', path: '/games' },
      { titleKey: 'gamesTabs.grid', path: '/games' },
    ] as const;
    expect(selectedNavigationPath([...navigation], '/games')).toBe('/games');
    expect(selectedNavigationPath([...navigation], '/')).toBeUndefined();
    expect(selectedNavigationPath([], '/games')).toBeUndefined();
  });

  it('retains the longest destination regardless of traversal order', () => {
    const navigation = [
      { titleKey: 'gamesKey', path: '/tier' },
      { titleKey: 'gamesKey', path: '/tier/games' },
      { titleKey: 'gamesKey', path: '' },
    ] as const;
    expect(selectedNavigationPath([...navigation], '/tier/games/details')).toBe('/tier/games');
    expect(selectedNavigationPath([...navigation].reverse(), '/tier/games/details')).toBe('/tier/games');
  });

  it('maps series and parent-DLC details to their catalog pages only at the exact route depth', () => {
    const series = [{ titleKey: 'gamesKey', path: '/series' }] as const;
    const dlcs = [{ titleKey: 'gamesKey', path: '/dlcs' }] as const;
    expect(selectedNavigationPath([...series], '/series/abc')).toBe('/series');
    expect(selectedNavigationPath([...dlcs], '/games/abc/dlcs')).toBe('/dlcs');
    expect(selectedNavigationPath([...dlcs], '/games/abc/dlcs/extra')).toBeUndefined();
  });

  it('prefers absolute paths and joins relative segments', () => {
    expect(resolveNavigationPath({ titleKey: 'gamesKey', path: '/games', segment: 'ignored' }, '/tier')).toBe('/games');
    expect(resolveNavigationPath({ titleKey: 'gamesKey', segment: 'games' }, '/tier')).toBe('/tier/games');
  });
  it.each([
    ['/dlcs', '/dlcs'], ['/dlcs/abc', '/dlcs'],
    ['/dlcs/[id]', '/dlcs'], ['/dlcs/abc/', '/dlcs'],
    ['/games/abc/dlcs', '/dlcs'], ['/games/abc/dlcs/', '/dlcs'],
    ['/games/dlcs/abc', '/games'], ['/games/dlcs/[id]', '/games'],
    ['/games/dlcs/abc/', '/games'], ['/games/dlcsextra', '/games'],
    ['/series', '/series'], ['/series/abc', '/series'],
    ['/series/[id]', '/series'], ['/series/abc/', '/series'],
    ['/seriesextra', undefined], ['/gamesbacklog', undefined],
    ['/games/abc', '/games'], ['/games/[id]', '/games'],
    ['/video/abc', '/games'], ['/video/[id]', '/games'],
    ['/playlist/abc', '/games'], ['/playlist/[id]', '/games'],
    ['/companies/abc', '/companies'], ['/companies/[id]', '/companies'],
    ['/games/series/abc', '/games'], ['/games/series/[id]', '/games'],
    ['/tier/games/details', '/tier/games'], ['/tier', undefined],
    ['/unrelated', undefined], ['/tier/gamesextra', undefined],
    ['/games/abc/', '/games'], ['/video/abc/', '/games'],
    ['/playlist/abc/', '/games'], ['/companies/abc/', '/companies'],
  ])('selects one leaf for %s', (pathname, expected) => {
    expect(selectedNavigationPath(NavigationMenu(), pathname)).toBe(expected);
  });
});
