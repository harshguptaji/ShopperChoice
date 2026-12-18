import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X } from "lucide-react";
import { adjustInventoryStock } from "../../../features/admin/inventory/adminInventorySlice";

export default function StockAdjustmentModal({ row, direction, onClose }) {
  const dispatch = useDispatch();
  const { isAdjusting } = useSelector((s) => s.adminInventory);
  const dialog = useRef(null);
  const lock = useRef(false);
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = dialog.current;
    d.showModal();
    return () => d.close();
  }, []);
  const out = direction === "out";
  const physical = row.variantStock;
  const reserved = row.variantReservedStock;
  const available = physical - reserved;
  const n = Number(quantity);
  const change = out ? -n : n;
  const next = physical + change;
  const description = [reason, notes.trim()].filter(Boolean).join(": ");
  const valid =
    row.canAdjust &&
    /^\d+$/.test(quantity) &&
    Number.isSafeInteger(n) &&
    n > 0 &&
    Number.isSafeInteger(next) &&
    next >= reserved &&
    reason &&
    description.length <= 500;
  const close = () => {
    if (!lock.current && !pending) onClose();
  };
  async function submit(e) {
    e.preventDefault();
    if (lock.current || isAdjusting || (!pending && !valid)) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const payload = pending || {
        stockChange: change,
        reason: description,
        idempotencyKey: crypto.randomUUID(),
      };
      setPending(payload);
      await dispatch(
        adjustInventoryStock({
          productId: row.productId,
          variantId: row._id,
          adjustmentData: payload,
        }),
      ).unwrap();
      onClose();
    } catch (err) {
      const uncertain =
        !err.status || err.status >= 500 || err.code === "DUPLICATE_VALUE";
      if (!uncertain && !pending) setPending(null);
      setError(
        (err.message || "Adjustment failed") +
          (uncertain || pending
            ? " Retry using the same request, or verify the transaction history before leaving."
            : " Refresh inventory before trying again."),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="ad-inv-dialog ad-inv-adjust-dialog"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}>
      <form onSubmit={submit}>
        <header className="ad-inv-dialog-header">
          <h2>{out ? "Stock Out" : "Stock In"}</h2>
          <button
            type="button"
            aria-label="Close"
            disabled={busy || !!pending}
            onClick={close}>
            <X size={20} />
          </button>
        </header>
        <p>
          {row.product?.productName} · {row.variantName || row.variantSKU}
        </p>
        <p>SKU: {row.variantSKU}</p>
        <div className="ad-inv-adjust-summary">
          <div>
            Physical <strong>{physical}</strong>
          </div>
          <div>
            Reserved <strong>{reserved}</strong>
          </div>
          <div>
            Available <strong>{available}</strong>
          </div>
        </div>
        <label>
          Quantity
          <input
            autoFocus
            type="number"
            min="1"
            step="1"
            value={quantity}
            disabled={busy || !!pending}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </label>
        <label>
          Reason
          <select
            required
            value={reason}
            disabled={busy || !!pending}
            onChange={(e) => setReason(e.target.value)}>
            <option value="">Select reason</option>
            {(out
              ? [
                  "Damaged stock",
                  "Stock correction",
                  "Supplier return",
                  "Other",
                ]
              : [
                  "New stock received",
                  "Stock correction",
                  "Stock transfer",
                  "Other",
                ]
            ).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Additional notes
          <textarea
            maxLength={450}
            value={notes}
            disabled={busy || !!pending}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <div className="ad-inv-adjust-summary">
          <div>
            Projected physical{" "}
            <strong>{Number.isSafeInteger(next) ? next : "—"}</strong>
          </div>
          <div>
            Reserved <strong>{reserved}</strong>
          </div>
          <div>
            Projected available{" "}
            <strong>
              {Number.isSafeInteger(next) ? next - reserved : "—"}
            </strong>
          </div>
        </div>
        {out && n > available && (
          <p role="alert">Cannot remove reserved stock.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy || !!pending} onClick={close}>
            Cancel
          </button>
          {pending && !busy && (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Verify this request in transaction history before making another adjustment. Close anyway?",
                  )
                )
                  onClose();
              }}>
              Close to verify
            </button>
          )}
          <button
            type="submit"
            disabled={busy || isAdjusting || (!pending && !valid)}>
            {busy
              ? "Saving…"
              : pending
                ? "Retry same request"
                : out
                  ? "Confirm Stock Out"
                  : "Confirm Stock In"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
