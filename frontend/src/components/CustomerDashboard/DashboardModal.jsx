// Native dialog with keyboard dismissal and focus management.
import { useEffect, useRef } from "react";

export default function DashboardModal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="cd-modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}>
      <div className="cd-row">
        <h2>{title}</h2>
        <button aria-label="Close dialog" onClick={onClose}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
