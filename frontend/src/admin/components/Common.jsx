import { useEffect, useState } from "react";
import { adminService } from "../services/adminService";

export const money = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    (n || 0) / 100,
  );

export function useRecords(module) {
  const [data, setData] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  async function reload() {
    try {
      setData((await adminService.list(module)).data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    reload();
  }, [module]);
  return { data, loading, error, reload };
}

export function Table({ headers, rows }) {
  return (
    <div className="ad-card ad-table-card">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} data-label={headers[j]}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="ad-empty">No matching records</p>}
    </div>
  );
}

export function Badge({ value }) {
  return (
    <span className={"ad-badge " + String(value).toLowerCase()}>{value}</span>
  );
}

export function Heading({ title, description, children }) {
  return (
    <div className="ad-heading">
      <div>
        <h1>{title}</h1>
        <p className="ad-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const fn = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onClose]);
  return (
    <div className="ad-overlay">
      <section
        className="ad-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}>
        <div className="ad-heading">
          <h2>{title}</h2>
          <button onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
