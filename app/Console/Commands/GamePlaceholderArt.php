<?php

namespace App\Console\Commands;

use App\Services\Game\GameService;
use GdImage;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Placeholder pictures for items that have no art yet, made from existing art with the same
 * gradient map the game uses in the arena (textures.ts recolourPixels):
 *  - skins (also honours and season skins): public/img/sprites/hero-<key>.webp from
 *    hero-standard.webp (the base skin), in color + accent;
 *  - items with `placeholder`: public/img/icons/icon-<key>.webp from icon-<from>.webp.
 * Skipped as soon as art/raw/<file>.png exists (then the asset script makes the real picture).
 * Without a base picture (a fresh site has no art) there is nothing to recolour: the item is
 * skipped and the site draws its fallback shapes.
 */
#[Signature('game:placeholder-art')]
#[Description('Recolour existing art into placeholder previews for skins and icons without art')]
class GamePlaceholderArt extends Command
{
    private const BASE_HERO = 'hero-standard';

    public function handle(GameService $game): int
    {
        if (! function_exists('imagecreatefromwebp')) {
            $this->warn('GD with WebP support is not available, nothing to do.');

            return self::SUCCESS;
        }
        if (! is_file(public_path('img/sprites/'.self::BASE_HERO.'.webp'))) {
            $this->line('No base skin picture (img/sprites/'.self::BASE_HERO.'.webp): skin previews skipped.');
        }

        $made = 0;
        // catalog(): the shop items plus the honours and season skins (earned only)
        foreach ($game->catalog() as $item) {
            if ($item['type'] === 'skin' && isset($item['color'])) {
                $made += $this->make(
                    'hero-'.$item['key'],
                    public_path('img/sprites/'.self::BASE_HERO.'.webp'),
                    public_path('img/sprites/hero-'.$item['key'].'.webp'),
                    $item['color'],
                    $item['accent'] ?? $item['color'],
                );
            }
            if (isset($item['placeholder'])) {
                $p = $item['placeholder'];
                $made += $this->make(
                    'icon-'.$item['key'],
                    public_path('img/icons/icon-'.$p['from'].'.webp'),
                    public_path('img/icons/icon-'.$item['key'].'.webp'),
                    $p['color'],
                    $p['accent'] ?? $p['color'],
                );
            }
        }

        $this->info("Placeholder pictures written: {$made}");

        return self::SUCCESS;
    }

    private function make(string $key, string $from, string $to, string $color, string $accent): int
    {
        if ($key === self::BASE_HERO || is_file(base_path("art/raw/{$key}.png"))) {
            return 0;
        }
        if (! is_file($from) || ! is_dir(dirname($to))) {
            return 0;
        }

        $image = @imagecreatefromwebp($from);
        if (! $image instanceof GdImage) {
            return 0;
        }
        imagealphablending($image, false);
        imagesavealpha($image, true);
        $this->recolour($image, $this->rgb($color), $this->rgb($accent));
        imagewebp($image, $to, 90);
        $this->line("  {$to}");

        return 1;
    }

    /**
     * Shadows -> dark shade of color, mid tones -> color, highlights -> accent; alpha kept.
     *
     * @param  array{int, int, int}  $color
     * @param  array{int, int, int}  $accent
     */
    private function recolour(GdImage $image, array $color, array $accent): void
    {
        $w = imagesx($image);
        $h = imagesy($image);
        $lum = [];
        $lo = 255.0;
        $hi = 0.0;
        for ($y = 0; $y < $h; $y++) {
            for ($x = 0; $x < $w; $x++) {
                $c = imagecolorat($image, $x, $y);
                $l = 0.299 * (($c >> 16) & 255) + 0.587 * (($c >> 8) & 255) + 0.114 * ($c & 255);
                $lum[$y * $w + $x] = $l;
                if ((($c >> 24) & 127) < 107) {
                    $lo = min($lo, $l);
                    $hi = max($hi, $l);
                }
            }
        }
        $range = max(1.0, $hi - $lo);
        $dark = array_map(fn ($v) => $v * 0.18, $color);

        for ($y = 0; $y < $h; $y++) {
            for ($x = 0; $x < $w; $x++) {
                $alpha = (imagecolorat($image, $x, $y) >> 24) & 127;
                $t = min(1.0, max(0.0, ($lum[$y * $w + $x] - $lo) / $range));
                $rgb = [];
                for ($k = 0; $k < 3; $k++) {
                    $rgb[$k] = (int) round($t < 0.5
                        ? $dark[$k] + ($color[$k] - $dark[$k]) * ($t / 0.5)
                        : $color[$k] + ($accent[$k] - $color[$k]) * (($t - 0.5) / 0.5));
                }
                imagesetpixel($image, $x, $y, imagecolorallocatealpha($image, $rgb[0], $rgb[1], $rgb[2], $alpha));
            }
        }
    }

    /**
     * @return array{int, int, int}
     */
    private function rgb(string $hex): array
    {
        $hex = ltrim($hex, '#');

        return [hexdec(substr($hex, 0, 2)), hexdec(substr($hex, 2, 2)), hexdec(substr($hex, 4, 2))];
    }
}
