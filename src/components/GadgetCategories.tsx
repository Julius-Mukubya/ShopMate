const gadgetCategories = [
  {
    title: 'Gadgets for Entertainment Lovers',
    description: 'Level up your leisure time with the latest in audio, gaming, and streaming tech.',
    image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&h=600&fit=crop',
  },
  {
    title: 'Smart Cleaning Companions',
    description: 'Let intelligent gadgets take care of the mess—robot vacuums, smart mops, and more.',
    image: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?w=800&h=600&fit=crop',
  },
  {
    title: 'Sleep & Wellness Devices',
    description: 'Improve your rest and well-being with smart sleep aids and relaxation tools.',
    image: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=800&h=600&fit=crop',
  },
  {
    title: 'Travel-Friendly Tech Essentials',
    description: 'Compact, powerful, and ready to go—gadgets that make every journey smoother.',
    image: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=800&h=600&fit=crop',
  },
  {
    title: 'Everyday Home Helpers',
    description: 'From smart plugs to voice assistants—simplify your routines with clever gadgets.',
    image: 'https://images.unsplash.com/photo-1558002038-1055907df827?w=800&h=600&fit=crop',
  },
]

export default function GadgetCategories() {
  return (
    <section className="py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-3 gap-6">
          {gadgetCategories.map((category) => (
            <div key={category.title} className="group cursor-pointer">
              <div className="relative overflow-hidden rounded-lg aspect-[4/3] mb-4">
                <img
                  src={category.image}
                  alt={category.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <h3 className="text-white font-bold text-xl mb-2">{category.title}</h3>
                  <p className="text-gray-200 text-sm mb-3">{category.description}</p>
                  <button className="bg-white text-gray-900 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-100 transition-colors">
                    Shop now
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
