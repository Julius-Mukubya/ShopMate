<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

/** The admin People list (searchable, in pages) and the access activity log. */
class AdminPeople
{
    public const PER_PAGE = 20;

    public const FILTERS = ['all', 'customers', 'sellers', 'brokers', 'staff', 'suspended'];

    /**
     * @return array{
     *     data: list<array<string, mixed>>,
     *     page: int, lastPage: int, total: int,
     *     search: string, filter: string,
     *     counts: array<string, int>
     * }
     */
    public static function list(Request $request, User $viewer): array
    {
        $search = mb_substr(trim((string) $request->query('people_q', '')), 0, 100);
        $filter = in_array($request->query('people'), self::FILTERS, true) ? (string) $request->query('people') : 'all';

        $query = User::query()->with('sellerProfile:id,user_id,business_name');
        if ($search !== '') {
            $query->where(fn (Builder $match) => $match
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('mobile_number', 'like', "%{$search}%"));
        }

        $counts = [];
        foreach (self::FILTERS as $name) {
            $counts[$name] = self::filtered(clone $query, $name)->count();
        }

        $page = self::filtered($query, $filter)
            ->latest('id')
            ->paginate(self::PER_PAGE, ['*'], 'page')
            ->withQueryString();

        $manage = $viewer->role === UserRole::Superadmin;

        return [
            'data' => array_values($page->getCollection()->map(fn (User $person): array => [
                'id' => $person->id,
                'name' => $person->name,
                'email' => $person->email,
                'phone' => $person->mobile_number ?? $person->phone,
                'role' => $person->role->label(),
                'roleKey' => $person->role->value,
                'canSell' => $person->canSell(),
                'canBroker' => $person->canBroker(),
                'shopName' => $person->sellerProfile?->business_name,
                'suspended' => $person->isSuspended(),
                'suspensionReason' => $manage ? $person->suspension_reason : null,
                'joinedAt' => $person->created_at?->toDateString(),
                // What the viewer may change for this person.
                'manageable' => $manage
                    && ! $person->is($viewer)
                    && $person->role !== UserRole::Superadmin,
                // Why each access change is refused, from the shared rules, so
                // the screen never offers what the server would refuse.
                'sellingBlock' => $manage && ! $person->canSell() ? BusinessAccess::sellingRestoreBlock($person) : null,
                'brokerBlock' => $manage && ! $person->canBroker() ? BusinessAccess::adminBrokerGrantBlock($person) : null,
                'staffBlock' => $manage && ! $person->isStaff() ? BusinessAccess::staffRoleBlock($person, UserRole::Operations) : null,
                'conflicts' => $manage ? BusinessAccess::conflicts($person) : [],
            ])->all()),
            'page' => $page->currentPage(),
            'lastPage' => $page->lastPage(),
            'total' => $page->total(),
            'search' => $search,
            'filter' => $filter,
            'counts' => $counts,
        ];
    }

    /** @return list<array<string, mixed>> */
    public static function activity(): array
    {
        return array_values(AdminAction::query()
            ->with(['actor:id,name', 'target:id,name,email'])
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (AdminAction $entry): array => [
                'id' => $entry->id,
                'action' => AdminAction::LABELS[$entry->action] ?? $entry->action,
                'actionKey' => $entry->action,
                'actor' => $entry->actor->name
                    ?? (($entry->details['via'] ?? null) === 'console' ? 'Server console' : 'Removed account'),
                'target' => $entry->target->name ?? 'Removed account',
                'targetEmail' => $entry->target->email ?? null,
                'details' => $entry->details ?? [],
                'at' => $entry->created_at?->toIso8601String(),
            ])
            ->all());
    }

    /**
     * @param  Builder<User>  $query
     * @return Builder<User>
     */
    private static function filtered(Builder $query, string $filter): Builder
    {
        $staff = [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance];

        return match ($filter) {
            'customers' => $query->whereNotIn('role', [...$staff, UserRole::Seller, UserRole::Broker])
                ->where('can_sell', false)->where('can_broker', false),
            'sellers' => $query->where(fn (Builder $q) => $q->where('role', UserRole::Seller)->orWhere('can_sell', true)),
            'brokers' => $query->where(fn (Builder $q) => $q->where('role', UserRole::Broker)->orWhere('can_broker', true)),
            'staff' => $query->whereIn('role', $staff),
            'suspended' => $query->whereNotNull('suspended_at'),
            default => $query,
        };
    }
}
