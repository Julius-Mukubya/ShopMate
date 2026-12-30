<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\AdminAction;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\User;
use App\Support\AdminCentre\Section;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** @extends Section<Coupon> */
class CouponsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'finance'];
    }

    public function title(): string
    {
        return 'Coupons & Promo Codes';
    }

    private const ZONE = 'Africa/Kampala';

    public function description(): string
    {
        return 'Discount codes: a percentage or a fixed amount off, with optional limits and dates. Turn a code off at any time; past uses are kept.';
    }

    public function empty(): string
    {
        return 'No coupons created yet.';
    }

    protected function query(Request $request): Builder
    {
        return Coupon::query()->latest('id');
    }

    public function columns(): array
    {
        return [
            self::col('code', 'Code'),
            self::col('type', 'Type'),
            self::col('value', 'Discount'),
            self::col('uses', 'Used'),
            self::col('expires', 'Expires', 'date'),
            self::col('status', 'Status', 'status'),
        ];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'code' => $record->code,
            'type' => $record->type === 'percentage' ? 'Percentage' : 'Fixed amount',
            'value' => $this->worth($record),
            'uses' => $record->max_uses === null ? (string) $record->uses_count : "{$record->uses_count} of {$record->max_uses}",
            'expires' => $record->expires_at !== null ? self::isoDate($record->expires_at) : 'Never',
            'status' => $this->state($record),
        ];
    }

    private function worth(Coupon $coupon): string
    {
        return $coupon->type === 'percentage' ? "{$coupon->value}% off" : 'UGX '.number_format($coupon->value).' off';
    }

    /** What a person would call this code today. */
    private function state(Coupon $coupon): string
    {
        return match (true) {
            ! $coupon->is_active => 'inactive',
            $coupon->expires_at !== null && $coupon->expires_at->isPast() => 'expired',
            $coupon->max_uses !== null && $coupon->uses_count >= $coupon->max_uses => 'used up',
            $coupon->starts_at !== null && $coupon->starts_at->isFuture() => 'scheduled',
            default => 'active',
        };
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['on' => 'Turned on', 'off' => 'Turned off'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('is_active', $chosen['status'] === 'on');
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('code', 'like', "%{$term}%");
    }

    public function find(string $id): ?Model
    {
        return Coupon::query()->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $given = DB::table('coupon_redemptions')->where('coupon_id', $record->id);

        return [
            'title' => $record->code,
            'subtitle' => $this->worth($record),
            'status' => $this->state($record),
            'facts' => [
                ['Discount', $this->worth($record), 'text'],
                ['Smallest order', $record->min_order_amount === null ? 'No minimum' : (float) $record->min_order_amount, $record->min_order_amount === null ? 'text' : 'money'],
                ['Used', $record->max_uses === null ? (string) $record->uses_count : "{$record->uses_count} of {$record->max_uses}", 'text'],
                ['Starts', $record->starts_at === null ? 'Right away' : self::isoDate($record->starts_at), $record->starts_at === null ? 'text' : 'datetime'],
                ['Ends', $record->expires_at === null ? 'It does not end' : self::isoDate($record->expires_at), $record->expires_at === null ? 'text' : 'datetime'],
                ['Turned on', $record->is_active ? 'Yes' : 'No', 'text'],
                ['Discount given so far', (float) (clone $given)->sum('discount_amount'), 'money'],
            ],
            'warnings' => ['Aire carries the discount out of its own commission, so on each order it can be no more than that order’s commission. Each shopper can use a code once.'],
            'tables' => [[
                'title' => 'Latest uses',
                'columns' => [self::col('order', 'Order'), self::col('who', 'Customer'), self::col('amount', 'Discount', 'money'), self::col('at', 'When', 'datetime')],
                'rows' => $record->redemptions()->with(['user:id,name'])->latest('id')->limit(25)->get()->map(function ($use): array {
                    $order = Order::query()->find($use->order_id, ['id', 'order_number']);

                    return [
                        'id' => (string) $use->id,
                        'order' => $order->order_number ?? '—',
                        'who' => $use->user->name ?? '—',
                        'amount' => (float) $use->discount_amount,
                        'at' => self::isoDate($use->created_at),
                        'link' => $order === null ? null : ['section' => 'orders', 'record' => (string) $order->id],
                    ];
                })->all(),
            ]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! $this->canView($viewer)) {
            return [];
        }

        return [
            self::action('edit', 'Edit', true, [...$this->discountFields($record), ...$this->limitFields($record)], false, 'The code itself can’t change, because people may already have it. Create a new code instead.'),
            $record->is_active
                ? self::action('turn_off', 'Turn off', true, [], true, 'The code stops working at once. Its history is kept and you can turn it on again.')
                : self::action('turn_on', 'Turn on', true),
        ];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless($this->canView($actor), 403);

        $reason = self::reason($input);

        if ($action === 'turn_off' || $action === 'turn_on') {
            $record->forceFill(['is_active' => $action === 'turn_on'])->save();
            AdminAction::record($actor, $action === 'turn_on' ? 'coupon_turned_on' : 'coupon_turned_off', null, ['code' => $record->code], $record, $reason);

            return $action === 'turn_on' ? 'Code turned on.' : 'Code turned off.';
        }

        if ($action !== 'edit') {
            return parent::act($record, $action, $input, $actor);
        }

        $values = $this->values($input);
        $from = $record->only(['type', 'value', 'min_order_amount', 'max_uses', 'starts_at', 'expires_at']);
        $record->forceFill($values)->save();
        AdminAction::record($actor, 'coupon_changed', null, ['code' => $record->code, 'from' => $from, 'to' => $values], $record, $reason);

        return 'Code updated.';
    }

    public function creator(User $viewer): ?array
    {
        if (! $this->canView($viewer)) {
            return null;
        }

        return ['label' => 'New coupon', 'fields' => [
            self::field('code', 'Code shoppers type, like WELCOME10 (letters, numbers, - and _)'),
            ...$this->discountFields(null),
            ...$this->limitFields(null),
            self::field('why', 'Why (kept in the record)', 'textarea'),
        ]];
    }

    public function create(array $input, User $actor): string
    {
        abort_unless($this->canView($actor), 403);

        $code = strtoupper(trim((string) ($input['code'] ?? '')));

        if (preg_match('/^[A-Z0-9_-]{3,40}$/', $code) !== 1) {
            throw ValidationException::withMessages(['code' => 'Use 3 to 40 letters, numbers, - or _.']);
        }

        if (Coupon::query()->whereRaw('upper(code) = ?', [$code])->exists()) {
            throw ValidationException::withMessages(['code' => 'This code already exists.']);
        }

        $values = $this->values($input);
        $reason = self::reason(['reason' => $input['why'] ?? '']);

        $coupon = DB::transaction(function () use ($code, $values, $actor, $reason): Coupon {
            $coupon = Coupon::query()->create(['code' => $code, 'is_active' => true, ...$values]);
            AdminAction::record($actor, 'coupon_created', null, ['code' => $code, ...$values], $coupon, $reason);

            return $coupon;
        });

        return "Coupon {$coupon->code} created.";
    }

    /** @return list<array<string, mixed>> */
    private function discountFields(?Coupon $coupon): array
    {
        return [
            self::field('type', 'Kind of discount', 'select', self::options(['percentage' => 'Percentage off', 'fixed' => 'Fixed amount off (UGX)']), true, $coupon?->type),
            self::field('value', 'How much: a percentage from 1 to 100, or an amount in UGX', 'number', null, true, $coupon === null ? null : (string) $coupon->value),
        ];
    }

    /** @return list<array<string, mixed>> */
    private function limitFields(?Coupon $coupon): array
    {
        $local = fn (?CarbonImmutable $when): ?string => $when?->setTimezone(self::ZONE)->format('Y-m-d\TH:i');

        return [
            self::field('min_order_amount', 'Smallest order, UGX (optional)', 'number', null, false, $coupon?->min_order_amount === null ? null : (string) $coupon->min_order_amount),
            self::field('max_uses', 'Most times it can be used in all (optional)', 'number', null, false, $coupon?->max_uses === null ? null : (string) $coupon->max_uses),
            self::field('starts_at', 'Starts (optional, Kampala time; right away if empty)', 'datetime-local', null, false, $local($coupon?->starts_at?->toImmutable())),
            self::field('expires_at', 'Ends (optional, Kampala time)', 'datetime-local', null, false, $local($coupon?->expires_at?->toImmutable())),
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function values(array $input): array
    {
        $text = fn (string $key): string => trim((string) ($input[$key] ?? ''));
        $whole = function (string $key, int $min) use ($text): ?int {
            if ($text($key) === '') {
                return null;
            }

            if (! ctype_digit($text($key)) || (int) $text($key) < $min || (int) $text($key) > 2_000_000_000) {
                throw ValidationException::withMessages([$key => 'Enter a whole number'.($min > 0 ? " of at least {$min}." : '.')]);
            }

            return (int) $text($key);
        };
        $time = function (string $key) use ($text): ?CarbonImmutable {
            if ($text($key) === '') {
                return null;
            }

            try {
                return CarbonImmutable::parse($text($key), self::ZONE)->setTimezone((string) config('app.timezone'));
            } catch (\Throwable) {
                throw ValidationException::withMessages([$key => 'Enter a valid date and time.']);
            }
        };

        $type = $text('type');

        if (! in_array($type, ['percentage', 'fixed'], true)) {
            throw ValidationException::withMessages(['type' => 'Choose the kind of discount.']);
        }

        $value = $whole('value', 1);

        if ($value === null) {
            throw ValidationException::withMessages(['value' => 'This is needed.']);
        }

        if ($type === 'percentage' && $value > 100) {
            throw ValidationException::withMessages(['value' => 'A percentage can’t be more than 100.']);
        }

        $starts = $time('starts_at');
        $ends = $time('expires_at');

        if ($starts !== null && $ends !== null && $ends->lessThanOrEqualTo($starts)) {
            throw ValidationException::withMessages(['expires_at' => 'It must end after it starts.']);
        }

        return [
            'type' => $type,
            'value' => $value,
            'min_order_amount' => $whole('min_order_amount', 0),
            'max_uses' => $whole('max_uses', 1),
            'starts_at' => $starts,
            'expires_at' => $ends,
        ];
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Total coupons', 'value' => Coupon::query()->count(), 'kind' => 'count'],
            ['label' => 'Turned on', 'value' => Coupon::query()->where('is_active', true)->count(), 'kind' => 'count'],
            ['label' => 'Times used', 'value' => (int) Coupon::query()->sum('uses_count'), 'kind' => 'count'],
        ];
    }
}
