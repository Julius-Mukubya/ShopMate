import { usePage } from '@inertiajs/react';
import {
    ClipboardList,
    Heart,
    Handshake,
    HelpCircle,
    LayoutDashboard,
    Package,
    Palette,
    Settings,
    Shield,
    Store,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from '@/types';

export type AccountUser = User & { role?: string };

type AccountLink = { label: string; href: string; icon: LucideIcon };

/** Guests and customers may start selling; suppliers and brokers already do. */
export function canStartSelling(user: AccountUser | null): boolean {
    return !user || user.role === 'customer';
}

export function useAccount() {
    const {
        auth,
        cartCount = 0,
        canOrder = true,
        ordersHref = '/orders',
    } = usePage<{
        auth?: { user?: AccountUser | null };
        cartCount?: number;
        canOrder?: boolean;
        ordersHref?: string | null;
    }>().props;
    const user = auth?.user ?? null;

    return {
        user,
        cartCount,
        /** Only customers (and visitors) shop; suppliers, brokers and staff do not place orders. */
        canOrder,
        /** Where "My orders" leads for this account; none for staff. */
        ordersHref,
        sellHref: '/sell',
    };
}

/** One list for the desktop account menu and the phone account sheet. */
export function useAccountLinks(): {
    main: AccountLink[];
    more: AccountLink[];
} {
    const { user, sellHref, ordersHref } = useAccount();
    // Suppliers and brokers already have their own workspace; the way in is
    // for guests and customers.
    const more: AccountLink[] = [
        ...(canStartSelling(user)
            ? [
                  { label: 'Sell on Aire', href: sellHref, icon: Store },
                  {
                      label: 'Become a broker',
                      href: '/become-broker',
                      icon: Handshake,
                  },
              ]
            : []),
        { label: 'Help centre', href: '/help', icon: HelpCircle },
    ];

    if (!user) {
        return { main: [], more };
    }

    // Suppliers, brokers and staff do all of this inside their own workspace, so the storefront menu only leads
    // there, to help, and out.
    if (user.role && user.role !== 'customer') {
        return {
            main: [
                {
                    label: 'Open workspace',
                    href: '/dashboard',
                    icon: LayoutDashboard,
                },
            ],
            more: [{ label: 'Help centre', href: '/help', icon: HelpCircle }],
        };
    }

    const main: AccountLink[] = [
        ...(ordersHref
            ? [{ label: 'My orders', href: ordersHref, icon: Package }]
            : []),
        { label: 'Saved items', href: '/wishlist', icon: Heart },
        { label: 'My requests', href: '/my/requests', icon: ClipboardList },
        { label: 'Product requests', href: '/requests', icon: ClipboardList },
        {
            label: 'Profile settings',
            href: '/settings/profile',
            icon: Settings,
        },
        {
            label: 'Security and passkeys',
            href: '/settings/security',
            icon: Shield,
        },
        { label: 'Appearance', href: '/settings/appearance', icon: Palette },
    ];

    if (!user.role || user.role === 'customer') {
        main.unshift({
            label: 'Dashboard',
            href: '/account',
            icon: LayoutDashboard,
        });
    }

    if (user.role && user.role !== 'customer') {
        main.unshift({
            label: 'Open workspace',
            href: '/dashboard',
            icon: LayoutDashboard,
        });
    }

    return { main, more };
}

type InstallEvent = Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

// Kept outside React: the browser offers installation only once per load.
let installEvent: InstallEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        installEvent = event as InstallEvent;
        listeners.forEach((listener) => listener());
    });
    window.addEventListener('appinstalled', () => {
        installEvent = null;
        listeners.forEach((listener) => listener());
    });
}

/** Returns a function that offers to install the app, or null if it cannot. */
export function useInstallApp(): (() => Promise<void>) | null {
    const [available, setAvailable] = useState(false);

    useEffect(() => {
        const update = () => setAvailable(installEvent !== null);
        update();
        listeners.add(update);

        return () => {
            listeners.delete(update);
        };
    }, []);

    if (!available) {
        return null;
    }

    return async () => {
        await installEvent?.prompt();

        if ((await installEvent?.userChoice)?.outcome === 'accepted') {
            installEvent = null;
            setAvailable(false);
        }
    };
}

/** True when Aire is already running as an installed app. */
function isInstalled() {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

/** iPhones and iPads cannot be asked; the shopper adds it from Safari's Share menu. */
function isIos() {
    return (
        /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
}

/**
 * How this device can get the Aire app, or null when it cannot or already has
 * it: "prompt" (the browser shows its own install box) or "ios" (show the
 * Share-menu steps).
 */
export function useInstallOffer(): {
    mode: 'prompt' | 'ios' | null;
    install: () => Promise<void>;
} {
    const install = useInstallApp();
    const [ios, setIos] = useState(false);

    useEffect(() => {
        setIos(isIos() && !isInstalled());
    }, []);

    if (install) {
        return { mode: 'prompt', install };
    }

    return { mode: ios ? 'ios' : null, install: async () => {} };
}
