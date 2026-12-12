<?php

namespace App\Http\Controllers\Broker;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\BrokerShopService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** A broker edits their own public shop: name, description, logo and cover. */
class ShopController extends Controller
{
    public function update(Request $request, BrokerShopService $shops): RedirectResponse
    {
        $broker = $request->user();
        abort_unless($broker instanceof User, 403);

        $max = (int) config('catalog.images.max_kilobytes', 5120);
        $data = $request->validate([
            'shop_name' => ['required', 'string', 'min:2', 'max:80'],
            'description' => ['nullable', 'string', 'max:1000'],
            'logo' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', "max:{$max}"],
            'cover' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', "max:{$max}"],
            'remove_logo' => ['nullable', 'boolean'],
            'remove_cover' => ['nullable', 'boolean'],
        ], [
            'logo.mimes' => 'Use a JPG, PNG or WebP picture.',
            'cover.mimes' => 'Use a JPG, PNG or WebP picture.',
        ]);

        $shops->update(
            $broker,
            ['shop_name' => $data['shop_name'], 'description' => $data['description'] ?? null],
            $request->file('logo'),
            $request->file('cover'),
            $request->boolean('remove_logo'),
            $request->boolean('remove_cover'),
        );

        return back()->with('success', 'Your shop was saved.');
    }
}
