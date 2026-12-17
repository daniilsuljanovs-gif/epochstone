import { Head } from '@inertiajs/react';

/**
 * Title and meta description of a page. The description replaces the default
 * one from app.blade.php (same head-key "description").
 */
export default function PageHead({
    title,
    description,
}: {
    title: string;
    description: string;
}) {
    return (
        <Head title={title}>
            <meta
                name="description"
                content={description}
                head-key="description"
            />
        </Head>
    );
}
