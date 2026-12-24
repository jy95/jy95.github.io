import { describe, it, expect, vi } from 'vitest';

vi.mock('next-intl/navigation', () => import('../test/mocks/nextIntlNavigation'));

import { routing } from './routing';

describe('i18n routing config', () => {
    it('supports exactly fr and en locales', () => {
        expect(routing.locales).toEqual(['fr', 'en']);
    });

    it('defaults to fr', () => {
        expect(routing.defaultLocale).toBe('fr');
    });

    it('uses as-needed locale prefixing', () => {
        expect(routing.localePrefix).toBe('as-needed');
    });

    it('registers the standardized series and DLC routes without their former paths', () => {
        expect(routing.pathnames).toHaveProperty('/series');
        expect(routing.pathnames).toHaveProperty('/series/[id]');
        expect(routing.pathnames).toHaveProperty('/dlcs');
        expect(routing.pathnames).toHaveProperty('/games/[id]/dlcs');
        expect(routing.pathnames).toHaveProperty('/dlcs/[id]');
        expect(routing.pathnames).toHaveProperty('/games/[id]');
        expect(routing.pathnames).toHaveProperty('/planning/[id]');
        expect(routing.pathnames).toHaveProperty('/backlog/[id]');
        expect(routing.pathnames).not.toHaveProperty('/games/series');
        expect(routing.pathnames).not.toHaveProperty('/games/series/[id]');
        expect(routing.pathnames).not.toHaveProperty('/games/dlcs');
        expect(routing.pathnames).not.toHaveProperty('/games/dlcs/[id]');
        expect(Object.keys(routing.pathnames)).not.toHaveLength(0);
    });
});
