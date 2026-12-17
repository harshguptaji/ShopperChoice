import { Link } from "react-router";
import { useAdmin } from "../components/AdminAuth";
import { useRecords, Heading } from "../components/Common";
import { catalogRoles, userRoles } from "../components/AdminLayout";

export default function Overview() {
  const { admin } = useAdmin(),
    { data: users } = useRecords("users"),
    { data: products } = useRecords("products"),
    { data: categories } = useRecords("categories");
  const catalog = admin.userRole.some((r) => catalogRoles.includes(r)),
    user = admin.userRole.some((r) => userRoles.includes(r));
  return (
    <>
      <Heading
        title="Dashboard Overview"
        description="Manage your business from one workspace."
      />
      <section className="ad-card ad-hero">
        <h2>Welcome back, {admin.userName}!</h2>
        <p>Manage your customer accounts and product catalog.</p>
      </section>
      <div className="ad-stats">
        {[
          ...(user ? [["Total users", users.length]] : []),
          ...(catalog
            ? [
                [
                  "Active products",
                  products.filter((p) => p.productStatus === "Active").length,
                ],
                ["Categories", categories.length],
                [
                  "Low stock",
                  products
                    .flatMap((p) => p.variants)
                    .filter(
                      (v) =>
                        v.variantStatus === "Active" &&
                        v.variantStock - v.variantReservedStock <=
                          v.variantLowStockThreshold,
                    ).length,
                ],
              ]
            : []),
        ].map(([l, n]) => (
          <section className="ad-card" key={l}>
            <strong className="ad-number">{n}</strong>
            <div>{l}</div>
          </section>
        ))}
      </div>
      <section className="ad-card">
        <h2>Quick actions</h2>
        <div className="ad-actions">
          {user && (
            <Link className="ad-button" to="/admin/users">
              Manage users
            </Link>
          )}
          {catalog &&
            ["products", "categories", "inventory"].map((m) => (
              <Link key={m} className="ad-button" to={"/admin/" + m}>
                Manage {m}
              </Link>
            ))}
        </div>
      </section>
      <p className="ad-muted">
        Statistics are calculated from demo records; production analytics are
        deferred.
      </p>
    </>
  );
}
