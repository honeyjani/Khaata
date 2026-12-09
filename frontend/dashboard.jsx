// dashboard.jsx — main dashboard. All numbers come from /api/dashboard (see api.js → window globals).
//   Spent          = payments to shops, bills, apps (not people, not your own accounts)
//   Sent to people = payments to individuals — shown separately, never counted as spending
//   Received       = money individuals sent you
//   Left           = income − spent − sent to people (only when income is set)

const niceName = (n) => n.trim().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
const pctChange = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

const Dashboard = ({ tweaks, setRoute, userName }) => {
  const [pickedCat, setPickedCat] = React.useState(null);
  const [pickedDay, setPickedDay] = React.useState(null);
  React.useEffect(() => { setPickedDay(null); setPickedCat(null); }, [window.MONTH?.key]);

  const showAI = tweaks.showAI !== false;
  const layout = tweaks.layout || 'grid';

  if (!HAS_DATA) {
    return (
      <div className="screen" style={{ minHeight:'80vh', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div className="card paper-noise" style={{ maxWidth:480, textAlign:'center', padding:40 }}>
          <Ill.MoneyBuddy size={100} mood="calm"/>
          <h2 className="font-display" style={{ fontSize:28, marginTop:20, marginBottom:12 }}>No data yet{userName?`, ${userName}`:''}</h2>
          <p style={{ color:'var(--ink-2)', marginBottom:24 }}>Upload your GPay statement PDFs to see your dashboard.</p>
          <button className="btn btn-primary" onClick={()=>setRoute({name:'onboarding'})}>Upload statements <ArrowRight/></button>
        </div>
      </div>
    );
  }

  const breakdown = Object.entries(SPEND_BY_CAT).map(([id, v]) => ({
    id, value: v, name: catOf(id).name.split(' ')[0], color: catOf(id).color,
  })).sort((a,b) => b.value - a.value);

  const props = { breakdown, pickedCat, setPickedCat, pickedDay, setPickedDay, showAI, setRoute };
  return (
    <div className="screen" data-screen-label="10 Dashboard">
      <Greeting userName={userName}/>
      <KpiRow/>
      {layout === 'story' && <StoryLayout {...props}/>}
      {layout === 'grid' && <GridLayout {...props}/>}
      {layout === 'rails' && <RailsLayout {...props}/>}
    </div>
  );
};

// ---------- greeting hero ----------

const Greeting = ({ userName }) => {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const who = (userName && userName.trim()) ? niceName(userName) : 'there';
  const m = MONTH;
  const delta = TOTAL_SPEND - PREV_TOTAL;
  const mood = !HAS_PREV ? 'calm' : delta <= 0 ? 'happy' : (PREV_TOTAL > 0 && delta / PREV_TOTAL > 0.25) ? 'worried' : 'calm';
  return (
    <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)', display:'grid', gridTemplateColumns:'1fr auto', gap:22, alignItems:'center' }}>
      <div>
        <div className="row gap-3" style={{ marginBottom:10, flexWrap:'wrap' }}>
          <span className="chip"><Ill.Sparkle size={14}/>{m.label}</span>
          <span className="chip chip-soft">{TXN_COUNT} transactions</span>
          {m.partial && <span className="chip chip-soft" title="Your statements don't cover the whole month">only {m.first_covered_day}–{m.last_covered_day} {m.label.split(' ')[0]} uploaded</span>}
        </div>
        <h1 className="font-display" style={{ fontSize:'var(--fs-h1)', marginBottom:12 }}>
          Good {part}, {who}.<br/>
          You spent <span style={{ color:'var(--c1)' }}>{fmtINR(TOTAL_SPEND)}</span> in {m.label.split(' ')[0]}
          {HAS_PREV && Math.round(delta) !== 0 && (
            <span className="font-hand" style={{ fontSize:28, color: delta > 0 ? 'var(--c6)' : 'var(--c2)', marginLeft:10 }}>
              ({delta > 0 ? '↑' : '↓'} {fmtINR(Math.abs(delta))} {COMPARE_LABEL})
            </span>
          )}
        </h1>
        <div className="row gap-2" style={{ flexWrap:'wrap', marginBottom:8 }}>
          <Figure label="Net out of your account" note="GPay's number"
            title="Everything you paid (shops + people) minus everything people sent you and refunds. Self transfers excluded. This is the 'spent' figure the GPay app shows."
            value={fmtINR(TOTAL_SPEND + SENT_TO_PEOPLE - RECEIVED_FROM_PEOPLE - REFUNDS)}/>
          <Figure label="Average a day" value={fmtINR(DAILY_AVG)} title={`Spending ÷ ${MONTH.covered_days} days covered`}/>
          {TOP_MERCHANTS[0] && <Figure label="Biggest payee" value={`${TOP_MERCHANTS[0].name} · ${fmtINR(TOP_MERCHANTS[0].spend)}`}/>}
        </div>
        <div style={{ fontSize:12.5, color:'var(--ink-3)' }}>Money sent to or received from people is shown separately and isn't counted as spending.</div>
      </div>
      <div className="hide-mob"><Ill.MoneyBuddy size={140} mood={mood}/></div>
    </section>
  );
};

const Figure = ({ label, value, note, title }) => (
  <div title={title} style={{ padding:'6px 12px', border:'1px solid var(--line-soft)', borderRadius:12, background:'var(--paper-2)', minWidth:0 }}>
    <div style={{ fontSize:10.5, letterSpacing:'.08em', textTransform:'uppercase', color:'var(--ink-3)', fontWeight:600 }}>{label}{note && <span style={{ textTransform:'none', letterSpacing:0, fontWeight:500 }}> · {note}</span>}</div>
    <div className="num" style={{ fontWeight:700, fontSize:15.5, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{value}</div>
  </div>
);

// ---------- kpi row ----------

const KpiRow = () => {
  const hist = MONTHLY_HISTORY.filter(h => h.key <= MONTH.key);
  return (
    <section className="kpi fade-up fade-up-1" style={{ marginBottom:'var(--gap-grid)' }}>
      <KpiCard label="Spent" value={fmtINRCompact(TOTAL_SPEND)} title={fmtINR(TOTAL_SPEND)}
        sub={`${PAYMENTS_COUNT} payments to shops & bills`} color="var(--c1)"
        trend={HAS_PREV ? pctChange(TOTAL_SPEND, PREV_TOTAL) : null} upIsBad
        spark={<Sparkline data={hist.map(h => h.spend)} color="var(--c1)"/>}/>
      <KpiCard label="Sent to people" value={fmtINRCompact(SENT_TO_PEOPLE)} title={fmtINR(SENT_TO_PEOPLE)}
        sub="friends, family, individuals" color="var(--c5)"
        trend={HAS_PREV ? pctChange(SENT_TO_PEOPLE, PREV_SENT_TO_PEOPLE) : null} neutral
        spark={<Sparkline data={hist.map(h => h.people)} color="var(--c5)"/>}/>
      <KpiCard label="Received from people" value={fmtINRCompact(RECEIVED_FROM_PEOPLE)} title={fmtINR(RECEIVED_FROM_PEOPLE)}
        sub={REFUNDS > 0 ? `+ ${fmtINR(REFUNDS)} refunds from shops` : 'money individuals sent you'} color="var(--c2)"
        spark={<Sparkline data={hist.map(h => h.received)} color="var(--c2)"/>}/>
      {INCOME_MONTHLY > 0
        ? <KpiCard label={SAVED >= 0 ? 'Left from income' : 'Over your income by'} accent={SAVED >= 0}
            value={fmtINRCompact(Math.abs(SAVED))} title={fmtINR(SAVED)}
            sub={SAVED >= 0 ? `${Math.round(SAVINGS_RATE*100)}% of ${fmtINR(INCOME_MONTHLY)} income` : `spent + sent to people vs ${fmtINR(INCOME_MONTHLY)} income`}
            valueColor={SAVED >= 0 ? undefined : 'var(--c6)'}/>
        : <button className="kpi-card" style={{ textAlign:'left', cursor:'pointer', font:'inherit', color:'inherit' }} onClick={async () => {
              const v = prompt('Your monthly take-home income (₹). GPay statements don\'t include salary.');
              const n = parseInt(String(v || '').replace(/,/g, ''));
              if (n > 0) { await API.put('/api/settings', { income: n }); await Store.reload(); }
            }}>
            <div className="label">Left from income</div>
            <div style={{ fontSize:14, color:'var(--ink-3)', marginTop:6 }}>Income not set</div>
            <div style={{ fontSize:11.5, color:'var(--c1)', marginTop:4 }}>Set income →</div>
          </button>}
    </section>
  );
};

// trend: % vs comparison period, or null to hide. upIsBad: spending up shows red. neutral: grey.
const KpiCard = ({ label, value, title, sub, trend, upIsBad, neutral, spark, accent, valueColor }) => {
  let pill = null;
  if (trend !== null && trend !== undefined) {
    const good = neutral ? null : (upIsBad ? trend <= 0 : trend >= 0);
    const col = good === null ? 'var(--ink-3)' : good ? 'var(--c2)' : 'var(--c6)';
    pill = (
      <span title={COMPARE_LABEL} style={{ display:'inline-flex', alignItems:'center', gap:2, background:`color-mix(in oklab, ${col} 18%, transparent)`, color:col, padding:'2px 7px', borderRadius:999, fontWeight:700, fontSize:11.5 }}>
        {trend > 0 ? '↑' : trend < 0 ? '↓' : ''} {Math.abs(trend)}%
      </span>
    );
  }
  return (
    <div className={`kpi-card lift ${accent ? 'accent' : ''}`}>
      <div className="label">{label}</div>
      <div className="num kpi-num" title={title} style={valueColor ? { color:valueColor } : undefined}>{value}</div>
      <div className="kpi-sub">{pill}<span>{sub}</span></div>
      {spark && <div className="kpi-spark">{spark}</div>}
    </div>
  );
};

// ---------- shared sections ----------

const SectionHeader = ({ kicker, title, hint, action }) => (
  <div className="row between" style={{ marginBottom:14, gap:12 }}>
    <div>
      {kicker && <div className="label" style={{ marginBottom:4 }}>{kicker}</div>}
      <h2 className="font-display" style={{ fontSize:'var(--fs-h3)' }}>{title}</h2>
      {hint && <div className="font-hand" style={{ fontSize:18, color:'var(--ink-3)', marginTop:2 }}>{hint}</div>}
    </div>
    {action}
  </div>
);

const RiverCard = ({ breakdown }) => (
  <div className="card paper-noise fade-up fade-up-2">
    <span className="stamp">money river</span>
    <SectionHeader kicker={`The shape of ${MONTH.label}`} title={`Where ${fmtINR(TOTAL_SPEND)} went`} hint="wider stream = bigger spend"/>
    <MoneyRiver breakdown={breakdown}/>
  </div>
);

const GardenCard = ({ pickedCat, setPickedCat, setRoute }) => (
  <div className="card paper-noise fade-up fade-up-3">
    <span className="stamp" style={{ background:'var(--c2)' }}>garden</span>
    <SectionHeader kicker="Categories" title="Your spending garden" hint="taller = more rupees"/>
    <SpendingGarden data={SPEND_BY_CAT} picked={pickedCat} onPick={setPickedCat}/>
    {pickedCat && SPEND_BY_CAT[pickedCat] > 0 && (
      <div className="row between" style={{ marginTop:14, paddingTop:12, borderTop:'1px dashed var(--line-soft)' }}>
        <div className="row gap-3">
          <Ill.CatIcon id={pickedCat}/>
          <div>
            <div style={{ fontWeight:700 }}>{catOf(pickedCat).name}</div>
            <div style={{ fontSize:12, color:'var(--ink-3)' }}>{Math.round((SPEND_BY_CAT[pickedCat]/TOTAL_SPEND)*100)}% of spending</div>
          </div>
        </div>
        <div className="row gap-3">
          <div className="num font-display" style={{ fontSize:26 }}>{fmtINR(SPEND_BY_CAT[pickedCat])}</div>
          <button className="btn btn-sm" onClick={()=>setRoute({name:'category', id:pickedCat})}>Open →</button>
        </div>
      </div>
    )}
  </div>
);

const CalendarCard = ({ pickedDay, setPickedDay }) => {
  const m = MONTH;
  const mon = m.label.split(' ')[0];
  const sel = pickedDay ? DAILY_SPEND[pickedDay-1] : null;
  const big = DAILY_SPEND.length ? Math.max(...DAILY_SPEND) : 0;
  return (
    <div className="card paper-noise fade-up fade-up-2">
      <span className="stamp" style={{ background:'var(--c5)' }}>days</span>
      <SectionHeader kicker="Calendar" title="The month, day by day" hint="spending only, not money sent to people"/>
      <CalendarHeatmap daily={DAILY_SPEND} monthLabel={m.label} startWeekday={m.first_weekday} covered={m.covered} pickedDay={pickedDay} onPickDay={setPickedDay}/>
      <div className="row between" style={{ marginTop:12, flexWrap:'wrap', gap:8 }}>
        <div className="row gap-3">
          <div className="num font-display" style={{ fontSize:22 }}>{fmtINR(pickedDay ? sel : big)}</div>
          <div style={{ fontSize:12, color:'var(--ink-3)' }}>
            {pickedDay ? `spent on ${pickedDay} ${mon}` : big > 0 ? `biggest day (${DAILY_SPEND.indexOf(big)+1} ${mon})` : 'no spending'}
          </div>
        </div>
        <div className="row gap-2">
          <span className="chip chip-soft">avg {fmtINR(DAILY_AVG)}/day</span>
          <span className="chip chip-soft">{NO_SPEND_DAYS} no-spend day{NO_SPEND_DAYS===1?'':'s'}</span>
        </div>
      </div>
    </div>
  );
};

const TrendCard = () => (
  <div className="card paper-noise fade-up fade-up-3">
    <span className="stamp" style={{ background:'var(--c3)' }}>trend</span>
    <SectionHeader kicker={`${MONTHLY_HISTORY.length} month${MONTHLY_HISTORY.length===1?'':'s'} uploaded`} title="Month by month"
      hint="solid = spent · dashed = sent to people"/>
    <TrendLines data={MONTHLY_HISTORY}/>
    {MONTHLY_HISTORY.some(h => h.partial) && <div style={{ fontSize:11.5, color:'var(--ink-3)', marginTop:6 }}>* month only partly covered by your statements</div>}
  </div>
);

const CategoryCard = ({ pickedCat, setPickedCat, setRoute }) => (
  <div className="card paper-noise fade-up fade-up-4">
    <SectionHeader kicker="Breakdown" title="By category"
      action={pickedCat && <button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'category', id:pickedCat})}>Open {catOf(pickedCat).name} →</button>}/>
    <CategoryBars data={SPEND_BY_CAT} picked={pickedCat} onPick={id => setRoute({name:'category', id})}/>
  </div>
);

const MerchantsCard = ({ setRoute }) => {
  const top5 = TOP_MERCHANTS.slice(0, 5);
  if (!top5.length) return null;
  const peak = top5[0].spend || 1;
  return (
    <div className="card paper-noise fade-up fade-up-4">
      <span className="stamp" style={{ background:'var(--c1)', color:'var(--paper)' }}>top 5</span>
      <SectionHeader kicker="Shops & services" title="Where money went"
        action={<button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'merchants'})}>All {TOP_MERCHANTS.length} →</button>}/>
      <div className="col" style={{ gap:8 }}>
        {top5.map(m => {
          const cat = catOf(m.cat);
          return (
            <div key={m.name} className="merch lift" style={{ padding:'8px 10px', borderRadius:12 }}>
              <div className="merch-logo" style={{ background:cat.color, color:'var(--paper)' }}>{m.name[0]}</div>
              <div style={{ minWidth:0 }}>
                <div className="row between" style={{ alignItems:'baseline' }}>
                  <div style={{ fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{m.name}</div>
                  <div className="num" style={{ fontWeight:700, marginLeft:12 }}>{fmtINR(m.spend)}</div>
                </div>
                <div className="row between" style={{ alignItems:'center', marginTop:6 }}>
                  <div className="cat-bar-wrap" style={{ flex:1, marginRight:10 }}>
                    <div className="cat-bar" style={{ width:(m.spend/peak)*100 + '%', background:cat.color }}/>
                  </div>
                  <div style={{ fontSize:11.5, color:'var(--ink-3)', whiteSpace:'nowrap' }}>{m.count} payment{m.count===1?'':'s'}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const RecurringCard = () => {
  if (!RECURRING.length) return (
    <div className="card paper-noise fade-up fade-up-5">
      <SectionHeader kicker="Recurring" title="No repeat payments found" hint="needs the same amount to the same payee on a regular schedule"/>
    </div>
  );
  return (
    <div className="card paper-noise fade-up fade-up-5">
      <SectionHeader kicker="Recurring" title={<>About {fmtINR(RECURRING_TOTAL)}/month</>} hint="same amount, same payee, on a schedule"/>
      <div className="grid keep-cols" style={{ gridTemplateColumns:'repeat(auto-fit, minmax(150px, 1fr))', gap:10 }}>
        {RECURRING.map((r, i) => {
          const cat = catOf(r.cat);
          return (
            <div key={r.name + r.amount} className="card-flat lift" style={{ padding:12, borderRadius:12, background:'var(--paper-2)', display:'flex', flexDirection:'column', gap:6, transform:`rotate(${i % 2 === 0 ? -1 : 1}deg)` }}>
              <div className="row between" style={{ alignItems:'flex-start' }}>
                <div className="merch-logo" style={{ width:28, height:28, background:cat.color, color:'var(--paper)', fontSize:12 }}>{r.name[0]}</div>
                <span className="chip chip-soft" style={{ padding:'2px 7px', fontSize:10 }}>{r.cadence}</span>
              </div>
              <div style={{ fontWeight:700, fontSize:14 }}>{r.name}</div>
              <div className="num font-display" style={{ fontSize:22 }}>{fmtINR(r.amount)}</div>
              <div style={{ fontSize:11, color: r.overdue ? 'var(--c6)' : 'var(--ink-3)' }}>
                {r.overdue ? 'expected ' : 'next ≈ '}{isoToShort(r.next)} · seen {r.count}×
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const InsightsCard = () => {
  const [ai, setAi] = React.useState(null);  // {notes, model} | {error}
  const [busy, setBusy] = React.useState(false);
  const key = MONTH.key;
  React.useEffect(() => { setAi(null); }, [key]);
  const notes = ai?.notes || AI_INSIGHTS;
  async function ask() {
    setBusy(true);
    try { setAi(await API.post(`/api/insights/ai?month=${key}`)); }
    catch (e) { setAi({ error: e.message }); }
    setBusy(false);
  }
  return (
    <div className="card paper-noise fade-up fade-up-5" style={{ background:'#1F1812', color:'#F6EBD3', borderColor:'var(--line)' }}>
      <div className="row between" style={{ marginBottom:14 }}>
        <div className="row gap-3">
          <Ill.Sparkle size={20} color="var(--c4)"/>
          <div>
            <div className="label" style={{ color:'#B0A48E' }}>{ai?.notes ? `Written by Gemini (${ai.model || 'AI'})` : 'Worked out from your numbers'}</div>
            <h2 className="font-display" style={{ fontSize:'var(--fs-h3)' }}>Notes on {MONTH.label}</h2>
          </div>
        </div>
      </div>
      <div className="col gap-4">
        {notes.map((ins, i) => (
          <div key={i} style={{ paddingLeft:14, borderLeft:`3px solid ${i === 0 ? 'var(--c2)' : i === 1 ? 'var(--c1)' : 'var(--c4)'}` }}>
            <div style={{ fontWeight:700, fontSize:15, marginBottom:4 }}>{ins.title}</div>
            <div style={{ color:'#B0A48E', fontSize:13.5 }}>{ins.body}</div>
          </div>
        ))}
      </div>
      {ai?.error && <div style={{ color:'var(--c4)', fontSize:12.5, marginTop:12 }}>{ai.error}</div>}
      {AI_STATUS.enabled && (
        <div className="row gap-3" style={{ marginTop:16, paddingTop:14, borderTop:'1px solid rgba(246,235,211,.18)', flexWrap:'wrap' }}>
          <button className="btn btn-sm" style={{ background:'var(--c4)', borderColor:'var(--c4)', color:'#1F1812' }} onClick={ask} disabled={busy}>
            {busy ? 'Asking Gemini…' : ai?.notes ? 'Ask again' : 'Ask AI for notes'}
          </button>
          {ai?.notes && <button className="btn btn-sm btn-ghost" style={{ color:'#F6EBD3', borderColor:'rgba(246,235,211,.25)' }} onClick={()=>setAi(null)}>Show calculated notes</button>}
          <span style={{ fontSize:11.5, color:'#B0A48E' }}>Sends monthly totals and shop names only — no people's names.</span>
        </div>
      )}
    </div>
  );
};

// ---------- transactions (shared with drilldowns) ----------

const useTransactions = (params) => {
  const [rows, setRows] = React.useState(null);
  const [err, setErr] = React.useState('');
  const qs = new URLSearchParams(Object.entries(params).filter(([,v]) => v)).toString();
  const reload = React.useCallback(() => {
    API.get('/api/transactions' + (qs ? '?' + qs : '')).then(r => { setRows(r.transactions); setErr(''); }).catch(e => setErr(e.message));
  }, [qs]);
  React.useEffect(() => { setRows(null); reload(); }, [reload]);
  return { rows, err, reload };
};

const FLOW_LABEL = { spend:'', to_person:'to a person', from_person:'from a person', refund:'refund', self:'between your accounts' };

const TxnList = ({ rows, limit }) => {
  if (!rows) return <div style={{ color:'var(--ink-3)', fontSize:13 }}>Loading…</div>;
  if (!rows.length) return <div style={{ color:'var(--ink-3)', fontSize:13 }}>No transactions.</div>;
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <div className="col">
      {shown.map((t, i) => {
        const cat = catOf(t.category);
        const incoming = t.kind === 'credit';
        const self = t.flow === 'self';
        return (
          <div key={t.key} className="merch" style={{ borderBottom: i < shown.length - 1 ? '1px dashed var(--line-soft)' : '0', opacity: self ? .6 : 1 }}>
            <div className="merch-logo" style={{ background: incoming ? 'var(--c2)' : cat.color, color:'var(--paper)' }}>{(t.merchant || t.name)[0]}</div>
            <div style={{ minWidth:0 }}>
              <div className="row between" style={{ alignItems:'baseline', gap:10 }}>
                <div style={{ fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }} title={t.name}>{t.merchant || t.name}</div>
                <div className="num" style={{ fontWeight:700, color: incoming ? 'var(--c2)' : 'var(--ink)', whiteSpace:'nowrap' }}>
                  {incoming ? '+' : self ? '' : '−'}{fmtINR(t.amount)}
                </div>
              </div>
              <div className="row between" style={{ marginTop:2, gap:10 }}>
                <div style={{ fontSize:12, color:'var(--ink-3)' }}>
                  {t.flow === 'spend' ? cat.name : FLOW_LABEL[t.flow]}
                  {t.merchant && t.merchant !== t.name && <span style={{ opacity:.7 }}> · {t.name}</span>}
                </div>
                <div style={{ fontSize:12, color:'var(--ink-3)', whiteSpace:'nowrap' }}>{isoToShort(t.date)} · {t.time}</div>
              </div>
            </div>
            <div/>
          </div>
        );
      })}
    </div>
  );
};

const TxnPreview = ({ setRoute }) => {
  const { rows } = useTransactions({ month: MONTH.key });
  return (
    <div className="card paper-noise fade-up fade-up-6">
      <SectionHeader kicker="Recent" title={`Latest in ${MONTH.label}`}
        action={<button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'transactions'})}>All transactions →</button>}/>
      <TxnList rows={rows && rows.filter(t => t.flow !== 'self')} limit={6}/>
    </div>
  );
};

// ---------- layout variants ----------

const MOBILE_GRID_CSS = `@media (max-width: 820px) { .screen .grid:not(.keep-cols) { grid-template-columns: 1fr !important; } }`;

const GridLayout = ({ breakdown, pickedCat, setPickedCat, pickedDay, setPickedDay, showAI, setRoute }) => (
  <div className="grid" style={{ gridTemplateColumns:'1fr', gap:'var(--gap-grid)' }}>
    <RiverCard breakdown={breakdown}/>
    <div className="grid" style={{ gridTemplateColumns:'1.1fr .9fr', gap:'var(--gap-grid)' }}>
      <GardenCard pickedCat={pickedCat} setPickedCat={setPickedCat} setRoute={setRoute}/>
      <CalendarCard pickedDay={pickedDay} setPickedDay={setPickedDay}/>
    </div>
    <div className="grid" style={{ gridTemplateColumns:'1fr 1fr', gap:'var(--gap-grid)' }}>
      <TrendCard/>
      <CategoryCard pickedCat={pickedCat} setPickedCat={setPickedCat} setRoute={setRoute}/>
    </div>
    <div className="grid" style={{ gridTemplateColumns:'1fr 1fr', gap:'var(--gap-grid)' }}>
      <MerchantsCard setRoute={setRoute}/>
      <RecurringCard/>
    </div>
    {showAI && <InsightsCard/>}
    <TxnPreview setRoute={setRoute}/>
    <style>{MOBILE_GRID_CSS}</style>
  </div>
);

const StoryLayout = ({ breakdown, pickedCat, setPickedCat, pickedDay, setPickedDay, showAI, setRoute }) => (
  <div className="col" style={{ gap:'var(--gap-grid)', maxWidth:760, margin:'0 auto' }}>
    <RiverCard breakdown={breakdown}/>
    <CategoryCard pickedCat={pickedCat} setPickedCat={setPickedCat} setRoute={setRoute}/>
    <GardenCard pickedCat={pickedCat} setPickedCat={setPickedCat} setRoute={setRoute}/>
    <CalendarCard pickedDay={pickedDay} setPickedDay={setPickedDay}/>
    <TrendCard/>
    <MerchantsCard setRoute={setRoute}/>
    {showAI && <InsightsCard/>}
    <RecurringCard/>
    <TxnPreview setRoute={setRoute}/>
  </div>
);

const RailsLayout = ({ breakdown, pickedDay, setPickedDay, showAI, setRoute }) => {
  const peak = Math.max(1, ...Object.values(SPEND_BY_CAT));
  return (
    <div className="col" style={{ gap:'var(--gap-grid)' }}>
      <RiverCard breakdown={breakdown}/>
      {showAI && <InsightsCard/>}
      <div>
        <SectionHeader kicker="Categories" title="Plants in your garden"/>
        <div style={{ overflowX:'auto', paddingBottom:8, scrollbarColor:'var(--ink-4) transparent' }}>
          <div className="row" style={{ gap:14, paddingBottom:6, minWidth:'min-content' }}>
            {breakdown.filter(b => b.value > 0).map(({ id, value }) => {
              const cat = catOf(id);
              return (
                <button key={id} className="card-flat lift" style={{ width:180, flex:'none', padding:14, borderRadius:14, background:'var(--paper)', display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}
                        onClick={()=>setRoute({name:'category', id})}>
                  <div className="label">{cat.name}</div>
                  <div style={{ height:200, display:'flex', alignItems:'flex-end' }}>
                    <Ill.Plant kind={PLANT_KINDS[id] || 'leaf'} color={cat.color} height={100 + (value/peak) * 80}/>
                  </div>
                  <div className="num font-display" style={{ fontSize:22 }}>{fmtINRCompact(value)}</div>
                  <div style={{ fontSize:11, color:'var(--ink-3)' }}>{Math.round((value/TOTAL_SPEND)*100)}% of spending</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns:'1fr 1fr', gap:'var(--gap-grid)' }}>
        <TrendCard/>
        <CalendarCard pickedDay={pickedDay} setPickedDay={setPickedDay}/>
      </div>
      <MerchantsCard setRoute={setRoute}/>
      <RecurringCard/>
      <TxnPreview setRoute={setRoute}/>
      <style>{MOBILE_GRID_CSS}</style>
    </div>
  );
};

Object.assign(window, { niceName, Dashboard, SectionHeader, TxnList, useTransactions, KpiCard, pctChange });
