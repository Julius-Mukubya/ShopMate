import { createInertiaApp, router } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';

const appName = 'Aire';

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
                name.startsWith('broker/') ||
                name.startsWith('seller/') ||
                name.startsWith('workspace/') ||
                name === 'admin/dashboard' ||
                name === 'admin/supplier-application' ||
                name.startsWith('supplier/') ||
                name.startsWith('settings/') ||
                name.startsWith('marketplace/'):
                return null;
            // Sign in / create account draws its own two-column page.
            case name === 'auth/access':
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
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();

// The shop is designed light; only the Settings pages follow dark mode.
// The server sets this on the first page (app.blade.php), this on later visits.
router.on('navigate', (event) => {
    document.body.classList.toggle(
        'theme-light',
        !event.detail.page.component.startsWith('settings/'),
    );
});
