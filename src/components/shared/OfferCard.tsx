import { Link } from 'react-router-dom'

interface OfferCardProps {
  image: string
  title: string
  price: string
  currency?: string
  seller: string
  sellerType?: 'supplier' | 'broker'
  isVerified?: boolean
  stock?: number | 'low' | 'out'
  deliveryEstimate?: string
  isSponsored?: boolean
  rating?: number
  reviewCount?: number
  productId?: number
}

export default function OfferCard({
  image,
  title,
  price,
  currency = 'UGX',
  seller,
  sellerType,
  isVerified,
  stock,
  deliveryEstimate,
  isSponsored,
  rating,
  reviewCount,
  productId,
}: OfferCardProps) {
  const stockStatus =
    stock === 'out'
      ? { label: 'Out of stock', color: 'text-red-600' }
      : stock === 'low'
      ? { label: 'Low stock', color: 'text-yellow-600' }
      : typeof stock === 'number'
      ? { label: `${stock} in stock`, color: 'text-green-600' }
      : null

  const CardInner = (
    <div className="group cursor-pointer bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
      {/* Image */}
      <div className="relative aspect-square bg-gray-100">
        <img src={image} alt={title} className="w-full h-full object-cover" />

        {/* Sponsored badge */}
        {isSponsored && (
          <span className="absolute top-2 left-2 bg-primary text-white text-xs px-2 py-1 rounded font-medium">
            Sponsored
          </span>
        )}

        {/* Stock status */}
        {stockStatus && (
          <span className={`absolute bottom-2 left-2 text-xs font-medium ${stockStatus.color}`}>
            {stockStatus.label}
          </span>
        )}

        {/* Wishlist button */}
        <button className="absolute top-2 right-2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
          <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
            />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="text-sm font-medium text-gray-900 mb-2 line-clamp-2">{title}</h3>

        <p className="text-lg font-bold text-primary mb-2">
          {currency} {price}
        </p>

        {/* Seller info */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs text-gray-600 truncate">{seller}</span>
          {sellerType && (
            <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded capitalize">
              {sellerType}
            </span>
          )}
          {isVerified && (
            <svg className="w-4 h-4 text-black shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </div>

        {/* Rating */}
        {rating !== undefined && (
          <div className="flex items-center gap-1 mb-2">
            <span className="text-yellow-500 text-xs">★</span>
            <span className="text-xs text-gray-600">
              {rating.toFixed(1)} ({reviewCount?.toLocaleString()})
            </span>
          </div>
        )}

        {/* Delivery estimate */}
        {deliveryEstimate && (
          <p className="text-xs text-gray-500 flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
              />
            </svg>
            {deliveryEstimate}
          </p>
        )}
      </div>
    </div>
  )

  if (productId) {
    return <Link to={`/product/${productId}`}>{CardInner}</Link>
  }

  return CardInner
}
