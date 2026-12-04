<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $shop_id
 * @property int $user_id
 * @property string $role
 */
#[Fillable(['shop_id', 'user_id', 'role'])]
class ShopMembership extends Model
{
    /** @return BelongsTo<SellerProfile, $this> */
    public function shop(): BelongsTo
    {
        return $this->belongsTo(SellerProfile::class, 'shop_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
