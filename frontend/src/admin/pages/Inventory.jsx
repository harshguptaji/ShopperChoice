import { useState } from "react";
import { Heading, Table, Modal, useRecords } from "../components/Common";
import { adminService } from "../services/adminService";

export default function Inventory() {
  const { data: products, reload } = useRecords("products"),
    { data: ledger, reload: reloadLedger } = useRecords("inventory"),
    [selected, setSelected] = useState(null),
    [error, setError] = useState("");
  const variants = products.flatMap((p) =>
    p.variants.map((v) => ({
      ...v,
      productId: p._id,
      productName: p.productName,
    })),
  );
  return (
    <>
      <Heading
        title="Inventory Management"
        description="Physical, reserved and available stock."
      />
      <Table
        headers={[
          "Product / SKU",
          "Physical",
          "Reserved",
          "Available",
          "Actions",
        ]}
        rows={variants.map((v) => [
          <>
            {v.productName}
            <br />
            {v.variantSKU}
          </>,
          v.variantStock,
          v.variantReservedStock,
          v.variantStock - v.variantReservedStock,
          <button
            onClick={() => {
              setSelected(v);
              setError("");
            }}>
            Adjust stock
          </button>,
        ])}
      />
      <h2>Transaction history</h2>
      <Table
        headers={["SKU", "Change", "Reason"]}
        rows={ledger.map((l) => [
          l.variantSKU,
          l.stockChange,
          l.transactionReason,
        ])}
      />
      {selected && (
        <Modal title="Adjust stock" onClose={() => setSelected(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.target);
              try {
                await adminService.adjustStock(
                  selected.productId,
                  selected._id,
                  Number(f.get("change")),
                  String(f.get("reason")),
                );
                setSelected(null);
                reload();
                reloadLedger();
              } catch (e) {
                setError(e.message);
              }
            }}>
            <p>{selected.variantSKU}</p>
            <label>
              Stock change (+/-)
              <input type="number" name="change" required />
            </label>
            <label>
              Reason
              <input name="reason" required />
            </label>
            {error && <p className="ad-error">{error}</p>}
            <button className="ad-primary ad-full">Save adjustment</button>
          </form>
        </Modal>
      )}
    </>
  );
}
