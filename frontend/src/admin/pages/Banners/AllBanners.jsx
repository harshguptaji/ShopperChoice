import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  ImagePlus,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import {
  selectAdminBanner,
  getAllBanners,
  createBanner,
  editBanner,
  updateBannerStatus,
  deleteBanner,
  clearBannerError,
  clearBannerMessage,
} from "../../../features/admin/banners/adminBannerSlice";
import "../../styling/Banners.css";

const empty = {
  title: "",
  description: "",
  buttonText: "Shop Now",
  buttonLink: "/products",
  status: "Active",
};
function Editor({ item, locked, onSave, close, busy, error }) {
  const modal = useRef(null);
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(
      Object.keys(empty).map((key) => [key, item[key] ?? empty[key]]),
    ),
  );
  const [upload, setUpload] = useState(null);
  const [fileError, setFileError] = useState("");
  const preview = upload?.url || item.image;
  useEffect(() => {
    const node = modal.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(
    () => () => {
      if (upload) URL.revokeObjectURL(upload.url);
    },
    [upload],
  );

  function field(key, maxLength) {
    return {
      required: true,
      maxLength,
      value: draft[key],
      onChange: (event) => setDraft({ ...draft, [key]: event.target.value }),
    };
  }
  function choose(event) {
    const file = event.target.files?.[0];
    setFileError("");
    if (!file) {
      setUpload(null);
      return;
    }
    if (
      file.size > 8 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(
        file.type,
      )
    ) {
      event.target.value = "";
      setUpload(null);
      setFileError("Choose a JPEG, PNG, WebP or AVIF file up to 8 MB.");
      return;
    }
    setUpload({ file, url: URL.createObjectURL(file) });
  }
  return (
    <dialog
      className="bn-dialog"
      ref={modal}
      aria-labelledby="bn-edit"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!fileError && !busy) onSave({ ...draft, image: upload?.file });
        }}>
        <header className="bn-row">
          <h2 id="bn-edit">{item._id ? "Edit banner" : "Create banner"}</h2>
          <button
            type="button"
            aria-label="Close editor"
            disabled={busy}
            onClick={close}>
            <X size={18} />
          </button>
        </header>
        <fieldset disabled={busy}>
          <div className="bn-preview">
            {preview && <img src={preview} alt="" />}
            <div>
              <strong>{draft.title || "Your collection title"}</strong>
              <p>{draft.description || "Your description will appear here."}</p>
              <span>{draft.buttonText || "Shop Now"}</span>
            </div>
          </div>
          <label>
            <span>
              <ImagePlus size={16} />{" "}
              {item._id ? "Replace image (optional)" : "Banner image"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              required={!item._id}
              onChange={choose}
            />
            <small>
              Minimum 800 × 300 px · Up to 8 MB · Wide images work best
            </small>
          </label>
          {fileError && <p role="alert">{fileError}</p>}
          <label>
            Title
            <input
              {...field("title", 90)}
              placeholder="Discover the New Collection"
            />
          </label>
          <label>
            Paragraph
            <textarea {...field("description", 220)} rows={3} />
          </label>
          <div className="bn-pair">
            <label>
              Button text
              <input {...field("buttonText", 32)} />
            </label>
            <label>
              Status
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft({ ...draft, status: e.target.value })
                }>
                <option>Active</option>
                <option disabled={locked}>Inactive</option>
              </select>
            </label>
          </div>
          <label>
            Button link
            <input {...field("buttonLink", 1500)} placeholder="/products" />
            <small>
              Use a path like /products?search=shoes or a full HTTPS URL.
            </small>
          </label>
          {locked && (
            <small>Activate another banner before turning this one off.</small>
          )}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="bn-primary"
            disabled={busy || Boolean(fileError)}>
            {busy ? "Saving…" : "Save banner"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export default function AllBanners() {
  const dispatch = useDispatch();
  const {
    banners: items,
    revision,
    isLoading,
    isSaving,
    error: failure,
    message: notice,
  } = useSelector(selectAdminBanner);
  const error = failure?.message;
  const [editing, setEditing] = useState(null);
  const busy = isLoading || isSaving;
  const active = items.filter((item) => item.status === "Active").length;
  const locked = (item) => active === 1 && item.status === "Active";

  useEffect(() => {
    const task = dispatch(getAllBanners());
    return () => task.abort();
  }, [dispatch]);

  function edit(item) {
    dispatch(clearBannerError());
    dispatch(clearBannerMessage());
    setEditing(item ? { ...item, revision } : null);
  }

  async function save(fields) {
    if (busy || !editing) return;
    // Keep the editor's original revision to detect changes made by another admin.
    const options = { fields, revision: editing.revision };
    const action = editing._id
      ? editBanner({ ...options, id: editing._id })
      : createBanner(options);
    const result = await dispatch(action);
    if (result.meta.requestStatus === "fulfilled") setEditing(null);
  }

  function toggleStatus(item) {
    if (busy || locked(item)) return;
    const status = item.status === "Active" ? "Inactive" : "Active";
    dispatch(updateBannerStatus({ id: item._id, revision, status }));
  }

  function remove(item) {
    if (busy || locked(item)) return;
    if (window.confirm(`Delete “${item.title}” permanently?`)) {
      dispatch(deleteBanner({ id: item._id, revision }));
    }
  }

  return (
    <section className="bn-page">
      <header className="bn-row">
        <div>
          <h1>Homepage banners</h1>
          <p>
            Only active banners appear on the homepage. Keep at least one
            active.
          </p>
        </div>
        <button
          className="bn-primary"
          disabled={revision === null || busy}
          onClick={() => edit({})}>
          <Plus size={18} /> Create banner
        </button>
      </header>
      <div className="bn-row bn-summary">
        <strong>
          {active} active · {items.length - active} inactive
        </strong>
        <div className="bn-actions">
          <a href="/" target="_blank" rel="noopener noreferrer">
            View homepage <ExternalLink size={15} />
          </a>
          <button disabled={busy} onClick={() => dispatch(getAllBanners())}>
            <RefreshCw size={15} /> Reload
          </button>
        </div>
      </div>
      {!editing && error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {isLoading && <p role="status">Loading banners…</p>}
      <div className="bn-list">
        {items.map((item, i) => {
          const live = item.status === "Active";
          const reason = locked(item)
            ? "Activate another banner first"
            : undefined;
          return (
            <article key={item._id}>
              <img src={item.image} alt="" loading="lazy" />
              <div className="bn-copy">
                <small>
                  Banner {i + 1}{" "}
                  <span className={live ? "bn-live" : ""}>{item.status}</span>
                </small>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
                <a
                  href={item.buttonLink}
                  target="_blank"
                  rel="noopener noreferrer">
                  {item.buttonText} · {item.buttonLink}{" "}
                  <ExternalLink size={13} />
                </a>
              </div>
              <div className="bn-actions">
                <button disabled={busy} onClick={() => edit(item)}>
                  <Pencil size={15} /> Edit
                </button>
                <button
                  disabled={busy || locked(item)}
                  title={reason}
                  onClick={() => toggleStatus(item)}>
                  {live ? "Deactivate" : "Activate"}
                </button>
                <button
                  className="bn-danger"
                  title={reason || "Delete banner"}
                  disabled={busy || locked(item)}
                  onClick={() => remove(item)}>
                  <Trash2 size={15} /> Delete
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {editing && (
        <Editor
          item={editing}
          locked={locked(editing)}
          error={error}
          busy={busy}
          close={() => edit(null)}
          onSave={save}
        />
      )}
    </section>
  );
}
