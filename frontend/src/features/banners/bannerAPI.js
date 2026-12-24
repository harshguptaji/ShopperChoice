// frontend/src/features/banners/bannerAPI.js
import axios from "axios";

// Optional Vite override should include the full /api/banners endpoint.
const productURL = import.meta.env?.VITE_CUSTOMER_PRODUCT_API_URL
  ?.trim().replace(/\/+$/, "");

const bannerURL =
  import.meta.env?.VITE_BANNER_API_URL?.trim().replace(/\/+$/, "") ||
  (productURL?.endsWith("/products")
    ? productURL.replace(/\/products$/, "/banners")
    : import.meta.env?.DEV
      ? "http://localhost:3000/api/banners"
      : "/api/banners");

const publicClient = axios.create({
  timeout: 15000,
  withCredentials: false,
  headers: { Accept: "application/json" },
});

// GET /api/banners. The server selects active slides and omits admin fields.
// Returns { items } for the customer Redux slice.
export async function getActiveBannersAPI({ signal } = {}) {
  try {
    const { data } = await publicClient.get(bannerURL, { signal });
    if (!data?.success || !Array.isArray(data.data?.items)) {
      throw new Error(data?.message || "Invalid homepage banner response.");
    }
    return { items: data.data.items };
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    const apiError = new Error(
      error.response?.data?.message ||
        error.message ||
        "Unable to load homepage banners.",
    );
    apiError.status = error.response?.status ?? null;
    apiError.code = error.response?.data?.code ?? error.code ?? null;
    throw apiError;
  }
}
