<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\UserRole;
use App\Models\CommissionReceivable;
use App\Models\User;
use App\Services\CommissionCollectionService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** @extends Section<CommissionReceivable> */
class CommissionCollectionSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Commission Collection';
    }

    public function description(): string
    {
        return 'Commission shops owe on cash orders. A payment pays the shop’s oldest debts first.';
    }

    public function empty(): string
    {
        return CommissionCollectionService::since() === null
            ? 'Collection is off. A superadmin switches it on under Fees and Commissions.'
            : 'No commission has fallen due yet.';
    }

    protected function query(Request $request): Builder
    {
        return CommissionReceivable::query()->with(['order:id,order_number,shop_name', 'supplier:id,name'])
            ->orderByRaw("case when status in ('due', 'part_paid') then 0 else 1 end")->orderBy('due_at')->orderBy('id');
    }

    public function columns(): array
    {
        return [self::col('order', 'Order'), self::col('shop', 'Shop'), self::col('amount', 'Commission', 'money'),
            self::col('paid', 'Paid', 'money'), self::col('owed', 'Still owed', 'money'), self::col('due', 'Due', 'datetime'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'order' => $record->order->order_number,
            'shop' => $record->order->shop_name ?? $record->supplier->name,
            'amount' => (float) $record->amount,
            'paid' => (float) $record->paid_amount,
            'owed' => $record->outstanding(),
            'due' => self::isoDate($record->due_at),
            'status' => $record->isOverdue() ? 'overdue' : $record->status,
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['open' => 'Still owed', 'overdue' => 'Overdue', 'paid' => 'Paid', 'waived' => 'Waived'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        match ($chosen['status'] ?? null) {
            'open' => $query->whereIn('status', CommissionReceivable::OPEN),
            'overdue' => $query->whereIn('status', CommissionReceivable::OPEN)->where('due_at', '<', now()),
            'paid', 'waived' => $query->where('status', $chosen['status']),
            default => null,
        };
    }

    protected function search(Builder $query, string $term): void
    {
        $query->whereHas('order', fn (Builder $o) => $o->where('order_number', 'like', "%{$term}%")->orWhere('shop_name', 'like', "%{$term}%"));
    }

    public function summary(User $viewer): array
    {
        $open = CommissionReceivable::query()->whereIn('status', CommissionReceivable::OPEN);

        return [
            ['label' => 'Owed', 'value' => (float) (clone $open)->sum(DB::raw('amount - paid_amount - waived_amount')), 'kind' => 'money'],
            ['label' => 'Shops owing', 'value' => (clone $open)->distinct()->count('supplier_id'), 'kind' => 'count'],
            ['label' => 'Orders overdue', 'value' => (clone $open)->where('due_at', '<', now())->count(), 'kind' => 'count', 'tone' => 'warn'],
        ];
    }

    public function find(string $id): ?Model
    {
        return CommissionReceivable::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $payments = DB::table('commission_allocations as a')->join('commission_payments as p', 'p.id', '=', 'a.commission_payment_id')
            ->where('a.commission_receivable_id', $record->id)->orderBy('a.id')->get(['p.reference', 'p.method', 'p.external_reference', 'a.amount', 'a.created_at']);

        return [
            'title' => $record->order->order_number,
            'subtitle' => $record->order->shop_name ?? $record->supplier->name,
            'status' => $record->isOverdue() ? 'overdue' : $record->status,
            'facts' => [
                ['Commission', (float) $record->amount, 'money'],
                ['Paid', (float) $record->paid_amount, 'money'],
                ['Waived', (float) $record->waived_amount, 'money'],
                ['Still owed on this order', $record->outstanding(), 'money'],
                ['Owed by this shop altogether', app(CommissionCollectionService::class)->outstanding($record->supplier_id), 'money'],
                ['Due', self::isoDate($record->due_at), 'datetime'],
            ],
            'links' => [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id]],
            'timeline' => $payments->map(fn (object $p): array => [
                'at' => $p->created_at,
                'text' => 'UGX '.number_format((float) $p->amount).' paid',
                'by' => CommissionCollectionService::METHODS[$p->method] ?? $p->method,
                'note' => trim($p->reference.' '.($p->external_reference ?? '')),
            ])->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! CommissionCollectionService::mayRecord($viewer) || ! in_array($record->status, CommissionReceivable::OPEN, true)) {
            return [];
        }

        $owed = app(CommissionCollectionService::class)->outstanding($record->supplier_id);
        $actions = [self::action('pay', 'Record a payment from this shop', true, [
            self::field('amount', 'Amount, UGX (up to '.number_format($owed, 2).')', 'number'),
            self::field('method', 'How', 'select', self::options(CommissionCollectionService::METHODS)),
            self::field('external_reference', 'Transaction or receipt number (not needed to set off)', 'text', null, false),
        ], false, 'It pays the oldest debts first. Record only money you have really received.')];

        if ($viewer->role === UserRole::Superadmin) {
            $actions[] = self::action('waive', 'Waive what is owed on this order', true, [], true);
        }

        return $actions;
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(CommissionCollectionService::mayRecord($actor), 403);
        $service = app(CommissionCollectionService::class);

        switch ($action) {
            case 'pay':
                $reference = isset($input['external_reference']) ? (string) $input['external_reference'] : null;
                $payment = $service->recordPayment($actor, $record->supplier_id, (float) self::input($input, 'amount', 20), (string) ($input['method'] ?? ''), $reference, self::reason($input));

                return "Payment {$payment->reference} recorded.";
            case 'waive':
                $service->waive($record, $actor, self::reason($input));

                return 'Waived.';
            default:
                return parent::act($record, $action, $input, $actor);
        }
    }
}
