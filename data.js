// data.js — formatters, categories, merchant lookup (mock constants removed — store.js handles runtime data)

const fmtINR = (n, opts={}) => {
  const sign=n<0?'-':''; const abs=Math.abs(Math.round(n)); const s=abs.toString(); let result;
  if (s.length<=3) result=s;
  else { const last3=s.slice(-3); const rest=s.slice(0,-3); result=rest.replace(/\B(?=(\d{2})+(?!\d))/g,',')+','+last3; }
  return (opts.bare?'':'₹')+sign+result;
};
const fmtINRCompact = (n) => {
  const abs=Math.abs(n);
  if (abs>=1e7) return '₹'+(n/1e7).toFixed(abs>=1e8?0:1).replace(/\.0$/,'')+' Cr';
  if (abs>=1e5) return '₹'+(n/1e5).toFixed(abs>=1e6?0:1).replace(/\.0$/,'')+' L';
  if (abs>=1000) return '₹'+(n/1000).toFixed(abs>=10000?0:1).replace(/\.0$/,'')+'k';
  return fmtINR(n);
};

const CATEGORIES = [
  { id:'food',      name:'Food & dining',    emoji:'🥘', color:'var(--c1)', icon:'food' },
  { id:'transport', name:'Transport',         emoji:'🛺', color:'var(--c5)', icon:'transport' },
  { id:'groceries', name:'Groceries',         emoji:'🧅', color:'var(--c2)', icon:'groceries' },
  { id:'shopping',  name:'Shopping',          emoji:'🛍️', color:'var(--c3)', icon:'shopping' },
  { id:'bills',     name:'Bills & utilities', emoji:'🧾', color:'var(--c7)', icon:'bills' },
  { id:'rent',      name:'Rent',              emoji:'🏠', color:'var(--c8)', icon:'rent' },
  { id:'health',    name:'Health',            emoji:'🩺', color:'var(--c6)', icon:'health' },
  { id:'fun',       name:'Fun & leisure',     emoji:'🎬', color:'var(--c4)', icon:'fun' },
  { id:'transfer',  name:'Transfers',         emoji:'↔️', color:'var(--ink-3)', icon:'transfer' },
  { id:'other',     name:'Other',             emoji:'💸', color:'var(--ink-3)', icon:'other' },
  { id:'income',    name:'Income',            emoji:'💰', color:'var(--c2)', icon:'income' },
];
const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c=>[c.id,c]));

const MERCHANTS = [
  { name:'Swiggy', cat:'food', logo:'S', color:'#FC8019' },
  { name:'Zomato', cat:'food', logo:'Z', color:'#E23744' },
  { name:'Blinkit', cat:'groceries', logo:'B', color:'#F8CB46' },
  { name:'BigBasket', cat:'groceries', logo:'BB', color:'#84C225' },
  { name:'Uber', cat:'transport', logo:'U', color:'#1F1812' },
  { name:'Ola', cat:'transport', logo:'O', color:'#C8E94C' },
  { name:'Amazon', cat:'shopping', logo:'A', color:'#FF9900' },
  { name:'Myntra', cat:'shopping', logo:'M', color:'#FF3F6C' },
  { name:'Flipkart', cat:'shopping', logo:'F', color:'#2874F0' },
  { name:'Netflix', cat:'fun', logo:'N', color:'#E50914' },
  { name:'Spotify', cat:'fun', logo:'S', color:'#1DB954' },
  { name:'Apollo Pharmacy', cat:'health', logo:'A', color:'#005EB8' },
];

const SOURCES = [
  { id:'pdf',     name:'Statement PDF',    tag:'Recommended', desc:'GPay → Transaction history → ⋮ → Get Statement → Download PDF.', icon:'pdf' },
  { id:'gpay',    name:'GPay / UPI',       tag:'',            desc:'Paste GPay SMS messages — AI will parse them.', icon:'gpay' },
  { id:'phonepe', name:'PhonePe',          tag:'',            desc:'Import your PhonePe statement PDF.', icon:'phonepe' },
  { id:'bank',    name:'Bank statement',   tag:'',            desc:'PDF or CSV from HDFC, ICICI, SBI, Axis and more.', icon:'bank' },
  { id:'manual',  name:'Add manually',     tag:'',            desc:'Quick log for cash or one-off transactions.', icon:'manual' },
];

// Runtime globals — populated by store.js
window.SPEND_BY_CAT={};window.PREV_SPEND_BY_CAT={};window.TOTAL_SPEND=0;window.PREV_TOTAL=0;
window.INCOME_MONTHLY=0;window.SAVED=0;window.SAVINGS_RATE=0;window.DAILY_SPEND=Array(28).fill(0);
window.MONTHLY_HISTORY=[];window.TOP_MERCHANTS=[];window.RECURRING=[];window.RECURRING_TOTAL=0;
window.TXNS=[];window.AI_INSIGHTS=[];window.PEOPLE_LEDGER=[];

Object.assign(window, { fmtINR, fmtINRCompact, CATEGORIES, CAT_BY_ID, MERCHANTS, SOURCES });
