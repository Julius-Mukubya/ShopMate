<?php

namespace App\Models;

use App\Enums\ProductStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/**
 * A shop's promotion for an occasion such as Christmas or Black Friday. It
 * shows on the homepage and its own page only once approved, and only
 * between its dates.
 *
 * @property int $id
 * @property int $seller_id
 * @property string $title
 * @property string $occasion
 * @property string|null $description
 * @property Carbon|CarbonImmutable $starts_on
 * @property Carbon|CarbonImmutable $ends_on
 * @property ProductStatus $status
 * @property string|null $moderation_note
 * @property int|null $reviewed_by
 * @property Carbon|CarbonImmutable|null $reviewed_at
 * @property-read User $seller
 */
#[Fillable(['title', 'occasion', 'description', 'starts_on', 'ends_on'])]
class Campaign extends Model
{
    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
            'status' => ProductStatus::class,
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /** @return BelongsToMany<Product, $this> */
    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class);
    }

    /**
     * Approved and running today.
     *
     * @param  Builder<Campaign>  $query
     */
    public function scopeRunning(Builder $query): void
    {
        $today = now()->toDateString();

        $query->where('status', ProductStatus::Approved)
            ->whereDate('starts_on', '<=', $today)
            ->whereDate('ends_on', '>=', $today);
    }

    public function isRunning(): bool
    {
        return $this->status === ProductStatus::Approved
            && $this->starts_on->lte(today())
            && $this->ends_on->gte(today());
    }

    public function occasionLabel(): string
    {
        $label = config("campaigns.occasions.{$this->occasion}");

        return is_string($label) ? $label : 'Special offer';
    }
}
