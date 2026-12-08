// ai/config.js — Gemini API (free), auto-detects working model

const AI_CONFIG = (() => {
  // Current Gemini model names as of late 2026 — in preference order
  const MODELS_TO_TRY = [
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-flash-latest',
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

  async function tryModel(model, key) {
    const url = `${BASE}/${model}:generateContent?key=${key}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Say ok' }] }],
        generationConfig: { maxOutputTokens: 10, temperature: 0 },
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) throw new Error('empty response');
    return text;
  }

  async function findWorkingModel(key) {
    const errors = [];
    for (const model of MODELS_TO_TRY) {
      try {
        await tryModel(model, key);
        setModel(model);
        console.log('khaata: using model', model);
        return model;
      } catch(e) {
        errors.push(`${model}: ${e.message}`);
        // If it's an auth error, stop trying immediately
        if (e.message.includes('API_KEY') || e.message.includes('403') || e.message.includes('invalid')) {
          throw new Error('INVALID_API_KEY');
        }
      }
    }
    throw new Error('No working Gemini model found — try creating a new API key at aistudio.google.com');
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

      if (res.status === 429 && attempt < retries) {
        await new Promise(r => setTimeout(r, 2500)); continue;
      }
      if (res.status === 400 || res.status === 403) {
        const err = await res.json().catch(() => ({}));
        const msg = err?.error?.message || '';
        if (msg.includes('API_KEY') || msg.includes('key') || res.status === 403) throw new Error('INVALID_API_KEY');
        // Model gone — find another
        if (msg.includes('not found') || msg.includes('no longer') || msg.includes('deprecated')) {
          localStorage.removeItem(MODEL_STORAGE);
          const newModel = await findWorkingModel(key);
          return callClaude({ system, user, maxTokens, retries });
        }
        throw new Error(msg || `HTTP ${res.status}`);
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const candidate = data?.candidates?.[0];
      if (!candidate) throw new Error('No response from Gemini');
      if (candidate.finishReason === 'SAFETY') throw new Error('Response blocked by safety filter');
      return candidate?.content?.parts?.[0]?.text || '';
    }
  }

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
