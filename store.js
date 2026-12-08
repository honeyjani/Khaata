// store.js — single source of truth, computes all derived globals

const Store = (() => {
  let _state = null;
  const _listeners = [];

  function computeSpendByCat(txns) {
    const r={};
    for (const c of CATEGORIES) r[c.id]=0;
    for (const t of txns) if (t.type==='debit'&&t.cat&&t.cat!=='income'&&r[t.cat]!==undefined) r[t.cat]+=t.amount;
    for (const k of Object.keys(r)) if (r[k]===0) delete r[k];
    return r;
  }

  function computeMonthlyHistory(txns) {
    const bm={};
    for (const t of txns) { if (!t.date) continue; const m=t.date.slice(0,7); if (!bm[m]) bm[m]={spend:0,income:0}; if (t.type==='debit') bm[m].spend+=t.amount; else bm[m].income+=t.amount; }
    return Object.keys(bm).sort().map((m,i,arr) => ({ m:new Date(m+'-01').toLocaleString('en-IN',{month:'short'}), spend:Math.round(bm[m].spend), income:Math.round(bm[m].income), current:i===arr.length-1, key:m }));
  }

  function computeDailySpend(txns, monthKey) {
    if (!monthKey) return Array(28).fill(0);
    const daysInMonth = new Date(monthKey.slice(0,4), parseInt(monthKey.slice(5,7)), 0).getDate();
    const daily = Array(daysInMonth).fill(0);
    for (const t of txns) if (t.type==='debit'&&t.date&&t.date.startsWith(monthKey)) { const d=parseInt(t.date.slice(8,10))-1; if (d>=0&&d<daily.length) daily[d]+=t.amount; }
    return daily.map(Math.round);
  }

  function computeTopMerchants(txns) {
    const bm={};
    for (const t of txns) { if (t.type!=='debit'||!t.merchant) continue; if (!bm[t.merchant]) bm[t.merchant]={spend:0,count:0,cat:t.cat||'other'}; bm[t.merchant].spend+=t.amount; bm[t.merchant].count++; }
    return Object.entries(bm).map(([name,v])=>({name,spend:Math.round(v.spend),count:v.count,cat:v.cat})).sort((a,b)=>b.spend-a.spend).slice(0,15);
  }

  // People ledger: group transfer category txns by person
  function computePeopleLedger(txns) {
    const people = {};
    for (const t of txns) {
      if (t.cat !== 'transfer' && t.cat !== 'income') continue;
      // For credits (received from person) and debits to persons
      const name = t.merchant;
      if (!name || name.toLowerCase().includes('salary') || name.toLowerCase().includes('payroll')) continue;
      if (!people[name]) people[name] = { name, received: 0, sent: 0, txns: [] };
      if (t.type === 'credit') people[name].received += t.amount;
      else people[name].sent += t.amount;
      people[name].txns.push(t);
    }
    return Object.values(people)
      .filter(p => p.received > 0 || p.sent > 0)
      .map(p => ({ ...p, balance: p.received - p.sent }))
      .sort((a,b) => Math.abs(b.balance) - Math.abs(a.balance));
  }

  function buildTxns(txns) {
    return txns.slice(0,100).map(t => ({
      date: t.date ? new Date(t.date).toLocaleDateString('en-IN',{day:'numeric',month:'short'}) : '',
      who: t.merchant, amt: t.type==='credit'?t.amount:-t.amount,
      cat: t.cat||'other', via: t.via||'UPI', note: t.note||'',
    }));
  }

  function populate({ transactions, recurring, userName }) {
    const monthKeys = [...new Set(transactions.filter(t=>t.date).map(t=>t.date.slice(0,7)))].sort();
    const currentMonthKey = monthKeys[monthKeys.length-1] || null;
    const prevMonthKey = monthKeys[monthKeys.length-2] || null;
    const curTxns = currentMonthKey ? transactions.filter(t=>t.date&&t.date.startsWith(currentMonthKey)) : transactions;
    const prevTxns = prevMonthKey ? transactions.filter(t=>t.date&&t.date.startsWith(prevMonthKey)) : [];

    const SPEND_BY_CAT = computeSpendByCat(curTxns);
    const TOTAL_SPEND = Object.values(SPEND_BY_CAT).reduce((a,b)=>a+b,0);
    const INCOME_MONTHLY = curTxns.filter(t=>t.type==='credit').reduce((a,t)=>a+t.amount,0) || 0;
    const SAVED = Math.max(0, INCOME_MONTHLY - TOTAL_SPEND);
    const SAVINGS_RATE = INCOME_MONTHLY > 0 ? SAVED/INCOME_MONTHLY : 0;
    const PREV_SPEND_BY_CAT = computeSpendByCat(prevTxns);
    const PREV_TOTAL = Object.values(PREV_SPEND_BY_CAT).reduce((a,b)=>a+b,0);
    const MONTHLY_HISTORY = computeMonthlyHistory(transactions);
    const DAILY_SPEND = computeDailySpend(curTxns, currentMonthKey);
    const TOP_MERCHANTS = computeTopMerchants(curTxns);
    const RECURRING_LIST = recurring || AIRecurring.detectRecurring(transactions);
    const RECURRING_TOTAL = RECURRING_LIST.reduce((a,b)=>a+b.amount,0);
    const TXNS = buildTxns(transactions);
    const PEOPLE_LEDGER = computePeopleLedger(transactions);

    _state = { transactions, userName:userName||'', SPEND_BY_CAT, TOTAL_SPEND, INCOME_MONTHLY, SAVED, SAVINGS_RATE, PREV_SPEND_BY_CAT, PREV_TOTAL, MONTHLY_HISTORY, DAILY_SPEND, TOP_MERCHANTS, RECURRING:RECURRING_LIST, RECURRING_TOTAL, TXNS, AI_INSIGHTS:[], PEOPLE_LEDGER, currentMonthKey };
    _syncGlobals(); _notify(); return _state;
  }

  function setInsights(insights) { if (!_state) return; _state.AI_INSIGHTS=insights; window.AI_INSIGHTS=insights; _notify(); }

  function _syncGlobals() {
    if (!_state) return;
    Object.assign(window, { SPEND_BY_CAT:_state.SPEND_BY_CAT, TOTAL_SPEND:_state.TOTAL_SPEND, INCOME_MONTHLY:_state.INCOME_MONTHLY, SAVED:_state.SAVED, SAVINGS_RATE:_state.SAVINGS_RATE, PREV_SPEND_BY_CAT:_state.PREV_SPEND_BY_CAT, PREV_TOTAL:_state.PREV_TOTAL, MONTHLY_HISTORY:_state.MONTHLY_HISTORY, DAILY_SPEND:_state.DAILY_SPEND, TOP_MERCHANTS:_state.TOP_MERCHANTS, RECURRING:_state.RECURRING, RECURRING_TOTAL:_state.RECURRING_TOTAL, TXNS:_state.TXNS, AI_INSIGHTS:_state.AI_INSIGHTS, PEOPLE_LEDGER:_state.PEOPLE_LEDGER });
  }

  function get() { return _state; }
  function hasData() { return !!(_state?.transactions?.length); }
  function subscribe(fn) { _listeners.push(fn); return ()=>{ const i=_listeners.indexOf(fn); if(i>-1)_listeners.splice(i,1); }; }
  function _notify() { _listeners.forEach(fn=>fn(_state)); }
  function clear() { _state=null; window.PEOPLE_LEDGER=[]; _syncGlobals(); _notify(); }

  return { populate, setInsights, get, hasData, subscribe, clear };
})();
window.Store = Store;
window.PEOPLE_LEDGER = [];
