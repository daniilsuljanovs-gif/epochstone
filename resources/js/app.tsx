import { createInertiaApp } from '@inertiajs/react';
import AccountLayout from '@/layouts/account-layout';
import AuthLayout from '@/layouts/auth-layout';
import SiteLayout from '@/layouts/site-layout';

const appName = import.meta.env.VITE_APP_NAME || 'Game';

void createInertiaApp({
    title: (title) => {
        const name =
            (
                document.querySelector(
                    'meta[name="site-name"]',
                ) as HTMLMetaElement | null
            )?.content || appName;
        return title ? `${title} - ${name}` : name;
    },
    layout: (name) => {
        switch (true) {
            case name === 'play':
                return SiteLayout;
            case name.startsWith('auth/'):
                return [SiteLayout, AuthLayout];
            case name.startsWith('account/'):
                return [SiteLayout, AccountLayout];
            default:
                return SiteLayout;
        }
    },
    strictMode: true,
    progress: {
        color: '#f59e0b',
    },
});
