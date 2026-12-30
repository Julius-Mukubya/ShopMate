<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\BrokerListing;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Support\OrderSnapshot;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Creates one unpaid order and holds its stock: the single place that decides
 * what an order records at checkout, whether it is bought alone ("Buy now")
 * or as one line of a cart paid together.
 */
class OrderPlacementService
{
    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * The order and its stock hold are saved together or not at all.
     *
     * @param  array{unit_price: string, gross_amount: string, platform_fee_amount: string, broker_earning_amount: string, seller_net_amount: string, base_unit_price: string, platform_fee_percent: string, commission_rule_id: int|null, commission_standard_amount: string, broker_markup_percent: string|null, broker_earning_model: string|null, broker_commission_percent: string|null}  $split
     * @param  array<string, string>  $delivery
     */
    public function create(User $buyer, Product $product, ?ProductVariant $variant, ?BrokerListing $listing, ?int $cartItemId, int $quantity, array $split, array $delivery, ?string $idempotencyKey = null, ?int $paymentGroupId = null, string $paymentMethod = Order::PAY_ONLINE, string $discount = '0.00'): Order
    {
        return DB::transaction(function () use ($buyer, $product, $variant, $listing, $cartItemId, $quantity, $split, $delivery, $idempotencyKey, $paymentGroupId, $paymentMethod, $discount): Order {
            // Lock the stock rows before the order is inserted. Inserting an order takes a shared lock on
            // its product, and asking for the exclusive lock afterwards deadlocks two buyers of the same product.
            Product::query()->whereKey($product->id)->lockForUpdate()->first();

            if ($variant !== null) {
                ProductVariant::query()->whereKey($variant->id)->lockForUpdate()->first();
            }

            $order = Order::query()->create([
                'idempotency_key' => $idempotencyKey,
                'tx_ref' => 'flw-'.Str::uuid()->toString(),
                'buyer_id' => $buyer->id,
                'seller_id' => $product->seller_id,
                'broker_id' => $listing?->broker_id,
                'product_id' => $product->id,
                'broker_listing_id' => $listing?->id,
                'product_variant_id' => $variant?->id,
                'product_name' => $product->name,
                'variant_label' => $variant?->label(),
                'cart_item_id' => $cartItemId,
                'payment_group_id' => $paymentGroupId,
                'quantity' => $quantity,
                'unit_price' => $split['unit_price'],
                'gross_amount' => $split['gross_amount'],
                'discount_amount' => $discount,
                'platform_fee_amount' => $split['platform_fee_amount'],
                'broker_earning_amount' => $split['broker_earning_amount'],
                'seller_net_amount' => $split['seller_net_amount'],
                ...OrderSnapshot::for($product, $variant, $listing, $buyer, $split),
                'currency' => (string) config('services.flutterwave.currency', 'UGX'),
                ...$delivery,
                // Cash on delivery is confirmed when placed, with its stock taken at once; it stays unpaid until cash is collected.
                'status' => $paymentMethod === Order::PAY_ON_DELIVERY ? OrderStatus::Processing : OrderStatus::PendingPayment,
                'payment_status' => PaymentStatus::Pending,
                'payment_method' => $paymentMethod,
            ]);

            $this->inventory->reserve($order);

            if ($paymentMethod === Order::PAY_ON_DELIVERY && ! $this->inventory->commit($order)) {
                throw ValidationException::withMessages(['cart' => "{$product->name}: out of stock."]);
            }

            return $order;
        });
    }
}
