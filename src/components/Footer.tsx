import { Link, useLocation } from 'react-router-dom'

export default function Footer() {
  const location = useLocation()
  const pathname = location.pathname

  const isActive = (path: string) => {
    if (path === '/') return pathname === '/'
    return pathname.startsWith(path)
  }

  return (
    <>
      {/* Desktop Footer */}
      <footer className="hidden md:block bg-black text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            {/* About */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src="/images/logo.svg" alt="ShopMate" className="w-8 h-8" />
                <h3 className="font-bold text-lg">ShopMate</h3>
              </div>
              <p className="text-gray-400 text-sm mb-4">
                Uganda's trusted multi-vendor marketplace connecting customers, suppliers and brokers.
              </p>
            </div>

            {/* For Customers */}
            <div>
              <h3 className="font-bold mb-4">For Customers</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><Link to="/" className="hover:text-white transition-colors">How it works</Link></li>
                <li><Link to="/requests/new" className="hover:text-white transition-colors">Post a request</Link></li>
                <li><Link to="/requests" className="hover:text-white transition-colors">My requests</Link></li>
                <li><Link to="/orders" className="hover:text-white transition-colors">Track order</Link></li>
                <li><a href="#" className="hover:text-white transition-colors">Returns & refunds</a></li>
              </ul>
            </div>

            {/* For Sellers */}
            <div>
              <h3 className="font-bold mb-4">For Sellers</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><Link to="/suppliers" className="hover:text-white transition-colors">Become a broker</Link></li>
                <li><Link to="/seller/dashboard" className="hover:text-white transition-colors">Become a supplier</Link></li>
                <li><a href="#" className="hover:text-white transition-colors">Seller agreements</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Help centre</a></li>
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h3 className="font-bold mb-4">Legal</h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#" className="hover:text-white transition-colors">Terms of Service</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-white transition-colors">How ranking works</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Sponsored policy</a></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 text-center text-sm text-gray-400">
            <p>&copy; 2026 ShopMate. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tabs */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
        <div className="grid grid-cols-5">
          <Link
            to="/"
            className={`flex flex-col items-center py-2.5 ${isActive('/') ? 'text-primary font-medium' : 'text-gray-600'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span className="text-[11px] mt-1">Home</span>
          </Link>
          <Link
            to="/category"
            className={`flex flex-col items-center py-2.5 ${isActive('/category') || isActive('/products') ? 'text-primary font-medium' : 'text-gray-600'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span className="text-[11px] mt-1">Categories</span>
          </Link>
          <Link
            to="/requests"
            className={`flex flex-col items-center py-2.5 ${isActive('/requests') ? 'text-primary font-medium' : 'text-gray-600'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <span className="text-[11px] mt-1">Requests</span>
          </Link>
          <Link
            to="/orders"
            className={`flex flex-col items-center py-2.5 ${isActive('/orders') ? 'text-primary font-medium' : 'text-gray-600'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="text-[11px] mt-1">Orders</span>
          </Link>
          <Link
            to="/account"
            className={`flex flex-col items-center py-2.5 ${isActive('/account') ? 'text-primary font-medium' : 'text-gray-600'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-[11px] mt-1">Account</span>
          </Link>
        </div>
      </nav>
    </>
  )
}
