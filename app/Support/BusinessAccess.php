<?php

namespace App\Support;

use App\Enums\BrokerApplicationStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\SupplierApplication;
use App\Models\SupportCase;
use App\Models\User;

/**
 * The rules for who may ask to sell, and how.
 *
 * Every account is a customer. On top of that it may be a supplier (sells its
 * own products) or a broker (resells approved suppliers' products), never
 * both. Becoming either one never takes shopping away, and either one is
 * granted by an Aire administrator, never by a supplier.
 *
 * A supplier only decides which approved brokers may resell its products.
 */
class BusinessAccess
{
    /** The subject of the support case a supplier request is kept in. */
    public const SUPPLIER_REQUEST = 'Seller access request';

    /** The subject of the support case a broker request is kept in. */
    public const BROKER_REQUEST = 'Broker access request';

    /** 'supplier' or 'broker' once the account has asked for that role, else null. */
    public static function startedPath(User $user): ?string
    {
        if (self::asksToSupply($user)) {
            return 'supplier';
        }

        $applied = $user->brokerOnboardingApplications()
            ->whereIn('status', [
                SupplierApplicationStatus::Draft,
                SupplierApplicationStatus::Submitted,
                SupplierApplicationStatus::ChangesRequested,
            ])
            ->exists();

        return $applied || self::openRequest($user, self::BROKER_REQUEST) ? 'broker' : null;
    }

    /** Why this account may not ask to sell its own products, or null if it may. */
    public static function supplierBlock(User $user): ?string
    {
        return self::accountBlock($user)
            ?? ($user->canSell() ? 'This account already sells its own products.' : null)
            ?? ($user->canBroker() ? 'This is a broker account. An account can be a supplier or a broker, not both.' : null)
            ?? (self::startedPath($user) === 'broker' ? 'You have asked to become a broker. An account can be a supplier or a broker, not both.' : null)
            ?? (self::startedPath($user) === 'supplier' ? 'Your request to sell your own products is already with our team.' : null);
    }

    /**
     * Why this account may not start (or send) a supplier application, or null
     * if it may. Unlike supplierBlock, an application of its own is not a reason.
     */
    public static function supplierApplicationBlock(User $user): ?string
    {
        return self::accountBlock($user)
            ?? ($user->canSell() ? 'This account already sells its own products.' : null)
            ?? self::brokerSide($user);
    }

    /** Why an administrator may not make this account a supplier, or null if they may. */
    public static function approvalBlock(User $user): ?string
    {
        return self::accountBlock($user) ?? self::brokerSide($user);
    }

    private static function brokerSide(User $user): ?string
    {
        if ($user->canBroker()) {
            return 'This is a broker account. An account can be a supplier or a broker, not both.';
        }

        return self::startedPath($user) === 'broker'
            ? 'This account has asked to become a broker. An account can be a supplier or a broker, not both.'
            : null;
    }

    /** Why this account may not ask to become a broker, or null if it may. */
    public static function brokerBlock(User $user): ?string
    {
        return self::accountBlock($user)
            ?? ($user->canBroker() ? 'This account is already a broker.' : null)
            ?? ($user->canSell() ? 'This is a supplier account. An account can be a supplier or a broker, not both.' : null)
            ?? (self::startedPath($user) === 'supplier' ? 'You have asked to sell your own products. An account can be a supplier or a broker, not both.' : null)
            ?? (self::startedPath($user) === 'broker' ? 'Your request to become a broker is already with our team.' : null);
    }

    /**
     * Why broker access may not be given to this account, or null if the
     * account itself allows it. Used by the console command, which is the only
     * way to make a broker until broker onboarding exists.
     */
    public static function brokerApprovalBlock(User $user): ?string
    {
        return self::accountBlock($user)
            ?? ($user->canBroker() ? 'This account is already a broker.' : null)
            ?? self::supplierSide($user);
    }

    /**
     * Why an administrator may not turn broker access on from the admin
     * screens. Always a reason: broker approval waits for broker onboarding,
     * so there is no second, unchecked way to make a broker.
     */
    public static function adminBrokerGrantBlock(User $user): string
    {
        return self::brokerApprovalBlock($user)
            ?? 'Broker access is given by approving a broker application under Verification. It cannot be turned on from here.';
    }

    /**
     * Why an administrator may not give selling (back) to this account, or
     * null if they may. Selling only ever comes from an approved supplier
     * application, so the documents and checks are never skipped.
     */
    public static function sellingRestoreBlock(User $user): ?string
    {
        if ($user->canSell()) {
            return 'This account already sells its own products.';
        }

        if (($reason = self::approvalBlock($user)) !== null) {
            return $reason;
        }

        return self::approvedSupplierApplication($user) === null
            ? 'Selling starts with an approved supplier application. Ask them to apply from Sell on Aire.'
            : null;
    }

    /** The account's most recent approved supplier application, if any. */
    public static function approvedSupplierApplication(User $user): ?SupplierApplication
    {
        return $user->supplierApplications()
            ->where('status', SupplierApplicationStatus::Approved)
            ->latest('decided_at')
            ->latest('id')
            ->first();
    }

    /**
     * Why this account may not be given a staff role, or moved back to plain
     * customer, or null if it may. Supplier and broker standing is never
     * converted by a role change: it is turned off on its own first.
     */
    public static function staffRoleBlock(User $user, UserRole $role): ?string
    {
        if ($user->hasConflictingBusinessRoles()) {
            return 'This account has conflicting business roles. Settle them before changing its role.';
        }

        $business = $user->role === UserRole::Seller || $user->role === UserRole::Broker
            || (bool) $user->getAttribute('can_sell') || (bool) $user->getAttribute('can_broker');

        if ($role === UserRole::Customer) {
            return $business
                ? 'Turn off selling or broker access instead. A role change does not remove it.'
                : null;
        }

        if ($business || $user->products()->exists() || $user->brokerListings()->exists()) {
            return 'Suppliers and brokers cannot be staff. Turn off their selling or broker access first.';
        }

        return self::startedPath($user) !== null
            ? 'This account has asked to sell or broker. Settle that request before making it staff.'
            : null;
    }

    /** Why the supplier side of an account rules out brokering, or null. */
    private static function supplierSide(User $user): ?string
    {
        if ($user->canSell() || $user->products()->exists()) {
            return 'This is a supplier account. An account can be a supplier or a broker, not both.';
        }

        return self::startedPath($user) === 'supplier'
            ? 'This account has asked to sell its own products. An account can be a supplier or a broker, not both.'
            : null;
    }

    /**
     * Why this account may not ask a supplier to let it resell their products,
     * or null if it may. Only brokers an administrator has approved can ask.
     */
    public static function partnershipBlock(User $user): ?string
    {
        if (self::accountBlock($user) !== null) {
            return self::accountBlock($user);
        }

        return $user->canBroker()
            ? null
            : 'Only approved Aire brokers can ask a supplier to resell their products.';
    }

    /**
     * Anything about the account that stops every business path. Staff are not
     * shops, and an account with conflicting roles waits for support to settle it.
     */
    private static function accountBlock(User $user): ?string
    {
        if (! in_array($user->role, [UserRole::Customer, UserRole::Seller, UserRole::Broker], true)) {
            return 'Staff accounts cannot sell on Aire.';
        }

        if ($user->hasConflictingBusinessRoles()) {
            return 'This account has conflicting business roles. Contact support to have it reviewed.';
        }

        return null;
    }

    /**
     * What is wrong with an account's roles or records, in plain words. Empty
     * when it is fine. Only reads; nothing is changed.
     *
     * @return list<string>
     */
    public static function conflicts(User $user): array
    {
        $found = [];
        $sells = $user->role === UserRole::Seller || (bool) $user->getAttribute('can_sell');
        $brokers = $user->role === UserRole::Broker || (bool) $user->getAttribute('can_broker');

        if ($sells && $brokers) {
            $found[] = 'Marked as both a supplier and a broker.';
        }

        $isStaff = ! in_array($user->role, [UserRole::Customer, UserRole::Seller, UserRole::Broker], true);

        if ($isStaff && ($sells || $brokers)) {
            $found[] = 'A staff account is also marked as a '.($sells ? 'supplier' : 'broker').'.';
        }

        if ($user->products()->exists() && ($brokers || $user->brokerListings()->exists())) {
            $found[] = 'Owns products and also resells other shops\' products.';
        }

        $partnerships = $user->brokerApplications()
            ->whereIn('status', [BrokerApplicationStatus::Pending, BrokerApplicationStatus::Approved]);

        if ((clone $partnerships)->exists() && ($sells || $user->products()->exists())) {
            $found[] = 'Sells its own products and has partnership applications with other suppliers.';
        }

        // Left over from when a supplier's approval made someone a broker.
        if ((clone $partnerships)->exists() && ! $brokers && ! $sells) {
            $found[] = 'Has a partnership application with a supplier but is not an approved broker.';
        }

        if (self::asksToSupply($user) && self::openRequest($user, self::BROKER_REQUEST)) {
            $found[] = 'Has asked to be a supplier and a broker at the same time.';
        }

        return $found;
    }

    /** A supplier application being worked on or waiting, or an older request still open. */
    private static function asksToSupply(User $user): bool
    {
        return self::openRequest($user, self::SUPPLIER_REQUEST)
            || $user->supplierApplications()
                ->whereIn('status', [
                    SupplierApplicationStatus::Draft,
                    SupplierApplicationStatus::Submitted,
                    SupplierApplicationStatus::ChangesRequested,
                ])
                ->exists();
    }

    private static function openRequest(User $user, string $subject): bool
    {
        return SupportCase::query()
            ->where('user_id', $user->id)
            ->where('subject', $subject)
            ->whereIn('status', ['open', 'investigating'])
            ->exists();
    }
}
