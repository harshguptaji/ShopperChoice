// import { ShoppingCart } from "lucide-react";
// import "../styling/Pointercarousel.css";

// const trainItems = [
//   "Free delivery above ₹999",
//   "New products every week",
//   "Easy 7-day returns",
//   "Secure online payments",
//   "Best prices guaranteed",
//   "Customer support available",
// ];

// function TrainItems({ hidden = false }) {
//   return (
//     <div className="train-group" aria-hidden={hidden}>
//       {trainItems.map((item, index) => (
//         <div className="train-item" key={`${item}-${index}`}>
//           <span>{item}</span>

//           <ShoppingCart
//             className="train-cart-icon"
//             size={22}
//             strokeWidth={2.2}
//           />
//         </div>
//       ))}
//     </div>
//   );
// }

// export default function Pointercarousel() {
//   if (trainItems.length === 0) return null;

//   return (
//     <section
//       className="train-carousel"
//       aria-label="Store announcements"
//     >
//       <div className="train-track">
//         <TrainItems />
//         <TrainItems hidden />
//       </div>
//     </section>
//   );
// }

import "../styling/Pointercarousel.css";

const trainItems = [
  "Free delivery above ₹999",
  "New products every week",
  "Easy 7-day returns",
  "Secure online payments",
  "Best prices guaranteed",
  "Customer support available",
];

function ShoppingBagIcon() {
  return <span className="train-bag-icon" aria-hidden="true" />;
}

function TrainItems({ hidden = false }) {
  return (
    <div className="train-group" aria-hidden={hidden}>
      {trainItems.map((item, index) => (
        <div className="train-item" key={`${item}-${index}`}>
          <span>{item}</span>
          <ShoppingBagIcon />
        </div>
      ))}
    </div>
  );
}

export default function Pointercarousel() {
  if (trainItems.length === 0) return null;

  return (
    <section
      className="train-carousel"
      aria-label="Store announcements"
    >
      <div className="train-track">
        <TrainItems />
        <TrainItems hidden />
      </div>
    </section>
  );
}