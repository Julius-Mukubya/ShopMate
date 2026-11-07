import { Link } from 'react-router-dom'

export default function SellerHeader() {
  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
      <div className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img src="/images/logo.svg" alt="ShopMate" className="w-8 h-8" />
          <span className="text-lg sm:text-xl font-bold text-gray-900">ShopMate</span>
          <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded font-medium hidden sm:inline">Seller Center</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link to="/" className="text-xs sm:text-sm text-gray-600 hover:text-gray-900 font-medium mr-1">
            ← Storefront
          </Link>
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors relative" aria-label="Notifications">
            <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors hidden sm:block" aria-label="Messages">
            <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </button>
          <button className="w-9 h-9 sm:w-10 sm:h-10 bg-black rounded-full flex items-center justify-center text-white font-semibold text-sm">
            J
          </button>
        </div>
      </div>
    </header>
  )
}
