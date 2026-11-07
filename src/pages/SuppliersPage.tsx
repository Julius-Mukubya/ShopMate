import { useState } from 'react'
import SupplierCard from '../components/SupplierCard'
import { mockSuppliers } from '../data/mockSuppliers'

const categories = [
  { id: 'all', name: 'All Categories' },
  { id: 'skincare', name: 'Skincare & Beauty' },
  { id: 'gadget', name: 'Gadgets & Electronics' },
  { id: 'home-living', name: 'Home & Living' },
  { id: 'groceries', name: 'Groceries' },
  { id: 'baby-kids', name: 'Baby & Kids' },
  { id: 'fashion', name: 'Fashion' },
]

export default function SuppliersPage() {
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [sortBy, setSortBy] = useState('rating')

  const filteredSuppliers = mockSuppliers
    .filter(s => selectedCategory === 'all' || s.category === selectedCategory)
    .sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating
      if (sortBy === 'commission') return b.commissionRate - a.commissionRate
      if (sortBy === 'products') return b.totalProducts - a.totalProducts
      return 0
    })

  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <div className="relative py-12 sm:h-64 bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden flex items-center justify-center">
        <div className="flex flex-col items-center justify-center text-black text-center px-4">
          <h1 className="text-2xl sm:text-4xl font-bold mb-3 sm:mb-4">Become a Broker</h1>
          <p className="text-sm sm:text-lg max-w-2xl text-gray-700">
            Partner with verified suppliers and earn commission on every sale. Choose your preferred suppliers and start selling today.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8">
        {/* Category Filters & Sort */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sm:mb-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-black text-white'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
            <span className="text-sm text-gray-600">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-gray-300 px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-black"
            >
              <option value="rating">Highest Rating</option>
              <option value="commission">Highest Commission</option>
              <option value="products">Most Products</option>
            </select>
          </div>
        </div>

        {/* Suppliers Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSuppliers.map((supplier) => (
            <SupplierCard key={supplier.id} supplier={supplier} />
          ))}
        </div>

        {filteredSuppliers.length === 0 && (
          <div className="text-center py-16">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No suppliers found</h3>
            <p className="text-gray-600">Try adjusting your filters</p>
          </div>
        )}
      </div>
    </div>
  )
}
