import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { Plus, Trash2, Filter, X, RefreshCw, CheckCircle2, XCircle } from "lucide-react";

import { Table, Badge, Heading } from "../../components/Common";

import { useAdmin } from "../../components/AdminAuth";
import {
  getAllEmployees,
  deleteEmployee,
  selectEmployeeState,
  clearEmployeeFeedback,
} from "../../../features/admin/employees/employeeSlice";

// EMPLOYEE STATUSES

const EMPLOYEE_STATUSES = ["Active", "Inactive", "Suspended"];

// EMPLOYEE ROLES

const EMPLOYEE_ROLES = [
  "Admin",
  "SubAdmin",
  "Financial",
  "OrderManager",
  "ProductManager",
  "UserManager",
  "DistributorManager",
  "SupportManager",
];

const FILTER_DEFAULTS = {
  status: "",
  role: "",
  sort: "latest",
  limit: 20,
};

// GENERATE PROFILE INITIALS

const getInitials = (name = "") => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) return "U";

  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }

  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

// FORMAT REGISTRATION DATE

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// CONTACT VERIFICATION COMPONENT

function ContactDetails({ value, verified }) {
  return (
    <div className="ad-user-contact">
      <span>{value || "—"}</span>

      <small
        className={verified ? "ad-contact-verified" : "ad-contact-unverified"}>
        {verified ? <CheckCircle2 size={12} /> : <XCircle size={12} />}

        {verified ? "Verified" : "Not verified"}
      </small>
    </div>
  );
}

// The shared table has horizontal scroll wrappers. Move its real header
// vertically so the column widths and sideways scrolling stay in sync.
function UsersTableFrame({ children }) {
  const frame = useRef(null);

  useEffect(() => {
    const wrapper = frame.current;
    const table = wrapper.querySelector("table");
    const heading = table?.tHead;
    if (!heading) return;

    const topbar = wrapper.closest(".ad-root")?.querySelector(".ad-header");
    let pending = 0;
    function update() {
      pending = 0;
      const height = heading.offsetHeight;
      if (!height) {
        heading.style.removeProperty("transform");
        return;
      }

      let top = 0;
      if (
        topbar &&
        ["fixed", "sticky"].includes(getComputedStyle(topbar).position)
      ) {
        const rect = topbar.getBoundingClientRect();
        if (rect.top <= 0) top = Math.max(0, rect.bottom);
      }

      const bounds = table.getBoundingClientRect();
      const y = Math.min(
        Math.max(0, top - bounds.top),
        Math.max(0, bounds.height - height),
      );
      const transform = y > 0 ? "translateY(" + y + "px)" : "";
      if (heading.style.transform !== transform)
        heading.style.transform = transform;
    }

    function schedule() {
      if (!pending) pending = window.requestAnimationFrame(update);
    }

    const observer = new ResizeObserver(schedule);
    observer.observe(table);
    observer.observe(heading);
    observer.observe(wrapper.parentElement);
    if (topbar) observer.observe(topbar);
    window.addEventListener("scroll", schedule, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", schedule);
    update();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(pending);
      heading.style.removeProperty("transform");
    };
  }, []);

  return (
    <div ref={frame} className="ad-users-table">
      <style>{`
        @media (min-width: 801px) {
          .ad-root .ad-all-users .ad-users-table thead {
            position: relative;
            z-index: 3;
            background: #f8f9fb;
            box-shadow: 0 1px 0 #dde3eb, 0 3px 6px rgba(15, 23, 42, .05);
          }
          .ad-root .ad-all-users .ad-users-table thead th {
            background: #f8f9fb;
          }
        }
      `}</style>
      {children}
    </div>
  );
}

export default function AllEmployees() {
  const dispatch = useDispatch();
  const { admin } = useAdmin();
  const adminId = admin?.id ?? admin?._id;
  const isAdmin = admin?.userRole?.includes("Admin") === true;
  const { employees, pagination, isLoading, error, pendingAction } =
    useSelector(selectEmployeeState);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState(FILTER_DEFAULTS);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Filters and searches always start at page one. The slice owns the
  // current page, including the move back after deleting the last row.
  useEffect(() => {
    const task = dispatch(getAllEmployees({
      ...filters, search: debouncedSearch, page: 1,
    }));
    return () => task.abort();
  }, [dispatch, filters, debouncedSearch]);

  function loadPage(page) {
    dispatch(getAllEmployees({ ...filters, search: debouncedSearch, page }));
  }

  function refreshEmployees() {
    loadPage(pagination.currentPage);
  }

  function canDelete(employee) {
    return isAdmin && adminId && employee._id !== adminId &&
      employee.userRole?.some(role => EMPLOYEE_ROLES.includes(role)) &&
      !employee.userRole.includes("Admin") && !employee.userRole.includes("Distributor");
  }

  async function confirmDelete(employee) {
    if (!canDelete(employee) || pendingAction) return;
    const confirmed = window.confirm(
      `Permanently delete ${employee.userName} (${employee.userEmail})? This cannot be undone.`,
    );
    if (!confirmed) return;
    setNotice(null);
    try {
      await dispatch(deleteEmployee(employee._id)).unwrap();
      setNotice({ text: "Employee permanently deleted." });
    } catch (err) {
      setNotice({ failed: true, text: typeof err === "string" ? err : "Unable to delete employee." });
    } finally {
      dispatch(clearEmployeeFeedback());
    }
  }

  // Keep popup edits separate from the applied API query.
  const dialogRef = useRef(null);
  const [draft, setDraft] = useState(FILTER_DEFAULTS);
  const applied = filters;
  const filterCount = Object.keys(FILTER_DEFAULTS).filter(
    (field) => applied[field] !== FILTER_DEFAULTS[field],
  ).length;

  function openFilters() {
    setDraft(applied);
    dialogRef.current.showModal();
  }

  function closeFilters() {
    dialogRef.current.close();
  }

  function changeDraft(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({
      ...previous,
      [name]: name === "limit" ? Number(value) : value,
    }));
  }

  function applyFilters(event) {
    event.preventDefault();
    setFilters({ ...draft });
    setDebouncedSearch(search.trim());
    closeFilters();
  }

  function resetFilters() {
    setSearch("");
    setDebouncedSearch("");
    setFilters({ ...FILTER_DEFAULTS });
  }

  const isSearchPending = search.trim() !== debouncedSearch;

  const isBusy = isLoading || isSearchPending;

  const totalEmployees = pagination.totalEmployees || 0;

  const firstRecord =
    employees.length > 0 ? (pagination.currentPage - 1) * pagination.limit + 1 : 0;

  const lastRecord = employees.length > 0 ? firstRecord + employees.length - 1 : 0;

  return (
    <div className="ad-all-users">
      {/* PAGE HEADING */}

      <Heading
        title="Employee Management"
        description="Search staff accounts by name, email or mobile number.">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {isAdmin && (
            <Link className="ad-button" to="/admin/employees/create">
              <Plus size={16} aria-hidden="true" /> Add Employee
            </Link>
          )}
          <button
            type="button"
            className="ad-button ad-users-refresh"
            disabled={isBusy}
            onClick={refreshEmployees}>
            <RefreshCw size={16} className={isLoading ? "ad-users-spin" : ""} />

            {isLoading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </Heading>

      {notice && (
        <div className={notice.failed ? "ad-error" : "ad-card"} role={notice.failed ? "alert" : "status"}>
          {notice.text}
        </div>
      )}

      {/* SEARCH AND FILTERS */}

      <div className="ad-card ad-toolbar ad-users-toolbar">
        {/* SEARCH */}

        <input
          type="search"
          className="ad-users-search"
          aria-label="Search employees"
          placeholder="Search name, email or mobile…"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button
          type="button"
          className="ad-uf-trigger"
          aria-haspopup="dialog"
          aria-controls="ad-employee-filters"
          onClick={openFilters}>
          <Filter size={17} aria-hidden="true" />
          Filters
          {filterCount > 0 && (
            <span className="ad-uf-count">{filterCount}</span>
          )}
        </button>
      </div>

      <dialog
        ref={dialogRef}
        id="ad-employee-filters"
        className="ad-uf-dialog"
        aria-labelledby="ad-uf-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeFilters();
        }}>
        <form onSubmit={applyFilters}>
          <header className="ad-uf-header">
            <h2 id="ad-uf-title">Filter employees</h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={closeFilters}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div className="ad-uf-fields">
            <label>
              <span>Employee status</span>
              <select name="status" value={draft.status} onChange={changeDraft}>
                <option value="">All statuses</option>

                {EMPLOYEE_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Employee role</span>
              <select name="role" value={draft.role} onChange={changeDraft}>
                <option value="">All roles</option>

                {EMPLOYEE_ROLES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Sort employees</span>
              <select name="sort" value={draft.sort} onChange={changeDraft}>
                <option value="latest">Latest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>

            <label>
              <span>Employees per page</span>
              <select name="limit" value={draft.limit} onChange={changeDraft}>
                <option value={10}>10 per page</option>
                <option value={20}>20 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>
            </label>
          </div>

          <footer className="ad-uf-footer">
            <button
              type="button"
              className="ad-uf-reset"
              onClick={() => setDraft(FILTER_DEFAULTS)}>
              Reset
            </button>
            <button type="button" onClick={closeFilters}>
              Cancel
            </button>
            <button type="submit" className="ad-uf-apply">
              Apply filters
            </button>
          </footer>
        </form>
      </dialog>

      {/* TOTAL EMPLOYEES AND RECORD COUNT */}

      {!error && !isBusy && (
        <div className="ad-card ad-users-summary">
          <div>
            <span className="ad-muted">Matching Employees</span>

            <strong className="ad-users-total">
              {totalEmployees.toLocaleString("en-IN")}
            </strong>
          </div>

          <span className="ad-muted">
            Showing {firstRecord}–{lastRecord} of{" "}
            {totalEmployees.toLocaleString("en-IN")} employees
          </span>
        </div>
      )}

      {/* LOADING STATE */}

      {isBusy ? (
        <div className="ad-card ad-users-loading" role="status">
          <RefreshCw size={24} className="ad-users-spin" />

          <p>Loading employees…</p>
        </div>
      ) : error ? (
        /* ERROR STATE */

        <div className="ad-card ad-users-empty">
          <XCircle size={32} color="#b91c1c" />

          <h3>Unable to fetch employees</h3>

          <p role="alert" className="ad-error">
            {error}
          </p>

          <button type="button" className="ad-button" onClick={refreshEmployees}>
            Try again
          </button>
        </div>
      ) : employees.length === 0 ? (
        /* EMPTY STATE */

        <div className="ad-card ad-users-empty">
          <h3>No employees found</h3>

          <p className="ad-muted">Try changing your search or filters.</p>

          <button type="button" className="ad-button" onClick={resetFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        /* EMPLOYEES TABLE */

        <UsersTableFrame>
          <Table
            headers={[
              "S.No.",
              "Employee Name",
              "Email Address",
              "Mobile Number",
              "Roles",
              "Status",
              "Joined On",
              "Actions",
            ]}
            rows={employees.map((user, index) => [
              // SERIAL NUMBER

              (pagination.currentPage - 1) * pagination.limit + index + 1,

              // USER PROFILE AND NAME

              <div className="ad-user-profile">
                <div className="ad-user-avatar" aria-hidden="true">
                  {getInitials(user.userName)}
                </div>

                <div className="ad-user-profile-info">
                  <strong>{user.userName || "Unknown employee"}</strong>
                </div>
              </div>,

              // EMAIL ADDRESS

              <ContactDetails
                value={user.userEmail}
                verified={user.userEmailVerified}
              />,

              // MOBILE NUMBER

              <ContactDetails
                value={user.userMobile}
                verified={user.userMobileVerified}
              />,

              <div className="ad-user-roles">
                {user.userRole?.filter(role => EMPLOYEE_ROLES.includes(role)).map(role => (
                  <span key={role} className={["Admin", "SubAdmin"].includes(role)
                    ? "ad-user-role ad-user-role-admin" : "ad-user-role"}>
                    {role}
                  </span>
                ))}
              </div>,

              // ACCOUNT STATUS

              <Badge value={user.userStatus} />,

              // REGISTRATION DATE

              <span className="ad-user-joined">
                {formatDate(user.createdAt)}
              </span>,

              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Link className="ad-button" to={`/admin/employees/${user._id}`}>
                  View
                </Link>
                {canDelete(user) && (
                  <button
                    type="button"
                    title="Permanently delete employee"
                    aria-label={`Permanently delete ${user.userName}`}
                    disabled={Boolean(pendingAction)}
                    style={{ color: "#b42318", background: "#fff", padding: 9,
                      border: "1px solid #f2c4bf", borderRadius: 8, display: "grid", placeItems: "center" }}
                    onClick={() => confirmDelete(user)}>
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                )}
              </div>,
            ])}
          />
        </UsersTableFrame>
      )}

      {/* SERVER-SIDE PAGINATION */}

      {!error && (
        <div className="ad-card ad-tabs ad-users-pagination">
          <button
            type="button"
            disabled={isBusy || !pagination.hasPreviousPage}
            onClick={() => loadPage(pagination.currentPage - 1)}>
            Previous
          </button>

          <span>
            Page {pagination.currentPage} of{" "}
            {Math.max(1, pagination.totalPages)}
          </span>

          <button
            type="button"
            disabled={isBusy || !pagination.hasNextPage}
            onClick={() => loadPage(pagination.currentPage + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
