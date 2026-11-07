import { Link } from 'react-router-dom'

export default function HeroSection() {
  return (
    <section className="relative min-h-[380px] sm:h-[450px] lg:h-[500px] overflow-hidden flex items-center py-12">
      {/* Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=1920&h=1080&fit=crop)' }}
      />
      
      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-black/30" />
      
      {/* Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="max-w-2xl text-white">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4 sm:mb-6 leading-tight">
            Uganda's Multi-Vendor Marketplace
          </h1>
          <p className="text-base sm:text-lg lg:text-xl mb-6 sm:mb-8 leading-relaxed text-gray-100">
            Buy, sell, and broker products across Kampala and beyond. Connect with verified suppliers and trusted brokers.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <Link
              to="/products"
              className="bg-black text-white px-6 sm:px-8 py-3 rounded-lg font-semibold hover:bg-gray-800 transition-colors shadow-lg text-center"
            >
              Start Shopping
            </Link>
            <Link
              to="/suppliers"
              className="bg-white/90 text-gray-900 px-6 sm:px-8 py-3 rounded-lg font-semibold hover:bg-white transition-colors text-center"
            >
              Become a Seller
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
