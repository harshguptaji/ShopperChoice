export default function LogoutModal({ onClose, onConfirm }) {
  return <div className="logout-backdrop" onMouseDown={onClose}><section onMouseDown={e=>e.stopPropagation()}><div>↪</div><h2>Log out of your account?</h2><p>Your current session will end on this device.</p><footer><button onClick={onClose}>Cancel</button><button onClick={onConfirm}>Log out</button></footer></section></div>;
}
