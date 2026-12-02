import type { ProductImage } from '@/types/product-detail';

/** Frontend fixtures for the fragrance at /product/3. No catalog records change. */
export const fragrancePreview = {
    images: [
        {
            url: '/images/product-detail/coco-noir-front.jpg',
            thumbnail: '/images/product-detail/coco-noir-front.jpg',
            alt: 'Black COCO NOIR perfume bottle, front view',
        },
        {
            url: '/images/product-detail/coco-noir-packaging.jpg',
            thumbnail: '/images/product-detail/coco-noir-packaging.jpg',
            alt: 'COCO NOIR perfume bottle with its black and gold packaging',
        },
        {
            url: '/images/product-detail/coco-noir-lifestyle.webp',
            thumbnail: '/images/product-detail/coco-noir-lifestyle.webp',
            alt: 'COCO NOIR perfume bottle styled with red flowers',
        },
    ] satisfies ProductImage[],
    rating: 4.8,
    reviewCount: 24,
    ratingBreakdown: [19, 5, 0, 0, 0],
    notes: [
        {
            label: 'First impression',
            name: 'Bright & fresh',
            detail: 'Bergamot · Grapefruit',
        },
        {
            label: 'At the heart',
            name: 'Soft & floral',
            detail: 'Rose · Jasmine',
        },
        {
            label: 'The lasting note',
            name: 'Warm & inviting',
            detail: 'Patchouli · Tonka bean',
        },
    ],
    reviews: [
        {
            id: 1,
            author: 'Patricia N.',
            initials: 'PN',
            date: '18 Nov 2026',
            rating: 5,
            title: 'My new everyday favourite',
            comment:
                'Warm without being overpowering. The bottle came well protected and looks lovely on my dressing table.',
            size: '100 ml',
            photo: '/images/product-detail/coco-noir-lifestyle.webp',
        },
        {
            id: 2,
            author: 'Aisha K.',
            initials: 'AK',
            date: '12 Nov 2026',
            rating: 5,
            title: 'A lovely gift',
            comment:
                'Bought this as a birthday gift. Beautiful packaging and a rich, elegant scent. The seller was helpful with my questions.',
            size: '50 ml',
            photo: '/images/product-detail/coco-noir-packaging.jpg',
        },
    ],
};

export const previewDelivery = {
    Kampala: { estimate: '1–2 business days', fee: 5000 },
    Entebbe: { estimate: '2–3 business days', fee: 8000 },
    Jinja: { estimate: '2–4 business days', fee: 10000 },
    Mbarara: { estimate: '3–5 business days', fee: 12000 },
};

export type DeliveryTown = keyof typeof previewDelivery;

function photo(file: string, alt: string): ProductImage {
    const url = `/images/product-detail/${file}`;
    return { url, thumbnail: url, alt };
}

/** Matching photo sets for all six current sample products, used only here. */
export const productPreviewGalleries: Record<number, ProductImage[]> = {
    1: [
        photo(
            'no5-lifestyle.webp',
            'CHANEL N°5 perfume bottle against a blue background',
        ),
        photo(
            'no5-packaging.png',
            'CHANEL N°5 perfume bottle with its original packaging',
        ),
    ],
    2: [
        photo('sofa-front.jpg', 'Grey L-shaped sofa, full view'),
        photo(
            'sofa-storage.jpg',
            'The same grey sofa with the chaise storage compartment open',
        ),
    ],
    3: fragrancePreview.images,
    4: [
        photo(
            'cookware-1.jpg',
            'Complete twelve-piece stainless steel cookware set',
        ),
        photo(
            'cookware-2.jpg',
            'Close view of the covered sauté pan from the cookware set',
        ),
    ],
    5: [
        photo('oven-clean.jpg', 'Stainless steel countertop oven, front view'),
        photo(
            'oven-front.webp',
            'Countertop oven packaging showing cooking functions',
        ),
        photo(
            'oven-detail.webp',
            'Countertop oven packaging showing the interior rack and controls',
        ),
    ],
    6: [
        photo(
            'toaster-side.jpg',
            'Black two-slice toaster with chrome controls',
        ),
        photo(
            'toaster-profile.jpg',
            'Side view of the same black two-slice toaster',
        ),
    ],
};
