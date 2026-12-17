<?php

namespace App\Console\Commands;

use GdImage;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;

/**
 * Colour placeholders for every picture the site refers to, so a fresh site (new-site.ps1) has no
 * broken images before the real art exists.
 *
 * Paths come from two places:
 *  - literal "/img/....webp|avif|png|jpg" and "/favicon-N.png" strings in resources/js,
 *    resources/views, content/*.php and site.config.php;
 *  - names built from the config: skins, enemies, rivals, item icons, achievement badges,
 *    hero poster sets, lore and season pictures with their -960 copies.
 * Existing files are never touched. Every file written is listed with its md5 in
 * art/placeholders.txt; replace them with real art.
 * Placeholders carry no text: a gradient for scenes, a simple shape on transparency for sprites.
 */
#[Signature('site:placeholder-art {--dry : Only list the missing pictures}')]
#[Description('Draw colour placeholders for every picture the site refers to that does not exist yet')]
class SitePlaceholderArt extends Command
{
    private const ENEMIES = ['mite', 'driller', 'spitter', 'bulwark', 'hive', 'overseer'];

    public function handle(): int
    {
        $paths = $this->literalPaths()->merge($this->configPaths())
            ->map(fn (string $path): string => '/'.ltrim($path, '/'))
            ->unique()
            ->reject(fn (string $path): bool => is_file(public_path(ltrim($path, '/'))))
            ->reject(fn (string $path): bool => str_ends_with($path, '.avif') && ! function_exists('imageavif'))
            ->sort()
            ->values();

        if ($this->option('dry')) {
            $paths->each(fn (string $path) => $this->line($path));
            $this->info("Missing pictures: {$paths->count()}");

            return self::SUCCESS;
        }

        $log = [];
        foreach ($paths as $path) {
            if ($this->draw($path)) {
                $log[] = $path.' '.md5_file(public_path(ltrim($path, '/')));
            }
        }

        if ($log !== []) {
            File::ensureDirectoryExists(base_path('art'));
            $listFile = base_path('art/placeholders.txt');
            $old = is_file($listFile) ? file($listFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [];
            file_put_contents($listFile, implode("\n", array_values(array_unique([...$old, ...$log])))."\n");
        }

        $this->info('Placeholder pictures written: '.count($log));

        return self::SUCCESS;
    }

    /**
     * @return Collection<int, string>
     */
    private function literalPaths(): Collection
    {
        $files = collect([resource_path('js'), resource_path('views'), base_path('content')])
            ->filter(fn (string $dir): bool => is_dir($dir))
            ->flatMap(fn (string $dir) => File::allFiles($dir))
            ->map(fn ($file): string => $file->getPathname())
            ->push(base_path('site.config.php'));

        return $files->flatMap(function (string $file): array {
            preg_match_all('#/(?:img/[A-Za-z0-9_\-/.]+?\.(?:webp|avif|png|jpg)|favicon-\d+\.png)(?![A-Za-z0-9_\-])#', (string) file_get_contents($file), $m);

            return $m[0];
        })->reject(fn (string $path): bool => str_contains($path, '..'));
    }

    /**
     * @return Collection<int, string>
     */
    private function configPaths(): Collection
    {
        $game = (array) config('site.game', []);
        $items = collect($game['items'] ?? []);
        $paths = collect(['/img/og.jpg', '/img/icons/icon-coin.webp', '/favicon-32.png', '/favicon-180.png', '/favicon-512.png']);

        $skins = $items->where('type', 'skin')->pluck('key')
            ->merge(collect($game['achievements']['honours'] ?? [])->pluck('key'))
            ->merge(collect($game['season']['skins'] ?? [])->pluck('key'));
        foreach ($skins as $key) {
            $paths->push("/img/sprites/hero-{$key}.webp", "/img/renders/hero-{$key}-256.webp", "/img/renders/hero-{$key}-512.webp");
        }
        foreach (self::ENEMIES as $key) {
            $paths->push("/img/sprites/enemy-{$key}.webp", "/img/renders/enemy-{$key}-256.webp", "/img/renders/enemy-{$key}-512.webp");
        }
        $rivals = collect($game['bots'] ?? [])->pluck('sprite')->merge(collect($game['ladder'] ?? [])->pluck('sprite'))->filter()->unique();
        foreach ($rivals as $sprite) {
            $paths->push("/img/sprites/{$sprite}.webp", "/img/renders/{$sprite}-256.webp", "/img/renders/{$sprite}-512.webp");
        }
        $items->where('type', '!=', 'skin')->each(fn (array $item) => $paths->push("/img/icons/icon-{$item['key']}.webp"));
        foreach ($game['achievements']['list'] ?? [] as $achievement) {
            $paths->push($achievement['badge'] ?? "/img/achievements/ach-{$achievement['key']}.webp");
        }

        $hero = (array) config('site.hero', []);
        foreach (['poster', 'poster_mobile'] as $set) {
            foreach ($hero["{$set}_widths"] ?? [] as $width) {
                $paths->push("{$hero["{$set}_set"]}-{$width}.webp", "{$hero["{$set}_set"]}-{$width}.avif");
            }
        }
        if (isset($hero['poster'])) {
            $paths->push($hero['poster']);
        }
        if (isset($hero['gameplay']['poster'])) {
            $paths->push($hero['gameplay']['poster'].'.webp', $hero['gameplay']['poster'].'.avif');
        }

        $wide = collect();
        if (isset($game['season']['image'])) {
            $wide->push($game['season']['image']);
        }
        $lore = is_file(base_path('content/lore.php')) ? (array) require base_path('content/lore.php') : [];
        foreach ($lore['figures'] ?? [] as $figure) {
            $wide->push($figure['src']);
        }
        foreach ($wide as $src) {
            $paths->push($src, preg_replace('/\.(webp|avif|png|jpg)$/', '-960.$1', $src));
        }

        return $paths->filter(fn ($path): bool => is_string($path) && $path !== '');
    }

    /**
     * [width, height, kind]; kind: scene (gradient), sprite (shape on transparency).
     *
     * @return array{int, int, string}
     */
    private function sizeOf(string $path): array
    {
        $name = pathinfo($path, PATHINFO_FILENAME);
        $hero = (array) config('site.hero', []);
        $suffix = preg_match('/-(\d{2,4})$/', $name, $m) ? (int) $m[1] : null;

        if (preg_match('#^/favicon-(\d+)\.png$#', $path, $f)) {
            return [(int) $f[1], (int) $f[1], 'sprite'];
        }
        if ($path === '/img/og.jpg') {
            return [1200, 630, 'scene'];
        }
        if (str_starts_with($path, ($hero['poster_mobile_set'] ?? "\0").'-')) {
            [$w, $h] = $hero['poster_mobile_size'] ?? [840, 1080];
            $width = $suffix ?? $w;

            return [$width, (int) round($width * $h / $w), 'scene'];
        }
        if (str_starts_with($path, ($hero['poster_set'] ?? "\0").'-') || $path === ($hero['poster'] ?? null)) {
            [$w, $h] = $hero['poster_size'] ?? [1920, 1080];
            $width = $suffix ?? $w;

            return [$width, (int) round($width * $h / $w), 'scene'];
        }
        if (isset($hero['gameplay']['poster']) && str_starts_with($path, $hero['gameplay']['poster'])) {
            return [(int) $hero['gameplay']['size'][0], (int) $hero['gameplay']['size'][1], 'scene'];
        }
        if (preg_match('#^/img/(sprites|renders)/#', $path)) {
            return [$suffix ?? 256, $suffix ?? 256, 'sprite'];
        }
        if (str_starts_with($path, '/img/icons/') || str_starts_with($path, '/img/achievements/') || str_contains($name, 'logo')) {
            return [$suffix ?? 256, $suffix ?? 256, 'sprite'];
        }
        $width = $suffix ?? 1600;

        return [$width, (int) round($width * 9 / 16), 'scene'];
    }

    private function draw(string $path): bool
    {
        [$w, $h, $kind] = $this->sizeOf($path);
        $image = imagecreatetruecolor($w, $h);
        if (! $image instanceof GdImage) {
            return false;
        }
        $seed = crc32(preg_replace('/-\d{2,4}(?=\.)/', '', $path));
        $hue = $seed % 360;
        [$r, $g, $b] = $this->hsl($hue, 0.55, 0.55);

        if ($kind === 'scene') {
            [$tr, $tg, $tb] = $this->hsl($hue, 0.35, 0.22);
            [$br, $bg, $bb] = $this->hsl(($hue + 40) % 360, 0.4, 0.08);
            for ($y = 0; $y < $h; $y++) {
                $t = $y / max(1, $h - 1);
                $color = imagecolorallocate($image, (int) ($tr + ($br - $tr) * $t), (int) ($tg + ($bg - $tg) * $t), (int) ($tb + ($bb - $tb) * $t));
                imageline($image, 0, $y, $w, $y, $color);
            }
            $glow = imagecolorallocatealpha($image, $r, $g, $b, 90);
            imagefilledellipse($image, (int) ($w * 0.62), (int) ($h * 0.48), (int) ($h * 0.7), (int) ($h * 0.7), $glow);
        } else {
            imagealphablending($image, false);
            imagesavealpha($image, true);
            imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));
            imagealphablending($image, true);
            $fill = imagecolorallocate($image, $r, $g, $b);
            [$lr, $lg, $lb] = $this->hsl($hue, 0.6, 0.8);
            $light = imagecolorallocate($image, $lr, $lg, $lb);
            $s = min($w, $h);
            $cx = intdiv($w, 2);
            $cy = intdiv($h, 2);
            if ($seed % 2 === 0) {
                imagefilledellipse($image, $cx, $cy, (int) ($s * 0.78), (int) ($s * 0.78), $fill);
            } else {
                imagefilledpolygon($image, [$cx, (int) ($cy - $s * 0.4), (int) ($cx + $s * 0.36), (int) ($cy + $s * 0.32), (int) ($cx - $s * 0.36), (int) ($cy + $s * 0.32)], $fill);
            }
            imagefilledellipse($image, $cx, $cy, (int) ($s * 0.22), (int) ($s * 0.22), $light);
        }

        $file = public_path(ltrim($path, '/'));
        File::ensureDirectoryExists(dirname($file));
        $ok = match (strtolower(pathinfo($file, PATHINFO_EXTENSION))) {
            'webp' => imagewebp($image, $file, 80),
            'png' => imagepng($image, $file, 9),
            'jpg' => imagejpeg($image, $file, 82),
            'avif' => function_exists('imageavif') && imageavif($image, $file, 50),
            default => false,
        };
        if ($ok) {
            $this->line("  {$path} ({$w}x{$h})");
        }

        return (bool) $ok;
    }

    /**
     * @return array{int, int, int}
     */
    private function hsl(int $hue, float $saturation, float $lightness): array
    {
        $c = (1 - abs(2 * $lightness - 1)) * $saturation;
        $x = $c * (1 - abs(fmod($hue / 60, 2) - 1));
        $m = $lightness - $c / 2;
        [$r, $g, $b] = match (intdiv($hue, 60)) {
            0 => [$c, $x, 0], 1 => [$x, $c, 0], 2 => [0, $c, $x],
            3 => [0, $x, $c], 4 => [$x, 0, $c], default => [$c, 0, $x],
        };

        return [(int) round(($r + $m) * 255), (int) round(($g + $m) * 255), (int) round(($b + $m) * 255)];
    }
}
