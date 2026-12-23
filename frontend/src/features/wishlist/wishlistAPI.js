import axios from "axios";
import authApi from "../auth/authAPI.js";

function baseURL() {
  const url = String(authApi.defaults.baseURL || "").replace(/\/+$/, "");
  if (!url.endsWith("/api/user")) throw new Error("Expected authAPI baseURL ending in /api/user");
  return url.slice(0, -4) + "wishlist";
}

async function request(method, url, data, signal, client = authApi) {
  const response = await client.request({ baseURL: baseURL(), url, method, data, signal, timeout: 25000 });
  if (!response.data?.success) throw new Error(response.data?.message || "Wishlist request failed");
  return response.data.data;
}
export const readList = signal => request("get", "/", undefined, signal);
export const mergeList = (productIds, signal) => request("post", "/merge", { productIds }, signal);
export const loadCards = (productIds, signal) => request("post", "/resolve", { productIds }, signal, axios);
export const saveChange = (method, id, signal) => request(method, id ? "/" + id : "/", {}, signal);
