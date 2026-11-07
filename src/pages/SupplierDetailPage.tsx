import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { mockSuppliers } from '../data/mockSuppliers'
import BrokerApplicationForm from '../components/BrokerApplicationForm'

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [showApplicationForm, setShowApplicationForm] = useState(false)
  
  const supplier = mockSuppliers.find(s => s.id === Number(id))

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  if (!supplier) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Supplier not found</h1>
        <Link to="/suppliers" className="text-primary hover:underline">
          ← Back to Suppliers
        </Link>
      </div>
    )
  }

  const handleApplicationSubmit = (data: any) => {
    console.log('Application submitted:', data)
    setShowApplicationForm(false)
    alert('Application submitted successfully! We will review it within 2-3 business days.')
  }

  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <div className="relative py-12 sm:h-80 bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden flex items-center justify-center">
        <img
          src={supplier.logo}
          alt={supplier.name}
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="relative z-10 flex items-center justify-center text-black text-center px-4">
          <div>
            <div className="flex items-center gap-3 justify-center mb-3 sm:mb-4">
              <img src={supplier.logo} alt={supplier.name} className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shadow-lg" />
              {supplier.isVerified && (
                <svg className="w-7 h-7 sm:w-8 sm:h-8 text-black shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold mb-2">{supplier.name}</h1>
            <p className="text-sm sm:text-lg max-w-2xl">{supplier.description}</p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8">
        <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Left Column - Supplier Info */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Stats */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
              <h2 className="font-bold text-gray-900 mb-4">Supplier Overview</h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Location:</span>
                  <span className="font-medium">{supplier.location}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Rating:</span>
                  <div className="flex items-center gap-1">
                    <span className="text-yellow-500">★</span>
                    <span className="font-medium">{supplier.rating.toFixed(1)}</span>
                    <span className="text-gray-500">({supplier.reviewCount.toLocaleString()})</span>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Products:</span>
                  <span className="font-medium">{supplier.totalProducts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Experience:</span>
                  <span className="font-medium">{supplier.yearsInBusiness} years</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Response Time:</span>
                  <span className="font-medium">{supplier.responseTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Acceptance Rate:</span>
                  <span className="font-medium text-green-600">{supplier.acceptanceRate}%</span>
                </div>
              </div>
            </div>

            {/* Product Categories */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
              <h2 className="font-bold text-gray-900 mb-4">Product Categories</h2>
              <div className="flex flex-wrap gap-2">
                {supplier.productCategories.map((cat) => (
                  <span key={cat} className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm">
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            {/* CTA Button */}
            <button
              onClick={() => setShowApplicationForm(true)}
              className="w-full bg-black text-white py-3.5 sm:py-4 rounded-xl font-semibold hover:bg-gray-800 transition-colors text-base sm:text-lg"
            >
              Apply to be a Broker
            </button>
          </div>

          {/* Right Column - Commission & Benefits */}
          <div className="lg:col-span-2 space-y-6">
            {/* Commission Structure */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">Commission Structure</h2>
              
              <div className="bg-black text-white rounded-xl p-6 sm:p-8 text-center mb-6">
                <p className="text-gray-300 mb-2 text-sm sm:text-base">Your Commission Rate</p>
                <p className="text-4xl sm:text-5xl font-bold mb-2">{supplier.commissionRate}%</p>
                <p className="text-xs sm:text-sm text-gray-300">on every successful sale</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Minimum Requirements</h3>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-start gap-2">
                      <svg className="w-5 h-5 text-green-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Min order value: UGX {supplier.minOrderValue}</span>
                    </li>
                    {supplier.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <svg className="w-5 h-5 text-green-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Broker Benefits</h3>
                  <ul className="space-y-2 text-sm">
                    {supplier.benefits.map((benefit, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <svg className="w-5 h-5 text-primary shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* How It Works */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-6">How It Works</h2>
              <div className="grid sm:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-black text-white rounded-full flex items-center justify-center text-xl sm:text-2xl font-bold mx-auto mb-3 sm:mb-4">
                    1
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">Apply</h3>
                  <p className="text-sm text-gray-600">Submit your application and wait for approval (2-3 business days)</p>
                </div>
                <div className="text-center">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-black text-white rounded-full flex items-center justify-center text-xl sm:text-2xl font-bold mx-auto mb-3 sm:mb-4">
                    2
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">Start Selling</h3>
                  <p className="text-sm text-gray-600">Access product catalog and start promoting to your customers</p>
                </div>
                <div className="text-center">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 bg-black text-white rounded-full flex items-center justify-center text-xl sm:text-2xl font-bold mx-auto mb-3 sm:mb-4">
                    3
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">Earn Commission</h3>
                  <p className="text-sm text-gray-600">Get paid {supplier.commissionRate}% on every successful order</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Application Modal */}
      {showApplicationForm && (
        <BrokerApplicationForm
          supplierName={supplier.name}
          supplierId={supplier.id}
          onClose={() => setShowApplicationForm(false)}
          onSubmit={handleApplicationSubmit}
        />
      )}
    </div>
  )
}
