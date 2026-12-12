import { useEffect, useState } from 'react';
import HomeSection from '@/components/home/home-section';
import Carousel from '@/components/marketplace/carousel';
import ProductCard from '@/components/marketplace/product-card';
import type { ProductCardData } from '@/lib/shop';
import { viewedIds } from '@/lib/shopper';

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
    const [products, setProducts] = useState<ProductCardData[]>([]);
    const excluded = exclude.join(',');

    useEffect(() => {
        const skip = new Set(excluded.split(',').map(Number));
        const ids = viewedIds().filter((id) => !skip.has(id));

        if (ids.length === 0) return;

        const controller = new AbortController();
        fetch(`/recently-viewed?ids=${ids.join(',')}`, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => (response.ok ? response.json() : []))
            .then((cards: ProductCardData[]) => setProducts(cards))
            .catch(() => {});

        return () => controller.abort();
    }, [excluded]);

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
