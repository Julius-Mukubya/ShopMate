<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A broker's public identity, created when broker onboarding is approved.
 *
 * @property int $id
 * @property int $user_id
 * @property int|null $supplier_application_id
 * @property string $display_name
 * @property string $slug
 * @property string|null $bio
 * @property string|null $phone
 * @property string|null $district
 * @property string|null $town
 * @property string $status
 * @property bool $needs_completion
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['user_id', 'supplier_application_id', 'display_name', 'slug', 'bio', 'phone', 'district', 'town', 'status', 'needs_completion'])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class BrokerProfile extends Model
{
    use ProtectsHistory;

    protected function casts(): array
    {
        return [
            'needs_completion' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<SupplierApplication, $this> */
    public function application(): BelongsTo
    {
        return $this->belongsTo(SupplierApplication::class, 'supplier_application_id');
    }
}
