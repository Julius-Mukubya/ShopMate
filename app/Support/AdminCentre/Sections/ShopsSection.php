<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\AdminAction;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\ShopService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** @extends Section<SellerProfile> */
class ShopsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Shops';
    }

    public function description(): string
    {
        return 'Every storefront. Pausing a shop hides it and its products; its history stays.';
    }

    public function empty(): string
    {
        return 'No shops yet.';
    }

    protected function query(Request $request): Builder
    {
        return SellerProfile::query()->with('user:id,name,suspended_at,closed_at')->latest('id');
    }

    public function columns(): array
    {
        return [self::col('name', 'Shop'), self::col('owner', 'Owner'), self::col('location', 'Location'),
            self::col('products', 'Products', 'count'), self::col('verified', 'Badge'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'name' => $record->business_name,
            'owner' => $record->user->name,
            'location' => trim(implode(', ', array_filter([$record->town, $record->district]))) ?: ($record->location ?? '—'),
            'products' => DB::table('products')->where('seller_id', $record->user_id)->whereNull('archived_at')->count(),
            'verified' => $record->is_verified ? 'Verified' : '—',
            'status' => $record->status,
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['open' => 'Open', 'paused' => 'Paused'])]];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('business_name', 'like', "%{$term}%");
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Shops', 'value' => SellerProfile::query()->count(), 'kind' => 'count'],
            ['label' => 'Open for selling', 'value' => SellerProfile::query()->open()->count(), 'kind' => 'count'],
            ['label' => 'Paused', 'value' => SellerProfile::query()->where('status', 'paused')->count(), 'kind' => 'count'],
            ['label' => 'With verified badge', 'value' => SellerProfile::query()->where('is_verified', true)->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return SellerProfile::query()->with('user')->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $owner = $record->user_id;

        return [
            'title' => $record->business_name,
            'subtitle' => 'Owned by '.$record->user->name,
            'status' => $record->status,
            'facts' => [
                ['Category', $record->category ?? '—', 'text'],
                ['Location', trim(implode(', ', array_filter([$record->town, $record->district]))) ?: ($record->location ?? '—'), 'text'],
                ['Products on sale', DB::table('products')->where('seller_id', $owner)->whereNull('archived_at')->where('status', 'approved')->count(), 'count'],
                ['Orders', DB::table('orders')->where('seller_id', $owner)->count(), 'count'],
                ['Paid sales', (float) DB::table('orders')->where('seller_id', $owner)->where('payment_status', 'successful')->sum('gross_amount'), 'money'],
                ['Brokers allowed', $record->is_accepting_brokers ? 'Yes' : 'No', 'text'],
                ['Phone', $record->phone ?? '—', 'text'],
                ['Email', $record->email ?? '—', 'text'],
                ['Delivery wording', $record->delivery_policy ?? '—', 'text'],
                ['Returns wording', $record->returns_policy ?? '—', 'text'],
                ['Pause reason', $record->status_reason ?? '—', 'text'],
            ],
            'links' => [['label' => 'Open the owner’s account', 'section' => 'users', 'record' => (string) $owner]],
            'timeline' => AdminAction::query()->with('actor:id,name')->where('subject_type', 'seller_profile')->where('subject_id', $record->id)->latest('id')->limit(20)->get()
                ->map(fn (AdminAction $a): array => ['at' => self::isoDate($a->created_at), 'text' => AdminAction::LABELS[$a->action] ?? $a->action, 'by' => $a->actor->name ?? 'Console', 'note' => $a->reason])->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations')) {
            return [];
        }

        return [
            $record->isPaused() ? self::action('reopen', 'Reopen shop') : self::action('pause', 'Pause shop', true, [], true),
            $record->is_verified ? self::action('unverify', 'Remove verified badge', true, [], true) : self::action('verify', 'Give verified badge'),
        ];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        $reason = self::reason($input);
        $shops = app(ShopService::class);

        return match ($action) {
            'pause' => tap('Shop paused.', fn () => $shops->pause($record, $actor, $reason)),
            'reopen' => tap('Shop reopened.', fn () => $shops->reopen($record, $actor, $reason)),
            'verify', 'unverify' => tap($action === 'verify' ? 'Badge given.' : 'Badge removed.', function () use ($record, $action, $actor, $reason): void {
                $record->update(['is_verified' => $action === 'verify']);
                AdminAction::record($actor, $action === 'verify' ? 'shop_verified' : 'shop_unverified', $record->user, ['shop' => $record->business_name], $record, $reason);
            }),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
