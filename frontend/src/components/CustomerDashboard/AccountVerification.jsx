// Demo OTP send and verification flow for registered contacts.
import { useState } from 'react';
export default function AccountVerification({ user, onSend, onVerify, busy }) { const [channel, setChannel] = useState(''), [otp, setOtp] = useState(''); return <><h1>Account Verification</h1>{['Email', 'Mobile'].map(c => { const verified = user[c === 'Email' ? 'userEmailVerified' : 'userMobileVerified']; return <section className="cd-card" key={c}><div className="cd-row"><h2>{c} verification</h2><span className={'cd-status ' + (verified ? 'delivered' : 'processing')}>{verified ? 'Verified' : 'Not verified'}</span></div><p>{user[c === 'Email' ? 'userEmail' : 'userMobile']}</p>{!verified && <><button disabled={busy} onClick={async () => { if (await onSend(c)) {
    setChannel(c);
    setOtp('');
} }}>Send OTP</button>{channel === c && <form onSubmit={e => { e.preventDefault(); onVerify(c, otp); }}><label>Demo OTP (123456)<input value={otp} onChange={e => setOtp(e.target.value)} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required/></label><button disabled={busy} className="cd-primary">Verify OTP</button></form>}</>}</section>; })}</>; }
