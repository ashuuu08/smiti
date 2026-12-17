import { useEffect, useMemo, useState } from 'react';
import { supabase, isConfigured } from './supabase';
import { Users, UserPlus, Megaphone, LogOut, ShieldCheck, Search, Check, X, Clock3, IdCard, ArrowRight, CircleAlert, LoaderCircle, Wallet, CalendarDays } from 'lucide-react';

const emptyProfile = { full_name: '', phone: '', village: '', address: '' };

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [members, setMembers] = useState([]);
  const [notices, setNotices] = useState([]);
  const [tab, setTab] = useState('home');
  const [mode, setMode] = useState('login');
  const [profileForm, setProfileForm] = useState(emptyProfile);
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [noticeForm, setNoticeForm] = useState({ title: '', body: '' });
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadData();
    else { setProfile(null); setMembers([]); setNotices([]); }
  }, [session]);

  async function loadData() {
    setError('');
    const { data: me, error: meError } = await supabase.from('members').select('*').eq('id', session.user.id).single();
    if (meError) { setError(meError.message); return; }
    setProfile(me);
    const { data: news, error: newsError } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
    if (newsError) setError(newsError.message);
    setNotices(news || []);
    if (me?.role === 'admin') {
      const { data: all, error: allError } = await supabase.from('members').select('*').order('created_at', { ascending: false });
      if (allError) setError(allError.message);
      setMembers(all || []);
    }
  }

  async function handleAuth(e) {
    e.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      if (mode === 'register') {
        const { error: signupError } = await supabase.auth.signUp({
          email: credentials.email.trim(),
          password: credentials.password,
          options: { data: { ...profileForm, email: credentials.email.trim() } }
        });
        if (signupError) throw signupError;
        setMessage('Registration submitted. Verify your email if verification is enabled, then log in.');
        setMode('login');
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: credentials.email.trim(), password: credentials.password
        });
        if (loginError) throw loginError;
      }
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function updateStatus(id, status) {
    const { error: updateError } = await supabase.from('members').update({ status }).eq('id', id);
    if (updateError) setError(updateError.message);
    else { setMessage(`Member ${status}.`); await loadData(); }
  }

  async function publishNotice(e) {
    e.preventDefault(); setBusy(true); setError('');
    const { error: insertError } = await supabase.from('announcements').insert(noticeForm);
    if (insertError) setError(insertError.message);
    else { setNoticeForm({ title: '', body: '' }); setMessage('Notice published.'); await loadData(); }
    setBusy(false);
  }

  const filteredMembers = useMemo(() => members.filter(m =>
    [m.full_name, m.member_no, m.phone, m.village].join(' ').toLowerCase().includes(search.toLowerCase())
  ), [members, search]);

  if (!isConfigured) return <SetupScreen />;
  if (!session) return <AuthScreen {...{mode,setMode,profileForm,setProfileForm,credentials,setCredentials,handleAuth,busy,message,error,setError}} />;

  const isAdmin = profile?.role === 'admin';
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="side-brand"><div className="brand-mark small">S</div><div><b>Samiti Portal</b><small>MEMBER MANAGEMENT</small></div></div>
      <div className="side-label">MENU</div>
      <Nav active={tab==='home'} onClick={()=>setTab('home')} icon={<Users/>}>Dashboard</Nav>
      {isAdmin && <Nav active={tab==='members'} onClick={()=>setTab('members')} icon={<IdCard/>}>Members</Nav>}
      <Nav active={tab==='notices'} onClick={()=>setTab('notices')} icon={<Megaphone/>}>Notices</Nav>
      <div className="side-bottom"><div className="profile-mini"><div className="avatar">{profile?.full_name?.[0] || 'M'}</div><div><b>{profile?.full_name || session.user.email}</b><small>{isAdmin?'Administrator':'Member'}</small></div></div><button className="logout" onClick={()=>supabase.auth.signOut()}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div><p className="eyebrow dark">SAMITI MANAGEMENT</p><h2>{tab==='home'?'Dashboard':tab==='members'?'Member directory':'Announcements'}</h2></div><div className="top-user"><span className="status-dot"/>{profile?.full_name || 'Member'}</div></header>
      <div className="content">
        {message && <div className="alert success">{message}<button onClick={()=>setMessage('')}><X size={15}/></button></div>}
        {error && <div className="alert danger">{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}
        {tab==='home' && <Overview profile={profile} members={members} notices={notices} isAdmin={isAdmin} setTab={setTab}/>}
        {tab==='members' && isAdmin && <section className="panel"><div className="panel-head"><div><h3>All members</h3><p>Review and manage membership requests.</p></div><div className="search"><Search size={16}/><input placeholder="Search members..." value={search} onChange={e=>setSearch(e.target.value)}/></div></div><div className="table-wrap"><table><thead><tr><th>MEMBER</th><th>MEMBER ID</th><th>PHONE</th><th>VILLAGE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{filteredMembers.map(m=><tr key={m.id}><td><b>{m.full_name}</b><small>{m.email}</small></td><td>{m.member_no}</td><td>{m.phone}</td><td>{m.village}</td><td><Status status={m.status}/></td><td>{m.status==='pending'?<div className="actions"><button className="icon-btn approve" title="Approve" onClick={()=>updateStatus(m.id,'approved')}><Check size={16}/></button><button className="icon-btn reject" title="Reject" onClick={()=>updateStatus(m.id,'rejected')}><X size={16}/></button></div>:<span className="muted">—</span>}</td></tr>)}</tbody></table>{!filteredMembers.length&&<div className="empty">No members found.</div>}</div></section>}
        {tab==='notices' && <div className="notice-layout"><section className="panel"><div className="panel-head"><div><h3>Latest announcements</h3><p>Updates shared by your samiti.</p></div></div><NoticeList notices={notices}/></section>{isAdmin&&<section className="panel create-notice"><h3>Publish a notice</h3><p className="subtext">Share an update with all registered members.</p><form onSubmit={publishNotice}><label>Notice title<input required value={noticeForm.title} onChange={e=>setNoticeForm({...noticeForm,title:e.target.value})}/></label><label>Message<textarea required rows="5" value={noticeForm.body} onChange={e=>setNoticeForm({...noticeForm,body:e.target.value})}/></label><button className="primary" disabled={busy}>Publish notice <ArrowRight size={16}/></button></form></section>}</div>}
      </div>
    </main>
  </div>;
}

function AuthScreen({mode,setMode,profileForm,setProfileForm,credentials,setCredentials,handleAuth,busy,message,error,setError}) {
  return <main className="auth-page"><section className="auth-brand"><div className="brand-mark">S</div><p className="eyebrow">COMMUNITY • CONNECTION • GROWTH</p><h1>Apni Samiti.<br/><em>Apni Pehchaan.</em></h1><p className="muted-light">A simple digital space to register members, share updates and keep your community connected.</p><div className="auth-points"><span><ShieldCheck size={17}/> Secure member records</span><span><IdCard size={17}/> Digital membership ID</span></div></section><section className="auth-panel"><div className="auth-box"><div className="mobile-brand"><div className="brand-mark">S</div><b>Samiti Portal</b></div><p className="eyebrow dark">WELCOME TO YOUR COMMUNITY</p><h2>{mode==='login'?'Welcome back':'Become a member'}</h2><p className="subtext">{mode==='login'?'Login to access your member dashboard.':'Fill in your details to request membership.'}</p>{message&&<div className="alert success">{message}</div>}{error&&<div className="alert danger">{error}</div>}
  <form onSubmit={handleAuth}>{mode==='register'&&<><label>Full name<input required value={profileForm.full_name} onChange={e=>setProfileForm({...profileForm,full_name:e.target.value})} placeholder="Your full name"/></label><label>Mobile number<input required pattern="[0-9]{10}" maxLength="10" value={profileForm.phone} onChange={e=>setProfileForm({...profileForm,phone:e.target.value})} placeholder="10-digit mobile number"/></label><label>Village / City<input required value={profileForm.village} onChange={e=>setProfileForm({...profileForm,village:e.target.value})} placeholder="Your village or city"/></label><label>Address <span className="optional">Optional</span><input value={profileForm.address} onChange={e=>setProfileForm({...profileForm,address:e.target.value})} placeholder="House, street, area"/></label></>}
  <label>Email address<input type="email" required value={credentials.email} onChange={e=>setCredentials({...credentials,email:e.target.value})} placeholder="you@example.com"/></label><label>Password<input type="password" minLength="6" required value={credentials.password} onChange={e=>setCredentials({...credentials,password:e.target.value})} placeholder="At least 6 characters"/></label><button className="primary full" disabled={busy}>{busy?<LoaderCircle className="spin" size={18}/>:mode==='login'?'Login to account':'Submit registration'} <ArrowRight size={17}/></button></form><p className="switch-auth">{mode==='login'?'Not registered yet?':'Already a member?'} <button onClick={()=>{setMode(mode==='login'?'register':'login');setError('')}}>{mode==='login'?'Register here':'Login'}</button></p><p className="tiny-note">Membership requests are reviewed by the samiti administrator.</p></div></section></main>;
}
function Nav({active,onClick,icon,children}) { return <button className={active?'nav active':'nav'} onClick={onClick}>{icon}{children}</button>; }
function Overview({profile,members,notices,isAdmin,setTab}) {
  const approved=members.filter(m=>m.status==='approved').length, pending=members.filter(m=>m.status==='pending').length;
  return <div className="overview"><div className="welcome-card"><div><p className="eyebrow">YOUR COMMUNITY SPACE</p><h1>Hello, {profile?.full_name?.split(' ')[0]||'Member'} 👋</h1><p>Welcome to your samiti's digital portal.</p></div><div className="welcome-icon"><Users size={42}/></div></div>
  {isAdmin?<div className="stats-grid"><Stat icon={<Users/>} label="Total members" value={members.length}/><Stat icon={<ShieldCheck/>} label="Approved" value={approved}/><Stat icon={<Clock3/>} label="Pending requests" value={pending}/></div>:<div className="member-card"><div className="member-card-top"><span>OFFICIAL MEMBERSHIP CARD</span><IdCard size={22}/></div><div className="member-card-name">{profile?.full_name}</div><div className="member-card-bottom"><div><small>MEMBER ID</small><b>{profile?.member_no||'Generating...'}</b></div><Status status={profile?.status}/></div></div>}
  {!isAdmin&&profile?.status==='pending'&&<div className="alert warning"><Clock3 size={18}/> Your registration is under review. Your membership will be active after admin approval.</div>}
  {!isAdmin&&profile?.status==='rejected'&&<div className="alert danger"><CircleAlert size={18}/> Your membership request was not approved. Please contact the samiti administrator.</div>}
  <div className="section-heading"><div><h3>Recent announcements</h3><p>Stay updated with samiti news.</p></div><button className="text-btn" onClick={()=>setTab('notices')}>View all <ArrowRight size={15}/></button></div><NoticeList notices={notices.slice(0,3)}/></div>;
}
function Stat({icon,label,value}) { return <div className="stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><b>{value}</b></div>; }
function Status({status}) { const cls=status==='approved'?'approved':status==='rejected'?'rejected':'pending'; return <span className={'pill '+cls}>{status||'pending'}</span>; }
function NoticeList({notices}) { return <div className="notice-list">{notices.map(n=><article className="notice-item" key={n.id}><div className="notice-symbol"><Megaphone size={18}/></div><div><h4>{n.title}</h4><p>{n.body}</p><small>{new Date(n.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</small></div></article>)}{!notices.length&&<div className="empty">No announcements yet.</div>}</div>; }
function SetupScreen() { return <div className="setup-page"><div className="setup-card"><div className="brand-mark">S</div><p className="eyebrow dark">ONE-TIME SETUP</p><h1>Connect your Samiti Portal</h1><p>App files are ready. Create a Supabase project, run the SQL file, and add the two environment variables in GitHub/Vercel.</p><ol><li>Create a project at <a href="https://supabase.com" target="_blank" rel="noreferrer">Supabase</a>.</li><li>Run <b>supabase/schema.sql</b> in Supabase SQL Editor.</li><li>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> as GitHub repository variables for APK builds and Vercel environment variables for the website.</li><li>Follow README.md to make the first admin account.</li></ol><div className="alert warning">Never put your Supabase service-role key in this app or GitHub variables used by the frontend.</div><p className="tiny-note">The Android APK is built automatically by GitHub Actions after you push this project.</p></div></div>; }
