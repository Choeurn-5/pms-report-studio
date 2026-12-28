<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifySyncApiKey
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('pms_sync.api_key', env('SYNC_API_KEY', ''));
        if ($expected === '') {
            return response()->json(['error' => 'SYNC_API_KEY is not configured on the server.'], 500);
        }

        $provided = (string) ($request->header('X-Sync-Api-Key') ?: $request->bearerToken() ?: '');
        if ($provided === '' || !hash_equals($expected, $provided)) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        return $next($request);
    }
}
