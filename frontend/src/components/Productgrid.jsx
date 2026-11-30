import ProductCard from "./Productcard";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import "../styling/Productgrid.css";

const products = [
  {
    id: 1,
    slug: "textured-knit-overshirt",
    category: "Clothing",
    badge: "New",
    name: "Textured Knit Overshirt",
    description:
      "A comfortable everyday overshirt with a soft texture.",
    rating: 4.8,
    reviews: 126,
    price: "₹2,490",
    oldPrice: "₹3,290",
    discount: "24% off",
    details: [
      "Organic cotton",
      "3 colours",
    ],
    image:
      "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 2,
    slug: "daily-essentials-set",
    category: "Wellness",
    badge: "Bestseller",
    name: "Daily Essentials Set",
    description:
      "A simple wellness set for your everyday routine.",
    rating: 4.9,
    reviews: 214,
    price: "₹1,190",
    oldPrice: "₹1,490",
    discount: "20% off",
    details: [
      "Daily wellness",
      "60 capsules",
    ],
    image:
      "https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 3,
    slug: "cloud-boucle-lounge-chair",
    category: "Furniture",
    badge: "Editor's pick",
    name: "Cloud Bouclé Lounge Chair",
    description:
      "A soft and comfortable chair for modern interiors.",
    rating: 4.7,
    reviews: 84,
    price: "₹18,990",
    oldPrice: "₹23,500",
    discount: "19% off",
    details: [
      "Soft bouclé",
      "Free delivery",
    ],
    image:
      "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 4,
    slug: "everyday-runner-sneakers",
    category: "Footwear",
    badge: "Trending",
    name: "Everyday Runner Sneakers",
    description:
      "Lightweight sneakers designed for everyday comfort.",
    rating: 4.6,
    reviews: 178,
    price: "₹3,299",
    oldPrice: "₹4,499",
    discount: "27% off",
    details: [
      "Lightweight",
      "5 colours",
    ],
    image:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 5,
    slug: "wireless-headphones",
    category: "Electronics",
    badge: "Popular",
    name: "Wireless Headphones",
    description:
      "Clear sound and comfortable wireless listening.",
    rating: 4.8,
    reviews: 342,
    price: "₹4,999",
    oldPrice: "₹6,499",
    discount: "23% off",
    details: [
      "Bluetooth",
      "30-hour battery",
    ],
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 6,
    slug: "minimal-ceramic-vase",
    category: "Home Décor",
    badge: "Limited",
    name: "Minimal Ceramic Vase",
    description:
      "A handmade ceramic vase for calm, modern spaces.",
    rating: 4.5,
    reviews: 68,
    price: "₹899",
    oldPrice: "₹1,299",
    discount: "31% off",
    details: [
      "Handmade",
      "Matte finish",
    ],
    image:
      "https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=900&q=85",
  },
];


export default function Productgrid() {
  const handleAddToCart = (product) => {
    console.log(`${product.name} added to cart`);
  };

  return (
    <>
    <h3 className="Product_title">Popular Products</h3>
    <section className="product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAdd={handleAddToCart}
        />
      ))}
    </section>
    <div className="explore-products">
      <Link to="/products" className="explore-products-button">
        <span>Explore More Products</span>
        <ArrowRight size={20} />
      </Link>
    </div>
    </>
  );
}