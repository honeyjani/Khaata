// onboarding.jsx — welcome → upload one or more GPay PDFs → per-file report

const Onboarding = ({ onDone, hasData }) => {
  const [step, setStep] = React.useState(0);
  const [name, setName] = React.useState(window.USER_NAME || '');
  const [result, setResult] = React.useState(null);

  async function saveName() {
    try { await Store.setSettings({ name: name.trim() }); } catch {}
    setStep(1);
  }

  return (
    <div className="onb-shell" data-screen-label="00 Onboarding">
      <div className="onb-card paper-noise">
        <OnbSidePanel step={step}/>
        <div className="onb-body">
          <div className="row between" style={{ marginBottom:4 }}>
            <div className="step-dots">{[0,1,2].map(i=><span key={i} className={`step-dot ${step===i?'active':step>i?'done':''}`}/>)}</div>
            {hasData && <button className="btn btn-ghost btn-sm" onClick={onDone}>Back to dashboard →</button>}
          </div>
          {step===0 && <Welcome name={name} setName={setName} onNext={saveName} onRestored={onDone}/>}
          {step===1 && <UploadStatement onDone={r=>{ setResult(r); setStep(2); }} onBack={()=>setStep(0)}/>}
          {step===2 && <UploadReport name={name} result={result} onMore={()=>setStep(1)} onDone={onDone}/>}
        </div>
      </div>
    </div>
  );
};

const OnbSidePanel = ({ step }) => (
  <div className="onb-side paper-noise">
    <div className="row gap-3" style={{ marginBottom:28 }}>
      <Ill.Logo size={32}/>
      <div className="font-display" style={{ fontSize:22, fontWeight:800, letterSpacing:'-.03em' }}>khaata<span style={{ color:'var(--c1)' }}>.</span></div>
    </div>
    <h1 className="font-display" style={{ fontSize:40, lineHeight:1.02, marginBottom:14 }}>
      Your money,<br/>
      <span style={{ position:'relative', display:'inline-block' }}>told warmly
        <svg style={{ position:'absolute', left:-4, right:-4, bottom:-6, width:'calc(100% + 8px)' }} height="12" viewBox="0 0 200 12" preserveAspectRatio="none">
          <path d="M2 8 Q 60 2, 100 6 T 198 5" stroke="var(--c1)" strokeWidth="3" fill="none" strokeLinecap="round"/>
        </svg>
      </span>.
    </h1>
    <p style={{ color:'var(--ink-2)', maxWidth:340, fontSize:15 }}>Drop in your GPay statement PDFs. khaata reads every transaction, sorts your spending into categories, and keeps a separate ledger of money between you and people.</p>
    <div className="onb-buddy" style={{ position:'absolute', right:18, bottom:14, opacity:.95 }}><Ill.MoneyBuddy size={120} mood={step>=2?'happy':'calm'}/></div>
    <div className="onb-sticker" style={{ position:'absolute', top:110, right:24, transform:'rotate(6deg)' }}>
      <div className="card-flat" style={{ background:'var(--c4)', padding:'6px 10px', fontFamily:'Caveat', fontWeight:700, fontSize:18, lineHeight:1, borderRadius:8, boxShadow:'var(--shadow-1)' }}>saved in your browser</div>
    </div>
    <div className="onb-sprig" style={{ position:'absolute', top:-8, right:-8, opacity:.65 }}><Ill.Sprig size={86}/></div>
  </div>
);

const Welcome = ({ name, setName, onNext, onRestored }) => (
  <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:18 }}>
    <span className="label">Step 1 of 2 · Welcome</span>
    <h2 className="font-display" style={{ fontSize:30 }}>Let's set up your khaata.</h2>
    <p style={{ color:'var(--ink-2)', maxWidth:460 }}>By the end you'll see where your money went, and how much went to and came from people.</p>
    <div className="col gap-3" style={{ marginTop:6 }}>
      <Feature emoji="🧾" title="Read your GPay statements" desc="Upload one or several PDFs at once. Overlapping statements are merged without double counting."/>
      <Feature emoji="🪴" title="See your spending" desc="Shops, bills and subscriptions, grouped into categories and compared with last month."/>
      <Feature emoji="👥" title="People, kept separate" desc="Money sent to friends and family isn't counted as spending. It goes in its own ledger."/>
    </div>
    <div className="col gap-2" style={{ marginTop:4 }}>
      <label className="label" htmlFor="onb-name">What should I call you? (optional)</label>
      <input id="onb-name" type="text" value={name} onChange={e=>setName(e.target.value)} placeholder="Your first name" autoComplete="given-name"
        onKeyDown={e=>e.key==='Enter'&&onNext()}
        style={{ font:'inherit', fontSize:16, padding:'12px 14px', border:'1.5px solid var(--ink)', borderRadius:'var(--r-md)', background:'var(--paper)', color:'var(--ink)', boxShadow:'var(--shadow-1)', outline:'none' }}/>
    </div>
    <div className="row gap-3" style={{ marginTop:8 }}>
      <button className="btn btn-primary" onClick={onNext}>Continue <ArrowRight/></button>
      <RestoreBackup onDone={onRestored}/>
    </div>
  </div>
);

// For a new browser/device: bring in a file made with Settings → Export backup.
const RestoreBackup = ({ onDone }) => {
  const ref = React.useRef(null);
  const [msg, setMsg] = React.useState('');
  async function pick(e) {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setMsg('Restoring…');
    try {
      await Store.importBackup(f);
      if (Store.missingCount() > 0) Store.categorizeMissing().then(() => Store.reload()).catch(() => {});
      onDone();
    } catch (err) { setMsg(err.message || 'Could not read that backup file.'); }
  }
  return (
    <>
      <button className="btn btn-ghost" onClick={() => ref.current?.click()}>Restore from a backup</button>
      <input ref={ref} type="file" accept="application/json,.json" style={{ display:'none' }} onChange={pick}/>
      {msg && <span style={{ fontSize:13, color:'var(--ink-3)', alignSelf:'center' }}>{msg}</span>}
    </>
  );
};

const Feature = ({ emoji, title, desc }) => (
  <div className="row gap-3" style={{ alignItems:'flex-start' }}>
    <div style={{ width:38, height:38, borderRadius:10, flex:'none', border:'1.25px solid var(--ink)', background:'var(--paper-2)', display:'grid', placeItems:'center', fontSize:18 }}>{emoji}</div>
    <div><div style={{ fontWeight:700, fontSize:15 }}>{title}</div><div style={{ color:'var(--ink-3)', fontSize:13.5 }}>{desc}</div></div>
  </div>
);

const UploadStatement = ({ onDone, onBack }) => {
  const [files, setFiles] = React.useState([]);
  const [processing, setProcessing] = React.useState(false);
  const [error, setError] = React.useState('');
  const [steps, setSteps] = React.useState([]);   // [{text, state: 'active'|'done'|'skip'}]
  const ai = window.AI_STATUS || {};

  const addFiles = (list) => {
    const pdfs = Array.from(list).filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
    if (pdfs.length < list.length) setError('Only PDF files can be added.'); else setError('');
    setFiles(prev => { const names = new Set(prev.map(f => f.name + f.size)); return [...prev, ...pdfs.filter(f => !names.has(f.name + f.size))]; });
  };

  async function handleUpload() {
    if (!files.length) { setError('Add at least one statement PDF.'); return; }
    setProcessing(true); setError('');
    const list = [];
    const push = (text) => { list.forEach(s => { if (s.state === 'active') s.state = 'done'; }); list.push({ text, state:'active' }); setSteps([...list]); };
    const finish = () => { list.forEach(s => { if (s.state === 'active') s.state = 'done'; }); setSteps([...list]); };
    try {
      push(`Reading ${files.length} PDF${files.length > 1 ? 's' : ''}…`);
      const r = await Store.addStatements(files);
      const ok = r.files.filter(f => !f.error);
      const found = ok.reduce((a, f) => a + f.transactions, 0), added = ok.reduce((a, f) => a + f.added, 0);
      list[list.length-1].text = `Read ${ok.length} of ${files.length} file${files.length > 1 ? 's' : ''}: ${added} new transaction${added === 1 ? '' : 's'}${found > added ? `, ${found - added} already loaded (skipped)` : ''}`;
      if (r.names_to_categorize > 0) {
        push(`Sorting ${r.names_to_categorize} new payee${r.names_to_categorize > 1 ? 's' : ''} into categories${ai.enabled ? ' (AI, can take up to a minute)' : ''}…`);
        r.categorization = await Store.categorizeMissing();
        list[list.length-1].text = `Sorted ${r.names_to_categorize} new payee${r.names_to_categorize > 1 ? 's' : ''} into categories`;
      }
      push('Updating your dashboard…');
      await Store.load();
      finish();
      setTimeout(() => onDone(r), 400);
    } catch (e) {
      list.forEach(s => { if (s.state === 'active') s.state = 'skip'; }); setSteps([...list]);
      setError(e.message);
      setProcessing(false);
      Store.load().catch(() => {});   // files that did go in are still shown
    }
  }

  return (
    <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:14, flex:1 }}>
      <span className="label">Step 2 of 2 · Upload</span>
      <h2 className="font-display" style={{ fontSize:26 }}>Drop your statements.</h2>
      <p style={{ color:'var(--ink-3)' }}>In GPay: profile → Settings → Transaction history → Get statement → download the PDF. You can add several at once.</p>
      <div onClick={()=>!processing && document.getElementById('khaata-file').click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{ e.preventDefault(); if(!processing) addFiles(e.dataTransfer.files); }}
        style={{ border:'2px dashed var(--ink)', borderRadius:'var(--r-md)', background:files.length?'color-mix(in oklab, var(--c2) 12%, var(--paper))':'var(--paper-2)', padding:22, textAlign:'center', fontWeight:600, color:'var(--ink-2)', cursor:'pointer' }}>
        <div style={{ fontSize:28, marginBottom:6 }}>📥</div>
        Drag PDFs here, or click to browse
      </div>
      <input id="khaata-file" type="file" accept=".pdf,application/pdf" multiple style={{ display:'none' }} onChange={e=>{ addFiles(e.target.files); e.target.value=''; }}/>
      {files.length > 0 && (
        <div className="col gap-2">
          {files.map((f,i) => (
            <div key={f.name+f.size} className="row between" style={{ fontSize:13.5, padding:'6px 10px', border:'1px solid var(--line-soft)', borderRadius:'var(--r-sm)', background:'var(--paper)' }}>
              <span>📄 {f.name} <span style={{ color:'var(--ink-4)' }}>· {(f.size/1024).toFixed(0)} KB</span></span>
              {!processing && <button className="btn btn-ghost btn-sm" aria-label={`Remove ${f.name}`} onClick={()=>setFiles(files.filter((_,j)=>j!==i))}>✕</button>}
            </div>
          ))}
        </div>
      )}
      <div style={{ fontSize:12.5, color:'var(--ink-3)' }}>
        {ai.enabled
          ? '✓ Gemini is on: shops the built-in rules don\'t recognise get categorised by AI. Only shop and payee names are sent, never amounts or dates.'
          : 'Gemini is off (no GEMINI_API_KEY in backend/.env). Shops the built-in rules don\'t recognise will go under "Other" until you set a category.'}
      </div>
      {steps.length > 0 && (
        <div className="col gap-2" aria-live="polite" style={{ fontSize:13.5 }}>
          {steps.map((s, i) => (
            <div key={i} className="row gap-2" style={{ color: s.state === 'active' ? 'var(--ink)' : 'var(--ink-3)', fontWeight: s.state === 'active' ? 600 : 400 }}>
              <span style={{ width:18, textAlign:'center', flex:'none' }}>
                {s.state === 'done' ? '✓' : s.state === 'skip' ? '✕' : <span className="spinner"/>}
              </span>
              {s.text}
            </div>
          ))}
        </div>
      )}
      {error && <div style={{ color:'var(--c6)', fontSize:13, fontWeight:600, whiteSpace:'pre-wrap' }}>{error}</div>}
      <div className="row between" style={{ marginTop:'auto', paddingTop:12 }}>
        <button className="btn btn-ghost" onClick={onBack} disabled={processing}>← Back</button>
        <button className="btn btn-primary" onClick={handleUpload} disabled={processing || !files.length}>
          {processing?'Reading…':<>Read {files.length||''} statement{files.length===1?'':'s'} <ArrowRight/></>}
        </button>
      </div>
    </div>
  );
};

const UploadReport = ({ name, result, onMore, onDone }) => {
  const files = result?.files || [];
  const ok = files.filter(f => !f.error);
  const cat = result?.categorization || {};
  return (
    <div className="fade-up col" style={{ flex:1, gap:14 }}>
      <div className="row gap-3"><Ill.MoneyBuddy size={72} mood="happy"/>
        <h2 className="font-display" style={{ fontSize:28 }}>{name?`Done, ${niceName(name)}.`:'Done.'}</h2>
      </div>
      <div className="col gap-2">
        {files.map(f => (
          <div key={f.file} style={{ padding:'10px 12px', border:'1.25px solid var(--line-soft)', borderRadius:'var(--r-md)', background:'var(--paper)', fontSize:13.5 }}>
            <div style={{ fontWeight:700 }}>{f.error ? '⚠️' : '✓'} {f.file}</div>
            {f.error ? <div style={{ color:'var(--c6)' }}>{f.error}</div> : (
              <>
                <div style={{ color:'var(--ink-2)' }}>
                  {f.transactions} transactions{f.period_start ? `, ${isoToShort(f.period_start, true)} – ${isoToShort(f.period_end, true)}` : ''}.
                  {' '}<b>{f.added} new</b>{f.duplicates ? `, ${f.duplicates} already loaded (skipped)` : ''}.
                </div>
                {(f.warnings||[]).map((w,i) => <div key={i} style={{ color:'var(--ink-3)', fontSize:12.5 }}>Note: {w}</div>)}
              </>
            )}
          </div>
        ))}
      </div>
      {ok.length > 0 && (
        <div style={{ fontSize:12.5, color:'var(--ink-3)' }}>
          {result.total_transactions} transactions saved in this browser.
          {(cat.rule||cat.ai||cat.heuristic) ? ` New names categorised: ${cat.rule||0} by rules, ${cat.ai||0} by AI, ${cat.heuristic||0} guessed as people/other.` : ''}
          {cat.ai_error ? ` AI was unavailable (${cat.ai_error}), so some shops may be under "Other".` : ''}
        </div>
      )}
      <div className="row between" style={{ marginTop:'auto', paddingTop:12 }}>
        <button className="btn btn-ghost" onClick={onMore}>+ Add more files</button>
        <button className="btn btn-primary" onClick={onDone} disabled={!Store.hasData()}>Open my dashboard <ArrowRight/></button>
      </div>
    </div>
  );
};

const ArrowRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
    <path d="M5 12 H19 M14 6 L20 12 L14 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

window.Onboarding = Onboarding;
window.ArrowRight = ArrowRight;
