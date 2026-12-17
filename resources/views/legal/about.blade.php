@php
    // Words of the page: content/about.php. Numbers: resources/game/economy.json and site.config.php.
    $about = require base_path('content/about.php');
    $coinName = $coin['name'];
    $items = collect(config('site.game.items', []));
    $bots = collect(config('site.game.bots', []));
    $numberWords = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
    $words = fn (int $n): string => $numberWords[$n] ?? (string) $n;
    $rivalNames = $bots->pluck('name')->values();
    $rivalList = $rivalNames->count() > 1
        ? $rivalNames->slice(0, -1)->implode(', ').' and '.$rivalNames->last()
        : $rivalNames->implode('');

    $econ = \App\Services\Game\Economy::class;
    $marks = collect($econ::get('milestones', []))->values();
    $firstMarks = $marks->take(4);
    $firstMarksText = $firstMarks->count() > 1
        ? $firstMarks->slice(0, -1)->implode(', ').' and '.$firstMarks->last()
        : $firstMarks->implode('');
    $hours = fn (mixed $v): string => rtrim(rtrim(number_format((float) $v, 1), '0'), '.');
    $offlineBase = (float) $econ::get('offline.base_cap_hours');
    $offlineMax = (float) $econ::get('offline.max_cap_hours');

    // {placeholders} from the config and the economy, then [text](/path) links; everything else is escaped.
    $fill = fn (string $text): string => strtr($text, [
        '{name}' => $siteName,
        '{coin}' => $coinName,
        '{rivals}' => $rivalList,
        '{rival_count}' => $words($bots->count()),
        '{crust}' => number_format($econ::crust(1)),
        '{cost_growth}' => $hours(((float) $econ::get('cost_growth') - 1) * 100).'%',
        '{milestones}' => $firstMarksText,
        '{milestone_max}' => (string) $marks->last(),
        '{echo_gain}' => $words((int) $econ::get('echo.gain_factor')),
        '{echo_pct}' => $hours((float) $econ::get('echo.per_echo') * 100).'%',
        '{offline_base}' => $hours($offlineBase),
        '{offline_max}' => $hours($offlineMax),
        '{offline_eff}' => $hours((float) $econ::get('offline.efficiency') * 100).'%',
        '{flint_cap}' => number_format((int) $econ::get('flint.daily_cap')),
        '{fault_mult}' => $words((int) $econ::get('events.fault_line.click_mult')),
        '{workers}' => ucfirst($words(count((array) $econ::get('workers', [])))),
        '{ages}' => $words(count((array) $econ::get('ages', []))),
        '{company}' => $company['name'],
        '{email}' => $support['email'],
        '{reply}' => $support['reply_within'],
    ]);
    $rich = function (string $text) use ($fill): string {
        $html = e(ucfirst($fill($text)));

        return preg_replace_callback('/\[([^\]]+)\]\((\/[^)\s]*)\)/', fn (array $m): string => '<a href="'.url($m[2]).'">'.$m[1].'</a>', $html);
    };

    $priceOf = fn (array $item): int => (int) ($item['price'] ?? ($item['prices'][0] ?? 0));
    $hasFile = fn (string $path): bool => is_file(public_path(ltrim($path, '/')));
    $iconOf = fn (array $item): string => $item['type'] === 'skin'
        ? '/img/skins/skin-'.$item['key'].'.webp'
        : '/img/icons/icon-'.$item['key'].'.webp';

    // Examples from the shop: the keys listed in content/about.php, with their real prices.
    $examples = collect($about['flint']['examples'])
        ->map(fn (string $key) => $items->firstWhere('key', $key))
        ->filter(fn ($item) => $item !== null && $priceOf($item) > 0)
        ->values();

    // Tools of a few ages from economy.json.
    $ageList = collect((array) $econ::get('ages', []));
    $tour = collect($about['game']['tour'])
        ->map(fn (int $n) => $ageList->firstWhere('n', $n))
        ->filter()
        ->values();
@endphp
<div class="about-page">

@if($hasFile($about['lead']['src']))
<figure class="about-lead">
@php($leadSmall = preg_replace('/\.webp$/', '-800.webp', $about['lead']['src']))
<img src="{{ $about['lead']['src'] }}" @if($hasFile($leadSmall)) srcset="{{ $leadSmall }} 800w, {{ $about['lead']['src'] }} 1600w" sizes="(min-width: 72rem) 64rem, 100vw" @endif alt="{{ $fill($about['lead']['alt']) }}" width="1600" height="900" fetchpriority="high">
<figcaption>{{ $fill($about['lead']['caption']) }}</figcaption>
</figure>
@endif

<section class="about-block" aria-labelledby="about-game">
<div class="about-text">
<h2 id="about-game">{{ $fill($about['game']['title']) }}</h2>
@foreach($about['game']['paragraphs'] as $paragraph)
<p>{!! $rich($paragraph) !!}</p>
@endforeach
</div>
<figure class="about-figure">
<ul class="about-roster">
@foreach($tour as $age)
<li><img src="/game/tools/tool-{{ sprintf('%02d', $age['n']) }}.webp" alt="" width="96" height="96" loading="lazy"><span>{{ $age['tool'] }}</span><small>{{ $age['name'] }}</small></li>
@endforeach
</ul>
<figcaption>{{ ucfirst($fill($about['game']['tour_caption'])) }}</figcaption>
</figure>
</section>

<section class="about-section" aria-labelledby="about-world">
<h2 id="about-world">{{ $fill($about['world']['title']) }}</h2>
@foreach($about['world']['paragraphs'] as $paragraph)
<p>{!! $rich($paragraph) !!}</p>
@endforeach
</section>

<section class="about-section" aria-labelledby="about-age">
<h2 id="about-age">{{ $fill($about['age']['title']) }}</h2>
<ol class="about-steps">
@foreach($about['age']['steps'] as $step)
<li><strong>{{ $fill($step['title']) }}</strong> {!! $rich($step['text']) !!}</li>
@endforeach
</ol>
</section>

<section class="about-section" aria-labelledby="about-flint">
<h2 id="about-flint">{{ $fill($about['flint']['title']) }}</h2>
<p>{!! $rich($about['flint']['intro']) !!}</p>
@if($examples->isNotEmpty())
<ul class="about-ledger">
@foreach($examples as $item)
<li>
@if($hasFile($iconOf($item)))
<img src="{{ $iconOf($item) }}" alt="" width="48" height="48" loading="lazy">
@endif
<span class="about-ledger-name"><strong>{{ $item['title'] }}</strong> {{ $item['description'] }}</span>
<span class="about-ledger-price">@if($item['type'] === 'upgrade')from @endif{{ number_format($priceOf($item)) }} {{ $coinName }}@if($item['type'] === 'upgrade' && ! empty($item['prices'])), {{ count($item['prices']) }} levels @endif</span>
</li>
@endforeach
</ul>
@endif
<p>{!! $rich($about['flint']['outro']) !!}</p>
</section>

<section class="about-block" aria-labelledby="about-coin">
<div class="about-text">
<h2 id="about-coin">{{ $coinName }} and payment</h2>
<p>{{ $coinName }} is the virtual currency of the game. You can buy it on this site in fixed packages, or earn it in the game, and you spend it on fixed items and nowhere else. Bought and earned {{ $coinName }} is shown separately in your wallet.</p>
<ul>
<li>You buy it with a one-time card payment ({{ implode(' or ', $paymentMethods) }}) on the page of our payment provider. It is never a subscription.</li>
<li>Prices are in {{ $currency['code'] }}. {{ $currency['taxes_note'] }}. Packages are listed in the <a href="{{ $links['delivery'] }}">Payment & Delivery Policy</a>. Invoices are in your account.</li>
<li>{{ $coinName }} has no money value. It cannot be cashed out, exchanged for money or transferred to another account.</li>
<li>There are no chests, spins, bets or other random rewards.</li>
<li>The charge shows on your card statement as {{ $descriptor }}.</li>
</ul>
<p>The full rules are in the <a href="{{ $links['terms'] }}">Terms & Conditions</a> and the <a href="{{ $links['refund'] }}">Refund & Cancellation Policy</a>. Accounts and purchases are for people aged {{ $minAge }} and over.</p>
</div>
<figure class="about-figure about-coin">
<img src="/img/icons/icon-coin.webp" alt="" width="128" height="128" loading="lazy">
<figcaption>One {{ $coin['singular'] }}. Fixed prices, no random rewards.</figcaption>
</figure>
</section>

<section class="about-section" aria-labelledby="about-company">
<h2 id="about-company">{{ $fill($about['company']['title']) }}</h2>
<p>{{ $fill($about['company']['text']) }}</p>
<div class="about-columns">
<div>
<h3>Company details</h3>
<ul>
<li><strong>Company name:</strong> {{ $company['name'] }}</li>
<li><strong>Registration number:</strong> {{ $company['number'] }}</li>
<li><strong>Registered address:</strong> {{ $company['address'] }}</li>
<li><strong>Country of registration:</strong> {{ $company['country'] }}</li>
@if($company['vat'])
<li><strong>VAT number:</strong> {{ $company['vat'] }}</li>
@endif
</ul>
</div>
<div>
<h3>Contact</h3>
<ul>
<li><strong>Email:</strong> <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a></li>
<li><strong>Hours:</strong> {{ $support['hours'] }}</li>
<li><strong>We reply within:</strong> {{ $support['reply_within'] }}</li>
<li><strong>Contact page:</strong> <a href="{{ $links['contact'] }}">{{ $links['contact'] }}</a></li>
</ul>
</div>
</div>
</section>

<section class="about-section" aria-labelledby="about-plans">
<h2 id="about-plans">{{ $fill($about['plans']['title']) }}</h2>
<p>{!! $rich($about['plans']['intro']) !!}</p>
<ul class="about-plans">
@foreach($about['plans']['items'] as $plan)
<li><strong>{{ $fill($plan['title']) }}</strong> {!! $rich($plan['text']) !!}</li>
@endforeach
</ul>
</section>

<section class="about-section" aria-labelledby="about-legal">
<h2 id="about-legal">Legal information</h2>
<ul>
<li><a href="{{ $links['terms'] }}">Terms & Conditions</a></li>
<li><a href="{{ $links['privacy'] }}">Privacy Policy</a></li>
<li><a href="{{ $links['cookies'] }}">Cookie Policy</a></li>
<li><a href="{{ $links['refund'] }}">Refund & Cancellation Policy</a></li>
<li><a href="{{ $links['delivery'] }}">Payment & Delivery Policy</a></li>
</ul>
</section>

</div>
