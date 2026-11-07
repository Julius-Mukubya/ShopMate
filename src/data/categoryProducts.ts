export interface Product {
  id: number
  name: string
  price: string
  rating: number
  reviews: number
  image: string
  seller: string
  isVerified: boolean
  stock: number | 'low' | 'out'
  deliveryEstimate: string
}

const skincareProducts: Product[] = [
  { id: 1, name: 'Vitamin C Brightening Serum', price: '85,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&h=400&fit=crop', seller: 'Glow Naturals', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Hyaluronic Acid Moisturizer', price: '65,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?w=400&h=400&fit=crop', seller: 'SkinCare Pro', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Niacinamide Pore Minimizer', price: '55,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1570194065650-d99fb4b38b15?w=400&h=400&fit=crop', seller: 'Beauty Essentials', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Retinol Night Cream', price: '95,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400&h=400&fit=crop', seller: 'Derma Solutions', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'SPF 50 Sunscreen Daily Protection', price: '45,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&h=400&fit=crop', seller: 'Sun Shield Co', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Rose Water Toner', price: '35,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?w=400&h=400&fit=crop', seller: 'Natural Beauty', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Charcoal Face Mask', price: '40,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=400&h=400&fit=crop', seller: 'Pure Skin', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Aloe Vera Gel Soothing', price: '30,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?w=400&h=400&fit=crop', seller: 'Herbal Care', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Eye Cream Anti-Aging', price: '75,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=400&h=400&fit=crop', seller: 'Youth Glow', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Exfoliating Scrub Gentle', price: '42,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1556228852-6d35a585d566?w=400&h=400&fit=crop', seller: 'Fresh Face', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const homeLivingProducts: Product[] = [
  { id: 1, name: 'Ceramic Vase Modern Design', price: '120,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?w=400&h=400&fit=crop', seller: 'Home Decor Plus', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Throw Pillow Set of 4', price: '85,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=400&h=400&fit=crop', seller: 'Cozy Living', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Wall Clock Minimalist', price: '65,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?w=400&h=400&fit=crop', seller: 'Time & Style', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Scented Candle Lavender', price: '35,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1602607616900-3846e0f52929?w=400&h=400&fit=crop', seller: 'Aroma Home', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'Table Lamp LED Adjustable', price: '95,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&h=400&fit=crop', seller: 'Light Works', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Photo Frame Set Wooden', price: '55,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1513519245088-0e12902e35ca?w=400&h=400&fit=crop', seller: 'Memory Keepers', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Storage Basket Woven', price: '45,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?w=400&h=400&fit=crop', seller: 'Organize It', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Curtain Panels Blackout', price: '110,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=400&h=400&fit=crop', seller: 'Window Dressings', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Area Rug Bohemian Style', price: '180,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1575414003591-ece8d141699a?w=400&h=400&fit=crop', seller: 'Floor Art', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Plant Pot Ceramic Large', price: '50,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400&h=400&fit=crop', seller: 'Green Thumb', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const gadgetProducts: Product[] = [
  { id: 1, name: 'Wireless Earbuds Pro', price: '250,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&h=400&fit=crop', seller: 'Tech Hub', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Smart Watch Fitness Tracker', price: '380,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=400&h=400&fit=crop', seller: 'Wearable Tech', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Portable Charger 20000mAh', price: '120,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1609592424308-64674c8731ac?w=400&h=400&fit=crop', seller: 'Power Up', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Bluetooth Speaker Waterproof', price: '180,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&h=400&fit=crop', seller: 'Sound Wave', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'USB-C Hub Multiport', price: '95,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1625723044792-44de16ccb4e9?w=400&h=400&fit=crop', seller: 'Connect All', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Phone Stand Adjustable', price: '35,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1586495777744-4413f21062dc?w=400&h=400&fit=crop', seller: 'Desk Essentials', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Webcam HD 1080p', price: '150,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1587826080692-f439cd0b70da?w=400&h=400&fit=crop', seller: 'Stream Pro', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Mechanical Keyboard RGB', price: '280,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=400&h=400&fit=crop', seller: 'Gaming Gear', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Mouse Wireless Ergonomic', price: '75,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400&h=400&fit=crop', seller: 'Comfort Tech', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Screen Protector Tempered Glass', price: '25,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1603351154351-5cfb3d04ef32?w=400&h=400&fit=crop', seller: 'Protect Plus', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const groceriesProducts: Product[] = [
  { id: 1, name: 'Organic Rice 5kg', price: '45,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=400&fit=crop', seller: 'Farm Fresh', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Cooking Oil 2L', price: '32,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=400&fit=crop', seller: 'Kitchen Basics', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Sugar 2kg White', price: '18,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1581453904507-626ddb717f14?w=400&h=400&fit=crop', seller: 'Sweet Life', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Tea Bags Box of 100', price: '22,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1597481499750-3e6b22637e12?w=400&h=400&fit=crop', seller: 'Tea Time', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'Coffee Grounds 500g', price: '35,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=400&h=400&fit=crop', seller: 'Brew Masters', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Pasta Spaghetti 500g', price: '12,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=400&h=400&fit=crop', seller: 'Italian Foods', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Tomato Sauce 700ml', price: '15,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1472476443507-c7a392dd6182?w=400&h=400&fit=crop', seller: 'Sauce World', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Breakfast Cereal 400g', price: '28,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1521483451569-e33803c0330c?w=400&h=400&fit=crop', seller: 'Morning Start', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Canned Beans 400g', price: '8,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1564834724105-918b73d1b9e0?w=400&h=400&fit=crop', seller: 'Pantry Staples', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Flour Wheat 2kg', price: '20,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1627485937980-221c88ac04f9?w=400&h=400&fit=crop', seller: 'Baking Supplies', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const babyKidsProducts: Product[] = [
  { id: 1, name: 'Baby Diapers Pack of 50', price: '65,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1544126592-807ade215a0b?w=400&h=400&fit=crop', seller: 'Baby Care', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Baby Wipes Sensitive 200ct', price: '25,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=400&h=400&fit=crop', seller: 'Little Ones', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Baby Bottle Set BPA Free', price: '45,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=400&h=400&fit=crop', seller: 'Feeding Time', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Stroller Lightweight Foldable', price: '450,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=400&h=400&fit=crop', seller: 'Baby Gear Pro', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'Baby Clothes Set 5pc', price: '55,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1522771930-78848dc92939?w=400&h=400&fit=crop', seller: 'Tiny Threads', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Diaper Bag Backpack', price: '85,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop', seller: 'Mom Essentials', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Baby Monitor Video', price: '280,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=400&h=400&fit=crop', seller: 'Safety First', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'High Chair Adjustable', price: '320,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=400&h=400&fit=crop', seller: 'Growing Kids', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Baby Shampoo Gentle', price: '18,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=400&h=400&fit=crop', seller: 'Clean Baby', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Toy Blocks Educational', price: '42,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=400&h=400&fit=crop', seller: 'Play Learn', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const hobbiesProducts: Product[] = [
  { id: 1, name: 'Painting Set Acrylic 24 Colors', price: '75,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&h=400&fit=crop', seller: 'Art Supply Co', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Sketchbook A4 Hardbound', price: '35,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=400&h=400&fit=crop', seller: 'Creative Minds', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Guitar Strings Steel Set', price: '28,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=400&h=400&fit=crop', seller: 'Music Shop', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Yoga Mat Premium Non-Slip', price: '65,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1592432678016-e910b452f9a2?w=400&h=400&fit=crop', seller: 'Fit Life', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'Chess Set Wooden Classic', price: '95,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?w=400&h=400&fit=crop', seller: 'Game Masters', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Knitting Needles Set Bamboo', price: '42,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1605218427306-022ba6c5545f?w=400&h=400&fit=crop', seller: 'Craft Corner', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Drone Mini Camera HD', price: '380,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1507582020474-9a35b7d455d9?w=400&h=400&fit=crop', seller: 'Sky View', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Photography Tripod Flexible', price: '55,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=400&h=400&fit=crop', seller: 'Photo Pro', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Calligraphy Pen Set', price: '48,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400&h=400&fit=crop', seller: 'Write Beautiful', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Model Kit Airplane 1:72', price: '62,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop', seller: 'Build It', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const petSuppliesProducts: Product[] = [
  { id: 1, name: 'Dog Food Premium 5kg', price: '85,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1589924691995-400dc1eccd79?w=400&h=400&fit=crop', seller: 'Pet Nutrition', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Cat Litter Clumping 10L', price: '45,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1514888286974-6c102603b6c8?w=400&h=400&fit=crop', seller: 'Feline Friends', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Pet Bed Orthopedic Large', price: '120,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1541781777631-fa9531908431?w=400&h=400&fit=crop', seller: 'Comfy Pets', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Dog Leash Retractable', price: '35,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=400&h=400&fit=crop', seller: 'Walk Time', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'Cat Toys Interactive Set', price: '28,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=400&h=400&fit=crop', seller: 'Playful Pets', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Pet Grooming Kit Complete', price: '65,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1516734212186-a9696a363497?w=400&h=400&fit=crop', seller: 'Groom Pro', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Aquarium Filter System', price: '95,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?w=400&h=400&fit=crop', seller: 'Aqua Life', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Bird Cage Large Metal', price: '180,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?w=400&h=400&fit=crop', seller: 'Avian Home', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Pet Shampoo Hypoallergenic', price: '22,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=400&h=400&fit=crop', seller: 'Clean Paws', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Hamster Wheel Silent', price: '32,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1425082661507-d6d2f62a0469?w=400&h=400&fit=crop', seller: 'Small Pets', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

const fashionProducts: Product[] = [
  { id: 1, name: 'Ankara Print Dress', price: '95,000', rating: 4.7, reviews: 328, image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&h=400&fit=crop', seller: 'Afri Fashion', isVerified: true, stock: 15, deliveryEstimate: '2-3 days' },
  { id: 2, name: 'Leather Handbag Tote', price: '180,000', rating: 4.5, reviews: 212, image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=400&h=400&fit=crop', seller: 'Bag Boutique', isVerified: true, stock: 8, deliveryEstimate: '1-2 days' },
  { id: 3, name: 'Men\'s Casual Shirt Slim Fit', price: '65,000', rating: 4.8, reviews: 189, image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&h=400&fit=crop', seller: 'Style House', isVerified: false, stock: 'low', deliveryEstimate: '3-5 days' },
  { id: 4, name: 'Running Shoes Lightweight', price: '145,000', rating: 4.4, reviews: 165, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop', seller: 'Footwear Pro', isVerified: true, stock: 20, deliveryEstimate: '2-3 days' },
  { id: 5, name: 'Sunglasses UV Protection', price: '55,000', rating: 4.2, reviews: 95, image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400&h=400&fit=crop', seller: 'Shade Styles', isVerified: false, stock: 5, deliveryEstimate: '4-6 days' },
  { id: 6, name: 'Wristwatch Analog Classic', price: '220,000', rating: 4.6, reviews: 178, image: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=400&h=400&fit=crop', seller: 'Time Pieces', isVerified: true, stock: 12, deliveryEstimate: '2-3 days' },
  { id: 7, name: 'Scarf Silk Patterned', price: '42,000', rating: 4.7, reviews: 142, image: 'https://images.unsplash.com/photo-1520903920243-00d872a2d1c9?w=400&h=400&fit=crop', seller: 'Accessory Lane', isVerified: true, stock: 'out', deliveryEstimate: '7-10 days' },
  { id: 8, name: 'Jeans Denim Straight Leg', price: '85,000', rating: 4.5, reviews: 122, image: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&h=400&fit=crop', seller: 'Denim Works', isVerified: false, stock: 3, deliveryEstimate: '3-5 days' },
  { id: 9, name: 'Earrings Gold Plated Hoops', price: '38,000', rating: 4.3, reviews: 88, image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=400&h=400&fit=crop', seller: 'Jewel Box', isVerified: true, stock: 25, deliveryEstimate: '1-2 days' },
  { id: 10, name: 'Backpack Canvas Vintage', price: '95,000', rating: 4.6, reviews: 154, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop', seller: 'Carry All', isVerified: true, stock: 10, deliveryEstimate: '2-4 days' },
]

export const categoryData: Record<string, { name: string; products: Product[] }> = {
  skincare: { name: 'Skincare', products: skincareProducts },
  'home-living': { name: 'Home & Living', products: homeLivingProducts },
  gadget: { name: 'Gadgets', products: gadgetProducts },
  groceries: { name: 'Groceries', products: groceriesProducts },
  'baby-kids': { name: 'Baby & Kids', products: babyKidsProducts },
  hobbies: { name: 'Hobbies', products: hobbiesProducts },
  'pet-supplies': { name: 'Pet Supplies', products: petSuppliesProducts },
  fashion: { name: 'Fashion', products: fashionProducts },
}
