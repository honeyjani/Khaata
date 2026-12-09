// charts.jsx — custom playful visualizations for khaata.

// ---------- helpers ----------

const _scale = (val, max, span) => Math.max(2, (val / max) * span);

// ---------- 1. MoneyRiver: income splits into category streams ----------

const MoneyRiver = ({ width = 760, height = 240, breakdown, headLabel = 'Spent' }) => {
  const total = breakdown.reduce((a,b)=>a+b.value,0);
  if (!(total > 0)) return <div style={{ color:'var(--ink-3)', fontSize:14, padding:'24px 0' }}>No spending this month.</div>;
  const headW = width * 0.32;
  const headX = (width - headW) / 2;
  const topY = 18;
  const splitY = 100;
  const bottomY = height - 36;
  const cats = breakdown.filter(b => b.value > 0);
  const colW = (width - 24) / cats.length;

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" style={{ display:'block' }}>
      {/* income headwater */}
      <rect x={headX} y={topY} width={headW} height="32" rx="16"
            fill="var(--ink)" stroke="var(--ink)" strokeWidth="1.5"/>
      <text x={headX + headW/2} y={topY + 21} textAnchor="middle"
            fontFamily="Bricolage Grotesque" fontSize="15" fontWeight="700" fill="var(--paper)">
        {headLabel} · {fmtINRCompact(total)}
      </text>

      {/* streams */}
      {cats.map((c, i) => {
        const w = (c.value / total) * (width - 24);
        const x0 = headX + (i / cats.length) * headW;
        const x1 = 12 + cats.slice(0, i).reduce((a,b)=>a+(b.value/total)*(width-24), 0);
        const xc = x1 + w/2;
        const color = c.color;

        // smooth curve path: top edge from (headX + headW * fracStart) to (x1, splitY)
        const fracStart = i / cats.length;
        const fracEnd   = (i+1) / cats.length;
        const tlx = headX + fracStart * headW;
        const trx = headX + fracEnd   * headW;
        const blx = x1;
        const brx = x1 + w;
        const my  = (topY + 32 + splitY) / 2;

        const path = `
          M ${tlx} ${topY + 32}
          C ${tlx} ${my}, ${blx} ${my}, ${blx} ${splitY}
          L ${blx} ${bottomY - 30}
          L ${brx} ${bottomY - 30}
          L ${brx} ${splitY}
          C ${brx} ${my}, ${trx} ${my}, ${trx} ${topY + 32}
          Z
        `;
        return (
          <g key={c.id}>
            <path d={path} fill={color} fillOpacity=".85" stroke="var(--ink)" strokeWidth="1.2"/>
          </g>
        );
      })}

      {/* labels */}
      {cats.map((c, i) => {
        const w = (c.value / total) * (width - 24);
        const x1 = 12 + cats.slice(0, i).reduce((a,b)=>a+(b.value/total)*(width-24), 0);
        const xc = x1 + w/2;
        if (w < 58) return null;  // too narrow to label; the "By category" card lists every category
        return (
          <g key={'lbl'+c.id} transform={`translate(${xc} ${bottomY - 14})`}>
            <text textAnchor="middle" fontSize="10.5" fontWeight="600"
                  fill="var(--ink)" style={{ fontFamily:'DM Sans' }}>
              {c.name}
            </text>
            <text textAnchor="middle" y="14" fontSize="11" fontWeight="700"
                  fill="var(--ink)" style={{ fontFamily:'Bricolage Grotesque' }}>
              {fmtINRCompact(c.value)}
            </text>
          </g>
        );
      })}

    </svg>
  );
};

// ---------- 2. SpendingGarden ----------

const PLANT_KINDS = {
  food:'tree', transport:'cactus', groceries:'leaf', shopping:'flower',
  bills:'mushroom', rent:'tree', health:'bud', fun:'flower', services:'cactus', other:'leaf'
};

const SpendingGarden = ({ data, onPick, picked, max }) => {
  const entries = Object.entries(data).filter(([,v]) => v > 0);
  if (!entries.length) return <div style={{ color:'var(--ink-3)', fontSize:14 }}>No spending this month.</div>;
  const peak = max || Math.max(...entries.map(([,v]) => v));
  const minPx = 60, maxPx = 200;
  return (
    <div className="garden">
      {entries.map(([id, v]) => {
        const cat = catOf(id);
        const h = minPx + (v/peak) * (maxPx - minPx);
        const kind = PLANT_KINDS[id] || 'leaf';
        const active = picked === id;
        return (
          <button key={id} className="plant lift" onClick={() => onPick?.(id)} style={{
            background:'transparent', border:0, cursor:'pointer',
            padding: 0,
            transform: active ? 'translateY(-4px)' : 'none',
          }}>
            <div style={{ height: maxPx + 24, display:'flex', alignItems:'flex-end', position:'relative' }}>
              <Ill.Plant kind={kind} color={cat.color} height={h}/>
              {active && (
                <div style={{
                  position:'absolute', top: maxPx - h - 28, left:'50%', transform:'translateX(-50%)',
                  background:'var(--ink)', color:'var(--paper)',
                  padding:'4px 10px', borderRadius:999, fontSize:12, fontWeight:600,
                  whiteSpace:'nowrap'
                }}>
                  {fmtINRCompact(v)}
                </div>
              )}
            </div>
            <div className="label" style={{ fontSize: 10, color: active ? 'var(--ink)' : 'var(--ink-3)' }}>
              {cat.name.split(' ')[0]}
            </div>
          </button>
        );
      })}
    </div>
  );
};

// ---------- 3. CalendarHeatmap (28-day month w/ doodles) ----------

// startWeekday: 0 = Monday … 6 = Sunday. covered[i] = false when the statements don't include that day.
const CalendarHeatmap = ({ daily, monthLabel = '', startWeekday = 0, covered, onPickDay, pickedDay }) => {
  // Colour scale tops out at the 90th-percentile spending day, so one huge purchase doesn't wash out every
  // other day. Days above the cap get full colour plus a 💸 marker.
  const nonzero = daily.filter(v => v > 0).sort((a, b) => a - b);
  const max = Math.max(1, nonzero.length >= 5 ? nonzero[Math.floor(nonzero.length * 0.9) - 1] : (nonzero[nonzero.length - 1] || 1));
  const hasOutliers = nonzero.some(v => v > max);
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  daily.forEach((v, idx) => cells.push({ day: idx+1, v, known: covered ? covered[idx] !== false : true }));
  // pad to grid
  while (cells.length % 7 !== 0) cells.push(null);

  const intensity = (v) => v === 0 ? 0 : Math.min(1, Math.max(0.12, v / max));

  return (
    <div>
      <div className="row between wrap" style={{ marginBottom: 10, gap: 8, rowGap: 8 }}>
        <span className="label" style={{ fontSize: 10.5 }}>{monthLabel} · daily</span>
        <div className="row gap-2" style={{ fontSize:11, color:'var(--ink-3)', flexWrap:'wrap' }}>
          <span>less</span>
          {[0.1,0.3,0.55,0.85].map(t => (
            <span key={t} style={{
              width:14, height:14, borderRadius:4, border:'1px solid var(--line-soft)',
              background: `color-mix(in oklab, var(--c1) ${t*100}%, var(--paper-2))`
            }}/>
          ))}
          <span>{fmtINRCompact(max)}+</span>
        </div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7, 1fr)', gap: 6 }}>
        {['M','T','W','T','F','S','S'].map((d,i)=>(
          <div key={i} className="label tac" style={{ fontSize:10, color:'var(--ink-3)' }}>{d}</div>
        ))}
        {cells.map((c, i) => {
          if (!c) return <div key={i}/>;
          if (!c.known) return (
            <div key={i} title={`${c.day}: not in your uploaded statements`} style={{ height:'clamp(38px, 6.5vw, 64px)', borderRadius:8, border:'1px dashed var(--line-soft)', padding:'4px 6px', opacity:.5 }}>
              <span style={{ fontSize:10, color:'var(--ink-4)' }}>{c.day}</span>
            </div>
          );
          const t = intensity(c.v);
          const big = hasOutliers && c.v > max;
          const sel = pickedDay === c.day;
          return (
            <button key={i} title={`${c.day}: ${fmtINR(c.v)}`} onClick={()=>onPickDay?.(c.day)} style={{
              height:'clamp(38px, 6.5vw, 64px)', borderRadius: 8,
              border: sel ? '1.5px solid var(--ink)' : '1px solid var(--line-soft)',
              background: c.v === 0 ? 'var(--paper-2)' : `color-mix(in oklab, var(--c1) ${t*88}%, var(--paper-2))`,
              cursor:'pointer', position:'relative',
              display:'flex', alignItems:'flex-start', justifyContent:'flex-start',
              padding: '4px 6px', flexDirection:'column'
            }}>
              <span style={{ fontSize:10, fontWeight:600, color: t > 0.5 ? '#1F1812' : 'var(--ink)', lineHeight:1 }}>{c.day}</span>
              {big && (
                <span style={{ position:'absolute', right:4, bottom:4, fontSize:12, lineHeight:1, transform:'rotate(8deg)' }}>
                  💸
                </span>
              )}
            </button>
          );
        })}
      </div>
      {hasOutliers && <div style={{ fontSize:11.5, color:'var(--ink-3)', marginTop:8 }}>💸 = unusually big day (over {fmtINR(max)}). Colours are scaled without them, so ordinary days stay readable.</div>}
    </div>
  );
};

// ---------- 4. CoinStackBars ----------

const CoinStackBars = ({ data, max, height = 180 }) => {
  const peak = max || Math.max(...data.map(d => d.spend));
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap: 14, height: height + 40, paddingTop: 12 }}>
      {data.map((d, i) => {
        const h = Math.max(28, (d.spend / peak) * height);
        const coins = Math.max(2, Math.round(h / 12));
        return (
          <div key={i} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap: 6 }}>
            <div className="num" style={{ fontSize: 11, fontWeight: 700, color: d.current ? 'var(--c1)' : 'var(--ink-3)' }}>
              {fmtINRCompact(d.spend)}
            </div>
            <div style={{ height: h, width: '100%', maxWidth: 56, position:'relative' }}>
              {[...Array(coins)].map((_, k) => (
                <div key={k} style={{
                  position:'absolute',
                  bottom: k * (h/coins),
                  left: 0, right: 0,
                  height: (h/coins) + 2,
                  borderRadius: '50%',
                  background: d.current ? 'var(--c4)' : 'var(--paper-2)',
                  border:'1.25px solid var(--ink)',
                }}/>
              ))}
              <div style={{
                position:'absolute',
                top: 4,
                left: '50%',
                transform:'translateX(-50%)',
                fontFamily:'Bricolage Grotesque',
                fontWeight: 800, fontSize: 12,
                color: d.current ? 'var(--ink)' : 'var(--ink-3)'
              }}>₹</div>
            </div>
            <div className="label" style={{ fontSize: 10, color: d.current ? 'var(--ink)' : 'var(--ink-3)' }}>
              {d.m}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- 5. TrendLines: spending (solid) vs sent to people (dashed) per month ----------

const TrendLines = ({ data, height = 180 }) => {
  if (!data.length) return null;
  const w = 720, h = height, padL = 36, padR = 16, padT = 12, padB = 28;
  const peak = Math.max(1, ...data.map(d => Math.max(d.spend, d.people || 0)));
  const x = (i) => data.length === 1 ? (padL + w - padR) / 2 : padL + (i / (data.length - 1)) * (w - padL - padR);
  const y = (v) => padT + (1 - v / peak) * (h - padT - padB);
  const pathFrom = (key) => data.map((d, i) => `${i===0?'M':'L'} ${x(i)} ${y(d[key] || 0)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display:'block' }} role="img" aria-label="Monthly spending and money sent to people">
      {[0.25, 0.5, 0.75].map(t => (
        <line key={t} x1={padL} x2={w-padR} y1={padT + t*(h-padT-padB)} y2={padT + t*(h-padT-padB)}
              stroke="var(--line-soft)" strokeDasharray="3 4"/>
      ))}
      {data.map((d, i) => (
        <text key={i} x={x(i)} y={h-8} textAnchor="middle" fontSize="11"
              fill={d.current ? 'var(--ink)' : 'var(--ink-3)'} fontWeight={d.current ? 700 : 500}>
          {d.m}{d.partial ? '*' : ''}
        </text>
      ))}
      <path d={pathFrom('people')} fill="none" stroke="var(--c5)" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round"/>
      <path d={pathFrom('spend')} fill="none" stroke="var(--c1)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
      {data.map((d, i) => (
        <g key={i}>
          <title>{`${d.label}: spent ${fmtINR(d.spend)}, sent to people ${fmtINR(d.people || 0)}`}</title>
          <circle cx={x(i)} cy={y(d.people || 0)} r={3} fill="var(--paper)" stroke="var(--c5)" strokeWidth="1.5"/>
          <circle cx={x(i)} cy={y(d.spend)} r={d.current ? 6 : 4}
                  fill={d.current ? 'var(--c1)' : 'var(--paper)'} stroke="var(--ink)" strokeWidth="1.5"/>
          {d.current && (
            <g transform={`translate(${Math.min(x(i)+10, w-80)} ${Math.max(y(d.spend)-8, 16)})`}>
              <rect x="0" y="-12" width="70" height="18" rx="9" fill="var(--ink)"/>
              <text x="35" y="1" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--paper)">
                {fmtINRCompact(d.spend)}
              </text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
};

// ---------- 6. CategoryBars: horizontal stacked bar w/ legend ----------

const CategoryBars = ({ data, onPick, picked }) => {
  const entries = Object.entries(data).filter(([,v]) => v > 0).sort((a,b)=>b[1]-a[1]);
  const total = entries.reduce((a,[,v])=>a+v,0);
  if (!total) return <div style={{ color:'var(--ink-3)', fontSize:14 }}>No spending this month.</div>;
  return (
    <div>
      {/* the bar */}
      <div style={{
        display:'flex', height: 26,
        border: '1.5px solid var(--ink)', borderRadius: 999, overflow:'hidden',
        boxShadow:'var(--shadow-1)'
      }}>
        {entries.map(([id, v], i) => {
          const cat = catOf(id);
          const pct = (v/total) * 100;
          return (
            <button key={id} onClick={()=>onPick?.(id)} style={{
              width: pct + '%', background: cat.color,
              border: 0, borderRight: i < entries.length - 1 ? '1.5px solid var(--ink)' : '0',
              cursor:'pointer', padding: 0,
              outline: picked === id ? '3px solid var(--ink)' : 'none',
              outlineOffset: -3
            }} title={`${cat.name} · ${fmtINR(v)}`}/>
          );
        })}
      </div>
      {/* legend */}
      <div style={{ marginTop: 14 }}>
        {entries.map(([id, v]) => {
          const cat = catOf(id);
          const pct = (v/total) * 100;
          return (
            <div key={id} className="cat-row" onClick={()=>onPick?.(id)} style={{ cursor:'pointer' }}>
              <Ill.CatIcon id={id} size={22}/>
              <div className="row between" style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{cat.name} <span style={{ color:'var(--ink-3)', fontWeight:500, fontSize:12 }}>{Math.round(pct)}%</span></div>
              </div>
              <div className="cat-bar-wrap">
                <div className="cat-bar" style={{ width: pct + '%', background: cat.color }}/>
              </div>
              <div className="num tar" style={{ fontWeight: 700 }}>{fmtINRCompact(v)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------- 7. Sparkline ----------

const Sparkline = ({ data, width = 90, height = 32, color = 'var(--c1)', fill = true }) => {
  if (!data.length) return null;
  if (data.length === 1) data = [data[0], data[0]];
  const peak = Math.max(...data, 1);
  const pts = data.map((v, i) => [(i/(data.length-1)) * width, height - 4 - (v/peak) * (height - 6)]);
  const d = pts.map((p,i)=>`${i===0?'M':'L'}${p[0]},${p[1]}`).join(' ');
  const f = `${d} L ${width} ${height} L 0 ${height} Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {fill && <path d={f} fill={color} fillOpacity=".2"/>}
      <path d={d} stroke={color} strokeWidth="1.8" fill="none" strokeLinecap="round"/>
    </svg>
  );
};

// ---------- 8. Donut (pizza chart) ----------

const Donut = ({ data, size = 220, thickness = 36 }) => {
  const total = Object.values(data).reduce((a,b)=>a+b,0);
  const entries = Object.entries(data).sort((a,b)=>b[1]-a[1]);
  const cx = size/2, cy = size/2;
  const R = size/2 - 4;
  const r = R - thickness;
  let start = -Math.PI/2;
  const arcs = entries.map(([id, v]) => {
    const ang = (v/total) * Math.PI * 2;
    const a0 = start, a1 = start + ang;
    start = a1;
    const x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0);
    const x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
    const x2 = cx + r * Math.cos(a1), y2 = cy + r * Math.sin(a1);
    const x3 = cx + r * Math.cos(a0), y3 = cy + r * Math.sin(a0);
    const large = ang > Math.PI ? 1 : 0;
    const d = `M ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${r} ${r} 0 ${large} 0 ${x3} ${y3} Z`;
    return { d, id, v, color: catOf(id).color };
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {arcs.map(a => (
        <path key={a.id} d={a.d} fill={a.color} stroke="var(--ink)" strokeWidth="1.5"/>
      ))}
      <circle cx={cx} cy={cy} r={r-1} fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.5"/>
      <text x={cx} y={cy-4} textAnchor="middle" fontFamily="DM Sans" fontSize="10.5"
            fontWeight="600" fill="var(--ink-3)" letterSpacing="1.5">SPENT</text>
      <text x={cx} y={cy+22} textAnchor="middle" fontFamily="Bricolage Grotesque" fontSize="22" fontWeight="700" fill="var(--ink)">
        {fmtINRCompact(total)}
      </text>
    </svg>
  );
};

// ---------- 9. SavingsArc gauge ----------

const SavingsArc = ({ rate, size = 200 }) => {
  const cx = size/2, cy = size/2 + 16;
  const R = size/2 - 8;
  const start = Math.PI, end = 0; // upper half (left→right)
  const a = start + (end - start) * Math.min(1, Math.max(0, rate));
  const x0 = cx + R * Math.cos(start), y0 = cy + R * Math.sin(start);
  const xe = cx + R * Math.cos(end),   ye = cy + R * Math.sin(end);
  const xa = cx + R * Math.cos(a),     ya = cy + R * Math.sin(a);
  // tick marks
  return (
    <svg width={size} height={size*0.7} viewBox={`0 0 ${size} ${size*0.7}`}>
      <path d={`M ${x0} ${y0} A ${R} ${R} 0 0 1 ${xe} ${ye}`} fill="none" stroke="var(--paper-2)" strokeWidth="16" strokeLinecap="round"/>
      <path d={`M ${x0} ${y0} A ${R} ${R} 0 0 1 ${xa} ${ya}`} fill="none" stroke="var(--c2)" strokeWidth="16" strokeLinecap="round"/>
      <path d={`M ${x0} ${y0} A ${R} ${R} 0 0 1 ${xe} ${ye}`} fill="none" stroke="var(--ink)" strokeWidth="1.5"/>
      {/* needle */}
      <line x1={cx} y1={cy} x2={cx + (R - 6) * Math.cos(a)} y2={cy + (R - 6) * Math.sin(a)}
            stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round"/>
      <circle cx={cx} cy={cy} r="6" fill="var(--c4)" stroke="var(--ink)" strokeWidth="1.5"/>
      <text x={cx} y={cy - 28} textAnchor="middle" fontFamily="Bricolage Grotesque" fontSize="28" fontWeight="700" fill="var(--ink)">
        {Math.round(rate*100)}%
      </text>
      <text x={cx} y={cy - 12} textAnchor="middle" fontFamily="DM Sans" fontSize="10.5" fontWeight="600" letterSpacing="1.5" fill="var(--ink-3)">SAVED</text>
    </svg>
  );
};

window.MoneyRiver = MoneyRiver;
window.SpendingGarden = SpendingGarden;
window.CalendarHeatmap = CalendarHeatmap;
window.CoinStackBars = CoinStackBars;
window.TrendLines = TrendLines;
window.CategoryBars = CategoryBars;
window.Sparkline = Sparkline;
window.Donut = Donut;
window.SavingsArc = SavingsArc;
