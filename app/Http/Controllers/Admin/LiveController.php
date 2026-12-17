<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Payout;
use App\Models\Product;
use App\Models\SupportCase;
use App\Models\User;
use App\Support\AdminCentre\OverviewFeed;
use App\Support\AdminCentre\Pulse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** What keeps the open admin screens current. Both answers are read-only. */
class LiveController extends Controller
{
    /**
     * The change marker. The sidebar's counts are worked out only when it has moved since the caller last asked,
     * and only for a superadmin, whose sidebar shows them.
     */
    public function pulse(Request $request): JsonResponse
    {
        $user = $this->staff($request);
        $version = Pulse::version();
        $body = ['version' => $version];

        if ((string) $request->query('since', '') !== $version && $user->role === UserRole::Superadmin) {
            $body['counts'] = [
                'products' => Product::query()->where('status', ProductStatus::PendingReview)->whereNull('archived_at')->count(),
                'payouts' => Payout::query()->where('status', 'pending')->count(),
                'support' => SupportCase::query()->whereNotIn('status', ['resolved', 'closed'])->count(),
            ];
        }

        return response()->json($body);
    }

    public function overview(Request $request): JsonResponse
    {
        return response()->json((new OverviewFeed($this->staff($request)))->build());
    }

    private function staff(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isStaff(), 403);

        return $user;
    }
}
