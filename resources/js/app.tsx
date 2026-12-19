import { createInertiaApp, router } from '@inertiajs/react';
import NavigationSpinner from '@/components/brand/navigation-spinner';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import { startAnalytics } from '@/lib/analytics';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';

const appName = import.meta.env.VITE_APP_NAME || 'Aire';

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
                name.startsWith('seller/') ||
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
                <NavigationSpinner />
            </TooltipProvider>
        );
    },
    // The spinner in NavigationSpinner replaces the thin progress bar.
    progress: false,
});

// This will set light / dark mode on load...
initializeTheme();

// Aire BI: counts pages and the cards people see and open. Quiet when the browser asks not to be tracked.
startAnalytics();

// The shop is designed light; only the Settings pages follow dark mode.
// The server sets this on the first page (app.blade.php), this on later visits.
router.on('navigate', (event) => {
    document.body.classList.toggle(
        'theme-light',
        !event.detail.page.component.startsWith('settings/'),
    );

    // The server wrote the title, description and canonical address for the first page. Moving between pages in the
    // browser keeps them in step, so a tab, a bookmark and a copied address always describe the page on screen.
    const seo = (event.detail.page.props as { seo?: Seo }).seo;

    if (seo) {
        if (seo.robots.startsWith('index')) {
            document.title = seo.title;
        }

        document
            .querySelector('meta[name="description"]')
            ?.setAttribute('content', seo.description);
        document
            .querySelector('meta[name="robots"]')
            ?.setAttribute('content', seo.robots);

        const canonical = document.querySelector('link[rel="canonical"]');

        if (seo.canonical) {
            if (canonical) {
                canonical.setAttribute('href', seo.canonical);
            } else {
                const link = document.createElement('link');
                link.rel = 'canonical';
                link.href = seo.canonical;
                document.head.appendChild(link);
            }
        } else {
            canonical?.remove();
        }
    }
});

type Seo = {
    title: string;
    description: string;
    canonical: string | null;
    robots: string;
};
