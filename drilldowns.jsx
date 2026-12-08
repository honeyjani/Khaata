// drilldowns.jsx — category detail, merchants list, transactions list

const CategoryDetail = ({ id, setRoute, tweaks }) => {
  const cat = CAT_BY_ID[id] || CAT_BY_ID.food;
  const spend = SPEND_BY_CAT[cat.id] || 0;
  const prev = PREV_SPEND_BY_CAT[cat.id] || 0;
  const delta = spend - prev;
  const catMerchants = TOP_MERCHANTS.filter(m => m.cat === cat.id);
  // Real per-category monthly history from actual transactions
  const allTxns = window.Store?.get()?.transactions || [];
  const catSpark = MONTHLY_HISTORY.map((mh) => {
    const monthTxns = allTxns.filter(t => t.date && t.date.startsWith(mh.key||'') && t.type==='debit' && t.cat===cat.id);
    return Math.round(monthTxns.reduce((s,t)=>s+t.amount,0));
  });
  // Fallback: anchor last bar to current known spend if txns unavailable
  if (catSpark.length && catSpark[catSpark.length-1]===0 && spend>0) catSpark[catSpark.length-1]=spend;

  return (
    <div className="screen" data-screen-label={`20 Category · ${cat.name}`}>
      {/* back */}
      <div className="row gap-3" style={{ marginBottom: 14 }}>
        <button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'dashboard'})}>← Dashboard</button>
        <div className="row gap-2" style={{ color:'var(--ink-3)', fontSize: 13 }}>
          <span>Categories</span>
          <span>›</span>
          <span style={{ color:'var(--ink)', fontWeight: 600 }}>{cat.name}</span>
        </div>
      </div>

      {/* hero */}
      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row gap-4" style={{ alignItems:'flex-start', flexWrap:'wrap' }}>
          <div style={{
            width: 78, height: 78, borderRadius: 16,
            background: cat.color, border:'1.5px solid var(--ink)',
            display:'grid', placeItems:'center'
          }}>
            <Ill.CatIcon id={cat.id} size={42}/>
          </div>
          <div style={{ flex:1, minWidth: 240 }}>
            <div className="label" style={{ marginBottom: 6 }}>{cat.name}</div>
            <h1 className="font-display num" style={{ fontSize:'var(--fs-h1)', lineHeight: 1, marginBottom: 8 }}>
              {fmtINR(spend)}
            </h1>
            <div className="row gap-3 wrap">
              {prev > 0 && (
                <span className="chip">
                  {delta < 0 ? '↓' : '↑'} {fmtINRCompact(Math.abs(delta))} vs last month
                </span>
              )}
              <span className="chip chip-soft">{TOTAL_SPEND > 0 ? Math.round((spend/TOTAL_SPEND)*100) : 0}% of total</span>
              <span className="chip chip-soft">{catMerchants.length} merchants this month</span>
            </div>
          </div>
          <div style={{ width: 220, height: 80 }}>
            <Sparkline data={catSpark} color={cat.color} width={220} height={80}/>
          </div>
        </div>
      </section>

      <div className="grid" style={{ gridTemplateColumns:'1fr 1fr', gap:'var(--gap-grid)' }}>
        {/* breakdown by merchant */}
        <div className="card paper-noise fade-up fade-up-2">
          <SectionHeader kicker="Where it went" title="Top merchants"/>
          <div className="col gap-2">
            {catMerchants.length === 0 && (
              <div style={{ color:'var(--ink-3)' }}>No big merchants this month — small purchases only.</div>
            )}
            {catMerchants.map((m, i) => {
              const peak = catMerchants[0].spend;
              return (
                <div key={m.name} className="merch lift" style={{ padding:'8px 10px', borderRadius:12 }}>
                  <div className="merch-logo" style={{ background: cat.color, color:'var(--paper)' }}>{m.name[0]}</div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row between"><b>{m.name}</b> <span className="num" style={{ fontWeight:700 }}>{fmtINRCompact(m.spend)}</span></div>
                    <div className="row" style={{ marginTop: 6, gap: 10 }}>
                      <div className="cat-bar-wrap" style={{ flex:1 }}>
                        <div className="cat-bar" style={{ width: ((m.spend/peak)*100)+'%', background: cat.color }}/>
                      </div>
                      <div style={{ fontSize: 11.5, color:'var(--ink-3)' }}>{m.count} visits</div>
                    </div>
                  </div>
                  <div/>
                </div>
              );
            })}
          </div>
        </div>

        {/* trend in this category */}
        <div className="card paper-noise fade-up fade-up-3">
          <SectionHeader kicker="6 months" title={`${cat.name} over time`}/>
          <CatTrendBars data={MONTHLY_HISTORY.map((m, i) => ({ m: m.m, spend: catSpark[i], current: m.current }))} color={cat.color}/>
        </div>
      </div>

      {/* transactions list */}
      <section className="card paper-noise fade-up fade-up-4" style={{ marginTop:'var(--gap-grid)' }}>
        <SectionHeader kicker="Movements" title={`All ${cat.name.toLowerCase()} transactions`}
                       action={<span className="chip chip-soft">{TXNS.filter(t=>t.cat===cat.id).length} this month</span>}/>
        <TxnList filterCat={cat.id}/>
      </section>
    </div>
  );
};

const CatTrendBars = ({ data, color }) => {
  const peak = Math.max(...data.map(d => d.spend));
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap: 14, height: 200, paddingTop: 10 }}>
      {data.map((d, i) => {
        const h = Math.max(20, (d.spend/peak) * 160);
        return (
          <div key={i} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap: 4 }}>
            <div className="num" style={{ fontSize: 11, fontWeight: 600, color: d.current ? 'var(--ink)' : 'var(--ink-3)' }}>
              {fmtINRCompact(d.spend)}
            </div>
            <div style={{
              width:'100%', maxWidth: 36, height: h,
              background: d.current ? color : `color-mix(in oklab, ${color} 60%, var(--paper-2))`,
              border: '1.5px solid var(--ink)',
              borderRadius: '10px 10px 0 0',
              boxShadow: d.current ? 'var(--shadow-1)' : 'none'
            }}/>
            <div className="label" style={{ fontSize: 10, color: d.current ? 'var(--ink)' : 'var(--ink-3)' }}>{d.m}</div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- Merchants screen ----------

const MerchantsScreen = ({ setRoute }) => {
  const total = TOP_MERCHANTS.reduce((a,b)=>a+b.spend,0) || 1;
  const curMonthLabel = MONTHLY_HISTORY.length ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-1].m : '';
  const top3pct = total > 0 ? Math.round((TOP_MERCHANTS.slice(0,3).reduce((a,b)=>a+b.spend,0)/total)*100) : 0;
  return (
    <div className="screen" data-screen-label="30 Merchants">
      <div className="row gap-3" style={{ marginBottom: 14 }}>
        <button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'dashboard'})}>← Dashboard</button>
        <div style={{ color:'var(--ink-3)', fontSize: 13 }}>All merchants</div>
      </div>

      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row between" style={{ flexWrap:'wrap', gap: 14 }}>
          <div>
            <div className="label">{curMonthLabel}</div>
            <h1 className="font-display" style={{ fontSize:'var(--fs-h1)' }}>
              {TOP_MERCHANTS.length} merchants <span style={{ color:'var(--ink-3)', fontWeight:500 }}>got your money</span>
            </h1>
            <div className="font-hand" style={{ fontSize: 22, color:'var(--ink-3)' }}>
              top 3 took ~{top3pct}% of the pile
            </div>
          </div>
          <Podium top3={TOP_MERCHANTS.slice(0, 3)}/>
        </div>
      </section>

      <section className="card paper-noise fade-up fade-up-2">
        <SectionHeader kicker="Ranked" title="By spend this month"/>
        <div className="col">
          {TOP_MERCHANTS.map((m, i) => {
            const cat = CAT_BY_ID[m.cat];
            const peak = TOP_MERCHANTS[0].spend;
            return (
              <div key={m.name} className="merch lift" style={{ padding:'12px 6px', borderBottom: i < TOP_MERCHANTS.length - 1 ? '1px dashed var(--line-soft)':'0' }}>
                <div className="row gap-3" style={{ width: 'auto' }}>
                  <div className="font-display" style={{ fontSize: 18, color:'var(--ink-3)', width: 20, textAlign:'right' }}>{i+1}</div>
                  <div className="merch-logo" style={{ background: cat.color, color:'var(--paper)' }}>{m.name[0]}</div>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="row between"><b>{m.name}</b> <span className="num" style={{ fontWeight:700 }}>{fmtINR(m.spend)}</span></div>
                  <div className="row" style={{ marginTop: 8, gap: 10 }}>
                    <div className="cat-bar-wrap" style={{ flex:1 }}>
                      <div className="cat-bar" style={{ width: ((m.spend/peak)*100)+'%', background: cat.color }}/>
                    </div>
                    <div className="row gap-2" style={{ flex:'none' }}>
                      <span className="chip chip-soft" style={{ padding:'2px 7px', fontSize: 11 }}>
                        <span className="sw" style={{ background: cat.color, width:10, height:10 }}/>
                        {cat.name}
                      </span>
                      <span style={{ fontSize: 11.5, color:'var(--ink-3)' }}>{m.count}×</span>
                    </div>
                  </div>
                </div>
                <div/>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

const Podium = ({ top3 }) => {
  const heights = [120, 90, 70]; // 1st, 2nd, 3rd
  const order = [top3[1], top3[0], top3[2]]; // 2 - 1 - 3
  const heightOrder = [heights[1], heights[0], heights[2]];
  const ranks = [2,1,3];
  return (
    <div className="row" style={{ alignItems:'flex-end', gap: 8, padding: '0 4px' }}>
      {order.map((m, i) => {
        if (!m) return null;
        const cat = CAT_BY_ID[m.cat];
        return (
          <div key={m.name} className="col center" style={{ width: 80, gap: 4 }}>
            <div className="merch-logo" style={{
              width: 38, height: 38, background: cat.color, color:'var(--paper)',
              borderRadius: 999, fontSize: 16
            }}>{m.name[0]}</div>
            <div style={{ fontWeight: 700, fontSize: 11.5, textAlign:'center' }}>{m.name}</div>
            <div className="num" style={{ fontSize: 11, color:'var(--ink-3)' }}>{fmtINRCompact(m.spend)}</div>
            <div style={{
              width: '100%', height: heightOrder[i],
              background: ranks[i] === 1 ? 'var(--c4)' : 'var(--paper-2)',
              border:'1.5px solid var(--ink)',
              borderRadius: '8px 8px 0 0',
              display:'grid', placeItems:'center',
              fontFamily:'Bricolage Grotesque', fontWeight:800, fontSize:22,
              color: ranks[i] === 1 ? 'var(--ink)' : 'var(--ink-3)',
              position:'relative'
            }}>
              {ranks[i]}
              {ranks[i] === 1 && (
                <div style={{ position:'absolute', top:-18, transform:'rotate(8deg)', fontSize: 18 }}>👑</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- Transactions screen ----------

const TransactionsScreen = ({ setRoute }) => {
  const [filter, setFilter] = React.useState('all');
  const cats = ['all', ...CATEGORIES.map(c=>c.id), 'income'];
  const rows = filter === 'all' ? TXNS : TXNS.filter(t => t.cat === filter);
  const totalOut = rows.filter(t => t.amt < 0).reduce((a,b)=>a+b.amt, 0);

  return (
    <div className="screen" data-screen-label="40 Transactions">
      <div className="row gap-3" style={{ marginBottom: 14 }}>
        <button className="btn btn-sm btn-ghost" onClick={()=>setRoute({name:'dashboard'})}>← Dashboard</button>
        <div style={{ color:'var(--ink-3)', fontSize: 13 }}>All transactions · {MONTHLY_HISTORY.length ? MONTHLY_HISTORY[MONTHLY_HISTORY.length-1].m : ''}</div>
      </div>

      <section className="card paper-noise fade-up" style={{ marginBottom:'var(--gap-grid)' }}>
        <div className="row between" style={{ flexWrap:'wrap', gap: 12 }}>
          <div>
            <div className="label">{rows.length} transactions</div>
            <h1 className="font-display num" style={{ fontSize:'var(--fs-h1)' }}>{fmtINR(Math.abs(totalOut))}<span style={{ color:'var(--ink-3)', fontWeight:500, fontSize: 22, marginLeft: 8 }}>spent</span></h1>
          </div>
          <div className="row gap-2" style={{ flexWrap:'wrap' }}>
            {cats.map(c => (
              <button key={c} onClick={()=>setFilter(c)}
                className={`chip ${filter === c ? '' : 'chip-soft'}`}
                style={{
                  background: filter === c ? 'var(--ink)' : 'transparent',
                  color: filter === c ? 'var(--paper)' : 'var(--ink)',
                  cursor:'pointer', border: filter === c ? '1.25px solid var(--ink)' : '1.25px solid var(--line-soft)'
                }}>
                {c === 'all' ? 'All' : c === 'income' ? 'Income' : CAT_BY_ID[c]?.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card paper-noise fade-up fade-up-2">
        <div className="col">
          {rows.map((t, i) => {
            const positive = t.amt > 0;
            const cat = t.cat === 'income' ? null : CAT_BY_ID[t.cat];
            return (
              <div key={i} className="merch" style={{ borderBottom: i < rows.length - 1 ? '1px dashed var(--line-soft)' : '0', padding: '12px 4px' }}>
                <div className="merch-logo" style={{
                  background: positive ? 'var(--c2)' : (cat?.color || 'var(--ink-3)'),
                  color:'var(--paper)'
                }}>{t.who[0]}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="row between">
                    <b>{t.who}</b>
                    <span className="num" style={{ fontWeight:700, color: positive ? 'var(--c2)' : 'var(--ink)' }}>
                      {positive ? '+' : ''}{fmtINR(t.amt)}
                    </span>
                  </div>
                  <div className="row between" style={{ marginTop: 4 }}>
                    <div className="row gap-2" style={{ fontSize: 12, color:'var(--ink-3)', alignItems:'center', flexWrap:'wrap' }}>
                      <span>{t.note}</span>
                      {cat && <>
                        <span style={{ opacity:.4 }}>·</span>
                        <span className="chip chip-soft" style={{ padding:'1px 7px', fontSize: 10.5 }}>
                          <span className="sw" style={{ background: cat.color, width:8, height:8 }}/>
                          {cat.name}
                        </span>
                      </>}
                      <span style={{ opacity:.4 }}>·</span>
                      <span>{t.via}</span>
                    </div>
                    <div style={{ fontSize: 12, color:'var(--ink-3)' }}>{t.date}</div>
                  </div>
                </div>
                <div/>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

window.CategoryDetail = CategoryDetail;
window.MerchantsScreen = MerchantsScreen;
window.TransactionsScreen = TransactionsScreen;
