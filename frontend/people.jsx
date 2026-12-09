// people.jsx — money between you and individuals, across ALL uploaded statements.
// A statement can't tell a loan from a gift or a split bill, so we only state facts:
//   net = sent − received.  net > 0 → "You sent ₹X more"; net < 0 → "They sent ₹X more"; 0 → "Even".

const netLabel = (net, first) => {
  const r = Math.round(net);
  if (r === 0) return { text:'Even', color:'var(--ink-3)' };
  return r > 0
    ? { text:`You sent ${fmtINR(r)} more`, color:'var(--c5)' }
    : { text:`${first || 'They'} sent ${fmtINR(-r)} more`, color:'var(--c2)' };
};
const firstName = (name) => {
  const w = (name || '').trim().split(/\s+/)[0] || '';
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
};

// Recompute each person's totals from their own transactions for one month ('YYYY-MM'); 'all' = unchanged.
const ledgerForPeriod = (ledger, period) => {
  if (period === 'all') return ledger;
  const out = [];
  for (const p of ledger) {
    const txns = p.txns.filter(t => t.date.startsWith(period));
    if (!txns.length) continue;
    const sent = txns.filter(t => t.kind !== 'credit').reduce((a, t) => a + t.amount, 0);
    const received = txns.filter(t => t.kind === 'credit').reduce((a, t) => a + t.amount, 0);
    out.push({ ...p, txns, sent, received, net: Math.round((sent - received) * 100) / 100, count: txns.length,
               last_date: txns.map(t => t.date).sort().pop() });
  }
  return out;
};

const PeopleScreen = ({ setRoute }) => {
  const [search, setSearch] = React.useState('');
  const [sort, setSort] = React.useState('net');      // net | received | sent | recent | name
  const [filter, setFilter] = React.useState('all');  // all | you_more | they_more | even
  const [pickedName, setPickedName] = React.useState(null);
  const [showAll, setShowAll] = React.useState(false);
  const [period, setPeriod] = React.useState('all');   // 'all' or 'YYYY-MM'
  const SHORT = 15;
  // keep in step with the month picker in the top bar once a single month is chosen
  const topMonth = window.MONTH?.key;
  React.useEffect(() => { setPeriod(p => (p === 'all' ? p : topMonth || p)); }, [topMonth]);
  const pickPeriod = (k) => { setPeriod(k); setShowAll(false); if (k !== 'all' && k !== topMonth) Store.load(k); };

  const people = ledgerForPeriod(window.PEOPLE_LEDGER || [], period);
  const periodLabel = period === 'all' ? 'all uploaded statements' : (MONTHS.find(m => m.key === period)?.label || period);
  const picked = pickedName && people.find(p => p.name === pickedName);
  React.useEffect(() => { window.scrollTo({ top:0, behavior:'instant' }); }, [pickedName]);
  if (picked) return <PersonDetail person={picked} periodLabel={periodLabel} onBack={() => setPickedName(null)}/>;

  const r = (n) => Math.round(n);
  const filtered = people
    .filter(p => {
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (filter === 'you_more') return r(p.net) > 0;
      if (filter === 'they_more') return r(p.net) < 0;
      if (filter === 'even') return r(p.net) === 0;
      return true;
    })
    .sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'received') return b.received - a.received;
      if (sort === 'sent') return b.sent - a.sent;
      if (sort === 'recent') return (b.last_date || '').localeCompare(a.last_date || '');
      return Math.abs(b.net) - Math.abs(a.net);
    });

  const totalReceived = people.reduce((s, p) => s + p.received, 0);
  const totalSent = people.reduce((s, p) => s + p.sent, 0);
  const youMore = people.filter(p => r(p.net) > 0);
  const theyMore = people.filter(p => r(p.net) < 0);
  const range = period !== 'all' ? periodLabel : MONTHS.length ? (MONTHS.length > 1 ? `${MONTHS[0].label} – ${MONTHS[MONTHS.length-1].label}` : MONTHS[0].label) : '';
  const periodBtn = (k, label) => (
    <button key={k} onClick={() => pickPeriod(k)} aria-pressed={period === k} style={{ padding:'6px 14px', borderRadius:999, border:0, cursor:'pointer', font:'inherit', fontSize:13, fontWeight:600, background: period === k ? 'var(--ink)' : 'transparent', color: period === k ? 'var(--paper)' : 'var(--ink-2)' }}>{label}</button>
  );

  const chip = (id, label, color) => (
    <button key={id} onClick={() => setFilter(id)} className="chip" style={{ cursor:'pointer', background: filter===id ? 'var(--ink)' : 'transparent', color: filter===id ? 'var(--paper)' : 'var(--ink)', border: `1.25px solid ${filter===id ? 'var(--ink)' : 'var(--line-soft)'}` }}>
      {color && <span className="dot" style={{ background:color }}/>}{label}
    </button>
  );

  return (
    <div className="screen" data-screen-label="50 People">
      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row between" style={{ flexWrap:'wrap', gap:10, marginBottom:10 }}>
          <div className="label">People · {range}</div>
          <div role="group" aria-label="Period" style={{ display:'inline-flex', flexWrap:'wrap', gap:2, padding:3, borderRadius:999, border:'1px solid var(--line-soft)', background:'var(--paper-2)' }}>
            {periodBtn('all', 'All months')}
            {MONTHS.map(m => periodBtn(m.key, m.label.split(' ')[0]))}
          </div>
        </div>
        <h1 className="font-display" style={{ fontSize:'var(--fs-h1)' }}>
          {people.length} <span style={{ color:'var(--ink-3)', fontWeight:500 }}>people you sent money to or got money from</span>
        </h1>
        <p style={{ color:'var(--ink-3)', fontSize:13.5, marginTop:6, maxWidth:640 }}>
          {period === 'all' ? 'This covers all your uploaded statements.' : `Only transactions in ${periodLabel}.`} It isn't counted as spending.
          A statement can't tell a loan from a gift or a split bill, so khaata only shows who sent more.
        </p>
        <div className="row gap-3 wrap" style={{ marginTop:14 }}>
          {chip('all', `All · ${people.length}`)}
          {chip('you_more', `You sent more · ${youMore.length}`, 'var(--c5)')}
          {chip('they_more', `They sent more · ${theyMore.length}`, 'var(--c2)')}
          {chip('even', `Even · ${people.length - youMore.length - theyMore.length}`)}
        </div>
      </section>

      <div className="kpi" style={{ marginBottom:'var(--gap-grid)' }}>
        <KpiCard label="You sent to people" value={fmtINRCompact(totalSent)} title={fmtINR(totalSent)} sub={`to ${people.filter(p => p.sent > 0).length} people`}/>
        <KpiCard label="People sent you" value={fmtINRCompact(totalReceived)} title={fmtINR(totalReceived)} sub={`from ${people.filter(p => p.received > 0).length} people`}/>
        <KpiCard label="Overall" value={fmtINRCompact(Math.abs(totalSent - totalReceived))} title={fmtINR(totalSent - totalReceived)}
          sub={r(totalSent - totalReceived) === 0 ? 'even' : totalSent > totalReceived ? 'more went out than came in' : 'more came in than went out'}/>
        <KpiCard label="Biggest gap" value={people[0] ? fmtINRCompact(Math.abs(people.reduce((a, p) => Math.abs(p.net) > Math.abs(a.net) ? p : a).net)) : '—'}
          sub={people[0] ? people.reduce((a, p) => Math.abs(p.net) > Math.abs(a.net) ? p : a).name : ''}/>
      </div>

      <div className="card paper-noise fade-up fade-up-2">
        <div className="row between" style={{ gap:12, flexWrap:'wrap', marginBottom:16 }}>
          <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name…"
            style={{ font:'inherit', fontSize:14, padding:'9px 14px', border:'1.5px solid var(--ink)', borderRadius:'var(--r-pill)', background:'var(--paper)', color:'var(--ink)', outline:'none', flex:1, minWidth:180 }}/>
          <div className="row gap-2" style={{ flexWrap:'wrap' }}>
            <span style={{ fontSize:12, color:'var(--ink-3)' }}>Sort:</span>
            {[['net','Biggest gap'],['sent','Sent'],['received','Received'],['recent','Recent'],['name','Name']].map(([v,l]) => (
              <button key={v} onClick={()=>setSort(v)} style={{ fontSize:12, padding:'5px 10px', borderRadius:'var(--r-pill)', border:'1.25px solid var(--ink)', background:sort===v?'var(--ink)':'transparent', color:sort===v?'var(--paper)':'var(--ink-3)', cursor:'pointer' }}>{l}</button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign:'center', padding:'40px 0', color:'var(--ink-3)' }}>
            {people.length ? 'No people match.' : `No money moved between you and people in ${period === 'all' ? 'your statements' : periodLabel}.`}
          </div>
        ) : (
          <div className="col">
            <div className="people-row" style={{ display:'grid', gridTemplateColumns:'1fr 100px 100px 170px 20px', gap:12, padding:'6px 10px', borderBottom:'1.5px solid var(--ink)' }}>
              {['Person','You sent','They sent','Difference',''].map((h,i) => (
                <div key={i} className="label" style={{ fontSize:10.5, textAlign: i>0?'right':'left' }}>{h}</div>
              ))}
            </div>
            {(showAll || search ? filtered : filtered.slice(0, SHORT)).map((p, i) => {
              const nl = netLabel(p.net, firstName(p.name));
              return (
                <button key={p.name} onClick={()=>setPickedName(p.name)} className="people-row"
                  style={{ display:'grid', gridTemplateColumns:'1fr 100px 100px 170px 20px', gap:12, padding:'11px 10px', borderBottom:'1px dashed var(--line-soft)', cursor:'pointer', borderRadius:'var(--r-sm)', background:'transparent', border:0, borderBottomStyle:'dashed', textAlign:'left', font:'inherit', color:'inherit', width:'100%' }}
                  onMouseEnter={e=>e.currentTarget.style.background='var(--paper-2)'}
                  onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                  <div className="row gap-3" style={{ minWidth:0 }}>
                    <div style={{ width:34, height:34, borderRadius:999, background:nl.color, color:'var(--paper)', display:'grid', placeItems:'center', fontFamily:'Bricolage Grotesque', fontWeight:700, fontSize:14, flex:'none', border:'1.25px solid var(--ink)' }}>
                      {p.name[0]?.toUpperCase()}
                    </div>
                    <div style={{ minWidth:0 }}>
                      <div style={{ fontWeight:600, fontSize:14, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{p.name}</div>
                      <div style={{ fontSize:11, color:'var(--ink-3)' }}>{p.count} transaction{p.count!==1?'s':''} · last {isoToShort(p.last_date, true)}</div>
                    </div>
                  </div>
                  <div className="num tar" style={{ fontWeight:600, fontSize:14, alignSelf:'center' }}>{p.sent ? fmtINR(p.sent) : '—'}</div>
                  <div className="num tar" style={{ fontWeight:600, fontSize:14, alignSelf:'center', color:'var(--c2)' }}>{p.received ? fmtINR(p.received) : '—'}</div>
                  <div className="tar" style={{ alignSelf:'center', fontSize:12.5, fontWeight:700, color:nl.color }}>{nl.text}</div>
                  <div style={{ alignSelf:'center', color:'var(--ink-3)', fontSize:16 }}>›</div>
                </button>
              );
            })}
            {!showAll && !search && filtered.length > SHORT && (
              <button className="btn btn-sm" style={{ alignSelf:'center', marginTop:14 }} onClick={() => setShowAll(true)}>
                Show all {filtered.length} people
              </button>
            )}
          </div>
        )}
      </div>
      <style>{`@media (max-width: 640px) { .people-row { grid-template-columns: 1fr 120px !important; } .people-row > :nth-child(2), .people-row > :nth-child(3), .people-row > :nth-child(5) { display:none; } }`}</style>
    </div>
  );
};

// ---------- Person detail ----------

const PersonDetail = ({ person: p, periodLabel = 'all uploaded statements', onBack }) => {
  const first = firstName(p.name);
  const nl = netLabel(p.net, first);
  const txns = [...p.txns].sort((a,b) => (b.date + b.time).localeCompare(a.date + a.time));

  return (
    <div className="screen" data-screen-label="51 Person detail">
      <div className="row gap-3" style={{ marginBottom:14 }}>
        <button className="btn btn-sm btn-ghost" onClick={onBack}>← People</button>
      </div>

      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row gap-4" style={{ alignItems:'flex-start', flexWrap:'wrap' }}>
          <div style={{ width:72, height:72, borderRadius:999, background:nl.color, color:'var(--paper)', display:'grid', placeItems:'center', fontFamily:'Bricolage Grotesque', fontWeight:800, fontSize:28, border:'1.5px solid var(--ink)' }}>
            {p.name[0]?.toUpperCase()}
          </div>
          <div style={{ flex:1, minWidth:200 }}>
            <div className="label" style={{ marginBottom:4 }}>{p.count} transaction{p.count===1?'':'s'} · {periodLabel}</div>
            <h1 className="font-display" style={{ fontSize:'var(--fs-h2)', marginBottom:8 }}>{p.name}</h1>
            <div className="row gap-3 wrap">
              {p.sent > 0 && <span className="chip chip-soft">You sent {fmtINR(p.sent)}</span>}
              {p.received > 0 && <span className="chip" style={{ background:'color-mix(in oklab, var(--c2) 20%, var(--paper))', color:'var(--ink)' }}>{first || 'They'} sent you {fmtINR(p.received)}</span>}
            </div>
            <div className="row gap-2" style={{ marginTop:12, fontSize:12, color:'var(--ink-3)', alignItems:'center', flexWrap:'wrap' }}>
              Not a person? Move it to spending:
              <CategorySelect merchant={p.name} value="transfer" onSaved={c => { if (c !== 'transfer') onBack(); }}/>
            </div>
          </div>
          <div style={{ textAlign:'center', background:`color-mix(in oklab, ${nl.color} 15%, var(--paper))`, border:'1.5px solid var(--ink)', borderRadius:'var(--r-lg)', padding:'16px 24px' }}>
            <div className="label" style={{ marginBottom:4 }}>Difference</div>
            <div className="num font-display" style={{ fontSize:'var(--fs-num-md)', color:nl.color, lineHeight:1 }}>{fmtINR(Math.abs(p.net))}</div>
            <div className="font-hand" style={{ fontSize:16, color:nl.color, marginTop:4 }}>{nl.text}</div>
          </div>
        </div>
      </section>

      <section className="card paper-noise fade-up fade-up-2">
        <div className="label" style={{ marginBottom:14 }}>{periodLabel === 'all uploaded statements' ? 'Every transaction' : `Transactions in ${periodLabel}`} with {first || p.name}</div>
        <div className="col">
          {txns.map(t => {
            const isIn = t.kind === 'credit';
            return (
              <div key={t.upi_id || t.date + t.time + t.amount} className="row gap-3" style={{ padding:'10px 0', borderBottom:'1px dashed var(--line-soft)', alignItems:'center' }}>
                <div style={{ width:36, height:36, borderRadius:999, background: isIn?'color-mix(in oklab, var(--c2) 20%, var(--paper))':'color-mix(in oklab, var(--c5) 15%, var(--paper))', border:'1.25px solid var(--ink)', display:'grid', placeItems:'center', fontSize:16, flex:'none' }}>
                  {isIn ? '↓' : '↑'}
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div className="row between">
                    <div style={{ fontWeight:600 }}>{isIn ? `${first || 'They'} sent you` : `You sent ${first || 'them'}`}</div>
                    <div className="num" style={{ fontWeight:700, color: isIn?'var(--c2)':'var(--ink)' }}>{isIn?'+':'−'}{fmtINR(t.amount)}</div>
                  </div>
                  <div className="row between" style={{ marginTop:3 }}>
                    <div style={{ fontSize:12, color:'var(--ink-3)' }}>{t.account}</div>
                    <div style={{ fontSize:12, color:'var(--ink-3)' }}>{isoToShort(t.date, true)} · {t.time}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop:16, paddingTop:14, borderTop:'1.5px solid var(--ink)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div style={{ fontWeight:600 }}>Sent − received</div>
          <span className="num font-display" style={{ fontSize:22, color:nl.color, fontWeight:700 }}>{nl.text}</span>
        </div>
      </section>
    </div>
  );
};

window.PeopleScreen = PeopleScreen;
