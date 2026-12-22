import type { Thing, WithContext } from "schema-dts";

type Props = {
    data: WithContext<Thing>;
};

export default function JsonLd({ data }: Props) {
    const serializedData = JSON.stringify(data).replace(/</g, "\\u003c");

    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializedData }}
        />
    );
}
