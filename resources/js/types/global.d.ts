import type { Auth } from '@/types/auth';
import type { SiteInfo } from '@/types/site';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            site: SiteInfo;
            auth: Auth;
            flash: { success: string | null; error: string | null };
            [key: string]: unknown;
        };
    }
}
