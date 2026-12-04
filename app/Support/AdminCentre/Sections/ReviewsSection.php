<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\ProductReview;
use App\Models\User;
use App\Services\ReviewService;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/** @extends Section<ProductReview> */
class ReviewsSection extends Section
{
    public function viewers(): array
    {
        return ['operations', 'support'];
    }

    public function title(): string
    {
        return 'Reviews and Ratings';
    }

    public function description(): string
    {
        return 'Product reviews. Verified means the reviewer received a paid order for the product.';
    }

    public function empty(): string
    {
        return 'No reviews yet.';
    }

    protected function query(Request $request): Builder
    {
        return ProductReview::query()->with(['product:id,name', 'user:id,name'])->latest('id');
    }

    public function columns(): array
    {
        return [self::col('product', 'Product'), self::col('author', 'By'), self::col('rating', 'Stars', 'count'),
            self::col('verified', 'Verified'), self::col('status', 'Status', 'status'), self::col('written', 'Written', 'date')];
    }

    protected function row(Model $record): array
    {
        return [
            'id' => (string) $record->id,
            'product' => $record->product->name,
            'author' => $record->user->name,
            'rating' => $record->rating,
            'verified' => $record->isVerified() ? 'Verified purchase' : '—',
            'status' => $record->status,
            'written' => self::isoDate($record->created_at),
        ];
    }

    public function filters(): array
    {
        return [
            ['id' => 'status', 'label' => 'Status', 'options' => self::options(['published' => 'Shown', 'hidden' => 'Hidden'])],
            ['id' => 'verified', 'label' => 'Verified', 'options' => self::options(['yes' => 'Verified', 'no' => 'Not verified'])],
        ];
    }

    protected function filter(Builder $query, array $chosen): void
    {
        if (isset($chosen['status'])) {
            $query->where('status', $chosen['status']);
        }

        match ($chosen['verified'] ?? null) {
            'yes' => $query->whereNotNull('order_id'),
            'no' => $query->whereNull('order_id'),
            default => null,
        };
    }

    protected function search(Builder $query, string $term): void
    {
        $query->where('comment', 'like', "%{$term}%");
    }

    public function summary(User $viewer): array
    {
        return [
            ['label' => 'Reviews', 'value' => ProductReview::query()->count(), 'kind' => 'count'],
            ['label' => 'Verified purchases', 'value' => ProductReview::query()->whereNotNull('order_id')->count(), 'kind' => 'count'],
            ['label' => 'Hidden', 'value' => ProductReview::query()->where('status', 'hidden')->count(), 'kind' => 'count'],
            ['label' => 'Average stars shown', 'value' => round((float) ProductReview::query()->where('status', 'published')->avg('rating'), 1), 'kind' => 'text'],
        ];
    }

    public function find(string $id): ?Model
    {
        return ProductReview::query()->with(['product', 'user'])->find((int) $id);
    }

    public function detail(Model $record, User $viewer): array
    {
        return [
            'title' => $record->rating.' stars for '.$record->product->name,
            'subtitle' => 'By '.$record->user->name,
            'status' => $record->status,
            'facts' => [
                ['Review', $record->comment ?? '—', 'text'],
                ['Verified purchase', $record->isVerified() ? 'Yes' : 'No', 'text'],
                ['Moderator note', $record->moderation_note ?? '—', 'text'],
            ],
            'links' => [['label' => 'Open the product', 'section' => 'products', 'record' => (string) $record->product_id]],
        ];
    }

    public function actions(Model $record, User $viewer): array
    {
        if (! self::isRole($viewer, 'operations', 'support')) {
            return [];
        }

        return [$record->status === 'hidden' ? self::action('restore', 'Show again') : self::action('hide', 'Hide', true, [], true)];
    }

    public function act(Model $record, string $action, array $input, User $actor): string
    {
        abort_unless(self::isRole($actor, 'operations', 'support'), 403);
        $service = app(ReviewService::class);

        return match ($action) {
            'hide' => tap('Review hidden.', fn () => $service->hide($record, $actor, self::reason($input))),
            'restore' => tap('Review shown again.', fn () => $service->restore($record, $actor, self::reason($input))),
            default => parent::act($record, $action, $input, $actor),
        };
    }
}
