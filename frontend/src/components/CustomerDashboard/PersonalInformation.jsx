// Editable name form; contact changes remain disabled until secure APIs exist.
import { useState } from "react";

export default function PersonalInformation({ user, onSave, busy }) {
  const [name, setName] = useState(user.userName);
  return (
    <>
      <h1>Personal Information</h1>
      <section className="cd-card">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ userName: name });
          }}>
          <label>
            Full name
            <input
              required
              minLength={2}
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Email address
            <input readOnly value={user.userEmail} />
          </label>
          <p className="cd-muted">
            {user.userEmailVerified ? "Verified" : "Not verified"}
          </p>
          <label>
            Mobile number
            <input readOnly value={user.userMobile} />
          </label>
          <p className="cd-muted">
            {user.userMobileVerified ? "Verified" : "Not verified"}
          </p>
          <p className="cd-notice">
            Secure contact changes will be enabled after API integration.
          </p>
          <button className="cd-primary" disabled={busy}>
            Save changes
          </button>
        </form>
      </section>
    </>
  );
}
