// Read-only balance and referral code clipboard action.
import { useState } from 'react';
export default function CoinsSection({ user }) { const [message, setMessage] = useState(''); return <><h1>Coins & Referral</h1><section className="cd-card">Available coins<div className="cd-number">{user.userCoin}</div></section><section className="cd-card"><h2>Your referral code</h2><div className="cd-row cd-notice"><strong>{user.userReferralCode}</strong><button onClick={async () => { try {
    await navigator.clipboard.writeText(user.userReferralCode);
    setMessage('Copied');
}
catch {
    setMessage('Select the code to copy manually');
} }}>Copy code</button></div><p role="status">{message}</p><p className="cd-muted">Referral earnings will be available later.</p></section></>; }
