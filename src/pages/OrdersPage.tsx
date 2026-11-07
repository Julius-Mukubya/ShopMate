import { useState } from 'react'
import StatusTimeline from '../components/shared/StatusTimeline'
import SellerDisclosure from '../components/shared/SellerDisclosure'

interface Order {
  id: string
  date: string
  status: 'delivered' | 'processing' | 'shipped' | 'cancelled'
  total: number
  items: number
  seller: string
  image: string
}

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState('all')
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null)

  const orders: Order[] = [
    {
      id: '#19231',
      date: 'Nov 5, 2026',
      status: 'delivered',
      total: 2360000,
      items: 3,
      seller: 'Élair Parfumerie',
      image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=100&h=100&fit=crop',
    },
    {
      id: '#19230',
      date: 'Nov 3, 2026',
      status: 'shipped',
      total: 1125000,
      items: 1,
      seller: 'Velina Store',
      image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=100&h=100&fit=crop',
    },
    {
      id: '#19229',
      date: 'Oct 28, 2026',
      status: 'processing',
      total: 320000,
      items: 1,
      seller: 'Élair Parfumerie',
      image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=100&h=100&fit=crop',
    },
    {
      id: '#19228',
      date: 'Oct 25, 2026',
      status: 'cancelled',
      total: 799000,
      items: 2,
      seller: 'The Nuelle',
      image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=100&h=100&fit=crop',
    },
  ]

  const filteredOrders = activeTab === 'all' ? orders : orders.filter((o) => o.status === activeTab)

  const statusColors = {
    delivered: 'bg-green-100 text-green-700',
    shipped: 'bg-gray-900 text-white',
    processing: 'bg-yellow-100 text-yellow-700',
    cancelled: 'bg-red-100 text-red-700',
  }

  if (selectedOrder) {
    const order = orders.find((o) => o.id === selectedOrder)
    if (!order) return null

    return (
      <div className="pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <button
            onClick={() => setSelectedOrder(null)}
            className="mb-6 text-primary font-medium hover:underline flex items-center gap-2"
          >
            ← Back to Orders
          </button>

          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8">Order {order.id}</h1>

          <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
            <div className="lg:col-span-2 space-y-6">
              {/* Status Timeline */}
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-6">Order Status</h2>
                <StatusTimeline
                  steps={[
                    { status: 'Payment Confirmed', date: 'Nov 5, 2026 - 10:23 AM', completed: true },
                    { status: 'Seller Accepted', date: 'Nov 5, 2026 - 11:45 AM', completed: true },
                    { status: 'Processing', date: 'Nov 5, 2026 - 2:30 PM', completed: true },
                    { status: 'Dispatched', date: 'Nov 6, 2026 - 9:15 AM', completed: true },
                    { status: 'Delivered', date: 'Nov 7, 2026 - 3:20 PM', completed: true, current: true },
                    { status: 'Completed', completed: false },
                  ]}
                />
              </div>

              {/* Items */}
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Items</h2>
                <div className="space-y-4">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 pb-4 border-b border-gray-100 last:border-0">
                      <img src={order.image} alt="Product" className="w-20 h-20 object-cover rounded-lg shrink-0" />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900">Bloom Essence by LUNARE - 100ml</h3>
                        <p className="text-sm text-gray-600">Qty: 1</p>
                      </div>
                      <p className="font-bold text-primary">UGX 320,000</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <button className="flex-1 bg-primary text-white py-3 rounded-lg font-semibold hover:bg-accent transition-colors">
                  Confirm Delivery
                </button>
                <button className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors">
                  Raise an Issue
                </button>
                <button className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors">
                  Leave Review
                </button>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Order Details</h2>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Order ID</span>
                    <span className="font-medium">{order.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Date</span>
                    <span className="font-medium">{order.date}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Status</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[order.status]}`}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </div>
                </div>
              </div>

              <SellerDisclosure
                seller={order.seller}
                verificationState="verified"
                rating={4.8}
                reviewCount={8100}
              />

              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Price Breakdown</h2>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-medium">UGX {(order.total - 15000).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Delivery Fee</span>
                    <span className="font-medium">UGX 15,000</span>
                  </div>
                  <div className="border-t border-gray-200 pt-3 flex justify-between">
                    <span className="font-bold text-gray-900">Total</span>
                    <span className="font-bold text-primary">UGX {order.total.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <button className="w-full border border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors">
                Download Invoice
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8">My Orders</h1>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6 sm:mb-8 overflow-x-auto">
          <div className="flex gap-6 sm:gap-8 min-w-max">
            {['All', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab.toLowerCase())}
                className={`pb-4 text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === tab.toLowerCase()
                    ? 'text-primary border-b-2 border-primary'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              onClick={() => setSelectedOrder(order.id)}
              className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
                <img src={order.image} alt="Product" className="w-20 h-20 sm:w-24 sm:h-24 object-cover rounded-lg shrink-0" />

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h3 className="font-bold text-gray-900 mb-1">{order.id}</h3>
                      <p className="text-xs sm:text-sm text-gray-600">{order.date} • {order.items} items</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ${statusColors[order.status]}`}>
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 mb-3">Sold by {order.seller}</p>

                  <div className="flex items-center justify-between">
                    <p className="text-base sm:text-lg font-bold text-primary">UGX {order.total.toLocaleString()}</p>
                    <button className="text-sm text-primary font-medium hover:underline">
                      View Details →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {filteredOrders.length === 0 && (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
              <p className="text-gray-600 text-lg">No orders found</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
