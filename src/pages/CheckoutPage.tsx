import { useState } from 'react'
import { Link } from 'react-router-dom'
import SellerDisclosure from '../components/shared/SellerDisclosure'

export default function CheckoutPage() {
  const [step, setStep] = useState(1)
  const [paymentMethod, setPaymentMethod] = useState('mobile-money')
  const [address, setAddress] = useState({
    name: 'Jerome K.',
    phone: '+256 700 123456',
    street: 'Plot 42, Kampala Road',
    city: 'Kampala',
    area: 'Central Division',
  })

  const orderItems = [
    { name: 'Bloom Essence by LUNARE - 100ml', qty: 1, price: 320000 },
    { name: 'Rose Élégance Classic Romance - 50ml', qty: 2, price: 1020000 },
  ]

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.qty, 0)
  const deliveryFee = 15000
  const total = subtotal + deliveryFee

  return (
    <div className="pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8">Checkout</h1>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8 sm:mb-12">
          {['Delivery', 'Payment', 'Review'].map((label, idx) => (
            <div key={label} className="flex items-center">
              <div className={`flex items-center gap-1.5 sm:gap-2 ${step > idx ? 'text-primary' : step === idx + 1 ? 'text-gray-900' : 'text-gray-400'}`}>
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm border-2 shrink-0 ${
                  step > idx ? 'bg-primary border-primary text-white' :
                  step === idx + 1 ? 'border-primary text-primary' :
                  'border-gray-300 text-gray-400'
                }`}>
                  {idx + 1}
                </div>
                <span className="font-medium text-xs sm:text-base">{label}</span>
              </div>
              {idx < 2 && <div className={`w-6 sm:w-16 h-0.5 mx-2 sm:mx-4 ${step > idx ? 'bg-primary' : 'bg-gray-300'}`} />}
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {/* Step 1: Delivery Address */}
            {step === 1 && (
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 sm:mb-6">Delivery Address</h2>

                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                      <input
                        type="text"
                        value={address.name}
                        onChange={(e) => setAddress({ ...address, name: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                      <input
                        type="tel"
                        value={address.phone}
                        onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Street Address</label>
                    <input
                      type="text"
                      value={address.street}
                      onChange={(e) => setAddress({ ...address, street: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
                      <input
                        type="text"
                        value={address.city}
                        onChange={(e) => setAddress({ ...address, city: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Area/Division</label>
                      <input
                        type="text"
                        value={address.area}
                        onChange={(e) => setAddress({ ...address, area: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  {/* Map Pin Placeholder */}
                  <div className="mt-4 p-6 sm:p-8 bg-gray-100 rounded-lg border-2 border-dashed border-gray-300 text-center">
                    <svg className="w-10 h-10 sm:w-12 sm:h-12 mx-auto text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <p className="text-sm text-gray-600">Map integration coming soon</p>
                    <p className="text-xs text-gray-500 mt-1">Pin your exact delivery location</p>
                  </div>
                </div>

                <button
                  onClick={() => setStep(2)}
                  className="mt-6 w-full bg-primary text-white py-3 rounded-lg font-semibold hover:bg-accent transition-colors"
                >
                  Continue to Payment
                </button>
              </div>
            )}

            {/* Step 2: Payment Method */}
            {step === 2 && (
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 sm:mb-6">Payment Method</h2>

                <div className="space-y-4">
                  <label className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg cursor-pointer hover:border-primary transition-colors">
                    <input
                      type="radio"
                      name="payment"
                      value="mobile-money"
                      checked={paymentMethod === 'mobile-money'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-4 h-4 text-primary shrink-0"
                    />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">Mobile Money</p>
                      <p className="text-sm text-gray-600">MTN Mobile Money or Airtel Money</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg cursor-pointer hover:border-primary transition-colors">
                    <input
                      type="radio"
                      name="payment"
                      value="card"
                      checked={paymentMethod === 'card'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-4 h-4 text-primary shrink-0"
                    />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">Credit/Debit Card</p>
                      <p className="text-sm text-gray-600">Visa, Mastercard</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-4 p-4 border border-gray-200 rounded-lg cursor-pointer hover:border-primary transition-colors">
                    <input
                      type="radio"
                      name="payment"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-4 h-4 text-primary shrink-0"
                    />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">Cash on Delivery</p>
                      <p className="text-sm text-gray-600">Pay when you receive your order</p>
                    </div>
                  </label>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <button
                    onClick={() => setStep(1)}
                    className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    className="flex-1 bg-primary text-white py-3 rounded-lg font-semibold hover:bg-accent transition-colors"
                  >
                    Review Order
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Review & Place Order */}
            {step === 3 && (
              <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 sm:mb-6">Review Your Order</h2>

                {/* Seller Disclosure */}
                <div className="mb-6">
                  <SellerDisclosure
                    seller="Élair Parfumerie"
                    payee="Élair Parfumerie"
                    fulfilledBy="Élair Parfumerie"
                    verificationState="verified"
                    rating={4.8}
                    reviewCount={8100}
                  />
                </div>

                {/* Terms Acknowledgement */}
                <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                  <label className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 w-4 h-4 text-primary shrink-0" />
                    <span className="text-sm text-gray-700">
                      I agree to the <a href="#" className="text-primary hover:underline">Terms of Service</a> and{' '}
                      <a href="#" className="text-primary hover:underline">Return Policy</a>. I understand that this order
                      will be fulfilled by Élair Parfumerie and payment will be processed securely.
                    </span>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <button
                    onClick={() => setStep(2)}
                    className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
                  >
                    Back
                  </button>
                  <Link
                    to="/orders"
                    className="flex-1 bg-primary text-white py-3 rounded-lg font-semibold text-center hover:bg-accent transition-colors"
                  >
                    Place Order
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 sticky top-24">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Order Summary</h2>

              <div className="space-y-4 mb-6">
                {orderItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2 text-sm">
                    <span className="text-gray-600">{item.name} × {item.qty}</span>
                    <span className="font-medium shrink-0">UGX {(item.price * item.qty).toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-200 pt-4 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-medium">UGX {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Delivery Fee</span>
                  <span className="font-medium">UGX {deliveryFee.toLocaleString()}</span>
                </div>
                <div className="border-t border-gray-200 pt-3 flex justify-between">
                  <span className="font-bold text-gray-900">Total</span>
                  <span className="font-bold text-primary text-lg">UGX {total.toLocaleString()}</span>
                </div>
              </div>

              {/* Delivery Estimate */}
              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 text-gray-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                  </svg>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Estimated Delivery</p>
                    <p className="text-sm text-gray-600">2-3 business days to {address.city}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
