import { Link, usePage } from '@inertiajs/react';
import { CardLogos } from '@/components/card-logos';
import { openCookieSettings } from '@/components/cookie-banner';
import { SiteLogoIcon } from '@/components/site-logo';
import { worldPages } from '@/components/world/world-ui';

/**
 * Footer on every page, set like the colophon at the end of a book (task 14): the mark and
 * the name on the centre line, company details in small capitals, the link lists as short
 * runs separated by middots, card logos and the colophon line. Keeps company details, support,
 * all legal links, Visa/Mastercard and Cookie settings (checklist items 1, 2, 5, 10, 14).
 */
export default function SiteFooter() {
    const { site } = usePage().props;
    const year = new Date().getFullYear();
    // The home page uses the wider column (shell), the other pages keep max-w-6xl
    const isHome = usePage().url.split(/[?#]/)[0] === '/';
    const wrap = isHome ? 'shell' : 'mx-auto max-w-6xl px-4 sm:px-6';

    return (
        <footer className="colophon" data-test="site-footer">
            <div className={`${wrap} colophon-inner`}>
                <p className="colophon-mark">
                    <SiteLogoIcon className="size-10" />
                    <span>{site.name}</span>
                </p>
                <p className="colophon-note">
                    {site.tagline}. {site.coin.name} are a virtual in-game
                    currency with no monetary value: they cannot be withdrawn,
                    exchanged or transferred. One-time payments, no
                    subscriptions. {site.min_age}+ only.
                </p>

                <span className="colophon-rule" aria-hidden="true" />

                <div className="colophon-lists">
                    <div>
                        <h3 className="mono">Game</h3>
                        <ul>
                            <li>
                                <Link href="/play">Play</Link>
                            </li>
                            {worldPages.map((page) => (
                                <li key={page.href}>
                                    <Link href={page.href}>{page.label}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h3 className="mono">Legal</h3>
                        <ul>
                            {site.legal_pages.map((page) => (
                                <li key={page.href}>
                                    <Link href={page.href}>{page.title}</Link>
                                </li>
                            ))}
                            <li>
                                <button
                                    type="button"
                                    onClick={openCookieSettings}
                                    data-test="cookie-settings"
                                >
                                    Cookie settings
                                </button>
                            </li>
                        </ul>
                    </div>
                    <div>
                        <h3 className="mono">Company</h3>
                        <ul>
                            <li>
                                <Link href="/about">About Us</Link>
                            </li>
                            <li>
                                <Link href="/contact">Contact Us</Link>
                            </li>
                            {site.shop_visible && (
                                <li>
                                    <Link href="/shop">Prices</Link>
                                </li>
                            )}
                            <li>
                                <a
                                    href={`mailto:${site.support.email}`}
                                    className="break-all"
                                >
                                    {site.support.email}
                                </a>
                            </li>
                            <li>{site.support.hours}</li>
                        </ul>
                    </div>
                </div>

                <span className="colophon-rule" aria-hidden="true" />

                <address className="colophon-company mono">
                    <strong>{site.company.name}</strong> · Company number:{' '}
                    {site.company.number}
                    {site.company.vat && <> · VAT: {site.company.vat}</>}
                    <br />
                    {site.company.address}, {site.company.country}
                </address>
                <CardLogos className="colophon-cards" />
                <p className="colophon-legal">
                    © {year} {site.company.name}. All rights reserved. Prices in{' '}
                    {site.currency.code},{' '}
                    {site.currency.taxes_note.toLowerCase()}. Card payments are
                    processed securely by our payment provider; card data never
                    reaches this site.
                </p>
                {site.colophon && (
                    <p className="colophon-line">{site.colophon}</p>
                )}
            </div>
        </footer>
    );
}
