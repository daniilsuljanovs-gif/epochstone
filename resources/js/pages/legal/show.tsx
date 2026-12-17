import { usePage } from '@inertiajs/react';
import PageHead from '@/components/page-head';

/**
 * Legal pages and About Us. The HTML comes from resources/views/legal/*.blade.php,
 * rendered on the server with values from site.config.php.
 */
export default function LegalPage({
    slug,
    title,
    html,
    meta,
}: {
    slug: string;
    title: string;
    html: string;
    meta?: { title: string; description: string };
}) {
    const { site } = usePage().props;
    const isAbout = slug === 'about';

    return (
        <>
            <PageHead
                title={meta?.title ?? title}
                description={
                    meta?.description ??
                    `${title} of ${site.name}, operated by ${site.company.name}.`
                }
            />
            <article
                className={`mx-auto px-4 py-12 sm:px-6 ${isAbout ? 'max-w-6xl' : 'max-w-3xl'}`}
            >
                <h1 className="text-4xl uppercase sm:text-6xl">{title}</h1>
                <div
                    className="legal-content mt-6"
                    dangerouslySetInnerHTML={{ __html: html }}
                />
            </article>
        </>
    );
}
