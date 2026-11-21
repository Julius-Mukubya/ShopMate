import { createInertiaApp } from '@inertiajs/react';
import NavigationLoader from '@/components/navigation-loader';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'ShopMate';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome' ||
                name === 'home' ||
                name === 'product/show' ||
                name === 'orders/index' ||
                name === 'cart/index' ||
                name === 'wishlist/index' ||
                name === 'broker/dashboard' ||
                name === 'seller/dashboard' ||
                name === 'admin/dashboard' ||
                name.startsWith('settings/') ||
                name.startsWith('marketplace/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                <NavigationLoader />
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#000000',
        showSpinner: false,
    },
});

// This will set light / dark mode on load...
initializeTheme();
