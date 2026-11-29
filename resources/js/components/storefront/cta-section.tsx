import { Link, usePage } from '@inertiajs/react';

export default function CTASection() {
    const page = usePage<{ auth?: { user?: { role?: string } | null } }>();
    const user = page.props.auth?.user;
    return (
        <div className="mx-auto mt-12 mb-12 max-w-7xl px-4 sm:mt-20 sm:px-6 lg:px-8">
            <section className="relative overflow-hidden rounded-xl py-12 sm:py-16">
                <div
                    className="absolute inset-0 bg-cover bg-center"
                    style={{
                        backgroundImage:
                            'url(https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=1600&h=700&fit=crop)',
                    }}
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/60 to-black/45" />
                <div className="relative z-10 px-4 text-center sm:px-6 lg:px-8">
                    <h2 className="mb-3 text-2xl font-bold text-white sm:mb-4 sm:text-3xl md:text-4xl">
                        Ready to Start Shopping?
                    </h2>
                    <p className="mx-auto mb-6 max-w-2xl text-sm text-gray-200 sm:mb-8 sm:text-lg">
                        Join thousands of satisfied customers across Uganda.
                        Find the best deals from verified sellers and trusted
                        brokers.
                    </p>
                    <div className="flex flex-col justify-center gap-3 sm:flex-row sm:gap-4">
                        <Link
                            href="/products"
                            className="rounded-lg bg-white px-8 py-3 font-semibold text-gray-900 transition-colors hover:bg-gray-100"
                        >
                            Browse Products
                        </Link>
                        <Link
                            href={
                                user
                                    ? user.role === 'customer'
                                        ? '/suppliers'
                                        : '/dashboard'
                                    : '/register'
                            }
                            className="rounded-lg border-2 border-white px-8 py-3 font-semibold text-white transition-colors hover:bg-white hover:text-gray-900"
                        >
                            {user
                                ? user.role === 'customer'
                                    ? 'Become a Broker'
                                    : 'Open Workspace'
                                : 'Become a Seller'}
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}
