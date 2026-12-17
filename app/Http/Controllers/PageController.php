<?php

namespace App\Http\Controllers;

use App\Mail\ContactMessageMail;
use App\Models\ContactMessage;
use App\Support\Site;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class PageController extends Controller
{
    public function legal(string $slug): Response
    {
        $pages = Site::legalPages();
        abort_unless(isset($pages[$slug]), 404);

        return Inertia::render('legal/show', [
            'slug' => $slug,
            'title' => $pages[$slug],
            'html' => view('legal.'.$slug, Site::legalViewData())->render(),
        ]);
    }

    public function about(): Response
    {
        $meta = (array) (require base_path('content/about.php'))['meta'];

        return Inertia::render('legal/show', [
            'slug' => 'about',
            'title' => 'About Us',
            'meta' => [
                'title' => strtr($meta['title'], ['{name}' => Site::get('name'), '{coin}' => Site::get('coin.name')]),
                'description' => strtr($meta['description'], ['{name}' => Site::get('name'), '{coin}' => Site::get('coin.name')]),
            ],
            'html' => view('legal.about', Site::legalViewData())->render(),
        ]);
    }

    public function contact(Request $request): Response
    {
        return Inertia::render('contact', [
            'prefill' => [
                'name' => $request->user()?->name ?? '',
                'email' => $request->user()?->email ?? '',
            ],
        ]);
    }

    public function sendContact(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'subject' => ['required', 'string', 'max:160'],
            'message' => ['required', 'string', 'min:10', 'max:5000'],
        ]);

        $message = ContactMessage::create([
            ...$data,
            'user_id' => $request->user()?->id,
            'ip' => $request->ip(),
        ]);

        Mail::to(Site::get('support.email'))->send(new ContactMessageMail($message));

        return back()->with('success', 'Thank you. Your message has been sent, we will reply within '.Site::get('support.reply_within').'.');
    }

    public function shop(): Response
    {
        return Inertia::render('shop', [
            'packages' => Site::packages(),
            'customAmount' => self::customAmountProps(),
            'copy' => (require base_path('content/account.php'))['shop'],
        ]);
    }

    /**
     * Hangar and progression for the home page: skins skins with how each one is
     * unlocked, upgrade branches, weapons, perks and level rewards. Everything comes from the
     * game config; no prices, so it is the same for guests while the shop is hidden.
     *
     * @return array<string, mixed>
     */
    public static function homeShowcase(): array
    {
        $items = collect(Site::get('game.items'));
        $achievements = collect(Site::get('game.achievements.list'))->pluck('title', 'key');
        $ranks = (array) Site::get('game.achievements.ranks');
        $levels = collect(Site::get('game.guild_ranks'));
        $levelSkins = $levels->filter(fn (array $reward) => isset($reward['item']))->map(fn (array $reward) => $reward['item']);
        $seasonSkins = collect(Site::get('game.season.track', []))->pluck('reward.skin')->filter()->values();
        $titles = $items->pluck('title', 'key')->merge(collect(Site::get('game.season.skins', []))->pluck('title', 'key'));

        // Render of a skin when the file exists; the hangar draws a tinted placeholder otherwise.
        $render = fn (string $key, int $size): ?string => is_file(public_path("img/renders/hero-{$key}-{$size}.webp")) ? "/img/renders/hero-{$key}-{$size}.webp" : null;

        $honourUnlock = function (array $unlock) use ($achievements, $ranks): string {
            if (isset($unlock['achievement'])) {
                return ($achievements[$unlock['achievement']] ?? $unlock['achievement']).', '.($ranks[$unlock['rank']] ?? $unlock['rank']).' rank';
            }
            if (isset($unlock['all'])) {
                return ($ranks[$unlock['all']] ?? $unlock['all']).' rank in every achievement';
            }

            return ($ranks[$unlock['any']] ?? $unlock['any']).' rank in '.$unlock['count'].' achievements';
        };

        $skins = $items->where('type', 'skin')->map(fn (array $item) => [
            'key' => $item['key'],
            'title' => $item['title'],
            'description' => $item['description'],
            'color' => $item['color'],
            'trail' => $item['trail'] ?? $item['color'],
            'source' => match (true) {
                ($item['price'] ?? 0) === 0 => 'starter',
                $levelSkins->contains($item['key']) => 'level',
                default => 'hangar',
            },
            'unlock' => match (true) {
                ($item['price'] ?? 0) === 0 => 'Everyone starts with it',
                $levelSkins->contains($item['key']) => 'Level '.$levelSkins->search($item['key']).' reward, or the hangar',
                default => 'Hangar, for '.Site::get('coin.name'),
            },
        ])->values()
            ->concat(collect(Site::get('game.season.skins', []))->filter(fn (array $skin) => $seasonSkins->contains($skin['key']))->map(fn (array $skin) => [
                'key' => $skin['key'],
                'title' => $skin['title'],
                'description' => $skin['description'],
                'color' => $skin['color'],
                'trail' => $skin['trail'] ?? $skin['color'],
                'source' => 'season',
                'unlock' => Site::get('game.season.name', 'Season').', free track',
            ]))
            ->concat(collect(Site::get('game.achievements.honours', []))->map(fn (array $skin) => [
                'key' => $skin['key'],
                'title' => $skin['title'],
                'description' => $skin['description'],
                'color' => $skin['color'],
                'trail' => $skin['trail'] ?? $skin['color'],
                'source' => str_contains($skin['key'], 'diamond') ? 'diamond' : 'gold',
                'unlock' => $honourUnlock($skin['unlock']),
            ]))
            ->map(fn (array $skin) => [...$skin, 'image' => $render($skin['key'], 512), 'thumb' => $render($skin['key'], 256)])
            ->values();

        $pick = fn (string $type) => $items->where('type', $type)->map(fn (array $item) => [
            'key' => $item['key'],
            'title' => $item['title'],
            'description' => $item['description'],
            'levels' => isset($item['prices']) ? count($item['prices']) : 1,
            'per_level' => $item['per_level'] ?? null,
            'stat' => $item['stat'] ?? null,
        ])->values();

        return [
            'skins' => $skins,
            'upgrades' => $pick('upgrade'),
            'weapons' => $pick('weapon'),
            'perks' => $pick('perk'),
            'shipLevels' => $levels->map(fn (array $reward, int $level) => [
                'level' => $level,
                'label' => isset($reward['item'])
                    ? ($titles[$reward['item']] ?? $reward['item']).' skin'
                    : number_format($reward['coins']).' '.Site::get('coin.name'),
            ])->values(),
            'maxShipLevel' => $items->where('type', 'upgrade')->sum(fn (array $item) => count($item['prices'])),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function customAmountProps(): array
    {
        return [
            'enabled' => (bool) Site::get('custom_amount.enabled'),
            'min' => (int) Site::get('custom_amount.min'),
            'max' => (int) Site::get('custom_amount.max'),
            'min_label' => Site::money((int) Site::get('custom_amount.min')),
            'max_label' => Site::money((int) Site::get('custom_amount.max')),
            'coins_per_unit' => (int) Site::get('custom_amount.coins_per_unit'),
        ];
    }
}
