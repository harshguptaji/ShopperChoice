import { useAdmin } from "../components/AdminAuth";
import { Heading } from "../components/Common";

export default function Profile() {
  const { admin } = useAdmin();
  return (
    <>
      <Heading
        title="My Admin Profile"
        description="Administrative account information."
      />
      <section className="ad-card">
        {["userName", "userEmail", "userMobile", "userStatus", "userRole"].map(
          (k) => (
            <div className="ad-line" key={k}>
              <span>{k}</span>
              <strong>{String(admin[k])}</strong>
            </div>
          ),
        )}
      </section>
    </>
  );
}
