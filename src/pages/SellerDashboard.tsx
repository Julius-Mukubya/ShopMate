import { useState } from 'react'

const recentOrders = [
  { id: '#19231', customer: 'Nadine L.', product: 'Fleur Blanche Delicat...', qty: 1, total: 'UGX 1,125,000', status: 'Shipped', image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=100&h=100&fit=crop' },
  { id: '#19230', customer: 'Daniel K.', product: 'Aqua Tonic Fresh En...', qty: 1, total: 'UGX 710,000', status: 'Processing', image: 'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?w=100&h=100&fit=crop' },
  { id: '#19229', customer: 'Nadine L.', product: 'Velvet Musk Intimate...', qty: 1, total: 'UGX 1,140,000', status: 'Shipped', image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=100&h=100&fit=crop' },
  { id: '#19228', customer: 'Nadine L.', product: 'Noire Intense Signat...', qty: 1, total: 'UGX 1,350,000', status: 'Shipped', image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=100&h=100&fit=crop' },
  { id: '#19227', customer: 'Nadine L.', product: 'Rose Élégance Class...', qty: 1, total: 'UGX 1,230,000', status: 'Shipped', image: 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=100&h=100&fit=crop' },
]

const topProducts = [
  { name: 'Fleur Blanche D...', sold: '22.1k Sold', revenue: 'UGX 56,000,000', image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=100&h=100&fit=crop' },
  { name: 'Aqua Tonic Fr...', sold: '22.1k Sold', revenue: 'UGX 56,000,000', image: 'https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?w=100&h=100&fit=crop' },
  { name: 'Velvet Musk Inti...', sold: '22.1k Sold', revenue: 'UGX 56,000,000', image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=100&h=100&fit=crop' },
]

export default function SellerDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [timeRange, setTimeRange] = useState('12 Months')

  const sidebarContent = (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-black rounded-full flex items-center justify-center text-white font-bold shrink-0">
            É
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">Élair Parfumerie</h3>
            <span className="text-xs text-primary flex items-center gap-1">
              <span className="w-2 h-2 bg-primary rounded-full"></span>
              Star Seller
            </span>
          </div>
        </div>
        <button
          onClick={() => {
            setSidebarOpen(false)
            setDesktopSidebarOpen(false)
          }}
          className="text-xs text-gray-500 hover:text-gray-900 p-1"
          aria-label="Hide Sidebar"
        >
          ✕
        </button>
      </div>

      <div className="space-y-2.5 text-sm mb-6 pb-6 border-b border-gray-100">
        <div className="flex justify-between">
          <span className="text-gray-600">Open Time</span>
          <span className="font-medium">24 hours</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Total Transaction</span>
          <span className="font-medium">192.4k</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Followers</span>
          <span className="font-medium">82k</span>
        </div>
      </div>

      <nav className="space-y-1 text-sm">
        <a href="#" className="block px-4 py-2 bg-primary-light text-primary rounded-lg font-medium">Home</a>
        <a href="#" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg">Inbox</a>
        <a href="#" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg">Customer Order</a>
        
        <div className="mt-4">
          <button className="w-full flex items-center justify-between px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg font-medium">
            Products
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div className="ml-4 mt-1 space-y-1">
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Add Product</a>
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Product Lists</a>
          </div>
        </div>

        <div className="mt-2">
          <button className="w-full flex items-center justify-between px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg font-medium">
            Analytics & Reports
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div className="ml-4 mt-1 space-y-1">
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Store Performance</a>
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Product Performance</a>
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Customer Insights</a>
          </div>
        </div>

        <div className="mt-2">
          <button className="w-full flex items-center justify-between px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg font-medium">
            Payments & Payouts
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div className="ml-4 mt-1 space-y-1">
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Earnings Overview</a>
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Transaction History</a>
          </div>
        </div>

        <a href="#" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg mt-2">Customer Feedback</a>
        <a href="#" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg">Product Reviews</a>

        <div className="mt-2">
          <button className="w-full flex items-center justify-between px-4 py-2 text-gray-700 hover:bg-gray-50 rounded-lg font-medium">
            Settings
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div className="ml-4 mt-1 space-y-1">
            <a href="#" className="block px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg">Store Setting</a>
          </div>
        </div>
      </nav>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-gray-50 relative">
      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[80vw] bg-white h-full overflow-y-auto z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      {desktopSidebarOpen && (
        <aside className="hidden lg:block w-64 bg-white border-r border-gray-200 shrink-0">
          {sidebarContent}
        </aside>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 overflow-auto">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-br from-black to-gray-800 text-white p-6 sm:p-8 relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white"
                aria-label="Open menu"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              {!desktopSidebarOpen && (
                <button
                  onClick={() => setDesktopSidebarOpen(true)}
                  className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-medium text-white"
                >
                  ☰ Menu
                </button>
              )}
              <h1 className="text-xl sm:text-3xl font-bold">Welcome Back Jerome</h1>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
            <div className="bg-white rounded-xl p-5 sm:p-6 shadow-sm">
              <p className="text-xs sm:text-sm text-gray-600 mb-2">TODAY'S SALE</p>
              <div className="flex items-end justify-between gap-2">
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900">UGX 4,172,000</h3>
                <span className="text-green-600 text-xs sm:text-sm font-medium shrink-0">+36% ↑</span>
              </div>
            </div>
            <div className="bg-white rounded-xl p-5 sm:p-6 shadow-sm">
              <p className="text-xs sm:text-sm text-gray-600 mb-2">TODAY ORDERS</p>
              <div className="flex items-end justify-between gap-2">
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900">12</h3>
                <span className="text-green-600 text-xs sm:text-sm font-medium shrink-0">+23% ↑</span>
              </div>
            </div>
            <div className="bg-white rounded-xl p-5 sm:p-6 shadow-sm">
              <p className="text-xs sm:text-sm text-gray-600 mb-2">TOTAL VISITORS TODAY</p>
              <div className="flex items-end justify-between gap-2">
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900">302</h3>
                <span className="text-red-600 text-xs sm:text-sm font-medium shrink-0">-16% ↓</span>
              </div>
            </div>
            <div className="bg-white rounded-xl p-5 sm:p-6 shadow-sm">
              <p className="text-xs sm:text-sm text-gray-600 mb-2">CONVERSION RATE</p>
              <div className="flex items-end justify-between gap-2">
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900">3.9%</h3>
                <span className="text-green-600 text-xs sm:text-sm font-medium shrink-0">+4% ↑</span>
              </div>
            </div>
          </div>

          {/* Charts and Top Products */}
          <div className="grid lg:grid-cols-3 gap-6 mb-6 sm:mb-8">
            {/* Sales Performance Chart */}
            <div className="lg:col-span-2 bg-white rounded-xl p-4 sm:p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <h3 className="text-lg font-bold text-gray-900">Sales Performance</h3>
                <div className="flex flex-wrap gap-2">
                  {['12 Months', '6 Months', '3 Months', '30 Days'].map((range) => (
                    <button
                      key={range}
                      onClick={() => setTimeRange(range)}
                      className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                        timeRange === range
                          ? 'bg-gray-900 text-white'
                          : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>
              {/* Chart Placeholder */}
              <div className="h-56 sm:h-64 bg-gradient-to-t from-gray-200 to-transparent rounded-lg relative overflow-hidden">
                <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 1000 250">
                  <path
                    d="M0,200 Q100,150 200,180 T400,120 T600,140 T800,80 T1000,100 L1000,250 L0,250 Z"
                    fill="rgba(0, 0, 0, 0.12)"
                  />
                  <path
                    d="M0,200 Q100,150 200,180 T400,120 T600,140 T800,80 T1000,100"
                    fill="none"
                    stroke="#000000"
                    strokeWidth="3"
                  />
                </svg>
                <div className="absolute bottom-3 left-3 right-3 flex justify-between text-[10px] sm:text-xs text-gray-500">
                  <span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span>
                  <span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span>
                  <span>Dec</span><span>Jan</span>
                </div>
                {/* Tooltip */}
                <div className="absolute top-1/4 left-1/2 bg-white rounded-lg shadow-lg p-2.5 sm:p-3 transform -translate-x-1/2">
                  <p className="text-[11px] sm:text-xs text-gray-600">June 2026</p>
                  <p className="text-sm sm:text-lg font-bold text-gray-900">UGX 32,000,000</p>
                </div>
              </div>
            </div>

            {/* Top Performing Products */}
            <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
              <h3 className="text-lg font-bold text-gray-900 mb-6">Top Performing Products</h3>
              <div className="space-y-4">
                {topProducts.map((product, idx) => (
                  <div key={idx} className="flex items-center gap-3 sm:gap-4">
                    <img src={product.image} alt={product.name} className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm truncate">{product.name}</p>
                      <p className="text-xs text-gray-600">{product.sold}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-gray-900 text-xs sm:text-sm">{product.revenue}</p>
                      <p className="text-[11px] text-gray-600">Total Revenue</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Orders */}
          <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
            <h3 className="text-lg font-bold text-gray-900 mb-4 sm:mb-6">Recent Orders</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px]">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-xs sm:text-sm font-semibold text-gray-900">ORDER ID</th>
                    <th className="text-left py-3 px-4 text-xs sm:text-sm font-semibold text-gray-900">CUSTOMER</th>
                    <th className="text-left py-3 px-4 text-xs sm:text-sm font-semibold text-gray-900">PRODUCTS</th>
                    <th className="text-left py-3 px-4 text-xs sm:text-sm font-semibold text-gray-900">TOTAL</th>
                    <th className="text-left py-3 px-4 text-xs sm:text-sm font-semibold text-gray-900">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order, idx) => (
                    <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-4 text-sm text-gray-900 font-medium">{order.id}</td>
                      <td className="py-4 px-4 text-sm text-gray-700">{order.customer}</td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <img src={order.image} alt={order.product} className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-cover shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{order.product}</p>
                            <p className="text-xs text-gray-600">x{order.qty}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-sm text-gray-900 whitespace-nowrap">{order.total}</td>
                      <td className="py-4 px-4">
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                          order.status === 'Shipped'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-yellow-100 text-yellow-700'
                        }`}>
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
