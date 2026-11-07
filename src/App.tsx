import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useState, createContext, useContext } from 'react'
import Header from './components/Header'
import SellerHeader from './components/SellerHeader'
import Footer from './components/Footer'
import AuthModal from './components/AuthModal'
import HomePage from './pages/HomePage'
import CategoryPage from './pages/CategoryPage'
import ProductPage from './pages/ProductPage'
import ProductsPage from './pages/ProductsPage'
import SellerDashboard from './pages/SellerDashboard'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import MyRequestsPage from './pages/MyRequestsPage'
import PostRequestPage from './pages/PostRequestPage'
import RequestDetailPage from './pages/RequestDetailPage'
import SuppliersPage from './pages/SuppliersPage'
import SupplierDetailPage from './pages/SupplierDetailPage'
import AccountPage from './pages/AccountPage'

interface AuthContextType {
  openLogin: () => void
  openSignup: () => void
}

const AuthContext = createContext<AuthContextType>({ openLogin: () => {}, openSignup: () => {} })

export function useAuth() {
  return useContext(AuthContext)
}

function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const isSellerDashboard = location.pathname.startsWith('/seller')

  return (
    <div className={`min-h-screen bg-white ${!isSellerDashboard ? 'pb-16 md:pb-0' : ''}`}>
      {isSellerDashboard ? <SellerHeader /> : <Header />}
      {children}
      {!isSellerDashboard && <Footer />}
    </div>
  )
}

export default function App() {
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')

  const openLogin = () => {
    setAuthMode('login')
    setAuthModalOpen(true)
  }

  const openSignup = () => {
    setAuthMode('signup')
    setAuthModalOpen(true)
  }

  return (
    <AuthContext.Provider value={{ openLogin, openSignup }}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/category" element={<CategoryPage />} />
            <Route path="/category/:id" element={<CategoryPage />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/requests" element={<MyRequestsPage />} />
            <Route path="/requests/new" element={<PostRequestPage />} />
            <Route path="/requests/:id" element={<RequestDetailPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
            <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/seller/dashboard" element={<SellerDashboard />} />
          </Routes>
        </Layout>
        <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} mode={authMode} />
      </BrowserRouter>
    </AuthContext.Provider>
  )
}
