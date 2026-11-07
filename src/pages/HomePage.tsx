import HeroSection from '../components/HeroSection'
import CategoryGrid from '../components/CategoryGrid'
import PopularProducts from '../components/PopularProducts'
import FeaturedCollections from '../components/FeaturedCollections'
import CTASection from '../components/CTASection'

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <CategoryGrid />
      <PopularProducts />
      <FeaturedCollections />
      <CTASection />
    </div>
  )
}
