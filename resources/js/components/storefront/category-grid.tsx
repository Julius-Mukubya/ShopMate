import { Link } from '@inertiajs/react';
import { marketplaceCategories } from '@/data/categories';

export default function CategoryGrid() {
    const featuredCategories = marketplaceCategories.slice(0, 8);

    return (
        <section className="py-8 sm:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-4 flex items-center justify-between gap-4 sm:mb-6">
                    <h2 className="text-xl font-bold text-gray-900 sm:text-2xl">
                        Shop by Category
                    </h2>
                    <Link
                        href="/categories"
                        className="text-sm font-semibold whitespace-nowrap text-black hover:underline sm:text-base"
                    >
                        View all →
                    </Link>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
                    {featuredCategories.map((category) => (
                        <Link
                            key={category.id}
                            href={`/category/${category.id}`}
                            className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-lg"
                        >
                            <img
                                src={category.image}
                                alt={category.name}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                            />
                            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 sm:p-4">
                                <h3 className="text-sm font-bold text-white sm:text-base lg:text-lg">
                                    {category.name}
                                </h3>
                            </div>
                        </Link>
                    ))}
                </div>
            </div>
        </section>
    );
}
