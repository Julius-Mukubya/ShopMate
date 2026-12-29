import { createInertiaApp, router } from '@inertiajs/react';
import NavigationSpinner from '@/components/brand/navigation-spinner';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import { startAnalytics } from '@/lib/analytics';
import CustomerLayout from '@/components/customer/customer-layout';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';

const appName = import.meta.env.VITE_APP_NAME || 'Aire';

/** Pages that belong to the shopper's own centre (Settings is shared with the other workspaces). */
const customerCentre = [
    'account/',
    'orders/',
    'wishlist/',
    'messages/',
    'support/',
    'announcements/',
    'notifications/',
    'reports/',
    'settings/',
];
const isCustomerCentre = (name: string) =>
    customerCentre.some((prefix) => name.startsWith(prefix));

/** The shop is designed light. Settings and the shopper's own centre follow dark mode. */
const followsDarkMode = (component: string, workspace?: string) =>
    component.startsWith('settings/') ||
    (isCustomerCentre(component) && workspace === 'customer');

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            // The shopper's centre: one frame that stays in place while its pages change.
            case isCustomerCentre(name):
                return CustomerLayout;
            case name === 'welcome' ||
                name === 'home' ||
                name === 'product/show' ||
                name === 'cart/index' ||
                name === 'broker/dashboard' ||
                name.startsWith('seller/') ||
                name === 'admin/dashboard' ||
                name === 'admin/supplier-application' ||
                name.startsWith('supplier/') ||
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
        !followsDarkMode(
            event.detail.page.component,
            (event.detail.page.props as { workspace?: string }).workspace,
        ),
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
