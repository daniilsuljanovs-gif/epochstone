import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';

const items = [
    { href: '/account', label: 'Overview' },
    { href: '/account/profile', label: 'Profile & billing' },
    { href: '/account/password', label: 'Password' },
    { href: '/account/payments', label: 'Payments & invoices' },
    { href: '/account/wallet', label: 'Balance history' },
    { href: '/account/close', label: 'Close account' },
];

export default function AccountLayout({
    title = '',
    children,
}: {
    title?: string;
    children: ReactNode;
}) {
    const { isCurrentUrl } = useCurrentUrl();

    return (
        <div className="mx-auto max-w-6xl px-4 py-10">
            <h1 className="mb-8 text-5xl uppercase sm:text-6xl">My account</h1>
            <div className="flex flex-col gap-8 md:flex-row">
                <nav className="flex shrink-0 flex-row flex-wrap gap-1 md:w-56 md:flex-col">
                    {items.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground',
                                isCurrentUrl(item.href) &&
                                    'border-l-2 border-brand bg-accent font-medium text-foreground',
                            )}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>
                <section className="min-w-0 flex-1">
                    {title && (
                        <h2 className="mb-5 text-3xl tracking-wide uppercase">
                            {title}
                        </h2>
                    )}
                    {children}
                </section>
            </div>
        </div>
    );
}
