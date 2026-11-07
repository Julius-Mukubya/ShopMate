import { useState } from 'react'

export default function RequestsPage() {
  const [showForm, setShowForm] = useState(false)

  const myRequests = [
    {
      id: '#REQ-001',
      title: 'Looking for premium wireless earbuds under UGX 500,000',
      status: 'offers_received',
      offerCount: 5,
      date: 'Nov 6, 2026',
      expiry: 'Nov 13, 2026',
    },
    {
      id: '#REQ-002',
      title: 'Need bulk order of skincare products for spa',
      status: 'open',
      offerCount: 2,
      date: 'Nov 5, 2026',
      expiry: 'Nov 12, 2026',
    },
    {
      id: '#REQ-003',
      title: 'Gaming laptop with RTX 4060 or better',
      status: 'accepted',
      offerCount: 8,
      date: 'Oct 30, 2026',
      expiry: 'Nov 6, 2026',
    },
  ]

  const statusColors = {
    open: 'bg-gray-100 text-gray-800',
    offers_received: 'bg-gray-900 text-white',
    accepted: 'bg-green-100 text-green-700',
    expired: 'bg-gray-100 text-gray-700',
    closed: 'bg-red-100 text-red-700',
  }

  if (showForm) {
    return <PostRequestForm onCancel={() => setShowForm(false)} />
  }

  return (
    <div className="pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900">My Requests</h1>
          <button
            onClick={() => setShowForm(true)}
            className="bg-primary text-white px-6 py-3 rounded-lg font-semibold hover:bg-accent transition-colors"
          >
            Post a Request
          </button>
        </div>

        {/* How it works banner */}
        <div className="mb-8 p-6 bg-gradient-to-r from-primary to-secondary rounded-lg text-white">
          <h2 className="text-xl font-bold mb-2">Can't find what you're looking for?</h2>
          <p className="text-sm opacity-90">
            Post a request and let suppliers and brokers compete to give you the best offer. Compare prices, delivery times, and warranties before you buy.
          </p>
        </div>

        {/* Requests List */}
        <div className="space-y-4">
          {myRequests.map((request) => (
            <div
              key={request.id}
              className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow cursor-pointer"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">{request.title}</h3>
                  <p className="text-sm text-gray-600">{request.id} • Posted {request.date}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[request.status as keyof typeof statusColors]}`}>
                  {request.status.replace('_', ' ').charAt(0).toUpperCase() + request.status.replace('_', ' ').slice(1)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    {request.offerCount} offers
                  </span>
                  <span>Expires {request.expiry}</span>
                </div>
                <button className="text-sm text-primary font-medium hover:underline">
                  View Offers →
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PostRequestForm({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="pb-12">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button onClick={onCancel} className="mb-6 text-primary font-medium hover:underline flex items-center gap-2">
          ← Back to Requests
        </button>

        <h1 className="text-3xl font-bold text-gray-900 mb-8">Post a Product Request</h1>

        <form className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">What are you looking for? *</label>
            <input
              type="text"
              placeholder="e.g., iPhone 15 Pro Max 256GB"
              className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
            <textarea
              rows={4}
              placeholder="Describe your requirements in detail..."
              className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Category *</label>
              <select className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary">
                <option>Select category</option>
                <option>Electronics</option>
                <option>Fashion</option>
                <option>Home & Living</option>
                <option>Beauty & Care</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Quantity</label>
              <input
                type="number"
                min={1}
                defaultValue={1}
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Condition</label>
              <select className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary">
                <option>New</option>
                <option>Refurbished</option>
                <option>Used - Like New</option>
                <option>Used - Good</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Budget Range (UGX)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Min"
                  className="flex-1 border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <span className="text-gray-500">-</span>
                <input
                  type="text"
                  placeholder="Max"
                  className="flex-1 border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Delivery Location *</label>
            <input
              type="text"
              placeholder="e.g., Kampala, Central Division"
              defaultValue="Kampala, Uganda"
              className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Request Expires</label>
            <select className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary">
              <option>7 days</option>
              <option>14 days</option>
              <option>30 days</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Upload Images (Optional)</label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-primary transition-colors cursor-pointer">
              <svg className="w-12 h-12 mx-auto text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-sm text-gray-600">Click to upload or drag and drop</p>
              <p className="text-xs text-gray-500 mt-1">PNG, JPG up to 10MB</p>
            </div>
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 bg-primary text-white py-3 rounded-lg font-semibold hover:bg-accent transition-colors"
            >
              Post Request
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
