<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\SellerProfile;
use App\Models\User;
use App\Support\BusinessAccess;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The one place, besides approving a supplier application, that changes
 * whether an account is a supplier, a broker or staff. The admin screens and
 * the console command both come here, so the rules in BusinessAccess cannot
 * be skipped by taking another route.
 *
 * Nothing here converts an account with conflicting roles on its own: such
 * accounts are refused and reported by shopmate:audit-roles.
 */
class BusinessRoleService
{
    /**
     * Gives selling back to an account that had an approved supplier
     * application and later had selling turned off. Never creates a supplier
     * from nothing.
     *
     * @throws ValidationException
     */
    public function restoreSelling(?User $actor, User $user, string $field = 'selling'): void
    {
        DB::transaction(function () use ($actor, $user, $field): void {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if (($reason = BusinessAccess::sellingRestoreBlock($locked)) !== null) {
                throw ValidationException::withMessages([$field => $reason]);
            }

            $application = BusinessAccess::approvedSupplierApplication($locked);

            $locked->role = UserRole::Seller;
            $locked->save();

            $profile = SellerProfile::query()->firstOrNew(['user_id' => $locked->id]);

            if (! $profile->exists) {
                $profile->business_name = (string) ($application->shop_name ?? $locked->name);
                $profile->category = $application?->category;
                $profile->save();
            }

            AdminAction::record($actor, 'selling_on', $locked, array_filter([
                'shop' => $profile->business_name,
                'application' => $application?->reference,
            ]));
        });

        $user->refresh();
    }

    /** Turns selling off. Products stay in the shop but stop showing and selling. */
    public function revokeSelling(?User $actor, User $user): void
    {
        DB::transaction(function () use ($actor, $user): void {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $details = $locked->role === UserRole::Seller ? ['role' => 'Seller → Customer'] : [];

            $locked->can_sell = false;

            if ($locked->role === UserRole::Seller) {
                $locked->role = UserRole::Customer;
            }

            $locked->save();

            AdminAction::record($actor, 'selling_off', $locked, $details);
        });

        $user->refresh();
    }

    /**
     * Makes an account a broker. Only the console command may do this, until
     * broker onboarding exists; the admin screens are always refused.
     *
     * @throws ValidationException
     */
    public function grantBrokerFromConsole(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if (($reason = BusinessAccess::brokerApprovalBlock($locked)) !== null) {
                throw ValidationException::withMessages(['role' => $reason]);
            }

            $locked->role = UserRole::Broker;
            $locked->save();

            AdminAction::record(null, 'broker_on', $locked, ['via' => 'console']);
        });

        $user->refresh();
    }

    /** Turns broker access off. Listings stop selling; partnerships are kept. */
    public function revokeBroker(?User $actor, User $user): void
    {
        DB::transaction(function () use ($actor, $user): void {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $details = $locked->role === UserRole::Broker ? ['role' => 'Broker → Customer'] : [];

            $locked->can_broker = false;

            if ($locked->role === UserRole::Broker) {
                $locked->role = UserRole::Customer;
            }

            $locked->save();

            AdminAction::record($actor, 'broker_off', $locked, $details);
        });

        $user->refresh();
    }

    /**
     * Moves an account between plain customer and a staff role. Supplier and
     * broker standing is never changed here.
     *
     * @throws ValidationException
     */
    public function changeStaffRole(?User $actor, User $user, UserRole $role): void
    {
        if (in_array($role, [UserRole::Seller, UserRole::Broker], true)) {
            throw ValidationException::withMessages(['role' => 'Supplier and broker access are not given by a role change.']);
        }

        DB::transaction(function () use ($actor, $user, $role): void {
            $locked = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($locked->role === $role) {
                return;
            }

            if (($reason = BusinessAccess::staffRoleBlock($locked, $role)) !== null) {
                throw ValidationException::withMessages(['role' => $reason]);
            }

            $from = $locked->role;
            $locked->role = $role;
            $locked->save();

            AdminAction::record($actor, 'role_changed', $locked, array_filter([
                'from' => $from->label(),
                'to' => $role->label(),
                'via' => $actor === null ? 'console' : null,
            ]));
        });

        $user->refresh();
    }
}
