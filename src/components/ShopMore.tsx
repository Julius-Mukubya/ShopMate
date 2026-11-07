const categories = {
  "Men's": ['Shoes', 'Shirts', 'Watches', 'Jackets', 'Accessories'],
  "Women's": ['Dresses', 'Handbags', 'Heels', 'Tops', 'Jewelry'],
  'Beauty & Care': ['Skincare', 'Lipstick', 'Moisturizer', 'Face Mask', 'Shampoo'],
  'Home & Living': ['Scented Candles', 'Room Diffusers', 'Bedsheets', 'Kitchenware', 'Wall Decor'],
  'Active & Sports': ['Running Shoes', 'Gym Wear', 'Yoga Mats', 'Sports Bags', 'Water Bottles'],
  'Tech & Accessories': ['Wireless Earbuds', 'Phone Cases', 'Smartwatches', 'Chargers & Cables', 'Powerbanks'],
}

export default function ShopMore() {
  return (
    <section className="py-12 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-8">Shop More</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8">
          {Object.entries(categories).map(([category, items]) => (
            <div key={category}>
              <h3 className="font-semibold text-gray-900 mb-3">{category}</h3>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-gray-600 hover:text-black transition-colors">
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
