// ai/parse.js — parse raw text into Transaction[]

const AIParser = (() => {
  const CURRENT_YEAR = new Date().getFullYear();
  const SYSTEM = `You are a precise transaction parser for Indian UPI/GPay statements.
Extract EVERY financial transaction and return ONLY a valid JSON array. No markdown, no fences, no explanation.
Each item must have exactly these fields:
{"date":"YYYY-MM-DD","merchant":"name","amount":number,"type":"debit"|"credit","via":"GPay UPI"|"UPI"|"NEFT"|"IMPS"|"Card"|"BBPS"|"Other","note":""}

CRITICAL RULES — follow exactly:
- amount: ALWAYS a positive number. Never negative.
- type: "debit" = money OUT (paid, sent, debited). "credit" = money IN (received, credited, refund).
- date: Use year ${CURRENT_YEAR} if no year shown. Format strictly YYYY-MM-DD.
- merchant: Clean readable name only. No UPI IDs (@ybl etc), no phone numbers, no account numbers.
- Do NOT invent or estimate amounts. Copy the exact number from the statement.
- Skip: failed transactions, pending transactions, opening/closing balance lines, summary totals.
- If a line is ambiguous or unreadable, skip it entirely rather than guessing.
- Do not merge or split transactions. One line = one transaction object.`;

  async function parseChunk(text) {
    const raw = await AI_CONFIG.callClaude({ system: SYSTEM, user: `Parse:\n\n${text}`, maxTokens: 2000 });
    try {
      const parsed = AI_CONFIG.parseJSON(raw);
      if (!Array.isArray(parsed)) throw new Error('not array');
      return parsed.filter(t => t.date && t.merchant && t.amount > 0 && t.type);
    } catch(e) { console.warn('parse chunk fail', raw.slice(0,200)); return []; }
  }

  async function parseTransactions(cleanText, onProgress) {
    const chunks = Normalizer.chunkText(cleanText, 2500); // smaller chunks = less truncation risk
    const all = []; const seen = new Set();
    for (let i = 0; i < chunks.length; i++) {
      onProgress?.(`Parsing block ${i+1} of ${chunks.length}…`);
      // Add tail of previous chunk as overlap to catch boundary transactions
      const overlap = i > 0 ? chunks[i-1].slice(-400) + '\n' : '';
      const txns = await parseChunk(overlap + chunks[i]);
      for (const t of txns) {
        // Validate parsed fields before accepting
        if (!t.date || !t.merchant || typeof t.amount !== 'number' || t.amount <= 0) continue;
        if (!['debit','credit'].includes(t.type)) continue;
        // Validate date format
        if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date)) continue;
        const key = `${t.date}|${t.merchant.trim().toLowerCase()}|${t.amount}|${t.type}`;
        if (!seen.has(key)) { seen.add(key); all.push({ ...t, merchant: t.merchant.trim() }); }
      }
    }
    return all.sort((a,b) => b.date.localeCompare(a.date));
  }

  return { parseTransactions };
})();
window.AIParser = AIParser;
