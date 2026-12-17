<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\SupplierApplicationStatus;
use App\Models\Category;
use App\Models\CommissionRule;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Services\CommissionEngine;
use App\Support\AdminCentre\Section;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** @extends Section<CommissionRule> */
class CommissionRulesSection extends Section
{
    private const ZONE = 'Africa/Kampala';

    public function title(): string
    {
        return 'Commission Rules';
    }

    public function description(): string
    {
        return 'Waive, lower, raise or set commission by supplier, district, category, product, broker or payment. The narrowest matching rule wins; with none, the standard rate applies. New orders only.';
    }

    public function empty(): string
    {
        return 'No rules. Every sale pays the standard rate.';
    }

    protected function query(Request $request): Builder
    {
        return CommissionRule::query()->latest('id');
    }

    public function columns(): array
    {
        return [self::col('name', 'Rule'), self::col('does', 'Commission'), self::col('applies', 'Applies to'),
            self::col('from', 'From', 'datetime'), self::col('until', 'Until', 'datetime'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'does' => $this->does($record),
            'applies' => $this->applies($record),
            'from' => self::isoDate($record->starts_at),
            'until' => self::isoDate($record->ends_at),
            'status' => $record->state(),
        ];
    }

    private function does(CommissionRule $rule): string
    {
        $percent = number_format((float) $rule->percent, 2);
        $percent = str_ends_with($percent, '.00') ? substr($percent, 0, -3) : $percent;
        $text = match ($rule->action) {
            'waive' => 'Waived',
            'rate' => "{$percent}%",
            'increase' => "Standard + {$percent} points",
            default => "Standard − {$percent} points",
        };
        $text .= $rule->fixed_amount !== null ? ' + UGX '.number_format((float) $rule->fixed_amount) : '';
        $text .= $rule->min_amount !== null ? ', at least UGX '.number_format((float) $rule->min_amount) : '';

        return $text.($rule->max_amount !== null ? ', at most UGX '.number_format((float) $rule->max_amount) : '');
    }

    private function applies(CommissionRule $rule): string
    {
        $parts = array_filter([
            $rule->product_id === null ? null : 'product “'.(Product::query()->whereKey($rule->product_id)->value('name') ?? $rule->product_id).'”',
            $rule->supplier_id === null ? null : 'supplier '.(DB::table('seller_profiles')->where('user_id', $rule->supplier_id)->value('business_name') ?? "account {$rule->supplier_id}"),
            $rule->broker_id === null ? null : 'broker '.(DB::table('broker_profiles')->where('user_id', $rule->broker_id)->value('display_name') ?? "account {$rule->broker_id}"),
            $rule->category === null ? null : 'category '.(Category::query()->where('slug', $rule->category)->value('name') ?? $rule->category),
            $rule->district === null ? null : 'suppliers in '.ucfirst($rule->district),
            $rule->payment_method === null ? null : mb_strtolower(CommissionEngine::METHODS[$rule->payment_method] ?? $rule->payment_method),
        ]);

        return $parts === [] ? 'Every sale' : ucfirst(implode(', ', $parts));
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['active' => 'Not ended', 'ended' => 'Ended'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where(fn (Builder $q) => $q->where('name', 'like', "%{$term}%")->orWhere('reference', 'like', "%{$term}%")->orWhere('district', 'like', "%{$term}%"));
    }

    public function find(string $id): ?Model
    {
        return CommissionRule::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $used = DB::table('orders')->where('commission_rule_id', $record->id);

        return [
            'title' => $record->name,
            'subtitle' => (string) $record->reference,
            'status' => $record->state(),
            'facts' => array_values(array_filter([
                ['Commission', $this->does($record), 'text'],
                ['Applies to', $this->applies($record), 'text'],
                ['From', self::isoDate($record->starts_at), 'datetime'],
                ['Until', $record->ends_at === null ? 'It does not end' : self::isoDate($record->ends_at), $record->ends_at === null ? 'text' : 'datetime'],
                ['Why', $record->reason, 'text'],
                ['Added by', $record->creator->name ?? '—', 'text'],
                $record->ended_reason === null ? null : ['Why it ended', $record->ended_reason, 'text'],
                ['Orders charged under it', (string) (clone $used)->count(), 'text'],
                ['Commission charged under it', (float) (clone $used)->sum('platform_fee_amount'), 'money'],
            ])),
            'links' => [],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        return CommissionEngine::mayManage($viewer) && $record->status === 'active'
            ? [self::action('end', 'End this rule', true, [], true, 'New orders stop using it at once. Orders already placed keep what they were charged.')]
            : [];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(CommissionEngine::mayManage($actor), 403);

        if ($action !== 'end') {
            return parent::act($record, $action, $input, $actor);
        }

        app(CommissionEngine::class)->end($record, $actor, self::reason($input));

        return 'Rule ended.';
    }

    public function creator(User $viewer): ?array
    {
        if (! CommissionEngine::mayManage($viewer)) {
            return null;
        }

        $districts = [];

        $registered = SupplierApplication::query()->where('kind', 'supplier')->where('status', SupplierApplicationStatus::Approved)->whereNotNull('district')->pluck('district')
            ->merge(SellerProfile::query()->whereNotNull('district')->pluck('district'));

        foreach ($registered as $district) {
            $key = mb_strtolower(trim((string) $district));

            if ($key !== '') {
                $districts[$key] = ucfirst($key);
            }
        }

        ksort($districts);

        return ['label' => 'New commission rule', 'fields' => [
            self::field('name', 'Short name, like “Gulu launch waiver”'),
            self::field('action_type', 'What it does', 'select', self::options(CommissionEngine::ACTIONS)),
            self::field('percent', 'Percentage (not needed to waive)', 'number', null, false),
            self::field('district', 'Only suppliers registered in district (optional)', 'select', self::options($districts), false),
            self::field('category', 'Only this category (optional)', 'select', self::options(Category::query()->orderBy('name')->pluck('name', 'slug')->all()), false),
            self::field('product', 'Only this product: number or page address (optional)', 'text', null, false),
            self::field('supplier', 'Only this supplier: exact shop name or page address (optional)', 'text', null, false),
            self::field('broker', 'Only this broker: exact shop name or page address (optional)', 'text', null, false),
            self::field('payment_method', 'Only this payment (optional)', 'select', self::options(CommissionEngine::METHODS), false),
            self::field('fixed_amount', 'Plus a fixed amount per order line, UGX (optional)', 'number', null, false),
            self::field('min_amount', 'At least, UGX (optional)', 'number', null, false),
            self::field('max_amount', 'At most, UGX (optional)', 'number', null, false),
            self::field('starts_at', 'Starts (optional, Kampala time; now if empty)', 'datetime-local', null, false),
            self::field('ends_at', 'Ends (optional, Kampala time)', 'datetime-local', null, false),
            self::field('why', 'Why (kept in the record)', 'textarea'),
        ]];
    }

    public function create(array $input, User $actor): string
    {
        abort_unless(CommissionEngine::mayManage($actor), 403);
        $text = fn (string $key): string => trim((string) ($input[$key] ?? ''));
        $time = fn (string $key): ?CarbonImmutable => $text($key) === '' ? null : CarbonImmutable::parse($text($key), self::ZONE)->setTimezone((string) config('app.timezone'));
        $category = $text('category');

        if ($category !== '' && ! Category::query()->where('slug', $category)->exists()) {
            throw ValidationException::withMessages(['category' => 'Choose a category.']);
        }

        $rule = app(CommissionEngine::class)->create($actor, [
            'name' => $text('name'), 'action' => $text('action_type'), 'percent' => $text('percent'),
            'district' => $text('district'), 'category' => $category, 'payment_method' => $text('payment_method'),
            'fixed_amount' => $text('fixed_amount'), 'min_amount' => $text('min_amount'), 'max_amount' => $text('max_amount'),
            'product_id' => $text('product') === '' ? null : self::productId($text('product')),
            'supplier_id' => $text('supplier') === '' ? null : self::businessId($text('supplier'), 'supplier'),
            'broker_id' => $text('broker') === '' ? null : self::businessId($text('broker'), 'broker'),
            'starts_at' => $time('starts_at'), 'ends_at' => $time('ends_at'),
        ], self::reason(['reason' => $text('why')]));

        return "Rule {$rule->reference} added.";
    }

    /** A product number, or any address ending in it. */
    public static function productId(string $value): int
    {
        $id = preg_match('#(?:^|/)(\d+)/?(?:\?.*)?$#', trim($value), $matches) === 1 ? (int) $matches[1] : 0;

        if (! Product::query()->whereKey($id)->exists()) {
            throw ValidationException::withMessages(['product' => 'No product was found. Use its number or its page address.']);
        }

        return $id;
    }

    /** A supplier or broker by exact shop name, page address or account number. */
    private static function businessId(string $value, string $kind): int
    {
        [$table, $name] = $kind === 'supplier' ? ['seller_profiles', 'business_name'] : ['broker_profiles', 'display_name'];
        $value = trim($value);
        $path = parse_url($value, PHP_URL_PATH);
        $tail = basename(rtrim(is_string($path) && $path !== '' ? $path : $value, '/'));
        $query = DB::table($table);

        if (ctype_digit($tail)) {
            $query->where('user_id', (int) $tail);
        } elseif ($kind === 'broker' && str_contains($value, '/brokers/')) {
            $query->where('slug', $tail);
        } else {
            $query->whereRaw('lower('.($kind === 'supplier' ? 'business_name' : 'display_name').') = ?', [mb_strtolower($value)]);
        }

        $ids = $query->limit(2)->pluck('user_id');

        if ($ids->count() !== 1) {
            throw ValidationException::withMessages([$kind => $ids->isEmpty() ? "No {$kind} was found with that name." : 'More than one has that name. Use the page address.']);
        }

        return (int) $ids->first();
    }
}
