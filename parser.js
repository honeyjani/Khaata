// parser.js — extract raw text from PDF using pdf.js

const PDFParser = (() => {
  function ensureWorker() {
    if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  async function fileToArrayBuffer(file) {
    return new Promise((resolve,reject) => { const r=new FileReader(); r.onload=e=>resolve(e.target.result); r.onerror=reject; r.readAsArrayBuffer(file); });
  }
  async function extractText(file) {
    ensureWorker();
    if (!window.pdfjsLib) throw new Error('pdf.js not loaded');
    const buffer = await fileToArrayBuffer(file);
    const pdf = await pdfjsLib.getDocument({data:buffer}).promise;
    const pages = [];
    for (let i=1; i<=pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      let text=''; let lastY=null;
      for (const item of content.items) {
        if (lastY!==null && Math.abs(item.transform[5]-lastY)>5) text+='\n';
        text+=item.str+' '; lastY=item.transform[5];
      }
      pages.push(text.trim());
    }
    return { pages, fullText:pages.join('\n\n'), pageCount:pdf.numPages };
  }
  return { extractText };
})();
window.PDFParser = PDFParser;
