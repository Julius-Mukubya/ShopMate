import type { ReactNode } from 'react';
import InstallBanner from '@/components/navigation/install-banner';
import LocationPrompt from '@/components/navigation/location-prompt';
import DesktopHeader from '@/components/navigation/desktop-header';
import MobileHeader from '@/components/navigation/mobile-header';
import MiniCart from '@/components/cart/mini-cart';

type Props = {
    searchQuery?: string;
    /** Replaces the phone header (for example the compact product bar). */
    mobileBar?: ReactNode;
};

/**
 * Phone and desktop headers are separate layouts. Both are rendered and CSS
 * shows one, so nothing jumps while the page loads.
 */
export default function StorefrontHeader({
    searchQuery = '',
    mobileBar,
}: Props) {
    return (
        <>
            {mobileBar ?? <MobileHeader searchQuery={searchQuery} />}
            <InstallBanner />
            <LocationPrompt />
            <DesktopHeader searchQuery={searchQuery} />
            <MiniCart />
        </>
    );
}
