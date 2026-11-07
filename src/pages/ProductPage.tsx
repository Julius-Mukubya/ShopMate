import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import SellerDisclosure from '../components/shared/SellerDisclosure'
import OfferCard from '../components/shared/OfferCard'

const productImages = [
  'https://images.unsplash.com/photo-1541643600914-78b084683601?w=800&h=800&fit=crop',
  'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=800&h=800&fit=crop',
  'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&h=800&fit=crop',
  'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=800&h=800&fit=crop',
  'https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=800&h=800&fit=crop',
]

const relatedProducts = [
  { id: 1, name: 'Noire Intense Signature for Him', price: '1,350,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?w=400&h=400&fit=crop', seller: 'Élair Parfumerie', isVerified: true },
  { id: 2, name: 'Fleur Blanche Delicate Floral Essence', price: '1,125,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=400&h=400&fit=crop', seller: 'Velina Store', isVerified: true },
  { id: 3, name: "Oud d'Orient Premium Ocean Scent", price: '1,800,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=400&h=400&fit=crop', seller: 'The Nuelle', isVerified: false },
  { id: 4, name: 'Vert Sauvage Earthy & Bold Cologne', price: '1,170,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=400&h=400&fit=crop', seller: 'KICKSYNC', isVerified: true },
  { id: 5, name: 'Citrus Bloom Mist Light Body Fragrance', price: '530,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1587017539504-67cfbddac569?w=400&h=400&fit=crop', seller: 'Fresh Scents Co', isVerified: false },
  { id: 6, name: 'Rose Élégance Classic Romance Perfume', price: '1,020,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=400&h=400&fit=crop', seller: 'Élair Parfumerie', isVerified: true },
]

const otherOffers = [
  { seller: 'Élair Parfumerie', sellerType: 'supplier' as const, price: '320,000', isVerified: true, stock: 15, deliveryEstimate: '2-3 days', rating: 4.8, reviewCount: 8100 },
  { seller: 'Perfume Broker Ltd', sellerType: 'broker' as const, price: '350,000', isVerified: true, stock: 8, deliveryEstimate: '1-2 days', rating: 4.6, reviewCount: 2300, payee: 'Perfume Broker Ltd', fulfilledBy: 'Élair Parfumerie' },
]

export default function ProductPage() {
  const { id } = useParams<{ id: string }>()
  const [selectedImage, setSelectedImage] = useState(0)
  const [activeTab, setActiveTab] = useState('description')
  const [size, setSize] = useState('100ml')
  const [concentrate, setConcentrate] = useState('Eau De Perfume')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  return (
    <div className="pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Product Main Section */}
        <div className="grid md:grid-cols-2 gap-8 lg:gap-12 mb-10 sm:mb-12">
          {/* Image Gallery */}
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4">
            <div className="flex sm:flex-col gap-2 overflow-x-auto pb-1 sm:pb-0">
              {productImages.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(idx)}
                  className={`w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg overflow-hidden border-2 transition-all ${
                    selectedImage === idx ? 'border-primary' : 'border-gray-200'
                  }`}
                >
                  <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            <div className="flex-1 aspect-square rounded-lg overflow-hidden bg-gray-100">
              <img
                src={productImages[selectedImage]}
                alt="Product"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Product Info */}
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0">
                    É
                  </div>
                  <span className="font-semibold text-gray-900">Élair Parfumerie</span>
                  <span className="text-yellow-500">★</span>
                  <span className="text-sm text-gray-600">4.8 (8.1k Reviews)</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Bloom Essence by LUNARE</h1>
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-yellow-500 text-lg">★★★★★</span>
                  <span className="text-gray-600 text-sm sm:text-base">4.8 (1.2k)</span>
                </div>
              </div>
              <button className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 border-2 border-gray-300 rounded-full flex items-center justify-center hover:border-primary hover:text-primary transition-colors">
                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
            </div>

            <div className="mb-6 flex flex-wrap items-baseline gap-3">
              <span className="text-gray-400 line-through text-base sm:text-lg">UGX 400,000</span>
              <span className="text-2xl sm:text-3xl font-bold text-primary">UGX 320,000</span>
            </div>

            {/* Seller Disclosure */}
            <div className="mb-6">
              <SellerDisclosure
                seller="Élair Parfumerie"
                verificationState="verified"
                rating={4.8}
                reviewCount={8100}
              />
            </div>

            {/* Size Selector */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Size</label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option>100ml</option>
                <option>50ml</option>
                <option>30ml</option>
              </select>
            </div>

            {/* Concentrate Selector */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Concentrate</label>
              <select
                value={concentrate}
                onChange={(e) => setConcentrate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option>Eau De Perfume</option>
                <option>Eau De Toilette</option>
                <option>Parfum</option>
              </select>
            </div>

            {/* Action Buttons */}
            <Link to="/cart" className="w-full bg-black text-white py-3.5 sm:py-4 rounded-lg font-semibold hover:bg-gray-800 transition-colors mb-3 flex items-center justify-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              Add to cart
            </Link>
            <Link to="/checkout" className="block w-full border-2 border-gray-300 text-gray-900 py-3.5 sm:py-4 rounded-lg font-semibold hover:bg-gray-50 transition-colors text-center">
              Buy now
            </Link>

            {/* Delivery Info */}
            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <div className="flex items-start gap-3">
                <svg className="w-5 h-5 text-gray-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                </svg>
                <div>
                  <p className="text-sm text-gray-900">Enjoy free delivery for all orders in Kampala</p>
                  <a href="#" className="text-sm text-primary font-medium hover:underline">Learn More</a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6 sm:mb-8 overflow-x-auto">
          <div className="flex gap-6 sm:gap-8 min-w-max">
            {['Description', 'Reviews', 'Support'].map((tab) => (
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

        {/* Description Content */}
        {activeTab === 'description' && (
          <div className="prose max-w-none mb-12">
            <p className="text-gray-700 leading-relaxed mb-6 text-sm sm:text-base">
              Bloom Essence by LUNARE is a graceful and captivating Eau de Parfum crafted for women who love elegance and femininity. With delicate top notes of peony and green apple, followed by a floral heart of jasmine and lily of the valley, and a warm base of white musk and vanilla—this perfume creates a soft, long-lasting scent that lingers beautifully throughout the day. Perfect for daily wear, romantic evenings, or special occasions, Bloom Essence adds a touch of charm and confidence to every step you take.
            </p>

            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">Product Details:</h3>
            <ul className="list-disc pl-6 space-y-2 text-gray-700 mb-6 text-sm sm:text-base">
              <li>Volume: 50ml</li>
              <li>Type: Eau de Parfum (EDP)</li>
              <li>Longevity: 6–8 hours</li>
              <li>Sillage: Moderate</li>
              <li>Fragrance Family: Floral Fruity</li>
              <li>Best For: Daily wear, dates, special occasions</li>
              <li>Packaging: Elegant blush-pink glass bottle with gold accents</li>
            </ul>

            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">Fragrance Notes:</h3>
            <div className="space-y-4 text-sm sm:text-base">
              <div>
                <h4 className="font-semibold text-gray-900 mb-1">Top Notes:</h4>
                <p className="text-gray-700">Peony, Green Apple, Bergamot.</p>
                <p className="text-gray-600 text-sm">A fresh and fruity opening that instantly uplifts the mood.</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-1">Middle Notes:</h4>
                <p className="text-gray-700">Jasmine, Lily of the Valley, Violet.</p>
                <p className="text-gray-600 text-sm">Floral heart notes that add softness and a romantic touch.</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-1">Base Notes:</h4>
                <p className="text-gray-700">White Musk, Vanilla, Sandalwood.</p>
                <p className="text-gray-600 text-sm">A warm, sensual base that lingers gently on the skin.</p>
              </div>
            </div>
          </div>
        )}

        {/* Other Offers for Same Product */}
        <div className="mt-10 sm:mt-12 mb-10 sm:mb-12">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">Other Offers for This Product</h2>
          <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
            {otherOffers.map((offer, idx) => (
              <div key={idx} className="border border-gray-200 rounded-lg p-4 sm:p-6 bg-white">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
                  <div>
                    <p className="text-xs sm:text-sm text-gray-500 mb-1 capitalize">{offer.sellerType}</p>
                    <h3 className="text-base sm:text-lg font-semibold text-gray-900">{offer.seller}</h3>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-primary">UGX {offer.price}</p>
                </div>

                <SellerDisclosure
                  seller={offer.seller}
                  payee={offer.payee}
                  fulfilledBy={offer.fulfilledBy}
                  verificationState={offer.isVerified ? 'verified' : 'unverified'}
                  rating={offer.rating}
                  reviewCount={offer.reviewCount}
                />

                <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
                  <span>{typeof offer.stock === 'number' ? `${offer.stock} in stock` : offer.stock}</span>
                  <span className="flex items-center gap-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                    </svg>
                    {offer.deliveryEstimate}
                  </span>
                </div>

                <button className="mt-4 w-full bg-black text-white py-3 rounded-lg font-semibold hover:bg-gray-800 transition-colors">
                  Select This Offer
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Related Products */}
        <div className="mt-10 sm:mt-12">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">More like this</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {relatedProducts.map((product) => (
              <OfferCard
                key={product.id}
                image={product.image}
                title={product.name}
                price={product.price}
                currency="UGX"
                seller={product.seller}
                isVerified={product.isVerified}
                rating={product.rating}
                reviewCount={product.reviews}
                productId={product.id}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
