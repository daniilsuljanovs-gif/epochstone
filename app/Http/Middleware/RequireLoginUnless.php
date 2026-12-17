<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sends guests to the login page unless the given site.config.php switch allows guests.
 * Usage: ->middleware('guest.allowed:shop.guest_visible'). After login the user returns here.
 */
class RequireLoginUnless
{
    public function handle(Request $request, Closure $next, string $switch): Response
    {
        if ($request->user() === null && ! config('site.'.$switch, true)) {
            return redirect()->guest(route('login'));
        }

        return $next($request);
    }
}
