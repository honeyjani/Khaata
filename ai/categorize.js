// ai/categorize.js — fully rule-based, zero AI calls

const AICategorizer = (() => {
  const RULES = [
    { cat:'food',      terms:['swiggy','zomato','zomato limited','zomato media','zomato online','dominos','mcdonald','kfc','subway','pizza','dunkin','cafe','coffee','chai','biryani','haldirams','fassos','box8','behrouz','third wave','blue tokai','starbucks','ccd','barista','chaayos','barbeque','vadapav','mumbai fresh','jagdhish chat','diwan food','shivarth snacks','snacks','restaurant','hotel','kitchen','food','dhaba','tiffin','canteen','mess'] },
    { cat:'groceries', terms:['blinkit','bigbasket','zepto','zepto marketplace','bundl technologies','zeptonow','instamart','dunzo','jiomart','reliance fresh','more supermarket','dmart','big bazaar','nature basket','spencers','easyday','star bazaar','supermarket','grocery','vegetables','fruits','kirana','provisions'] },
    { cat:'transport', terms:['uber','ola','rapido','namma metro','metro','bmtc','best bus','bpcl','hpcl','iocl','petrol','diesel','parking','fastag','toll','irctc','railway','redbus','yatra','makemytrip','goibibo','confirmtkt','bus','cab','auto','rickshaw','fuel'] },
    { cat:'shopping',  terms:['amazon','flipkart','myntra','ajio','nykaa','meesho','snapdeal','tata cliq','reliance digital','croma','vijay sales','decathlon','ikea','zara','uniqlo','max retail','max fashion','westside','lifestyle','shoppers stop','mr diy','parikh creation','m s surkhi','fashion','clothing','apparel','shoes','electronics'] },
    { cat:'bills',     terms:['airtel','jio','bsnl','vodafone','idea','tata sky','dish tv','tata power','bescom','msedcl','electricity','broadband','act fibernet','hathway','d2h','insurance','lic','bbps','recharge','postpaid','prepaid','utility','water board','gas','piped gas'] },
    { cat:'health',    terms:['apollo','medplus','netmeds','1mg','pharmeasy','practo','cult.fit','curefit','healthians','thyrocare','lal path','narayana','manipal','fortis','max hospital','pharmacy','medical','clinic','hospital','doctor','medicine','pillow meds','pillo meds','mastishk pharmacy','diagnostic'] },
    { cat:'fun',       terms:['netflix','hotstar','prime video','spotify','gaana','wynk','zee5','sonyliv','voot','youtube premium','pvr','inox','bookmyshow','dream11','mpl','gaming','entertainment','movie','cinema','concert','event'] },
    { cat:'rent',      terms:['rent','landlord','house owner','owner','nobroker','housing','pg rent','hostel','accommodation','lease'] },
    { cat:'transfer',  terms:[] }, // person-to-person handled separately
  ];

  // Names that are clearly people (not merchants)
  const PERSON_PATTERNS = [
    /^[A-Z][a-z]+ [A-Z][a-z]+$/, // "First Last"
    /^[A-Z]+ [A-Z]+$/, // "FIRST LAST"
    /\b(bhai|ben|bhen|kumar|sharma|patel|shah|jani|mehta|desai|rao|reddy|nair|iyer|soni|gupta|joshi|verma|singh|kaur)\b/i,
  ];

  function isPerson(merchant) {
    // Check if it looks like a person's name (for transfer category)
    for (const p of PERSON_PATTERNS) if (p.test(merchant)) return true;
    // Contains common Indian name suffixes
    const m = merchant.toLowerCase();
    if (m.includes(' soni') || m.includes(' shah') || m.includes(' patel') ||
        m.includes(' jani') || m.includes('ishaan') || m.includes('roopa') ||
        m.includes('srushti') || m.includes('dharmesh') || m.includes('bharat patel') ||
        m.includes('naresh')) return true;
    return false;
  }

  function ruleBasedCategory(merchant) {
    const m = merchant.toLowerCase();
    for (const rule of RULES) {
      if (rule.cat === 'transfer') continue;
      if (rule.terms.some(t => m.includes(t))) return rule.cat;
    }
    // Check if it's a person-to-person transfer
    if (isPerson(merchant)) return 'transfer';
    return 'other';
  }

  async function categorize(transactions, onProgress) {
    onProgress?.('Categorizing transactions…');
    const result = transactions.map(t => {
      const cat = t.type === 'credit'
        ? (isPerson(t.merchant) ? 'transfer' : 'income')
        : ruleBasedCategory(t.merchant);
      return { ...t, cat };
    });
    onProgress?.('Categorization done ✓');
    return result;
  }

  return { categorize, ruleBasedCategory };
})();
window.AICategorizer = AICategorizer;
