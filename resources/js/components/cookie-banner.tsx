import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Link } from '@inertiajs/react';

/**
 * Cookie banner (checklist item 14): accept all, necessary only, customise.
 * The choice is stored in the cookie_consent cookie for 12 months.
 * The footer link "Cookie settings" reopens it via the open-cookie-settings event.
 */
type Consent = {
    necessary: true;
    preferences: boolean;
    analytics: boolean;
    v: 1;
    at: string;
};

const COOKIE = 'cookie_consent';

export function readCookieConsent(): Consent | null {
    const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith(COOKIE + '='));
    if (!match) {
        return null;
    }
    try {
        return JSON.parse(decodeURIComponent(match.split('=')[1])) as Consent;
    } catch {
        return null;
    }
}

function saveCookieConsent(preferences: boolean, analytics: boolean): void {
    const value: Consent = {
        necessary: true,
        preferences,
        analytics,
        v: 1,
        at: new Date().toISOString(),
    };
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${secure}`;
    window.dispatchEvent(
        new CustomEvent('cookie-consent-changed', { detail: value }),
    );
}

export function openCookieSettings(): void {
    window.dispatchEvent(new Event('open-cookie-settings'));
}

export default function CookieBanner() {
    const [open, setOpen] = useState(false);
    const [customise, setCustomise] = useState(false);
    const [preferences, setPreferences] = useState(false);
    const [analytics, setAnalytics] = useState(false);

    useEffect(() => {
        const current = readCookieConsent();
        if (!current) {
            setOpen(true);
        }
        const reopen = () => {
            const saved = readCookieConsent();
            setPreferences(saved?.preferences ?? false);
            setAnalytics(saved?.analytics ?? false);
            setCustomise(true);
            setOpen(true);
        };
        window.addEventListener('open-cookie-settings', reopen);
        return () => window.removeEventListener('open-cookie-settings', reopen);
    }, []);

    if (!open) {
        return null;
    }

    const choose = (p: boolean, a: boolean) => {
        saveCookieConsent(p, a);
        setOpen(false);
        setCustomise(false);
    };

    return (
        <div
            role="dialog"
            aria-labelledby="cookie-title"
            aria-live="polite"
            data-test="cookie-banner"
            className="fixed inset-x-0 bottom-0 z-50 p-4"
        >
            <div className="mx-auto max-w-3xl rounded-md border border-border bg-card p-5 text-card-foreground shadow-2xl">
                <h2 id="cookie-title" className="text-base font-semibold">
                    Cookies on this site
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    We use strictly necessary cookies to keep you logged in and
                    the site secure. Optional cookies are off until you allow
                    them. Read the{' '}
                    <Link href="/legal/cookies" className="underline">
                        Cookie Policy
                    </Link>
                    .
                </p>

                {customise && (
                    <div className="mt-4 space-y-3 rounded-lg border border-border p-4 text-sm">
                        <label className="flex items-center justify-between gap-4">
                            <span>
                                <strong>Strictly necessary</strong>
                                <span className="block text-muted-foreground">
                                    Login session, security, your cookie choice.
                                    Always on.
                                </span>
                            </span>
                            <Checkbox checked disabled aria-label="Necessary" />
                        </label>
                        <label className="flex items-center justify-between gap-4">
                            <span>
                                <strong>Preferences</strong>
                                <span className="block text-muted-foreground">
                                    Remember interface settings between visits.
                                </span>
                            </span>
                            <Checkbox
                                checked={preferences}
                                onCheckedChange={(v) =>
                                    setPreferences(v === true)
                                }
                                aria-label="Preferences"
                            />
                        </label>
                        <label className="flex items-center justify-between gap-4">
                            <span>
                                <strong>Analytics</strong>
                                <span className="block text-muted-foreground">
                                    Anonymous statistics to improve the site.
                                </span>
                            </span>
                            <Checkbox
                                checked={analytics}
                                onCheckedChange={(v) =>
                                    setAnalytics(v === true)
                                }
                                aria-label="Analytics"
                            />
                        </label>
                    </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                    <Button onClick={() => choose(true, true)}>
                        Accept all
                    </Button>
                    <Button
                        variant="secondary"
                        onClick={() => choose(false, false)}
                    >
                        Necessary only
                    </Button>
                    {customise ? (
                        <Button
                            variant="outline"
                            onClick={() => choose(preferences, analytics)}
                        >
                            Save choice
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            onClick={() => setCustomise(true)}
                        >
                            Customise
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
