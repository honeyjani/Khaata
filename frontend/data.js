// data.js — formatters and categories (ids mirror backend/app/categorize.py)

const fmtINR = (n, opts={}) => {
  const sign=n<0?'-':''; const abs=Math.abs(Math.round(n)); const s=abs.toString(); let result;
  if (s.length<=3) result=s;
  else { const last3=s.slice(-3); const rest=s.slice(0,-3); result=rest.replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+last3; }
  return sign+(opts.bare?'':'₹')+result;
};
const fmtINRCompact = (n) => {
  const abs=Math.abs(n); const sign=n<0?'-':'';
  if (abs>=1e7) return sign+'₹'+(abs/1e7).toFixed(abs>=1e8?0:1).replace(/\.0$/,'')+' Cr';
  if (abs>=1e5) return sign+'₹'+(abs/1e5).toFixed(abs>=1e6?0:1).replace(/\.0$/,'')+' L';
  if (abs>=1000) return sign+'₹'+(abs/1000).toFixed(abs>=10000?0:1).replace(/\.0$/,'')+'k';
  return fmtINR(n);
};

const CATEGORIES = [
  { id:'food',      name:'Food & dining',       color:'var(--c1)' },
  { id:'groceries', name:'Groceries',           color:'var(--c2)' },
  { id:'transport', name:'Transport',           color:'var(--c5)' },
  { id:'shopping',  name:'Shopping',            color:'var(--c3)' },
  { id:'bills',     name:'Bills & EMIs',        color:'var(--c7)' },
  { id:'rent',      name:'Rent',                color:'var(--c8)' },
  { id:'health',    name:'Health',              color:'var(--c6)' },
  { id:'fun',       name:'Fun & subscriptions', color:'var(--c4)' },
  { id:'services',  name:'Home services',       color:'var(--c8)' },
  { id:'other',     name:'Other',               color:'var(--ink-3)' },
  // not spending:
  { id:'transfer',  name:'People',              color:'var(--ink-3)', notSpend:true },
  { id:'refund',    name:'Refunds',             color:'var(--c2)',    notSpend:true },
  { id:'self',      name:'Self transfer',       color:'var(--ink-4)', notSpend:true },
];
const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c=>[c.id,c]));
const catOf = (id) => CAT_BY_ID[id] || CAT_BY_ID.other;
const SPEND_CAT_IDS = CATEGORIES.filter(c=>!c.notSpend).map(c=>c.id);

Object.assign(window, { fmtINR, fmtINRCompact, CATEGORIES, CAT_BY_ID, catOf, SPEND_CAT_IDS });
