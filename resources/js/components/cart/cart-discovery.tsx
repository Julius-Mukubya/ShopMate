import { useEffect, useState } from 'react';
import Carousel from '@/components/marketplace/carousel';
import ProductCard from '@/components/marketplace/product-card';
import type { ProductCardData } from '@/lib/shop';
import { viewedIds } from '@/lib/shopper';

function Row({
    title,
    products,
}: {
    title: string;
    products: ProductCardData[];
}) {
    return (
        <section aria-label={title} className="mt-8">
            <h2 className="mb-2 text-sm font-semibold text-ink">{title}</h2>
            <Carousel label={title} size="products">
                {products.map((product) => (
                    <li key={product.key}>
                        <ProductCard product={product} />
                    </li>
                ))}
            </Carousel>
        </section>
    );
}

function useCards(url: string | null): ProductCardData[] {
    const [cards, setCards] = useState<ProductCardData[]>([]);

    useEffect(() => {
        if (url === null) return;

        const controller = new AbortController();
        fetch(url, {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => (response.ok ? response.json() : []))
            .then((data: ProductCardData[]) => setCards(data))
            .catch(() => {});

        return () => controller.abort();
    }, [url]);

    return url === null ? [] : cards;
}

/**
 * Below the checkout button: what this customer looked at, and what other
 * customers looked at too. Each row appears only when real data backs it.
 */
export default function CartDiscovery({
    cartProductIds,
}: {
    cartProductIds: number[];
}) {
    const inCart = new Set(cartProductIds);
    const own = viewedIds().filter((id) => !inCart.has(id));
    const recently = useCards(
        own.length > 0 ? `/recently-viewed?ids=${own.join(',')}` : null,
    );
    const also = useCards(
        cartProductIds.length > 0
            ? `/also-viewed?ids=${cartProductIds.join(',')}`
            : null,
    );

    return (
        <>
            {recently.length > 0 && (
                <Row title="Recently viewed" products={recently} />
            )}
            {also.length > 0 && (
                <Row title="Customers also viewed" products={also} />
            )}
        </>
    );
}
