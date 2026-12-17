import { Link, usePage } from '@inertiajs/react';
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type { CSSProperties } from 'react';
import { spaced } from '@/components/epoch/types';
import type {
    EpochAge,
    EpochContent,
    HeroMedia,
} from '@/components/epoch/types';
import { Button } from '@/components/ui/button';

function reducedMotion(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

/** The crack stages and the hills load only after the page (they are not part of the LCP). */
function useAfterLoad(): boolean {
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let idle = 0;
        const start = () => {
            idle = window.requestIdleCallback
                ? window.requestIdleCallback(() => setReady(true), {
                      timeout: 1200,
                  })
                : window.setTimeout(() => setReady(true), 200);
        };
        if (document.readyState === 'complete') {
            start();
        } else {
            window.addEventListener('load', start, { once: true });
        }

        return () => {
            window.removeEventListener('load', start);
            if (window.cancelIdleCallback) {
                window.cancelIdleCallback(idle);
            } else {
                window.clearTimeout(idle);
            }
        };
    }, []);

    return ready;
}

type Pop = { id: number; x: number; y: number; value: string; big: boolean };

/** Strikes needed to break the crust of the n-th age on the first screen (a taste, not the game). */
const strikesFor = (n: number) => 9 + n * 2;
/** Damage of one strike in the n-th age: grows by age, like the tools in the game. */
const damageFor = (n: number) => Math.round(4 * Math.pow(2.6, n - 1));

/**
 * First screen (task 16): a dusk sky with stars over dark hills, the name carved across the top
 * and the stone standing in the middle. The visitor strikes it: numbers fly, the crust bar runs
 * down, the stone cracks in two stages and breaks in a flash of its heart, then the next age
 * begins with a harder crust and a bigger tool. Only opacity and transform animate.
 *
 * The sky (LCP picture), the name and the uncracked stone are painted from the server HTML
 * (hero-boot.blade.php) and moved here before the first paint, so the LCP never waits for the app.
 */
export default function EpochHero({
    hero,
    text,
    ages,
    showPrices,
}: {
    hero: HeroMedia;
    text: EpochContent['hero'];
    ages: EpochAge[];
    showPrices: boolean;
}) {
    const { site, auth } = usePage().props;
    const stageRef = useRef<HTMLDivElement>(null);
    const skySlot = useRef<HTMLSpanElement>(null);
    const wordSlot = useRef<HTMLSpanElement>(null);
    const stoneSlot = useRef<HTMLSpanElement>(null);
    const [boot] = useState(
        () =>
            typeof document !== 'undefined' &&
            document.getElementById('hero-boot') !== null,
    );
    const [live] = useState(() => !reducedMotion());
    const loaded = useAfterLoad();
    const stages = hero.stages ?? {};
    const stoneSizes = hero.stone?.sizes ?? '50vw';

    const [ageIndex, setAgeIndex] = useState(0);
    const [hits, setHits] = useState(0);
    const [total, setTotal] = useState(0);
    const [broken, setBroken] = useState(false);
    const [pops, setPops] = useState<Pop[]>([]);
    const [shake, setShake] = useState(0);
    // The body of the stone is never remounted (it holds the stone picture moved in from the
    // server HTML, which React does not own): each strike restarts its shake animation instead.
    const bodyRef = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const el = bodyRef.current;
        if (!el || !live || shake === 0) {
            return;
        }
        el.removeAttribute('data-shake');
        void el.offsetWidth;
        el.setAttribute('data-shake', '');
    }, [shake, live]);
    const popId = useRef(0);

    const age = ages[ageIndex % Math.max(1, ages.length)];
    const need = strikesFor(ageIndex + 1);
    const left = Math.max(0, 1 - hits / need);
    const stage = broken
        ? 3
        : hits >= (need * 2) / 3
          ? 2
          : hits >= need / 3
            ? 1
            : 0;

    useLayoutEffect(() => {
        const bootEl = document.getElementById('hero-boot');
        const sky = bootEl?.querySelector('.hx-sky');
        const word = bootEl?.querySelector('h1');
        const stone = bootEl?.querySelector('.hx-s0');
        if (bootEl && sky && word && skySlot.current && wordSlot.current) {
            skySlot.current.replaceWith(sky);
            wordSlot.current.replaceWith(word);
            if (stone && stoneSlot.current) {
                stoneSlot.current.replaceWith(stone);
            }
            bootEl.remove();
        }
    }, []);

    // Pointer parallax of the hills and the stone (desktop pointers, with motion only).
    useEffect(() => {
        const stageEl = stageRef.current;
        if (
            !stageEl ||
            !live ||
            !window.matchMedia('(pointer: fine)').matches
        ) {
            return;
        }
        let frame = 0;
        let x = 0;
        let y = 0;
        const apply = () => {
            frame = 0;
            stageEl.style.setProperty('--mx', x.toFixed(3));
            stageEl.style.setProperty('--my', y.toFixed(3));
        };
        const onMove = (event: PointerEvent) => {
            const rect = stageEl.getBoundingClientRect();
            x = (event.clientX - rect.left) / rect.width - 0.5;
            y = (event.clientY - rect.top) / rect.height - 0.5;
            frame ||= requestAnimationFrame(apply);
        };
        stageEl.addEventListener('pointermove', onMove, { passive: true });

        return () => {
            cancelAnimationFrame(frame);
            stageEl.removeEventListener('pointermove', onMove);
        };
    }, [live]);

    // After a break: a moment for the flash and the message, then the next age.
    useEffect(() => {
        if (!broken) {
            return;
        }
        const timer = window.setTimeout(() => {
            setBroken(false);
            setHits(0);
            setAgeIndex((i) => i + 1);
        }, 2600);

        return () => window.clearTimeout(timer);
    }, [broken]);

    const strike = useCallback(
        (clientX?: number, clientY?: number, target?: HTMLElement) => {
            if (broken) {
                return;
            }
            const base = damageFor(ageIndex + 1);
            const value = Math.round(base * (0.85 + Math.random() * 0.3));
            const next = hits + 1;
            const final = next >= need;
            let x = 50;
            let y = 45;
            if (target && clientX !== undefined && clientY !== undefined) {
                const rect = target.getBoundingClientRect();
                x = ((clientX - rect.left) / rect.width) * 100;
                y = ((clientY - rect.top) / rect.height) * 100;
            }
            const id = ++popId.current;
            setPops((list) => [
                ...list.slice(-7),
                { id, x, y, value: `+${spaced(value)}`, big: final },
            ]);
            window.setTimeout(
                () => setPops((list) => list.filter((p) => p.id !== id)),
                1000,
            );
            setTotal((t) => t + 1);
            setShake((s) => s + 1);
            setHits(next);
            if (final) {
                setBroken(true);
            }
        },
        [ageIndex, broken, hits, need],
    );

    const sky = (
        <picture className="hx-sky">
            {hero.poster_avif && (
                <source
                    type="image/avif"
                    srcSet={hero.poster_avif}
                    sizes={hero.poster_sizes}
                />
            )}
            {hero.poster_webp && (
                <source
                    type="image/webp"
                    srcSet={hero.poster_webp}
                    sizes={hero.poster_sizes}
                />
            )}
            <img
                src={hero.poster ?? undefined}
                alt=""
                width={hero.poster_width}
                height={hero.poster_height}
                fetchPriority="high"
                decoding="async"
            />
        </picture>
    );
    const word = (
        <h1 id="hero-title" className="hx-word">
            {site.name}
        </h1>
    );
    const stone = hero.stone ? (
        <picture className="hx-s0">
            {hero.stone.avif && (
                <source
                    type="image/avif"
                    srcSet={hero.stone.avif}
                    sizes={stoneSizes}
                />
            )}
            <img
                src={hero.stone.src}
                srcSet={hero.stone.webp ?? undefined}
                sizes={stoneSizes}
                alt={hero.stone.alt}
                width={960}
                height={960}
                decoding="async"
                draggable={false}
            />
        </picture>
    ) : null;
    const stageImg = (key: string, className: string) =>
        stages[key] ? (
            <img
                className={className}
                srcSet={stages[key]}
                sizes={stoneSizes}
                alt=""
                width={960}
                height={960}
                decoding="async"
                draggable={false}
            />
        ) : null;

    const message = broken
        ? text.broken
              .replace('{age}', age?.name ?? '')
              .replace('{left}', String(Math.max(0, ages.length - 1)))
        : ageIndex > 0
          ? text.again
          : text.hint;

    return (
        <section
            id="hero"
            className="hx"
            data-test="hero"
            data-live={live ? '' : undefined}
            aria-labelledby="hero-title"
        >
            <div
                ref={stageRef}
                className="hx-stage"
                data-stage={stage}
                style={{ '--left': left } as CSSProperties}
            >
                {boot ? <span ref={skySlot} /> : sky}
                {loaded && hero.hills && (
                    <img
                        className="hx-hills"
                        srcSet={hero.hills}
                        sizes="100vw"
                        alt=""
                        width={1920}
                        height={687}
                        decoding="async"
                    />
                )}
                <span className="hx-dusk" aria-hidden="true" />
                {live && (
                    <span className="hx-embers" aria-hidden="true">
                        {Array.from({ length: 14 }, (_, i) => (
                            <i key={i} style={{ '--i': i } as CSSProperties} />
                        ))}
                    </span>
                )}

                <p className="hx-eyebrow">{text.eyebrow}</p>
                {boot ? <span ref={wordSlot} /> : word}

                <div className="hx-stone" data-broken={broken ? '' : undefined}>
                    <span className="hx-glow" aria-hidden="true" />
                    <button
                        type="button"
                        className="hx-hit"
                        aria-label={`${text.hint}: ${age?.name ?? ''}, ${text.crust} ${Math.round(left * 100)}%`}
                        onClick={(event) =>
                            strike(
                                event.clientX || undefined,
                                event.clientY || undefined,
                                event.currentTarget,
                            )
                        }
                        data-test="hero-strike"
                    >
                        <span ref={bodyRef} className="hx-body">
                            {boot ? <span ref={stoneSlot} /> : stone}
                            {loaded && (
                                <>
                                    {stageImg('stone-crack-1', 'hx-s1')}
                                    {stageImg('stone-crack-2', 'hx-s2')}
                                </>
                            )}
                        </span>
                        <span
                            className="hx-flash"
                            key={`f${ageIndex}${broken}`}
                            aria-hidden="true"
                        />
                        {live && total === 0 && (
                            <>
                                <span className="hx-ring" aria-hidden="true" />
                                <span className="hx-ring" aria-hidden="true" />
                            </>
                        )}
                    </button>
                    <span className="hx-pops" aria-hidden="true">
                        {pops.map((pop) => (
                            <span
                                key={pop.id}
                                className="hx-pop"
                                data-big={pop.big ? '' : undefined}
                                style={{ left: `${pop.x}%`, top: `${pop.y}%` }}
                            >
                                {pop.value}
                                {live &&
                                    Array.from({ length: 6 }, (_, i) => (
                                        <i
                                            key={i}
                                            style={
                                                {
                                                    '--a': `${i * 60 + (pop.id % 7) * 9}deg`,
                                                } as CSSProperties
                                            }
                                        />
                                    ))}
                            </span>
                        ))}
                    </span>
                </div>

                <div className="hx-hud" aria-live="polite">
                    <div className="hx-hud-age">
                        {age?.tool_thumb && (
                            <img
                                src={age.tool_thumb}
                                alt=""
                                width={256}
                                height={256}
                                loading="lazy"
                                decoding="async"
                            />
                        )}
                        <p>
                            <span>
                                {age ? `Age ${age.n}` : ''} · {total}{' '}
                                {total === 1 ? text.strike : text.strikes}
                            </span>
                            <strong>{age?.name}</strong>
                        </p>
                    </div>
                    <div className="hx-bar" role="presentation">
                        <span>{text.crust}</span>
                        <i>
                            <b />
                        </i>
                        <span>{Math.round(left * 100)}%</span>
                    </div>
                    <p className="hx-msg" data-broken={broken ? '' : undefined}>
                        {message}
                    </p>
                </div>

                <div className="hx-copy">
                    <p className="hx-lead">{text.lead}</p>
                    <div className="hx-actions">
                        {auth.user ? (
                            <>
                                <Button asChild size="lg">
                                    <Link href="/play">{text.play}</Link>
                                </Button>
                                {showPrices && (
                                    <Button asChild size="lg" variant="outline">
                                        <Link href="/shop">{text.prices}</Link>
                                    </Button>
                                )}
                            </>
                        ) : (
                            <>
                                <Button asChild size="lg">
                                    <Link href="/register">Create account</Link>
                                </Button>
                                <Button asChild size="lg" variant="outline">
                                    <Link href="/login">Sign in</Link>
                                </Button>
                            </>
                        )}
                    </div>
                    <p className="hx-note">
                        {auth.user ? text.note_user : text.note_guest}
                    </p>
                </div>

                <a className="hx-cue" href="#how-to-play">
                    {text.cue}
                    <svg
                        viewBox="0 0 24 24"
                        width="18"
                        height="18"
                        aria-hidden="true"
                    >
                        <path
                            d="M6 9l6 6 6-6"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                        />
                    </svg>
                </a>
            </div>
        </section>
    );
}
