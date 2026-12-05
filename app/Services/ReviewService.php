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
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Product reviews. A review is "verified" when it is tied to a delivered,
 * paid order the reviewer placed for that product. One review per person
 * per product: a second one updates the first.
 */
class ReviewService
{
    public function submit(User $user, Product $product, int $rating, ?string $comment): ProductReview
    {
        $existing = ProductReview::query()->where('user_id', $user->id)->where('product_id', $product->id)->latest('id')->first();

        if ($existing?->status === 'hidden') {
            throw ValidationException::withMessages(['rating' => 'Your review of this product was hidden by our moderators and can’t be changed.']);
        }

        $review = $existing ?? new ProductReview(['user_id' => $user->id, 'product_id' => $product->id, 'status' => 'published']);
        $review->fill([
            'rating' => $rating,
            'comment' => $comment,
            'order_id' => $this->eligibleOrder($user, $product)?->id,
        ])->save();

        return $review;
    }

    /** The delivered, paid order that makes this person's review verified, if any. */
    public function eligibleOrder(User $user, Product $product): ?Order
    {
        return Order::query()
            ->where('buyer_id', $user->id)
            ->where('product_id', $product->id)
            ->where('payment_status', PaymentStatus::Successful)
            ->where('status', OrderStatus::Delivered)
            ->latest('id')
            ->first();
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
    }
}
