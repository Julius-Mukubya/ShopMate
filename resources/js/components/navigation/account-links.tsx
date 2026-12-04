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
import { hasBrokerCapability } from '@/lib/broker';
import type { User } from '@/types';
import type { WorkspaceContext } from '@/types/workspace';

type AccountLink = { label: string; href: string; icon: LucideIcon };

export function useAccount() {
    const { auth, cartCount = 0, workspaceContext } = usePage<{
        auth?: { user?: User | null };
        cartCount?: number;
        workspaceContext?: WorkspaceContext | null;
    }>().props;
    const user = auth?.user ?? null;
    const canBroker = hasBrokerCapability(user);
    const canSell =
        workspaceContext?.canSell ??
        (user?.role === 'seller' || user?.can_sell === true);

    return {
        user,
        cartCount,
        canBroker,
        canSell,
        brokerLink: {
            label: canBroker ? 'Broker Workspace' : 'Become a broker',
            href: canBroker ? '/broker/dashboard' : '/suppliers',
            icon: Handshake,
        },
        sellHref: '/sell',
    };
}

/** One list for the desktop account menu and the phone account sheet. */
export function useAccountLinks(): {
    main: AccountLink[];
    more: AccountLink[];
} {
    const { user, sellHref, canBroker, canSell, brokerLink } = useAccount();
    const more: AccountLink[] = [
        { label: 'Sell on Aire', href: sellHref, icon: Store },
        ...(!canBroker ? [brokerLink] : []),
        { label: 'Help centre', href: '/help', icon: HelpCircle },
    ];

    if (!user) {
        return { main: [], more };
    }

    const main: AccountLink[] = [
        ...(canSell
            ? [{ label: 'Seller Centre', href: '/seller/products', icon: Store }]
            : []),
        ...(canBroker ? [brokerLink] : []),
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

    if (
        user.role &&
        ['superadmin', 'operations', 'support', 'finance'].includes(user.role)
    ) {
        main.unshift({
            label: 'Admin workspace',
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
