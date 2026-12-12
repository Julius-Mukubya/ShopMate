<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockReservation;
use App\Observers\StockObserver;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Stock belongs to the stock owner's product or variant. Broker listings point
 * at the same rows, so there is only ever one count.
 */
class InventoryService
{
    /**
     * The chosen option of a product. Required when the product has options.
     */
    public function variantFor(Product $product, mixed $variantId): ?ProductVariant
    {
        if (! $product->variants()->exists()) {
            if ($variantId !== null) {
                throw ValidationException::withMessages(['product_variant_id' => 'That option is no longer sold.']);
            }

            return null;
        }

        $variant = $variantId === null ? null : $product->variants()->whereKey((int) $variantId)->first();

        if (! $variant instanceof ProductVariant) {
            throw ValidationException::withMessages(['product_variant_id' => 'Choose a size or colour.']);
        }

        return $variant;
    }

    /**
     * Units that can still be sold, or null when stock is not tracked.
     */
    public function available(Product $product, ?ProductVariant $variant = null, ?int $ignoreOrderId = null): ?int
    {
        $stock = $variant !== null ? $variant->stock_quantity : $product->stock_quantity;

        if ($stock === null) {
            return null;
        }

        $held = (int) StockReservation::query()
            ->active()
            ->where('product_id', $product->id)
            ->where('product_variant_id', $variant?->id)
            ->when($ignoreOrderId !== null, fn ($query) => $query->where('order_id', '!=', $ignoreOrderId))
            ->sum('quantity');

        return max(0, $stock - $held);
    }

    public function assertCanBuy(Product $product, ?ProductVariant $variant, int $quantity, ?int $ignoreOrderId = null): void
    {
        if ($quantity < $product->min_order_quantity) {
            throw ValidationException::withMessages([
                'quantity' => "The smallest order for this product is {$product->min_order_quantity}.",
            ]);
        }

        $available = $this->available($product, $variant, $ignoreOrderId);

        if ($available !== null && $quantity > $available) {
            throw ValidationException::withMessages([
                'quantity' => $available === 0 ? 'This item is out of stock.' : "Only {$available} left.",
            ]);
        }
    }

    /**
     * Hold units for an order whose payment is about to start.
     */
    public function reserve(Order $order): void
    {
        DB::transaction(function () use ($order): void {
            [$product, $variant] = $this->lockStockRow($order);

            // A buyer retrying should not be blocked by their own earlier try.
            StockReservation::query()
                ->where('status', StockReservation::HELD)
                ->where('product_id', $product->id)
                ->where('product_variant_id', $variant?->id)
                ->whereIn('order_id', Order::query()->select('id')->where('buyer_id', $order->buyer_id)->whereKeyNot($order->id)
                    // Orders paid together keep their own holds, even for the same product.
                    ->when($order->payment_group_id !== null, fn ($others) => $others->where(fn ($other) => $other->whereNull('payment_group_id')->orWhere('payment_group_id', '!=', $order->payment_group_id))))
                ->update(['status' => StockReservation::RELEASED]);

            if (($variant ?? $product)->stock_quantity === null) {
                return;
            }

            $this->assertCanBuy($product, $variant, $order->quantity, $order->id);

            StockReservation::query()->updateOrCreate(['order_id' => $order->id], [
                'product_id' => $product->id,
                'product_variant_id' => $variant?->id,
                'quantity' => $order->quantity,
                'status' => StockReservation::HELD,
                'expires_at' => now()->addMinutes((int) config('catalog.inventory.reservation_minutes', 30)),
            ]);
        });
    }

    /** Whether the order's units are still held, or need no holding. */
    public function isHeld(Order $order, Product $product, ?ProductVariant $variant): bool
    {
        if (($variant !== null ? $variant->stock_quantity : $product->stock_quantity) === null) {
            return true;
        }

        return StockReservation::query()->active()->where('order_id', $order->id)->exists();
    }

    /**
     * Turn a paid order into a sale, once. Returns false when the stock has
     * run out, which happens only if payment arrived after the hold expired
     * or the owner lowered the count.
     */
    public function commit(Order $order): bool
    {
        return DB::transaction(function () use ($order): bool {
            [$product, $variant] = $this->lockStockRow($order);
            $row = $variant ?? $product;
            $reservation = StockReservation::query()->where('order_id', $order->id)->lockForUpdate()->first();

            if ($reservation?->status === StockReservation::COMMITTED || $row->stock_quantity === null) {
                return true;
            }

            $free = $reservation?->isActive()
                ? $row->stock_quantity
                : $this->available($product, $variant, $order->id);

            if ($free < $order->quantity) {
                $reservation?->update(['status' => StockReservation::RELEASED]);

                return false;
            }

            StockObserver::during('sale', $order->id, fn () => $row->decrement('stock_quantity', $order->quantity));

            StockReservation::query()->updateOrCreate(['order_id' => $order->id], [
                'product_id' => $product->id,
                'product_variant_id' => $variant?->id,
                'quantity' => $order->quantity,
                'status' => StockReservation::COMMITTED,
                'expires_at' => now(),
            ]);

            return true;
        });
    }

    /**
     * Put the units of a cancelled order back on the shelf, exactly once.
     *
     * Only a sale that was really taken (a committed reservation) can be put back. The reservation is
     * marked restored in the same transaction as the count changes, so a second call, a double click
     * or a retry finds nothing to restore and adds nothing. Returns whether units were put back.
     */
    public function restore(Order $order, string $note): bool
    {
        return DB::transaction(function () use ($order, $note): bool {
            [$product, $variant] = $this->lockStockRow($order);
            $row = $variant ?? $product;
            $reservation = StockReservation::query()->where('order_id', $order->id)->lockForUpdate()->first();

            if ($reservation === null || $reservation->status !== StockReservation::COMMITTED) {
                return false;
            }

            $reservation->update(['status' => StockReservation::RESTORED]);

            // Stock that was never counted has nothing to put back, but the sale is still closed.
            if ($row->stock_quantity === null) {
                return false;
            }

            StockObserver::during('cod_return', $order->id, fn () => $row->increment('stock_quantity', $order->quantity), $note);

            return true;
        });
    }

    /** Free the units after a failed, cancelled or abandoned payment. */
    public function release(Order $order): void
    {
        StockReservation::query()
            ->where('order_id', $order->id)
            ->where('status', StockReservation::HELD)
            ->update(['status' => StockReservation::RELEASED]);
    }

    /**
     * @return array{0: Product, 1: ProductVariant|null}
     */
    private function lockStockRow(Order $order): array
    {
        // The product row is always locked first, so checkouts cannot deadlock.
        $product = Product::query()->whereKey($order->product_id)->lockForUpdate()->firstOrFail();
        $variant = $order->product_variant_id !== null
            ? ProductVariant::query()->whereKey($order->product_variant_id)->lockForUpdate()->first()
            : null;

        return [$product, $variant];
    }
}
