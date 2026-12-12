<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\ContentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Staff replace the pictures (and, if they wish, the wording) of the built-in
 * homepage hero. The layout and colours stay as designed.
 */
class HomepageHeroController extends Controller
{
    public function index(ContentService $content): JsonResponse
    {
        return response()->json(['slides' => (object) $content->heroSlides(false)]);
    }

    public function update(Request $request, string $slot, ContentService $content): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);

        $data = $request->validate([
            'heading' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:200'],
            // Only a page on this site, so a banner cannot send shoppers elsewhere.
            'href' => ['nullable', 'string', 'max:255', 'regex:/^\/(?!\/)[^\s]*$/'],
            'active' => ['nullable', 'boolean'],
            'image' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.(int) config('catalog.images.max_kilobytes', 5120)],
        ], [
            'href.regex' => 'Link to a page on this site, starting with a single /.',
            'image.max' => 'The picture must be smaller than '.round(config('catalog.images.max_kilobytes', 5120) / 1024).' MB.',
            'image.mimes' => 'Use a JPG, PNG or WebP picture.',
        ]);

        abort_unless(in_array($slot, ContentService::HERO_SLOTS, true), 404);

        $content->saveHeroSlot($actor, $slot, [
            'heading' => $this->clean($data['heading'] ?? null),
            'description' => $this->clean($data['description'] ?? null),
            'href' => $this->clean($data['href'] ?? null),
            'active' => $request->boolean('active', true),
        ], $request->file('image'));

        return response()->json(['slides' => (object) $content->heroSlides(false)]);
    }

    public function reset(Request $request, string $slot, ContentService $content): JsonResponse
    {
        $actor = $request->user();
        abort_unless($actor instanceof User, 403);
        abort_unless(in_array($slot, ContentService::HERO_SLOTS, true), 404);

        $content->resetHeroSlot($actor, $slot);

        return response()->json(['slides' => (object) $content->heroSlides(false)]);
    }

    private function clean(?string $value): ?string
    {
        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
