import { useState } from 'react'

interface RequestFormProps {
  onSubmit: (data: any) => void
}

const categories = [
  { id: 'skincare', name: 'Skincare & Beauty' },
  { id: 'home-living', name: 'Home & Living' },
  { id: 'gadget', name: 'Gadgets & Electronics' },
  { id: 'groceries', name: 'Groceries' },
  { id: 'baby-kids', name: 'Baby & Kids' },
  { id: 'hobbies', name: 'Hobbies' },
  { id: 'pet-supplies', name: 'Pet Supplies' },
  { id: 'fashion', name: 'Fashion' },
]

export default function RequestForm({ onSubmit }: RequestFormProps) {
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    images: [] as string[],
    quantity: 1,
    condition: 'new' as 'new' | 'used' | 'refurbished',
    budgetMin: '',
    budgetMax: '',
    deliveryLocation: '',
    category: '',
    expiryDate: '',
  })

  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (step < 3) {
      setStep(step + 1)
    } else {
      onSubmit(formData)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
      {/* Progress Indicator */}
      <div className="flex items-center justify-center mb-6 sm:mb-8">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-semibold text-sm sm:text-base ${
              s <= step ? 'bg-black text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              {s}
            </div>
            {s < 3 && (
              <div className={`w-10 sm:w-16 h-1 ${s < step ? 'bg-black' : 'bg-gray-200'}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step 1: Product Details */}
      {step === 1 && (
        <div className="space-y-5 sm:space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Product Title *</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., iPhone 15 Pro Max 256GB"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Description *</label>
            <textarea
              value={formData.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Describe what you're looking for in detail..."
              rows={4}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Category *</label>
            <select
              value={formData.category}
              onChange={(e) => updateField('category', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
              required
            >
              <option value="">Select a category</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Condition *</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              {(['new', 'used', 'refurbished'] as const).map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => updateField('condition', cond)}
                  className={`px-4 py-3 rounded-lg border-2 font-medium capitalize transition-colors ${
                    formData.condition === cond
                      ? 'border-black bg-black text-white'
                      : 'border-gray-300 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {cond}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Quantity & Budget */}
      {step === 2 && (
        <div className="space-y-5 sm:space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Quantity *</label>
            <input
              type="number"
              value={formData.quantity}
              onChange={(e) => updateField('quantity', parseInt(e.target.value))}
              min={1}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Budget Range (UGX) *</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                value={formData.budgetMin}
                onChange={(e) => updateField('budgetMin', e.target.value)}
                placeholder="Min (e.g., 1,000,000)"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
                required
              />
              <input
                type="text"
                value={formData.budgetMax}
                onChange={(e) => updateField('budgetMax', e.target.value)}
                placeholder="Max (e.g., 2,000,000)"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Delivery Location *</label>
            <input
              type="text"
              value={formData.deliveryLocation}
              onChange={(e) => updateField('deliveryLocation', e.target.value)}
              placeholder="e.g., Kampala, Uganda"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Request Expiry Date *</label>
            <input
              type="date"
              value={formData.expiryDate}
              onChange={(e) => updateField('expiryDate', e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black"
              required
            />
          </div>
        </div>
      )}

      {/* Step 3: Images & Review */}
      {step === 3 && (
        <div className="space-y-5 sm:space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Product Images</label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 sm:p-8 text-center hover:border-black transition-colors cursor-pointer">
              <svg className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-3 sm:mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-sm sm:text-base text-gray-600 mb-2">Drag and drop images here, or click to browse</p>
              <p className="text-xs text-gray-500">PNG, JPG up to 10MB each (max 5 images)</p>
            </div>
          </div>

          {/* Summary */}
          <div className="bg-gray-50 rounded-lg p-4 sm:p-6 space-y-3">
            <h3 className="font-semibold text-gray-900 mb-3 sm:mb-4">Request Summary</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-sm">
              <div>
                <span className="text-gray-600">Title:</span>
                <p className="font-medium">{formData.title || 'Not provided'}</p>
              </div>
              <div>
                <span className="text-gray-600">Category:</span>
                <p className="font-medium capitalize">{formData.category?.replace('-', ' ') || 'Not selected'}</p>
              </div>
              <div>
                <span className="text-gray-600">Condition:</span>
                <p className="font-medium capitalize">{formData.condition}</p>
              </div>
              <div>
                <span className="text-gray-600">Quantity:</span>
                <p className="font-medium">{formData.quantity}</p>
              </div>
              <div>
                <span className="text-gray-600">Budget:</span>
                <p className="font-medium">UGX {formData.budgetMin || '0'} - {formData.budgetMax || '0'}</p>
              </div>
              <div>
                <span className="text-gray-600">Location:</span>
                <p className="font-medium">{formData.deliveryLocation || 'Not specified'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-6 sm:mt-8">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="flex-1 border-2 border-gray-300 text-gray-700 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
          >
            Back
          </button>
        )}
        <button
          type="submit"
          className="flex-1 bg-black text-white py-3 rounded-lg font-semibold hover:bg-gray-800 transition-colors"
        >
          {step === 3 ? 'Post Request' : 'Continue'}
        </button>
      </div>
    </form>
  )
}
