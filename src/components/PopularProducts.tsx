import { Link } from 'react-router-dom'

const popularProducts = [
  {
    id: 1,
    name: 'Élair Signature Eau de Parfum 100ml',
    price: '320,000',
    rating: 5.0,
    reviews: 1500,
    image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=400&h=400&fit=crop',
  },
  {
    id: 2,
    name: 'Modern L-Shaped Sectional Sofa',
    price: '7,900,000',
    rating: 4.7,
    reviews: 2600,
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&h=400&fit=crop',
  },
  {
    id: 3,
    name: 'Amber Silk Signature Scent',
    price: '799,000',
    rating: 4.6,
    reviews: 2300,
    image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=400&h=400&fit=crop',
  },
  {
    id: 4,
    name: 'ChefMate™ 12-Piece Premium Cookware',
    price: '1,580,000',
    rating: 4.7,
    reviews: 1800,
    image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=400&fit=crop',
  },
  {
    id: 5,
    name: 'MaxiCook Oven Pro 50L Digital',
    price: '2,350,000',
    rating: 4.6,
    reviews: 2800,
    image: 'https://images.unsplash.com/photo-1574269909862-7e1d70bb8078?w=400&h=400&fit=crop',
  },
  {
    id: 6,
    name: 'ToastMate Classic 2-Slice Toaster',
    price: '399,000',
    rating: 4.8,
    reviews: 918,
    image: 'https://images.unsplash.com/photo-1585659722983-3a675dabf23d?w=400&h=400&fit=crop',
  },
]

export default function PopularProducts() {
  return (
    <section className="py-8 sm:py-12 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1 sm:mb-2">
              Popular Products <span className="text-orange-500">🔥</span>
            </h2>
            <p className="text-sm sm:text-base text-gray-600">Discover what everyone's buying right now — bestsellers loved by our community.</p>
          </div>
          <Link to="/products" className="text-primary font-semibold hover:underline whitespace-nowrap text-sm sm:text-base">
            View all →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
          {popularProducts.map((product) => (
            <Link key={product.id} to={`/product/${product.id}`} className="group cursor-pointer block">
              <div className="relative aspect-square mb-2.5 sm:mb-3 overflow-hidden rounded-lg bg-white">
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
              <p className="text-xs text-gray-600 mb-1.5 sm:mb-2 line-clamp-2">{product.name}</p>
              <div className="flex items-center gap-1">
                <span className="text-yellow-500 text-xs">★</span>
                <span className="text-xs text-gray-600">{product.rating} ({product.reviews.toLocaleString()})</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
