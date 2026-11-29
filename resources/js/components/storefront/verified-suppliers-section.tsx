import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import SupplierCard from '@/components/marketplace/supplier-card';
import { mockSuppliers } from '@/data/mock-suppliers';

export default function VerifiedSuppliersSection() {
    const featuredSuppliers = mockSuppliers.slice(0, 4);

    return (
        <section className="py-10 sm:py-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-6 flex flex-col justify-between gap-3 sm:mb-8 sm:flex-row sm:items-end">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                            Top Verified Suppliers
                        </h2>
                        <p className="mt-1 text-sm text-gray-600 sm:text-base">
                            Shop directly from vetted wholesalers or apply as a
                            broker to earn commission on every order.
                        </p>
                    </div>
                    <Link
                        href="/suppliers"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-black hover:underline sm:text-base"
                    >
                        Explore all suppliers
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {featuredSuppliers.map((supplier) => (
                        <SupplierCard key={supplier.id} supplier={supplier} />
                    ))}
                </div>
            </div>
        </section>
    );
}
