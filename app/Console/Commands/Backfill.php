<?php

namespace App\Console\Commands;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\BrokerProfile;
use App\Models\Delivery;
use App\Models\InventoryMovement;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\AddressService;
use App\Services\LedgerService;
use App\Services\MessagingService;
use App\Services\ReviewService;
use Illuminate\Console\Command;

/**
 * One-off, re-runnable backfills for the new tables. Each copies only facts
 * that are already stored; nothing is invented and nothing is deleted.
 */
class Backfill extends Command
{
    protected $signature = 'shopmate:backfill {step : order-events, ledger, addresses, deliveries, inventory, broker-profiles, reviews, messages or all}';

    protected $description = 'Fill the new tables from facts already stored. Safe to run more than once.';

    public function handle(LedgerService $ledger, AddressService $addresses, ReviewService $reviews, MessagingService $messages): int
    {
        $steps = [
            'order-events' => fn (): int => $this->orderEvents(),
            'ledger' => fn (): int => $this->ledger($ledger),
            'addresses' => fn (): int => $this->addresses($addresses),
            'deliveries' => fn (): int => $this->deliveries(),
            'inventory' => fn (): int => $this->inventory(),
            'broker-profiles' => fn (): int => $this->brokerProfiles(),
            'reviews' => fn (): int => $reviews->backfillVerification(),
            'messages' => fn (): int => $messages->copyStoreMessages(),
        ];

        $step = (string) $this->argument('step');
        $chosen = $step === 'all' ? $steps : array_intersect_key($steps, [$step => true]);

        if ($chosen === []) {
            $this->components->error('Unknown step. Choose one of: '.implode(', ', array_keys($steps)).', all.');

            return self::FAILURE;
        }

        foreach ($chosen as $name => $run) {
            $this->components->info("{$name}: ".$run().' written.');
        }

        return self::SUCCESS;
    }

    /** "Created" and "payment confirmed" at the stored times. No other step is invented. */
    private function orderEvents(): int
    {
        $written = 0;

        Order::query()->whereDoesntHave('events')->orderBy('id')->chunkById(200, function ($orders) use (&$written): void {
            foreach ($orders as $order) {
                $this->event($order, 'created', $order->created_at, 'orders.created_at');
                $written++;

                if ($order->paid_at !== null) {
                    $this->event($order, 'payment_confirmed', $order->paid_at, 'orders.paid_at');
                    $written++;
                }
            }
        });

        return $written;
    }

    private function event(Order $order, string $type, mixed $at, string $source): void
    {
        (new OrderEvent)->forceFill([
            'order_id' => $order->id,
            'actor_type' => 'system',
            'type' => $type,
            'meta' => ['backfilled' => true, 'source' => $source],
            'created_at' => $at,
        ])->save();
    }

    /** Entries from the split stored on each paid order, never recalculated. */
    private function ledger(LedgerService $ledger): int
    {
        $written = 0;

        Order::query()->where('payment_status', PaymentStatus::Successful)
            ->whereNotExists(fn ($q) => $q->from('ledger_entries')->where('source_type', 'order')->whereColumn('source_id', 'orders.id'))
            ->orderBy('id')->chunkById(200, function ($orders) use ($ledger, &$written): void {
                foreach ($orders as $order) {
                    $ledger->recordSale($order);
                    $written++;
                }
            });

        // Reconciliation: entries for each order must add up to its gross amount.
        $mismatched = Order::query()->where('payment_status', PaymentStatus::Successful)->get()
            ->filter(fn (Order $order): bool => abs((float) LedgerEntry::query()->where('source_type', 'order')->where('source_id', $order->id)->sum('amount') - ((float) $order->gross_amount - (float) $order->discount_amount)) > 0.01)
            ->pluck('order_number');

        if ($mismatched->isNotEmpty()) {
            $this->components->warn('Ledger does not add up for: '.$mismatched->implode(', ').'. Review with finance.');
        }

        return $written;
    }

    private function addresses(AddressService $addresses): int
    {
        $written = 0;

        User::query()->whereNull('closed_at')->whereNotNull('shipping_address')->orderBy('id')->chunkById(200, function ($users) use ($addresses, &$written): void {
            foreach ($users as $user) {
                $written += $addresses->backfillFromAccount($user) === null ? 0 : 1;
            }
        });

        return $written;
    }

    /** Shipped and delivered orders get a delivery holding only what the order stored. */
    private function deliveries(): int
    {
        $written = 0;

        Order::query()->whereIn('status', [OrderStatus::Shipped, OrderStatus::Delivered])->whereDoesntHave('delivery')
            ->orderBy('id')->chunkById(200, function ($orders) use (&$written): void {
                foreach ($orders as $order) {
                    Delivery::query()->create([
                        'order_id' => $order->id,
                        'recipient_phone' => $order->shipping_phone,
                        'address' => $order->shipping_address,
                        'city' => $order->shipping_city,
                        'status' => $order->status === OrderStatus::Delivered ? 'delivered' : 'dispatched',
                        'backfilled' => true,
                    ]);
                    $written++;
                }
            });

        return $written;
    }

    /** An opening balance for each product and option that has none yet. */
    private function inventory(): int
    {
        $written = 0;

        Product::query()->whereNotNull('stock_quantity')->orderBy('id')->chunkById(200, function ($products) use (&$written): void {
            foreach ($products as $product) {
                $written += $this->opening($product->id, null, (int) $product->stock_quantity);
            }
        });

        ProductVariant::query()->whereNotNull('stock_quantity')->orderBy('id')->chunkById(200, function ($variants) use (&$written): void {
            foreach ($variants as $variant) {
                $written += $this->opening($variant->product_id, $variant->id, (int) $variant->stock_quantity);
            }
        });

        return $written;
    }

    private function opening(int $productId, ?int $variantId, int $stock): int
    {
        $exists = InventoryMovement::query()->where('product_id', $productId)
            ->where('product_variant_id', $variantId)
            ->exists();

        if ($exists) {
            return 0;
        }

        InventoryMovement::query()->create([
            'product_id' => $productId,
            'product_variant_id' => $variantId,
            'type' => 'opening_balance',
            'quantity' => $stock,
            'balance_after' => $stock,
            'note' => 'Stock when movement history started',
        ]);

        return 1;
    }

    /**
     * Gives every broker without a shop one. Safe to run again: a shop that
     * exists (its name, address, pictures and reviews) is never changed.
     */
    private function brokerProfiles(): int
    {
        $written = 0;

        User::query()
            ->where(fn ($brokers) => $brokers->where('role', UserRole::Broker)
                ->orWhere(fn ($customer) => $customer->where('role', UserRole::Customer)->where('can_broker', true)->where('can_sell', false)))
            ->whereDoesntHave('brokerProfile')
            ->orderBy('id')
            ->each(function (User $user) use (&$written): void {
                $profile = BrokerProfile::forBroker($user);

                if ($profile->wasRecentlyCreated) {
                    $profile->forceFill(['phone' => $user->mobile_number ?? $user->getAttribute('phone')])->save();
                    $written++;
                }
            });

        return $written;
    }
}
