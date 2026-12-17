import { Link } from '@inertiajs/react';
import { Check } from 'lucide-react';
import PageHead from '@/components/page-head';
import {
    ProgressBar,
    RewardIcon,
    SeasonPointMark,
    SignInHint,
    WorldIntro,
} from '@/components/world/world-ui';
import { fillCopy, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Season } from '@/types/world';

type Step = Season['track'][number];

function stepState(step: Step, season: Season) {
    const progress = season.progress;
    if (!progress) {
        return 'open' as const;
    }
    if (progress.claimed_steps.includes(step.step)) {
        return 'claimed' as const;
    }

    return progress.points >= step.points
        ? ('reached' as const)
        : ('ahead' as const);
}

export default function SeasonsPage({ season }: { season: Season }) {
    const last = season.track[season.track.length - 1];
    const copy = season.copy;
    const progress = season.progress;
    const next = progress
        ? season.track.find((s) => s.points > progress.points)
        : undefined;

    return (
        <>
            <PageHead
                title={copy.meta_title}
                description={copy.meta_description}
            />

            <WorldIntro
                title={copy.title}
                intro={copy.intro}
                current="/seasons"
                backdrop={
                    season.image
                        ? {
                              src: season.image,
                              srcSet: `${season.image.replace('.webp', '-960.webp')} 960w, ${season.image} 1920w`,
                              width: 1920,
                              height: 1080,
                          }
                        : undefined
                }
            />

            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <section
                    aria-labelledby="season-title"
                    className="relative isolate -mt-6 overflow-hidden border border-edge bg-panel/70 px-6 py-10 sm:px-10 sm:py-12"
                    data-test="current-season"
                >
                    {season.image && (
                        <div
                            className="absolute inset-y-0 right-0 -z-20 w-full lg:w-3/4"
                            aria-hidden="true"
                        >
                            <img
                                src={season.image}
                                srcSet={`${season.image.replace('.webp', '-960.webp')} 960w, ${season.image} 1920w`}
                                sizes="(min-width: 1152px) 860px, 100vw"
                                alt=""
                                width={1920}
                                height={1080}
                                className="size-full object-cover opacity-55"
                            />
                            <div className="absolute inset-0 bg-gradient-to-r from-panel via-panel/75 to-transparent" />
                            <div className="absolute inset-0 bg-gradient-to-t from-panel/90 via-transparent to-transparent lg:hidden" />
                        </div>
                    )}
                    <div
                        className="absolute inset-x-0 bottom-0 -z-10 h-full"
                        style={{
                            background:
                                'radial-gradient(70% 90% at 75% 120%, color-mix(in srgb, var(--color-brand) 28%, transparent), transparent 60%), radial-gradient(40% 60% at 90% 110%, color-mix(in srgb, var(--color-brand-soft) 18%, transparent), transparent 70%)',
                        }}
                        aria-hidden="true"
                    />
                    <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
                        <div className="lg:col-span-8">
                            <p className="inline-flex items-center gap-2 border border-brand/60 px-2.5 py-0.5 text-sm font-semibold text-brand">
                                <span
                                    className="size-1.5 bg-brand"
                                    aria-hidden="true"
                                />
                                {copy.current_label}
                            </p>
                            <h2
                                id="season-title"
                                className="mt-5 text-5xl uppercase sm:text-7xl"
                            >
                                {season.name}
                            </h2>
                            <p className="mt-5 max-w-[58ch] text-lg text-ink/90">
                                {season.theme}
                            </p>
                        </div>
                        <dl className="grid gap-4 text-[0.9375rem] sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1">
                            <div className="border-l-2 border-edge pl-4">
                                <dt className="text-dim">
                                    {copy.schedule_label}
                                </dt>
                                <dd className="font-semibold">{season.ends}</dd>
                            </div>
                            <div className="border-l-2 border-edge pl-4">
                                <dt className="text-dim">{copy.track_label}</dt>
                                <dd className="font-semibold">
                                    {copy.track_value}
                                </dd>
                            </div>
                            <div className="border-l-2 border-edge pl-4">
                                <dt className="text-dim">
                                    {copy.points_title}
                                </dt>
                                <dd className="font-semibold">
                                    {copy.points_from}{' '}
                                    <Link
                                        href="/missions"
                                        className="text-brand underline underline-offset-4"
                                    >
                                        {copy.points_link}
                                    </Link>{' '}
                                    {copy.points_and}
                                </dd>
                            </div>
                        </dl>
                    </div>
                </section>

                <section
                    aria-labelledby="track-title"
                    className="pt-20"
                    data-test="season-track"
                >
                    <div className="grid gap-6 lg:grid-cols-12">
                        <h2
                            id="track-title"
                            className="text-5xl uppercase sm:text-6xl lg:col-span-5"
                        >
                            {copy.track_title}
                        </h2>
                        <p className="max-w-[60ch] text-lg text-dim lg:col-span-7 lg:pt-2">
                            {copy.track_lead}
                        </p>
                    </div>

                    {progress ? (
                        <div
                            className="mt-8 max-w-xl"
                            data-test="season-progress"
                        >
                            <p className="flex items-center gap-2 font-semibold">
                                <SeasonPointMark className="size-3.5" />
                                {fillCopy(copy.progress_total, {
                                    n: formatNumber(progress.points),
                                })}
                            </p>
                            {next ? (
                                <ProgressBar
                                    className="mt-2"
                                    value={progress.points}
                                    max={next.points}
                                    label={fillCopy(copy.progress_bar, {
                                        step: next.step,
                                    })}
                                />
                            ) : (
                                <p className="mt-1 text-dim">
                                    {copy.all_reached}
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="mt-8">
                            <SignInHint text={copy.sign_in} />
                        </div>
                    )}

                    <ol className="mt-10 grid border-t border-edge sm:grid-cols-2 lg:grid-cols-5">
                        {season.track.map((step) => {
                            const state = stepState(step, season);
                            const isLast = step.step === last.step;

                            return (
                                <li
                                    key={step.step}
                                    className={cn(
                                        'relative flex gap-4 border-b border-edge py-5 sm:pr-5 lg:flex-col lg:gap-3 lg:border-r lg:px-5 lg:py-6 lg:[&:nth-child(5n)]:border-r-0',
                                        isLast && 'bg-brand/[0.07]',
                                        state === 'ahead' && 'opacity-70',
                                    )}
                                    data-test="track-step"
                                    data-state={state}
                                >
                                    <div className="flex w-14 shrink-0 items-center justify-between lg:w-auto">
                                        <span
                                            className={cn(
                                                'font-display text-4xl leading-none font-black tabular-nums',
                                                state === 'claimed' ||
                                                    state === 'reached'
                                                    ? 'text-brand'
                                                    : 'text-ink',
                                            )}
                                        >
                                            {step.step}
                                        </span>
                                        <span className="hidden lg:block">
                                            {state === 'claimed' ? (
                                                <Check
                                                    className="size-5 text-brand"
                                                    aria-label={copy.claimed}
                                                />
                                            ) : (
                                                <RewardIcon
                                                    reward={step.reward}
                                                />
                                            )}
                                        </span>
                                    </div>
                                    <div>
                                        <p
                                            className={cn(
                                                'font-semibold',
                                                isLast &&
                                                    'font-display text-xl',
                                            )}
                                        >
                                            {step.reward_label}
                                        </p>
                                        <p className="mt-1 flex items-center gap-1.5 text-sm text-dim tabular-nums">
                                            <SeasonPointMark />
                                            {fillCopy(copy.step_points, {
                                                n: formatNumber(step.points),
                                            })}
                                        </p>
                                        {state === 'claimed' && (
                                            <p className="mt-1 text-sm font-semibold text-brand lg:hidden">
                                                {copy.claimed}
                                            </p>
                                        )}
                                        {state === 'reached' && (
                                            <p className="mt-1 text-sm font-semibold text-brand">
                                                {copy.reached}
                                            </p>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </section>

                <div className="grid gap-14 pt-20 lg:grid-cols-12">
                    <section
                        aria-labelledby="carry-title"
                        className="lg:col-span-5"
                    >
                        <h2
                            id="carry-title"
                            className="text-4xl uppercase sm:text-5xl"
                        >
                            {copy.carry_title}
                        </h2>
                        <p className="mt-5 max-w-[50ch] text-lg text-dim">
                            {season.carries_over}
                        </p>
                        <p className="mt-4 max-w-[50ch] text-[0.9375rem] text-dim">
                            {copy.rewards_note}
                        </p>
                    </section>

                    <section
                        aria-labelledby="next-title"
                        className="lg:col-span-7"
                    >
                        <h2
                            id="next-title"
                            className="text-4xl uppercase sm:text-5xl"
                        >
                            {copy.next_title}
                        </h2>
                        <p className="mt-5 max-w-[55ch] text-lg text-dim">
                            {copy.next_lead}
                        </p>
                        <ul className="mt-6 divide-y divide-edge border-y border-edge">
                            {season.next.map((item) => (
                                <li
                                    key={item.name}
                                    className="grid gap-2 py-5 sm:grid-cols-[1fr_auto] sm:gap-6"
                                >
                                    <div>
                                        <h3 className="text-2xl tracking-wide uppercase">
                                            {item.name}
                                        </h3>
                                        <p className="mt-1 text-dim">
                                            {item.text}
                                        </p>
                                    </div>
                                    <span className="self-start border border-edge px-2.5 py-0.5 text-sm text-dim">
                                        {item.status}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            </div>
        </>
    );
}
