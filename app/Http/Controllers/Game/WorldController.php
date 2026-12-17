<?php

namespace App\Http\Controllers\Game;

use App\Http\Controllers\Controller;
use App\Services\Game\WorldContent;
use App\Support\Site;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Public game pages: Lore, Seasons, Missions, Achievements (task 07).
 * Definitions come from content/ through site.config.php; `progress` is the logged-in
 * player's progress (null for guests).
 */
class WorldController extends Controller
{
    public function __construct(private WorldContent $content) {}

    public function lore(): Response
    {
        return Inertia::render('world/lore', [
            'lore' => require base_path('content/lore.php'),
        ]);
    }

    public function seasons(): Response
    {
        return Inertia::render('world/seasons', [
            'season' => $this->content->season(request()->user()),
        ]);
    }

    public function missions(): Response
    {
        return Inertia::render('world/missions', [
            'missions' => $this->content->missions(request()->user()),
        ]);
    }

    public function achievements(): Response
    {
        return Inertia::render('world/achievements', [
            'achievements' => $this->content->achievements(request()->user()),
        ]);
    }

    /**
     * robots.txt with an absolute sitemap address.
     */
    public function robots(): HttpResponse
    {
        $body = 'User-agent: *
Disallow: /account
Disallow: /checkout
Disallow: /payment

Sitemap: '.url('/sitemap.xml').'
';

        return response($body, 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }

    /**
     * Public pages for search engines. Pages behind login are not listed.
     */
    public function sitemap(): HttpResponse
    {
        $paths = ['/', '/about', '/contact', '/lore', '/seasons', '/missions', '/achievements', '/login', '/register'];
        foreach (array_keys(Site::legalPages()) as $slug) {
            $paths[] = '/legal/'.$slug;
        }
        if (Site::get('shop.guest_visible', true)) {
            $paths[] = '/shop';
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($paths as $path) {
            $xml .= '  <url><loc>'.e(url($path)).'</loc></url>'."\n";
        }
        $xml .= '</urlset>'."\n";

        return response($xml, 200, ['Content-Type' => 'application/xml']);
    }
}
