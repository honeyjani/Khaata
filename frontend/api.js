// api.js — the visitor's data lives HERE, in this browser (localStorage). The server stores nothing: every
// request carries the data it needs. Screens read the results through window globals set by Store.sync().

const LS_DATA = 'khaata_data_v1';
const LS_KEY = 'khaata_access_key';

// ---------- local data ----------
const Local = (() => {
  const blank = () => ({ transactions: [], categories: {}, uploads: [], settings: { name: '', income: 0 } });
  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(LS_DATA) || 'null');
      return d && Array.isArray(d.transactions) ? { ...blank(), ...d, settings: { ...blank().settings, ...(d.settings || {}) } } : blank();
    } catch { return blank(); }
  }
  function write(d) {
    try { localStorage.setItem(LS_DATA, JSON.stringify(d)); }
    catch (e) { alert('Your browser is out of storage space for khaata. Export a backup, then delete old data.'); throw e; }
  }
  return { read, write, clear: () => localStorage.removeItem(LS_DATA), blank };
})();

// ---------- server calls ----------
const API = (() => {
  async function req(method, path, body, isForm) {
    const opts = { method, headers: {} };
    const key = localStorage.getItem(LS_KEY);
    if (key) opts.headers['X-Khaata-Key'] = key;
    if (body !== undefined) {
      if (isForm) opts.body = body;
      else { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
    }
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) window.dispatchEvent(new Event('khaata:locked'));
      const d = data.detail;
      const err = new Error(typeof d === 'string' ? d : (d?.files ? d.files.map(f => `${f.file}: ${f.error}`).join('\n') : `Request failed (${res.status})`));
      err.status = res.status; err.data = data;
      throw err;
    }
    return data;
  }
  return {
    get: (p) => req('GET', p),
    post: (p, b) => req('POST', p, b),
    parse: (files) => { const fd = new FormData(); for (const f of files) fd.append('files', f); return req('POST', '/api/parse', fd, true); },
    setKey: (k) => k ? localStorage.setItem(LS_KEY, k) : localStorage.removeItem(LS_KEY),
    hasKey: () => !!localStorage.getItem(LS_KEY),
  };
})();

// ---------- store: local data + computed dashboard ----------
const Store = (() => {
  let state = null;
  let aiStatus = { enabled: false };
  const listeners = [];

  const payload = (d = Local.read()) => ({
    transactions: d.transactions,
    categories: Object.fromEntries(Object.entries(d.categories).map(([m, c]) => [m, c.category])),
    periods: d.uploads.map(u => ({ start: u.start, end: u.end })),
    income: Number(d.settings.income) || 0,
  });
  const missingNames = (d = Local.read()) =>
    [...new Set(d.transactions.filter(t => t.kind !== 'self' && !d.categories[t.merchant]).map(t => t.merchant))];

  function sync(s, d) {
    const empty = !s || s.empty;
    Object.assign(window, {
      HAS_DATA: !empty,
      MONTHS: s?.months || [],
      MONTH: empty ? null : s.month,
      COMPARE_LABEL: empty ? '' : (s.compare_label || ''),
      SPEND_BY_CAT: empty ? {} : s.spend_by_cat,
      PREV_SPEND_BY_CAT: empty ? {} : (s.prev?.spend_by_cat_same_days || {}),
      TOTAL_SPEND: empty ? 0 : s.spent,
      PREV_TOTAL: empty ? 0 : (s.prev?.spent_same_days || 0),
      HAS_PREV: !empty && !!s.prev,
      SENT_TO_PEOPLE: empty ? 0 : s.sent_to_people,
      PREV_SENT_TO_PEOPLE: empty ? 0 : (s.prev?.sent_to_people_same_days || 0),
      RECEIVED_FROM_PEOPLE: empty ? 0 : s.received_from_people,
      REFUNDS: empty ? 0 : s.refunds,
      PAYMENTS_COUNT: empty ? 0 : s.payments_count,
      TXN_COUNT: empty ? 0 : s.transactions_count,
      INCOME_MONTHLY: Number(d.settings.income) || 0,
      SAVED: empty ? 0 : (s.left ?? 0),
      SAVINGS_RATE: empty ? 0 : (s.left_rate ?? 0),
      DAILY_SPEND: empty ? [] : s.daily,
      DAILY_AVG: empty ? 0 : s.daily_avg,
      NO_SPEND_DAYS: empty ? 0 : s.no_spend_days,
      MONTHLY_HISTORY: empty ? [] : s.history,
      TOP_MERCHANTS: empty ? [] : s.top_merchants,
      RECURRING: empty ? [] : s.recurring,
      RECURRING_TOTAL: empty ? 0 : s.recurring_monthly,
      PEOPLE_LEDGER: empty ? [] : s.people,
      AI_INSIGHTS: empty ? [] : s.insights,
      AI_STATUS: s?.ai || aiStatus,
      USER_NAME: d.settings.name || '',
    });
  }

  async function load(month) {
    const d = Local.read();
    state = d.transactions.length
      ? await API.post('/api/dashboard', { ...payload(d), month: month || undefined })
      : { empty: true, months: [], ai: aiStatus };
    if (state.ai) aiStatus = state.ai;
    sync(state, d);
    listeners.forEach(fn => fn(state));
    return state;
  }
  const reload = () => load(state?.month?.key);

  // Upload: parse PDFs on the server, merge into local data (dedupe by UPI id). Returns per-file report.
  // One request per file: hosting limits a request body to ~4.5 MB.
  async function addStatements(files) {
    const r = { files: [], transactions: [] };
    for (const f of files) {
      try { const x = await API.parse([f]); r.files.push(...x.files); r.transactions.push(...x.transactions); }
      catch (e) {
        if (e.status === 401) throw e;
        r.files.push(...(e.data?.detail?.files || [{ file: f.name, error: e.message }]));
      }
    }
    if (!r.files.some(f => !f.error)) {
      const err = new Error(r.files.map(f => `${f.file}: ${f.error}`).join('\n')); err.data = r; throw err;
    }
    const d = Local.read();
    const have = new Set(d.transactions.map(t => t.key));
    const byFile = {};
    for (const t of r.transactions) {
      const f = (byFile[t.source_file] ||= { added: 0, duplicates: 0 });
      if (have.has(t.key)) { f.duplicates++; continue; }
      have.add(t.key); d.transactions.push(t); f.added++;
    }
    for (const f of r.files) {
      if (f.error) continue;
      Object.assign(f, byFile[f.file] || { added: 0, duplicates: 0 });
      if (f.period_start) d.uploads.push({ file: f.file, start: f.period_start, end: f.period_end });
    }
    Local.write(d);
    return { files: r.files, names_to_categorize: missingNames(d).length, total_transactions: d.transactions.length };
  }

  // Ask the server for categories of payees we don't have yet. Never overwrites the user's own choices.
  async function categorizeMissing() {
    const names = missingNames();
    if (!names.length) return null;
    const r = await API.post('/api/categorize', { names });
    const d = Local.read();
    for (const [n, c] of Object.entries(r.categories)) if (!d.categories[n]) d.categories[n] = c;
    Local.write(d);
    return r.report;
  }

  function setCategory(merchant, category) {
    const d = Local.read(); d.categories[merchant] = { category, source: 'user' }; Local.write(d);
    return reload();
  }
  function setSettings(patch) {
    const d = Local.read(); d.settings = { ...d.settings, ...patch }; Local.write(d);
    return reload();
  }
  function clearAll() { Local.clear(); return load(); }

  const transactions = (filters) => API.post('/api/transactions', { ...payload(), ...filters });
  const aiNotes = (month) => API.post('/api/insights/ai', { ...payload(), month });

  // ---------- backup ----------
  function exportBackup() {
    const d = Local.read();
    const blob = new Blob([JSON.stringify({ app: 'khaata', version: 1, exported_at: new Date().toISOString(), ...d })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `khaata-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // Merges a backup into what's here: union of transactions (by key); your own category choices win.
  async function importBackup(file) {
    const b = JSON.parse(await file.text());
    if (b.app !== 'khaata' || !Array.isArray(b.transactions)) throw new Error('This is not a khaata backup file.');
    const d = Local.read();
    const have = new Set(d.transactions.map(t => t.key));
    let added = 0;
    for (const t of b.transactions) if (t && t.key && t.date && !have.has(t.key)) { have.add(t.key); d.transactions.push(t); added++; }
    for (const [m, c] of Object.entries(b.categories || {})) {
      if (!c || !c.category) continue;
      if (!d.categories[m] || (c.source === 'user' && d.categories[m].source !== 'user')) d.categories[m] = c;
    }
    const seen = new Set(d.uploads.map(u => `${u.start}|${u.end}`));
    for (const u of b.uploads || []) if (u.start && !seen.has(`${u.start}|${u.end}`)) { seen.add(`${u.start}|${u.end}`); d.uploads.push(u); }
    if (!d.settings.name && b.settings?.name) d.settings.name = b.settings.name;
    if (!d.settings.income && b.settings?.income) d.settings.income = b.settings.income;
    Local.write(d);
    await load();
    return { added, total: d.transactions.length };
  }

  return {
    load, reload, get: () => state, hasData: () => !!state && !state.empty,
    addStatements, categorizeMissing, missingCount: () => missingNames().length,
    setCategory, setSettings, clearAll, transactions, aiNotes, exportBackup, importBackup,
    setAiStatus: (a) => { aiStatus = a || aiStatus; },
    subscribe(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i > -1) listeners.splice(i, 1); }; },
  };
})();

Object.assign(window, { HAS_DATA: false, MONTHS: [], SPEND_BY_CAT: {}, PEOPLE_LEDGER: [], AI_INSIGHTS: [], MONTHLY_HISTORY: [], DAILY_SPEND: [], TOP_MERCHANTS: [], RECURRING: [], USER_NAME: Local.read().settings.name || '', INCOME_MONTHLY: Number(Local.read().settings.income) || 0, AI_STATUS: { enabled: false } });

const isoToShort = (iso, withYear) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', withYear ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }) : '';

Object.assign(window, { API, Store, isoToShort });
