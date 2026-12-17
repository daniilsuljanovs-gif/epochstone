{{-- First screen of the home page in the server HTML (task 16, PLAYBOOK 5 / 08b): the dusk sky (the
     LCP picture), the name as h1 and the uncracked stone. Geometry in resources/css/app.css (.hx-*);
     components/epoch/hero.tsx moves these very nodes into the hero before its first paint. --}}
<div id="hero-boot" class="hx-boot" aria-hidden="false">
    <div class="hx-stage">
        <picture class="hx-sky">
            @if ($hero['poster_avif'])
                <source type="image/avif" srcset="{{ $hero['poster_avif'] }}" sizes="{{ $hero['poster_sizes'] }}">
            @endif
            @if ($hero['poster_webp'])
                <source type="image/webp" srcset="{{ $hero['poster_webp'] }}" sizes="{{ $hero['poster_sizes'] }}">
            @endif
            <img src="{{ $hero['poster'] }}" alt="" width="{{ $hero['poster_width'] }}" height="{{ $hero['poster_height'] }}"
                decoding="async">
        </picture>
        <span class="hx-dusk" aria-hidden="true"></span>
        @if ($eyebrow ?? null)
            <p class="hx-eyebrow">{{ $eyebrow }}</p>
        @endif
        <h1 id="hero-title" class="hx-word">{{ config('site.name') }}</h1>
        @if ($hero['stone'])
            <div class="hx-stone"><span class="hx-hit"><span class="hx-body">
            <picture class="hx-s0">
                @if ($hero['stone']['avif'])
                    <source type="image/avif" srcset="{{ $hero['stone']['avif'] }}" sizes="{{ $hero['stone']['sizes'] }}">
                @endif
                <img src="{{ $hero['stone']['src'] }}" srcset="{{ $hero['stone']['webp'] }}" sizes="{{ $hero['stone']['sizes'] }}"
                    alt="{{ $hero['stone']['alt'] }}" width="960" height="960" fetchpriority="high" decoding="async" data-lcp draggable="false">
            </picture>
            </span></span></div>
        @endif
    </div>
</div>
