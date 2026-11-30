export default function SectionHeader({ title, completion = true }) {
  return <header className="section-header"><div><p>Customer account</p><h1>{title}</h1><span>Welcome back, Aanya. Manage your shopping account here.</span></div>{completion&&<div className="completion-ring"><b>80%</b><span>Profile complete</span></div>}</header>;
}
