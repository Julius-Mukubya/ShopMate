import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

export default function Appearance() {
    return (
        <>
            <Head title="Appearance settings" />
            <AccountSidebarLayout breadcrumbLabel="Appearance">
                <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    <h1 className="sr-only">Appearance settings</h1>
                    <Heading
                        variant="small"
                        title="Appearance settings"
                        description="Update the appearance settings for your account"
                    />
                    <AppearanceTabs />
                </div>
            </AccountSidebarLayout>
        </>
    );
}
