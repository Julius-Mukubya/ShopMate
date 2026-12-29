<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\ProductModerationEvent;
use App\Models\User;
use App\Services\CatalogModerationService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** @extends Section<Product> */
class ProductsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Products';
    }

    public function description(): string
    {
        return 'Every product, who owns it, and its review.';
    }

    public function empty(): string
    {
        return 'No products match.';
    }

    protected function query(Request $request): Builder
    {
        return Product::query()->with('seller:id,name')->orderByRaw("case status when 'pending_review' then 0 else 1 end")->latest('id');
    }

    public function columns(): array
    {
        return [self::col('name', 'Product'), self::col('owner', 'Supplier'), self::col('category', 'Category'),
            self::col('price', 'Price', 'money'), self::col('stock', 'Stock', 'count'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'name' => $record->name,
            'owner' => $record->seller->name,
            'category' => (string) (config("catalog.categories.{$record->category}.name") ?? $record->category ?? '—'),
            'price' => (float) $record->price,
            'stock' => $record->stock_quantity,
            'status' => $record->archived_at !== null ? 'archived' : $record->status->value,
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['incomplete' => 'Incomplete', 'pending_review' => 'Waiting for review', 'approved' => 'Approved', 'rejected' => 'Rejected', 'archived' => 'Archived'])]];
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('name', 'like', "%{$term}%");
    }

    protected function filter(Builder $query, array $chosen): void
    {
        match ($chosen['status'] ?? null) {
            null => null,
            'archived' => $query->whereNotNull('archived_at'),
            default => $query->whereNull('archived_at')->where('status', $chosen['status']),
        };
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Waiting for review', 'value' => Product::query()->whereNull('archived_at')->where('status', ProductStatus::PendingReview)->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'On sale', 'value' => Product::query()->published()->count(), 'kind' => 'count'],
            ['label' => 'Rejected', 'value' => Product::query()->whereNull('archived_at')->where('status', ProductStatus::Rejected)->count(), 'kind' => 'count'],
            ['label' => 'Archived', 'value' => Product::query()->whereNotNull('archived_at')->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Product::query()->with(['seller', 'images'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->name,
            'subtitle' => 'Sold by '.$record->seller->name,
            'status' => $record->archived_at !== null ? 'archived' : $record->status->value,
            'image' => $record->images->first()?->thumbnailUrl(),
            'facts' => [
                ['Price', (float) $record->price, 'money'],
                ['Stock', $record->stock_quantity ?? 'Not tracked', 'text'],
                ['Category', (string) (config("catalog.categories.{$record->category}.name") ?? $record->category ?? '—'), 'text'],
                ['Orders', DB::table('orders')->where('product_id', $record->id)->count(), 'count'],
                ['Broker listings', DB::table('broker_listings')->where('product_id', $record->id)->count(), 'count'],
                ['Description', $record->description, 'text'],
                ['Review note', $record->moderation_note ?? '—', 'text'],
            ],
            'links' => $record->isPublished() ? [['label' => 'Open in the shop', 'href' => '/products/'.$record->slug]] : [],
            'timeline' => ProductModerationEvent::query()->with('actor:id,name')->where('product_id', $record->id)->orderBy('id')->get()
                ->map(fn (ProductModerationEvent $e): array => ['at' => self::isoDate($e->created_at), 'text' => 'Review status changed', 'by' => $e->actor->name ?? 'System', 'from' => $e->from_status, 'to' => $e->to_status, 'note' => $e->note])->all(),
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations') || $record->archived_at !== null) {
            return [];
        }

        // Products go live when the shop saves them. Staff take one down, with a reason the shop is shown, and decide
        // on one the shop sends back afterwards.
        if ($record->status === ProductStatus::Approved) {
            return [self::action('reject', 'Take down', true, [], true, 'The product leaves the shop at once and the shop is told why.')];
        }

        return $record->status === ProductStatus::PendingReview
            ? [self::action('approve', 'Approve', false), self::action('reject', 'Reject', true, [], true)]
            : [];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations'), 403);
        $service = app(CatalogModerationService::class);

        return match ($action) {
            'approve' => tap('Product approved.', fn () => $service->reviewProduct($record, $actor, ProductStatus::Approved, null)),
            'reject' => tap('Product taken down.', fn () => $service->reviewProduct($record, $actor, ProductStatus::Rejected, self::reason($input))),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
