import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import BrokerCentreLayout from '@/components/broker/centre-layout';
import SellerShell from '@/components/seller/seller-shell';
import SettingsTabs from '@/components/supplier/settings/settings-tabs';
import type { SettingsTab } from '@/components/supplier/settings/settings-tabs';

type Props = {
    breadcrumbLabel: string;
    orderCount?: number;
    children: ReactNode;
};

/**
 * What a customer page sits in. Shoppers get their own centre from `CustomerLayout`, which wraps the page itself, so
 * here only the settings pages of the supplier, broker and admin workspaces are framed, in their own workspace.
 */
export default function AccountSidebarLayout({
    breadcrumbLabel,
    children,
}: Props) {
    const page = usePage<{
        auth?: { user?: { role?: string } | null };
        workspace?: 'customer' | 'seller' | 'broker' | 'admin';
    }>();
    const currentPath = page.url.split('?')[0];
    const role = page.props.auth?.user?.role;

    // Sellers keep their own sidebar and top bar while they change settings.
    if (
        page.props.workspace === 'seller' &&
        currentPath.startsWith('/settings/')
    ) {
        const active: SettingsTab = currentPath.startsWith('/settings/security')
            ? 'security'
            : currentPath.startsWith('/settings/appearance')
              ? 'appearance'
              : 'profile';

        return (
            <SellerShell
                title="Settings"
                subtitle={breadcrumbLabel}
                active="account"
            >
                <SettingsTabs active={active} />
                <div className="mx-auto max-w-3xl space-y-6">{children}</div>
            </SellerShell>
        );
    }

    if (
        page.props.workspace === 'admin' &&
        currentPath.startsWith('/settings/')
    ) {
        const tabs = [
            ['Personal profile', '/settings/profile'],
            ['Notifications', '/settings/notifications'],
            ['Security and password', '/settings/security'],
            ['Appearance', '/settings/appearance'],
        ] as const;
        const home =
            role === 'operations'
                ? '/admin/operations'
                : role === 'support'
                  ? '/admin/support'
                  : role === 'finance'
                    ? '/admin/finance'
                    : '/admin/dashboard';

        return (
            <div className="min-h-screen bg-gray-50">
                <header className="border-b border-gray-200 bg-white">
                    <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
                        <Link
                            href={home}
                            className="text-sm font-semibold text-primary"
                        >
                            ← Back to Admin Centre
                        </Link>
                        <span className="text-sm font-medium text-gray-600">
                            Account settings
                        </span>
                    </div>
                </header>
                <main className="mx-auto max-w-3xl px-4 py-5">
                    <nav
                        aria-label="Settings"
                        className="-mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-gray-200 px-4"
                    >
                        {tabs.map(([label, href]) => (
                            <Link
                                key={href}
                                href={href}
                                aria-current={
                                    currentPath.startsWith(href)
                                        ? 'page'
                                        : undefined
                                }
                                className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap ${currentPath.startsWith(href) ? 'border-primary text-primary' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>
                    <div className="space-y-6">{children}</div>
                </main>
            </div>
        );
    }

    if (
        page.props.workspace === 'broker' &&
        currentPath.startsWith('/settings/')
    ) {
        const tabs = [
            ['Personal profile', '/settings/profile'],
            ['Addresses', '/settings/addresses'],
            ['Notifications', '/settings/notifications'],
            ['Security and password', '/settings/security'],
            ['Appearance', '/settings/appearance'],
        ] as const;

        return (
            <BrokerCentreLayout section="settings" title="Settings">
                <nav
                    aria-label="Settings"
                    className="-mx-3 mb-5 flex gap-1 overflow-x-auto border-b border-line px-3 sm:mx-0 sm:px-0"
                >
                    {tabs.map(([label, href]) => (
                        <Link
                            key={href}
                            href={href}
                            aria-current={
                                currentPath.startsWith(href)
                                    ? 'page'
                                    : undefined
                            }
                            className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3.5 text-sm font-semibold whitespace-nowrap ${currentPath.startsWith(href) ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'}`}
                        >
                            {label}
                        </Link>
                    ))}
                </nav>
                <div className="mx-auto max-w-3xl space-y-6">{children}</div>
            </BrokerCentreLayout>
        );
    }

    return <>{children}</>;
}
