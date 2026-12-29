<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use App\Observers\BrokerShopObserver;
use Carbon\CarbonImmutable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property int $id
 * @property string $name
 * @property string|null $email
 * @property string|null $mobile_number
 * @property Carbon|null $mobile_verified_at
 * @property string|null $google_id
 * @property string|null $phone
 * @property UserRole $role
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property bool $can_sell
 * @property bool $can_broker
 * @property Carbon|CarbonImmutable|null $suspended_at
 * @property string|null $suspension_reason
 * @property string|null $shipping_address
 * @property string|null $shipping_city
 * @property Carbon|CarbonImmutable|null $closed_at
 * @property string|null $closed_reason
 * @property int|null $closed_by
 * @property Carbon|CarbonImmutable|null $anonymised_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'shipping_address', 'shipping_city', 'phone'])]
#[Hidden(['password', 'google_id', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
#[ObservedBy(BrokerShopObserver::class)]
class User extends Authenticatable implements PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    use ProtectsHistory;

    protected $attributes = [
        'role' => 'customer',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'mobile_verified_at' => 'datetime',
            'role' => UserRole::class,
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'can_sell' => 'boolean',
            'can_broker' => 'boolean',
            'suspended_at' => 'datetime',
            'closed_at' => 'datetime',
            'anonymised_at' => 'datetime',
        ];
    }

    /**
     * The one business role this account has, besides being a customer:
     * supplier (Seller), broker (Broker) or none. Staff have none. The old
     * can_sell and can_broker marks still count when only one is set; when
     * both are set the account's own role decides and a customer with both
     * has none until support settles it.
     */
    public function businessRole(): ?UserRole
    {
        if ($this->role === UserRole::Seller || $this->role === UserRole::Broker) {
            return $this->role;
        }

        if ($this->role !== UserRole::Customer) {
            return null;
        }

        $sells = (bool) $this->getAttribute('can_sell');
        $brokers = (bool) $this->getAttribute('can_broker');

        return match (true) {
            $sells && ! $brokers => UserRole::Seller,
            $brokers && ! $sells => UserRole::Broker,
            default => null,
        };
    }

    /** A broker in the sense the marketplace uses: a broker role, or a customer allowed to broker who does not sell. */
    public function isBrokerAccount(): bool
    {
        return $this->role === UserRole::Broker
            || ($this->role === UserRole::Customer
                && (bool) $this->getAttribute('can_broker')
                && ! (bool) $this->getAttribute('can_sell'));
    }

    /** True when the account is marked as both a supplier and a broker. */
    public function hasConflictingBusinessRoles(): bool
    {
        $sells = $this->role === UserRole::Seller || (bool) $this->getAttribute('can_sell');
        $brokers = $this->role === UserRole::Broker || (bool) $this->getAttribute('can_broker');

        return $sells && $brokers;
    }

    /**
     * Only a customer account places orders. Suppliers, brokers and staff run the marketplace; they do not shop in it.
     * An account with selling or broker access is a business account even while its role still says customer.
     */
    public function canPlaceOrders(): bool
    {
        return $this->role === UserRole::Customer
            && ! (bool) $this->getAttribute('can_sell')
            && ! (bool) $this->getAttribute('can_broker');
    }

    /** Whether this account is a supplier: it sells its own products. */
    public function canSell(): bool
    {
        return $this->businessRole() === UserRole::Seller;
    }

    /** Whether this account is a broker: it resells approved suppliers' products. */
    public function canBroker(): bool
    {
        return $this->businessRole() === UserRole::Broker;
    }

    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }

    /** A closed account can never sign in again; its history is kept. */
    public function isClosed(): bool
    {
        return $this->closed_at !== null;
    }

    /** @return HasMany<UserAddress, $this> */
    public function addresses(): HasMany
    {
        return $this->hasMany(UserAddress::class)->orderByDesc('is_default')->orderBy('id');
    }

    /** @return HasOne<BrokerProfile, $this> */
    public function brokerProfile(): HasOne
    {
        return $this->hasOne(BrokerProfile::class);
    }

    /** @return HasMany<PayoutAccount, $this> */
    public function payoutAccounts(): HasMany
    {
        return $this->hasMany(PayoutAccount::class);
    }

    /** Staff accounts run the platform; they don't sell or broker. */
    public function isStaff(): bool
    {
        return in_array($this->role, [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance], true);
    }

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'seller_id');
    }

    /** @return HasOne<SellerProfile, $this> */
    public function sellerProfile(): HasOne
    {
        return $this->hasOne(SellerProfile::class);
    }

    /** @return HasMany<SupplierApplication, $this> */
    public function supplierApplications(): HasMany
    {
        return $this->hasMany(SupplierApplication::class)->where('kind', SupplierApplication::KIND_SUPPLIER);
    }

    /** @return HasMany<SupplierApplication, $this> Broker onboarding applications. */
    public function brokerOnboardingApplications(): HasMany
    {
        return $this->hasMany(SupplierApplication::class)->where('kind', SupplierApplication::KIND_BROKER);
    }

    /** @return HasMany<BrokerApplication, $this> */
    public function brokerApplications(): HasMany
    {
        return $this->hasMany(BrokerApplication::class, 'broker_id');
    }

    /** @return HasMany<BrokerApplication, $this> */
    public function receivedBrokerApplications(): HasMany
    {
        return $this->hasMany(BrokerApplication::class, 'seller_id');
    }

    /** @return HasMany<BrokerListing, $this> */
    public function brokerListings(): HasMany
    {
        return $this->hasMany(BrokerListing::class, 'broker_id');
    }

    /** @return HasMany<Order, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'buyer_id');
    }

    /** @return HasMany<Order, $this> */
    public function sellerOrders(): HasMany
    {
        return $this->hasMany(Order::class, 'seller_id');
    }

    /** @return HasMany<Order, $this> */
    public function brokeredOrders(): HasMany
    {
        return $this->hasMany(Order::class, 'broker_id');
    }

    /**
     * Brokers in good standing: a broker account that is not suspended.
     *
     * @param  Builder<User>  $query
     */
    public function scopeActiveBroker(Builder $query): void
    {
        $query->whereNull('users.suspended_at')
            ->where(fn (Builder $role) => $role->where('users.role', UserRole::Broker)
                ->orWhere(fn (Builder $customer) => $customer->where('users.role', UserRole::Customer)
                    ->where('users.can_broker', true)->where('users.can_sell', false)));
    }
}
