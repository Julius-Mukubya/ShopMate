<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Models\Campaign;
use App\Models\ContentReport;
use App\Models\Dispute;
use App\Models\Payout;
use App\Models\Product;
use App\Models\Refund;
use App\Models\ReturnRequest;
use App\Models\Settlement;
use App\Models\SupplierApplication;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\AdminCentre\Registry;

/** Everything waiting for a staff decision, counted from the records. */
class ApprovalsSection extends QueueSection
{
    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Approvals Queue';
    }

    public function description(): string
    {
        return 'Everything waiting for a decision. Open a line to decide it on its own page.';
    }

    public function empty(): string
    {
        return 'Nothing is waiting for you.';
    }

    /** @return list<array{section: string, label: string, count: int, note?: string}> */
    public static function waiting(): array
    {
        $applications = SupplierApplication::query()->where('status', SupplierApplicationStatus::Submitted);

        return [
            ['section' => 'verification', 'label' => 'Supplier applications', 'count' => (clone $applications)->where('kind', 'supplier')->count()],
            ['section' => 'verification', 'label' => 'Broker applications', 'count' => (clone $applications)->where('kind', 'broker')->count()],
            ['section' => 'products', 'label' => 'Products waiting for review', 'count' => Product::query()->whereNull('archived_at')->where('status', ProductStatus::PendingReview)->count()],
            ['section' => 'campaigns', 'label' => 'Campaigns waiting for review', 'count' => Campaign::query()->where('status', ProductStatus::PendingReview)->count()],
            ['section' => 'moderation', 'label' => 'Open reports', 'count' => ContentReport::query()->where('status', 'open')->count()],
            ['section' => 'disputes', 'label' => 'Open disputes', 'count' => Dispute::query()->whereIn('status', ['open', 'investigating'])->count()],
            ['section' => 'disputes', 'label' => 'Returns waiting for the supplier', 'count' => ReturnRequest::query()->where('status', 'requested')->count(), 'note' => 'Suppliers answer these; listed so support can follow up.'],
            ['section' => 'support', 'label' => 'Open support tickets', 'count' => SupportCase::query()->where('status', 'open')->count()],
            ['section' => 'refunds', 'label' => 'Refunds to decide', 'count' => Refund::query()->where('status', 'requested')->count()],
            ['section' => 'refunds', 'label' => 'Approved refunds to record', 'count' => Refund::query()->where('status', 'approved')->count()],
            ['section' => 'settlements', 'label' => 'Settlements held', 'count' => Settlement::query()->where('status', 'held')->count(), 'note' => 'Released only by finance.'],
            ['section' => 'payouts', 'label' => 'Payout requests', 'count' => Payout::query()->where('status', 'pending')->count()],
        ];
    }

    protected function queues(User $viewer): array
    {
        return self::waiting();
    }

    public function summary(User $viewer): array
    {
        $total = 0;
        foreach (self::waiting() as $queue) {
            $section = Registry::get($queue['section']);
            if ($section !== null && $section->canView($viewer)) {
                $total += $queue['count'];
            }
        }

        return [['label' => 'Waiting for a decision', 'value' => $total, 'kind' => 'count', 'tone' => $total > 0 ? 'warn' : 'ok']];
    }
}
