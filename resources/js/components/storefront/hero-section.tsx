import { Link, usePage } from '@inertiajs/react';

export default function HeroSection() {
    const page = usePage<{ auth?: { user?: { role?: string } | null } }>();
    const user = page.props.auth?.user;
    return (
        <section className="relative flex min-h-[380px] items-center overflow-hidden py-12 sm:h-[450px] lg:h-[500px]">
            {/* Background Image */}
            <div
                className="absolute inset-0 bg-cover bg-center"
                style={{
                    backgroundImage:
                        'url(https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=1920&h=1080&fit=crop)',
                }}
            />

            {/* Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-black/30" />

            {/* Content */}
            <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="max-w-2xl text-white">
                    <h1 className="mb-4 text-3xl leading-tight font-bold sm:mb-6 sm:text-4xl lg:text-5xl">
                        Uganda's Multi-Vendor Marketplace
                    </h1>
                    <p className="mb-6 text-base leading-relaxed text-gray-100 sm:mb-8 sm:text-lg lg:text-xl">
                        Buy, sell, and broker products across Kampala and
                        beyond. Connect with verified suppliers and trusted
                        brokers.
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
                        <Link
                            href="/products"
                            className="rounded-lg bg-primary px-6 py-3 text-center font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 sm:px-8"
                        >
                            Start Shopping
                        </Link>
                        <Link
                            href={
                                user
                                    ? user.role === 'customer'
                                        ? '/orders'
                                        : '/dashboard'
                                    : '/register'
                            }
                            className="rounded-lg bg-white/90 px-6 py-3 text-center font-semibold text-gray-900 transition-colors hover:bg-white sm:px-8"
                        >
                            {user
                                ? user.role === 'customer'
                                    ? 'My Orders'
                                    : 'Open Workspace'
                                : 'Become a Seller'}
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    );
}
