import { orders } from "../data/customerData";

export default function OrdersSection({ showMessage }) {
  return <section className="dashboard-card orders-list"><div className="card-heading"><div><p>Order history</p><h2>Your purchases</h2></div><select><option>All orders</option><option>In transit</option><option>Delivered</option></select></div>{orders.map(order=><article key={order.id}><img src={order.image} alt={order.name}/><div><span>{order.status}</span><h3>{order.name}</h3><p>{order.id} · Ordered {order.date}</p><small>{order.eta}</small></div><strong>{order.total}</strong><button onClick={()=>showMessage(`${order.id} opened`)}>View details →</button></article>)}</section>;
}
