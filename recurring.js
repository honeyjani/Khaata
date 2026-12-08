// ai/recurring.js — detect subscriptions from transaction list (rule-based)

const AIRecurring = (() => {
  function detectRecurring(transactions) {
    const debits = transactions.filter(t => t.type === 'debit');
    const byMerchant = {};
    for (const t of debits) {
      if (!byMerchant[t.merchant]) byMerchant[t.merchant] = [];
      byMerchant[t.merchant].push(t);
    }
    const recurring = [];
    for (const [merchant, txns] of Object.entries(byMerchant)) {
      if (txns.length < 2) continue;
      txns.sort((a,b) => a.date.localeCompare(b.date));
      const amounts = txns.map(t => t.amount);
      const avg = amounts.reduce((a,b)=>a+b,0)/amounts.length;
      if (!amounts.every(a => Math.abs(a-avg)/avg < 0.05)) continue;
      const gaps = [];
      for (let i=1;i<txns.length;i++) {
        const d = (new Date(txns[i].date)-new Date(txns[i-1].date))/(86400000);
        gaps.push(d);
      }
      const avgGap = gaps.reduce((a,b)=>a+b,0)/gaps.length;
      if (!gaps.every(g => Math.abs(g-avgGap)<5)) continue;
      let cadence;
      if (avgGap>=25&&avgGap<=35) cadence='monthly';
      else if (avgGap>=6&&avgGap<=8) cadence='weekly';
      else if (avgGap>=85&&avgGap<=95) cadence='quarterly';
      else continue;
      const last = new Date(txns[txns.length-1].date);
      const next = new Date(last);
      next.setDate(next.getDate()+(cadence==='monthly'?30:cadence==='weekly'?7:91));
      const months = Math.round((last-new Date(txns[0].date))/(86400000*30));
      recurring.push({ name:merchant, amount:Math.round(avg), cadence, cat:txns[0].cat||'bills',
        next:next.toLocaleDateString('en-IN',{day:'numeric',month:'short'}), since:months>0?`${months} mo`:'New' });
    }
    return recurring.sort((a,b)=>b.amount-a.amount);
  }
  return { detectRecurring };
})();
window.AIRecurring = AIRecurring;
