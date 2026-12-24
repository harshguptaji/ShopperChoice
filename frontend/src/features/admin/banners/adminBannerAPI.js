// frontend/src/features/admin/banners/adminBannerAPI.js
import axios from "axios";
import adminApi from "../auth/adminAuthAPI.js";

async function readResponse(task) {
  try {
    const { data } = await task;
    if (!data?.success || !Array.isArray(data.data?.items)) {
      throw new Error(data?.message || "Invalid banner response.");
    }
    return data.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    const failure = new Error(
      error.response?.data?.message ||
        error.message ||
        "Banner request failed.",
    );
    failure.status = error.response?.status ?? null;
    failure.code = error.response?.data?.code ?? error.code ?? null;
    failure.errors = Array.isArray(error.response?.data?.errors)
      ? error.response.data.errors
      : [];
    throw failure;
  }
}

// All admin responses include { items, revision }. Use the latest revision
// for every write, including status changes and deletion.
export async function requestBanners(method = "get", options = {}) {
  const { id, revision, fields, signal } = options;
  const verb = method.toLowerCase();
  if (!["get", "post", "patch", "delete"].includes(verb)) {
    throw new Error("Unsupported banner operation.");
  }
  const needsId = verb === "patch" || verb === "delete";
  if (needsId && (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id))) {
    throw new Error("A valid banner ID is required.");
  }
  if (verb !== "get" && (!Number.isSafeInteger(revision) || revision < 0)) {
    throw new Error("Reload the banner list before saving.");
  }

  const config = {
    method: verb,
    url: needsId ? "/banners/" + encodeURIComponent(id) : "/banners",
    signal,
    timeout: 60000,
  };

  if (verb === "delete") {
    config.params = { revision };
  } else if (verb === "post" || verb === "patch") {
    const payload = { revision };
    for (const key of [
      "title",
      "description",
      "buttonText",
      "buttonLink",
      "status",
    ]) {
      if (fields?.[key] != null) payload[key] = fields[key];
    }

    // Only actual files replace an existing banner image.
    const image = fields?.image;
    if (image instanceof Blob) {
      const form = new FormData();
      for (const [key, value] of Object.entries(payload)) {
        form.append(key, String(value));
      }
      form.append("image", image);
      config.data = form;
      // Remove the admin client's JSON default so the browser sets the boundary.
      config.headers = { "Content-Type": undefined };
    } else if (verb === "post") {
      throw new Error("Choose a banner image.");
    } else {
      config.data = payload;
    }
  }
  return readResponse(adminApi.request(config));
}

export const getAdminBannersAPI = (options = {}) =>
  requestBanners("get", options);
export const createBannerAPI = (options) => requestBanners("post", options);
export const updateBannerAPI = (options) => requestBanners("patch", options);
export const updateBannerStatusAPI = ({ id, revision, status, signal }) =>
  requestBanners("patch", { id, revision, fields: { status }, signal });
export const deleteBannerAPI = (options) => requestBanners("delete", options);
