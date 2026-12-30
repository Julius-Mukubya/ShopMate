import HomeSection from '@/components/home/home-section';
import Carousel from '@/components/marketplace/carousel';
import ProductCard from '@/components/marketplace/product-card';
import { useViewedProducts } from '@/lib/shopper';

/**
 * Products this shopper looked at on this device, with today's prices.
 * Nothing shows for a first visit.
 */
export default function RecentlyViewed({
    exclude,
    minimum,
    compact = false,
}: {
    /** Products already in another row on the page. */
    exclude: number[];
    minimum: number;
    compact?: boolean;
}) {
    const products = useViewedProducts(exclude);

    if (products.length < minimum) {
        return null;
    }

    return (
        <HomeSection title="Recently viewed" compact={compact}>
            <Carousel label="Recently viewed" size="products">
                {products.map((product) => (
                    <li key={product.key}>
                        <ProductCard product={product} />
                    </li>
                ))}
            </Carousel>
        </HomeSection>
    );
}
