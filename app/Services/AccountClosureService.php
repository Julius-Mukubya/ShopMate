<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\AdminAction;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Closing an account that has history. Nothing financial is deleted: the
 * sign-in and contact details are removed at once, the account can never
 * sign in again, and names, order details and documents stay until their
 * retention periods are approved (D-21).
 */
class AccountClosureService
{
    private const OPEN_ORDER_STATUSES = [
        OrderStatus::PendingPayment, OrderStatus::Processing, OrderStatus::Shipped,
        OrderStatus::NeedsAttention, OrderStatus::Disputed,
    ];

    public function __construct(private readonly BusinessRoleService $roles) {}

    /** Why this account cannot be closed now, or null if it can. */
    public function closureBlock(User $user): ?string
    {
        if ($user->isClosed()) {
            return 'This account is already closed.';
        }

        if ($user->isStaff()) {
            return 'Staff accounts can’t be closed. A superadmin must change the role to Customer first.';
        }

        $id = $user->id;
        $open = [];

        if (DB::table('orders')
            ->where(fn ($q) => $q->where('buyer_id', $id)->orWhere('seller_id', $id)->orWhere('broker_id', $id))
            ->whereIn('status', array_map(fn (OrderStatus $s): string => $s->value, self::OPEN_ORDER_STATUSES))
            ->exists()) {
            $open[] = 'orders that are not finished';
        }

        if (DB::table('payouts')->where('user_id', $id)->whereIn('status', ['pending', 'on_hold'])->exists()) {
            $open[] = 'payout requests';
        }

        if (DB::table('support_cases')->where('user_id', $id)->whereNotIn('status', ['resolved', 'closed'])->exists()) {
            $open[] = 'open support cases';
        }

        if (DB::table('disputes')->where('opened_by', $id)->whereNotIn('status', ['resolved', 'closed'])->exists()
            || DB::table('refunds')->join('orders', 'orders.id', '=', 'refunds.order_id')
                ->where(fn ($q) => $q->where('orders.buyer_id', $id)->orWhere('orders.seller_id', $id))
                ->whereIn('refunds.status', ['requested', 'approved'])->exists()) {
            $open[] = 'open disputes or refunds';
        }

        return $open === []
            ? null
            : 'Finish these first, then close the account: '.implode(', ', $open).'.';
    }

    /**
     * @throws ValidationException
     */
    public function close(User $user, ?User $actor, string $reason): void
    {
        DB::transaction(function () use ($user, $actor, $reason): void {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if (($block = $this->closureBlock($locked)) !== null) {
                throw ValidationException::withMessages(['account' => $block]);
            }

            if ($locked->canSell() || (bool) $locked->getAttribute('can_sell')) {
                $this->roles->revokeSelling($actor, $locked);
            }

            if ($locked->canBroker() || (bool) $locked->getAttribute('can_broker')) {
                $this->roles->revokeBroker($actor, $locked);
            }

            $locked->refresh();

            // The shop and listings stop showing; their history stays.
            Product::query()->where('seller_id', $locked->id)->whereNull('archived_at')
                ->each(fn (Product $product) => $product->update(['archived_at' => now()]));
            SellerProfile::query()->where('user_id', $locked->id)
                ->each(fn (SellerProfile $shop) => $shop->update(['status' => 'paused', 'status_reason' => 'Account closed']));
            BrokerListing::query()->where('broker_id', $locked->id)->where('status', '!=', 'paused')
                ->each(fn (BrokerListing $listing) => $listing->update(['status' => 'paused']));

            $locked->forceFill([
                'closed_at' => now(),
                'closed_reason' => mb_substr($reason, 0, 500),
                'closed_by' => $actor?->id,
            ])->save();

            $this->anonymise($locked);

            DB::table('sessions')->where('user_id', $locked->id)->delete();
            DB::table('passkeys')->where('user_id', $locked->id)->delete();
            DB::table('cart_items')->where('user_id', $locked->id)->delete();
            DB::table('wishlists')->where('user_id', $locked->id)->delete();
            DB::table('shop_follows')->where('user_id', $locked->id)->delete();

            AdminAction::record($actor, 'account_closed', $locked, [
                'by' => $actor === null || $actor->id === $locked->id ? 'account holder' : 'staff',
            ], $locked, $reason);
        });

        $user->refresh();
    }

    /**
     * Removes what lets anyone sign in or contact the person, and frees the
     * email and phone for a new account.
     */
    private function anonymise(User $user): void
    {
        $user->forceFill([
            'email' => null,
            'mobile_number' => null,
            'google_id' => null,
            'phone' => null,
            'shipping_address' => null,
            'shipping_city' => null,
            'email_verified_at' => null,
            'mobile_verified_at' => null,
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
            'remember_token' => null,
            'password' => Hash::make(Str::random(64)),
            'anonymised_at' => now(),
        ])->save();

        DB::table('user_addresses')->where('user_id', $user->id)->delete();
        // Where the person's device was is theirs to take back; what each order recorded for delivery stays with that order.
        DB::table('customer_locations')->where('user_id', $user->id)->delete();
        DB::table('payout_accounts')->where('user_id', $user->id)
            ->whereNotExists(fn ($q) => $q->from('payouts')->whereColumn('payouts.payout_account_id', 'payout_accounts.id'))
            ->delete();
    }
}
