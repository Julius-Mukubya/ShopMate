<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserAddress;
use App\Support\UgandanPhone;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Saved delivery addresses. An order copies the address at checkout, so
 * editing or removing an address never changes a past order.
 */
class AddressService
{
    public const MAX = 10;

    /** @param  array{label?: string|null, recipient_name?: string|null, phone: string, address: string, city: string, district?: string|null, is_default?: bool}  $data */
    public function save(User $user, array $data, ?UserAddress $address = null): UserAddress
    {
        if ($address !== null && $address->user_id !== $user->id) {
            abort(404);
        }

        if ($address === null && $user->addresses()->count() >= self::MAX) {
            throw ValidationException::withMessages(['address' => 'You can keep up to '.self::MAX.' addresses. Remove one first.']);
        }

        $data['phone'] = UgandanPhone::normalize($data['phone']) ?? $data['phone'];

        return DB::transaction(function () use ($user, $data, $address): UserAddress {
            $first = $user->addresses()->doesntExist();
            $default = (bool) ($data['is_default'] ?? false) || $first;

            if ($default) {
                UserAddress::query()->where('user_id', $user->id)->update(['is_default' => false]);
            }

            $address ??= new UserAddress(['user_id' => $user->id]);
            $address->fill([...$data, 'user_id' => $user->id, 'is_default' => $default || $address->is_default])->save();

            return $address;
        });
    }

    public function remove(User $user, UserAddress $address): void
    {
        abort_unless($address->user_id === $user->id, 404);

        DB::transaction(function () use ($user, $address): void {
            $wasDefault = $address->is_default;
            $address->delete();

            if ($wasDefault) {
                $user->addresses()->first()?->update(['is_default' => true]);
            }
        });
    }

    /** Fills a first address from what checkout saved on the account. Idempotent. */
    public function backfillFromAccount(User $user): ?UserAddress
    {
        $line = $user->shipping_address;
        $city = $user->shipping_city;
        $phone = $user->getAttribute('phone');

        if ($user->addresses()->exists() || ! $line || ! $city || ! $phone) {
            return null;
        }

        return UserAddress::query()->create([
            'user_id' => $user->id,
            'label' => 'Home',
            'recipient_name' => $user->name,
            'phone' => (string) $phone,
            'address' => $line,
            'city' => $city,
            'is_default' => true,
        ]);
    }
}
