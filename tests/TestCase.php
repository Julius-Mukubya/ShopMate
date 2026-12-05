<?php

namespace Tests;

use App\Models\Product;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Fortify\Features;

abstract class TestCase extends BaseTestCase
{
    /** Gives a product what is compulsory before review: a description and a photo. */
    protected function complete(Product $product): Product
    {
        $product->update(['description' => $product->description ?? 'A well made product.']);

        if (! $product->images()->exists()) {
            $product->images()->create(['disk' => 'public', 'path' => 'tests/photo.jpg', 'thumbnail_path' => 'tests/photo.jpg', 'position' => 1, 'is_primary' => true]);
        }

        return $product;
    }

    protected function skipUnlessFortifyHas(string $feature, ?string $message = null): void
    {
        if (! Features::enabled($feature)) {
            $this->markTestSkipped($message ?? "Fortify feature [{$feature}] is not enabled.");
        }
    }
}
