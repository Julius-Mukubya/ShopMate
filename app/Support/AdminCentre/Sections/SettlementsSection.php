<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\Settlement;
use App\Models\User;
use App\Services\SettlementService;
use App\Support\AdminCentre\Section;
use App\Support\MoneyPolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Each paid order's split, held until finance releases it. Nothing is
 * released automatically.
 *
 * @extends Section<Settlement>
 */
class SettlementsSection extends Section
{
    public function viewers(): array
    {
        return ['finance'];
    }

    public function title(): string
    {
        return 'Settlements';
    }

    public function description(): string
    {
        $days = MoneyPolicy::releaseAfterDays();

        return 'Each paid order’s split between supplier, broker and platform. Settlements stay held until finance releases them'
            .($days === null ? '; the waiting period after delivery has not been set.' : '; release is allowed '.$days.' days after delivery.');
    }

    public function empty(): string
    {
        return 'No settlements yet. One is created when an order’s payment is confirmed.';
    }

    protected function query(Request $request): Builder
    {
        return Settlement::query()->with('order:id,order_number,shop_name,status')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('order', 'Order'), self::col('shop', 'Shop'), self::col('gross', 'Paid', 'money'),
            self::col('supplier', 'Supplier share', 'money'), self::col('broker', 'Broker share', 'money'),
            self::col('platform', 'Platform share', 'money'), self::col('refunded', 'Refunded', 'money'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'order' => $record->order->order_number,
            'shop' => $record->order->shop_name ?? '—',
            'gross' => (float) $record->gross_amount,
            'supplier' => (float) $record->seller_net_amount,
            'broker' => (float) $record->broker_earning_amount,
            'platform' => (float) $record->platform_fee_amount,
            'refunded' => (float) $record->refunded_amount,
            'status' => $record->status,
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['held' => 'Held', 'released' => 'Released', 'refunded' => 'Refunded'])]];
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
            ['label' => 'Held', 'value' => (float) Settlement::query()->where('status', 'held')->sum('gross_amount'), 'kind' => 'money', 'tone' => 'warn'],
            ['label' => 'Released', 'value' => (float) Settlement::query()->where('status', 'released')->sum('gross_amount'), 'kind' => 'money'],
            ['label' => 'Platform share (all)', 'value' => (float) Settlement::query()->sum('platform_fee_amount'), 'kind' => 'money'],
            ['label' => 'Refunded', 'value' => (float) Settlement::query()->sum('refunded_amount'), 'kind' => 'money'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Settlement::query()->with(['order', 'decider:id,name'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $block = app(SettlementService::class)->releaseBlock($record);

        return [
            'title' => 'Settlement for '.$record->order->order_number,
            'status' => $record->status,
            'facts' => [
                ['Paid', (float) $record->gross_amount, 'money'],
                ['Supplier share', (float) $record->seller_net_amount, 'money'],
                ['Broker share', (float) $record->broker_earning_amount, 'money'],
                ['Platform share', (float) $record->platform_fee_amount, 'money'],
                ['Refunded', (float) $record->refunded_amount, 'money'],
                ['Decided by', $record->decider->name ?? '—', 'text'],
                ['Note', $record->note ?? '—', 'text'],
                ['Can it be released?', $block ?? 'Yes', 'text'],
            ],
            'links' => [['label' => 'Open the order', 'section' => 'orders', 'record' => (string) $record->order_id]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'finance') || $record->status !== 'held') {
            return [];
        }

        $block = app(SettlementService::class)->releaseBlock($record);

        return [self::action('release', 'Release', true, [], false, $block ?? 'Makes the supplier and broker shares available for payout. No money is sent from here.')];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'finance'), 403);

        if ($action === 'release') {
            app(SettlementService::class)->release($record, $actor, self::reason($input));

            return 'Settlement released.';
        }

        return parent::act($record, $action, $input, $actor);
    }
}
