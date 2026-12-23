export const key = "shoperschoice.wishlist.v1";
export function guestIds() {
  const data = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(data)) throw new Error("Invalid local wishlist");
  return [...new Set(data.filter(v => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v))
    .map(v => v.toLowerCase()))];
}
export function writeGuest(ids) {
  if (ids.length) localStorage.setItem(key, JSON.stringify(ids));
  else localStorage.removeItem(key);
}
export function changed(ids, method, id) {
  if (!id) return [];
  return method === "put" ? [...new Set([...ids, id])] : ids.filter(value => value !== id);
}
export async function mergeGuest(merge, signal) {
  const pending = guestIds();
  let result, skipped = 0;
  for (let i = 0; i < pending.length; i += 48) {
    signal.throwIfAborted();
    const batch = pending.slice(i, i + 48);
    result = await merge(batch, signal);
    signal.throwIfAborted();
    if (!Array.isArray(result?.productIds)) throw new Error("Invalid wishlist response");
    skipped += result.skipped || 0;
    // A failed request leaves the pending batch available for retry.
    writeGuest(guestIds().filter(id => !batch.includes(id)));
  }
  return result && { ...result, skipped };
}
