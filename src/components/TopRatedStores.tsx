const stores = [
  {
    name: 'Élair Parfumerie',
    rating: 4.8,
    reviews: 15000,
    image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=200&h=200&fit=crop',
    color: 'bg-black',
  },
  {
    name: 'Velina',
    rating: 4.6,
    reviews: 12400,
    image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=200&h=200&fit=crop',
    color: 'bg-gray-800',
  },
  {
    name: 'The Nuelle',
    rating: 4.7,
    reviews: 4700,
    image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=200&h=200&fit=crop',
    color: 'bg-gray-900',
  },
  {
    name: 'KICKSYNC',
    rating: 4.7,
    reviews: 7600,
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=200&h=200&fit=crop',
    color: 'bg-gray-700',
  },
]

export default function TopRatedStores() {
  return (
    <section className="py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Top Rated Stores <span className="text-yellow-500">🏆</span>
          </h2>
          <p className="text-gray-600">Shop with confidence from our most trusted and highest-rated sellers.</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {stores.map((store) => (
            <div key={store.name} className="group cursor-pointer">
              <div className="relative aspect-square mb-4 overflow-hidden rounded-lg bg-gray-100">
                <img
                  src={store.image}
                  alt={store.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="flex items-center gap-3">
                <div className={`${store.color} w-10 h-10 rounded-full flex items-center justify-center text-white font-bold`}>
                  {store.name[0]}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{store.name}</h3>
                  <div className="flex items-center gap-1">
                    <span className="text-yellow-500 text-xs">★</span>
                    <span className="text-xs text-gray-600">{store.rating} ({(store.reviews / 1000).toFixed(1)}k Reviews)</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
