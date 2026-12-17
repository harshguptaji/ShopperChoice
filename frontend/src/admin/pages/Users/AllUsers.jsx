import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { RefreshCw, CheckCircle2, XCircle } from "lucide-react";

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

  // HANDLE FILTER CHANGES

  function handleFilterChange(setter, value) {
    setter(value);
    setPage(1);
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

        {/* ACCOUNT STATUS FILTER */}

        <select
          aria-label="User status"
          value={status}
          onChange={(e) => handleFilterChange(setStatus, e.target.value)}>
          <option value="">All statuses</option>

          {USER_STATUSES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {/* USER ROLE FILTER */}

        <select
          aria-label="User role"
          value={role}
          onChange={(e) => handleFilterChange(setRole, e.target.value)}>
          <option value="">All roles</option>

          {USER_ROLES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        {/* EMAIL VERIFICATION FILTER */}

        <select
          aria-label="Email verification"
          value={emailVerified}
          onChange={(e) =>
            handleFilterChange(setEmailVerified, e.target.value)
          }>
          <option value="">All emails</option>
          <option value="true">Email verified</option>
          <option value="false">Email not verified</option>
        </select>

        {/* MOBILE VERIFICATION FILTER */}

        <select
          aria-label="Mobile verification"
          value={mobileVerified}
          onChange={(e) =>
            handleFilterChange(setMobileVerified, e.target.value)
          }>
          <option value="">All mobiles</option>
          <option value="true">Mobile verified</option>
          <option value="false">Mobile not verified</option>
        </select>

        {/* SORTING */}

        <select
          aria-label="Sort users"
          value={sort}
          onChange={(e) => handleFilterChange(setSort, e.target.value)}>
          <option value="latest">Latest first</option>
          <option value="oldest">Oldest first</option>
        </select>

        {/* RECORDS PER PAGE */}

        <select
          aria-label="Users per page"
          value={limit}
          onChange={(e) =>
            handleFilterChange(setLimit, Number(e.target.value))
          }>
          <option value={10}>10 per page</option>
          <option value={20}>20 per page</option>
          <option value={50}>50 per page</option>
          <option value={100}>100 per page</option>
        </select>

        {/* RESET FILTERS */}

        <button type="button" className="ad-button" onClick={resetFilters}>
          Reset filters
        </button>
      </div>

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

        <div className="ad-users-table">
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
        </div>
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
