<?php

namespace App\Models;

use App\Enums\UserRole;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * A message to one or more groups of users. It is a persistent notice in the announcement centre
 * and on the pages people use, between its start and its end, and each recipient is also told once.
 *
 * @property int $id
 * @property string $title
 * @property string $body
 * @property string $audience
 * @property list<string>|null $audiences
 * @property string $status draft, scheduled, published or archived
 * @property CarbonInterface|null $published_at
 * @property CarbonInterface|null $starts_at
 * @property CarbonInterface|null $ends_at
 * @property CarbonInterface|null $archived_at
 * @property string|null $link_url
 * @property string|null $link_label
 * @property int $recipients_count
 * @property int|null $created_by
 * @property int|null $updated_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['title', 'body', 'audience', 'audiences', 'status', 'published_at', 'starts_at', 'ends_at', 'archived_at', 'link_url', 'link_label', 'recipients_count', 'created_by', 'updated_by'])]
class Announcement extends Model
{
    /** The groups an announcement can be for, and the roles each one covers. */
    public const GROUPS = [
        'everyone' => ['label' => 'Everyone', 'roles' => null],
        'customers' => ['label' => 'Customers', 'roles' => [UserRole::Customer]],
        'suppliers' => ['label' => 'Suppliers', 'roles' => [UserRole::Seller]],
        'brokers' => ['label' => 'Brokers', 'roles' => [UserRole::Broker]],
        'operations' => ['label' => 'Operations admins', 'roles' => [UserRole::Operations]],
        'support' => ['label' => 'Support admins', 'roles' => [UserRole::Support]],
        'finance' => ['label' => 'Finance admins', 'roles' => [UserRole::Finance]],
        'superadmin' => ['label' => 'Super administrators', 'roles' => [UserRole::Superadmin]],
        // Kept for announcements written before groups could be combined.
        'staff' => ['label' => 'All staff', 'roles' => [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance]],
    ];

    protected function casts(): array
    {
        return [
            'audiences' => 'array',
            'published_at' => 'datetime',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'archived_at' => 'datetime',
            'recipients_count' => 'integer',
        ];
    }

    /** @return list<string> */
    public function groups(): array
    {
        return array_values(array_filter((array) ($this->audiences ?: [$this->audience]), fn (string $key): bool => isset(self::GROUPS[$key])));
    }

    /**
     * Every role this announcement reaches; null means everyone.
     *
     * @return list<UserRole>|null
     */
    public function roles(): ?array
    {
        $roles = [];

        foreach ($this->groups() as $key) {
            $group = self::GROUPS[$key]['roles'];

            if ($group === null) {
                return null;
            }

            $roles = [...$roles, ...$group];
        }

        return array_values(array_unique($roles, SORT_REGULAR));
    }

    public function isLive(): bool
    {
        return $this->status === 'published'
            && $this->archived_at === null
            && ($this->starts_at === null || $this->starts_at->isPast())
            && ($this->ends_at === null || $this->ends_at->isFuture());
    }

    /**
     * Published, started, not ended, not archived.
     *
     * @param  Builder<Announcement>  $query
     * @return Builder<Announcement>
     */
    public function scopeLive(Builder $query): Builder
    {
        return $query->where('status', 'published')->whereNull('archived_at')
            ->where(fn (Builder $q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()));
    }

    /**
     * Live announcements meant for this person's role. The audience check is in the query, never the page.
     *
     * @param  Builder<Announcement>  $query
     * @return Builder<Announcement>
     */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        $keys = collect(self::GROUPS)->filter(fn (array $group, string $key): bool => $key === 'everyone' || ($group['roles'] !== null && in_array($user->role, $group['roles'], true)))->keys()->all();

        return $query->live()->where(function (Builder $q) use ($keys): void {
            foreach ($keys as $key) {
                $q->orWhereJsonContains('audiences', $key);
            }
        });
    }
}
