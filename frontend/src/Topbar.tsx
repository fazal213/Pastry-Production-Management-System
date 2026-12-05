import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router';
import {api} from './api';
import {Logo,Icon,ErrorBox} from './components';
import type {User} from './types';
type Result={id?:number;label:string;path:string};
type Notice=Result & {key:string;status:string};
// Read state is browser-local and isolated per signed-in account.
function readSeen(userId:number):string[]{
    try {
        const stored:unknown=JSON.parse(localStorage.getItem(`rajabojun-notices-${userId}`)||'[]');
        return Array.isArray(stored)?stored.filter((v):v is string=>typeof v==='string'):[];
    } catch {return [];}
}
// Search and notification popovers load real data from permission-checked APIs.
export default function Topbar({user}:{user:User}){
    const location=useLocation();
    const [term,setTerm]=useState(''),[results,setResults]=useState<Result[]>([]),[notices,setNotices]=useState<Notice[]>([]),[open,setOpen]=useState(false),[error,setError]=useState('');
    const [seen,setSeen]=useState<string[]>(()=>readSeen(user.id));
    const [noticeError,setNoticeError]=useState('');
    const unread=notices.filter(n=>!seen.includes(n.key)).length;
    const base=user.role==='ADMIN'?'/admin':'/clerk';
    useEffect(()=>{setTerm('');setResults([]);setOpen(false);},[location.pathname]);
    useEffect(()=>{
        if(!term.trim()){setResults([]);return;}
        let active=true;
        const timer=setTimeout(()=>{api<Result[]>('/search?q='+encodeURIComponent(term.trim())).then(r=>{if(active)setResults(r);}).catch(e=>{if(active)setError(e.message);});},250);
        return()=>{active=false;clearTimeout(timer);};
    },[term]);
    // Poll while signed in; fetch immediately when the notification popover opens.
    useEffect(()=>{
        let active=true, busy=false;
        async function refresh(){
            if(busy)return;
            busy=true;
            try{
                const data=await api<Notice[]>('/notifications');
                if(active){setNotices(data);setNoticeError('');}
            }catch(e){if(active)setNoticeError((e as Error).message);}
            finally{busy=false;}
        }
        void refresh();
        const timer=window.setInterval(()=>void refresh(),10000);
        return()=>{active=false;window.clearInterval(timer);};
    },[user.id,open]);
    // Opening the bell marks the visible updates as read; a new status has a new key.
    useEffect(()=>{
        if(!open || !notices.length)return;
        setSeen(previous=>{
            const next=[...new Set([...notices.map(n=>n.key),...previous])].slice(0,500);
            try{localStorage.setItem(`rajabojun-notices-${user.id}`,JSON.stringify(next));}catch{/* Browser storage unavailable. */}
            return next;
        });
    },[open,notices,user.id]);
    function toggle(){setOpen(o=>!o);}
    return <header className="topbar">
        {location.pathname.endsWith('/dashboard')&&<div className="header-search"><Icon name="search"/><input aria-label="Search" value={term} onChange={e=>{setTerm(e.target.value);setError('');}} placeholder={user.role==='ADMIN'?'Search Order, Recipe, Inventory':'Search Order'}/>{term.trim()&&<div className="header-popover"><ErrorBox error={error}/>{results.length?results.map((r,i)=><Link key={i} to={r.path} onClick={()=>setTerm('')}>{r.label}</Link>):<span>No matching records</span>}</div>}</div>}
        <div className="topbar-user"><Link to={`${base}/settings`}>{user.name} · {user.role==='ADMIN'?'Office Administrator':`Outlet ${user.outlet}`}</Link><div className="notification-wrap"><button className="bell-button" aria-label={unread?`Notifications (${unread} unread)`:'Notifications'} aria-expanded={open} onClick={toggle}><Icon name="bell"/>{unread>0&&<span className="notification-badge" aria-hidden="true">{unread}</span>}</button>{open&&<div className="header-popover notices"><b>Order updates</b><ErrorBox error={noticeError}/>{notices.length?notices.map(r=><Link key={r.key} className={r.status==='CANCELLED'?'cancelled-notice':undefined} to={r.path} onClick={()=>setOpen(false)}>{r.label}</Link>):<span>No new order updates</span>}</div>}</div><Logo/></div>
    </header>;
}
