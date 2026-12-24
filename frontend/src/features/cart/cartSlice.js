import axios from "axios";
import { createSlice } from "@reduxjs/toolkit";
import authApi from "../auth/authAPI.js";

const empty = {
  owner: null,
  data: null,
  busy: false,
  error: "",
  notice: "",
  request: 0,
};
const slice = createSlice({
  name: "cart",
  initialState: empty,
  reducers: {
    start(state, { payload }) {
      return {
        ...empty,
        ...payload,
        busy: true,
        data: state.owner === payload.owner ? state.data : null,
      };
    },
    finish(state, { payload }) {
      if (state.request === payload.request)
        Object.assign(state, payload, { busy: false });
    },
    dismiss(state) {
      state.notice = "";
    },
    reset() {
      return empty;
    },
  },
});
export default slice.reducer;
export const { dismiss, reset } = slice.actions;
export function cartOwner({ auth }) {
  if (auth.isAuthenticated)
    return auth.user?._id || auth.user?.id || auth.user?.userId || null;
  return auth.isAuthChecked ? "guest" : null;
}
export const guestKey = "shoperschoice.cart.v2.guest";
const legacy = "shoperschoice.cart.v1.";
function readLines(key) {
  const rows = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(rows)) throw new Error("Cart data is unreadable.");
  return rows.map((row) => ({
    variantId: row.variantId || row.cartItemId,
    quantity: row.quantity,
  }));
}
async function request(method, data, guest = false) {
  const url = authApi.defaults.baseURL.replace(/\/+$/, "");
  if (!url.endsWith("/api/user"))
    throw new Error("Check the customer API address.");
  const client = guest ? axios : authApi;
  const result = await client.request({
    baseURL: url.slice(0, -4) + "cart",
    url: guest ? "/guest" : "/",
    method,
    data,
    timeout: 20000,
  });
  if (!result.data?.success)
    throw new Error(result.data?.message || "Cart request failed.");
  return result.data.data;
}

let sequence = 0;
export const syncCart =
  (action = { type: "read" }) =>
  async (dispatch, getState) => {
    const owner = cartOwner(getState());
    const previous = getState().cart;
    const reading = action.type === "read";
    if (!owner || (previous.owner === owner && previous.busy)) return false;
    const requestId = ++sequence;
    dispatch(slice.actions.start({ owner, request: requestId }));
    const active = () =>
      cartOwner(getState()) === owner && getState().cart.request === requestId;
    const done = (payload) =>
      dispatch(slice.actions.finish({ ...payload, request: requestId }));
    try {
      let data;
      let notice = action.type === "add" ? "Added to cart" : "";
      if (owner === "guest") {
        const key =
          localStorage.getItem(guestKey) === null ? legacy + "guest" : guestKey;
        const before = localStorage.getItem(key);
        const lines = readLines(key);
        data =
          reading && !lines.length
            ? { lines: [], items: [], subtotal: 0, savings: 0, count: 0 }
            : await request("post", { lines, action }, true);
        if (!active()) return false;
        if (localStorage.getItem(key) !== before)
          throw new Error("Cart changed in another tab. Refresh your cart.");
        if (!reading || (key !== guestKey && lines.length)) {
          localStorage.setItem(guestKey, JSON.stringify(data.lines));
          localStorage.removeItem(legacy + "guest");
        }
      } else {
        data = previous.owner === owner ? previous.data : null;
        if (reading || !data) {
          data = await request("get");
          if (data.owner !== owner)
            throw new Error("Account changed. Reload this page.");
        }
        if (!active()) return false;
        if (reading) {
          // Import browser lines only after the authenticated cart is available.
          // Never copy cached names, prices or totals.
          try {
            for (const key of [legacy + owner, legacy + "guest", guestKey]) {
              const raw = localStorage.getItem(key);
              if (!raw) continue;
              const lines = readLines(key);
              if (!lines.length) continue;
              data = await request("post", {
                owner,
                revision: data.revision,
                action: { type: "merge", lines },
              });
              if (!active()) return false;
              if (localStorage.getItem(key) === raw)
                localStorage.removeItem(key);
              notice = "Saved items added to your account cart";
            }
          } catch {
            if (!active()) return false;
            done({
              data,
              error:
                "Could not import all browser items. They are still on this device. Refresh to retry.",
            });
            return false;
          }
        } else {
          data = await request("post", {
            owner,
            revision: data.revision,
            action,
          });
        }
      }
      if (!active()) return false;
      done({ data, notice });
      return true;
    } catch (e) {
      if (!active()) return false;
      const error =
        e.response?.data?.message || e.message || "Unable to update your cart.";
      done({ error });
      return false;
    }
  };

export const addSelection = (selection) => async (dispatch, getState) => {
  const ok = await dispatch(
    syncCart({
      type: "add",
      variantId: selection.variantId,
      quantity: selection.quantity,
    }),
  );
  if (!ok)
    throw new Error(
      getState().cart.error || "Please wait for your cart and try again.",
    );
};
