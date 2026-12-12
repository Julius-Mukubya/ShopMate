<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\PaymentStatus;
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

    /** @return list<array{label: string, count: int, note: string}> */
    public static function checks(): array
    {
        $paid = PaymentStatus::Successful->value;

        return [
            [
                'label' => 'Paid orders with no ledger entries',
                'count' => DB::table('orders')->where('payment_status', $paid)
                    ->whereNotExists(fn ($q) => $q->from('ledger_entries')->whereColumn('ledger_entries.order_id', 'orders.id'))->count(),
                'note' => 'Report with “php artisan shopmate:reconcile-ledger”. Recording needs --apply and a reason, and each order is logged.',
            ],
            [
                'label' => 'Paid orders with no settlement',
                'count' => DB::table('orders')->where('payment_status', $paid)
                    ->whereNotExists(fn ($q) => $q->from('settlements')->whereColumn('settlements.order_id', 'orders.id'))->count(),
                'note' => 'Settlements are written with the ledger entries.',
            ],
            [
                'label' => 'Paid orders with no payment record',
                'count' => DB::table('orders')->where('payment_status', $paid)
                    ->whereNotExists(fn ($q) => $q->from('payment_attempts')->whereColumn('payment_attempts.order_id', 'orders.id')->where('payment_attempts.status', 'successful'))->count(),
                'note' => 'Orders paid before payment records began. Check them against the provider’s statement.',
            ],
            [
                'label' => 'Settlements whose shares do not add up',
                'count' => DB::table('settlements')
                    ->whereRaw('abs(gross_amount - platform_fee_amount - broker_earning_amount - seller_net_amount) > 0.01')->count(),
                'note' => 'Supplier, broker and platform shares should equal the amount paid.',
            ],
            [
                'label' => 'Completed refunds missing from the ledger',
                'count' => DB::table('refunds')->where('status', 'completed')
                    ->whereNotExists(fn ($q) => $q->from('ledger_entries')->where('ledger_entries.source_type', 'refund')->whereColumn('ledger_entries.source_id', 'refunds.id'))->count(),
                'note' => 'Each completed refund should reduce the shares it was charged to.',
            ],
            [
                'label' => 'Successful payments whose amount differs from the order',
                'count' => DB::table('payment_attempts')->join('orders', 'orders.id', '=', 'payment_attempts.order_id')
                    ->whereNull('payment_attempts.payment_group_id')
                    ->where('payment_attempts.status', 'successful')->whereNotNull('payment_attempts.amount')
                    ->whereRaw('abs(payment_attempts.amount - orders.gross_amount) > 0.01')->count(),
                'note' => 'The provider reported a different amount from the order total.',
            ],
            [
                // A cart paid in one payment: the provider's amount must equal the orders it covers.
                'label' => 'Successful cart payments whose amount differs from their orders',
                'count' => DB::table('payment_attempts')->join('payment_groups', 'payment_groups.id', '=', 'payment_attempts.payment_group_id')
                    ->where('payment_attempts.status', 'successful')->whereNotNull('payment_attempts.amount')
                    ->whereRaw('abs(payment_attempts.amount - (select coalesce(sum(orders.gross_amount), 0) from orders where orders.payment_group_id = payment_groups.id)) > 0.01')->count(),
                'note' => 'The provider reported a different amount from the orders it was meant to pay for.',
            ],
        ];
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

    public function summary(User $viewer): array
    {
        $problems = array_sum(array_column(self::checks(), 'count'));

        return [['label' => 'Records that disagree', 'value' => $problems, 'kind' => 'count', 'tone' => $problems > 0 ? 'warn' : 'ok']];
    }
}
