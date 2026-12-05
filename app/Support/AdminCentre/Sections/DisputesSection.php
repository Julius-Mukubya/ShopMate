<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Dispute;
use App\Models\DisputeEvidence;
use App\Models\ReturnRequest;
use App\Models\User;
use App\Services\DisputeService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Disputes, settled by support. Returns are answered by suppliers and are
 * listed with each dispute's order.
 *
 * @extends Section<Dispute>
 */
class DisputesSection extends Section
{
    public function viewers(): array
    {
        return ['support', 'operations'];
    }

    public function title(): string
    {
        return 'Returns and Disputes';
    }

    public function description(): string
    {
        return 'Disputes about orders and how they were settled. A refund decided here goes to finance.';
    }

    public function empty(): string
    {
        return 'No disputes. Customers open one from a paid order.';
    }

    protected function query(Request $request): Builder
    {
        return Dispute::query()->with(['order:id,order_number,shop_name', 'opener:id,name'])
            ->orderByRaw("case status when 'open' then 0 when 'investigating' then 1 else 2 end")->latest('id');
    }

    public function columns(): array
    {
        return [self::col('order', 'Order'), self::col('customer', 'Customer'), self::col('reason', 'Reason'),
            self::col('status', 'Status', 'status'), self::col('opened', 'Opened', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'order' => $record->order->order_number,
            'customer' => $record->opener->name,
            'reason' => DisputeService::REASONS[$record->reason] ?? $record->reason,
            'status' => $record->status,
            'opened' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['open' => 'Open', 'investigating' => 'Being looked at', 'resolved' => 'Resolved'])]];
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
            ['label' => 'Open disputes', 'value' => Dispute::query()->whereIn('status', ['open', 'investigating'])->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Returns waiting for the supplier', 'value' => ReturnRequest::query()->where('status', 'requested')->count(), 'kind' => 'count'],
            ['label' => 'Resolved in 30 days', 'value' => Dispute::query()->where('status', 'resolved')->where('resolved_at', '>=', now()->subDays(30))->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Dispute::query()->with(['order.returnRequests', 'opener'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $evidence = DisputeEvidence::query()->with('user:id,name')->where('dispute_id', $record->id)->orderBy('id')->get();

        return [
            'title' => 'Dispute on '.$record->order->order_number,
            'subtitle' => DisputeService::REASONS[$record->reason] ?? $record->reason,
            'status' => $record->status,
            'facts' => [
                ['Customer', $record->opener->name, 'text'],
                ['What happened', $record->description, 'text'],
                ['Order total', (float) $record->order->gross_amount, 'money'],
                ['Resolution', $record->resolution === null ? '—' : (DisputeService::RESOLUTIONS[$record->resolution] ?? $record->resolution), 'text'],
                ['Resolution note', $record->resolution_note ?? '—', 'text'],
            ],
            'links' => array_filter([
                ['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id],
                $record->refund_id === null ? null : ['label' => 'Open the refund', 'section' => 'refunds', 'record' => (string) $record->refund_id],
            ]),
            'timeline' => $evidence->map(fn (DisputeEvidence $e): array => [
                'at' => self::isoDate($e->created_at), 'text' => 'Statement added', 'by' => $e->user->name ?? '—', 'note' => $e->body,
            ])->values()->all(),
            'tables' => [[
                'title' => 'Returns on this order',
                'columns' => [self::col('quantity', 'Quantity', 'count'), self::col('reason', 'Reason'), self::col('status', 'Status', 'status')],
                'rows' => $record->order->returnRequests->map(fn (ReturnRequest $r): array => ['id' => (string) $r->id, 'quantity' => $r->quantity, 'reason' => $r->reason, 'status' => $r->status])->values()->all(),
            ]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'support') || in_array($record->status, ['resolved', 'closed'], true)) {
            return [];
        }

        return [
            self::action('take', 'Take this dispute', false),
            self::action('note', 'Add a statement', false, [self::field('body', 'Statement', 'textarea')]),
            self::action('resolve', 'Resolve', true, [
                self::field('resolution', 'Resolution', 'select', self::options(DisputeService::RESOLUTIONS)),
                self::field('amount', 'Refund amount (partial refunds only)', 'number', null, false),
            ]),
        ];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'support'), 403);
        $service = app(DisputeService::class);

        switch ($action) {
            case 'take':
                $service->assign($record, $actor);

                return 'The dispute is yours.';
            case 'note':
                $service->addEvidence($record, $actor, self::input($input, 'body', 5000));

                return 'Statement added.';
            case 'resolve':
                $resolution = (string) ($input['resolution'] ?? '');
                $amount = trim((string) ($input['amount'] ?? ''));
                if ($resolution === 'partial_refund' && ! is_numeric($amount)) {
                    throw ValidationException::withMessages(['amount' => 'Give the refund amount.']);
                }
                $service->resolve($record, $actor, $resolution, self::reason($input), $amount === '' ? null : $amount);

                return 'Dispute resolved.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
