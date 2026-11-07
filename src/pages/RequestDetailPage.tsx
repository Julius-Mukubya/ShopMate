import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { mockRequests } from '../data/mockRequests'
import OfferComparisonModal from '../components/OfferComparisonModal'

export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showCompareModal, setShowCompareModal] = useState(false)
  
  const request = mockRequests.find(r => r.id === Number(id))

  if (!request) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Request not found</h1>
        <Link to="/requests" className="text-primary hover:underline">
          ← Back to My Requests
        </Link>
      </div>
    )
  }

  const handleAcceptOffer = (offerId: number) => {
    console.log('Accepted offer:', offerId)
    setShowCompareModal(false)
    navigate('/checkout')
  }

  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <div className="relative py-12 sm:h-64 bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden flex items-center justify-center">
        <div className="flex flex-col items-center justify-center text-black text-center px-4">
          <h1 className="text-2xl sm:text-4xl font-bold mb-2 sm:mb-4">{request.title}</h1>
          <p className="text-sm sm:text-lg max-w-2xl">
            Review offers and choose the best deal for your request.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8">
        <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Left Column - Request Details */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 sticky top-24">
              <div className="mb-6">
                <img
                  src={request.images[0]}
                  alt={request.title}
                  className="w-full aspect-video object-cover rounded-lg mb-4"
                />
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">{request.title}</h2>
                <p className="text-sm text-gray-600 mb-4">{request.description}</p>
                
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Category:</span>
                    <span className="font-medium capitalize text-right">{request.category.replace('-', ' ')}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Condition:</span>
                    <span className="font-medium capitalize text-right">{request.condition}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Quantity:</span>
                    <span className="font-medium text-right">{request.quantity}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Budget:</span>
                    <span className="font-medium text-right">UGX {request.budgetMin} - {request.budgetMax}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-medium text-right">{request.deliveryLocation}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Posted:</span>
                    <span className="font-medium text-right">{request.postedDate}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-600">Expires:</span>
                    <span className="font-medium text-right">{request.expiryDate}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button className="flex-1 border-2 border-gray-300 text-gray-700 py-2 rounded-lg font-semibold hover:bg-gray-50 transition-colors">
                  Edit Request
                </button>
                <button className="flex-1 bg-black text-white py-2 rounded-lg font-semibold hover:bg-gray-800 transition-colors">
                  Close Request
                </button>
              </div>
            </div>
          </div>

          {/* Right Column - Offers */}
          <div className="lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                Offers ({request.offers.length})
              </h2>
              {request.offers.length > 1 && (
                <button
                  onClick={() => setShowCompareModal(true)}
                  className="bg-black text-white px-5 sm:px-6 py-2.5 rounded-lg font-semibold hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Compare Offers
                </button>
              )}
            </div>

            {request.offers.length > 0 ? (
              <div className="space-y-4">
                {request.offers.map((offer) => (
                  <div key={offer.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                      <div className="flex items-start gap-3 sm:gap-4">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-600 font-bold shrink-0">
                          {offer.sellerName.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-900">{offer.sellerName}</h3>
                            {offer.isVerified && (
                              <svg className="w-4 h-4 text-black shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <span className="text-xs text-gray-500 capitalize">{offer.sellerType}</span>
                          <div className="flex items-center gap-1 mt-1">
                            <span className="text-yellow-500 text-xs">★</span>
                            <span className="text-xs text-gray-600">{offer.rating.toFixed(1)} ({offer.reviewCount.toLocaleString()})</span>
                          </div>
                        </div>
                      </div>
                      <div className="sm:text-right">
                        <p className="text-xl sm:text-2xl font-bold text-primary">UGX {offer.price}</p>
                        <p className="text-xs text-gray-500">+ UGX {offer.deliveryFee} delivery</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4 text-sm">
                      <div>
                        <span className="text-gray-600">Total Cost:</span>
                        <p className="font-bold text-gray-900">UGX {offer.totalLandedCost}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Delivery:</span>
                        <p className="font-medium">{offer.deliveryTime}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Warranty:</span>
                        <p className="font-medium">{offer.warranty}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Expires:</span>
                        <p className="font-medium">{offer.expiryDate}</p>
                      </div>
                    </div>

                    {offer.notes && (
                      <p className="text-sm text-gray-600 mb-4 italic">Note: {offer.notes}</p>
                    )}

                    <button
                      onClick={() => handleAcceptOffer(offer.id)}
                      className="w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-gray-800 transition-colors"
                    >
                      Accept This Offer
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 sm:p-12 text-center">
                <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No offers yet</h3>
                <p className="text-gray-600">Your request is still open. Sellers will submit offers soon.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Modal */}
      {showCompareModal && (
        <OfferComparisonModal
          offers={request.offers}
          onClose={() => setShowCompareModal(false)}
          onAccept={handleAcceptOffer}
        />
      )}
    </div>
  )
}
