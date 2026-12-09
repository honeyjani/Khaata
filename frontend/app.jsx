// app.jsx — shell, nav, routing; data comes from the backend via Store (api.js)

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{"theme":"market","dark":false,"density":"spacious","layout":"grid","range":"month","showAI":true}/*EDITMODE-END*/;

const App = () => {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [route, setRoute] = React.useState({ name:'loading' });
  const [, setVersion] = React.useState(0);
  const [loadError, setLoadError] = React.useState('');

  const [locked, setLocked] = React.useState(false);

  const start = React.useCallback(() => {
    setLoadError('');
    return Store.load()
      .then(d => {
        setLocked(false);
        setRoute(r => r.name === 'loading' ? { name: d.empty ? 'onboarding' : 'dashboard' } : r);
        if (Store.missingCount() > 0) Store.categorizeMissing().then(() => Store.reload()).catch(() => {});
      })
      .catch(e => { if (e.status !== 401) setLoadError(e.message || 'Could not reach the khaata server.'); });
  }, []);

  React.useEffect(() => {
    const off = Store.subscribe(() => setVersion(v => v + 1));
    const onLocked = () => setLocked(true);
    window.addEventListener('khaata:locked', onLocked);
    API.get('/api/health')
      .then(h => {
        Store.setAiStatus(h.ai);
        if (h.password_required && !API.hasKey()) setLocked(true);
        else start();
      })
      .catch(() => setLoadError('Could not reach the khaata server.'));
    return () => { off(); window.removeEventListener('khaata:locked', onLocked); };
  }, []);

  const go = (next) => { setRoute(typeof next==='string'?{name:next}:next); window.scrollTo({top:0,behavior:'instant'}); };
  const userName = window.USER_NAME || '';

  React.useEffect(() => {
    const h = document.documentElement;
    h.classList.toggle('dark', !!t.dark);
    ['market','monsoon','festival'].forEach(n => h.classList.toggle('theme-' + n, (t.theme || 'market') === n));
  }, [t.dark, t.theme]);

  const rootClass = ['app-root', t.dark?'dark':'', `theme-${t.theme||'market'}`, `density-${t.density||'spacious'}`].join(' ');

  if (loadError) return (
    <div className={rootClass} style={{ minHeight:'100vh', display:'grid', placeItems:'center', padding:24 }}>
      <div className="card" style={{ maxWidth:440 }}>
        <h2 className="font-display" style={{ fontSize:22, marginBottom:8 }}>Can't reach the khaata server</h2>
        <p style={{ color:'var(--ink-3)', fontSize:14 }}>{loadError}</p>
        <p style={{ color:'var(--ink-3)', fontSize:13, marginTop:8 }}>Check your connection and reload this page.</p>
      </div>
    </div>
  );

  if (locked) return <PasswordGate className={rootClass} onUnlock={start}/>;

  if (route.name==='loading') return (
    <div className={rootClass} style={{ minHeight:'100vh', display:'grid', placeItems:'center' }}>
      <div style={{ fontFamily:'Caveat', fontSize:24, color:'var(--ink-3)' }}>loading khaata…</div>
    </div>
  );

  async function clearAll() {
    if (!confirm('Delete all statements, transactions and settings saved in this browser? Export a backup first if you want to keep them.')) return;
    await Store.clearAll();
    go({ name:'onboarding' });
  }

  return (
    <div className={rootClass}>
      {route.name!=='onboarding' && <TopBar route={route} setRoute={go} userName={userName}/>}

      {route.name==='onboarding' && <Onboarding hasData={Store.hasData()} onDone={() => go({name:'dashboard'})}/>}
      {route.name==='dashboard' && <Dashboard tweaks={t} setRoute={go} userName={userName}/>}
      {route.name==='category' && <CategoryDetail id={route.id} setRoute={go} tweaks={t}/>}
      {route.name==='merchants' && <MerchantsScreen setRoute={go}/>}
      {route.name==='transactions' && <TransactionsScreen setRoute={go} initialCategory={route.category}/>}
      {route.name==='people' && <PeopleScreen setRoute={go}/>}

      {route.name!=='onboarding' && <MobileBottomNav route={route} setRoute={go}/>}

      <TweaksPanel title="Settings">
        <TweakSection label="Layout"/>
        <TweakRadio label="Dashboard" value={t.layout} options={[{value:'grid',label:'Grid'},{value:'story',label:'Story'},{value:'rails',label:'Rails'}]} onChange={v=>setTweak('layout',v)}/>
        <TweakRadio label="Density" value={t.density} options={[{value:'spacious',label:'Spacious'},{value:'compact',label:'Compact'}]} onChange={v=>setTweak('density',v)}/>
        <TweakSection label="Theme"/>
        <TweakRadio label="Palette" value={t.theme} options={[{value:'market',label:'Market'},{value:'monsoon',label:'Monsoon'},{value:'festival',label:'Festival'}]} onChange={v=>setTweak('theme',v)}/>
        <TweakToggle label="Dark mode" value={!!t.dark} onChange={v=>setTweak('dark',v)}/>
        <TweakSection label="Content"/>
        <TweakToggle label="Show insights" value={!!t.showAI} onChange={v=>setTweak('showAI',v)}/>
        <TweakSection label="Your name"/>
        <NameInput/>
        <TweakSection label="Monthly income"/>
        <IncomeInput/>
        <TweakSection label="Data"/>
        <TweakButton label="Upload statements" onClick={()=>go({name:'onboarding'})}/>
        <TweakButton label="Export backup" onClick={()=>Store.exportBackup()}/>
        <BackupImport onDone={()=>go({name: Store.hasData() ? 'dashboard' : 'onboarding'})}/>
        <TweakButton label="Delete all data" onClick={clearAll}/>
        <div style={{ fontSize:11.5, color:'var(--ink-3)', padding:'6px 0 2px', lineHeight:1.45 }}>
          Your data is saved only in this browser. Export a backup now and then — clearing browser data deletes it.
        </div>
      </TweaksPanel>
    </div>
  );
};

const BackupImport = ({ onDone }) => {
  const ref = React.useRef(null);
  async function pick(e) {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    try {
      const r = await Store.importBackup(f);
      alert(`Backup imported: ${r.added} new transactions (${r.total} in total).`);
      if (Store.missingCount() > 0) Store.categorizeMissing().then(() => Store.reload()).catch(() => {});
      onDone && onDone();
    } catch (err) { alert(err.message || 'Could not read that backup file.'); }
  }
  return (
    <>
      <TweakButton label="Import backup" onClick={()=>ref.current?.click()}/>
      <input ref={ref} type="file" accept="application/json,.json" style={{ display:'none' }} onChange={pick}/>
    </>
  );
};

const PasswordGate = ({ className, onUnlock }) => {
  const [val, setVal] = React.useState('');
  const [err, setErr] = React.useState(API.hasKey() ? 'That password did not work.' : '');
  const [busy, setBusy] = React.useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!val.trim()) return;
    setBusy(true); setErr('');
    API.setKey(val.trim());
    try { await API.post('/api/dashboard', { transactions: [] }); await onUnlock(); }
    catch (x) { setErr(x.status === 401 ? 'That password did not work.' : (x.message || 'Something went wrong.')); }
    setBusy(false);
  }
  return (
    <div className={className} style={{ minHeight:'100vh', display:'grid', placeItems:'center', padding:24 }}>
      <form className="card" onSubmit={submit} style={{ width:'100%', maxWidth:400 }}>
        <h2 className="font-display" style={{ fontSize:26, marginBottom:6 }}>khaata</h2>
        <p style={{ color:'var(--ink-3)', fontSize:14, marginBottom:14 }}>Enter the access password you were given.</p>
        <input type="password" autoFocus value={val} onChange={e=>setVal(e.target.value)} placeholder="Access password"
          style={{ width:'100%', font:'inherit', fontSize:15, padding:'10px 12px', border:'1.25px solid var(--ink)', borderRadius:'var(--r-md)', background:'var(--paper)', color:'var(--ink)', outline:'none', boxSizing:'border-box' }}/>
        {err && <div style={{ color:'var(--c1)', fontSize:13, marginTop:8 }}>{err}</div>}
        <button className="btn btn-primary" type="submit" disabled={busy} style={{ marginTop:14, width:'100%', justifyContent:'center' }}>{busy ? 'Checking…' : 'Open khaata'}</button>
        <p style={{ color:'var(--ink-3)', fontSize:12, marginTop:12 }}>Your statements stay in this browser; the server keeps nothing.</p>
      </form>
    </div>
  );
};

const IncomeInput = () => {
  const [val, setVal] = React.useState(window.INCOME_MONTHLY ? String(window.INCOME_MONTHLY) : '');
  const [saved, setSaved] = React.useState(false);
  async function save() {
    const n = Math.max(0, parseInt(String(val).replace(/,/g,'')) || 0);
    await Store.setSettings({ income: n });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }
  return (
    <div style={{ padding:'8px 0' }}>
      <div style={{ fontSize:12, color:'var(--ink-3)', marginBottom:6 }}>
        GPay statements don't show your salary. Enter it to see how much is left each month.
      </div>
      <div className="row gap-2">
        <input type="number" min="0" value={val} onChange={e=>setVal(e.target.value)}
          placeholder="e.g. 85000"
          onKeyDown={e=>e.key==='Enter'&&save()}
          style={{ flex:1, font:'inherit', fontSize:13, padding:'7px 10px', border:'1.25px solid var(--ink)', borderRadius:'var(--r-md)', background:'var(--paper)', color:'var(--ink)', outline:'none' }}/>
        <button className="btn btn-sm" onClick={save} style={{ background: saved?'var(--c2)':'transparent', color: saved?'var(--paper)':'var(--ink)' }}>
          {saved ? '✓ Saved' : 'Set'}
        </button>
      </div>
    </div>
  );
};

const NameInput = () => {
  const [val, setVal] = React.useState(window.USER_NAME || '');
  const [saved, setSaved] = React.useState(false);
  async function save() {
    await Store.setSettings({ name: val.trim() });
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  }
  return (
    <div className="row gap-2" style={{ padding:'8px 0' }}>
      <input type="text" value={val} onChange={e=>setVal(e.target.value)} placeholder="Your first name" onKeyDown={e=>e.key==='Enter'&&save()}
        style={{ flex:1, font:'inherit', fontSize:13, padding:'7px 10px', border:'1.25px solid var(--ink)', borderRadius:'var(--r-md)', background:'var(--paper)', color:'var(--ink)', outline:'none' }}/>
      <button className="btn btn-sm" onClick={save} style={{ background: saved?'var(--c2)':'transparent', color: saved?'var(--paper)':'var(--ink)' }}>{saved ? '✓ Saved' : 'Set'}</button>
    </div>
  );
};

const MonthPicker = () => {
  const months = window.MONTHS || [];
  const cur = window.MONTH?.key;
  if (!months.length) return null;
  const idx = months.findIndex(m => m.key === cur);
  const step = (d) => { const m = months[idx + d]; if (m) Store.load(m.key); };
  const btn = { border:0, background:'transparent', cursor:'pointer', padding:'4px 8px', fontWeight:700, color:'var(--ink-2)' };
  return (
    <div className="month-picker" style={{ display:'inline-flex', alignItems:'center', gap:2, padding:2, borderRadius:999, border:'1px solid var(--line-soft)', background:'var(--paper)' }}>
      <button aria-label="Previous month" style={{ ...btn, opacity: idx>0?1:.3 }} disabled={idx<=0} onClick={()=>step(-1)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5 L8 12 L15 19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
      <select aria-label="Month" value={cur||''} onChange={e=>Store.load(e.target.value)}
        style={{ border:0, background:'transparent', font:'inherit', fontWeight:600, fontSize:13, color:'var(--ink)', cursor:'pointer', outline:'none' }}>
        {months.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
      </select>
      <button aria-label="Next month" style={{ ...btn, opacity: idx<months.length-1?1:.3 }} disabled={idx>=months.length-1} onClick={()=>step(1)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5 L16 12 L9 19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
    </div>
  );
};

const IconUpload = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 15 V4 M7 9 L12 4 L17 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 15 V19 a1 1 0 0 0 1 1 H19 a1 1 0 0 0 1 -1 V15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
);
const IconGear = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/><path d="M12 2.5 v3 M12 18.5 v3 M2.5 12 h3 M18.5 12 h3 M5.3 5.3 l2.1 2.1 M16.6 16.6 l2.1 2.1 M5.3 18.7 l2.1 -2.1 M16.6 7.4 l2.1 -2.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
);

const TopBar = ({ route, setRoute, userName }) => {
  const items = [{id:'dashboard',label:'Dashboard'},{id:'people',label:'People'},{id:'merchants',label:'Merchants'},{id:'transactions',label:'Transactions'}];
  const initial = (userName||'').trim().charAt(0).toUpperCase();
  const m = window.MONTH;
  return (
    <header className="topbar">
      <div className="brand"><Ill.Logo size={28}/>khaata<span className="dot-i">.</span>
        <span className="font-hand hide-mob" style={{ fontSize:18, color:'var(--ink-3)', marginLeft:4 }}>your money diary</span>
      </div>
      <div className="nav-tabs hide-mob">
        {items.map(it => (
          <button key={it.id} className={`nav-tab ${route.name===it.id||(route.name==='category'&&it.id==='dashboard')?'active':''}`} onClick={()=>setRoute({name:it.id})}>{it.label}</button>
        ))}
      </div>
      <div className="row gap-3">
        <button className="btn btn-sm tb-btn" onClick={()=>setRoute({name:'onboarding'})} title="Upload GPay statement PDFs" aria-label="Upload statements"><IconUpload/><span className="tb-label">Upload</span></button>
        <button className="btn btn-sm btn-ghost tb-btn" onClick={()=>window.dispatchEvent(new Event('khaata:settings'))} title="Name, income, theme, delete data" aria-label="Settings"><IconGear/><span className="tb-label">Settings</span></button>
        <MonthPicker/>
        {m?.partial && <div className="hide-mob" style={{ fontSize:11, color:'var(--ink-4)' }}>partial: {m.first_covered_day}–{m.last_covered_day}</div>}
        {initial && <div className="hide-mob" title={userName} style={{ width:32, height:32, borderRadius:999, background:'var(--c3)', color:'var(--paper)', display:'grid', placeItems:'center', fontWeight:700, border:'1.5px solid var(--ink)' }}>{initial}</div>}
      </div>
    </header>
  );
};

const MobileBottomNav = ({ route, setRoute }) => {
  const isActive = (id) => { if (id==='dashboard') return route.name==='dashboard'||route.name==='category'; return route.name===id; };
  const icons = {
    dashboard: (a) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M3 12 L12 4 L21 12" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" strokeLinejoin="round" fill="none"/><path d="M5 11 V20 H19 V11" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" strokeLinejoin="round" fill="none"/></svg>,
    people: (a) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="9" cy="7" r="4" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" fill="none"/><path d="M3 21 C3 17.686 5.686 15 9 15 C12.314 15 15 17.686 15 21" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" fill="none" strokeLinecap="round"/><path d="M16 11 C18.209 11 20 12.791 20 15" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" fill="none" strokeLinecap="round"/></svg>,
    transactions: (a) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M4 7 H17 L14 4 M20 17 H7 L10 20" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>,
    merchants: (a) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><rect x="4" y="7" width="16" height="13" rx="2" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" fill="none"/><path d="M8 7 V5 a4 4 0 0 1 8 0 V7" stroke={a?'var(--paper)':'var(--ink-3)'} strokeWidth="1.8" fill="none"/></svg>,
  };
  const items = [{id:'dashboard',label:'Home'},{id:'people',label:'People'},{id:'transactions',label:'Activity'},{id:'merchants',label:'Merchants'}];
  return (
    <nav className="mobnav" aria-label="Primary">
      <div style={{ display:'grid', gridTemplateColumns:`repeat(${items.length}, 1fr)`, gap:4 }}>
        {items.map(it => { const active=isActive(it.id); return (
          <button key={it.id} className={`mobnav-item ${active?'active':''}`} onClick={()=>setRoute({name:it.id})}>
            {icons[it.id]?.(active)}
            <span>{it.label}</span>
          </button>
        ); })}
      </div>
    </nav>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App/>);
