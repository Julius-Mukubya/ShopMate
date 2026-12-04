<?php

namespace App\Models;

use App\Enums\SupplierApplicationStatus;
use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * One person's application to sell on Aire. It is edited as a draft, sent,
 * and then decided by an administrator. See SupplierApplicationService.
 *
 * @property int $id
 * @property string $reference
 * @property int $user_id
 * @property SupplierApplicationStatus $status
 * @property int $current_step
 * @property string|null $shop_name
 * @property string|null $business_phone
 * @property string|null $category
 * @property string|null $operation_type
 * @property string|null $logo_path
 * @property string|null $description
 * @property string|null $business_email
 * @property array<string, string|null>|null $social_links
 * @property string|null $district
 * @property string|null $town
 * @property string|null $street
 * @property string|null $address
 * @property string|null $latitude
 * @property string|null $longitude
 * @property string|null $legal_name
 * @property Carbon|null $date_of_birth
 * @property string|null $nationality
 * @property string|null $relationship
 * @property bool $phone_verified
 * @property string|null $id_type
 * @property string|null $id_number
 * @property bool|null $is_registered
 * @property string|null $registered_name
 * @property string|null $registration_number
 * @property string|null $tin
 * @property string|null $licences
 * @property Carbon|null $terms_accepted_at
 * @property string|null $terms_version
 * @property Carbon|null $submitted_at
 * @property string|null $review_note
 * @property int|null $decided_by
 * @property string $kind
 * @property Carbon|null $decided_at
 * @property Carbon|null $created_at
 */
#[Fillable([
    'reference', 'user_id', 'kind', 'status', 'current_step',
    'shop_name', 'business_phone', 'category', 'operation_type', 'logo_path', 'description', 'business_email', 'social_links',
    'district', 'town', 'street', 'address', 'latitude', 'longitude',
    'legal_name', 'date_of_birth', 'nationality', 'relationship', 'phone_verified', 'id_type', 'id_number',
    'is_registered', 'registered_name', 'registration_number', 'tin', 'licences',
    'terms_accepted_at', 'terms_version', 'submitted_at', 'review_note', 'decided_by', 'decided_at',
])]
#[UseEloquentBuilder(ProtectedBuilder::class)]
class SupplierApplication extends Model
{
    public const KIND_SUPPLIER = 'supplier';

    public const KIND_BROKER = 'broker';

    protected $attributes = ['kind' => self::KIND_SUPPLIER];

    /** "supplier application" or "broker application", for messages. */
    public function kindLabel(): string
    {
        return $this->kind === self::KIND_BROKER ? 'broker application' : 'supplier application';
    }

    use ProtectsHistory;

    /** The version of the supplier terms shown when an application is sent. */
    public const TERMS_VERSION = '2026-12';

    protected function casts(): array
    {
        return [
            'status' => SupplierApplicationStatus::class,
            'social_links' => 'array',
            'date_of_birth' => 'date',
            'phone_verified' => 'boolean',
            'is_registered' => 'boolean',
            'terms_accepted_at' => 'datetime',
            'submitted_at' => 'datetime',
            'decided_at' => 'datetime',
        ];
    }

    /** A short code to quote to support, e.g. "SUP-7K3QX9". */
    public static function newReference(): string
    {
        do {
            // No 0, 1, I, L or O: easy to read out over the phone.
            $reference = 'SUP-'.Str::upper(Str::of(Str::random(12))->replaceMatches('/[^A-HJKMNP-Z2-9]/i', '')->substr(0, 6)->toString());
        } while (strlen($reference) < 10 || static::query()->where('reference', $reference)->exists());

        return $reference;
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<SupplierApplicationDocument, $this> */
    public function documents(): HasMany
    {
        return $this->hasMany(SupplierApplicationDocument::class)->orderBy('id');
    }

    /** @return HasMany<SupplierApplicationEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(SupplierApplicationEvent::class)->orderBy('id');
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path === null
            ? null
            : Storage::disk((string) config('catalog.images.disk', 'public'))->url($this->logo_path);
    }
}
