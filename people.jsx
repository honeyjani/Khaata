// people.jsx — person-to-person ledger screen

const PeopleScreen = ({ setRoute }) => {
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('balance'); // balance | received | sent | name
  const [filter, setFilter] = React.useState('all'); // all | owe_me | i_owe | settled
  const [picked, setPicked] = React.useState(null);

  const people = (window.PEOPLE_LEDGER || []);

  const filtered = people
    .filter(p => {
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (filter === 'owe_me') return p.balance > 0;
      if (filter === 'i_owe') return p.balance < 0;
      if (filter === 'settled') return p.balance === 0;
      return true;
    })
    .sort((a,b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'received') return b.received - a.received;
      if (sort === 'sent') return b.sent - a.sent;
      return Math.abs(b.balance) - Math.abs(a.balance);
    });

  const totalReceived = people.reduce((s,p)=>s+p.received,0);
  const totalSent = people.reduce((s,p)=>s+p.sent,0);
  const oweMe = people.filter(p=>p.balance>0).reduce((s,p)=>s+p.balance,0);
  const iOwe = people.filter(p=>p.balance<0).reduce((s,p)=>s+Math.abs(p.balance),0);

  if (picked) {
    return <PersonDetail person={picked} onBack={() => setPicked(null)}/>;
  }

  return (
    <div className="screen" data-screen-label="50 People">
      {/* header */}
      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row between" style={{ flexWrap:'wrap', gap:14, marginBottom:16 }}>
          <div>
            <div className="label">People ledger</div>
            <h1 className="font-display" style={{ fontSize:'var(--fs-h1)' }}>
              {people.length} <span style={{ color:'var(--ink-3)', fontWeight:500 }}>people in your money circle</span>
            </h1>
            <div className="font-hand" style={{ fontSize:20, color:'var(--ink-3)', marginTop:4 }}>
              who owes who — at a glance
            </div>
          </div>
        </div>

        {/* summary chips */}
        <div className="row gap-3 wrap">
          <button onClick={()=>setFilter('all')} className={`chip ${filter==='all'?'':'chip-soft'}`} style={{ cursor:'pointer', background:filter==='all'?'var(--ink)':'transparent', color:filter==='all'?'var(--paper)':'var(--ink)' }}>
            All · {people.length}
          </button>
          <button onClick={()=>setFilter('owe_me')} className={`chip ${filter==='owe_me'?'':'chip-soft'}`} style={{ cursor:'pointer', background:filter==='owe_me'?'var(--c2)':'transparent', color:filter==='owe_me'?'var(--ink)':'var(--ink)', borderColor:filter==='owe_me'?'var(--c2)':'var(--line-soft)' }}>
            <span className="dot" style={{ background:'var(--c2)' }}/>
            Owe me · {fmtINRCompact(oweMe)}
          </button>
          <button onClick={()=>setFilter('i_owe')} className={`chip ${filter==='i_owe'?'':'chip-soft'}`} style={{ cursor:'pointer', background:filter==='i_owe'?'var(--c1)':'transparent', color:filter==='i_owe'?'var(--paper)':'var(--ink)', borderColor:filter==='i_owe'?'var(--c1)':'var(--line-soft)' }}>
            <span className="dot" style={{ background:'var(--c1)' }}/>
            I owe · {fmtINRCompact(iOwe)}
          </button>
          <button onClick={()=>setFilter('settled')} className={`chip ${filter==='settled'?'':'chip-soft'}`} style={{ cursor:'pointer' }}>
            ✓ Settled · {people.filter(p=>p.balance===0).length}
          </button>
        </div>
      </section>

      {/* KPI row */}
      <div className="kpi" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="kpi-card">
          <div className="label">Total received</div>
          <div className="num kpi-num" style={{ color:'var(--c2)' }}>{fmtINRCompact(totalReceived)}</div>
          <div className="kpi-sub">from {people.length} people</div>
        </div>
        <div className="kpi-card">
          <div className="label">Total sent</div>
          <div className="num kpi-num">{fmtINRCompact(totalSent)}</div>
          <div className="kpi-sub">to same people</div>
        </div>
        <div className="kpi-card" style={{ background:'color-mix(in oklab, var(--c2) 15%, var(--paper))' }}>
          <div className="label">Still owed to me</div>
          <div className="num kpi-num" style={{ color:'var(--c2)' }}>{fmtINRCompact(oweMe)}</div>
          <div className="kpi-sub">{people.filter(p=>p.balance>0).length} people</div>
        </div>
        <div className="kpi-card">
          <div className="label">I still owe</div>
          <div className="num kpi-num" style={{ color:'var(--c1)' }}>{fmtINRCompact(iOwe)}</div>
          <div className="kpi-sub">{people.filter(p=>p.balance<0).length} people</div>
        </div>
      </div>

      {/* search + sort */}
      <div className="card paper-noise fade-up fade-up-2">
        <div className="row between" style={{ gap:12, flexWrap:'wrap', marginBottom:16 }}>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name…"
            style={{ font:'inherit', fontSize:14, padding:'9px 14px', border:'1.5px solid var(--ink)', borderRadius:'var(--r-pill)', background:'var(--paper)', color:'var(--ink)', outline:'none', flex:1, minWidth:180 }}/>
          <div className="row gap-2">
            <span style={{ fontSize:12, color:'var(--ink-3)' }}>Sort:</span>
            {[['balance','Balance'],['received','Received'],['sent','Sent'],['name','Name']].map(([v,l]) => (
              <button key={v} onClick={()=>setSort(v)} style={{ fontSize:12, padding:'5px 10px', borderRadius:'var(--r-pill)', border:'1.25px solid var(--ink)', background:sort===v?'var(--ink)':'transparent', color:sort===v?'var(--paper)':'var(--ink-3)', cursor:'pointer' }}>{l}</button>
            ))}
          </div>
        </div>

        {/* ledger table */}
        {filtered.length === 0 ? (
          <div style={{ textAlign:'center', padding:'40px 0', color:'var(--ink-3)' }}>
            <div style={{ fontSize:32, marginBottom:8 }}>🤷</div>
            <div>No people match this filter.</div>
          </div>
        ) : (
          <div className="col">
            {/* header row */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 100px 100px 110px 36px', gap:12, padding:'6px 10px', borderBottom:'1.5px solid var(--ink)' }}>
              {['Person','Received','Sent','Balance',''].map((h,i) => (
                <div key={i} className="label" style={{ fontSize:10.5, textAlign: i>0?'right':'left' }}>{h}</div>
              ))}
            </div>

            {filtered.map((p, i) => {
              const bal = p.balance;
              const balColor = bal > 0 ? 'var(--c2)' : bal < 0 ? 'var(--c1)' : 'var(--ink-3)';
              const balLabel = bal > 0 ? 'owes me' : bal < 0 ? 'I owe' : 'settled ✓';
              return (
                <div key={p.name} onClick={()=>setPicked(p)} style={{ display:'grid', gridTemplateColumns:'1fr 100px 100px 110px 36px', gap:12, padding:'11px 10px', borderBottom: i<filtered.length-1?'1px dashed var(--line-soft)':'0', cursor:'pointer', borderRadius:'var(--r-sm)', transition:'background .12s' }}
                  onMouseEnter={e=>e.currentTarget.style.background='var(--paper-2)'}
                  onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                  {/* name */}
                  <div className="row gap-3" style={{ minWidth:0 }}>
                    <div style={{ width:34, height:34, borderRadius:999, background: bal>0?'var(--c2)':bal<0?'var(--c1)':'var(--ink-4)', color:'var(--paper)', display:'grid', placeItems:'center', fontFamily:'Bricolage Grotesque', fontWeight:700, fontSize:14, flex:'none', border:'1.25px solid var(--ink)' }}>
                      {p.name[0]?.toUpperCase()}
                    </div>
                    <div style={{ minWidth:0 }}>
                      <div style={{ fontWeight:600, fontSize:14, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{p.name}</div>
                      <div style={{ fontSize:11, color:'var(--ink-3)' }}>{p.txns.length} transaction{p.txns.length!==1?'s':''}</div>
                    </div>
                  </div>
                  {/* received */}
                  <div className="num tar" style={{ fontWeight:600, fontSize:14, color:'var(--c2)', alignSelf:'center' }}>{fmtINRCompact(p.received)}</div>
                  {/* sent */}
                  <div className="num tar" style={{ fontWeight:600, fontSize:14, alignSelf:'center' }}>{fmtINRCompact(p.sent)}</div>
                  {/* balance */}
                  <div className="tar" style={{ alignSelf:'center' }}>
                    <div className="num" style={{ fontWeight:700, fontSize:14, color:balColor }}>{bal===0?'—':(bal>0?'+':'')+fmtINRCompact(bal)}</div>
                    <div style={{ fontSize:10, color:balColor }}>{balLabel}</div>
                  </div>
                  {/* arrow */}
                  <div style={{ alignSelf:'center', color:'var(--ink-3)', fontSize:16 }}>›</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {people.length === 0 && (
        <div className="card" style={{ textAlign:'center', padding:40, marginTop:16 }}>
          <div style={{ fontSize:36, marginBottom:12 }}>👥</div>
          <h3 className="font-display">No person-to-person transfers found</h3>
          <p style={{ color:'var(--ink-3)', marginTop:8, maxWidth:360, margin:'8px auto 0' }}>
            khaata. looks for UPI transfers to/from people in your statement. These show up once you upload a GPay PDF with personal transfers.
          </p>
        </div>
      )}
    </div>
  );
};

// ---------- Person detail ----------

const PersonDetail = ({ person, onBack }) => {
  const p = person;
  const bal = p.balance;
  const balColor = bal>0?'var(--c2)':bal<0?'var(--c1)':'var(--ink-3)';

  // Sort txns by date desc
  const txns = [...p.txns].sort((a,b)=>b.date.localeCompare(a.date));

  return (
    <div className="screen" data-screen-label="51 Person detail">
      <div className="row gap-3" style={{ marginBottom:14 }}>
        <button className="btn btn-sm btn-ghost" onClick={onBack}>← People</button>
      </div>

      {/* hero */}
      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row gap-4" style={{ alignItems:'flex-start', flexWrap:'wrap' }}>
          <div style={{ width:72, height:72, borderRadius:999, background:balColor, color:'var(--paper)', display:'grid', placeItems:'center', fontFamily:'Bricolage Grotesque', fontWeight:800, fontSize:28, border:'1.5px solid var(--ink)' }}>
            {p.name[0]?.toUpperCase()}
          </div>
          <div style={{ flex:1, minWidth:200 }}>
            <div className="label" style={{ marginBottom:4 }}>{p.txns.length} transactions</div>
            <h1 className="font-display" style={{ fontSize:'var(--fs-h2)', marginBottom:8 }}>{p.name}</h1>
            <div className="row gap-3 wrap">
              <span className="chip" style={{ background:'color-mix(in oklab, var(--c2) 20%, var(--paper))', color:'var(--ink)' }}>
                Received {fmtINR(p.received)}
              </span>
              <span className="chip chip-soft">Sent {fmtINR(p.sent)}</span>
            </div>
          </div>
          {/* balance bubble */}
          <div style={{ textAlign:'center', background:`color-mix(in oklab, ${balColor} 15%, var(--paper))`, border:`1.5px solid var(--ink)`, borderRadius:'var(--r-lg)', padding:'16px 24px' }}>
            <div className="label" style={{ marginBottom:4 }}>
              {bal===0?'Settled':bal>0?'They owe you':'You owe them'}
            </div>
            <div className="num font-display" style={{ fontSize:'var(--fs-num-md)', color:balColor, lineHeight:1 }}>
              {bal===0?'₹0':`${fmtINR(Math.abs(bal))}`}
            </div>
            {bal!==0&&(
              <div className="font-hand" style={{ fontSize:16, color:balColor, marginTop:4 }}>
                {bal>0?'→ they should pay you':'→ you should pay them'}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* timeline */}
      <section className="card paper-noise fade-up fade-up-2">
        <div className="label" style={{ marginBottom:14 }}>Full timeline with {p.name.split(' ')[0]}</div>
        <div className="col">
          {txns.map((t, i) => {
            const isCredit = t.type==='credit';
            const dateStr = t.date ? new Date(t.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'2-digit'}) : '';
            return (
              <div key={i} className="row gap-3" style={{ padding:'10px 0', borderBottom: i<txns.length-1?'1px dashed var(--line-soft)':'0', alignItems:'center' }}>
                {/* direction indicator */}
                <div style={{ width:36, height:36, borderRadius:999, background: isCredit?'color-mix(in oklab, var(--c2) 20%, var(--paper))':'color-mix(in oklab, var(--c1) 15%, var(--paper))', border:'1.25px solid var(--ink)', display:'grid', placeItems:'center', fontSize:16, flex:'none' }}>
                  {isCredit?'↓':'↑'}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div className="row between">
                    <div style={{ fontWeight:600 }}>{isCredit?'Received from':'Sent to'} {p.name.split(' ')[0]}</div>
                    <div className="num" style={{ fontWeight:700, color: isCredit?'var(--c2)':'var(--ink)' }}>
                      {isCredit?'+':'-'}{fmtINR(t.amount)}
                    </div>
                  </div>
                  <div className="row between" style={{ marginTop:3 }}>
                    <div style={{ fontSize:12, color:'var(--ink-3)' }}>{t.note||t.via||''}</div>
                    <div style={{ fontSize:12, color:'var(--ink-3)' }}>{dateStr}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* running total */}
        <div style={{ marginTop:16, paddingTop:14, borderTop:'1.5px solid var(--ink)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div style={{ fontWeight:600 }}>Net balance</div>
          <div>
            <span className="num font-display" style={{ fontSize:22, color:balColor, fontWeight:700 }}>
              {bal===0?'₹0 — settled ✓':(bal>0?'+':'')+fmtINR(bal)}
            </span>
            {bal!==0&&<span style={{ fontSize:12, color:'var(--ink-3)', marginLeft:8 }}>{bal>0?'owed to you':'you owe'}</span>}
          </div>
        </div>
      </section>
    </div>
  );
};

window.PeopleScreen = PeopleScreen;
