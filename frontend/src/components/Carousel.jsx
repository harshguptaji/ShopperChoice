import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "../styling/Carousel.css";

// import banner1 from "../assets/banner1.jpg";
// import banner2 from "../assets/banner2.jpg";
// import banner3 from "../assets/banner3.jpg";

const slides = [
  {
    image: "https://picsum.photos/seed/fashion1/1600/700",
    title: "Discover the New Collection",
    description: "Explore styles designed for every occasion.",
    buttonText: "Shop Now",
  },
  {
    image: "https://picsum.photos/seed/fashion2/1600/700",
    title: "Style Meets Comfort",
    description: "Premium fashion created with comfort in mind.",
    buttonText: "Explore",
  },
  {
    image: "https://picsum.photos/seed/fashion3/1600/700",
    title: "Latest Arrivals",
    description: "Refresh your wardrobe with our newest styles.",
    buttonText: "View Collection",
  },
];

function Carousel() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const nextSlide = () => {
    setCurrentSlide((current) => (current + 1) % slides.length);
  };

  const previousSlide = () => {
    setCurrentSlide(
      (current) => (current - 1 + slides.length) % slides.length
    );
  };

  useEffect(() => {
    if (isPaused) return;

    const interval = setInterval(nextSlide, 4500);

    return () => clearInterval(interval);
  }, [isPaused]);

  return (
    <section
      className="carousel"
      aria-label="Featured collection"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div
        className="carousel-track"
        style={{ transform: `translateX(-${currentSlide * 100}%)` }}
      >
        {slides.map((slide, index) => (
          <article className="carousel-slide" key={index}>
            <img
              src={slide.image}
              alt={slide.title}
              className="carousel-image"
            />

            <div className="carousel-overlay" />

            <div className="carousel-content">
              <h2>{slide.title}</h2>
              <p>{slide.description}</p>
              <button type="button">{slide.buttonText}</button>
            </div>
          </article>
        ))}
      </div>

      <button
        className="carousel-arrow carousel-arrow-left"
        onClick={previousSlide}
        aria-label="Previous slide"
      >
        <ChevronLeft size={28} />
      </button>

      <button
        className="carousel-arrow carousel-arrow-right"
        onClick={nextSlide}
        aria-label="Next slide"
      >
        <ChevronRight size={28} />
      </button>

      <div className="carousel-dots">
        {slides.map((_, index) => (
          <button
            type="button"
            key={index}
            className={`carousel-dot ${
              index === currentSlide ? "active" : ""
            }`}
            onClick={() => setCurrentSlide(index)}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </section>
  );
}

export default Carousel;