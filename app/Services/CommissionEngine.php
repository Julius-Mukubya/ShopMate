<?php

namespace App\Services;

use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Models\AdminAction;
use App\Models\CommissionRule;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\SupplierApplication;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

/**
 * Decides the platform's commission on a sale. With no matching rule it is the
 * standard platform charge. When several rules match, the narrowest one wins:
 * a product beats a supplier, a supplier beats a category, a category beats a
 * district. Between equally narrow rules a waiver wins, then the newest.
 */
class CommissionEngine
{
    public const ACTIONS = ['waive' => 'Waive (charge nothing)', 'rate' => 'Set the rate to', 'increase' => 'Raise the standard rate by', 'decrease' => 'Lower the standard rate by'];

    public const METHODS = ['online' => 'Online payment', 'cod' => 'Cash on delivery'];

    /** How narrow each kind of condition is. */
    private const WEIGHTS = ['product_id' => 32, 'supplier_id' => 16, 'broker_id' => 8, 'category' => 4, 'district' => 2, 'payment_method' => 1];

    public const MAX_PERCENT = 50.0;

    /** The same rule as districtOf(), inside a query over orders joined to seller_profiles. */
    public const ORDER_DISTRICT_SQL = "lower(trim(coalesce((select a.district from supplier_applications a where a.user_id = orders.seller_id and a.kind = 'supplier' and a.status = 'approved' and a.district is not null and a.district <> '' order by a.id desc limit 1), seller_profiles.district, 'Not stated')))";

    public function standardPercent(): float
    {
        return (float) PlatformSetting::getValue('platform_fee_percent', config('marketplace.platform_fee_percent', 5));
    }

    /**
     * @return array{rule: CommissionRule|null, percent: float, fee: float, standardFee: float}
     */
    public function quote(Product $product, float $gross, string $method = 'online', ?int $brokerId = null): array
    {
        $standard = $this->standardPercent();
        $standardFee = round($gross * $standard / 100, 2);
        $rule = $this->ruleFor($product, $method, $brokerId);

        if ($rule === null) {
            return ['rule' => null, 'percent' => $standard, 'fee' => $standardFee, 'standardFee' => $standardFee];
        }

        $percent = match ($rule->action) {
            'waive' => 0.0,
            'rate' => (float) $rule->percent,
            'increase' => $standard + (float) $rule->percent,
            'decrease' => $standard - (float) $rule->percent,
            default => $standard,
        };
        $percent = round(min(self::MAX_PERCENT, max(0.0, $percent)), 2);
        $fee = 0.0;

        if ($rule->action !== 'waive') {
            $fee = round($gross * $percent / 100 + (float) $rule->fixed_amount, 2);
            $fee = $rule->min_amount !== null ? max($fee, (float) $rule->min_amount) : $fee;
            $fee = $rule->max_amount !== null ? min($fee, (float) $rule->max_amount) : $fee;
        }

        return ['rule' => $rule, 'percent' => $percent, 'fee' => round(min($gross, max(0.0, $fee)), 2), 'standardFee' => $standardFee];
    }

    public function ruleFor(Product $product, string $method = 'online', ?int $brokerId = null): ?CommissionRule
    {
        $district = $this->districtOf($product->seller_id);
        $categories = array_values(array_filter([$product->category, $product->subcategory]));
        $now = now();

        return CommissionRule::query()
            ->where('status', 'active')
            ->where('starts_at', '<=', $now)
            ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', $now))
            ->where(fn (Builder $q) => $q->whereNull('product_id')->orWhere('product_id', $product->id))
            ->where(fn (Builder $q) => $q->whereNull('supplier_id')->orWhere('supplier_id', $product->seller_id))
            ->where(fn (Builder $q) => $brokerId === null ? $q->whereNull('broker_id') : $q->whereNull('broker_id')->orWhere('broker_id', $brokerId))
            ->where(fn (Builder $q) => $q->whereNull('category')->orWhereIn('category', $categories))
            ->where(fn (Builder $q) => $district === null ? $q->whereNull('district') : $q->whereNull('district')->orWhere('district', $district))
            ->where(fn (Builder $q) => $q->whereNull('payment_method')->orWhere('payment_method', $method))
            ->orderByDesc('specificity')
            ->orderByRaw("case when action = 'waive' then 0 else 1 end")
            ->orderByDesc('id')
            ->first();
    }

    /**
     * @param  array<string, mixed>  $terms  already resolved ids
     */
    public function create(User $actor, array $terms, string $reason): CommissionRule
    {
        abort_unless(self::mayManage($actor), 403);

        $action = (string) ($terms['action'] ?? '');

        if (! isset(self::ACTIONS[$action])) {
            throw ValidationException::withMessages(['action_type' => 'Choose what the rule does.']);
        }

        $name = trim((string) ($terms['name'] ?? ''));

        if ($name === '' || mb_strlen($name) > 150) {
            throw ValidationException::withMessages(['name' => 'Give the rule a short name.']);
        }

        $number = function (string $key, float $max) use ($terms): ?float {
            $value = trim((string) ($terms[$key] ?? ''));

            if ($value === '') {
                return null;
            }

            if (! is_numeric($value) || (float) $value < 0 || (float) $value > $max) {
                throw ValidationException::withMessages([$key => "Enter a number between 0 and {$max}."]);
            }

            return round((float) $value, 2);
        };

        $percent = $number('percent', self::MAX_PERCENT);
        $fixed = $number('fixed_amount', 100000000);
        $min = $number('min_amount', 100000000);
        $max = $number('max_amount', 100000000);

        if ($action !== 'waive' && $percent === null) {
            throw ValidationException::withMessages(['percent' => 'Enter the percentage.']);
        }

        if ($min !== null && $max !== null && $min > $max) {
            throw ValidationException::withMessages(['max_amount' => 'The most cannot be below the least.']);
        }

        $starts = $terms['starts_at'] ?? null;
        $starts = $starts instanceof CarbonImmutable ? $starts : CarbonImmutable::now();
        $ends = $terms['ends_at'] ?? null;

        if ($ends instanceof CarbonImmutable && $ends->lessThanOrEqualTo($starts)) {
            throw ValidationException::withMessages(['ends_at' => 'The end must be after the start.']);
        }

        $conditions = [
            'district' => $this->place($terms['district'] ?? null),
            'category' => ($terms['category'] ?? '') !== '' ? (string) $terms['category'] : null,
            'product_id' => $terms['product_id'] ?? null,
            'supplier_id' => $terms['supplier_id'] ?? null,
            'broker_id' => $terms['broker_id'] ?? null,
            'payment_method' => isset(self::METHODS[$terms['payment_method'] ?? '']) ? (string) $terms['payment_method'] : null,
        ];
        $specificity = 0;

        foreach (self::WEIGHTS as $key => $weight) {
            $specificity += $conditions[$key] !== null ? $weight : 0;
        }

        $waive = $action === 'waive';
        $rule = CommissionRule::query()->create($conditions + [
            'name' => $name, 'action' => $action,
            'percent' => $waive ? null : $percent, 'fixed_amount' => $waive ? null : $fixed,
            'min_amount' => $waive ? null : $min, 'max_amount' => $waive ? null : $max,
            'specificity' => $specificity, 'starts_at' => $starts, 'ends_at' => $ends,
            'status' => 'active', 'reason' => $reason, 'created_by' => $actor->id,
        ]);

        AdminAction::record($actor, 'commission_rule_created', null, ['rule' => $rule->reference, 'action' => $action, 'percent' => $rule->percent] + array_filter($conditions), $rule, $reason);

        return $rule;
    }

    public function end(CommissionRule $rule, User $actor, string $reason): void
    {
        abort_unless(self::mayManage($actor), 403);

        if ($rule->status === 'ended') {
            throw ValidationException::withMessages(['rule' => 'This rule has already ended.']);
        }

        $rule->update(['status' => 'ended', 'ended_by' => $actor->id, 'ended_at' => now(), 'ended_reason' => $reason]);
        AdminAction::record($actor, 'commission_rule_ended', null, ['rule' => $rule->reference], $rule, $reason);
    }

    public static function mayManage(User $actor): bool
    {
        return $actor->role === UserRole::Superadmin;
    }

    /**
     * The district a supplier is registered in: the one on the application staff approved, which the shop can't
     * edit. Shops with no such application (older ones) fall back to the district on their shop profile.
     */
    public function districtOf(int $supplierId): ?string
    {
        $approved = SupplierApplication::query()->where('user_id', $supplierId)->where('kind', 'supplier')
            ->where('status', SupplierApplicationStatus::Approved)->whereNotNull('district')->where('district', '!=', '')
            ->latest('id')->value('district');

        return $this->place($approved ?? SellerProfile::query()->where('user_id', $supplierId)->value('district'));
    }

    /** Districts are typed by people: compare them without case or stray spaces. */
    public function place(mixed $district): ?string
    {
        $value = mb_strtolower(trim((string) preg_replace('/\s+/', ' ', (string) $district)));

        return $value === '' ? null : $value;
    }
}
