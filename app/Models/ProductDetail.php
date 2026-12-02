<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One shopper-facing fact about a product, such as brand = "Tecno" or
 * occasion = "wedding". Names and allowed values are in config/catalog.php.
 *
 * @property int $id
 * @property int $product_id
 * @property string $name
 * @property string $value
 */
#[Fillable(['product_id', 'name', 'value'])]
class ProductDetail extends Model
{
    public $timestamps = false;

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
