import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../App'

export default function Header() {
  const location = useLocation()
  const isSellerDashboard = location.pathname.startsWith('/seller') || location.pathname.startsWith('/broker')
  const { openLogin, openSignup } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-gray-200">
      {/* Top Bar - Navigation Links */}
      <div className="bg-black text-white py-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar">
              <Link to="/products" className="hover:text-gray-300 transition-colors whitespace-nowrap">All Products</Link>
              <Link to="/category" className="hover:text-gray-300 transition-colors whitespace-nowrap">Categories</Link>
              <Link to="/suppliers" className="hover:text-gray-300 transition-colors whitespace-nowrap">Become a Broker</Link>
              <Link to="/requests" className="hover:text-gray-300 transition-colors whitespace-nowrap">Product Requests</Link>
            </div>
            <div className="hidden md:flex items-center gap-4 shrink-0 ml-4">
              <a href="#" className="hover:text-gray-300 transition-colors">Help Center</a>
              <Link to="/seller/dashboard" className="hover:text-gray-300 transition-colors">Sell on ShopMate</Link>
            </div>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3 sm:gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <img src="/images/logo.svg" alt="ShopMate" className="w-8 h-8" />
            <span className="text-lg sm:text-xl font-bold text-gray-900">ShopMate</span>
          </Link>

          {/* Search Bar - Desktop / Tablet */}
          <div className="hidden md:block flex-1 max-w-2xl">
            <div className="relative">
              <input
                type="text"
                placeholder="Search products, suppliers or brokers"
                className="w-full px-4 py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black text-sm"
              />
              <svg
                className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>

          {/* Right side actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Delivery location - Desktop only */}
            <button className="hidden lg:flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="truncate max-w-[100px]">Kampala</span>
            </button>

            {/* Notifications */}
            <button className="p-2 hover:bg-gray-100 rounded-full transition-colors relative" aria-label="Notifications">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>

            {/* Cart */}
            <Link to="/cart" className="p-2 hover:bg-gray-100 rounded-full transition-colors relative" aria-label="Cart">
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-primary text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                2
              </span>
            </Link>

            {/* Divider */}
            {!isSellerDashboard && <div className="hidden sm:block w-px h-6 bg-gray-300 mx-1"></div>}

            {/* Login / Signup buttons */}
            {!isSellerDashboard && (
              <>
                <button
                  onClick={openLogin}
                  className="hidden sm:flex items-center gap-2 px-3 lg:px-4 py-2 text-sm font-medium text-gray-700 hover:text-black transition-colors whitespace-nowrap"
                >
                  Sign in
                </button>
                <button
                  onClick={openSignup}
                  className="hidden sm:flex items-center gap-2 px-3 lg:px-4 py-2 text-sm font-medium bg-black text-white rounded-lg hover:bg-gray-800 transition-colors whitespace-nowrap"
                >
                  Sign up
                </button>
              </>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="sm:hidden p-2 hover:bg-gray-100 rounded-full"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden pb-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Search products, suppliers or brokers"
              className="w-full px-4 py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black text-sm"
            />
            <svg
              className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-t border-gray-200 bg-white px-4 pt-3 pb-4 space-y-3 shadow-lg">
          <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg text-sm text-gray-700">
            <svg className="w-4 h-4 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Delivering to <strong>Kampala, Uganda</strong></span>
          </div>

          <nav className="grid grid-cols-2 gap-2 text-sm font-medium text-gray-700">
            <Link to="/products" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100">All Products</Link>
            <Link to="/category" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100">Categories</Link>
            <Link to="/suppliers" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100">Become a Broker</Link>
            <Link to="/requests" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100">Product Requests</Link>
            <Link to="/orders" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100">My Orders</Link>
            <Link to="/account" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100">My Account</Link>
            <Link to="/seller/dashboard" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-lg hover:bg-gray-100 col-span-2">Seller Dashboard</Link>
          </nav>

          {!isSellerDashboard && (
            <div className="pt-2 border-t border-gray-100 flex gap-3">
              <button
                onClick={() => {
                  setMobileMenuOpen(false)
                  openLogin()
                }}
                className="flex-1 py-2.5 text-sm font-semibold border border-gray-300 text-gray-800 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Sign in
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false)
                  openSignup()
                }}
                className="flex-1 py-2.5 text-sm font-semibold bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
              >
                Sign up
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
