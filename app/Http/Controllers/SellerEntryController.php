<?php

namespace App\Http\Controllers;

use App\Enums\SupplierApplicationStatus;
use App\Models\SupplierApplication;
use App\Models\SupportCase;
use App\Models\User;
use App\Services\SupplierApplicationService;
use App\Support\BusinessAccess;
use App\Support\Catalog;
use App\Support\SupplierApplicationView;
use App\Support\SupplierDocuments;
use App\Support\UgandanPhone;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Sell on Aire": straight into the supplier application. Suppliers go to
 * their Supplier Centre; everyone else resumes their application, sees how it
 * stands, or starts one.
 */
class SellerEntryController extends Controller
{
    public function __invoke(Request $request, SupplierApplicationService $applications): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        if ($user->canSell()) {
            return redirect()->route('seller.dashboard');
        }

        // A broker has their own workspace, and cannot also sell their own products.
        if ($user->canBroker()) {
            return redirect()->route('broker.dashboard');
        }

        $application = $applications->open($user);
        $editable = $application?->status->isEditable() === true;

        // An earlier request made before applications had their own screens.
        $legacy = SupportCase::query()
            ->where('user_id', $user->id)
            ->where('subject', BusinessAccess::SUPPLIER_REQUEST)
            ->latest('id')
            ->first(['id', 'status', 'created_at']);
        $legacyOpen = $legacy !== null && in_array($legacy->status, ['open', 'investigating'], true);

        // Only someone starting out can be turned away; an application already begun is shown.
        $blocked = $application === null || ! $editable && $application->status !== SupplierApplicationStatus::Submitted
            ? BusinessAccess::supplierApplicationBlock($user)
            : null;

        return Inertia::render('supplier/onboarding', [
            'accessRequired' => (bool) $request->session()->get('seller_access_required', false),
            'blocked' => $blocked,
            'legacyRequest' => $legacyOpen ? [
                'id' => $legacy->id,
                'status' => $legacy->status,
                'submittedAt' => $legacy->created_at?->toIso8601String(),
            ] : null,
            'application' => $application instanceof SupplierApplication
                ? SupplierApplicationView::forApplicant($application, withProblems: $editable)
                : null,
            // What the account already tells us, so nobody types it twice.
            'account' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone' => UgandanPhone::normalize($user->mobile_number ?? $user->getAttribute('phone')),
                'phoneVerified' => $user->mobile_verified_at !== null,
                'town' => $user->getAttribute('shipping_city'),
            ],
            'categories' => array_map(
                fn (array $category): array => ['id' => $category['id'], 'name' => $category['name']],
                Catalog::categories(),
            ),
            'documentTypes' => collect(SupplierDocuments::TYPES)
                ->map(fn (array $definition, string $type): array => [
                    'type' => $type,
                    'label' => $definition['label'],
                    'hint' => $definition['hint'],
                    'max' => $definition['max'],
                    'mode' => SupplierDocuments::modes()[$type],
                ])
                ->values()
                ->all(),
            'maxUploadMegabytes' => round((int) config('onboarding.max_kilobytes', 8192) / 1024),
            'termsVersion' => SupplierApplication::TERMS_VERSION,
        ]);
    }
}
