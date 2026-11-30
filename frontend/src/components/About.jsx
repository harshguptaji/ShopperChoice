import { Link } from "react-router";
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  PackageCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import "../styling/About.css";

const statistics = [
  {
    id: 1,
    value: "10K+",
    label: "Happy customers",
  },
  {
    id: 2,
    value: "500+",
    label: "Curated products",
  },
  {
    id: 3,
    value: "25+",
    label: "Trusted partners",
  },
  {
    id: 4,
    value: "4.8/5",
    label: "Average rating",
  },
];

const values = [
  {
    id: 1,
    number: "01",
    icon: PackageCheck,
    title: "Curated with care",
    description:
      "Every collection is selected for quality, usefulness, and thoughtful everyday design.",
  },
  {
    id: 2,
    number: "02",
    icon: HeartHandshake,
    title: "Made for real life",
    description:
      "We bring together products that feel good to use, wear, share, and live with.",
  },
  {
    id: 3,
    number: "03",
    icon: ShieldCheck,
    title: "Shopping, simplified",
    description:
      "Clear details, secure checkout, and dependable support make every order easier.",
  },
];

const promises = [
  "Thoughtfully selected products",
  "Secure and simple checkout",
  "Reliable customer support",
  "Clear product information",
];

export default function About() {
  return (
    <main className="about-page">
      {/* Hero Section */}

      <section className="about-hero">
        <div className="about-hero-content">
          <span className="about-label">Our story · Since 2023</span>

          <h1>
            Better choices for
            <em>everyday living.</em>
          </h1>

          <p className="about-hero-description">
            TheShopersChoice is a modern marketplace built to make product
            discovery feel personal, simple, and dependable.
          </p>

          <div className="about-hero-actions">
            <Link to="/products" className="about-primary-button">
              Explore our collection
              <ArrowRight size={19} />
            </Link>

            <a href="#our-story" className="about-secondary-link">
              Read our story
            </a>
          </div>
        </div>

        <div className="about-hero-image-wrapper">
          <img
            className="about-hero-image"
            src="https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1400&q=88"
            alt="A thoughtfully curated clothing collection"
          />

          <div className="about-image-overlay" />

          <div className="about-quality-badge">
            <strong>100%</strong>
            <span>
              Thoughtfully
              <br />
              curated
            </span>
          </div>

          <div className="about-image-categories">
            Clothing · Wellness · Home · Technology
          </div>
        </div>
      </section>

      {/* Statistics */}

      <section className="about-statistics" aria-label="Company statistics">
        {statistics.map((statistic) => (
          <article className="about-statistic" key={statistic.id}>
            <strong>{statistic.value}</strong>
            <span>{statistic.label}</span>
          </article>
        ))}
      </section>

      {/* Our Story */}

      <section className="about-story" id="our-story">
        <div className="about-story-image-wrapper">
          <img
            src="https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=1200&q=88"
            alt="Carefully selected and packed shopping products"
          />

          <div className="about-location-badge">
            <span>Based in</span>
            <strong>Dehradun</strong>
            <small>Uttarakhand</small>
          </div>
        </div>

        <div className="about-story-content">
          <span className="about-label">Why we started</span>

          <h2>
            Less searching.
            <br />
            More discovering.
          </h2>

          <p>
            Online shopping should feel inspiring, not overwhelming. We started
            TheShopersChoice to bring useful, beautiful, and reliable products
            into one carefully organised destination.
          </p>

          <p>
            From everyday essentials to products that make a space feel like
            home, every category is designed around the way people actually
            live.
          </p>

          <blockquote>
            “Good shopping begins with better choices.”
          </blockquote>
        </div>
      </section>

      {/* Values */}

      <section className="about-values">
        <div className="about-section-heading">
          <div>
            <span className="about-label">What guides us</span>
            <h2>Our values, in practice.</h2>
          </div>

          <p>
            Simple principles that shape every product, partnership, and
            customer experience.
          </p>
        </div>

        <div className="about-values-grid">
          {values.map((value) => {
            const Icon = value.icon;

            return (
              <article className="about-value-card" key={value.id}>
                <div className="about-value-top">
                  <span className="about-value-number">{value.number}</span>

                  <div className="about-value-icon">
                    <Icon size={23} strokeWidth={1.7} />
                  </div>
                </div>

                <h3>{value.title}</h3>
                <p>{value.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Customer Promise */}

      <section className="about-promise">
        <div className="about-promise-content">
          <span className="about-label">Our promise</span>

          <h2>A better shopping experience, from start to finish.</h2>

          <p>
            We focus on useful information, trusted products, and reliable
            support so you can shop with greater confidence.
          </p>

          <div className="about-promise-list">
            {promises.map((promise) => (
              <div key={promise}>
                <CheckCircle2 size={19} />
                <span>{promise}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="about-promise-image">
          <img
            src="https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=1200&q=88"
            alt="Modern retail shopping experience"
          />

          <div className="about-promise-note">
            <Sparkles size={18} />
            <span>Designed around better choices</span>
          </div>
        </div>
      </section>

      {/* Call to Action */}

      <section className="about-call-to-action">
        <span className="about-label">Find your next favourite</span>

        <h2>Made to fit your life.</h2>

        <p>
          Explore our growing collection of thoughtful finds across fashion,
          home, wellness, technology, and more.
        </p>

        <Link to="/products" className="about-shop-button">
          Shop all products
          <ArrowRight size={19} />
        </Link>
      </section>
    </main>
  );
}