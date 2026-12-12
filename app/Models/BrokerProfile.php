<?php

namespace App\Models;

use App\Models\Builders\ProtectedBuilder;
use App\Models\Concerns\ProtectsHistory;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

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
 * @property string|null $logo_path
 * @property string|null $cover_path
 * @property string $status
 * @property bool $needs_completion
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['user_id', 'supplier_application_id', 'display_name', 'slug', 'bio', 'phone', 'district', 'town', 'status', 'needs_completion', 'logo_path', 'cover_path'])]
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

    /** @return HasMany<BrokerListing, $this> */
    public function listings(): HasMany
    {
        return $this->hasMany(BrokerListing::class, 'broker_id', 'user_id');
    }

    /** @return HasMany<BrokerReview, $this> */
    public function reviews(): HasMany
    {
        return $this->hasMany(BrokerReview::class, 'broker_id', 'user_id');
    }

    /** @return BelongsTo<SupplierApplication, $this> */
    public function application(): BelongsTo
    {
        return $this->belongsTo(SupplierApplication::class, 'supplier_application_id');
    }

    /**
     * The shop of a broker, made from the account name the first time one is
     * needed (brokers made from the console have none until then).
     */
    public static function forBroker(User $broker): self
    {
        return self::query()->firstOrCreate(
            ['user_id' => $broker->id],
            [
                'display_name' => Str::limit($broker->name, 80, ''),
                'slug' => self::uniqueSlug($broker->name),
                'status' => 'active',
                'needs_completion' => true,
            ],
        );
    }

    public static function uniqueSlug(string $name): string
    {
        $base = Str::limit(Str::slug($name) ?: 'broker', 60, '');
        // A number alone would be read as an account id by /brokers/{id}.
        $base = ctype_digit($base) ? "{$base}-shop" : $base;
        $slug = $base;

        for ($n = 2; self::query()->where('slug', $slug)->exists(); $n++) {
            $slug = "{$base}-{$n}";
        }

        return $slug;
    }

    public function url(): string
    {
        return "/brokers/{$this->slug}";
    }

    public function logoUrl(): ?string
    {
        return $this->mediaUrl($this->logo_path);
    }

    public function coverUrl(): ?string
    {
        return $this->mediaUrl($this->cover_path);
    }

    private function mediaUrl(?string $path): ?string
    {
        return $path === null ? null : Storage::disk((string) config('catalog.images.disk', 'public'))->url($path);
    }
}
