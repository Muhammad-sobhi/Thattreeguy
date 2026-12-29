<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The website forms have a field that people cannot see. When it is filled in, the sender is a bot:
 * answer as if all went well, so it does not try another way, but save nothing.
 */
class IgnoreBotSubmissions
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->filled('leave_empty')) {
            return response()->json(['message' => 'Received.'], 201);
        }

        return $next($request);
    }
}
