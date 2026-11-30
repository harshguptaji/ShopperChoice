import "../styling/Brandcarousel.css";

const brandImages = [
  {
    id: 1,
    name: "Brand One",
    image:
      "https://dummyimage.com/400x200/ffffff/111111.png&text=Brand+One",
    link: "https://example.com/brand-one",
  },
  {
    id: 2,
    name: "Brand Two",
    image:
      "https://dummyimage.com/400x200/ffffff/111111.png&text=Brand+Two",
    link: "https://example.com/brand-two",
  },
  {
    id: 3,
    name: "Brand Three",
    image:
      "https://dummyimage.com/400x200/ffffff/111111.png&text=Brand+Three",
    link: "https://example.com/brand-three",
  },
  {
    id: 4,
    name: "Brand Four",
    image:
      "https://dummyimage.com/400x200/ffffff/111111.png&text=Brand+Four",
    link: "https://example.com/brand-four",
  },
  {
    id: 5,
    name: "Brand Five",
    image:
      "https://dummyimage.com/400x200/ffffff/111111.png&text=Brand+Five",
    link: "https://example.com/brand-five",
  },
  {
    id: 6,
    name: "Brand Six",
    image:
      "https://dummyimage.com/400x200/ffffff/111111.png&text=Brand+Six",
    link: "https://example.com/brand-six",
  },
];

const Brandcarousel = ({ brands = brandImages }) => {
  if (!brands?.length) return null;

  return (
    <>
    
    <section
      className="brand-carousel"
      aria-label="Featured brands"
    >
      <h3 className="brands_title">Top Brands</h3>
      <div className="brand-carousel-track">
        {[0, 1].map((group) => (
          <div
            className="brand-carousel-group"
            key={group}
            aria-hidden={group === 1}
          >
            {brands.map((brand) => (
              <a
                className="brand-carousel-item"
                href={brand.link}
                key={`${group}-${brand.id}`}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={group === 1 ? -1 : 0}
                aria-label={`Visit ${brand.name}`}
              >
                <img
                  src={brand.image}
                  alt={group === 0 ? brand.name : ""}
                  loading="eager"
                />
              </a>
            ))}
          </div>
        ))}
      </div>
    </section>
    </>
  );
};

export default Brandcarousel;