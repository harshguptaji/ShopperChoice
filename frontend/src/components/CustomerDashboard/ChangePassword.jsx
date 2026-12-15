// Validate password confirmation before invoking the service.
import { useState } from 'react';
export default function ChangePassword({ onSave, busy }) { const [error, setError] = useState(''); return <><h1>Password & Security</h1><section className="cd-card"><h2>Change password</h2><form onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget; const d = new FormData(form); if (d.get('newPassword') !== d.get('confirm')) {
    setError('Passwords do not match');
    return;
} setError(''); if (await onSave({ currentPassword: d.get('currentPassword'), newPassword: d.get('newPassword') }))
    form.reset(); }}><label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required/></label><label>New password<input name="newPassword" type="password" autoComplete="new-password" minLength={8} required/></label><label>Confirm new password<input name="confirm" type="password" autoComplete="new-password" required/></label>{error && <p role="alert" className="cd-danger">{error}</p>}<button className="cd-primary" disabled={busy}>Update password</button></form></section></>; }
