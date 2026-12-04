<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use App\Observers\StockObserver;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $product_id
 * @property string|null $size
 * @property string|null $color
 * @property string|null $price
 * @property int|null $stock_quantity
 * @property CarbonInterface|null $archived_at
 */
#[Fillable(['product_id', 'size', 'color', 'price', 'stock_quantity', 'archived_at'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
#[ObservedBy([StockObserver::class])]
class ProductVariant extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'stock_quantity' => 'integer',
            'archived_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function label(): string
    {
        return implode(' / ', array_filter([$this->size, $this->color]));
    }
}
