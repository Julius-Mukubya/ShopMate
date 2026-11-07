import { useState } from 'react'
import { Link } from 'react-router-dom'
import SellerDisclosure from '../components/shared/SellerDisclosure'

interface CartItem {
  id: number
  name: string
  price: number
  quantity: number
  image: string
  seller: string
}

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([
    {
      id: 1,
      name: 'Bloom Essence by LUNARE - 100ml Eau De Parfum',
      price: 320000,
      quantity: 1,
      image: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=200&h=200&fit=crop',
      seller: 'Élair Parfumerie',
    },
    {
      id: 2,
      name: 'Rose Élégance Classic Romance Perfume - 50ml',
      price: 1020000,
      quantity: 2,
      image: 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=200&h=200&fit=crop',
      seller: 'Élair Parfumerie',
    },
  ])

  const [savedForLater, setSavedForLater] = useState<CartItem[]>([])

  const updateQuantity = (id: number, newQty: number) => {
    if (newQty < 1) return
    setItems(items.map((item) => (item.id === id ? { ...item, quantity: newQty } : item)))
  }

  const removeItem = (id: number) => {
    setItems(items.filter((item) => item.id !== id))
  }

  const saveForLater = (id: number) => {
    const item = items.find((i) => i.id === id)
    if (item) {
      setSavedForLater([...savedForLater, item])
      removeItem(id)
    }
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const deliveryFee = 15000
  const total = subtotal + deliveryFee

  // Check if all items are from same seller
  const sellers = [...new Set(items.map((item) => item.seller))]
  const isSingleSeller = sellers.length === 1

  return (
    <div className="pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8">Shopping Cart</h1>

        {!isSingleSeller && items.length > 0 && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              <strong>Note:</strong> Your cart contains items from multiple sellers. Each seller's items will be processed as separate orders.
            </p>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            {items.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg border border-gray-200 px-4">
                <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <p className="text-gray-600 text-lg">Your cart is empty</p>
                <Link to="/" className="mt-4 inline-block text-primary font-medium hover:underline">
                  Continue Shopping →
                </Link>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.id} className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                    <img src={item.image} alt={item.name} className="w-full sm:w-32 h-48 sm:h-32 object-cover rounded-lg shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 mb-1 sm:mb-2">{item.name}</h3>
                      <p className="text-sm text-gray-600 mb-4">Sold by {item.seller}</p>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="w-8 h-8 border border-gray-300 rounded-lg flex items-center justify-center hover:bg-gray-50"
                          >
                            -
                          </button>
                          <span className="w-8 text-center font-medium">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="w-8 h-8 border border-gray-300 rounded-lg flex items-center justify-center hover:bg-gray-50"
                          >
                            +
                          </button>
                        </div>

                        <p className="text-base sm:text-lg font-bold text-primary">UGX {(item.price * item.quantity).toLocaleString()}</p>
                      </div>

                      <div className="mt-4 flex gap-4">
                        <button
                          onClick={() => removeItem(item.id)}
                          className="text-sm text-red-600 hover:text-red-700 font-medium"
                        >
                          Remove
                        </button>
                        <button
                          onClick={() => saveForLater(item.id)}
                          className="text-sm text-gray-600 hover:text-gray-700 font-medium"
                        >
                          Save for later
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}

            {/* Saved for Later */}
            {savedForLater.length > 0 && (
              <div className="mt-8">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Saved for Later</h2>
                <div className="space-y-4">
                  {savedForLater.map((item) => (
                    <div key={item.id} className="bg-gray-50 rounded-lg border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                      <img src={item.image} alt={item.name} className="w-20 h-20 object-cover rounded-lg shrink-0" />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 text-sm">{item.name}</h3>
                        <p className="text-sm text-gray-600">UGX {item.price.toLocaleString()}</p>
                      </div>
                      <button
                        onClick={() => {
                          setItems([...items, item])
                          setSavedForLater(savedForLater.filter((i) => i.id !== item.id))
                        }}
                        className="text-sm text-primary font-medium hover:underline self-start sm:self-center"
                      >
                        Move to cart
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 sticky top-24">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Order Summary</h2>

              {isSingleSeller && items.length > 0 && (
                <div className="mb-4">
                  <SellerDisclosure
                    seller={sellers[0]}
                    verificationState="verified"
                    rating={4.8}
                    reviewCount={8100}
                  />
                </div>
              )}

              <div className="space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal ({items.reduce((sum, item) => sum + item.quantity, 0)} items)</span>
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

              <Link
                to="/checkout"
                className="block w-full bg-primary text-white py-3 rounded-lg font-semibold text-center hover:bg-accent transition-colors"
              >
                Proceed to Checkout
              </Link>

              <p className="mt-4 text-xs text-gray-500 text-center">
                Secure checkout powered by ShopMate
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
