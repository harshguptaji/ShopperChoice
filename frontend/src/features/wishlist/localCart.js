// Temporary browser cart adapter. Checkout must revalidate stock and prices server-side.
import { useSyncExternalStore } from "react";
import { useSelector } from "react-redux";

const event = "shoperschoice:cart";
function listen(callback) {
  window.addEventListener(event, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", callback);
  };
}
function parse(raw) {
  const items = JSON.parse(raw || "[]");
  if (!Array.isArray(items)) throw new Error("Could not read cart");
  return items;
}
export function addLine(items, product, quantity) {
  const v = product.selectedVariant;
  const previous = items.find(item => item.cartItemId === v._id);
  const total = (previous?.quantity || 0) + quantity;
  if (!v.isInStock || !Number.isSafeInteger(quantity) || quantity < 1 ||
      !Number.isSafeInteger(v.variantAvailableStock) || total > v.variantAvailableStock)
    throw new Error("This quantity exceeds the available stock, including items already in your cart.");
  const attributes = (v.variantAttributes || []).map(a =>
    [a.attributeName, a.displayValue ?? a.value].filter(Boolean).join(": ")).join(" · ");
  const item = {
    cartItemId: v._id, productId: product._id, variantId: v._id,
    slug: encodeURIComponent(product.productSlug) + "?variantId=" + encodeURIComponent(v._id),
    name: product.productName, image: product.primaryImage?.url || product.images?.[0]?.url || undefined,
    category: product.productCategory?.categoryName || "",
    selectedVariant: { description: attributes || v.variantName || v.variantSKU },
    price: v.variantSellingPrice / 100, oldPrice: (v.variantMRP || v.variantSellingPrice) / 100,
    stock: v.variantAvailableStock, maximumQuantity: v.variantAvailableStock,
    discountPercentage: Math.floor(v.discountPercentage || 0), quantity: total,
  };
  return [item, ...items.filter(i => i.cartItemId !== v._id)];
}
export function useLocalCart() {
  const owner = useSelector(s => s.wishlist.owner);
  const key = "shoperschoice.cart.v1." + owner;
  const raw = useSyncExternalStore(listen, () => {
    try { return owner ? localStorage.getItem(key) : null; } catch { return null; }
  });
  let items;
  try { items = parse(raw); } catch { items = []; }
  function update(change) {
    if (!owner) throw new Error("Please wait for your account to load.");
    const next = change(parse(localStorage.getItem(key)));
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(event));
  }
  return [items, update];
}
