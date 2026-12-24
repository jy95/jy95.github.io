import { locale } from 'next/root-params';

import { staticSectionMetadata } from './staticSectionMetadata';

type Section = Parameters<typeof staticSectionMetadata>[1];
type SectionPath = Parameters<typeof staticSectionMetadata>[2];

export function staticSectionMetadataFor(section: Section, pathname?: SectionPath) {
    return async () => staticSectionMetadata(await locale(), section, pathname);
}
