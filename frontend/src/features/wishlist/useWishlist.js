import { useSelector, useDispatch } from "react-redux";
import { toggleSaved } from "./wishlistSlice";

export function useWishlist(id) {
  const dispatch = useDispatch();
  const liked = useSelector(s => s.wishlist.ids.includes(id));
  const disabled = useSelector(s => !s.wishlist.ready || s.wishlist.busy);
  return { liked, disabled: disabled || !id, toggle: () => dispatch(toggleSaved(id)) };
}
