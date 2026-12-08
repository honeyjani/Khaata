// ai/insights.js — computed insights, zero AI calls

const AIInsights = (() => {

  function generateInsights(storeData) {
    const { SPEND_BY_CAT={}, PREV_SPEND_BY_CAT={}, TOTAL_SPEND=0, INCOME_MONTHLY=0,
            SAVED=0, SAVINGS_RATE=0, TOP_MERCHANTS=[], RECURRING=[], RECURRING_TOTAL=0 } = storeData;

    const insights = [];

    // 1. Biggest category vs last month
    const topCat = Object.entries(SPEND_BY_CAT).sort((a,b)=>b[1]-a[1])[0];
    if (topCat) {
      const [id, val] = topCat;
      const prev = PREV_SPEND_BY_CAT[id] || 0;
      const delta = val - prev;
      const catName = window.CAT_BY_ID?.[id]?.name || id;
      const pct = prev > 0 ? Math.abs(Math.round((delta/prev)*100)) : 0;
      insights.push({
        icon: 'sparkle',
        title: `${catName} is your biggest spend.`,
        body: prev > 0
          ? `You spent ${fmtINRCompact(val)} on ${catName} this month — ${delta > 0 ? `up ${pct}% (₹${Math.abs(Math.round(delta)).toLocaleString('en-IN')} more)` : `down ${pct}% (₹${Math.abs(Math.round(delta)).toLocaleString('en-IN')} less)`} vs last month.`
          : `You spent ${fmtINRCompact(val)} on ${catName} this month — ${Math.round((val/TOTAL_SPEND)*100)}% of your total spending.`
      });
    }

    // 2. Top merchant
    const top = TOP_MERCHANTS[0];
    if (top) {
      const pct = TOTAL_SPEND > 0 ? Math.round((top.spend/TOTAL_SPEND)*100) : 0;
      insights.push({
        icon: 'flag',
        title: `${top.name} got the most money from you.`,
        body: `${top.count} visits, ${fmtINRCompact(top.spend)} total — ${pct}% of everything you spent. ${top.count > 10 ? "That's very frequent." : ''}`
      });
    }

    // 3. Savings or subscriptions
    if (RECURRING.length > 0) {
      const highest = RECURRING[0];
      insights.push({
        icon: 'eye',
        title: `₹${RECURRING_TOTAL.toLocaleString('en-IN')}/mo in subscriptions.`,
        body: `${RECURRING.length} recurring charges detected. ${highest.name} is the largest at ₹${highest.amount}/mo. Your savings rate is ${Math.round(SAVINGS_RATE*100)}% this month.`
      });
    } else {
      const savingsPct = Math.round(SAVINGS_RATE * 100);
      insights.push({
        icon: 'eye',
        title: savingsPct >= 20 ? 'Good savings rate this month.' : 'Savings rate could be higher.',
        body: `You saved ${fmtINRCompact(SAVED)} out of ${fmtINRCompact(INCOME_MONTHLY)} income — a ${savingsPct}% savings rate. ${savingsPct >= 30 ? 'Excellent work!' : savingsPct >= 20 ? 'Decent, keep going.' : 'Try to get above 20%.'}`
      });
    }

    return insights;
  }

  // Wrap in a promise so callers can still use .then()
  async function generateInsightsAsync(storeData) {
    return generateInsights(storeData);
  }

  return { generateInsights: generateInsightsAsync };
})();
window.AIInsights = AIInsights;
