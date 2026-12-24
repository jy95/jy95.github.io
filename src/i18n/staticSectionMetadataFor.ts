import { staticSectionMetadata } from './staticSectionMetadata';

type Section = Parameters<typeof staticSectionMetadata>[1];
type SectionPath = Parameters<typeof staticSectionMetadata>[2];
type StaticSectionMetadataProps = { params: Promise<{ locale: string }> };

export function staticSectionMetadataFor(section: Section, pathname?: SectionPath) {
    return async ({ params }: StaticSectionMetadataProps) =>
        staticSectionMetadata((await params).locale, section, pathname);
}
