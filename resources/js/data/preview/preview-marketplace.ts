/**
 * ILLUSTRATIVE PREVIEW DATA. None of these products or shops exist.
 *
 * It only fills the homepage while the real catalogue is empty:
 *   - on only when VITE_HOME_PREVIEW is "true" at build time (off by default);
 *   - never sent to the server and never stored;
 *   - ids are strings, so a preview item cannot be passed to anything that
 *     takes a real product id, such as the cart, wishlist or checkout.
 *
 * To remove the preview completely, delete this file, the preview
 * illustrations, components/home/preview.tsx and its use in pages/home.tsx.
 */

export type PreviewProduct = {
    id: `preview-${string}`;
    name: string;
    price: number;
    shop: string;
    location: string;
    category: string;
    image: string;
};

export type PreviewShop = {
    id: `preview-shop-${string}`;
    name: string;
    location: string;
    cover: string;
    previews: string[];
};

/** Call only when the preview is on; see pages/home.tsx. */
export function previewMarketplace(): {
    products: PreviewProduct[];
    shops: PreviewShop[];
} {
    const art = (path: string) => `/images/illustrations/${path}.svg`;

    const shops = {
        tech: { name: 'Nile Tech Corner', location: 'Kampala Central' },
        style: { name: 'Pearl Style House', location: 'Ntinda' },
        home: { name: 'Savanna Home Living', location: 'Wandegeya' },
        fresh: { name: 'Green Basket Mart', location: 'Mukono' },
        tools: { name: 'Equator Tool Yard', location: 'Jinja' },
    };

    function product(
        image: string,
        name: string,
        price: number,
        shop: keyof typeof shops,
        category: string,
    ): PreviewProduct {
        return {
            id: `preview-${image}`,
            name,
            price,
            shop: shops[shop].name,
            location: shops[shop].location,
            category,
            image: art(`products/${image}`),
        };
    }

    /** In the order they appear as "New arrivals", mixed across categories. */
    const previewProducts: PreviewProduct[] = [
        product(
            'phone-blue',
            'Smartphone 6.5" display, 128GB',
            620000,
            'tech',
            'gadget',
        ),
        product(
            'sneakers-white',
            'Everyday white sneakers',
            95000,
            'style',
            'fashion',
        ),
        product(
            'air-fryer',
            'Air fryer, 4 litre basket',
            235000,
            'home',
            'home-living',
        ),
        product(
            'headphones',
            'Wireless over-ear headphones',
            145000,
            'tech',
            'gadget',
        ),
        product('handbag', 'Leather-look handbag', 85000, 'style', 'fashion'),
        product(
            'grocery-basket',
            'Fresh produce basket',
            48000,
            'fresh',
            'groceries',
        ),
        product(
            'smartwatch',
            'Smartwatch with fitness tracking',
            180000,
            'tech',
            'gadget',
        ),
        product(
            'sofa',
            'Two-seater fabric sofa',
            850000,
            'home',
            'home-living',
        ),
        product(
            'drill',
            'Cordless power drill',
            210000,
            'tools',
            'tools-hardware',
        ),
        product(
            'skincare-set',
            'Daily skincare set, 3 pieces',
            68000,
            'style',
            'skincare',
        ),
        product(
            'television',
            '43" Full HD television',
            890000,
            'tech',
            'gadget',
        ),
        product('laptop', '14" laptop, 8GB RAM', 1750000, 'tech', 'gadget'),
        product(
            'earbuds',
            'Wireless earbuds with case',
            65000,
            'tech',
            'gadget',
        ),
        product(
            'phone-coral',
            'Smartphone dual camera, 64GB',
            430000,
            'tech',
            'gadget',
        ),
        product('dress', 'Flared occasion dress', 78000, 'style', 'fashion'),
        product(
            'tshirt',
            'Cotton T-shirt, assorted sizes',
            25000,
            'style',
            'fashion',
        ),
        product(
            'backpack',
            'Padded laptop backpack',
            72000,
            'style',
            'fashion',
        ),
        product(
            'sneakers-red',
            'Running shoes, red',
            110000,
            'style',
            'fashion',
        ),
        product(
            'blender',
            'Kitchen blender, 1.5 litre',
            98000,
            'home',
            'home-living',
        ),
        product(
            'kettle',
            'Electric kettle, 1.8 litre',
            52000,
            'home',
            'home-living',
        ),
        product('chair', 'Padded accent chair', 260000, 'home', 'home-living'),
        product('lamp', 'Bedside table lamp', 45000, 'home', 'home-living'),
        product(
            'vase-plant',
            'Planter with indoor plant',
            38000,
            'home',
            'home-living',
        ),
        product(
            'rice-oil',
            'Rice 5kg and cooking oil',
            54000,
            'fresh',
            'groceries',
        ),
        product('lotion', 'Body lotion, 500ml', 18000, 'fresh', 'skincare'),
        product(
            'baby-bottle',
            'Baby feeding bottle',
            15000,
            'fresh',
            'baby-kids',
        ),
        product(
            'baby-onesie',
            'Soft cotton baby onesie',
            22000,
            'style',
            'baby-kids',
        ),
        product(
            'toolbox',
            'Household toolbox set',
            125000,
            'tools',
            'tools-hardware',
        ),
    ];

    const thumbnails = (...names: string[]) =>
        names.map((name) => art(`products/${name}`));

    const previewShops: PreviewShop[] = [
        {
            id: 'preview-shop-tech',
            ...shops.tech,
            cover: art('shops/tech'),
            previews: thumbnails('phone-blue', 'laptop', 'headphones'),
        },
        {
            id: 'preview-shop-style',
            ...shops.style,
            cover: art('shops/style'),
            previews: thumbnails('dress', 'handbag', 'sneakers-white'),
        },
        {
            id: 'preview-shop-home',
            ...shops.home,
            cover: art('shops/home'),
            previews: thumbnails('sofa', 'blender', 'lamp'),
        },
        {
            id: 'preview-shop-fresh',
            ...shops.fresh,
            cover: art('shops/fresh'),
            previews: thumbnails('grocery-basket', 'rice-oil', 'lotion'),
        },
        {
            id: 'preview-shop-tools',
            ...shops.tools,
            cover: art('shops/tools'),
            previews: thumbnails('drill', 'toolbox', 'kettle'),
        },
    ];

    return { products: previewProducts, shops: previewShops };
}
