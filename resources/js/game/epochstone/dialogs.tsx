/**
 * Windows inside the game container (they stay visible in full screen): the age break
 * ("after the run" screen) and the offline work report.
 */
// The engine changes outside React; the screen redraws on a timer, so no automatic memoisation here.
'use no memo';

import { Award, Check, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Art, art, relicIsSecond } from './art';
import type { EpochController } from './controller';
import { ageInfo, formatDuration, formatNumber } from './economy';
import { btn } from './panels';

function Modal({
    test,
    label,
    children,
}: {
    test: string;
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="absolute inset-0 z-50 grid place-items-center overflow-y-auto bg-deep/80 p-3 backdrop-blur-sm">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={label}
                data-test={test}
                className="w-full max-w-xl rounded-xl border border-edge bg-panel p-5 text-ink shadow-2xl sm:p-6"
            >
                {children}
            </div>
        </div>
    );
}

export function BreakDialog({ c }: { c: EpochController }) {
    const view = c.breakView;
    if (!view) {
        return null;
    }
    if (view.phase === 'waiting' || !view.result) {
        return (
            <Modal test="break-dialog" label="Breaking the age">
                <p className="text-center font-display text-lg">
                    The stone gives way…
                </p>
            </Modal>
        );
    }
    const r = view.result;
    const second = relicIsSecond(r.age, r.relic.special);
    const next = ageInfo(r.next_age.n);
    const balance = c.server.balance;
    const affordable = c.server.items
        .filter(
            (i) =>
                i.award === null &&
                i.next_price !== null &&
                i.next_price <= balance &&
                !(i.owned && i.type !== 'upgrade' && i.type !== 'flask'),
        )
        .slice(0, 3);
    const missions = view.progress?.missions ?? [];
    const achievements = view.progress?.achievements ?? [];
    const season = view.progress?.season ?? null;

    return (
        <Modal test="break-dialog" label={`The ${r.age_name} is over`}>
            <p className="text-center text-xs tracking-[0.2em] text-dim uppercase">
                Age {r.age}
            </p>
            <h2 className="mt-1 text-center font-display text-xl sm:text-2xl">
                The {r.age_name} is over. A piece of the stone is yours.
            </h2>

            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
                <div
                    className={cn(
                        'grid h-36 w-28 shrink-0 place-items-center rounded-lg',
                        r.relic.special && 'border-2 border-brand bg-deep p-2',
                    )}
                    style={{
                        background: `radial-gradient(circle at 50% 60%, ${r.relic.light}40, transparent 70%)`,
                    }}
                >
                    <Art
                        src={
                            r.relic.special
                                ? art.heart
                                : r.relic.image || art.relic(r.age)
                        }
                        alt={r.relic.name}
                        eager
                        className="epoch-rise h-full max-w-full object-contain"
                        style={{
                            filter: second
                                ? `drop-shadow(0 0 12px ${r.relic.light}) saturate(1.2)`
                                : 'drop-shadow(0 6px 8px rgba(0,0,0,0.6))',
                        }}
                    />
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-left">
                    <p
                        className="font-display text-lg text-brand"
                        data-test="break-relic"
                    >
                        {r.relic.name}
                    </p>
                    <dl className="mt-2 space-y-1 text-sm">
                        <div className="flex justify-center gap-2 sm:justify-start">
                            <dt className="text-dim">Echoes</dt>
                            <dd
                                className="font-semibold tabular-nums"
                                data-test="break-echoes"
                            >
                                +{formatNumber(r.echoes_gained)} · total{' '}
                                {formatNumber(r.echoes_total)}
                            </dd>
                        </div>
                        <div className="flex justify-center gap-2 sm:justify-start">
                            <dt className="text-dim">All damage</dt>
                            <dd className="font-semibold tabular-nums">
                                ×{r.mult_before.toFixed(2)} → ×
                                {r.mult_after.toFixed(2)}
                            </dd>
                        </div>
                        <div className="flex justify-center gap-2 sm:justify-start">
                            <dt className="text-dim">Flint</dt>
                            <dd
                                className="font-semibold tabular-nums"
                                data-test="break-flint"
                            >
                                +{formatNumber(r.flint)}
                                {r.flint_capped && (
                                    <span className="ml-1 text-xs font-normal text-dim">
                                        daily limit reached
                                    </span>
                                )}
                                {r.flint === 0 && !r.flint_capped && (
                                    <span className="ml-1 text-xs font-normal text-dim">
                                        this age was paid before
                                    </span>
                                )}
                            </dd>
                        </div>
                    </dl>
                </div>
            </div>

            {(missions.length > 0 ||
                achievements.length > 0 ||
                season ||
                view.notices.length > 0) && (
                <div
                    className="mt-4 space-y-1.5 rounded-lg border border-edge bg-deep/50 p-3 text-sm"
                    data-test="break-progress"
                >
                    {missions.map((m) => (
                        <p key={m.key} className="flex items-center gap-2">
                            {m.done ? (
                                <Check className="size-4 shrink-0 text-brand" />
                            ) : (
                                <Target className="size-4 shrink-0 text-dim" />
                            )}
                            <span className="min-w-0 flex-1 truncate">
                                {m.title}
                            </span>
                            <span className="shrink-0 text-xs text-dim tabular-nums">
                                {m.done
                                    ? m.reward_label
                                    : `${formatNumber(m.value)} / ${formatNumber(m.target)}`}
                            </span>
                        </p>
                    ))}
                    {achievements.map((a) => (
                        <p key={a.key} className="flex items-center gap-2">
                            <Award
                                className={cn(
                                    'size-4 shrink-0',
                                    a.new_rank ? 'text-brand' : 'text-dim',
                                )}
                            />
                            <span className="min-w-0 flex-1 truncate">
                                {a.title}
                            </span>
                            <span className="shrink-0 text-xs text-dim">
                                {a.new_rank
                                    ? `${a.new_rank} rank`
                                    : a.next_target !== null
                                      ? `${formatNumber(a.value)} / ${formatNumber(a.next_target)}`
                                      : a.rank}
                            </span>
                        </p>
                    ))}
                    {season && (
                        <p className="flex items-center gap-2">
                            <Award className="size-4 shrink-0 text-brand" />
                            <span className="min-w-0 flex-1 truncate">
                                {season.name}
                            </span>
                            <span className="shrink-0 text-xs text-dim tabular-nums">
                                +{season.gained} XP · step {season.step}
                            </span>
                        </p>
                    )}
                    {view.notices.map((n, i) => (
                        <p key={i} className="text-xs text-brand">
                            {n.text}
                        </p>
                    ))}
                </div>
            )}

            <div className="mt-4 flex items-center gap-3 rounded-lg border border-edge p-3">
                <Art
                    src={art.era(next.art)}
                    alt=""
                    className="h-14 w-24 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 text-sm">
                    <p className="text-xs text-dim">Next</p>
                    <p className="font-display" data-test="break-next">
                        {r.next_age.name}
                    </p>
                    <p className="truncate text-xs text-dim">
                        {next.tool} · {next.workers[0]}
                    </p>
                </div>
            </div>

            <p className="mt-3 text-sm text-dim">
                Spend your Flint in the Workshop
                {affordable.length > 0
                    ? `: ${affordable.map((i) => i.title).join(', ')} within reach.`
                    : '.'}
            </p>

            <button
                type="button"
                data-test="break-continue"
                onClick={() => c.closeBreak()}
                className={cn(
                    btn.base,
                    btn.gold,
                    'mt-4 w-full py-2.5 font-display text-base',
                )}
            >
                Enter the {r.next_age.name}
            </button>
        </Modal>
    );
}

export function OfflineDialog({ c }: { c: EpochController }) {
    const o = c.offline;
    if (!o) {
        return null;
    }

    return (
        <Modal test="offline-dialog" label="While you were away">
            <p className="text-center font-display text-lg">
                While you were away: your workers dealt {formatNumber(o.damage)}{' '}
                damage ({formatDuration(o.seconds)}, limit{' '}
                {formatDuration(o.cap_seconds)}).
            </p>
            <button
                type="button"
                data-test="offline-close"
                onClick={() => c.closeOffline()}
                className={cn(btn.base, btn.gold, 'mt-4 w-full py-2.5')}
            >
                Back to the stone
            </button>
        </Modal>
    );
}
