import { BadgeCheck, ShieldCheck, Smartphone, Truck } from 'lucide-react';

const highlights = [
    {
        icon: Smartphone,
        title: 'MoMo & Card Checkout',
        description:
            'Pay seamlessly with MTN MoMo, Airtel Money, or Visa/Mastercard via Flutterwave.',
    },
    {
        icon: Truck,
        title: 'Delivered by the Seller',
        description:
            'The shop that holds the stock packs and delivers your order.',
    },
    {
        icon: ShieldCheck,
        title: 'Reviewed Listings',
        description:
            'Products are checked before they appear. Verified shops carry a badge.',
    },
    {
        icon: BadgeCheck,
        title: 'Earn as a Broker',
        description: 'Resell supplier products and earn the markup you add.',
    },
];

export default function MarketplaceHighlights() {
    return (
        <section className="border-b border-slate-200 bg-slate-50 py-6 sm:py-8">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {highlights.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div
                                key={item.title}
                                className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                            >
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                                    <Icon className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-semibold text-gray-900">
                                        {item.title}
                                    </h3>
                                    <p className="mt-0.5 text-xs leading-relaxed text-gray-600">
                                        {item.description}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
