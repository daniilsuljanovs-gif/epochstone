<!DOCTYPE html>
<html lang="en" class="dark">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="site-name" content="{{ config('site.name') }}">
        <meta name="description" content="{{ config('site.name') }}: {{ config('site.tagline') }}" data-inertia="description">

        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
        <link rel="icon" href="/favicon-512.png" type="image/png" sizes="512x512">
        <link rel="apple-touch-icon" href="/favicon-180.png">
        <meta property="og:type" content="website">
        <meta property="og:site_name" content="{{ config('site.name') }}">
        <meta property="og:title" content="{{ config('site.name') }}: {{ config('site.tagline') }}">
        <meta property="og:image" content="{{ url('/img/og.jpg') }}">
        <meta property="og:image:width" content="1200">
        <meta property="og:image:height" content="630">
        <meta name="twitter:card" content="summary_large_image">

        @php
            // Home page: the first screen (name and stone, the LCP picture) is in the server HTML, so
            // it paints before the app script runs; components/epoch/hero.tsx moves these nodes.
            $heroBoot = $page['component'] === 'welcome' ? ($page['props']['hero'] ?? null) : null;
            $heroBoot = ($heroBoot['poster'] ?? null) ? $heroBoot : null;
        @endphp
        @if ($heroBoot)
            {{-- Home page (task 16): the stone is the LCP picture (the dusk sky is too plain for Chrome to
                 count it), so the stone goes first; the sky follows at normal priority. --}}
            @if ($heroBoot['stone'] ?? null)
                <link rel="preload" as="image" href="{{ $heroBoot['stone']['src'] }}" fetchpriority="high"
                    @if ($heroBoot['stone']['avif']) imagesrcset="{{ $heroBoot['stone']['avif'] }}" imagesizes="{{ $heroBoot['stone']['sizes'] }}" type="image/avif"
                    @else imagesrcset="{{ $heroBoot['stone']['webp'] }}" imagesizes="{{ $heroBoot['stone']['sizes'] }}" type="image/webp" @endif>
            @endif
            <link rel="preload" as="image" href="{{ $heroBoot['poster'] }}"
                @if ($heroBoot['poster_avif']) imagesrcset="{{ $heroBoot['poster_avif'] }}" imagesizes="{{ $heroBoot['poster_sizes'] }}" type="image/avif"
                @elseif ($heroBoot['poster_webp']) imagesrcset="{{ $heroBoot['poster_webp'] }}" imagesizes="{{ $heroBoot['poster_sizes'] }}" type="image/webp" @endif>
        @endif
        @php($pagePreload = $heroBoot ? null : config('site.page_preload.'.trim(request()->path(), '/')))
        @if (is_array($pagePreload))
            <link rel="preload" as="image" fetchpriority="high" imagesrcset="{{ $pagePreload['srcset'] }}"
                imagesizes="{{ $pagePreload['sizes'] }}" type="{{ $pagePreload['type'] }}">
        @endif

        @fonts

        {{-- Palette of the site: site.config.php theme.colors override the @theme colours of app.css. --}}
        <meta name="theme-color" content="{{ config('site.theme.browser', '#151a2b') }}">
        @php($themeColors = collect(config('site.theme.colors', []))->filter(fn ($value, $key) => preg_match('/^[a-z0-9-]+$/', (string) $key) && preg_match('/^[#a-zA-Z0-9(),.%\s]+$/', (string) $value)))
        @if ($themeColors->isNotEmpty())
            <style>:root { @foreach ($themeColors as $key => $value) --color-{{ $key }}: {{ $value }}; @endforeach }</style>
        @endif

        @viteReactRefresh
        @if (($heroBoot || ($pagePreload['boot'] ?? null)) && ! Vite::isRunningHot())
            {{-- Home page: paint the server HTML (hero poster) first, then start the app, so the
                 app script never competes with the LCP picture. The app starts on the frame after
                 the poster is decoded and painted; a timeout covers background tabs. --}}
            @vite(['resources/css/app.css'])
            <script type="module">
                let started = false;
                const start = () => {
                    if (started) return;
                    started = true;
                    import(@js(Vite::asset('resources/js/app.tsx')));
                    import(@js(Vite::asset("resources/js/pages/{$page['component']}.tsx")));
                };
                // two frames: the one that paints the decoded poster, then the next one
                const afterPaint = () =>
                    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(start, 0)));
                const poster = document.querySelector('#hero-boot [data-lcp], #hero-boot img, #page-boot img');
                const lcp = window.PerformanceObserver && (PerformanceObserver.supportedEntryTypes || []).includes('largest-contentful-paint');
                if (poster && lcp) {
                    // decode() can resolve before the poster is on screen; the LCP entry of the
                    // poster itself says it was painted (Chromium). decode() stays as a slower net.
                    new PerformanceObserver((list, observer) => {
                        if (list.getEntries().some((entry) => entry.element === poster)) {
                            observer.disconnect();
                            afterPaint();
                        }
                    }).observe({ type: 'largest-contentful-paint', buffered: true });
                    poster.decode().then(() => setTimeout(start, 800), start);
                } else if (poster) {
                    poster.decode().then(afterPaint, start);
                } else {
                    afterPaint();
                }
                setTimeout(start, 3000);
            </script>
        @else
            @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @endif
        <x-inertia::head>
            <title>{{ config('site.name') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        @if ($heroBoot)
            @include('partials.hero-boot', ['hero' => $heroBoot, 'eyebrow' => $page['props']['home']['hero']['eyebrow'] ?? null])
        @endif
        @if (is_array($pagePreload) && ($pagePreload['boot'] ?? null))
            {{-- Inner page backdrop painted from the server HTML; WorldIntro removes it on mount. --}}
            <div id="page-boot" aria-hidden="true" style="position:absolute;left:0;right:0;top:var(--bar);height:calc(100svh - var(--bar));overflow:hidden;pointer-events:none">
                <picture>
                    <source type="{{ $pagePreload['type'] }}" srcset="{{ $pagePreload['srcset'] }}" sizes="{{ $pagePreload['sizes'] }}">
                    <img src="{{ $pagePreload['boot'] }}" alt="" width="1920" height="1080" fetchpriority="high" style="width:100%;height:100%;object-fit:cover;opacity:.45">
                </picture>
            </div>
        @endif
        <x-inertia::app />
    </body>
</html>
