import { useState } from 'react'
import { RequestOffer } from '../data/mockRequests'

interface OfferComparisonModalProps {
  offers: RequestOffer[]
  onClose: () => void
  onAccept: (offerId: number) => void
}

export default function OfferComparisonModal({ offers, onClose, onAccept }: OfferComparisonModalProps) {
  const [selectedOffers, setSelectedOffers] = useState<number[]>(offers.map(o => o.id))

  const toggleOffer = (offerId: number) => {
    setSelectedOffers(prev =>
      prev.includes(offerId) && prev.length > 1
        ? prev.filter(id => id !== offerId)
        : prev.includes(offerId)
        ? prev
        : [...prev, offerId]
    )
  }

  const comparisonOffers = offers.filter(o => selectedOffers.includes(o.id))

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Compare Offers</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4 sm:p-6">
          {/* Offer Selection */}
          <div className="mb-6">
            <p className="text-sm text-gray-600 mb-3">Select offers to compare:</p>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {offers.map((offer) => (
                <button
                  key={offer.id}
                  onClick={() => toggleOffer(offer.id)}
                  className={`px-3 sm:px-4 py-2 rounded-lg border-2 text-xs sm:text-sm font-medium transition-colors ${
                    selectedOffers.includes(offer.id)
                      ? 'border-black bg-black text-white'
                      : 'border-gray-300 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {offer.sellerName}
                </button>
              ))}
            </div>
          </div>

          {/* Comparison Table */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900 border-b">Criteria</th>
                  {comparisonOffers.map((offer) => (
                    <th key={offer.id} className="text-left py-3 px-4 text-sm font-semibold text-gray-900 border-b min-w-[200px]">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span>{offer.sellerName}</span>
                          {offer.isVerified && (
                            <svg className="w-4 h-4 text-black shrink-0" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                        <span className="text-xs text-gray-500 capitalize">{offer.sellerType}</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Price</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-900 border-b">UGX {offer.price}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Delivery Fee</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-900 border-b">UGX {offer.deliveryFee}</td>
                  ))}
                </tr>
                <tr className="bg-gray-50">
                  <td className="py-3 px-4 text-sm font-bold text-gray-900 border-b">Total Landed Cost</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm font-bold text-primary border-b">UGX {offer.totalLandedCost}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Delivery Time</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-900 border-b">{offer.deliveryTime}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Warranty</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-900 border-b">{offer.warranty}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Rating</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-900 border-b">
                      <span className="text-yellow-500">★</span> {offer.rating.toFixed(1)} ({offer.reviewCount.toLocaleString()})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Expiry Date</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-900 border-b">{offer.expiryDate}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-sm font-medium text-gray-700 border-b">Notes</td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-3 px-4 text-sm text-gray-600 border-b">{offer.notes}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-4 px-4"></td>
                  {comparisonOffers.map((offer) => (
                    <td key={offer.id} className="py-4 px-4">
                      <button
                        onClick={() => onAccept(offer.id)}
                        className="w-full bg-black text-white py-2 rounded-lg font-semibold hover:bg-gray-800 transition-colors"
                      >
                        Accept Offer
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
