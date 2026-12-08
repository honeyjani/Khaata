// ai/insights.js — generate AI_INSIGHTS from real spend data

const AIInsights = (() => {
  async function generateInsights(storeData) {
    const { SPEND_BY_CAT, PREV_SPEND_BY_CAT={}, TOTAL_SPEND, INCOME_MONTHLY, SAVED, SAVINGS_RATE, TOP_MERCHANTS=[], RECURRING=[], RECURRING_TOTAL=0, userName } = storeData;
    const catLines = Object.entries(SPEND_BY_CAT).sort((a,b)=>b[1]-a[1])
      .map(([id,v]) => { const prev=PREV_SPEND_BY_CAT[id]||0; const pct=prev>0?Math.round(((v-prev)/prev)*100):0; return `  ${id}: ₹${v.toLocaleString('en-IN')} (${pct>=0?'+':''}${pct}% vs last month)`; }).join('\n');
    const context = `Spend summary${userName?` for ${userName}`:''}: Total ₹${TOTAL_SPEND.toLocaleString('en-IN')}, Income ₹${INCOME_MONTHLY.toLocaleString('en-IN')}, Saved ₹${SAVED.toLocaleString('en-IN')} (${Math.round(SAVINGS_RATE*100)}%), Recurring ₹${RECURRING_TOTAL}/mo\nCategories:\n${catLines}\nTop merchant: ${TOP_MERCHANTS[0]?.name||'unknown'} ₹${TOP_MERCHANTS[0]?.spend||0}`;
    const system = `You are a warm Indian personal finance advisor. Write exactly 3 insights as a JSON array, no fences:
[{"icon":"sparkle","title":"one headline","body":"2-3 sentences with real numbers"},{"icon":"flag",...},{"icon":"eye",...}]
CRITICAL: Only use numbers that appear in the data I give you. Do not invent, estimate or extrapolate numbers.
Use ₹ and Indian number formatting (lakhs/thousands). Be specific, warm, direct. Max 2 sentences per body.`;
    try {
      const raw = await AI_CONFIG.callClaude({ system, user: context, maxTokens: 700 });
      const parsed = AI_CONFIG.parseJSON(raw);
      if (Array.isArray(parsed) && parsed.length >= 3) return parsed.slice(0,3);
      throw new Error('bad shape');
    } catch(e) {
      const prevTotal = Object.values(PREV_SPEND_BY_CAT).reduce((a,b)=>a+b,0);
      const delta = TOTAL_SPEND - prevTotal;
      const top = TOP_MERCHANTS[0];
      return [
        { icon:'sparkle', title: delta<0?'Spending is down this month.':'Spending crept up this month.', body:`Total is ₹${Math.abs(delta).toLocaleString('en-IN')} ${delta<0?'lower':'higher'} than last month. Savings rate: ${Math.round(SAVINGS_RATE*100)}%.` },
        { icon:'flag', title: top?`${top.name} is your biggest merchant.`:'Track your top merchants.', body: top?`${top.count} visits, ₹${top.spend.toLocaleString('en-IN')} total.`:'See the merchants screen.' },
        { icon:'eye', title:`₹${RECURRING_TOTAL?.toLocaleString('en-IN')||0}/mo in subscriptions.`, body:'Check the recurring section — one unused subscription could free up meaningful savings.' },
      ];
    }
  }
  return { generateInsights };
})();
window.AIInsights = AIInsights;
