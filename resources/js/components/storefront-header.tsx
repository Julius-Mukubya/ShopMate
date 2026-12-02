import DesktopHeader from '@/components/navigation/desktop-header';
import MobileHeader from '@/components/navigation/mobile-header';
import MiniCart from '@/components/cart/mini-cart';

type Props = {
    searchQuery?: string;
    /** Show the delivery location under the search bar on phones. */
    showLocation?: boolean;
};

/**
 * Phone and desktop headers are separate layouts. Both are rendered and CSS
 * shows one, so nothing jumps while the page loads.
 */
export default function StorefrontHeader({
    searchQuery = '',
    showLocation = false,
}: Props) {
    return (
        <>
            <MobileHeader
                searchQuery={searchQuery}
                showLocation={showLocation}
            />
            <DesktopHeader searchQuery={searchQuery} />
            <MiniCart />
        </>
    );
}
