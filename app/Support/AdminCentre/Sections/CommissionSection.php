<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\CommissionPayment;
use App\Models\CommissionReceivable;
use App\Models\Product;
use App\Models\User;
use App\Services\CommissionCollectionService;
use App\Services\CommissionEngine;
use App\Support\AdminCentre\Section;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

/**
 * The commission dashboard: what was charged and given up, by place, category, shop or rule.
 *
 * @extends Section<Model>
 */
class CommissionSection extends Section
{
    private const GROUPS = ['district' => 'Supplier district', 'category' => 'Category', 'supplier' => 'Supplier', 'rule' => 'Rule'];

    private const PERIODS = ['30d' => 'Last 30 days', '90d' => 'Last 90 days', '365d' => 'Last year', 'all' => 'All time'];

    private const CHARGED = 'coalesce(sum(orders.platform_fee_amount), 0)';

    private const GIVEN_UP = 'coalesce(sum(case when orders.commission_standard_amount > orders.platform_fee_amount then orders.commission_standard_amount - orders.platform_fee_amount else 0 end), 0)';

    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Commission';
    }

    public function description(): string
    {
        return 'Commission charged and waived on confirmed orders, and what shops still owe on cash orders.';
    }

    public function empty(): string
    {
        return 'No confirmed orders in this period.';
    }

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function columns(): array
    {
        return [self::col('label', 'Group'), self::col('orders', 'Orders', 'count'), self::col('sales', 'Sales', 'money'),
            self::col('charged', 'Commission charged', 'money'), self::col('waived', 'Waived or discounted', 'money')];
    }

    protected function row(Model $record): array
    {
        return [];
    }

    public function filters(): array
    {
        return [['id' => 'group', 'label' => 'Group by (All = district)', 'options' => self::options(self::GROUPS)],
            ['id' => 'period', 'label' => 'Period (All = 30 days)', 'options' => self::options(self::PERIODS)]];
    }

    private function orders(?int $days): QueryBuilder
    {
        return DB::table('orders')->whereNotIn('orders.status', ['pending_payment', 'cancelled'])
            ->when($days !== null, fn (QueryBuilder $q) => $q->where('orders.created_at', '>=', now()->subDays($days)));
    }

    public function listing(Request $request): LengthAwarePaginator
    {
        $chosen = $this->chosenFilters($request);
        $group = $chosen['group'] ?? 'district';
        $period = $chosen['period'] ?? '30d';

        $key = match ($group) {
            'category' => "coalesce(products.category, 'Not stated')",
            'supplier' => "coalesce(seller_profiles.business_name, 'Not stated')",
            'rule' => "coalesce(commission_rules.name, 'Standard rate')",
            default => CommissionEngine::ORDER_DISTRICT_SQL,
        };

        $term = mb_strtolower(trim((string) $request->query('q', '')));
        $rows = $this->orders($period === 'all' ? null : (int) $period)
            ->leftJoin('seller_profiles', 'seller_profiles.user_id', '=', 'orders.seller_id')
            ->leftJoin('products', 'products.id', '=', 'orders.product_id')
            ->leftJoin('commission_rules', 'commission_rules.id', '=', 'orders.commission_rule_id')
            ->selectRaw("{$key} as label, count(*) as orders, sum(orders.gross_amount) as sales, ".self::CHARGED.' as charged, '.self::GIVEN_UP.' as waived')
            ->groupByRaw($key)
            ->orderByRaw(self::CHARGED.' desc')
            ->limit(500)
            ->get()
            ->values()
            ->map(fn (object $row, int $i): array => [
                'id' => (string) $i,
                'label' => ucfirst((string) $row->label),
                'orders' => (int) $row->orders,
                'sales' => (float) $row->sales,
                'charged' => (float) $row->charged,
                'waived' => (float) $row->waived,
            ])
            ->filter(fn (array $row): bool => $term === '' || str_contains(mb_strtolower($row['label']), $term))
            ->all();

        return self::paginateArray(array_values($rows), $request);
    }

    public function summary(User $viewer): array
    {
        $totals = $this->orders(30)->selectRaw(self::CHARGED.' as charged, '.self::GIVEN_UP.' as waived')->first();
        $open = CommissionReceivable::query()->whereIn('status', CommissionReceivable::OPEN);
        $owed = (float) (clone $open)->sum(DB::raw('amount - paid_amount - waived_amount'));
        $late = (float) (clone $open)->where('due_at', '<', now())->sum(DB::raw('amount - paid_amount - waived_amount'));
        $since = CommissionCollectionService::since();

        return [
            ['label' => 'Charged, 30 days', 'value' => (float) ($totals->charged ?? 0), 'kind' => 'money'],
            ['label' => 'Waived or discounted, 30 days', 'value' => (float) ($totals->waived ?? 0), 'kind' => 'money'],
            ['label' => 'Collected on cash orders', 'value' => (float) CommissionPayment::query()->sum('amount'), 'kind' => 'money'],
            ['label' => 'Owed on cash orders', 'value' => $owed, 'kind' => 'money', 'tone' => $owed > 0 ? 'warn' : 'ok'],
            ['label' => 'Of which overdue', 'value' => $late, 'kind' => 'money', 'tone' => $late > 0 ? 'warn' : 'ok'],
            ['label' => 'Cash collection', 'value' => $since === null ? 'Off' : 'From '.$since->format('j M Y'), 'kind' => 'text'],
        ];
    }

    public function series(): array
    {
        $days = [];

        for ($i = 29; $i >= 0; $i--) {
            $days[CarbonImmutable::now('Africa/Kampala')->subDays($i)->toDateString()] = 0.0;
        }

        foreach ($this->orders(31)->select('orders.created_at', 'orders.platform_fee_amount')->cursor() as $order) {
            $day = CarbonImmutable::parse($order->created_at, 'UTC')->setTimezone('Africa/Kampala')->toDateString();

            if (isset($days[$day])) {
                $days[$day] += (float) $order->platform_fee_amount;
            }
        }

        $points = [];

        foreach ($days as $date => $value) {
            $points[] = ['date' => (string) $date, 'value' => round($value, 2)];
        }

        return [['label' => 'Commission charged', 'kind' => 'money', 'points' => $points]];
    }

    /** A "what would this be charged" check. It changes nothing. */
    public function creator(User $viewer): array
    {
        return ['label' => 'Check a charge', 'fields' => [
            self::field('product', 'Product (its number or page address, like /product/12)'),
            self::field('quantity', 'Quantity', 'number', null, false, '1'),
            self::field('method', 'Payment', 'select', self::options(CommissionEngine::METHODS)),
        ]];
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'finance'), 403);
        $product = Product::query()->findOrFail(CommissionRulesSection::productId(self::input($input, 'product', 200)));
        $gross = round((float) $product->price * max(1, (int) ($input['quantity'] ?? 1)), 2);
        $quote = app(CommissionEngine::class)->quote($product, $gross, ($input['method'] ?? '') === 'cod' ? 'cod' : 'online');

        return "{$product->name}: on a sale of UGX ".number_format($gross).' the commission is UGX '.number_format($quote['fee'])
            .' ('.($quote['rule'] === null ? "standard rate {$quote['percent']}%" : "rule {$quote['rule']->reference}, {$quote['rule']->name}").').'
            .' At the standard rate it would be UGX '.number_format($quote['standardFee']).'. A broker rule is not included in this check.';
    }
}
