import { Award, Check, Hammer, Layers, Lock, Mountain } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import PageHead from '@/components/page-head';
import {
    ProgressBar,
    SignInHint,
    TintedSprite,
    WorldIntro,
    rankColors,
} from '@/components/world/world-ui';
import { fillCopy, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import type {
    Achievement,
    Achievements,
    Honour,
    PageCopy,
    RankKey,
} from '@/types/world';

const groupIcons: Record<string, LucideIcon> = {
    Ages: Layers,
    Work: Hammer,
    Stone: Mountain,
};

const rankOrder: RankKey[] = ['bronze', 'silver', 'gold', 'diamond'];

function reachedIndex(achievement: Achievement): number {
    const rank = achievement.progress?.rank;

    return rank ? rankOrder.indexOf(rank) : -1;
}

/** What a rank gives, read from the first achievement ("Title: X" becomes "a title"). */
function rankLegend(list: Achievement[]): Record<RankKey, string> {
    const legend = {} as Record<RankKey, string>;
    for (const tier of list[0]?.tiers ?? []) {
        legend[tier.rank] = tier.reward_label.replace(/Title: .+$/, 'a title');
    }

    return legend;
}

export default function AchievementsPage({
    achievements,
}: {
    achievements: Achievements;
}) {
    const { ranks, groups, list, honours, copy } = achievements;
    const legend = rankLegend(list);

    return (
        <>
            <PageHead title={copy.title} description={copy.meta_description} />

            <WorldIntro
                title={copy.title}
                intro={copy.intro}
                current="/achievements"
                backdrop={{
                    src: '/game/eras/era-20.webp',
                    srcSet: '/game/eras/era-20-960.webp 960w, /game/eras/era-20.webp 1920w',
                    width: 1920,
                    height: 1080,
                }}
            />

            <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6">
                <dl className="grid gap-px border border-edge bg-edge sm:grid-cols-2 lg:grid-cols-4">
                    {rankOrder.map((rank) => (
                        <div key={rank} className="bg-canvas px-5 py-4">
                            <dt className="flex items-center gap-2 font-display text-2xl">
                                <span
                                    className="size-3 rotate-45"
                                    style={{
                                        backgroundColor: rankColors[rank],
                                    }}
                                    aria-hidden="true"
                                />
                                <span style={{ color: rankColors[rank] }}>
                                    {ranks[rank]}
                                </span>
                            </dt>
                            <dd className="mt-1 text-[0.9375rem] text-dim">
                                {legend[rank]}
                            </dd>
                        </div>
                    ))}
                </dl>

                <div className="mt-8">
                    <SignInHint text={copy.sign_in} />
                </div>

                {groups.map((group) => {
                    const items = list.filter((a) => a.group === group);
                    const Icon = groupIcons[group] ?? Award;

                    return (
                        <section
                            key={group}
                            aria-labelledby={`group-${group}`}
                            className="grid gap-x-10 border-b border-edge pt-12 lg:grid-cols-12"
                        >
                            <h2
                                id={`group-${group}`}
                                className="flex items-center gap-3 self-start text-4xl uppercase sm:text-5xl lg:sticky lg:top-24 lg:col-span-3 lg:pt-8 lg:text-[clamp(1.75rem,3.1vw,2.6rem)]"
                            >
                                <Icon
                                    className="size-7 shrink-0 text-brand"
                                    aria-hidden="true"
                                />
                                {group}
                            </h2>
                            <div className="divide-y divide-edge lg:col-span-9">
                                {items.map((achievement) => (
                                    <AchievementCard
                                        key={achievement.key}
                                        achievement={achievement}
                                        ranks={ranks}
                                        copy={copy}
                                        icon={Icon}
                                    />
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>

            <Honours honours={honours} copy={copy} />
        </>
    );
}

function Badge({
    icon: Icon,
    rank,
    image,
    locked,
}: {
    icon: LucideIcon;
    rank: RankKey | null;
    image: string | null;
    locked: boolean;
}) {
    const metal = rank ? rankColors[rank] : null;

    if (image) {
        // the badge art; the reached rank shows as a coloured glow, not reached yet is dimmed
        return (
            <span className="relative size-20 shrink-0" aria-hidden="true">
                <span
                    className="absolute inset-1 rounded-full"
                    style={{
                        background: `radial-gradient(circle at 50% 40%, color-mix(in srgb, ${metal ?? 'var(--color-dim)'} 25%, transparent), color-mix(in srgb, var(--color-panel) 90%, transparent) 70%)`,
                        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${metal ?? 'var(--color-dim)'} 33%, transparent)`,
                    }}
                />
                <img
                    src={image}
                    alt=""
                    width={128}
                    height={128}
                    loading="lazy"
                    className={cn(
                        'relative size-20 object-contain',
                        locked && 'opacity-85 brightness-125 saturate-[0.35]',
                    )}
                    style={
                        metal
                            ? {
                                  filter: `drop-shadow(0 0 12px color-mix(in srgb, ${metal} 66%, transparent))`,
                              }
                            : undefined
                    }
                />
                {metal && (
                    <span
                        className="absolute right-0 bottom-0 size-4 border-2 border-canvas"
                        style={{ backgroundColor: metal }}
                    />
                )}
            </span>
        );
    }

    return (
        <span
            className="relative flex size-16 shrink-0 items-center justify-center"
            aria-hidden="true"
        >
            <span
                className="absolute inset-0 [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]"
                style={{ backgroundColor: metal ?? 'var(--color-edge)' }}
            />
            <span
                className="absolute inset-[3px] bg-panel [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]"
                style={
                    metal
                        ? {
                              background: `radial-gradient(circle at 50% 30%, color-mix(in srgb, ${metal} 33%, transparent), var(--color-panel) 70%)`,
                          }
                        : undefined
                }
            />
            <Icon
                className="relative size-6"
                style={{ color: metal ?? 'var(--color-dim)' }}
            />
        </span>
    );
}

function AchievementCard({
    achievement,
    ranks,
    copy,
    icon,
}: {
    achievement: Achievement;
    ranks: Record<RankKey, string>;
    copy: PageCopy;
    icon: LucideIcon;
}) {
    const reached = reachedIndex(achievement);
    const progress = achievement.progress;
    const nextTier =
        progress && progress.next_target !== null
            ? achievement.tiers.find((t) => t.target === progress.next_target)
            : undefined;

    return (
        <article
            className="grid gap-x-8 gap-y-5 py-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            aria-labelledby={`ach-${achievement.key}`}
            data-test="achievement"
            data-key={achievement.key}
            data-rank={progress?.rank ?? undefined}
        >
            <div className="flex gap-5">
                <Badge
                    icon={icon}
                    rank={progress?.rank ?? null}
                    image={achievement.badge}
                    locked={progress !== null && progress.rank === null}
                />
                <div className="min-w-0">
                    <h3
                        id={`ach-${achievement.key}`}
                        className="text-3xl tracking-wide uppercase md:text-2xl xl:text-3xl"
                    >
                        {achievement.title}
                    </h3>
                    <p className="mt-1 text-[0.9375rem] text-dim">
                        {achievement.description}
                    </p>
                </div>
            </div>

            <div>
                <ol className="grid grid-cols-2 gap-px bg-edge sm:grid-cols-4">
                    {achievement.tiers.map((tier, i) => {
                        const isReached = progress !== null && i <= reached;
                        const color = rankColors[tier.rank];

                        return (
                            <li
                                key={tier.rank}
                                className={cn(
                                    'flex flex-col gap-0.5 border-t-2 bg-canvas px-3 py-3',
                                    progress !== null &&
                                        !isReached &&
                                        'opacity-60',
                                )}
                                style={{
                                    borderTopColor: isReached
                                        ? color
                                        : 'var(--color-edge)',
                                }}
                                data-reached={isReached ? 'true' : undefined}
                            >
                                <span
                                    className="flex items-center gap-1.5 text-sm font-semibold"
                                    style={{ color }}
                                >
                                    {ranks[tier.rank]}
                                    {isReached && (
                                        <Check
                                            className="size-3.5"
                                            aria-label={copy.reached}
                                        />
                                    )}
                                </span>
                                <span className="font-display text-2xl leading-none font-extrabold tabular-nums">
                                    {formatNumber(tier.target)}
                                </span>
                                <span className="text-xs leading-snug text-dim">
                                    {tier.reward_label}
                                </span>
                            </li>
                        );
                    })}
                </ol>

                {progress && nextTier && (
                    <ProgressBar
                        className="mt-4"
                        value={progress.value}
                        max={nextTier.target}
                        tone={rankColors[nextTier.rank]}
                        label={fillCopy(copy.progress_label, {
                            title: achievement.title,
                            rank: ranks[nextTier.rank],
                        })}
                    />
                )}
                {progress && !nextTier && reached === rankOrder.length - 1 && (
                    <p
                        className="mt-4 text-sm font-semibold"
                        style={{ color: rankColors.diamond }}
                    >
                        {copy.all_ranks}
                    </p>
                )}
            </div>
        </article>
    );
}

/** Own art when it exists, otherwise the base sprite recoloured in the honour colours. */
function HonourImage({ honour, muted }: { honour: Honour; muted: boolean }) {
    const guess = `/img/skins/skin-${honour.key}.webp`;
    const [src, setSrc] = useState<string | null>(
        honour.image === undefined ? guess : honour.image,
    );

    if (src) {
        return (
            <img
                src={src}
                alt=""
                width={112}
                height={112}
                loading="lazy"
                onError={() => setSrc(null)}
                className={cn('size-28 object-contain', muted && 'opacity-80')}
                style={{
                    filter: `drop-shadow(0 0 16px color-mix(in srgb, ${honour.trail} 40%, transparent))`,
                }}
            />
        );
    }

    return (
        <TintedSprite
            color={honour.color}
            glow={honour.trail}
            muted={muted}
            size={112}
        />
    );
}

function Honours({ honours, copy }: { honours: Honour[]; copy: PageCopy }) {
    if (honours.length === 0) {
        return null;
    }

    return (
        <section
            id="honours"
            aria-labelledby="honours-title"
            className="mx-auto mt-24 max-w-6xl scroll-mt-24 px-4 sm:px-6"
        >
            <div className="grid gap-6 border-t border-brand/40 pt-12 lg:grid-cols-12">
                <h2
                    id="honours-title"
                    className="text-5xl uppercase sm:text-6xl lg:col-span-5"
                >
                    {copy.honours_title}
                </h2>
                <p className="max-w-[60ch] text-lg text-dim lg:col-span-7 lg:pt-2">
                    {fillCopy(copy.honours_lead, { honours: honours.length })}
                </p>
            </div>

            <ul className="mt-10 grid gap-px border border-edge bg-edge sm:grid-cols-2 lg:grid-cols-3">
                {honours.map((honour) => {
                    const owned = honour.owned === true;

                    return (
                        <li
                            key={honour.key}
                            className="flex gap-5 bg-canvas p-6"
                            data-test="honour"
                        >
                            <HonourImage honour={honour} muted={!owned} />
                            <div className="min-w-0">
                                <h3 className="text-2xl tracking-wide uppercase md:text-lg xl:text-2xl">
                                    {honour.title}
                                </h3>
                                <p className="mt-1 text-[0.9375rem] text-dim">
                                    {honour.description}
                                </p>
                                <p className="mt-3 flex items-start gap-2 text-[0.9375rem] font-semibold">
                                    {owned ? (
                                        <Check
                                            className="mt-1 size-4 shrink-0 text-brand"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Lock
                                            className="mt-1 size-4 shrink-0 text-dim"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span>
                                        <span className="sr-only">
                                            {owned
                                                ? copy.earned_sr
                                                : copy.unlocks_sr}
                                        </span>
                                        {honour.condition_label}
                                    </span>
                                </p>
                                <p className="mt-1 text-sm text-dim">
                                    {owned ? copy.earned : copy.not_for_sale}
                                </p>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
