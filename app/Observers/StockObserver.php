<?php

namespace App\Observers;

use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\Auth;

/**
 * Every change to a product's or option's stock count is written as a
 * movement, whether a supplier edited it or a paid order took it.
 */
class StockObserver
{
    /** @var array{type: string, order_id: int|null}|null */
    private static ?array $context = null;

    /**
     * Runs a stock change with a reason other than a manual adjustment.
     *
     * @template T
     *
     * @param  callable(): T  $change
     * @return T
     */
    public static function during(string $type, ?int $orderId, callable $change): mixed
    {
        $previous = self::$context;
        self::$context = ['type' => $type, 'order_id' => $orderId];

        try {
            return $change();
        } finally {
            self::$context = $previous;
        }
    }

    public function created(Product|ProductVariant $record): void
    {
        if ($record->stock_quantity !== null) {
            $this->write($record, 'initial', (int) $record->stock_quantity);
        }
    }

    public function updated(Product|ProductVariant $record): void
    {
        if (! $record->wasChanged('stock_quantity')) {
            return;
        }

        $before = $record->getOriginal('stock_quantity');
        $after = $record->stock_quantity;

        if ($after === null) {
            return;
        }

        $this->write($record, self::$context['type'] ?? 'adjustment', (int) $after - (int) ($before ?? 0));
    }

    private function write(Product|ProductVariant $record, string $type, int $quantity): void
    {
        $actor = Auth::id();

        InventoryMovement::query()->create([
            'product_id' => $record instanceof Product ? $record->id : $record->product_id,
            'product_variant_id' => $record instanceof ProductVariant ? $record->id : null,
            'order_id' => self::$context['order_id'] ?? null,
            'actor_id' => is_int($actor) ? $actor : null,
            'type' => $type,
            'quantity' => $quantity,
            'balance_after' => $record->stock_quantity,
        ]);
    }
}
