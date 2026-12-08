// dashboard.jsx — main dashboard with creative visualizations

const Dashboard = ({ tweaks, setRoute, userName, storeReady }) => {
  const [pickedCat, setPickedCat] = React.useState(null);
  const [pickedDay, setPickedDay] = React.useState(null);
  const [pickedRange, setPickedRange] = React.useState('month');

  const showAI = tweaks.showAI !== false;
  const layout = tweaks.layout || 'grid';

  if (!storeReady && TOTAL_SPEND === 0) {
    return (
      <div className="screen" style={{ minHeight:'80vh', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div className="card paper-noise" style={{ maxWidth:480, textAlign:'center', padding:40 }}>
          <Ill.MoneyBuddy size={100} mood="calm"/>
          <h2 className="font-display" style={{ fontSize:28, marginTop:20, marginBottom:12 }}>
            No data yet{userName?`, ${userName}`:''}
          </h2>
          <p style={{ color:'var(--ink-2)', marginBottom:24 }}>
            Upload your GPay PDF statement to see your spending dashboard come to life.
          </p>
          <button className="btn btn-primary" onClick={()=>setRoute({name:'onboarding'})}>
            Upload statement <ArrowRight/>
          </button>
        </div>
      </div>
    );
  }

  const breakdown = Object.entries(SPEND_BY_CAT).map(([id, v]) => ({
    id, value: v, name: CAT_BY_ID[id]?CAT_BY_ID[id].name.split(' ')[0]:id, color: CAT_BY_ID[id]?CAT_BY_ID[id].color:'var(--ink-3)'
  })).sort((a,b) => b.value - a.value);

  return (
    <div className="screen" data-screen-label="10 Dashboard">
      <Greeting userName={userName}/>

      <KpiRow/>

      {layout === 'story' && (
        <StoryLayout breakdown={breakdown}
                     pickedCat={pickedCat} setPickedCat={setPickedCat}
                     pickedDay={pickedDay} setPickedDay={setPickedDay}
                     showAI={showAI} setRoute={setRoute}/>
      )}
      {layout === 'grid' && (
        <GridLayout breakdown={breakdown}
                    pickedCat={pickedCat} setPickedCat={setPickedCat}
                    pickedDay={pickedDay} setPickedDay={setPickedDay}
                    showAI={showAI} setRoute={setRoute}/>
      )}
      {layout === 'rails' && (
        <RailsLayout breakdown={breakdown}
                     pickedCat={pickedCat} setPickedCat={setPickedCat}
                     pickedDay={pickedDay} setPickedDay={setPickedDay}
                     showAI={showAI} setRoute={setRoute}/>
      )}
    </div>
  );
};

// ---------- greeting hero ----------

const Greeting = ({ userName }) => {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  const mood = SAVINGS_RATE > 0.3 ? 'happy' : SAVINGS_RATE > 0.15 ? 'calm' : 'worried';
  const delta = TOTAL_SPEND - PREV_TOTAL;
  const who = (userName && userName.trim()) ? userName.trim() : 'there';
  // Derive month name and prev month name from actual data
  const curMonth = MONTHLY_HISTORY.length ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-1] : null;
  const prevMonth = MONTHLY_HISTORY.length > 1 ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-2] : null;
  const monthLabel = curMonth ? curMonth.m : '';
  const prevMonthLabel = prevMonth ? prevMonth.m : 'last month';
  const txnCount = window.Store?.get()?.transactions?.length || TXNS.length;
  return (
    <section className="card paper-noise fade-up" style={{
      marginBottom: 'var(--gap-grid)',
      background: 'var(--paper)',
      display: 'grid', gridTemplateColumns: '1fr auto', gap: 22, alignItems:'center'
    }}>
      <div>
        <div className="row gap-3" style={{ marginBottom: 10 }}>
          <span className="chip">
            <Ill.Sparkle size={14}/>
            {monthLabel}
          </span>
          <span className="chip chip-soft">{txnCount} transactions</span>
          <span className="chip chip-soft">all sources synced ✓</span>
        </div>
        <h1 className="font-display" style={{ fontSize: 'var(--fs-h1)', marginBottom: 12 }}>
          Good {part}, {who}.<br/>
          You spent <span style={{ color:'var(--c1)' }}>{fmtINRCompact(TOTAL_SPEND)}</span> this month
          {prevMonth && (
            <span className="font-hand" style={{ fontSize: 28, color:'var(--ink-3)', marginLeft: 10 }}>
              ({delta < 0 ? '↓' : '↑'} {fmtINRCompact(Math.abs(delta))} vs {prevMonthLabel})
            </span>
          )}
        </h1>
        <p style={{ color:'var(--ink-2)', maxWidth: 680 }}>
          You kept <b style={{ color:'var(--ink)' }}>{fmtINRCompact(SAVED)}</b> aside —
          a <b>{Math.round(SAVINGS_RATE*100)}%</b> savings rate.
          {INCOME_MONTHLY > 0 && <> Spending at <b>{Math.round((TOTAL_SPEND/INCOME_MONTHLY)*100)}%</b> of income.</>}
        </p>
      </div>
      <div className="hide-mob" style={{ position:'relative' }}>
        <Ill.MoneyBuddy size={140} mood={mood}/>
        <div style={{
          position:'absolute', top:-6, right:-10, transform:'rotate(8deg)',
          fontFamily:'Caveat', fontWeight:700, fontSize:18,
          background:'var(--c4)', border:'1.5px solid var(--ink)', borderRadius:999,
          padding:'2px 10px', boxShadow:'var(--shadow-1)'
        }}>
          well done!
        </div>
      </div>
    </section>
  );
};

// ---------- kpi row ----------

const KpiRow = () => {
  // Daily avg from actual days with spending data
  const activeDays = DAILY_SPEND.filter(v => v > 0).length || 1;
  const dailyAvg = TOTAL_SPEND / (DAILY_SPEND.length || 30);
  const burnPct = INCOME_MONTHLY > 0 ? Math.round((TOTAL_SPEND/INCOME_MONTHLY)*100) : 0;
  const monthSpark = MONTHLY_HISTORY.map(d => d.spend);
  const incSpark   = MONTHLY_HISTORY.map(d => d.income);
  const dailySpark = DAILY_SPEND.slice(-14);
  const cumSaved   = MONTHLY_HISTORY.map(d => Math.max(0, d.income - d.spend));

  // Real MoM trends from actual history
  const prevMonthSpend = MONTHLY_HISTORY.length > 1 ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-2].spend : 0;
  const prevMonthIncome = MONTHLY_HISTORY.length > 1 ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-2].income : 0;
  const spendTrend = prevMonthSpend > 0 ? Math.round(((TOTAL_SPEND - prevMonthSpend) / prevMonthSpend) * 100) : 0;
  const incomeTrend = prevMonthIncome > 0 ? Math.round(((INCOME_MONTHLY - prevMonthIncome) / prevMonthIncome) * 100) : 0;
  const savedTrend = prevMonthSpend > 0 ? Math.round((((INCOME_MONTHLY-TOTAL_SPEND) - (prevMonthIncome-prevMonthSpend)) / Math.max(1, prevMonthIncome-prevMonthSpend)) * 100) : 0;

  const curMonthLabel = MONTHLY_HISTORY.length ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-1].m : '';

  return (
    <section className="kpi fade-up fade-up-1" style={{ marginBottom: 'var(--gap-grid)' }}>
      <KpiCard label="Income" value={fmtINRCompact(INCOME_MONTHLY)} sub={curMonthLabel ? `${curMonthLabel} received` : 'this month'} color="var(--c2)" trend={incomeTrend} spark={<Sparkline data={incSpark} color="var(--c2)"/>}/>
      <KpiCard label="Spent" value={fmtINRCompact(TOTAL_SPEND)} sub={`${burnPct}% of income`} color="var(--c1)" trend={spendTrend} spark={<Sparkline data={monthSpark} color="var(--c1)"/>}/>
      <KpiCard label="Saved" accent value={fmtINRCompact(SAVED)} sub={`${Math.round(SAVINGS_RATE*100)}% rate`} color="var(--c3)" trend={savedTrend} spark={<Sparkline data={cumSaved} color="var(--c3)"/>}/>
      <KpiCard label="Daily avg" value={fmtINRCompact(Math.round(dailyAvg))} sub={`over ${DAILY_SPEND.length} days`} color="var(--c5)" trend={0} spark={<Sparkline data={dailySpark} color="var(--c5)"/>}/>
    </section>
  );
};

const KpiCard = ({ label, value, sub, color, trend, spark, accent }) => (
  <div className={`kpi-card lift ${accent ? 'accent' : ''}`}>
    <div className="label">{label}</div>
    <div className="num kpi-num">{value}</div>
    <div className="kpi-sub">
      <span style={{
        display:'inline-flex', alignItems:'center', gap:2,
        background: trend >= 0 ? 'color-mix(in oklab, var(--c2) 24%, transparent)' : 'color-mix(in oklab, var(--c1) 24%, transparent)',
        color: trend >= 0 ? 'var(--c2)' : 'var(--c1)',
        padding:'2px 7px', borderRadius:999, fontWeight:700, fontSize: 11.5
      }}>
        {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
      </span>
      <span>{sub}</span>
    </div>
    <div className="kpi-spark">{spark}</div>
  </div>
);

// ---------- shared sections ----------

const SectionHeader = ({ kicker, title, hint, action }) => (
  <div className="row between" style={{ marginBottom: 14 }}>
    <div>
      {kicker && <div className="label" style={{ marginBottom: 4 }}>{kicker}</div>}
      <h2 className="font-display" style={{ fontSize:'var(--fs-h3)' }}>{title}</h2>
      {hint && <div className="font-hand" style={{ fontSize: 18, color:'var(--ink-3)', marginTop: 2 }}>{hint}</div>}
    </div>
    {action}
  </div>
);

const RiverCard = ({ breakdown }) => {
  const curMonthLabel = MONTHLY_HISTORY.length ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-1].m : 'this month';
  return (
    <div className="card paper-noise fade-up fade-up-2">
      <span className="stamp">money river</span>
      <SectionHeader kicker={`The shape of ${curMonthLabel}`} title={`Where ${fmtINRCompact(TOTAL_SPEND)} flowed`}
                     hint="thicker stream = bigger spend"/>
      <MoneyRiver income={INCOME_MONTHLY} breakdown={breakdown}/>
    </div>
  );
};

const GardenCard = ({ pickedCat, setPickedCat, breakdown }) => (
  <div className="card paper-noise fade-up fade-up-3">
    <span className="stamp" style={{ background:'var(--c2)' }}>garden</span>
    <SectionHeader kicker="Categories" title="Your spending garden"
                   hint="taller = more rupees fed"/>
    <SpendingGarden data={SPEND_BY_CAT} picked={pickedCat} onPick={setPickedCat}/>
    {pickedCat && (
      <div className="row between" style={{
        marginTop: 14, paddingTop: 12, borderTop: '1px dashed var(--line-soft)'
      }}>
        <div className="row gap-3">
          <Ill.CatIcon id={pickedCat}/>
          <div>
            <div style={{ fontWeight:700 }}>{CAT_BY_ID[pickedCat].name}</div>
            <div style={{ fontSize:12, color:'var(--ink-3)' }}>
              {TOTAL_SPEND > 0 ? Math.round((SPEND_BY_CAT[pickedCat]/TOTAL_SPEND)*100) : 0}% of spend
            </div>
          </div>
        </div>
        <div className="row gap-3">
          <div className="num font-display" style={{ fontSize: 26 }}>{fmtINRCompact(SPEND_BY_CAT[pickedCat])}</div>
          <button className="btn btn-sm">See trips</button>
        </div>
      </div>
    )}
  </div>
);

const CalendarCard = ({ pickedDay, setPickedDay }) => {
  const sel = pickedDay ? DAILY_SPEND[pickedDay-1] : null;
  return (
    <div className="card paper-noise fade-up fade-up-2">
      <span className="stamp" style={{ background:'var(--c5)' }}>days</span>
      <SectionHeader kicker="Calendar" title="A month at a glance"
                     hint="big days bubble up with 💸"/>
      <CalendarHeatmap daily={DAILY_SPEND} pickedDay={pickedDay} onPickDay={setPickedDay}/>
      <div className="row between" style={{ marginTop: 12 }}>
        <div className="row gap-3">
          <div className="num font-display" style={{ fontSize: 22 }}>
            {pickedDay ? fmtINRCompact(sel) : fmtINRCompact(DAILY_SPEND.length ? Math.max(...DAILY_SPEND) : 0)}
          </div>
          <div style={{ fontSize:12, color:'var(--ink-3)' }}>
            {pickedDay ? `day ${pickedDay}` : 'biggest day this month'}
          </div>
        </div>
        <span className="chip chip-soft">{DAILY_SPEND.filter(v=>v===0).length} no-spend days</span>
      </div>
    </div>
  );
};

const TrendCard = () => (
  <div className="card paper-noise fade-up fade-up-3">
    <span className="stamp" style={{ background:'var(--c3)' }}>trend</span>
    <SectionHeader kicker="6 months" title="Spend vs income"
                   hint="dashes are income · solid is spend"/>
    <TrendLines data={MONTHLY_HISTORY}/>
  </div>
);

const CategoryCard = ({ pickedCat, setPickedCat, setRoute }) => (
  <div className="card paper-noise fade-up fade-up-4">
    <SectionHeader kicker="Breakdown" title="By category"
                   action={<button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'category', id: pickedCat || 'food'})}>
                     Open category →
                   </button>}/>
    <CategoryBars data={SPEND_BY_CAT} picked={pickedCat} onPick={setPickedCat}/>
  </div>
);

const MerchantsCard = ({ setRoute }) => {
  const top5 = TOP_MERCHANTS.slice(0, 5);
  if (!top5.length) return null;
  const peak = top5[0].spend;
  return (
    <div className="card paper-noise fade-up fade-up-4">
      <span className="stamp" style={{ background:'var(--c1)', color:'var(--paper)' }}>top 5</span>
      <SectionHeader kicker="Merchants" title="Where money went"
                     action={<button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'merchants'})}>All merchants →</button>}/>
      <div className="col" style={{ gap: 8 }}>
        {top5.map((m, i) => {
          const w = (m.spend / peak) * 100;
          const cat = CAT_BY_ID[m.cat];
          return (
            <div key={m.name} className="merch lift" style={{ padding: '8px 10px', borderRadius: 12 }}>
              <div className="merch-logo" style={{ background: cat.color, color:'var(--paper)' }}>{m.name[0]}</div>
              <div style={{ minWidth: 0 }}>
                <div className="row between" style={{ alignItems:'baseline' }}>
                  <div style={{ fontWeight:700 }}>{m.name}</div>
                  <div className="num" style={{ fontWeight:700, marginLeft: 12 }}>{fmtINRCompact(m.spend)}</div>
                </div>
                <div className="row between" style={{ alignItems:'center', marginTop: 6 }}>
                  <div className="cat-bar-wrap" style={{ flex:1, marginRight: 10 }}>
                    <div className="cat-bar" style={{ width: w + '%', background: cat.color }}/>
                  </div>
                  <div style={{ fontSize: 11.5, color:'var(--ink-3)', whiteSpace:'nowrap' }}>{m.count} visits</div>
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
  if (!RECURRING.length) return null;
  return (
  <div className="card paper-noise fade-up fade-up-5">
    <SectionHeader kicker="Recurring"
                   title={<>Quiet {fmtINRCompact(RECURRING_TOTAL)}/mo</>}
                   hint="auto-renewing subscriptions"/>
    <div className="grid" style={{ gridTemplateColumns:'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
      {RECURRING.map((r, i) => {
        const cat = CAT_BY_ID[r.cat] || CAT_BY_ID['other'];
        return (
          <div key={r.name} className="card-flat lift" style={{
            padding: 12, borderRadius: 12, background:'var(--paper-2)',
            display:'flex', flexDirection:'column', gap: 6,
            transform: `rotate(${i % 2 === 0 ? -1 : 1}deg)`
          }}>
            <div className="row between" style={{ alignItems:'flex-start' }}>
              <div className="merch-logo" style={{ width: 28, height: 28, background: cat?.color||'var(--ink-3)', color:'var(--paper)', fontSize: 12 }}>{r.name[0]}</div>
              <span className="chip chip-soft" style={{ padding:'2px 7px', fontSize: 10 }}>{r.cadence}</span>
            </div>
            <div style={{ fontWeight:700, fontSize: 14 }}>{r.name}</div>
            <div className="num font-display" style={{ fontSize: 22 }}>₹{r.amount}</div>
            <div className="row between" style={{ fontSize: 11, color:'var(--ink-3)' }}>
              <span>next · {r.next}</span>
              <span>{r.since}</span>
            </div>
          </div>
        );
      })}
    </div>
  </div>
  );
};

const InsightsCard = () => (
  <div className="card paper-noise fade-up fade-up-5" style={{ background:'var(--ink)', color:'var(--paper)' }}>
    <div className="row between" style={{ marginBottom: 14 }}>
      <div className="row gap-3">
        <Ill.Sparkle size={20} color="var(--c4)"/>
        <div>
          <div className="label" style={{ color:'var(--ink-4)' }}>Khaata reads</div>
          <h2 className="font-display" style={{ fontSize:'var(--fs-h3)' }}>This week's notes</h2>
        </div>
      </div>
      <div className="font-hand" style={{ color:'var(--c4)', fontSize: 18 }}>
        written Mon 9:00am ✎
      </div>
    </div>
    <div className="col gap-4">
      {AI_INSIGHTS.map((ins, i) => (
        <div key={i} style={{
          paddingLeft: 14, borderLeft: `3px solid ${i === 0 ? 'var(--c2)' : i === 1 ? 'var(--c1)' : 'var(--c4)'}`
        }}>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{ins.title}</div>
          <div style={{ color: 'var(--ink-3)', fontSize: 13.5 }}>{ins.body}</div>
        </div>
      ))}
    </div>
    <div className="row gap-3" style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid color-mix(in oklab, var(--paper) 18%, transparent)' }}>
      <button className="btn btn-sm" style={{ background:'var(--c4)', borderColor:'var(--c4)' }}>Ask khaata. anything</button>
      <button className="btn btn-sm btn-ghost" style={{ color:'var(--paper)', borderColor:'rgba(246,235,211,.2)' }}>Save to weekly</button>
    </div>
  </div>
);

const TxnPreview = ({ setRoute }) => (
  <div className="card paper-noise fade-up fade-up-6">
    <SectionHeader kicker="Recent" title="Latest movements"
                   action={<button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'transactions'})}>All transactions →</button>}/>
    <TxnList limit={6}/>
  </div>
);

const TxnList = ({ limit, filterCat }) => {
  let rows = TXNS;
  if (filterCat) rows = rows.filter(t => t.cat === filterCat);
  if (limit) rows = rows.slice(0, limit);
  return (
    <div className="col">
      {rows.map((t, i) => {
        const cat = t.cat === 'income' ? null : CAT_BY_ID[t.cat];
        const positive = t.amt > 0;
        return (
          <div key={i} className="merch" style={{ borderBottom: i < rows.length - 1 ? '1px dashed var(--line-soft)' : '0' }}>
            <div className="merch-logo" style={{
              background: positive ? 'var(--c2)' : cat?.color || 'var(--ink-3)',
              color: 'var(--paper)'
            }}>{t.who[0]}</div>
            <div style={{ minWidth: 0 }}>
              <div className="row between" style={{ alignItems:'baseline' }}>
                <div style={{ fontWeight:600 }}>{t.who}</div>
                <div className="num" style={{ fontWeight:700, color: positive ? 'var(--c2)' : 'var(--ink)' }}>
                  {positive ? '+' : ''}{fmtINR(t.amt)}
                </div>
              </div>
              <div className="row between" style={{ marginTop: 2 }}>
                <div style={{ fontSize: 12, color:'var(--ink-3)' }}>
                  {t.note} <span style={{ opacity:.6 }}>·</span> {t.via}
                </div>
                <div style={{ fontSize: 12, color:'var(--ink-3)' }}>{t.date}</div>
              </div>
            </div>
            <div/>
          </div>
        );
      })}
    </div>
  );
};

// ---------- Layout variants ----------

const GridLayout = ({ breakdown, pickedCat, setPickedCat, pickedDay, setPickedDay, showAI, setRoute }) => (
  <div className="grid" style={{ gridTemplateColumns:'1fr', gap:'var(--gap-grid)' }}>
    <RiverCard breakdown={breakdown}/>
    <div className="grid" style={{ gridTemplateColumns:'1.1fr .9fr', gap:'var(--gap-grid)' }}>
      <GardenCard pickedCat={pickedCat} setPickedCat={setPickedCat} breakdown={breakdown}/>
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

    <style>{`
      @media (max-width: 820px) {
        .screen .grid { grid-template-columns: 1fr !important; }
      }
    `}</style>
  </div>
);

const StoryLayout = ({ breakdown, pickedCat, setPickedCat, pickedDay, setPickedDay, showAI, setRoute }) => (
  <div className="col" style={{ gap:'var(--gap-grid)', maxWidth: 760, margin: '0 auto' }}>
    <RiverCard breakdown={breakdown}/>
    <CategoryCard pickedCat={pickedCat} setPickedCat={setPickedCat} setRoute={setRoute}/>
    <GardenCard pickedCat={pickedCat} setPickedCat={setPickedCat} breakdown={breakdown}/>
    <CalendarCard pickedDay={pickedDay} setPickedDay={setPickedDay}/>
    <TrendCard/>
    <MerchantsCard setRoute={setRoute}/>
    {showAI && <InsightsCard/>}
    <RecurringCard/>
    <TxnPreview setRoute={setRoute}/>
  </div>
);

const RailsLayout = ({ breakdown, pickedCat, setPickedCat, pickedDay, setPickedDay, showAI, setRoute }) => (
  <div className="col" style={{ gap:'var(--gap-grid)' }}>
    <RiverCard breakdown={breakdown}/>
    {showAI && <InsightsCard/>}

    <div>
      <SectionHeader kicker="Categories rail" title="Plants in your garden"/>
      <div style={{ overflowX:'auto', paddingBottom: 8, scrollbarColor: 'var(--ink-4) transparent' }}>
        <div className="row" style={{ gap: 14, paddingBottom: 6, minWidth:'min-content' }}>
          {Object.entries(SPEND_BY_CAT).sort((a,b)=>b[1]-a[1]).map(([id, v]) => {
            const cat = CAT_BY_ID[id];
            const peak = Math.max(...Object.values(SPEND_BY_CAT));
            const kind = (function(){
              const map = {food:'tree', transport:'cactus', groceries:'leaf', shopping:'flower', bills:'mushroom', rent:'tree', health:'bud', fun:'flower'};
              return map[id] || 'leaf';
            })();
            const h = 100 + (v/peak) * 80;
            return (
              <button key={id} className="card-flat lift" style={{
                width: 180, flex:'none', padding:14, borderRadius: 14, background:'var(--paper)',
                display:'flex', flexDirection:'column', alignItems:'center', gap: 6
              }} onClick={()=>setRoute({name:'category', id})}>
                <div className="label">{cat.name}</div>
                <div style={{ height: 200, display:'flex', alignItems:'flex-end' }}>
                  <Ill.Plant kind={kind} color={cat.color} height={h}/>
                </div>
                <div className="num font-display" style={{ fontSize: 22 }}>{fmtINRCompact(v)}</div>
                <div style={{ fontSize: 11, color:'var(--ink-3)' }}>{Math.round((v/TOTAL_SPEND)*100)}% of spend</div>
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

    <style>{`
      @media (max-width: 820px) {
        .screen .grid { grid-template-columns: 1fr !important; }
      }
    `}</style>
  </div>
);

window.Dashboard = Dashboard;
