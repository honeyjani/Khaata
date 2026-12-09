// drilldowns.jsx — category detail, merchants (with category fixing), transactions

// Lets the user correct a payee's category. Applies to every transaction with that payee, in all months.
const CategorySelect = ({ merchant, value, onSaved }) => {
  const [busy, setBusy] = React.useState(false);
  async function change(e) {
    const category = e.target.value;
    setBusy(true);
    try {
      await API.put(`/api/merchants/${encodeURIComponent(merchant)}/category`, { category });
      await Store.reload();
      onSaved?.(category);
    } catch (err) { alert(err.message); }
    setBusy(false);
  }
  return (
    <select aria-label={`Category for ${merchant}`} value={value} onChange={change} disabled={busy}
      style={{ font:'inherit', fontSize:11.5, padding:'2px 4px', border:'1px solid var(--line-soft)', borderRadius:8, background:'var(--paper)', color:'var(--ink)', maxWidth:150 }}>
      {SPEND_CAT_IDS.map(id => <option key={id} value={id}>{catOf(id).name}</option>)}
      <option value="transfer">A person (not spending)</option>
    </select>
  );
};

const BackBar = ({ setRoute, crumb }) => (
  <div className="row gap-3" style={{ marginBottom:14 }}>
    <button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'dashboard'})}>← Dashboard</button>
    <div style={{ color:'var(--ink-3)', fontSize:13 }}>{crumb}</div>
  </div>
);

// ---------- Category detail ----------

const CategoryDetail = ({ id, setRoute }) => {
  const cat = catOf(id);
  const spend = SPEND_BY_CAT[cat.id] || 0;
  const prev = PREV_SPEND_BY_CAT[cat.id] || 0;
  const delta = spend - prev;
  const catMerchants = TOP_MERCHANTS.filter(m => m.cat === cat.id);
  const hist = MONTHLY_HISTORY.map(h => ({ m: h.m, label: h.label, spend: h.by_cat?.[cat.id] || 0, current: h.current, partial: h.partial }));
  const { rows, reload } = useTransactions({ month: MONTH.key, category: cat.id });

  return (
    <div className="screen" data-screen-label={`20 Category · ${cat.name}`}>
      <BackBar setRoute={setRoute} crumb={<>Categories › <b style={{ color:'var(--ink)' }}>{cat.name}</b> · {MONTH.label}</>}/>

      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row gap-4" style={{ alignItems:'flex-start', flexWrap:'wrap' }}>
          <div style={{ width:78, height:78, borderRadius:16, background:cat.color, border:'1.5px solid var(--ink)', display:'grid', placeItems:'center' }}>
            <Ill.CatIcon id={cat.id} size={42}/>
          </div>
          <div style={{ flex:1, minWidth:240 }}>
            <div className="label" style={{ marginBottom:6 }}>{cat.name} · {MONTH.label}</div>
            <h1 className="font-display num" style={{ fontSize:'var(--fs-h1)', lineHeight:1, marginBottom:8 }}>{fmtINR(spend)}</h1>
            <div className="row gap-3 wrap">
              {HAS_PREV && Math.round(delta) !== 0 && (
                <span className="chip" style={{ color: delta > 0 ? 'var(--c6)' : 'var(--c2)' }}>
                  {delta < 0 ? '↓' : '↑'} {fmtINR(Math.abs(delta))} {COMPARE_LABEL}
                </span>
              )}
              <span className="chip chip-soft">{TOTAL_SPEND > 0 ? Math.round((spend/TOTAL_SPEND)*100) : 0}% of spending</span>
              <span className="chip chip-soft">{catMerchants.length} payee{catMerchants.length===1?'':'s'}</span>
            </div>
          </div>
          {hist.length > 1 && <div style={{ width:220, height:80 }}><Sparkline data={hist.map(h => h.spend)} color={cat.color} width={220} height={80}/></div>}
        </div>
      </section>

      <div className="grid" style={{ gridTemplateColumns:'1fr 1fr', gap:'var(--gap-grid)' }}>
        <div className="card paper-noise fade-up fade-up-2">
          <SectionHeader kicker="Where it went" title="Payees" hint="change a category if it's wrong"/>
          <div className="col gap-2">
            {catMerchants.length === 0 && <div style={{ color:'var(--ink-3)' }}>Nothing in this category in {MONTH.label}.</div>}
            {catMerchants.map(m => (
              <div key={m.name} className="merch" style={{ padding:'8px 10px', borderRadius:12 }}>
                <div className="merch-logo" style={{ background:cat.color, color:'var(--paper)' }}>{m.name[0]}</div>
                <div style={{ minWidth:0 }}>
                  <div className="row between" style={{ gap:10 }}><b style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{m.name}</b> <span className="num" style={{ fontWeight:700 }}>{fmtINR(m.spend)}</span></div>
                  <div className="row" style={{ marginTop:6, gap:10 }}>
                    <div className="cat-bar-wrap" style={{ flex:1 }}><div className="cat-bar" style={{ width:((m.spend/(catMerchants[0].spend||1))*100)+'%', background:cat.color }}/></div>
                    <div style={{ fontSize:11.5, color:'var(--ink-3)' }}>{m.count}×</div>
                    <CategorySelect merchant={m.name} value={m.cat} onSaved={reload}/>
                  </div>
                </div>
                <div/>
              </div>
            ))}
          </div>
        </div>

        <div className="card paper-noise fade-up fade-up-3">
          <SectionHeader kicker={`${hist.length} month${hist.length===1?'':'s'}`} title={`${cat.name} over time`}/>
          <CatTrendBars data={hist} color={cat.color}/>
        </div>
      </div>

      <section className="card paper-noise fade-up fade-up-4" style={{ marginTop:'var(--gap-grid)' }}>
        <SectionHeader kicker="Transactions" title={`${cat.name} in ${MONTH.label}`}
          action={rows && <span className="chip chip-soft">{rows.length}</span>}/>
        <TxnList rows={rows}/>
      </section>
    </div>
  );
};

const CatTrendBars = ({ data, color }) => {
  const peak = Math.max(1, ...data.map(d => d.spend));
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap:14, height:200, paddingTop:10 }}>
      {data.map((d, i) => (
        <div key={i} title={`${d.label}: ${fmtINR(d.spend)}`} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
          <div className="num" style={{ fontSize:11, fontWeight:600, color: d.current ? 'var(--ink)' : 'var(--ink-3)' }}>{fmtINRCompact(d.spend)}</div>
          <div style={{
            width:'100%', maxWidth:36, height: d.spend > 0 ? Math.max(4, (d.spend/peak) * 160) : 2,
            background: d.current ? color : `color-mix(in oklab, ${color} 60%, var(--paper-2))`,
            border:'1.5px solid var(--ink)', borderRadius:'10px 10px 0 0', boxShadow: d.current ? 'var(--shadow-1)' : 'none'
          }}/>
          <div className="label" style={{ fontSize:10, color: d.current ? 'var(--ink)' : 'var(--ink-3)' }}>{d.m}{d.partial ? '*' : ''}</div>
        </div>
      ))}
    </div>
  );
};

// ---------- Merchants screen ----------

const MerchantsScreen = ({ setRoute }) => {
  const [q, setQ] = React.useState('');
  const total = TOTAL_SPEND || 1;
  const top3pct = Math.round((TOP_MERCHANTS.slice(0,3).reduce((a,b)=>a+b.spend,0)/total)*100);
  const peak = TOP_MERCHANTS[0]?.spend || 1;
  const shown = TOP_MERCHANTS.filter(m => !q || m.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="screen" data-screen-label="30 Merchants">
      <BackBar setRoute={setRoute} crumb={`Shops & services · ${MONTH.label}`}/>

      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row" style={{ flexWrap:'wrap', gap:20, alignItems:'flex-end' }}>
          <div style={{ flex:'1 1 300px' }}>
            <div className="label">{MONTH.label}</div>
            <h1 className="font-display" style={{ fontSize:'var(--fs-h1)' }}>
              {TOP_MERCHANTS.length} payees <span style={{ color:'var(--ink-3)', fontWeight:500 }}>got {fmtINR(TOTAL_SPEND)}</span>
            </h1>
            {TOP_MERCHANTS.length > 3 && <div className="font-hand" style={{ fontSize:22, color:'var(--ink-3)' }}>the top 3 took {top3pct}%</div>}
            <div style={{ fontSize:12.5, color:'var(--ink-3)', marginTop:6, maxWidth:460 }}>Money sent to people is on the People page, not here. If someone here is actually a person, or a shop is in the wrong category, change it below. The change applies to all months.</div>
          </div>
          <div style={{ flex:'1 1 260px', display:'flex', justifyContent:'center' }}><Podium top3={TOP_MERCHANTS.slice(0, 3)}/></div>
        </div>
      </section>

      <section className="card paper-noise fade-up fade-up-2">
        <SectionHeader kicker="Ranked" title="By spend"
          action={<input type="search" placeholder="Search payees" value={q} onChange={e=>setQ(e.target.value)}
            style={{ font:'inherit', fontSize:13, padding:'6px 10px', border:'1.25px solid var(--line-soft)', borderRadius:999, background:'var(--paper)', color:'var(--ink)', outline:'none', width:180 }}/>}/>
        <div className="col">
          {shown.map((m, i) => {
            const cat = catOf(m.cat);
            return (
              <div key={m.name} className="merch" style={{ gridTemplateColumns:'72px 1fr', padding:'12px 6px', borderBottom: i < shown.length - 1 ? '1px dashed var(--line-soft)':'0' }}>
                <div className="row gap-2">
                  <div className="font-display" style={{ fontSize:16, color:'var(--ink-3)', width:26, textAlign:'right', flex:'none' }}>{TOP_MERCHANTS.indexOf(m)+1}</div>
                  <div className="merch-logo" style={{ background:cat.color, color:'var(--paper)', flex:'none' }}>{m.name[0]}</div>
                </div>
                <div style={{ minWidth:0 }}>
                  <div className="row between" style={{ gap:10 }}><b style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{m.name}</b> <span className="num" style={{ fontWeight:700 }}>{fmtINR(m.spend)}</span></div>
                  <div className="row" style={{ marginTop:8, gap:10, flexWrap:'wrap' }}>
                    <div className="cat-bar-wrap" style={{ flex:1, minWidth:80 }}><div className="cat-bar" style={{ width:((m.spend/peak)*100)+'%', background:cat.color }}/></div>
                    <span style={{ fontSize:11.5, color:'var(--ink-3)' }}>{m.count} payment{m.count===1?'':'s'}</span>
                    <CategorySelect merchant={m.name} value={m.cat}/>
                  </div>
                </div>
              </div>
            );
          })}
          {!shown.length && <div style={{ color:'var(--ink-3)', fontSize:13 }}>No payees match.</div>}
        </div>
      </section>
    </div>
  );
};

const Podium = ({ top3 }) => {
  if (top3.length < 3) return null;
  const order = [top3[1], top3[0], top3[2]];
  const heights = [90, 120, 70];
  const ranks = [2, 1, 3];
  return (
    <div className="row" style={{ alignItems:'flex-end', gap:8, padding:'0 4px' }}>
      {order.map((m, i) => {
        const cat = catOf(m.cat);
        return (
          <div key={m.name} className="col center" style={{ width:86, gap:4 }}>
            <div className="merch-logo" style={{ width:38, height:38, background:cat.color, color:'var(--paper)', borderRadius:999, fontSize:16 }}>{m.name[0]}</div>
            <div style={{ fontWeight:700, fontSize:11.5, textAlign:'center', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:86 }} title={m.name}>{m.name}</div>
            <div className="num" style={{ fontSize:11, color:'var(--ink-3)' }}>{fmtINRCompact(m.spend)}</div>
            <div style={{ width:'100%', height:heights[i], background: ranks[i] === 1 ? 'var(--c4)' : 'var(--paper-2)', border:'1.5px solid var(--ink)', borderRadius:'8px 8px 0 0', display:'grid', placeItems:'center', fontFamily:'Bricolage Grotesque', fontWeight:800, fontSize:22, color: ranks[i] === 1 ? 'var(--ink)' : 'var(--ink-3)' }}>
              {ranks[i]}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- Transactions screen ----------

const FLOW_FILTERS = [
  { id:'all',         label:'All' },
  { id:'spend',       label:'Spending' },
  { id:'to_person',   label:'Sent to people' },
  { id:'from_person', label:'Received from people' },
  { id:'refund',      label:'Refunds' },
  { id:'self',        label:'Between my accounts' },
];

const TransactionsScreen = ({ setRoute, initialCategory }) => {
  const [flow, setFlow] = React.useState(initialCategory ? 'spend' : 'all');
  const [cat, setCat] = React.useState(initialCategory || '');
  const [q, setQ] = React.useState('');
  const { rows } = useTransactions({ month: MONTH.key });

  const all = rows || [];
  const sum = (f) => all.filter(t => t.flow === f).reduce((a, t) => a + t.amount, 0);
  const shown = all.filter(t =>
    (flow === 'all' || t.flow === flow) &&
    (!cat || t.category === cat) &&
    (!q || (t.name + ' ' + (t.merchant || '')).toLowerCase().includes(q.toLowerCase())));
  const spendCats = [...new Set(all.filter(t => t.flow === 'spend').map(t => t.category))];

  const chip = (active) => ({
    background: active ? 'var(--ink)' : 'transparent', color: active ? 'var(--paper)' : 'var(--ink)',
    cursor:'pointer', border: active ? '1.25px solid var(--ink)' : '1.25px solid var(--line-soft)',
  });

  return (
    <div className="screen" data-screen-label="40 Transactions">
      <BackBar setRoute={setRoute} crumb={`Transactions · ${MONTH.label}`}/>

      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="grid keep-cols" style={{ gridTemplateColumns:'repeat(auto-fit, minmax(130px, 1fr))', gap:12, marginBottom:14 }}>
          {[['Spent', sum('spend'), 'var(--c1)'], ['Sent to people', sum('to_person'), 'var(--c5)'], ['Received from people', sum('from_person'), 'var(--c2)'], ['Refunds', sum('refund'), 'var(--c2)']].map(([l, v, c]) => (
            <div key={l}>
              <div className="label">{l}</div>
              <div className="num font-display" style={{ fontSize:24, color:c }}>{fmtINR(v)}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize:12, color:'var(--ink-3)', marginBottom:12 }}>
          Transfers between your own accounts ({fmtINR(sum('self'))}) aren't counted anywhere.
        </div>
        <div className="row gap-2" style={{ flexWrap:'wrap', marginBottom:8 }}>
          {FLOW_FILTERS.map(f => (
            <button key={f.id} className="chip" style={chip(flow === f.id)} onClick={() => { setFlow(f.id); if (f.id !== 'spend') setCat(''); }}>
              {f.label}{rows ? ` · ${f.id === 'all' ? all.length : all.filter(t => t.flow === f.id).length}` : ''}
            </button>
          ))}
        </div>
        {flow === 'spend' && (
          <div className="row gap-2" style={{ flexWrap:'wrap', marginBottom:8 }}>
            <button className="chip chip-soft" style={chip(!cat)} onClick={() => setCat('')}>All categories</button>
            {spendCats.map(c => (
              <button key={c} className="chip chip-soft" style={chip(cat === c)} onClick={() => setCat(c)}>
                <span className="sw" style={{ background:catOf(c).color, width:8, height:8 }}/>{catOf(c).name}
              </button>
            ))}
          </div>
        )}
        <input type="search" placeholder="Search name" value={q} onChange={e=>setQ(e.target.value)}
          style={{ font:'inherit', fontSize:13, padding:'7px 12px', border:'1.25px solid var(--line-soft)', borderRadius:999, background:'var(--paper)', color:'var(--ink)', outline:'none', width:'100%', maxWidth:320 }}/>
      </section>

      <section className="card paper-noise fade-up fade-up-2">
        <SectionHeader kicker={`${shown.length} shown`}
          title={!shown.length ? 'Nothing matches' : flow === 'all' ? 'Money in and out' : `${fmtINR(shown.reduce((a,t)=>a+t.amount,0))} in total`}/>
        <TxnList rows={rows ? shown : null}/>
      </section>
    </div>
  );
};

window.CategoryDetail = CategoryDetail;
window.MerchantsScreen = MerchantsScreen;
window.TransactionsScreen = TransactionsScreen;
