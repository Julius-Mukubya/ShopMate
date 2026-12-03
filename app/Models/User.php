<?php

namespace App\Models;

use App\Enums\UserRole;
use Carbon\CarbonImmutable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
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
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'shipping_address', 'shipping_city', 'phone'])]
#[Hidden(['password', 'google_id', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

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
        ];
    }

    /** Whether this account may sell, whatever its main role is. */
    public function canSell(): bool
    {
        return $this->role === UserRole::Seller || (bool) $this->getAttribute('can_sell');
    }

    public function canBroker(): bool
    {
        return $this->role === UserRole::Broker || (bool) $this->getAttribute('can_broker');
    }

    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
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
}
