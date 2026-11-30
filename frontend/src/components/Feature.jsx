import React from "react";
import {
  Truck,
  HandHeart,
  CreditCard,
  MessagesSquare,
} from "lucide-react";

import "../styling/Feature.css";

const featureData = [
  {
    id: 1,
    title: "Free Shipping",
    icon: Truck,
  },
  {
    id: 2,
    title: "100% Satisfaction",
    icon: HandHeart,
  },
  {
    id: 3,
    title: "Secure Payments",
    icon: CreditCard,
  },
  {
    id: 4,
    title: "24/7 Support",
    icon: MessagesSquare,
  },
];

const Feature = () => {
  return (
    <section className="service-features">
      {featureData.map(({ id, title, icon: Icon }) => (
        <article className="service-feature-card" key={id}>
          <div className="service-feature-icon">
            <Icon size={30} strokeWidth={2.2} />
          </div>

          <h3 className="service-feature-title">{title}</h3>
        </article>
      ))}
    </section>
  );
};

export default Feature;