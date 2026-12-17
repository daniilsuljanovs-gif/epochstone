import { usePage } from '@inertiajs/react';
import PackageGrid from '@/components/package-grid';
import type { CustomAmount, Package } from '@/types';
import PageHead from '@/components/page-head';

/** Texts of the page: content/account.php → shop ({coin} is the currency name). */
type ShopCopy = {
    title: string;
    meta_description: string;
    heading: string;
    lead: string;
};

export default function Shop({
    packages,
    customAmount,
    copy,
}: {
    packages: Package[];
    customAmount: CustomAmount;
    copy: ShopCopy;
}) {
    const { site } = usePage().props;
    const fill = (text: string) => text.replaceAll('{coin}', site.coin.name);

    return (
        <>
            <PageHead
                title={copy.title}
                description={fill(copy.meta_description)}
            />
            <div className="relative isolate overflow-hidden border-b border-edge scene-sky">
                <picture>
                    <img
                        src="/img/landing/hangar-bay.webp"
                        srcSet="/img/landing/hangar-bay-960.webp 960w, /img/landing/hangar-bay.webp 1920w"
                        sizes="100vw"
                        alt=""
                        width={1920}
                        height={1080}
                        fetchPriority="high"
                        className="absolute inset-0 -z-10 size-full object-cover opacity-40"
                    />
                </picture>
                <div className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-gradient-to-t from-canvas to-transparent" />
                <div className="mx-auto max-w-6xl px-4 pt-14 pb-12 sm:px-6 sm:pt-20">
                    <h1 className="text-[clamp(3rem,9vw,6.5rem)] leading-[0.9] uppercase">
                        {fill(copy.heading)}
                    </h1>
                    <p className="mt-5 max-w-2xl text-lg text-dim">
                        {fill(copy.lead)}
                    </p>
                </div>
            </div>
            <section className="mx-auto max-w-6xl px-4 py-12">
                <PackageGrid packages={packages} customAmount={customAmount} />
            </section>
        </>
    );
}
