import { addSelection } from "../features/cart/cartSlice";
import { useEffect, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import { Link, useParams, useSearchParams } from "react-router";

import ProductDetails from "../components/ProductDetails";
import ProductReview from "../components/ProductReview";
import RelatedProducts from "../components/RelatedProduct";

import {
  fetchCustomerProductDetails,
  selectCustomerProductDetails,
  selectCustomerProductDetailsState,
  selectCustomerVariantById,
  clearCustomerProductDetails,
} from "../features/products/customerProductSlice";

import "../styling/CustomerProductView.css";

export default function SingleProduct({ onAdd, onBuy }) {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedId = searchParams.get("variantId") || undefined;

  const dispatch = useDispatch();
  const store = useStore();
  const details = useSelector(selectCustomerProductDetailsState);
  const product = useSelector(selectCustomerProductDetails);
  const [retryCount, setRetryCount] = useState(0);

  // Scroll to the top for a different product, not on variant changes.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [slug]);

  // Forget the detail page (including outstanding related/review requests)
  // on unmount, so a later visit obtains fresh price/stock information.
  useEffect(
    () => () => {
      dispatch(clearCustomerProductDetails());
    },
    [dispatch],
  );

  useEffect(() => {
    // The whole SKU matrix is already loaded. A local variant selection
    // updates Redux AND the URL; it does not need another detail request.
    // Read the latest state here rather than depending on loading status,
    // which would cause a fetch/abort loop.
    const current = selectCustomerProductDetails(store.getState());

    if (
      requestedId &&
      current?.productSlug === slug &&
      current.selectedVariant?._id === requestedId
    ) {
      return;
    }

    const task = dispatch(
      fetchCustomerProductDetails({
        slug,
        variantId: requestedId,
      }),
    );

    return () => task.abort();
  }, [dispatch, store, slug, requestedId, retryCount]);

  // Replacing the variant query prevents every swatch click from adding
  // a browser history entry. The shared/refreshed URL preserves the SKU.
  const chooseVariant = (variantId) => {
    if (!product?.variants?.some((variant) => variant._id === variantId))
      return;

    dispatch(selectCustomerVariantById(variantId));

    const next = new URLSearchParams(searchParams);
    next.set("variantId", variantId);
    setSearchParams(next, { replace: true });
  };

  const viewDefaultVariant = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("variantId");
    setSearchParams(next, { replace: true });
  };

  // Never flash the previous product while a new route is being loaded.
  const ready =
    details.status === "succeeded" &&
    product?.productSlug === slug &&
    (!requestedId || product.selectedVariant?._id === requestedId);

  return (
    <main className="customer-single-product">
      <div className="page-width">
        {details.status === "failed" ? (
          <div
            className="customer-view-message customer-detail-status"
            role="alert">
            <h2>
              {details.error?.statusCode === 404
                ? "Product or variant unavailable"
                : "Unable to load product"}
            </h2>
            <p>{details.error?.message || "Please try again."}</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}>
              Retry
            </button>
            {requestedId && (
              <button type="button" onClick={viewDefaultVariant}>
                View default variant
              </button>
            )}
            <Link to="/products">Browse products</Link>
          </div>
        ) : ready ? (
          <>
            <ProductDetails
              key={product._id}
              product={product}
              onVariantChange={chooseVariant}
              onAdd={onAdd ?? ((selection) => dispatch(addSelection(selection)))}
              onBuy={onBuy}
            />
            <ProductReview key={product._id} product={product} />
            <RelatedProducts key={product._id} product={product} />
          </>
        ) : (
          <div
            className="customer-view-message customer-detail-status"
            role="status">
            Loading product…
          </div>
        )}
      </div>
    </main>
  );
}
