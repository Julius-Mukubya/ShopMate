<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * A shopper following a shop.
 *
 * @property int $user_id
 * @property int $seller_id
 */
#[Fillable(['user_id', 'seller_id'])]
class ShopFollow extends Model
{
    public const UPDATED_AT = null;

    public $incrementing = false;

    protected $primaryKey = null;
}
