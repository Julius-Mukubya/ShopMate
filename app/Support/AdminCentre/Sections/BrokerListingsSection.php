<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\BrokerListingStatus;
use App\Models\BrokerListing;
use App\Models\Product;
use App\Models\User;
use App\Services\BrokerListingService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Which brokers sell which product, on what terms, and how full each product
 * is. A product above its limit is listed first: nobody is removed, so staff
 * review it. Counts come from the database, never from stored copies.
 *
 * @extends Section<Product>
 */
class BrokerListingsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Broker Listings';
    }

    public function description(): string
    {
        return 'Products sold through brokers: earning terms, broker places, and products over their limit.';
    }

    public function empty(): string
    {
        return 'No product has a broker listing yet.';
    }

    /** @return list<string> */
    private function holding(): array
    {
        return array_map(fn (BrokerListingStatus $status): string => $status->value, BrokerListingStatus::holdingPosition());
    }

    protected function query(Request $request): Builder
    {
        return Product::query()
            ->with('seller:id,name')
            ->whereHas('brokerListings')
            ->withCount(['brokerListings as positions' => fn ($listings) => $listings->whereIn('status', $this->holding())])
            ->orderByDesc('positions')
            ->orderByDesc('id');
    }

    public function columns(): array
    {
        return [self::col('name', 'Product'), self::col('owner', 'Supplier'), self::col('terms', 'Broker earns'),
            self::col('brokers', 'Brokers', 'count'), self::col('limit', 'Limit', 'count'), self::col('status', 'Level', 'status')];
    }

    protected function row(Model $record): array
    {
        $limit = app(BrokerListingService::class)->limitFor($record);
        $used = (int) $record->getAttribute('positions');

        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'owner' => $record->seller->name,
            'terms' => $record->broker_earning_model === 'commission'
                ? 'Commission '.($record->broker_earning_percent ?? '—').'%'
                : 'Markup'.($record->broker_earning_percent === null ? '' : ' up to '.$record->broker_earning_percent.'%'),
            'brokers' => $used,
            'limit' => $limit,
            'status' => $used > $limit ? 'over_limit' : ($used === $limit ? 'full' : 'ok'),
        ];
    }

    public function filters(): array
    {
        return [['id' => 'level', 'label' => 'Level', 'options' => self::options(['over' => 'Over the limit', 'full' => 'Full', 'commission' => 'Commission products', 'approval' => 'Needs supplier approval'])]];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('name', 'like', "%{$term}%");
    }

    protected function filter(Builder $query, array $chosen): void
    {
        $service = app(BrokerListingService::class);
        $holding = $this->holding();

        match ($chosen['level'] ?? null) {
            'commission' => $query->where('broker_earning_model', 'commission'),
            'approval' => $query->where('broker_requires_approval', true),
            // The limit is a setting plus the product's own choice, so it is compared per product.
            'over', 'full' => $query->whereIn('id', Product::query()->whereHas('brokerListings')
                ->withCount(['brokerListings as positions' => fn ($listings) => $listings->whereIn('status', $holding)])
                ->get(['id', 'max_brokers'])
                ->filter(fn (Product $product): bool => $chosen['level'] === 'over'
                    ? (int) $product->getAttribute('positions') > $service->limitFor($product)
                    : (int) $product->getAttribute('positions') === $service->limitFor($product))
                ->modelKeys()),
            default => null,
        };
    }

    public function summary(User $viewer): array
    {
        $service = app(BrokerListingService::class);
        $holding = $this->holding();
        $products = Product::query()->whereHas('brokerListings')
            ->withCount(['brokerListings as positions' => fn ($listings) => $listings->whereIn('status', $holding)])
            ->get(['id', 'max_brokers']);

        return [
            ['label' => 'Products with brokers', 'value' => $products->count(), 'kind' => 'count'],
            ['label' => 'Broker places in use', 'value' => (int) $products->sum('positions'), 'kind' => 'count'],
            ['label' => 'Products over their limit', 'value' => $products->filter(fn (Product $p): bool => (int) $p->getAttribute('positions') > $service->limitFor($p))->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Waiting for a supplier', 'value' => BrokerListing::query()->where('status', BrokerListingStatus::AwaitingApproval)->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Product::query()->with('seller')->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        $service = app(BrokerListingService::class);
        $capacity = $service->capacity($record);

        return [
            'title' => $record->name,
            'subtitle' => 'Supplier: '.$record->seller->name,
            'facts' => [
                ['Earning model', $record->broker_earning_model, 'text'],
                ['Percentage', $record->broker_earning_percent === null ? 'Not set' : $record->broker_earning_percent.'%', 'text'],
                ['Broker places', "{$capacity['used']} of {$capacity['limit']}", 'text'],
                ['Supplier approves each broker', $record->broker_requires_approval ? 'Yes' : 'No', 'text'],
            ],
            'tables' => [[
                'title' => 'Brokers on this product',
                'columns' => [self::col('broker', 'Broker'), self::col('status', 'Status', 'status'), self::col('model', 'Earns'), self::col('price', 'Selling price', 'money')],
                'rows' => BrokerListing::query()->with(['broker:id,name', 'broker.brokerProfile'])->where('product_id', $record->id)->orderBy('id')->limit(100)->get()
                    ->map(fn (BrokerListing $listing): array => [
                        'id' => (string) $listing->id,
                        'broker' => $listing->broker->brokerProfile->display_name ?? $listing->broker->name,
                        'status' => $listing->status->value,
                        'model' => $listing->earning_model === 'commission' ? "Commission {$listing->commission_percent}%" : "Markup {$listing->markup_percent}%",
                        'price' => (float) $listing->listing_price,
                    ])->all(),
            ]],
        ];
    }
}
