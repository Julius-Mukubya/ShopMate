import { useState } from 'react'
import OfferCard from '../components/shared/OfferCard'
import { categoryData } from '../data/categoryProducts'

const allProducts = Object.values(categoryData).flatMap(cat => cat.products)

export default function ProductsPage() {
  const [showFilters, setShowFilters] = useState(false)

  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <div className="relative py-12 sm:h-64 bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden flex items-center justify-center">
        <img
          src={allProducts[0]?.image}
          alt="All Products"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="relative z-10 flex flex-col items-center justify-center text-black text-center px-4">
          <h1 className="text-2xl sm:text-4xl font-bold mb-2 sm:mb-4">All Products</h1>
          <p className="text-sm sm:text-lg max-w-2xl">
            Discover our complete collection of products from trusted sellers across Uganda.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8">
        {/* Filters Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mr-2">All Products ({allProducts.length})</h2>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="bg-gray-900 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              {showFilters ? '‹ Hide filters' : 'Filters'}
            </button>
            <button className="border border-gray-300 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
              Popular
            </button>
            <button className="border border-gray-300 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
              Newest
            </button>
            <button className="border border-gray-300 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
              Free Shipping
            </button>
          </div>
          <select className="border border-gray-300 px-4 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary w-full md:w-auto">
            <option>Sort by Featured</option>
            <option>Price: Low to High</option>
            <option>Price: High to Low</option>
            <option>Top Rated</option>
          </select>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
          {/* Sidebar Filters */}
          {showFilters && (
            <aside className="w-full lg:w-64 shrink-0 bg-gray-50 lg:bg-transparent p-4 lg:p-0 rounded-xl border border-gray-200 lg:border-0">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-6">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center justify-between">
                    Price Range
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </h3>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Under UGX 50,000</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                      <span className="text-sm text-gray-700">UGX 50,000 - 100,000</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Over UGX 100,000</span>
                    </label>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center justify-between">
                    Seller Type
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </h3>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Verified Sellers</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Suppliers</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                      <span className="text-sm text-gray-700">Brokers</span>
                    </label>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center justify-between">
                    Ratings
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </h3>
                  <div className="space-y-2">
                    {[4, 3, 2].map((rating) => (
                      <label key={rating} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" className="w-4 h-4 rounded border-gray-300" />
                        <span className="text-sm text-gray-700">{rating}+ Stars</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          )}

          {/* Product Grid */}
          <div className="flex-1 min-w-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-6">
              {allProducts.map((product) => (
                <OfferCard
                  key={product.id}
                  image={product.image}
                  title={product.name}
                  price={product.price}
                  currency="UGX"
                  seller={product.seller}
                  isVerified={product.isVerified}
                  stock={product.stock}
                  deliveryEstimate={product.deliveryEstimate}
                  rating={product.rating}
                  reviewCount={product.reviews}
                  productId={product.id}
                />
              ))}
            </div>

            {/* Pagination */}
            <div className="mt-10 sm:mt-12 flex flex-wrap items-center justify-center gap-2">
              <button className="px-3 sm:px-4 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-1 sm:gap-2">
                ← Previous
              </button>
              {[1, 2, 3, 4, 5].map((page) => (
                <button
                  key={page}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                    page === 1 ? 'bg-primary text-white' : 'border border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {page}
                </button>
              ))}
              <span className="px-1 sm:px-2">...</span>
              <button className="px-3 sm:px-4 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors flex items-center gap-1 sm:gap-2">
                Next →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
