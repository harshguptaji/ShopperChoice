import { useEffect, useMemo, useState } from "react";
import "../styling/ProductDetail.css";

export default function ProductDetails({ product }) {
  const colourGroup = product.variantGroups.find(
    (group) => group.id === "colour",
  );
  const sizeGroup = product.variantGroups.find(
    (group) => group.id === "shoe-size",
  );
  const variants = product.variants ?? [];
  const firstAvailableVariant = variants.find(
    (variant) => variant.inventory.inStock,
  );
  const initialColour =
    colourGroup.options.find(
      (colour) => colour.id === firstAvailableVariant?.optionIds.colour,
    ) ?? colourGroup.options[0];

  const [selectedColour, setSelectedColour] = useState(initialColour);
  const [selectedSize, setSelectedSize] = useState(
    firstAvailableVariant?.optionIds.shoeSize ?? sizeGroup.options[0]?.id,
  );
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [liked, setLiked] = useState(false);
  const [openPanel, setOpenPanel] = useState("specifications");
  const [pincode, setPincode] = useState("");
  const [deliveryMessage, setDeliveryMessage] = useState("");
  const [notice, setNotice] = useState("");
  const selectedVariant = useMemo(
    () =>
      variants.find(
        (variant) =>
          variant.optionIds.colour === selectedColour.id &&
          variant.optionIds.shoeSize === selectedSize,
      ),
    [variants, selectedColour.id, selectedSize],
  );

  const currentPricing = selectedVariant?.pricing ?? product.pricing;
  const currentInventory = selectedVariant?.inventory ?? product.inventory;
  const total = currentPricing.sellingPrice * quantity;

  useEffect(() => {
    setQuantity((current) =>
      Math.min(Math.max(1, current), currentInventory.quantityAvailable || 1),
    );
  }, [selectedVariant?.id, currentInventory.quantityAvailable]);

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2200);
  };

  const chooseColour = (colour) => {
    setSelectedColour(colour);
    setActiveImageIndex(0);

    const sameSizeVariant = variants.find(
      (variant) =>
        variant.optionIds.colour === colour.id &&
        variant.optionIds.shoeSize === selectedSize &&
        variant.inventory.inStock,
    );

    if (!sameSizeVariant) {
      const nextAvailableVariant = variants.find(
        (variant) =>
          variant.optionIds.colour === colour.id && variant.inventory.inStock,
      );
      setSelectedSize(nextAvailableVariant?.optionIds.shoeSize ?? null);
    }
  };

  const getSizeVariant = (sizeId) =>
    variants.find(
      (variant) =>
        variant.optionIds.colour === selectedColour.id &&
        variant.optionIds.shoeSize === sizeId,
    );

  const checkDelivery = () => {
    setDeliveryMessage(
      /^\d{6}$/.test(pincode)
        ? `Delivery available · Arrives in ${product.delivery.minimumDays}–${product.delivery.maximumDays} working days`
        : "Please enter a valid 6-digit pincode",
    );
  };

  const shareProduct = async () => {
    const shareData = {
      title: product.name,
      text: product.shortDescription,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        showNotice("Product shared");
      } else {
        await navigator.clipboard.writeText(window.location.href);
        showNotice("Product link copied");
      }
    } catch (error) {
      if (error?.name !== "AbortError")
        showNotice("Unable to share this product");
    }
  };

  return (
    <>
      <div className="breadcrumb" aria-label="Breadcrumb">
        <a href="#">Home</a>
        <span>/</span>
        <a href="#">{product.category.name}</a>
        <span>/</span>
        <a href="#">{product.category.subcategory.name}</a>
        <span>/</span>
        <b>{product.name}</b>
      </div>

      <section className="product-layout">
        <div className="gallery-column">
          <div className="thumbnail-list" aria-label="Product gallery">
            {selectedColour.images.map((image, index) => (
              <button
                type="button"
                key={image.id}
                className={activeImageIndex === index ? "active" : ""}
                onClick={() => setActiveImageIndex(index)}
                aria-label={`View image ${index + 1}`}>
                <img src={image.url} alt="" />
              </button>
            ))}
          </div>

          <div className="main-image-panel">
            <span className="image-badge">{product.badge}</span>
            <button
              type="button"
              className={`gallery-heart ${liked ? "liked" : ""}`}
              onClick={() => setLiked((current) => !current)}
              aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}>
              {liked ? "♥" : "♡"}
            </button>
            <img
              src={selectedColour.images[activeImageIndex].url}
              className={`gallery-view-${activeImageIndex}`}
              alt={selectedColour.images[activeImageIndex].alt}
            />
            <div className="gallery-count">
              {activeImageIndex + 1} / {selectedColour.images.length}
            </div>
          </div>
        </div>

        <aside className="product-summary">
          <div className="product-label-row">
            <span>{product.category.name.toUpperCase()}</span>
            <span
              className={`stock-dot ${currentInventory.inStock ? "" : "out-of-stock"}`}>
              {currentInventory.statusText}
            </span>
          </div>
          <div className="product-title-row">
            <h1>{product.name}</h1>
            <button
              type="button"
              className="share-product-button"
              onClick={shareProduct}
              aria-label={`Share ${product.name}`}>
              <span>↗</span> Share
            </button>
          </div>
          <p className="product-subtitle">{product.shortDescription}</p>
          <a className="rating-pill" href="#reviews">
            <b>★ {product.rating.average}</b>
            <span>{product.rating.totalReviews} verified reviews</span>
            <span>›</span>
          </a>
          <div className="price-line">
            <strong>
              ₹{currentPricing.sellingPrice.toLocaleString("en-IN")}
            </strong>
            <del>₹{currentPricing.originalPrice.toLocaleString("en-IN")}</del>
            <span>{currentPricing.discountPercentage}% off</span>
          </div>
          <p className="tax-note">Inclusive of all taxes</p>

          <div className="selector-block">
            <div className="selector-title">
              <span>
                Colour: <b>{selectedColour.name}</b>
              </span>
            </div>
            <div className="color-options">
              {colourGroup.options.map((colour) => (
                <button
                  type="button"
                  key={colour.id}
                  className={selectedColour.id === colour.id ? "selected" : ""}
                  onClick={() => chooseColour(colour)}
                  aria-label={colour.name}>
                  <span style={{ backgroundColor: colour.value }} />
                </button>
              ))}
            </div>
          </div>

          <div className="selector-block">
            <div className="selector-title">
              <span>{sizeGroup.name}</span>
              <button type="button" className="text-button">
                Size guide
              </button>
            </div>
            <div className="size-options">
              {sizeGroup.options.map((size) => {
                const sizeVariant = getSizeVariant(size.id);
                const isAvailable = Boolean(sizeVariant?.inventory.inStock);

                return (
                  <button
                    type="button"
                    key={size.id}
                    disabled={!isAvailable}
                    className={selectedSize === size.id ? "selected" : ""}
                    onClick={() => setSelectedSize(size.id)}>
                    {size.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="purchase-actions">
            <div className="quantity-control" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}>
                −
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                disabled={
                  !currentInventory.inStock ||
                  quantity >= currentInventory.quantityAvailable
                }
                onClick={() =>
                  setQuantity((value) =>
                    Math.min(value + 1, currentInventory.quantityAvailable),
                  )
                }>
                +
              </button>
            </div>
            <button
              type="button"
              className="add-to-bag"
              disabled={!currentInventory.inStock}
              onClick={() =>
                showNotice(
                  `${quantity} item${quantity > 1 ? "s" : ""} added to your bag`,
                )
              }>
              {currentInventory.inStock
                ? `Add to bag · ₹${total.toLocaleString("en-IN")}`
                : "Out of stock"}
            </button>
          </div>
          <button
            type="button"
            className="buy-now"
            disabled={!currentInventory.inStock}
            onClick={() => showNotice("Ready for secure checkout")}>
            Buy now
          </button>

          <div className="delivery-box">
            <div>
              <span className="delivery-icon">⌖</span>
              <div>
                <b>Check delivery</b>
                <small>Enter your pincode for an estimated date</small>
              </div>
            </div>
            <div className="pincode-row">
              <input
                value={pincode}
                onChange={(event) =>
                  setPincode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="6-digit pincode"
                inputMode="numeric"
                aria-label="Delivery pincode"
              />
              <button type="button" onClick={checkDelivery}>
                Check
              </button>
            </div>
            {deliveryMessage && <p>{deliveryMessage}</p>}
          </div>

          <div className="trust-row">
            <div>
              <b>↺</b>
              <span>
                {product.policies.returnDays}-day
                <br />
                returns
              </span>
            </div>
            <div>
              <b>◇</b>
              <span>
                Secure
                <br />
                payments
              </span>
            </div>
            <div>
              <b>✓</b>
              <span>
                Quality
                <br />
                checked
              </span>
            </div>
          </div>
        </aside>
      </section>

      {/* <section className="offer-section">
        <div className="section-heading"><div><span>SHOP SMARTER</span><h2>Offers for you</h2></div><p>Apply at checkout</p></div>
        <div className="offer-grid">
          {product.offers.map((offer) => <article key={offer.id}><div className="ticket-mark">%</div><div><b>{offer.title}</b><p>{offer.description}</p></div><button type="button" onClick={() => showNotice(`${offer.code} copied`)}>Copy</button></article>)}
        </div>
      </section> */}

      <section className="details-section" id="details">
        <div className="details-copy">
          <span className="section-kicker">DETAILS</span>
          <h2>Product Details</h2>
          <p>{product.description}</p>
          <div className="feature-list">
            {product.highlights.map((highlight, index) => (
              <div key={highlight}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <b>{highlight}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="detail-image">
          <img
            src={selectedColour.images[0].url}
            alt={`${product.name} in ${selectedColour.name}`}
          />
        </div>
      </section>

      <section className="accordion-section">
        {product.detailSections.map((section) => (
          <article
            key={section.id}
            className={openPanel === section.id ? "open" : ""}>
            <button
              type="button"
              onClick={() =>
                setOpenPanel(openPanel === section.id ? "" : section.id)
              }
              aria-expanded={openPanel === section.id}>
              <span>{section.title}</span>
              <b>{openPanel === section.id ? "−" : "+"}</b>
            </button>
            {openPanel === section.id && <p>{section.content}</p>}
          </article>
        ))}
      </section>

      <div
        className={`toast ${notice ? "visible" : ""}`}
        role="status"
        aria-live="polite">
        {notice}
      </div>
    </>
  );
}
