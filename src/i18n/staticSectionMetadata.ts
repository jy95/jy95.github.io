import { contentMetadata, resolveLocale } from '@/i18n/metadata';
import { getPathname } from '@/i18n/routing';
import enMessages from '../../messages/en.json';
import frMessages from '../../messages/fr.json';

import type { Metadata } from 'next';

type Section = keyof typeof enMessages.pageMetadata;

const sectionPaths = {
    backlog: '/backlog', companies: '/companies', links: '/links', tier: '/tier',
    tierGames: '/tier/games', tierBacklog: '/tier/backlog', tierTests: '/tier/tests',
    dlcs: '/dlcs', series: '/series', games: '/games', planning: '/planning',
    tests: '/tests', stats: '/stats', selection: '/selection',
} as const;

type SectionPath = typeof sectionPaths[keyof typeof sectionPaths];
const sectionPathByKey = new Map<Section, SectionPath>(
    Object.entries(sectionPaths) as [Section, SectionPath][]
);

export function staticSectionMetadata(
    rawLocale: string,
    section: Section,
    pathname: SectionPath | '/games/random' = sectionPathByKey.get(section) ?? '/games'
): Metadata {
    const locale = resolveLocale(rawLocale);
    const messages = locale === 'en' ? enMessages : frMessages;
    const { title, description } = messages.pageMetadata[section];

    return {
        ...contentMetadata(locale, language => getPathname({ locale: language, href: pathname }), title, description),
        // Selection depends on local storage/query state; random immediately navigates away.
        ...(section === 'selection' || pathname === '/games/random' ? { robots: { index: false, follow: true } } : {}),
    };
}
