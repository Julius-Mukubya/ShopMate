<?php

namespace App\Support;

use App\Models\PlatformSetting;
use Illuminate\Support\Facades\DB;

/**
 * Retention periods for personal data. Configurable per category in
 * platform settings; none is set until approved (D-21), and nothing is
 * ever deleted automatically.
 */
final class Retention
{
    public const CATEGORIES = [
        'identity_documents' => 'Identity documents of decided applications',
        'closed_accounts' => 'Names on closed accounts',
        'order_delivery_details' => 'Delivery details on finished orders',
    ];

    public static function months(string $category): ?int
    {
        $value = PlatformSetting::getValue("retention_{$category}_months", null);

        return is_numeric($value) && (int) $value > 0 ? (int) $value : null;
    }

    /** How many records are past their period. */
    public static function due(string $category): int
    {
        $months = self::months($category);

        if ($months === null) {
            return 0;
        }

        $before = now()->subMonths($months);

        return match ($category) {
            'identity_documents' => DB::table('supplier_application_documents')
                ->join('supplier_applications', 'supplier_applications.id', '=', 'supplier_application_documents.supplier_application_id')
                ->whereIn('supplier_applications.status', ['approved', 'rejected'])
                ->where('supplier_applications.decided_at', '<', $before)
                ->whereIn('supplier_application_documents.type', ['id_front', 'id_back'])
                ->count(),
            'closed_accounts' => DB::table('users')->whereNotNull('closed_at')->where('closed_at', '<', $before)->count(),
            'order_delivery_details' => DB::table('orders')->whereIn('status', ['delivered', 'cancelled'])->where('updated_at', '<', $before)->whereNotNull('shipping_address')->count(),
            default => 0,
        };
    }
}
