<?php

namespace App\Support\AdminCentre;

use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Models\AdminAction;
use App\Models\CommissionPayment;
use App\Models\CommissionReceivable;
use App\Models\ContentReport;
use App\Models\Dispute;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\PaymentAttempt;
use App\Models\Payout;
use App\Models\Product;
use App\Models\Refund;
use App\Models\SupplierApplication;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\AdminCentre\Sections\ApprovalsSection;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * The Overview's recent activity. Every panel belongs to an Admin Centre page
 * and is only built for someone who may open that page.
 */
final class OverviewFeed
{
    private const ROWS = 5;

    private const ZONE = 'Africa/Kampala';

    public function __construct(private readonly User $viewer) {}

    /** @return array{figures: list<array<string, mixed>>, attention: list<array<string, mixed>>, panels: list<array<string, mixed>>, week: array<string, mixed>} */
    public function build(): array
    {
        return [
            'figures' => $this->figures(),
            'attention' => $this->attention(),
            'panels' => $this->panels(),
            'week' => $this->week(),
        ];
    }

    private function may(string $section): bool
    {
        return Registry::get($section)?->canView($this->viewer) ?? false;
    }

    /* ------------------------------------------------------- today */

    /** @return list<array<string, mixed>> */
    private function figures(): array
    {
        $today = CarbonImmutable::now(self::ZONE)->startOfDay()->utc();
        $yesterday = $today->subDay();
        $confirmed = fn (CarbonImmutable $from, ?CarbonImmutable $to) => Order::query()
            ->whereNotIn('status', [OrderStatus::PendingPayment, OrderStatus::Cancelled])
            ->where('created_at', '>=', $from)->when($to !== null, fn ($q) => $q->where('created_at', '<', $to));
        $out = [];

        if ($this->may('orders')) {
            $out[] = ['label' => 'Orders today', 'kind' => 'count', 'value' => $confirmed($today, null)->count(), 'before' => $confirmed($yesterday, $today)->count(), 'section' => 'orders'];
            $out[] = ['label' => 'Sales today', 'kind' => 'money', 'value' => (float) $confirmed($today, null)->sum('gross_amount'), 'before' => (float) $confirmed($yesterday, $today)->sum('gross_amount'), 'section' => 'orders'];
        }

        if ($this->may('users')) {
            $out[] = ['label' => 'New users today', 'kind' => 'count', 'value' => User::query()->where('created_at', '>=', $today)->count(), 'before' => User::query()->where('created_at', '>=', $yesterday)->where('created_at', '<', $today)->count(), 'section' => 'users'];
        }

        if ($this->may('commission')) {
            $out[] = ['label' => 'Commission today', 'kind' => 'money', 'value' => (float) $confirmed($today, null)->sum('platform_fee_amount'), 'before' => (float) $confirmed($yesterday, $today)->sum('platform_fee_amount'), 'section' => 'commission'];
        }

        return $out;
    }

    /* --------------------------------------------- needs attention */

    /** @return list<array<string, mixed>> */
    private function attention(): array
    {
        $waiting = ApprovalsSection::waiting();
        $extra = [
            ['section' => 'support', 'label' => 'Overdue tickets', 'count' => SupportCase::query()->whereNotIn('status', ['resolved', 'closed'])->whereNotNull('due_at')->where('due_at', '<', now())->count()],
            ['section' => 'transactions', 'label' => 'Failed payments in 24 hours', 'count' => PaymentAttempt::query()->where('status', 'failed')->where('created_at', '>=', now()->subDay())->count()],
            ['section' => 'commission-collection', 'label' => 'Overdue commission', 'count' => CommissionReceivable::query()->whereIn('status', CommissionReceivable::OPEN)->where('due_at', '<', now())->count()],
            ['section' => 'orders', 'label' => 'Orders needing attention', 'count' => Order::query()->where('status', OrderStatus::NeedsAttention)->count()],
        ];

        return array_values(array_map(
            fn (array $q): array => ['section' => $q['section'], 'label' => $q['label'], 'count' => $q['count']],
            array_filter([...$waiting, ...$extra], fn (array $q): bool => $q['count'] > 0 && $this->may($q['section'])),
        ));
    }

    /* ------------------------------------------------------ panels */

    /** @return list<array<string, mixed>> */
    private function panels(): array
    {
        $panels = [];
        $add = function (string $id, string $title, string $section, Collection $rows, string $empty) use (&$panels): void {
            $panels[] = ['id' => $id, 'title' => $title, 'section' => $section, 'empty' => $empty, 'rows' => $rows->values()->all()];
        };

        if ($this->may('orders')) {
            $add('orders', 'Recent orders', 'orders', Order::query()->latest('id')->limit(self::ROWS)->get()->map(fn (Order $o): array => $this->row(
                $o->order_number, $o->product_name.' · '.($o->shop_name ?? 'Shop'), $o->created_at, 'orders', $o->id, (float) $o->gross_amount, $o->status->value,
            )), 'No orders yet.');
        }

        $activity = $this->activity();

        if ($activity->isNotEmpty() || $this->may('activity')) {
            $add('activity', 'Latest activity', 'activity', $activity, 'Nothing has happened yet.');
        }

        if ($this->may('users')) {
            $add('users', 'New users', 'users', User::query()->latest('id')->limit(self::ROWS)->get()->map(fn (User $u): array => $this->row(
                $u->name, ucfirst($u->role->value), $u->created_at, 'users', $u->id,
            )), 'No accounts yet.');
        }

        $money = $this->money();

        if ($money !== null) {
            $add('money', 'Money movement', $this->may('transactions') ? 'transactions' : 'finance', $money, 'No payments yet.');
        }

        $support = $this->support();

        if ($support !== null) {
            $add('support', 'Support and reports', $this->may('support') ? 'support' : 'reported', $support, 'No tickets, disputes or reports.');
        }

        $joining = $this->joining();

        if ($joining !== null) {
            $add('joining', 'New sellers and products', 'approvals', $joining, 'Nothing has been sent for review.');
        }

        if ($this->may('audit')) {
            $add('staff', 'Staff actions', 'audit', AdminAction::query()->with('actor:id,name')->latest('id')->limit(self::ROWS)->get()->map(fn (AdminAction $a): array => $this->row(
                AdminAction::LABELS[$a->action] ?? ucfirst(str_replace('_', ' ', $a->action)), 'By '.($a->actor->name ?? 'the system'), $a->created_at, 'audit', null,
            )), 'No staff actions yet.');
        }

        return $panels;
    }

    /**
     * One timeline across the platform.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function activity(): Collection
    {
        $rows = collect();

        if ($this->may('orders')) {
            $rows = $rows->concat(OrderEvent::query()->with('order:id,order_number')->latest('id')->limit(8)->get()->map(fn (OrderEvent $e): array => $this->row(
                ucfirst(str_replace('_', ' ', $e->type)), $e->order->order_number, $e->created_at, 'orders', $e->order_id,
            )));
        }

        if ($this->may('users')) {
            $rows = $rows->concat(User::query()->latest('id')->limit(5)->get()->map(fn (User $u): array => $this->row('Account created', $u->name, $u->created_at, 'users', $u->id)));
        }

        if ($this->may('verification')) {
            $rows = $rows->concat(SupplierApplication::query()->whereNotNull('submitted_at')->latest('submitted_at')->limit(5)->get()->map(fn (SupplierApplication $a): array => $this->row(
                ucfirst($a->kind).' application sent', (string) $a->shop_name, $a->submitted_at, 'verification', $a->id,
            )));
        }

        if ($this->may('products')) {
            $rows = $rows->concat(Product::query()->latest('id')->limit(5)->get()->map(fn (Product $p): array => $this->row('Product added', $p->name, $p->created_at, 'products', $p->id)));
        }

        if ($this->may('support')) {
            $rows = $rows->concat(SupportCase::query()->latest('id')->limit(5)->get()->map(fn (SupportCase $c): array => $this->row('Ticket opened', $c->subject, $c->created_at, 'support', $c->id)));
        }

        return $rows->sortByDesc('at')->take(self::ROWS)->values();
    }

    /** @return Collection<int, array<string, mixed>>|null */
    private function money(): ?Collection
    {
        if (! $this->may('transactions') && ! $this->may('refunds') && ! $this->may('payouts')) {
            return null;
        }

        $rows = collect();

        if ($this->may('transactions')) {
            $rows = $rows->concat(PaymentAttempt::query()->with('order:id,order_number')->latest('id')->limit(self::ROWS)->get()->map(fn (PaymentAttempt $p): array => $this->row(
                'Payment', $p->order->order_number ?? (string) $p->tx_ref, $p->created_at, 'transactions', null, (float) $p->amount, (string) $p->status,
            )));
        }

        if ($this->may('refunds')) {
            $rows = $rows->concat(Refund::query()->with('order:id,order_number')->latest('id')->limit(self::ROWS)->get()->map(fn (Refund $r): array => $this->row(
                'Refund', $r->order->order_number, $r->created_at, 'refunds', $r->id, (float) $r->amount, (string) $r->status,
            )));
        }

        if ($this->may('payouts')) {
            $rows = $rows->concat(Payout::query()->with('user:id,name')->latest('id')->limit(self::ROWS)->get()->map(fn (Payout $p): array => $this->row(
                'Payout', $p->user->name ?? '—', $p->created_at, 'payouts', $p->id, (float) $p->amount, (string) $p->status,
            )));
        }

        if ($this->may('commission')) {
            $rows = $rows->concat(CommissionPayment::query()->latest('id')->limit(self::ROWS)->get()->map(fn (CommissionPayment $p): array => $this->row(
                'Commission received', (string) $p->getAttribute('reference'), $p->getAttribute('created_at'), 'commission', null, (float) $p->getAttribute('amount'),
            )));
        }

        return $rows->sortByDesc('at')->take(self::ROWS)->values();
    }

    /** @return Collection<int, array<string, mixed>>|null */
    private function support(): ?Collection
    {
        if (! $this->may('support') && ! $this->may('disputes') && ! $this->may('reported')) {
            return null;
        }

        $rows = collect();

        if ($this->may('support')) {
            $rows = $rows->concat(SupportCase::query()->latest('id')->limit(self::ROWS)->get()->map(fn (SupportCase $c): array => $this->row(
                $c->subject, 'Ticket '.$c->reference, $c->created_at, 'support', $c->id, null, $c->status,
            )));
        }

        if ($this->may('disputes')) {
            $rows = $rows->concat(Dispute::query()->with('order:id,order_number')->latest('id')->limit(self::ROWS)->get()->map(fn (Dispute $d): array => $this->row(
                'Dispute', $d->order->order_number, $d->created_at, 'disputes', $d->id, null, (string) $d->status,
            )));
        }

        if ($this->may('reported')) {
            $rows = $rows->concat(ContentReport::query()->latest('id')->limit(self::ROWS)->get()->map(fn (ContentReport $r): array => $this->row(
                'Report '.$r->reference, ucfirst(str_replace('_', ' ', (string) $r->getAttribute('reason'))), $r->created_at, 'reported', $r->id, null, (string) $r->getAttribute('status'),
            )));
        }

        return $rows->sortByDesc('at')->take(self::ROWS)->values();
    }

    /** @return Collection<int, array<string, mixed>>|null */
    private function joining(): ?Collection
    {
        if (! $this->may('verification') && ! $this->may('products')) {
            return null;
        }

        $rows = collect();

        if ($this->may('verification')) {
            $rows = $rows->concat(SupplierApplication::query()->where('status', SupplierApplicationStatus::Submitted)->latest('submitted_at')->limit(self::ROWS)->get()->map(fn (SupplierApplication $a): array => $this->row(
                (string) $a->shop_name, ucfirst($a->kind).' application', $a->submitted_at, 'verification', $a->id, null, 'submitted',
            )));
        }

        if ($this->may('products')) {
            $rows = $rows->concat(Product::query()->where('status', ProductStatus::PendingReview)->whereNull('archived_at')->latest('id')->limit(self::ROWS)->get()->map(fn (Product $p): array => $this->row(
                $p->name, 'Product to review', $p->created_at, 'products', $p->id, null, 'pending_review',
            )));
        }

        return $rows->sortByDesc('at')->take(self::ROWS)->values();
    }

    /* -------------------------------------------------- last 7 days */

    /** @return array<string, mixed> */
    private function week(): array
    {
        if (! $this->may('orders')) {
            return ['sales' => [], 'products' => [], 'shops' => []];
        }

        $first = CarbonImmutable::now(self::ZONE)->startOfDay()->subDays(6);
        $days = [];

        for ($i = 0; $i < 7; $i++) {
            $days[$first->addDays($i)->toDateString()] = 0.0;
        }

        $orders = fn () => DB::table('orders')->whereNotIn('status', [OrderStatus::PendingPayment->value, OrderStatus::Cancelled->value])
            ->where('created_at', '>=', $first->utc());

        foreach ($orders()->select('created_at', 'gross_amount')->cursor() as $order) {
            $day = CarbonImmutable::parse($order->created_at, 'UTC')->setTimezone(self::ZONE)->toDateString();

            if (isset($days[$day])) {
                $days[$day] += (float) $order->gross_amount;
            }
        }

        $top = fn (string $column) => $orders()->selectRaw($column === 'product_name' ? 'product_name as name, sum(gross_amount) as value, count(*) as orders' : 'shop_name as name, sum(gross_amount) as value, count(*) as orders')
            ->whereNotNull($column)->groupBy($column)->orderByDesc('value')->limit(self::ROWS)->get()
            ->map(fn (object $r): array => ['name' => (string) $r->name, 'value' => (float) $r->value, 'orders' => (int) $r->orders])->all();

        $sales = [];

        foreach ($days as $date => $value) {
            $sales[] = ['date' => (string) $date, 'value' => round($value, 2)];
        }

        return ['sales' => $sales, 'products' => $top('product_name'), 'shops' => $top('shop_name')];
    }

    /** @return array<string, mixed> */
    private function row(string $title, string $detail, ?CarbonInterface $at, string $section, ?int $record, ?float $amount = null, ?string $status = null): array
    {
        return [
            'title' => $title, 'detail' => $detail, 'at' => $at?->toIso8601String() ?? '',
            'section' => $section, 'record' => $record === null ? null : (string) $record, 'amount' => $amount, 'status' => $status,
        ];
    }
}
