<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Pictures and clips in public/ keep their names when the art is redone, and the web server
 * sends them without a cache policy, so a browser that saw the old art kept showing it.
 * Every local media path in a page or Inertia response gets "?v=<build>", which changes
 * with each front-end build. Paths written in the scripts get the same mark from Vite.
 */
class VersionMediaUrls
{
    public const PATTERN = '~((?:/|\\\\/)(?:img|game|video)(?:/|\\\\/)[A-Za-z0-9_\-./\\\\]+?\.(?:webp|avif|png|jpe?g|svg|mp4|webm))(?![\w?])~';

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($response instanceof BinaryFileResponse || $response instanceof StreamedResponse) {
            return $response;
        }

        $type = (string) $response->headers->get('Content-Type');
        if (! str_contains($type, 'html') && ! str_contains($type, 'json')) {
            return $response;
        }

        $body = $response->getContent();
        if (! is_string($body) || $body === '') {
            return $response;
        }

        // setContent() replaces the response's original view or page, which tests inspect
        $original = property_exists($response, 'original') ? $response->original : null;
        $response->setContent((string) preg_replace(self::PATTERN, '$1?v='.self::version(), $body));
        if ($original !== null) {
            $response->original = $original;
        }

        return $response;
    }

    public static function version(): string
    {
        $manifest = public_path('build/manifest.json');

        return is_file($manifest) ? base_convert((string) filemtime($manifest), 10, 36) : '1';
    }
}
