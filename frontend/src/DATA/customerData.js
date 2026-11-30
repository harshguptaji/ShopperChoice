export const customer = {
  name: "Aanya Sharma",
  initials: "AS",
  email: "aanya.sharma@example.com",
  mobile: "+91 98765 43210",
  coins: 3080,
  referralCode: "AANYA150",
  profileCompletion: 80,
};

export const orders = [
  { id:"TSC-240821", name:"Everyday Runner Sneakers", date:"21 Aug 2026", total:"₹3,299", status:"In transit", eta:"Arriving 27 Aug", image:"https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=260&q=85" },
  { id:"TSC-240714", name:"Wireless Headphones", date:"14 Jul 2026", total:"₹4,999", status:"Delivered", eta:"Delivered 18 Jul", image:"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=260&q=85" },
  { id:"TSC-240603", name:"Textured Knit Overshirt", date:"3 Jun 2026", total:"₹2,490", status:"Delivered", eta:"Delivered 8 Jun", image:"https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=260&q=85" },
];

export const coinTransactions = [
  { date:"24 Aug 2026", activity:"Referral completed", reference:"REF-018", coins:120 },
  { date:"21 Aug 2026", activity:"Used on order", reference:"TSC-240821", coins:-300 },
  { date:"18 Jul 2026", activity:"Order reward", reference:"TSC-240714", coins:150 },
  { date:"12 Jul 2026", activity:"Referral completed", reference:"REF-017", coins:120 },
];
