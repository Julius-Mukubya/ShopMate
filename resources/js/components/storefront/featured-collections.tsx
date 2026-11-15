const collections = [
    {
        title: 'Trusted Sellers',
        description:
            'Shop with confidence from verified suppliers and brokers across Uganda.',
        image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800&h=600&fit=crop',
    },
    {
        title: 'Fast Delivery',
        description:
            'Get your orders delivered quickly to your doorstep anywhere in the country.',
        image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&h=600&fit=crop',
    },
    {
        title: 'Secure Payments',
        description:
            'Your transactions are protected with secure payment processing.',
        image: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?w=800&h=600&fit=crop',
    },
    {
        title: 'Quality Products',
        description:
            'Browse curated selections of high-quality products from top sellers.',
        image: 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=800&h=600&fit=crop',
    },
    {
        title: '24/7 Support',
        description:
            'Our customer support team is always ready to help you with any issues.',
        image: 'https://images.unsplash.com/photo-1463936575829-25148e1db1b8?w=800&h=600&fit=crop',
    },
];

export default function FeaturedCollections() {
    return (
        <section className="py-8 sm:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-6 sm:mb-8">
                    <h2 className="mb-1 text-xl font-bold text-gray-900 sm:mb-2 sm:text-2xl">
                        Why Choose ShopMate?
                    </h2>
                    <p className="text-sm text-gray-600 sm:text-base">
                        We make shopping easy, safe, and convenient for
                        everyone.
                    </p>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
                    {collections.map((collection) => (
                        <div
                            key={collection.title}
                            className="group block cursor-pointer"
                        >
                            <div className="relative mb-2.5 aspect-square overflow-hidden rounded-lg bg-white sm:mb-3">
                                <img
                                    src={collection.image}
                                    alt={collection.title}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                <button className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                                    <svg
                                        className="h-4 w-4 text-gray-600"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                                        />
                                    </svg>
                                </button>
                            </div>
                            <p className="mb-1 text-sm font-semibold text-gray-900">
                                {collection.title}
                            </p>
                            <p className="line-clamp-2 text-xs text-gray-600">
                                {collection.description}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
