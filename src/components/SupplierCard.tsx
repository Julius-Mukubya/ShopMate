import { Link } from 'react-router-dom'
import { Supplier } from '../data/mockSuppliers'

interface SupplierCardProps {
  supplier: Supplier
}

export default function SupplierCard({ supplier }: SupplierCardProps) {
  return (
    <Link to={`/suppliers/${supplier.id}`} className="group cursor-pointer block">
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
        {/* Full Image with overlay */}
        <div className="relative aspect-[4/3] bg-gray-100">
          <img src={supplier.logo} alt={supplier.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
          
          {/* Commission badge overlay */}
          <span className="absolute top-2 right-2 bg-black text-white text-xs px-3 py-1.5 rounded font-semibold">
            {supplier.commissionRate}% Commission
          </span>

          {/* Content on image */}
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <div className="flex items-start gap-2 mb-1">
              <h3 className="text-white font-bold group-hover:text-gray-200 transition-colors line-clamp-1">
                {supplier.name}
              </h3>
              {supplier.isVerified && (
                <svg className="w-4 h-4 text-white shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </div>
            
            <p className="text-gray-200 text-xs capitalize mb-1">{supplier.category.replace('-', ' ')}</p>

            <div className="flex items-center gap-1">
              <span className="text-yellow-400 text-xs">★</span>
              <span className="text-xs text-white font-medium">{supplier.rating.toFixed(1)}</span>
              <span className="text-xs text-gray-300">({supplier.reviewCount.toLocaleString()})</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  )
}
