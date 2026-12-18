import adminApi from "../auth/adminAuthAPI";

const BASE_URL = "/inventory";

const request = async (operation) => {
  try {
    const response = await operation();
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    const normalized = new Error(
      data?.message || error.message || "Inventory request failed",
    );
    normalized.status = error.response?.status;
    normalized.code = data?.code || error.code;
    normalized.data = data;
    throw normalized;
  }
};

export const getAllInventoryAPI = (filters = {}) =>
  request(() => adminApi.get(BASE_URL, { params: filters }));

export const getInventoryStatsAPI = () =>
  request(() => adminApi.get(`${BASE_URL}/stats`));

export const getGlobalInventoryHistoryAPI = (filters = {}) =>
  request(() => adminApi.get(`${BASE_URL}/history`, { params: filters }));

// Supply a stable idempotencyKey in adjustmentData. Reuse it on retries.
export const adjustInventoryStockAPI = (productId, variantId, adjustmentData) =>
  request(() =>
    adminApi.patch(
      `${BASE_URL}/${encodeURIComponent(productId)}/${encodeURIComponent(variantId)}`,
      adjustmentData,
    ),
  );

// items: [{ productId, variantId, stockChange, reason, idempotencyKey }]
// Keep the same items and keys when retrying an uncertain request.
export const bulkAdjustStockAPI = (items) =>
  request(() => adminApi.post(`${BASE_URL}/bulk-adjust`, { items }));
