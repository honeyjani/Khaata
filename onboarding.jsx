// onboarding.jsx — welcome → API key → connect source → processing → done

const Onboarding = ({ onDone }) => {
  const [step, setStep] = React.useState(0);
  const [picked, setPicked] = React.useState('pdf');
  const [name, setName] = React.useState('');
  const [apiKey, setApiKey] = React.useState(AI_CONFIG.getKey()||'');
  const [pct, setPct] = React.useState(0);
  const [status, setStatus] = React.useState('');
  const [error, setError] = React.useState('');
  const [parsedData, setParsedData] = React.useState(null);

  return (
    <div className="onb-shell" data-screen-label="00 Onboarding">
      <div className="onb-card paper-noise">
        <OnbSidePanel step={step}/>
        <div className="onb-body">
          <div className="row between" style={{ marginBottom:4 }}>
            <div className="step-dots">{[0,1,2,3,4].map(i=><span key={i} className={`step-dot ${step===i?'active':step>i?'done':''}`}/>)}</div>
            <button className="btn btn-ghost btn-sm" onClick={()=>onDone(name,null)}>Skip demo →</button>
          </div>
          {step===0 && <Welcome name={name} setName={setName} onNext={()=>setStep(1)}/>}
          {step===1 && <SetupAPIKey apiKey={apiKey} setApiKey={setApiKey} onNext={()=>setStep(2)} onBack={()=>setStep(0)}/>}
          {step===2 && <ChooseSource picked={picked} onPick={setPicked} onNext={()=>setStep(3)} onBack={()=>setStep(1)}/>}
          {step===3 && <UploadStatement picked={picked} name={name} onDone={d=>{setParsedData(d);setStep(4);}} onBack={()=>setStep(2)}/>}
          {step===4 && <ReadyToGo name={name} onDone={()=>onDone(name,parsedData)}/>}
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
    <p style={{ color:'var(--ink-2)', maxWidth:340, fontSize:15 }}>Drop in your GPay statement PDF. khaata. reads it with AI, categorizes every chai-bill, and shows you who owes who.</p>
    <div className="onb-buddy" style={{ position:'absolute', right:18, bottom:14, opacity:.95 }}><Ill.MoneyBuddy size={120} mood={step>=3?'happy':'calm'}/></div>
    <div className="onb-sticker" style={{ position:'absolute', top:110, right:24, transform:'rotate(6deg)' }}>
      <div className="card-flat" style={{ background:'var(--c4)', padding:'6px 10px', fontFamily:'Caveat', fontWeight:700, fontSize:18, lineHeight:1, borderRadius:8, boxShadow:'var(--shadow-1)' }}>read-only ✓</div>
    </div>
    <div className="onb-sticker" style={{ position:'absolute', top:220, right:64, transform:'rotate(-4deg)' }}>
      <div className="card-flat" style={{ background:'var(--paper)', padding:'6px 10px', fontFamily:'Caveat', fontWeight:700, fontSize:18, lineHeight:1, borderRadius:8, boxShadow:'var(--shadow-1)' }}>never sells data</div>
    </div>
    <div className="onb-sprig" style={{ position:'absolute', top:-8, right:-8, opacity:.65 }}><Ill.Sprig size={86}/></div>
  </div>
);

const Welcome = ({ name, setName, onNext }) => (
  <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:18 }}>
    <span className="label">Step 1 of 4 · Welcome</span>
    <h2 className="font-display" style={{ fontSize:30 }}>Let's set up your khaata.</h2>
    <p style={{ color:'var(--ink-2)', maxWidth:460 }}>Three minutes, no boring forms. By the end you'll see where your money goes — and who owes you.</p>
    <div className="col gap-3" style={{ marginTop:6 }}>
      <Feature emoji="🧾" title="Read your GPay statement" desc="Upload PDF — parsed locally, never uploaded to any server."/>
      <Feature emoji="🪴" title="Watch your spending garden grow" desc="Each category becomes a plant. Bigger plant = more rupees."/>
      <Feature emoji="👥" title="People ledger" desc="See exactly who you've sent money to and who still owes you."/>
    </div>
    <div className="col gap-2" style={{ marginTop:4 }}>
      <label className="label" htmlFor="onb-name">What should I call you?</label>
      <input id="onb-name" type="text" value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Honey" autoComplete="given-name"
        style={{ font:'inherit', fontSize:16, padding:'12px 14px', border:'1.5px solid var(--ink)', borderRadius:'var(--r-md)', background:'var(--paper)', color:'var(--ink)', boxShadow:'var(--shadow-1)', outline:'none' }}/>
    </div>
    <div className="row gap-3" style={{ marginTop:8 }}>
      <button className="btn btn-primary" onClick={onNext}>Get started <ArrowRight/></button>
      <div className="font-hand" style={{ fontSize:18, color:'var(--ink-3)' }}>← takes about 3 min</div>
    </div>
  </div>
);

const Feature = ({ emoji, title, desc }) => (
  <div className="row gap-3" style={{ alignItems:'flex-start' }}>
    <div style={{ width:38, height:38, borderRadius:10, flex:'none', border:'1.25px solid var(--ink)', background:'var(--paper-2)', display:'grid', placeItems:'center', fontSize:18 }}>{emoji}</div>
    <div><div style={{ fontWeight:700, fontSize:15 }}>{title}</div><div style={{ color:'var(--ink-3)', fontSize:13.5 }}>{desc}</div></div>
  </div>
);

const SetupAPIKey = ({ apiKey, setApiKey, onNext, onBack }) => {
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState('');
  const saved = AI_CONFIG.getKey();

  async function handleNext() {
    const k = apiKey.trim();
    if (!k) { setError('Please enter your Gemini API key.'); return; }
    setChecking(true); setError('');
    try {
      await AI_CONFIG.validateKey(k);
      onNext();
    } catch(e) {
      if (e.message === 'INVALID_API_KEY') setError('Invalid key — make sure you copied the full key from aistudio.google.com.');
      else if (e.message.includes('Network')) setError('Could not reach Google. Check your internet and try again.');
      else setError(`Error: ${e.message}`);
    }
    setChecking(false);
  }

  return (
    <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:14, flex:1 }}>
      <span className="label">Step 2 of 4 · AI setup</span>
      <h2 className="font-display" style={{ fontSize:26 }}>Connect your AI.</h2>
      <p style={{ color:'var(--ink-3)', maxWidth:440 }}>khaata. uses Gemini AI (Google) — completely free, no credit card, no limits for personal use.</p>
      {saved ? (
        <div className="row gap-3" style={{ padding:'12px 14px', background:'color-mix(in oklab, var(--c2) 18%, var(--paper))', border:'1.25px solid var(--ink)', borderRadius:'var(--r-md)' }}>
          <div style={{ fontSize:18 }}>✓</div>
          <div><div style={{ fontWeight:700 }}>API key already saved</div><div style={{ fontSize:12.5, color:'var(--ink-3)' }}>From your last session</div></div>
          <button className="btn btn-sm btn-ghost" style={{ marginLeft:'auto' }} onClick={()=>{ AI_CONFIG.clearKey(); setApiKey(''); }}>Change</button>
        </div>
      ) : (
        <>
          <div className="col gap-2">
            <div className="row gap-2" style={{ fontSize:13, color:'var(--ink-2)' }}><span>1.</span><span>Go to <b>aistudio.google.com</b> → Sign in with Google</span></div>
            <div className="row gap-2" style={{ fontSize:13, color:'var(--ink-2)' }}><span>2.</span><span>Click <b>Get API key</b> → Create API key</span></div>
            <div className="row gap-2" style={{ fontSize:13, color:'var(--ink-2)' }}><span>3.</span><span>Copy and paste below — free forever, no credit card</span></div>
          </div>
          <input type="password" value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder="AIza..."
            style={{ font:'inherit', fontSize:14, padding:'12px 14px', border:`1.5px solid ${error?'var(--c6)':'var(--ink)'}`, borderRadius:'var(--r-md)', background:'var(--paper)', color:'var(--ink)', boxShadow:'var(--shadow-1)', outline:'none' }}/>
          {error && <div style={{ color:'var(--c6)', fontSize:13 }}>{error}</div>}
        </>
      )}
      <div className="row between" style={{ marginTop:'auto', paddingTop:12 }}>
        <button className="btn btn-ghost" onClick={onBack}>← Back</button>
        {saved ? <button className="btn btn-primary" onClick={onNext}>Continue <ArrowRight/></button>
               : <button className="btn btn-primary" onClick={handleNext} disabled={checking}>{checking?'Checking…':<>Verify & continue <ArrowRight/></>}</button>}
      </div>
    </div>
  );
};

const ChooseSource = ({ picked, onPick, onNext, onBack }) => (
  <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:14, flex:1 }}>
    <span className="label">Step 3 of 4 · Connect</span>
    <h2 className="font-display" style={{ fontSize:26 }}>Where should we look?</h2>
    <div className="grid" style={{ gridTemplateColumns:'1fr 1fr', gap:12, marginTop:4 }}>
      {SOURCES.map(s => (
        <button key={s.id} className={`source-tile ${picked===s.id?'selected':''}`} onClick={()=>onPick(s.id)}>
          <div className="src-icon"><Ill.SrcIcon id={s.icon}/></div>
          <div style={{ minWidth:0 }}>
            <div className="row gap-2" style={{ flexWrap:'wrap' }}>
              <div style={{ fontWeight:700, fontSize:14.5 }}>{s.name}</div>
              {s.tag && <span className="chip chip-soft" style={{ padding:'2px 8px', fontSize:10.5 }}>{s.tag}</span>}
            </div>
            <div style={{ color:'var(--ink-3)', fontSize:12.5, marginTop:4 }}>{s.desc}</div>
          </div>
        </button>
      ))}
    </div>
    <div className="row between" style={{ marginTop:'auto', paddingTop:12 }}>
      <button className="btn btn-ghost" onClick={onBack}>← Back</button>
      <button className="btn btn-primary" onClick={onNext}>Continue with {SOURCES.find(s=>s.id===picked)?.name} <ArrowRight/></button>
    </div>
  </div>
);

const UploadStatement = ({ picked, name, onDone, onBack }) => {
  const [file, setFile] = React.useState(null);
  const [text, setText] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [processing, setProcessing] = React.useState(false);
  const [pct, setPct] = React.useState(0);
  const [error, setError] = React.useState('');
  const isPDF = ['pdf','bank','phonepe'].includes(picked);

  async function handleAnalyze() {
    if (!file && !text.trim()) { setError('Please upload a file or paste your transactions.'); return; }
    setProcessing(true); setError(''); setPct(5);
    try {
      let raw = '';
      if (file) { setStatus('Reading PDF…'); setPct(10); const r = await PDFParser.extractText(file); raw = r.fullText; }
      else raw = text;
      setStatus('Cleaning text…'); setPct(20);
      const clean = Normalizer.clean(raw);
      setStatus('Parsing with AI…'); setPct(30);
      const txns = await AIParser.parseTransactions(clean, msg=>{ setStatus(msg); setPct(p=>Math.min(p+8,65)); });
      if (!txns.length) throw new Error('No transactions found. Make sure the PDF contains transaction history.');
      setStatus(`Categorizing ${txns.length} transactions…`); setPct(70);
      const cat = await AICategorizer.categorize(txns, msg=>setStatus(msg));
      setStatus('Computing stats…'); setPct(85);
      const rec = AIRecurring.detectRecurring(cat);
      const state = Store.populate({ transactions:cat, recurring:rec, userName:name });
      Storage.save(state);
      setStatus('Writing insights…'); setPct(92);
      AIInsights.generateInsights({ ...state, userName:name }).then(i=>Store.setInsights(i)).catch(()=>{});
      setPct(100); setStatus(`Done! ${cat.length} transactions loaded.`);
      setTimeout(()=>onDone(state), 500);
    } catch(e) {
      setError(e.message==='NO_API_KEY'?'No API key — go back and add one.':e.message);
      setProcessing(false); setPct(0);
    }
  }

  return (
    <div className="fade-up" style={{ display:'flex', flexDirection:'column', gap:14, flex:1 }}>
      <span className="label">Step 4 of 4 · Upload</span>
      <h2 className="font-display" style={{ fontSize:26 }}>{isPDF?'Drop your statement.':'Paste your transactions.'}</h2>
      <p style={{ color:'var(--ink-3)' }}>{isPDF?'GPay: Transaction history → ⋮ → Get Statement → Download PDF. Parsed locally.':'Copy your GPay SMS messages and paste below.'}</p>
      {isPDF ? (
        <>
          <div onClick={()=>document.getElementById('khaata-file').click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f){setFile(f);setError('');} }}
            style={{ border:'2px dashed var(--ink)', borderRadius:'var(--r-md)', background:file?'color-mix(in oklab, var(--c2) 12%, var(--paper))':'var(--paper-2)', padding:22, textAlign:'center', fontWeight:600, color:'var(--ink-2)', cursor:'pointer' }}>
            <div style={{ fontSize:28, marginBottom:6 }}>{file?'✅':'📥'}</div>
            {file?file.name:'Drag PDF here, or click to browse'}
          </div>
          <input id="khaata-file" type="file" accept=".pdf" style={{ display:'none' }} onChange={e=>{const f=e.target.files[0];if(f){setFile(f);setError('');}}}/>
        </>
      ) : (
        <textarea value={text} onChange={e=>setText(e.target.value)} placeholder={"₹450 paid to Swiggy via GPay on 12-May\n₹1200 paid to Amazon on 13-May\n..."}
          style={{ font:'inherit', fontSize:13, fontFamily:'monospace', minHeight:120, padding:12, border:'1.5px solid var(--ink)', borderRadius:'var(--r-md)', background:'var(--paper-2)', color:'var(--ink)', resize:'vertical', outline:'none' }}/>
      )}
      {processing && (
        <div>
          <div className="proc-bar" style={{ marginBottom:8 }}>
            <div style={{ position:'absolute', inset:0, background:'var(--paper-2)', width:(100-pct)+'%', right:0, left:'auto', zIndex:1 }}/>
          </div>
          <div style={{ fontSize:13, color:'var(--ink-3)' }}>{status}</div>
        </div>
      )}
      {error && <div style={{ color:'var(--c6)', fontSize:13, fontWeight:600 }}>{error}</div>}
      {!processing && status && !error && <div style={{ fontSize:13, color:'var(--c2)', fontWeight:600 }}>{status}</div>}
      <div className="row between" style={{ marginTop:'auto', paddingTop:12 }}>
        <button className="btn btn-ghost" onClick={onBack} disabled={processing}>← Back</button>
        <button className="btn btn-primary" onClick={handleAnalyze} disabled={processing}>
          {processing?'Analyzing…':<>Analyze {file?file.name:'transactions'} <ArrowRight/></>}
        </button>
      </div>
    </div>
  );
};

const ReadyToGo = ({ name, onDone }) => (
  <div className="fade-up center col" style={{ flex:1, gap:14, textAlign:'center' }}>
    <Ill.MoneyBuddy size={120} mood="happy"/>
    <h2 className="font-display" style={{ fontSize:30 }}>{name?`You're all set, ${name}.`:`You're all set.`}</h2>
    <p style={{ color:'var(--ink-2)', maxWidth:420 }}>Transactions parsed. Categories assigned. People ledger ready. Let's see your money story.</p>
    <button className="btn btn-primary" style={{ marginTop:8 }} onClick={onDone}>Open my dashboard <ArrowRight/></button>
  </div>
);

const ArrowRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
    <path d="M5 12 H19 M14 6 L20 12 L14 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

window.Onboarding = Onboarding;
window.ArrowRight = ArrowRight;
