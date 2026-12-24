import { useDispatch, useSelector } from "react-redux";
import { cartOwner, syncCart } from "../features/cart/cartSlice";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  ImageOff,
  Minus,
  Plus,
  RefreshCw,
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
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);

// The cart API uses paise. The existing checkout preview expects rupees.
function checkoutLine(item) {
  return {
    cartItemId: item.variantId,
    productId: item.productId,
    slug:
      encodeURIComponent(item.slug) +
      "?variantId=" +
      encodeURIComponent(item.variantId),
    name: item.name,
    image: item.image,
    selectedVariant: {
      variantId: item.variantId,
      sku: item.sku,
      description: item.options,
    },
    price: item.price / 100,
    oldPrice: item.mrp / 100,
    quantity: item.quantity,
  };
}

// Cart.json supplies only the demo delivery and promotion rules.
function estimate(rule, amount) {
  if (!rule || amount < rule.minimumOrderValue) return 0;
  const value =
    rule.type === "percentage" ? (amount * rule.value) / 100 : rule.value;
  return (
    Math.round(
      Math.min(amount, value, rule.maximumDiscount ?? Infinity) * 100,
    ) / 100
  );
}

export default function Cart() {
  const owner = useSelector(cartOwner);
  const cart = useSelector((state) => state.cart);
  const dispatch = useDispatch();
  useEffect(() => {
    if (owner) dispatch(syncCart());
  }, [dispatch, owner]);

  const current = owner && cart.owner === owner;
  const refresh = () => dispatch(syncCart());
  if (!current || !cart.data) {
    const error = current && cart.error;
    return (
      <main className="cart-page">
        <section className="empty-cart">
          <h1>{error ? "Unable to load your cart" : "Loading your cart…"}</h1>
          {error && <p role="alert">{error}</p>}
          {error && (
            <button
              type="button"
              className="empty-cart-button"
              onClick={refresh}>
              Retry
            </button>
          )}
        </section>
      </main>
    );
  }
  return <CartContents key={owner} cart={cart} refresh={refresh} />;
}

function CartContents({ cart, refresh }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data, busy, error } = cart;
  const { items: cartItems, count: itemCount } = data;
  const subtotal = data.subtotal / 100;
  const productSavings = data.savings / 100;
  const blocked = cartItems.some((item) => !item.available);
  const change = (action) => dispatch(syncCart(action));
  const errorPanel = error && (
    <div className="cart-sync-error" role="alert">
      {error}
      <button type="button" disabled={busy} onClick={refresh}>
        Retry
      </button>
    </div>
  );

  const [couponInput, setCouponInput] = useState("");
  const [referralInput, setReferralInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [appliedReferral, setAppliedReferral] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [referralMessage, setReferralMessage] = useState("");

  const couponDiscount = estimate(appliedCoupon, subtotal);
  const referralDiscount = Math.min(
    estimate(appliedReferral, subtotal),
    Math.round((subtotal - couponDiscount) * 100) / 100,
  );

  const deliveryCharge =
    subtotal >= cartData.delivery.freeDeliveryMinimum || subtotal === 0
      ? 0
      : cartData.delivery.standardDeliveryCharge;

  const totalAmount = Math.max(
    0,
    subtotal - couponDiscount - referralDiscount + deliveryCharge,
  );

  const freeDeliveryRemaining = Math.max(
    0,
    cartData.delivery.freeDeliveryMinimum - subtotal,
  );

  const freeDeliveryProgress = Math.min(
    100,
    (subtotal / cartData.delivery.freeDeliveryMinimum) * 100,
  );

  const openProduct = (item) => {
    if (item.slug) navigate("/products/" + checkoutLine(item).slug);
  };

  const applyCoupon = () => {
    const normalizedCode = couponInput.trim().toUpperCase();

    if (!normalizedCode) {
      setCouponMessage("Enter a coupon code.");
      setAppliedCoupon(null);
      return;
    }

    const coupon = cartData.availableCoupons.find(
      (item) => item.code.toUpperCase() === normalizedCode && item.active,
    );

    if (!coupon) {
      setCouponMessage("This coupon code is not valid.");
      setAppliedCoupon(null);
      return;
    }

    if (subtotal < coupon.minimumOrderValue) {
      setCouponMessage(
        `Minimum order value is ${formatPrice(coupon.minimumOrderValue)}.`,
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
      (item) => item.code.toUpperCase() === normalizedCode && item.active,
    );

    if (!referral) {
      setReferralMessage("This referral code is not valid.");
      setAppliedReferral(null);
      return;
    }

    if (subtotal < referral.minimumOrderValue) {
      setReferralMessage(
        `Minimum order value is ${formatPrice(referral.minimumOrderValue)}.`,
      );
      setAppliedReferral(null);
      return;
    }

    setAppliedReferral(referral);
    setReferralMessage(`${referral.code} applied successfully.`);
  };

  const removeReferral = () => {
    setAppliedReferral(null);
    setReferralInput("");
    setReferralMessage("");
  };

  if (cartItems.length === 0) {
    return (
      <main className="cart-page">
        {errorPanel}
        <section className="empty-cart">
          <div className="empty-cart-icon">
            <span>🛍</span>
          </div>

          <span className="cart-eyebrow">Your cart</span>

          <h1>Your cart is empty</h1>

          <p>Discover something you love and add it to your cart.</p>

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

      {errorPanel}
      <div className="cart-page-layout" aria-busy={busy}>
        <section className="cart-products-section">
          <div className="cart-live-actions">
            <button type="button" onClick={refresh} disabled={busy}>
              <RefreshCw size={15} /> {busy ? "Updating…" : "Refresh prices"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Remove all items from your cart?"))
                  change({ type: "clear" });
              }}>
              Clear cart
            </button>
          </div>
          {blocked && (
            <p className="cart-stock-warning" role="status">
              Unavailable items are excluded from your subtotal. Adjust or
              remove them to continue.
            </p>
          )}
          {subtotal > 0 && (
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
                          freeDeliveryRemaining,
                        )} more for free delivery`}
                  </strong>

                  <p>
                    Estimated delivery: {cartData.delivery.estimatedDelivery}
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
          )}

          <div className="cart-products-list">
            {cartItems.map((item) => {
              const { variantId, quantity, stock, available } = item;
              const name = item.name || "Product unavailable";
              const set = (value) =>
                change({ type: "set", variantId, quantity: value });
              const discount =
                available && item.mrp > item.price
                  ? Math.floor((100 * (item.mrp - item.price)) / item.mrp)
                  : 0;
              return (
                <article className="cart-product" key={variantId}>
                  <button
                    type="button"
                    className="cart-product-image-button"
                    disabled={!item.slug}
                    onClick={() => openProduct(item)}
                    aria-label={`Open ${name}`}>
                    {item.image ? (
                      <img src={item.image} alt={name} loading="lazy" />
                    ) : (
                      <ImageOff size={24} aria-hidden="true" />
                    )}
                  </button>
                  <div className="cart-product-content">
                    <div className="cart-product-heading">
                      <div>
                        <span className="cart-product-category">
                          {item.sku}
                        </span>
                        <button
                          type="button"
                          className="cart-product-title"
                          disabled={!item.slug}
                          onClick={() => openProduct(item)}>
                          {name}
                        </button>
                        {item.options && (
                          <div className="cart-product-variant">
                            <span>{item.options}</span>
                          </div>
                        )}
                        {!available && (
                          <p className="cart-stock-warning">
                            {stock ? `Only ${stock} available` : "Unavailable"}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="remove-cart-product"
                        disabled={busy}
                        onClick={() => change({ type: "remove", variantId })}
                        aria-label={`Remove ${name}`}>
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="cart-product-bottom">
                      <div>
                        <div
                          className="quantity-control"
                          aria-label={`Quantity for ${item.name}`}>
                          <button
                            type="button"
                            disabled={busy || !stock || quantity <= 1}
                            onClick={() => set(Math.min(quantity - 1, stock))}
                            aria-label={`Decrease quantity for ${name}`}>
                            <Minus size={15} />
                          </button>
                          <span>{quantity}</span>
                          <button
                            type="button"
                            disabled={busy || !stock || quantity >= stock}
                            onClick={() => set(quantity + 1)}
                            aria-label={`Increase quantity for ${name}`}>
                            <Plus size={15} />
                          </button>
                        </div>
                        {available && (
                          <small className="quantity-message">
                            {stock} available
                          </small>
                        )}
                      </div>
                      <div className="cart-product-price">
                        {available && item.mrp > item.price && (
                          <del>{formatPrice((item.mrp * quantity) / 100)}</del>
                        )}
                        <strong>
                          {available ? formatPrice(item.total / 100) : "—"}
                        </strong>
                        {discount > 0 && <span>{discount}% off</span>}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Link to="/products" className="continue-shopping-link">
            <ArrowLeft size={18} />
            Continue shopping
          </Link>
        </section>

        <aside className="cart-summary">
          <div className="cart-summary-header">
            <div>
              <span className="cart-eyebrow">Order details</span>

              <h2>Summary</h2>
            </div>
          </div>

          <div className="cart-price-summary">
            <div>
              <span>Subtotal</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>

            <div className="discount-row">
              <span>Savings already included</span>
              <strong>{formatPrice(productSavings)}</strong>
            </div>

            {appliedCoupon && (
              <div className="discount-row">
                <span>Coupon discount</span>
                <strong>− {formatPrice(couponDiscount)}</strong>
              </div>
            )}

            {appliedReferral && (
              <div className="discount-row">
                <span>Referral benefit</span>
                <strong>− {formatPrice(referralDiscount)}</strong>
              </div>
            )}

            <div>
              <span>Delivery</span>

              <strong
                className={deliveryCharge === 0 ? "free-delivery-text" : ""}>
                {subtotal === 0
                  ? "—"
                  : deliveryCharge === 0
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

                <button type="button" onClick={removeCoupon}>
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

                <button type="button" onClick={applyCoupon}>
                  Apply
                </button>
              </div>
            )}

            {couponMessage && (
              <p
                className={`code-message ${appliedCoupon ? "is-success" : ""}`}
                role="status">
                {appliedCoupon && !couponDiscount
                  ? "Coupon minimum no longer met."
                  : couponMessage}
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

                <button type="button" onClick={removeReferral}>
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

                <button type="button" onClick={applyReferral}>
                  Apply
                </button>
              </div>
            )}

            {referralMessage && (
              <p
                className={`code-message ${
                  appliedReferral ? "is-success" : ""
                }`}
                role="status">
                {appliedReferral && !referralDiscount
                  ? "No referral discount applies to this subtotal."
                  : referralMessage}
              </p>
            )}
          </div>

          <div className="cart-final-total">
            <div>
              <strong>Estimated total</strong>
              <span>Includes estimated delivery</span>
            </div>
            <strong aria-live="polite">{formatPrice(totalAmount)}</strong>
          </div>
          <button
            type="button"
            className="proceed-checkout-button"
            disabled={busy || blocked || Boolean(error) || !subtotal}
            onClick={() =>
              navigate("/checkout", {
                state: {
                  items: cartItems.map(checkoutLine),
                  appliedCoupon: couponDiscount ? appliedCoupon.code : null,
                  appliedReferral: referralDiscount
                    ? appliedReferral.code
                    : null,
                  couponDiscount,
                  referralDiscount,
                },
              })
            }>
            Proceed to checkout <ArrowRight size={19} />
          </button>
          <div className="cart-security-note">
            <span>
              Delivery and promotion amounts are estimates. Stock is not
              reserved.
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}
