import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Plate, PlateHead } from '@/components/epoch/frame';
import { roman } from '@/components/epoch/types';
import type {
    EpochContent,
    EpochData,
    EpochMark,
    HeroMedia,
    ScrollBlock,
} from '@/components/epoch/types';

const css = (vars: Record<string, string | number>) => vars as CSSProperties;

type PlateProps = {
    epoch: EpochData;
    plate: number;
    block: ScrollBlock;
    stratum: number;
    scroll: EpochContent['scroll'];
};

function clock(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));

    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Plate: the recording of the real game in a viewing window: a thick
 * bezel with screws, mono labels and a running time code with a ruler of seconds under it.
 * preload="none": nothing loads before the block comes near; plays muted in view, pauses out.
 */
export function ViewingWindow({
    gameplay,
    text,
    ...plateProps
}: PlateProps & {
    gameplay: NonNullable<HeroMedia['gameplay']>;
    text: EpochContent['gameplay'];
}) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const videoRef = useRef<HTMLVideoElement>(null);
    const timeRef = useRef<HTMLSpanElement>(null);
    const figureRef = useRef<HTMLElement>(null);
    const [playing, setPlaying] = useState(false);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) {
            return;
        }
        const onTime = () => {
            const duration =
                Number.isFinite(video.duration) && video.duration > 0
                    ? video.duration
                    : 60;
            if (timeRef.current) {
                timeRef.current.textContent = `${clock(video.currentTime)} / ${clock(duration)}`;
            }
            figureRef.current?.style.setProperty(
                '--t',
                (video.currentTime / duration).toFixed(4),
            );
        };
        video.addEventListener('timeupdate', onTime);
        const connection = (
            navigator as Navigator & { connection?: { saveData?: boolean } }
        ).connection;
        if (
            window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
            connection?.saveData
        ) {
            return () => video.removeEventListener('timeupdate', onTime);
        }
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    video.muted = true;
                    video.play().catch(() => {});
                } else {
                    video.pause();
                }
            },
            { threshold: 0.35 },
        );
        observer.observe(video);

        return () => {
            observer.disconnect();
            video.removeEventListener('timeupdate', onTime);
        };
    }, []);

    const toggle = () => {
        const video = videoRef.current;
        if (!video) {
            return;
        }
        if (video.paused) {
            video.muted = true;
            void video.play().catch(() => {});
        } else {
            video.pause();
        }
    };

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="gameplay-title"
        >
            <PlateHead
                id="gameplay-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
                lead={text.lead}
                align="center"
            />
            <div className="shell">
                <figure
                    ref={figureRef}
                    className="vw dig"
                    style={css({ '--t': 0 })}
                >
                    <div className="vw-bezel">
                        {[0, 1, 2, 3].map((i) => (
                            <span
                                key={i}
                                className="vw-screw"
                                data-i={i}
                                aria-hidden="true"
                            />
                        ))}
                        <div className="vw-glass">
                            <video
                                ref={videoRef}
                                className="vw-video"
                                width={gameplay.width}
                                height={gameplay.height}
                                poster={`${gameplay.poster}.webp`}
                                muted
                                loop
                                playsInline
                                preload="none"
                                onPlay={() => setPlaying(true)}
                                onPause={() => setPlaying(false)}
                                data-test="gameplay-video"
                                aria-label={text.alt}
                            >
                                {gameplay.webm && (
                                    <source
                                        src={gameplay.webm}
                                        type="video/webm"
                                    />
                                )}
                                {gameplay.mp4 && (
                                    <source
                                        src={gameplay.mp4}
                                        type="video/mp4"
                                    />
                                )}
                            </video>
                            <p className="vw-hud mono" aria-hidden="true">
                                <span
                                    className="vw-rec"
                                    data-on={playing ? '' : undefined}
                                >
                                    {text.labels[0]}
                                </span>
                                <span ref={timeRef}>00:00 / 01:00</span>
                            </p>
                            <button
                                type="button"
                                className="vw-toggle"
                                onClick={toggle}
                                aria-label={playing ? text.pause : text.play}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    width="20"
                                    height="20"
                                    aria-hidden="true"
                                >
                                    <path
                                        d={
                                            playing
                                                ? 'M7 5h4v14H7zM13 5h4v14h-4z'
                                                : 'M8 5l11 7-11 7z'
                                        }
                                        fill="currentColor"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>
                    <div className="vw-ticks" aria-hidden="true">
                        {Array.from({ length: 13 }, (_, i) => (
                            <span
                                key={i}
                                className="mono"
                                style={css({ '--x': `${(i / 12) * 100}%` })}
                            >
                                {i % 3 === 0 ? `${i * 5}s` : ''}
                            </span>
                        ))}
                        <i className="vw-cursor" />
                    </div>
                    <figcaption className="vw-caption mono">
                        {text.labels.slice(1).map((item) => (
                            <span key={item}>{item}</span>
                        ))}
                    </figcaption>
                </figure>
            </div>
        </Plate>
    );
}

/**
 * Plate: the tool cabinet (task 14, the hangar of this site). Fifteen drawers, one per
 * Breaker's Mark; choosing one pulls its drawer out and puts the mark on the plinth on the right
 * with a museum label: number, name, what it does and how to get it (site.config.php items,
 * rank skins, achievement honours, season track).
 */
export function ToolCabinet({
    text,
    ...plateProps
}: PlateProps & { text: EpochContent['cabinet'] }) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const [index, setIndex] = useState(0);
    const marks = epoch.marks;
    const mark: EpochMark | undefined = marks[index];

    if (!mark) {
        return null;
    }

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="cabinet-title"
        >
            <PlateHead
                id="cabinet-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
                lead={text.lead}
            />
            <div className="cb-grid shell">
                <div
                    className="cb-cabinet dig"
                    role="group"
                    aria-label={text.drawers}
                >
                    {marks.map((m, i) => (
                        <button
                            key={m.key}
                            type="button"
                            className="cb-drawer"
                            aria-pressed={i === index}
                            onClick={() => setIndex(i)}
                            style={css({ '--c': m.color })}
                        >
                            <span className="cb-front">
                                <span className="cb-label mono">
                                    {text.number}{' '}
                                    {String(i + 1).padStart(2, '0')}
                                </span>
                                <span className="cb-name">{m.title}</span>
                                <span
                                    className="cb-handle"
                                    aria-hidden="true"
                                />
                            </span>
                        </button>
                    ))}
                </div>
                <figure
                    className="cb-exhibit dig"
                    style={css({ '--c': mark.color, '--a': mark.accent })}
                >
                    <div className="cb-stand">
                        <span className="cb-glow" aria-hidden="true" />
                        {mark.image && (
                            <img
                                key={mark.key}
                                className="cb-img"
                                src={mark.image}
                                srcSet={[
                                    mark.thumb && `${mark.thumb} 256w`,
                                    `${mark.image} 512w`,
                                    mark.large && `${mark.large} 768w`,
                                ]
                                    .filter(Boolean)
                                    .join(', ')}
                                sizes="(min-width: 1024px) 27rem, 70vw"
                                alt={text.alt.replace('{mark}', mark.title)}
                                width={512}
                                height={512}
                                loading="lazy"
                            />
                        )}
                        <span className="cb-plinth" aria-hidden="true" />
                    </div>
                    <figcaption className="cb-card">
                        <p className="mono cb-no">
                            {text.number} {String(index + 1).padStart(2, '0')} ·{' '}
                            {text.source}: {text.sources[mark.source]}
                        </p>
                        <h3>{mark.title}</h3>
                        <p className="cb-desc">{mark.description}</p>
                        <p className="mono cb-key">{text.unlock}</p>
                        <p className="cb-unlock">{mark.unlock}</p>
                        <p className="cb-note">{text.note}</p>
                    </figcaption>
                </figure>
            </div>
        </Plate>
    );
}

/** Plate: the Hall of Relics. The Heart of the Stone apart and large, then the relics on plinths. */
export function RelicHall({
    text,
    ...plateProps
}: PlateProps & { text: EpochContent['relics'] }) {
    const { epoch, plate, block, stratum, scroll } = plateProps;
    const list = epoch.relics.list;

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="relics-title"
        >
            <div className="rl-top shell">
                <PlateHead
                    id="relics-title"
                    plate={plate}
                    layer={block.layer}
                    epoch={epoch}
                    scroll={scroll}
                    title={text.title}
                    italic={text.italic}
                    lead={text.lead}
                    bare
                />
                <figure className="rl-heart dig">
                    <span className="rl-cone" aria-hidden="true" />
                    {epoch.relics.heart && (
                        <img
                            src={epoch.relics.heart}
                            alt=""
                            width={512}
                            height={512}
                            loading="lazy"
                        />
                    )}
                    <span
                        className="rl-plinth rl-plinth-tall"
                        aria-hidden="true"
                    />
                    <figcaption>
                        <p className="mono">{text.number} ∞</p>
                        <h3>{text.heart_title}</h3>
                        <p>{text.heart_text}</p>
                    </figcaption>
                </figure>
            </div>
            <ol className="rl-row shell">
                {list.map((relic, i) => {
                    const open = i < text.shown;

                    return (
                        <li
                            key={relic.n}
                            className="rl-item dig"
                            data-locked={open ? undefined : ''}
                            style={css({ '--c': relic.light })}
                        >
                            <span className="rl-cone" aria-hidden="true" />
                            {relic.image && (
                                <img
                                    src={relic.image}
                                    srcSet={
                                        relic.thumb
                                            ? `${relic.thumb} 256w, ${relic.image} 512w`
                                            : undefined
                                    }
                                    sizes="(min-width: 1024px) 15rem, 40vw"
                                    alt={open ? relic.name : ''}
                                    width={512}
                                    height={512}
                                    loading="lazy"
                                />
                            )}
                            <span className="rl-plinth" aria-hidden="true" />
                            <p className="rl-cap mono">
                                {text.number} {roman(i + 1)} · {text.ages}{' '}
                                {relic.n}–{relic.to}
                            </p>
                            <p className="rl-name">
                                {open ? relic.name : text.locked}
                            </p>
                        </li>
                    );
                })}
            </ol>
        </Plate>
    );
}

/** Week chart of a guild: depth every 4 hours, a thin line drawn when it shows up. */
function WeekLine({
    series,
    now,
    hours,
    color,
}: {
    series: number[];
    now: number;
    hours: number;
    color: string;
}) {
    const max = Math.max(...series, 2);
    const w = 240;
    const h = 56;
    const x = (i: number) => (i / (series.length - 1)) * w;
    const y = (v: number) => ((v - 1) / (max - 1)) * (h - 6) + 3;
    const points = series
        .map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
        .join(' ');

    return (
        <svg
            className="sd-chart"
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
            style={css({ '--c': color })}
            aria-hidden="true"
        >
            <line x1="0" y1="0.5" x2={w} y2="0.5" />
            <polyline points={points} pathLength={1} />
            <circle cx={(hours / 168) * w} cy={y(now)} r="3" />
        </svg>
    );
}

/**
 * Plate: the rival guilds as tall standards hanging from poles, the crest on each, under it a
 * mono summary and the guild's depth over this week (going down, like the core), by the same
 * formula the server uses for the board.
 */
export function RivalStandards({
    text,
    ...plateProps
}: PlateProps & { text: EpochContent['rivals'] }) {
    const { epoch, plate, block, stratum, scroll } = plateProps;

    return (
        <Plate
            id={block.id}
            stratum={stratum}
            layer={block.layer}
            epoch={epoch}
            label="rivals-title"
        >
            <PlateHead
                id="rivals-title"
                plate={plate}
                layer={block.layer}
                epoch={epoch}
                scroll={scroll}
                title={text.title}
                italic={text.italic}
                lead={text.lead}
                align="center"
            />
            <ul className="sd-row shell">
                {epoch.rivals.map((rival, i) => (
                    <li
                        key={rival.key}
                        className="sd dig"
                        style={css({ '--c': rival.color, '--i': i })}
                    >
                        <div className="sd-hang">
                            <span className="sd-pole" aria-hidden="true" />
                            <div className="sd-banner">
                                {rival.image && (
                                    <img
                                        src={rival.image}
                                        srcSet={
                                            rival.thumb
                                                ? `${rival.thumb} 256w, ${rival.image} 512w`
                                                : undefined
                                        }
                                        sizes="(min-width: 768px) 16rem, 60vw"
                                        alt=""
                                        width={512}
                                        height={512}
                                        loading="lazy"
                                    />
                                )}
                                <h3>{rival.name}</h3>
                            </div>
                        </div>
                        <dl className="sd-sum mono">
                            <div>
                                <dt>{text.pace}</dt>
                                <dd>
                                    {text.styles[rival.style] ?? rival.style}
                                </dd>
                            </div>
                            <div>
                                <dt>{text.now}</dt>
                                <dd>
                                    {text.age} {Math.floor(rival.now)}
                                </dd>
                            </div>
                        </dl>
                        <p className="sd-note">{text.notes[rival.key]}</p>
                        <p className="sd-chart-label mono">{text.chart}</p>
                        <WeekLine
                            series={rival.series}
                            now={rival.now}
                            hours={rival.hours}
                            color={rival.color}
                        />
                        <p className="sd-days mono">
                            <span>{text.mon}</span>
                            <span>{text.sun}</span>
                        </p>
                    </li>
                ))}
            </ul>
        </Plate>
    );
}
