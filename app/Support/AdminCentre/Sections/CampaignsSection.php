<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\ProductStatus;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\User;
use App\Services\CatalogModerationService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<Campaign> */
class CampaignsSection extends Section
{
    public function viewers(): array
    {
        return ['operations'];
    }

    public function title(): string
    {
        return 'Campaigns and Promotions';
    }

    public function description(): string
    {
        return 'Supplier promotions. Each one is reviewed before it runs.';
    }

    public function empty(): string
    {
        return 'No campaigns yet. Suppliers create them from their dashboard.';
    }

    protected function query(Request $request): Builder
    {
        return Campaign::query()->with('seller:id,name')->withCount('products')
            ->orderByRaw("case status when 'pending_review' then 0 else 1 end")->latest('id');
    }

    public function columns(): array
    {
        return [self::col('title', 'Campaign'), self::col('supplier', 'Supplier'), self::col('occasion', 'Occasion'),
            self::col('products', 'Products', 'count'), self::col('starts', 'Starts', 'date'), self::col('ends', 'Ends', 'date'), self::col('status', 'Status', 'status')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'title' => $record->title,
            'supplier' => $record->seller->name,
            'occasion' => $record->occasionLabel(),
            'products' => (int) $record->getAttribute('products_count'),
            'starts' => self::isoDate($record->starts_on),
            'ends' => self::isoDate($record->ends_on),
            'status' => $record->isRunning() ? 'running' : $record->status->value,
        ];
    }

    public function filters(): array
    {
        return [['id' => 'status', 'label' => 'Status', 'options' => self::options(['pending_review' => 'Waiting for review', 'approved' => 'Approved', 'rejected' => 'Rejected'])]];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('title', 'like', "%{$term}%");
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Waiting for review', 'value' => Campaign::query()->where('status', ProductStatus::PendingReview)->count(), 'kind' => 'count', 'tone' => 'warn'],
            ['label' => 'Running now', 'value' => Campaign::query()->running()->count(), 'kind' => 'count'],
            ['label' => 'Starting later', 'value' => Campaign::query()->where('status', ProductStatus::Approved)->whereDate('starts_on', '>', now()->toDateString())->count(), 'kind' => 'count'],
            ['label' => 'Ended', 'value' => Campaign::query()->where('status', ProductStatus::Approved)->whereDate('ends_on', '<', now()->toDateString())->count(), 'kind' => 'count'],
            ['label' => 'Rejected', 'value' => Campaign::query()->where('status', ProductStatus::Rejected)->count(), 'kind' => 'count'],
        ];
    }

    public function find(string $id): ?Model
    {
        return Campaign::query()->with(['seller', 'products'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->title,
            'subtitle' => $record->occasionLabel().' · '.$record->seller->name,
            'status' => $record->status->value,
            'facts' => [
                ['Description', $record->description ?? '—', 'text'],
                ['Runs', $record->starts_on->toDateString().' to '.$record->ends_on->toDateString(), 'text'],
                ['Review note', $record->moderation_note ?? '—', 'text'],
            ],
            'tables' => [[
                'title' => 'Products',
                'columns' => [self::col('name', 'Product'), self::col('price', 'Price', 'money')],
                'rows' => $record->products->map(fn (Product $p): array => ['id' => (string) $p->id, 'name' => $p->name, 'price' => (float) $p->price, 'section' => 'products'])->values()->all(),
            ]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations')) {
            return [];
        }

        // A campaign runs once the shop saves it. Staff can stop one, and decide on one the shop sends back afterwards.
        if ($record->status === ProductStatus::Approved) {
            return [self::action('reject', 'Stop campaign', true, [], true, 'The campaign leaves the shop at once.')];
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
            'approve' => tap('Campaign approved.', fn () => $service->reviewCampaign($record, $actor, ProductStatus::Approved, null)),
            'reject' => tap('Campaign stopped.', fn () => $service->reviewCampaign($record, $actor, ProductStatus::Rejected, self::reason($input))),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
