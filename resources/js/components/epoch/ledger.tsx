import { Link, usePage } from '@inertiajs/react';
import type { CSSProperties, ReactNode } from 'react';
import HomeLogin from '@/components/epoch/home-login';
import { Plate, PlateHead } from '@/components/epoch/frame';
import { spaced } from '@/components/epoch/types';
import type {
    BoardRow,
    EpochContent,
    EpochData,
    ScrollBlock,
} from '@/components/epoch/types';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import type { CustomAmount, Package } from '@/types';
import type { Season } from '@/types/world';

const css = (vars: Record<string, string | number>) => vars as CSSProperties;

type PlateProps = {
    epoch: EpochData;
    plate: number;
    block: ScrollBlock;
    stratum: number;
    scroll: EpochContent['scroll'];
};

/**
 * Plate: what grows, as two measuring rulers. The Echo ruler has a tick per age and the
 * multiplier drawn as a thin curve over it (economy.json, the least Echoes per age); the Guild
 * Rank ruler has a tick per rank, 1 to 50, with the fixed rewards hanging from their ranks.
 */
export function ProgressRulers({
    text,
    ...plateProps
}: PlateProps & { text: EpochContent['progress'] }) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const track = epoch.echo_track.slice(1);
    const top = track[track.length - 1]?.mult ?? 1;
    const w = 1000;
    const h = 120;
    const x = (i: number) => (i / Math.max(1, track.length - 1)) * w;
    const y = (m: number) =>
        h - ((m - 1) / Math.max(0.01, top - 1)) * (h - 10) - 4;
    const points = track
        .map((step, i) => `${x(i).toFixed(1)},${y(step.mult).toFixed(1)}`)
        .join(' ');
    const ranks = 50;

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="progress-title"
        >
            <PlateHead
                id="progress-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
                lead={text.lead}
            />
            <div className="pg shell">
                <p className="pg-label mono">{text.echo_title}</p>
                <div
                    className="pg-ruler dig"
                    role="img"
                    aria-label={`${text.echo_title}: ×1.00 → ×${top.toFixed(2)}`}
                >
                    <svg
                        className="pg-curve"
                        viewBox={`0 0 ${w} ${h}`}
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <polyline points={points} pathLength={1} />
                    </svg>
                    <ol className="pg-ticks" aria-hidden="true">
                        {track.map((step, i) => (
                            <li
                                key={step.n}
                                data-major={step.n % 5 === 0 ? '' : undefined}
                                style={css({ '--x': `${(x(i) / w) * 100}%` })}
                            >
                                {step.n % 5 === 0 && (
                                    <>
                                        <b className="mono">
                                            ×{step.mult.toFixed(2)}
                                        </b>
                                        <small className="mono">
                                            {text.age} {step.n}
                                        </small>
                                    </>
                                )}
                            </li>
                        ))}
                    </ol>
                </div>

                <div className="pg-rank">
                    <div>
                        <h3>{text.rank_title}</h3>
                        <p>{text.rank_lead}</p>
                    </div>
                    <div className="pg-ruler pg-ruler-rank dig">
                        <ol className="pg-ticks" aria-hidden="true">
                            {Array.from({ length: ranks }, (_, i) => (
                                <li
                                    key={i}
                                    data-major={
                                        (i + 1) % 5 === 0 ? '' : undefined
                                    }
                                    style={css({
                                        '--x': `${(i / (ranks - 1)) * 100}%`,
                                    })}
                                />
                            ))}
                        </ol>
                        <ol className="pg-rewards">
                            {epoch.ranks.map((rank) => (
                                <li
                                    key={rank.rank}
                                    style={css({
                                        '--x': `${((rank.rank - 1) / (ranks - 1)) * 100}%`,
                                    })}
                                >
                                    <span className="mono pg-rank-n">
                                        {text.rank} {rank.rank}
                                    </span>
                                    {rank.mark && (
                                        <img
                                            src={rank.mark}
                                            alt=""
                                            width={256}
                                            height={256}
                                            loading="lazy"
                                        />
                                    )}
                                    <span className="pg-reward">
                                        {rank.label}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </div>
        </Plate>
    );
}

/** Icon of a season reward: Flint, Time Flask, mark render, or a drawn frame or laurel. */
function RewardIcon({ reward }: { reward: Season['track'][number]['reward'] }) {
    const r = reward as Record<string, unknown>;
    if (r.coins) {
        return (
            <img
                src="/img/renders/icon-coin-256.webp"
                alt=""
                width={256}
                height={256}
                loading="lazy"
            />
        );
    }
    if (r.lives) {
        return (
            <img
                src="/img/icons/icon-time_flask.webp"
                alt=""
                width={128}
                height={128}
                loading="lazy"
            />
        );
    }
    if (typeof r.skin === 'string' && r.skin) {
        return (
            <img
                src={`/img/renders/skin-${r.skin}-256.webp`}
                alt=""
                width={256}
                height={256}
                loading="lazy"
            />
        );
    }
    if (r.frame) {
        return <span className="ss-frame" />;
    }

    return (
        <svg className="ss-laurel" viewBox="0 0 48 48" aria-hidden="true">
            <path d="M24 40c-8-2-14-9-14-18M24 40c8-2 14-9 14-18M14 30l-4-2M12 24l-4-1M12 18l-3-3M34 30l4-2M36 24l4-1M36 18l3-3" />
        </svg>
    );
}

/**
 * Plate: the season as a ledger grid, the season art over it. One cell per step of the free
 * track (step, Season XP and its fixed reward), five to a row like the weeks of a calendar but
 * without dates: a step opens by Season XP, not by the day.
 */
export function SeasonGrid({
    season,
    text,
    ...plateProps
}: PlateProps & { season: Season; text: EpochContent['season'] }) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const points = season.progress?.points ?? 0;
    const rows: Season['track'][] = [];
    for (let i = 0; i < season.track.length; i += 5) {
        rows.push(season.track.slice(i, i + 5));
    }

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="season-title"
        >
            <div className="shell">
                <div className="ss-art dig">
                    {season.image && (
                        <img
                            src={season.image}
                            srcSet={`${season.image.replace('.webp', '-800.webp')} 800w, ${season.image} 1600w`}
                            sizes="(min-width: 1408px) 88rem, 100vw"
                            alt={text.alt}
                            width={1600}
                            height={900}
                            loading="lazy"
                        />
                    )}
                </div>
            </div>
            <PlateHead
                id="season-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={season.name}
                italic={text.italic}
                lead={text.lead}
            />
            <div className="shell">
                <div
                    className="ss-grid"
                    role="list"
                    aria-label={text.track_label}
                >
                    {rows.map((row) => (
                        <div
                            key={row[0].step}
                            className="ss-week"
                            role="presentation"
                        >
                            <p className="ss-row mono" aria-hidden="true">
                                {text.row
                                    .replace('{from}', String(row[0].step))
                                    .replace(
                                        '{to}',
                                        String(row[row.length - 1].step),
                                    )}
                            </p>
                            {row.map((step) => (
                                <div
                                    key={step.step}
                                    role="listitem"
                                    className="ss-cell dig"
                                    data-done={
                                        season.progress && points >= step.points
                                            ? ''
                                            : undefined
                                    }
                                >
                                    <span className="ss-day">{step.step}</span>
                                    <span className="ss-xp mono">
                                        {spaced(step.points)} {text.xp}
                                    </span>
                                    <span className="ss-icon">
                                        <RewardIcon reward={step.reward} />
                                    </span>
                                    <span className="ss-label">
                                        <span className="sr-only">
                                            {text.step} {step.step}:{' '}
                                        </span>
                                        {step.reward_label}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
                <p className="ss-foot">
                    <span>
                        {season.progress ? (
                            <>
                                {text.points}{' '}
                                <b className="mono">{spaced(points)}</b>
                            </>
                        ) : (
                            text.guest
                        )}
                    </span>
                    <Link href="/seasons" className="st-link">
                        {text.all}
                    </Link>
                </p>
            </div>
        </Plate>
    );
}

function Crest({ row, epoch }: { row: BoardRow; epoch: EpochData }) {
    const guild = row.key ? epoch.guilds[row.key] : undefined;
    const color = guild?.color ?? 'var(--accent)';

    return guild?.image ? (
        <img
            className="lb-crest"
            src={guild.image}
            alt=""
            width={256}
            height={256}
            loading="lazy"
            style={css({ '--c': color })}
        />
    ) : (
        <span
            className="lb-crest lb-crest-plain"
            style={css({ '--c': color })}
            aria-hidden="true"
        >
            {row.name.slice(0, 1)}
        </span>
    );
}

/**
 * Plate: "Deepest strike" as a depth chart. Every guild is a core hanging down from the
 * surface line, as long as its depth (age plus the share of its Crust gone), striped with the
 * light of every age it went through; its crest and depth at the bottom. The list under it in
 * small mono. No podium.
 */
export function DepthBoard({
    rows,
    text,
    ...plateProps
}: PlateProps & { rows: BoardRow[]; text: EpochContent['leaderboard'] }) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const { auth } = usePage().props;
    const deepest = Math.max(...rows.map((r) => r.depth), 1);
    const crack = (row: BoardRow) => `${Math.round(row.crack * 100)}%`;
    // stripes of the ages a core passed through, top down, by the light of each age
    const stripes = (depth: number) => {
        const full = Math.max(1, Math.ceil(depth));
        const stops = epoch.ages
            .slice(0, Math.min(full, epoch.ages.length))
            .map((age, i, list) => {
                const a = (i / list.length) * 100;
                const b = ((i + 1) / list.length) * 100;

                return `${age.light} ${a.toFixed(1)}% ${b.toFixed(1)}%`;
            });

        return stops.length > 1
            ? `linear-gradient(180deg, ${stops.join(', ')})`
            : epoch.ages[0]?.light;
    };

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="board-title"
        >
            <PlateHead
                id="board-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
                lead={text.lead}
            >
                <Button asChild size="lg" className="mt-6">
                    <Link href={auth.user ? '/play' : '/register'}>
                        {auth.user ? text.cta_user : text.cta_guest}
                    </Link>
                </Button>
            </PlateHead>
            <div className="shell" data-test="leaderboard">
                <figure className="lb-chart" aria-label={text.chart_label}>
                    <p className="lb-surface mono" aria-hidden="true">
                        <span>{text.surface}</span>
                        <span>0 {scroll.metres}</span>
                    </p>
                    <ol className="lb-cores" aria-hidden="true">
                        {rows.map((row) => (
                            <li
                                key={row.name}
                                data-you={row.is_you ? '' : undefined}
                                style={css({ '--d': row.depth / deepest })}
                            >
                                <span className="lb-name mono">
                                    {row.place}. {row.name}
                                </span>
                                <span
                                    className="lb-core dig"
                                    style={{ background: stripes(row.depth) }}
                                />
                                <Crest row={row} epoch={epoch} />
                                <span className="lb-depth mono">
                                    {row.label} · {crack(row)}
                                </span>
                            </li>
                        ))}
                    </ol>
                </figure>
                <table className="lb-list mono">
                    <caption className="sr-only">{text.list_label}</caption>
                    <thead>
                        <tr>
                            {text.cols.map((col) => (
                                <th key={col} scope="col">
                                    {col}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => (
                            <tr
                                key={row.name}
                                data-you={row.is_you ? '' : undefined}
                            >
                                <td>{row.place}</td>
                                <td>
                                    {row.name}
                                    {row.is_you && (
                                        <em className="lb-you">{text.you}</em>
                                    )}
                                </td>
                                <td>{row.label}</td>
                                <td>{crack(row)}</td>
                                <td>{spaced(row.echoes)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Plate>
    );
}

export type CatalogGroup = {
    type: string;
    items: {
        key: string;
        title: string;
        description: string;
        price: number;
        levels: number;
        image: string | null;
    }[];
};

/**
 * Plate: the Quarry Store, only for visitors who may see the shop (signed in, or guests when the
 * config allows). What Flint buys as a museum price list (site.config.php game.items), then the
 * packs as price tags hanging on a twine (site.config.php packages), each with its checkout link.
 */
export function StoreTags({
    catalog,
    packages,
    customAmount,
    text,
    ...plateProps
}: PlateProps & {
    catalog: CatalogGroup[];
    packages: Package[];
    customAmount: CustomAmount;
    text: EpochContent['shop'];
}) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const { site } = usePage().props;

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="shop-title"
        >
            <PlateHead
                id="shop-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
                lead={text.lead}
            />
            <div className="sh-list shell">
                {catalog.map((group) => (
                    <section
                        key={group.type}
                        className="sh-group dig"
                        aria-labelledby={`shop-${group.type}`}
                    >
                        <h3 id={`shop-${group.type}`} className="mono">
                            {text.groups[group.type] ?? group.type}
                        </h3>
                        <ul>
                            {group.items.map((item) => (
                                <li key={item.key} className="sh-item">
                                    {item.image ? (
                                        <img
                                            src={item.image}
                                            alt=""
                                            width={48}
                                            height={48}
                                            loading="lazy"
                                            decoding="async"
                                        />
                                    ) : (
                                        <span
                                            className="sh-dot"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span className="sh-text">
                                        <span className="sh-name">
                                            {item.title}
                                        </span>
                                        <span className="sh-desc">
                                            {item.description}
                                        </span>
                                    </span>
                                    <span
                                        className="sh-lead"
                                        aria-hidden="true"
                                    />
                                    <span className="sh-price mono">
                                        {item.levels > 1 && (
                                            <small>{text.from} </small>
                                        )}
                                        {spaced(item.price)} {site.coin.name}
                                        {item.levels > 1 && (
                                            <small>
                                                {' '}
                                                ·{' '}
                                                {text.levels.replace(
                                                    '{n}',
                                                    String(item.levels),
                                                )}
                                            </small>
                                        )}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
            <section
                id="prices"
                className="sh-tags shell"
                aria-labelledby="prices-title"
            >
                <h3 id="prices-title" className="pl-title">
                    {text.prices_title}
                </h3>
                <p className="pl-lead">{text.prices_lead}</p>
                <div className="sh-line">
                    <svg
                        className="sh-twine"
                        viewBox="0 0 1000 60"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path d="M0 8 Q 500 70 1000 8" />
                    </svg>
                    <ul className="sh-row">
                        {packages.map((p, i) => (
                            <li
                                key={p.key}
                                className="sh-tag"
                                data-test={`package-${p.key}`}
                                style={css({ '--i': i })}
                            >
                                <div className="sh-card">
                                    <span
                                        className="sh-hole"
                                        aria-hidden="true"
                                    />
                                    <p className="mono sh-lot">
                                        {text.tag}{' '}
                                        {String(i + 1).padStart(2, '0')}
                                        {p.badge && <b> · {p.badge}</b>}
                                    </p>
                                    <p className="sh-title">{p.title}</p>
                                    <p className="sh-coins mono">
                                        {formatNumber(p.coins)} {site.coin.name}
                                    </p>
                                    <p className="sh-cost">{p.price_label}</p>
                                    <Link
                                        href={`/checkout?package=${p.key}`}
                                        className="st-link"
                                    >
                                        {text.buy} {p.title}
                                    </Link>
                                </div>
                            </li>
                        ))}
                        {customAmount.enabled && (
                            <li
                                className="sh-tag sh-tag-custom"
                                style={css({ '--i': packages.length })}
                            >
                                <div className="sh-card">
                                    <span
                                        className="sh-hole"
                                        aria-hidden="true"
                                    />
                                    <p className="mono sh-lot">{text.tag} ∗</p>
                                    <p className="sh-title">
                                        {text.custom_title}
                                    </p>
                                    <p className="sh-cost">
                                        {text.custom_note
                                            .replace(
                                                '{custom_min}',
                                                customAmount.min_label,
                                            )
                                            .replace(
                                                '{custom_max}',
                                                customAmount.max_label,
                                            )}
                                    </p>
                                    <Link href="/shop" className="st-link">
                                        {text.custom_cta}
                                    </Link>
                                </div>
                            </li>
                        )}
                    </ul>
                </div>
            </section>
        </Plate>
    );
}

/** FAQ from content/faq.php (site.config.php 'faq'). */
export type FaqItem = { q: string; a: string; a_shop?: string };
export type FaqGroup = { title: string; items: FaqItem[] };

/** Turns "[text](/path)" into links; everything else stays plain text. */
function withLinks(text: string): ReactNode[] {
    const parts: ReactNode[] = [];
    const pattern = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;
    let last = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
        parts.push(text.slice(last, match.index));
        parts.push(
            <Link key={match.index} href={match[2]} className="st-link">
                {match[1]}
            </Link>,
        );
        last = match.index + match[0].length;
    }
    parts.push(text.slice(last));

    return parts;
}

/**
 * Plate: the FAQ as the index at the back of a book, one column on basalt: group headings like
 * index letters, questions as entries with a dotted leader to their number, the answer opens
 * under the entry (native <details>, one at a time).
 */
export function FaqIndex({
    groups,
    values,
    pricesShown,
    text,
    ...plateProps
}: PlateProps & {
    groups: FaqGroup[];
    values: Record<string, string>;
    pricesShown: boolean;
    text: EpochContent['faq'];
}) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const fill = (value: string) =>
        value.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);

    if (groups.length === 0) {
        return null;
    }

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="faq-title"
        >
            <PlateHead
                id="faq-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
            >
                <p className="pl-lead">
                    {text.contact_before}{' '}
                    <Link href="/contact" className="st-link">
                        {text.contact_link}
                    </Link>
                    {text.contact_after}
                </p>
            </PlateHead>
            <div className="shell" id="faq">
                <div className="fq-index">
                    {groups.map((group, g) => (
                        <div key={group.title} className="fq-group dig">
                            <h3 className="fq-letter mono">
                                {fill(group.title)}
                            </h3>
                            {group.items.map((item, i) => (
                                <details
                                    key={item.q}
                                    name="faq"
                                    className="faq fq-item"
                                >
                                    <summary>
                                        <span className="fq-q">
                                            {fill(item.q)}
                                        </span>
                                        <span
                                            className="fq-dots"
                                            aria-hidden="true"
                                        />
                                        <span
                                            className="fq-ref mono"
                                            aria-hidden="true"
                                        >
                                            {g + 1}.{i + 1}
                                        </span>
                                    </summary>
                                    <p>
                                        {withLinks(
                                            fill(
                                                pricesShown && item.a_shop
                                                    ? item.a_shop
                                                    : item.a,
                                            ),
                                        )}
                                    </p>
                                </details>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </Plate>
    );
}

/**
 * The last plate, at the bottom of the core: the Heart Seam glowing, the call under it and the
 * sign-in form under that, all on one centre line.
 */
export function FinalHeart({
    text,
    heart,
    ...plateProps
}: PlateProps & { text: EpochContent['final']; heart: string | null }) {
    const { epoch, block, stratum } = plateProps;
    const { auth } = usePage().props;

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="cta-title"
            className="fn"
        >
            <div className="fn-col shell">
                <div className="fn-heart" aria-hidden="true">
                    <span className="fn-glow" />
                    {heart && (
                        <img
                            src={heart}
                            alt=""
                            width={512}
                            height={512}
                            loading="lazy"
                        />
                    )}
                </div>
                <h2 id="cta-title" className="fn-title dig">
                    {text.title}
                    <em>{text.line}</em>
                </h2>
                <p className="fn-lead">
                    {auth.user ? text.lead_user : text.lead_guest}
                </p>
                <div className="fn-actions">
                    <Button asChild size="lg">
                        <Link href={auth.user ? '/play' : '/register'}>
                            {auth.user ? text.cta_user : 'Create account'}
                        </Link>
                    </Button>
                </div>
                {!auth.user && (
                    <div className="fn-login">
                        <p className="fn-or mono">{text.or}</p>
                        <HomeLogin title={text.login_title} />
                    </div>
                )}
            </div>
        </Plate>
    );
}
