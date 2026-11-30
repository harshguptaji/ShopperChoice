import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  LockKeyhole,
  Minus,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";

import cartData from "../DATA/Cart.json";
import "../styling/Cart.css";

const formatPrice = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: cartData.currency || "INR",
    maximumFractionDigits: 0,
  }).format(value);

export default function Cart() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState(cartData.items);
  const [couponInput, setCouponInput] = useState("");
  const [referralInput, setReferralInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [appliedReferral, setAppliedReferral] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [referralMessage, setReferralMessage] = useState("");

  const itemCount = useMemo(
    () =>
      cartItems.reduce(
        (totalQuantity, item) => totalQuantity + item.quantity,
        0
      ),
    [cartItems]
  );

  const subtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + item.price * item.quantity,
        0
      ),
    [cartItems]
  );

  const originalSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + item.oldPrice * item.quantity,
        0
      ),
    [cartItems]
  );

  const productSavings = originalSubtotal - subtotal;

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;

    if (subtotal < appliedCoupon.minimumOrderValue) {
      return 0;
    }

    if (appliedCoupon.type === "percentage") {
      const percentageDiscount =
        (subtotal * appliedCoupon.value) / 100;

      return Math.min(
        percentageDiscount,
        appliedCoupon.maximumDiscount || percentageDiscount
      );
    }

    return appliedCoupon.value;
  }, [appliedCoupon, subtotal]);

  const referralDiscount = useMemo(() => {
    if (!appliedReferral) return 0;

    if (subtotal < appliedReferral.minimumOrderValue) {
      return 0;
    }

    if (appliedReferral.type === "percentage") {
      return (subtotal * appliedReferral.value) / 100;
    }

    return appliedReferral.value;
  }, [appliedReferral, subtotal]);

  const deliveryCharge =
    subtotal >= cartData.delivery.freeDeliveryMinimum ||
    cartItems.length === 0
      ? 0
      : cartData.delivery.standardDeliveryCharge;

  const totalAmount = Math.max(
    0,
    subtotal -
      couponDiscount -
      referralDiscount +
      deliveryCharge
  );

  const freeDeliveryRemaining = Math.max(
    0,
    cartData.delivery.freeDeliveryMinimum - subtotal
  );

  const freeDeliveryProgress = Math.min(
    100,
    (subtotal / cartData.delivery.freeDeliveryMinimum) * 100
  );

  const openProduct = (slug) => {
    navigate(`/products/${slug}`);
  };

  const changeQuantity = (cartItemId, amount) => {
    setCartItems((currentItems) =>
      currentItems.map((item) => {
        if (item.cartItemId !== cartItemId) {
          return item;
        }

        const newQuantity = Math.max(
          1,
          Math.min(
            item.maximumQuantity,
            item.stock,
            item.quantity + amount
          )
        );

        return {
          ...item,
          quantity: newQuantity,
        };
      })
    );
  };

  const removeItem = (cartItemId) => {
    setCartItems((currentItems) =>
      currentItems.filter(
        (item) => item.cartItemId !== cartItemId
      )
    );
  };

  const applyCoupon = () => {
    const normalizedCode = couponInput.trim().toUpperCase();

    if (!normalizedCode) {
      setCouponMessage("Enter a coupon code.");
      setAppliedCoupon(null);
      return;
    }

    const coupon = cartData.availableCoupons.find(
      (item) =>
        item.code.toUpperCase() === normalizedCode &&
        item.active
    );

    if (!coupon) {
      setCouponMessage("This coupon code is not valid.");
      setAppliedCoupon(null);
      return;
    }

    if (subtotal < coupon.minimumOrderValue) {
      setCouponMessage(
        `Minimum order value is ${formatPrice(
          coupon.minimumOrderValue
        )}.`
      );
      setAppliedCoupon(null);
      return;
    }

    setAppliedCoupon(coupon);
    setCouponMessage(`${coupon.code} applied successfully.`);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage("");
  };

  const applyReferral = () => {
    const normalizedCode = referralInput.trim().toUpperCase();

    if (!normalizedCode) {
      setReferralMessage("Enter a referral code.");
      setAppliedReferral(null);
      return;
    }

    const referral = cartData.availableReferralCodes.find(
      (item) =>
        item.code.toUpperCase() === normalizedCode &&
        item.active
    );

    if (!referral) {
      setReferralMessage("This referral code is not valid.");
      setAppliedReferral(null);
      return;
    }

    if (subtotal < referral.minimumOrderValue) {
      setReferralMessage(
        `Minimum order value is ${formatPrice(
          referral.minimumOrderValue
        )}.`
      );
      setAppliedReferral(null);
      return;
    }

    setAppliedReferral(referral);
    setReferralMessage(
      `${referral.code} applied successfully.`
    );
  };

  const removeReferral = () => {
    setAppliedReferral(null);
    setReferralInput("");
    setReferralMessage("");
  };

  if (cartItems.length === 0) {
    return (
      <main className="cart-page">
        <section className="empty-cart">
          <div className="empty-cart-icon">
            <span>🛍</span>
          </div>

          <span className="cart-eyebrow">Your cart</span>

          <h1>Your cart is empty</h1>

          <p>
            Discover something you love and add it to your cart.
          </p>

          <Link to="/products" className="empty-cart-button">
            Explore products
            <ArrowRight size={19} />
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <header className="cart-page-header">
        <div>
          <span className="cart-eyebrow">Your bag</span>
          <h1>Shopping cart</h1>
        </div>

        <span className="cart-item-count">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </span>
      </header>

      <div className="cart-page-layout">
        <section className="cart-products-section">
          <div className="delivery-progress-card">
            <div className="delivery-progress-content">
              <div className="delivery-icon">
                {freeDeliveryRemaining === 0 ? (
                  <Check size={19} />
                ) : (
                  <Truck size={19} />
                )}
              </div>

              <div>
                <strong>
                  {freeDeliveryRemaining === 0
                    ? "You have unlocked free delivery"
                    : `Add ${formatPrice(
                        freeDeliveryRemaining
                      )} more for free delivery`}
                </strong>

                <p>
                  Estimated delivery:{" "}
                  {cartData.delivery.estimatedDelivery}
                </p>
              </div>
            </div>

            <div className="delivery-progress-track">
              <span
                style={{
                  width: `${freeDeliveryProgress}%`,
                }}
              />
            </div>
          </div>

          <div className="cart-products-list">
            {cartItems.map((item) => {
              const itemTotal = item.price * item.quantity;
              const itemOriginalTotal =
                item.oldPrice * item.quantity;

              return (
                <article
                  className="cart-product"
                  key={item.cartItemId}
                >
                  <button
                    type="button"
                    className="cart-product-image-button"
                    onClick={() => openProduct(item.slug)}
                    aria-label={`Open ${item.name}`}
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                    />

                    {item.badge && (
                      <span className="cart-product-badge">
                        {item.badge}
                      </span>
                    )}
                  </button>

                  <div className="cart-product-content">
                    <div className="cart-product-heading">
                      <div>
                        <span className="cart-product-category">
                          {item.category}
                        </span>

                        <button
                          type="button"
                          className="cart-product-title"
                          onClick={() =>
                            openProduct(item.slug)
                          }
                        >
                          {item.name}
                        </button>

                        <div className="cart-product-variant">
                          {item.selectedVariant.colour && (
                            <span>
                              Colour:{" "}
                              <strong>
                                {
                                  item.selectedVariant
                                    .colour
                                }
                              </strong>
                            </span>
                          )}

                          {item.selectedVariant.size && (
                            <span>
                              Size:{" "}
                              <strong>
                                {item.selectedVariant.size}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="remove-cart-product"
                        onClick={() =>
                          removeItem(item.cartItemId)
                        }
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="cart-product-bottom">
                      <div>
                        <div
                          className="quantity-control"
                          aria-label={`Quantity for ${item.name}`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              changeQuantity(
                                item.cartItemId,
                                -1
                              )
                            }
                            disabled={item.quantity <= 1}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={15} />
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            type="button"
                            onClick={() =>
                              changeQuantity(
                                item.cartItemId,
                                1
                              )
                            }
                            disabled={
                              item.quantity >=
                                item.maximumQuantity ||
                              item.quantity >= item.stock
                            }
                            aria-label="Increase quantity"
                          >
                            <Plus size={15} />
                          </button>
                        </div>

                        <small className="quantity-message">
                          Maximum {item.maximumQuantity} per
                          order
                        </small>
                      </div>

                      <div className="cart-product-price">
                        <del>
                          {formatPrice(itemOriginalTotal)}
                        </del>

                        <strong>
                          {formatPrice(itemTotal)}
                        </strong>

                        <span>
                          {item.discountPercentage}% off
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Link
            to="/products"
            className="continue-shopping-link"
          >
            <ArrowLeft size={18} />
            Continue shopping
          </Link>
        </section>

        <aside className="cart-summary">
          <div className="cart-summary-header">
            <div>
              <span className="cart-eyebrow">
                Order details
              </span>

              <h2>Summary</h2>
            </div>

            <div className="secure-label">
              <ShieldCheck size={15} />
              Secure
            </div>
          </div>

          <div className="cart-price-summary">
            <div>
              <span>Subtotal</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>

            <div className="discount-row">
              <span>Product savings</span>
              <strong>
                − {formatPrice(productSavings)}
              </strong>
            </div>

            {appliedCoupon && (
              <div className="discount-row">
                <span>Coupon discount</span>
                <strong>
                  − {formatPrice(couponDiscount)}
                </strong>
              </div>
            )}

            {appliedReferral && (
              <div className="discount-row">
                <span>Referral benefit</span>
                <strong>
                  − {formatPrice(referralDiscount)}
                </strong>
              </div>
            )}

            <div>
              <span>Delivery</span>

              <strong
                className={
                  deliveryCharge === 0
                    ? "free-delivery-text"
                    : ""
                }
              >
                {deliveryCharge === 0
                  ? "FREE"
                  : formatPrice(deliveryCharge)}
              </strong>
            </div>
          </div>

          {/* Coupon block */}

          <div className="discount-code-block">
            <div className="discount-code-title">
              <Tag size={17} />

              <div>
                <strong>Coupon code</strong>
                <span>Apply an available offer</span>
              </div>
            </div>

            {appliedCoupon ? (
              <div className="applied-code">
                <div>
                  <Check size={16} />
                  <span>{appliedCoupon.code}</span>
                </div>

                <button
                  type="button"
                  onClick={removeCoupon}
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="code-input-wrap">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(event) => {
                    setCouponInput(event.target.value);
                    setCouponMessage("");
                  }}
                  placeholder="Enter coupon code"
                  aria-label="Coupon code"
                />

                <button
                  type="button"
                  onClick={applyCoupon}
                >
                  Apply
                </button>
              </div>
            )}

            {couponMessage && (
              <p
                className={`code-message ${
                  appliedCoupon ? "is-success" : ""
                }`}
                role="status"
              >
                {couponMessage}
              </p>
            )}
          </div>

          {/* Referral block */}

          <div className="discount-code-block referral-code-block">
            <div className="discount-code-title">
              <Gift size={17} />

              <div>
                <strong>Referral code</strong>
                <span>Use a code shared by a friend</span>
              </div>
            </div>

            {appliedReferral ? (
              <div className="applied-code">
                <div>
                  <Check size={16} />
                  <span>{appliedReferral.code}</span>
                </div>

                <button
                  type="button"
                  onClick={removeReferral}
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="code-input-wrap">
                <input
                  type="text"
                  value={referralInput}
                  onChange={(event) => {
                    setReferralInput(event.target.value);
                    setReferralMessage("");
                  }}
                  placeholder="Enter referral code"
                  aria-label="Referral code"
                />

                <button
                  type="button"
                  onClick={applyReferral}
                >
                  Apply
                </button>
              </div>
            )}

            {referralMessage && (
              <p
                className={`code-message ${
                  appliedReferral ? "is-success" : ""
                }`}
                role="status"
              >
                {referralMessage}
              </p>
            )}
          </div>

          <div className="cart-final-total">
            <div>
              <strong>Total</strong>
              <span>Inclusive of all taxes</span>
            </div>

            <strong>{formatPrice(totalAmount)}</strong>
          </div>

          <button
            type="button"
            className="proceed-checkout-button"
            onClick={() =>
                navigate("/checkout", {
                state: {
                    items: cartItems,

                    appliedCoupon: appliedCoupon
                    ? appliedCoupon.code
                    : null,

                    appliedReferral: appliedReferral
                    ? appliedReferral.code
                    : null,

                    couponDiscount,
                    referralDiscount,
                },
                })
            }
            >
                Proceed to checkout
                <ArrowRight size={19} />
            </button>

          <div className="cart-security-note">
            <LockKeyhole size={15} />

            <span>
              Secure checkout and protected payments
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}