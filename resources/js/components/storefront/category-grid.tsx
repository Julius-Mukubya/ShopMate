import { Link } from '@inertiajs/react';

const categories = [
    {
        id: 'skincare',
        name: 'SKINCARE',
        image: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=400&h=300&fit=crop',
    },
    {
        id: 'home-living',
        name: 'HOME & LIVING',
        image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=400&h=300&fit=crop',
    },
    {
        id: 'gadget',
        name: 'GADGET',
        image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&h=300&fit=crop',
    },
    {
        id: 'groceries',
        name: 'GROCERIES',
        image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&h=300&fit=crop',
    },
    {
        id: 'baby-kids',
        name: 'BABY & KIDS',
        image: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=400&h=300&fit=crop',
    },
    {
        id: 'hobbies',
        name: 'HOBBIES',
        image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&h=300&fit=crop',
    },
    {
        id: 'pet-supplies',
        name: 'PET SUPPLIES',
        image: 'https://images.unsplash.com/photo-1450778869180-41d0601e046e?w=400&h=300&fit=crop',
    },
    {
        id: 'fashion',
        name: 'FASHION',
        image: 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=400&h=300&fit=crop',
    },
];

export default function CategoryGrid() {
    return (
        <section className="py-8 sm:py-12">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <h2 className="mb-4 text-xl font-bold text-gray-900 sm:mb-6 sm:text-2xl">
                    Shop by Category
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
                    {categories.map((category) => (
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
