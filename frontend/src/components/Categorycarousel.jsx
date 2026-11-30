import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "../styling/Categorycarousel.css";

export const carouselItems = [
  {
    id: 1,
    name: "Newborn",
    image: "https://picsum.photos/seed/newborn-fashion/700/700",
    link: "/category/newborn",
  },
  {
    id: 2,
    name: "Girls",
    image: "https://picsum.photos/seed/girls-fashion/700/700",
    link: "/category/girls",
  },
  {
    id: 3,
    name: "Boys",
    image: "https://picsum.photos/seed/boys-fashion/700/700",
    link: "/category/boys",
  },
  {
    id: 4,
    name: "Footwear",
    image: "https://picsum.photos/seed/kids-footwear/700/700",
    link: "/category/footwear",
  },
  {
    id: 5,
    name: "Accessories",
    image: "https://picsum.photos/seed/kids-accessories/700/700",
    link: "/category/accessories",
  },
];

const getCircularOffset = (index, activeIndex, totalItems) => {
  let offset = index - activeIndex;
  const half = Math.floor(totalItems / 2);

  if (offset > half) {
    offset -= totalItems;
  }

  if (offset < -half) {
    offset += totalItems;
  }

  return offset;
};

const getPositionClass = (offset) => {
  if (offset < 0) {
    return `position-negative-${Math.abs(offset)}`;
  }

  return `position-positive-${offset}`;
};

const Categorycarousel = ({
  items = carouselItems,
  autoplayDelay = 3000,
}) => {
  const [activeIndex, setActiveIndex] = useState(
    Math.floor(items.length / 2)
  );

  const [isPaused, setIsPaused] = useState(false);

  const previousSlide = () => {
    setActiveIndex(
      (current) => (current - 1 + items.length) % items.length
    );
  };

  const nextSlide = () => {
    setActiveIndex((current) => (current + 1) % items.length);
  };

  useEffect(() => {
    if (
      isPaused ||
      items.length <= 1 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % items.length);
    }, autoplayDelay);

    return () => window.clearInterval(interval);
  }, [isPaused, autoplayDelay, items.length]);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, items.length]);

  if (!items.length) return null;

  const activeItem = items[activeIndex];

  return (
    <section className="category-section">
      <div className="category-heading">
        <h2>Popular Categories</h2>
      </div>

      <div
        className="category-carousel"
        aria-label="Product categories"
        aria-roledescription="carousel"
        tabIndex={0}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            previousSlide();
          }

          if (event.key === "ArrowRight") {
            nextSlide();
          }
        }}
      >
        <div className="category-curve-line" aria-hidden="true" />

        <div className="category-stage">
          {items.map((item, index) => {
            const offset = getCircularOffset(
              index,
              activeIndex,
              items.length
            );

            const distance = Math.abs(offset);
            const positionClass = getPositionClass(offset);

            return (
              <button
                type="button"
                key={item.id}
                className={`
                  category-item
                  ${positionClass}
                  ${offset === 0 ? "is-active" : ""}
                `}
                style={{
                  zIndex: 10 - distance,
                  opacity: distance > 2 ? 0 : 1,
                  pointerEvents: distance > 2 ? "none" : "auto",
                }}
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${item.name} category`}
                aria-current={offset === 0 ? "true" : undefined}
              >
                <span className="category-image">
                  <img src={item.image} alt={item.name} />

                  <span
                    className="category-image-shine"
                    aria-hidden="true"
                  />
                </span>

                <span className="category-name">{item.name}</span>
              </button>
            );
          })}
        </div>

        <div className="category-navigation">
          <button
            type="button"
            onClick={previousSlide}
            aria-label="Previous category"
          >
            <ChevronLeft size={22} />
          </button>

          <div
            className="category-dots"
            aria-label={`Category ${activeIndex + 1} of ${items.length}`}
          >
            {items.map((item, index) => (
              <button
                type="button"
                key={item.id}
                className={activeIndex === index ? "active" : ""}
                onClick={() => setActiveIndex(index)}
                aria-label={`Show ${item.name}`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next category"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        {/* <div className="category-counter">
          <strong>
            {String(activeIndex + 1).padStart(2, "0")}
          </strong>

          <span>{activeItem.name}</span>

          <small>
            / {String(items.length).padStart(2, "0")}
          </small>
        </div> */}
      </div>
    </section>
  );
};

export default Categorycarousel;