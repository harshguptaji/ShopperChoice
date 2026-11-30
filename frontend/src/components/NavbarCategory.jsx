import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Grip,
  Phone,
} from "lucide-react";

import "../styling/NavbarCategory.css";

const categoryData = [
  {
    id: 1,
    name: "Activewear",
    slug: "activewear",
    subcategories: [
      { id: 101, name: "T-Shirts", slug: "t-shirts" },
      { id: 102, name: "Track Pants", slug: "track-pants" },
      { id: 103, name: "Sports Shorts", slug: "sports-shorts" },
      { id: 104, name: "Jackets", slug: "jackets" },
      { id: 105, name: "Hoodies", slug: "hoodies" },
    ],
  },
  {
    id: 2,
    name: "Healthcare",
    slug: "healthcare",
    subcategories: [
      { id: 201, name: "Vitamins", slug: "vitamins" },
      { id: 202, name: "Personal Care", slug: "personal-care" },
      { id: 203, name: "Wellness", slug: "wellness" },
      { id: 204, name: "First Aid", slug: "first-aid" },
    ],
  },
  {
    id: 3,
    name: "Lifestyle",
    slug: "lifestyle",
    subcategories: [
      { id: 301, name: "Home Décor", slug: "home-decor" },
      { id: 302, name: "Kitchen", slug: "kitchen" },
      { id: 303, name: "Travel", slug: "travel" },
      { id: 304, name: "Accessories", slug: "accessories" },
    ],
  },
  {
    id: 4,
    name: "Men",
    slug: "men",
    subcategories: [
      { id: 401, name: "Shirts", slug: "shirts" },
      { id: 402, name: "T-Shirts", slug: "t-shirts" },
      { id: 403, name: "Jeans", slug: "jeans" },
      { id: 404, name: "Footwear", slug: "footwear" },
    ],
  },
  {
    id: 5,
    name: "Women",
    slug: "women",
    subcategories: [
      { id: 501, name: "Dresses", slug: "dresses" },
      { id: 502, name: "Tops", slug: "tops" },
      { id: 503, name: "Jeans", slug: "jeans" },
      { id: 504, name: "Handbags", slug: "handbags" },
    ],
  },
  {
    id: 6,
    name: "Beauty & Skincare",
    slug: "beauty-skincare",
    subcategories: [
      { id: 601, name: "Face Care", slug: "face-care" },
      { id: 602, name: "Body Care", slug: "body-care" },
      { id: 603, name: "Hair Care", slug: "hair-care" },
      { id: 604, name: "Makeup", slug: "makeup" },
    ],
  },
];

export default function NavbarCategory({
  categories = categoryData,
  phoneNumber = "+9118002025022",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSticky, setIsSticky] = useState(false);

  const [activeCategoryId, setActiveCategoryId] = useState(
    categories[0]?.id ?? null
  );

  const navbarRef = useRef(null);
  const navbarPlaceholderRef = useRef(null);
  const stickyStartRef = useRef(0);

  const activeCategory =
    categories.find(
      (category) => category.id === activeCategoryId
    ) ?? categories[0];

  // Select the first category when backend data changes.
  useEffect(() => {
    if (
      categories.length &&
      !categories.some(
        (category) => category.id === activeCategoryId
      )
    ) {
      setActiveCategoryId(categories[0].id);
    }
  }, [categories, activeCategoryId]);

  // Close dropdown when clicking outside or pressing Escape.
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        navbarRef.current &&
        !navbarRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Reliable fixed navbar scroll handling.
  useEffect(() => {
    const calculateNavbarPosition = () => {
      if (!navbarPlaceholderRef.current) return;

      stickyStartRef.current =
        navbarPlaceholderRef.current.getBoundingClientRect().top +
        window.scrollY;
    };

    let animationFrame;

    const handleScroll = () => {
      cancelAnimationFrame(animationFrame);

      animationFrame = requestAnimationFrame(() => {
        setIsSticky(
          window.scrollY > stickyStartRef.current
        );
      });
    };

    calculateNavbarPosition();
    handleScroll();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    window.addEventListener(
      "resize",
      calculateNavbarPosition
    );

    return () => {
      cancelAnimationFrame(animationFrame);

      window.removeEventListener("scroll", handleScroll);

      window.removeEventListener(
        "resize",
        calculateNavbarPosition
      );
    };
  }, [categories.length]);

  if (!categories?.length) {
    return null;
  }

  return (
    <div
      className="navbar-category-placeholder"
      ref={navbarPlaceholderRef}
    >
      <nav
        className={`navbar-category ${
          isSticky ? "navbar-category-sticky" : ""
        }`}
        ref={navbarRef}
      >
        <div className="category-navbar-inner">
          <div className="all-categories-wrapper">
            <button
              type="button"
              className={`all-categories-button ${
                isOpen ? "is-open" : ""
              }`}
              onClick={() =>
                setIsOpen((current) => !current)
              }
              aria-expanded={isOpen}
              aria-controls="category-dropdown"
            >
              <Grip size={22} />

              <span>All Categories</span>

              <ChevronDown
                size={19}
                className="all-category-arrow"
              />
            </button>

            {isOpen && (
              <div
                className="category-dropdown"
                id="category-dropdown"
              >
                <div className="category-list">
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category.id}
                      className={`category-list-item ${
                        activeCategory?.id === category.id
                          ? "is-active"
                          : ""
                      }`}
                      onMouseEnter={() =>
                        setActiveCategoryId(category.id)
                      }
                      onFocus={() =>
                        setActiveCategoryId(category.id)
                      }
                      onClick={() =>
                        setActiveCategoryId(category.id)
                      }
                    >
                      <span className="category-item-name">
                        {category.name}
                      </span>

                      <ChevronRight size={18} />
                    </button>
                  ))}
                </div>

                {activeCategory && (
                  <div className="subcategory-panel">
                    <div className="subcategory-heading">
                      <div>
                        <span>Explore</span>
                        <h3>{activeCategory.name}</h3>
                      </div>

                      <a
                        href={`/category/${activeCategory.slug}`}
                        onClick={() => setIsOpen(false)}
                      >
                        View all
                      </a>
                    </div>

                    {activeCategory.subcategories?.length >
                    0 ? (
                      <div className="subcategory-grid">
                        {activeCategory.subcategories.map(
                          (subcategory) => (
                            <a
                              key={subcategory.id}
                              href={`/category/${activeCategory.slug}/${subcategory.slug}`}
                              onClick={() =>
                                setIsOpen(false)
                              }
                            >
                              <span>
                                {subcategory.name}
                              </span>

                              <ChevronRight size={16} />
                            </a>
                          )
                        )}
                      </div>
                    ) : (
                      <p className="no-subcategories">
                        No subcategories available.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="category-navigation">
            {categories.map((category) => (
              <a
                key={category.id}
                href={`/category/${category.slug}`}
              >
                {category.name}
              </a>
            ))}
          </div>

          <a
            href={`tel:${phoneNumber.replace(/\s/g, "")}`}
            className="category-phone"
          >
            <Phone size={24} />
            <span>{phoneNumber}</span>
          </a>
        </div>
      </nav>
    </div>
  );
}