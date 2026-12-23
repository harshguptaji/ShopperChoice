import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { Filter, X, RefreshCw, CheckCircle2, XCircle } from "lucide-react";

import { Table, Badge, Heading } from "../../components/Common";

import { getAllUsers } from "../../../features/admin/users/adminUserSlice";

// USER STATUSES

const USER_STATUSES = ["Active", "Inactive", "Suspended"];

// USER ROLES

const USER_ROLES = [
  "User",
  "Distributor",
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
  emailVerified: "",
  mobileVerified: "",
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

// ALL USERS COMPONENT

export default function AllUsers() {
  const dispatch = useDispatch();

  const { users, pagination, isLoading, error } = useSelector(
    (state) => state.adminUsers,
  );

  // FILTER STATES

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [emailVerified, setEmailVerified] = useState("");
  const [mobileVerified, setMobileVerified] = useState("");
  const [sort, setSort] = useState("latest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // SEARCH DEBOUNCING

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // FETCH USERS FROM BACKEND

  useEffect(() => {
    dispatch(
      getAllUsers({
        page,
        limit,
        search: debouncedSearch,
        status,
        role,
        emailVerified,
        mobileVerified,
        sort,
      }),
    );
  }, [
    dispatch,
    page,
    limit,
    debouncedSearch,
    status,
    role,
    emailVerified,
    mobileVerified,
    sort,
  ]);

  // Keep popup edits separate from the applied API query.
  const dialogRef = useRef(null);
  const [draft, setDraft] = useState(FILTER_DEFAULTS);
  const applied = { status, role, emailVerified, mobileVerified, sort, limit };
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
    setStatus(draft.status);
    setRole(draft.role);
    setEmailVerified(draft.emailVerified);
    setMobileVerified(draft.mobileVerified);
    setSort(draft.sort);
    setLimit(draft.limit);
    setDebouncedSearch(search.trim());
    setPage(1);
    closeFilters();
  }

  // RESET ALL FILTERS

  function resetFilters() {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setRole("");
    setEmailVerified("");
    setMobileVerified("");
    setSort("latest");
    setPage(1);
    setLimit(20);
  }

  // REFRESH USERS

  function refreshUsers() {
    dispatch(
      getAllUsers({
        page,
        limit,
        search: debouncedSearch,
        status,
        role,
        emailVerified,
        mobileVerified,
        sort,
      }),
    );
  }

  const isSearchPending = search.trim() !== debouncedSearch;

  const isBusy = isLoading || isSearchPending;

  const totalUsers = pagination.totalUsers || 0;

  const firstRecord =
    users.length > 0 ? (pagination.currentPage - 1) * pagination.limit + 1 : 0;

  const lastRecord = users.length > 0 ? firstRecord + users.length - 1 : 0;

  return (
    <div className="ad-all-users">
      {/* PAGE HEADING */}

      <Heading
        title="User Management"
        description="Search, filter and manage registered users.">
        <button
          type="button"
          className="ad-button ad-users-refresh"
          disabled={isBusy}
          onClick={refreshUsers}>
          <RefreshCw size={16} className={isLoading ? "ad-users-spin" : ""} />

          {isLoading ? "Refreshing…" : "Refresh"}
        </button>
      </Heading>

      {/* SEARCH AND FILTERS */}

      <div className="ad-card ad-toolbar ad-users-toolbar">
        {/* SEARCH */}

        <input
          type="search"
          className="ad-users-search"
          aria-label="Search users"
          placeholder="Search name, email, mobile or referral code…"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button
          type="button"
          className="ad-uf-trigger"
          aria-haspopup="dialog"
          aria-controls="ad-user-filters"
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
        id="ad-user-filters"
        className="ad-uf-dialog"
        aria-labelledby="ad-uf-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeFilters();
        }}>
        <form onSubmit={applyFilters}>
          <header className="ad-uf-header">
            <h2 id="ad-uf-title">Filter users</h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={closeFilters}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div className="ad-uf-fields">
            <label>
              <span>User status</span>
              <select name="status" value={draft.status} onChange={changeDraft}>
                <option value="">All statuses</option>

                {USER_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>User role</span>
              <select name="role" value={draft.role} onChange={changeDraft}>
                <option value="">All roles</option>

                {USER_ROLES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Email verification</span>
              <select
                name="emailVerified"
                value={draft.emailVerified}
                onChange={changeDraft}>
                <option value="">All emails</option>
                <option value="true">Email verified</option>
                <option value="false">Email not verified</option>
              </select>
            </label>

            <label>
              <span>Mobile verification</span>
              <select
                name="mobileVerified"
                value={draft.mobileVerified}
                onChange={changeDraft}>
                <option value="">All mobiles</option>
                <option value="true">Mobile verified</option>
                <option value="false">Mobile not verified</option>
              </select>
            </label>

            <label>
              <span>Sort users</span>
              <select name="sort" value={draft.sort} onChange={changeDraft}>
                <option value="latest">Latest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>

            <label>
              <span>Users per page</span>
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

      {/* TOTAL USERS AND RECORD COUNT */}

      {!error && !isBusy && (
        <div className="ad-card ad-users-summary">
          <div>
            <span className="ad-muted">Matching Users</span>

            <strong className="ad-users-total">
              {totalUsers.toLocaleString("en-IN")}
            </strong>
          </div>

          <span className="ad-muted">
            Showing {firstRecord}–{lastRecord} of{" "}
            {totalUsers.toLocaleString("en-IN")} users
          </span>
        </div>
      )}

      {/* LOADING STATE */}

      {isBusy ? (
        <div className="ad-card ad-users-loading" role="status">
          <RefreshCw size={24} className="ad-users-spin" />

          <p>Loading users…</p>
        </div>
      ) : error ? (
        /* ERROR STATE */

        <div className="ad-card ad-users-empty">
          <XCircle size={32} color="#b91c1c" />

          <h3>Unable to fetch users</h3>

          <p role="alert" className="ad-error">
            {error}
          </p>

          <button type="button" className="ad-button" onClick={refreshUsers}>
            Try again
          </button>
        </div>
      ) : users.length === 0 ? (
        /* EMPTY STATE */

        <div className="ad-card ad-users-empty">
          <h3>No users found</h3>

          <p className="ad-muted">Try changing your search or filters.</p>

          <button type="button" className="ad-button" onClick={resetFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        /* USERS TABLE */

        <UsersTableFrame>
          <Table
            headers={[
              "S.No.",
              "User Name",
              "Email Address",
              "Mobile Number",
              "Roles",
              "Status",
              "Referral Code",
              "Joined On",
              "Actions",
            ]}
            rows={users.map((user, index) => [
              // SERIAL NUMBER

              (pagination.currentPage - 1) * pagination.limit + index + 1,

              // USER PROFILE AND NAME

              <div className="ad-user-profile">
                <div className="ad-user-avatar" aria-hidden="true">
                  {getInitials(user.userName)}
                </div>

                <div className="ad-user-profile-info">
                  <strong>{user.userName || "Unknown User"}</strong>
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

              // USER ROLES

              <div className="ad-user-roles">
                {Array.isArray(user.userRole) && user.userRole.length > 0 ? (
                  user.userRole.map((item) => (
                    <span
                      key={item}
                      className={
                        item === "Admin" || item === "SubAdmin"
                          ? "ad-user-role ad-user-role-admin"
                          : item === "Distributor"
                            ? "ad-user-role ad-user-role-distributor"
                            : "ad-user-role"
                      }>
                      {item}
                    </span>
                  ))
                ) : (
                  <span>—</span>
                )}
              </div>,

              // ACCOUNT STATUS

              <Badge value={user.userStatus} />,

              // REFERRAL CODE

              <span className="ad-user-referral">
                {user.userReferralCode || "—"}
              </span>,

              // REGISTRATION DATE

              <span className="ad-user-joined">
                {formatDate(user.createdAt)}
              </span>,

              // MANAGE USER

              <Link className="ad-button" to={`/admin/users/${user._id}`}>
                Manage
              </Link>,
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
            onClick={() => setPage(pagination.currentPage - 1)}>
            Previous
          </button>

          <span>
            Page {pagination.currentPage} of{" "}
            {Math.max(1, pagination.totalPages)}
          </span>

          <button
            type="button"
            disabled={isBusy || !pagination.hasNextPage}
            onClick={() => setPage(pagination.currentPage + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
