import { createSlice } from "@reduxjs/toolkit";
import { readList, mergeList, saveChange } from "./wishlistAPI.js";
import { guestIds, writeGuest, mergeGuest, changed, key } from "./guest.js";

const initialState = { owner: null, ids: [], busy: false, ready: false, error: "", notice: "" };
const slice = createSlice({
  name: "wishlist", initialState,
  reducers: {
    reset: (_, action) => ({ ...initialState, owner: action.payload, busy: Boolean(action.payload) }),
    saving(state) { state.busy = true; state.error = ""; state.notice = ""; },
    loaded(state, { payload }) {
      state.ids = payload.productIds;
      state.busy = false;
      state.ready = true;
      state.error = "";
      state.notice = payload.skipped ? "Some saved products are no longer available." : "";
    },
    failed(state, action) { state.busy = false; state.error = action.payload; },
    dismiss(state) { state.error = ""; state.notice = ""; },
  },
});
export default slice.reducer;
const { reset, saving, loaded, failed } = slice.actions;
export const dismissWishlist = slice.actions.dismiss;

function ownerOf({ auth }) {
  if (auth.isAuthenticated) return auth.user?._id || auth.user?.id || auth.user?.userId || null;
  return auth.isAuthChecked ? "guest" : null;
}
const message = error => error?.response?.data?.message || error?.message || "Wishlist unavailable. Please retry.";
let session;

export const refreshWishlist = () => async (dispatch, getState) => {
  session?.abort();
  session = new AbortController();
  const { signal } = session;
  const owner = ownerOf(getState());
  dispatch(reset(owner));
  if (!owner) return;
  try {
    let data;
    if (owner === "guest") data = { productIds: guestIds() };
    else data = (await mergeGuest(mergeList, signal)) || await readList(signal);
    if (!signal.aborted) dispatch(loaded(data));
  } catch (error) {
    if (!signal.aborted) dispatch(failed(message(error)));
  }
};

export function startWishlist(store) {
  let lastOwner;
  function sync() {
    const next = ownerOf(store.getState());
    if (next === lastOwner) return;
    lastOwner = next;
    store.dispatch(refreshWishlist());
  }
  function storage(event) {
    if ((event.key === key || event.key === null) && lastOwner === "guest") store.dispatch(refreshWishlist());
  }
  const unsubscribe = store.subscribe(sync);
  window.addEventListener("storage", storage);
  sync();
  return () => { session?.abort(); unsubscribe(); window.removeEventListener("storage", storage); };
}

function change(method, id) {
  return async (dispatch, getState) => {
    const { owner, busy, ready } = getState().wishlist;
    if (!ready || busy || !owner || owner !== ownerOf(getState())) return false;
    const { signal } = session;
    dispatch(saving());
    try {
      let data;
      if (owner === "guest") {
        const productIds = changed(guestIds(), method, id);
        writeGuest(productIds);
        data = { productIds };
      } else data = await saveChange(method, id, signal);
      if (signal.aborted) return false;
      dispatch(loaded(data));
      return true;
    } catch (error) {
      if (!signal.aborted) dispatch(failed(message(error)));
      return false;
    }
  };
}
export const removeSaved = id => change("delete", id);
export const clearSaved = () => change("delete", null);
export const toggleSaved = id => (dispatch, getState) => {
  if (!id) return;
  return dispatch(change(getState().wishlist.ids.includes(id) ? "delete" : "put", id));
};
