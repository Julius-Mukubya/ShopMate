<?php

namespace App\Services;

use App\Enums\ProductStatus;
use App\Models\AdminAction;
use App\Models\Campaign;
use App\Models\Product;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Approving or rejecting products and campaigns, once, with a record of who and why. */
class CatalogModerationService
{
    public function reviewProduct(Product $product, User $reviewer, ProductStatus $status, ?string $note): void
    {
        DB::transaction(function () use ($product, $reviewer, $status, $note): void {
            $pending = Product::query()->whereKey($product->getKey())->lockForUpdate()->firstOrFail();

            if ($pending->status !== ProductStatus::PendingReview) {
                throw ValidationException::withMessages(['product' => 'This product has already been reviewed.']);
            }

            if ($status === ProductStatus::Approved && $pending->missingRequirements() !== []) {
                throw ValidationException::withMessages(['product' => 'This product cannot be approved yet. It needs '.implode(' and ', $pending->missingRequirements()).'.']);
            }

            $pending->status = $status;
            // A product sent to be made public from a request joins the catalogue only if review approves it.
            if ($pending->visibility === 'public_requested') {
                $pending->visibility = $status === ProductStatus::Approved ? 'public' : 'request_only';
            }
            $pending->moderation_note = $note;
            $pending->reviewed_by = $reviewer->id;
            $pending->reviewed_at = now();
            $pending->save();

            AdminAction::record($reviewer, $status === ProductStatus::Approved ? 'product_approved' : 'product_rejected', $pending->seller, ['product' => $pending->name], $pending, $note);
        });

        $product->refresh();
        $product->seller->notify(new AppNotice(
            'moderation',
            $status === ProductStatus::Approved ? "“{$product->name}” is live" : "“{$product->name}” was not approved",
            $status === ProductStatus::Approved ? 'Shoppers can now find and buy it.' : (string) $note,
            '/seller/products',
        ));
    }

    public function reviewCampaign(Campaign $campaign, User $reviewer, ProductStatus $status, ?string $note): void
    {
        DB::transaction(function () use ($campaign, $reviewer, $status, $note): void {
            $pending = Campaign::query()->whereKey($campaign->getKey())->lockForUpdate()->firstOrFail();

            if ($pending->status !== ProductStatus::PendingReview) {
                throw ValidationException::withMessages(['campaign' => 'This campaign has already been reviewed.']);
            }

            $pending->status = $status;
            $pending->moderation_note = $note;
            $pending->reviewed_by = $reviewer->id;
            $pending->reviewed_at = now();
            $pending->save();

            AdminAction::record($reviewer, $status === ProductStatus::Approved ? 'campaign_approved' : 'campaign_rejected', $pending->seller, ['campaign' => $pending->title], $pending, $note);
        });
    }
}
