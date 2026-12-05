<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Payout;
use App\Models\User;
use App\Services\PayoutService;
use App\Support\AdminCentre\Section;
use App\Support\MoneyPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Payout> */
class PayoutsSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Payouts';
    }

    public function description(): string
    {
        return MoneyPolicy::payoutsEnabled()
            ? 'Payout requests from suppliers and brokers. Pay them outside the platform, then record the reference.'
            : 'New payout requests are paused until the payout schedule is agreed. Past requests are still listed.';
    }

    public function empty(): string
    {
        return 'No payout requests.';
    }

    protected function query(Request $request): Builder
    {
        return Payout::query()->with('user:id,name')
            ->orderByRaw("case status when 'pending' then 0 when 'on_hold' then 1 else 2 end")->latest('id');
    }

    public function columns(): array
    {
        return [self::col('who', 'Who'), self::col('amount', 'Amount', 'money'), self::col('method', 'Method'),
            self::col('status', 'Status', 'status'), self::col('asked', 'Asked', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'who' => $record->user->name,
            'amount' => (float) $record->amount,
            'method' => ucfirst(str_replace('_', ' ', $record->method)),
            'status' => $record->status,
            'asked' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['pending' => 'Waiting', 'on_hold' => 'On hold', 'paid' => 'Paid'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->whereHas('user', fn ($u) => $u->where('name', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Waiting', 'value' => (float) Payout::query()->where('status', 'pending')->sum('amount'), 'kind' => 'money', 'tone' => 'warn'],
            ['label' => 'On hold', 'value' => (float) Payout::query()->where('status', 'on_hold')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Paid', 'value' => (float) Payout::query()->where('status', 'paid')->sum('amount'), 'kind' => 'money'],
            ['label' => 'New requests', 'value' => MoneyPolicy::payoutsEnabled() ? 'Open' : 'Paused', 'kind' => 'text'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Payout::query()->with(['user', 'reviewer:id,name'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => 'Payout to '.$record->user->name,
            'status' => $record->status,
            'facts' => [
                ['Amount', (float) $record->amount, 'money'],
                ['Method', ucfirst(str_replace('_', ' ', $record->method)), 'text'],
                ['Reviewed by', $record->reviewer->name ?? '—', 'text'],
                ['Payment reference', (string) ($record->getAttribute('reference') ?? '—'), 'text'],
                ['Note', (string) ($record->getAttribute('note') ?? '—'), 'text'],
            ],
            'links' => [['label' => 'Open the account', 'section' => 'users', 'record' => (string) $record->user_id]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'finance') || ! in_array($record->status, ['pending', 'on_hold'], true)) {
            return [];
        }

        $actions = [self::action('mark_paid', 'Record as paid', true, [self::field('reference', 'Payment reference')], false,
            'Pay outside the platform first. Recording it here marks the released earnings as paid.')];

        if ($record->status === 'pending') {
            $actions[] = self::action('hold', 'Put on hold', true, [], true);
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'finance'), 403);
        $service = app(PayoutService::class);

        return match ($action) {
            'mark_paid' => tap('Payout recorded as paid.', fn () => $service->markPaid($record, $actor, self::input($input, 'reference', 120), self::reason($input))),
            'hold' => tap('Payout on hold.', fn () => $service->hold($record, $actor, self::reason($input))),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
