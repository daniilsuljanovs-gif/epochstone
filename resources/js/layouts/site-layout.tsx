import { usePage } from '@inertiajs/react';
import { useLayoutEffect } from 'react';
import type { ReactNode } from 'react';
import CookieBanner from '@/components/cookie-banner';
import FlashMessage from '@/components/flash-message';
import SiteFooter from '@/components/site-footer';
import SiteHeader from '@/components/site-header';

/**
 * Wraps every page (task 16): the top header, flash messages, footer and cookie banner.
 * On the home page the header floats over the hero (site-header.tsx).
 * An inner page may get its first-screen picture painted from the server HTML (#page-boot,
 * app.blade.php and site.config.php page_preload); the page takes over before its first paint.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
    const { component } = usePage();

    useLayoutEffect(() => {
        // hidden, not removed: removing the painted LCP picture makes Chrome drop that LCP entry
        // and count the page's own (later) picture instead
        const boot = document.getElementById('page-boot');
        if (boot) {
            boot.style.visibility = 'hidden';
        }
    }, []);

    return (
        <div
            className="flex min-h-svh flex-col bg-background text-foreground"
            data-page={component}
        >
            <SiteHeader />
            <FlashMessage />
            <main className="flex-1">{children}</main>
            <SiteFooter />
            <CookieBanner />
        </div>
    );
}
