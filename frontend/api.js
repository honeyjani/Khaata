// api.js — talks to the FastAPI backend and exposes dashboard data as globals for the screens.

const API = (() => {
  async function req(method, path, body, isForm) {
    const opts = { method, headers: {} };
    if (body !== undefined) {
      if (isForm) opts.body = body;
      else { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
    }
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const d = data.detail;
      const err = new Error(typeof d === 'string' ? d : (d?.files ? d.files.map(f => `${f.file}: ${f.error}`).join('\n') : `Request failed (${res.status})`));
      err.status = res.status; err.data = data;
      throw err;
    }
    return data;
  }
  return {
    get: (p) => req('GET', p),
    put: (p, b) => req('PUT', p, b),
    post: (p, b) => req('POST', p, b),
    del: (p) => req('DELETE', p),
    upload: (files, categorize = true) => { const fd = new FormData(); for (const f of files) fd.append('files', f); return req('POST', '/api/upload' + (categorize ? '' : '?categorize=false'), fd, true); },
  };
})();

const Store = (() => {
  let state = null;
  const listeners = [];

  function sync(d) {
    const empty = !d || d.empty;
    Object.assign(window, {
      HAS_DATA: !empty,
      MONTHS: d?.months || [],
      MONTH: empty ? null : d.month,
      COMPARE_LABEL: empty ? '' : (d.compare_label || ''),
      SPEND_BY_CAT: empty ? {} : d.spend_by_cat,
      PREV_SPEND_BY_CAT: empty ? {} : (d.prev?.spend_by_cat_same_days || {}),
      TOTAL_SPEND: empty ? 0 : d.spent,
      PREV_TOTAL: empty ? 0 : (d.prev?.spent_same_days || 0),
      HAS_PREV: !empty && !!d.prev,
      SENT_TO_PEOPLE: empty ? 0 : d.sent_to_people,
      PREV_SENT_TO_PEOPLE: empty ? 0 : (d.prev?.sent_to_people_same_days || 0),
      RECEIVED_FROM_PEOPLE: empty ? 0 : d.received_from_people,
      REFUNDS: empty ? 0 : d.refunds,
      PAYMENTS_COUNT: empty ? 0 : d.payments_count,
      TXN_COUNT: empty ? 0 : d.transactions_count,
      INCOME_MONTHLY: d?.settings?.income || 0,
      SAVED: empty ? 0 : (d.left ?? 0),
      SAVINGS_RATE: empty ? 0 : (d.left_rate ?? 0),
      DAILY_SPEND: empty ? [] : d.daily,
      DAILY_AVG: empty ? 0 : d.daily_avg,
      NO_SPEND_DAYS: empty ? 0 : d.no_spend_days,
      MONTHLY_HISTORY: empty ? [] : d.history,
      TOP_MERCHANTS: empty ? [] : d.top_merchants,
      RECURRING: empty ? [] : d.recurring,
      RECURRING_TOTAL: empty ? 0 : d.recurring_monthly,
      PEOPLE_LEDGER: empty ? [] : d.people,
      AI_INSIGHTS: empty ? [] : d.insights,
      AI_STATUS: d?.ai || { enabled: false },
      USER_NAME: d?.settings?.name || '',
    });
  }

  async function load(month) {
    state = await API.get('/api/dashboard' + (month ? `?month=${month}` : ''));
    sync(state);
    listeners.forEach(fn => fn(state));
    return state;
  }

  return {
    load,
    reload: () => load(state?.month?.key),
    get: () => state,
    hasData: () => !!state && !state.empty,
    subscribe(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i > -1) listeners.splice(i, 1); }; },
  };
})();

sync0();
function sync0() { Object.assign(window, { HAS_DATA: false, MONTHS: [], SPEND_BY_CAT: {}, PEOPLE_LEDGER: [], AI_INSIGHTS: [], MONTHLY_HISTORY: [], DAILY_SPEND: [], TOP_MERCHANTS: [], RECURRING: [] }); }

const isoToShort = (iso, withYear) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', withYear ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }) : '';

Object.assign(window, { API, Store, isoToShort });
