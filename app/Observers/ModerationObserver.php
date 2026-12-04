<?php

namespace App\Observers;

use App\Models\Product;
use App\Models\ProductModerationEvent;
use Illuminate\Support\Facades\Auth;

/** Each change to a product's review status is kept as history. */
class ModerationObserver
{
    public function updated(Product $product): void
    {
        if (! $product->wasChanged('status')) {
            return;
        }

        $actor = Auth::id();

        ProductModerationEvent::query()->create([
            'product_id' => $product->id,
            'actor_id' => is_int($actor) ? $actor : null,
            'from_status' => (string) $product->getRawOriginal('status'),
            'to_status' => $product->status->value,
            'note' => $product->moderation_note,
        ]);
    }
}
