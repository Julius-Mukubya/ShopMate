# NeoMart - Page Routes Guide

All pages are now live at **http://localhost:5173**

## Available Routes

### 1. Homepage
**URL:** `http://localhost:5173/`
- Hero section with CTA
- Category grid (8 categories)
- Value propositions
- Featured collections
- Product carousels
- Popular products
- Top rated stores
- Shop more links
- Footer

### 2. Category Details Page
**URL:** `http://localhost:5173/category/fragrance`
- Banner hero with category title
- Filter sidebar (Category, Concentrate, Type, Size, Longevity, Ratings)
- Sort options (Popular, Newest, Free Shipping)
- Product grid (5 columns)
- Pagination (18 pages)
- Each product: image, price (IDR), name, rating, reviews

### 3. Product Detail Page
**URL:** `http://localhost:5173/product/bloom-essence`
- Image gallery (5 thumbnails + main image)
- Store info (Élair Parfumerie, 4.8 rating)
- Product name: "Bloom Essence by LUNARE"
- Price: IDR 320,000 (discounted from 400,000)
- Size selector (100ml, 50ml, 30ml)
- Concentrate selector (Eau De Perfume, etc.)
- Add to cart / Buy now buttons
- Free delivery info
- Tabs: Description, Reviews, Support
- Detailed fragrance notes (Top, Middle, Base)
- Related products carousel

### 4. Seller Dashboard
**URL:** `http://localhost:5173/seller/dashboard`
- Sidebar navigation (Home, Inbox, Orders, Products, Analytics, Payments, Settings)
- Store profile (Élair Parfumerie, Star Seller badge)
- Stats: Open time, transactions, followers
- Welcome banner "Welcome Back Jerome"
- 4 stat cards: Today's Sale, Orders, Visitors
- Sales performance chart (12/6/3 months, 30 days)
- Top performing products (3 items with revenue)
- Recent orders table (Order ID, Customer, Products, Total, Status)
- Order statuses: Shipped (green), Processing (yellow)

## Navigation Tips

- Click the NeoMart logo to return to homepage
- Category cards on homepage link to `/category/:id`
- Product cards link to `/product/:id`
- Seller dashboard has its own header (no footer)
- All pages share consistent purple/blue branding

## Tech Stack

- React 19 + TypeScript
- Vite (dev server)
- Tailwind CSS v4
- React Router DOM (navigation)
- Unsplash images (placeholders)
