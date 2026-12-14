<?php

namespace App\Http\Controllers\Analytics;

use App\Analytics\Recorder;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Receives batches of behavioural events from the storefront. The browser can only name events and
 * attributes that the catalogue allows; the server looks up everything else.
 */
class CollectController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        // A small, bounded body: at most 30 events.
        if (strlen((string) $request->getContent()) > 16000) {
            return response()->json(['accepted' => 0], 413);
        }

        $events = $request->json('events');
        $accepted = is_array($events) ? Recorder::ingest(array_values($events), $request) : 0;

        return response()->json(['accepted' => $accepted]);
    }
}
