// storage.js — persist to localStorage

const Storage = (() => {
  const KEY = 'khaata_store_v1';
  const MAX = 4*1024*1024;
  function save(state) {
    if (!state) return;
    try {
      const p = JSON.stringify({ transactions:state.transactions, userName:state.userName, savedAt:new Date().toISOString() });
      if (p.length>MAX) return;
      localStorage.setItem(KEY, p);
    } catch(e) { console.warn('save fail', e.message); }
  }
  function load() {
    try { const r=localStorage.getItem(KEY); if (!r) return null; const d=JSON.parse(r); return Array.isArray(d.transactions)?d:null; } catch(e) { return null; }
  }
  function clear() { localStorage.removeItem(KEY); }
  function hasSavedData() { return !!localStorage.getItem(KEY); }
  function savedAtLabel() {
    try {
      const r=localStorage.getItem(KEY); if (!r) return null;
      const {savedAt}=JSON.parse(r); if (!savedAt) return null;
      const diff=Date.now()-new Date(savedAt).getTime();
      const h=Math.floor(diff/3600000); const d=Math.floor(diff/86400000);
      if (h<1) return 'Saved just now'; if (h<24) return `Saved ${h}h ago`; if (d<7) return `Saved ${d}d ago`;
      return `Saved ${new Date(savedAt).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}`;
    } catch { return null; }
  }
  return { save, load, clear, hasSavedData, savedAtLabel };
})();
window.Storage = Storage;
