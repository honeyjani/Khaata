// ai/parse.js — rule-based parser for GPay PDF statements (no AI needed)
// GPay format is consistent: "DD Mon, YYYY  Paid to/Received from [Name]  ₹Amount"

const AIParser = (() => {
  const CURRENT_YEAR = new Date().getFullYear();

  const MONTH_MAP = {
    'jan':1,'feb':2,'mar':3,'apr':4,'may':5,'jun':6,
    'jul':7,'aug':8,'sep':9,'oct':10,'nov':11,'dec':12
  };

  function toISO(day, mon, year) {
    const m = MONTH_MAP[mon.toLowerCase()];
    if (!m) return null;
    return `${year}-${String(m).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  }

  function parseAmount(str) {
    // Handle ₹1,23,456.78 or 1234.56 or 1,234
    const clean = str.replace(/₹/g,'').replace(/,/g,'').trim();
    const n = parseFloat(clean);
    return isNaN(n) ? null : Math.abs(n);
  }

  function parseGPayPDF(text) {
    const transactions = [];
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

    let currentDate = null;
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Match date line: "01 Sep, 2026" or "01 Sep, 2026 06:35 PM" or just "01 Sep, 2026"
      const datePart = line.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[,.]?\s*(\d{4})/i);
      if (datePart) {
        currentDate = toISO(datePart[1], datePart[2], datePart[3]);
        i++; continue;
      }

      // Match "Paid to [Name]  ₹Amount" or "Received from [Name]  ₹Amount"
      const paidTo = line.match(/^Paid\s+to\s+(.+?)\s+(₹[\d,]+(?:\.\d+)?)\s*$/i);
      const receivedFrom = line.match(/^Received\s+from\s+(.+?)\s+(₹[\d,]+(?:\.\d+)?)\s*$/i);

      // Sometimes amount is on same line, sometimes split
      if (paidTo || receivedFrom) {
        const isCredit = !!receivedFrom;
        const match = paidTo || receivedFrom;
        const merchant = match[1].trim();
        const amount = parseAmount(match[2]);
        if (amount && merchant && currentDate) {
          transactions.push({
            date: currentDate,
            merchant,
            amount,
            type: isCredit ? 'credit' : 'debit',
            via: 'GPay UPI',
            note: '',
          });
        }
        i++; continue;
      }

      // Some PDFs split name and amount across lines — try combining with next line
      const paidToNoAmt = line.match(/^(Paid\s+to|Received\s+from)\s+(.+)$/i);
      if (paidToNoAmt && i+1 < lines.length) {
        const nextLine = lines[i+1];
        const amtMatch = nextLine.match(/^(₹[\d,]+(?:\.\d+)?)$/);
        if (amtMatch) {
          const isCredit = paidToNoAmt[1].toLowerCase().includes('received');
          const merchant = paidToNoAmt[2].trim();
          const amount = parseAmount(amtMatch[1]);
          if (amount && merchant && currentDate) {
            transactions.push({
              date: currentDate,
              merchant,
              amount,
              type: isCredit ? 'credit' : 'debit',
              via: 'GPay UPI',
              note: '',
            });
          }
          i += 2; continue;
        }
      }

      i++;
    }

    return transactions;
  }

  // Fallback: try AI parsing if regex got < 5 transactions (unusual format)
  async function parseWithAI(text, onProgress) {
    const SYSTEM = `Parse Indian GPay transactions into JSON array. No markdown.
Each item: {"date":"YYYY-MM-DD","merchant":"name","amount":number,"type":"debit"|"credit","via":"GPay UPI","note":""}
Year is ${CURRENT_YEAR}. Amount always positive. Debit=paid. Credit=received.`;
    const chunks = Normalizer.chunkText(text, 8000);
    const all = []; const seen = new Set();
    for (let i = 0; i < chunks.length; i++) {
      onProgress?.(`AI parsing block ${i+1} of ${chunks.length}…`);
      try {
        const raw = await AI_CONFIG.callClaude({ system: SYSTEM, user: chunks[i], maxTokens: 4000 });
        const parsed = AI_CONFIG.parseJSON(raw);
        if (!Array.isArray(parsed)) continue;
        for (const t of parsed) {
          if (!t.date||!t.merchant||!t.amount||!t.type) continue;
          const key = `${t.date}|${t.merchant.toLowerCase()}|${t.amount}|${t.type}`;
          if (!seen.has(key)) { seen.add(key); all.push(t); }
        }
      } catch(e) { console.warn('AI chunk failed:', e.message); }
    }
    return all;
  }

  async function parseTransactions(cleanText, onProgress) {
    onProgress?.('Parsing transactions…');

    // Try rule-based first (instant, free, accurate)
    const ruleResults = parseGPayPDF(cleanText);
    console.log(`Rule-based parser found ${ruleResults.length} transactions`);

    if (ruleResults.length >= 5) {
      onProgress?.(`Found ${ruleResults.length} transactions ✓`);
      return ruleResults.sort((a,b) => b.date.localeCompare(a.date));
    }

    // Fallback to AI if regex found very few (unusual PDF format)
    onProgress?.('Unusual format — using AI parser…');
    if (!AI_CONFIG.hasKey()) throw new Error('No transactions found and no API key for AI fallback.');
    const aiResults = await parseWithAI(cleanText, onProgress);
    return aiResults.sort((a,b) => b.date.localeCompare(a.date));
  }

  return { parseTransactions };
})();
window.AIParser = AIParser;
