import { Link, usePage } from '@inertiajs/react';
import {
    Award,
    Crosshair,
    Eye,
    Heart,
    Lock,
    Rocket,
    Sparkles,
    Wrench,
    Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ApiError, gameApi } from './api';
import { upgradeLevels } from './loadout';
import { sfx } from './sfx';
import type { SoundName } from './sfx';
import ShipLevel from './ShipLevel';
import type { Item, ItemType, State } from './types';

/**
 * Hangar before a run: spend the virtual currency on items with a fixed price and a known
 * effect. Every action is a server call; the response replaces the whole state.
 */
const sections: {
    key: string;
    type: ItemType;
    title: string;
    hint: string;
    award?: boolean;
}[] = [
    {
        key: 'upgrade',
        type: 'upgrade',
        title: 'Upgrades',
        hint: 'Permanent. Each level adds the effect shown.',
    },
    {
        key: 'weapon',
        type: 'weapon',
        title: 'Weapons',
        hint: 'Unlock once, equip one per run.',
    },
    {
        key: 'perk',
        type: 'perk',
        title: 'Perks',
        hint: 'Unlock once, always active.',
    },
    {
        key: 'skin',
        type: 'skin',
        title: 'Skins',
        hint: 'Look only, no stats. Preview a skin on your drone before you buy it.',
    },
    {
        key: 'honours',
        type: 'skin',
        award: true,
        title: 'Honours',
        hint: 'Earned only, never sold: honours skins come from Gold and Diamond achievement ranks, the season skin from the season track. They unlock automatically and have no monetary value.',
    },
    {
        key: 'life',
        type: 'life',
        title: 'Extra Life',
        hint: 'Used automatically when your hull breaks during a run.',
    },
];

export default function Hangar({
    state,
    onState,
    onStart,
}: {
    state: State;
    onState: (state: State) => void;
    onStart: () => void;
}) {
    const { site } = usePage().props;
    const coin = site.coin.name;
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<{ key: string; message: string } | null>(
        null,
    );
    const levels = upgradeLevels(state);
    const [previewKey, setPreviewKey] = useState<string>(state.loadout.skin);
    const preview =
        state.items.find((i) => i.key === previewKey && i.type === 'skin') ??
        state.items.find((i) => i.key === state.loadout.skin);

    const act = async (
        key: string,
        call: () => Promise<State>,
        sound?: SoundName,
    ) => {
        setBusy(key);
        setError(null);
        try {
            onState(await call());
            if (sound) {
                sfx(sound);
            }
        } catch (e) {
            setError({
                key,
                message:
                    e instanceof ApiError
                        ? e.message
                        : 'Something went wrong. Please try again.',
            });
        } finally {
            setBusy(null);
        }
    };

    const price = (value: number) =>
        value === 0 ? 'Free' : `${formatNumber(value)} ${coin}`;

    const actions = (item: Item, testSuffix = '') => {
        const owned = item.level > 0;
        const equipped =
            (item.type === 'weapon' && state.loadout.weapon === item.key) ||
            (item.type === 'skin' && state.loadout.skin === item.key);
        const tooExpensive =
            item.next_price !== null && item.next_price > state.balance;
        const disabled = busy !== null;

        if (item.award && !owned) {
            return (
                <span
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground"
                    data-test={`locked-${item.key}${testSuffix}`}
                >
                    <Lock className="size-3.5" /> {item.condition}
                </span>
            );
        }

        if ((item.type === 'weapon' || item.type === 'skin') && owned) {
            return equipped ? (
                <span className="text-sm font-medium text-teal-600 dark:text-teal-400">
                    Equipped
                </span>
            ) : (
                <Button
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    onClick={() =>
                        void act(item.key, () =>
                            gameApi.equip(
                                item.type as 'weapon' | 'skin',
                                item.key,
                            ),
                        )
                    }
                    data-test={`equip-${item.key}${testSuffix}`}
                >
                    Equip
                </Button>
            );
        }
        if (item.next_price === null) {
            const label =
                item.type === 'upgrade'
                    ? 'Max level'
                    : item.type === 'life'
                      ? 'Max stock'
                      : 'Active';

            return (
                <span className="text-sm font-medium text-muted-foreground">
                    {label}
                </span>
            );
        }

        return (
            <div className="flex items-center gap-2">
                {tooExpensive && (
                    <Link
                        href="/shop"
                        className="text-xs text-primary underline underline-offset-2"
                    >
                        Top up
                    </Link>
                )}
                <Button
                    size="sm"
                    disabled={disabled || tooExpensive}
                    onClick={() =>
                        void act(
                            item.key,
                            () => gameApi.purchase(item.key),
                            'purchase',
                        )
                    }
                    data-test={`buy-${item.key}${testSuffix}`}
                >
                    Buy · {price(item.next_price)}
                </Button>
            </div>
        );
    };

    return (
        <section className="space-y-6" data-test="hangar">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4">
                <div>
                    <h2 className="text-2xl font-bold">Hangar</h2>
                    <p className="text-sm text-muted-foreground">
                        Balance:{' '}
                        {state.coin_icon && (
                            <img
                                src={state.coin_icon}
                                width={20}
                                height={20}
                                loading="lazy"
                                alt=""
                                className="mr-1 inline-block size-5 align-text-bottom"
                            />
                        )}
                        <strong className="text-foreground" data-test="balance">
                            {formatNumber(state.balance)} {coin}
                        </strong>
                        {' · '}
                        <Link
                            href="/shop"
                            className="text-primary underline underline-offset-2"
                        >
                            Top up
                        </Link>
                        {' · '}
                        Best score: {formatNumber(state.best_score)}
                        {state.loadout.title && (
                            <>
                                {' · '}
                                Title:{' '}
                                <strong
                                    className="text-amber-600 dark:text-amber-300"
                                    data-test="hangar-title"
                                >
                                    {state.loadout.title}
                                </strong>
                            </>
                        )}
                    </p>
                </div>
                <Button size="lg" onClick={onStart} data-test="start-run">
                    <Rocket /> Start run
                </Button>
                <ShipLevel ship={state.ship} className="w-full" />
                <p className="w-full text-xs text-muted-foreground">
                    Ranked runs turn the crystals you collect into {coin}: up to{' '}
                    {formatNumber(state.earn.per_run_max)} per run and{' '}
                    {formatNumber(state.earn.per_day_max)} per day (UTC). Earned
                    today: {formatNumber(state.earn.today)}.
                </p>
            </div>

            <Cosmetics state={state} busy={busy} act={act} error={error} />

            {sections.map((section) => {
                const items = state.items.filter(
                    (i) =>
                        i.type === section.type &&
                        Boolean(i.award) === Boolean(section.award),
                );
                if (items.length === 0) {
                    return null;
                }

                return (
                    <div key={section.key} data-test={`shelf-${section.key}`}>
                        <h3 className="text-lg font-semibold">
                            {section.title}
                        </h3>
                        <p className="mb-3 text-sm text-muted-foreground">
                            {section.hint}
                        </p>
                        {section.key === 'skin' && preview && (
                            <SkinPreview
                                item={preview}
                                equipped={state.loadout.skin === preview.key}
                                action={actions(preview, '-preview')}
                            />
                        )}
                        <div className="grid gap-3 sm:grid-cols-2">
                            {items.map((item) => (
                                <article
                                    key={item.key}
                                    className="flex flex-col gap-2 rounded-lg border bg-card p-3"
                                    data-test={`item-${item.key}`}
                                >
                                    <div className="flex items-start gap-3">
                                        {item.type === 'skin' && item.award ? (
                                            <div
                                                className={cn(
                                                    'relative mt-0.5 size-14 shrink-0 rounded-md border bg-[#0b1024] p-0.5',
                                                    item.level === 0 &&
                                                        'opacity-60 grayscale-[60%]',
                                                )}
                                            >
                                                <ItemPicture
                                                    item={item}
                                                    size={52}
                                                    className="size-full object-contain"
                                                />
                                                {item.level === 0 && (
                                                    <Lock className="absolute right-0.5 bottom-0.5 size-3.5 text-slate-200" />
                                                )}
                                            </div>
                                        ) : item.type === 'skin' ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPreviewKey(item.key)
                                                }
                                                className={cn(
                                                    'mt-0.5 size-10 shrink-0 rounded-md border bg-[#0b1024] p-0.5',
                                                    preview?.key === item.key &&
                                                        'ring-2 ring-primary',
                                                )}
                                                aria-label={`Preview ${item.title}`}
                                            >
                                                <ItemPicture
                                                    item={item}
                                                    size={36}
                                                    className="size-full object-contain"
                                                />
                                            </button>
                                        ) : (
                                            <ItemPicture
                                                item={item}
                                                size={40}
                                                className="size-10 shrink-0"
                                            />
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                                <h4 className="font-medium">
                                                    {item.title}
                                                </h4>
                                                <Meta
                                                    item={item}
                                                    level={
                                                        levels[item.key] ??
                                                        item.level
                                                    }
                                                    lives={state.extra_lives}
                                                />
                                            </div>
                                            <p className="text-sm text-muted-foreground">
                                                {item.description}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-end gap-2">
                                        {item.type === 'skin' &&
                                            !item.award &&
                                            preview?.key !== item.key && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        setPreviewKey(item.key)
                                                    }
                                                    data-test={`preview-${item.key}`}
                                                >
                                                    <Eye /> Preview
                                                </Button>
                                            )}
                                        {actions(item)}
                                    </div>
                                    {error?.key === item.key && (
                                        <p
                                            className={cn(
                                                'text-sm text-destructive',
                                            )}
                                            role="alert"
                                        >
                                            {error.message}
                                        </p>
                                    )}
                                </article>
                            ))}
                        </div>
                    </div>
                );
            })}
        </section>
    );
}

function Meta({
    item,
    level,
    lives,
}: {
    item: Item;
    level: number;
    lives: number;
}) {
    const text =
        item.type === 'upgrade'
            ? `Level ${level}/${item.max_level}`
            : item.type === 'life'
              ? `In stock: ${lives}`
              : item.level > 0
                ? 'Owned'
                : item.award
                  ? 'Locked'
                  : null;

    return text ? (
        <span className="text-xs text-muted-foreground">{text}</span>
    ) : null;
}

const typeIcon = {
    upgrade: Wrench,
    weapon: Crosshair,
    perk: Zap,
    life: Heart,
    skin: Rocket,
} as const;

/**
 * Picture of an item: the server sends `image` only when the file exists. Without art a skin
 * is drawn as a drone-like shape in its colours and other items get an icon by type, so the
 * hangar never requests a missing file.
 */
function ItemPicture({
    item,
    size,
    className,
    alt = '',
    eager = false,
}: {
    item: Item;
    size: number;
    className?: string;
    alt?: string;
    eager?: boolean;
}) {
    if (item.image) {
        return (
            <img
                src={item.image}
                width={size}
                height={size}
                loading={eager ? undefined : 'lazy'}
                alt={alt}
                className={className}
            />
        );
    }
    if (item.type === 'skin') {
        const color = item.color ?? '#94a3b8';
        const accent = item.accent ?? color;

        return (
            <span
                role={alt ? 'img' : undefined}
                aria-label={alt || undefined}
                aria-hidden={alt ? undefined : true}
                className={cn('flex items-center justify-center', className)}
                style={{ width: size, height: size }}
            >
                <span
                    className="block size-[70%] [clip-path:polygon(50%_0,93%_25%,93%_75%,50%_100%,7%_75%,7%_25%)]"
                    style={{
                        background: `radial-gradient(circle at 50% 38%, ${accent} 0 18%, ${color} 19% 62%, ${accent} 63% 70%, ${color} 71%)`,
                    }}
                />
            </span>
        );
    }
    const Icon = typeIcon[item.type] ?? Sparkles;

    return (
        <span
            aria-hidden
            className={cn(
                'flex items-center justify-center rounded-md bg-muted text-primary',
                className,
            )}
            style={{ width: size, height: size }}
        >
            <Icon className="size-1/2" />
        </span>
    );
}

/** The drone in the previewed skin over the arena colours, with its trail and muzzle flash. */
function SkinPreview({
    item,
    equipped,
    action,
}: {
    item: Item;
    equipped: boolean;
    action: ReactNode;
}) {
    const trail = item.trail ?? item.color ?? '#fbbf24';
    const flash = item.flash ?? '#fde68a';

    return (
        <div
            className="mb-3 flex flex-wrap items-center gap-4 rounded-xl border bg-[radial-gradient(circle_at_30%_40%,#1b1640,#0b1024)] p-4 text-slate-100"
            data-test="skin-preview"
        >
            <div className="relative h-40 w-32 shrink-0" aria-hidden>
                <div
                    className="absolute top-[6.5rem] left-1/2 h-14 w-7 -translate-x-1/2 rounded-full opacity-90 blur-[6px]"
                    style={{
                        background: `linear-gradient(to bottom, ${trail}, transparent)`,
                    }}
                />
                <div
                    className="absolute top-1 left-1/2 size-6 -translate-x-1/2 rounded-full blur-sm"
                    style={{ backgroundColor: flash }}
                />
                <ItemPicture
                    item={item}
                    size={112}
                    eager
                    alt={`${item.title} skin on the drone`}
                    className="absolute top-2 left-1/2 size-28 -translate-x-1/2 object-contain drop-shadow-[0_0_12px_rgba(255,255,255,0.15)]"
                />
            </div>
            <div className="min-w-0 flex-1">
                <p className="text-xs tracking-widest text-slate-400 uppercase">
                    Preview
                </p>
                <h4
                    className="text-xl font-semibold"
                    data-test="skin-preview-title"
                >
                    {item.title}
                </h4>
                <p className="text-sm text-slate-300">{item.description}</p>
                <p className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                        <span
                            className="size-3 rounded-full"
                            style={{ backgroundColor: trail }}
                        />
                        Trail
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span
                            className="size-3 rounded-full"
                            style={{ backgroundColor: flash }}
                        />
                        Muzzle flash
                    </span>
                    {equipped && (
                        <span className="text-teal-300">On your drone</span>
                    )}
                </p>
                <div className="mt-3 [&_.text-muted-foreground]:text-slate-400">
                    {action}
                </div>
            </div>
        </div>
    );
}

/**
 * Earned titles (shown next to your name in the leaderboard) and engine trails from the season
 * track. Locked trails show how to earn them; nothing here is sold.
 */
function Cosmetics({
    state,
    busy,
    act,
    error,
}: {
    state: State;
    busy: string | null;
    act: (key: string, call: () => Promise<State>) => Promise<void>;
    error: { key: string; message: string } | null;
}) {
    const disabled = busy !== null;
    const choice = (
        active: boolean,
        key: string,
        onClick: () => void,
        children: ReactNode,
        testId: string,
    ) => (
        <Button
            key={key}
            size="sm"
            variant={active ? 'default' : 'outline'}
            disabled={disabled || active}
            onClick={onClick}
            aria-pressed={active}
            data-test={testId}
        >
            {children}
        </Button>
    );

    return (
        <div className="grid gap-3 sm:grid-cols-2" data-test="cosmetics">
            <div className="rounded-lg border bg-card p-3" data-test="titles">
                <h3 className="flex items-center gap-1.5 font-semibold">
                    <Award className="size-4 text-amber-500" /> Title
                </h3>
                <p className="mb-2 text-sm text-muted-foreground">
                    Shown next to your name in the leaderboard. Earned with
                    Silver achievement ranks and on the{' '}
                    <Link
                        href="/seasons"
                        className="text-primary underline underline-offset-2"
                    >
                        season track
                    </Link>
                    .
                </p>
                {state.titles.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        No titles yet. See{' '}
                        <Link
                            href="/achievements"
                            className="text-primary underline underline-offset-2"
                        >
                            Achievements
                        </Link>
                        .
                    </p>
                ) : (
                    <div className="flex flex-wrap gap-2">
                        {choice(
                            state.title === null,
                            'none',
                            () =>
                                void act('title', () =>
                                    gameApi.equip('title', 'none'),
                                ),
                            'No title',
                            'title-none',
                        )}
                        {state.titles.map((t) =>
                            choice(
                                state.title === t.key,
                                t.key,
                                () =>
                                    void act('title', () =>
                                        gameApi.equip('title', t.key),
                                    ),
                                t.label,
                                `title-${t.key}`,
                            ),
                        )}
                    </div>
                )}
                {error?.key === 'title' && (
                    <p className="mt-2 text-sm text-destructive" role="alert">
                        {error.message}
                    </p>
                )}
            </div>

            <div className="rounded-lg border bg-card p-3" data-test="trails">
                <h3 className="font-semibold">Engine trail</h3>
                <p className="mb-2 text-sm text-muted-foreground">
                    Replaces the trail colour of your skin in the arena.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                    {choice(
                        state.trail === null,
                        'none',
                        () =>
                            void act('trail', () =>
                                gameApi.equip('trail', 'none'),
                            ),
                        "Skin's own",
                        'trail-none',
                    )}
                    {state.trails.map((t) =>
                        t.owned ? (
                            choice(
                                state.trail === t.key,
                                t.key,
                                () =>
                                    void act('trail', () =>
                                        gameApi.equip('trail', t.key),
                                    ),
                                <>
                                    <span
                                        className="size-3 rounded-full"
                                        style={{ backgroundColor: t.color }}
                                    />
                                    {t.title}
                                </>,
                                `trail-${t.key}`,
                            )
                        ) : (
                            <span
                                key={t.key}
                                className="inline-flex items-center gap-1.5 rounded-md border border-dashed px-2 py-1 text-sm text-muted-foreground"
                                data-test={`trail-locked-${t.key}`}
                            >
                                <span
                                    className="size-3 rounded-full opacity-60"
                                    style={{ backgroundColor: t.color }}
                                />
                                {t.title}
                                <Lock className="size-3.5" />
                                <span className="text-xs">{t.condition}</span>
                            </span>
                        ),
                    )}
                </div>
                {error?.key === 'trail' && (
                    <p className="mt-2 text-sm text-destructive" role="alert">
                        {error.message}
                    </p>
                )}
            </div>
        </div>
    );
}
