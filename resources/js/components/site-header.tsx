import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import SiteLogo, { CoinIcon } from '@/components/site-logo';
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
 * "Game" in the desktop header: a disclosure button with a list of links.
 * The links stay in the page (hidden while closed). Arrow keys move between them,
 * Escape closes and returns focus to the button, a click outside or leaving with Tab closes.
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
            className="relative"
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
                    'flex items-center gap-1 transition-colors hover:text-ink',
                    open || isCurrent ? 'text-ink' : 'text-dim',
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
                className="absolute top-full left-0 mt-4 w-56 border border-edge bg-panel py-2 shadow-[0_18px_40px_rgb(0_0_0/0.45)]"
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
                            className={cn(
                                'block border-l-2 px-4 py-2 transition-colors hover:bg-canvas hover:text-ink focus-visible:bg-canvas focus-visible:text-ink',
                                currentPath.startsWith(item.href)
                                    ? 'border-brand text-ink'
                                    : 'border-transparent text-dim',
                            )}
                        >
                            {item.label}
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Top header of every page (task 16); on the home page it floats over the hero. */
export default function SiteHeader() {
    const { auth, site } = usePage().props;
    const currentPath = usePage().url.split(/[?#]/)[0];
    // The home page uses the wider column (shell), the other pages keep max-w-6xl
    const isHome = currentPath === '/';
    const [open, setOpen] = useState(false);
    // Home page: the header floats over the hero and turns solid once the page has scrolled.
    const [solid, setSolid] = useState(!isHome);
    useEffect(() => {
        if (!isHome) {
            setSolid(true);

            return;
        }
        const onScroll = () => setSolid(window.scrollY > 24);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => window.removeEventListener('scroll', onScroll);
    }, [isHome]);
    const links = nav.filter(
        (item) => item.href !== '/shop' || site.shop_visible,
    );

    return (
        <header
            className={cn(
                'site-header top-0 z-40 border-b transition-[background-color,border-color] duration-300',
                isHome ? 'fixed inset-x-0' : 'sticky',
                solid || open
                    ? 'border-edge/70 bg-canvas/88 backdrop-blur-md'
                    : 'border-transparent bg-transparent',
            )}
            data-solid={solid ? '' : undefined}
        >
            <div
                className={`site-header-row flex h-16 items-center gap-8 ${isHome ? 'shell' : 'mx-auto max-w-6xl px-4 sm:px-6'}`}
            >
                <Link
                    href="/"
                    aria-label={`${site.name} home`}
                    className="shrink-0"
                >
                    <SiteLogo />
                </Link>

                <nav className="hidden items-center gap-6 text-[0.9375rem] font-medium md:flex">
                    <GameMenu currentPath={currentPath} />
                    {links.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="text-dim transition-colors hover:text-ink"
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>

                <div className="ml-auto hidden items-center gap-3 md:flex">
                    {auth.user ? (
                        <>
                            <Link
                                href="/account/wallet"
                                className="flex items-center gap-1.5 border border-edge px-3 py-1 text-sm tabular-nums hover:border-brand/60"
                                data-test="header-balance"
                            >
                                <CoinIcon className="size-5" />
                                {formatNumber(auth.user.balance)}{' '}
                                <span className="text-dim">
                                    {site.coin.name}
                                </span>
                            </Link>
                            <Button asChild variant="ghost" size="sm">
                                <Link href="/account">My account</Link>
                            </Button>
                            <Button asChild variant="ghost" size="sm">
                                <Link href="/logout" method="post" as="button">
                                    Log out
                                </Link>
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button asChild variant="ghost" size="sm">
                                <Link href="/login">Log in</Link>
                            </Button>
                            <Button asChild size="sm">
                                <Link href="/register">Create account</Link>
                            </Button>
                        </>
                    )}
                </div>

                <button
                    type="button"
                    className="-mr-2 ml-auto p-2 md:hidden"
                    aria-label={open ? 'Close menu' : 'Open menu'}
                    aria-expanded={open}
                    onClick={() => setOpen((v) => !v)}
                >
                    {open ? <X /> : <Menu />}
                </button>
            </div>

            {open && (
                <nav className="flex flex-col border-t border-edge px-4 py-2 text-base md:hidden">
                    <p className="pt-3 pb-1 text-sm text-dim">Game</p>
                    <ul className="grid grid-cols-2 border-b border-edge/60 pb-2">
                        {gameLinks.map((item) => (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    className="block py-2.5"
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
                            className="border-b border-edge/60 py-3"
                        >
                            {item.label}
                        </Link>
                    ))}
                    {auth.user ? (
                        <>
                            <Link
                                href="/account"
                                className="border-b border-edge/60 py-3"
                            >
                                My account ({formatNumber(auth.user.balance)}{' '}
                                {site.coin.name})
                            </Link>
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="py-3 text-left"
                            >
                                Log out
                            </Link>
                        </>
                    ) : (
                        <>
                            <Link
                                href="/login"
                                className="border-b border-edge/60 py-3"
                            >
                                Log in
                            </Link>
                            <Link
                                href="/register"
                                className="py-3 font-semibold text-brand"
                            >
                                Create account
                            </Link>
                        </>
                    )}
                </nav>
            )}
        </header>
    );
}
