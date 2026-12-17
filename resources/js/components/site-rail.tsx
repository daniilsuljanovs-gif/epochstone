import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { layerName, layerTop, metres, roman } from '@/components/epoch/types';
import type { EpochContent, EpochData } from '@/components/epoch/types';
import { CoinIcon, SiteLogoIcon } from '@/components/site-logo';
import { Button } from '@/components/ui/button';
import { worldPages } from '@/components/world/world-ui';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Items of the "Game" menu: the game itself and the four world pages. */
const gameLinks = [{ href: '/play', label: 'Play' }, ...worldPages];

const nav = [
    { href: '/shop', label: 'Prices' },
    { href: '/about', label: 'About' },
    { href: '/contact', label: 'Contact' },
];

/**
 * "Game" in the rail: a disclosure button with its links opening under it. Arrow keys move
 * between the links, Escape closes and returns focus to the button, a click outside or leaving
 * with Tab closes.
 */
function GameMenu({ currentPath }: { currentPath: string }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const id = useId();
    const isCurrent = gameLinks.some((l) => currentPath.startsWith(l.href));

    useEffect(() => {
        if (!open) {
            return;
        }
        const onPointer = (event: PointerEvent) => {
            if (!root.current?.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('pointerdown', onPointer);

        return () => document.removeEventListener('pointerdown', onPointer);
    }, [open]);

    const links = () =>
        Array.from(root.current?.querySelectorAll('a') ?? []) as HTMLElement[];
    const focusLink = (index: number) => {
        const all = links();
        all[(index + all.length) % all.length]?.focus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
        const all = links();
        const index = all.indexOf(document.activeElement as HTMLElement);
        if (event.key === 'Escape' && open) {
            event.preventDefault();
            setOpen(false);
            button.current?.focus();
        } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (!open) {
                setOpen(true);
                requestAnimationFrame(() => focusLink(0));
            } else {
                focusLink(index + 1);
            }
        } else if (event.key === 'ArrowUp' && open) {
            event.preventDefault();
            focusLink(index < 0 ? -1 : index - 1);
        } else if (event.key === 'Home' && open && index >= 0) {
            event.preventDefault();
            focusLink(0);
        } else if (event.key === 'End' && open && index >= 0) {
            event.preventDefault();
            focusLink(-1);
        }
    };

    return (
        <div
            ref={root}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
                if (!root.current?.contains(event.relatedTarget as Node)) {
                    setOpen(false);
                }
            }}
        >
            <button
                ref={button}
                type="button"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen((v) => !v)}
                className={cn(
                    'rail-link flex w-full items-center justify-between',
                    (open || isCurrent) && 'is-on',
                )}
                data-test="game-menu-button"
            >
                Game
                <ChevronDown
                    className={cn(
                        'size-4 transition-transform',
                        open && 'rotate-180',
                    )}
                    aria-hidden="true"
                />
            </button>
            <ul
                id={id}
                hidden={!open}
                className="rail-sub"
                data-test="game-menu"
            >
                {gameLinks.map((item) => (
                    <li key={item.href}>
                        <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            aria-current={
                                currentPath.startsWith(item.href)
                                    ? 'page'
                                    : undefined
                            }
                            className="rail-link"
                        >
                            {item.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}

type Anchor = {
    el: HTMLElement;
    depth: number;
    layer: number;
    tone: string;
    plate: string | null;
};

/**
 * Depth of the page on screen (home page only): every element with data-depth (the plates and
 * the layers of the age column) is an anchor; the depth at the reading line (40 % of the
 * screen) is interpolated between the anchor above and the next one, so the counter runs
 * smoothly down the core. Writes the numbers straight into the DOM (no re-render per frame).
 */
function useDepth(
    active: boolean,
    epoch: EpochData | undefined,
    scroll: EpochContent['scroll'] | undefined,
    refs: {
        depth: HTMLElement | null;
        name: HTMLElement | null;
        marker: HTMLElement | null;
        root: HTMLElement | null;
    }[],
    floor: number,
): string | null {
    const [plate, setPlate] = useState<string | null>(null);

    useEffect(() => {
        if (!active || !epoch || !scroll) {
            return;
        }
        let anchors: Anchor[] = [];
        let frame = 0;
        let lastName = '';
        let lastTone = '';
        let lastPlate: string | null = null;
        const collect = () => {
            anchors = Array.from(
                document.querySelectorAll<HTMLElement>('main [data-depth]'),
            ).map((el) => ({
                el,
                depth: Number(el.dataset.depth),
                layer: Number(el.dataset.layer ?? 0),
                tone: el.dataset.tone ?? 'dark',
                plate: el.tagName === 'SECTION' ? el.id : null,
            }));
        };
        const update = () => {
            frame = 0;
            if (anchors.length === 0) {
                collect();
            }
            const line = window.innerHeight * 0.4;
            let i = 0;
            const tops = anchors.map((a) => a.el.getBoundingClientRect().top);
            for (let k = 0; k < anchors.length; k++) {
                if (tops[k] <= line) {
                    i = k;
                }
            }
            const a = anchors[i];
            const b = anchors[i + 1];
            let depth = a?.depth ?? 0;
            if (a && b && b.depth > a.depth && tops[i + 1] > tops[i]) {
                const f = Math.min(
                    1,
                    Math.max(0, (line - tops[i]) / (tops[i + 1] - tops[i])),
                );
                depth = a.depth + (b.depth - a.depth) * f;
            }
            const name = a ? layerName(epoch, a.layer, scroll) : scroll.surface;
            const label =
                a && a.layer > 0 && a.layer <= epoch.ages.length
                    ? `${scroll.age} ${a.layer} · ${name}`
                    : name;
            for (const r of refs) {
                if (r.depth) {
                    r.depth.textContent = metres(
                        Math.round(depth / 10) * 10,
                        scroll.metres,
                    );
                }
                if (r.name && label !== lastName) {
                    r.name.textContent = label;
                }
                r.marker?.style.setProperty(
                    '--at',
                    String(Math.min(1, depth / floor)),
                );
            }
            lastName = label;
            // the rail takes the tone of the layer it sits beside
            const tone = a?.tone ?? 'light';
            if (tone !== lastTone) {
                refs.forEach((r) => r.root?.setAttribute('data-tone', tone));
                lastTone = tone;
            }
            let section: string | null = null;
            for (let k = i; k >= 0; k--) {
                if (anchors[k].plate) {
                    section = anchors[k].plate;
                    break;
                }
            }
            if (section !== lastPlate) {
                lastPlate = section;
                setPlate(section);
            }
        };
        const onScroll = () => {
            frame ||= requestAnimationFrame(update);
        };
        const onResize = () => {
            anchors = [];
            onScroll();
        };
        // the page renders its plates after this effect: collect on the next frames
        const first = window.setTimeout(onResize, 60);
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize);

        return () => {
            window.clearTimeout(first);
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onResize);
        };
    }, [active, epoch, scroll, floor, refs]);

    return plate;
}

/** The core as a bar: one segment per layer, as thick as its metres, coloured by its age. */
function CoreBar({
    epoch,
    floor,
    vertical,
}: {
    epoch: EpochData;
    floor: number;
    vertical: boolean;
}) {
    return (
        <span
            className={vertical ? 'gauge-bar' : 'gauge-strip'}
            aria-hidden="true"
        >
            {epoch.ages.map((age) => (
                <i
                    key={age.n}
                    style={
                        {
                            '--c': age.light,
                            '--s': age.metres / floor,
                        } as CSSProperties
                    }
                />
            ))}
            <i
                className="gauge-deep"
                style={
                    {
                        '--s':
                            1 - layerTop(epoch, epoch.ages.length + 1) / floor,
                    } as CSSProperties
                }
            />
        </span>
    );
}

/**
 * Frame of the site (task 14): from 1024 px a vertical rail on the left with the mark, the
 * menu, the sign-in buttons and, on the home page, the plates and a depth gauge (layer and
 * metres of the core on screen). Below 1024 px a thin bar on top with the depth strip and a
 * menu sheet. Not used on /play, which keeps its own header.
 */
export default function SiteRail() {
    const page = usePage();
    const { auth, site } = page.props;
    const currentPath = page.url.split(/[?#]/)[0];
    const isHome = page.component === 'welcome';
    const props = page.props as unknown as {
        epoch?: EpochData;
        home?: EpochContent;
    };
    const epoch = isHome ? props.epoch : undefined;
    const scroll = isHome ? props.home?.scroll : undefined;
    const [open, setOpen] = useState(false);
    const [plates, setPlates] = useState<{ id: string; label: string }[]>([]);
    const links = nav.filter(
        (item) => item.href !== '/shop' || site.shop_visible,
    );

    const railRef = useRef<HTMLElement>(null);
    const barRef = useRef<HTMLDivElement>(null);
    const depthA = useRef<HTMLElement>(null);
    const nameA = useRef<HTMLElement>(null);
    const markA = useRef<HTMLElement>(null);
    const depthB = useRef<HTMLElement>(null);
    const nameB = useRef<HTMLElement>(null);
    const markB = useRef<HTMLElement>(null);
    // the floor of the gauge: the top of the last plate's layer plus one Deep layer
    const lastLayer = scroll?.blocks[scroll.blocks.length - 1]?.layer ?? 30;
    const floor = epoch ? layerTop(epoch, lastLayer + 1) : 1;
    const [holders, setHolders] = useState<
        {
            depth: HTMLElement | null;
            name: HTMLElement | null;
            marker: HTMLElement | null;
            root: HTMLElement | null;
        }[]
    >([]);

    useEffect(() => {
        setHolders([
            {
                depth: depthA.current,
                name: nameA.current,
                marker: markA.current,
                root: railRef.current,
            },
            {
                depth: depthB.current,
                name: nameB.current,
                marker: markB.current,
                root: barRef.current,
            },
        ]);
    }, [isHome]);

    useEffect(() => {
        if (!isHome || !scroll) {
            setPlates([]);

            return;
        }
        const timer = window.setTimeout(() => {
            setPlates(
                scroll.blocks
                    .filter((b) => document.getElementById(b.id))
                    .map((b) => ({ id: b.id, label: b.label })),
            );
        }, 0);

        return () => window.clearTimeout(timer);
    }, [isHome, scroll]);

    useEffect(() => {
        setOpen(false);
    }, [currentPath]);

    const current = useDepth(
        isHome && holders.length > 0,
        epoch,
        scroll,
        holders,
        floor,
    );

    const account = auth.user ? (
        <>
            <Link
                href="/account/wallet"
                className="rail-balance mono"
                data-test="header-balance"
            >
                <CoinIcon className="size-5" />
                {formatNumber(auth.user.balance)} <span>{site.coin.name}</span>
            </Link>
            <Link href="/account" className="rail-link">
                My account
            </Link>
            <Link
                href="/logout"
                method="post"
                as="button"
                className="rail-link text-left"
            >
                Log out
            </Link>
        </>
    ) : (
        <>
            <Button asChild size="sm" className="w-full">
                <Link href="/register">Create account</Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="w-full">
                <Link href="/login">Sign in</Link>
            </Button>
        </>
    );

    return (
        <>
            <aside
                ref={railRef}
                className="rail"
                data-tone={isHome ? 'light' : 'dark'}
                aria-label={site.name}
            >
                <Link
                    href="/"
                    aria-label={`${site.name} home`}
                    className="rail-mark"
                >
                    <SiteLogoIcon className="size-9" />
                    <span>{site.name}</span>
                </Link>
                <p className="rail-tagline mono">{site.tagline}</p>

                <nav className="rail-nav" aria-label="Main">
                    <GameMenu currentPath={currentPath} />
                    {links.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'rail-link',
                                currentPath.startsWith(item.href) && 'is-on',
                            )}
                            aria-current={
                                currentPath.startsWith(item.href)
                                    ? 'page'
                                    : undefined
                            }
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                {isHome && scroll && plates.length > 0 && (
                    <nav className="rail-plates" aria-label={scroll.contents}>
                        <p className="mono">{scroll.contents}</p>
                        <ol>
                            {plates.map((p, i) => (
                                <li key={p.id}>
                                    <a
                                        href={`#${p.id}`}
                                        className={cn(
                                            current === p.id && 'is-on',
                                        )}
                                        aria-current={
                                            current === p.id
                                                ? 'location'
                                                : undefined
                                        }
                                    >
                                        <span className="mono">
                                            {roman(i + 1)}
                                        </span>
                                        {p.label}
                                    </a>
                                </li>
                            ))}
                        </ol>
                    </nav>
                )}

                <div className="rail-account">{account}</div>

                {isHome && epoch && scroll && (
                    <div className="gauge" aria-hidden="true">
                        <p className="gauge-label mono">{scroll.label}</p>
                        <div className="gauge-body">
                            <span
                                ref={markA}
                                className="gauge-track"
                                style={{ '--at': 0 } as CSSProperties}
                            >
                                <CoreBar epoch={epoch} floor={floor} vertical />
                                <b className="gauge-marker" />
                            </span>
                            <div>
                                <b ref={depthA} className="gauge-depth mono">
                                    0 {scroll.metres}
                                </b>
                                <span ref={nameA} className="gauge-name">
                                    {scroll.surface}
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </aside>

            <div
                ref={barRef}
                className="topbar"
                data-tone={isHome ? 'light' : 'dark'}
            >
                <div className="topbar-row">
                    <Link
                        href="/"
                        aria-label={`${site.name} home`}
                        className="rail-mark"
                    >
                        <SiteLogoIcon className="size-7" />
                        <span>{site.name}</span>
                    </Link>
                    {isHome && scroll && (
                        <span className="topbar-depth mono" aria-hidden="true">
                            <b ref={depthB}>0 {scroll.metres}</b>
                            <span ref={nameB}>{scroll.surface}</span>
                        </span>
                    )}
                    <button
                        type="button"
                        className="topbar-menu"
                        aria-label={open ? 'Close menu' : 'Open menu'}
                        aria-expanded={open}
                        onClick={() => setOpen((v) => !v)}
                    >
                        {open ? <X /> : <Menu />}
                    </button>
                </div>
                {isHome && epoch && (
                    <span
                        ref={markB}
                        className="topbar-track"
                        style={{ '--at': 0 } as CSSProperties}
                    >
                        <CoreBar epoch={epoch} floor={floor} vertical={false} />
                        <b className="gauge-marker" />
                    </span>
                )}
                {open && (
                    <nav className="topbar-sheet" aria-label="Main">
                        <p className="mono">Game</p>
                        <ul className="topbar-grid">
                            {gameLinks.map((item) => (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className="rail-link"
                                        onClick={() => setOpen(false)}
                                        aria-current={
                                            currentPath.startsWith(item.href)
                                                ? 'page'
                                                : undefined
                                        }
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        {links.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="rail-link"
                            >
                                {item.label}
                            </Link>
                        ))}
                        <div className="topbar-account">{account}</div>
                    </nav>
                )}
            </div>
        </>
    );
}
