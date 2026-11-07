interface SellerDisclosureProps {
  seller: string
  payee?: string
  fulfilledBy?: string
  verificationState: 'verified' | 'pending' | 'unverified'
  rating?: number
  reviewCount?: number
}

export default function SellerDisclosure({
  seller,
  payee,
  fulfilledBy,
  verificationState,
  rating,
  reviewCount,
}: SellerDisclosureProps) {
  const verificationColors = {
    verified: 'bg-green-100 text-green-700',
    pending: 'bg-yellow-100 text-yellow-700',
    unverified: 'bg-gray-100 text-gray-700',
  }

  const verificationLabels = {
    verified: 'Verified',
    pending: 'Pending Verification',
    unverified: 'Unverified',
  }

  return (
    <div className="border border-gray-200 rounded-lg p-4 bg-white">
      <h3 className="text-sm font-semibold text-gray-900 mb-3">Seller Information</h3>

      <div className="space-y-3">
        {/* Seller */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Sold by</p>
            <p className="text-sm font-medium text-gray-900">{seller}</p>
          </div>
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${verificationColors[verificationState]}`}>
            {verificationLabels[verificationState]}
          </span>
        </div>

        {/* Payee (if different from seller) */}
        {payee && payee !== seller && (
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Payee</p>
            <p className="text-sm font-medium text-gray-900">{payee}</p>
          </div>
        )}

        {/* Fulfillment party */}
        {fulfilledBy && fulfilledBy !== seller && (
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide">Fulfilled by</p>
            <p className="text-sm font-medium text-gray-900">{fulfilledBy}</p>
          </div>
        )}

        {/* Rating */}
        {rating !== undefined && (
          <div className="flex items-center gap-2">
            <div className="flex items-center">
              {[...Array(5)].map((_, i) => (
                <svg
                  key={i}
                  className={`w-4 h-4 ${i < Math.floor(rating) ? 'text-yellow-400' : 'text-gray-300'}`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
            <span className="text-sm text-gray-600">
              {rating.toFixed(1)} ({reviewCount?.toLocaleString()} reviews)
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
