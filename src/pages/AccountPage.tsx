import { useState } from 'react'
import WorkspaceSwitcher, { Workspace } from '../components/shared/WorkspaceSwitcher'

const userWorkspaces: Workspace[] = [
  { id: 'customer', name: 'Personal Shopping', type: 'customer', icon: '🛍️' },
  { id: 'broker', name: 'Kampala Deals Broker', type: 'broker', icon: '🤝' },
  { id: 'supplier', name: 'Élair Parfumerie', type: 'supplier', icon: '🏪' },
]

export default function AccountPage() {
  const [activeTab, setActiveTab] = useState<'profile' | 'addresses' | 'security'>('profile')
  const [currentWorkspace, setCurrentWorkspace] = useState('customer')

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <h1 className="text-2xl sm:text-3xl font-bold mb-2">My Account</h1>
        <p className="text-sm sm:text-base text-gray-600 mb-6 sm:mb-8">Manage your ShopMate profile and preferences</p>

        {/* Workspace Switcher */}
        <div className="mb-6 sm:mb-8 p-4 sm:p-6 bg-white rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4">Current Workspace</h2>
          <WorkspaceSwitcher
            workspaces={userWorkspaces}
            currentWorkspace={currentWorkspace}
            onSwitch={setCurrentWorkspace}
          />
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="border-b border-gray-200 overflow-x-auto">
            <nav className="flex min-w-max">
              <button
                onClick={() => setActiveTab('profile')}
                className={`px-4 sm:px-6 py-3.5 sm:py-4 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'profile'
                    ? 'border-b-2 border-primary text-primary'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Profile
              </button>
              <button
                onClick={() => setActiveTab('addresses')}
                className={`px-4 sm:px-6 py-3.5 sm:py-4 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'addresses'
                    ? 'border-b-2 border-primary text-primary'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Addresses
              </button>
              <button
                onClick={() => setActiveTab('security')}
                className={`px-4 sm:px-6 py-3.5 sm:py-4 text-sm font-medium whitespace-nowrap ${
                  activeTab === 'security'
                    ? 'border-b-2 border-primary text-primary'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Security
              </button>
            </nav>
          </div>

          <div className="p-4 sm:p-6">
            {activeTab === 'profile' && (
              <div>
                <h3 className="text-lg sm:text-xl font-semibold mb-4">Profile Information</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      defaultValue="John Doe"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      defaultValue="john.doe@example.com"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      defaultValue="+256 700 123456"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Location</label>
                    <input
                      type="text"
                      defaultValue="Kampala, Uganda"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <button className="mt-4 w-full sm:w-auto px-6 py-2.5 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors font-medium">
                    Save Changes
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'addresses' && (
              <div>
                <h3 className="text-lg sm:text-xl font-semibold mb-4">Saved Addresses</h3>
                <div className="space-y-4">
                  <div className="p-4 border border-gray-200 rounded-lg">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <p className="font-semibold">Home</p>
                        <p className="text-sm text-gray-600 mt-1">
                          Plot 123, Kampala Road<br />
                          Kampala, Uganda<br />
                          +256 700 123456
                        </p>
                      </div>
                      <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded shrink-0">Default</span>
                    </div>
                  </div>
                  <div className="p-4 border border-gray-200 rounded-lg">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <p className="font-semibold">Office</p>
                        <p className="text-sm text-gray-600 mt-1">
                          Plot 456, Jinja Road<br />
                          Kampala, Uganda<br />
                          +256 700 789012
                        </p>
                      </div>
                    </div>
                  </div>
                  <button className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-primary hover:text-primary transition-colors">
                    + Add New Address
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'security' && (
              <div>
                <h3 className="text-lg sm:text-xl font-semibold mb-4">Security Settings</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                    <input
                      type="password"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                    <input
                      type="password"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <button className="mt-4 w-full sm:w-auto px-6 py-2.5 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors font-medium">
                    Update Password
                  </button>
                </div>

                <div className="mt-8 pt-8 border-t border-gray-200">
                  <h4 className="font-semibold mb-4">Two-Factor Authentication</h4>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-gray-600">Add an extra layer of security to your account</p>
                    </div>
                    <button className="w-full sm:w-auto px-4 py-2 border border-gray-300 rounded-lg hover:border-primary hover:text-primary transition-colors">
                      Enable
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
