import { useDispatch } from "react-redux";
import { syncCart } from "./cartSlice";

export function useQuickCart() {
  const dispatch = useDispatch();
  return (product, variant = product.selectedVariant) =>
    dispatch(syncCart({ type: "add", variantId: variant._id, quantity: 1 }));
}
