import { Link, useNavigate } from 'react-router-dom'
import RequestForm from '../components/RequestForm'

export default function PostRequestPage() {
  const navigate = useNavigate()

  const handleSubmit = (data: any) => {
    console.log('Request submitted:', data)
    navigate('/requests')
  }

  return (
    <div className="pb-12">
      {/* Hero Banner */}
      <div className="relative py-12 sm:h-64 bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden flex items-center justify-center">
        <div className="flex flex-col items-center justify-center text-black text-center px-4">
          <h1 className="text-2xl sm:text-4xl font-bold mb-2 sm:mb-4">Post a Product Request</h1>
          <p className="text-sm sm:text-lg max-w-2xl">
            Tell us what you're looking for and receive offers from verified sellers across Uganda.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 sm:mt-12">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-8">
          <RequestForm onSubmit={handleSubmit} />
        </div>

        <div className="mt-6 text-center">
          <Link to="/requests" className="text-primary hover:underline">
            ← Back to My Requests
          </Link>
        </div>
      </div>
    </div>
  )
}
