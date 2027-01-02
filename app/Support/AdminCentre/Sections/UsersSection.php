<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\AuthEvent;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Services\AccountClosureService;
use App\Services\BusinessRoleService;
use App\Services\LedgerService;
use App\Services\RecordRetention;
use App\Support\AdminCentre\Section;
use App\Support\BusinessAccess;
use App\Support\UgandanPhone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Every account. Superadmins change access here through the same services
 * the console uses; operations and support may only look.
 *
 * @extends Section<User>
 */
class UsersSection extends Section
{
    public function __construct(protected ?string $only = null) {}

    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Users';
    }

    public function description(): string
    {
        return 'Every account, whatever it does on the platform.';
    }

    public function empty(): string
    {
        return 'No accounts match.';
    }

    protected function query(Request $request): Builder
    {
        $query = User::query()->latest('id');

        return match ($this->only) {
            'suppliers' => $query->where(fn ($q) => $q->where('role', UserRole::Seller)->orWhere('can_sell', true)),
            'brokers' => $query->where(fn ($q) => $q->where('role', UserRole::Broker)->orWhere('can_broker', true)),
            'staff' => $query->whereIn('role', [UserRole::Superadmin, UserRole::Operations, UserRole::Support, UserRole::Finance]),
            default => $query,
        };
    }

    public function columns(): array
    {
        return [
            self::col('name', 'Name'),
            self::col('contact', 'Email or phone'),
            self::col('role', 'Role'),
            self::col('status', 'Status', 'status'),
            self::col('joined', 'Joined', 'date'),
        ];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'contact' => $record->email ?? $record->mobile_number ?? '—',
            'role' => $record->businessRole()?->label() ?? $record->role->label(),
            'status' => $record->isClosed() ? 'closed' : ($record->isSuspended() ? 'suspended' : 'active'),
            'joined' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'status', 'label' => 'Status', 'options' => self::options(['active' => 'Active', 'suspended' => 'Suspended', 'closed' => 'Closed'])],
            ['id' => 'role', 'label' => 'Role', 'options' => self::options(array_combine(
                array_map(fn (UserRole $r): string => $r->value, UserRole::cases()),
                array_map(fn (UserRole $r): string => $r->label(), UserRole::cases()),
            ))],
        ];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn ($q) => $q->where('name', 'like', "%{$term}%")
            ->orWhere('email', 'like', "%{$term}%")
            ->orWhere('mobile_number', 'like', "%{$term}%"));
    }

    protected function filter(Builder $query, array $chosen): void
    {
        match ($chosen['status'] ?? null) {
            'active' => $query->whereNull('suspended_at')->whereNull('closed_at'),
            'suspended' => $query->whereNotNull('suspended_at')->whereNull('closed_at'),
            'closed' => $query->whereNotNull('closed_at'),
            default => null,
        };

        if (isset($chosen['role'])) {
            $query->where('role', $chosen['role']);
        }
    }

    public function summary(User $viewer): array
    {
        $base = $this->query(request());

        $summary = [
            ['label' => 'Accounts', 'value' => (clone $base)->count(), 'kind' => 'count'],
            ['label' => 'Active', 'value' => (clone $base)->whereNull('suspended_at')->whereNull('closed_at')->count(), 'kind' => 'count'],
            ['label' => 'Suspended', 'value' => (clone $base)->whereNotNull('suspended_at')->whereNull('closed_at')->count(), 'kind' => 'count'],
            ['label' => 'Closed', 'value' => (clone $base)->whereNotNull('closed_at')->count(), 'kind' => 'count'],
            ['label' => 'Joined in 30 days', 'value' => (clone $base)->where('created_at', '>=', now()->subDays(30))->count(), 'kind' => 'count'],
        ];

        $kind = match ($this->only) {
            'suppliers' => 'supplier',
            'brokers' => 'broker',
            default => null,
        };

        if ($kind !== null) {
            $summary[] = [
                'label' => ucfirst($kind).' applications waiting',
                'value' => SupplierApplication::query()->where('status', SupplierApplicationStatus::Submitted)->where('kind', $kind)->count(),
                'kind' => 'count',
                'tone' => 'warn',
            ];
        }

        return $summary;
    }

    public function find(string $id): ?Model
    {
        return $this->query(request())->whereKey((int) $id)->first();
    }

    public function detail(Model $record, User $viewer): array
    {
        $id = $record->id;
        $facts = [
            ['Role', $record->role->label(), 'text'],
            ['Business role', $record->businessRole()?->label() ?? 'None', 'text'],
            ['Email', $viewer->role === UserRole::Finance ? 'Hidden' : ($record->email ?? '—'), 'text'],
            ['Phone', $viewer->role === UserRole::Finance ? 'Hidden' : ($record->mobile_number ?? '—'), 'text'],
            ['Joined', self::isoDate($record->created_at), 'date'],
            ['Orders as buyer', DB::table('orders')->where('buyer_id', $id)->count(), 'count'],
            ['Orders as supplier', DB::table('orders')->where('seller_id', $id)->count(), 'count'],
            ['Orders as broker', DB::table('orders')->where('broker_id', $id)->count(), 'count'],
        ];

        if ($record->isSuspended()) {
            $facts[] = ['Suspended', $record->suspension_reason ?? '—', 'text'];
        }

        if ($record->isClosed()) {
            $facts[] = ['Closed', self::isoDate($record->closed_at), 'date'];
            $facts[] = ['Closure reason', $record->closed_reason ?? '—', 'text'];
        }

        if ($record->canSell() || $record->canBroker()) {
            $balance = app(LedgerService::class)->balance($record);
            $facts[] = ['Earned (money Aire holds)', (float) $balance['earned'], 'money'];
            $facts[] = ['Released for payout', (float) $balance['available'], 'money'];
            $facts[] = ['Paid out', (float) $balance['paid'], 'money'];
            $facts[] = ['Cash collected on delivery (held by the supplier, not Aire)', (float) $balance['cash_collected'], 'money'];
            $facts[] = ['Cash order earnings on hold (policy pending)', (float) $balance['cod_on_hold'], 'money'];
        }

        return [
            'title' => $record->name,
            'subtitle' => 'Account #'.$id,
            'status' => $record->isClosed() ? 'closed' : ($record->isSuspended() ? 'suspended' : 'active'),
            'facts' => $facts,
            'warnings' => BusinessAccess::conflicts($record),
            'tables' => $viewer->role === UserRole::Superadmin ? [[
                'title' => 'Sign-in activity',
                'columns' => [self::col('what', 'What'), self::col('how', 'How'), self::col('ip', 'Address'), self::col('at', 'When', 'datetime')],
                'rows' => AuthEvent::query()->where('user_id', $id)->latest('id')->limit(30)->get()
                    ->map(fn (AuthEvent $e): array => [
                        'id' => (string) $e->id,
                        'what' => AuthEvent::LABELS[$e->event] ?? str_replace('_', ' ', $e->event),
                        'how' => $e->method === null ? '—' : str_replace('_', ' ', $e->method),
                        'ip' => $e->ip ?? '—',
                        'at' => self::isoDate($e->created_at),
                    ])->all(),
            ]] : [],
            'timeline' => AdminAction::query()->with('actor:id,name')->where('target_user_id', $id)->latest('id')->limit(30)->get()
                ->map(fn (AdminAction $a): array => [
                    'at' => self::isoDate($a->created_at),
                    'text' => AdminAction::LABELS[$a->action] ?? str_replace('_', ' ', $a->action),
                    'by' => $a->actor->name ?? 'Console',
                    'note' => $a->reason,
                ])->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if ($viewer->role !== UserRole::Superadmin || $record->id === $viewer->id || $record->role === UserRole::Superadmin || $record->isClosed()) {
            return [];
        }

        $actions = [];
        $actions[] = $record->isSuspended()
            ? self::action('unsuspend', 'Lift suspension')
            : self::action('suspend', 'Suspend', true, [], true);

        if ($record->canSell()) {
            $actions[] = self::action('selling_off', 'Turn selling off', true, [], true);
        } elseif (BusinessAccess::sellingRestoreBlock($record) === null) {
            $actions[] = self::action('selling_on', 'Restore selling');
        }

        if ($record->canBroker()) {
            $actions[] = self::action('broker_off', 'Turn broker access off', true, [], true);
        }

        if (! $record->canSell() && ! $record->canBroker()) {
            $actions[] = self::action('role', 'Change staff role', true, [
                self::field('role', 'New role', 'select', self::options([
                    'customer' => 'Customer', 'operations' => 'Operations', 'support' => 'Support', 'finance' => 'Finance', 'superadmin' => 'Superadmin',
                ])),
            ]);
        }

        $actions[] = self::action('email', 'Change email address', true, [
            self::field('email', 'New email address'),
        ], false, 'The email address is the person’s sign-in identity. It must not belong to anyone else.');

        $actions[] = self::action('phone', 'Change phone number', true, [
            self::field('phone', 'New mobile number', 'text', null, true, $record->mobile_number),
        ], false, 'One number belongs to one account. It must not belong to anyone else.');

        $closure = app(AccountClosureService::class)->closureBlock($record);
        $actions[] = self::action('close', 'Close account', true, [], true, $closure ?? 'Signs the person out for good and removes their contact details. Orders, payouts and audit history are kept. This cannot be undone.');

        if (RecordRetention::accountDeletionBlock($record) === null) {
            $actions[] = self::action('delete', 'Delete account', true, [], true, 'This account has no history, so it can be deleted completely.');
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless($actor->role === UserRole::Superadmin, 403);

        if ($record->is($actor) || $record->role === UserRole::Superadmin) {
            throw ValidationException::withMessages(['user' => 'You can’t change this account’s access here.']);
        }

        $reason = self::reason($input);
        $roles = app(BusinessRoleService::class);

        switch ($action) {
            case 'suspend':
            case 'unsuspend':
                DB::transaction(function () use ($record, $action, $actor, $reason): void {
                    $record->forceFill([
                        'suspended_at' => $action === 'suspend' ? now() : null,
                        'suspension_reason' => $action === 'suspend' ? $reason : null,
                    ])->save();
                    AdminAction::record($actor, $action === 'suspend' ? 'suspended' : 'unsuspended', $record, [], $record, $reason);
                });

                return $action === 'suspend' ? 'Account suspended.' : 'Suspension lifted.';
            case 'selling_off':
                $roles->revokeSelling($actor, $record);

                return 'Selling turned off.';
            case 'selling_on':
                $roles->restoreSelling($actor, $record);

                return 'Selling restored.';
            case 'broker_off':
                $roles->revokeBroker($actor, $record);

                return 'Broker access turned off.';
            case 'role':
                $role = UserRole::tryFrom((string) ($input['role'] ?? ''));
                if ($role === null) {
                    throw ValidationException::withMessages(['role' => 'Choose a role.']);
                }
                $roles->changeStaffRole($actor, $record, $role);

                return 'Role changed.';
            case 'email':
                $email = Str::lower(trim((string) ($input['email'] ?? '')));
                $valid = filter_var($email, FILTER_VALIDATE_EMAIL) !== false && mb_strlen($email) <= 255;

                if (! $valid) {
                    throw ValidationException::withMessages(['email' => 'Enter a valid email address.']);
                }

                if (User::query()->whereRaw('lower(email) = ?', [$email])->whereKeyNot($record->id)->exists()) {
                    throw ValidationException::withMessages(['email' => 'Another account already uses this email address.']);
                }

                DB::transaction(function () use ($record, $email, $actor, $reason): void {
                    $old = (string) $record->email;
                    // Staff have confirmed the address, so the person is not locked out waiting for a verification link.
                    $record->forceFill(['email' => $email, 'email_verified_at' => now()])->save();
                    AdminAction::record($actor, 'email_changed', $record, ['from' => $old, 'to' => $email], $record, $reason);
                });

                return 'Email address changed.';
            case 'phone':
                $phone = UgandanPhone::normalize((string) ($input['phone'] ?? ''));

                if ($phone === null) {
                    throw ValidationException::withMessages(['phone' => 'Enter a Ugandan mobile number, e.g. 772 123 456.']);
                }

                if (User::query()->where('mobile_number', $phone)->whereKeyNot($record->id)->exists()) {
                    throw ValidationException::withMessages(['phone' => 'Another account already uses this number.']);
                }

                DB::transaction(function () use ($record, $phone, $actor, $reason): void {
                    $old = $record->mobile_number;
                    // A number set here has not been confirmed by SMS, so it is not marked verified.
                    $record->forceFill(['mobile_number' => $phone, 'mobile_verified_at' => null])->save();
                    AdminAction::record($actor, 'phone_changed', $record, ['from' => $old, 'to' => $phone], $record, $reason);
                });

                return 'Phone number changed.';
            case 'close':
                app(AccountClosureService::class)->close($record, $actor, $reason);

                return 'Account closed. Its history is kept.';
            case 'delete':
                AdminAction::record($actor, 'account_deleted', null, ['name' => $record->name, 'id' => $record->id], null, $reason);
                app(RecordRetention::class)->deleteAccount($record);

                return 'Account deleted.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
