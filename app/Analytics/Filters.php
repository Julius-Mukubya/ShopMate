<?php

namespace App\Analytics;

use App\Enums\OrderStatus;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * The analytical filters the person chose, validated. Anything not on the allowlist is dropped,
 * so a crafted URL cannot reach a column or a value the report did not offer.
 */
final class Filters
{
    public const KEYS = ['category', 'subcategory', 'product', 'variant', 'supplier', 'broker', 'business_category', 'business_type', 'segment', 'customer_district', 'district', 'city', 'order_status', 'payment_status', 'payment_method', 'channel', 'campaign', 'referrer', 'device', 'price_range', 'availability', 'customer_type'];

    public const PRICE_RANGES = [
        'under_10k' => ['Under UGX 10,000', 0, 10000],
        '10k_50k' => ['UGX 10,000 – 50,000', 10000, 50000],
        '50k_100k' => ['UGX 50,000 – 100,000', 50000, 100000],
        '100k_500k' => ['UGX 100,000 – 500,000', 100000, 500000],
        'over_500k' => ['Over UGX 500,000', 500000, null],
    ];

    public const PAYMENT_METHODS = ['online' => 'Online payment', 'cod' => 'Cash on delivery'];

    public const PAYMENT_STATUSES = ['pending' => 'Pending', 'successful' => 'Successful', 'failed' => 'Failed'];

    public const DEVICES = ['mobile' => 'Mobile', 'desktop' => 'Desktop', 'tablet' => 'Tablet'];

    /** Customers grouped by how often they have bought (confirmed orders, all time up to now). */
    public const SEGMENTS = ['one_time' => 'One-time buyers', 'repeat' => 'Repeat buyers (2 or more orders)', 'frequent' => 'Frequent buyers'];

    public const CUSTOMER_TYPES = ['new' => 'New customers', 'returning' => 'Returning customers'];

    public const GRANULARITIES = ['day' => 'Day', 'week' => 'Week', 'month' => 'Month', 'quarter' => 'Quarter', 'year' => 'Year'];

    /** Sales basis: which orders count as the sale. */
    public const BASES = ['placed' => 'Orders placed (all)', 'confirmed' => 'Confirmed orders', 'delivered' => 'Delivered orders'];

    public const CONFIRMED = ['processing', 'shipped', 'delivered', 'disputed', 'needs_attention'];

    /** @param  array<string, list<string>>  $values */
    private function __construct(public readonly array $values, public readonly string $granularity, public readonly string $basis, public readonly string $sort, public readonly string $view, public readonly string $q) {}

    public static function fromRequest(Request $request): self
    {
        $values = [];

        foreach (self::KEYS as $key) {
            $raw = $request->query($key);
            $list = is_array($raw) ? $raw : (is_string($raw) && $raw !== '' ? explode(',', $raw) : []);
            $clean = [];

            foreach (array_slice($list, 0, 25) as $item) {
                if (! is_scalar($item)) {
                    continue;
                }

                $item = mb_substr(trim((string) $item), 0, 80);

                if ($item !== '') {
                    $clean[] = $item;
                }
            }

            if ($clean !== []) {
                $values[$key] = array_values(array_unique($clean));
            }
        }

        $granularity = (string) $request->query('granularity', 'day');
        $basis = (string) $request->query('basis', 'confirmed');

        return new self(
            $values,
            isset(self::GRANULARITIES[$granularity]) ? $granularity : 'day',
            isset(self::BASES[$basis]) ? $basis : 'confirmed',
            mb_substr(preg_replace('/[^a-z_]/', '', (string) $request->query('sort', '')) ?? '', 0, 30),
            mb_substr(preg_replace('/[^a-z_0-9]/', '', (string) $request->query('view', '')) ?? '', 0, 30),
            mb_substr(trim((string) $request->query('q', '')), 0, 80),
        );
    }

    /** @return list<string> */
    public function get(string $key): array
    {
        return $this->values[$key] ?? [];
    }

    /** @return list<int> */
    public function ids(string $key): array
    {
        return array_values(array_filter(array_map('intval', $this->get($key)), fn (int $id): bool => $id > 0));
    }

    public function has(string $key): bool
    {
        return isset($this->values[$key]);
    }

    /** @return array<string, list<string>> */
    public function active(): array
    {
        return $this->values;
    }

    /**
     * The statuses a sales basis counts.
     *
     * @return list<string>|null null means every status
     */
    public function statuses(?string $basis = null): ?array
    {
        return match ($basis ?? $this->basis) {
            'confirmed' => self::CONFIRMED,
            'delivered' => [OrderStatus::Delivered->value],
            default => null,
        };
    }

    /**
     * Narrows a query on `orders` joined to `products`.
     */
    public function applyToOrders(Builder $query, bool $joinedAttribution = false): Builder
    {
        $category = Sql::orderCategory();
        $subcategory = Sql::orderSubcategory();

        if ($this->has('category')) {
            $query->whereRaw(Sql::raw("{$category} in (".$this->marks('category').')'), $this->get('category'));
        }

        if ($this->has('subcategory')) {
            $query->whereRaw(Sql::raw("{$subcategory} in (".$this->marks('subcategory').')'), $this->get('subcategory'));
        }

        if ($this->ids('product') !== []) {
            $query->whereIn('orders.product_id', $this->ids('product'));
        }

        if ($this->ids('variant') !== []) {
            $query->whereIn('orders.product_variant_id', $this->ids('variant'));
        }

        if ($this->ids('supplier') !== []) {
            $query->whereIn('orders.seller_id', $this->ids('supplier'));
        }

        if ($this->ids('broker') !== []) {
            $query->whereIn('orders.broker_id', $this->ids('broker'));
        }

        if ($this->has('city')) {
            // Spelling and capitals differ between customers, so "kampala" and "Kampala " are one delivery area.
            $query->whereIn(Sql::raw('lower(trim(orders.shipping_city))'), array_values(array_unique(array_map(fn (string $v): string => mb_strtolower(trim($v)), $this->get('city')))));
        }

        if ($this->has('district') || $this->has('business_category')) {
            $query->whereIn('orders.seller_id', DB::table('seller_profiles')->select('user_id')
                ->when($this->has('district'), fn ($q) => $q->whereIn('district', $this->get('district')))
                ->when($this->has('business_category'), fn ($q) => $q->whereIn('category', $this->get('business_category'))));
        }

        if ($this->has('business_type')) {
            $types = $this->get('business_type');

            $query->where(function ($q) use ($types): void {
                if (in_array('broker', $types, true)) {
                    $q->orWhereNotNull('orders.broker_id');
                }

                if (in_array('supplier', $types, true)) {
                    $q->orWhereNull('orders.broker_id');
                }
            });
        }

        if ($this->has('order_status')) {
            $query->whereIn('orders.status', $this->get('order_status'));
        }

        if ($this->has('payment_status')) {
            $query->whereIn('orders.payment_status', $this->get('payment_status'));
        }

        if ($this->has('payment_method')) {
            $query->whereIn('orders.payment_method', $this->get('payment_method'));
        }

        if ($this->has('price_range')) {
            $query->where(function ($q): void {
                foreach ($this->get('price_range') as $range) {
                    if (! isset(self::PRICE_RANGES[$range])) {
                        continue;
                    }

                    [, $low, $high] = self::PRICE_RANGES[$range];
                    $q->orWhere(fn ($inner) => $inner->where('orders.unit_price', '>=', $low)->when($high !== null, fn ($i) => $i->where('orders.unit_price', '<', $high)));
                }
            });
        }

        if ($this->has('availability')) {
            $available = in_array('in_stock', $this->get('availability'), true);
            $out = in_array('out_of_stock', $this->get('availability'), true);

            if ($available xor $out) {
                $query->where(fn ($q) => $available ? $q->whereNull('products.stock_quantity')->orWhere('products.stock_quantity', '>', 0) : $q->where('products.stock_quantity', '<=', 0));
            }
        }

        $buyers = $this->customerScope();

        if ($buyers !== null) {
            $query->whereIn('orders.buyer_id', $buyers);
        }

        if ($this->has('customer_type')) {
            $types = $this->get('customer_type');
            $before = "exists (select 1 from orders o2 where o2.buyer_id = orders.buyer_id and o2.created_at < orders.created_at and o2.status not in ('pending_payment','cancelled'))";

            if (in_array('returning', $types, true) && ! in_array('new', $types, true)) {
                $query->whereRaw($before);
            } elseif (in_array('new', $types, true) && ! in_array('returning', $types, true)) {
                $query->whereRaw("not {$before}");
            }
        }

        if ($joinedAttribution || $this->has('channel') || $this->has('campaign') || $this->has('device') || $this->has('referrer')) {
            if ($this->has('channel')) {
                $query->whereIn('aa.last_source', $this->get('channel'));
            }

            if ($this->has('campaign')) {
                $query->whereIn('aa.last_campaign', $this->get('campaign'));
            }

            if ($this->has('device')) {
                $query->whereIn('aa.device', $this->get('device'));
            }

            if ($this->has('referrer')) {
                $query->whereIn('aa.last_medium', $this->get('referrer'));
            }
        }

        return $query;
    }

    /**
     * The customers that the customer filters (segment, customer district) allow, as a query of their ids, or null when no
     * customer filter is chosen. Segments count confirmed orders to date; the district is the one on the default saved address,
     * so a customer without one never matches a district.
     */
    public function customerScope(): ?Builder
    {
        if (! $this->has('segment') && ! $this->has('customer_district')) {
            return null;
        }

        $scope = DB::table('users')->select('users.id')->where('users.role', 'customer');

        if ($this->has('segment')) {
            $segments = array_values(array_intersect($this->get('segment'), array_keys(self::SEGMENTS)));
            $frequent = Settings::int('frequent_buyer_orders');
            $conditions = [];
            $bindings = [];

            foreach ($segments as $segment) {
                if ($segment === 'frequent') {
                    $conditions[] = 'count(*) >= ?';
                    $bindings[] = $frequent;
                } else {
                    $conditions[] = $segment === 'one_time' ? 'count(*) = 1' : 'count(*) >= 2';
                }
            }

            if ($conditions === []) {
                $scope->whereRaw('1 = 0');
            } else {
                $scope->whereIn('users.id', DB::table('orders as sg')->select('sg.buyer_id')->whereIn('sg.status', self::CONFIRMED)->groupBy('sg.buyer_id')->havingRaw('('.implode(' or ', $conditions).')', $bindings));
            }
        }

        if ($this->has('customer_district')) {
            $scope->whereIn('users.id', DB::table('user_addresses')->select('user_id')->where('is_default', true)->whereIn(Sql::raw('lower(trim(district))'), array_values(array_unique(array_map(fn (string $v): string => mb_strtolower(trim($v)), $this->get('customer_district'))))));
        }

        return $scope;
    }

    public function needsAttribution(): bool
    {
        return $this->has('channel') || $this->has('campaign') || $this->has('device') || $this->has('referrer');
    }

    private function marks(string $key): string
    {
        return implode(',', array_fill(0, count($this->get($key)), '?'));
    }

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return ['values' => $this->values, 'granularity' => $this->granularity, 'basis' => $this->basis, 'sort' => $this->sort, 'view' => $this->view, 'q' => $this->q];
    }
}
