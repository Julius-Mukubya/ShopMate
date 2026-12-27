<?php

namespace App\Support\AdminCentre;

use App\Models\User;
use App\Support\AdminCentre\Sections\ActivitySection;
use App\Support\AdminCentre\Sections\AdminsSection;
use App\Support\AdminCentre\Sections\AnalyticsSection;
use App\Support\AdminCentre\Sections\AnnouncementsSection;
use App\Support\AdminCentre\Sections\ApprovalsSection;
use App\Support\AdminCentre\Sections\AuditSection;
use App\Support\AdminCentre\Sections\BannersSection;
use App\Support\AdminCentre\Sections\BiSection;
use App\Support\AdminCentre\Sections\BrokerListingsSection;
use App\Support\AdminCentre\Sections\BrokersSection;
use App\Support\AdminCentre\Sections\CampaignsSection;
use App\Support\AdminCentre\Sections\CategoriesSection;
use App\Support\AdminCentre\Sections\CommissionCollectionSection;
use App\Support\AdminCentre\Sections\CommissionRulesSection;
use App\Support\AdminCentre\Sections\CommissionSection;
use App\Support\AdminCentre\Sections\CouponsSection;
use App\Support\AdminCentre\Sections\CurrenciesSection;
use App\Support\AdminCentre\Sections\DeliveriesSection;
use App\Support\AdminCentre\Sections\DisputesSection;
use App\Support\AdminCentre\Sections\FinanceOverviewSection;
use App\Support\AdminCentre\Sections\GiftCardsSection;
use App\Support\AdminCentre\Sections\HealthSection;
use App\Support\AdminCentre\Sections\InventorySection;
use App\Support\AdminCentre\Sections\LedgerSection;
use App\Support\AdminCentre\Sections\ModerationSection;
use App\Support\AdminCentre\Sections\NotificationsSection;
use App\Support\AdminCentre\Sections\OrdersSection;
use App\Support\AdminCentre\Sections\OverviewSection;
use App\Support\AdminCentre\Sections\PaymentsSection;
use App\Support\AdminCentre\Sections\PayoutsSection;
use App\Support\AdminCentre\Sections\ProductsSection;
use App\Support\AdminCentre\Sections\ReconciliationSection;
use App\Support\AdminCentre\Sections\RefundsSection;
use App\Support\AdminCentre\Sections\RequestsSection;
use App\Support\AdminCentre\Sections\ReviewsSection;
use App\Support\AdminCentre\Sections\RolesSection;
use App\Support\AdminCentre\Sections\SettingsSection;
use App\Support\AdminCentre\Sections\SettlementsSection;
use App\Support\AdminCentre\Sections\ShopsSection;
use App\Support\AdminCentre\Sections\SuppliersSection;
use App\Support\AdminCentre\Sections\SupportSection;
use App\Support\AdminCentre\Sections\TaxRatesSection;
use App\Support\AdminCentre\Sections\UsersSection;
use App\Support\AdminCentre\Sections\VerificationSection;
use Illuminate\Database\Eloquent\Model;

/**
 * The Admin Centre's pages, by the ids the front end uses (nav.ts).
 */
final class Registry
{
    /** @return array<string, \Closure(): Section<Model>> */
    private static function makers(): array
    {
        return [
            'overview' => fn () => new OverviewSection,
            'activity' => fn () => new ActivitySection,
            'approvals' => fn () => new ApprovalsSection,
            'orders' => fn () => new OrdersSection,
            'deliveries' => fn () => new DeliveriesSection,
            'requests' => fn () => new RequestsSection,
            'disputes' => fn () => new DisputesSection,
            'users' => fn () => new UsersSection,
            'suppliers' => fn () => new SuppliersSection,
            'brokers' => fn () => new BrokersSection,
            'broker-listings' => fn () => new BrokerListingsSection,
            'shops' => fn () => new ShopsSection,
            'verification' => fn () => new VerificationSection,
            'products' => fn () => new ProductsSection,
            'categories' => fn () => new CategoriesSection,
            'inventory' => fn () => new InventorySection,
            'finance' => fn () => new FinanceOverviewSection,
            'transactions' => fn () => new PaymentsSection,
            'settlements' => fn () => new SettlementsSection,
            'payouts' => fn () => new PayoutsSection,
            'refunds' => fn () => new RefundsSection,
            'ledger' => fn () => new LedgerSection,
            'fees' => fn () => new SettingsSection('fees'),
            'commission' => fn () => new CommissionSection,
            'commission-rules' => fn () => new CommissionRulesSection,
            'commission-collection' => fn () => new CommissionCollectionSection,
            'reconciliation' => fn () => new ReconciliationSection,
            'analytics' => fn () => new AnalyticsSection,
            'bi' => fn () => new BiSection,
            'campaigns' => fn () => new CampaignsSection,
            'coupons' => fn () => new CouponsSection,
            'gift-cards' => fn () => new GiftCardsSection,
            'tax-rates' => fn () => new TaxRatesSection,
            'currencies' => fn () => new CurrenciesSection,
            'homepage' => fn () => new BannersSection,
            'moderation' => fn () => new ModerationSection,
            'reviews' => fn () => new ReviewsSection,
            'notifications' => fn () => new NotificationsSection,
            'announcements' => fn () => new AnnouncementsSection,
            'support' => fn () => new SupportSection,
            'reported' => fn () => new ModerationSection(true),
            'admins' => fn () => new AdminsSection,
            'roles' => fn () => new RolesSection,
            'audit' => fn () => new AuditSection,
            'health' => fn () => new HealthSection,
            'settings' => fn () => new SettingsSection,
            'account' => fn () => new AuditSection(true),
        ];
    }

    /** @return list<string> */
    public static function ids(): array
    {
        return array_keys(self::makers());
    }

    /** @return Section<Model>|null */
    public static function get(string $id): ?Section
    {
        $maker = self::makers()[$id] ?? null;

        return $maker === null ? null : $maker();
    }

    /** @return list<string> The pages this person may open. */
    public static function visibleTo(User $user): array
    {
        return array_values(array_filter(self::ids(), fn (string $id): bool => (bool) self::get($id)?->canView($user)));
    }
}
