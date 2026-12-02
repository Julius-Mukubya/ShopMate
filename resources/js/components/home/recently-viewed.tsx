import { useEffect, useState } from 'react';
import HomeSection from '@/components/home/home-section';
import ProductCard, {
    productGridClass,
} from '@/components/marketplace/product-card';
import type { ProductCardData } from '@/lib/shop';
import { viewedIds } from '@/lib/shopper';

/**
 * Products this shopper looked at on this device, with today's prices.
 * Nothing shows for a first visit.
 */
export default function RecentlyViewed({
    rowClass,
}: {
    /** Limits the grid to one row at each width. */
    rowClass: string;
}) {
    const [products, setProducts] = useState<ProductCardData[]>([]);

    useEffect(() => {
        const ids = viewedIds();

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
    }, []);

    if (products.length === 0) {
        return null;
    }

    return (
        <HomeSection title="Recently viewed">
            <div className={`${productGridClass} ${rowClass}`}>
                {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                ))}
            </div>
        </HomeSection>
    );
}
