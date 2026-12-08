// ai/categorize.js — rule-based + AI fallback categorization

const AICategorizer = (() => {
  const RULES = [
    { cat:'food',      terms:['swiggy','zomato','dominos','mcdonald','kfc','subway','pizza','dunkin','cafe','coffee','chai','biryani','haldirams','fassos','box8','behrouz','third wave','blue tokai','starbucks','ccd','barista','chaayos','barbeque'] },
    { cat:'groceries', terms:['blinkit','bigbasket','zepto','instamart','dunzo','jiomart','reliance fresh','more supermarket','dmart','big bazaar','nature basket','spencers','easyday','star bazaar'] },
    { cat:'transport', terms:['uber','ola','rapido','namma metro','metro','bmtc','best bus','bpcl','hpcl','iocl','petrol','diesel','parking','fastag','toll','irctc','railway','redbus','yatra','makemytrip','goibibo'] },
    { cat:'shopping',  terms:['amazon','flipkart','myntra','ajio','nykaa','meesho','snapdeal','tata cliq','reliance digital','croma','vijay sales','decathlon','ikea','zara','uniqlo','max fashion','westside','lifestyle','shoppers stop'] },
    { cat:'bills',     terms:['airtel','jio','bsnl','vodafone','idea','tata sky','dish tv','tata power','bescom','msedcl','electricity','broadband','act fibernet','hathway','d2h','insurance','lic ','bbps'] },
    { cat:'health',    terms:['apollo','medplus','netmeds','1mg','pharmeasy','practo','cult.fit','curefit','healthians','thyrocare','lal path','narayana','manipal','fortis','max hospital'] },
    { cat:'fun',       terms:['netflix','hotstar','prime video','spotify','gaana','wynk','zee5','sonyliv','voot','youtube premium','pvr','inox','bookmyshow','dream11','mpl '] },
    { cat:'rent',      terms:['rent','landlord','house owner','owner','nobroker','housing','pg rent','hostel'] },
    { cat:'transfer',  terms:['(upi)','@ybl','@oksbi','@okaxis','@paytm','@ibl'] },
  ];

  function ruleBasedCategory(merchant) {
    const m = merchant.toLowerCase();
    for (const rule of RULES) if (rule.terms.some(t => m.includes(t))) return rule.cat;
    return null;
  }

  async function aiCategorize(merchants) {
    if (!merchants.length) return {};
    const list = merchants.map((m,i) => `${i+1}. ${m}`).join('\n');
    const system = `Categorize Indian merchants. Return ONLY JSON object mapping name→category id. Valid ids: food,transport,groceries,shopping,bills,rent,health,fun,transfer,other`;
    try {
      const raw = await AI_CONFIG.callClaude({ system, user: list, maxTokens: 500 });
      return AI_CONFIG.parseJSON(raw);
    } catch(e) { return Object.fromEntries(merchants.map(m => [m,'other'])); }
  }

  async function categorize(transactions, onProgress) {
    const result = transactions.map(t => ({...t}));
    const cache = {}; const unknowns = [];
    for (const t of result) {
      if (t.type === 'credit') { t.cat = 'income'; continue; }
      const cat = ruleBasedCategory(t.merchant);
      if (cat) { t.cat = cat; cache[t.merchant] = cat; }
      else unknowns.push(t.merchant);
    }
    const unique = [...new Set(unknowns)];
    if (unique.length) {
      onProgress?.(`Categorizing ${unique.length} unknown merchants…`);
      for (let i = 0; i < unique.length; i += 20) {
        const batch = unique.slice(i, i+20);
        const aiMap = await aiCategorize(batch);
        Object.assign(cache, aiMap);
      }
    }
    for (const t of result) if (!t.cat) t.cat = cache[t.merchant] || 'other';
    return result;
  }

  return { categorize, ruleBasedCategory };
})();
window.AICategorizer = AICategorizer;
