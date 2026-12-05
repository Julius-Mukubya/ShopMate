<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Refund;
use App\Models\User;
use App\Services\RefundService;
use App\Support\AdminCentre\Section;
use App\Support\MoneyPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Refund requests, decided by finance. Completing one records that the
 * provider returned the money; nothing is sent to the provider from here.
 *
 * @extends Section<Refund>
 */
class RefundsSection extends Section
{
    public function viewers(): array
    {
        return ['finance', 'support'];
    }

    public function title(): string
    {
        return 'Refunds';
    }

    public function description(): string
    {
        return 'Refund requests. Finance approves them, chooses who bears the cost, and records the provider’s refund reference once the money is returned.';
    }

    public function empty(): string
    {
        return 'No refunds requested.';
    }

    protected function query(Request $request): Builder
    {
        return Refund::query()->with(['order:id,order_number', 'requester:id,name'])
            ->orderByRaw("case status when 'requested' then 0 when 'approved' then 1 else 2 end")->latest('id');
    }

    public function columns(): array
    {
        return [self::col('order', 'Order'), self::col('amount', 'Amount', 'money'), self::col('reason', 'Reason'),
            self::col('by', 'Asked by'), self::col('status', 'Status', 'status'), self::col('asked', 'Asked', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'order' => $record->order->order_number,
            'amount' => (float) $record->amount,
            'reason' => $record->reason,
            'by' => $record->requester->name ?? '—',
            'status' => $record->status,
            'asked' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['requested' => 'Waiting', 'approved' => 'Approved', 'completed' => 'Completed', 'rejected' => 'Rejected'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->whereHas('order', fn ($o) => $o->where('order_number', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Waiting for a decision', 'value' => Refund::query()->where('status', 'requested')->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Approved, not yet returned', 'value' => (float) Refund::query()->where('status', 'approved')->sum('amount'), 'kind' => 'money'],
            ['label' => 'Returned', 'value' => (float) Refund::query()->where('status', 'completed')->sum('amount'), 'kind' => 'money'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Refund::query()->with(['order', 'requester:id,name', 'decider:id,name'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => 'Refund on '.$record->order->order_number,
            'status' => $record->status,
            'facts' => [
                ['Amount', (float) $record->amount, 'money'],
                ['Order total', (float) $record->order->gross_amount, 'money'],
                ['Reason', $record->reason, 'text'],
                ['Asked by', $record->requester->name ?? '—', 'text'],
                ['Cost borne by', $record->cost_bearer === null ? 'Not decided' : ucfirst($record->cost_bearer), 'text'],
                ['Decided by', $record->decider->name ?? '—', 'text'],
                ['Decision note', $record->decision_note ?? '—', 'text'],
                ['Provider refund reference', $record->provider_reference ?? '—', 'text'],
            ],
            'links' => [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'finance')) {
            return [];
        }

        $bearers = [];
        foreach (MoneyPolicy::COST_BEARERS as $bearer) {
            $bearers[$bearer] = ucfirst($bearer);
        }

        return match ($record->status) {
            'requested' => [
                self::action('approve', 'Approve', true, [self::field('cost_bearer', 'Who bears the cost', 'select', self::options($bearers))], false,
                    'Approving does not send money. Return it with the provider, then record the refund reference here.'),
                self::action('reject', 'Reject', true, [], true),
            ],
            'approved' => [self::action('complete', 'Record the provider refund', true, [self::field('reference', 'Provider refund reference')])],
            default => [],
        };
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'finance'), 403);
        $service = app(RefundService::class);

        return match ($action) {
            'approve' => tap('Refund approved.', fn () => $service->approve($record, $actor, self::input($input, 'cost_bearer', 20), self::reason($input))),
            'reject' => tap('Refund rejected.', fn () => $service->reject($record, $actor, self::reason($input))),
            'complete' => tap('Refund recorded as returned.', fn () => $service->complete($record, $actor, self::input($input, 'reference', 120), self::reason($input))),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
