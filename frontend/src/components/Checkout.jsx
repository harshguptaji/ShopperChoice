import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Home,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Truck,
  WalletCards,
} from "lucide-react";

import cartData from "../DATA/Cart.json";
import "../styling/Checkout.css";

const initialAddress = {
  fullName: "",
  mobile: "",
  email: "",
  addressLine: "",
  landmark: "",
  city: "",
  state: "",
  pinCode: "",
  addressType: "Home",
};

const formatPrice = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: cartData.currency || "INR",
    maximumFractionDigits: 0,
  }).format(value);

export default function Checkout({
  onStartRazorpay,
  onPlaceCodOrder,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const checkoutState = location.state || {};

  const [address, setAddress] = useState(initialAddress);
  const [paymentMode, setPaymentMode] =
    useState("online");
  const [saveAddress, setSaveAddress] = useState(true);
  const [errors, setErrors] = useState({});
  const [formMessage, setFormMessage] = useState("");
  const [isSubmitting, setIsSubmitting] =
    useState(false);

  const cartItems =
    checkoutState.items?.length > 0
      ? checkoutState.items
      : cartData.items;

  const subtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) =>
          total + item.price * item.quantity,
        0
      ),
    [cartItems]
  );

  const originalSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) =>
          total + item.oldPrice * item.quantity,
        0
      ),
    [cartItems]
  );

  const productSavings =
    originalSubtotal - subtotal;

  const couponDiscount =
    Number(checkoutState.couponDiscount) || 0;

  const referralDiscount =
    Number(checkoutState.referralDiscount) || 0;

  const deliveryCharge =
    subtotal >= cartData.delivery.freeDeliveryMinimum
      ? 0
      : cartData.delivery.standardDeliveryCharge;

  const totalAmount = Math.max(
    0,
    subtotal -
      couponDiscount -
      referralDiscount +
      deliveryCharge
  );

  const totalItems = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setAddress((currentAddress) => ({
      ...currentAddress,
      [name]: value,
    }));

    setErrors((currentErrors) => ({
      ...currentErrors,
      [name]: "",
    }));

    setFormMessage("");
  };

  const validateForm = () => {
    const newErrors = {};

    if (!address.fullName.trim()) {
      newErrors.fullName =
        "Please enter your full name.";
    }

    const normalizedMobile = address.mobile.replace(
      /\D/g,
      ""
    );

    if (!/^[6-9]\d{9}$/.test(normalizedMobile)) {
      newErrors.mobile =
        "Enter a valid 10-digit mobile number.";
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        address.email.trim()
      )
    ) {
      newErrors.email =
        "Enter a valid email address.";
    }

    if (address.addressLine.trim().length < 8) {
      newErrors.addressLine =
        "Enter your complete delivery address.";
    }

    if (!address.city.trim()) {
      newErrors.city = "Enter your city.";
    }

    if (!address.state.trim()) {
      newErrors.state = "Enter your state.";
    }

    if (!/^\d{6}$/.test(address.pinCode.trim())) {
      newErrors.pinCode =
        "Enter a valid 6-digit PIN code.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const createOrderData = () => ({
    items: cartItems.map((item) => ({
      productId: item.productId,
      slug: item.slug,
      variantId: item.selectedVariant.variantId,
      sku: item.selectedVariant.sku,
      quantity: item.quantity,
      price: item.price,
    })),

    deliveryAddress: {
      ...address,
      mobile: address.mobile.replace(/\D/g, ""),
    },

    paymentMode,
    saveAddress,

    pricing: {
      subtotal,
      productSavings,
      couponDiscount,
      referralDiscount,
      deliveryCharge,
      total: totalAmount,
      currency: cartData.currency,
    },

    appliedCoupon:
      checkoutState.appliedCoupon || null,

    appliedReferral:
      checkoutState.appliedReferral || null,
  });

  const handleCheckout = async (event) => {
    event.preventDefault();

    setFormMessage("");

    if (!validateForm()) {
      setFormMessage(
        "Please check the highlighted address fields."
      );

      const firstInvalidField =
        document.querySelector(
          ".checkout-field.has-error input"
        );

      firstInvalidField?.focus();

      return;
    }

    const orderData = createOrderData();

    setIsSubmitting(true);

    try {
      if (paymentMode === "online") {
        if (onStartRazorpay) {
          await onStartRazorpay(orderData);
        } else {
          console.log(
            "Send this order to Razorpay:",
            orderData
          );

          setFormMessage(
            "Address validated. Connect this button with your Razorpay function."
          );
        }

        return;
      }

      if (onPlaceCodOrder) {
        await onPlaceCodOrder(orderData);
      } else {
        console.log("COD order:", orderData);

        navigate("/order-success", {
          state: {
            order: orderData,
            paymentMode: "cod",
          },
        });
      }
    } catch (error) {
      console.error("Checkout error:", error);

      setFormMessage(
        "Something went wrong. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="checkout-page">
      <div className="checkout-container">
        <div className="checkout-navigation">
          <Link to="/cart">
            <ArrowLeft size={18} />
            Back to cart
          </Link>

          <div className="checkout-progress">
            <div className="checkout-progress-step is-complete">
              <span>
                <Check size={13} />
              </span>
              <strong>Cart</strong>
            </div>

            <i />

            <div className="checkout-progress-step is-active">
              <span>2</span>
              <strong>Delivery & payment</strong>
            </div>
          </div>
        </div>

        <header className="checkout-page-header">
          <span>Secure checkout</span>
          <h1>Delivery details</h1>
          <p>
            Enter your delivery information and select
            how you would like to pay.
          </p>
        </header>

        <div className="checkout-layout">
          <form
            className="checkout-form"
            onSubmit={handleCheckout}
            noValidate
          >
            {/* Address section */}

            <section className="checkout-section">
              <div className="checkout-section-header">
                <div className="checkout-section-number">
                  01
                </div>

                <div>
                  <h2>Contact and address</h2>
                  <p>
                    We will use these details for delivery
                    updates.
                  </p>
                </div>

                <MapPin size={21} />
              </div>

              <div className="checkout-fields">
                <label
                  className={`checkout-field ${
                    errors.fullName ? "has-error" : ""
                  }`}
                >
                  <span>Full name</span>

                  <input
                    type="text"
                    name="fullName"
                    value={address.fullName}
                    onChange={handleInputChange}
                    placeholder="Enter your full name"
                    autoComplete="name"
                  />

                  {errors.fullName && (
                    <small>{errors.fullName}</small>
                  )}
                </label>

                <label
                  className={`checkout-field ${
                    errors.mobile ? "has-error" : ""
                  }`}
                >
                  <span>Mobile number</span>

                  <div className="mobile-input">
                    <b>+91</b>

                    <input
                      type="tel"
                      name="mobile"
                      value={address.mobile}
                      onChange={handleInputChange}
                      placeholder="10-digit mobile number"
                      autoComplete="tel"
                      maxLength={10}
                      inputMode="numeric"
                    />
                  </div>

                  {errors.mobile && (
                    <small>{errors.mobile}</small>
                  )}
                </label>

                <label
                  className={`checkout-field checkout-field-wide ${
                    errors.email ? "has-error" : ""
                  }`}
                >
                  <span>Email address</span>

                  <input
                    type="email"
                    name="email"
                    value={address.email}
                    onChange={handleInputChange}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />

                  {errors.email && (
                    <small>{errors.email}</small>
                  )}
                </label>

                <label
                  className={`checkout-field checkout-field-wide ${
                    errors.addressLine
                      ? "has-error"
                      : ""
                  }`}
                >
                  <span>Complete address</span>

                  <input
                    type="text"
                    name="addressLine"
                    value={address.addressLine}
                    onChange={handleInputChange}
                    placeholder="House number, building and street"
                    autoComplete="street-address"
                  />

                  {errors.addressLine && (
                    <small>{errors.addressLine}</small>
                  )}
                </label>

                <label className="checkout-field checkout-field-wide">
                  <span>
                    Landmark{" "}
                    <i className="optional-label">
                      Optional
                    </i>
                  </span>

                  <input
                    type="text"
                    name="landmark"
                    value={address.landmark}
                    onChange={handleInputChange}
                    placeholder="Nearby landmark"
                  />
                </label>

                <label
                  className={`checkout-field ${
                    errors.city ? "has-error" : ""
                  }`}
                >
                  <span>City</span>

                  <input
                    type="text"
                    name="city"
                    value={address.city}
                    onChange={handleInputChange}
                    placeholder="City"
                    autoComplete="address-level2"
                  />

                  {errors.city && (
                    <small>{errors.city}</small>
                  )}
                </label>

                <label
                  className={`checkout-field ${
                    errors.state ? "has-error" : ""
                  }`}
                >
                  <span>State</span>

                  <input
                    type="text"
                    name="state"
                    value={address.state}
                    onChange={handleInputChange}
                    placeholder="State"
                    autoComplete="address-level1"
                  />

                  {errors.state && (
                    <small>{errors.state}</small>
                  )}
                </label>

                <label
                  className={`checkout-field ${
                    errors.pinCode ? "has-error" : ""
                  }`}
                >
                  <span>PIN code</span>

                  <input
                    type="text"
                    name="pinCode"
                    value={address.pinCode}
                    onChange={handleInputChange}
                    placeholder="6-digit PIN"
                    autoComplete="postal-code"
                    inputMode="numeric"
                    maxLength={6}
                  />

                  {errors.pinCode && (
                    <small>{errors.pinCode}</small>
                  )}
                </label>

                <label className="checkout-field">
                  <span>Address type</span>

                  <select
                    name="addressType"
                    value={address.addressType}
                    onChange={handleInputChange}
                  >
                    <option value="Home">Home</option>
                    <option value="Work">Work</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>

              <label className="save-address-option">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(event) =>
                    setSaveAddress(
                      event.target.checked
                    )
                  }
                />

                <span>
                  Save this address for future orders
                </span>
              </label>
            </section>

            {/* Payment mode section */}

            <section className="checkout-section payment-mode-section">
              <div className="checkout-section-header">
                <div className="checkout-section-number">
                  02
                </div>

                <div>
                  <h2>Payment mode</h2>
                  <p>
                    Choose how you would like to pay.
                  </p>
                </div>

                <WalletCards size={21} />
              </div>

              <div className="payment-mode-options">
                <label
                  className={`payment-mode-card ${
                    paymentMode === "online"
                      ? "is-selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    value="online"
                    checked={paymentMode === "online"}
                    onChange={() =>
                      setPaymentMode("online")
                    }
                  />

                  <div className="payment-mode-icon online">
                    <CreditCard size={21} />
                  </div>

                  <div className="payment-mode-content">
                    <strong>Pay online</strong>

                    <span>
                      UPI, debit card, credit card,
                      netbanking and wallets
                    </span>

                    <small>
                      Payment will open securely through
                      Razorpay
                    </small>
                  </div>

                  <em>Recommended</em>

                  <div className="payment-radio-indicator">
                    <Check size={13} />
                  </div>
                </label>

                <label
                  className={`payment-mode-card ${
                    paymentMode === "cod"
                      ? "is-selected"
                      : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMode"
                    value="cod"
                    checked={paymentMode === "cod"}
                    onChange={() =>
                      setPaymentMode("cod")
                    }
                  />

                  <div className="payment-mode-icon cod">
                    ₹
                  </div>

                  <div className="payment-mode-content">
                    <strong>Cash on Delivery</strong>

                    <span>
                      Pay when your order arrives
                    </span>

                    <small>
                      Availability may depend on your PIN
                      code
                    </small>
                  </div>

                  <div className="payment-radio-indicator">
                    <Check size={13} />
                  </div>
                </label>
              </div>
            </section>

            {formMessage && (
              <div
                className="checkout-form-message"
                role="status"
              >
                {formMessage}
              </div>
            )}

            <button
              type="submit"
              className="checkout-submit-button"
              disabled={isSubmitting}
            >
              <span>
                {isSubmitting
                  ? "Please wait..."
                  : paymentMode === "online"
                    ? `Continue to Razorpay · ${formatPrice(
                        totalAmount
                      )}`
                    : `Place COD order · ${formatPrice(
                        totalAmount
                      )}`}
              </span>

              {!isSubmitting && (
                <ArrowRight size={19} />
              )}
            </button>

            <div className="checkout-security">
              <LockKeyhole size={15} />

              <span>
                Your personal and payment information is
                protected.
              </span>
            </div>
          </form>

          {/* Order summary */}

          <aside className="checkout-summary">
            <div className="checkout-summary-header">
              <div>
                <span>Order summary</span>
                <h2>
                  {totalItems}{" "}
                  {totalItems === 1 ? "item" : "items"}
                </h2>
              </div>

              <ShieldCheck size={21} />
            </div>

            <div className="checkout-summary-products">
              {cartItems.map((item) => (
                <Link
                  key={item.cartItemId}
                  to={`/products/${item.slug}`}
                  className="checkout-summary-product"
                >
                  <div>
                    <img
                      src={item.image}
                      alt={item.name}
                    />

                    <span>{item.quantity}</span>
                  </div>

                  <section>
                    <strong>{item.name}</strong>

                    <small>
                      {item.selectedVariant.colour}

                      {item.selectedVariant.size &&
                        ` · ${item.selectedVariant.size}`}
                    </small>
                  </section>

                  <b>
                    {formatPrice(
                      item.price * item.quantity
                    )}
                  </b>
                </Link>
              ))}
            </div>

            <div className="checkout-price-lines">
              <div>
                <span>Subtotal</span>
                <strong>
                  {formatPrice(subtotal)}
                </strong>
              </div>

              <div className="checkout-discount-line">
                <span>Product savings</span>
                <strong>
                  − {formatPrice(productSavings)}
                </strong>
              </div>

              {couponDiscount > 0 && (
                <div className="checkout-discount-line">
                  <span>Coupon discount</span>
                  <strong>
                    − {formatPrice(couponDiscount)}
                  </strong>
                </div>
              )}

              {referralDiscount > 0 && (
                <div className="checkout-discount-line">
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
                      ? "checkout-free-delivery"
                      : ""
                  }
                >
                  {deliveryCharge === 0
                    ? "FREE"
                    : formatPrice(deliveryCharge)}
                </strong>
              </div>
            </div>

            <div className="checkout-total">
              <div>
                <span>Total</span>
                <small>Inclusive of all taxes</small>
              </div>

              <strong>
                {formatPrice(totalAmount)}
              </strong>
            </div>

            <div className="checkout-delivery-note">
              <Truck size={17} />

              <div>
                <strong>
                  Estimated delivery
                </strong>

                <span>
                  {
                    cartData.delivery
                      .estimatedDelivery
                  }
                </span>
              </div>
            </div>

            <div className="razorpay-placeholder-note">
              <ShieldCheck size={15} />

              <span>
                Razorpay integration placeholder. No
                payment is processed by this component.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}