// app.jsx — shell, nav, routing, store bootstrap

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{"theme":"market","dark":false,"density":"spacious","layout":"grid","range":"month","showAI":true}/*EDITMODE-END*/;

const App = () => {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [route, setRoute] = React.useState({ name:'loading' });
  const [userName, setUserName] = React.useState('');
  const [storeReady, setStoreReady] = React.useState(false);

  React.useEffect(() => {
    const saved = Storage.load();
    if (saved?.transactions?.length) {
      Store.populate({ transactions:saved.transactions, userName:saved.userName||'' });
      setUserName(saved.userName||'');
      setStoreReady(true);
      setRoute({ name:'dashboard' });
      AIInsights.generateInsights({ ...Store.get(), userName:saved.userName }).then(i=>Store.setInsights(i)).catch(()=>{});
    } else {
      setRoute({ name:'onboarding' });
    }
  }, []);

  const go = (next) => { setRoute(typeof next==='string'?{name:next}:next); window.scrollTo({top:0,behavior:'instant'}); };

  const rootClass = ['app-root', t.dark?'dark':'', `theme-${t.theme||'market'}`, `density-${t.density||'spacious'}`].join(' ');

  if (route.name==='loading') return (
    <div className={rootClass} style={{ minHeight:'100vh', display:'grid', placeItems:'center' }}>
      <div style={{ fontFamily:'Caveat', fontSize:24, color:'var(--ink-3)' }}>loading khaata…</div>
    </div>
  );

  return (
    <div className={rootClass}>
      {route.name!=='onboarding' && <TopBar route={route} setRoute={go} userName={userName}/>}

      {route.name==='onboarding' && <Onboarding onDone={(name, data) => { setUserName(name||''); if(data) setStoreReady(true); go({name:'dashboard'}); }}/>}
      {route.name==='dashboard' && <Dashboard tweaks={t} setRoute={go} userName={userName} storeReady={storeReady}/>}
      {route.name==='category' && <CategoryDetail id={route.id} setRoute={go} tweaks={t}/>}
      {route.name==='merchants' && <MerchantsScreen setRoute={go}/>}
      {route.name==='transactions' && <TransactionsScreen setRoute={go}/>}
      {route.name==='people' && <PeopleScreen setRoute={go}/>}

      {route.name!=='onboarding' && <MobileBottomNav route={route} setRoute={go}/>}

      <TweaksPanel>
        <TweakSection label="Layout"/>
        <TweakRadio label="Dashboard" value={t.layout} options={[{value:'grid',label:'Grid'},{value:'story',label:'Story'},{value:'rails',label:'Rails'}]} onChange={v=>setTweak('layout',v)}/>
        <TweakRadio label="Density" value={t.density} options={[{value:'spacious',label:'Spacious'},{value:'compact',label:'Compact'}]} onChange={v=>setTweak('density',v)}/>
        <TweakSection label="Theme"/>
        <TweakRadio label="Palette" value={t.theme} options={[{value:'market',label:'Market'},{value:'monsoon',label:'Monsoon'},{value:'festival',label:'Festival'}]} onChange={v=>setTweak('theme',v)}/>
        <TweakToggle label="Dark mode" value={!!t.dark} onChange={v=>setTweak('dark',v)}/>
        <TweakSection label="Content"/>
        <TweakRadio label="Time range" value={t.range} options={[{value:'week',label:'Week'},{value:'month',label:'Month'},{value:'ytd',label:'YTD'}]} onChange={v=>setTweak('range',v)}/>
        <TweakToggle label="Show AI insights" value={!!t.showAI} onChange={v=>setTweak('showAI',v)}/>
        <TweakSection label="Data"/>
        <TweakButton label="Re-upload statement" onClick={()=>go({name:'onboarding'})}/>
        <TweakButton label="Clear all data" onClick={()=>{ Storage.clear(); Store.clear(); setStoreReady(false); setUserName(''); go({name:'onboarding'}); }}/>
      </TweaksPanel>
    </div>
  );
};

const TopBar = ({ route, setRoute, userName }) => {
  const items = [{id:'dashboard',label:'Dashboard'},{id:'people',label:'People'},{id:'merchants',label:'Merchants'},{id:'transactions',label:'Transactions'}];
  const initial = (userName||'').trim().charAt(0).toUpperCase();
  const savedLabel = Storage.savedAtLabel();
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
        <div style={{ display:'inline-flex', gap:2, padding:2, borderRadius:999, border:'1px solid var(--line-soft)', background:'var(--paper)' }}>
          {[['week','W'],['month','M'],['ytd','YTD']].map(([id,lbl]) => (
            <button key={id} style={{ padding:'5px 11px', border:0, cursor:'pointer', background:'transparent', color:'var(--ink-3)', borderRadius:999, fontWeight:600, fontSize:12.5 }}>{lbl}</button>
          ))}
        </div>
        {savedLabel && <div className="hide-mob" style={{ fontSize:11, color:'var(--ink-4)' }}>{savedLabel}</div>}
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
