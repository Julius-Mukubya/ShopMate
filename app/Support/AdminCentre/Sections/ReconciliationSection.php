<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

/**
 * Checks that payments, ledger, settlements and refunds agree. Each line
 * counts disagreeing records; nothing is corrected automatically.
 *
 * @extends Section<Model>
 */
class ReconciliationSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Reconciliation';
    }

    public function description(): string
    {
        return 'Checks that payments, the ledger, settlements and refunds agree. Nothing is corrected automatically.';
    }

    /**
     * @return list<array{label: string, count: int, note: string, orders: \Closure(): list<int>}>
     */
    public static function checks(): array
    {
        $paid = PaymentStatus::Successful->value;

        // Each check is a query that returns the order each disagreeing record belongs to.
        $queries = [
            [
                'Paid orders with no ledger entries',
                fn () => DB::table('orders')->where('payment_status', $paid)
                    ->whereNotExists(fn ($q) => $q->from('ledger_entries')->whereColumn('ledger_entries.order_id', 'orders.id'))
                    ->select('orders.id as order_id'),
                'Report with “php artisan shopmate:reconcile-ledger”. Recording needs --apply and a reason, and each order is logged.',
            ],
            [
                'Paid orders with no settlement',
                fn () => DB::table('orders')->where('payment_status', $paid)
                    ->whereNotExists(fn ($q) => $q->from('settlements')->whereColumn('settlements.order_id', 'orders.id'))
                    ->select('orders.id as order_id'),
                'Settlements are written with the ledger entries.',
            ],
            [
                'Paid orders with no payment record',
                fn () => DB::table('orders')->where('payment_status', $paid)
                    ->whereNotExists(fn ($q) => $q->from('payment_attempts')->whereColumn('payment_attempts.order_id', 'orders.id')->where('payment_attempts.status', 'successful'))
                    ->select('orders.id as order_id'),
                'Orders paid before payment records began. Check them against the provider’s statement.',
            ],
            [
                'Settlements whose shares do not add up',
                fn () => DB::table('settlements')
                    ->whereRaw('abs(gross_amount - platform_fee_amount - broker_earning_amount - seller_net_amount) > 0.01')
                    ->select('settlements.order_id as order_id'),
                'Supplier, broker and platform shares should equal the amount paid.',
            ],
            [
                'Completed refunds missing from the ledger',
                fn () => DB::table('refunds')->where('status', 'completed')
                    ->whereNotExists(fn ($q) => $q->from('ledger_entries')->where('ledger_entries.source_type', 'refund')->whereColumn('ledger_entries.source_id', 'refunds.id'))
                    ->select('refunds.order_id as order_id'),
                'Each completed refund should reduce the shares it was charged to.',
            ],
            [
                'Successful payments whose amount differs from the order',
                fn () => DB::table('payment_attempts')->join('orders', 'orders.id', '=', 'payment_attempts.order_id')
                    ->whereNull('payment_attempts.payment_group_id')
                    ->where('payment_attempts.status', 'successful')->whereNotNull('payment_attempts.amount')
                    ->whereRaw('abs(payment_attempts.amount - (orders.gross_amount - orders.discount_amount)) > 0.01')
                    ->select('payment_attempts.order_id as order_id'),
                'The provider reported a different amount from the order total.',
            ],
            [
                // A cart paid in one payment: the provider's amount must equal the orders it covers.
                'Successful cart payments whose amount differs from their orders',
                fn () => DB::table('payment_attempts')->join('payment_groups', 'payment_groups.id', '=', 'payment_attempts.payment_group_id')
                    ->where('payment_attempts.status', 'successful')->whereNotNull('payment_attempts.amount')
                    ->whereRaw('abs(payment_attempts.amount - (select coalesce(sum(orders.gross_amount - orders.discount_amount), 0) from orders where orders.payment_group_id = payment_groups.id)) > 0.01')
                    ->select('payment_attempts.order_id as order_id'),
                'The provider reported a different amount from the orders it was meant to pay for.',
            ],
        ];

        return array_map(fn (array $check): array => [
            'label' => $check[0],
            'count' => $check[1]()->count(),
            'note' => $check[2],
            'orders' => fn (): array => array_values(array_map('intval', $check[1]()->whereNotNull('order_id')->limit(50)->pluck('order_id')->all())),
        ], $queries);
    }

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function columns(): array
    {
        return [self::col('label', 'Check'), self::col('count', 'Records', 'count'), self::col('status', 'Result', 'status'), self::col('note', 'What to do')];
    }

    protected function row(Model $record): array
    {
        return [];
    }

    public function listing(Request $request): LengthAwarePaginator
    {
        $rows = [];

        foreach (self::checks() as $i => $check) {
            $rows[] = ['id' => (string) $i, 'label' => $check['label'], 'count' => $check['count'], 'status' => $check['count'] === 0 ? 'ok' : 'attention', 'note' => $check['note']];
        }

        return self::paginateArray($rows, $request);
    }

    public function find(string $id): ?Model
    {
        $check = self::checks()[(int) $id] ?? null;

        if (! ctype_digit($id) || $check === null) {
            return null;
        }

        return (new class extends Model {})->forceFill(['id' => (int) $id, 'check' => $check]);
    }

    public function detail(Model $record, User $viewer): array
    {
        /** @var array{label: string, count: int, note: string, orders: \Closure(): list<int>} $check */
        $check = $record->getAttribute('check');
        $ids = $check['count'] === 0 ? [] : ($check['orders'])();
        $orders = Order::query()->whereIn('id', $ids)->orderBy('id')->get(['id', 'order_number', 'gross_amount']);

        return [
            'title' => $check['label'],
            'status' => $check['count'] === 0 ? 'ok' : 'attention',
            'facts' => [
                ['Records that disagree', $check['count'], 'count'],
                ['What to do', $check['note'], 'text'],
            ],
            'tables' => $orders->isEmpty() ? [] : [[
                'title' => $check['count'] > $orders->count() ? "First {$orders->count()} orders affected" : 'Orders affected',
                'columns' => [self::col('order', 'Order'), self::col('amount', 'Order total', 'money')],
                'rows' => $orders->map(fn (Order $order): array => [
                    'id' => (string) $order->id,
                    'order' => $order->order_number,
                    'amount' => (float) $order->gross_amount,
                    'link' => ['section' => 'orders', 'record' => (string) $order->id],
                ])->all(),
            ]],
        ];
    }

    public function summary(User $viewer): array
    {
        $problems = array_sum(array_column(self::checks(), 'count'));

        return [['label' => 'Records that disagree', 'value' => $problems, 'kind' => 'count', 'tone' => $problems > 0 ? 'warn' : 'ok']];
    }
}
