import { Award, BadgeCheck, Headset, Lock, Truck } from 'lucide-react';

const collections = [
    {
        title: 'Local Sellers',
        description: 'Buy from shops and brokers across Uganda.',
        icon: BadgeCheck,
    },
    {
        title: 'Seller Delivery',
        description: 'Each seller arranges delivery of its own orders.',
        icon: Truck,
    },
    {
        title: 'Secure Payments',
        description: 'Payments are processed by Flutterwave.',
        icon: Lock,
    },
    {
        title: 'Reviewed Products',
        description: 'New listings are checked before they are published.',
        icon: Award,
    },
    {
        title: 'Help',
        description: 'Report a problem with an order from your orders page.',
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
