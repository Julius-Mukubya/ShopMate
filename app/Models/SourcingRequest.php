<?php

namespace App\Models;

use App\Enums\OfferStatus;
use App\Enums\RequestStatus;
use App\Models\Concerns\HasReference;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $buyer_id
 * @property string $title
 * @property string $category
 * @property string|null $subcategory
 * @property string|null $closed_reason
 * @property string|null $description
 * @property int $quantity
 * @property string $budget_min
 * @property string $budget_max
 * @property string $status
 * @property Carbon|CarbonImmutable|null $expires_at
 * @property Carbon|CarbonImmutable|null $cancelled_at
 * @property Carbon|CarbonImmutable|null $completed_at
 * @property int $renewed_count
 * @property Carbon|CarbonImmutable|null $material_edited_at
 * @property Carbon|CarbonImmutable|null $created_at
 * @property Carbon|CarbonImmutable|null $updated_at
 */
#[Fillable([
    'buyer_id',
    'title',
    'category',
    'subcategory',
    'closed_reason',
    'description',
    'quantity',
    'budget_min',
    'budget_max',
    'status',
    'expires_at',
    'cancelled_at',
    'completed_at',
    'renewed_count',
    'material_edited_at',
])]
class SourcingRequest extends Model
{
    use HasReference;

    public function referenceType(): string
    {
        return 'sourcing_request';
    }

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'budget_min' => 'decimal:2',
            'budget_max' => 'decimal:2',
            'expires_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'completed_at' => 'datetime',
            'material_edited_at' => 'datetime',
            'renewed_count' => 'integer',
        ];
    }

    /**
     * The status to show and to act on: a live request whose time has run out is expired, whether or not the
     * scheduled tidy-up has recorded it yet. Nothing relies on the scheduler to enforce expiry.
     */
    public function effectiveStatus(): string
    {
        return $this->isPastExpiry() ? RequestStatus::Expired->value : $this->status;
    }

    public function isPastExpiry(): bool
    {
        return in_array($this->status, RequestStatus::live(), true)
            && $this->expires_at !== null
            && $this->expires_at->lte(now());
    }

    /** Whether the customer may open it again: after a cancelled order, or while their own cancellation still has time left. */
    public function canReopen(): bool
    {
        if ($this->status !== RequestStatus::Cancelled->value) {
            return false;
        }

        return $this->closed_reason === 'order_cancelled'
            || ($this->closed_reason === 'customer' && $this->expires_at !== null && $this->expires_at->gt(now()));
    }

    /** Whether traders may send, change or withdraw offers on it right now. */
    public function acceptsOffers(): bool
    {
        return in_array($this->effectiveStatus(), RequestStatus::live(), true);
    }

    /**
     * Requests that are open to offers now.
     *
     * @param  Builder<SourcingRequest>  $query
     */
    public function scopeLive(Builder $query): void
    {
        $query->whereIn('status', RequestStatus::live())
            ->where(fn (Builder $open) => $open->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    /** Counts the offers people can see, leaving out withdrawn, unsuccessful and expired ones. */
    /** @param  Builder<SourcingRequest>  $query */
    public function scopeWithOfferCount(Builder $query): void
    {
        $query->withCount(['offers' => fn (Builder $offers) => $offers->whereIn('status', OfferStatus::counted())]);
    }

    /** @return HasMany<RequestImage, $this> */
    public function images(): HasMany
    {
        return $this->hasMany(RequestImage::class)->orderBy('position')->orderBy('id');
    }

    /** @return BelongsTo<User, $this> */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /** @return HasMany<RequestOffer, $this> */
    public function offers(): HasMany
    {
        return $this->hasMany(RequestOffer::class);
    }
}
