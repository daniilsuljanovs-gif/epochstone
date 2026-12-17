import { usePage } from '@inertiajs/react';
import { cn } from '@/lib/utils';

/**
 * Logo mark of the site (public/img/logo-mark.png, 64 px webp copy on the page). Per site: the
 * picture only; the word mark is site.name in the display font.
 */
export function SiteLogoIcon({ className }: { className?: string }) {
    return (
        <img
            src="/img/logo-mark-64.webp"
            alt=""
            width={32}
            height={32}
            className={cn('size-8 object-contain', className)}
        />
    );
}

/** Icon of the in-game currency (public/img/icons/icon-coin.webp). */
export function CoinIcon({ className }: { className?: string }) {
    return (
        <img
            src="/img/icons/icon-coin.webp"
            alt=""
            width={24}
            height={24}
            className={cn('size-6 object-contain', className)}
        />
    );
}

export default function SiteLogo({ className }: { className?: string }) {
    const { site } = usePage().props;

    return (
        <span className={cn('flex items-center gap-2', className)}>
            <SiteLogoIcon />
            <span className="font-display text-xl leading-none font-bold tracking-[0.08em] uppercase">
                {site.name}
            </span>
        </span>
    );
}
