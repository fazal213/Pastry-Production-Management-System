import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'

type Role = 'admin' | 'clerk'
type OrderStatus = 'Pending' | 'Confirmed' | 'Delayed' | 'Returned' | 'Out for delivery'

const orders = [
  { id: 'ORD128', date: '31 Oct 2026', item: 'Chicken Bun', qty: 25, status: 'Pending' as OrderStatus, value: 'Rs. 4,306' },
  { id: 'ORD127', date: '30 Oct 2026', item: 'Chicken Sandwich', qty: 30, status: 'Confirmed' as OrderStatus, value: 'Rs. 2,557' },
  { id: 'ORD126', date: '29 Oct 2026', item: 'Chicken Pastry', qty: 20, status: 'Confirmed' as OrderStatus, value: 'Rs. 4,075' },
  { id: 'ORD125', date: '28 Oct 2026', item: 'Fish Bun', qty: 40, status: 'Confirmed' as OrderStatus, value: 'Rs. 5,052' },
  { id: 'ORD124', date: '27 Oct 2026', item: 'Swiss Roll', qty: 18, status: 'Delayed' as OrderStatus, value: 'Rs. 5,370' },
]
const materials = [
  { id: 'RM001', name: 'Flour', price: '200.00', unit: 'kg' },
  { id: 'RM002', name: 'Coconut Oil', price: '200.00', unit: 'liter' },
  { id: 'RM003', name: 'Onion', price: '200.00', unit: 'kg' },
  { id: 'RM004', name: 'Tomato', price: '200.00', unit: 'kg' },
  { id: 'RM005', name: 'Ghee', price: '200.00', unit: 'kg' },
  { id: 'RM006', name: 'Cow Milk', price: '200.00', unit: 'liter' },
  { id: 'RM007', name: 'Potato', price: '200.00', unit: 'kg' },
  { id: 'RM008', name: 'Fish', price: '200.00', unit: 'kg' },
]
const recipes = [
  { id: 'REC001', name: 'Fish Bun', ingredients: 'Flour, Fish, Onion' },
  { id: 'REC002', name: 'Swiss Roll', ingredients: 'Flour, Egg, Sugar' },
  { id: 'REC003', name: 'Curry Bun', ingredients: 'Potato, Coconut Oil, Tomato, Flour' },
  { id: 'REC004', name: 'Chicken Puff', ingredients: 'Flour, Chicken, Onion' },
  { id: 'REC005', name: 'Samosa', ingredients: 'Flour, Potato, Onion' },
]

function Brand() {
  return <div className="brand"><span className="brand-crown">♛</span><span>Raja<br/>Bojun</span><small>රජ බොජුන්</small></div>
}
function Icon({ children }: { children: string }) { return <span className="nav-icon" aria-hidden="true">{children}</span> }

function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const location = useLocation()
  const adminLinks = [
    ['▦', 'Dashboard', '/admin/dashboard'], ['▤', 'Orders', '/admin/orders'],
    ['☷', 'Recipes', '/recipes'], ['♧', 'Production Details', '/production'],
    ['▥', 'Reports', '/reports'], ['⚒', 'Raw Materials', '/raw-materials'],
  ]
  const clerkLinks = [
    ['▦', 'Dashboard', '/clerk/dashboard'], ['▤', 'Orders', '/clerk/orders'],
  ]
  const links = role === 'admin' ? adminLinks : clerkLinks
  return <div className="app-shell">
    <aside className="sidebar">
      <Link to={`/${role}/dashboard`} className="brand-link"><Brand /></Link>
      <nav className="side-nav">
        {links.map(([icon, label, path]) => <Link key={path} to={path} className={`nav-link ${location.pathname === path ? 'active' : ''}`}><Icon>{icon}</Icon>{label}</Link>)}
      </nav>
      <div className="side-bottom">
        {role === 'admin' && <Link to="/settings" className={`nav-link ${location.pathname === '/settings' ? 'active' : ''}`}><Icon>⚙</Icon>Settings</Link>}
        <Link to="/login" className="nav-link"><Icon>⇥</Icon>Log Out</Link>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <label className="global-search"><span>⌕</span><input placeholder="Search product, supplier, order" /></label>
        <div className="top-actions"><button className="icon-button" aria-label="Notifications">♧</button><div className="avatar">RB</div></div>
      </header>
      <section className="page-content">{children}</section>
    </main>
  </div>
}

function PageTitle({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="page-title"><h1>{title}</h1>{action}</div>
}
function Button({ children, variant = 'primary', onClick }: { children: ReactNode; variant?: 'primary' | 'outline' | 'danger'; onClick?: () => void }) {
  return <button type="button" className={`btn ${variant}`} onClick={onClick}>{children}</button>
}
function Status({ status }: { status: OrderStatus }) {
  return <span className={`status ${status.toLowerCase().replaceAll(' ', '-')}`}><i />{status}</span>
}
function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return <div className="table-wrap"><table><thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>
}

function MiniLineChart({ long = false }: { long?: boolean }) {
  // Decorative SVG chart: replace the sample points with API data when analytics endpoints are ready.
  return <div className="chart-box"><div className="chart-legend"><span><i className="blue-dot"/> Orders placed</span><span><i className="green-dot"/> Orders received</span></div>
    <svg viewBox="0 0 720 190" role="img" aria-label="Sample order activity chart" preserveAspectRatio="none">
      {[30,70,110,150].map(y => <line key={y} x1="38" y1={y} x2="704" y2={y} className="grid-line"/>)}
      {[38,150,262,374,486,598,704].map(x => <line key={x} x1={x} y1="18" x2={x} y2="160" className="grid-line"/>)}
      <polyline points={long ? "38,82 150,110 262,48 374,68 486,100 598,45 704,80" : "38,78 150,78 262,78 374,158 486,78 598,78 704,78"} className="line-blue"/>
      <polyline points={long ? "38,90 150,120 262,58 374,90 486,108 598,58 704,92" : "38,86 150,86 262,86 374,158 486,86 598,86 704,86"} className="line-green"/>
      {(long ? [38,150,262,374,486,598,704] : [38,150,262,374,486,598,704]).map((x, i) => <circle key={x} cx={x} cy={long ? [82,110,48,68,100,45,80][i] : [78,78,78,158,78,78,78][i]} r="4.5" className="point-blue"/>)}
    </svg>
    <div className="chart-labels"><span>25 Oct</span><span>26 Oct</span><span>27 Oct</span><span>28 Oct</span><span>29 Oct</span><span>30 Oct</span><span>31 Oct</span></div>
  </div>
}

function Dashboard({ role }: { role: Role }) {
  const isAdmin = role === 'admin'
  return <AppShell role={role}>
    <div className="welcome-row"><div><h1>Good Morning!</h1><p>Here's your {isAdmin ? 'production and order' : 'order'} overview for today.</p></div><span className="date-pill">▦ Sat, 31 Oct 2026</span></div>
    {isAdmin ? <>
      <div className="stat-grid four">
        <StatCard icon="▣" label="Today's Production" value="150 units" note="Across all outlets" tone="blue"/>
        <StatCard icon="▧" label="Today's Orders" value="157 units" note="Orders received" tone="orange"/>
        <StatCard icon="▤" label="Raw Materials" value="112" note="Total materials" tone="green"/>
        <StatCard icon="⚠" label="Wastage" value="25 units" note="Across all outlets" tone="purple"/>
      </div>
      <div className="dashboard-grid admin-charts">
        <section className="panel"><h2>Order Summary</h2><MiniLineChart long /></section>
        <section className="panel"><h2>Production and wastage</h2><div className="bar-chart">{[55,68,48,36,43,51,61,49,44].map((v,i)=><div className="bar-group" key={i}><span style={{height:`${v}%`}}/><i style={{height:`${v/4}%`}}/></div>)}</div><div className="chart-labels"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span></div></section>
      </div>
      <div className="dashboard-grid admin-bottom">
        <section className="panel"><PanelHeading title="Top Ordered Product" /><Table headers={['Name','Outlet 1','Outlet 2','Total']} rows={ [['Cheese Sandwich','30','25','55 units'],['Chicken Bun','21','15','36 units'],['Deviled Mushroom Bun','19','17','36 units']] .map(r=>r.map(x=><span>{x}</span>))}/></section>
        <section className="panel"><PanelHeading title="Top Wastage Reasons"/><Table headers={['Reasons','Units']} rows={ [['🔥 Burnt Products','15'],['📦 Damaged Products','12'],['🌡 Incorrect Temperature','10']].map(r=>r.map(x=><span>{x}</span>))}/></section>
      </div>
    </> : <>
      <div className="stat-grid four">
        <StatCard icon="🛒" label="Today's Order" value="Yes" note="● Order placed" tone="blue"/>
        <StatCard icon="◷" label="Order Status" value="Pending" note="Awaiting confirmation" tone="orange"/>
        <StatCard icon="▦" label="Last Order Date" value="30 Oct 2026" note="Previous order" tone="green"/>
        <StatCard icon="▤" label="Total Orders" value="128" note="All time" tone="purple"/>
      </div>
      <div className="dashboard-grid clerk-chart">
        <section className="panel"><PanelHeading title="Order Activity" /><div className="period-switch"><button className="selected">7 Days</button><button>30 Days</button></div><MiniLineChart /></section>
        <section className="confirmation-card"><div className="check-circle">✓</div><h2>Order Confirmation</h2><p>Today's order is awaiting confirmation.</p><Link to="/clerk/orders" className="btn outline">View Order Details</Link></section>
      </div>
      <div className="dashboard-grid two">
        <section className="panel"><PanelHeading title="Recent Orders" link="/clerk/orders"/><Table headers={['Order ID','Date','Items','Qty','Status']} rows={orders.slice(0,3).map(o=>[o.id,o.date,o.item,String(o.qty),<Status status={o.status}/>])}/></section>
        <section className="panel"><PanelHeading title="Order Confirmation Updates" link="/clerk/orders"/><Table headers={['Order ID','Order Date','Status','Time']} rows={orders.slice(1,4).map((o,i)=>[o.id,o.date,<Status status={o.status}/>,['04:15 PM','11:20 AM','03:45 PM'][i]])}/></section>
      </div>
      <Link to="/clerk/orders" className="place-order">＋ Place New Order</Link>
    </>}
  </AppShell>
}
function StatCard({ icon,label,value,note,tone }: {icon:string;label:string;value:string;note:string;tone:string}) {
  return <div className={`stat-card ${tone}`}><div className="stat-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div></div>
}
function PanelHeading({ title, link }: {title:string;link?:string}) { return <div className="panel-heading"><h2>{title}</h2>{link && <Link to={link}>View all →</Link>}</div> }

function OrdersPage({ role }: { role: Role }) {
  const [filter, setFilter] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [query, setQuery] = useState('')
  const visible = orders.filter(o => (filter === 'All' || o.status === filter) && `${o.id} ${o.item}`.toLowerCase().includes(query.toLowerCase()))
  const isAdmin = role === 'admin'
  return <AppShell role={role}>
    {isAdmin && <section className="panel overview-panel"><h2>Overall Orders</h2><div className="overview-stats"><StatMini label="Total Orders" value="37" note="Last 7 days" color="blue"/><StatMini label="Total Received" value="32" note="Rs. 25,000 revenue" color="orange"/><StatMini label="Total Returned" value="5" note="Rs. 2,500 cost" color="purple"/><StatMini label="On the way" value="12" note="Rs. 2,356 cost" color="red"/></div></section>}
    <section className="panel table-panel">
      <PageTitle title="Orders" action={<div className="toolbar"><Button onClick={()=>setShowForm(true)}>{isAdmin ? 'Add Product' : 'Place New Order'}</Button><select value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option>{['Pending','Confirmed','Delayed','Returned','Out for delivery'].map(s=><option key={s}>{s}</option>)}</select><Button variant="outline" onClick={()=>setFilter('All')}>Order History</Button></div>}/>
      <input className="table-search" placeholder="Search order or product..." value={query} onChange={e=>setQuery(e.target.value)}/>
      <Table headers={['Products','Order Value','Quantity','Order ID','Expected Delivery','Status']} rows={visible.map(o=>[o.item,o.value,`${o.qty} units`,o.id,o.date,<Status status={o.status}/>])}/>
      <div className="pagination"><button>Previous</button><span>Page 1 of 1</span><button>Next</button></div>
    </section>
    {showForm && <Modal title={isAdmin ? 'New Product / Order' : 'Place New Order'} close={()=>setShowForm(false)}><OrderForm close={()=>setShowForm(false)}/></Modal>}
  </AppShell>
}
function StatMini({label,value,note,color}:{label:string;value:string;note:string;color:string}) { return <div className={`stat-mini ${color}`}><b>{label}</b><strong>{value}</strong><small>{note}</small></div> }
function OrderForm({close}:{close:()=>void}) {
  return <form className="form-grid" onSubmit={e=>{e.preventDefault();close()}}>
    <label>Product name<input required placeholder="Enter product name"/></label><label>Quantity<input required type="number" min="1" placeholder="Enter quantity"/></label><label>Expected delivery<input type="date"/></label><label>Notes<input placeholder="Additional notes"/></label>
    <div className="form-actions"><Button variant="outline" onClick={close}>Discard</Button><button className="btn primary" type="submit">Save Order</button></div>
  </form>
}
function Modal({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><section className="modal"><div className="modal-heading"><h2>{title}</h2><button onClick={close}>×</button></div>{children}</section></div>
}

function RawMaterialsPage() {
  const [show, setShow] = useState(false)
  const [rows, setRows] = useState(materials)
  const [selected, setSelected] = useState<string[]>([])
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const add = (e:FormEvent) => { e.preventDefault(); setRows([...rows,{id:`RM${String(rows.length+1).padStart(3,'0')}`,name,price,unit:'kg'}]); setName('');setPrice('');setShow(false) }
  return <AppShell role="admin"><section className="panel overview-panel"><h2>Overall Raw Materials</h2><div className="overview-stats"><StatMini label="Total Raw Materials" value={String(rows.length)} note="Registered materials" color="blue"/></div></section><section className="panel table-panel"><PageTitle title="Raw Materials" action={<div className="toolbar"><Button onClick={()=>setShow(true)}>Add Raw Material</Button><Button variant="danger" onClick={()=>setRows(rows.filter(r=>!selected.includes(r.id)))}>Remove Selected</Button><Button variant="outline">Filters</Button><Button variant="outline">Download all</Button></div>}/><Table headers={['','RM ID','RM Name','Price','Measuring unit']} rows={rows.map(r=>[<input type="checkbox" checked={selected.includes(r.id)} onChange={e=>setSelected(e.target.checked?[...selected,r.id]:selected.filter(x=>x!==r.id))}/>,r.id,r.name,`Rs. ${r.price}`,`per ${r.unit}`])}/><div className="pagination"><button>Previous</button><span>Page 1 of 1</span><button>Next</button></div></section>{show&&<Modal title="New Raw Material" close={()=>setShow(false)}><form className="form-grid" onSubmit={add}><label>RM ID<input value="AUTO" disabled/></label><label>RM Name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter raw material name"/></label><label>Price<input required type="number" value={price} onChange={e=>setPrice(e.target.value)} placeholder="Enter price"/></label><label>Measuring unit<select><option>kg</option><option>liter</option><option>units</option><option>g</option><option>ml</option></select></label><div className="form-actions"><Button variant="outline" onClick={()=>setShow(false)}>Discard</Button><button className="btn primary">Add Raw Material</button></div></form></Modal>}</AppShell>
}

function RecipesPage() {
  const [show,setShow]=useState(false)
  return <AppShell role="admin"><section className="panel table-panel"><PageTitle title="Recipes" action={<div className="toolbar"><Button onClick={()=>setShow(true)}>Add Recipe</Button><Button variant="outline">Filters</Button><Button variant="outline">Download all</Button></div>}/><Table headers={['Recipe ID','Product / Item','Ingredients']} rows={recipes.map(r=>[r.id,r.name,r.ingredients])}/><div className="pagination"><button>Previous</button><span>Page 1 of 1</span><button>Next</button></div></section>{show&&<Modal title="New Recipe" close={()=>setShow(false)}><RecipeForm close={()=>setShow(false)}/></Modal>}</AppShell>
}
function RecipeForm({close}:{close:()=>void}) { return <form className="form-grid" onSubmit={e=>{e.preventDefault();close()}}><label>Recipe ID<input value="AUTO" disabled/></label><label>Product<input required placeholder="Enter product name"/></label><label>Raw material<select>{materials.map(m=><option key={m.id}>{m.name}</option>)}</select></label><label>Quantity needed<input type="number" placeholder="Enter quantity"/></label><div className="form-actions"><Button variant="outline" onClick={close}>Discard</Button><button className="btn primary">Add Recipe</button></div></form> }

function ProductionPage() {
  const stores=[['Singanallur Branch','Lisy Store','1A/Krishnarajapuram, 3rd street sulur','Coimbatore - 6313403','044-653578'],['Sulur Branch','Lisy Store','54 Ramani colony, 3rd street sulur','Coimbatore - 6313452','044-653763'],['Gaandipuram Branch','Lisy Store','32/Venkatasamy layout, 3rd street sulur','Coimbatore - 6313403','044-653578']]
  return <AppShell role="admin"><section className="panel table-panel"><PageTitle title="Production Details" action={<Button>Add Store</Button>}/><div className="store-list">{stores.map(s=><div className="store-card"><strong>{s[0]}</strong><div><b>{s[1]}</b><span>{s[2]}</span><span>{s[3]}</span><span>{s[4]}</span></div><Button variant="outline">Edit</Button></div>)}</div></section></AppShell>
}
function ReportsPage() {
  return <AppShell role="admin"><div className="dashboard-grid two"><section className="panel"><h2>Overview</h2><div className="report-metrics"><StatMini label="Total Profit" value="Rs.21,190" note="Overall" color="blue"/><StatMini label="Revenue" value="Rs.18,300" note="This period" color="orange"/><StatMini label="Sales" value="Rs.17,432" note="This period" color="purple"/></div></section><section className="panel"><PanelHeading title="Best selling category" link="#"/><Table headers={['Category','Turn Over','Increase By']} rows={ [['Buns','Rs.26,000','3.2%'],['Sandwiches','Rs.22,000','2%'],['Rolls and Patties','Rs.22,000','1.5%']].map(r=>r)}/></section></div><section className="panel report-chart"><PanelHeading title="Profit & Revenue"/><MiniLineChart long/></section><section className="panel"><PanelHeading title="Best selling product" link="#"/><Table headers={['Product','Product ID','Category','Total Produced This Week','Turn Over','Increase By']} rows={ [['Cheese Sandwich','23567','Sandwiches','80 units','Rs.17,000','2.3%'],['Deviled Mushroom Bun','25831','Buns','72 units','Rs.2,000','1.3%'],['Chicken Patty','56841','Rolls and Patties','65 units','Rs.10,000','1.3%']]}/></section></AppShell>
}
function SettingsPage() { return <AppShell role="admin"><section className="panel"><PageTitle title="Settings"/><p className="muted">Account preferences and system settings will be configured here.</p></section></AppShell> }

function AuthPage({signup=false}:{signup?:boolean}) {
  const navigate=useNavigate()
  const [role,setRole]=useState<Role>('clerk')
  const submit=(e:FormEvent)=>{e.preventDefault();navigate(`/${role}/dashboard`)}
  return <div className="auth-page"><div className="auth-brand"><Brand/><div className="auth-brand-large"><Brand/></div></div><div className="auth-card"><Brand/><h1>{signup?'Create an account':'Log in to your account'}</h1><p>{signup?'Start your account setup.':'Welcome back! Please enter your details.'}</p><form onSubmit={submit}>{signup&&<label>Name<input required placeholder="Enter your name"/></label>}<label>Email<input type="email" required placeholder="Enter your email"/></label><label>Password<input type="password" required minLength={8} placeholder={signup?'Create a password':'Enter your password'}/></label><label>Sign in as<select value={role} onChange={e=>setRole(e.target.value as Role)}><option value="clerk">Outlet Clerk</option><option value="admin">Administrator</option></select></label>{!signup&&<div className="auth-options"><label className="remember"><input type="checkbox"/> Remember me</label><a href="#forgot">Forgot password?</a></div>}<button className="btn primary auth-submit">{signup?'Get started':'Sign in'}</button><button type="button" className="btn outline auth-submit google">🌐 Continue with Google</button></form><div className="auth-footer">{signup?'Already have an account?':'Don’t have an account?'} <Link to={signup?'/login':'/signup'}>{signup?'Log in':'Sign up'}</Link></div><small className="demo-note">Demo interface only — authentication is not connected yet.</small></div></div>
}

function App() {
  return <Routes>
    <Route path="/" element={<Navigate to="/login" replace/>}/>
    <Route path="/login" element={<AuthPage/>}/><Route path="/signup" element={<AuthPage signup/>}/>
    <Route path="/admin/dashboard" element={<Dashboard role="admin"/>}/><Route path="/clerk/dashboard" element={<Dashboard role="clerk"/>}/>
    <Route path="/admin/orders" element={<OrdersPage role="admin"/>}/><Route path="/clerk/orders" element={<OrdersPage role="clerk"/>}/>
    <Route path="/raw-materials" element={<RawMaterialsPage/>}/><Route path="/recipes" element={<RecipesPage/>}/>
    <Route path="/production" element={<ProductionPage/>}/><Route path="/reports" element={<ReportsPage/>}/><Route path="/settings" element={<SettingsPage/>}/>
    <Route path="*" element={<Navigate to="/login" replace/>}/>
  </Routes>
}
export default App
