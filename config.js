// ai/config.js — Gemini API (free), auto-detects working model

const AI_CONFIG = (() => {
  // Try models in order until one works
  const MODELS_TO_TRY = [
    'gemini-2.5-flash',
    'gemini-2.0-flash-lite',
    'gemini-1.5-flash',
    'gemini-1.5-flash-latest',
    'gemini-pro',
  ];
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
  const KEY_STORAGE = 'khaata_api_key';
  const MODEL_STORAGE = 'khaata_model';

  function getKey() { return localStorage.getItem(KEY_STORAGE) || ''; }
  function setKey(k) { localStorage.setItem(KEY_STORAGE, k.trim()); }
  function clearKey() { localStorage.removeItem(KEY_STORAGE); localStorage.removeItem(MODEL_STORAGE); }
  function hasKey() { return !!getKey(); }
  function getModel() { return localStorage.getItem(MODEL_STORAGE) || MODELS_TO_TRY[0]; }
  function setModel(m) { localStorage.setItem(MODEL_STORAGE, m); }

  async function tryModel(model, key, prompt) {
    const url = `${BASE}/${model}:generateContent?key=${key}`;
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 20, temperature: 0 },
    };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'ok';
  }

  // Find a working model and cache it
  async function findWorkingModel(key) {
    for (const model of MODELS_TO_TRY) {
      try {
        await tryModel(model, key, 'Say ok');
        setModel(model);
        console.log('khaata: using model', model);
        return model;
      } catch(e) {
        console.warn('khaata: model', model, 'failed:', e.message);
      }
    }
    throw new Error('No working Gemini model found. Check your API key.');
  }

  async function callClaude({ system, user, maxTokens = 2000, retries = 1 }) {
    const key = getKey();
    if (!key) throw new Error('NO_API_KEY');
    const prompt = system ? `${system}\n\n${user}` : user;
    const model = getModel();
    const url = `${BASE}/${model}:generateContent?key=${key}`;
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens, temperature: 0.1 },
    };
    for (let attempt = 0; attempt <= retries; attempt++) {
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } catch(e) {
        if (attempt < retries) { await new Promise(r => setTimeout(r, 1500)); continue; }
        throw new Error('Network error — check your internet connection.');
      }
      if (res.status === 429 && attempt < retries) { await new Promise(r => setTimeout(r, 2500)); continue; }
      if (res.status === 400 || res.status === 403) {
        const err = await res.json().catch(() => ({}));
        const msg = err?.error?.message || '';
        if (msg.includes('API_KEY') || msg.includes('key') || res.status === 403) throw new Error('INVALID_API_KEY');
        // Model not found — try to find another
        if (msg.includes('not found') || msg.includes('no longer') || msg.includes('deprecated')) {
          const newModel = await findWorkingModel(key);
          return callClaude({ system, user, maxTokens, retries });
        }
        throw new Error(msg || `HTTP ${res.status}`);
      }
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err?.error?.message || `HTTP ${res.status}`); }
      const data = await res.json();
      const candidate = data?.candidates?.[0];
      if (!candidate) throw new Error('No response from Gemini');
      if (candidate.finishReason === 'SAFETY') throw new Error('Response blocked by safety filter');
      return candidate?.content?.parts?.[0]?.text || '';
    }
  }

  // Validate key by finding a working model
  async function validateKey(key) {
    setKey(key);
    try {
      await findWorkingModel(key);
      return true;
    } catch(e) {
      clearKey();
      throw e;
    }
  }

  function parseJSON(text) {
    const clean = text.replace(/^```json\s*/i,'').replace(/^```\s*/i,'').replace(/```\s*$/i,'').trim();
    return JSON.parse(clean);
  }

  return { getKey, setKey, clearKey, hasKey, callClaude, validateKey, parseJSON, getModel };
})();

window.AI_CONFIG = AI_CONFIG;
