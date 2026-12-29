<?php

namespace App\Console\Commands;

use App\Enums\ProductStatus;
use App\Models\Campaign;
use App\Models\Product;
use Illuminate\Console\Command;

/**
 * Products and campaigns no longer wait for review. This puts live the ones that were already waiting when that
 * changed. Items that staff took down are left alone: they have a reviewer on record.
 */
class PublishWaitingProducts extends Command
{
    protected $signature = 'shopmate:publish-waiting-products {--dry-run : Only count what would go live}';

    protected $description = 'Put live the products and campaigns that were waiting for review before review was removed';

    public function handle(): int
    {
        $dry = (bool) $this->option('dry-run');
        $products = 0;
        $campaigns = 0;

        Product::query()->where('status', ProductStatus::PendingReview)->whereNull('reviewed_by')->whereNull('archived_at')
            ->each(function (Product $product) use ($dry, &$products): void {
                if ($product->missingRequirements() !== []) {
                    return;
                }

                if (! $dry) {
                    $product->update(['status' => ProductStatus::Approved, 'moderation_note' => null]);
                }

                $products++;
            });

        Campaign::query()->where('status', ProductStatus::PendingReview)->whereNull('reviewed_by')
            ->each(function (Campaign $campaign) use ($dry, &$campaigns): void {
                if (! $dry) {
                    $campaign->status = ProductStatus::Approved;
                    $campaign->save();
                }

                $campaigns++;
            });

        $this->info(($dry ? 'Would put live: ' : 'Put live: ')."{$products} product(s), {$campaigns} campaign(s).");

        return self::SUCCESS;
    }
}
