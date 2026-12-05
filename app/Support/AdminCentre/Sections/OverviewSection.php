<?php

namespace App\Support\AdminCentre\Sections;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Product;
use App\Models\SellerProfile;
use App\Models\User;
use App\Services\MetricsService;

/**
 * The platform at a glance: totals counted from the records, the last 30
 * days from the daily figures, and what is waiting.
 */
class OverviewSection extends QueueSection
{
    public function viewers(): array
    {
        return ['operations', 'support', 'finance'];
    }

    public function title(): string
    {
        return 'Platform Overview';
    }

    public function description(): string
    {
        return 'The marketplace today, counted from the records.';
    }

    public function empty(): string
    {
        return 'Nothing is waiting.';
    }

    public function summary(User $viewer): array
    {
        $paid = Order::query()->where('payment_status', PaymentStatus::Successful);

        return [
            ['label' => 'Paid order value', 'value' => (float) (clone $paid)->sum('gross_amount'), 'kind' => 'money'],
            ['label' => 'Paid orders', 'value' => (clone $paid)->count(), 'kind' => 'count'],
            ['label' => 'Orders being prepared', 'value' => Order::query()->where('status', OrderStatus::Processing)->count(), 'kind' => 'count'],
            ['label' => 'Accounts', 'value' => User::query()->whereNull('closed_at')->count(), 'kind' => 'count'],
            ['label' => 'Open shops', 'value' => SellerProfile::query()->open()->count(), 'kind' => 'count'],
            ['label' => 'Products on sale', 'value' => Product::query()->published()->count(), 'kind' => 'count'],
        ];
    }

    public function series(): array
    {
        $series = app(MetricsService::class)->series(30);

        return isset($series['paid_volume'])
            ? [['label' => MetricsService::METRICS['paid_volume'], 'kind' => 'money', 'points' => $series['paid_volume']]]
            : [];
    }

    protected function queues(User $viewer): array
    {
        return array_values(array_filter(ApprovalsSection::waiting(), fn (array $q): bool => $q['count'] > 0));
    }
}
