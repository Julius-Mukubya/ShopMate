<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\AdminAction;
use App\Models\ModerationAction;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductReview;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Product reviews. Only a person with a delivered order of the product (paid online, or
 * cash on delivery) can review it, so every new review is tied to that order.
 * One review per person per product: a second one updates the first.
 */
class ReviewService
{
    public const SORTS = ['newest' => 'Newest first', 'highest' => 'Highest rated', 'lowest' => 'Lowest rated'];

    public const PER_PAGE = 8;

    /**
     * Saves the person's review of a product. Only someone with a delivered order of it can review it,
     * and a second review updates the first. A review hidden by moderators stays hidden.
     */
    public function submit(User $user, Product $product, int $rating, ?string $comment): ProductReview
    {
        $order = $this->eligibleOrder($user, $product);

        if ($order === null) {
            throw ValidationException::withMessages(['rating' => 'You can review a product after an order of it has been delivered to you.']);
        }

        $comment = $comment !== null && trim($comment) !== '' ? trim($comment) : null;

        [$review, $created] = DB::transaction(function () use ($user, $product, $rating, $comment, $order): array {
            $existing = ProductReview::query()->where('user_id', $user->id)->where('product_id', $product->id)->lockForUpdate()->latest('id')->first();

            if ($existing?->status === 'hidden') {
                throw ValidationException::withMessages(['rating' => 'Your review of this product was hidden by our moderators and can’t be changed.']);
            }

            $review = $existing ?? new ProductReview(['user_id' => $user->id, 'product_id' => $product->id, 'status' => 'published']);
            $review->fill(['rating' => $rating, 'comment' => $comment, 'order_id' => $order->id])->save();

            return [$review, $existing === null];
        });

        if ($created) {
            $product->seller?->notify(new AppNotice('reviews', "New {$rating}-star review of {$product->name}", $comment !== null ? mb_substr($comment, 0, 140) : 'A customer rated your product.', '/seller/dashboard?view=reviews'));
        }

        return $review;
    }

    /** A delivered order of this product by this person that was paid for online or on delivery. */
    public function eligibleOrder(User $user, Product $product): ?Order
    {
        return Order::query()
            ->where('buyer_id', $user->id)
            ->where('product_id', $product->id)
            ->where('status', OrderStatus::Delivered)
            ->where(fn ($q) => $q->where('payment_status', PaymentStatus::Successful)->orWhere('payment_method', Order::PAY_ON_DELIVERY))
            ->latest('id')
            ->first();
    }

    /**
     * The numbers shown for a product, from published reviews only.
     *
     * @return array{count: int, average: float|null, distribution: array<int, int>}
     */
    public function summary(Product $product): array
    {
        $rows = ProductReview::query()->where('product_id', $product->id)->where('status', 'published')
            ->selectRaw('rating, COUNT(*) as total')->groupBy('rating')->pluck('total', 'rating');
        $distribution = [];
        $sum = 0;
        $count = 0;

        foreach ([5, 4, 3, 2, 1] as $stars) {
            $distribution[$stars] = (int) ($rows[$stars] ?? 0);
            $count += $distribution[$stars];
            $sum += $stars * $distribution[$stars];
        }

        return ['count' => $count, 'average' => $count === 0 ? null : round($sum / $count, 1), 'distribution' => $distribution];
    }

    /** A page of published reviews, sorted and optionally limited to one star rating. */
    /** @return LengthAwarePaginator<int, ProductReview> */
    public function page(Product $product, string $sort, ?int $stars, int $page): LengthAwarePaginator
    {
        $query = ProductReview::query()->with('user:id,name')->where('product_id', $product->id)->where('status', 'published')
            ->when($stars !== null && $stars >= 1 && $stars <= 5, fn ($q) => $q->where('rating', $stars));

        match ($sort) {
            'highest' => $query->orderByDesc('rating')->orderByDesc('id'),
            'lowest' => $query->orderBy('rating')->orderByDesc('id'),
            default => $query->orderByDesc('id'),
        };

        return $query->paginate(self::PER_PAGE, ['*'], 'reviews_page', max(1, $page));
    }

    public function hide(ProductReview $review, User $actor, string $reason, ?int $reportId = null): void
    {
        $this->moderate($review, $actor, 'hidden', 'review_hidden', $reason, $reportId);
    }

    public function restore(ProductReview $review, User $actor, string $reason): void
    {
        $this->moderate($review, $actor, 'published', 'review_restored', $reason, null);
    }

    /** Ties existing reviews to a delivered order where one exists. Never marks from unpaid or cancelled orders. */
    public function backfillVerification(): int
    {
        $matched = 0;

        ProductReview::query()->whereNull('order_id')->orderBy('id')->chunkById(200, function ($reviews) use (&$matched): void {
            foreach ($reviews as $review) {
                $order = $this->eligibleOrder($review->user, $review->product);

                if ($order !== null) {
                    $review->update(['order_id' => $order->id]);
                    $matched++;
                }
            }
        });

        return $matched;
    }

    private function moderate(ProductReview $review, User $actor, string $to, string $action, string $reason, ?int $reportId): void
    {
        if ($review->status === $to) {
            throw ValidationException::withMessages(['review' => $to === 'hidden' ? 'This review is already hidden.' : 'This review is already shown.']);
        }

        DB::transaction(function () use ($review, $actor, $to, $action, $reason, $reportId): void {
            $review->update(['status' => $to, 'moderation_note' => $reason]);
            ModerationAction::query()->create([
                'actor_id' => $actor->id, 'subject_type' => 'review', 'subject_id' => $review->id,
                'action' => $to === 'hidden' ? 'hide' : 'restore', 'reason' => $reason, 'content_report_id' => $reportId,
            ]);
            AdminAction::record($actor, $action, $review->user, ['product' => $review->product_id], $review, $reason);
        });

        $review->user?->notify(new AppNotice('reviews', $to === 'hidden' ? 'Your review was hidden' : 'Your review is showing again', $to === 'hidden' ? 'Our team hid your review of “'.($review->product->name ?? 'a product').'”. '.$reason : 'Our team restored your review of “'.($review->product->name ?? 'a product').'”.', '/product/'.$review->product_id));
    }
}
