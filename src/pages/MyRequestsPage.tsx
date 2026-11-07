import { Link } from 'react-router-dom'
import RequestCard from '../components/RequestCard'
import { mockRequests } from '../data/mockRequests'

export default function MyRequestsPage() {
  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <div className="relative py-12 sm:h-64 bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden flex items-center justify-center">
        <div className="flex flex-col items-center justify-center text-black text-center px-4">
          <h1 className="text-2xl sm:text-4xl font-bold mb-2 sm:mb-4">My Product Requests</h1>
          <p className="text-sm sm:text-lg max-w-2xl">
            Track your requests and compare offers from trusted sellers.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8">
        {/* Header with CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">All Requests ({mockRequests.length})</h2>
          <Link
            to="/requests/new"
            className="bg-black text-white px-5 sm:px-6 py-3 rounded-lg font-semibold hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Post New Request
          </Link>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap gap-2 sm:gap-3 mb-6">
          <button className="bg-gray-900 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-medium">
            All Requests
          </button>
          <button className="border border-gray-300 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
            Open
          </button>
          <button className="border border-gray-300 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
            Offers Received
          </button>
          <button className="border border-gray-300 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
            Accepted
          </button>
          <button className="border border-gray-300 px-4 py-2 rounded-lg text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors">
            Closed
          </button>
        </div>

        {/* Requests Grid */}
        {mockRequests.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {mockRequests.map((request) => (
              <RequestCard
                key={request.id}
                id={request.id}
                title={request.title}
                budgetMin={request.budgetMin}
                budgetMax={request.budgetMax}
                status={request.status}
                offerCount={request.offerCount}
                postedDate={request.postedDate}
                expiryDate={request.expiryDate}
                image={request.images[0]}
                category={request.category}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No requests yet</h3>
            <p className="text-gray-600 mb-6">Post your first product request and start receiving offers</p>
            <Link
              to="/requests/new"
              className="inline-block bg-black text-white px-6 py-3 rounded-lg font-semibold hover:bg-gray-800 transition-colors"
            >
              Post a Request
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
