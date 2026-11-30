import React from "react";
import {
  Phone,
  Mail,
  MapPin,
  ArrowUp,
  ShoppingBag,
  Smartphone,
  Play,
} from "lucide-react";

import "../assets/logo.png";
import "../styling/Footer.css"

const corporateLinks = [
  { name: "About Us", path: "/about" },
  { name: "Our Team", path: "/our-team" },
  { name: "Compliance", path: "/compliance" },
  { name: "Download Incentive Plan", path: "/incentive-plan" },
];

const helpLinks = [
  { name: "FAQ", path: "/faq" },
  { name: "Contact Us", path: "/contact" },
];

const policyLinks = [
  {
    name: "Return and Refund Policy",
    path: "/return-refund-policy",
  },
  {
    name: "Shipping Policy",
    path: "/shipping-policy",
  },
  {
    name: "Payment Gateway Policy",
    path: "/payment-policy",
  },
  {
    name: "Social Media Policy",
    path: "/social-media-policy",
  },
  {
    name: "License Transfer Policy",
    path: "/license-transfer-policy",
  },
  {
    name: "Code of Ethics and Conduct",
    path: "/code-of-ethics",
  },
];

const FooterColumn = ({ title, links }) => {
  return (
    <div className="footer-column">
      <h3 className="footer-title">{title}</h3>

      <ul className="footer-links">
        {links.map((link) => (
          <li key={link.name}>
            <a href={link.path}>{link.name}</a>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Footer = () => {
  const handleScrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <footer className="main-footer">
      <div className="footer-container">
        {/* Company Details */}
        <div className="footer-company">
          <a className="footer-brand" href="/">
            <span>The</span>

            <strong>Shopers Ch</strong>

            <span className="footer-brand-icon">
              <ShoppingBag size={18} />
            </span>

            <strong>ice</strong>
          </a>

          <p className="footer-description">
            TheShoperschoice.com is a digital ecommerce platform of Newvision
            Shoppers Lifestyle Pvt Ltd, Dehradun, Uttarakhand, founded in 2023.
          </p>

          <div className="footer-contact">
            <a className="contact-item" href="tel:+91118002025022">
              <span className="contact-icon">
                <Phone size={17} />
              </span>

              <span>+91 11800 2025022</span>
            </a>

            <a
              className="contact-item"
              href="mailto:theshoperschoice@gmail.com"
            >
              <span className="contact-icon">
                <Mail size={17} />
              </span>

              <span>theshoperschoice@gmail.com</span>
            </a>

            <div className="contact-item">
              <span className="contact-icon">
                <MapPin size={18} />
              </span>

              <span>
                NN Tower, Ground Floor, Mothrowala,
                <br />
                Dehradun, Uttarakhand, PIN: 248001
              </span>
            </div>
          </div>
        </div>

        {/* Footer Links */}
        <FooterColumn
          title="Corporate Info"
          links={corporateLinks}
        />

        <FooterColumn
          title="Help"
          links={helpLinks}
        />

        <FooterColumn
          title="Policy"
          links={policyLinks}
        />

        {/* App Section */}
        <div className="footer-app">
          <h3 className="footer-title footer-app-title">
            Shop on The Go
          </h3>

          <p className="footer-app-text">
            TheShoperschoice App is available. Get it now
          </p>

          <div className="app-buttons">
            <a
              className="app-button"
              href="/"
              aria-label="Download on the App Store"
            >
              <Smartphone size={27} />

              <span>
                <small>Download on the</small>
                <strong>App Store</strong>
              </span>
            </a>

            <a
              className="app-button"
              href="/"
              aria-label="Get it on Google Play"
            >
              <Play size={27} />

              <span>
                <small>Get it on</small>
                <strong>Google Play</strong>
              </span>
            </a>
          </div>

          <div className="social-links">
            <a
              href="/"
              className="social-button"
              aria-label="X profile"
            >
              X
            </a>

            <a
              href="/"
              className="social-button social-youtube"
              aria-label="YouTube channel"
            >
              ▶
            </a>

            <a
              href="/"
              className="social-button"
              aria-label="Instagram profile"
            >
              IG
            </a>
          </div>
        </div>
      </div>

      {/* Copyright */}
      <div className="footer-copyright">
        <p>
          TheShoperschoice © {new Date().getFullYear()}. All Rights Reserved
        </p>
      </div>

      {/* Scroll Button */}
      <button
  type="button"
  className="scroll-top-button"
  onClick={() =>
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    })
  }
  aria-label="Scroll to top"
>
  <ArrowUp size={24} />
</button>
    </footer>
  );
};

export default Footer;