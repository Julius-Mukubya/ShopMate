import { Link } from 'react-router-dom'

interface RequestCardProps {
  id: number
  title: string
  budgetMin: string
  budgetMax: string
  status: 'open' | 'offers_received' | 'accepted' | 'expired' | 'closed'
  offerCount: number
  postedDate: string
  expiryDate: string
  image: string
  category: string
}

const statusConfig = {
  open: { label: 'Open', color: 'bg-green-100 text-green-700' },
  offers_received: { label: 'Offers Received', color: 'bg-gray-900 text-white' },
  accepted: { label: 'Accepted', color: 'bg-gray-200 text-gray-900' },
  expired: { label: 'Expired', color: 'bg-gray-100 text-gray-700' },
  closed: { label: 'Closed', color: 'bg-gray-200 text-gray-600' },
}

export default function RequestCard({
  id,
  title,
  budgetMin,
  budgetMax,
  status,
  offerCount,
  postedDate,
  expiryDate,
  image,
  category,
}: RequestCardProps) {
  const statusInfo = statusConfig[status]
  const daysRemaining = Math.ceil((new Date(expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))

  return (
    <Link to={`/requests/${id}`} className="group cursor-pointer block">
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
        {/* Image */}
        <div className="relative aspect-video bg-gray-100">
          <img src={image} alt={title} className="w-full h-full object-cover" />
          
          {/* Status badge */}
          <span className={`absolute top-2 left-2 text-xs px-2 py-1 rounded font-medium ${statusInfo.color}`}>
            {statusInfo.label}
          </span>

          {/* Offer count */}
          {offerCount > 0 && (
            <span className="absolute top-2 right-2 bg-black text-white text-xs px-2 py-1 rounded font-medium">
              {offerCount} offer{offerCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          <h3 className="text-sm font-medium text-gray-900 mb-3 line-clamp-2">{title}</h3>
          
          <div className="bg-gray-50 rounded-lg p-3 mb-4">
            <p className="text-xs text-gray-600 mb-1">Budget Range</p>
            <p className="text-sm font-semibold text-gray-900">UGX {budgetMin} - {budgetMax}</p>
          </div>

          <div className="flex items-center justify-between text-xs text-gray-500">
            <span className="capitalize px-2 py-1 bg-gray-100 rounded">{category.replace('-', ' ')}</span>
            <span className="font-medium">{daysRemaining > 0 ? `${daysRemaining} days left` : 'Expired'}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
          <div className="flex items-center justify-between text-sm">
            <span className="text-xs text-gray-500">Posted {new Date(postedDate).toLocaleDateString()}</span>
            <span className="text-primary font-semibold group-hover:underline">View Details →</span>
          </div>
        </div>
      </div>
    </Link>
  )
}
