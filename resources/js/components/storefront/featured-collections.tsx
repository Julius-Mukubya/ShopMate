import { Award, BadgeCheck, Headset, Lock, Truck } from 'lucide-react';

const collections = [
    {
        title: 'Trusted Sellers',
        description:
            'Shop with confidence from verified suppliers and brokers across Uganda.',
        icon: BadgeCheck,
    },
    {
        title: 'Fast Delivery',
        description:
            'Get your orders delivered quickly to your doorstep anywhere in the country.',
        icon: Truck,
    },
    {
        title: 'Secure Payments',
        description:
            'Your transactions are protected with secure payment processing.',
        icon: Lock,
    },
    {
        title: 'Quality Products',
        description:
            'Browse curated selections of high-quality products from top sellers.',
        icon: Award,
    },
    {
        title: '24/7 Support',
        description:
            'Our customer support team is always ready to help you with any issues.',
        icon: Headset,
    },
];

export default function FeaturedCollections() {
    return (
        <section id="why-shopmate" className="py-8 sm:py-12">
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
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {collections.map((collection) => {
                        const Icon = collection.icon;
                        return (
                            <div
                                key={collection.title}
                                className="rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md"
                            >
                                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-primary">
                                    <Icon className="h-6 w-6" />
                                </div>
                                <h3 className="mb-1.5 text-sm font-semibold text-gray-900">
                                    {collection.title}
                                </h3>
                                <p className="text-xs leading-relaxed text-gray-600">
                                    {collection.description}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
