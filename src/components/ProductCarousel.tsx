interface ProductCarouselProps {
  title: string
  subtitle: string
}

const products = [
  {
    name: 'Modern L-Shaped Sectional Sofa',
    price: '7,900,000',
    rating: 4.7,
    reviews: 2600,
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&h=400&fit=crop',
  },
  {
    name: 'AuraTouch Smart Bedside Lamp',
    price: '495,000',
    rating: 4.9,
    reviews: 1200,
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&h=400&fit=crop',
  },
  {
    name: 'SleepWell Compact Spring',
    price: '1,595,000',
    rating: 4.5,
    reviews: 910,
    image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=400&h=400&fit=crop',
  },
  {
    name: 'Scandinavian Wooden Frame Sofa',
    price: '4,200,000',
    rating: 4.6,
    reviews: 380,
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&h=400&fit=crop',
  },
  {
    name: 'AquaLux Rain Shower Set Pro',
    price: '1,350,000',
    rating: 5.0,
    reviews: 670,
    image: 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=400&h=400&fit=crop',
  },
  {
    name: 'ChefMate™ 12-Piece Premium Cookware',
    price: '1,580,000',
    rating: 4.7,
    reviews: 1800,
    image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=400&fit=crop',
  },
]

export default function ProductCarousel({ title, subtitle }: ProductCarouselProps) {
  return (
    <section className="py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{title}</h2>
          <p className="text-gray-600">{subtitle}</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {products.map((product) => (
            <div key={product.name} className="group cursor-pointer">
              <div className="relative aspect-square mb-3 overflow-hidden rounded-lg bg-gray-100">
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <button className="absolute top-2 right-2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                </button>
              </div>
              <p className="text-sm font-semibold text-gray-900 mb-1">UGX {product.price}</p>
              <p className="text-xs text-gray-600 mb-2 line-clamp-2">{product.name}</p>
              <div className="flex items-center gap-1">
                <span className="text-yellow-500 text-xs">★</span>
                <span className="text-xs text-gray-600">{product.rating} ({product.reviews.toLocaleString()})</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
