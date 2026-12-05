<?php

namespace App\Http\Controllers\Admin;

use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\SupplierApplicationStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payout;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\SupplierApplication;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\AdminCentre\Registry;
use App\Support\AdminPeople;
use App\Support\SalesTrend;
use App\Support\SupplierDocuments;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function superadmin(Request $request): Response
    {
        return $this->render($request, 'Superadmin');
    }

    public function operations(Request $request): Response
    {
        return $this->render($request, 'Operations');
    }

    public function support(Request $request): Response
    {
        return $this->render($request, 'Support');
    }

    public function finance(Request $request): Response
    {
        return $this->render($request, 'Finance');
    }

    private function render(Request $request, string $workspace): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $moderationProducts = in_array($workspace, ['Superadmin', 'Operations'], true)
            ? Product::query()
                ->with(['seller:id,name,email,role,can_sell,suspended_at', 'images'])
                ->whereNull('archived_at')
                ->where('status', ProductStatus::PendingReview)
                ->oldest()
                ->get()
                ->map(fn (Product $product): array => [
                    'id' => $product->id,
                    'name' => $product->name,
                    'description' => $product->description,
                    'price' => $product->price,
                    'sellerName' => $product->seller->name,
                    'sellerEmail' => $product->seller->email,
                    'images' => $product->images->map(fn ($image): string => $image->thumbnailUrl())->all(),
                    'createdAt' => $product->created_at?->toDateString(),
                ])
                ->values()
            : collect();

        $liveStats = [
            'totalUsers' => User::query()->count(),
            'totalSellers' => User::query()->where('role', UserRole::Seller)->count(),
            'totalBrokers' => User::query()->where('role', UserRole::Broker)->count(),
            'totalOrders' => Order::query()->count(),
            'paidOrderVolume' => (float) Order::query()
                ->where('payment_status', PaymentStatus::Successful)
                ->sum('gross_amount'),
            'pendingModerationCount' => Product::query()
                ->where('status', ProductStatus::PendingReview)
                ->count(),
        ];

        $recentOrders = Order::query()
            ->with(['buyer:id,name', 'seller:id,name,role,can_sell,suspended_at', 'broker:id,name,role,can_broker,suspended_at'])
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (Order $order): array => [
                'id' => $order->order_number,
                'buyer' => $order->buyer->name,
                'seller' => $order->broker !== null
                    ? "{$order->broker->name} (via {$order->seller->name})"
                    : $order->seller->name,
                'total' => (float) $order->gross_amount,
                'status' => ucfirst(str_replace('_', ' ', $order->status->value)),
                'statusKey' => $order->status->value,
                'paymentStatus' => $order->payment_status->value,
                'createdAt' => $order->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $registeredUsers = User::query()
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (User $account): array => [
                'id' => 'USR-'.$account->id,
                'name' => $account->name,
                'email' => $account->email,
                'role' => $account->role->label(),
                'roleKey' => $account->role->value,
                'joinedAt' => $account->created_at?->toDateString(),
            ])
            ->values()
            ->all();

        $dbPayouts = Payout::query()
            ->with('user:id,name')
            ->latest()
            ->get()
            ->map(fn (Payout $payout): array => [
                'id' => (string) $payout->id,
                'business' => $payout->user->name,
                'method' => $payout->method,
                'amount' => (float) $payout->amount,
                'status' => match ($payout->status) {
                    'approved' => 'Approved',
                    'on_hold' => 'On hold',
                    default => 'Pending',
                },
            ])
            ->values()
            ->all();

        $dbSupportCases = SupportCase::query()
            ->with('user')
            ->latest()
            ->get()
            ->map(fn (SupportCase $case): array => [
                'id' => (string) $case->id,
                'subject' => $case->subject,
                'customer' => $case->user->name,
                ...(in_array($workspace, ['Superadmin', 'Support'], true) ? [
                    'customerEmail' => $case->user->email,
                    'message' => $case->message,
                ] : []),
                // A seller access request can be approved straight from the case.
                ...($workspace === 'Superadmin' && $case->subject === 'Seller access request' ? [
                    'userId' => $case->user->id,
                    'userCanSell' => $case->user->canSell(),
                    'requestedShop' => self::line($case->message, 'Shop name'),
                    'requestedLocation' => self::line($case->message, 'Location'),
                ] : []),
                'orderId' => $case->order_id ? (string) $case->order_id : null,
                'priority' => $case->priority === 'high' ? 'High' : 'Normal',
                'age' => $case->created_at?->diffForHumans() ?? 'Recently',
                'status' => match ($case->status) {
                    'investigating' => 'Investigating',
                    'resolved' => 'Resolved',
                    default => 'Open',
                },
            ])
            ->values()
            ->all();

        $dbPlatformSettings = [
            'commission' => (string) PlatformSetting::getValue('platform_fee_percent', config('marketplace.platform_fee_percent', 5)),
            'brokerCap' => (string) PlatformSetting::getValue('broker_markup_cap', config('marketplace.broker_markup_cap', 20)),
            'payoutSchedule' => (string) PlatformSetting::getValue('payout_schedule', 'Weekly on Friday'),
            'supportEmail' => (string) PlatformSetting::getValue('support_email', 'support@shopmate.ug'),
        ];

        $reviewsApplications = in_array($workspace, ['Superadmin', 'Operations'], true);
        $supplierApplications = $reviewsApplications
            ? SupplierApplication::query()
                ->with('user:id,name,email')
                ->where('status', '!=', SupplierApplicationStatus::Draft)
                ->orderByRaw("case status when 'submitted' then 0 when 'changes_requested' then 1 else 2 end")
                ->latest('submitted_at')
                ->limit(100)
                ->get()
                ->map(fn (SupplierApplication $application): array => [
                    'id' => $application->id,
                    'reference' => $application->reference,
                    'shop' => $application->shop_name,
                    'applicant' => $application->user->name,
                    'email' => $application->user->email,
                    'status' => $application->status->value,
                    'statusLabel' => $application->status->label(),
                    'submittedAt' => $application->submitted_at?->toDateString(),
                ])
                ->values()
                ->all()
            : [];

        $salesTrend = SalesTrend::lastTwoWeeks(Order::query());

        $orderStatusCounts = Order::query()
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(fn ($total): int => (int) $total)
            ->all();

        return Inertia::render('admin/dashboard', [
            'workspace' => $workspace,
            'actorName' => $user->name,
            'centrePages' => Registry::visibleTo($user),
            'initialSection' => match ($request->query('section')) {
                'catalog' => 'Catalog & Moderation',
                'orders' => 'Orders',
                'users' => 'Users',
                'payouts' => 'Payouts',
                'support' => 'Support',
                'suppliers' => 'Supplier applications',
                'settings' => 'Settings',
                'activity' => 'Activity',
                default => 'Overview',
            },
            'moderationProducts' => $moderationProducts,
            'liveStats' => $liveStats,
            'recentOrders' => $recentOrders,
            'registeredUsers' => $registeredUsers,
            'dbPayouts' => $dbPayouts,
            'dbSupportCases' => $dbSupportCases,
            'dbPlatformSettings' => $dbPlatformSettings,
            'supplierApplications' => $supplierApplications,
            'verificationDocuments' => $workspace === 'Superadmin'
                ? collect(SupplierDocuments::TYPES)->map(fn (array $definition, string $type): array => [
                    'type' => $type,
                    'label' => $definition['label'],
                    'mode' => SupplierDocuments::modes()[$type],
                ])->values()->all()
                : [],
            'salesTrend' => $salesTrend,
            'orderStatusCounts' => $orderStatusCounts,
            'people' => in_array($workspace, ['Superadmin', 'Operations'], true)
                ? AdminPeople::list($request, $user)
                : null,
            'activity' => $workspace === 'Superadmin' ? AdminPeople::activity() : [],
        ]);
    }

    /** The value after "Label: " in a request message, if any. */
    private static function line(string $message, string $label): ?string
    {
        if (preg_match('/^'.preg_quote($label, '/').':\s*(.+)$/mu', $message, $match) !== 1) {
            return null;
        }

        return trim($match[1]) ?: null;
    }
}
