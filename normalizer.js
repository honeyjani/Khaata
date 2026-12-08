// normalizer.js — clean raw PDF text before AI parsing

const Normalizer = (() => {
  const STRIP = [
    /google pay\s*(india)?\s*(statement|upi|transaction)/gi,
    /page\s+\d+\s*(of\s+\d+)?/gi, /generated\s+on\s*:?\s*[\d\/\-\s]+/gi,
    /^dear\s+customer.*/gim, /this\s+is\s+(an?\s+)?auto.generated/gi,
    /for\s+queries.*helpdesk/gi, /downloaded\s+from/gi,
  ];
  function clean(raw) {
    let t = raw.replace(/\r\n/g,'\n').replace(/\r/g,'\n');
    for (const p of STRIP) t = t.replace(p,'');
    t = t.replace(/\n{3,}/g,'\n\n').replace(/^[\s.\-_=*]{4,}$/gm,'');
    t = t.replace(/â‚¹/g,'₹').replace(/Rs\.\s*/g,'₹').replace(/INR\s*/g,'₹');
    t = t.split('\n').map(l=>l.trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
    return t;
  }
  function chunkText(text, maxChars=3000) {
    if (text.length<=maxChars) return [text];
    const chunks=[]; const paras=text.split('\n\n'); let cur='';
    for (const p of paras) {
      if ((cur+p).length>maxChars && cur.length>0) { chunks.push(cur.trim()); cur=p+'\n\n'; }
      else cur+=p+'\n\n';
    }
    if (cur.trim()) chunks.push(cur.trim());
    return chunks;
  }
  return { clean, chunkText };
})();
window.Normalizer = Normalizer;
