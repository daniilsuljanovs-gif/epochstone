<?php

namespace App\Support;

use Illuminate\Support\Arr;
use Symfony\Component\Intl\Countries;

/**
 * Read access to site.config.php with a few helpers.
 */
class Site
{
    public static function get(string $key, mixed $default = null): mixed
    {
        return config('site.'.$key, $default);
    }

    public static function name(): string
    {
        return (string) self::get('name');
    }

    public static function currency(): string
    {
        return (string) self::get('currency.code');
    }

    /**
     * Format an amount in cents, e.g. 499 -> "€4.99".
     */
    public static function money(int $cents, ?string $currency = null): string
    {
        $currency ??= self::currency();
        $symbol = $currency === self::currency() ? (string) self::get('currency.symbol') : $currency.' ';

        return $symbol.number_format($cents / 100, 2, '.', ',');
    }

    /**
     * @return array<int, array{key: string, title: string, coins: int, price: int, badge: string|null, price_label: string}>
     */
    public static function packages(): array
    {
        return array_map(fn (array $p) => [
            'key' => $p['key'],
            'title' => $p['title'],
            'coins' => (int) $p['coins'],
            'price' => (int) $p['price'],
            'badge' => $p['badge'] ?? null,
            'price_label' => self::money((int) $p['price']),
        ], self::get('packages', []));
    }

    /**
     * @return array{key: string, title: string, coins: int, price: int, badge: string|null, price_label: string}|null
     */
    public static function package(string $key): ?array
    {
        return Arr::first(self::packages(), fn (array $p) => $p['key'] === $key);
    }

    /**
     * Coins for a custom amount in cents.
     */
    public static function coinsForAmount(int $cents): int
    {
        return intdiv($cents * (int) self::get('custom_amount.coins_per_unit'), 100);
    }

    /**
     * @return list<string>
     */
    public static function forbiddenCountries(): array
    {
        return array_map('strtoupper', self::get('forbidden_countries', []));
    }

    /**
     * Countries a customer can choose: all ISO countries minus the forbidden ones.
     *
     * @return array<string, string> code => English name
     */
    public static function allowedCountries(): array
    {
        $names = Countries::getNames('en');

        return array_diff_key($names, array_flip(self::forbiddenCountries()));
    }

    public static function countryName(?string $code): string
    {
        if (! $code) {
            return '';
        }

        return Countries::exists($code) ? Countries::getName($code, 'en') : $code;
    }

    /**
     * Current versions of the legal documents, e.g. ['terms' => '1.0', ...].
     *
     * @return array<string, string>
     */
    public static function documentVersions(): array
    {
        return array_map(fn (array $d) => (string) $d['version'], self::get('documents', []));
    }

    /**
     * Seller details used in the footer, invoices and legal pages.
     *
     * @return array<string, string|null>
     */
    public static function seller(): array
    {
        return [
            'name' => self::get('company.name'),
            'number' => self::get('company.number'),
            'address' => self::get('company.address'),
            'country' => self::get('company.country'),
            'vat' => self::get('company.vat'),
            'email' => self::get('support.email'),
            'website' => self::get('domain'),
        ];
    }

    /**
     * Legal pages: slug => title. Used by the footer, routes and the link test.
     *
     * @return array<string, string>
     */
    public static function legalPages(): array
    {
        return [
            'terms' => 'Terms & Conditions',
            'privacy' => 'Privacy Policy',
            'cookies' => 'Cookie Policy',
            'refund' => 'Refund & Cancellation Policy',
            'delivery' => 'Payment & Delivery Policy',
        ];
    }

    /**
     * Variables available in the legal templates (resources/views/legal/*.blade.php).
     *
     * @return array<string, mixed>
     */
    public static function legalViewData(): array
    {
        $forbidden = array_map(fn (string $code) => self::countryName($code), self::forbiddenCountries());
        sort($forbidden);

        return [
            'site' => config('site'),
            'siteName' => self::name(),
            'siteUrl' => 'https://'.self::get('domain'),
            'company' => self::get('company'),
            'support' => self::get('support'),
            'legal' => self::get('legal'),
            'currency' => self::get('currency'),
            'coin' => self::get('coin'),
            'packages' => self::packages(),
            'customAmount' => [
                'enabled' => (bool) self::get('custom_amount.enabled'),
                'min' => self::money((int) self::get('custom_amount.min')),
                'max' => self::money((int) self::get('custom_amount.max')),
                'coins_per_unit' => (int) self::get('custom_amount.coins_per_unit'),
            ],
            'descriptor' => self::get('descriptor'),
            'paymentMethods' => self::get('payment.methods'),
            'forbiddenCountries' => $forbidden,
            'documents' => self::get('documents'),
            'minAge' => (int) self::get('legal.min_age'),
            'links' => [
                'terms' => url('/legal/terms'),
                'privacy' => url('/legal/privacy'),
                'cookies' => url('/legal/cookies'),
                'refund' => url('/legal/refund'),
                'delivery' => url('/legal/delivery'),
                'contact' => url('/contact'),
                'about' => url('/about'),
                'account' => url('/account'),
            ],
        ];
    }

    /**
     * Data shared with every Inertia page.
     *
     * @return array<string, mixed>
     */
    /**
     * Hero media from the config, with flags telling which video files exist in public/.
     *
     * The poster comes with AVIF and WebP srcsets built from the responsive copies that exist.
     *
     * @return array{video: ?string, video_webm: ?string, poster: ?string, poster_avif: ?string, poster_webp: ?string, poster_width: int, poster_height: int, poster_mobile_avif: ?string, poster_mobile_webp: ?string, poster_alt: string, has_video: bool, has_webm: bool, gameplay: ?array{mp4: ?string, webm: ?string, poster: string, width: int, height: int}}
     */
    public static function hero(): array
    {
        $hero = (array) self::get('hero', []);
        $exists = fn (?string $path): bool => $path !== null && is_file(public_path(ltrim($path, '/')));
        $srcset = function (string $format, string $set = 'poster') use ($hero, $exists): ?string {
            $base = $hero["{$set}_set"] ?? $hero[$set]['set'] ?? null;
            if ($base === null) {
                return null;
            }
            $items = collect($hero["{$set}_widths"] ?? $hero[$set]['widths'] ?? [])
                ->filter(fn (int $width): bool => $exists("{$base}-{$width}.{$format}"))
                ->map(fn (int $width): string => "{$base}-{$width}.{$format} {$width}w");

            return $items->isEmpty() ? null : $items->implode(', ');
        };

        return [
            'video' => $hero['video'] ?? null,
            'video_webm' => $hero['video_webm'] ?? null,
            // null until the picture exists: no preload of a missing file, the hero draws its gradient
            'poster' => $exists($hero['poster'] ?? null) ? $hero['poster'] : null,
            'poster_avif' => $srcset('avif'),
            'poster_webp' => $srcset('webp'),
            'poster_width' => (int) ($hero['poster_size'][0] ?? 1920),
            'poster_height' => (int) ($hero['poster_size'][1] ?? 1080),
            'poster_mobile_avif' => $srcset('avif', 'poster_mobile'),
            'poster_mobile_webp' => $srcset('webp', 'poster_mobile'),
            'poster_alt' => (string) ($hero['poster_alt'] ?? ''),
            'poster_sizes' => (string) ($hero['poster_sizes'] ?? '100vw'),
            // Task 16: the dark hills over the sky and the stone the visitor strikes.
            'hills' => $hero['hills'] ?? null,
            'stone' => isset($hero['stone']) ? [
                'avif' => $srcset('avif', 'stone'),
                'webp' => $srcset('webp', 'stone'),
                'src' => "{$hero['stone']['set']}-720.webp",
                'sizes' => (string) $hero['stone']['sizes'],
                'alt' => (string) $hero['stone']['alt'],
            ] : null,
            // Later stages of the stone (same folder, webp only), loaded after the page.
            'stages' => collect($hero['stages'] ?? [])
                ->mapWithKeys(fn (string $key): array => [$key => collect($hero['stone']['widths'] ?? $hero['poster_widths'] ?? [])
                    ->map(fn (int $width): string => dirname((string) ($hero['stone']['set'] ?? $hero['poster_set'] ?? ''))."/{$key}-{$width}.webp")
                    ->filter($exists)
                    ->map(fn (string $path): string => $path.' '.preg_replace('/^.*-(\d+)\.webp$/', '$1', $path).'w')
                    ->implode(', ')])
                ->filter()
                ->all(),
            'has_video' => $exists($hero['video'] ?? null),
            'has_webm' => $exists($hero['video_webm'] ?? null),
            'gameplay' => isset($hero['gameplay']) && ($exists($hero['gameplay']['mp4'] ?? null) || $exists($hero['gameplay']['webm'] ?? null)) ? [
                'mp4' => $exists($hero['gameplay']['mp4'] ?? null) ? $hero['gameplay']['mp4'] : null,
                'webm' => $exists($hero['gameplay']['webm'] ?? null) ? $hero['gameplay']['webm'] : null,
                'poster' => (string) $hero['gameplay']['poster'],
                'width' => (int) $hero['gameplay']['size'][0],
                'height' => (int) $hero['gameplay']['size'][1],
            ] : null,
        ];
    }

    /**
     * Texts, picture paths and the scroll metaphor of the home page (content/home.php).
     * Pictures whose file is missing in public/ become null, so the page draws its
     * neutral gradient instead of a broken image.
     *
     * @return array<string, mixed>
     */
    public static function home(): array
    {
        $file = base_path('content/home.php');
        $home = is_file($file) ? (array) require $file : [];

        $clean = function (mixed $value) use (&$clean): mixed {
            if (! is_array($value)) {
                return $value;
            }
            if (isset($value['src']) && is_string($value['src']) && str_starts_with($value['src'], '/')) {
                return is_file(public_path(ltrim($value['src'], '/'))) ? $value : null;
            }

            return array_map($clean, $value);
        };

        return $clean($home);
    }

    /**
     * Whether prices, packages and the item catalog may be shown to this visitor.
     */
    public static function shopVisibleFor(?object $user): bool
    {
        return $user !== null || (bool) self::get('shop.guest_visible', true);
    }

    public static function shared(): array
    {
        return [
            'name' => self::name(),
            'tagline' => self::get('tagline'),
            'domain' => self::get('domain'),
            'company' => self::get('company'),
            'support' => self::get('support'),
            'currency' => self::get('currency'),
            'coin' => self::get('coin'),
            'descriptor' => self::get('descriptor'),
            'payment_methods' => self::get('payment.methods'),
            'legal_pages' => collect(self::legalPages())
                ->map(fn ($title, $slug) => ['title' => $title, 'href' => '/legal/'.$slug])
                ->values(),
            'min_age' => (int) self::get('legal.min_age'),
            'colophon' => (string) self::get('theme.colophon', ''),
        ];
    }
}
