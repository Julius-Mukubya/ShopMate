import { usePage } from '@inertiajs/react';
import {
    ClipboardList,
    Handshake,
    Heart,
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

export type AccountUser = User & { role?: string; can_sell?: boolean };

type AccountLink = { label: string; href: string; icon: LucideIcon };

export function useAccount() {
    const { auth, cartCount = 0 } = usePage<{
        auth?: { user?: AccountUser | null };
        cartCount?: number;
    }>().props;
    const user = auth?.user ?? null;
    const sells = user?.role === 'seller' || Boolean(user?.can_sell);

    return {
        user,
        cartCount: user ? cartCount : 0,
        // There is no self-service way to open a shop yet, so people who do
        // not sell are sent to the help page.
        sellHref: sells ? '/seller/dashboard' : '/help',
    };
}

/** One list for the desktop account menu and the phone account sheet. */
export function useAccountLinks(): {
    main: AccountLink[];
    more: AccountLink[];
} {
    const { user, sellHref } = useAccount();
    const more: AccountLink[] = [
        { label: 'Sell on ShopMate', href: sellHref, icon: Store },
        { label: 'Become a broker', href: '/suppliers', icon: Handshake },
        { label: 'Help centre', href: '/help', icon: HelpCircle },
    ];

    if (!user) {
        return { main: [], more };
    }

    const main: AccountLink[] = [
        { label: 'My orders', href: '/orders', icon: Package },
        { label: 'Saved items', href: '/wishlist', icon: Heart },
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
