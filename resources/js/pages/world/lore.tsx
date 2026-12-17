import { Link } from '@inertiajs/react';
import { Fragment, useEffect, useState } from 'react';
import PageHead from '@/components/page-head';
import { WorldIntro } from '@/components/world/world-ui';
import { Button } from '@/components/ui/button';
import { ECON } from '@/game/epochstone/economy';
import { cn } from '@/lib/utils';
import type { Lore } from '@/types/world';

const toolImage = (n: number) =>
    `/game/tools/tool-${String(n).padStart(2, '0')}.webp`;

/**
 * Highlights the chapter being read in the table of contents: the last one whose
 * top has passed 30% of the viewport height. None above the first chapter.
 */
function useActiveChapter(ids: string[]): string | null {
    const [active, setActive] = useState<string | null>(null);
    const key = ids.join(',');

    useEffect(() => {
        let frame = 0;
        const update = () => {
            frame = 0;
            const line = window.innerHeight * 0.3;
            let current: string | null = null;
            for (const id of key.split(',')) {
                const el = document.getElementById(id);
                if (el && el.getBoundingClientRect().top <= line) {
                    current = id;
                }
            }
            setActive(current);
        };
        const onScroll = () => {
            frame ||= requestAnimationFrame(update);
        };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, [key]);

    return active;
}

export default function LorePage({ lore }: { lore: Lore }) {
    const guide = lore.ages_reference;
    const ids = [
        ...lore.chapters.map((c) => c.id),
        ...(guide ? ['ages-reference'] : []),
    ];
    const active = useActiveChapter(ids);

    return (
        <>
            <PageHead
                title={lore.meta.title}
                description={lore.meta.description}
            />

            <WorldIntro
                title={lore.title}
                intro={lore.intro}
                current="/lore"
                backdrop={{
                    src: '/img/site-bg.webp',
                    srcSet: '/img/site-bg-960.webp 960w, /img/site-bg.webp 1920w',
                    avifSrcSet:
                        '/img/site-bg-960.avif 960w, /img/site-bg.avif 1920w',
                    width: 1920,
                    height: 1080,
                }}
            />

            <div className="mx-auto grid max-w-6xl gap-x-10 px-4 pt-12 sm:px-6 lg:grid-cols-12 lg:pt-16">
                <aside className="lg:col-span-3">
                    <nav
                        aria-label="Chapters"
                        className="border-b border-edge pb-8 lg:sticky lg:top-24 lg:border-0 lg:pb-0"
                    >
                        <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-1">
                            {lore.chapters.map((chapter) => (
                                <li key={chapter.id}>
                                    <a
                                        href={`#${chapter.id}`}
                                        aria-current={
                                            active === chapter.id
                                                ? 'location'
                                                : undefined
                                        }
                                        className={cn(
                                            'group flex items-baseline gap-3 border-l-2 py-1.5 pl-3 text-[0.9375rem] transition-colors',
                                            active === chapter.id
                                                ? 'border-brand text-ink'
                                                : 'border-edge text-dim hover:text-ink',
                                        )}
                                    >
                                        <span className="w-7 shrink-0 font-display text-lg font-extrabold text-brand">
                                            {chapter.numeral}
                                        </span>
                                        {chapter.title}
                                    </a>
                                </li>
                            ))}
                            {guide && (
                                <li>
                                    <a
                                        href="#ages-reference"
                                        aria-current={
                                            active === 'ages-reference'
                                                ? 'location'
                                                : undefined
                                        }
                                        className={cn(
                                            'mt-3 flex items-baseline gap-3 border-l-2 py-1.5 pl-3 text-[0.9375rem] transition-colors',
                                            active === 'ages-reference'
                                                ? 'border-brand text-ink'
                                                : 'border-edge text-dim hover:text-ink',
                                        )}
                                    >
                                        <span className="w-7 shrink-0" />
                                        {guide.title}
                                    </a>
                                </li>
                            )}
                        </ol>
                    </nav>
                </aside>

                <div className="lg:col-span-9">
                    {lore.chapters.map((chapter, index) => (
                        <Fragment key={chapter.id}>
                            <section
                                id={chapter.id}
                                aria-labelledby={`${chapter.id}-title`}
                                className={cn(
                                    'grid scroll-mt-24 gap-x-10 py-12 lg:grid-cols-9 lg:py-16',
                                    index > 0 && 'border-t border-edge/60',
                                )}
                            >
                                <div className="lg:col-span-6">
                                    <h2
                                        id={`${chapter.id}-title`}
                                        className="text-4xl uppercase sm:text-5xl"
                                    >
                                        <span className="sr-only">
                                            Chapter {chapter.numeral}:{' '}
                                        </span>
                                        {chapter.title}
                                    </h2>
                                    {chapter.paragraphs.map((text, i) => (
                                        <p
                                            key={i}
                                            className={cn(
                                                'mt-6 max-w-[62ch] text-[1.1875rem] leading-[1.75] text-ink/90',
                                                i === 0 && 'drop-cap',
                                            )}
                                        >
                                            {text}
                                        </p>
                                    ))}
                                </div>
                                <div
                                    className="relative hidden lg:col-span-3 lg:block"
                                    aria-hidden="true"
                                >
                                    <span className="lore-numeral block font-display text-[8rem] leading-none font-black">
                                        {chapter.numeral}
                                    </span>
                                    {chapter.tool && (
                                        <img
                                            src={toolImage(chapter.tool)}
                                            alt=""
                                            width={160}
                                            height={160}
                                            loading="lazy"
                                            className="-mt-16 ml-8 size-40 object-contain drop-shadow-[0_0_28px_color-mix(in_srgb,var(--color-brand-2)_25%,transparent)]"
                                        />
                                    )}
                                </div>
                            </section>

                            {lore.figures
                                ?.filter(
                                    (figure) => figure.after === chapter.id,
                                )
                                .map((figure) => (
                                    <figure key={figure.src} className="pb-4">
                                        <picture>
                                            <img
                                                src={figure.src}
                                                srcSet={`${figure.small} 800w, ${figure.src} 1600w`}
                                                sizes="(min-width: 1152px) 830px, 100vw"
                                                alt={figure.alt}
                                                width={1600}
                                                height={900}
                                                loading="lazy"
                                                decoding="async"
                                                onError={(event) =>
                                                    event.currentTarget
                                                        .closest('figure')
                                                        ?.setAttribute(
                                                            'hidden',
                                                            '',
                                                        )
                                                }
                                                className="aspect-video w-full border border-edge object-cover"
                                            />
                                        </picture>
                                        <figcaption className="mt-3 text-sm text-dim">
                                            {figure.caption}
                                        </figcaption>
                                    </figure>
                                ))}
                        </Fragment>
                    ))}
                </div>
            </div>

            {guide && <AgesReference guide={guide} />}

            <div className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
                <div className="flex flex-col gap-6 border-t border-edge pt-10 sm:flex-row sm:items-center sm:justify-between">
                    <p className="max-w-[55ch] text-lg text-dim">
                        The story goes on in the current season.
                    </p>
                    <div className="flex shrink-0 gap-3">
                        <Button asChild size="lg">
                            <Link href="/seasons">See the season</Link>
                        </Button>
                        <Button asChild size="lg" variant="outline">
                            <Link href="/play">Play</Link>
                        </Button>
                    </div>
                </div>
            </div>
        </>
    );
}

function AgesReference({
    guide,
}: {
    guide: NonNullable<Lore['ages_reference']>;
}) {
    const rows = ECON.ages.map((age) => ({
        key: String(age.n),
        cells: [
            `${age.n}. ${age.name}`,
            age.tool,
            age.workers.join(', '),
            age.opens
                ? (guide.events[age.opens] ?? age.opens)
                : guide.no_event,
        ],
    }));
    rows.push({ key: 'deep', cells: guide.deep_row });

    return (
        <section
            id="ages-reference"
            aria-labelledby="ages-reference-title"
            className="mx-auto mt-12 max-w-6xl scroll-mt-24 px-4 sm:px-6"
        >
            <div className="grid gap-6 border-t border-brand/40 pt-12 lg:grid-cols-12">
                <h2
                    id="ages-reference-title"
                    className="text-5xl uppercase sm:text-6xl lg:col-span-5"
                >
                    {guide.title}
                </h2>
                <p className="max-w-[60ch] text-lg text-dim lg:col-span-7 lg:pt-2">
                    {guide.intro}
                </p>
            </div>

            <div className="mt-10 overflow-x-auto border border-edge">
                <table className="w-full min-w-[44rem] border-collapse text-left text-[0.9375rem]">
                    <thead>
                        <tr className="bg-edge/40 text-xs tracking-wide text-dim uppercase">
                            {guide.columns.map((column) => (
                                <th
                                    key={column}
                                    scope="col"
                                    className="px-4 py-3 font-semibold"
                                >
                                    {column}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr
                                key={row.key}
                                className="border-t border-edge align-top"
                                data-test="ages-reference-row"
                            >
                                {row.cells.map((cell, i) => (
                                    <td
                                        key={i}
                                        className={cn(
                                            'px-4 py-3',
                                            i === 0
                                                ? 'font-semibold text-ink'
                                                : 'text-dim',
                                        )}
                                    >
                                        {cell}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
