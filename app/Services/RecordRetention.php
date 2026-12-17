<?php

namespace App\Services;

use App\Enums\SupplierApplicationStatus;
use App\Exceptions\ProtectedRecordException;
use App\Models;
use App\Models\AdminAction;
use App\Models\BrokerApplication;
use App\Models\BrokerListing;
use App\Models\Order;
use App\Models\Payout;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SellerProfile;
use App\Models\StockReservation;
use App\Models\SupplierApplication;
use App\Models\SupplierApplicationEvent;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * The one place that decides whether a record may be deleted.
 *
 * Orders, payments, payouts, earnings and audit history are never deleted,
 * and nor is anything they point at: deleting an account or a product would
 * otherwise take paid orders with it, because the database cascades. Every
 * protected model asks this class before it is deleted (see
 * App\Models\Concerns\ProtectsHistory), so a new screen, command or job
 * cannot get round it.
 *
 * Accounts and products with history are kept. Products are archived
 * instead; closing accounts is designed in docs/architecture/data-protection.md
 * and not built yet.
 */
class RecordRetention
{
    /** Why this account cannot be deleted, or null when it holds no history. */
    public static function accountDeletionBlock(User $user): ?string
    {
        if ($user->isStaff()) {
            return 'Staff accounts can’t be deleted. A superadmin must change the role to Customer first.';
        }

        $held = self::accountHistory($user);

        if ($held === []) {
            return null;
        }

        return 'This account can’t be deleted because it has '.self::sentence($held).'. '
            .'These records are kept for the people it traded with and for Aire’s financial records. '
            .'Contact Aire support if you want the account closed.';
    }

    /**
     * What the account holds that must be kept, in words.
     *
     * @return list<string>
     */
    public static function accountHistory(User $user): array
    {
        $id = $user->id;
        $held = [];

        if (DB::table('orders')->where(fn ($q) => $q->where('buyer_id', $id)->orWhere('seller_id', $id)->orWhere('broker_id', $id))->exists()) {
            $held[] = 'orders';
        }

        if (DB::table('payouts')->where('user_id', $id)->exists()) {
            $held[] = 'payouts';
        }

        if (DB::table('products')->where('seller_id', $id)->exists() || DB::table('seller_profiles')->where('user_id', $id)->exists()) {
            $held[] = 'a shop';
        }

        if (DB::table('broker_applications')->where(fn ($q) => $q->where('broker_id', $id)->orWhere('seller_id', $id))->exists()
            || DB::table('broker_listings')->where('broker_id', $id)->exists()) {
            $held[] = 'broker partnerships';
        }

        if (DB::table('supplier_applications')->where('user_id', $id)->where('status', '!=', SupplierApplicationStatus::Draft->value)->exists()) {
            $held[] = 'a submitted supplier application';
        }

        if (DB::table('support_cases')->where('user_id', $id)->whereNotIn('status', ['resolved', 'closed'])->exists()) {
            $held[] = 'open support cases';
        }

        if (DB::table('broker_profiles')->where('user_id', $id)->exists()) {
            $held[] = 'a broker profile';
        }

        if (DB::table('payout_accounts')->where('user_id', $id)->exists()) {
            $held[] = 'payout details';
        }

        if (DB::table('return_requests')->where('requested_by', $id)->exists()
            || DB::table('disputes')->where('opened_by', $id)->exists()) {
            $held[] = 'returns or disputes';
        }

        if (self::hasStaffDecisions($id)) {
            $held[] = 'decisions in the audit history';
        }

        return $held;
    }

    /** Why this product cannot be deleted, or null when nothing depends on it. */
    public static function productDeletionBlock(Product $product): ?string
    {
        $id = $product->id;
        $held = [];

        if (DB::table('orders')->where('product_id', $id)->exists()) {
            $held[] = 'orders';
        }

        if (DB::table('stock_reservations')->where('product_id', $id)->exists()) {
            $held[] = 'stock held for orders';
        }

        if (DB::table('broker_listings')->where('product_id', $id)->exists()) {
            $held[] = 'broker listings';
        }

        if (DB::table('product_reviews')->where('product_id', $id)->exists()) {
            $held[] = 'customer reviews';
        }

        if (DB::table('campaign_product')->where('product_id', $id)->exists()) {
            $held[] = 'campaigns';
        }

        if ($held === []) {
            return null;
        }

        return 'This product can’t be deleted because it has '.self::sentence($held).'. '
            .'Archive it instead: it leaves the shop and its history is kept.';
    }

    /**
     * Why this record cannot be deleted, or null. Every protected model asks
     * this before it is deleted.
     */
    public static function deletionBlock(Model $record): ?string
    {
        return match (true) {
            $record instanceof User => self::accountDeletionBlock($record),
            $record instanceof Product => self::productDeletionBlock($record),
            $record instanceof ProductVariant => self::variantDeletionBlock($record),
            $record instanceof Order => 'Orders are financial records and are never deleted. Cancel the order instead.',
            $record instanceof Payout => 'Payouts are financial records and are never deleted. Hold the payout instead.',
            $record instanceof StockReservation => 'Stock reservations are part of an order’s history and are never deleted. Release them instead.',
            $record instanceof AdminAction => 'The audit log is never deleted.',
            $record instanceof SupplierApplicationEvent => 'Application history is never deleted.',
            $record instanceof SupplierApplication => $record->status === SupplierApplicationStatus::Draft
                ? null
                : 'A supplier application is kept once it has been submitted.',
            $record instanceof SellerProfile => self::shopDeletionBlock($record),
            $record instanceof BrokerListing => DB::table('orders')->where('broker_listing_id', $record->id)->exists()
                ? 'This listing has orders and can’t be deleted. Pause it instead.'
                : null,
            $record instanceof BrokerApplication => DB::table('broker_listings')->where('broker_application_id', $record->id)->exists()
                ? 'This partnership has listings and can’t be deleted. Revoke it instead.'
                : null,
            $record instanceof Models\LedgerEntry,
            $record instanceof Models\PayoutItem,
            $record instanceof Models\Settlement,
            $record instanceof Models\Refund,
            $record instanceof Models\PaymentAttempt,
            $record instanceof Models\CommissionReceivable,
            $record instanceof Models\CommissionPayment,
            $record instanceof Models\CommissionAllocation => 'Payments, refunds, settlements and ledger entries are financial records and are never deleted. Record a correction instead.',
            $record instanceof Models\OrderEvent,
            $record instanceof Models\Delivery,
            $record instanceof Models\DeliveryEvent,
            $record instanceof Models\ReturnRequest,
            $record instanceof Models\Dispute,
            $record instanceof Models\DisputeEvidence => 'This is part of an order’s history and is never deleted.',
            $record instanceof Models\ProductModerationEvent,
            $record instanceof Models\PartnershipEvent,
            $record instanceof Models\InventoryMovement,
            $record instanceof Models\DocumentReview,
            $record instanceof Models\ModerationAction,
            $record instanceof Models\ContentReport => 'This is part of Aire’s audit history and is never deleted.',
            $record instanceof Models\BrokerProfile => DB::table('broker_listings')->where('broker_id', $record->user_id)->exists()
                || DB::table('orders')->where('broker_id', $record->user_id)->exists()
                ? 'A broker profile with listings or orders can’t be deleted. Turn broker access off instead.'
                : null,
            $record instanceof Models\PayoutAccount => DB::table('payouts')->where('payout_account_id', $record->id)->exists()
                ? 'These payout details were used for a payout and are kept. Add new details instead.'
                : null,
            default => null,
        };
    }

    /** @throws ProtectedRecordException */
    public static function ensureDeletable(Model $record): void
    {
        if (($reason = self::deletionBlock($record)) !== null) {
            throw new ProtectedRecordException($reason);
        }
    }

    /**
     * Refuses with a form error the settings page can show.
     *
     * @throws ValidationException
     */
    public function ensureAccountDeletable(User $user): void
    {
        if (($reason = self::accountDeletionBlock($user)) !== null) {
            throw ValidationException::withMessages(['account' => $reason]);
        }
    }

    /**
     * Deletes an account that holds no history. Its draft supplier
     * application files are removed too, so nothing is left on disk.
     *
     * @throws ValidationException
     */
    public function deleteAccount(User $user): void
    {
        $files = DB::transaction(function () use ($user): array {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $this->ensureAccountDeletable($locked);

            $files = [];

            foreach (SupplierApplication::query()->where('user_id', $locked->id)->with('documents')->get() as $application) {
                foreach ($application->documents as $document) {
                    $files[] = [$document->disk, $document->path];
                }

                if ($application->logo_path !== null) {
                    $files[] = [(string) config('catalog.images.disk', 'public'), $application->logo_path];
                }

                // Only drafts reach this point (a submitted application is
                // history). The database refuses to delete the account while
                // any application points at it; documents go with the draft.
                $application->delete();
            }

            $locked->delete();

            return $files;
        });

        foreach ($files as [$disk, $path]) {
            Storage::disk($disk)->delete($path);
        }
    }

    private static function variantDeletionBlock(ProductVariant $variant): ?string
    {
        $used = DB::table('orders')->where('product_variant_id', $variant->id)->exists()
            || DB::table('stock_reservations')->where('product_variant_id', $variant->id)->exists();

        return $used ? 'This option has been ordered and can’t be deleted. Archive it instead.' : null;
    }

    private static function shopDeletionBlock(SellerProfile $profile): ?string
    {
        $id = $profile->user_id;
        $used = DB::table('products')->where('seller_id', $id)->exists()
            || DB::table('orders')->where('seller_id', $id)->exists();

        return $used ? 'A shop with products or orders can’t be deleted. Turn selling off instead.' : null;
    }

    /** Whether this person made staff decisions that the audit history names them in. */
    private static function hasStaffDecisions(int $id): bool
    {
        return DB::table('admin_actions')->where('actor_id', $id)->exists()
            || DB::table('supplier_applications')->where('decided_by', $id)->exists()
            || DB::table('products')->where('reviewed_by', $id)->exists()
            || DB::table('payouts')->where('reviewed_by', $id)->exists()
            || DB::table('campaigns')->where('reviewed_by', $id)->exists();
    }

    /** @param  list<string>  $items */
    private static function sentence(array $items): string
    {
        if (count($items) === 1) {
            return $items[0];
        }

        $last = array_pop($items);

        return implode(', ', $items).' and '.$last;
    }
}
