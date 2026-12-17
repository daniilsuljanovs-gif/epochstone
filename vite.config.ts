import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { local } from 'laravel-vite-plugin/fonts';
import { defineConfig, lazyPlugins } from 'vite-plus';

// Media paths written in the scripts get "?v=<build>" (the server marks its own the same way,
// app/Http/Middleware/VersionMediaUrls.php), so redone art is not served from an old cache.
const mediaVersion = Date.now().toString(36);
const versionMedia = {
    name: 'version-media-urls',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
        if (!/resources[/\\]js[/\\].*\.tsx?$/.test(id)) {
            return null;
        }
        const out = code.replace(
            /(\/(?:img|game|video)\/[A-Za-z0-9_\-./${}]+?\.(?:webp|avif|png|jpe?g|svg|mp4|webm))(?![\w?])/g,
            `$1?v=${mediaVersion}`,
        );

        return out === code ? null : { code: out, map: null };
    },
};

export default defineConfig({
    plugins: lazyPlugins(() => [
        versionMedia,
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
            fonts: [
                // Self-hosted woff2 only (bunny() also emits a .woff face, which the
                // browser picked over the preloaded woff2). One preload: the h1 weight.
                // Fallbacks with size-adjust are in app.css (optimizedFallbacks needs
                // the fontaine package).
                // Task 16: headings Cinzel 700 (carved capitals, the face the game already
                // draws its numbers in), preloaded for the hero name. Text: Inter. JetBrains Mono
                // only for figures in the account pages. From @fontsource, in resources/fonts.
                local('Cinzel', {
                    variants: [
                        {
                            src: 'resources/fonts/cinzel-700-normal.woff2',
                            weight: 700,
                        },
                    ],
                    preload: [{ weight: 700, style: 'normal' }],
                    optimizedFallbacks: false,
                }),
                local('JetBrains Mono', {
                    variants: [400, 500].map((weight) => ({
                        src: `resources/fonts/jetbrains-mono-${weight}-normal.woff2`,
                        weight,
                    })),
                    preload: false,
                    optimizedFallbacks: false,
                }),
                local('Inter', {
                    variants: [400, 500, 600, 700].map((weight) => ({
                        src: `resources/fonts/inter-${weight}-normal.woff2`,
                        weight,
                    })),
                    preload: false,
                    optimizedFallbacks: false,
                }),
            ],
        }),
        inertia(),
        react({ compiler: true }),
        tailwindcss(),
        wayfinder({
            formVariants: true,
        }),
    ]),
    build: {
        // Phaser is one lazy chunk loaded only on game pages.
        chunkSizeWarningLimit: 1600,
    },
    server: {
        watch: {
            ignored: [
                '**/.agents/**',
                '**/.claude/**',
                '**/.cursor/**',
                '**/.junie/**',
                '**/vendor/**',
            ],
        },
    },
    lint: {
        ignorePatterns: [
            'vendor/**',
            'node_modules/**',
            'public/**',
            'bootstrap/ssr/**',
            'tailwind.config.js',
            'resources/js/actions/**',
            'resources/js/components/ui/*',
            'resources/js/routes/**',
            'resources/js/wayfinder/**',
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
    },
    fmt: {
        printWidth: 80,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: 'css',
        ignorePatterns: [
            '.github/**',
            'composer.json',
            'resources/js/components/ui/*',
            'resources/views/mail/*',
        ],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'resources/css/app.css',
        },
    },
});
