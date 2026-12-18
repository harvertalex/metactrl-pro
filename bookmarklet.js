(() => {
/* =========================================================
   FB Autorules — PRO Rules Generator + Rules Manager (2026-05, v25.1)
   v25.1 — тема TradingView вместо cyberpunk-HUD:
   - оба CSS-блока (панель + Inspector) перешли на общий словарь из
     code/shared/theme/theme.ts; hex в правилах больше нет, только var(--*)
   - убраны: dot-grid на фоне, скан-линии журнала, glow-тени, градиенты кнопок,
     uppercase+разрядка вкладок и заголовков, глиф ▸ в секциях, пульсация LED
   - база с бирюзовой #04141a на сине-серую #131722, панели плоские (4px, без тени),
     синий #2962FF только на интерактиве, зелёный/красный — вердикт
   - inline-стили разметки (176 строк) переведены на токены; старые имена
     (--surf/--card/--acc/--cyan/--txt/--muted) оставлены алиасами
   Смена цвета: theme.ts -> bun code/shared/theme/theme-cli.ts emit ->
   перенести TV_TOKENS_BODY в ОБА блока -> регенерить B64.
   Только оформление: разметка, id, обработчики и логика правил не тронуты.

   v24.1 — Analytics CSV Export overhaul:
   ▸ fetchInsightsPaginated — pagination + retry on rate-limit (17/4/613/32)
   ▸ Status filter (Active / Active+Paused / All) via campaign|adset|ad.effective_status
   ▸ Custom date range, breakdowns (×7), attribution window selector
   ▸ Hide spend=0 rows, settings persisted in localStorage
   Fixes vs v23:
   ▸ Dark UI theme throughout (consistent with Status Center)
   ▸ Collapsible sections + rule cards with descriptions
   ▸ Quick presets: Conservative / Moderate / Aggressive
   ▸ RECOVERY_MULT exposed in UI (was hardcoded 0.9)
   ▸ New rules: CTR Guard, Frequency Burn
   ▸ withEntityKeyword() — single return type, removes 80+ lines of branching
   ▸ API.getAllPages — injects access_token into paginated URLs
   ▸ Rules.delete — uses HTTP DELETE instead of POST method override
   ▸ require("BusinessUnifiedNavigationContext") wrapped in try/catch
   ▸ execIncreaseBudgetByAmount — fixed mixed indentation
   ========================================================= */

/* -------------------- CONFIG -------------------- */
// v25.20 — Fixes found while writing the KB article:
//          Overview: spend / balance / cap summed per currency (was $ + € + ₴ added as one number), one cap bar each.
//          Zombies: any conversion counts (lead / registration / purchase, web + app), window = last N days via
//          insights.time_range (lifetime date_stop = today, so the old check never fired); account currency;
//          Pause All asks first. Manager import: "Delete existing rules before import" asks first.
//          One "🎰 Gambl" preset button (Gambl +3 and Gambl -7 were identical: hours are in the cab's timezone).
//          Hints: CPM Guard every 30 min (was "every hour · all levels"), ROAS boost 00/14 + cut 13 (was 09/12).
// v25.19 — BM Link / Add Card: pick accounts from a dropdown (the panel's /me/adaccounts list, search,
//          multi-select for BM Link). Typing IDs by hand still works.
//          On pages without __accessToken all Ops tools share the bootloader token; re-render keeps focus.
// v25.18 — 💳 Add Card (Ops): Billing's add-card mutation for one account (ported from the console script).
//          Card data lives in memory only; number and CVV are cleared after success.
// v25.17 — 🔗 BM Link (Ops): link ad accounts to a BM in bulk via business/objects/add/connections
//          (ported from the standalone console script; account id is no longer hardcoded).
// v25.16 — 🔑 CAPI token block in Pixel Manager (single + bulk) and on the Events Manager page itself:
//          reads the `EAA…ZDZD` session token from the pixel's Events Manager HTML (Yellow Web trick),
//          masked view, Copy / Copy all, Check (debug_token + pixel read). Token is never stored or logged.
//          Fix: Pixel Manager "Bulk mode" crashed with ReferenceError (ACC_STATUS was out of scope).
// v25.15 — Graph v23.0 -> v25.0. Marketing API v23 expired 09.06.2026, v24 06.10.2026: FB already ran our v23
//          calls under the oldest live version, so this pins the behaviour we actually get (probe 21.10: v23-v26 answer).
// v25.14 — 🎯 Targeting tab: account-level controls (act_X/account_controls) — min age, geo, excluded geo,
//          excluded placements on many accounts at once via Batch API, re-read + verify after write.
//          Panel opens on 🔎 Accounts instead of Autorules.
// v25.13 — Graph API version unified: CONFIG.VERSION is now the single source for every
//          Graph call (was v19.0/v22.0/v23.0 mixed across 4 scopes; v19.0 sunset 2026-05-21
//          silently killed the BM invite flow). One line to move all calls to a new version.
// v25.12 — LIVE FEED = universal request log: core API + Analytics/Accounts/Ops/PixelMgr helpers
//           mirror every Graph/GQL call into the rail (REQLOG); CP tab log mirrored too.
//           Column Presets: import → selected accounts (searchable multi-select picker, was blind ALL).
//           Autorules: "Delete existing rules" now confirm()-guarded (lists target accounts) + danger
//           styling + button text swap "Generate & Delete Existing".
// v25.11 — Custom Metrics: English descriptions + bands (good/ok/bad) for FB metric description.
// v25.10 — Custom Metrics: drop Unique Static Hook Rate (FB unique_actions omits post_engagement → empty; dup of Static Hook). 13 metrics.
// v25.9 — Custom Metrics: band words instead of emoji (FB description field mangles ✅/⚠️/❌ → �). Now хорошо/средне/плохо.
// v25.8 — Custom Metrics: per-metric `bands` (✅/⚠️/❌ thresholds) appended to FB description + panel row (cmFullDesc).
// v25.7 — Custom Metrics: drop Intent Share (pinned ~100% for direct-response — outbound≈post_engagement; no signal). 14 metrics.
// v25.6 — Custom Metrics: Creative Efficiency Index → PERCENT (per spec; was FLOAT). 12 PERCENT, 3 FLOAT (ROAS/EPC/Cost per LPV).
// v25.5 — Custom Metrics: localStorage memory of created metrics per business (FB GET is eventually-consistent
//         and under-reports fresh creates). Status merges GET ∪ memory → reliable + no dup creation. Rebuild
//         deletes GET ∪ memory ids (no stragglers under GET lag), then resets memory.
// v25.4 — Custom Metrics: 11 rate metrics → format_type=PERCENT (confirmed enum) + formula without *100
//         (PERCENT auto-×100 + %). + "Пересоздать" button (delete our metrics incl old formats/dupes, recreate clean).
// v25.3 — Custom Metrics: paginate the existing-metrics GET (dedup was under-reporting → duplicate creation)
//         + "Удалить дубли" cleanup button (keeps one per name, deletes the rest).
// v25.2 — Custom Metrics: drop ROI (ROAS covers it); de-paren CEI (formula engine rejects parentheses — only
//         the 2 paren'd formulas failed). 15 metrics. omni_purchase confirmed working (ROAS/EPC created).
// v25.1 — Custom Metrics: corrected formula tokens from FB insights enumeration —
//         outbound_clicks:outbound_click, video_thruplay_watched_actions:video_view, action_values:omni_purchase.
// v25.0 — Custom Metrics: lazy-load — no FB GET on boot; existing-metrics fetch fires only on first tab open.
// v24.9 — Custom Metrics: per-row EDITABLE formula input (fix invalid machine-key tokens inline, no redeploy)
//         + surface FB error_user_title/subcode in log on failure (1359174 = invalid formula).
// v24.8 — Custom Metrics tab: per-metric create buttons for 16 custom derived metrics via first-party
//         edge {business_id}/ad_custom_derived_metrics (Business-scoped). Status/dedup by name, delete, bulk-missing.
// v24.2 — Cyberpunk HUD visual skin (matches FB Launcher v0.18.0): teal palette, cyan corner brackets, glowing primary/tabs, segmented progress, telemetry logbox. CSS/skin pass only.
// v24.4 — panel docked to the right edge (full-height side panel), away from centered modal.
// v24.5 — widened to 1040px; action log moved from a separate floating panel into an integrated
//         left "◉ LIVE FEED" rail (STATUS now mounts into #ar-feed). Mirrors FB Launcher's log rail.
// v24.6 — rail layout fix to match FB Launcher exactly: stack breakpoint 880->760px (was dropping the
//         rail to the top on the user's display), panel 1040->1140px, rail 300->330px, progress bar
//         moved into the rail (was hidden in the tab body), rail header buttons de-cramped.
// v24.3 — de-clutter pass: drop per-section corner brackets (only ▸ section headers frame now), calm .ar-info/.ar-preset-btn resting borders (cyan marks active, not every box), teal-ify the Accounts/Inspector tab (was a navy island), fixed frame brackets via inner #ar-scroll wrapper (modal no longer scrolls itself). Skin only.
const CONFIG = {
  VERSION: 'v25.0',   // single source for ALL Graph calls — see v25.13 note above
  APP_VERSION: 'v25.20',
  HOST:    'https://adsmanager-graph.facebook.com',
  RATE_MS: 3000,          // delay between each rule POST (increased to avoid #17 on 5+ accounts)
  ACCOUNT_PAUSE_MS: 8000,       // extra pause between accounts
  ACCOUNT_BATCH_SIZE: 5,        // pause for longer every N accounts
  ACCOUNT_BATCH_PAUSE_MS: 300000, // 5 min pause after every BATCH_SIZE accounts
  BACKOFF_BASE_MS: 20000,
  MAX_RETRIES: 5
};

const TOKEN = typeof __accessToken !== 'undefined' ? __accessToken : null;

/* -------------------- HELPERS -------------------- */
function escapeHtml(s) {
  return (''+s).replace(/[&<>"']/g, m =>
    ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m])
  );
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

/* -------------------- STATUS CENTER -------------------- */
function createStatusCenter() {
  // v24.5: STATUS renders into the LIVE FEED rail docked inside #ar-modal (bound via
  // mount() from makeModal) — no longer a separate floating panel. entries[] preserves
  // the action log across panel close/reopen.
  const entries = [];
  let total = 0, ok = 0, warn = 0, err = 0;
  let railBody = null, statusEl = null, countEl = null;

  const colorFor = t => t==='error'?'var(--crit)':t==='warning'?'var(--warn)':t==='success'?'var(--good)':'var(--text-dim)';
  const iconFor  = t => t==='error'?'⛔':t==='warning'?'⚠️':t==='success'?'✅':'·';
  const PLACEHOLDER = '<div style="color:var(--text-faint)">Лог запросов и действий всех вкладок появится здесь.</div>';
  const lineHtml = e => `<span style="opacity:.45">${e.ts}</span> ${iconFor(e.type)} <span style="color:${colorFor(e.type)}">${escapeHtml(e.msg)}</span>`;
  function refreshHead(){
    if (countEl) countEl.textContent = entries.length ? ` · ${entries.length}` : '';
    if (statusEl){
      statusEl.classList.remove('warn','err');
      if (err>0) statusEl.classList.add('err'); else if (warn>0) statusEl.classList.add('warn');
      const w = statusEl.querySelector('.ar-railword');
      if (w) w.textContent = err>0 ? 'ошибки' : warn>0 ? 'предупреждения' : 'в норме';
    }
  }

  const sc = {
    // Bind to the rail DOM built by makeModal; re-render buffered history.
    mount(feedEl, statusElRef, countElRef){
      railBody = feedEl; statusEl = statusElRef; countEl = countElRef;
      if (railBody){
        railBody.innerHTML = entries.length
          ? entries.map(e => `<div style="margin:3px 0;white-space:pre-wrap">${lineHtml(e)}</div>`).join('')
          : PLACEHOLDER;
        railBody.scrollTop = railBody.scrollHeight;
      }
      refreshHead();
    },
    show(){ /* rail is always visible — kept for API compatibility */ },
    hide(){ /* no-op */ },
    setTitle(){ /* no-op */ },
    clear(){
      entries.length = 0; total = ok = warn = err = 0;
      if (railBody) railBody.innerHTML = PLACEHOLDER;
      refreshHead();
    },
    log(msg, type='info'){
      total++;
      if (type==='success') ok++; else if (type==='warning') warn++; else if (type==='error') err++;
      const e = { ts:new Date().toLocaleTimeString(), type, msg:String(msg) };
      entries.push(e);
      if (railBody){
        if (entries.length === 1) railBody.innerHTML = '';   // drop placeholder on first line
        const ln = document.createElement('div');
        ln.style.cssText = 'margin:3px 0;white-space:pre-wrap';
        ln.innerHTML = lineHtml(e);
        railBody.appendChild(ln);
        railBody.scrollTop = railBody.scrollHeight;
      }
      refreshHead();
    }
  };
  return sc;
}

const STATUS = createStatusCenter();

// v25.12: universal request log — every Graph API call from any tab lands in the LIVE FEED rail.
function REQLOG(method, path, ok, ms, errMsg) {
  const p = String(path).replace(/^https?:\/\/[^/]+\/v[\d.]+\//, '').split('?')[0];
  STATUS.log(`${method} ${p} ${ok ? '✓' : '✗'} ${Math.round(ms)}ms${ok ? '' : ' — ' + (errMsg || 'error')}`, ok ? 'info' : 'error');
}
let STATE_RAIL_COLLAPSED = false;  // v24.5: LIVE FEED rail collapse state (session-persistent)

/* -------------------- CURRENCY -------------------- */
const CURRENCY_FIELDS = [
  'spent','today_spent','cost_per_purchase_fb','cost_per_add_to_cart_fb',
  'cost_per_complete_registration_fb','cost_per_view_content_fb','cost_per_search_fb',
  'cost_per_initiate_checkout_fb','cost_per_lead_fb','cost_per_add_payment_info_fb',
  'cost_per_link_click','cpc','cpm','budget','daily_budget'
];
const CURRENCY_OFFSETS = {
  'DZD':100,'ARS':100,'AUD':100,'BHD':100,'BDT':100,'BOB':100,'BGN':100,'BRL':100,'GBP':100,
  'CAD':100,'CLP':1,'CNY':100,'COP':1,'CRC':1,'HRK':100,'CZK':100,'DKK':100,'EGP':100,'EUR':100,
  'GTQ':100,'HNL':100,'HKD':100,'HUF':1,'ISK':1,'INR':100,'IDR':1,'ILS':100,'JPY':1,'JOD':100,
  'KES':100,'KRW':1,'LVL':100,'LTL':100,'MOP':100,'MYR':100,'MXN':100,'NZD':100,'NIO':100,'NGN':100,
  'NOK':100,'PKR':100,'PYG':1,'PEN':100,'PHP':100,'PLN':100,'QAR':100,'RON':100,'RUB':100,'SAR':100,
  'RSD':100,'SGD':100,'SKK':100,'ZAR':100,'SEK':100,'CHF':100,'TWD':1,'THB':100,'TRY':100,'AED':100,
  'UAH':100,'USD':100,'UYU':100,'VEF':100,'VND':1,'FBZ':100,'VES':100
};

/* -------------------- API LAYER -------------------- */
const API = {
  baseUrl: `${CONFIG.HOST}/${CONFIG.VERSION}`,

  _rewriteHost(url) {
    try {
      const u = new URL(url);
      if (u.hostname === 'graph.facebook.com') u.hostname = 'adsmanager-graph.facebook.com';
      return u.toString();
    } catch { return url; }
  },

  // FIX: build URL correctly for both absolute (paginated) and relative paths,
  //      and ensure access_token is always present
  _buildUrl(pathOrUrl, qsObj = {}) {
    if (pathOrUrl.startsWith('http')) {
      try {
        const u = new URL(this._rewriteHost(pathOrUrl));
        if (!u.searchParams.has('access_token')) u.searchParams.set('access_token', TOKEN);
        Object.entries(qsObj).forEach(([k, v]) => u.searchParams.set(k, v));
        return u.toString();
      } catch { return pathOrUrl; }
    }
    const qs = new URLSearchParams({ ...qsObj, access_token: TOKEN }).toString();
    return `${this.baseUrl}/${pathOrUrl}?${qs}`;
  },

  _baseOpts: {
    mode: 'cors',
    credentials: 'include',
    referrer: 'https://business.facebook.com/',
    referrerPolicy: 'origin-when-cross-origin'
  },

  async get(pathOrUrl, qsObj = {}) {
    const res = await fetch(this._buildUrl(pathOrUrl, qsObj), {
      ...this._baseOpts, method: 'GET', headers: { 'Accept': 'application/json' }
    });
    return res.json();
  },

  // getRaw: passes rawQs literally (no URLSearchParams encoding).
  // Required for Facebook's fields=["..."] array notation which breaks when encoded.
  async getRaw(path, rawQs) {
    const url = `${this.baseUrl}/${path}?${rawQs}&access_token=${encodeURIComponent(TOKEN)}`;
    const res = await fetch(url, {
      ...this._baseOpts, method: 'GET', headers: { 'Accept': 'application/json' }
    });
    return res.json();
  },

  async post(path, bodyObj = {}) {
    const body = new URLSearchParams({ ...bodyObj, access_token: TOKEN }).toString();
    const res = await fetch(`${this.baseUrl}/${path}`, {
      ...this._baseOpts, method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body
    });
    return res.json();
  },

  // FIX: use proper HTTP DELETE instead of POST method override
  async del(ruleId) {
    const url = `${this.baseUrl}/${ruleId}?access_token=${encodeURIComponent(TOKEN)}`;
    const res = await fetch(url, {
      ...this._baseOpts, method: 'DELETE', headers: { 'Accept': 'application/json' }
    });
    return res.json();
  },

  async getAllPages(path, qsObj = {}) {
    let items = [], page = await this.get(path, qsObj);
    items = items.concat(page.data || []);
    while (page?.paging?.next) {
      // FIX: _buildUrl now injects token into paginated absolute URLs
      page = await this.get(page.paging.next);
      items = items.concat(page.data || []);
    }
    return items;
  }
};

// v25.12: instrument core API — the request trail from Autorules / Column Presets / any
// caller of API.* is mirrored into the LIVE FEED rail (getAllPages logs via wrapped get).
(function () {
  const M = { get: 'GET', getRaw: 'GET', post: 'POST', del: 'DELETE' };
  Object.entries(M).forEach(([fn, verb]) => {
    const orig = API[fn].bind(API);
    API[fn] = async (path, ...rest) => {
      const t0 = performance.now();
      try {
        const r = await orig(path, ...rest);
        REQLOG(verb, path, !r?.error, performance.now() - t0, r?.error?.message);
        return r;
      } catch (e) {
        REQLOG(verb, path, false, performance.now() - t0, e.message);
        throw e;
      }
    };
  });
})();

/* -------------------- RULES CRUD -------------------- */
const Rules = {
  async list(accountId) {
    const data = await API.getAllPages(`act_${accountId}/adrules_library`, {
      fields: 'id,name,evaluation_spec,execution_spec,schedule_spec,status', limit: 100
    });
    return { data };
  },

  async delete(_accountId, ruleId) {
    return API.del(ruleId); // FIX: was POST with method=delete override
  },

  async clear(accountId, logFn = (() => {})) {
    const { data: list = [] } = await this.list(accountId);
    if (!list.length) return;
    logFn(`Deleting ${list.length} rules from act_${accountId}…`);
    for (const r of list) {
      const res = await this.delete(accountId, r.id);
      if (res?.error) logFn(`Error deleting ${r.name || r.id}: ${res.error.message}`, 'error');
      else            logFn(`Deleted: ${r.name || r.id}`, 'success');
    }
  },

  async addWithBackoff(accountId, name, evaluation_spec, execution_spec, schedule_spec, logFn = (() => {})) {
    const body = {
      locale: 'en_US', name,
      evaluation_spec: JSON.stringify(evaluation_spec),
      execution_spec:  JSON.stringify(execution_spec),
      schedule_spec:   JSON.stringify(schedule_spec),
      status: 'ENABLED'
    };
    await sleep(CONFIG.RATE_MS + Math.random() * 800);
    for (let attempt = 0; attempt < CONFIG.MAX_RETRIES; attempt++) {
      try {
        const json = await API.post(`act_${accountId}/adrules_library`, body);
        if (!json?.error) { logFn(`OK   ${name}`, 'success'); return json; }
        const msg = json.error?.error_user_msg || json.error?.message || '';
        if (/misusing this feature|temporarily blocked|too fast|rate|user request limit|#17|code.*17\b/i.test(msg) || json.error?.code === 17 || json.error?.error_subcode === 17) {
          const wait = CONFIG.BACKOFF_BASE_MS * (attempt + 1);
          logFn(`RATE-LIMIT "${name}". Retry ${attempt+1}/${CONFIG.MAX_RETRIES} in ~${Math.round(wait/1000)}s…`, 'warning');
          await sleep(wait + Math.random() * 5000);
          continue;
        }
        logFn(`ERROR ${name}: ${msg}`, 'error');
        return json;
      } catch (e) {
        const wait = CONFIG.BACKOFF_BASE_MS * (attempt + 1);
        logFn(`NETWORK "${name}": ${e.message}. Retry in ~${Math.round(wait/1000)}s…`, 'warning');
        await sleep(wait);
      }
    }
    logFn(`ERROR ${name}: retries exhausted.`, 'error');
    return { error: { message: 'retries exhausted' } };
  }
};

/* -------------------- SCHEDULE UTILS -------------------- */
function parseTimeToMinutes(val) {
  const s = (val || '').trim();
  if (!s) return null;
  if (/^\d{1,2}$/.test(s)) return Math.floor(parseInt(s, 10) * 60 / 30) * 30;
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
  return Math.floor((h * 60 + mi) / 30) * 30;
}

const META_MIN = 0, META_MAX = 1410, META_LAST_START = 1380, STEP = 30;

function clampToSlotStart(m) {
  if (m == null || isNaN(m)) return null;
  let x = ((m % 1440) + 1440) % 1440;
  x = Math.floor(x / STEP) * STEP;
  return Math.min(Math.max(x, META_MIN), META_LAST_START);
}
function clampToEnd(m) {
  if (m == null || isNaN(m)) return null;
  let x = ((m % 1440) + 1440) % 1440;
  x = Math.floor(x / STEP) * STEP;
  return Math.min(Math.max(x, META_MIN), META_MAX);
}

function allWeekCustomSchedule(minute) {
  const start = clampToSlotStart(minute);
  const end = Math.min(start + STEP, META_MAX);
  return {
    schedule_type: 'CUSTOM',
    schedule: [0,1,2,3,4,5,6].map(d => ({ start_minute: start, end_minute: end, days: [d] }))
  };
}

function scheduleAtHours(hoursArr) {
  return {
    schedule_type: 'CUSTOM',
    schedule: hoursArr.flatMap(h => {
      const st = clampToSlotStart(h * 60);
      const en = Math.min(st + STEP, META_MAX);
      return [0,1,2,3,4,5,6].map(d => ({ start_minute: st, end_minute: en, days: [d] }));
    })
  };
}

// Convert total minutes → "HH:MM" string for rule title display
function minutesToTimeStr(m) {
  if (m == null) return '??:??';
  const h = Math.floor(m / 60) % 24;
  const mi = m % 60;
  return `${String(h).padStart(2,'0')}:${String(mi).padStart(2,'0')}`;
}

// One-shot daily schedule: fires once per day at the given minute slot
function scheduleAtMinute(minute) {
  return allWeekCustomSchedule(minute);
}

function semiHourlyWindow(onMinute, offMinute) {
  const hasOn  = onMinute  != null && !isNaN(onMinute);
  const hasOff = offMinute != null && !isNaN(offMinute);
  if (!hasOn && !hasOff) return { schedule_type: 'SEMI_HOURLY' };

  const start = hasOn  ? clampToSlotStart(onMinute) : META_MIN;
  const end   = hasOff ? clampToEnd(offMinute)       : META_MAX;
  const slots = [];
  const addSlot = (day, st) => {
    const s = clampToSlotStart(st);
    slots.push({ start_minute: s, end_minute: Math.min(s + STEP, META_MAX), days: [day] });
  };
  for (let d = 0; d < 7; d++) {
    if (hasOn && hasOff && start > end) {
      for (let m = start; m <= META_LAST_START; m += STEP) addSlot(d, m);
      for (let m = META_MIN; m < end; m += STEP) addSlot(d, m);
    } else {
      for (let m = start; m < end; m += STEP) addSlot(d, m);
    }
  }
  return { schedule_type: 'CUSTOM', schedule: slots };
}

function normalizeScheduleSpec(spec) {
  try {
    const s = typeof spec === 'string' ? JSON.parse(spec) : spec;
    if (!s || s.schedule_type !== 'CUSTOM' || !Array.isArray(s.schedule)) return spec;
    s.schedule = s.schedule.map(win => {
      let st = clampToSlotStart(+win.start_minute || 0);
      let en = clampToEnd(+win.end_minute || 0);
      if (en <= st) en = Math.min(st + STEP, META_MAX);
      if (en > META_MAX) en = META_MAX;
      return { start_minute: st, end_minute: en, days: Array.isArray(win.days) ? win.days : [0] };
    });
    return s;
  } catch { return spec; }
}

/* -------------------- CURRENCY HELPERS -------------------- */
function toUSDMinor(valMinor, rate, accCur) {
  const off = CURRENCY_OFFSETS[accCur] ?? 100;
  return Math.round((valMinor / off) / (rate || 1) * (CURRENCY_OFFSETS['USD'] ?? 100));
}
function fromUSDMinor(valUSDMinor, rate, accCur) {
  const off = CURRENCY_OFFSETS[accCur] ?? 100;
  return Math.round((valUSDMinor / 100) * (rate || 1) * off);
}
function convertRuleToUSD(rule, rate = 1, currency = 'USD') {
  if (rate === 1 && currency === 'USD') return rule;
  const r = JSON.parse(JSON.stringify(rule));
  const ev = typeof r.evaluation_spec === 'string' ? JSON.parse(r.evaluation_spec) : r.evaluation_spec;
  ev?.filters?.forEach(f => {
    if (CURRENCY_FIELDS.includes(f.field) && isFinite(+f.value))
      f.value = toUSDMinor(+f.value, rate, currency);
  });
  r.evaluation_spec = ev;
  return r;
}
function convertRuleFromUSD(rule, rate = 1, currency = 'USD') {
  if (rate === 1 && currency === 'USD') return rule;
  const r = JSON.parse(JSON.stringify(rule));
  const ev = typeof r.evaluation_spec === 'string' ? JSON.parse(r.evaluation_spec) : r.evaluation_spec;
  ev?.filters?.forEach(f => {
    if (CURRENCY_FIELDS.includes(f.field) && isFinite(+f.value))
      f.value = fromUSDMinor(+f.value, rate, currency);
  });
  r.evaluation_spec = ev;
  r.schedule_spec = normalizeScheduleSpec(r.schedule_spec);
  return r;
}

/* -------------------- GLOBAL STATE -------------------- */
let ACCOUNTS_CACHE = [];

/* -------------------- SEARCHABLE SELECT HELPER -------------------- */
// Wraps a <select> with a search input above it that filters options by
// textContent + value (case-insensitive substring). Works for both single
// and multi-select. Selected options are preserved during filtering.
function makeSearchableSelect(selectEl, opts) {
  if (!selectEl || selectEl._searchEnhanced) return null;
  selectEl._searchEnhanced = true;
  opts = opts || {};
  const placeholder = opts.placeholder || 'Search by name or ID...';
  const debounceMs = opts.debounceMs != null ? opts.debounceMs : 80;

  const buildIndex = () => Array.from(selectEl.options).map(o => ({
    el: o,
    key: ((o.textContent || '') + ' ' + (o.value || '')).toLowerCase()
  }));
  let index = buildIndex();

  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  input.style.cssText = 'width:100%;margin-bottom:6px;padding:6px 10px;' +
    'background:var(--card,#1a1a1a);color:var(--txt,#fff);' +
    'border:1px solid var(--bdr,#444);border-radius:6px;font-size:13px;' +
    'box-sizing:border-box;outline:none';
  input.addEventListener('focus', () => { input.style.borderColor = 'var(--acc,var(--accent))'; });
  input.addEventListener('blur', () => { input.style.borderColor = 'var(--bdr,#444)'; });

  selectEl.parentNode.insertBefore(input, selectEl);

  const apply = () => {
    const q = input.value.toLowerCase().trim();
    index.forEach(({ el, key }) => {
      const match = !q || key.includes(q);
      el.hidden = !match;
      el.style.display = match ? '' : 'none';
    });
  };

  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(apply, debounceMs);
  });

  // Call this after re-populating selectEl.options to rebuild the index.
  selectEl.refreshSearch = () => { index = buildIndex(); apply(); };

  return input;
}

// Select-all variant that respects current filter — only flips visible
// options. Use instead of `Array.from(sel.options).forEach(o => o.selected=v)`.
function selectAllVisible(selectEl, checked) {
  Array.from(selectEl.options).forEach(o => {
    if (!o.hidden) o.selected = checked;
  });
}

/* -------------------- ACCOUNTS LOADING -------------------- */
async function loadAllAccountsWithRules(log = (() => {})) {
  log('Loading accounts…');
  const items = await API.getAllPages('me/adaccounts', {
    fields: 'id,name,account_status,currency,account_currency_ratio_to_usd,adrules_library.limit(100){id}',
    limit: 100
  });
  ACCOUNTS_CACHE = (items || []).map(acc => ({
    id: (acc.id || '').replace('act_', ''),
    name: acc.name || acc.id,
    status: acc.account_status,
    currency: acc.currency || 'USD',
    conversionRate: acc.account_currency_ratio_to_usd || 1,
    ruleCount: acc.adrules_library?.data?.length || 0
  }));
  log(`Loaded ${ACCOUNTS_CACHE.length} accounts.`, 'success');
  return ACCOUNTS_CACHE;
}

/* -------------------- EXPORT / IMPORT -------------------- */
async function exportAutorules(accountId, log = (() => {})) {
  const acc = ACCOUNTS_CACHE.find(a => a.id === accountId);
  const currency = acc?.currency || 'USD';
  const rate     = acc?.conversionRate || 1;
  log(`Exporting rules from act_${accountId} (${currency}, rate=${rate})…`);
  const { data: list = [] } = await Rules.list(accountId);
  if (!list.length) { log('No autorules found.', 'warning'); return; }
  const rulesInUSD = list.map(rule => convertRuleToUSD({
    id: rule.id, name: rule.name, status: rule.status || 'ENABLED',
    evaluation_spec: typeof rule.evaluation_spec === 'string' ? JSON.parse(rule.evaluation_spec) : rule.evaluation_spec,
    execution_spec:  typeof rule.execution_spec  === 'string' ? JSON.parse(rule.execution_spec)  : rule.execution_spec,
    schedule_spec:   normalizeScheduleSpec(typeof rule.schedule_spec === 'string' ? JSON.parse(rule.schedule_spec) : rule.schedule_spec)
  }, rate, currency));
  const payload = {
    rules: rulesInUSD,
    metadata: { exportDate: new Date().toISOString(), sourceAccountId: accountId, sourceCurrency: currency, conversionRate: rate, apiVersion: CONFIG.VERSION }
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: `autorules_${accountId}_${new Date().toISOString().slice(0,10)}.json` });
  a.click(); URL.revokeObjectURL(url);
  log(`Exported ${rulesInUSD.length} rules to JSON.`, 'success');
}

async function importRulesToAccount(accountId, rules, clearExisting, log = (() => {})) {
  const acc = ACCOUNTS_CACHE.find(a => a.id === accountId);
  const currency = acc?.currency || 'USD';
  const rate     = acc?.conversionRate || 1;
  const name     = acc?.name || accountId;
  log(`Import → act_${accountId} (${name}), currency=${currency}, rate=${rate}`);
  if (clearExisting) await Rules.clear(accountId, log);
  let ok = 0;
  for (const rule of rules) {
    try {
      const conv = convertRuleFromUSD(rule, rate, currency);
      delete conv.id;
      const { evaluation_spec: ev, execution_spec: ex, name: title = 'Imported Rule' } = conv;
      const sc = normalizeScheduleSpec(conv.schedule_spec);
      if (!ev || !ex || !sc) { log(`Skip "${title}": missing specs`, 'warning'); continue; }
      const res = await Rules.addWithBackoff(accountId, title, ev, ex, sc, log);
      if (!res?.error) ok++;
    } catch (e) { log(`Error: ${e.message || e}`, 'error'); }
  }
  log(`Imported ${ok}/${rules.length} rules into ${name}`, 'success');
  const idx = ACCOUNTS_CACHE.findIndex(a => a.id === accountId);
  if (idx >= 0) ACCOUNTS_CACHE[idx].ruleCount = clearExisting ? ok : ACCOUNTS_CACHE[idx].ruleCount + ok;
}

/* -------------------- INJECT STYLES -------------------- */
if (!document.getElementById('ar-styles')) {
  const st = document.createElement('style');
  st.id = 'ar-styles';
  st.textContent = `
    /* ═══ ТЕМА TRADINGVIEW ═════════════════════════════════════════════════
       Токены — копия dist/tv-bookmarklet.js (источник: code/shared/theme/theme.ts).
       Букмарклет — самодостаточный B64-blob, импортировать читателя он не может,
       поэтому словарь ВШИТ. Меняешь цвет: theme.ts -> bun code/shared/theme/theme-cli.ts emit
       -> перенести TV_TOKENS_BODY сюда И во второй блок (#fbi-style, Inspector)
       -> регенерить B64. Правила ниже цвета не хардкодят — только var().

       v25.1: HUD снят целиком (glow, dot-grid, скан-линии, uppercase+разрядка,
       глиф ▸ в заголовках, бирюзовая база #04141a). Язык TradingView: фон
       сине-серый #131722, панели плоские (радиус 4px, теней нет), подписи обычным
       регистром, синий #2962FF только на интерактиве, зелёный/красный — вердикт. */
    #ar-modal {
      --bg:#131722; --surface:#1E222D; --surface-2:#2A2E39;
      --border:#2A2E39; --border-soft:#22262F; --bar:#131722;
      --text:#D1D4DC; --text-dim:#B2B5BE; --text-faint:#787B86;
      --accent:#2962FF; --accent-dim:#1E53E5; --accent-bg:rgba(41,98,255,.15); --on-accent:#FFFFFF;
      --good:#26A69A; --warn:#FF9800; --crit:#EF5350;
      --good-bg:rgba(38,166,154,.14); --warn-bg:rgba(255,152,0,.14); --crit-bg:rgba(239,83,80,.14);
      --font-ui:"Trebuchet MS",-apple-system,"Segoe UI",Roboto,sans-serif;
      --font-mono:ui-monospace,"SF Mono","JetBrains Mono","Cascadia Code",Menlo,monospace;
      --r:4px; --r-sm:3px;
      /* Старые имена оставлены алиасами: на них завязаны inline-стили в разметке,
         и вырезать их значит править сотню мест ради чистоты словаря. */
      --surf:var(--surface); --card:var(--surface); --bdr:var(--border);
      --txt:var(--text); --muted:var(--text-faint); --acc:var(--accent);
      --cyan:var(--accent); --ok:var(--good); --err:var(--crit);
    }
    #ar-modal,#ar-modal * { box-sizing:border-box; }
    #ar-modal { font-family:var(--font-ui); }
    /* Фон панели ровный: точечная сетка снята — она конкурировала с плотной формой. */
    #ar-modal::after { content:none; }
    #ar-modal > * { position:relative; z-index:1; }
    #ar-modal input,#ar-modal select { background:var(--bg); color:var(--text); border:1px solid var(--border); border-radius:var(--r-sm); padding:5px 9px; font-size:12px; outline:none; width:100%; font-family:var(--font-ui); transition:border-color .15s; }
    #ar-modal input[type="checkbox"],#ar-modal input[type="radio"] { width:auto; padding:0; background:transparent; border:none; border-radius:0; flex-shrink:0; }
    /* Фокус — тонкая синяя рамка, без кольца и свечения. */
    #ar-modal input:focus,#ar-modal select:focus { border-color:var(--accent); }
    #ar-modal input::placeholder { color:var(--text-faint); }
    #ar-modal textarea.ar-input { background:var(--bg); color:var(--text); border:1px solid var(--border); border-radius:var(--r-sm); padding:6px 9px; font-size:12px; outline:none; }
    #ar-modal textarea.ar-input:focus { border-color:var(--accent); }
    #ar-modal select option { background:var(--surface); }
    .ar-label { font-size:11px; color:var(--text-faint); display:block; margin-bottom:4px; font-weight:400; }
    .ar-btn { padding:5px 12px; border:1px solid var(--border); border-radius:var(--r-sm); font-weight:600; font-size:12px; cursor:pointer; font-family:var(--font-ui); background:none; color:var(--text-dim); transition:border-color .15s,color .15s,background .15s; }
    .ar-btn:hover { color:var(--text); border-color:var(--accent-dim); }
    /* Основное действие — единственная заливка акцентом. Градиент и свечение сняты. */
    .ar-btn-primary { background:var(--accent); border-color:var(--accent-dim); color:var(--on-accent); }
    .ar-btn-primary:hover { background:var(--accent-dim); color:var(--on-accent); }
    .ar-btn-danger  { background:var(--crit); border-color:var(--crit); color:var(--on-accent); }
    .ar-btn-danger:hover { color:var(--on-accent); border-color:var(--crit); }
    .ar-btn-ghost   { background:none; color:var(--text-dim); border-color:var(--border); }
    .ar-btn-ghost:hover { color:var(--text); border-color:var(--accent-dim); }
    .ar-btn-success { background:var(--good); border-color:var(--good); color:var(--on-accent); }
    .ar-btn-success:hover { color:var(--on-accent); border-color:var(--good); }
    .ar-btn-sm      { padding:3px 10px; font-size:11px; }
    /* Вкладки: обычный регистр, активная помечена подложкой акцента. */
    .ar-tab { padding:6px 14px; border:1px solid transparent; border-radius:var(--r-sm); background:transparent; color:var(--text-faint); font-weight:600; font-size:12px; cursor:pointer; font-family:var(--font-ui); transition:all .15s; }
    .ar-tab:hover { color:var(--text-dim); background:var(--surface); }
    .ar-tab.active { background:var(--accent-bg); color:var(--text); border-color:var(--accent); }
    /* Заголовок секции: вес и подчёркивающая линия вместо капслока и глифа. */
    .ar-sec-hdr { display:flex; align-items:center; gap:8px; padding:10px 0 8px; margin-top:10px; border-bottom:1px solid var(--border); cursor:pointer; user-select:none; }
    .ar-sec-hdr .ar-sec-title { flex:1; font-weight:600; font-size:12px; color:var(--text); display:flex; align-items:center; gap:6px; }
    .ar-sec-hdr .ar-sec-ico   { font-size:14px; }
    .ar-sec-hdr .ar-chev      { color:var(--text-faint); font-size:10px; transition:transform .2s; }
    .ar-sec-hdr.open .ar-chev { transform:rotate(180deg); }
    .ar-sec-body { position:relative; padding:12px 12px 4px; margin-top:2px; }
    .ar-sec-body > * { position:relative; z-index:1; }
    .ar-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px 16px; }
    .ar-grid .col2 { grid-column:span 2; }
    .ar-field { display:flex; flex-direction:column; }
    .ar-rule-new { font-size:10px; font-weight:600; color:var(--warn); background:var(--warn-bg); padding:1px 5px; border-radius:var(--r-sm); margin-left:5px; vertical-align:middle; }
    .ar-preset-row { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; }
    /* Пресеты и метки: нейтральный контур, акцент только под курсором. */
    .ar-preset-btn { padding:4px 12px; border:1px solid var(--border); border-radius:var(--r-sm); background:none; color:var(--text-dim); font-size:12px; font-weight:600; cursor:pointer; font-family:var(--font-ui); transition:all .15s; }
    .ar-preset-btn:hover { border-color:var(--accent); color:var(--text); }
    .ar-entity-row { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:4px; }
    .ar-entity-pill { padding:5px 14px; border:1px solid var(--border); border-radius:var(--r-sm); background:none; color:var(--text-faint); font-size:12px; font-weight:600; cursor:pointer; font-family:var(--font-ui); transition:all .15s; }
    .ar-entity-pill:hover { border-color:var(--accent-dim); color:var(--text-dim); }
    .ar-entity-pill.sel { background:var(--accent-bg); color:var(--text); border-color:var(--accent); }
    /* Справочная панель — плоская, тише формы. */
    .ar-info { background:var(--surface); border:1px solid var(--border); border-radius:var(--r); padding:10px 14px; font-size:11px; color:var(--text-faint); line-height:1.6; }
    .ar-divider { border:none; border-top:1px solid var(--border); margin:12px 0; }
    /* Журнал — единственное моноширинное место: поток строк, где важно выравнивание. */
    .ar-logbox { background:var(--bg); border:1px solid var(--border); border-radius:var(--r-sm); padding:8px 10px; height:120px; overflow:auto; font:11px/1.45 var(--font-mono); font-variant-numeric:tabular-nums; color:var(--text-dim); }
    /* Метка-вердикт: цвет несёт состояние, подложка тихая. */
    .ar-badge { display:inline-block; padding:2px 8px; border-radius:var(--r-sm); font-size:10.5px; font-weight:600; font-family:var(--font-ui); background:var(--surface-2); border:1px solid var(--border); color:var(--text-dim); }
    .ar-badge-ok   { background:var(--good-bg); border-color:var(--good); color:var(--good); }
    .ar-badge-warn { background:var(--warn-bg); border-color:var(--warn); color:var(--warn); }
    .ar-acc-item   { padding:7px 12px; border-radius:var(--r-sm); border:1px solid var(--border); margin-bottom:6px; background:var(--surface); cursor:pointer; display:flex; align-items:center; gap:10px; transition:border-color .15s; }
    .ar-acc-item:hover { border-color:var(--accent-dim); }
    .ar-acc-item.sel { border-color:var(--accent); background:var(--accent-bg); }
    /* Прогресс: сплошная синяя полоса — сегментация читалась как отдельная величина. */
    .ar-progress { position:relative; height:4px; background:var(--surface-2); border:none; border-radius:2px; overflow:hidden; margin-top:8px; }
    .ar-progress-bar { height:100%; background:var(--accent); width:0%; transition:width .3s; }
    .ar-progress::after { content:none; }
    /* Две колонки: журнал слева, вкладки справа. */
    #ar-modal .ar-body { display:flex; flex:1; min-height:0; gap:14px; overflow:hidden; }
    #ar-modal #ar-right { flex:1; min-width:0; display:flex; flex-direction:column; overflow:hidden; }
    #ar-modal .ar-lograil { width:330px; flex-shrink:0; display:flex; flex-direction:column; border:1px solid var(--border); border-radius:var(--r); background:var(--bg); overflow:hidden; transition:width .15s; }
    #ar-modal .ar-lograil.collapsed { width:40px; }
    #ar-modal .ar-railhead { flex-shrink:0; display:flex; align-items:center; justify-content:space-between; gap:6px; padding:9px 11px; font-size:11px; font-weight:400; color:var(--text-faint); border-bottom:1px solid var(--border); font-family:var(--font-ui); }
    #ar-modal .ar-lograil.collapsed .ar-railhead { justify-content:center; padding:9px 0; }
    #ar-modal .ar-railhead-btns { display:flex; gap:6px; flex-shrink:0; }
    #ar-modal .ar-railbtn { display:inline-flex; align-items:center; justify-content:center; min-width:24px; height:22px; padding:0 7px; background:none; border:1px solid var(--border); color:var(--text-dim); border-radius:var(--r-sm); font-size:12px; line-height:1; cursor:pointer; transition:all .15s; }
    #ar-modal .ar-railbtn:hover { color:var(--text); border-color:var(--accent-dim); }
    /* Состояние ленты: точка + слово, цвет = вердикт. Пульсация и свечение сняты. */
    #ar-modal .ar-railstatus { flex-shrink:0; display:flex; align-items:center; gap:7px; padding:8px 11px 6px; font-family:var(--font-ui); font-size:11px; font-weight:400; color:var(--good); }
    #ar-modal .ar-railstatus .dot { width:7px; height:7px; border-radius:50%; background:var(--good); }
    #ar-modal .ar-railstatus.warn { color:var(--warn); } #ar-modal .ar-railstatus.warn .dot { background:var(--warn); }
    #ar-modal .ar-railstatus.err  { color:var(--crit); } #ar-modal .ar-railstatus.err .dot { background:var(--crit); }
    #ar-modal .ar-railbody { flex:1; min-height:0; overflow:auto; padding:8px 10px; font:11px/1.45 var(--font-mono); font-variant-numeric:tabular-nums; color:var(--text-dim); background:var(--bg); }
    #ar-modal .ar-lograil.collapsed .ttl, #ar-modal .ar-lograil.collapsed .ar-railstatus, #ar-modal .ar-lograil.collapsed .ar-railbody, #ar-modal .ar-lograil.collapsed #ar-feed-clear, #ar-modal .ar-lograil.collapsed #ar-progress { display:none; }
    @media (max-width:760px){
      #ar-modal .ar-body { flex-direction:column; gap:10px; }
      #ar-modal .ar-lograil { width:auto !important; max-height:30vh; }
      #ar-modal .ar-lograil.collapsed { width:auto !important; max-height:36px; }
    }
  `;
  document.head.appendChild(st);
}

/* -------------------- UI: SHELL -------------------- */
function makeModal() {
  // Remove existing modal if present
  const old = document.getElementById('ar-modal');
  if (old) old.remove();

  const wrap = document.createElement('div');
  wrap.id = 'ar-modal';
  // HUD: dark-teal console bg + brighter cyan border + inset cyan rim (matches launcher panel). v24.7: corner brackets removed.
  // v24.3 fix: modal is a NON-scrolling flex column (overflow:hidden) at fixed max-height. Header + tab-bar stay pinned (flex-shrink:0);
  // the 7 tab divs live inside #ar-scroll (flex:1; overflow:auto) which scrolls. So #ar-modal::before brackets frame the fixed
  // shell and no longer ride away on long tabs. (mirrors the launcher header→body→scroll structure)
  // v24.6 dock: right-fixed full-height side panel with an integrated LIVE FEED rail.
  // Width 1140px — left log rail (330px) + tab content (matches FB Launcher's panel width).
  // Left corners only (14px 0 0 14px) — right edge is flush to screen.
  Object.assign(wrap.style, {
    position:'fixed', top:'0', right:'0', left:'auto', transform:'none',
    width:'1140px', maxWidth:'96vw', height:'100vh', maxHeight:'100vh', overflow:'hidden',
    display:'flex', flexDirection:'column',
    background:'linear-gradient(180deg,var(--bg) 0%,var(--bg) 100%)', color:'var(--txt)', borderRadius:'14px 0 0 14px',
    padding:'20px 22px', boxShadow:'-8px 0 40px rgba(0,0,0,.7),inset 0 0 0 1px var(--accent-bg)',
    zIndex:'2000000001', fontFamily:'system-ui,-apple-system,Segoe UI,Roboto,Arial',
    border:'1px solid var(--border)', borderRight:'none'
  });

  // HUD: header → mono command-bar. Status LED (green) + "METACTRL // PRO" uppercase tracked title. Version/host badges kept.
  wrap.innerHTML = `
    <div style="flex-shrink:0;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding:11px 14px;background:var(--surface);border:1px solid var(--border);border-radius:var(--r)">
      <div style="display:flex;align-items:center;gap:11px">
        <span style="width:9px;height:9px;border-radius:50%;background:var(--good);box-shadow:0 0 8px var(--good);flex-shrink:0;display:inline-block"></span>
        <h2 style="margin:0;font-size:13px;font-weight:600;color:var(--text);font-family:var(--font-ui)">MetaCtrl <span style="color:var(--text-faint);font-weight:400">PRO</span></h2>
        <span class="ar-badge" style="font-size:10px">${CONFIG.APP_VERSION}</span>
        <span class="ar-badge" style="font-size:10px;opacity:.7">${CONFIG.HOST.replace('https://','')}</span>
      </div>
      <button id="ar-close" class="ar-btn ar-btn-sm">✕ Close</button>
    </div>
  `;

  // v24.5: two-column body — left LIVE FEED rail (the action log; was a separate floating
  // panel) + right column holding the tab bar and the scrolling tab content.
  const bodyRow = document.createElement('div');
  bodyRow.className = 'ar-body';

  const rail = document.createElement('aside');
  rail.id = 'ar-lograil';
  rail.className = 'ar-lograil' + (STATE_RAIL_COLLAPSED ? ' collapsed' : '');
  rail.innerHTML = `
    <div class="ar-railhead">
      <span class="ttl">Журнал<span id="ar-feed-count" style="opacity:.55;font-weight:400"></span></span>
      <span class="ar-railhead-btns">
        <button id="ar-feed-clear" class="ar-railbtn" title="Clear feed">⟲</button>
        <button id="ar-rail-toggle" class="ar-railbtn" title="Collapse">${STATE_RAIL_COLLAPSED ? '▶' : '◀'}</button>
      </span>
    </div>
    <div class="ar-railstatus" id="ar-railstatus"><span class="dot"></span><span class="ar-railword">STATUS: ONLINE</span></div>
    <div class="ar-progress" id="ar-progress" style="display:none;margin:0 11px 8px"><div class="ar-progress-bar" id="ar-progress-bar"></div></div>
    <div class="ar-railbody" id="ar-feed"></div>`;

  const right = document.createElement('div');
  right.id = 'ar-right';
  right.innerHTML = `
    <div class="ar-tabbar" style="flex-shrink:0;display:flex;gap:8px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bdr);flex-wrap:wrap">
      <button id="tab-ar"    class="ar-tab">⚙️ Autorules</button>
      <button id="tab-col"   class="ar-tab">📋 Column Presets</button>
      <button id="tab-anl"   class="ar-tab">📊 Analytics</button>
      <button id="tab-met"   class="ar-tab">📐 Custom Metrics</button>
      <button id="tab-insp"  class="ar-tab">🔎 Accounts</button>
      <button id="tab-tgt"   class="ar-tab">🎯 Targeting</button>
      <button id="tab-px"    class="ar-tab">🔗 Pixel Manager</button>
      <button id="tab-ops"   class="ar-tab">🛠 Ops</button>
      <button id="tab-links" class="ar-tab">🌐 Links</button>
    </div>
  `;

  // v24.3 fix: single inner scroll container holds all 7 tab divs. It (not #ar-modal) scrolls, so the modal's corner
  // brackets stay fixed. setTab toggles display on the divs by reference — still valid inside the wrapper; ids unchanged.
  const scroll = document.createElement('div');
  scroll.id = 'ar-scroll';
  // v24.7: padding so the last row's glow (Generate Rules button) isn't clipped by overflow:auto
  // and content has breathing room at the bottom (matches FB Launcher's .fbl-main padding).
  Object.assign(scroll.style, { flex:'1', minHeight:'0', overflow:'auto', padding:'2px 10px 24px 10px' });

  const ar    = document.createElement('div'); ar.id    = 'ar-ar';
  const col   = document.createElement('div'); col.id   = 'ar-col';
  const anl   = document.createElement('div'); anl.id   = 'ar-anl';
  const met   = document.createElement('div'); met.id   = 'ar-met';
  const insp  = document.createElement('div'); insp.id  = 'ar-insp';
  const tgt   = document.createElement('div'); tgt.id   = 'ar-tgt';
  const px    = document.createElement('div'); px.id    = 'ar-px';
  const ops   = document.createElement('div'); ops.id   = 'ar-ops';
  const links = document.createElement('div'); links.id = 'ar-links';
  scroll.appendChild(ar);
  scroll.appendChild(col);
  scroll.appendChild(anl);
  scroll.appendChild(met);
  scroll.appendChild(insp);
  scroll.appendChild(tgt);
  scroll.appendChild(px);
  scroll.appendChild(ops);
  scroll.appendChild(links);
  right.appendChild(scroll);
  bodyRow.appendChild(rail);
  bodyRow.appendChild(right);
  wrap.appendChild(bodyRow);
  document.body.appendChild(wrap);

  // v24.5: mount the action log into the rail + wire its controls (clear / collapse).
  STATUS.mount(rail.querySelector('#ar-feed'), rail.querySelector('#ar-railstatus'), rail.querySelector('#ar-feed-count'));
  rail.querySelector('#ar-feed-clear').onclick = () => STATUS.clear();
  rail.querySelector('#ar-rail-toggle').onclick = () => {
    STATE_RAIL_COLLAPSED = !STATE_RAIL_COLLAPSED;
    rail.classList.toggle('collapsed', STATE_RAIL_COLLAPSED);
    rail.querySelector('#ar-rail-toggle').textContent = STATE_RAIL_COLLAPSED ? '▶' : '◀';
  };

  wrap.querySelector('#ar-close').onclick    = () => wrap.remove();
  wrap.querySelector('#tab-ar').onclick      = () => { setTab('ar'); };
  wrap.querySelector('#tab-col').onclick     = () => { setTab('col'); };
  wrap.querySelector('#tab-anl').onclick     = () => { setTab('anl'); };
  wrap.querySelector('#tab-insp').onclick    = () => { setTab('insp'); };
  wrap.querySelector('#tab-tgt').onclick     = () => { setTab('tgt'); };
  wrap.querySelector('#tab-met').onclick     = () => { setTab('met'); };
  wrap.querySelector('#tab-px').onclick      = () => { setTab('px'); };
  wrap.querySelector('#tab-ops').onclick     = () => { setTab('ops'); };
  wrap.querySelector('#tab-links').onclick   = () => { setTab('links'); };

  function setTab(t) {
    ar.style.display    = t === 'ar'    ? 'block' : 'none';
    col.style.display   = t === 'col'   ? 'block' : 'none';
    anl.style.display   = t === 'anl'   ? 'block' : 'none';
    met.style.display   = t === 'met'   ? 'block' : 'none';
    insp.style.display  = t === 'insp'  ? 'block' : 'none';
    tgt.style.display   = t === 'tgt'   ? 'block' : 'none';
    px.style.display    = t === 'px'    ? 'block' : 'none';
    ops.style.display   = t === 'ops'   ? 'block' : 'none';
    links.style.display = t === 'links' ? 'block' : 'none';
    wrap.querySelector('#tab-ar').classList.toggle('active',    t === 'ar');
    wrap.querySelector('#tab-col').classList.toggle('active',   t === 'col');
    wrap.querySelector('#tab-anl').classList.toggle('active',   t === 'anl');
    wrap.querySelector('#tab-met').classList.toggle('active',   t === 'met');
    if (t === 'met' && met.__cmInit) met.__cmInit();   // lazy: fetch existing metrics only on first open
    wrap.querySelector('#tab-insp').classList.toggle('active',  t === 'insp');
    wrap.querySelector('#tab-tgt').classList.toggle('active',   t === 'tgt');
    if (t === 'tgt' && tgt.__tgInit) tgt.__tgInit();   // lazy: read account controls only on first open
    wrap.querySelector('#tab-px').classList.toggle('active',    t === 'px');
    wrap.querySelector('#tab-ops').classList.toggle('active',   t === 'ops');
    wrap.querySelector('#tab-links').classList.toggle('active', t === 'links');
  }
  return { wrap, ar, col, anl, met, insp, tgt, px, ops, links, setTab };
}


/* -------------------- UI: GENERATOR -------------------- */
function mountGenerator(container) {
  container.innerHTML = '';

  // ---- helpers ----
  function section(container, ico, title, startOpen = true) {
    const hdr = document.createElement('div');
    hdr.className = 'ar-sec-hdr' + (startOpen ? ' open' : '');
    hdr.innerHTML = `<span class="ar-sec-ico">${ico}</span><span class="ar-sec-title">${title}</span><span class="ar-chev">▼</span>`;
    container.appendChild(hdr);
    const body = document.createElement('div');
    body.className = 'ar-sec-body';
    body.style.display = startOpen ? 'block' : 'none';
    container.appendChild(body);
    hdr.addEventListener('click', () => {
      const open = body.style.display !== 'none';
      body.style.display = open ? 'none' : 'block';
      hdr.classList.toggle('open', !open);
    });
    return body;
  }

  function field(parent, labelText, inputEl, hint = '') {
    const wrap = document.createElement('div');
    wrap.className = 'ar-field';
    const lbl = document.createElement('label');
    lbl.className = 'ar-label';
    lbl.textContent = labelText;
    if (hint) lbl.title = hint;
    wrap.appendChild(lbl);
    wrap.appendChild(inputEl);
    parent.appendChild(wrap);
    return inputEl;
  }

  function inp(val = '', ph = '') {
    const el = document.createElement('input');
    el.value = val; el.placeholder = ph;
    return el;
  }

  function ruleCard(parent, name, desc, isNew = false) {
    const lbl = document.createElement('label');
    lbl.title = desc;
    lbl.style.cssText = 'display:flex;align-items:flex-start;gap:7px;padding:4px 8px;cursor:pointer;border-radius:4px;font-size:12px;color:var(--txt);font-weight:400;line-height:1.6;user-select:none;width:100%;max-width:100%;box-sizing:border-box;overflow:hidden;';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.value = name;
    cb.style.cssText = 'accent-color:var(--acc);cursor:pointer;flex-shrink:0;width:13px;height:13px;margin-top:3px;padding:0;border:none;background:transparent;';
    const textWrap = document.createElement('span');
    textWrap.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    textWrap.title = name;
    textWrap.textContent = name;
    lbl.appendChild(cb);
    lbl.appendChild(textWrap);
    if (isNew) {
      const badge = document.createElement('span');
      badge.className = 'ar-rule-new';
      badge.textContent = 'NEW';
      textWrap.appendChild(badge);
    }
    lbl.addEventListener('mouseenter', () => { lbl.style.background = 'var(--accent-bg)'; });
    lbl.addEventListener('mouseleave', () => { lbl.style.background = cb.checked ? 'var(--accent-bg)' : ''; });
    cb.addEventListener('change', () => { lbl.style.background = cb.checked ? 'var(--accent-bg)' : ''; });
    parent.appendChild(lbl);
    return cb;
  }

  // ---- presets ----
  const PRESETS = {
    conservative: { maxCPC:'7.00', maxLeadCost:'7.00', maxCPARegistration:'7.00', maxDepositCost:'40.00', roasHigh:'1.6', roasBoostPct:'15', roasBoostCap:'200.00', roasLowCut:'0.8', roasCutPct:'15', roasMinDailyBudget:'15.00', roasMinSpend:'10.00', roasLowPause:'0.6', roasSpendLimitPause:'80.00', roasRecover:'1.1', recoveryMult:'0.85', minCTR:'0.3', maxFrequency:'5.0' },
    moderate:     { maxCPC:'5.00', maxLeadCost:'5.00', maxCPARegistration:'5.00', maxDepositCost:'30.00', roasHigh:'1.4', roasBoostPct:'20', roasBoostCap:'300.00', roasLowCut:'0.9', roasCutPct:'20', roasMinDailyBudget:'10.00', roasMinSpend:'5.00',  roasLowPause:'0.7', roasSpendLimitPause:'50.00', roasRecover:'1.0', recoveryMult:'0.9',  minCTR:'0.5', maxFrequency:'3.5' },
    aggressive:   { maxCPC:'3.00', maxLeadCost:'3.00', maxCPARegistration:'3.00', maxDepositCost:'20.00', roasHigh:'1.2', roasBoostPct:'30', roasBoostCap:'500.00', roasLowCut:'1.0', roasCutPct:'25', roasMinDailyBudget:'8.00',  roasMinSpend:'3.00',  roasLowPause:'0.9', roasSpendLimitPause:'30.00', roasRecover:'1.0', recoveryMult:'0.95', minCTR:'0.7', maxFrequency:'2.5' },
    leadgen: {
      // thresholds
      maxCPC:'5.00', maxLeadCost:'0', maxCPARegistration:'0', maxDepositCost:'9.00',
      // ROAS pause/unpause
      roasLowPause:'0.6', roasSpendLimitPause:'29.00', roasRecover:'1.0', recoveryMult:'0.9',
      // ROAS budget boost/cut
      roasHigh:'1.4', roasBoostPct:'20', roasBoostCap:'7000.00', roasLowCut:'0.9', roasCutPct:'20',
      roasMinDailyBudget:'10.00', roasMinSpend:'5.00',
      // CTR Guard
      minCTR:'2', minSpendCTR:'10.00',
      // Frequency Burn
      maxFrequency:'2', minSpendFreq:'20.00', minImpressionsFreq:'100',
      // Impressions Guard
      minImpressionsLead:'1000', minSpendImpressions:'15.00',
      // Daily Spend Cap
      budgetExhaustion:'80.00',
      // CPM Guard
      maxCPM:'200.00', minSpendCPM:'5.00',
      // Budget boost % purchases
      boostPurchCount:'5', boostPurchCap:'7000.00', boostPurchPct:'20',
      // Budget boost % leads
      boostLeadCount:'5', boostLeadCap:'200.00', boostLeadPct:'20',
      // Budget fixed: +$2100 after 30 purchases
      _pbCount:'30', _pbAmount:'2100.00',
      // entity
      _entity: 'AD',
      _entityKeyword: 'CTRL',
      // schedule
      _onName: 'RESUME', _onTime: '05',
      _offName: 'HOLD',  _offTime: '20',
      _killTime: '20',
      _morningResetTime: '05',
      _morningResetWindow: 'LAST_7D',
      _mrCntClick: '1',
      // Morning Reset spend-based: [checked, N, mult]
      _mrSpA: { click: [true, '1', '2'],  lead: [false,'1','1.5'], reg: [false,'1','1.5'], purch: [false,'1','1'] },
      _mrSpB: { click: [true, '1', '1.5'], lead: [false,'1','1'],  reg: [false,'1','1'],   purch: [false,'1','1'] },
      // rules to enable (all others disabled)
      _rules: [
        'TurnOff Without Clicks with spent maxCPC',
        'TurnOff With Expensive CPC',
        'TurnOff Without Purchases',
        'TurnOff With Expensive Purchases',
        'TurnOff High Impressions No Purchases',
        'TurnOff Daily Budget Exhaustion',
        'CPM Guard',
        'CTR Guard',
        'Frequency Burn',
        'TurnOn If Cheap Click (CPC)',
        'TurnOn If Cheap Purchase (CPP)',
        'TurnOn If Clicks Present (>0)',
        'TurnOn If Purchases Present (>0)',
        'TurnOn by Name at Time',
        'TurnOff by Name at Time',
        'Kill Switch: TurnOff All at Time',
        'Morning Reset: TurnOn by 7-day CPL',
        'Budget: Increase budget by amount after N purchases',
        'Budget: Boost % after N purchases with good CPP',
        'Budget: Boost % after N leads with good CPL',
        'ROAS: Pause if low & spend reached',
        'ROAS: Unpause if recovered',
      ]
    },
    gambling_plus3: {
      // thresholds (CPC cents, Lead $20, Reg $60, Deposit $220)
      maxCPC:'8.00', maxLeadCost:'20.00', maxCPARegistration:'60.00', maxDepositCost:'220.00',
      // ROAS
      roasLowPause:'0.6', roasSpendLimitPause:'50.00', roasRecover:'1.0', recoveryMult:'0.9',
      roasHigh:'1.4', roasBoostPct:'20', roasBoostCap:'7000.00', roasLowCut:'0.9', roasCutPct:'20',
      roasMinDailyBudget:'10.00', roasMinSpend:'5.00',
      // CTR Guard
      minCTR:'0.7', minSpendCTR:'10.00',
      // Frequency Burn
      maxFrequency:'2', minSpendFreq:'20.00', minImpressionsFreq:'100',
      // Impressions Guard
      minImpressionsLead:'1000', minSpendImpressions:'15.00',
      // Daily Spend Cap
      budgetExhaustion:'80.00',
      // CPM Guard
      maxCPM:'200.00', minSpendCPM:'5.00',
      // Budget boost % purchases: +20% after 1 purchase, cap $7000
      boostPurchCount:'1', boostPurchCap:'7000.00', boostPurchPct:'20',
      // Budget boost % leads
      boostLeadCount:'5', boostLeadCap:'200.00', boostLeadPct:'20',
      // Budget fixed: +$2100 after 1 purchase
      _pbCount:'1', _pbAmount:'2100.00',
      // entity
      _entity: 'AD',
      _entityKeyword: 'CTRL',
      // schedule: TZ UTC+3 — ON at 00:00, OFF at 23:00 cabinet time
      _onName: 'RESUME', _onTime: '00',
      _offName: 'HOLD',  _offTime: '23',
      _killTime: '23',
      _morningResetTime: '00',
      _morningResetWindow: 'LAST_7D',
      _mrCntClick: '1',
      _mrSpA: { click: [true, '1', '2'],  lead: [false,'1','1.5'], reg: [false,'1','1.5'], purch: [false,'1','1'] },
      _mrSpB: { click: [true, '2', '1'],  lead: [false,'1','1'],   reg: [false,'1','1'],   purch: [false,'1','1'] },
      _rules: [
        'TurnOff Without Clicks with spent maxCPC',
        'TurnOff With Expensive CPC',
        'TurnOff Without Leads',
        'TurnOff With Expensive Leads and No Registrations or Purchase',
        'TurnOff Without Registrations',
        'TurnOff With Expensive Registrations',
        'TurnOff Without Purchases',
        'TurnOff With Expensive Purchases',
        'TurnOff High Impressions No Purchases',
        'TurnOff Daily Budget Exhaustion',
        'CPM Guard',
        'CTR Guard',
        'Frequency Burn',
        'TurnOn If Cheap Click (CPC)',
        'TurnOn If Cheap Lead (CPL)',
        'TurnOn If Cheap Registration (CPA)',
        'TurnOn If Cheap Purchase (CPP)',
        'TurnOn If Clicks Present (>0)',
        'TurnOn If Leads Present (>0)',
        'TurnOn If Registrations Present (>0)',
        'TurnOn If Purchases Present (>0)',
        'TurnOn by Name at Time',
        'TurnOff by Name at Time',
        'Kill Switch: TurnOff All at Time',
        'Morning Reset: TurnOn by 7-day CPL',
        'Budget: Increase budget by amount after N purchases',
        'Budget: Boost % after N purchases with good CPP',
      ]
    }
  };

  // ---- preset row ----
  const presetRow = document.createElement('div');
  presetRow.className = 'ar-preset-row';
  presetRow.innerHTML = `<span style="font-size:12px;color:var(--muted);line-height:28px">Quick presets:</span>`;
  container.appendChild(presetRow);

  // ---- info ----
  const infoBox = document.createElement('div');
  infoBox.className = 'ar-info col2';
  infoBox.innerHTML = `
    <b>How it works</b> · All checks use <b>TODAY</b> (account timezone).<br>
    Budget Rules — Boost % every 30 min · ROAS boost 00:00 / 14:00 · ROAS cut 13:00 (account time).<br>
    Switch Rules — SEMI_HOURLY (~30–60 min). UNPAUSE restricted to [ON;OFF] window if set.<br>
    Active keyword — applies rules only to entities whose name contains the keyword.
  `;
  container.appendChild(infoBox);

  // ---- 1. Entity & Scope ----
  const entSec = section(container, '🎯', 'Entity & Scope', true);
  const entityRow = document.createElement('div');
  entityRow.className = 'ar-entity-row';
  const entityPills = {};
  ['CAMPAIGN','ADSET','AD'].forEach(t => {
    const pill = document.createElement('div');
    pill.className = 'ar-entity-pill';
    // Подпись обычным регистром; значение остаётся CAMPAIGN/ADSET/AD — на нём висит генерация.
    pill.textContent = t.charAt(0) + t.slice(1).toLowerCase();
    pill.dataset.val = t;
    pill.onclick = () => {
      Object.values(entityPills).forEach(p => p.classList.remove('sel'));
      pill.classList.add('sel');
    };
    entityPills[t] = pill;
    entityRow.appendChild(pill);
  });
  entityPills['CAMPAIGN'].classList.add('sel');
  entSec.appendChild(entityRow);

  const entGrid = document.createElement('div');
  entGrid.className = 'ar-grid';
  entGrid.style.marginTop = '10px';
  entSec.appendChild(entGrid);

  let entityKwInput = field(entGrid, 'Apply rules only to entities whose name contains (CTRL keyword)', inp('CTRL', 'e.g. CTRL — leave empty to apply to all'));
  Object.assign(entityKwInput.parentElement.style, { gridColumn: 'span 2' });
  const entKwInfo = document.createElement('div');
  entKwInfo.className = 'ar-info';
  entKwInfo.style.gridColumn = 'span 2';
  entKwInfo.textContent = 'CTRL keyword — if set, all generated rules will only fire on entities whose name contains this keyword. Leave empty to apply rules to all entities.';
  entGrid.appendChild(entKwInfo);

  // ---- 2. Cost Thresholds ----
  const thrSec  = section(container, '💰', 'Cost Thresholds (account currency)', true);
  const thrGrid = document.createElement('div');
  thrGrid.className = 'ar-grid';
  thrSec.appendChild(thrGrid);

  let maxCPCInput         = field(thrGrid, 'Max CPC', inp('5.00'));
  let maxLeadCostInput    = field(thrGrid, 'Max Cost per Lead (CPL)', inp('5.00'));
  let maxCPARegInput      = field(thrGrid, 'Max Cost per Registration (CPA)', inp('5.00'));
  let maxDepositCostInput = field(thrGrid, 'Max Cost per Purchase (CPP)', inp('30.00'));

  // ---- 3. Schedule (ON/OFF by Name) ----
  const schSec  = section(container, '📅', 'Schedule — ON / OFF by Name at Time', true);
  const schGrid = document.createElement('div');
  schGrid.className = 'ar-grid';
  schSec.appendChild(schGrid);

  let onNameInput  = field(schGrid, 'Turn ON if name contains', inp('RESUME', 'e.g. RESUME'));
  let onTimeInput  = field(schGrid, 'Turn ON at time (HH or HH:MM)', inp('08', '08 or 08:00'));
  let offNameInput = field(schGrid, 'Turn OFF if name contains', inp('HOLD', 'e.g. HOLD'));
  let offTimeInput = field(schGrid, 'Turn OFF at time (HH or HH:MM)', inp('20', '20 or 20:00'));

  // TurnOff All at Time (no name filter)
  const schAllHdr = document.createElement('div');
  schAllHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  schAllHdr.textContent = '— Kill Switch — turn OFF all entities at time (no name filter) —';
  schGrid.appendChild(schAllHdr);
  const schAllInfo = document.createElement('div');
  schAllInfo.className = 'ar-info';
  schAllInfo.style.gridColumn = 'span 2';
  schAllInfo.textContent = 'Safety rule: pauses ALL entities of selected type at specified time. No name filter. Use as end-of-day kill switch.';
  schGrid.appendChild(schAllInfo);

  let killTimeInput = field(schGrid, 'Kill switch time (HH or HH:MM)', inp('23', '23 or 23:00'));
  Object.assign(killTimeInput.parentElement.style, { gridColumn: 'span 2' });

  // Morning Reset — configurable conditions
  const schResetHdr = document.createElement('div');
  schResetHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  schResetHdr.textContent = '— Morning Reset — unpause if performance metrics are within target —';
  schGrid.appendChild(schResetHdr);
  const schResetInfo = document.createElement('div');
  schResetInfo.className = 'ar-info';
  schResetInfo.style.gridColumn = 'span 2';
  schResetInfo.textContent = 'Unpause at set time if ALL checked conditions are met. Cost conditions: CPC any level, CPL/CPA/CPP — CAMPAIGN only. Count conditions: work on all levels.';
  schGrid.appendChild(schResetInfo);

  let morningResetTimeInput = field(schGrid, 'Fire at time (HH or HH:MM)', inp('08', '08 or 08:00'));

  // Time window selector (YESTERDAY / LAST_3D / LAST_7D)
  const mrWindowWrap = document.createElement('div');
  mrWindowWrap.className = 'ar-field';
  const mrWindowLbl = document.createElement('label');
  mrWindowLbl.className = 'ar-label';
  mrWindowLbl.textContent = 'Evaluation window';
  const mrWindowSel = document.createElement('select');
  mrWindowSel.style.cssText = 'width:100%;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 6px;font-size:12px';
  [['YESTERDAY','Yesterday'],['LAST_3D','Last 3 days'],['LAST_7D','Last 7 days']].forEach(([v,t]) => {
    const o = document.createElement('option');
    o.value = v; o.textContent = t;
    if (v === 'LAST_7D') o.selected = true;
    mrWindowSel.appendChild(o);
  });
  mrWindowWrap.appendChild(mrWindowLbl);
  mrWindowWrap.appendChild(mrWindowSel);
  schGrid.appendChild(mrWindowWrap);

  // Condition rows: [cbVar, inputVar, label, placeholder, field_key]
  const mrCondDefs = [
    ['mrCpcCb',  'mrCpcInput',  'Max CPC (any level)',         'e.g. 0.50', 'cost_per_link_click'],
    ['mrCplCb',  'mrCplInput',  'Max CPL — CAMPAIGN only',    'e.g. 5.00',  'cost_per_lead_fb'],
    ['mrCpaCb',  'mrCpaInput',  'Max CPA registration — CAMPAIGN only', 'e.g. 8.00', 'cost_per_complete_registration_fb'],
    ['mrCppCb',  'mrCppInput',  'Max CPP (purchase) — CAMPAIGN only',   'e.g. 25.00', 'cost_per_purchase_fb'],
  ];
  const mrCondVars = {};
  const mrCondBlock = document.createElement('div');
  mrCondBlock.style.cssText = 'grid-column:span 2;display:flex;flex-direction:column;gap:4px;margin-top:2px';
  mrCondDefs.forEach(([cbKey, inpKey, lbl, ph]) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.style.cssText = 'accent-color:var(--acc);flex-shrink:0;width:13px;height:13px';
    const labelEl = document.createElement('span');
    labelEl.style.cssText = 'font-size:12px;color:var(--txt);flex:1;min-width:0';
    labelEl.textContent = lbl;
    const inputEl = document.createElement('input');
    inputEl.placeholder = ph;
    inputEl.style.cssText = 'width:80px;flex-shrink:0;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 6px;font-size:12px';
    inputEl.disabled = true;
    cb.onchange = () => { inputEl.disabled = !cb.checked; };
    row.appendChild(cb); row.appendChild(labelEl); row.appendChild(inputEl);
    mrCondBlock.appendChild(row);
    mrCondVars[cbKey] = cb;
    mrCondVars[inpKey] = inputEl;
  });
  schGrid.appendChild(mrCondBlock);

  // Count conditions subheader
  const mrCountHdr = document.createElement('div');
  mrCountHdr.style.cssText = 'grid-column:span 2;font-size:11px;font-weight:700;color:var(--muted);margin-top:8px;';
  mrCountHdr.textContent = 'MIN COUNT CONDITIONS (all levels: CAMPAIGN / ADSET / AD)';
  schGrid.appendChild(mrCountHdr);

  // Count condition rows: [cbKey, inpKey, label, placeholder, fb_field, operator]
  const mrCntDefs = [
    ['mrCntClickCb',  'mrCntClickInput',  'Min clicks',        'e.g. 1',  'link_click',                                       'GREATER_THAN'],
    ['mrCntLeadCb',   'mrCntLeadInput',   'Min leads',         'e.g. 1',  'offsite_conversion.fb_pixel_lead',                  'GREATER_THAN'],
    ['mrCntRegCb',    'mrCntRegInput',    'Min registrations', 'e.g. 1',  'offsite_conversion.fb_pixel_complete_registration', 'GREATER_THAN'],
    ['mrCntPurchCb',  'mrCntPurchInput',  'Min purchases',     'e.g. 1',  'offsite_conversion.fb_pixel_purchase',              'GREATER_THAN'],
  ];
  const mrCntVars = {};
  const mrCntBlock = document.createElement('div');
  mrCntBlock.style.cssText = 'grid-column:span 2;display:flex;flex-direction:column;gap:4px;margin-top:2px';
  mrCntDefs.forEach(([cbKey, inpKey, lbl, ph]) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px;';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.style.cssText = 'accent-color:var(--acc);flex-shrink:0;width:13px;height:13px';
    const labelEl = document.createElement('span');
    labelEl.style.cssText = 'font-size:12px;color:var(--txt);flex:1;min-width:0';
    labelEl.textContent = lbl;
    const inputEl = document.createElement('input');
    inputEl.placeholder = ph; inputEl.value = '1';
    inputEl.style.cssText = 'width:80px;flex-shrink:0;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 6px;font-size:12px';
    inputEl.disabled = true;
    cb.onchange = () => { inputEl.disabled = !cb.checked; };
    row.appendChild(cb); row.appendChild(labelEl); row.appendChild(inputEl);
    mrCntBlock.appendChild(row);
    mrCntVars[cbKey] = cb;
    mrCntVars[inpKey] = inputEl;
  });
  schGrid.appendChild(mrCntBlock);

  // Spend-based conditions subheader
  const mrSpendHdr = document.createElement('div');
  mrSpendHdr.style.cssText = 'grid-column:span 2;font-size:11px;font-weight:700;color:var(--muted);margin-top:8px;';
  mrSpendHdr.textContent = 'SPEND-BASED CONDITIONS (all levels — AD-safe, uses YESTERDAY window)';
  schGrid.appendChild(mrSpendHdr);

  // --- Scenario A: "gave results, not expensive" ---
  // clicks >= minN AND spent < threshold × mult  →  cheap result, worth waking up
  const mrSpAHdr = document.createElement('div');
  mrSpAHdr.style.cssText = 'grid-column:span 2;font-size:11px;color:var(--accent);font-weight:600;margin-top:6px';
  mrSpAHdr.textContent = 'A — Good result / cheap: clicks ≥ N  AND  spent < threshold × mult';
  schGrid.appendChild(mrSpAHdr);

  // [cbKey, multKey, cntKey, label, thresholdRef, defaultMult, defaultCnt]
  const mrSpADefs = [
    ['mrSpAClickCb',  'mrSpAClickMult',  'mrSpAClickCnt',  'clicks ≥ N  AND  spent < maxCPC × mult',       'maxCPC',             '2',   '1'],
    ['mrSpALeadCb',   'mrSpALeadMult',   'mrSpALeadCnt',   'leads ≥ N  AND  spent < maxLeadCost × mult',   'maxLeadCost',        '1.5', '1'],
    ['mrSpARegCb',    'mrSpARegMult',    'mrSpARegCnt',    'regs ≥ N  AND  spent < maxCPA × mult',         'maxCPARegistration', '1.5', '1'],
    ['mrSpAPurchCb',  'mrSpAPurchMult',  'mrSpAPurchCnt',  'purchases ≥ N  AND  spent < maxCPP × mult',    'maxDepositCost',     '1',   '1'],
  ];
  const mrSpAVars = {};
  const mrSpABlock = document.createElement('div');
  mrSpABlock.style.cssText = 'grid-column:span 2;display:flex;flex-direction:column;gap:5px';
  mrSpADefs.forEach(([cbKey, multKey, cntKey, lbl,, defaultMult, defaultCnt]) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.style.cssText = 'accent-color:var(--acc);flex-shrink:0;width:13px;height:13px';
    const labelEl = document.createElement('span');
    labelEl.style.cssText = 'font-size:12px;color:var(--txt);flex:1;min-width:140px';
    labelEl.textContent = lbl;
    const cntWrap = document.createElement('span');
    cntWrap.style.cssText = 'display:flex;align-items:center;gap:3px;font-size:11px;color:var(--muted)';
    cntWrap.textContent = 'N≥';
    const cntEl = document.createElement('input');
    cntEl.value = defaultCnt; cntEl.placeholder = 'N';
    cntEl.style.cssText = 'width:42px;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 5px;font-size:12px';
    cntEl.disabled = true;
    cntWrap.appendChild(cntEl);
    const multWrap = document.createElement('span');
    multWrap.style.cssText = 'display:flex;align-items:center;gap:3px;font-size:11px;color:var(--muted)';
    multWrap.textContent = '×=';
    const multEl = document.createElement('input');
    multEl.value = defaultMult; multEl.placeholder = '×';
    multEl.style.cssText = 'width:42px;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 5px;font-size:12px';
    multEl.disabled = true;
    multWrap.appendChild(multEl);
    cb.onchange = () => { cntEl.disabled = !cb.checked; multEl.disabled = !cb.checked; };
    row.appendChild(cb); row.appendChild(labelEl); row.appendChild(cntWrap); row.appendChild(multWrap);
    mrSpABlock.appendChild(row);
    mrSpAVars[cbKey] = cb; mrSpAVars[multKey] = multEl; mrSpAVars[cntKey] = cntEl;
  });
  schGrid.appendChild(mrSpABlock);

  // --- Scenario B: "barely ran, give another chance" ---
  // clicks < maxN AND spent < threshold × mult  →  almost no activity, retry
  const mrSpBHdr = document.createElement('div');
  mrSpBHdr.style.cssText = 'grid-column:span 2;font-size:11px;color:var(--vert-gambling);font-weight:600;margin-top:8px';
  mrSpBHdr.textContent = 'B — Barely ran / give chance: clicks < N  AND  spent < threshold × mult';
  schGrid.appendChild(mrSpBHdr);

  const mrSpBDefs = [
    ['mrSpBClickCb',  'mrSpBClickMult',  'mrSpBClickCnt',  'clicks < N  AND  spent < maxCPC × mult',       'maxCPC',             '1',   '2'],
    ['mrSpBLeadCb',   'mrSpBLeadMult',   'mrSpBLeadCnt',   'leads < N  AND  spent < maxLeadCost × mult',   'maxLeadCost',        '1',   '1'],
    ['mrSpBRegCb',    'mrSpBRegMult',    'mrSpBRegCnt',    'regs < N  AND  spent < maxCPA × mult',         'maxCPARegistration', '1',   '1'],
    ['mrSpBPurchCb',  'mrSpBPurchMult',  'mrSpBPurchCnt',  'purchases < N  AND  spent < maxCPP × mult',    'maxDepositCost',     '1',   '1'],
  ];
  const mrSpBVars = {};
  const mrSpBBlock = document.createElement('div');
  mrSpBBlock.style.cssText = 'grid-column:span 2;display:flex;flex-direction:column;gap:5px';
  mrSpBDefs.forEach(([cbKey, multKey, cntKey, lbl,, defaultMult, defaultCnt]) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.style.cssText = 'accent-color:var(--acc);flex-shrink:0;width:13px;height:13px';
    const labelEl = document.createElement('span');
    labelEl.style.cssText = 'font-size:12px;color:var(--txt);flex:1;min-width:140px';
    labelEl.textContent = lbl;
    const cntWrap = document.createElement('span');
    cntWrap.style.cssText = 'display:flex;align-items:center;gap:3px;font-size:11px;color:var(--muted)';
    cntWrap.textContent = 'N<';
    const cntEl = document.createElement('input');
    cntEl.value = defaultCnt; cntEl.placeholder = 'N';
    cntEl.style.cssText = 'width:42px;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 5px;font-size:12px';
    cntEl.disabled = true;
    cntWrap.appendChild(cntEl);
    const multWrap = document.createElement('span');
    multWrap.style.cssText = 'display:flex;align-items:center;gap:3px;font-size:11px;color:var(--muted)';
    multWrap.textContent = '×=';
    const multEl = document.createElement('input');
    multEl.value = defaultMult; multEl.placeholder = '×';
    multEl.style.cssText = 'width:42px;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:6px;padding:3px 5px;font-size:12px';
    multEl.disabled = true;
    multWrap.appendChild(multEl);
    cb.onchange = () => { cntEl.disabled = !cb.checked; multEl.disabled = !cb.checked; };
    row.appendChild(cb); row.appendChild(labelEl); row.appendChild(cntWrap); row.appendChild(multWrap);
    mrSpBBlock.appendChild(row);
    mrSpBVars[cbKey] = cb; mrSpBVars[multKey] = multEl; mrSpBVars[cntKey] = cntEl;
  });
  schGrid.appendChild(mrSpBBlock);

  // ---- 4. Pause Triggers ----
  const protSec  = section(container, '⏸️', 'Pause Triggers', false);
  const protGrid = document.createElement('div');
  protGrid.className = 'ar-grid';
  protSec.appendChild(protGrid);

  // CTR Guard
  const ctrHdr = document.createElement('div');
  ctrHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:2px';
  ctrHdr.textContent = '— CTR Guard — pause if CTR is too low (weak creative) —';
  protGrid.appendChild(ctrHdr);

  let minCTRInput          = field(protGrid, 'Min CTR % (pause if below)', inp('0.5', '0.5'));
  let minSpendCTRInput     = field(protGrid, 'Min spend before firing (currency)', inp('10.00', 'e.g. 10.00'));

  // Frequency Burn
  const freqHdr = document.createElement('div');
  freqHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  freqHdr.textContent = '— Frequency Burn — pause if audience is over-exposed —';
  protGrid.appendChild(freqHdr);

  let maxFrequencyInput    = field(protGrid, 'Max frequency (pause if above)', inp('3.5', '3.5'));
  let minSpendFreqInput    = field(protGrid, 'Min spend before firing (currency)', inp('20.00', 'e.g. 20.00'));
  let minImpressionsFreqInput = field(protGrid, 'Min impressions before firing', inp('100', 'e.g. 100'));

  // Impressions Guard
  const impHdr = document.createElement('div');
  impHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  impHdr.textContent = '— Impressions Guard — pause if N+ impressions but zero conversions —';
  protGrid.appendChild(impHdr);

  let minImpressionsLeadInput     = field(protGrid, 'Min impressions before firing', inp('3000', 'e.g. 3000'));
  let minSpendImpressionsInput    = field(protGrid, 'Min spend before firing (currency)', inp('15.00', 'e.g. 15.00'));

  // Daily Spend Cap
  const budgetExhHdr = document.createElement('div');
  budgetExhHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  budgetExhHdr.textContent = '— Daily Spend Cap — pause when total spend for today exceeds threshold —';
  protGrid.appendChild(budgetExhHdr);

  const budgetExhInfo = document.createElement('div');
  budgetExhInfo.className = 'ar-info';
  budgetExhInfo.style.gridColumn = 'span 2';
  budgetExhInfo.textContent = 'Use this as a manual daily budget cap: if the entity spends more than the threshold in a single day, it gets paused. Useful when you need per-entity spend control without relying on FB campaign budgets.';
  protGrid.appendChild(budgetExhInfo);

  let budgetExhaustionInput = field(protGrid, 'Pause if spent today exceeds (currency)', inp('80.00', 'e.g. 80.00'));
  Object.assign(budgetExhaustionInput.parentElement.style, { gridColumn: 'span 2' });

  // CPM Guard
  const cpmHdr = document.createElement('div');
  cpmHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  cpmHdr.textContent = '— CPM Guard — pause if CPM is too high (expensive traffic) —';
  protGrid.appendChild(cpmHdr);
  const cpmInfo = document.createElement('div');
  cpmInfo.className = 'ar-info';
  cpmInfo.style.gridColumn = 'span 2';
  cpmInfo.textContent = 'Fires every 30 min. Recommended: maxCPM $100–150 for leadgen.';
  protGrid.appendChild(cpmInfo);
  let maxCPMInput       = field(protGrid, 'Max CPM — pause if above (currency)', inp('150.00', 'e.g. 150.00'));
  let minSpendCPMInput  = field(protGrid, 'Min spend before firing (currency)', inp('5.00', 'e.g. 5.00'));
  const cpmLimitInfo = document.createElement('div');
  cpmLimitInfo.className = 'ar-info';
  cpmLimitInfo.style.gridColumn = 'span 2';
  cpmLimitInfo.textContent = '⚠️ CPM Guard works on CAMPAIGN level only — will be skipped on ADSET/AD due to FB API limitations.';
  protGrid.appendChild(cpmLimitInfo);

  // ---- 5. Budget Scaling ----
  const pbSec  = section(container, '🚀', 'Budget Scaling', false);
  const pbGrid = document.createElement('div');
  pbGrid.className = 'ar-grid';
  pbSec.appendChild(pbGrid);

  // Boost by fixed amount on N purchases
  const pbAmtHdr = document.createElement('div');
  pbAmtHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:2px';
  pbAmtHdr.textContent = '— Increase budget by fixed amount after N purchases —';
  pbGrid.appendChild(pbAmtHdr);

  let pbCountInput   = field(pbGrid, 'Purchases needed to trigger (N)', inp('1', 'e.g. 1'));
  let pbAmountInput  = field(pbGrid, 'Increase budget by (currency)', inp('10.00', 'e.g. 10.00'));
  let pbCapInput     = field(pbGrid, 'Max daily budget cap (prevents repeated boosts)', inp('', 'e.g. 100.00'));
  Object.assign(pbCapInput.parentElement.style, { gridColumn: 'span 2' });

  // Boost by % on good CPP
  const boostPurchHdr = document.createElement('div');
  boostPurchHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  boostPurchHdr.textContent = '— Increase budget by % when N+ purchases at good CPP —';
  pbGrid.appendChild(boostPurchHdr);

  let boostPurchCountInput  = field(pbGrid, 'Min purchases to trigger', inp('3', 'e.g. 3'));
  let boostPurchAmtInput    = field(pbGrid, 'Increase budget by %', inp('20', 'e.g. 20'));
  let boostPurchCapInput    = field(pbGrid, 'Max daily budget cap (currency)', inp('200.00', 'e.g. 200.00'));

  // Boost by % on good CPL (leads)
  const boostLeadHdr = document.createElement('div');
  boostLeadHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  boostLeadHdr.textContent = '— Increase budget by % when N+ leads at good CPL —';
  pbGrid.appendChild(boostLeadHdr);

  let boostLeadCountInput = field(pbGrid, 'Min leads to trigger', inp('5', 'e.g. 5'));
  let boostLeadAmtInput   = field(pbGrid, 'Increase budget by %', inp('20', 'e.g. 20'));
  let boostLeadCapInput   = field(pbGrid, 'Max daily budget cap (currency)', inp('200.00', 'e.g. 200.00'));

  // ROAS Budget Boost/Cut
  const roasBudScaleHdr = document.createElement('div');
  roasBudScaleHdr.style.cssText = 'grid-column:span 2;font-weight:700;font-size:12px;color:var(--muted);margin-top:8px';
  roasBudScaleHdr.textContent = '— ROAS-based budget boost / cut (website_purchase_roas, TODAY) —';
  pbGrid.appendChild(roasBudScaleHdr);

  let roasCampNameInput     = field(pbGrid, 'Apply only if Campaign name contains (optional)', inp('', 'e.g. SCALE_'));
  Object.assign(roasCampNameInput.parentElement.style, { gridColumn: 'span 2' });

  let roasMinSpendInput      = field(pbGrid, 'Min spend before ROAS checks', inp('5.00'));
  let roasHighInput          = field(pbGrid, 'ROAS high threshold — boost if >', inp('1.4'));
  let roasBoostPctInput      = field(pbGrid, 'Budget boost %', inp('20'));
  let roasBoostCapInput      = field(pbGrid, 'Boost daily cap (currency)', inp('300.00'));
  let roasLowCutInput        = field(pbGrid, 'ROAS low threshold — cut if <', inp('0.9'));
  let roasCutPctInput        = field(pbGrid, 'Budget cut %', inp('20'));
  let roasMinDailyBudgInput  = field(pbGrid, 'Min daily budget floor (currency)', inp('10.00'));

  // ---- 6. ROAS Pause / Unpause ----
  const roasSec  = section(container, '📊', 'ROAS Pause / Unpause', false);
  const roasGrid = document.createElement('div');
  roasGrid.className = 'ar-grid';
  roasSec.appendChild(roasGrid);

  let roasLowPauseInput     = field(roasGrid, 'Pause if ROAS <', inp('0.7'));
  let roasSpendLimitInput   = field(roasGrid, 'Min spend before pause triggers (currency)', inp('50.00'));
  let roasRecoverInput      = field(roasGrid, 'Unpause if ROAS recovers >', inp('1.0'));
  let recovMultInput = field(roasGrid, 'Price-based unpause threshold (0.9 = 90% of CPL/CPA/CPP limit)', inp('0.9', '0.0–1.0'), 'Price-based UNPAUSE rules trigger at this fraction of the pause threshold');
  Object.assign(recovMultInput.parentElement.style, { gridColumn: 'span 2' });

  // ---- rule checklist ----
  const rulesSec = section(container, '☑️', 'Choose Rules', true);
  const rulesWrap = document.createElement('div');
  rulesWrap.style.cssText = 'display:block;width:100%;';
  rulesSec.appendChild(rulesWrap);

  // RULE_DEFS: [name, desc, isNew] — or ['__group__', label] for visual dividers
  const RULE_DEFS = [
    // ⏸️ Pause / Protection
    ['__group__', '⏸️ Pause / Protection'],
    ['TurnOff Without Clicks with spent maxCPC',              '0 link clicks after spending max CPC budget', false],
    ['TurnOff With Expensive CPC',                            'CAMPAIGN: CPC>max & no conversions. ADSET/AD: spent≥maxCPC×2 & clicks<2', false],
    ['TurnOff Without Leads',                                 '5+ clicks but zero leads today', false],
    ['TurnOff With Expensive Leads and No Registrations or Purchase', 'CAMPAIGN: CPL>max & no regs/purch. ADSET/AD: spent≥maxCPL×2.5 & leads<2', false],
    ['TurnOff Without Registrations',                         '5+ leads but zero registrations', false],
    ['TurnOff With Expensive Registrations',                  'CAMPAIGN: CPA>max & 1+ reg & no purch. ADSET/AD: spent≥maxCPA×2.5 & regs<2', false],
    ['TurnOff Without Purchases',                             'Spent ≥ target CPP with zero purchases', false],
    ['TurnOff With Expensive Purchases',                      'CAMPAIGN: CPP>max & 1+ purchase. ADSET/AD: spent≥maxCPP×2.5 & purchases<2', false],
    ['CTR Guard',                                             'Pause if CTR is too low after min spend — weak creative', true],
    ['Frequency Burn',                                        'Pause if frequency too high & no leads/purchases — audience fatigue', true],
    ['TurnOff High Impressions No Leads',                     'Pause if N+ impressions & min spend but zero leads — traffic without conversions', true],
    ['TurnOff High Impressions No Purchases',                 'Pause if N+ impressions & min spend but zero purchases — traffic without deposits', true],
    ['TurnOff Daily Budget Exhaustion',                       'Pause when total spend today exceeds your set threshold — acts as a manual per-entity daily budget cap', true],
    ['CPM Guard',                                             'Pause if CPM is too high after min spend — weak creative — CAMPAIGN only', true],
    // ▶️ Resume / Unpause — smart (cost check on CAMPAIGN, spend guard on ADSET/AD)
    ['__group__', '▶️ Resume / Unpause — smart (cost on CAMPAIGN · spend guard on ADSET/AD)'],
    ['TurnOn If Cheap Click (CPC)',                           'CAMPAIGN: clicks>0 & CPC≤max×recovMult. ADSET/AD: clicks>1 & spent<maxCPC×2', false],
    ['TurnOn If Cheap Lead (CPL)',                            'CAMPAIGN: leads>0 & CPL≤max×recovMult. ADSET/AD: leads>1 & spent<maxCPL×2', false],
    ['TurnOn If Cheap Registration (CPA)',                    'CAMPAIGN: regs>0 & CPA≤max×recovMult. ADSET/AD: regs>1 & spent<maxCPA×2', false],
    ['TurnOn If Cheap Purchase (CPP)',                        'CAMPAIGN: purchases>0 & CPP≤max×recovMult. ADSET/AD: purchases>1 & spent<maxCPP×2', false],
    ['TurnOn If Clicks Present (>0)',                         'CAMPAIGN: clicks>0 & CPC≤max. ADSET/AD: clicks>0 & spent<maxCPC×1.5', false],
    ['TurnOn If Leads Present (>0)',                          'CAMPAIGN: leads>0 & CPL≤max. ADSET/AD: leads>0 & spent<maxCPL×1.5', false],
    ['TurnOn If Registrations Present (>0)',                  'CAMPAIGN: regs>0 & CPA≤max. ADSET/AD: regs>0 & spent<maxCPA×1.5', false],
    ['TurnOn If Purchases Present (>0)',                      'CAMPAIGN: purchases>0 & CPP≤max. ADSET/AD: purchases>0 & spent<maxCPP×1.5', false],
    // 📅 Schedule
    ['__group__', '📅 Schedule'],
    ['TurnOn by Name at Time',                                'Enable entities whose name contains ON keyword at set time', false],
    ['TurnOff by Name at Time',                               'Pause entities whose name contains OFF keyword at set time', false],
    ['Kill Switch: TurnOff All at Time',                      'Safety: pause ALL entities of selected type at set time — no name filter', true],
    ['Morning Reset: TurnOn by 7-day CPL',                    'Unpause at set time if selected metrics (CPC/CPL/CPA/CPP) are within target — window: yesterday / 3d / 7d', true],
    // 💰 Budget Scaling
    ['__group__', '💰 Budget Scaling'],
    ['Budget: Increase budget by amount after N purchases',   'Scale budget by fixed amount when purchase count hits N', false],
    ['Budget: Boost % after N purchases with good CPP',       'Scale budget % when N+ purchases arrive at acceptable CPP', true],
    ['Budget: Boost % after N leads with good CPL',           'Scale budget % every ~12h when N+ leads arrive (FB min interval for budget rules) — CAMPAIGN only', true],
    ['ROAS: Boost budget if high',                            'Boost budget at 09:00 & 12:00 when ROAS exceeds high threshold', false],
    ['ROAS: Cut budget if low',                               'Cut budget at 13:00 when ROAS is below low threshold', false],
    // 📊 ROAS Pause / Unpause
    ['__group__', '📊 ROAS Pause / Unpause'],
    ['ROAS: Pause if low & spend reached',                    'Pause when ROAS is critically low after minimum spend', false],
    ['ROAS: Unpause if recovered',                            'Resume paused entities when ROAS recovers above threshold', false],
  ];

  const ruleCbs = {};
  RULE_DEFS.forEach(entry => {
    if (entry[0] === '__group__') {
      const grp = document.createElement('div');
      grp.style.cssText = 'width:100%;font-size:11px;font-weight:700;color:var(--muted);padding:8px 8px 4px;border-top:1px solid var(--bdr);margin-top:4px';
      grp.textContent = entry[1];
      rulesWrap.appendChild(grp);
    } else {
      const [name, desc, isNew] = entry;
      ruleCbs[name] = ruleCard(rulesWrap, name, desc, isNew);
    }
  });

  const selRow = document.createElement('div');
  selRow.style.cssText = 'display:flex;gap:8px;margin-top:10px';
  const btnAll  = document.createElement('button');
  btnAll.className = 'ar-btn ar-btn-ghost ar-btn-sm';
  btnAll.textContent = 'Select All';
  const btnNone = document.createElement('button');
  btnNone.className = 'ar-btn ar-btn-ghost ar-btn-sm';
  btnNone.textContent = 'Deselect All';
  selRow.appendChild(btnAll);
  selRow.appendChild(btnNone);
  rulesSec.appendChild(selRow);

  btnAll.onclick  = () => Object.entries(ruleCbs).forEach(([,cb]) => { cb.checked=true;  cb.dispatchEvent(new Event('change')); });
  btnNone.onclick = () => Object.entries(ruleCbs).forEach(([,cb]) => { cb.checked=false; cb.dispatchEvent(new Event('change')); });

  // ---- target accounts ----
  const accSec = section(container, '🏦', 'Target Accounts (optional — defaults to current account)', false);
  const accSecInfo = document.createElement('div');
  accSecInfo.className = 'ar-info';
  accSecInfo.style.marginBottom = '10px';
  accSecInfo.textContent = 'By default rules are generated for the current account from the URL. Load all accounts to target multiple accounts at once.';
  accSec.appendChild(accSecInfo);

  const accActRow = document.createElement('div');
  accActRow.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap';
  const btnLoadAccs = document.createElement('button');
  btnLoadAccs.className = 'ar-btn ar-btn-ghost ar-btn-sm';
  btnLoadAccs.textContent = '🔄 Load All Accounts';
  const accSelAllWrap = document.createElement('label');
  accSelAllWrap.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer;display:none';
  const accSelAllCb = document.createElement('input');
  accSelAllCb.type = 'checkbox'; accSelAllCb.style.accentColor = 'var(--acc)';
  accSelAllWrap.appendChild(accSelAllCb);
  accSelAllWrap.appendChild(document.createTextNode('Select all'));
  accActRow.appendChild(btnLoadAccs);
  accActRow.appendChild(accSelAllWrap);
  accSec.appendChild(accActRow);

  const accList = document.createElement('select');
  accList.multiple = true;
  accList.size = 4;
  accList.style.cssText = 'display:none;width:100%;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:8px;padding:4px';
  accSec.appendChild(accList);

  btnLoadAccs.onclick = async () => {
    btnLoadAccs.disabled = true; btnLoadAccs.textContent = '⏳ Loading…';
    try {
      await loadAllAccountsWithRules((m,t) => STATUS.log(m,t));
      accList.innerHTML = '';
      ACCOUNTS_CACHE.forEach(a => {
        const o = document.createElement('option');
        o.value = a.id;
        o.textContent = `${a.status === 1 ? '● ' : a.status === 2 || a.status === 101 ? '● ' : '● '}${a.name} (${a.id}) [${a.ruleCount}r] ${a.currency}`;
        o.style.color = a.status === 1 ? 'var(--good)' : (a.status === 2 || a.status === 101) ? 'var(--crit)' : 'var(--warn)';
        accList.appendChild(o);
      });
      accList.style.display = ACCOUNTS_CACHE.length ? 'block' : 'none';
      accList.size = Math.min(8, Math.max(3, ACCOUNTS_CACHE.length));
      accSelAllWrap.style.display = ACCOUNTS_CACHE.length ? 'flex' : 'none';
      if (ACCOUNTS_CACHE.length) {
        if (accList._searchEnhanced) accList.refreshSearch();
        else makeSearchableSelect(accList, { placeholder: 'Search accounts by name or ID...' });
      }
      btnLoadAccs.textContent = '🔄 Reload Accounts';
    } catch(e) { STATUS.log(`Load error: ${e.message}`, 'error'); }
    finally { btnLoadAccs.disabled = false; }
  };
  accSelAllCb.onchange = () => selectAllVisible(accList, accSelAllCb.checked);

  // ---- actions ----
  const hr = document.createElement('hr'); hr.className = 'ar-divider';
  container.appendChild(hr);
  const actRow = document.createElement('div');
  actRow.style.cssText = 'display:flex;gap:12px;align-items:center';
  const btnGen = document.createElement('button');
  btnGen.className = 'ar-btn ar-btn-primary';
  btnGen.style.minWidth = '140px';
  btnGen.textContent = '⚡ Generate Rules';
  // v24.6: progress bar moved into the LIVE FEED rail (built in makeModal); resolved by id in btnGen.onclick.
  // v25.12: destructive option — danger styling, pushed away from the CTA, and the button
  // announces the delete before the click (text swap). Actual confirm() guard is in the handler.
  const clearCb = document.createElement('input');
  clearCb.type = 'checkbox'; clearCb.id = 'ar-clear-existing';
  clearCb.style.cssText = 'margin-left:auto;accent-color:var(--crit)';
  const clearLbl = document.createElement('label');
  clearLbl.htmlFor = 'ar-clear-existing';
  clearLbl.textContent = '🗑 Delete existing rules';
  clearLbl.style.cssText = 'font-size:12px;cursor:pointer;user-select:none;color:var(--crit)';
  clearCb.onchange = () => {
    btnGen.textContent = clearCb.checked ? '⚡ Generate & Delete Existing' : '⚡ Generate Rules';
    btnGen.style.background = clearCb.checked ? 'linear-gradient(135deg,var(--crit),var(--crit))' : '';
  };
  actRow.appendChild(btnGen);
  actRow.appendChild(clearCb);
  actRow.appendChild(clearLbl);
  container.appendChild(actRow);

  // ---- wire up presets ----
  const inputMap = {
    maxCPC: maxCPCInput, maxLeadCost: maxLeadCostInput, maxCPARegistration: maxCPARegInput,
    maxDepositCost: maxDepositCostInput, roasHigh: roasHighInput, roasBoostPct: roasBoostPctInput,
    roasBoostCap: roasBoostCapInput, roasLowCut: roasLowCutInput, roasCutPct: roasCutPctInput,
    roasMinDailyBudget: roasMinDailyBudgInput, roasMinSpend: roasMinSpendInput,
    roasLowPause: roasLowPauseInput, roasSpendLimitPause: roasSpendLimitInput,
    roasRecover: roasRecoverInput, recoveryMult: recovMultInput,
    minCTR: minCTRInput, maxFrequency: maxFrequencyInput,
    minImpressionsLead: minImpressionsLeadInput, minSpendImpressions: minSpendImpressionsInput,
    maxCPM: maxCPMInput, minSpendCPM: minSpendCPMInput,
    budgetExhaustion: budgetExhaustionInput,
    boostPurchCount: boostPurchCountInput, boostPurchCap: boostPurchCapInput, boostPurchPct: boostPurchAmtInput,
    boostLeadCount: boostLeadCountInput, boostLeadCap: boostLeadCapInput, boostLeadPct: boostLeadAmtInput,
    minSpendCTR: minSpendCTRInput, minSpendFreq: minSpendFreqInput, minImpressionsFreq: minImpressionsFreqInput
  };

  function applyPreset(level) {
    const p = PRESETS[level];
    // numeric/text inputs
    Object.entries(p).forEach(([k, v]) => { if (!k.startsWith('_') && inputMap[k]) inputMap[k].value = v; });
    // entity type
    if (p._entity) {
      Object.values(entityPills).forEach(pl => pl.classList.remove('sel'));
      if (entityPills[p._entity]) entityPills[p._entity].classList.add('sel');
    }
    // entity keyword
    if (p._entityKeyword !== undefined) entityKwInput.value = p._entityKeyword;
    // schedule fields
    if (p._onName   !== undefined) onNameInput.value   = p._onName;
    if (p._onTime   !== undefined) onTimeInput.value   = p._onTime;
    if (p._offName  !== undefined) offNameInput.value  = p._offName;
    if (p._offTime  !== undefined) offTimeInput.value  = p._offTime;
    if (p._killTime !== undefined) killTimeInput.value = p._killTime;
    if (p._morningResetTime   !== undefined) morningResetTimeInput.value = p._morningResetTime;
    if (p._morningResetWindow !== undefined) mrWindowSel.value = p._morningResetWindow;
    // morning reset count conditions
    if (p._mrCntClick !== undefined) {
      mrCntVars.mrCntClickCb.checked = true; mrCntVars.mrCntClickInput.disabled = false; mrCntVars.mrCntClickInput.value = p._mrCntClick;
      mrCntVars.mrCntLeadCb.checked  = false; mrCntVars.mrCntLeadInput.disabled  = true;
      mrCntVars.mrCntRegCb.checked   = false; mrCntVars.mrCntRegInput.disabled   = true;
      mrCntVars.mrCntPurchCb.checked = false; mrCntVars.mrCntPurchInput.disabled = true;
    }
    // morning reset spend-based conditions (Scenario A and B)
    // Format: { A: { click:[checked, N, mult], lead:..., reg:..., purch:... }, B: { ... } }
    if (p._mrSpA !== undefined) {
      const defs = { click: ['mrSpAClickCb','mrSpAClickMult','mrSpAClickCnt'], lead: ['mrSpALeadCb','mrSpALeadMult','mrSpALeadCnt'], reg: ['mrSpARegCb','mrSpARegMult','mrSpARegCnt'], purch: ['mrSpAPurchCb','mrSpAPurchMult','mrSpAPurchCnt'] };
      Object.entries(defs).forEach(([key, [cbK, multK, cntK]]) => {
        const val = p._mrSpA[key];
        const checked = !!(val && val[0]);
        mrSpAVars[cbK].checked = checked;
        mrSpAVars[multK].disabled = !checked; mrSpAVars[cntK].disabled = !checked;
        if (val) { mrSpAVars[cntK].value = val[1]; mrSpAVars[multK].value = val[2]; }
      });
    }
    if (p._mrSpB !== undefined) {
      const defs = { click: ['mrSpBClickCb','mrSpBClickMult','mrSpBClickCnt'], lead: ['mrSpBLeadCb','mrSpBLeadMult','mrSpBLeadCnt'], reg: ['mrSpBRegCb','mrSpBRegMult','mrSpBRegCnt'], purch: ['mrSpBPurchCb','mrSpBPurchMult','mrSpBPurchCnt'] };
      Object.entries(defs).forEach(([key, [cbK, multK, cntK]]) => {
        const val = p._mrSpB[key];
        const checked = !!(val && val[0]);
        mrSpBVars[cbK].checked = checked;
        mrSpBVars[multK].disabled = !checked; mrSpBVars[cntK].disabled = !checked;
        if (val) { mrSpBVars[cntK].value = val[1]; mrSpBVars[multK].value = val[2]; }
      });
    }
    // budget fixed boost fields
    if (p._pbCount  !== undefined) pbCountInput.value  = p._pbCount;
    if (p._pbAmount !== undefined) pbAmountInput.value = p._pbAmount;
    // rule checkboxes
    if (p._rules) {
      const enabledSet = new Set(p._rules);
      Object.entries(ruleCbs).forEach(([name, cb]) => {
        cb.checked = enabledSet.has(name);
        cb.dispatchEvent(new Event('change'));
      });
    }
  }

  ['conservative','moderate','aggressive'].forEach(level => {
    const btn = document.createElement('button');
    btn.className = 'ar-preset-btn';
    btn.textContent = level.charAt(0).toUpperCase() + level.slice(1);
    btn.onclick = () => applyPreset(level);
    presetRow.appendChild(btn);
  });

  // Leadgen preset button (highlighted)
  const leadgenBtn = document.createElement('button');
  leadgenBtn.className = 'ar-preset-btn';
  leadgenBtn.style.cssText = 'font-weight:700';
  leadgenBtn.textContent = '🎯 Leadgen';
  leadgenBtn.onclick = () => applyPreset('leadgen');
  presetRow.appendChild(leadgenBtn);

  // Gambling preset button. v25.20: "Gambl +3" and "Gambl -7" were one and the same preset —
  // ON/OFF hours are in the CABINET's timezone, so one set fits cabs on UTC+3 and UTC-7 alike.
  const gambBtn = document.createElement('button');
  gambBtn.className = 'ar-preset-btn';
  gambBtn.style.cssText = 'font-weight:700';
  gambBtn.textContent = '🎰 Gambl';
  gambBtn.title = 'ON 00:00 · OFF / Kill Switch 23:00 — by the ad account timezone, so it fits cabs on UTC+3 and UTC-7 alike';
  gambBtn.onclick = () => applyPreset('gambling_plus3');
  presetRow.appendChild(gambBtn);

  // ---- generate ----
  btnGen.onclick = async () => {
    STATUS.clear();
    STATUS.show('Generating rules…');
    const log = (m, t='info') => STATUS.log(m, t);

    const artype = Object.values(entityPills).find(p => p.classList.contains('sel'))?.dataset?.val;
    if (!artype) { alert('Select entity type.'); return; }

    const selectedRules = RULE_DEFS.map(([n]) => n).filter(n => ruleCbs[n]?.checked);
    if (!selectedRules.length) { alert('Select at least one rule.'); return; }

    btnGen.disabled = true;
    btnGen.textContent = '⏳ Working…';
    // v24.6: progress bar lives in the LIVE FEED rail (built by makeModal) — resolve by id.
    const progress = document.getElementById('ar-progress');
    const progressBar = document.getElementById('ar-progress-bar');
    if (progress) progress.style.display = 'block';
    if (progressBar) progressBar.style.width = '0%';

    try {
      const ctx = {
        artype,
        thresholds: {
          maxCPC:             Math.round(+(maxCPCInput.value||'0') * 100),
          maxLeadCost:        Math.round(+(maxLeadCostInput.value||'0') * 100),
          maxCPARegistration: Math.round(+(maxCPARegInput.value||'0') * 100),
          maxDepositCost:     Math.round(+(maxDepositCostInput.value||'0') * 100)
        },
        entityKeyword: (entityKwInput.value||'').trim(),
        nameTime: {
          onName:    (onNameInput.value||'').trim(),
          onMinute:  parseTimeToMinutes(onTimeInput.value),
          offName:   (offNameInput.value||'').trim(),
          offMinute: parseTimeToMinutes(offTimeInput.value)
        },
        selectedRules,
        recoveryMult: Math.min(1, Math.max(0.1, +(recovMultInput.value||'0.9'))),
        roas: {
          campaignName: (roasCampNameInput.value||'').trim(),
          budget: {
            roasMinSpend:       Math.round(+(roasMinSpendInput.value||'0') * 100),
            roasHigh:           +(roasHighInput.value||'0'),
            roasBoostPct:       +(roasBoostPctInput.value||'0'),
            roasBoostCap:       Math.round(+(roasBoostCapInput.value||'0') * 100),
            roasLowCut:         +(roasLowCutInput.value||'0'),
            roasCutPct:         +(roasCutPctInput.value||'0'),
            roasMinDailyBudget: Math.round(+(roasMinDailyBudgInput.value||'0') * 100)
          },
          sw: {
            roasLowPause:        +(roasLowPauseInput.value||'0'),
            roasSpendLimitPause: Math.round(+(roasSpendLimitInput.value||'0') * 100),
            roasRecover:         +(roasRecoverInput.value||'0')
          }
        },
        purchaseBudgetBoost: {
          purchasesN:   Math.max(1, parseInt(pbCountInput.value||'1', 10) || 1),
          raiseAmount:  Math.round(+(pbAmountInput.value||'0') * 100),
          maxBudgetCap: (pbCapInput.value||'').trim() ? Math.round(+(pbCapInput.value) * 100) : null
        },
        protection: {
          minCTR:                +(minCTRInput.value||'0.5'),
          minSpendCTR:           Math.round(+(minSpendCTRInput.value||'10') * 100),
          maxFrequency:          +(maxFrequencyInput.value||'3.5'),
          minSpendFreq:          Math.round(+(minSpendFreqInput.value||'20') * 100),
          minImpressionsFreq:    Math.max(1, parseInt(minImpressionsFreqInput.value||'100', 10) || 100),
          minImpressionsLead:    Math.max(1, parseInt(minImpressionsLeadInput.value||'3000', 10) || 3000),
          minSpendImpressions:   Math.round(+(minSpendImpressionsInput.value||'15') * 100),
          budgetExhaustion:      Math.round(+(budgetExhaustionInput.value||'80') * 100),
          maxCPM:                Math.round(+(maxCPMInput.value||'150') * 100),
          minSpendCPM:           Math.round(+(minSpendCPMInput.value||'5') * 100),
          boostPurchCount:       Math.max(1, parseInt(boostPurchCountInput.value||'3', 10) || 3),
          boostPurchCap:         Math.round(+(boostPurchCapInput.value||'200') * 100),
          boostPurchPct:         Math.max(1, +(boostPurchAmtInput.value||'20')),
          boostLeadCount:        Math.max(1, parseInt(boostLeadCountInput.value||'5', 10) || 5),
          boostLeadCap:          Math.round(+(boostLeadCapInput.value||'200') * 100),
          boostLeadPct:          Math.max(1, +(boostLeadAmtInput.value||'20')),
          killMinute:            parseTimeToMinutes(killTimeInput.value),
          morningResetMinute:    parseTimeToMinutes(morningResetTimeInput.value),
          morningResetWindow:    mrWindowSel.value,
          morningResetConditions: mrCondDefs
            .filter(([cbKey]) => mrCondVars[cbKey].checked)
            .map(([cbKey, inpKey,, , fbField]) => ({
              field: fbField,
              value: Math.round(+(mrCondVars[inpKey].value||'0') * 100),
              isCost: true
            }))
            .filter(c => c.value > 0),
          morningResetCountConditions: mrCntDefs
            .filter(([cbKey]) => mrCntVars[cbKey].checked)
            .map(([cbKey, inpKey,, , fbField, op]) => ({
              field: fbField,
              operator: op,
              value: Math.max(0, parseInt(mrCntVars[inpKey].value||'1', 10) || 1) - 1
            })),
          morningResetSpendConditions: [
            // Scenario A: cnt >= N AND spent < threshold*mult  (good result, cheap)
            ...mrSpADefs
              .filter(([cbKey]) => mrSpAVars[cbKey].checked)
              .map(([cbKey, multKey, cntKey,, thresholdRef, defaultMult, defaultCnt]) => ({
                scenario: 'A',
                thresholdRef,
                mult:   Math.max(0.1, +(mrSpAVars[multKey].value || defaultMult)),
                cntVal: Math.max(1,   parseInt(mrSpAVars[cntKey].value || defaultCnt, 10) || 1)
              })),
            // Scenario B: cnt < N AND spent < threshold*mult  (barely ran, retry)
            ...mrSpBDefs
              .filter(([cbKey]) => mrSpBVars[cbKey].checked)
              .map(([cbKey, multKey, cntKey,, thresholdRef, defaultMult, defaultCnt]) => ({
                scenario: 'B',
                thresholdRef,
                mult:   Math.max(0.1, +(mrSpBVars[multKey].value || defaultMult)),
                cntVal: Math.max(1,   parseInt(mrSpBVars[cntKey].value || defaultCnt, 10) || 1)
              }))
          ]
        }
      };

      ctx.clearExisting = clearCb.checked;

      // Collect target accounts: selected from list, or fallback to current
      const selectedAccIds = Array.from(accList.selectedOptions).map(o => o.value);
      const targetAccIds = selectedAccIds.length ? selectedAccIds : [null]; // null = current account

      // v25.12: destructive guard — deleting existing rules was silent (Manager tab has a
      // confirm for the same operation; generator applied it to EVERY selected account without one).
      if (ctx.clearExisting) {
        const names = targetAccIds.map(id => id ? (ACCOUNTS_CACHE.find(a => a.id === id)?.name || 'act_' + id) : '(current account)');
        const listTxt = names.slice(0, 12).join('\n') + (names.length > 12 ? `\n…and ${names.length - 12} more` : '');
        if (!confirm(`⚠ DELETE ALL existing rules on ${targetAccIds.length} account(s) before generating?\n\n${listTxt}\n\nThis cannot be undone.`)) {
          STATUS.log('Generation cancelled — delete-existing not confirmed.', 'warning');
          return;
        }
      }

      for (let i = 0; i < targetAccIds.length; i++) {
        const accId = targetAccIds[i];
        if (targetAccIds.length > 1) log(`\n[${i+1}/${targetAccIds.length}] Account ${accId ? 'act_'+accId : '(current)'}…`);
        await runGenerator({ ...ctx, accountId: accId }, log, pct => {
          // Weight progress across accounts
          const base = i / targetAccIds.length * 100;
          progressBar.style.width = (base + pct / targetAccIds.length) + '%';
        });
        if (i < targetAccIds.length - 1) {
          const accountsDone = i + 1;
          if (accountsDone % CONFIG.ACCOUNT_BATCH_SIZE === 0) {
            const mins = CONFIG.ACCOUNT_BATCH_PAUSE_MS / 60000;
            log(`⏳ Processed ${accountsDone} accounts — pausing ${mins} min to avoid FB rate limit…`, 'warning');
            await sleep(CONFIG.ACCOUNT_BATCH_PAUSE_MS);
          } else {
            log(`⏳ Pausing ${CONFIG.ACCOUNT_PAUSE_MS / 1000}s before next account…`, 'warning');
            await sleep(CONFIG.ACCOUNT_PAUSE_MS);
          }
        }
      }

      progressBar.style.width = '100%';
      STATUS.log(`✅ Done! ${targetAccIds.length > 1 ? targetAccIds.length + ' accounts processed.' : ''}`, 'success');
    } catch (e) {
      STATUS.log(`Generator error: ${e.message || e}`, 'error');
    } finally {
      btnGen.disabled = false;
      btnGen.textContent = '⚡ Generate Rules';
      setTimeout(() => { if (progress) progress.style.display = 'none'; if (progressBar) progressBar.style.width = '0%'; }, 1500);
    }
  };
}

/* -------------------- GENERATOR CORE -------------------- */
async function runGenerator(ctx, log = (() => {}), onProgress = (() => {})) {
  // Use explicit accountId from ctx (multi-account mode), or detect current account
  let accountId = ctx.accountId || null;
  if (!accountId) {
    try {
      accountId = require('BusinessUnifiedNavigationContext').adAccountID;
    } catch (e) {
      const m = location.href.match(/act_(\d+)/);
      accountId = m ? m[1] : null;
    }
  }
  if (!accountId) {
    log('Cannot detect account ID. Open a specific ad account in Ads Manager and retry.', 'error');
    return;
  }
  accountId = String(accountId).replace('act_', '');

  if (ctx.clearExisting) {
    const existing = await Rules.list(accountId);
    const cnt = existing?.data?.length || 0;
    if (cnt > 0) {
      log(`🗑 Deleting ${cnt} existing rules…`, 'warning');
      await Rules.clear(accountId, log);
    }
  }

  const {
    artype, thresholds, selectedRules, nameTime, roas,
    entityKeyword, purchaseBudgetBoost, recoveryMult, protection
  } = ctx;

  const presetToday = { field: 'time_preset', value: 'TODAY', operator: 'EQUAL' };
  const guardedUnpauseSchedule = semiHourlyWindow(nameTime.onMinute, nameTime.offMinute);

  // Injects entity-name keyword filter when set.
  // FB UI uses campaign.name / adset.name / ad.name — NOT the generic 'name' field.
  const _kwField = artype === 'CAMPAIGN' ? 'campaign.name' : artype === 'ADSET' ? 'adset.name' : 'ad.name';
  function kw(filters) {
    if (!entityKeyword) return filters;
    return [{ field: _kwField, operator: 'CONTAIN', value: entityKeyword }, ...filters];
  }

  // Shorthand to add a rule
  async function add(title, filters, execSpec, schedSpec) {
    return Rules.addWithBackoff(
      accountId, title,
      { evaluation_type: 'SCHEDULE', filters },
      execSpec, schedSpec, log
    );
  }

  const execPause = () => ({
    execution_type: 'PAUSE',
    execution_options: [{ field:'alert_preferences', value:{ instant:{ trigger:'CHANGE' } }, operator:'EQUAL' }]
  });
  const execUnpause = () => ({
    execution_type: 'UNPAUSE',
    execution_options: [{ field:'alert_preferences', value:{ instant:{ trigger:'CHANGE' } }, operator:'EQUAL' }]
  });

  function execChangeBudgetPct(etype, pct, limitCents) {
    if (etype === 'AD') return null;
    return {
      execution_type: etype === 'CAMPAIGN' ? 'CHANGE_CAMPAIGN_BUDGET' : 'CHANGE_BUDGET',
      execution_options: [{ field:'change_spec', operator:'EQUAL', value: { amount:+pct, unit:'PERCENTAGE', ...(limitCents ? { limit:limitCents } : {}) } }]
    };
  }

  function execIncreaseBudgetByAmount(etype, addCents, maxCapCents) {
    if (etype === 'AD') return null;
    return {
      execution_type: etype === 'CAMPAIGN' ? 'CHANGE_CAMPAIGN_BUDGET' : 'CHANGE_BUDGET',
      execution_options: [{
        field: 'change_spec', operator: 'EQUAL',
        value: { amount: +addCents, unit: 'ACCOUNT_CURRENCY', ...(maxCapCents != null ? { limit: +maxCapCents } : {}) }
      }]
    };
  }

  const schedSemi = { schedule_type: 'SEMI_HOURLY' };

  // Count total selected rules for progress tracking
  let done = 0;
  const total = selectedRules.length;
  async function addRule(title, filters, execSpec, schedSpec) {
    const res = await add(title, filters, execSpec, schedSpec);
    done++;
    onProgress(Math.round(done / total * 100));
    return res;
  }

  const { maxCPC, maxLeadCost, maxCPARegistration, maxDepositCost } = thresholds;

  /* ------- PAUSE rules ------- */
  if (selectedRules.includes('TurnOff Without Clicks with spent maxCPC')) {
    const spendForClickRule = maxCPC * 2;
    await addRule(
      `TurnOff ${artype} Without Clicks with spent ≥ ${(spendForClickRule/100).toFixed(2)}`,
      kw([{ field:'link_click',operator:'LESS_THAN',value:1 },{ field:'spent',operator:'GREATER_THAN',value:spendForClickRule },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
      execPause(), schedSemi
    );
  }

  if (selectedRules.includes('TurnOff With Expensive CPC')) {
    const spendForCPCRule = maxCPC * 2;
    if (artype === 'CAMPAIGN') {
      await addRule(
        `TurnOff ${artype} With Expensive CPC (CPC>${(maxCPC/100).toFixed(2)} & spend≥${(spendForCPCRule/100).toFixed(2)})`,
        kw([{ field:'link_click',operator:'GREATER_THAN',value:0 },{ field:'spent',operator:'GREATER_THAN',value:spendForCPCRule },{ field:'cost_per_link_click',operator:'GREATER_THAN',value:maxCPC },{ field:'offsite_conversion.fb_pixel_lead',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    } else {
      await addRule(
        `TurnOff ${artype} With Expensive CPC (spent≥${(spendForCPCRule/100).toFixed(2)} & clicks<2)`,
        kw([{ field:'spent',operator:'GREATER_THAN',value:spendForCPCRule },{ field:'link_click',operator:'LESS_THAN',value:2 },{ field:'offsite_conversion.fb_pixel_lead',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    }
  }

  if (selectedRules.includes('TurnOff Without Leads')) {
    const spendForLeadRule = Math.round(maxLeadCost * 1.5);
    await addRule(
      `TurnOff ${artype} Without Leads (spend≥${(spendForLeadRule/100).toFixed(2)} & 0 leads)`,
      kw([{ field:'spent',operator:'GREATER_THAN',value:spendForLeadRule },{ field:'offsite_conversion.fb_pixel_lead',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
      execPause(), schedSemi
    );
  }

  if (selectedRules.includes('TurnOff With Expensive Leads and No Registrations or Purchase')) {
    const spendForLeadRule = Math.round(maxLeadCost * 1.5);
    if (artype === 'CAMPAIGN') {
      await addRule(
        `TurnOff ${artype} With Expensive Leads (CPL>${(maxLeadCost/100).toFixed(2)} & spend≥${(spendForLeadRule/100).toFixed(2)})`,
        kw([{ field:'offsite_conversion.fb_pixel_lead',operator:'GREATER_THAN',value:1 },{ field:'spent',operator:'GREATER_THAN',value:spendForLeadRule },{ field:'cost_per_lead_fb',operator:'GREATER_THAN',value:maxLeadCost },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    } else {
      await addRule(
        `TurnOff ${artype} With Expensive Leads (spent≥${(Math.round(maxLeadCost*2.5)/100).toFixed(2)} & leads<2 & no regs/purch)`,
        kw([{ field:'spent',operator:'GREATER_THAN',value:Math.round(maxLeadCost*2.5) },{ field:'offsite_conversion.fb_pixel_lead',operator:'LESS_THAN',value:2 },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    }
  }

  if (selectedRules.includes('TurnOff Without Registrations')) {
    const spendForRegRule = Math.round(maxCPARegistration * 1.5);
    await addRule(
      `TurnOff ${artype} Without Registrations (1+ lead & spend≥${(spendForRegRule/100).toFixed(2)} & 0 regs)`,
      kw([{ field:'offsite_conversion.fb_pixel_lead',operator:'GREATER_THAN',value:0 },{ field:'spent',operator:'GREATER_THAN',value:spendForRegRule },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
      execPause(), schedSemi
    );
  }

  if (selectedRules.includes('TurnOff With Expensive Registrations')) {
    const spendForRegExpRule = Math.round(maxCPARegistration * 2.5);
    if (artype === 'CAMPAIGN') {
      await addRule(
        `TurnOff ${artype} With Expensive Registrations (CPA>${(maxCPARegistration/100).toFixed(2)} & 1+ reg & no purchases)`,
        kw([{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'GREATER_THAN',value:0 },{ field:'cost_per_complete_registration_fb',operator:'GREATER_THAN',value:maxCPARegistration },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    } else {
      await addRule(
        `TurnOff ${artype} With Expensive Registrations (spent≥${(spendForRegExpRule/100).toFixed(2)} & regs<2 & no purchases)`,
        kw([{ field:'spent',operator:'GREATER_THAN',value:spendForRegExpRule },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:2 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    }
  }

  if (selectedRules.includes('TurnOff Without Purchases')) {
    await addRule(
      `TurnOff ${artype} Without Purchases (spent ≥ CPP & purchases = 0)`,
      kw([{ field:'spent',operator:'GREATER_THAN',value:maxDepositCost },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
      execPause(), schedSemi
    );
  }

  if (selectedRules.includes('TurnOff With Expensive Purchases')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `TurnOff ${artype} With Expensive Purchases (CPP>${(maxDepositCost/100).toFixed(2)} & 1+ purchase)`,
        kw([{ field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN',value:0 },{ field:'cost_per_purchase_fb',operator:'GREATER_THAN',value:maxDepositCost },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    } else {
      await addRule(
        `TurnOff ${artype} With Expensive Purchases (spent≥${(Math.round(maxDepositCost*2.5)/100).toFixed(2)} & purchases<2)`,
        kw([{ field:'spent',operator:'GREATER_THAN',value:Math.round(maxDepositCost*2.5) },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:2 },{ field:'entity_type',operator:'EQUAL',value:artype },presetToday]),
        execPause(), schedSemi
      );
    }
  }

  /* ------- NEW: CTR Guard ------- */
  if (selectedRules.includes('CTR Guard')) {
    if (artype !== 'CAMPAIGN') {
      log(`⚠️ CTR Guard — skipped for ${artype}: FB API does not allow ctr conditions on ADSET/AD level.`, 'warning');
    } else {
      await addRule(
        `TurnOff ${artype} CTR Guard (CTR < ${protection.minCTR}% & no conversions)`,
        kw([
          { field:'entity_type', operator:'EQUAL',        value: artype },
          { field:'ctr',         operator:'LESS_THAN',    value: protection.minCTR },
          { field:'spent',       operator:'GREATER_THAN', value: protection.minSpendCTR },
          { field:'offsite_conversion.fb_pixel_lead',    operator:'LESS_THAN', value:1 },
          { field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN', value:1 },
          presetToday
        ]),
        execPause(), schedSemi
      );
    }
  }

  /* ------- NEW: Frequency Burn ------- */
  if (selectedRules.includes('Frequency Burn')) {
    if (artype !== 'CAMPAIGN') {
      log(`⚠️ Frequency Burn — skipped for ${artype}: FB API does not allow frequency conditions on ADSET/AD level.`, 'warning');
    } else {
      const freqMinImpr = protection.minImpressionsFreq || 100;
      await addRule(
        `TurnOff ${artype} Frequency Burn (freq > ${protection.maxFrequency}, ${freqMinImpr}+ impr)`,
        kw([
          { field:'entity_type', operator:'EQUAL',        value: artype },
          { field:'frequency',   operator:'GREATER_THAN', value: protection.maxFrequency },
          { field:'spent',       operator:'GREATER_THAN', value: protection.minSpendFreq },
          { field:'impressions', operator:'GREATER_THAN', value: freqMinImpr - 1 },
          { field:'offsite_conversion.fb_pixel_lead',     operator:'LESS_THAN', value:1 },
          { field:'offsite_conversion.fb_pixel_purchase', operator:'LESS_THAN', value:1 },
          presetToday
        ]),
        execPause(), schedSemi
      );
    }
  }

  /* ------- NEW: Impressions Guard ------- */
  if (selectedRules.includes('TurnOff High Impressions No Leads')) {
    await addRule(
      `TurnOff ${artype} High Impressions No Leads (${protection.minImpressionsLead}+ impr, zero leads)`,
      kw([
        { field:'entity_type',  operator:'EQUAL',        value: artype },
        { field:'impressions',  operator:'GREATER_THAN', value: protection.minImpressionsLead },
        { field:'spent',        operator:'GREATER_THAN', value: protection.minSpendImpressions },
        { field:'offsite_conversion.fb_pixel_lead',    operator:'LESS_THAN', value: 1 },
        { field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN', value: 1 },
        presetToday
      ]),
      execPause(), schedSemi
    );
  }

  if (selectedRules.includes('TurnOff High Impressions No Purchases')) {
    await addRule(
      `TurnOff ${artype} High Impressions No Purchases (${protection.minImpressionsLead}+ impr, zero purchases)`,
      kw([
        { field:'entity_type',  operator:'EQUAL',        value: artype },
        { field:'impressions',  operator:'GREATER_THAN', value: protection.minImpressionsLead },
        { field:'spent',        operator:'GREATER_THAN', value: protection.minSpendImpressions },
        { field:'offsite_conversion.fb_pixel_purchase', operator:'LESS_THAN', value: 1 },
        presetToday
      ]),
      execPause(), schedSemi
    );
  }

  /* ------- NEW: Daily Budget Exhaustion ------- */
  if (selectedRules.includes('TurnOff Daily Budget Exhaustion')) {
    await addRule(
      `TurnOff ${artype} Daily Budget Exhaustion (spent > ${(protection.budgetExhaustion/100).toFixed(2)})`,
      kw([
        { field:'entity_type', operator:'EQUAL',        value: artype },
        { field:'spent',       operator:'GREATER_THAN', value: protection.budgetExhaustion },
        presetToday
      ]),
      execPause(), schedSemi
    );
  }

  /* ------- CPM Guard ------- */
  if (selectedRules.includes('CPM Guard')) {
    if (artype !== 'CAMPAIGN') {
      log(`⚠️ CPM Guard — skipped for ${artype}: FB API does not allow cpm conditions on ADSET/AD level.`, 'warning');
    } else {
      await addRule(
        `TurnOff ${artype} CPM Guard (CPM > ${(protection.maxCPM/100).toFixed(2)})`,
        kw([
          { field:'entity_type', operator:'EQUAL',        value: artype },
          { field:'cpm',         operator:'GREATER_THAN', value: protection.maxCPM },
          { field:'spent',       operator:'GREATER_THAN', value: protection.minSpendCPM },
          presetToday
        ]),
        execPause(), schedSemi
      );
    }
  }

  /* ------- Name / Time ON/OFF ------- */
  // NOTE: kw() NOT used here — these rules already filter by name, adding entityKeyword
  // would create duplicate 'name' fields which FB API rejects with "Duplicate filter fields are not allowed: name"
  // Name field per entity type — matches FB UI behavior (campaign.name, adset.name, ad.name)
  const nameField = artype === 'CAMPAIGN' ? 'campaign.name' : artype === 'ADSET' ? 'adset.name' : 'ad.name';

  if (selectedRules.includes('TurnOn by Name at Time')) {
    if (!nameTime.onName || nameTime.onMinute == null) {
      alert('TurnOn: fill both name keyword and time.');
    } else {
      await addRule(
        `TurnON ${artype} if name contains "${nameTime.onName}" at ${clampToSlotStart(nameTime.onMinute)}m`,
        [{ field:nameField,operator:'CONTAIN',value:nameTime.onName },{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'time_preset',operator:'EQUAL',value:'TODAY' }],
        execUnpause(), allWeekCustomSchedule(nameTime.onMinute)
      );
    }
  }

  if (selectedRules.includes('TurnOff by Name at Time')) {
    if (!nameTime.offName || nameTime.offMinute == null) {
      alert('TurnOff: fill both name keyword and time.');
    } else {
      await addRule(
        `TurnOFF ${artype} if name contains "${nameTime.offName}" at ${clampToSlotStart(nameTime.offMinute)}m`,
        [{ field:nameField,operator:'CONTAIN',value:nameTime.offName },{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'time_preset',operator:'EQUAL',value:'TODAY' }],
        execPause(), allWeekCustomSchedule(nameTime.offMinute)
      );
    }
  }

  /* ------- ROAS rules ------- */
  const roasBase = [
    { field:'entity_type', operator:'EQUAL', value:artype },
    { field:'time_preset', operator:'EQUAL', value:'TODAY' },
    ...(roas.campaignName ? [{ field:'campaign.name', operator:'CONTAIN', value:roas.campaignName }] : [])
  ];

  if (selectedRules.includes('ROAS: Boost budget if high')) {
    const exec = execChangeBudgetPct(artype, +roas.budget.roasBoostPct, roas.budget.roasBoostCap || undefined);
    if (exec) {
      await addRule(
        `ROAS Boost ${artype} if website_purchase_roas > ${roas.budget.roasHigh}`,
        [...roasBase, { field:'spent',operator:'GREATER_THAN',value:roas.budget.roasMinSpend }, { field:'website_purchase_roas',operator:'GREATER_THAN',value:roas.budget.roasHigh }],
        exec, scheduleAtHours([0, 14])
      );
    }
  }

  if (selectedRules.includes('ROAS: Cut budget if low')) {
    const exec = execChangeBudgetPct(artype, -Math.abs(+roas.budget.roasCutPct), roas.budget.roasMinDailyBudget || undefined);
    if (exec) {
      await addRule(
        `ROAS Cut ${artype} if website_purchase_roas < ${roas.budget.roasLowCut}`,
        [...roasBase, { field:'spent',operator:'GREATER_THAN',value:roas.budget.roasMinSpend }, { field:'website_purchase_roas',operator:'LESS_THAN',value:roas.budget.roasLowCut }],
        exec, scheduleAtHours([13])
      );
    }
  }

  if (selectedRules.includes('ROAS: Pause if low & spend reached')) {
    if (artype !== 'CAMPAIGN') {
      log(`⚠️ ROAS: Pause if low — skipped for ${artype}: FB API does not allow website_purchase_roas conditions on ADSET/AD level.`, 'warning');
    } else {
      await addRule(
        `ROAS Pause ${artype} if low < ${roas.sw.roasLowPause} & spend > ${(roas.sw.roasSpendLimitPause/100).toFixed(2)}`,
        [...roasBase, { field:'spent',operator:'GREATER_THAN',value:roas.sw.roasSpendLimitPause }, { field:'website_purchase_roas',operator:'LESS_THAN',value:roas.sw.roasLowPause }],
        execPause(), schedSemi
      );
    }
  }

  if (selectedRules.includes('ROAS: Unpause if recovered')) {
    if (artype !== 'CAMPAIGN') {
      log(`⚠️ ROAS: Unpause if recovered — skipped for ${artype}: FB API does not allow website_purchase_roas conditions on ADSET/AD level.`, 'warning');
    } else {
      await addRule(
        `ROAS Unpause ${artype} if website_purchase_roas > ${roas.sw.roasRecover}`,
        [...roasBase, { field:'website_purchase_roas',operator:'GREATER_THAN',value:roas.sw.roasRecover }],
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  /* ------- Unpause price-based ------- */
  // FIX: RECOVERY_MULT is now passed from UI, not hardcoded
  const cheapCPL = Math.round(maxLeadCost        * recoveryMult);
  const cheapCPA = Math.round(maxCPARegistration * recoveryMult);
  const cheapCPP = Math.round(maxDepositCost     * recoveryMult);
  const tdy = presetToday;

  if (selectedRules.includes('TurnOn If Cheap Click (CPC)')) {
    if (artype === 'CAMPAIGN') {
      const cheapCPC = Math.round(maxCPC * recoveryMult);
      await addRule(
        `UNPAUSE ${artype} — Cheap CPC ≤ ${(cheapCPC/100).toFixed(2)} & no leads/regs/purch`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'link_click',operator:'GREATER_THAN',value:0 },{ field:'cost_per_link_click',operator:'LESS_THAN',value:cheapCPC },{ field:'offsite_conversion.fb_pixel_lead',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxCPC * 2);
      await addRule(
        `UNPAUSE ${artype} — 2+ clicks & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'link_click',operator:'GREATER_THAN',value:1 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  if (selectedRules.includes('TurnOn If Cheap Lead (CPL)')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `UNPAUSE ${artype} — Cheap CPL ≤ ${(cheapCPL/100).toFixed(2)} & no regs/purch`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_lead',operator:'GREATER_THAN',value:0 },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'cost_per_lead_fb',operator:'LESS_THAN',value:cheapCPL },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxLeadCost * 2);
      await addRule(
        `UNPAUSE ${artype} — 2+ leads & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_lead',operator:'GREATER_THAN',value:1 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  if (selectedRules.includes('TurnOn If Cheap Registration (CPA)')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `UNPAUSE ${artype} — Cheap CPA(Reg) ≤ ${(cheapCPA/100).toFixed(2)} & no purchases`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'GREATER_THAN',value:0 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },{ field:'cost_per_complete_registration_fb',operator:'LESS_THAN',value:cheapCPA },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxCPARegistration * 2);
      await addRule(
        `UNPAUSE ${artype} — 2+ regs & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'GREATER_THAN',value:1 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  if (selectedRules.includes('TurnOn If Cheap Purchase (CPP)')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `UNPAUSE ${artype} — Cheap CPP ≤ ${(cheapCPP/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN',value:0 },{ field:'cost_per_purchase_fb',operator:'LESS_THAN',value:cheapCPP },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxDepositCost * 2);
      await addRule(
        `UNPAUSE ${artype} — 2+ purchases & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN',value:1 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  /* ------- Unpause activity-based (smart: cost check on CAMPAIGN, spend guard on ADSET/AD) ------- */
  if (selectedRules.includes('TurnOn If Clicks Present (>0)')) {
    if (artype === 'CAMPAIGN') {
      const spendForClickRule = maxCPC * 2;
      await addRule(
        `UNPAUSE ${artype} — Clicks>0 & CPC≤${(maxCPC/100).toFixed(2)} & no leads/regs/purch`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'link_click',operator:'GREATER_THAN',value:0 },{ field:'cost_per_link_click',operator:'LESS_THAN',value:maxCPC },{ field:'offsite_conversion.fb_pixel_lead',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = maxCPC * 1.5;
      await addRule(
        `UNPAUSE ${artype} — Clicks>0 & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'link_click',operator:'GREATER_THAN',value:0 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  if (selectedRules.includes('TurnOn If Leads Present (>0)')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `UNPAUSE ${artype} — Leads>0 & CPL≤${(maxLeadCost/100).toFixed(2)} & no regs/purch`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_lead',operator:'GREATER_THAN',value:0 },{ field:'cost_per_lead_fb',operator:'LESS_THAN',value:maxLeadCost },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'LESS_THAN',value:1 },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxLeadCost * 1.5); // matches TurnOff Without Leads threshold
      await addRule(
        `UNPAUSE ${artype} — Leads>0 & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_lead',operator:'GREATER_THAN',value:0 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  if (selectedRules.includes('TurnOn If Registrations Present (>0)')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `UNPAUSE ${artype} — Reg>0 & CPA≤${(maxCPARegistration/100).toFixed(2)} & no purchases`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'GREATER_THAN',value:0 },{ field:'cost_per_complete_registration_fb',operator:'LESS_THAN',value:maxCPARegistration },{ field:'offsite_conversion.fb_pixel_purchase',operator:'LESS_THAN',value:1 },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxCPARegistration * 2.5); // matches TurnOff Expensive Registrations threshold
      await addRule(
        `UNPAUSE ${artype} — Reg>0 & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_complete_registration',operator:'GREATER_THAN',value:0 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  if (selectedRules.includes('TurnOn If Purchases Present (>0)')) {
    if (artype === 'CAMPAIGN') {
      await addRule(
        `UNPAUSE ${artype} — Purchases>0 & CPP≤${(maxDepositCost/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN',value:0 },{ field:'cost_per_purchase_fb',operator:'LESS_THAN',value:maxDepositCost },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    } else {
      const spendGuard = Math.round(maxDepositCost * 2.5); // matches TurnOff Expensive Purchases threshold
      await addRule(
        `UNPAUSE ${artype} — Purchases>0 & spent<${(spendGuard/100).toFixed(2)}`,
        kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN',value:0 },{ field:'spent',operator:'LESS_THAN',value:spendGuard },tdy]),
        execUnpause(), guardedUnpauseSchedule
      );
    }
  }

  /* ------- Budget boost on purchases ------- */
  if (selectedRules.includes('Budget: Increase budget by amount after N purchases')) {
    if (artype === 'AD') {
      log('Skip "Budget: Increase after purchases" — AD entity cannot change budget.', 'warning');
    } else {
      const N         = Math.max(1, purchaseBudgetBoost.purchasesN || 1);
      const addAmount = Math.max(0, purchaseBudgetBoost.raiseAmount || 0);
      const cap       = purchaseBudgetBoost.maxBudgetCap ?? null;
      if (!addAmount) {
        log('Skip purchase budget boost: raise amount is 0.', 'warning');
      } else {
        if (!cap) log('Purchase budget boost: no max cap set — rule may fire multiple times per day.', 'warning');
        const exec = execIncreaseBudgetByAmount(artype, addAmount, cap);
        if (exec) {
          await addRule(
            `BUDGET +${(addAmount/100).toFixed(2)} after ${N} purchase(s)${cap ? ` (cap ${(cap/100).toFixed(2)})` : ''}`,
            kw([{ field:'entity_type',operator:'EQUAL',value:artype },{ field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN',value:Math.max(0,N-1) },presetToday]),
            exec, guardedUnpauseSchedule
          );
        }
      }
    }
  }

  /* ------- NEW: Budget Boost % after N purchases with good CPP ------- */
  if (selectedRules.includes('Budget: Boost % after N purchases with good CPP')) {
    if (artype === 'AD') {
      log('Skip "Budget Boost % after N purchases" — AD entity cannot change budget.', 'warning');
    } else if (artype !== 'CAMPAIGN') {
      log(`⚠️ Budget Boost % after N purchases — skipped for ${artype}: FB API does not allow cost_per_purchase_fb conditions on ADSET/AD level.`, 'warning');
    } else {
      const N   = Math.max(1, protection.boostPurchCount || 3);
      const pct = protection.boostPurchPct || 20;
      const cap = protection.boostPurchCap || null;
      const exec = execChangeBudgetPct(artype, pct, cap || undefined);
      if (exec) {
        if (!cap) log('⚠️ Budget Boost % after N purchases: no cap set — rule will fire every 30 min until end of day!', 'warning');
        await addRule(
          `BUDGET +${pct}% after ${N} purchase(s) good CPP ≤ ${(maxDepositCost/100).toFixed(2)}${cap ? ` (cap ${(cap/100).toFixed(2)})` : ''}`,
          kw([
            { field:'entity_type',                        operator:'EQUAL',        value: artype },
            { field:'offsite_conversion.fb_pixel_purchase',operator:'GREATER_THAN', value: Math.max(0, N-1) },
            { field:'cost_per_purchase_fb',               operator:'LESS_THAN',    value: maxDepositCost },
            presetToday
          ]),
          exec, schedSemi
        );
      }
    }
  }

  /* ------- NEW: Budget Boost % after N leads (1×/day, check every 30 min) ------- */
  if (selectedRules.includes('Budget: Boost % after N leads with good CPL')) {
    if (artype === 'AD') {
      log('Skip "Budget Boost % after N leads" — AD entity cannot change budget.', 'warning');
    } else if (artype !== 'CAMPAIGN') {
      log(`⚠️ Budget Boost % after N leads — skipped for ${artype}: budget changes apply to CAMPAIGN only.`, 'warning');
    } else {
      const N   = Math.max(1, protection.boostLeadCount || 5);
      const pct = protection.boostLeadPct || 20;
      const cap = protection.boostLeadCap || null;
      const exec = execChangeBudgetPct(artype, pct, cap || undefined);
      if (exec) {
        await addRule(
          `BUDGET +${pct}% after ${N} lead(s)${cap ? ` (cap ${(cap/100).toFixed(2)})` : ''}`,
          kw([
            { field:'entity_type',                          operator:'EQUAL',          value: artype },
            { field:'offsite_conversion.fb_pixel_lead',     operator:'GREATER_THAN',   value: Math.max(0, N-1) },
            presetToday
          ]),
          exec, schedSemi
        );
      }
    }
  }

  /* ------- NEW: Kill Switch — TurnOff ALL at time ------- */
  if (selectedRules.includes('Kill Switch: TurnOff All at Time')) {
    const km = protection.killMinute;
    if (!km && km !== 0) {
      log('⚠️ Kill Switch — no time set, skipped.', 'warning');
    } else {
      await addRule(
        `KILL SWITCH — Pause ALL ${artype}s at ${minutesToTimeStr(km)}`,
        [
          { field:'entity_type', operator:'EQUAL', value: artype },
          presetToday
        ],
        execPause(),
        scheduleAtMinute(km)
      );
    }
  }

  /* ------- Morning Reset — configurable conditions ------- */
  if (selectedRules.includes('Morning Reset: TurnOn by 7-day CPL')) {
    const mm         = protection.morningResetMinute;
    const costConds  = protection.morningResetConditions || [];
    const cntConds   = protection.morningResetCountConditions || [];
    const spendConds = protection.morningResetSpendConditions || [];
    const win        = protection.morningResetWindow || 'LAST_7D';

    if (!mm && mm !== 0) {
      log('⚠️ Morning Reset — no time set, skipped.', 'warning');
    } else if (!costConds.length && !cntConds.length && !spendConds.length) {
      log('⚠️ Morning Reset — no conditions selected, skipped.', 'warning');
    } else {
      // Cost conditions: filter out campaign-only fields on ADSET/AD
      const campaignOnlyFields = ['cost_per_lead_fb','cost_per_complete_registration_fb','cost_per_purchase_fb'];
      const allowedCost = costConds.filter(c => {
        if (campaignOnlyFields.includes(c.field) && artype !== 'CAMPAIGN') {
          log(`⚠️ Morning Reset — cost condition "${c.field}" skipped for ${artype} (CAMPAIGN only).`, 'warning');
          return false;
        }
        return true;
      });

      // Cost/count rule (existing behaviour)
      const allAllowed = [...allowedCost, ...cntConds];
      if (allAllowed.length) {
        const winLabel = { YESTERDAY: 'yesterday', LAST_3D: 'last 3d', LAST_7D: 'last 7d' }[win] || win;
        const costDesc = allowedCost.map(c => {
          const label = { cost_per_link_click:'CPC', cost_per_lead_fb:'CPL', cost_per_complete_registration_fb:'CPA', cost_per_purchase_fb:'CPP' }[c.field] || c.field;
          return `${label}≤${(c.value/100).toFixed(2)}`;
        });
        const cntDesc = cntConds.map(c => {
          const label = { link_click:'clicks', 'offsite_conversion.fb_pixel_lead':'leads', 'offsite_conversion.fb_pixel_complete_registration':'regs', 'offsite_conversion.fb_pixel_purchase':'purch' }[c.field] || c.field;
          return `${label}≥${c.value + 1}`;
        });
        const condDesc = [...costDesc, ...cntDesc].join(', ');
        const presetWin = { field: 'time_preset', value: win, operator: 'EQUAL' };
        await addRule(
          `MORNING RESET — Unpause ${artype} at ${minutesToTimeStr(mm)} [${winLabel}]: ${condDesc}`,
          kw([
            { field:'entity_type', operator:'EQUAL', value: artype },
            ...allowedCost.map(c => ({ field: c.field, operator: 'LESS_THAN',  value: c.value })),
            ...cntConds.map(c =>    ({ field: c.field, operator: c.operator,   value: c.value })),
            presetWin
          ]),
          execUnpause(),
          scheduleAtMinute(mm)
        );
      }

      // Spend-based rules — one rule per condition, all levels including AD
      // Always uses YESTERDAY window
      const thresholdMap = { maxCPC, maxLeadCost, maxCPARegistration, maxDepositCost };
      const cntFieldMap  = {
        maxCPC:             { field: 'link_click',                                        label: 'clicks'    },
        maxLeadCost:        { field: 'offsite_conversion.fb_pixel_lead',                  label: 'leads'     },
        maxCPARegistration: { field: 'offsite_conversion.fb_pixel_complete_registration', label: 'regs'      },
        maxDepositCost:     { field: 'offsite_conversion.fb_pixel_purchase',              label: 'purchases' },
      };
      const threshLabelMap = { maxCPC:'maxCPC', maxLeadCost:'maxLeadCost', maxCPARegistration:'maxCPA', maxDepositCost:'maxCPP' };
      const presetYesterday = { field: 'time_preset', value: 'YESTERDAY', operator: 'EQUAL' };

      for (const sc of spendConds) {
        const baseThreshold = thresholdMap[sc.thresholdRef];
        if (!baseThreshold) { log(`⚠️ Morning Reset Spend — unknown threshold ref "${sc.thresholdRef}", skipped.`, 'warning'); continue; }
        const spendLimit  = Math.round(baseThreshold * sc.mult);
        const cntInfo     = cntFieldMap[sc.thresholdRef];
        const threshLabel = threshLabelMap[sc.thresholdRef] || sc.thresholdRef;

        if (sc.scenario === 'A') {
          // Scenario A: cnt >= N AND spent < threshold*mult — good result, cheap
          const title = `MR Unpause ${artype} [A: cheap result] ${cntInfo.label}≥${sc.cntVal} & spent<${threshLabel}×${sc.mult}(${(spendLimit/100).toFixed(2)})`;
          await addRule(
            title,
            kw([
              { field:'entity_type',  operator:'EQUAL',        value: artype },
              { field: cntInfo.field, operator:'GREATER_THAN', value: sc.cntVal - 1 },
              { field:'spent',        operator:'LESS_THAN',    value: spendLimit },
              presetYesterday
            ]),
            execUnpause(),
            scheduleAtMinute(mm)
          );
        } else {
          // Scenario B: cnt < N AND spent < threshold*mult — barely ran, retry
          const title = `MR Unpause ${artype} [B: barely ran] ${cntInfo.label}<${sc.cntVal} & spent<${threshLabel}×${sc.mult}(${(spendLimit/100).toFixed(2)})`;
          await addRule(
            title,
            kw([
              { field:'entity_type',  operator:'EQUAL',     value: artype },
              { field: cntInfo.field, operator:'LESS_THAN', value: sc.cntVal },
              { field:'spent',        operator:'LESS_THAN', value: spendLimit },
              presetYesterday
            ]),
            execUnpause(),
            scheduleAtMinute(mm)
          );
        }
      }
    }
  }
}

/* -------------------- UI: RULES MANAGER -------------------- */
function mountManager(container) {
  container.innerHTML = '';

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:16px';
  container.appendChild(grid);

  // export panel
  const expPanel = document.createElement('div');
  expPanel.style.cssText = 'background:var(--surf);border:1px solid var(--bdr);border-radius:10px;padding:16px';
  expPanel.innerHTML = `<div style="font-weight:700;font-size:14px;margin-bottom:12px">📤 Export / Delete</div><div id="mgr-exp"></div>`;
  grid.appendChild(expPanel);

  // import panel
  const impPanel = document.createElement('div');
  impPanel.style.cssText = 'background:var(--surf);border:1px solid var(--bdr);border-radius:10px;padding:16px';
  impPanel.innerHTML = `<div style="font-weight:700;font-size:14px;margin-bottom:12px">📥 Import</div><div id="mgr-imp"></div>`;
  grid.appendChild(impPanel);

  const logWrap = document.createElement('div');
  logWrap.style.gridColumn = 'span 2';
  logWrap.innerHTML = '<div class="ar-logbox" id="mgr-log"></div>';
  grid.appendChild(logWrap);

  const logEl = logWrap.querySelector('#mgr-log');
  const localLog = (msg, type = 'info') => {
    const d = document.createElement('div');
    d.style.margin = '2px 0';
    const color = type==='error'?'var(--crit)':type==='warning'?'var(--warn)':type==='success'?'var(--good)':'var(--text-dim)';
    d.innerHTML = `<span style="opacity:.45">${new Date().toLocaleTimeString()}</span> <span style="color:${color}">${escapeHtml(msg)}</span>`;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
  };

  function buildExport() {
    const host = expPanel.querySelector('#mgr-exp');
    host.innerHTML = '';

    const sel = Object.assign(document.createElement('select'), { style: 'width:100%;margin-bottom:10px' });
    const def = Object.assign(document.createElement('option'), { value:'', textContent:'— choose account —', disabled:true, selected:true });
    sel.appendChild(def);
    ACCOUNTS_CACHE.forEach(a => {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = `● ${a.name} (${a.id}) [${a.ruleCount}r] ${a.currency}`;
      o.style.color = a.status === 1 ? 'var(--good)' : (a.status === 2 || a.status === 101) ? 'var(--crit)' : 'var(--warn)';
      sel.appendChild(o);
    });
    host.appendChild(sel);
    if (ACCOUNTS_CACHE.length) makeSearchableSelect(sel, { placeholder: 'Search account by name or ID...' });

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap';

    const btnExp = document.createElement('button');
    btnExp.className = 'ar-btn ar-btn-primary ar-btn-sm';
    btnExp.textContent = '⬇️ Export JSON';

    const btnDel = document.createElement('button');
    btnDel.className = 'ar-btn ar-btn-danger ar-btn-sm';
    btnDel.textContent = '🗑 Delete All Rules';

    row.appendChild(btnExp);
    row.appendChild(btnDel);
    host.appendChild(row);

    btnExp.onclick = async () => {
      if (!sel.value) { alert('Select account.'); return; }
      STATUS.clear(); STATUS.show('Exporting…');
      await exportAutorules(sel.value, (m,t) => { localLog(m,t); STATUS.log(m,t); });
    };

    btnDel.onclick = async () => {
      if (!sel.value) { alert('Select account.'); return; }
      if (!confirm('Delete ALL rules from selected account?')) return;
      STATUS.clear(); STATUS.show('Deleting…');
      await Rules.clear(sel.value, (m,t) => { localLog(m,t); STATUS.log(m,t); });
      const idx = ACCOUNTS_CACHE.findIndex(a => a.id === sel.value);
      if (idx >= 0) ACCOUNTS_CACHE[idx].ruleCount = 0;
      buildExport(); buildImport();
    };
  }

  function buildImport() {
    const host = impPanel.querySelector('#mgr-imp');
    host.innerHTML = '';

    const lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:12px;color:var(--muted);margin-bottom:6px';
    lbl.textContent = 'Select target account(s):';
    host.appendChild(lbl);

    const sel = document.createElement('select');
    sel.multiple = true;
    sel.size = Math.min(8, Math.max(3, ACCOUNTS_CACHE.length));
    sel.style.cssText = 'width:100%;margin-bottom:8px;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:8px;padding:4px';
    ACCOUNTS_CACHE.forEach(a => {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = `● ${a.name} (${a.id}) [${a.ruleCount}r] ${a.currency}`;
      o.style.color = a.status === 1 ? 'var(--good)' : (a.status === 2 || a.status === 101) ? 'var(--crit)' : 'var(--warn)';
      sel.appendChild(o);
    });
    host.appendChild(sel);
    if (ACCOUNTS_CACHE.length) makeSearchableSelect(sel, { placeholder: 'Search target accounts by name or ID...' });

    const selAllWrap = document.createElement('label');
    selAllWrap.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);margin-bottom:8px;cursor:pointer';
    const selAllCb = document.createElement('input');
    selAllCb.type = 'checkbox';
    selAllCb.style.accentColor = 'var(--acc)';
    selAllWrap.appendChild(selAllCb);
    selAllWrap.appendChild(document.createTextNode('Select all accounts'));
    host.appendChild(selAllWrap);
    selAllCb.onchange = () => selectAllVisible(sel, selAllCb.checked);

    const clearWrap = document.createElement('label');
    clearWrap.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);margin-bottom:10px;cursor:pointer';
    const clearCb = document.createElement('input');
    clearCb.type = 'checkbox'; clearCb.style.accentColor = 'var(--acc)';
    clearWrap.appendChild(clearCb);
    clearWrap.appendChild(document.createTextNode('Delete existing rules before import'));
    host.appendChild(clearWrap);

    const btnImp = document.createElement('button');
    btnImp.className = 'ar-btn ar-btn-success ar-btn-sm';
    btnImp.textContent = '📂 Import from JSON file…';
    host.appendChild(btnImp);

    btnImp.onclick = () => {
      const ids = Array.from(sel.selectedOptions).map(o => o.value);
      if (!ids.length) { alert('Select at least one account.'); return; }
      const fi = Object.assign(document.createElement('input'), { type:'file', accept:'.json' });
      fi.onchange = async () => {
        if (!fi.files?.[0]) return;
        let json;
        try { json = JSON.parse(await fi.files[0].text()); }
        catch { alert('Invalid JSON file.'); return; }
        const rules = Array.isArray(json.rules) ? json.rules : null;
        if (!rules) { alert("File must contain a 'rules' array."); return; }

        // v25.20: same guard as the generator — the import wiped every rule on every selected account without asking.
        if (clearCb.checked) {
          const names = Array.from(sel.selectedOptions).map(o => (o.textContent || '').trim() || 'act_' + o.value);
          const listTxt = names.slice(0, 12).join('\n') + (names.length > 12 ? `\n…and ${names.length - 12} more` : '');
          if (!confirm(`⚠ DELETE ALL existing rules on ${ids.length} account(s), then import ${rules.length} rule(s) from the file?\n\n${listTxt}\n\nThis cannot be undone.`)) {
            localLog('Import cancelled — delete-existing not confirmed.', 'warning');
            return;
          }
        }

        STATUS.clear(); STATUS.show('Importing…');
        for (let i = 0; i < ids.length; i++) {
          const accId = ids[i];
          const pLog = (m,t) => { localLog(`[${i+1}/${ids.length}] ${m}`, t); STATUS.log(`[act_${accId}] ${m}`, t); };
          await importRulesToAccount(accId, rules, clearCb.checked, pLog);
        }
        buildExport(); buildImport();
        STATUS.log('Import finished.', 'success');
      };
      fi.click();
    };
  }

  (async () => {
    const loadMsg = document.createElement('div');
    loadMsg.style.cssText = 'color:var(--muted);font-size:13px;padding:8px 0';
    loadMsg.textContent = '⏳ Loading accounts…';
    expPanel.querySelector('#mgr-exp').appendChild(loadMsg);
    try {
      await loadAllAccountsWithRules(localLog);
    } finally {
      loadMsg.remove();
      buildExport();
      buildImport();
    }
  })();
}

/* ================== CUSTOM METRICS MODULE ================== */
/* Custom derived metrics — first-party edge {business_id}/ad_custom_derived_metrics.
   Created once per Business → visible in all its ad accounts. Auth = same cookie path as
   Column Presets (Ads Manager app context has the write capability; our own API token does not). */

const CM_METRICS = [
  { key:'hook',     name:'Hook Rate (Video)',         desc:'Attention grab in the first 3 seconds',          bands:'good 30%+ · ok 20–30% · bad <20%',          formula:'actions:video_view / impressions',                      format:'PERCENT', ok:true },
  { key:'hold',     name:'Hold Rate (Video)',         desc:'Retention after the hook',                       bands:'good 50%+ · ok 35–50% · bad <35%',          formula:'video_thruplay_watched_actions:video_view / actions:video_view',   format:'PERCENT' },
  { key:'shook',    name:'Static Hook Rate',          desc:'How much the image stops the scroll (thumbstop)', bands:'good 1.5%+ · ok 0.8–1.5% · bad <0.8%',     formula:'actions:post_engagement / impressions',                  format:'PERCENT' },
  { key:'ictr',     name:'Intent CTR',                desc:'Share who actually clicked off-platform',        bands:'good 1.2%+ · ok 0.7–1.2% · bad <0.7%',      formula:'outbound_clicks:outbound_click / impressions',                   format:'PERCENT' },
  { key:'lpctr',    name:'LP CTR',                    desc:'Click-to-landing efficiency',                    bands:'good 80%+ · ok 60–80% · bad <60%',          formula:'actions:landing_page_view / actions:link_click',         format:'PERCENT' },
  { key:'lpvrate',  name:'LPV Rate',                  desc:'Outbound-click quality (reached the LP)',        bands:'good 80%+ · ok 65–80% · bad <65%',          formula:'actions:landing_page_view / outbound_clicks:outbound_click',     format:'PERCENT' },
  { key:'cplpv',    name:'Cost per LPV',              desc:'Cost of a real site visit',                      bands:'good < target · ok ≈ target · bad > target', formula:'spend / actions:landing_page_view',                            format:'FLOAT' },
  { key:'regrate',  name:'Reg Rate (from LPV)',       desc:'LP → registration rate',                         bands:'good 10%+ · ok 5–10% · bad <5%',            formula:'actions:complete_registration / actions:landing_page_view', format:'PERCENT' },
  { key:'leadrate', name:'Lead Rate (from LPV)',      desc:'LP → lead rate',                                 bands:'good 12%+ · ok 6–12% · bad <6%',            formula:'actions:lead / actions:landing_page_view',               format:'PERCENT' },
  { key:'instrate', name:'Install Rate (from LPV)',   desc:'LP → install rate',                              bands:'good 25%+ · ok 15–25% · bad <15%',          formula:'actions:mobile_app_install / actions:landing_page_view', format:'PERCENT' },
  { key:'epc',      name:'EPC (Earnings Per Click)',  desc:'Earnings per link click',                        bands:'good > breakeven · ok ≈ breakeven · bad < breakeven', formula:'action_values:omni_purchase / actions:link_click',                  format:'FLOAT' },
  { key:'roas',     name:'ROAS (Custom)',             desc:'Return on ad spend',                             bands:'good 1.3+ · ok 1.0–1.3 · bad <1.0',         formula:'action_values:omni_purchase / spend',                               format:'FLOAT' },
  { key:'cei',      name:'Creative Efficiency Index', desc:'Creative efficiency score',                      bands:'good top 25% · ok 25–75% · bad bottom 25%', formula:'actions:post_engagement * outbound_clicks:outbound_click / impressions', format:'PERCENT' },
];

// Full description sent to FB (and shown in the panel row): desc + good/bad bands overview.
function cmFullDesc(m) { return m.bands ? `${m.desc} · ${m.bands}` : m.desc; }

async function cmDetectBiz() {
  try { const c = require('BusinessUnifiedNavigationContext'); if (c?.businessID) return String(c.businessID); } catch {}
  const m = location.href.match(/business_id=(\d+)/); if (m) return m[1];
  try {
    const accId = await cpGetAccountId();
    if (accId) { const js = await API.getRaw(`act_${accId}`, `fields=["business"]`); if (js?.business?.id) return js.business.id; }
  } catch {}
  const mm = document.documentElement.innerHTML.match(/"business_id":"(\d+)"/); if (mm) return mm[1];
  return '';
}

function mountMetrics(container) {
  container.innerHTML = '';
  const log = (m, t = 'info') => STATUS.log(m, t);
  const existing = new Map(); // name -> metric obj

  const head = document.createElement('div');
  head.className = 'ar-sec-body';
  head.style.paddingTop = '14px';
  head.innerHTML = `
    <div class="ar-info" style="margin-bottom:10px">
      <b>Custom Derived Metrics</b> — формульные метрики уровня <b>Business</b>: создаются один раз → видны во всех кабах бизнеса.
      Пишутся через first-party edge <code>{business_id}/ad_custom_derived_metrics</code> (контекст приложения Ads Manager).
      Видимость задаёт <code>permission</code>. <code>FLOAT</code> + <code>*100</code> в формуле = проценты.
    </div>
    <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:6px">
      <div class="ar-field" style="flex:1;min-width:220px">
        <label class="ar-label">Business ID</label>
        <input id="cm-biz" placeholder="определяю…">
      </div>
      <div class="ar-field" style="width:170px">
        <label class="ar-label">Видимость</label>
        <select id="cm-perm"><option value="private">private (только я)</option><option value="everyone">everyone (все)</option></select>
      </div>
      <button id="cm-refresh" class="ar-btn ar-btn-ghost ar-btn-sm">⟲ Обновить статус</button>
      <button id="cm-all" class="ar-btn ar-btn-ghost ar-btn-sm">＋ Создать все недостающие</button>
      <button id="cm-dedupe" class="ar-btn ar-btn-danger ar-btn-sm">🧹 Удалить дубли</button>
      <button id="cm-rebuild" class="ar-btn ar-btn-danger ar-btn-sm">🔄 Пересоздать</button>
    </div>`;
  container.appendChild(head);

  const list = document.createElement('div');
  list.style.marginTop = '8px';
  container.appendChild(list);

  const bizInp  = head.querySelector('#cm-biz');
  const permSel = head.querySelector('#cm-perm');

  // Local memory of what THIS tool created (per business) — FB's GET on this edge is eventually-consistent
  // and under-reports freshly created metrics, so we remember our own creates to keep status reliable + avoid dupes.
  const lsKey = () => `mc_cm:${(bizInp.value || '').trim()}`;
  function lsGet() { try { return JSON.parse(localStorage.getItem(lsKey()) || '{}'); } catch { return {}; } }
  function lsSet(o) { try { localStorage.setItem(lsKey(), JSON.stringify(o)); } catch {} }
  function lsAdd(name, id) { const o = lsGet(); o[name] = id; lsSet(o); }
  function lsDel(name) { const o = lsGet(); delete o[name]; lsSet(o); }

  function applyStatus(ref) {
    const ex = existing.get(ref.m.name);
    if (ex) {
      ref.id = ex.id;
      ref.st.innerHTML = `<span class="ar-badge ar-badge-ok">✓ создана</span>`;
      ref.bC.style.display = 'none';
      ref.bD.style.display = '';
      ref.bD.disabled = false;
    } else {
      ref.id = null;
      ref.st.textContent = '— нет';
      ref.bC.style.display = '';
      ref.bC.disabled = false;
      ref.bC.textContent = '＋ Создать';
      ref.bD.style.display = 'none';
    }
  }

  async function cmCreate(ref) {
    const biz = (bizInp.value || '').trim();
    if (!biz) { log('Custom Metrics: укажи Business ID.', 'error'); return; }
    const formula = (ref.fInp.value || '').trim();
    if (!formula) { log(`Custom Metrics: пустая формула у "${ref.m.name}".`, 'error'); return; }
    ref.bC.disabled = true; ref.bC.textContent = '…';
    try {
      const js = await API.post(`${biz}/ad_custom_derived_metrics`, {
        business_id: biz,
        name:        ref.m.name,
        description: cmFullDesc(ref.m),
        format_type: ref.m.format,
        formula:     formula,
        permission:  permSel.value,
        fields:      '["id","name","formula","format_type","permission","description"]',
        ads_manager_write_regions: 'true',
      });
      if (js?.id) {
        existing.set(ref.m.name, js);
        lsAdd(ref.m.name, js.id);
        applyStatus(ref);
        log(`✓ Создана метрика "${ref.m.name}" (id ${js.id})`, 'success');
      } else {
        ref.bC.disabled = false; ref.bC.textContent = '↻ Повторить';
        ref.st.innerHTML = `<span class="ar-badge ar-badge-warn">ошибка</span>`;
        const e = js?.error || {};
        const msg = e.error_user_title || e.error_user_msg || e.message || JSON.stringify(js);
        log(`✗ "${ref.m.name}": ${msg}${e.error_subcode ? ` [${e.error_subcode}]` : ''}`, 'error');
      }
    } catch (e) {
      ref.bC.disabled = false; ref.bC.textContent = '↻ Повторить';
      log(`✗ "${ref.m.name}": ${e.message}`, 'error');
    }
  }

  async function cmRemove(ref) {
    if (!ref.id) return;
    if (!confirm(`Удалить метрику "${ref.m.name}"?`)) return;
    ref.bD.disabled = true;
    try {
      const js = await API.del(ref.id);
      if (js?.error) { log(`✗ delete "${ref.m.name}": ${js.error.message}`, 'error'); ref.bD.disabled = false; return; }
      existing.delete(ref.m.name);
      lsDel(ref.m.name);
      applyStatus(ref);
      log(`🗑 Удалена "${ref.m.name}"`, 'warning');
    } catch (e) { log(`✗ delete "${ref.m.name}": ${e.message}`, 'error'); ref.bD.disabled = false; }
  }

  const rowRefs = CM_METRICS.map(m => {
    const el = document.createElement('div');
    el.style.cssText = 'border:1px solid var(--bdr);border-radius:8px;background:var(--card);margin-bottom:6px;padding:10px 12px';
    el.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:7px">
        <div style="flex:1;min-width:0;font-weight:600;color:var(--txt);font-size:13px">${m.name}${m.ok ? ' <span class="ar-badge ar-badge-ok" style="font-size:9px;padding:1px 5px">подтв.</span>' : ''}
          <span style="font-weight:400;color:var(--muted);font-size:11px">— ${cmFullDesc(m)}</span></div>
        <span class="cm-st" style="font-size:11px;color:var(--muted);white-space:nowrap">…</span>
        <button class="cm-create ar-btn ar-btn-primary ar-btn-sm" style="white-space:nowrap">＋ Создать</button>
        <button class="cm-del ar-btn ar-btn-danger ar-btn-sm" style="display:none">🗑</button>
      </div>
      <input class="cm-formula" spellcheck="false" title="Машинная формула — правь и жми «Создать» если ключ не подошёл" value="${m.formula.replace(/"/g, '&quot;')}" style="font:12px/1.4 var(--font-mono);color:var(--accent)">`;
    list.appendChild(el);
    const ref = { m, el, st: el.querySelector('.cm-st'), bC: el.querySelector('.cm-create'), bD: el.querySelector('.cm-del'), fInp: el.querySelector('.cm-formula'), id: null };
    ref.bC.onclick = () => cmCreate(ref);
    ref.bD.onclick = () => cmRemove(ref);
    return ref;
  });

  async function refresh() {
    const biz = (bizInp.value || '').trim();
    if (!biz) { log('Custom Metrics: не указан Business ID.', 'error'); return; }
    log(`Custom Metrics: тяну существующие для business ${biz}…`);
    existing.clear();
    try {
      let page = await API.getRaw(`${biz}/ad_custom_derived_metrics`, `fields=["id","name","formula","format_type","permission"]&limit=500`);
      let guard = 0, pages = 0;
      while (page && !page.error) {
        (page.data || []).forEach(x => existing.set(x.name, x));
        pages++;
        if (page.paging && page.paging.next && guard++ < 30) page = await API.get(page.paging.next);
        else break;
      }
      if (page && page.error) log(`Custom Metrics GET error: ${page.error.message}`, 'error');
      const mem = lsGet(); let fromMem = 0;
      for (const n in mem) { if (mem[n] && !existing.has(n)) { existing.set(n, { id: mem[n], name: n }); fromMem++; } }
      log(`Custom Metrics: найдено ${existing.size} (GET ${pages} стр.${fromMem ? ` + память ${fromMem}` : ''}).`, 'success');
    } catch (e) { log(`Custom Metrics GET fail: ${e.message}`, 'error'); }
    rowRefs.forEach(applyStatus);
  }

  async function cmFetchAll(biz) {
    const all = [];
    let page = await API.getRaw(`${biz}/ad_custom_derived_metrics`, `fields=["id","name"]&limit=500`);
    let guard = 0;
    while (page && !page.error) {
      (page.data || []).forEach(x => all.push(x));
      if (page.paging && page.paging.next && guard++ < 30) page = await API.get(page.paging.next);
      else break;
    }
    return { all, error: page && page.error ? page.error : null };
  }

  async function cmDedupe() {
    const biz = (bizInp.value || '').trim();
    if (!biz) { log('Custom Metrics: укажи Business ID.', 'error'); return; }
    log('Custom Metrics: ищу дубли…');
    const { all, error } = await cmFetchAll(biz);
    if (error) { log(`Custom Metrics dedupe GET error: ${error.message}`, 'error'); return; }
    const seen = new Set(), dupes = [];
    for (const m of all) { if (seen.has(m.name)) dupes.push(m); else seen.add(m.name); }
    if (!dupes.length) { log(`Custom Metrics: дублей нет (всего ${all.length}).`, 'success'); return; }
    if (!confirm(`Найдено ${dupes.length} дублей из ${all.length} метрик. Удалить лишние (оставив по одной каждой)?`)) return;
    log(`Custom Metrics: удаляю ${dupes.length} дублей…`);
    let ok = 0;
    for (const d of dupes) {
      try {
        const r = await API.del(d.id);
        if (r && r.error) log(`✗ дубль "${d.name}": ${r.error.message}`, 'error');
        else { ok++; log(`🗑 дубль "${d.name}"`, 'warning'); }
      } catch (e) { log(`✗ дубль "${d.name}": ${e.message}`, 'error'); }
      await new Promise(r => setTimeout(r, 400));
    }
    log(`Custom Metrics: удалено ${ok}/${dupes.length} дублей.`, 'success');
    await refresh();
  }

  async function createAllMissing() {
    const missing = rowRefs.filter(r => !existing.has(r.m.name));
    if (!missing.length) { log('Custom Metrics: всё уже создано.', 'success'); return; }
    log(`Custom Metrics: создаю ${missing.length} недостающих…`);
    for (const ref of missing) { await cmCreate(ref); await new Promise(r => setTimeout(r, 700)); }
    log('Custom Metrics: пакетное создание завершено.', 'success');
  }

  async function cmRebuildAll() {
    const biz = (bizInp.value || '').trim();
    if (!biz) { log('Custom Metrics: укажи Business ID.', 'error'); return; }
    log('Custom Metrics: пересоздание — тяну текущие…');
    const { all, error } = await cmFetchAll(biz);
    if (error) { log(`Custom Metrics rebuild GET error: ${error.message}`, 'error'); return; }
    const names = new Set(CM_METRICS.map(m => m.name));
    // delete set = GET-found (all instances incl dupes) ∪ our localStorage ids (covers GET under-report lag)
    const toDel = new Map(); // id -> name
    all.filter(m => names.has(m.name)).forEach(m => toDel.set(m.id, m.name));
    const mem = lsGet();
    for (const n in mem) { if (mem[n]) toDel.set(mem[n], n); }
    if (!confirm(`Пересоздать набор на business ${biz}?\nУдалю ${toDel.size} наших метрик (вкл. старые форматы и дубли) и создам заново ${CM_METRICS.length}.`)) return;
    log(`Custom Metrics: удаляю ${toDel.size}…`, 'warning');
    let del = 0;
    for (const [id, name] of toDel) {
      try { const r = await API.del(id); if (!(r && r.error)) del++; } catch (e) { log(`✗ del "${name}": ${e.message}`, 'error'); }
      await new Promise(r => setTimeout(r, 350));
    }
    log(`Custom Metrics: удалено ${del}/${toDel.size}. Создаю заново…`, 'success');
    existing.clear();
    lsSet({});                 // reset memory — createAllMissing repopulates with fresh ids
    rowRefs.forEach(applyStatus);
    await createAllMissing();
    await refresh();
  }

  head.querySelector('#cm-refresh').onclick = refresh;
  head.querySelector('#cm-all').onclick     = createAllMissing;
  head.querySelector('#cm-dedupe').onclick  = cmDedupe;
  head.querySelector('#cm-rebuild').onclick = cmRebuildAll;

  // Lazy: no network on boot. First time the tab is opened, setTab() calls __cmInit (detect biz + GET existing).
  let inited = false;
  container.__cmInit = async () => {
    if (inited) return; inited = true;
    bizInp.value = 'определяю…';
    const biz = await cmDetectBiz();
    bizInp.value = biz || '';
    if (biz) refresh();
    else log('Custom Metrics: не определила Business ID — впиши вручную и жми «Обновить статус».', 'warning');
  };
}

/* ================== COLUMN PRESETS MODULE ================== */

/* --- CP: API helpers (use existing API layer) --- */
async function cpGetAccountId() {
  try { return require('BusinessUnifiedNavigationContext').adAccountID; }
  catch { const m = location.href.match(/act_(\d+)/); return m ? m[1] : null; }
}

async function cpFetchUserSettingsId(accId, log = (() => {})) {
  // Facebook requires ["..."] array notation for nested fields on act_XXXXX endpoint
  // Use getRaw so fields=["..."] is NOT URL-encoded (Facebook requires literal brackets)
  let js = await API.getRaw(`act_${accId}`, `fields=[]`);
  let usId = js?.user_settings?.id;
  if (!usId) {
    log(`No user_settings for ${accId}, creating…`, 'warning');
    js = await API.post(`act_${accId}/user_settings`, {});
    usId = js?.id;
  }
  if (!usId) throw new Error(`Cannot get user_settings for act_${accId}`);
  return usId;
}

async function cpUploadPreset(userSettingsId, presetData) {
  const js = await API.post(`${userSettingsId}/column_presets`, {
    name: presetData.name,
    attribution_windows: JSON.stringify(presetData.attribution_windows || []),
    columns: JSON.stringify(presetData.columns || []),
  });
  if (js?.error) throw new Error(js.error.message || JSON.stringify(js.error));
  return js.id;
}

async function cpSetDefault(accId, presetId) {
  return API.post(`act_${accId}/user_settings`, {
    default_column_preset: JSON.stringify({ id: presetId }),
    default_column_preset_id: presetId,
  });
}

async function cpUploadSize(accId, size) {
  const columns = (size.columns || []).reduce((a, { key, value }) => {
    a[key] = parseInt(value, 10); return a;
  }, {});
  const data = { page: size.page, tab: size.tab, columns: JSON.stringify(columns) };
  const js = await API.post(`act_${accId}/ad_column_sizes`, data);
  if (js?.id) await API.post(js.id, data);
}

async function cpFetchPresetsForAccount(accId, log = (() => {})) {
  // Use getRaw: fields=["..."] must NOT be URL-encoded — Facebook requires literal bracket notation
  // NOTE: default_column_preset_id removed — not available in v23.0, causes (#100) error
  const js = await API.getRaw(`act_${accId}`,
    `fields=["user_settings{id,column_presets{id,name,columns,attribution_windows,time_updated}},ad_column_sizes{page,tab,report,view,columns}"]`
  );
  if (js?.error) {
    log(`API error: ${js.error.message || JSON.stringify(js.error)}`, 'error');
    // Fallback: try without ad_column_sizes in case that field also causes issues
    const js2 = await API.getRaw(`act_${accId}`,
      `fields=["user_settings{id,column_presets{id,name,columns,attribution_windows,time_updated}}"]`
    );
    if (js2?.error) {
      log(`Fallback error: ${js2.error.message || JSON.stringify(js2.error)}`, 'error');
      log(`user_settings raw: ${JSON.stringify(js2?.user_settings)?.slice(0,300) || 'undefined'}`);
      return { userSettingsId: null, defaultId: null, presets: [], sizes: [] };
    }
    log(`Fallback OK. user_settings: ${JSON.stringify(js2?.user_settings)?.slice(0,200)}`);
    const us2 = js2?.user_settings ?? null;
    return {
      userSettingsId: us2?.id ?? null,
      defaultId:      null,
      presets:        us2?.column_presets?.data || [],
      sizes:          [],
    };
  }
  const us = js?.user_settings ?? null;
  log(`user_settings id: ${us?.id || 'none'}, presets: ${us?.column_presets?.data?.length ?? 0}`);
  return {
    userSettingsId: us?.id ?? null,
    defaultId:      null,
    presets:        us?.column_presets?.data || [],
    sizes:          js?.ad_column_sizes?.data || [],
  };
}

async function cpDeletePreset(presetId) {
  return API.del(presetId);
}

async function cpGetAllAccountIds(log = (() => {})) {
  let ids = [];
  const personal = await API.getAllPages('me/personal_ad_accounts', { fields: 'id' });
  ids = (personal || []).map(x => x.id.replace('act_', ''));
  log(`Personal accounts: ${ids.length}`);
  const bms = await API.getAllPages('me/businesses', { fields: 'id' });
  for (const bm of (bms || [])) {
    const owned  = await API.getAllPages(`${bm.id}/owned_ad_accounts`,  { fields: 'id' });
    const client = await API.getAllPages(`${bm.id}/client_ad_accounts`, { fields: 'id' });
    ids.push(...(owned  || []).map(x => x.id.replace('act_', '')));
    ids.push(...(client || []).map(x => x.id.replace('act_', '')));
  }
  const unique = [...new Set(ids)];
  log(`Total unique accounts: ${unique.length}`);
  return unique;
}

function cpSaveLocal(jsFile) {
  const key = 'ar_preset:' + (jsFile?.preset?.id || Date.now());
  localStorage.setItem(key, JSON.stringify(jsFile));
  return key;
}
function cpListLocalKeys() {
  return Object.keys(localStorage).filter(k => k.startsWith('ar_preset:'));
}
function cpValidate(obj) {
  if (!obj?.preset?.name || !Array.isArray(obj?.preset?.columns))
    throw new Error('Invalid preset file: missing preset.name or preset.columns[]');
  return obj;
}
function cpJsonDownload(filename, obj) {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })),
    download: filename
  });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 0);
}
function cpPickFile() {
  return new Promise((resolve, reject) => {
    const fi = Object.assign(document.createElement('input'), { type: 'file', accept: '.json' });
    fi.onchange = async () => {
      try {
        if (!fi.files?.[0]) return reject(new Error('No file selected'));
        resolve(JSON.parse(await fi.files[0].text()));
      } catch (e) { reject(e); }
    };
    fi.click();
  });
}

/* --- CP: UI --- */
function mountColumnManager(container) {
  container.innerHTML = '';

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:16px';
  container.appendChild(grid);

  /* ---- Left: preset list ---- */
  const leftPanel = document.createElement('div');
  leftPanel.style.cssText = 'background:var(--surf);border:1px solid var(--bdr);border-radius:10px;padding:16px';
  leftPanel.innerHTML = `
    <div style="font-weight:700;font-size:14px;margin-bottom:4px">📋 Presets — Current Account</div>
    <div id="cp-acc-id" style="font-size:11px;color:var(--muted);margin-bottom:10px">—</div>
    <div id="cp-preset-list" style="min-height:60px;margin-bottom:10px"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button id="cp-refresh"     class="ar-btn ar-btn-ghost ar-btn-sm">🔄 Refresh</button>
      <button id="cp-export"      class="ar-btn ar-btn-primary ar-btn-sm">⬇️ Export</button>
      <button id="cp-set-default" class="ar-btn ar-btn-success ar-btn-sm">✅ Set Default</button>
      <button id="cp-delete"      class="ar-btn ar-btn-danger ar-btn-sm">🗑 Delete</button>
    </div>`;
  grid.appendChild(leftPanel);

  /* ---- Right: import actions ---- */
  const rightPanel = document.createElement('div');
  rightPanel.style.cssText = 'background:var(--surf);border:1px solid var(--bdr);border-radius:10px;padding:16px';
  rightPanel.innerHTML = `
    <div style="font-weight:700;font-size:14px;margin-bottom:10px">📤 Import / Apply</div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <div style="font-size:11px;color:var(--muted)">This account:</div>
      <button id="cp-imp-this"  class="ar-btn ar-btn-primary ar-btn-sm">📂 Import preset → This account</button>
      <button id="cp-imp-sizes" class="ar-btn ar-btn-ghost ar-btn-sm">📐 Import column sizes → This account</button>
      <hr class="ar-divider" style="margin:4px 0">
      <div style="font-size:11px;color:var(--muted)">Multiple accounts:</div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button id="cp-load-accs" class="ar-btn ar-btn-ghost ar-btn-sm">🔄 Load accounts</button>
        <label id="cp-selall-wrap" style="display:none;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer">
          <input type="checkbox" id="cp-selall" style="accent-color:var(--acc)"> Select all
        </label>
      </div>
      <select id="cp-acc-list" multiple size="4" style="display:none;width:100%;background:var(--card);color:var(--txt);border:1px solid var(--bdr);border-radius:8px;padding:4px"></select>
      <button id="cp-imp-sel" class="ar-btn ar-btn-ghost ar-btn-sm" disabled>🌐 Import preset → Selected accounts</button>
      <div id="cp-imp-prog" style="display:none">
        <div class="ar-progress"><div id="cp-imp-bar" class="ar-progress-bar"></div></div>
        <div id="cp-imp-status" style="font-size:11px;color:var(--muted);margin-top:4px"></div>
      </div>
      <hr class="ar-divider" style="margin:4px 0">
      <div style="font-size:11px;color:var(--muted)">Local cache:</div>
      <button id="cp-imp-local"   class="ar-btn ar-btn-ghost ar-btn-sm">💾 Apply from localStorage</button>
      <button id="cp-clear-local" class="ar-btn ar-btn-ghost ar-btn-sm">🗑 Clear local cache</button>
    </div>`;
  grid.appendChild(rightPanel);

  /* ---- Log ---- */
  const logWrap = document.createElement('div');
  logWrap.style.gridColumn = 'span 2';
  logWrap.innerHTML = '<div class="ar-logbox" id="cp-log"></div>';
  grid.appendChild(logWrap);

  const logEl = logWrap.querySelector('#cp-log');
  const log = (msg, type = 'info') => {
    STATUS.log(msg, type);  // v25.12: mirror tab actions into the LIVE FEED rail
    const d = document.createElement('div');
    d.style.margin = '2px 0';
    const c = type==='error'?'var(--crit)':type==='warning'?'var(--warn)':type==='success'?'var(--good)':'var(--text-dim)';
    d.innerHTML = `<span style="opacity:.45">${new Date().toLocaleTimeString()}</span> <span style="color:${c}">${escapeHtml(String(msg))}</span>`;
    logEl.appendChild(d);
    logEl.scrollTop = logEl.scrollHeight;
  };

  /* ---- State ---- */
  let currentAccId  = null;
  let currentData   = null;
  let selectedPresetId = null;

  /* ---- Render preset list ---- */
  function renderPresets(data) {
    const listEl = leftPanel.querySelector('#cp-preset-list');
    listEl.innerHTML = '';
    selectedPresetId = null;
    if (!data.presets.length) {
      listEl.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px 0">No presets found</div>';
      return;
    }
    data.presets.forEach(p => {
      const isDefault = p.id === data.defaultId;
      const cols = (p.columns || []).length;
      const date = p.time_updated ? new Date(p.time_updated * 1000).toLocaleDateString() : '';
      const lbl = document.createElement('label');
      lbl.dataset.pid = p.id;
      lbl.style.cssText = 'display:block;padding:5px 8px;border-radius:5px;border:1px solid var(--bdr);margin-bottom:4px;cursor:pointer;background:var(--card);line-height:1.4;';
      const rb = document.createElement('input');
      rb.type = 'radio'; rb.name = 'cp-preset-radio'; rb.value = p.id;
      rb.style.cssText = 'accent-color:var(--acc);cursor:pointer;margin-right:7px;vertical-align:middle;';
      lbl.appendChild(rb);
      const nameSpan = document.createElement('span');
      nameSpan.textContent = p.name;
      nameSpan.style.cssText = 'font-size:12px;font-weight:600;color:var(--txt);vertical-align:middle;';
      lbl.appendChild(nameSpan);
      if (isDefault) {
        const badge = document.createElement('span');
        badge.textContent = '✅ default';
        badge.style.cssText = 'font-size:10px;font-weight:600;color:var(--good);background:var(--good-bg);padding:1px 6px;border-radius:4px;margin-left:6px;vertical-align:middle;';
        lbl.appendChild(badge);
      }
      const meta = document.createElement('div');
      meta.textContent = `${p.id} · ${cols} cols${date ? ' · ' + date : ''}`;
      meta.style.cssText = 'font-size:10px;color:var(--muted);margin-left:22px;margin-top:1px;';
      lbl.appendChild(meta);
      lbl.addEventListener('mouseenter', () => { if (selectedPresetId !== p.id) lbl.style.borderColor = 'var(--accent)'; });
      lbl.addEventListener('mouseleave', () => { if (selectedPresetId !== p.id) lbl.style.borderColor = 'var(--bdr)'; });
      lbl.addEventListener('click', () => {
        listEl.querySelectorAll('[data-pid]').forEach(r => { r.style.borderColor = 'var(--bdr)'; r.style.background = 'var(--card)'; });
        lbl.style.borderColor = 'var(--acc)';
        lbl.style.background = 'var(--accent-bg)';
        rb.checked = true;
        selectedPresetId = p.id;
      });
      listEl.appendChild(lbl);
    });
  }

  /* ---- Load presets ---- */
  async function loadPresets() {
    const accEl  = leftPanel.querySelector('#cp-acc-id');
    const listEl = leftPanel.querySelector('#cp-preset-list');
    listEl.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px 0">⏳ Loading…</div>';
    try {
      currentAccId = await cpGetAccountId();
      if (!currentAccId) { log('Cannot detect account ID. Open a specific ad account.', 'error'); return; }
      accEl.textContent = `Account: act_${currentAccId}`;
      log(`Loading presets for act_${currentAccId}…`);
      currentData = await cpFetchPresetsForAccount(currentAccId, log);
      renderPresets(currentData);
      log(`Loaded ${currentData.presets.length} preset(s). Default: ${currentData.defaultId || 'none'}. user_settings id: ${currentData.userSettingsId || '⚠️ not found'}`,
        currentData.presets.length > 0 ? 'success' : 'warning');
    } catch (e) { log(`Load error: ${e.message || e}`, 'error'); listEl.innerHTML = ''; }
  }

  /* ---- Buttons: left panel ---- */
  leftPanel.querySelector('#cp-refresh').onclick = loadPresets;

  leftPanel.querySelector('#cp-export').onclick = async () => {
    if (!selectedPresetId) { log('Select a preset first', 'warning'); return; }
    try {
      const found = currentData?.presets.find(p => p.id === selectedPresetId);
      if (!found) { log('Preset not found in list', 'error'); return; }
      const jsFile = { preset: found, sizes: currentData?.sizes || [] };
      cpJsonDownload(`${found.name}.json`, jsFile);
      cpSaveLocal(jsFile);
      log(`Exported & cached: ${found.name}`, 'success');
    } catch (e) { log(`Export error: ${e.message || e}`, 'error'); }
  };

  leftPanel.querySelector('#cp-set-default').onclick = async () => {
    if (!selectedPresetId) { log('Select a preset first', 'warning'); return; }
    try {
      await cpSetDefault(currentAccId, selectedPresetId);
      log(`Default preset → ${selectedPresetId}`, 'success');
      await loadPresets();
    } catch (e) { log(`Error: ${e.message || e}`, 'error'); }
  };

  leftPanel.querySelector('#cp-delete').onclick = async () => {
    if (!selectedPresetId) { log('Select a preset first', 'warning'); return; }
    const found = currentData?.presets.find(p => p.id === selectedPresetId);
    if (!confirm(`Delete preset "${found?.name || selectedPresetId}"?`)) return;
    try {
      await cpDeletePreset(selectedPresetId);
      log(`Deleted: ${found?.name || selectedPresetId}`, 'success');
      selectedPresetId = null;
      await loadPresets();
    } catch (e) { log(`Delete error: ${e.message || e}`, 'error'); }
  };

  /* ---- Buttons: right panel ---- */
  rightPanel.querySelector('#cp-imp-this').onclick = async () => {
    try {
      log('Pick JSON file…');
      const jsFile = cpValidate(await cpPickFile());
      log(`Importing "${jsFile.preset.name}" to act_${currentAccId}…`);
      const usId     = await cpFetchUserSettingsId(currentAccId, log);
      const presetId = await cpUploadPreset(usId, jsFile.preset);
      await cpSetDefault(currentAccId, presetId);
      log(`Done: preset "${jsFile.preset.name}" set as default (${presetId})`, 'success');
      await loadPresets();
      if (confirm('Reload page with new preset?')) {
        const u = new URL(location.href);
        u.searchParams.set('column_preset', presetId);
        location.href = u.toString();
      }
    } catch (e) { log(`Import error: ${e.message || e}`, 'error'); }
  };

  rightPanel.querySelector('#cp-imp-sizes').onclick = async () => {
    try {
      log('Pick JSON file with sizes…');
      const jsFile = await cpPickFile();
      const sizes = jsFile?.sizes || [];
      if (!sizes.length) { log('No sizes[] found in file', 'warning'); return; }
      log(`Uploading ${sizes.length} size(s) to act_${currentAccId}…`);
      for (let i = 0; i < sizes.length; i++) {
        await cpUploadSize(currentAccId, sizes[i]);
        await sleep(150);
      }
      log(`Column sizes imported: ${sizes.length}`, 'success');
    } catch (e) { log(`Sizes error: ${e.message || e}`, 'error'); }
  };

  // v25.12: multi-account import — explicit account picker (was blind "ALL accounts").
  // Reuses the Autorules pattern: loadAllAccountsWithRules → ACCOUNTS_CACHE → searchable multi-select.
  const cpAccList   = rightPanel.querySelector('#cp-acc-list');
  const cpSelAllWrap = rightPanel.querySelector('#cp-selall-wrap');
  const cpImpSel    = rightPanel.querySelector('#cp-imp-sel');
  const cpSyncSelBtn = () => {
    const n = cpAccList.selectedOptions.length;
    cpImpSel.disabled = !n;
    cpImpSel.textContent = n ? `🌐 Import preset → ${n} account(s)` : '🌐 Import preset → Selected accounts';
  };

  rightPanel.querySelector('#cp-load-accs').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = '⏳ Loading…';
    try {
      await loadAllAccountsWithRules(log);
      cpAccList.innerHTML = '';
      ACCOUNTS_CACHE.forEach(a => {
        const o = document.createElement('option');
        o.value = a.id;
        o.textContent = `${a.name} (${a.id}) ${a.currency}`;
        o.style.color = a.status === 1 ? 'var(--good)' : (a.status === 2 || a.status === 101) ? 'var(--crit)' : 'var(--warn)';
        cpAccList.appendChild(o);
      });
      cpAccList.style.display = ACCOUNTS_CACHE.length ? 'block' : 'none';
      cpAccList.size = Math.min(8, Math.max(3, ACCOUNTS_CACHE.length));
      cpSelAllWrap.style.display = ACCOUNTS_CACHE.length ? 'flex' : 'none';
      if (ACCOUNTS_CACHE.length) {
        if (cpAccList._searchEnhanced) cpAccList.refreshSearch();
        else makeSearchableSelect(cpAccList, { placeholder: 'Search accounts by name or ID...' });
      }
      btn.textContent = '🔄 Reload accounts';
    } catch (err) { log(`Load error: ${err.message || err}`, 'error'); btn.textContent = '🔄 Load accounts'; }
    finally { btn.disabled = false; cpSyncSelBtn(); }
  };
  rightPanel.querySelector('#cp-selall').onchange = (e) => { selectAllVisible(cpAccList, e.target.checked); cpSyncSelBtn(); };
  cpAccList.addEventListener('change', cpSyncSelBtn);

  cpImpSel.onclick = async () => {
    const ids = Array.from(cpAccList.selectedOptions).map(o => o.value);
    if (!ids.length) { log('Select at least one account first', 'warning'); return; }
    try {
      log('Pick JSON file…');
      const jsFile = cpValidate(await cpPickFile());

      const progWrap  = rightPanel.querySelector('#cp-imp-prog');
      const bar       = rightPanel.querySelector('#cp-imp-bar');
      const statusEl  = rightPanel.querySelector('#cp-imp-status');
      progWrap.style.display = 'block';
      bar.style.width = '0%';

      let ok = 0, fail = 0;
      for (let i = 0; i < ids.length; i++) {
        const acc = ids[i];
        statusEl.textContent = `${i+1}/${ids.length} — act_${acc}`;
        bar.style.width = `${Math.round((i+1)/ids.length*100)}%`;
        try {
          const usId     = await cpFetchUserSettingsId(acc, log);
          const presetId = await cpUploadPreset(usId, jsFile.preset);
          await cpSetDefault(acc, presetId);
          log(`act_${acc} ✅ ${jsFile.preset.name}`, 'success');
          ok++;
        } catch (e) {
          log(`act_${acc} ❌ ${e.message || e}`, 'error');
          fail++;
        }
        await sleep(400);
      }
      bar.style.width = '100%';
      statusEl.textContent = `Done: ${ok} ok / ${fail} failed`;
      log(`Import to ${ids.length} account(s) done: ${ok} success, ${fail} failed`, ok > 0 ? 'success' : 'error');
      setTimeout(() => { progWrap.style.display = 'none'; bar.style.width = '0%'; }, 4000);
    } catch (e) { log(`Error: ${e.message || e}`, 'error'); }
  };

  rightPanel.querySelector('#cp-imp-local').onclick = async () => {
    const keys = cpListLocalKeys();
    if (!keys.length) { log('No local presets in cache', 'warning'); return; }
    const list = keys.map((k, i) => `${i+1}. ${k.replace('ar_preset:', '')}`).join('\n');
    const n = parseInt(prompt('Select local preset:\n' + list), 10) - 1;
    if (isNaN(n) || n < 0 || n >= keys.length) return;
    try {
      const jsFile = cpValidate(JSON.parse(localStorage.getItem(keys[n])));
      const usId     = await cpFetchUserSettingsId(currentAccId, log);
      const presetId = await cpUploadPreset(usId, jsFile.preset);
      await cpSetDefault(currentAccId, presetId);
      log(`Imported from cache: ${jsFile.preset.name} (${presetId})`, 'success');
      await loadPresets();
    } catch (e) { log(`Error: ${e.message || e}`, 'error'); }
  };

  rightPanel.querySelector('#cp-clear-local').onclick = () => {
    const keys = cpListLocalKeys();
    if (!keys.length) { log('Cache is already empty', 'warning'); return; }
    if (!confirm(`Delete ${keys.length} cached preset(s) from localStorage?`)) return;
    keys.forEach(k => localStorage.removeItem(k));
    log(`Cleared ${keys.length} cached preset(s)`, 'success');
  };

  /* ---- Auto-load on tab mount ---- */
  loadPresets();
}

/* -------------------- UI: ANALYTICS -------------------- */
function mountAnalytics(container) {
  container.innerHTML = '';

  /* ---- sub-tab shell ---- */
  const ANL_TABS = [
    { id: 'spend',  label: '💰 Spend Dashboard' },
    { id: 'export', label: '📊 CSV Export' },
  ];
  let anlTab = 'spend';

  const tabBar = document.createElement('div');
  tabBar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bdr)';
  function renderAnlTabs() {
    tabBar.innerHTML = ANL_TABS.map(t =>
      `<button class="ar-tab${anlTab===t.id?' active':''}" data-anltab="${t.id}">${t.label}</button>`
    ).join('');
    tabBar.querySelectorAll('[data-anltab]').forEach(btn => {
      btn.addEventListener('click', () => { anlTab = btn.dataset.anltab; renderAnlContent(); renderAnlTabs(); });
    });
  }

  const anlContent = document.createElement('div');
  container.appendChild(tabBar);
  container.appendChild(anlContent);

  /* ==================== SPEND DASHBOARD (sub-tab) ==================== */
  function mountAnlSpend(c) {
    c.innerHTML = '';

    const GRAPH_VER = CONFIG.VERSION;
    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
    function esc(v) { return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

    async function apiFetch(path, opts={}) {
      const method = opts.method||'GET';
      const isFull = /^https?:\/\//i.test(path);
      const url = isFull ? new URL(path) : new URL(`https://graph.facebook.com/${GRAPH_VER}/${path.replace(/^\/+/,'')}`);
      if (!isFull) {
        Object.entries(opts.params||{}).forEach(([k,v])=>{ if(v!=null&&v!=='') url.searchParams.set(k,v); });
        url.searchParams.set('access_token', TOKEN);
      }
      const fo = {method, credentials:'include', headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'}};
      if (opts.body) { const b=new URLSearchParams(); Object.entries(opts.body).forEach(([k,v])=>{if(v!=null)b.append(k,v);}); fo.body=b; }
      const t0 = performance.now();
      const res = await fetch(url.toString(), fo);
      const json = await res.json();
      const bad = !res.ok || !!json?.error;
      REQLOG(method, url.pathname, !bad, performance.now() - t0, json?.error?.message);  // v25.12
      if (bad) throw new Error(json?.error?.message||`API error (${res.status})`);
      return json;
    }
    async function apiAll(path, params={}) {
      const rows=[]; let next=path; let np=params;
      while(next){ const p=await apiFetch(next,{params:np}); rows.push(...(p?.data||[])); next=p?.paging?.next||''; np={}; }
      return rows;
    }
    function exportCsv(rows, filename) {
      const csv = rows.map(r=>r.map(cell=>`"${String(cell??'').replace(/"/g,'""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
      a.download = filename; a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    }
    async function fetchAllAccountsFlat(fields='id,account_id,name') {
      const rows=[];
      let businesses=[];
      try { businesses=await apiAll('/me/businesses',{fields:'id,name',limit:200}); } catch {}
      try { const p=await apiFetch('/me',{params:{fields:'businesses{id,name}'}}); (p?.businesses?.data||[]).forEach(b=>businesses.push(b)); } catch {}
      const seenBiz=new Set();
      businesses=businesses.filter(b=>{ if(!b.id||seenBiz.has(b.id))return false; seenBiz.add(b.id); return true; });
      await Promise.all(businesses.map(async biz=>{
        await Promise.all(['owned_ad_accounts','client_ad_accounts'].map(async edge=>{
          try { const items=await apiAll(`/${biz.id}/${edge}`,{fields,limit:200}); items.forEach(a=>rows.push({...a,_bm_id:biz.id,_bm_name:biz.name})); } catch {}
        }));
      }));
      try { const personal=await apiAll('/me/adaccounts',{fields,limit:200}); personal.forEach(a=>rows.push({...a,_bm_id:'',_bm_name:'No BM'})); } catch {}
      const seen=new Set();
      return rows.filter(a=>{ const id=String(a.account_id||a.id||'').replace(/^act_/,''); if(!id||seen.has(id))return false; seen.add(id); return true; })
        .map(a=>({...a, _id:String(a.account_id||a.id||'').replace(/^act_/,''), _name:a.name||'Untitled'}));
    }

    const SPEND_PRESETS = [
      {id:'today',label:'Today'},{id:'yesterday',label:'Yesterday'},
      {id:'last_3d',label:'3 Days'},{id:'last_7_days',label:'7 Days'},
      {id:'last_14_days',label:'14 Days'},{id:'last_30_days',label:'30 Days'},
      {id:'custom',label:'Custom'},
    ];
    const sd = {
      accounts:[], loading:false,
      filter:'all', preset:'today', dateFrom:'', dateTo:'',
      status:{type:'info',text:'Select a period and click Load.'},
    };
    const SC={info:'var(--accent)',success:'var(--good)',error:'var(--crit)',warning:'var(--warn)'};

    async function sdLoad() {
      sd.loading=true; sd.accounts=[];
      sdRender();
      try {
        const raw = await fetchAllAccountsFlat('id,account_id,name,account_status,balance,currency,account_currency_ratio_to_usd,disable_reason');
        const base = raw.map(a=>{
          const currency=a.currency||'USD';
          const off=CURRENCY_OFFSETS[currency]??100;
          return {
            id:a._id, name:a._name, bm:a._bm_name||'',
            status:a.account_status,
            balance:parseFloat(a.balance||0)/off,
            currency,
            rate:parseFloat(a.account_currency_ratio_to_usd||1)||1,
            spend:null, impressions:null, clicks:null,
          };
        });
        sd.status={type:'info',text:`Fetching insights for ${base.length} accounts...`};
        sdRender();
        const insParams={fields:'spend,impressions,clicks',limit:1};
        if (sd.preset==='custom'&&sd.dateFrom&&sd.dateTo) {
          insParams.time_range=JSON.stringify({since:sd.dateFrom,until:sd.dateTo});
        } else {
          insParams.date_preset=sd.preset==='last_3d'?'last_3_days':(sd.preset||'today');
        }
        const BATCH=10;
        for (let i=0;i<base.length;i+=BATCH) {
          const batch=base.slice(i,i+BATCH);
          await Promise.all(batch.map(async acc=>{
            try {
              const r=await apiFetch(`/act_${acc.id}/insights`,{params:insParams});
              const d=r?.data?.[0];
              acc.spend=parseFloat(d?.spend||0); acc.impressions=parseInt(d?.impressions||0); acc.clicks=parseInt(d?.clicks||0);
            } catch { acc.spend=0; acc.impressions=0; acc.clicks=0; }
          }));
          if (i+BATCH<base.length) await sleep(300);
        }
        sd.accounts=base.sort((a,b)=>(b.spend||0)-(a.spend||0));
        sd.status={type:'success',text:`Loaded ${sd.accounts.length} accounts.`};
      } catch(e) { sd.status={type:'error',text:e.message}; }
      finally { sd.loading=false; sdRender(); }
    }

    function sdRender() {
      const SL={1:'Active',2:'Disabled',3:'Unsettled',7:'Pending',8:'Pending',9:'In Review',100:'Closed',101:'Any Closed',201:'Flagged'};
      const SC2={1:'var(--good)',2:'var(--crit)',3:'var(--warn)',7:'var(--warn)',8:'var(--warn)',9:'var(--warn)',100:'var(--text-faint)',101:'var(--text-faint)',201:'var(--crit)'};
      const fmt=(n,cur)=>n==null?'—':n.toLocaleString('en',{style:'currency',currency:cur||'USD',minimumFractionDigits:2,maximumFractionDigits:2});
      const fmtUsd=n=>n==null?'—':'≈'+n.toLocaleString('en',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2});
      const toUsd=(n,rate)=>n==null?0:n/(rate||1);

      let accs=sd.accounts;
      if (sd.filter==='active') accs=accs.filter(a=>a.status===1);
      if (sd.filter==='issues') accs=accs.filter(a=>a.status!==1);
      if (sd.filter==='spending') accs=accs.filter(a=>(a.spend||0)>0);

      const totalSpend=sd.accounts.reduce((s,a)=>s+toUsd(a.spend||0,a.rate),0);
      const totalBalance=sd.accounts.reduce((s,a)=>s+toUsd(a.balance,a.rate),0);
      const activeCount=sd.accounts.filter(a=>a.status===1).length;
      const issueCount=sd.accounts.filter(a=>a.status!==1).length;
      const spendingCount=sd.accounts.filter(a=>(a.spend||0)>0).length;
      const presetLabel=SPEND_PRESETS.find(p=>p.id===sd.preset)?.label||'Today';
      const presetBtns=SPEND_PRESETS.filter(p=>p.id!=='custom').map(p=>
        `<button class="ar-btn ar-btn-ghost ar-btn-sm${sd.preset===p.id?' active':''}" data-sdact="preset" data-preset="${p.id}">${p.label}</button>`
      ).join('');
      const rows=accs.map(a=>`<tr>
        <td style="padding:6px 8px;border-bottom:1px solid var(--bdr)">
          <div style="font-size:12px;font-weight:600;color:var(--txt)">${esc(a.name)}</div>
          <div style="font-size:10px;color:var(--text-faint)">${esc(a.id)}${a.bm?` · ${esc(a.bm)}`:''}</div>
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid var(--bdr)">
          <span style="font-size:11px;font-weight:700;color:${SC2[a.status]||'var(--text-faint)'}">${SL[a.status]||a.status}</span>
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:13px;font-weight:700;color:${(a.spend||0)>0?'var(--txt)':'var(--text-faint)'};text-align:right">${fmt(a.spend,a.currency)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--text-faint);text-align:right">${a.impressions!=null?a.impressions.toLocaleString():'—'}</td>
        <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--text-faint);text-align:right">${a.clicks!=null?a.clicks.toLocaleString():'—'}</td>
        <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--txt);text-align:right">${fmt(a.balance,a.currency)}</td>
      </tr>`).join('');

      c.innerHTML = `
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
          ${presetBtns}
          <span style="color:var(--text-faint);font-size:11px">|</span>
          <button class="ar-btn ar-btn-ghost ar-btn-sm${sd.preset==='custom'?' active':''}" data-sdact="preset" data-preset="custom">📅 Custom</button>
          ${sd.preset==='custom'?`
            <input type="date" id="sd-from" value="${sd.dateFrom||''}" style="background:var(--card);border:1px solid var(--bdr);border-radius:6px;padding:3px 8px;font-size:12px;color:var(--txt)">
            <span style="color:var(--text-faint);font-size:11px">–</span>
            <input type="date" id="sd-to" value="${sd.dateTo||''}" style="background:var(--card);border:1px solid var(--bdr);border-radius:6px;padding:3px 8px;font-size:12px;color:var(--txt)">
          `:''}
          <button class="ar-btn ar-btn-primary ar-btn-sm" data-sdact="load" ${sd.loading?'disabled':''}>${sd.loading?'Loading…':'↻ Load'}</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          ${[
            ['Spend ('+presetLabel+') ≈USD', fmtUsd(totalSpend), 'var(--txt)', '110px'],
            ['Total Balance ≈USD', fmtUsd(totalBalance), 'var(--txt)', '110px'],
            ['Active', activeCount, 'var(--good)', '70px'],
            ['Spending', spendingCount, 'var(--accent)', '70px'],
            ['Issues', issueCount, 'var(--crit)', '70px'],
          ].map(([lbl,val,clr,w])=>`<div style="background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:8px 14px;min-width:${w}">
            <div style="font-size:10px;color:var(--text-faint)">${lbl}</div>
            <div style="font-size:16px;font-weight:700;color:${clr}">${val}</div>
          </div>`).join('')}
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap;align-items:center">
          <button class="ar-btn ar-btn-ghost ar-btn-sm${sd.filter==='all'?' active':''}" data-sdact="filter" data-filter="all">All (${sd.accounts.length})</button>
          <button class="ar-btn ar-btn-ghost ar-btn-sm${sd.filter==='active'?' active':''}" data-sdact="filter" data-filter="active">Active</button>
          <button class="ar-btn ar-btn-ghost ar-btn-sm${sd.filter==='spending'?' active':''}" data-sdact="filter" data-filter="spending">Spending</button>
          <button class="ar-btn ar-btn-ghost ar-btn-sm${sd.filter==='issues'?' active':''}" data-sdact="filter" data-filter="issues">Issues</button>
          <button class="ar-btn ar-btn-ghost ar-btn-sm" data-sdact="csv" ${!sd.accounts.length?'disabled':''}>⬇ CSV</button>
        </div>
        ${sd.accounts.length?`
          <div style="overflow:auto;max-height:380px;background:var(--card);border:1px solid var(--bdr);border-radius:8px">
            <table style="width:100%;border-collapse:collapse">
              <thead><tr style="background:var(--bg);position:sticky;top:0">
                <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Account</th>
                <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Status</th>
                <th style="padding:6px 8px;text-align:right;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Spend</th>
                <th style="padding:6px 8px;text-align:right;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Impr.</th>
                <th style="padding:6px 8px;text-align:right;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Clicks</th>
                <th style="padding:6px 8px;text-align:right;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Balance</th>
              </tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        `:`<div style="font-size:13px;color:var(--text-faint);padding:16px 0">Select a period and click Load.</div>`}
        <div style="margin-top:10px;padding:8px 12px;border-radius:8px;border:1px solid;font-size:12px;color:${SC[sd.status.type]};background:${SC[sd.status.type]}18;border-color:${SC[sd.status.type]}30">
          ${esc(sd.status.text)}
        </div>
      `;

      /* events — delegated */
      c.addEventListener('click', e=>{
        const btn = e.target.closest('[data-sdact]');
        if (!btn) return;
        const act = btn.dataset.sdact;
        if (act==='load') { sdLoad(); return; }
        if (act==='preset') {
          sd.preset=btn.dataset.preset;
          if (sd.preset!=='custom') { sd.dateFrom=''; sd.dateTo=''; }
          sdRender();
          if (sd.preset!=='custom') sdLoad();
          return;
        }
        if (act==='filter') { sd.filter=btn.dataset.filter; sdRender(); return; }
        if (act==='csv') {
          exportCsv([
            ['Name','BM','ID','Status','Spend','Balance','Currency','Rate→USD','Spend (USD)','Balance (USD)','Impressions','Clicks'],
            ...sd.accounts.map(a=>[a.name,a.bm,a.id,a.status,a.spend,a.balance,a.currency,a.rate,((a.spend||0)/(a.rate||1)).toFixed(2),(a.balance/(a.rate||1)).toFixed(2),a.impressions,a.clicks])
          ],`spend_${sd.preset}_dashboard.csv`);
        }
      },{once:false});
      c.addEventListener('change', e=>{
        if (e.target.id==='sd-from') { sd.dateFrom=e.target.value; }
        if (e.target.id==='sd-to')   { sd.dateTo=e.target.value; if(sd.dateFrom) sdLoad(); }
      },{once:false});
    }

    sdRender();
  }

  /* ==================== CSV EXPORT (sub-tab) ==================== */
  function mountAnlExport(c) {
    c.innerHTML = '';

  const PERIODS = [
    { label: '📅 Today',        preset: 'today',      defaultOn: true  },
    { label: '🕐 Yesterday',    preset: 'yesterday',  defaultOn: false },
    { label: '3️⃣ Last 3 days', preset: 'last_3d',   defaultOn: false },
    { label: '7️⃣ Last 7 days', preset: 'last_7d',   defaultOn: true  },
    { label: '📆 This month',   preset: 'this_month', defaultOn: false },
    { label: '🗓️ Last month',  preset: 'last_month', defaultOn: false },
  ];
  /* FB API: breakdowns compatible with actions/cost_per_action_type fields.
     platform_position was removed — invalid combo with action_type. */
  const BREAKDOWNS = [
    { id: 'country',            label: '🌍 Country' },
    { id: 'region',             label: '📍 Region (state/oblast)' },
    { id: 'dma',                label: '🗺️ DMA (US market area)' },
    { id: 'age',                label: '🎂 Age' },
    { id: 'gender',             label: '⚧ Gender' },
    { id: 'publisher_platform', label: '📱 Platform (FB/IG/AN)' },
    { id: 'impression_device',  label: '💻 Device' },
  ];
  const ATTR_WINDOWS = [
    { id: 'default',  label: 'Default (FB: 7d click + 1d view)' },
    { id: '1d_click', label: '1d click only' },
    { id: '7d_click', label: '7d click only' },
    { id: '28d_click',label: '28d click only' },
  ];
  const STATUS_FILTERS = [
    { id: 'active_paused', label: 'Active + Paused (default)' },
    { id: 'active',        label: 'Active only' },
    { id: 'all',           label: 'All (incl. archived)' },
  ];
  const SETTINGS_KEY = 'metactrl_anl_export_v2';

  /* ---- load saved settings ---- */
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); } catch {}

  /* ---- small UI helpers ---- */
  function sectionLabel(text) {
    const d = document.createElement('div');
    d.style.cssText = 'font-size:10px;color:var(--muted);font-weight:700;margin:12px 0 5px;';
    d.textContent = text;
    return d;
  }
  function radioGroup(name, options, defaultVal) {
    const wrap = document.createElement('div');
    options.forEach(([val, lbl], i) => {
      const label = document.createElement('label');
      label.style.cssText = 'display:block;padding:2px 0;cursor:pointer;font-size:12px;color:var(--txt);line-height:1.8;';
      const rb = document.createElement('input');
      rb.type='radio'; rb.name=name; rb.value=val;
      rb.checked = (defaultVal !== undefined ? val === defaultVal : i === 0);
      rb.style.cssText = 'accent-color:var(--acc);margin-right:7px;cursor:pointer;vertical-align:middle;';
      label.appendChild(rb);
      label.appendChild(document.createTextNode(lbl));
      wrap.appendChild(label);
    });
    return wrap;
  }
  function checkGroup(items, defaultSel, valKey) {
    const key = valKey || 'id';
    const wrap = document.createElement('div');
    items.forEach(it => {
      const label = document.createElement('label');
      label.style.cssText = 'display:block;padding:2px 0;cursor:pointer;font-size:12px;color:var(--txt);line-height:1.8;';
      const cb = document.createElement('input');
      cb.type='checkbox'; cb.value = it[key];
      cb.checked = defaultSel ? defaultSel.includes(cb.value) : !!it.defaultOn;
      cb.style.cssText = 'accent-color:var(--acc);margin-right:7px;cursor:pointer;vertical-align:middle;';
      label.appendChild(cb);
      label.appendChild(document.createTextNode(it.label));
      wrap.appendChild(label);
    });
    return wrap;
  }

  /* ---- layout ---- */
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:300px 1fr;gap:16px;align-items:start;';

  /* ---- left: settings ---- */
  const left = document.createElement('div');
  left.style.cssText = 'background:var(--card);border:1px solid var(--bdr);border-radius:10px;padding:16px;max-height:620px;overflow:auto;';

  const title = document.createElement('div');
  title.style.cssText = 'font-size:13px;font-weight:700;color:var(--txt);margin-bottom:4px;';
  title.textContent = '⚙️ Settings';
  left.appendChild(title);

  /* scope */
  left.appendChild(sectionLabel('Account scope'));
  const scopeWrap = radioGroup('anl-scope', [['current','Current account'],['all','All accounts (BM)']], saved.scope || 'current');
  left.appendChild(scopeWrap);

  /* level */
  left.appendChild(sectionLabel('Data level'));
  const levelWrap = radioGroup('anl-level', [
    ['account', 'Account total'],
    ['campaign','Per campaign'],
    ['adset',   'Per adset'],
    ['ad',      'Per ad (full hierarchy)'],
  ], saved.level || 'account');
  left.appendChild(levelWrap);

  /* status filter */
  left.appendChild(sectionLabel('Status filter (skipped for Account level)'));
  const statusWrap = radioGroup('anl-status', STATUS_FILTERS.map(s => [s.id, s.label]), saved.status || 'active_paused');
  left.appendChild(statusWrap);

  /* periods */
  left.appendChild(sectionLabel('Time periods'));
  const periodsWrap = checkGroup(PERIODS, saved.periods, 'preset');
  left.appendChild(periodsWrap);

  /* select all / none */
  const selRow = document.createElement('div');
  selRow.style.cssText = 'display:flex;gap:6px;margin:8px 0 4px;';
  ['Select All','Deselect All'].forEach((txt, i) => {
    const btn = document.createElement('button');
    btn.className = 'ar-btn ar-btn-ghost ar-btn-sm'; btn.textContent = txt;
    btn.onclick = () => periodsWrap.querySelectorAll('input').forEach(cb => cb.checked = !i);
    selRow.appendChild(btn);
  });
  left.appendChild(selRow);

  /* custom date range */
  left.appendChild(sectionLabel('Custom range (overrides periods when both filled)'));
  const dateWrap = document.createElement('div');
  dateWrap.style.cssText = 'display:flex;gap:6px;align-items:center;';
  const dFrom = document.createElement('input');
  dFrom.type = 'date'; dFrom.value = saved.dateFrom || '';
  dFrom.style.cssText = 'flex:1;background:var(--card);border:1px solid var(--bdr);border-radius:6px;padding:4px 6px;font-size:11px;color:var(--txt);';
  const dTo = document.createElement('input');
  dTo.type = 'date'; dTo.value = saved.dateTo || '';
  dTo.style.cssText = 'flex:1;background:var(--card);border:1px solid var(--bdr);border-radius:6px;padding:4px 6px;font-size:11px;color:var(--txt);';
  const dSep = document.createElement('span'); dSep.textContent = '–';
  dSep.style.cssText = 'color:var(--text-faint);font-size:11px;';
  dateWrap.appendChild(dFrom); dateWrap.appendChild(dSep); dateWrap.appendChild(dTo);
  left.appendChild(dateWrap);

  /* breakdowns */
  left.appendChild(sectionLabel('Breakdowns (each ✓ = one extra fetch per acc×period)'));
  const bdWrap = checkGroup(BREAKDOWNS, saved.breakdowns || []);
  left.appendChild(bdWrap);

  /* attribution window */
  left.appendChild(sectionLabel('Attribution window'));
  const attrSelect = document.createElement('select');
  attrSelect.style.cssText = 'width:100%;background:var(--card);border:1px solid var(--bdr);border-radius:6px;padding:5px 8px;font-size:12px;color:var(--txt);cursor:pointer;';
  ATTR_WINDOWS.forEach(a => {
    const opt = document.createElement('option');
    opt.value = a.id; opt.textContent = a.label;
    if ((saved.attrWindow || 'default') === a.id) opt.selected = true;
    attrSelect.appendChild(opt);
  });
  left.appendChild(attrSelect);

  /* output options */
  left.appendChild(sectionLabel('Output options'));
  const hideZeroLbl = document.createElement('label');
  hideZeroLbl.style.cssText = 'display:block;padding:2px 0;cursor:pointer;font-size:12px;color:var(--txt);line-height:1.8;';
  const hideZeroCb = document.createElement('input');
  hideZeroCb.type='checkbox';
  hideZeroCb.checked = saved.hideZero !== false; /* default ON */
  hideZeroCb.style.cssText = 'accent-color:var(--acc);margin-right:7px;cursor:pointer;vertical-align:middle;';
  hideZeroLbl.appendChild(hideZeroCb);
  hideZeroLbl.appendChild(document.createTextNode('Hide rows with spend = 0'));
  left.appendChild(hideZeroLbl);

  /* fetch button */
  const fetchBtn = document.createElement('button');
  fetchBtn.className = 'ar-btn ar-btn-primary';
  fetchBtn.style.cssText = 'width:100%;font-size:13px;padding:10px;margin-top:12px;';
  fetchBtn.textContent = '📊 Fetch & Export CSV';
  left.appendChild(fetchBtn);

  /* ---- right: log ---- */
  const right = document.createElement('div');
  right.style.cssText = 'background:var(--card);border:1px solid var(--bdr);border-radius:10px;padding:16px;';
  const rightTitle = document.createElement('div');
  rightTitle.style.cssText = 'font-size:13px;font-weight:700;color:var(--txt);margin-bottom:10px;';
  rightTitle.textContent = '📋 Progress';
  right.appendChild(rightTitle);
  const logEl = document.createElement('div');
  logEl.style.cssText = 'background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:8px 10px;height:560px;overflow:auto;font:11px/1.5 var(--font-mono);color:var(--txt);';
  right.appendChild(logEl);

  grid.appendChild(left);
  grid.appendChild(right);
  c.appendChild(grid);

  /* ---- log + action helpers ---- */
  function log(msg, type) {
    const colors = {info:'var(--txt)',success:'var(--good)',warning:'var(--warn)',error:'var(--crit)'};
    const line = document.createElement('div');
    line.style.color = colors[type || 'info'] || colors.info;
    line.textContent = new Date().toLocaleTimeString() + ' ' + msg;
    logEl.appendChild(line); logEl.scrollTop = logEl.scrollHeight;
  }
  function getAct(arr, type) {
    if (!Array.isArray(arr)) return '';
    const x = arr.find(a => a.action_type === type);
    return x ? x.value : '';
  }
  function getCPA(arr, type) {
    if (!Array.isArray(arr)) return '';
    const x = arr.find(a => a.action_type === type);
    return x ? parseFloat(x.value).toFixed(2) : '';
  }
  function getRoas(arr) {
    if (!Array.isArray(arr) || !arr.length) return '';
    return parseFloat(arr[0].value).toFixed(3);
  }
  function n(v, dec) { return v != null && v !== '' ? parseFloat(v).toFixed(dec == null ? 2 : dec) : ''; }

  /* status → filtering payload per level. null if not applicable.
     CAMPAIGN_PAUSED / ADSET_PAUSED are NOT valid for campaign.effective_status —
     FB silently returns 0 rows if you pass them. Per-level whitelist below. */
  function buildStatusFilter(level, status) {
    if (level === 'account' || status === 'all') return null;
    const field = level + '.effective_status';
    let value;
    if (status === 'active') {
      value = ['ACTIVE'];
    } else {
      /* active+paused defaults per level */
      if (level === 'campaign')   value = ['ACTIVE','PAUSED'];
      else if (level === 'adset') value = ['ACTIVE','PAUSED','CAMPAIGN_PAUSED'];
      else /* ad */               value = ['ACTIVE','PAUSED','CAMPAIGN_PAUSED','ADSET_PAUSED'];
    }
    return [{ field, operator: 'IN', value }];
  }

  /* paginated insights fetch with rate-limit backoff (codes 17, 4, 613, 32) */
  async function fetchInsightsPaginated(accId, params, logFn) {
    let items = [];
    let path = `act_${accId}/insights`;
    let qs = params;
    let attempt = 0;
    const MAX_RETRIES = 4;
    while (true) {
      let page;
      try {
        page = path.startsWith('http') ? await API.get(path) : await API.get(path, qs);
      } catch (e) {
        if (attempt < MAX_RETRIES) {
          attempt++;
          const wait = 3000 * attempt;
          logFn(`  ⚠ network: ${e.message} — retry ${attempt}/${MAX_RETRIES} in ${wait/1000}s`, 'warning');
          await sleep(wait); continue;
        }
        throw e;
      }
      if (page && page.error) {
        const code = page.error.code;
        if ([17, 4, 613, 32].includes(code) && attempt < MAX_RETRIES) {
          attempt++;
          const wait = 5000 * Math.pow(2, attempt - 1);
          logFn(`  ⏳ rate-limit (code ${code}) — wait ${wait/1000}s, retry ${attempt}/${MAX_RETRIES}`, 'warning');
          await sleep(wait); continue;
        }
        throw new Error(page.error.message || `API error (code ${code})`);
      }
      attempt = 0;
      items = items.concat((page && page.data) || []);
      const next = page && page.paging && page.paging.next;
      if (!next) break;
      path = next; qs = {};
      await sleep(250);
    }
    return items;
  }

  function buildRow(preset, d, level, breakdownName) {
    const acts  = d.actions || [];
    const cpa   = d.cost_per_action_type || [];
    const wctr  = d.website_ctr || [];
    const oc    = d.outbound_clicks || [];
    const ua    = d.unique_actions || [];

    const v3s   = d.video_thruplay_watched_actions || [];
    const v25   = d.video_p25_watched_actions || [];
    const v50   = d.video_p50_watched_actions || [];
    const v75   = d.video_p75_watched_actions || [];
    const v100  = d.video_p100_watched_actions || [];
    const vavg  = d.video_avg_time_watched_actions || [];

    const outClicks  = oc.find(x => x.action_type === 'outbound_click')?.value || '';
    const outCTR     = wctr.find(x => x.action_type === 'link_click')?.value   || '';
    const thruplay   = v3s.find(x => x.action_type === 'video_view')?.value    || '';
    const v25val     = v25.find(x => x.action_type === 'video_view')?.value    || '';
    const v50val     = v50.find(x => x.action_type === 'video_view')?.value    || '';
    const v75val     = v75.find(x => x.action_type === 'video_view')?.value    || '';
    const v100val    = v100.find(x => x.action_type === 'video_view')?.value   || '';
    const vavgval    = vavg.find(x => x.action_type === 'video_view')?.value   || '';
    const inlineClk  = d.inline_link_clicks || '';
    const inlineCTR  = d.inline_link_click_ctr || '';
    const uniqueClk  = d.unique_clicks || '';
    const uniqueCTR  = d.unique_ctr || '';
    const uniqueLink = d.unique_link_clicks_ctr || '';
    const cpuClk     = d.cost_per_unique_click || '';
    const uLPV       = ua.find(x => x.action_type === 'omni_landing_page_view')?.value || '';
    const uLeads     = ua.find(x => x.action_type === 'lead')?.value || '';

    const row = {
      'Account ID':    d.account_id   || '',
      'Account Name':  d.account_name || '',
    };
    if (level === 'campaign' || level === 'adset' || level === 'ad') {
      row['Campaign ID']  = d.campaign_id   || '';
      row['Campaign']     = d.campaign_name || '';
    }
    if (level === 'adset' || level === 'ad') {
      row['Adset ID']  = d.adset_id   || '';
      row['Adset']     = (d.adset_name && d.adset_name !== d.adset_id) ? d.adset_name : '';
    }
    if (level === 'ad') {
      row['Ad ID']  = d.ad_id   || '';
      row['Ad']     = d.ad_name || '';
    }
    /* breakdown columns — always present so CSV header is stable across passes */
    row['Breakdown']       = breakdownName || '';
    row['Breakdown Value'] = breakdownName ? (d[breakdownName] || '') : '';
    Object.assign(row, {
      'Date Start':         d.date_start  || '',
      'Date Stop':          d.date_stop   || '',
      'Period':             preset,
      // ---- Spend & Volume ----
      'Spend':              n(d.spend, 2),
      'Impressions':        d.impressions || '',
      'Reach':              d.reach       || '',
      'Frequency':          n(d.frequency, 2),
      'CPM':                n(d.cpm, 2),
      // ---- Click metrics ----
      'Clicks (all)':       d.clicks      || '',
      'Unique Clicks':      uniqueClk,
      'Inline Link Clicks': inlineClk,
      'Outbound Clicks':    outClicks,
      'CTR% (all)':         n(d.ctr, 2),
      'Unique CTR%':        uniqueCTR ? n(uniqueCTR, 2) : '',
      'Unique Link CTR%':   uniqueLink ? n(uniqueLink, 2) : '',
      'Outbound CTR%':      outCTR ? n(outCTR, 2) : '',
      'Inline CTR%':        inlineCTR ? n(inlineCTR, 2) : '',
      'CPC (all)':          n(d.cpc, 3),
      'Cost/Unique Click':  cpuClk ? n(cpuClk, 3) : '',
      // ---- Landing ----
      'LPV':                getAct(acts, 'omni_landing_page_view'),
      'Unique LPV':         uLPV,
      'Cost/LPV':           getCPA(cpa, 'omni_landing_page_view'),
      // ---- Quality Rankings ----
      'Quality Rank':       d.quality_ranking            || '',
      'Engagement Rank':    d.engagement_rate_ranking    || '',
      'Conversion Rank':    d.conversion_rate_ranking    || '',
      // ---- Conversions ----
      'Leads':              getAct(acts, 'lead'),
      'Unique Leads':       uLeads,
      'CPL':                getCPA(cpa,  'lead'),
      'Registrations':      getAct(acts, 'omni_complete_registration'),
      'CPA(Reg)':           getCPA(cpa,  'omni_complete_registration'),
      'Purchases':          getAct(acts, 'purchase'),
      'CPP':                getCPA(cpa,  'purchase'),
      'ROAS':               getRoas(d.website_purchase_roas),
      // ---- Video funnel ----
      'Video 25%':          v25val,
      'Video 50%':          v50val,
      'Video 75%':          v75val,
      'Video 100%':         v100val,
      'ThruPlay':           thruplay,
      'Avg Watch Time (s)': vavgval,
    });
    return row;
  }

  /* ---- CSV generator (UTF-8 BOM — Excel opens without issues on any OS) ---- */
  function generateCSV(rows) {
    if (!rows.length) return '';
    /* union of all keys across all rows — breakdown variants keep their columns */
    const headerSet = new Set();
    rows.forEach(r => Object.keys(r).forEach(k => headerSet.add(k)));
    const headers = [...headerSet];
    const escCell = v => {
      const s = String(v == null ? '' : v);
      // Wrap in quotes if value contains comma, quote, or newline
      return (s.includes(',') || s.includes('"') || s.includes('\n'))
        ? '"' + s.replace(/"/g, '""') + '"'
        : s;
    };
    const lines = [headers.map(escCell).join(',')];
    rows.forEach(row => lines.push(headers.map(h => escCell(row[h] == null ? '' : row[h])).join(',')));
    // UTF-8 BOM (\uFEFF) ensures Excel reads Cyrillic/Unicode correctly
    return '\uFEFF' + lines.join('\r\n');
  }

  function downloadCSV(csv, filename) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }

  /* ---- main fetch ---- */
  fetchBtn.onclick = async () => {
    const scope      = left.querySelector('input[name="anl-scope"]:checked').value;
    const level      = left.querySelector('input[name="anl-level"]:checked').value;
    const status     = left.querySelector('input[name="anl-status"]:checked').value;
    const periods    = [...periodsWrap.querySelectorAll('input:checked')].map(cb => cb.value);
    const dateFrom   = dFrom.value || '';
    const dateTo     = dTo.value   || '';
    const breakdowns = [...bdWrap.querySelectorAll('input:checked')].map(cb => cb.value);
    const attrWindow = attrSelect.value;
    const hideZero   = hideZeroCb.checked;

    /* validate */
    const useCustom = !!(dateFrom && dateTo);
    if (!useCustom && !periods.length) {
      log('Select at least one time period or fill a custom date range', 'warning');
      return;
    }
    if (useCustom && dateFrom > dateTo) {
      log('Custom date "from" must be ≤ "to"', 'error');
      return;
    }

    /* persist settings */
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        scope, level, status, periods, dateFrom, dateTo, breakdowns, attrWindow, hideZero,
      }));
    } catch (_) {}

    fetchBtn.disabled = true; fetchBtn.textContent = '⏳ Fetching…';
    logEl.innerHTML = '';
    const allRows = [];
    let kept = 0, dropped = 0;

    try {
      /* accounts */
      let accountIds = [];
      if (scope === 'all') {
        log('Collecting all account IDs from BM…');
        accountIds = await cpGetAllAccountIds(log);
        log(`Found ${accountIds.length} account(s)`, 'success');
      } else {
        const id = await cpGetAccountId();
        if (!id) { log('Cannot detect current account ID', 'error'); return; }
        accountIds = [id];
        log(`Using current account: act_${id}`);
      }

      /* fields */
      const hierarchyFields = {
        account:  [],
        campaign: ['campaign_id','campaign_name'],
        adset:    ['campaign_id','campaign_name','adset_id','adset_name'],
        ad:       ['campaign_id','campaign_name','adset_id','adset_name','ad_id','ad_name'],
      };
      const fields = [
        'account_id','account_name',
        ...(hierarchyFields[level] || []),
        'date_start','date_stop',
        // Spend & volume
        'spend','impressions','reach','frequency','cpm',
        // Clicks — all variants
        'clicks','unique_clicks','ctr','unique_ctr',
        'cpc','cost_per_unique_click',
        'inline_link_clicks','inline_link_click_ctr',
        'unique_link_clicks_ctr',
        'outbound_clicks','website_ctr',
        // Conversions & actions
        'actions','unique_actions','cost_per_action_type',
        // Quality rankings
        'quality_ranking','engagement_rate_ranking','conversion_rate_ranking',
        // ROAS
        'website_purchase_roas',
        // Video funnel
        'video_p25_watched_actions','video_p50_watched_actions',
        'video_p75_watched_actions','video_p100_watched_actions',
        'video_thruplay_watched_actions','video_avg_time_watched_actions',
      ].join(',');

      /* filter info */
      const filter = buildStatusFilter(level, status);
      if (filter) log(`Status filter: ${status} → ${filter[0].field} IN (${filter[0].value.join(', ')})`);
      else if (status !== 'all' && level === 'account') log('Status filter ignored on Account level', 'warning');
      if (attrWindow !== 'default') log(`Attribution window: ${attrWindow}`);

      /* period dimensions */
      const periodDims = useCustom
        ? [{ key: `${dateFrom}_to_${dateTo}`, params: { time_range: JSON.stringify({ since: dateFrom, until: dateTo }) } }]
        : periods.map(p => ({ key: p, params: { date_preset: p } }));

      /* breakdown loop: '' = no-breakdown pass when nothing selected */
      const bdLoop = breakdowns.length ? breakdowns : [''];

      const totalCalls = accountIds.length * periodDims.length * bdLoop.length;
      let callIdx = 0;
      let emptyStreak = 0;
      let hintShown = false;
      log(`Plan: ${accountIds.length} acc × ${periodDims.length} period × ${bdLoop.length} breakdown = ${totalCalls} API call(s)`);

      for (const accId of accountIds) {
        for (const pd of periodDims) {
          for (const bd of bdLoop) {
            callIdx++;
            const params = {
              fields, level,
              limit: 500,
              ...pd.params,
            };
            if (bd) params.breakdowns = bd;
            if (filter) params.filtering = JSON.stringify(filter);
            if (attrWindow !== 'default') params.action_attribution_windows = JSON.stringify([attrWindow]);

            const tag = `[${callIdx}/${totalCalls}] act_${accId} / ${pd.key}${bd ? ' / ' + bd : ''}`;
            try {
              const data = await fetchInsightsPaginated(accId, params, log);
              if (!data.length) {
                log(`${tag} — no data`);
                emptyStreak++;
                if (emptyStreak >= 8 && !hintShown) {
                  hintShown = true;
                  log('⚠ 8+ empty responses in a row. Likely causes: (1) accounts had zero activity in this period, (2) status filter too strict for this level (try "All"), (3) breakdown not supported on Account level.', 'warning');
                }
                continue;
              }
              emptyStreak = 0;
              let rowsAdded = 0;
              data.forEach(d => {
                if (hideZero && (!d.spend || parseFloat(d.spend) === 0)) { dropped++; return; }
                allRows.push(buildRow(pd.key, d, level, bd));
                rowsAdded++; kept++;
              });
              log(`✓ ${tag} — ${data.length} fetched, ${rowsAdded} kept`, 'success');
            } catch(e) {
              log(`✗ ${tag}: ${e.message}`, 'error');
            }
            await sleep(300);
          }
        }
      }

      if (!allRows.length) {
        log(`No data collected — nothing to export (${dropped} zero-spend rows dropped)`, 'warning');
        return;
      }
      log(`Total: ${kept} row(s) kept, ${dropped} dropped (spend=0). Generating CSV…`);
      const csv = generateCSV(allRows);
      const date = new Date().toISOString().slice(0,10);
      const tagParts = [
        scope === 'all' ? 'all' : 'single',
        level,
        useCustom ? `${dateFrom}_${dateTo}` : (periods.length === 1 ? periods[0] : `${periods.length}periods`),
        breakdowns.length ? `bd${breakdowns.length}` : '',
      ].filter(Boolean);
      const fname = `fb_stats_${tagParts.join('_')}_${date}.csv`;
      downloadCSV(csv, fname);
      log(`✅ Downloaded: ${fname}`, 'success');
    } catch(e) {
      log(`Fatal: ${e.message}`, 'error');
    } finally {
      fetchBtn.disabled = false; fetchBtn.textContent = '📊 Fetch & Export CSV';
    }
  };
  } /* end mountAnlExport */

  /* ==================== SUB-TAB ROUTER ==================== */
  function renderAnlContent() {
    anlContent.innerHTML = '';
    if (anlTab === 'spend')  mountAnlSpend(anlContent);
    if (anlTab === 'export') mountAnlExport(anlContent);
  }

  renderAnlTabs();
  renderAnlContent();
}

/* -------------------- UI: INSPECTOR -------------------- */
function mountInspector(container) {

/* =========================================================
   FB Account Inspector v1.0 (2026-03)
   Standalone bookmarklet - shows all info for the current token:
   > User profile
   > Ad Accounts (status, limit, spent, balance)
   > Pages (status, likes, category)
   > Business Managers (verification status)
   Links to navigate to every node.
   ========================================================= */

const HOST_GRAPH = `https://graph.facebook.com/${CONFIG.VERSION}`;

/* TOKEN check moved to BOOT — panel now opens on any FB page */

/* -- API -------------------------------------------------- */
async function apiGet(path, params) {
  params = params || {};
  params.access_token = TOKEN;
  const url = HOST_GRAPH + '/' + path + '?' + new URLSearchParams(params);
  const t0 = performance.now();
  const r = await fetch(url, { credentials: 'include' });
  const j = await r.json();
  REQLOG('GET', path, !j.error, performance.now() - t0, j.error && j.error.message);  // v25.12
  if (j.error) throw new Error('[' + j.error.code + '] ' + j.error.message);
  return j;
}

async function fetchAll(path, params) {
  params = params || {};
  const p = Object.assign({}, params, { limit: 200, access_token: TOKEN });
  let url = HOST_GRAPH + '/' + path + '?' + new URLSearchParams(p);
  let data = [];
  while (url) {
    const r = await fetch(url, { credentials: 'include' });
    const j = await r.json();
    if (j.error) throw new Error('[' + j.error.code + '] ' + j.error.message);
    data = data.concat(j.data || []);
    url = (j.paging && j.paging.next) || null;
  }
  return data;
}

/* -- STATUS MAPS ------------------------------------------ */
const ACC_STATUS = {
  1:'ACTIVE', 2:'DISABLED', 3:'UNSETTLED', 7:'PENDING_RISK_REVIEW',
  8:'PENDING_SETTLEMENT', 9:'IN_GRACE_PERIOD', 100:'PENDING_CLOSURE',
  101:'CLOSED', 201:'ANY_ACTIVE', 202:'ANY_CLOSED'
};

function statusBadge(code) {
  const label = ACC_STATUS[code] || ('Status ' + code);
  const color = code === 1 ? 'var(--good)' : (code === 2 || code === 101) ? 'var(--crit)' : 'var(--warn)';
  const bg    = code === 1 ? 'var(--good-bg)' : (code === 2 || code === 101) ? 'var(--crit-bg)' : 'var(--warn-bg)';
  return '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:' + bg + ';color:' + color + '">' + label + '</span>';
}

function accStatusDot(code) {
  const color = code === 1 ? 'var(--good)' : (code === 2 || code === 101) ? 'var(--crit)' : code ? 'var(--warn)' : 'var(--text-faint)';
  const title = ACC_STATUS[code] || (code ? 'Status ' + code : '');
  return '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:' + color + ';flex-shrink:0;vertical-align:middle;margin-right:2px" title="' + title + '"></span>';
}

function verBadge(v) {
  const ok    = v === 'verified';
  const color = ok ? 'var(--good)' : 'var(--text-faint)';
  const bg    = ok ? 'var(--good-bg)' : 'rgba(148,163,184,.08)';
  return '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:' + bg + ';color:' + color + '">' + (v || 'n/a') + '</span>';
}

function cents(val, currency) {
  if (val === undefined || val === null || val === '') return '-';
  const n = parseFloat(val) / 100;
  if (isNaN(n)) return '-';
  try {
    return n.toLocaleString('en-US', { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 0 });
  } catch(e) { return '$' + Math.round(n).toLocaleString(); }
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, function(m) {
    return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'": '&#39;' }[m];
  });
}

function tzOffset(tzName) {
  if (!tzName) return '-';
  try {
    const now = new Date();
    const utc = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const loc = new Date(now.toLocaleString('en-US', { timeZone: tzName }));
    const off = (loc - utc) / 3600000;
    const h   = Math.floor(Math.abs(off));
    const m   = Math.round((Math.abs(off) - h) * 60);
    const s   = off >= 0 ? '+' : '-';
    return s + h + (m ? ':' + String(m).padStart(2,'0') : '');
  } catch(e) { return '?'; }
}

function miniBar(spentN, capN, cur, label) {
  var spentFmt = spentN.toLocaleString('en-US', { style:'currency', currency:cur, maximumFractionDigits:0 });
  if (!capN) return '<div style="margin-bottom:6px">'
    + '<div style="font-size:10px;color:var(--text-faint);margin-bottom:2px">' + label + '</div>'
    + '<span style="color:var(--good);font-weight:600;font-size:12px">' + spentFmt + '</span>'
    + '<span style="color:var(--text-faint);font-size:10px"> / no limit</span>'
    + '</div>';
  var pct      = Math.min(100, Math.round(spentN / capN * 100));
  var capFmt   = capN.toLocaleString('en-US', { style:'currency', currency:cur, maximumFractionDigits:0 });
  var rem      = Math.max(0, capN - spentN);
  var remFmt   = rem.toLocaleString('en-US', { style:'currency', currency:cur, maximumFractionDigits:0 });
  var barColor = pct >= 90 ? 'var(--crit)' : pct >= 70 ? 'var(--warn)' : 'var(--good)';
  return '<div style="margin-bottom:8px">'
    + '<div style="font-size:10px;color:var(--text-faint);margin-bottom:3px;font-weight:600;">' + label + '</div>'
    + '<div style="white-space:nowrap;margin-bottom:3px">'
    + '<span style="color:var(--good);font-weight:700;font-size:13px">' + spentFmt + '</span>'
    + '<span style="color:var(--text-faint);font-size:11px"> / ' + capFmt + '</span>'
    + '</div>'
    + '<div style="background:var(--surface);border-radius:3px;height:5px;width:140px;margin-bottom:2px">'
    + '<div style="height:5px;border-radius:3px;background:' + barColor + ';width:' + pct + '%"></div>'
    + '</div>'
    + '<div style="font-size:10px;color:' + barColor + '">' + pct + '% used &middot; left: ' + remFmt + '</div>'
    + '</div>';
}

/* -- CSS -------------------------------------------------- */

  const _inspSt = document.getElementById('fbi-style');
  if (_inspSt) _inspSt.remove();
  const _st = document.createElement('style');
  _st.id = 'fbi-style';
  // v24.3 de-navy: this whole tab was a navy island (#1f2937/#374151) inside the teal HUD frame. Retuned surfaces to the
  // teal palette — tiles/cards #082530/#06222d, borders teal #103a47, search/headers #082530. Semantic value colors
  // (green balance, red disabled, amber appeal, blue accent) kept. Skin only — no data/logic touched.
  // v25.1: тема TradingView. Inspector жил отдельным островом с собственными hex —
  // теперь берёт те же токены (наследует их от #ar-modal, но объявляет и сам:
  // #fbi-style инжектится отдельным <style> и может пережить пересборку панели).
  // Цвета менять в theme.ts -> emit -> перенести TV_TOKENS_BODY в ОБА блока.
  _st.textContent = [
    '#ar-insp{--bg:#131722;--surface:#1E222D;--surface-2:#2A2E39;--border:#2A2E39;--text:#D1D4DC;--text-dim:#B2B5BE;--text-faint:#787B86;--accent:#2962FF;--accent-dim:#1E53E5;--accent-bg:rgba(41,98,255,.15);--good:#26A69A;--warn:#FF9800;--crit:#EF5350;--warn-bg:rgba(255,152,0,.14);--font-ui:"Trebuchet MS",-apple-system,"Segoe UI",Roboto,sans-serif;--font-mono:ui-monospace,"SF Mono","JetBrains Mono",Menlo,monospace;--r:4px;--r-sm:3px}',
    '#ar-insp *{box-sizing:border-box;margin:0;padding:0;font-family:inherit}',
    '#ar-insp{color:var(--text);font-family:var(--font-ui);font-size:12px;padding:4px 0}',
    '#ar-insp .fbi-tabs{display:flex;gap:2px;padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid var(--border);flex-shrink:0;flex-wrap:wrap}',
    '#ar-insp .fbi-tab{padding:6px 14px;border:none;border-radius:var(--r-sm) var(--r-sm) 0 0;background:transparent;color:var(--text-faint);font-size:12px;font-weight:600;cursor:pointer;transition:all .15s;border-bottom:2px solid transparent}',
    /* Активная вкладка — подложка акцента + синяя линия снизу. Единственный синий здесь. */
    '#ar-insp .fbi-tab.active{color:var(--text);border-bottom-color:var(--accent);background:var(--accent-bg)}',
    '#ar-insp .fbi-tab:hover:not(.active){color:var(--text-dim);background:var(--surface)}',
    '#ar-insp .fbi-body{padding:4px 2px}',
    '#ar-insp .fbi-stats{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px}',
    /* Плитка-показатель: плоская, 4px. Число крупнее подписи — этим и выделяется. */
    '#ar-insp .fbi-stat{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:12px 18px;min-width:130px}',
    '#ar-insp .fbi-stat-v{font-size:24px;font-weight:600;color:var(--text);line-height:1;font-variant-numeric:tabular-nums}',
    '#ar-insp .fbi-stat-l{font-size:11px;color:var(--text-faint);margin-top:5px}',
    '#ar-insp .fbi-warn-box{background:var(--warn-bg);border:1px solid var(--warn);border-radius:var(--r-sm);padding:9px 13px;font-size:12px;color:var(--text);margin-bottom:10px}',
    '#ar-insp .fbi-info-box{background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:13px 16px;margin-bottom:14px;display:flex;align-items:center;gap:14px}',
    '#ar-insp .fbi-avatar{width:40px;height:40px;border-radius:50%;background:var(--bg);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}',
    '#ar-insp .fbi-table-wrap{overflow-x:auto}',
    /* Стол: компактная строка, шапка без капслока, подсветка строки целиком. */
    '#ar-insp .fbi-table{width:100%;border-collapse:collapse;font-size:12px}',
    '#ar-insp .fbi-table th{text-align:left;padding:5px 12px;background:var(--bg);color:var(--text-faint);font-weight:400;font-size:11px;border-bottom:1px solid var(--border);position:sticky;top:0;z-index:1;white-space:nowrap}',
    '#ar-insp .fbi-table td{height:28px;padding:0 12px;border-bottom:1px solid var(--border);color:var(--text);vertical-align:middle}',
    '#ar-insp .fbi-table tr:hover td{background:var(--surface-2)}',
    '#ar-insp .fbi-name{font-weight:500}',
    '#ar-insp .fbi-sub{font-size:11px;color:var(--text-faint);margin-top:2px}',
    '#ar-insp .fbi-link{color:var(--text-dim);text-decoration:none;font-size:11px;font-weight:600;padding:2px 8px;border:1px solid var(--border);border-radius:var(--r-sm);transition:all .12s;white-space:nowrap}',
    '#ar-insp .fbi-link:hover{color:var(--text);border-color:var(--accent)}',
    '#ar-insp .fbi-links{display:flex;gap:5px;flex-wrap:wrap}',
    '#ar-insp .fbi-empty{color:var(--text-faint);font-size:12px;padding:24px;text-align:center}',
    '#ar-insp .fbi-search{width:100%;background:var(--bg);border:1px solid var(--border);border-radius:var(--r-sm);padding:5px 9px;color:var(--text);font-size:12px;margin-bottom:10px;outline:none}',
    '#ar-insp .fbi-search:focus{border-color:var(--accent)}',
    '#ar-insp #fbi-loader{position:absolute;inset:0;background:rgba(19,23,34,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:10;border-radius:var(--r)}',
    '#ar-insp .fbi-spinner{width:28px;height:28px;border:2px solid var(--border);border-top-color:var(--accent);border-radius:50%;animation:fbi-spin .8s linear infinite}',
    '@keyframes fbi-spin{to{transform:rotate(360deg)}}',
    '#ar-insp #fbi-loader p{color:var(--text-faint);font-size:12px}'
  ].join(' ');
  document.head.appendChild(_st);


/* -- MODAL SHELL ------------------------------------------ */

  /* ---- Inspector shell inside container ---- */
  const localWrap = container;

  const tabsDiv = document.createElement('div');
  tabsDiv.className = 'fbi-tabs';
  [
    { t:'overview', label:'Overview'                      },
    { t:'adaccs',   label:'Ad Accounts', cnt:'fbi-n-aa'   },
    { t:'pages',    label:'Pages',       cnt:'fbi-n-pg'   },
    { t:'bm',       label:'Business Mgrs',cnt:'fbi-n-bm'  },
    { t:'pixels',   label:'🔵 Pixels',   cnt:'fbi-n-px'   }
  ].forEach(function(tab, i) {
    const btn = document.createElement('button');
    btn.className = 'fbi-tab' + (i === 0 ? ' active' : '');
    btn.dataset.t = tab.t;
    btn.textContent = tab.label;
    if (tab.cnt) {
      const sp = document.createElement('span');
      sp.id = tab.cnt;
      sp.style.cssText = 'font-size:11px;opacity:.6;margin-left:4px';
      btn.appendChild(sp);
    }
    tabsDiv.appendChild(btn);
  });
  localWrap.appendChild(tabsDiv);

  const bodyDiv = document.createElement('div');
  bodyDiv.className = 'fbi-body';
  bodyDiv.style.position = 'relative';

  const loaderDiv = document.createElement('div');
  loaderDiv.id = 'fbi-loader';
  loaderDiv.innerHTML = '<div class="fbi-spinner"></div><p id="fbi-loader-msg">Loading...</p>';
  bodyDiv.appendChild(loaderDiv);

  ['overview','adaccs','pages','bm','pixels'].forEach(function(t, i) {
    const d = document.createElement('div');
    d.id = 'fbi-tab-' + t;
    if (i > 0) d.style.display = 'none';
    bodyDiv.appendChild(d);
  });
  localWrap.appendChild(bodyDiv);

  function setTab(t) {
    localWrap.querySelectorAll('.fbi-tab').forEach(function(b) {
      b.classList.toggle('active', b.dataset.t === t);
    });
    bodyDiv.querySelectorAll('div[id^="fbi-tab"]').forEach(function(d) {
      d.style.display = (d.id === 'fbi-tab-' + t) ? '' : 'none';
    });
  }
  localWrap.querySelectorAll('.fbi-tab').forEach(function(b) {
    b.onclick = function() { setTab(b.dataset.t); };
  });

  function setLoaderMsg(msg) {
    const el = document.getElementById('fbi-loader-msg');
    if (el) el.textContent = msg;
  }
  function hideLoader() {
    const l = document.getElementById('fbi-loader');
    if (l) l.style.display = 'none';
  }
  function setCnt(id, n) {
    const el = document.getElementById(id);
    if (el) el.textContent = '(' + n + ')';
  }


/* -- CONTROLS --------------------------------------------- */
/* controls defined in shell above */

/* -- CURRENT ACCOUNT ID ----------------------------------- */
function getCurrentActId() {
  try {
    var n = require('BusinessUnifiedNavigationContext');
    var id = n && (n.adAccountID || (n.getState && n.getState().adAccountID));
    if (id) return String(id).replace('act_','');
  } catch(e) {}
  var m = window.location.href.match(/[?&]act=(\d+)/);
  if (m) return m[1];
  var m2 = window.location.href.match(/\/act_(\d+)/);
  if (m2) return m2[1];
  return null;
}

/* -- DATA -------------------------------------------------- */
(async function() {
  try {
    setLoaderMsg('Loading profile...');
    const me = await apiGet('me', { fields: 'id,name,email,picture.width(80).height(80)' });

    setLoaderMsg('Loading ad accounts...');
    const adAccounts = await fetchAll('me/adaccounts', {
      fields: 'id,name,account_status,balance,amount_spent,spend_cap,currency,timezone_name,disable_reason'
    });

    /* current account lookup */
    const curActId = getCurrentActId();
    let curAcc = null;
    if (curActId) {
      curAcc = adAccounts.find(function(a){ return a.id.replace('act_','') === curActId; }) || null;
      if (!curAcc) {
        try {
          curAcc = await apiGet('act_' + curActId, {
            fields: 'id,name,account_status,balance,amount_spent,spend_cap,currency,timezone_name,disable_reason'
          });
        } catch(e) { curAcc = null; }
      }
    }

    setLoaderMsg('Loading pages...');
    const pages = await fetchAll('me/accounts', {
      fields: 'id,name,fan_count,is_published,link,category,tasks,page_token,verification_status'
    });

    setLoaderMsg('Loading Business Managers...');
    const businesses = await fetchAll('me/businesses', {
      fields: 'id,name,verification_status,business_status,created_time,owned_ad_accounts.limit(1){id},client_ad_accounts.limit(1){id},owned_pages.limit(1){id}'
    });

    /* ---- PIXELS: collect from all BMs + ad accounts ---- */
    setLoaderMsg('Loading pixels (BM owned + client)...');
    const pixelMap = new Map(); /* pixel_id → enriched pixel object */
    const PX_FIELDS = 'id,name,owner_business,is_created_by_business,last_fired_time,match_rate_approx,is_unavailable,creation_time';

    /* BM owned + client pixels */
    const bmPixelJobs = businesses.flatMap(function(bm) {
      return [
        fetchAll(bm.id + '/owned_pixels', { fields: PX_FIELDS }).then(function(list) {
          list.forEach(function(px) {
            if (!pixelMap.has(px.id)) {
              px._source = 'owned'; px._bm_name = bm.name; px._bm_id = bm.id;
              pixelMap.set(px.id, px);
            }
          });
        }).catch(function() {}),
        fetchAll(bm.id + '/client_pixels', { fields: PX_FIELDS }).then(function(list) {
          list.forEach(function(px) {
            if (!pixelMap.has(px.id)) {
              px._source = 'client'; px._bm_name = bm.name; px._bm_id = bm.id;
              pixelMap.set(px.id, px);
            }
          });
        }).catch(function() {})
      ];
    });
    await Promise.all(bmPixelJobs);

    /* Non-BM pixels: scan all ad accounts */
    setLoaderMsg('Loading pixels (ad accounts without BM)...');
    const accPixelJobs = adAccounts.map(function(acc) {
      return fetchAll(acc.id + '/adspixels', { fields: PX_FIELDS }).then(function(list) {
        list.forEach(function(px) {
          if (!pixelMap.has(px.id)) {
            px._source = 'account'; px._acc_name = acc.name; px._acc_id = acc.id;
            pixelMap.set(px.id, px);
          }
        });
      }).catch(function() {});
    });
    await Promise.all(accPixelJobs);

    const pixels = Array.from(pixelMap.values())
      .sort(function(a, b) { return (a.name || '').localeCompare(b.name || ''); });

    hideLoader();
    setCnt('fbi-n-aa', adAccounts.length);
    setCnt('fbi-n-pg', pages.length);
    setCnt('fbi-n-bm', businesses.length);
    setCnt('fbi-n-px', pixels.length);

    /* ---- OVERVIEW ---------------------------------------- */
    const active      = adAccounts.filter(function(a){ return a.account_status === 1; });
    const disabled    = adAccounts.filter(function(a){ return a.account_status === 2 || a.account_status === 101; });
    const appeal      = adAccounts.filter(function(a){ return [3,7,8,9].indexOf(a.account_status) > -1; });
    // v25.20: sums per currency — USD and EUR cabs used to be added together under "$".
    const fmtCur = function(n, cur){
      try { return n.toLocaleString('en-US',{style:'currency',currency:cur,maximumFractionDigits:0}); }
      catch(e) { return Math.round(n).toLocaleString() + ' ' + cur; }
    };
    const byCur = {};
    adAccounts.forEach(function(a){
      const c = a.currency || 'USD';
      const t = byCur[c] || (byCur[c] = { spent:0, bal:0, cap:0 });
      t.spent += parseFloat(a.amount_spent||0)/100;
      t.bal   += parseFloat(a.balance||0)/100;
      t.cap   += parseFloat(a.spend_cap||0)/100;
    });
    const curList   = Object.keys(byCur).sort(function(x,y){ return byCur[y].spent - byCur[x].spent; });
    const sumByCur  = function(key){ return curList.length ? curList.map(function(c){ return fmtCur(byCur[c][key], c); }).join('<br>') : fmtCur(0, 'USD'); };
    const capCurs   = curList.filter(function(c){ return byCur[c].cap > 0; });
    const totalCap  = capCurs.length;
    // Cap used (avg) = mean of each capped cab's own spent/cap — a ratio, so currencies don't mix.
    const cappedAccs = adAccounts.filter(function(a){ return parseFloat(a.spend_cap||0) > 0; });
    const capPct    = cappedAccs.length ? Math.round(cappedAccs.reduce(function(s,a){ return s + Math.min(1, parseFloat(a.amount_spent||0) / parseFloat(a.spend_cap)); }, 0) / cappedAccs.length * 100) : 0;
    const curPct    = function(c){ return byCur[c].cap > 0 ? Math.min(100, Math.round(byCur[c].spent / byCur[c].cap * 100)) : 0; };
    const multiCur  = curList.length > 1;

    const ovDiv  = document.getElementById('fbi-tab-overview');
    const picUrl = me.picture && me.picture.data && me.picture.data.url;

    /* current account card */
    var curHtml = '';
    if (curAcc) {
      var cCur     = curAcc.currency || 'USD';
      var cActId   = (curAcc.id || '').replace('act_','');
      var cSpentN  = parseFloat(curAcc.amount_spent || 0) / 100;
      var cCapN    = parseFloat(curAcc.spend_cap    || 0) / 100;
      var cDayCapN = 0; /* daily_spend_limit not available in API v23 */
      var cBalN    = parseFloat(curAcc.balance      || 0) / 100;
      var cTz      = tzOffset(curAcc.timezone_name);
      var cTzFull  = (curAcc.timezone_name || '').replace(/_/g,' ');
      var cPct     = cCapN > 0 ? Math.min(100, Math.round(cSpentN / cCapN * 100)) : 0;
      var cBarC    = cPct >= 90 ? 'var(--crit)' : cPct >= 70 ? 'var(--warn)' : 'var(--accent)';
      var cAdsUrl  = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=' + cActId;
      var cBillUrl = 'https://business.facebook.com/billing_hub/accounts/details/?asset_id=' + cActId + '&payment_account_id=' + cActId + '&placement=ads_manager';
      var cQualUrl = 'https://www.facebook.com/accountquality?act=' + cActId;
      var cSpentFmt = cSpentN.toLocaleString('en-US',{style:'currency',currency:cCur,maximumFractionDigits:0});
      var cCapFmt   = cCapN   > 0 ? cCapN.toLocaleString('en-US',{style:'currency',currency:cCur,maximumFractionDigits:0}) : 'no limit';
      var cBalFmt   = cBalN.toLocaleString('en-US',{style:'currency',currency:cCur,maximumFractionDigits:2});
      var cDayFmt   = cDayCapN > 0 ? cDayCapN.toLocaleString('en-US',{style:'currency',currency:cCur,maximumFractionDigits:0}) : null;
      curHtml = '<div style="background:linear-gradient(135deg,var(--surface) 0%,var(--surface) 100%);border:1px solid var(--accent-dim);border-radius:12px;padding:16px 20px;margin-bottom:18px">'
        + '<div style="font-size:11px;font-weight:700;color:var(--accent);margin-bottom:10px">Current Account</div>'
        + '<div style="display:flex;align-items:flex-start;gap:20px;flex-wrap:wrap">'
        /* left: name + status + tz */
        + '<div style="flex:1;min-width:220px">'
        + '<div style="font-size:15px;font-weight:700;color:#fff;margin-bottom:4px">' + esc(curAcc.name || 'act_' + cActId) + '</div>'
        + '<div style="font-size:11px;color:var(--text-faint);margin-bottom:8px">' + (curAcc.id || 'act_' + cActId) + ' &middot; ' + cCur + '</div>'
        + statusBadge(curAcc.account_status)
        + '<div style="margin-top:8px;font-size:13px;color:var(--text)"><span style="font-size:18px;font-weight:700">' + cTz + '</span> <span style="color:var(--text-faint);font-size:11px">' + esc(cTzFull) + '</span></div>'
        + '</div>'
        /* middle: spend bars */
        + '<div style="flex:1;min-width:200px">'
        + '<div style="font-size:10px;color:var(--text-faint);font-weight:700;margin-bottom:4px">Account Limit</div>'
        + '<div style="margin-bottom:4px"><span style="font-size:16px;font-weight:700;color:var(--good)">' + cSpentFmt + '</span><span style="color:var(--text-faint);font-size:12px"> / ' + cCapFmt + '</span></div>'
        + (cCapN > 0 ? '<div style="background:var(--surface);border-radius:4px;height:6px;margin-bottom:3px"><div style="height:6px;border-radius:4px;background:' + cBarC + ';width:' + cPct + '%"></div></div>'
          + '<div style="font-size:11px;color:' + cBarC + '">' + cPct + '% used</div>' : '')
        + (cDayFmt ? '<div style="margin-top:10px"><div style="font-size:10px;color:var(--text-faint);font-weight:700;margin-bottom:3px">Daily Limit</div>'
          + '<div style="font-size:14px;font-weight:700;color:var(--warn)">' + cDayFmt + '</div></div>' : '')
        + '</div>'
        /* right: balance + links */
        + '<div style="min-width:140px">'
        + '<div style="font-size:10px;color:var(--text-faint);font-weight:700;margin-bottom:4px">Balance</div>'
        + '<div style="font-size:18px;font-weight:700;color:var(--accent);margin-bottom:12px">' + cBalFmt + '</div>'
        + '<div class="fbi-links">'
        + '<a class="fbi-link" href="' + cAdsUrl  + '" target="_blank">Ads</a>'
        + '<a class="fbi-link" href="' + cBillUrl + '" target="_blank">Billing</a>'
        + ([2,3,7,8,9,101].indexOf(curAcc.account_status) > -1 ? '<a class="fbi-link" href="' + cQualUrl + '" target="_blank" style="color:var(--warn);border-color:var(--warn)">Quality</a>' : '')
        + '</div>'
        + '</div>'
        + '</div>'
        + '</div>';
    } else if (curActId) {
      curHtml = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px 16px;margin-bottom:16px;font-size:12px;color:var(--text-faint)">Current account: act_' + curActId + ' (not in accessible accounts list)</div>';
    }

    let html = curHtml + '<div class="fbi-info-box">'
      + '<div class="fbi-avatar">' + (picUrl ? '<img src="' + picUrl + '" width="42" height="42" style="border-radius:50%">' : '') + '</div>'
      + '<div><div style="font-size:16px;font-weight:700;color:#fff">' + esc(me.name) + '</div>'
      + '<div style="font-size:12px;color:var(--text-faint);margin-top:3px">ID: ' + me.id + (me.email ? ' - ' + esc(me.email) : '') + '</div></div></div>';

    if (disabled.length > 0) html += '<div class="fbi-warn-box">[!] ' + disabled.length + ' ad account(s) DISABLED</div>';
    if (appeal.length > 0)   html += '<div class="fbi-warn-box">[~] ' + appeal.length + ' account(s) pending review / appeal</div>';

    html += '<div class="fbi-stats">'
      + '<div class="fbi-stat"><div class="fbi-stat-v">' + adAccounts.length + '</div><div class="fbi-stat-l">Total Ad Accounts</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v" style="color:var(--good)">' + active.length   + '</div><div class="fbi-stat-l">Active</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v" style="color:var(--crit)">' + disabled.length + '</div><div class="fbi-stat-l">Disabled</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v" style="color:var(--warn)">' + appeal.length   + '</div><div class="fbi-stat-l">In Appeal</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v">' + pages.length      + '</div><div class="fbi-stat-l">Pages</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v">' + businesses.length + '</div><div class="fbi-stat-l">Business Mgrs</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v" style="color:var(--accent)' + (multiCur ? ';font-size:15px;line-height:1.35' : '') + '">' + sumByCur('spent') + '</div><div class="fbi-stat-l">Total Spend (all)' + (multiCur ? ' · by currency' : '') + '</div></div>'
      + '<div class="fbi-stat"><div class="fbi-stat-v" style="color:var(--good)' + (multiCur ? ';font-size:15px;line-height:1.35' : '') + '">' + sumByCur('bal') + '</div><div class="fbi-stat-l">Total Balance' + (multiCur ? ' · by currency' : '') + '</div></div>'
      + (totalCap > 0 ? '<div class="fbi-stat"><div class="fbi-stat-v" style="color:' + (capPct >= 90 ? 'var(--crit)' : capPct >= 70 ? 'var(--warn)' : 'var(--text)') + '">' + capPct + '%</div><div class="fbi-stat-l">Cap used (avg)</div></div>' : '')
      + '</div>'
      + capCurs.map(function(c){
          const p = curPct(c);
          return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 16px;margin-bottom:' + (c === capCurs[capCurs.length-1] ? 16 : 8) + 'px">'
            + '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-faint);margin-bottom:6px"><span>Total spend vs cap' + (multiCur ? ' · ' + c : '') + '</span><span>' + fmtCur(byCur[c].spent, c) + ' / ' + fmtCur(byCur[c].cap, c) + '</span></div>'
            + '<div style="background:var(--surface);border-radius:4px;height:6px"><div style="height:6px;border-radius:4px;background:' + (p >= 90 ? 'var(--crit)' : p >= 70 ? 'var(--warn)' : 'var(--accent)') + ';width:' + p + '%"></div></div>'
            + '</div>';
        }).join('');

    if (disabled.length > 0) {
      html += '<div style="margin-top:4px"><div style="font-size:11px;font-weight:700;color:var(--text-faint);margin-bottom:8px">Disabled Accounts</div>';
      disabled.forEach(function(a) {
        const actId = a.id.replace('act_','');
        html += '<div style="display:flex;align-items:center;gap:10px;padding:7px 10px;background:var(--bg);border:1px solid var(--border);border-radius:7px;margin-bottom:5px;font-size:12px">'
          + '<span style="color:var(--crit)">[X]</span>'
          + '<span style="flex:1;font-weight:500">' + esc(a.name) + '</span>'
          + '<span style="color:var(--text-faint);font-size:11px">' + a.id + '</span>'
          + '<a class="fbi-link" href="https://www.facebook.com/accountquality?act=' + actId + '" target="_blank" style="color:var(--warn);border-color:var(--warn)">Appeal</a>'
          + '</div>';
      });
      html += '</div>';
    }
    ovDiv.innerHTML = html;

    /* ---- AD ACCOUNTS ------------------------------------- */
    const aaDiv = document.getElementById('fbi-tab-adaccs');

    function renderAA(list) {
      if (!list.length) return '<div class="fbi-empty">No ad accounts found</div>';
      let rows = '';
      list.forEach(function(a) {
        const cur     = a.currency || 'USD';
        const actId   = a.id.replace('act_','');
        const adsUrl  = 'https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=' + actId;
        const billUrl = 'https://business.facebook.com/billing_hub/accounts/details/?asset_id=' + actId + '&payment_account_id=' + actId + '&placement=ads_manager';
        const qualUrl = 'https://www.facebook.com/accountquality?act=' + actId;
        const needQ   = [2,3,7,8,9,101].indexOf(a.account_status) > -1;
        const tz      = tzOffset(a.timezone_name);
        const tzFull  = (a.timezone_name || '').replace(/_/g,' ');
        const balN    = parseFloat(a.balance || 0) / 100;
        const balFmt  = balN > 0
          ? '<span style="color:var(--accent);font-weight:600">' + balN.toLocaleString('en-US',{style:'currency',currency:cur,maximumFractionDigits:0}) + '</span>'
          : '<span style="color:var(--text-faint)">-</span>';
        const disReason   = a.disable_reason ? '<div style="font-size:10px;color:var(--crit);margin-top:2px">' + esc(a.disable_reason) + '</div>' : '';
        const spentN      = parseFloat(a.amount_spent || 0) / 100;
        const capN        = parseFloat(a.spend_cap || 0) / 100;
        const spendCell   = miniBar(spentN, capN, cur, 'Account Limit');
        rows += '<tr>'
          + '<td><div class="fbi-name">' + esc(a.name) + '</div><div class="fbi-sub">' + a.id + ' &middot; ' + cur + '</div>' + disReason + '</td>'
          + '<td>' + statusBadge(a.account_status) + '</td>'
          + '<td>' + spendCell + '</td>'
          + '<td>' + balFmt + '</td>'
          + '<td><span style="font-size:15px;font-weight:700;color:var(--text)" title="' + esc(tzFull) + '">' + tz + '</span><div style="font-size:10px;color:var(--text-faint);margin-top:2px">' + esc(tzFull) + '</div></td>'
          + '<td><div class="fbi-links">'
          + '<a class="fbi-link" href="' + adsUrl  + '" target="_blank">Ads</a>'
          + '<a class="fbi-link" href="' + billUrl + '" target="_blank">Billing</a>'
          + (needQ ? '<a class="fbi-link" href="' + qualUrl + '" target="_blank" style="color:var(--warn);border-color:var(--warn)">Quality</a>' : '')
          + '</div></td>'
          + '</tr>';
      });
      return '<div class="fbi-table-wrap"><table class="fbi-table">'
        + '<thead><tr><th>Account</th><th>Status</th><th>Spent / Limit</th><th>Balance</th><th>UTC</th><th>Links</th></tr></thead>'
        + '<tbody>' + rows + '</tbody></table></div>';
    }

    const aaSearch = document.createElement('input');
    aaSearch.className = 'fbi-search';
    aaSearch.placeholder = 'Search by name or ID...';
    const aaTable = document.createElement('div');
    aaTable.innerHTML = renderAA(adAccounts);
    aaSearch.oninput = function() {
      const q = this.value.toLowerCase();
      aaTable.innerHTML = renderAA(q ? adAccounts.filter(function(a) {
        return a.name.toLowerCase().indexOf(q) > -1 || a.id.indexOf(q) > -1;
      }) : adAccounts);
    };
    aaDiv.appendChild(aaSearch);
    aaDiv.appendChild(aaTable);

    /* ---- PAGES ------------------------------------------- */
    const pgDiv = document.getElementById('fbi-tab-pages');

    function renderPages(list) {
      if (!list.length) return '<div class="fbi-empty">No pages found</div>';
      let rows = '';
      list.forEach(function(p) {
        const pageUrl  = p.link || 'https://www.facebook.com/' + p.id;
        const adsUrl   = 'https://adsmanager.facebook.com/?page_id=' + p.id;
        const role     = (p.tasks || []).join(', ') || '-';
        const pubBadge = p.is_published
          ? '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--good-bg);color:var(--good)">PUBLISHED</span>'
          : '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--crit-bg);color:var(--crit)">UNPUBLISHED</span>';
        const verRaw  = (p.verification_status || '').toUpperCase();
        const verBadgePg = verRaw === 'BLUE_VERIFIED' || verRaw === 'VERIFIED'
          ? '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--accent-bg);color:var(--accent);margin-top:4px">VERIFIED</span>'
          : verRaw && verRaw !== 'NOT_VERIFIED'
            ? '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:rgba(148,163,184,.1);color:var(--text-faint);margin-top:4px">' + verRaw + '</span>'
            : '';
        rows += '<tr>'
          + '<td><div class="fbi-name">' + esc(p.name) + '</div><div class="fbi-sub">ID: ' + p.id + '</div></td>'
          + '<td>' + pubBadge + (verBadgePg ? '<br>' + verBadgePg : '') + '</td>'
          + '<td style="font-size:12px">' + (p.fan_count||0).toLocaleString() + '</td>'
          + '<td style="color:var(--text-faint);font-size:11px">' + esc(p.category||'-') + '</td>'
          + '<td style="color:var(--text-faint);font-size:11px">' + esc(role) + '</td>'
          + '<td><div class="fbi-links">'
          + '<a class="fbi-link" href="' + pageUrl + '" target="_blank">Page</a>'
          + '<a class="fbi-link" href="' + adsUrl  + '" target="_blank">Ads</a>'
          + '<a class="fbi-link" href="https://www.facebook.com/' + p.id + '/settings" target="_blank">Settings</a>'
          + '</div></td>'
          + '</tr>';
      });
      return '<div class="fbi-table-wrap"><table class="fbi-table">'
        + '<thead><tr><th>Page</th><th>Status</th><th>Likes</th><th>Category</th><th>Role</th><th>Links</th></tr></thead>'
        + '<tbody>' + rows + '</tbody></table></div>';
    }

    const pgSearch = document.createElement('input');
    pgSearch.className = 'fbi-search';
    pgSearch.placeholder = 'Search pages...';
    const pgTable = document.createElement('div');
    pgTable.innerHTML = renderPages(pages);
    pgSearch.oninput = function() {
      const q = this.value.toLowerCase();
      pgTable.innerHTML = renderPages(q ? pages.filter(function(p) {
        return p.name.toLowerCase().indexOf(q) > -1 || p.id.indexOf(q) > -1;
      }) : pages);
    };
    pgDiv.appendChild(pgSearch);
    pgDiv.appendChild(pgTable);

    /* ---- BUSINESS MANAGERS ------------------------------- */
    const bmDiv = document.getElementById('fbi-tab-bm');
    if (!businesses.length) {
      bmDiv.innerHTML = '<div class="fbi-empty">No Business Managers found</div>';
    } else {
      let rows = '';
      businesses.forEach(function(b) {
        const bmUrl  = 'https://business.facebook.com/home/accounts?business_id=' + b.id;
        const adsUrl = 'https://business.facebook.com/adsmanager/manage/campaigns?business_id=' + b.id;
        const setUrl = 'https://business.facebook.com/settings/ad-accounts?business_id=' + b.id;
        const created   = b.created_time ? new Date(b.created_time).toLocaleDateString('en-US') : '-';
        const bsRaw     = (b.business_status || '').toUpperCase();
        const bsOk      = !bsRaw || bsRaw === 'ACTIVE';
        const bsBadge   = '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:' + (bsOk ? 'var(--good-bg)' : 'var(--crit-bg)') + ';color:' + (bsOk ? 'var(--good)' : 'var(--crit)') + '">' + (bsRaw || 'ACTIVE') + '</span>';
        const ownedAcc  = b.owned_ad_accounts  && b.owned_ad_accounts.data  ? b.owned_ad_accounts.data.length  : '?';
        const clientAcc = b.client_ad_accounts && b.client_ad_accounts.data ? b.client_ad_accounts.data.length : '?';
        const ownedPg   = b.owned_pages && b.owned_pages.data ? b.owned_pages.data.length : '?';
        rows += '<tr>'
          + '<td><div class="fbi-name">' + esc(b.name) + '</div><div class="fbi-sub">ID: ' + b.id + '</div></td>'
          + '<td>' + bsBadge + '</td>'
          + '<td>' + verBadge(b.verification_status) + '</td>'
          + '<td style="font-size:12px;line-height:1.8">'
          + 'Own accs: <strong>' + ownedAcc + '</strong><br>'
          + 'Client accs: <strong>' + clientAcc + '</strong><br>'
          + 'Pages: <strong>' + ownedPg + '</strong>'
          + '</td>'
          + '<td style="color:var(--text-faint);font-size:12px">' + created + '</td>'
          + '<td><div class="fbi-links">'
          + '<a class="fbi-link" href="' + bmUrl  + '" target="_blank">BM</a>'
          + '<a class="fbi-link" href="' + adsUrl + '" target="_blank">Ads</a>'
          + '<a class="fbi-link" href="' + setUrl + '" target="_blank">Settings</a>'
          + '</div></td>'
          + '</tr>';
      });
      bmDiv.innerHTML = '<div class="fbi-table-wrap"><table class="fbi-table">'
        + '<thead><tr><th>Business Manager</th><th>BM Status</th><th>Verification</th><th>Assets</th><th>Created</th><th>Links</th></tr></thead>'
        + '<tbody>' + rows + '</tbody></table></div>';
    }

    /* ---- PIXELS ------------------------------------------ */
    const pxDiv = document.getElementById('fbi-tab-pixels');

    function pixelTypeBadge(src) {
      if (src === 'owned')   return '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--good-bg);color:var(--good)">Owned</span>';
      if (src === 'client')  return '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--accent-bg);color:var(--accent)">Client</span>';
      return '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--warn-bg);color:var(--warn)">No BM</span>';
    }

    function renderPixels(list) {
      if (!list.length) return '<div class="fbi-empty">No pixels found</div>';
      let rows = '';
      list.forEach(function(px) {
        const lastFired = px.last_fired_time
          ? new Date(px.last_fired_time).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' })
          : '<span style="color:var(--text-faint)">never</span>';
        const created = px.creation_time
          ? new Date(px.creation_time).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' })
          : '-';
        const _mr = px.match_rate_approx;
        const matchRate = (_mr !== undefined && _mr !== null && _mr >= 0)
          ? '<span style="color:' + (_mr >= 70 ? 'var(--good)' : _mr >= 40 ? 'var(--warn)' : 'var(--crit)') + ';font-weight:700">' + _mr + '%</span>'
          : '<span style="color:var(--text-faint)">n/a</span>';
        const statusBadgePx = px.is_unavailable
          ? '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--crit-bg);color:var(--crit)">Unavailable</span>'
          : '<span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;background:var(--good-bg);color:var(--good)">Active</span>';
        let ownerHtml = '';
        if (px._source === 'owned' || px._source === 'client') {
          ownerHtml = '<div class="fbi-name" style="font-size:12px">' + esc(px._bm_name) + '</div>'
            + '<div class="fbi-sub">BM: ' + px._bm_id + '</div>';
        } else {
          ownerHtml = '<div class="fbi-name" style="font-size:12px">' + esc(px._acc_name || '-') + '</div>'
            + '<div class="fbi-sub">' + (px._acc_id || '') + '</div>';
        }
        const evMgrUrl = 'https://business.facebook.com/events_manager2/list/pixel/' + px.id;
        rows += '<tr>'
          + '<td><div class="fbi-name">' + esc(px.name || 'Untitled') + '</div><div class="fbi-sub">' + px.id + '</div></td>'
          + '<td>' + pixelTypeBadge(px._source) + '</td>'
          + '<td>' + ownerHtml + '</td>'
          + '<td>' + statusBadgePx + '</td>'
          + '<td style="font-size:12px">' + lastFired + '</td>'
          + '<td style="font-size:12px">' + matchRate + '</td>'
          + '<td style="color:var(--text-faint);font-size:11px">' + created + '</td>'
          + '<td><div class="fbi-links"><a class="fbi-link" href="' + evMgrUrl + '" target="_blank">Events Mgr</a></div></td>'
          + '</tr>';
      });
      return '<div class="fbi-table-wrap"><table class="fbi-table">'
        + '<thead><tr><th>Pixel</th><th>Type</th><th>Owner (BM / Account)</th><th>Status</th><th>Last Fired</th><th>Match %</th><th>Created</th><th>Links</th></tr></thead>'
        + '<tbody>' + rows + '</tbody></table></div>';
    }

    const pxSearch = document.createElement('input');
    pxSearch.className = 'fbi-search';
    pxSearch.placeholder = 'Search pixels by name or ID...';
    const pxTable = document.createElement('div');
    pxTable.innerHTML = renderPixels(pixels);
    pxSearch.oninput = function() {
      const q = this.value.toLowerCase();
      pxTable.innerHTML = renderPixels(q ? pixels.filter(function(px) {
        return (px.name || '').toLowerCase().indexOf(q) > -1 || px.id.indexOf(q) > -1
          || (px._bm_name || '').toLowerCase().indexOf(q) > -1
          || (px._acc_name || '').toLowerCase().indexOf(q) > -1;
      }) : pixels);
    };
    pxDiv.appendChild(pxSearch);
    pxDiv.appendChild(pxTable);

  } catch (err) {
    hideLoader();
    const ovDiv = document.getElementById('fbi-tab-overview');
    ovDiv.innerHTML = '<div class="fbi-warn-box">Error loading data: ' + esc(err.message) + '</div>'
      + '<div style="font-size:12px;color:var(--text-faint);margin-top:8px">Make sure you opened Ads Manager inside Business Manager and the token is valid.</div>';
  }
})();


}

/* -------------------- UI: TARGETING (account controls) -------------------- */
// v25.14 — ограничения уровня кабинета (act_X/account_controls): мин. возраст, гео, исключённые гео и
// плейсменты — на всех кампаниях каба разом, включая уже запущенные. Читает и пишет пачками Batch API
// (50 кабов = 1 запрос); batch не прошёл — по одному. Идея — FBTargetingManager (Yellow Web), реализация своя:
// + исключение гео (регион Онтарио = 533), + AN in-stream, каб с непрочитанным состоянием не пишется вслепую,
// после записи перечитывает и сверяет, что FB действительно поставил.
const TG_PLACEMENTS = [
  { id: 'audience_network_classic',        code: 'AN',    name: 'Audience Network: native, banner, interstitial' },
  { id: 'audience_network_rewarded_video', code: 'AN-R',  name: 'Audience Network: rewarded video' },
  { id: 'audience_network_instream_video', code: 'AN-IS', name: 'Audience Network: in-stream video' },
  { id: 'facebook_marketplace',            code: 'MP',    name: 'Facebook Marketplace' },
  { id: 'facebook_right_hand_column',      code: 'RHC',   name: 'Facebook: правая колонка' },
];
const TG_PL_ALIAS = { facebook_rhc: 'facebook_right_hand_column' }; // в справке FB поле читается и так
const TG_CTRL_STATUS = { APPLICATION_IN_PROGRESS: 'применяется…', WITH_CAMPAIGN_ERROR: 'ошибки в кампаниях' };
const TG_ACC_STATUS = { 1: 'ACTIVE', 2: 'DISABLED', 3: 'UNSETTLED', 7: 'PENDING_RISK_REVIEW', 8: 'PENDING_SETTLEMENT', 9: 'IN_GRACE_PERIOD', 100: 'PENDING_CLOSURE', 101: 'CLOSED' };
const TG_LOC_TYPES = ['home', 'recent'];

function tgParseGeo(text) {
  const countries = [], regions = [], bad = [];
  String(text || '').split(/[\s,;]+/).filter(Boolean).forEach(tok => {
    const t = tok.toUpperCase();
    const m = t.match(/^(?:[A-Z]{2}:)?(\d+)$/);
    if (/^[A-Z]{2}$/.test(t)) { if (!countries.includes(t)) countries.push(t); }
    else if (m) { if (!regions.includes(m[1])) regions.push(m[1]); }
    else bad.push(tok);
  });
  return { countries, regions, bad };
}
const tgGeoList = p => [...p.countries, ...p.regions.map(k => '#' + k)].join(', ');

function tgGeoParts(g) {
  if (!g) return [];
  const out = [...(g.countries || [])];
  (g.regions || []).forEach(r => out.push(r.name ? r.name + (r.country ? ` (${r.country})` : '') : '#' + r.key));
  (g.country_groups || []).filter(x => x !== 'worldwide').forEach(x => out.push(x));
  ['cities', 'zips', 'geo_markets', 'electoral_districts'].forEach(k => { if (g[k]?.length) out.push(`${k} ×${g[k].length}`); });
  return out;
}
const tgIsWorldwide = g => !g || (g.country_groups || []).includes('worldwide') || !tgGeoParts(g).length;
const tgKeys = list => (list || []).map(r => String(r.key));
const tgSameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

function tgNorm(raw) {
  raw = raw || {};
  const ac = raw.audience_controls || {};
  const ageOn = raw.is_age_restriction_enabled != null ? String(raw.is_age_restriction_enabled) === 'true' : !!ac.age_min;
  return {
    ac, ageOn,
    ageMin: ageOn ? (ac.age_min || null) : null,
    genderOn: String(raw.is_gender_exclusion_enabled) === 'true',
    geo: ac.geo_locations || null,
    exGeo: ac.excluded_geo_locations || null,
    exclusions: [...new Set(((raw.placement_controls || {}).placement_exclusions || [])
      .map(p => String(p).toLowerCase()).map(p => TG_PL_ALIAS[p] || p))],
    status: raw.status || null,
    errCampaigns: (raw.campaigns_with_error || []).length,
  };
}
const tgHasAny = c => !!c && !c.error && (c.ageOn || !tgIsWorldwide(c.geo) || tgGeoParts(c.exGeo).length > 0 || c.exclusions.length > 0);

// Новый объект ограничений = текущий + правки: то, что форма не трогает, уходит обратно как было.
function tgBody(cur, ops) {
  const ac = JSON.parse(JSON.stringify(cur.ac || {}));
  if (!ac.geo_locations) ac.geo_locations = { country_groups: ['worldwide'], location_types: TG_LOC_TYPES };

  let ageOn = cur.ageOn;
  if (ops.age.mode === 'set') { ac.age_min = ops.age.value; ageOn = true; }
  else if (ops.age.mode === 'clear') { delete ac.age_min; ageOn = false; }
  else if (!ageOn) delete ac.age_min;

  if (ops.geo.mode === 'set') {
    ac.geo_locations = { location_types: TG_LOC_TYPES };
    if (ops.geo.p.countries.length) ac.geo_locations.countries = ops.geo.p.countries;
    if (ops.geo.p.regions.length) ac.geo_locations.regions = ops.geo.p.regions.map(key => ({ key }));
  } else if (ops.geo.mode === 'worldwide') {
    ac.geo_locations = { country_groups: ['worldwide'], location_types: TG_LOC_TYPES };
  }

  if (ops.exGeo.mode !== 'keep') {
    const prev = ac.excluded_geo_locations || {};
    const add = ops.exGeo.mode === 'add';
    const ex = add ? { ...prev } : {};
    const countries = add ? [...(prev.countries || [])] : [];
    const regions = add ? tgKeys(prev.regions) : [];
    if (ops.exGeo.mode !== 'clear') {
      ops.exGeo.p.countries.forEach(c => { if (!countries.includes(c)) countries.push(c); });
      ops.exGeo.p.regions.forEach(k => { if (!regions.includes(k)) regions.push(k); });
    }
    delete ex.countries; delete ex.regions;
    if (countries.length) ex.countries = countries;
    if (regions.length) ex.regions = regions.map(key => ({ key }));
    if (Object.keys(ex).length) ac.excluded_geo_locations = ex; else delete ac.excluded_geo_locations;
  }

  const excl = new Set(cur.exclusions);
  TG_PLACEMENTS.forEach(p => {
    if (ops.placements[p.id] === 'exclude') excl.add(p.id);
    if (ops.placements[p.id] === 'allow') excl.delete(p.id);
  });

  return {
    audience_controls: JSON.stringify(ac),
    placement_controls: JSON.stringify({ placement_exclusions: [...excl] }),
    is_age_restriction_enabled: String(ageOn),
    is_gender_exclusion_enabled: String(cur.genderOn),
  };
}

// Что из заказанного FB не поставил — по свежему чтению.
function tgVerify(ops, c) {
  if (!c || c.error) return ['не перечитала'];
  const miss = [];
  if (ops.age.mode === 'set' && !(c.ageOn && +c.ageMin === ops.age.value)) miss.push('возраст');
  if (ops.age.mode === 'clear' && c.ageOn) miss.push('возраст');
  if (ops.geo.mode === 'set' && !(tgSameSet(c.geo?.countries || [], ops.geo.p.countries) && tgSameSet(tgKeys(c.geo?.regions), ops.geo.p.regions))) miss.push('гео');
  if (ops.geo.mode === 'worldwide' && !tgIsWorldwide(c.geo)) miss.push('гео');
  const ec = c.exGeo?.countries || [], er = tgKeys(c.exGeo?.regions);
  const p = ops.exGeo.p;
  if (ops.exGeo.mode === 'add' && !(p.countries.every(x => ec.includes(x)) && p.regions.every(x => er.includes(x)))) miss.push('исключение гео');
  if (ops.exGeo.mode === 'replace' && !(tgSameSet(ec, p.countries) && tgSameSet(er, p.regions))) miss.push('исключение гео');
  if (ops.exGeo.mode === 'clear' && (ec.length || er.length)) miss.push('исключение гео');
  TG_PLACEMENTS.forEach(pl => {
    const op = ops.placements[pl.id], has = c.exclusions.includes(pl.id);
    if ((op === 'exclude' && !has) || (op === 'allow' && has)) miss.push(pl.code);
  });
  return miss;
}

function mountTargeting(container) {
  container.innerHTML = '';
  const log = (m, t = 'info') => STATUS.log(m, t);
  const LS_ACTIVE = 'mc_tg_active';
  const S = {
    accounts: [], controls: {}, results: {}, selected: new Set(), query: '', busy: false, noBatch: false,
    onlyActive: (() => { try { return localStorage.getItem(LS_ACTIVE) === '1'; } catch { return false; } })(),
  };

  if (!document.getElementById('tgt-style')) {
    const st = document.createElement('style');
    st.id = 'tgt-style';
    st.textContent = `
      #ar-tgt .tgt-bar { display:flex; gap:8px; align-items:center; margin:10px 0 6px; }
      #ar-tgt .tgt-bar input[type=search] { flex:1; width:auto; }
      #ar-tgt label.tgt-check { display:flex; gap:6px; align-items:center; font-size:12px; color:var(--text-dim); white-space:nowrap; cursor:pointer; }
      #ar-tgt .tgt-state { font-size:11px; color:var(--text-faint); min-height:16px; margin-bottom:4px; }
      #ar-tgt .tgt-scroll { max-height:44vh; overflow:auto; border:1px solid var(--border); border-radius:var(--r); }
      #ar-tgt table { width:100%; border-collapse:collapse; font-size:12px; table-layout:fixed; }
      #ar-tgt th { position:sticky; top:0; z-index:1; background:var(--bg); color:var(--text-faint); font-weight:400; font-size:11px; text-align:left; padding:6px 8px; border-bottom:1px solid var(--border); white-space:nowrap; }
      #ar-tgt td { padding:5px 8px; border-bottom:1px solid var(--border-soft); vertical-align:middle; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--text); }
      #ar-tgt td.tgt-st { white-space:normal; font-size:11px; line-height:1.3; }
      #ar-tgt tbody tr { cursor:pointer; }
      #ar-tgt tbody tr:hover td { background:var(--surface); }
      #ar-tgt tbody tr.sel td { background:var(--accent-bg); }
      #ar-tgt .tgt-acc { font-weight:600; overflow:hidden; text-overflow:ellipsis; }
      #ar-tgt .tgt-id { font-size:10.5px; color:var(--text-faint); overflow:hidden; text-overflow:ellipsis; }
      #ar-tgt .tgt-dot { display:inline-block; width:7px; height:7px; border-radius:50%; margin-right:5px; vertical-align:middle; }
      #ar-tgt .tgt-tag { display:inline-block; max-width:100%; overflow:hidden; text-overflow:ellipsis; vertical-align:middle; padding:1px 7px; border-radius:var(--r-sm); background:var(--accent-bg); color:var(--text); font-size:11px; }
      #ar-tgt .tgt-tag.ex, #ar-tgt .tgt-pl { background:var(--crit-bg); color:var(--crit); }
      #ar-tgt .tgt-pl { display:inline-block; padding:1px 5px; margin-right:3px; border-radius:var(--r-sm); font-size:10px; font-weight:700; }
      #ar-tgt .tgt-none { color:var(--text-faint); }
      #ar-tgt .tgt-ok { color:var(--good); } #ar-tgt .tgt-err { color:var(--crit); } #ar-tgt .tgt-warn { color:var(--warn); }
      #ar-tgt .tgt-edit { margin-top:12px; padding:12px 14px; border:1px solid var(--border); border-radius:var(--r); background:var(--surface); }
      #ar-tgt .tgt-edit-hd { display:flex; align-items:center; gap:8px; margin-bottom:10px; font-size:12px; font-weight:600; color:var(--text); }
      #ar-tgt .tgt-grid { display:grid; grid-template-columns:110px 1fr; gap:8px 12px; align-items:center; }
      #ar-tgt .tgt-grid > label { font-size:12px; color:var(--text-dim); }
      #ar-tgt .tgt-row { display:flex; gap:8px; align-items:center; }
      #ar-tgt .tgt-row select { width:170px; flex-shrink:0; }
      #ar-tgt .tgt-row input { flex:1; width:auto; min-width:0; }
      #ar-tgt .tgt-row input[type=number] { flex:0 0 72px; }
      #ar-tgt .tgt-row input:disabled { opacity:.45; }
      #ar-tgt .tgt-chips { display:flex; gap:6px; flex-wrap:wrap; }
      #ar-tgt .tgt-chip { min-width:52px; height:26px; padding:0 8px; border:1px solid var(--border); border-radius:var(--r-sm); background:var(--bg); color:var(--text-dim); font-size:11px; font-weight:700; cursor:pointer; font-family:var(--font-ui); }
      #ar-tgt .tgt-chip.exclude { background:var(--crit-bg); border-color:var(--crit); color:var(--crit); }
      #ar-tgt .tgt-chip.allow { background:var(--good-bg); border-color:var(--good); color:var(--good); }
      #ar-tgt .tgt-hint { font-size:11px; color:var(--text-faint); margin-top:10px; line-height:1.5; }
      #ar-tgt .tgt-actions { display:flex; gap:8px; align-items:center; margin-top:12px; }
    `;
    document.head.appendChild(st);
  }

  const plChips = TG_PLACEMENTS.map(p =>
    `<button class="tgt-chip" data-pl="${p.id}" data-state="keep" title="${escapeHtml(p.name)} — не трогать">${p.code}</button>`).join('');
  container.innerHTML = `
    <div class="ar-info" style="margin-top:12px">
      <b>Account controls</b> — ограничения уровня кабинета: мин. возраст, гео, исключённые гео и плейсменты.
      Действуют на <b>все</b> кампании каба, включая уже запущенные; адсет шире ограничения FB режет до него.
      Пишутся в <code>act_X/account_controls</code>.
    </div>
    <div class="tgt-bar">
      <input id="tgt-q" type="search" placeholder="Поиск по названию или ID">
      <label class="tgt-check"><input id="tgt-active" type="checkbox"${S.onlyActive ? ' checked' : ''}> только активные</label>
      <button id="tgt-reload" class="ar-btn ar-btn-ghost ar-btn-sm">⟲ Обновить</button>
    </div>
    <div id="tgt-state" class="tgt-state"></div>
    <div class="tgt-scroll">
      <table>
        <colgroup><col style="width:30px"><col><col style="width:58px"><col style="width:112px"><col style="width:112px"><col style="width:120px"><col style="width:150px"></colgroup>
        <thead><tr>
          <th><input id="tgt-all" type="checkbox" title="Выбрать видимые"></th>
          <th id="tgt-acc-hd">Кабинет</th><th>Возраст</th><th>Гео</th><th>Искл. гео</th><th>Искл. плейсменты</th><th>Статус</th>
        </tr></thead>
        <tbody id="tgt-body"></tbody>
      </table>
    </div>
    <div class="tgt-edit">
      <div class="tgt-edit-hd">Что поставить выбранным</div>
      <div class="tgt-grid">
        <label>Возраст</label>
        <div class="tgt-row">
          <select id="tgt-age-mode"><option value="keep">не трогать</option><option value="set">от … лет</option><option value="clear">снять</option></select>
          <input id="tgt-age-val" type="number" min="18" max="65" value="18">
        </div>
        <label>Гео</label>
        <div class="tgt-row">
          <select id="tgt-geo-mode"><option value="keep">не трогать</option><option value="set">только эти</option><option value="worldwide">весь мир (снять)</option></select>
          <input id="tgt-geo-val" type="text" placeholder="US, CA, 533">
        </div>
        <label>Исключить гео</label>
        <div class="tgt-row">
          <select id="tgt-ex-mode"><option value="keep">не трогать</option><option value="add">добавить</option><option value="replace">заменить на</option><option value="clear">снять все</option></select>
          <input id="tgt-ex-val" type="text" placeholder="CA:533 (Онтарио)">
        </div>
        <label>Плейсменты</label>
        <div class="tgt-chips">${plChips}</div>
      </div>
      <div class="tgt-hint">
        Плейсмент — клик по кругу: не трогать → <span class="tgt-err">исключить</span> → <span class="tgt-ok">вернуть</span>.
        Гео: страна — двумя буквами (US), регион — числовой key FB (Онтарио = 533, можно писать CA:533).
      </div>
      <div class="tgt-actions">
        <button id="tgt-apply" class="ar-btn ar-btn-primary">Применить к выбранным (0)</button>
        <button id="tgt-reset" class="ar-btn ar-btn-ghost ar-btn-sm">Сбросить форму</button>
      </div>
    </div>`;

  const $ = sel => container.querySelector(sel);
  const tbody = $('#tgt-body'), headCheck = $('#tgt-all'), stateEl = $('#tgt-state');
  const btnApply = $('#tgt-apply'), btnReload = $('#tgt-reload');

  const setState = (text, cls = '') => { stateEl.className = 'tgt-state' + (cls ? ' ' + cls : ''); stateEl.textContent = text; };
  function setProgress(frac) {
    const p = document.getElementById('ar-progress'), b = document.getElementById('ar-progress-bar');
    if (!p || !b) return;
    p.style.display = frac == null ? 'none' : 'block';
    if (frac != null) b.style.width = Math.round(frac * 100) + '%';
  }
  function setBusy(on) {
    S.busy = on;
    btnApply.disabled = on; btnReload.disabled = on;
    btnApply.textContent = on ? '⏳ Работаю…' : `Применить к выбранным (${S.selected.size})`;
  }

  /* --- API: Batch с откатом на поштучные вызовы --- */
  async function batch(reqs) {
    const t0 = performance.now();
    let j = null;
    try {
      const res = await fetch(`${API.baseUrl}/`, {
        ...API._baseOpts, method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ batch: JSON.stringify(reqs), include_headers: 'false', access_token: TOKEN }).toString()
      });
      j = await res.json();
    } catch (e) { REQLOG('POST', `batch ×${reqs.length}`, false, performance.now() - t0, e.message); throw e; }
    const ok = Array.isArray(j);
    REQLOG('POST', `batch ×${reqs.length}`, ok, performance.now() - t0, j?.error?.message);
    if (!ok) throw new Error(j?.error?.message || 'ответ batch не массив');
    return j.map(it => { let body = null; try { body = JSON.parse(it?.body || 'null'); } catch {} return { code: it?.code || 0, body }; });
  }
  async function single(r) {
    const j = r.method === 'GET'
      ? await API.get(r.relative_url)
      : await API.post(r.relative_url, Object.fromEntries(new URLSearchParams(r.body)));
    return { code: j?.error ? 400 : 200, body: j };
  }
  async function run(reqs, onChunk) {
    const out = [];
    for (let i = 0; i < reqs.length; i += 50) {
      const chunk = reqs.slice(i, i + 50);
      let res = null;
      if (!S.noBatch) {
        try { res = await batch(chunk); }
        catch (e) { S.noBatch = true; log(`Targeting: batch не прошёл (${e.message}) — дальше по одному запросу`, 'warning'); }
      }
      if (!res) {
        res = [];
        for (const r of chunk) {
          try { res.push(await single(r)); } catch (e) { res.push({ code: 0, body: { error: { message: e.message } } }); }
          await sleep(250);
        }
      }
      out.push(...res);
      onChunk?.(Math.min(i + 50, reqs.length), reqs.length);
      if (i + 50 < reqs.length) await sleep(1200);
    }
    return out;
  }
  const errText = r => {
    const e = r?.body?.error;
    return (e && (e.error_user_msg || e.message)) || r?.body?.error_message || (r?.code ? 'HTTP ' + r.code : 'нет ответа');
  };

  async function loadAccounts() {
    const items = [];
    let page = await API.get('me/adaccounts', { fields: 'id,account_id,name,account_status', limit: 200 });
    for (;;) {
      if (page?.error) throw new Error(page.error.message);
      items.push(...(page?.data || []));
      if (!page?.paging?.next) break;
      page = await API.get(page.paging.next);
    }
    return items.sort((a, b) => ((a.account_status === 1 ? 0 : 1) - (b.account_status === 1 ? 0 : 1)) || String(a.name).localeCompare(String(b.name)));
  }
  async function readControls(accs, label) {
    const res = await run(accs.map(a => ({ method: 'GET', relative_url: `${a.id}/account_controls` })), (d, n) => {
      setProgress(d / n); setState(`${label} ${d}/${n}…`); render();
    });
    accs.forEach((a, i) => {
      const r = res[i];
      S.controls[a.id] = r && r.code === 200 && r.body && !r.body.error ? tgNorm((r.body.data || [])[0]) : { error: errText(r) };
    });
  }

  /* --- таблица --- */
  const visible = () => {
    const q = S.query.trim().toLowerCase();
    return S.accounts.filter(a => (!S.onlyActive || a.account_status === 1)
      && (!q || String(a.name || '').toLowerCase().includes(q) || a.id.includes(q)));
  };
  const none = '<span class="tgt-none">—</span>';
  const tag = (parts, cls = '') => parts.length
    ? `<span class="tgt-tag${cls}" title="${escapeHtml(parts.join(', '))}">${escapeHtml(parts.join(', '))}</span>` : none;
  function rowHtml(a) {
    const c = S.controls[a.id], r = S.results[a.id];
    const st = a.account_status;
    const dot = st === 1 ? 'var(--good)' : (st === 2 || st === 101) ? 'var(--crit)' : 'var(--warn)';
    const acc = `<div class="tgt-acc"><span class="tgt-dot" style="background:${dot}" title="${TG_ACC_STATUS[st] || st}"></span>${escapeHtml(a.name || a.id)}</div><div class="tgt-id">${a.id} · ${TG_ACC_STATUS[st] || st}</div>`;
    let age = none, geo = none, ex = none, pl = none, status = '';
    if (!c) { age = geo = ex = pl = '<span class="tgt-none">…</span>'; }
    else if (c.error) { status = `<span class="tgt-warn" title="${escapeHtml(c.error)}">⚠ не прочитала</span>`; age = geo = ex = pl = ''; }
    else {
      if (c.ageOn && c.ageMin) age = tag([c.ageMin + '+']);
      if (!tgIsWorldwide(c.geo)) geo = tag(tgGeoParts(c.geo));
      ex = tag(tgGeoParts(c.exGeo), ' ex');
      if (c.exclusions.length) pl = c.exclusions.map(id => {
        const p = TG_PLACEMENTS.find(x => x.id === id);
        return `<span class="tgt-pl" title="${escapeHtml(p ? p.name : id)}">${escapeHtml(p ? p.code : id)}</span>`;
      }).join('');
      status = TG_CTRL_STATUS[c.status]
        ? `<span class="tgt-warn" title="${c.errCampaigns ? 'кампаний с ошибкой: ' + c.errCampaigns : ''}">${TG_CTRL_STATUS[c.status]}</span>` : '';
    }
    if (r) status = r.ok
      ? `<span class="${r.miss?.length ? 'tgt-warn' : 'tgt-ok'}" title="${escapeHtml(r.miss?.length ? 'FB не поставил: ' + r.miss.join(', ') : 'записано и перепроверено')}">${r.miss?.length ? '⚠ частично' : '✓ записано'}</span>`
      : `<span class="tgt-err" title="${escapeHtml(r.msg || '')}">✗ ${escapeHtml(r.msg || 'ошибка')}</span>`;
    return `<tr data-id="${a.id}"${S.selected.has(a.id) ? ' class="sel"' : ''}>
      <td><input type="checkbox" data-id="${a.id}"${S.selected.has(a.id) ? ' checked' : ''}></td>
      <td>${acc}</td><td>${age}</td><td>${geo}</td><td>${ex}</td><td>${pl}</td><td class="tgt-st">${status}</td></tr>`;
  }
  function render() {
    const list = visible();
    tbody.innerHTML = list.length ? list.map(rowHtml).join('')
      : `<tr><td colspan="7" class="tgt-none" style="text-align:center;padding:18px">${S.busy && !S.accounts.length ? 'Загружаю кабинеты…' : 'Кабинетов не нашла'}</td></tr>`;
    const sel = list.filter(a => S.selected.has(a.id)).length;
    headCheck.checked = list.length > 0 && sel === list.length;
    headCheck.indeterminate = sel > 0 && sel < list.length;
    $('#tgt-acc-hd').textContent = `Кабинет · ${S.selected.size ? S.selected.size + '/' : ''}${S.accounts.length}`;
    if (!S.busy) btnApply.textContent = `Применить к выбранным (${S.selected.size})`;
  }

  /* --- форма --- */
  function syncInputs() {
    $('#tgt-age-val').disabled = $('#tgt-age-mode').value !== 'set';
    $('#tgt-geo-val').disabled = $('#tgt-geo-mode').value !== 'set';
    $('#tgt-ex-val').disabled = !['add', 'replace'].includes($('#tgt-ex-mode').value);
  }
  function setChip(chip, state) {
    const p = TG_PLACEMENTS.find(x => x.id === chip.dataset.pl);
    chip.dataset.state = state;
    chip.className = 'tgt-chip' + (state === 'keep' ? '' : ' ' + state);
    chip.title = `${p.name} — ${{ keep: 'не трогать', exclude: 'исключить', allow: 'вернуть' }[state]}`;
  }
  function collect() {
    const errors = [], summary = [];
    const ageMode = $('#tgt-age-mode').value, ageVal = parseInt($('#tgt-age-val').value, 10);
    if (ageMode === 'set') { if (ageVal >= 18 && ageVal <= 65) summary.push(`возраст ${ageVal}+`); else errors.push('возраст — от 18 до 65'); }
    if (ageMode === 'clear') summary.push('возраст: снять');

    const geoMode = $('#tgt-geo-mode').value, geoP = tgParseGeo($('#tgt-geo-val').value);
    if (geoMode === 'set') {
      if (geoP.bad.length) errors.push('гео: не разобрала ' + geoP.bad.join(', '));
      else if (!geoP.countries.length && !geoP.regions.length) errors.push('гео: впиши страны (US) или регионы (533)');
      else summary.push('гео: только ' + tgGeoList(geoP));
    }
    if (geoMode === 'worldwide') summary.push('гео: весь мир');

    const exMode = $('#tgt-ex-mode').value, exP = tgParseGeo($('#tgt-ex-val').value);
    if (exMode === 'add' || exMode === 'replace') {
      if (exP.bad.length) errors.push('исключить гео: не разобрала ' + exP.bad.join(', '));
      else if (!exP.countries.length && !exP.regions.length) errors.push('исключить гео: пусто');
      else summary.push(`исключить гео: ${exMode === 'add' ? '+ ' : '= '}${tgGeoList(exP)}`);
    }
    if (exMode === 'clear') summary.push('исключения гео: снять все');

    const placements = {}, plText = [];
    container.querySelectorAll('.tgt-chip').forEach(ch => {
      placements[ch.dataset.pl] = ch.dataset.state;
      const p = TG_PLACEMENTS.find(x => x.id === ch.dataset.pl);
      if (ch.dataset.state === 'exclude') plText.push('−' + p.code);
      if (ch.dataset.state === 'allow') plText.push('+' + p.code);
    });
    if (plText.length) summary.push('плейсменты: ' + plText.join(' '));

    return { age: { mode: ageMode, value: ageVal }, geo: { mode: geoMode, p: geoP }, exGeo: { mode: exMode, p: exP }, placements, errors, summary };
  }

  /* --- действия --- */
  async function reload() {
    if (S.busy) return;
    setBusy(true);
    S.accounts = []; S.controls = {}; S.results = {};
    render();
    try {
      setState('Загружаю кабинеты…');
      S.accounts = await loadAccounts();
      const ids = new Set(S.accounts.map(a => a.id));
      [...S.selected].forEach(id => { if (!ids.has(id)) S.selected.delete(id); });
      render();
      if (!S.accounts.length) { setState('Кабинетов не нашла.'); return; }
      await readControls(S.accounts, 'Читаю ограничения');
      const bad = S.accounts.filter(a => S.controls[a.id]?.error).length;
      const withAny = S.accounts.filter(a => tgHasAny(S.controls[a.id])).length;
      setState(`${S.accounts.length} кабов · ограничения стоят на ${withAny}${bad ? ` · не прочитала ${bad}` : ''}`, bad ? 'tgt-warn' : '');
      log(`Targeting: прочитала ${S.accounts.length - bad}/${S.accounts.length} кабов, ограничения стоят на ${withAny}.`, bad ? 'warning' : 'success');
    } catch (e) {
      setState('Ошибка: ' + e.message, 'tgt-err');
      log('Targeting: ' + e.message, 'error');
    } finally {
      setProgress(null);
      setBusy(false);
      render();
    }
  }

  async function apply() {
    if (S.busy) return;
    const ops = collect();
    if (ops.errors.length) { log('Targeting: ' + ops.errors.join('; '), 'error'); setState(ops.errors.join('; '), 'tgt-err'); return; }
    if (!ops.summary.length) { log('Targeting: в форме всё «не трогать» — применять нечего.', 'warning'); return; }
    const chosen = S.accounts.filter(a => S.selected.has(a.id));
    if (!chosen.length) { log('Targeting: отметь хотя бы один кабинет.', 'warning'); return; }
    const unread = chosen.filter(a => !S.controls[a.id] || S.controls[a.id].error);
    const targets = chosen.filter(a => S.controls[a.id] && !S.controls[a.id].error);
    if (unread.length) log(`Targeting: пропускаю ${unread.length} каб. без прочитанного состояния — запись вслепую затёрла бы их текущие ограничения: ${unread.map(a => a.name || a.id).join(', ')}`, 'warning');
    if (!targets.length) return;
    if (!confirm(`Применить к ${targets.length} кабинетам:\n\n• ${ops.summary.join('\n• ')}\n\nОграничения кабинета действуют на ВСЕ его кампании, включая уже запущенные.`)) return;

    setBusy(true);
    log(`Targeting: пишу в ${targets.length} каб. — ${ops.summary.join(' · ')}`);
    try {
      const reqs = targets.map(a => ({ method: 'POST', relative_url: `${a.id}/account_controls`, body: new URLSearchParams(tgBody(S.controls[a.id], ops)).toString() }));
      const res = await run(reqs, (d, n) => { setProgress(d / n); setState(`Пишу ${d}/${n}…`); });
      const written = [];
      targets.forEach((a, i) => {
        const r = res[i];
        const ok = !!r && r.code === 200 && !!r.body && !r.body.error && r.body.success !== false;
        S.results[a.id] = ok ? { ok: true } : { ok: false, msg: errText(r) };
        if (ok) written.push(a); else log(`✗ ${a.name || a.id}: ${errText(r)}`, 'error');
      });
      render();
      if (written.length) {
        setState('Перечитываю, что поставил FB…');
        await sleep(1500);
        await readControls(written, 'Перечитываю');
        let partial = 0;
        written.forEach(a => {
          const miss = tgVerify(ops, S.controls[a.id]);
          S.results[a.id].miss = miss;
          if (miss.length) { partial++; log(`⚠ ${a.name || a.id}: FB ответил ok, но не поставил — ${miss.join(', ')}`, 'warning'); }
        });
        const full = written.length - partial;
        log(`Targeting: записано ${full}/${targets.length}${partial ? `, частично ${partial}` : ''}${targets.length - written.length ? `, ошибок ${targets.length - written.length}` : ''}.`,
          full === targets.length ? 'success' : 'warning');
        setState(`Готово: записано ${full}/${targets.length}${partial ? ` · частично ${partial}` : ''}${targets.length - written.length ? ` · ошибок ${targets.length - written.length}` : ''}`,
          full === targets.length ? 'tgt-ok' : 'tgt-warn');
      } else {
        setState(`Ни один каб не принял запись (${targets.length}) — причины в журнале.`, 'tgt-err');
      }
    } catch (e) {
      setState('Ошибка: ' + e.message, 'tgt-err');
      log('Targeting: ' + e.message, 'error');
    } finally {
      setProgress(null);
      setBusy(false);
      render();
    }
  }

  /* --- обработчики --- */
  $('#tgt-q').oninput = e => { S.query = e.target.value; render(); };
  $('#tgt-active').onchange = e => {
    S.onlyActive = e.target.checked;
    try { localStorage.setItem(LS_ACTIVE, S.onlyActive ? '1' : '0'); } catch {}
    render();
  };
  btnReload.onclick = reload;
  btnApply.onclick = apply;
  headCheck.onchange = e => { visible().forEach(a => e.target.checked ? S.selected.add(a.id) : S.selected.delete(a.id)); render(); };
  tbody.onclick = e => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    const id = tr.dataset.id;
    S.selected.has(id) ? S.selected.delete(id) : S.selected.add(id);
    render();
  };
  ['#tgt-age-mode', '#tgt-geo-mode', '#tgt-ex-mode'].forEach(s => { $(s).onchange = syncInputs; });
  container.querySelectorAll('.tgt-chip').forEach(ch => {
    ch.onclick = () => setChip(ch, { keep: 'exclude', exclude: 'allow', allow: 'keep' }[ch.dataset.state]);
  });
  $('#tgt-reset').onclick = () => {
    ['#tgt-age-mode', '#tgt-geo-mode', '#tgt-ex-mode'].forEach(s => { $(s).value = 'keep'; });
    $('#tgt-age-val').value = '18'; $('#tgt-geo-val').value = ''; $('#tgt-ex-val').value = '';
    container.querySelectorAll('.tgt-chip').forEach(ch => setChip(ch, 'keep'));
    syncInputs();
  };
  syncInputs();
  render();

  // Lazy: сеть только при первом открытии вкладки (setTab зовёт __tgInit).
  let inited = false;
  container.__tgInit = () => { if (inited) return; inited = true; reload(); };
}

/* -------------------- PIXEL MANAGER -------------------- */
function mountPixelManager(container) {
  container.innerHTML = '';

  const GRAPH_VER    = CONFIG.VERSION;
  const GQL_ENDPOINT = '/api/graphql/?_callFlowletID=0&_triggerFlowletID=1&qpl_active_e2e_trace_ids=';
  const GQL_CALLER   = 'RelayModern';
  const RATE_MS      = 2500;

  const GQL_PIXEL_LIST = { name: 'BusinessCometBizSuiteSettingsEventsDatasetRootQuery',   docId: '27075127438747082' };
  const GQL_CONNECTED  = { name: 'BizKitSettingsAssetToAssetConnectionListContainerQuery', docId: '25989701040671987' };
  const GQL_REMOVE     = { name: 'BizKitSettingsRemoveAssetToAssetConnectionMutation',     docId: '23922031614068524' };
  const AD_STATUSES    = ['ACTIVE','DISABLED','IN_GRACE_PERIOD','PENDING_CLOSURE','PENDING_RISK_REVIEW','PENDING_SETTLEMENT','UNSETTLED'];
  /* v25.16: renderBulkMode reads ACC_STATUS, but the only one lived inside mountInspector -> Bulk mode threw ReferenceError as soon as a BM had accounts */
  const ACC_STATUS     = { 1:'ACTIVE', 2:'DISABLED', 3:'UNSETTLED', 7:'PENDING_RISK_REVIEW', 8:'PENDING_SETTLEMENT', 9:'IN_GRACE_PERIOD', 100:'PENDING_CLOSURE', 101:'CLOSED' };

  /* mode: 'single' | 'bulk' */
  const pxState = {
    mode: 'single',
    businessId: '',
    businesses: [], pixels: [], accounts: [],
    selectedPixelId: '', selectedAccountId: '',
    connectedAssets: [],
    /* bulk */
    bulkPixelIds: new Set(),
    bulkAccountIds: new Set(),
    bulkScanPersonal: false,
    bulkRunning: false,
    bulkLog: [],
    bulkDone: 0, bulkTotal: 0,
    /* coverage */
    coverage: null,       /* Map<pixelId, string[]> accountIds */
    coverageLoading: false,
    showCoverage: false,
    /* scan */
    scanning: false,
    /* single */
    loadingBusinesses: false, loadingContext: false, loadingConnectedAssets: false,
    sharing: false, removingIds: [],
    status: { type: 'info', text: 'Initializing...' },
    pixelMappingError: '', connectedError: '',
  };

  let gqlTemplatePromise = null;
  let connLoadToken = 0;

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }
  function setStatus(type, text) { pxState.status = { type, text }; render(); }
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  /* ---- Graph API ---- */
  async function gFetch(path, opts = {}) {
    const method = opts.method || 'GET';
    const isFullUrl = /^https?:\/\//i.test(path);
    const url = isFullUrl ? new URL(path) : new URL(`https://graph.facebook.com/${GRAPH_VER}/${path.replace(/^\/+/, '')}`);
    if (!isFullUrl) {
      Object.entries(opts.params || {}).forEach(([k, v]) => { if (v != null && v !== '') url.searchParams.set(k, v); });
      url.searchParams.set('access_token', TOKEN);
    }
    const fetchOpts = { method, credentials: 'include', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' } };
    if (opts.body) {
      const b = new URLSearchParams();
      Object.entries(opts.body).forEach(([k, v]) => { if (v != null) b.append(k, v); });
      fetchOpts.body = b;
    }
    const t0 = performance.now();
    const res = await fetch(url.toString(), fetchOpts);
    const json = await res.json();
    const bad = !res.ok || !!json?.error;
    REQLOG(method, url.pathname, !bad, performance.now() - t0, json?.error?.message);  // v25.12
    if (bad) throw new Error(json?.error?.message || `Graph API error (${res.status})`);
    return json;
  }

  async function gFetchAll(path, params = {}) {
    const rows = []; let next = path; let nextParams = params;
    while (next) {
      const p = await gFetch(next, { params: nextParams });
      rows.push(...(p?.data || []));
      next = p?.paging?.next || ''; nextParams = {};
    }
    return rows;
  }

  /* ---- Internal GraphQL ---- */
  function getModule(name) { try { return typeof globalThis.require === 'function' ? globalThis.require(name) : null; } catch { return null; } }

  function getCurrentUserId() {
    const m = getModule('CurrentUserInitialData');
    for (const c of [m?.USER_ID, m?.ACCOUNT_ID, globalThis.CurrentUserInitialData?.USER_ID]) {
      if (typeof c === 'string' && c.trim()) return c.trim();
    }
    const html = document.documentElement.innerHTML;
    return html.match(/"USER_ID":"(\d+)"/)?.[1] || html.match(/"ACCOUNT_ID":"(\d+)"/)?.[1] || '';
  }

  function getLsdToken() {
    const m = getModule('LSD');
    for (const c of [m?.token, globalThis.LSD?.token, document.querySelector('input[name="lsd"]')?.value]) {
      if (typeof c === 'string' && c.trim()) return c.trim();
    }
    const html = document.documentElement.innerHTML;
    return html.match(/\["LSD",\[\],\{"token":"([^"]+)/)?.[1] || html.match(/name="lsd" value="([^"]+)"/)?.[1] || '';
  }

  async function captureGqlTemplate(businessId) {
    if (gqlTemplatePromise) return gqlTemplatePromise;
    gqlTemplatePromise = new Promise((resolve, reject) => {
      if (typeof globalThis.AsyncRequest !== 'function') { reject(new Error('AsyncRequest not available on this page.')); return; }
      const origOpen = XMLHttpRequest.prototype.open, origSend = XMLHttpRequest.prototype.send, origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
      const hdrs = {}; let done = false;
      const cleanup = () => { XMLHttpRequest.prototype.open = origOpen; XMLHttpRequest.prototype.send = origSend; XMLHttpRequest.prototype.setRequestHeader = origSetHeader; };
      const finish = (fn, v) => { if (done) return; done = true; cleanup(); fn(v); };
      XMLHttpRequest.prototype.open = function(method, url) { this.__pmUrl = url; return origOpen.apply(this, arguments); };
      XMLHttpRequest.prototype.setRequestHeader = function(n, v) { hdrs[n] = v; return origSetHeader.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function(body) {
        if (!done && String(this.__pmUrl || '').includes('/api/graphql/')) { finish(resolve, { url: String(this.__pmUrl), body: String(body || ''), headers: { ...hdrs } }); return; }
        return origSend.apply(this, arguments);
      };
      try {
        const req = new AsyncRequest(); req.setMethod('POST'); req.setURI('/api/graphql/');
        req.setData({ doc_id: '0', variables: '{}', __aaid: 0, __bid: businessId || '0' }); req.send();
      } catch (e) { finish(reject, e); return; }
      window.setTimeout(() => finish(reject, new Error('Could not capture internal GraphQL template.')), 3000);
    }).catch(e => { gqlTemplatePromise = null; throw e; });
    return gqlTemplatePromise;
  }

  async function gqlFetch({ name, docId }, variables, businessId) {
    const tmpl = await captureGqlTemplate(businessId);
    const params = new URLSearchParams(tmpl.body);
    const uid = getCurrentUserId();
    if (!uid) throw new Error('Could not determine current user for internal GraphQL.');
    const lsd = getLsdToken() || tmpl.headers['X-FB-LSD'] || '';
    const asbd = tmpl.headers['X-ASBD-ID'] || '359341';
    params.set('av', uid); params.set('__aaid', '0'); params.set('__bid', businessId);
    params.set('fb_api_caller_class', GQL_CALLER); params.set('fb_api_req_friendly_name', name);
    params.set('server_timestamps', 'true'); params.set('variables', JSON.stringify(variables)); params.set('doc_id', docId);
    const hdrs = { 'Content-Type': 'application/x-www-form-urlencoded', 'X-FB-Friendly-Name': name };
    if (lsd) hdrs['X-FB-LSD'] = lsd; if (asbd) hdrs['X-ASBD-ID'] = asbd;
    const t0 = performance.now();
    const res = await fetch(GQL_ENDPOINT, { method: 'POST', credentials: 'include', headers: hdrs, body: params.toString() });
    const text = await res.text();
    let json; try { json = JSON.parse(text.replace(/^for\s*\(\s*;\s*;\s*\);\s*/, '')); } catch { REQLOG('GQL', name, false, performance.now() - t0, 'unparsable response'); throw new Error('Could not parse internal GraphQL response.'); }
    const bad = !res.ok || !!json?.error || !!json?.errors?.length;
    REQLOG('GQL', name, !bad, performance.now() - t0, json?.errorDescription || json?.errors?.[0]?.message);  // v25.12
    if (bad) throw new Error(json?.errorDescription || json?.errors?.[0]?.message || `Internal GraphQL error (${res.status})`);
    return json;
  }

  /* ---- Data helpers ---- */
  function uniqBy(arr, key) {
    const map = new Map();
    for (const item of arr) { const k = key(item); if (k && !map.has(k)) map.set(k, item); }
    return [...map.values()];
  }

  function getBizId() {
    try { const p = new URL(window.location.href).searchParams.get('business_id'); if (p) return p; } catch {}
    return String(window.location.href).match(/[?&#]business_id=(\d+)/)?.[1] || '';
  }

  async function fetchBusinesses() {
    const rows = [];
    try { rows.push(...await gFetchAll('/me/businesses', { fields: 'id,name', limit: 200 })); } catch {}
    try { const p = await gFetch('/me', { params: { fields: 'businesses{id,name}' } }); rows.push(...(p?.businesses?.data || [])); } catch {}
    return uniqBy(rows.map(i => ({ id: String(i?.id||''), name: i?.name||'Untitled' })).filter(i => i.id), i => i.id).sort((a,b) => a.name.localeCompare(b.name));
  }

  async function fetchPixelsBm(bizId) {
    const rows = [];
    for (const edge of ['owned_pixels','client_pixels','adspixels']) {
      try { rows.push(...await gFetchAll(`/${bizId}/${edge}`, { fields: 'id,name', limit: 200 })); } catch {}
    }
    return rows.map(i => ({ id: String(i?.id||''), name: i?.name||'Untitled', label: `${i?.name||'Untitled'} (${i?.id||''})`, source: 'bm:'+bizId }));
  }

  async function fetchPixelsPersonal(accounts, onProgress) {
    const rows = [];
    /* /me/adspixels — личные пиксели токена */
    try {
      const personal = await gFetchAll('/me/adspixels', { fields: 'id,name', limit: 200 });
      personal.forEach(i => rows.push({ id: String(i?.id||''), name: i?.name||'Untitled', label: `${i?.name||'Untitled'} (${i?.id||''})`, source: 'personal' }));
    } catch {}
    /* scan каждый аккаунт */
    for (let i = 0; i < accounts.length; i++) {
      const acc = accounts[i];
      if (onProgress) onProgress(i + 1, accounts.length, acc.name);
      try {
        const items = await gFetchAll(`/act_${acc.id}/adspixels`, { fields: 'id,name', limit: 200 });
        items.forEach(px => rows.push({ id: String(px?.id||''), name: px?.name||'Untitled', label: `${px?.name||'Untitled'} (${px?.id||''})`, source: 'act:'+acc.id }));
      } catch {}
      if (i < accounts.length - 1) await sleep(400);
    }
    return rows;
  }

  async function fetchAccounts(bizId) {
    const rows = [];
    for (const edge of ['owned_ad_accounts','client_ad_accounts']) {
      try { rows.push(...await gFetchAll(`/${bizId}/${edge}`, { fields: 'id,account_id,name,account_status', limit: 200 })); } catch {}
    }
    return uniqBy(rows.map(i => {
      const rawId = String(i?.account_id||i?.id||'').replace(/^act_/, '');
      return { id: rawId, apiId: String(i?.id||''), name: i?.name||'Untitled', status: i?.account_status, label: `${i?.name||'Untitled'} (${rawId})` };
    }).filter(i => i.id), i => i.id).sort((a,b) => a.name.localeCompare(b.name));
  }

  async function fetchInternalPixels(bizId) {
    const payload = await gqlFetch(GQL_PIXEL_LIST, {
      assetFilters: { ad_account_statuses: AD_STATUSES },
      assetTypes: ['EVENTS_DATASET_NEW','PIXEL'],
      businessID: bizId, count: 200, shouldCountAdmin: false,
    }, bizId);
    const edges = payload?.data?.business?.connected_objects?.edges || [];
    return uniqBy(edges.map(e => {
      const node = e?.node || {};
      const name = e?.nameColumn?.bizkit_settings_render_strategy_no_business_id?.business_object?.business_object_name || '';
      return { assetId: String(node?.assetID||node?.id||''), assetType: String(node?.assetType||''), name: name||'Untitled' };
    }).filter(i => i.assetId && i.name), i => i.assetId);
  }

  function mergePixels(pixels, internalAssets) {
    const byName = new Map();
    for (const a of internalAssets) {
      const k = a.name.trim().toLowerCase(); if (!k) continue;
      const cur = byName.get(k) || []; cur.push(a); byName.set(k, cur);
    }
    return pixels.map(px => {
      const matches = byName.get(px.name.trim().toLowerCase()) || [];
      const m = matches.length === 1 ? matches[0] : null;
      return { ...px, internalAssetId: m?.assetId||'', internalAssetType: m?.assetType||'' };
    });
  }

  async function fetchConnected(bizId, internalAssetId) {
    const payload = await gqlFetch(GQL_CONNECTED, {
      businessID: bizId, fromAssetID: internalAssetId, toAssetType: 'AD_ACCOUNT', searchTerm: null,
    }, bizId);
    const edges = payload?.data?.fromAsset?.connectedAssets?.edges || [];
    return uniqBy(edges.map(e => {
      const node = e?.node || {};
      const id = String(node?.legacy_account_id||node?.assetID||'');
      return { id, assetId: String(node?.assetID||''), name: node?.assetName||'Untitled', label: `${node?.assetName||'Untitled'} (${id})` };
    }).filter(i => i.id), i => i.id).sort((a,b) => a.name.localeCompare(b.name));
  }

  /* ---- Single mode actions ---- */
  async function loadConnected() {
    const px = pxState.pixels.find(p => p.id === pxState.selectedPixelId);
    const token = ++connLoadToken;
    pxState.connectedAssets = []; pxState.connectedError = '';
    if (!px?.id) { render(); return; }
    if (!px.internalAssetId) {
      pxState.connectedError = pxState.pixelMappingError || 'Connected assets not available for this pixel on current page.';
      pxState.loadingConnectedAssets = false; render(); return;
    }
    pxState.loadingConnectedAssets = true; render();
    try {
      const assets = await fetchConnected(pxState.businessId, px.internalAssetId);
      if (token !== connLoadToken) return;
      pxState.connectedAssets = assets; pxState.connectedError = '';
    } catch (e) {
      if (token !== connLoadToken) return;
      pxState.connectedError = e.message; pxState.connectedAssets = [];
    } finally {
      if (token !== connLoadToken) return;
      pxState.loadingConnectedAssets = false; render();
    }
  }

  async function loadContext(bizId) {
    pxState.loadingContext = true; pxState.connectedAssets = []; pxState.connectedError = '';
    pxState.pixelMappingError = ''; pxState.businessId = bizId;
    setStatus('info', `Loading BM ${bizId}...`);
    try {
      const [businesses, pixels, accounts, internalAssets] = await Promise.all([
        fetchBusinesses().catch(() => []),
        fetchPixelsBm(bizId),
        fetchAccounts(bizId),
        fetchInternalPixels(bizId).catch(e => { pxState.pixelMappingError = e.message; return []; }),
      ]);
      pxState.businesses = businesses;
      pxState.accounts = accounts;
      pxState.pixels = mergePixels(uniqBy(pixels.filter(i => i.id), i => i.id).sort((a,b) => a.name.localeCompare(b.name)), internalAssets);
      pxState.selectedPixelId = pxState.pixels[0]?.id || '';
      pxState.selectedAccountId = accounts[0]?.id || '';
      if (!pxState.pixels.length) setStatus('error', 'No pixels found for this BM.');
      else if (!accounts.length) setStatus('error', 'No ad accounts found for this BM.');
      else setStatus('success', 'Data loaded.');
      await loadConnected();
    } catch (e) {
      pxState.pixels = []; pxState.accounts = []; pxState.connectedAssets = [];
      setStatus('error', e.message);
    } finally { pxState.loadingContext = false; render(); }
  }

  async function loadBusinessesOnly() {
    pxState.loadingBusinesses = true; setStatus('info', 'Loading business managers...');
    try {
      pxState.businesses = await fetchBusinesses();
      setStatus(pxState.businesses.length ? 'success' : 'info', pxState.businesses.length ? 'Select a BM to load its data.' : 'No business managers found.');
    } catch (e) { setStatus('error', e.message); }
    finally { pxState.loadingBusinesses = false; render(); }
  }

  async function sharePixelSingle() {
    if (!pxState.selectedPixelId || !pxState.selectedAccountId || !pxState.businessId) { setStatus('error', 'Select pixel and ad account first.'); return; }
    const alreadyConn = pxState.connectedAssets.some(a => a.id === pxState.selectedAccountId);
    if (alreadyConn) { setStatus('info', 'Already connected.'); return; }
    pxState.sharing = true; setStatus('info', 'Sharing...');
    try {
      await gFetch(`/${pxState.selectedPixelId}/shared_accounts`, { method: 'POST', body: { method: 'POST', business: pxState.businessId, account_id: pxState.selectedAccountId } });
      const px = pxState.pixels.find(p => p.id === pxState.selectedPixelId);
      const acc = pxState.accounts.find(a => a.id === pxState.selectedAccountId);
      setStatus('success', `Shared "${px?.label}" → "${acc?.label}"`);
      await loadConnected();
    } catch (e) { setStatus('error', e.message); }
    finally { pxState.sharing = false; render(); }
  }

  async function removeConnected(accountId) {
    const px = pxState.pixels.find(p => p.id === pxState.selectedPixelId);
    const asset = pxState.connectedAssets.find(a => a.id === accountId);
    if (!pxState.businessId || !px?.internalAssetId || !asset?.assetId) { setStatus('error', 'Cannot determine asset to remove.'); return; }
    if (pxState.removingIds.includes(accountId)) return;
    pxState.removingIds = [...pxState.removingIds, accountId]; render();
    try {
      await gqlFetch(GQL_REMOVE, {
        businessID: pxState.businessId, fromAssetID: px.internalAssetId,
        toAssetID: asset.assetId, connectedAssetTypes: ['AD_ACCOUNT','BUSINESS_RESOURCE_GROUP'],
      }, pxState.businessId);
      setStatus('success', `Removed ${asset.label} from ${px.label}.`);
      await loadConnected();
    } catch (e) { setStatus('error', e.message); }
    finally { pxState.removingIds = pxState.removingIds.filter(i => i !== accountId); render(); }
  }

  /* ---- Bulk mode actions ---- */
  async function loadBulkData() {
    pxState.scanning = true; pxState.bulkLog = []; pxState.bulkPixelIds = new Set(); pxState.bulkAccountIds = new Set();
    setStatus('info', 'Scanning all BMs for pixels and accounts...');

    const bizId = pxState.businessId || getBizId();
    try {
      let allPixels = [];

      /* 1. BM pixels + accounts */
      if (bizId) {
        const [bmPx, accs] = await Promise.all([fetchPixelsBm(bizId), fetchAccounts(bizId)]);
        pxState.accounts = accs;
        allPixels.push(...bmPx);
        bulkLog('info', `BM ${bizId}: ${bmPx.length} pixels, ${accs.length} accounts`);
      }

      /* 2. /me/adspixels */
      try {
        const mePx = await gFetchAll('/me/adspixels', { fields: 'id,name', limit: 200 });
        mePx.forEach(i => allPixels.push({ id: String(i?.id||''), name: i?.name||'Untitled', label: `${i?.name||'Untitled'} (${i?.id||''})`, source: 'me' }));
        if (mePx.length) bulkLog('info', `/me/adspixels: ${mePx.length} pixels`);
      } catch {}

      /* 3. Scan all ad accounts in parallel (finds No-BM pixels like Inspector does) */
      if (pxState.accounts.length) {
        setStatus('info', `Scanning ${pxState.accounts.length} ad accounts in parallel...`);
        const accResults = await Promise.all(
          pxState.accounts.map(acc =>
            gFetchAll(`/act_${acc.id}/adspixels`, { fields: 'id,name', limit: 200 })
              .then(list => list.map(i => ({ id: String(i?.id||''), name: i?.name||'Untitled', label: `${i?.name||'Untitled'} (${i?.id||''})`, source: `act:${acc.id}` })))
              .catch(() => [])
          )
        );
        const accPx = accResults.flat();
        allPixels.push(...accPx);
        const newCount = accPx.filter(p => !allPixels.slice(0, allPixels.length - accPx.length).some(e => e.id === p.id)).length;
        if (newCount) bulkLog('info', `Account scan: +${newCount} additional pixels found`);
      }

      pxState.pixels = uniqBy(allPixels.filter(i => i.id), i => i.id).sort((a,b) => a.name.localeCompare(b.name));
      bulkLog('success', `Total unique pixels: ${pxState.pixels.length}, accounts: ${pxState.accounts.length}`);
      setStatus('success', `Found ${pxState.pixels.length} pixels, ${pxState.accounts.length} accounts. Select and share.`);
    } catch (e) {
      bulkLog('error', e.message);
      setStatus('error', e.message);
    } finally { pxState.scanning = false; render(); }
  }

  function bulkLog(type, msg) {
    pxState.bulkLog.push({ type, msg, ts: new Date().toLocaleTimeString() });
    render();
  }

  async function loadCoverage() {
    if (!pxState.pixels.length) { setStatus('error', 'Scan pixels first.'); return; }
    pxState.coverageLoading = true; pxState.showCoverage = true;
    pxState.coverage = new Map(); render();

    const bizId = pxState.businessId || getBizId();
    const bmPixels = pxState.pixels.filter(p => p.source && p.source.startsWith('bm:') && p.internalAssetId);
    const noBmPixels = pxState.pixels.filter(p => p.source && p.source.startsWith('act:'));

    /* No-BM pixels: owner is the act in source */
    for (const p of noBmPixels) {
      const ownerId = p.source.replace('act:', '');
      pxState.coverage.set(p.id, [ownerId]);
    }

    /* /me pixels with no internal asset: unknown */
    for (const p of pxState.pixels.filter(p => p.source === 'me' && !p.internalAssetId)) {
      pxState.coverage.set(p.id, []);
    }

    /* BM pixels: fetch connected in parallel batches of 5 */
    const batchSize = 5;
    for (let i = 0; i < bmPixels.length; i += batchSize) {
      const batch = bmPixels.slice(i, i + batchSize);
      setStatus('info', `Loading coverage ${i + 1}–${Math.min(i + batchSize, bmPixels.length)} / ${bmPixels.length}...`);
      await Promise.all(batch.map(async p => {
        try {
          const connected = await fetchConnected(bizId, p.internalAssetId);
          pxState.coverage.set(p.id, connected.map(a => a.id));
        } catch {
          pxState.coverage.set(p.id, []);
        }
      }));
      render();
      if (i + batchSize < bmPixels.length) await sleep(600);
    }

    pxState.coverageLoading = false;
    setStatus('success', `Coverage loaded for ${pxState.coverage.size} pixels.`);
  }

  async function runBulkShare() {
    const pixIds = [...pxState.bulkPixelIds];
    const accIds = [...pxState.bulkAccountIds];
    if (!pixIds.length || !accIds.length) { setStatus('error', 'Select at least one pixel and one account.'); return; }

    const pairs = [];
    for (const pxId of pixIds) for (const accId of accIds) pairs.push({ pxId, accId });

    pxState.bulkRunning = true; pxState.bulkDone = 0; pxState.bulkTotal = pairs.length;
    pxState.bulkLog = [];
    bulkLog('info', `Starting bulk share: ${pixIds.length} pixels × ${accIds.length} accounts = ${pairs.length} pairs`);

    for (const { pxId, accId } of pairs) {
      const px  = pxState.pixels.find(p => p.id === pxId);
      const acc = pxState.accounts.find(a => a.id === accId);
      const pxLabel  = px?.name  || pxId;
      const accLabel = acc?.name || accId;
      try {
        const body = { method: 'POST', account_id: accId };
        if (pxState.businessId) body.business = pxState.businessId;
        await gFetch(`/${pxId}/shared_accounts`, { method: 'POST', body });
        bulkLog('success', `✓ ${pxLabel} → ${accLabel}`);
      } catch (e) {
        const msg = e.message || '';
        /* already shared is not a real error */
        if (msg.includes('already') || msg.includes('2200')) {
          bulkLog('info', `≈ ${pxLabel} → ${accLabel} (already connected)`);
        } else {
          bulkLog('error', `✗ ${pxLabel} → ${accLabel}: ${msg}`);
        }
      }
      pxState.bulkDone++;
      render();
      if (pxState.bulkDone < pairs.length) await sleep(RATE_MS);
    }

    const errCount = pxState.bulkLog.filter(l => l.type === 'error').length;
    const okCount  = pxState.bulkLog.filter(l => l.type === 'success').length;
    setStatus(errCount ? 'error' : 'success', `Done: ${okCount} shared, ${errCount} errors`);
    pxState.bulkRunning = false; render();
  }

  /* ---- Render ---- */
  const SC = { info: 'var(--accent)', success: 'var(--good)', error: 'var(--crit)' };
  const SI = { info: 'ℹ', success: '✓', error: '!' };

  function renderSingleMode() {
    const bizId = pxState.businessId;
    if (!bizId) {
      let body = '';
      if (pxState.loadingBusinesses) {
        body = `<div style="color:var(--txt);font-size:13px;padding:16px 0">Loading business managers...</div>`;
      } else if (!pxState.businesses.length) {
        body = `<div style="color:var(--txt);font-size:13px;padding:16px 0">No business managers found.</div>`;
      } else {
        body = pxState.businesses.map(biz => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--card);border:1px solid var(--bdr);border-radius:8px;margin-bottom:8px">
            <div>
              <div style="font-size:13px;font-weight:700;color:var(--txt)">${esc(biz.name)}</div>
              <div style="font-size:11px;color:var(--text-faint)">ID: ${esc(biz.id)}</div>
            </div>
            <button class="ar-btn ar-btn-primary ar-btn-sm" data-pxaction="open-biz" data-bizid="${esc(biz.id)}">Open</button>
          </div>
        `).join('');
      }
      return body + `<button class="ar-btn ar-btn-ghost ar-btn-sm" style="margin-top:8px" data-pxaction="reload-biz">↻ Refresh</button>`;
    }

    const alreadyConn = pxState.connectedAssets.some(a => a.id === pxState.selectedAccountId);
    const shareDisabled = pxState.sharing || pxState.loadingContext || !pxState.selectedPixelId || !pxState.selectedAccountId || alreadyConn;
    const pixOpts = pxState.pixels.map(p => `<option value="${esc(p.id)}" ${p.id===pxState.selectedPixelId?'selected':''}>${esc(p.label)}</option>`).join('') || '<option value="">No pixels</option>';
    const accOpts = pxState.accounts.map(a => { const c = a.status===1?'var(--good)':(a.status===2||a.status===101)?'var(--crit)':a.status?'var(--warn)':''; return `<option value="${esc(a.id)}" ${a.id===pxState.selectedAccountId?'selected':''} style="color:${c}">● ${esc(a.label)}</option>`; }).join('') || '<option value="">No accounts</option>';

    let connHtml = '';
    if (pxState.loadingConnectedAssets) connHtml = `<div style="font-size:12px;color:var(--text-faint);padding:6px 0">Loading...</div>`;
    else if (pxState.connectedError)    connHtml = `<div style="font-size:12px;color:var(--crit);padding:6px 0">${esc(pxState.connectedError)}</div>`;
    else if (!pxState.connectedAssets.length) connHtml = `<div style="font-size:12px;color:var(--text-faint);padding:6px 0">No connected accounts for this pixel.</div>`;
    else connHtml = pxState.connectedAssets.map(a => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:var(--bg);border:1px solid ${a.id===pxState.selectedAccountId?'var(--accent)':'var(--bdr)'};border-radius:6px;margin-bottom:5px">
        <div style="font-size:12px;color:var(--txt)">${esc(a.label)}${a.id===pxState.selectedAccountId?'<span style="margin-left:6px;font-size:10px;background:var(--accent)20;color:var(--accent);padding:2px 5px;border-radius:4px">selected</span>':''}</div>
        <button class="ar-btn ar-btn-sm" style="background:var(--crit)20;color:var(--crit);border:1px solid var(--crit)30;min-width:68px" data-pxaction="remove" data-accid="${esc(a.id)}" ${pxState.removingIds.includes(a.id)?'disabled':''}>
          ${pxState.removingIds.includes(a.id)?'…':'Remove'}
        </button>
      </div>
    `).join('');

    return `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <span class="ar-badge">BM: ${esc(bizId)}</span>
        <span class="ar-badge">Pixels: ${pxState.pixels.length}</span>
        <span class="ar-badge">Accounts: ${pxState.accounts.length}</span>
      </div>
      <div class="ar-field">
        <label class="ar-label">Pixel</label>
        <select class="ar-select" data-pxrole="pixel-select" ${pxState.loadingContext?'disabled':''}>${pixOpts}</select>
      </div>
      <div style="background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:10px 12px;margin:10px 0">
        <div style="font-size:12px;font-weight:700;color:var(--txt);margin-bottom:6px">Connected Accounts <span style="font-weight:400;color:var(--text-faint)">${pxState.loadingConnectedAssets?'…':pxState.connectedAssets.length+' total'}</span></div>
        ${connHtml}
      </div>
      <div class="ar-field">
        <label class="ar-label">Share to account</label>
        <select class="ar-select" data-pxrole="account-select" ${pxState.loadingContext?'disabled':''}>${accOpts}</select>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button class="ar-btn ar-btn-primary" data-pxaction="share" ${shareDisabled?'disabled':''}>${pxState.sharing?'Sharing…':alreadyConn?'Already connected':'Share'}</button>
        <button class="ar-btn ar-btn-ghost" data-pxaction="reload-ctx" ${pxState.loadingContext?'disabled':''}>↻ Refresh</button>
        <button class="ar-btn ar-btn-ghost" data-pxaction="back">← BM list</button>
      </div>
    `;
  }

  function renderBulkMode() {
    const logColors = { info: 'var(--text-faint)', success: 'var(--good)', error: 'var(--crit)' };
    const progress = pxState.bulkTotal ? Math.round(pxState.bulkDone / pxState.bulkTotal * 100) : 0;

    const pixRows = pxState.pixels.map(p => `
      <label style="display:flex;align-items:center;gap:7px;padding:5px 8px;border-radius:5px;cursor:pointer;font-size:12px;color:var(--txt);background:${pxState.bulkPixelIds.has(p.id)?'var(--accent-bg)':''}">
        <input type="checkbox" data-pxbulk="pixel" data-id="${esc(p.id)}" ${pxState.bulkPixelIds.has(p.id)?'checked':''} style="accent-color:var(--acc)">
        <span title="${esc(p.label)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${esc(p.label)}</span>
        <span style="font-size:10px;color:var(--text-faint);flex-shrink:0">${esc(p.source||'')}</span>
      </label>
    `).join('') || '<div style="font-size:12px;color:var(--text-faint);padding:8px">No pixels loaded. Click Scan first.</div>';

    const accRows = pxState.accounts.map(a => {
      const stDot = a.status===1?'var(--good)':(a.status===2||a.status===101)?'var(--crit)':a.status?'var(--warn)':'var(--text-faint)';
      const stTitle = ACC_STATUS[a.status]||(a.status?'Status '+a.status:'');
      return `
      <label style="display:flex;align-items:center;gap:7px;padding:5px 8px;border-radius:5px;cursor:pointer;font-size:12px;color:var(--txt);background:${pxState.bulkAccountIds.has(a.id)?'var(--accent-bg)':''}">
        <input type="checkbox" data-pxbulk="account" data-id="${esc(a.id)}" ${pxState.bulkAccountIds.has(a.id)?'checked':''} style="accent-color:var(--acc)">
        <span style="width:7px;height:7px;border-radius:50%;background:${stDot};flex-shrink:0" title="${stTitle}"></span>
        <span title="${esc(a.label)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${esc(a.label)}</span>
      </label>`;
    }).join('') || '<div style="font-size:12px;color:var(--text-faint);padding:8px">No accounts. Load a BM first.</div>';

    const logHtml = pxState.bulkLog.slice(-60).map(l => `
      <div style="font-size:11px;color:${logColors[l.type]||logColors.info};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
        <span style="opacity:.5">${esc(l.ts)}</span> ${esc(l.msg)}
      </div>
    `).join('');

    const scanDisabled     = pxState.scanning || pxState.bulkRunning;
    const shareDisabled    = pxState.bulkRunning || pxState.scanning || !pxState.bulkPixelIds.size || !pxState.bulkAccountIds.size;
    const coverageDisabled = pxState.coverageLoading || pxState.scanning || pxState.bulkRunning || !pxState.pixels.length;

    /* coverage table */
    let coverageHtml = '';
    if (pxState.showCoverage) {
      if (pxState.coverageLoading) {
        coverageHtml = `<div style="font-size:12px;color:var(--text-faint);padding:10px 0">Loading coverage...</div>`;
      } else if (pxState.coverage && pxState.coverage.size) {
        /* build account index for name lookup */
        const accById = new Map(pxState.accounts.map(a => [a.id, a.name]));

        const rows = pxState.pixels.map(p => {
          const connIds = pxState.coverage.get(p.id);
          let cell = '';
          if (connIds === undefined) {
            cell = `<span style="color:var(--text-faint);font-size:11px">—</span>`;
          } else if (!connIds.length) {
            cell = `<span style="color:var(--warn);font-size:11px">None</span>`;
          } else {
            cell = connIds.map(id => {
              const name = accById.get(id) || id;
              return `<span style="display:inline-block;background:var(--accent-bg);color:var(--accent);border-radius:4px;padding:1px 6px;font-size:10px;margin:1px 2px 1px 0;white-space:nowrap" title="${esc(id)}">${esc(name)}</span>`;
            }).join('');
          }
          const isNoBm = p.source && p.source.startsWith('act:');
          const srcBadge = isNoBm
            ? `<span style="font-size:10px;background:var(--warn-bg);color:var(--warn);border-radius:4px;padding:1px 5px">No BM</span>`
            : `<span style="font-size:10px;background:var(--accent-bg);color:var(--accent);border-radius:4px;padding:1px 5px">BM</span>`;
          return `<tr>
            <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);white-space:nowrap">
              <div style="font-size:12px;font-weight:600;color:var(--txt)">${esc(p.name)}</div>
              <div style="font-size:10px;color:var(--text-faint)">${esc(p.id)}</div>
            </td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--bdr)">${srcBadge}</td>
            <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px">${cell}</td>
          </tr>`;
        }).join('');

        coverageHtml = `
          <div style="margin-bottom:10px">
            <div style="font-size:12px;font-weight:700;color:var(--txt);margin-bottom:6px">📋 Coverage — pixels × accounts</div>
            <div style="overflow:auto;max-height:280px;background:var(--card);border:1px solid var(--bdr);border-radius:8px">
              <table style="width:100%;border-collapse:collapse">
                <thead>
                  <tr style="background:var(--bg)">
                    <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Pixel</th>
                    <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Type</th>
                    <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Connected Ad Accounts</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </div>`;
      }
    }

    return `
      <!-- toolbar -->
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
        <button class="ar-btn ar-btn-primary ar-btn-sm" data-pxaction="bulk-scan" ${scanDisabled?'disabled':''}>${pxState.scanning?'Scanning…':'🔍 Scan'}</button>
        <button class="ar-btn ar-btn-ghost ar-btn-sm ${pxState.showCoverage?'ar-btn-primary':''}" data-pxaction="coverage-toggle" ${coverageDisabled&&!pxState.showCoverage?'disabled':''}>
          ${pxState.coverageLoading?'Loading…':'📋 Coverage'}
        </button>
        <button class="ar-btn ar-btn-ghost ar-btn-sm" data-pxaction="bulk-sel-all-px">All pixels</button>
        <button class="ar-btn ar-btn-ghost ar-btn-sm" data-pxaction="bulk-none-px">None</button>
        <button class="ar-btn ar-btn-ghost ar-btn-sm" data-pxaction="bulk-sel-all-acc">All accounts</button>
        <button class="ar-btn ar-btn-ghost ar-btn-sm" data-pxaction="bulk-none-acc">None</button>
      </div>

      ${coverageHtml}

      <!-- two-column layout -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px">
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--txt);margin-bottom:6px">
            Pixels <span style="font-weight:400;color:var(--text-faint)">${pxState.bulkPixelIds.size} selected / ${pxState.pixels.length} total</span>
          </div>
          <div style="max-height:240px;overflow:auto;background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:6px">${pixRows}</div>
        </div>
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--txt);margin-bottom:6px">
            Ad Accounts <span style="font-weight:400;color:var(--text-faint)">${pxState.bulkAccountIds.size} selected / ${pxState.accounts.length} total</span>
          </div>
          <div style="max-height:240px;overflow:auto;background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:6px">${accRows}</div>
        </div>
      </div>

      <!-- share button + progress -->
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
        <button class="ar-btn ar-btn-primary" data-pxaction="bulk-share" ${shareDisabled?'disabled':''}>
          ${pxState.bulkRunning?`Sharing… ${pxState.bulkDone}/${pxState.bulkTotal}`:`▶ Share ${pxState.bulkPixelIds.size}px × ${pxState.bulkAccountIds.size}acc`}
        </button>
        ${pxState.bulkTotal ? `<div style="flex:1;min-width:100px;background:var(--bdr);border-radius:4px;height:6px"><div style="background:var(--acc);width:${progress}%;height:100%;border-radius:4px;transition:width .3s"></div></div><span style="font-size:11px;color:var(--text-faint)">${progress}%</span>` : ''}
      </div>

      <!-- log -->
      ${pxState.bulkLog.length ? `
        <div style="background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:8px 10px;max-height:160px;overflow:auto;font-family:var(--font-mono)">
          ${logHtml}
        </div>
      ` : ''}
    `;
  }

  function render() {
    const isBulk = pxState.mode === 'bulk';
    container.innerHTML = `
      <div style="padding:6px 0">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          <h3 style="margin:0;font-size:15px;font-weight:700;color:var(--txt)">🔗 Pixel Manager</h3>
          <button class="ar-btn ar-btn-sm ${isBulk?'ar-btn-primary':'ar-btn-ghost'}" data-pxaction="toggle-bulk">
            ${isBulk?'⚡ Bulk mode':'⚡ Bulk mode'}
          </button>
        </div>
        ${isBulk ? renderBulkMode() : renderSingleMode()}
        <div style="margin-top:12px;padding:9px 12px;border-radius:8px;border:1px solid;font-size:12px;line-height:1.5;color:${SC[pxState.status.type]||SC.info};background:${SC[pxState.status.type]||SC.info}18;border-color:${SC[pxState.status.type]||SC.info}30">
          ${SI[pxState.status.type]||'i'} ${esc(pxState.status.text)}
        </div>
      </div>
    `;

    /* single mode events */
    container.querySelectorAll('[data-pxaction]').forEach(el => {
      el.addEventListener('click', async () => {
        const a = el.getAttribute('data-pxaction');
        if (a === 'toggle-bulk')    { pxState.mode = pxState.mode === 'bulk' ? 'single' : 'bulk'; render(); }
        if (a === 'open-biz')       { await loadContext(el.getAttribute('data-bizid')); }
        if (a === 'reload-biz')     { await loadBusinessesOnly(); }
        if (a === 'reload-ctx')     { await loadContext(pxState.businessId); }
        if (a === 'share')          { await sharePixelSingle(); }
        if (a === 'remove')         { await removeConnected(el.getAttribute('data-accid')); }
        if (a === 'back')           { pxState.businessId = ''; pxState.pixels = []; pxState.accounts = []; pxState.connectedAssets = []; setStatus('info', 'Select a BM.'); render(); }
        /* bulk */
        if (a === 'bulk-scan')      { await loadBulkData(); }
        if (a === 'bulk-share')     { await runBulkShare(); }
        if (a === 'coverage-toggle') {
          if (!pxState.showCoverage || !pxState.coverage) { await loadCoverage(); }
          else { pxState.showCoverage = !pxState.showCoverage; render(); }
        }
        if (a === 'bulk-sel-all-px')  { pxState.pixels.forEach(p => pxState.bulkPixelIds.add(p.id)); render(); }
        if (a === 'bulk-none-px')     { pxState.bulkPixelIds.clear(); render(); }
        if (a === 'bulk-sel-all-acc') { pxState.accounts.forEach(a => pxState.bulkAccountIds.add(a.id)); render(); }
        if (a === 'bulk-none-acc')    { pxState.bulkAccountIds.clear(); render(); }
      });
    });

    container.querySelectorAll('[data-pxrole]').forEach(el => {
      el.addEventListener('change', async () => {
        const role = el.getAttribute('data-pxrole');
        if (role === 'pixel-select')   { pxState.selectedPixelId = el.value; await loadConnected(); }
        if (role === 'account-select') { pxState.selectedAccountId = el.value; render(); }
      });
    });

    // Searchable wrapper for account select (pixel list is usually small).
    // render() rebuilds innerHTML on each call, so new <select> elements get
    // a fresh search input each time — no need to track previous state.
    const accSel = container.querySelector('[data-pxrole="account-select"]');
    if (accSel && accSel.options.length > 1) {
      makeSearchableSelect(accSel, { placeholder: 'Search account by name or ID...' });
    }

    container.querySelectorAll('[data-pxbulk]').forEach(el => {
      el.addEventListener('change', () => {
        const type = el.getAttribute('data-pxbulk');
        const id   = el.getAttribute('data-id');
        const set  = type === 'pixel' ? pxState.bulkPixelIds : pxState.bulkAccountIds;
        el.checked ? set.add(id) : set.delete(id);
        render();
      });
    });

    /* v25.16: token block lives outside render() (keeps its rows) — re-attach, refresh the "(N)" counter */
    container.firstElementChild.appendChild(emHost);
    emHost.__emRefresh();
  }

  /* v25.16: CAPI token from Events Manager for the selected pixel (single) / ticked pixels (bulk) */
  const emHost = document.createElement('div');
  mountEmToken(emHost, {
    getBizId:  () => pxState.businessId,
    getPixels: () => {
      const name = new Map(pxState.pixels.map(p => [p.id, p.name]));
      const ids  = pxState.mode === 'bulk' ? [...pxState.bulkPixelIds] : (pxState.selectedPixelId ? [pxState.selectedPixelId] : []);
      return ids.map(id => ({ id, name: name.get(id) || '' }));
    },
  });

  /* ---- Init ---- */
  const bizId = getBizId();
  pxState.businessId = bizId;
  render();
  if (bizId) { loadContext(bizId); } else { loadBusinessesOnly(); }
}

/* -------------------- EVENTS MANAGER TOKEN (CAPI) -------------------- */
// v25.16 — CAPI token straight from the Events Manager page (Yellow Web trick, t.me/yellow_web/3762):
// FB inlines a session token `EAA…ZDZD` into the Events Manager HTML, so a pixel without a BM
// (no system-user token) still gets one. Same regex as the console one-liner
//   document.documentElement.innerHTML.match(/EAA[A-Za-z0-9_-]{40,500}ZDZD/)[0]
// Source order per pixel: the current page DOM (when we ARE on Events Manager) -> fetch of the pixel's
// Events Manager page with the user's cookies. The token never leaves the browser: not stored, not logged
// (REQLOG gets paths only), shown masked, copied on click. Check = debug_token + a pixel read, no writes.
function mountEmToken(host, opts) {
  opts = opts || {};
  const RE   = /EAA[A-Za-z0-9_-]{40,500}ZDZD/;
  const EM   = 'https://business.facebook.com/events_manager2/list/pixel/';
  const onEm = /events_manager/.test(location.pathname);
  const st   = { busy: false, stop: false, rows: [], note: '', copied: -1, copiedAll: false };

  const pageId = () => (location.pathname.match(/\/(?:pixel|dataset)\/(\d+)/) || location.search.match(/[?&](?:selected_pixel_id|dataset_id|pixel_id)=(\d+)/) || [])[1] || '';
  const mask   = t => t.slice(0, 8) + '…' + t.slice(-8) + ' (' + t.length + ')';

  function targets() {
    const list = (opts.getPixels ? opts.getPixels() : []).filter(p => p && p.id);
    if (list.length) return list;
    return onEm ? [{ id: pageId(), name: 'текущая страница' }] : [];
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;opacity:0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }

  async function readToken(p) {
    if (onEm && (!p.id || p.id === pageId())) {
      const m = document.documentElement.innerHTML.match(RE);
      if (m) return { token: m[0], via: 'page' };
    }
    if (!p.id) throw new Error('на странице токена нет, ID пикселя не определён');
    const biz = opts.getBizId ? opts.getBizId() : '';
    const t0 = performance.now();
    const res = await fetch(EM + p.id + (biz ? '?business_id=' + biz : ''), { credentials: 'include' });
    const html = await res.text();
    REQLOG('GET', '/events_manager2/list/pixel/' + p.id, res.ok, performance.now() - t0, res.ok ? '' : 'HTTP ' + res.status);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const m = html.match(RE);
    if (!m) throw new Error('в HTML страницы токена нет — открой Events Manager этого пикселя и запусти панель там');
    return { token: m[0], via: 'fetch' };
  }

  async function run() {
    const list = targets();
    if (!list.length || st.busy) return;
    st.busy = true; st.stop = false; st.rows = []; st.note = '';
    render();
    for (let i = 0; i < list.length && !st.stop; i++) {
      const p = list[i];
      st.note = 'Читаю ' + (i + 1) + '/' + list.length + '…'; render();
      const row = { pixelId: p.id || '', name: p.name || '' };
      try { Object.assign(row, await readToken(p)); } catch (e) { row.err = e.message || String(e); }
      st.rows.push(row);
      if (i < list.length - 1 && !st.stop) await sleep(1500);
    }
    const ok = st.rows.filter(r => r.token), uniq = new Set(ok.map(r => r.token)).size;
    st.note = st.stop ? 'Остановлено.' : ok.length
      ? 'Токенов: ' + ok.length + '/' + st.rows.length + (uniq === 1 && ok.length > 1 ? ' — один и тот же на все пиксели' : '') + '.'
      : 'Токен не получен.';
    st.busy = false; render();
  }

  async function check(i) {
    const r = st.rows[i]; if (!r || !r.token) return;
    r.chk = 'проверяю…'; render();
    const g = async (path, params) => {
      const u = new URL('https://graph.facebook.com/' + CONFIG.VERSION + '/' + path);
      Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
      u.searchParams.set('access_token', r.token);
      const t0 = performance.now();
      const j = await (await fetch(u)).json();   // no cookies on purpose: proves the token works on its own
      REQLOG('GET', '/' + path, !j.error, performance.now() - t0, j.error && j.error.message);
      return j;
    };
    try {
      const d = (await g('debug_token', { input_token: r.token })).data || {};
      const exp = d.expires_at ? new Date(d.expires_at * 1000).toLocaleString() : 'never';
      let msg = (d.is_valid ? '✓ valid' : '✗ invalid') + ' · ' + (d.type || '?') + ' · expires: ' + exp
        + ' · scopes: ' + ((d.scopes || []).length) + ((d.scopes || []).some(s => /ads_management|business_management/.test(s)) ? ' (ads/bm)' : '');
      if (r.pixelId) { const px = await g(r.pixelId, { fields: 'id,name' }); msg += ' · pixel: ' + (px.error ? '✗ ' + px.error.message : '✓ read'); }
      r.chk = msg;
    } catch (e) { r.chk = '✗ ' + (e.message || e); }
    render();
  }

  function render() {
    const n = targets().length;
    const rowsHtml = st.rows.map((r, i) => `
      <div style="padding:7px 10px;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;margin-bottom:5px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <div style="min-width:0">
            <div style="font-size:12px;color:var(--txt);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.name || 'pixel')} <span style="color:var(--text-faint)">${escapeHtml(r.pixelId)}</span></div>
            <div style="font-size:11px;font-family:var(--font-mono);color:${r.token ? 'var(--good)' : 'var(--crit)'}">${r.token ? escapeHtml(mask(r.token)) + ' · ' + r.via : '✗ ' + escapeHtml(r.err)}</div>
            ${r.chk ? `<div style="font-size:11px;color:var(--text-faint);margin-top:2px">${escapeHtml(r.chk)}</div>` : ''}
          </div>
          ${r.token ? `<div style="display:flex;gap:5px;flex-shrink:0">
            <button class="ar-btn ar-btn-ghost ar-btn-sm" data-em="copy" data-i="${i}">${st.copied === i ? '✓ Copied' : 'Copy'}</button>
            <button class="ar-btn ar-btn-ghost ar-btn-sm" data-em="check" data-i="${i}">Check</button>
          </div>` : ''}
        </div>
      </div>`).join('');
    const anyTok = st.rows.some(r => r.token);
    host.innerHTML = `
      <div style="margin-top:14px;padding:10px 12px;background:var(--card);border:1px solid var(--bdr);border-radius:8px">
        <div style="font-size:12px;font-weight:700;color:var(--txt);margin-bottom:4px">🔑 CAPI token — Events Manager</div>
        <div style="font-size:11px;color:var(--text-faint);line-height:1.5;margin-bottom:8px">Токен сессии аккаунта (без BM). Падает при логауте, смене пароля, чекпойнте. Не отдавай сторонним сервисам.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:${rowsHtml || st.note ? 8 : 0}px">
          <button class="ar-btn ar-btn-primary ar-btn-sm" data-em="run" ${n && !st.busy ? '' : 'disabled'}>${st.busy ? 'Читаю…' : '🔑 Get token' + (n ? ' (' + n + ')' : '')}</button>
          ${st.busy ? '<button class="ar-btn ar-btn-ghost ar-btn-sm" data-em="stop">■ Stop</button>' : ''}
          ${anyTok ? `<button class="ar-btn ar-btn-ghost ar-btn-sm" data-em="copyall">${st.copiedAll ? '✓ Copied' : '⧉ Copy all (pixel ⇥ token)'}</button>` : ''}
        </div>
        ${!n && !st.rows.length ? '<div style="font-size:11px;color:var(--text-faint)">Выбери пиксель выше — или открой Events Manager пикселя и запусти панель там.</div>' : ''}
        ${rowsHtml}
        ${st.note ? `<div style="font-size:11px;color:var(--text-faint)">${escapeHtml(st.note)}</div>` : ''}
      </div>`;
    host.querySelectorAll('[data-em]').forEach(el => el.addEventListener('click', async () => {
      const a = el.getAttribute('data-em'), i = +el.getAttribute('data-i');
      if (a === 'run')   run();
      if (a === 'stop')  { st.stop = true; }
      if (a === 'check') check(i);
      if (a === 'copy' || a === 'copyall') {
        const text = a === 'copy' ? st.rows[i].token : st.rows.filter(r => r.token).map(r => r.pixelId + '\t' + r.token).join('\n');
        const ok = await copy(text);
        st.copied = a === 'copy' && ok ? i : -1; st.copiedAll = a === 'copyall' && ok;
        st.note = ok ? '' : 'Буфер обмена недоступен — токен не скопирован.';
        render();
        setTimeout(() => { st.copied = -1; st.copiedAll = false; render(); }, 1600);
      }
    }));
  }

  host.__emRefresh = render;
  render();
}

/* -------------------- OPERATIONS -------------------- */
function mountOperations(container) {
  container.innerHTML = '';

  const GRAPH_VER = CONFIG.VERSION;
  let opsToken = TOKEN;  // becomes the bootloader token on pages without __accessToken
  const ACC_STATUS = {
    1:'ACTIVE', 2:'DISABLED', 3:'UNSETTLED', 7:'PENDING_RISK_REVIEW',
    8:'PENDING_SETTLEMENT', 9:'IN_GRACE_PERIOD', 100:'PENDING_CLOSURE',
    101:'CLOSED', 201:'ANY_ACTIVE', 202:'ANY_CLOSED'
  };

  /* shared helpers */
  function esc(v) { return String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  async function apiFetch(path, opts = {}) {
    const method = opts.method || 'GET';
    const isFull = /^https?:\/\//i.test(path);
    const url = isFull ? new URL(path) : new URL(`https://graph.facebook.com/${GRAPH_VER}/${path.replace(/^\/+/,'')}`);
    if (!isFull) {
      Object.entries(opts.params||{}).forEach(([k,v]) => { if (v!=null&&v!=='') url.searchParams.set(k,v); });
      url.searchParams.set('access_token', opsToken);
    }
    const fo = { method, credentials:'include', headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'} };
    if (opts.body) { const b=new URLSearchParams(); Object.entries(opts.body).forEach(([k,v])=>{if(v!=null)b.append(k,v);}); fo.body=b; }
    const t0 = performance.now();
    const res = await fetch(url.toString(), fo);
    const json = await res.json();
    const bad = !res.ok || !!json?.error;
    REQLOG(method, url.pathname, !bad, performance.now() - t0, json?.error?.message);  // v25.12
    if (bad) throw new Error(json?.error?.message||`API error (${res.status})`);
    return json;
  }

  async function apiAll(path, params={}) {
    const rows=[]; let next=path; let np=params;
    while(next){ const p=await apiFetch(next,{params:np}); rows.push(...(p?.data||[])); next=p?.paging?.next||''; np={}; }
    return rows;
  }

  function getBizId() {
    try {
      const ctx = require('BusinessUnifiedNavigationContext');
      if (ctx && ctx.businessID) return String(ctx.businessID);
    } catch {}
    try { const p=new URL(window.location.href).searchParams.get('business_id'); if(p) return p; } catch {}
    return String(window.location.href).match(/[?&#]business_id=(\d+)/)?.[1]||'';
  }

  function currentAdAccountId() {
    let id = '';
    try { id = require('BusinessUnifiedNavigationContext').adAccountID || ''; } catch {}
    if (!id) id = location.href.match(/[?&]act=(\d+)/)?.[1] || '';
    return String(id).replace(/^act_/,'');
  }

  /* fallback token loader for environments without global TOKEN (BM Invite uses this) */
  async function getInviteToken() {
    if (TOKEN) return TOKEN;
    try {
      const res = await fetch('https://business.facebook.com/ajax/bootloader-endpoint/?modules=AdsCanvasComposerDialog.react&__a=1', {credentials:'include'});
      const txt = await res.text();
      return txt.match(/"access_token":"(EAAI[^"]+)"/)?.[1] || '';
    } catch { return ''; }
  }

  const MAIL_SERVICES = [
    { id:'smvmail',   label:'smvmail.com',       domain:'smvmail.com',       inboxUrl:e=>`https://smvmail.com/email/inbox?email=${encodeURIComponent(e)}` },
    { id:'dropinbox', label:'fviadropinbox.com', domain:'fviadropinbox.com', inboxUrl:e=>`https://fviadropinbox.com/inbox/${encodeURIComponent(e.split('@')[0])}` },
  ];

  function exportCsv(rows, filename) {
    const csv = rows.map(r => r.map(c => `"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
    a.download = filename; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href), 5000);
  }

  /* ---- shared account cache ---- */
  let OPS_ACCOUNTS_CACHE = [];
  let OPS_ACCOUNTS_LOADING = false;

  function parseAccounts(items) {
    const seen = new Set();
    return items
      .filter(a=>{ const id=String(a.account_id||a.id||'').replace(/^act_/,''); if(!id||seen.has(id))return false; seen.add(id); return true; })
      .map(a=>{ const id=String(a.account_id||a.id||'').replace(/^act_/,''); return {id, name:a.name||'Untitled', status:a.account_status, currency:a.currency||'USD', label:`${a.name||'Untitled'} (${id})`}; })
      .sort((a,b)=>a.name.localeCompare(b.name));
  }

  async function loadOpsAccounts(force) {
    if (OPS_ACCOUNTS_LOADING) return;
    if (!force && OPS_ACCOUNTS_CACHE.length) { setStatus('success', `${OPS_ACCOUNTS_CACHE.length} accounts loaded.`); render(); return; }
    OPS_ACCOUNTS_LOADING = true;
    setStatus('info','Loading accounts...');
    render();
    try {
      /* BM and Billing pages may have no __accessToken — same fallback as BM Invite */
      const token = opsToken || await getInviteToken();
      if (!token) throw new Error('No access token on this page — type the account ID by hand.');
      opsToken = token;
      const items = await apiAll('/me/adaccounts', {fields:'id,account_id,name,currency,account_status', limit:200});
      OPS_ACCOUNTS_CACHE = parseAccounts(items);
      setStatus('success', `${OPS_ACCOUNTS_CACHE.length} accounts loaded.`);
    } catch(e) { setStatus('error', e.message); }
    finally { OPS_ACCOUNTS_LOADING = false; render(); }
  }

  /* ---- sub-tab state ---- */
  const ops = {
    tab: 'bm-invite',  /* bm-invite | pause | zombies | audiences */

    /* pause/resume */
    pauseAccFilter: '',
    pausePattern: '',
    pauseAction: 'PAUSED',
    pauseLevel: 'campaign',
    pausePreview: [],
    pausePreviewSel: new Set(),
    pauseLoadingAccounts: false,
    pauseRunning: false,
    pauseLog: [],

    /* zombies */
    zombieDays: 7,
    zombieMinSpend: 5,
    zombies: [],
    zombieLoading: false,
    zombiePausingAll: false,

    /* audiences */
    audList: [],
    audLoading: false,
    audSearch: '',

    /* bm bulk invite */
    invToken: '',
    invBmId: '',
    invEmails: '',
    invRole: 'admin',
    invMailService: 'smvmail',
    invRunning: false,
    invLog: [],
    invResult: null,
    invInited: false,

    /* bm link (ad account -> BM) */
    linkBmId: getBizId(),
    linkIds: '',
    linkRunning: false,
    linkLog: [],

    /* add card — kept in memory only, never in localStorage or logs */
    cardAcc: currentAdAccountId(),
    cardName: '',
    cardNumber: '',
    cardMonth: '',
    cardYear: '',
    cardCvc: '',
    cardCountry: '',
    cardDocId: '',
    cardRunning: false,
    cardLog: [],

    /* account dropdown: which one is open ('link' | 'card') and its search text */
    pickOpen: '',
    pickQuery: '',

    status: { type:'info', text:'Select a tool.' },
  };

  function setStatus(type, text) { ops.status={type,text}; render(); }
  function addLog(arr, type, msg) { arr.push({type,msg,ts:new Date().toLocaleTimeString()}); render(); }
  const SC = {info:'var(--accent)',success:'var(--good)',error:'var(--crit)',warning:'var(--warn)'};
  const SI = {info:'ℹ',success:'✓',error:'!',warning:'⚠'};

  function logHtml(arr) {
    return arr.slice(-80).map(l=>`<div style="font-size:11px;color:${SC[l.type]||SC.info};white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span style="opacity:.5">${esc(l.ts)}</span> ${esc(l.msg)}</div>`).join('');
  }

  /* Fetch ALL accounts across ALL BMs + personal — shared by all Ops tools */
  async function fetchAllAccountsFlat(fields = 'id,account_id,name') {
    const rows = [];
    /* 1. all BMs */
    let businesses = [];
    try { businesses = await apiAll('/me/businesses', {fields:'id,name',limit:200}); } catch {}
    try {
      const p = await apiFetch('/me', {params:{fields:'businesses{id,name}'}});
      (p?.businesses?.data||[]).forEach(b => businesses.push(b));
    } catch {}
    const seenBiz = new Set();
    businesses = businesses.filter(b => { if(!b.id||seenBiz.has(b.id))return false; seenBiz.add(b.id); return true; });

    await Promise.all(businesses.map(async biz => {
      await Promise.all(['owned_ad_accounts','client_ad_accounts'].map(async edge => {
        try {
          const items = await apiAll(`/${biz.id}/${edge}`, {fields, limit:200});
          items.forEach(a => rows.push({...a, _bm_id:biz.id, _bm_name:biz.name}));
        } catch {}
      }));
    }));

    /* 2. personal /me/adaccounts (catches accounts not in any BM) */
    try {
      const personal = await apiAll('/me/adaccounts', {fields, limit:200});
      personal.forEach(a => rows.push({...a, _bm_id:'', _bm_name:'No BM'}));
    } catch {}

    /* dedupe by numeric account id */
    const seen = new Set();
    return rows.filter(a => {
      const id = String(a.account_id||a.id||'').replace(/^act_/,'');
      if (!id||seen.has(id)) return false;
      seen.add(id); return true;
    }).map(a => ({
      ...a,
      _id: String(a.account_id||a.id||'').replace(/^act_/,''),
      _name: a.name||'Untitled',
    }));
  }

  /* ==================== BULK PAUSE / RESUME ==================== */
  async function loadPauseAccounts() { await loadOpsAccounts(); }

  async function buildPausePreview() {
    const accounts = OPS_ACCOUNTS_CACHE;
    if (!ops.pausePattern.trim()||!accounts.length) { ops.pausePreview=[]; ops.pausePreviewSel=new Set(); render(); return; }
    setStatus('info',`Scanning ${accounts.length} accounts...`); render();
    const pattern = ops.pausePattern.trim().toLowerCase();
    const edge = ops.pauseLevel==='campaign' ? 'campaigns' : ops.pauseLevel==='adset' ? 'adsets' : 'ads';
    const results=[];
    await Promise.all(accounts.map(async acc=>{
      try {
        const items = await apiAll(`/act_${acc.id}/${edge}`,{fields:'id,name,status',limit:200});
        items.filter(i=>(i.name||'').toLowerCase().includes(pattern) && i.status!==ops.pauseAction)
          .forEach(i=>results.push({accId:acc.id,accName:acc.name,id:i.id,name:i.name,currentStatus:i.status,level:ops.pauseLevel}));
      } catch {}
    }));
    ops.pausePreview = results.sort((a,b)=>a.accName.localeCompare(b.accName)||a.name.localeCompare(b.name));
    ops.pausePreviewSel = new Set(results.map(i=>i.id));
    setStatus(results.length?'info':'success', results.length?`Found ${results.length} matching items. Review and confirm.`:'No matching items found.');
    render();
  }

  async function runBulkPause() {
    const toApply = ops.pausePreview.filter(i=>ops.pausePreviewSel.has(i.id));
    if (!toApply.length) return;
    ops.pauseRunning=true; ops.pauseLog=[]; render();
    addLog(ops.pauseLog,'info',`Setting ${ops.pauseAction} on ${toApply.length} items...`);
    for (const item of toApply) {
      try {
        await apiFetch(`/${item.id}`,{method:'POST',body:{status:ops.pauseAction}});
        addLog(ops.pauseLog,'success',`✓ [${item.level}] ${item.name} (${item.accName})`);
      } catch(e) { addLog(ops.pauseLog,'error',`✗ ${item.name}: ${e.message}`); }
      await sleep(300);
    }
    const ok=ops.pauseLog.filter(l=>l.type==='success').length;
    const err=ops.pauseLog.filter(l=>l.type==='error').length;
    setStatus(err?'error':'success',`Done: ${ok} updated, ${err} errors.`);
    ops.pauseRunning=false; ops.pausePreview=[]; ops.pausePreviewSel=new Set(); render();
  }

  /* =============== BM BULK INVITE =============== */

  async function ensureInviteInited() {
    if (ops.invInited) return;
    ops.invInited = true;
    ops.invToken = await getInviteToken();
    ops.invBmId  = getBizId();
    render();
  }

  async function runBulkInvite() {
    const emails = ops.invEmails.split('\n').map(e=>e.trim()).filter(e=>e.includes('@')&&e.includes('.'));
    if (!emails.length) { ops.invResult={type:'error',msg:'No valid emails.'}; render(); return; }
    if (!ops.invToken)  { ops.invResult={type:'error',msg:'Token not loaded — open Ads Manager / Business Manager in this tab.'}; render(); return; }
    if (!ops.invBmId)   { ops.invResult={type:'error',msg:'BM ID not found — open Business Manager (URL must contain business_id=…).'}; render(); return; }

    ops.invRunning = true; ops.invLog = []; ops.invResult = null; render();

    const isAdmin = ops.invRole === 'admin';
    const roles = isAdmin
      ? '["DEFAULT","MANAGE","DEVELOPER","EMPLOYEE","ASSET_MANAGE","ASSET_VIEW","PEOPLE_MANAGE","PEOPLE_VIEW","PARTNERS_VIEW","PARTNERS_MANAGE","PROFILE_MANAGE"]'
      : '["EMPLOYEE"]';
    let ok = 0, fail = 0;
    const inviteLog = (msg, t='info') => addLog(ops.invLog, t, msg);
    inviteLog(`Starting: ${emails.length} invites as ${isAdmin?'Admin':'Employee'}`);

    for (let i = 0; i < emails.length; i++) {
      const email = emails[i];
      inviteLog(`[${i+1}/${emails.length}] → ${email}`);
      try {
        const url = `https://graph.facebook.com/${GRAPH_VER}/${ops.invBmId}/business_users?access_token=${ops.invToken}`;
        const body = new URLSearchParams({
          brandId: ops.invBmId, email,
          invite_origin: 'BM_INVITE_USER_FLOW',
          method: 'post', roles, suppress_http_code: '1',
        });
        const res = await fetch(url, {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body, credentials:'include'});
        const json = await res.json();
        const success = json && !json.error && !json.errors && (JSON.stringify(json).includes('PENDING') || json.id);
        if (success) { inviteLog(`✓ Sent: ${email}`, 'success'); ok++; }
        else {
          const errMsg = json?.error?.message || json?.error?.error_user_msg || JSON.stringify(json).slice(0,120);
          inviteLog(`✗ Failed: ${email} → ${errMsg}`, 'error');
          fail++;
        }
      } catch(e) { inviteLog(`✗ Error: ${email} → ${e.message}`, 'error'); fail++; }
      await sleep(1200 + Math.random() * 1200);
    }

    ops.invRunning = false;
    ops.invResult = { type: ok >= fail ? 'success' : 'error', msg: `Done: ${ok} success / ${fail} failed` };
    setStatus(fail?'warning':'success', `BM invites: ${ok} ok / ${fail} fail`);
    render();
  }

  function renderBmInvite() {
    /* lazy bootstrap on first render of this tab */
    ensureInviteInited();
    const svc = MAIL_SERVICES.find(s => s.id === ops.invMailService) || MAIL_SERVICES[0];
    const svcRow = MAIL_SERVICES.map(s => `
      <button class="ar-btn ${ops.invMailService===s.id?'ar-btn-primary':'ar-btn-ghost'}" data-opsact="inv-svc-${s.id}" style="flex:1;font-size:12px;padding:7px 10px">${esc(s.label)}</button>
    `).join('');

    const result = ops.invResult ? `
      <div style="margin-top:12px;padding:10px 14px;border-radius:8px;font-size:13px;font-weight:600;background:${ops.invResult.type==='success'?'var(--good-bg)':'var(--crit-bg)'};color:${ops.invResult.type==='success'?'var(--good)':'var(--crit)'};border:1px solid ${ops.invResult.type==='success'?'var(--good-bg)':'var(--crit-bg)'}">
        ${esc(ops.invResult.msg)}
      </div>` : '';

    const log = ops.invLog.length ? `
      <div style="margin-top:10px;padding:8px 10px;border-radius:6px;background:rgba(0,0,0,.2);border:1px solid var(--bdr);max-height:200px;overflow-y:auto;font-family:monospace">${logHtml(ops.invLog)}</div>` : '';

    const tokenColor = ops.invToken ? 'var(--good)' : 'var(--crit)';
    const bmColor    = ops.invBmId  ? 'var(--good)' : 'var(--crit)';

    return `
      <div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap">
        <div style="flex:1;min-width:320px">
          <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
            <span style="background:${tokenColor};color:#fff;padding:3px 10px;border-radius:12px;font-size:11px;font-weight:600">Token: ${ops.invToken?'Valid':'Not loaded'}</span>
            <span style="background:${bmColor};color:#fff;padding:3px 10px;border-radius:12px;font-size:11px;font-weight:600">BM: ${esc(ops.invBmId||'Not found')}</span>
          </div>

          <label class="ar-label">📮 Mail service</label>
          <div style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap">${svcRow}</div>

          <label class="ar-label">📧 Emails (one per line)</label>
          <textarea id="inv-emails" placeholder="email1@${esc(svc.domain)}\nemail2@${esc(svc.domain)}\n..." style="width:100%;min-height:140px;padding:9px 11px;border:2px solid var(--bdr);border-radius:8px;font-size:13px;background:var(--surf);color:var(--txt);box-sizing:border-box;resize:vertical;margin-bottom:8px;font-family:monospace">${esc(ops.invEmails)}</textarea>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
            <button class="ar-btn" data-opsact="inv-random">🎲 Generate 8 random</button>
            <button class="ar-btn" data-opsact="inv-clear">Clear</button>
            <button class="ar-btn" data-opsact="inv-inboxes">🌐 Open inboxes</button>
          </div>

          <label class="ar-label">👤 Role</label>
          <select id="inv-role" style="width:100%;padding:9px 11px;border:2px solid var(--bdr);border-radius:8px;font-size:13px;background:var(--surf);color:var(--txt);margin-bottom:14px">
            <option value="admin"    ${ops.invRole==='admin'?'selected':''}>Admin</option>
            <option value="employee" ${ops.invRole==='employee'?'selected':''}>Employee</option>
          </select>

          <button class="ar-btn ar-btn-primary" data-opsact="inv-send" ${ops.invRunning||!ops.invToken||!ops.invBmId?'disabled':''} style="width:100%;padding:12px;font-size:14px;font-weight:700">
            ${ops.invRunning?'Sending...':'📨 Send Bulk Invites'}
          </button>

          ${result}
          ${log}
        </div>

        <div style="flex:0 0 220px;background:var(--surf);border:1px solid var(--bdr);border-radius:10px;padding:14px;font-size:12px;color:var(--muted);line-height:1.5">
          <div style="font-weight:700;color:var(--txt);margin-bottom:8px">ℹ️ Notes</div>
          - Paste emails one per line<br>
          - FB limit: ~20-50 invites/day per BM<br>
          - Invites stay "Pending" until accepted<br>
          - Active: <b style="color:var(--txt)">${esc(svc.label)}</b><br><br>
          <div style="font-weight:700;color:var(--txt);margin-bottom:6px">⚡ Quick flow</div>
          1. Generate random emails<br>
          2. Send invites (Admin role)<br>
          3. Click "Open inboxes"<br>
          4. Accept from each inbox
        </div>
      </div>
    `;
  }

  /* ==================== ACCOUNT DROPDOWN (BM Link, Add Card) ==================== */
  // The ID field stays the source of truth: the dropdown only writes into it, typing by hand still works.
  const accName = id => OPS_ACCOUNTS_CACHE.find(a=>a.id===id)?.name || '';
  const accTitle = id => accName(id) ? `${accName(id)} (${id})` : id;
  const pickedIds = key => key==='link' ? parseLinkIds() : [ops.cardAcc.trim().replace(/^act_/,'')].filter(Boolean);

  function pickLabel(key) {
    const ids = pickedIds(key);
    if (key==='link') return ids.length ? `Choose accounts — ${ids.length} selected ▾` : 'Choose accounts ▾';
    return ids.length && accName(ids[0]) ? `${accTitle(ids[0])} ▾` : 'Choose account ▾';
  }

  function renderPicker(key) {
    const multi = key==='link';
    const picked = new Set(pickedIds(key));
    let body = '';
    if (ops.pickOpen===key && OPS_ACCOUNTS_CACHE.length) {
      const rows = OPS_ACCOUNTS_CACHE.map(a => {
        const color = a.status===1 ? 'var(--good)' : (a.status===2||a.status===101) ? 'var(--crit)' : 'var(--warn)';
        const state = a.status===1 ? '' : ` · ${ACC_STATUS[a.status]||a.status}`;
        return `<label data-pickrow="${esc(`${a.name} ${a.id}`.toLowerCase())}" style="display:flex;align-items:center;gap:8px;padding:5px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--txt);cursor:pointer">
          <input type="${multi?'checkbox':'radio'}" name="mc-pick-${key}" data-pick="${esc(a.id)}" ${picked.has(a.id)?'checked':''} style="flex-shrink:0;accent-color:var(--acc)">
          <span style="color:${color};flex-shrink:0">●</span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.name)}</span>
          <span style="font-size:10px;color:var(--text-faint);flex-shrink:0">${esc(`${a.id} · ${a.currency}${state}`)}</span>
        </label>`;
      }).join('');
      body = `
        <div style="border:1px solid var(--bdr);border-radius:8px;background:var(--card);margin-top:4px">
          <div style="display:flex;gap:6px;padding:6px;border-bottom:1px solid var(--bdr)">
            <input class="ar-input" data-picksearch value="${esc(ops.pickQuery)}" placeholder="Search by name or ID" autocomplete="off" style="flex:1">
            ${multi?`<button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="pick-all">Select shown</button><button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="pick-none">Clear</button>`:''}
          </div>
          <div data-picklist style="max-height:220px;overflow:auto">${rows}</div>
        </div>`;
    } else if (ops.pickOpen===key) {
      body = `<div style="font-size:12px;color:var(--text-faint);padding:6px 2px">${OPS_ACCOUNTS_LOADING?'Loading accounts…':'No accounts loaded — type the ID by hand.'}</div>`;
    }
    return `<div style="margin-bottom:8px">
      <button class="ar-btn ar-btn-ghost" data-picktoggle="${key}" style="width:100%;text-align:left">${esc(pickLabel(key))}</button>${body}
    </div>`;
  }

  function filterPicker() {
    const q = ops.pickQuery.trim().toLowerCase().replace(/^act_/,'');
    container.querySelectorAll('[data-pickrow]').forEach(row => {
      row.style.display = !q || row.getAttribute('data-pickrow').includes(q) ? 'flex' : 'none';
    });
  }

  /* refresh checkboxes, counter and button text without render(): keeps scroll and typing focus */
  function syncPicker(key) {
    const picked = new Set(pickedIds(key));
    container.querySelectorAll('[data-pick]').forEach(el => { el.checked = picked.has(el.getAttribute('data-pick')); });
    const toggle = container.querySelector(`[data-picktoggle="${key}"]`);
    if (toggle) toggle.textContent = pickLabel(key);
    const count = container.querySelector('#link-count');
    if (key==='link' && count) count.textContent = `${picked.size} ID`;
  }

  function setLinkPicked(ids, on) {
    const drop = new Set(ids);
    const tokens = ops.linkIds.split(/[\s,;]+/).filter(t => t && !drop.has(t.replace(/^act_/,'')));
    if (on) tokens.push(...ids);
    ops.linkIds = tokens.join('\n');
    const area = container.querySelector('#link-ids');
    if (area) area.value = ops.linkIds;
    syncPicker('link');
  }

  /* ==================== BM LINK (ad account -> BM) ==================== */
  // v25.17: internal endpoint business/objects/add/connections (brand -> ad-account), not Graph API.
  // Same-origin only, so it works on business.facebook.com and nowhere else.
  const LINK_HOST = 'business.facebook.com';

  function parseLinkIds() {
    return [...new Set(ops.linkIds.split(/[\s,;]+/).map(x=>x.replace(/^act_/,'')).filter(x=>/^\d{6,}$/.test(x)))];
  }

  function linkParams() {
    let dtsg='', user='', lsd='';
    try { dtsg = require('DTSGInitialData').token || ''; } catch {}
    if (!dtsg) dtsg = document.querySelector('[name="fb_dtsg"]')?.value || '';
    try { user = require('CurrentUserInitialData').USER_ID || ''; } catch {}
    try { lsd  = require('LSD').token || ''; } catch {}
    if (!dtsg || !user) throw new Error('fb_dtsg / user id not found on this page — reload Business Manager.');
    const jazoest = '2' + [...dtsg].reduce((sum,ch)=>sum+ch.charCodeAt(0),0);
    return new URLSearchParams({ __user:user, __a:'1', fb_dtsg:dtsg, jazoest, lsd });
  }

  async function linkOne(bmId, accId) {
    const qs = new URLSearchParams({ business_id:bmId, from_id:bmId, from_asset_type:'brand', to_id:accId, to_asset_type:'ad-account' });
    const path = '/business/objects/add/connections/';
    const t0 = performance.now();
    let err = '';
    try {
      const res = await fetch(`https://${LINK_HOST}${path}?${qs}`, {
        method:'POST', mode:'cors', credentials:'include',
        headers:{'Content-Type':'application/x-www-form-urlencoded'}, body:linkParams(),
      });
      const txt = (await res.text()).replace(/^for\s*\(;;\);/, '');
      let json = null;
      try { json = JSON.parse(txt); } catch {}
      if (!res.ok) err = `HTTP ${res.status}`;
      else if (!json) err = 'Unexpected response: ' + txt.slice(0,120);
      else if (json.error) err = [json.errorSummary, json.errorDescription].filter(x=>typeof x==='string'&&x).join(' — ') || `error ${json.error}`;
    } catch(e) { err = e.message; }
    REQLOG('POST', path, !err, performance.now() - t0, err);
    if (err) throw new Error(err);
  }

  async function runBmLink() {
    const bmId = ops.linkBmId.trim();
    const ids = parseLinkIds();
    if (!/^\d+$/.test(bmId)) { setStatus('error','Enter a numeric BM ID.'); return; }
    if (!ids.length) { setStatus('error','No valid ad account IDs.'); return; }
    if (!confirm(`Link ${ids.length} ad account(s) to BM ${bmId}?\nThere is no undo button here.\n\n${ids.slice(0,15).map(accTitle).join('\n')}${ids.length>15?`\n… +${ids.length-15} more`:''}`)) return;
    ops.linkRunning = true; ops.linkLog = []; setStatus('info',`Linking ${ids.length} account(s)...`);
    let ok=0, fail=0;
    for (const id of ids) {
      try { await linkOne(bmId, id); ok++; addLog(ops.linkLog,'success',`✓ ${id} → BM ${bmId}: accepted`); }
      catch(e) { fail++; addLog(ops.linkLog,'error',`✗ ${id}: ${e.message}`); }
      await sleep(1200);
    }
    ops.linkRunning = false;
    setStatus(fail?'warning':'success',`BM link: ${ok} accepted, ${fail} failed. Check in BM Settings → Ad Accounts.`);
  }

  function renderBmLink() {
    const hostOk = location.hostname === LINK_HOST;
    const n = parseLinkIds().length;
    return `
      ${hostOk?'':`<div style="margin-bottom:12px;padding:9px 12px;border-radius:8px;background:var(--crit-bg);color:var(--crit);font-size:12px">Works only on <b>${LINK_HOST}</b>. Open Business Manager and run the bookmarklet there.</div>`}
      <div class="ar-field" style="margin-bottom:10px">
        <label class="ar-label">BM ID</label>
        <input class="ar-input" id="link-bm" value="${esc(ops.linkBmId)}" placeholder="business_id">
      </div>
      <label class="ar-label">Ad accounts: pick from the list or paste IDs (one per line, act_ is fine)</label>
      ${renderPicker('link')}
      <textarea class="ar-input" id="link-ids" placeholder="701671047790172" style="width:100%;min-height:110px;box-sizing:border-box;resize:vertical;font-family:monospace;margin-bottom:10px">${esc(ops.linkIds)}</textarea>
      <button class="ar-btn ar-btn-primary" data-opsact="link-run" ${ops.linkRunning||!hostOk?'disabled':''}>${ops.linkRunning?'Linking…':'🔗 Link to BM'}</button>
      <span id="link-count" style="margin-left:8px;font-size:12px;color:var(--text-faint)">${n} ID</span>
      ${ops.linkLog.length?`<div style="margin-top:10px;background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:8px 10px;max-height:180px;overflow:auto;font-family:var(--font-mono)">${logHtml(ops.linkLog)}</div>`:''}
    `;
  }

  /* ==================== ADD CARD ==================== */
  // v25.18: Billing's own GraphQL mutation through token_proxy. Internal and undocumented:
  // doc_id rotates, so the live one is read from the page's modules when they are loaded.
  const CARD_DOC_ID = '4126726757375265';
  const CARD_MUTATION = 'useBillingAddCreditCardMutation';

  function cardDocId() {
    try {
      const id = require(CARD_MUTATION + '_facebookRelayOperation');
      if (/^\d+$/.test(String(id))) return { id:String(id), live:true };
    } catch {}
    return { id:CARD_DOC_ID, live:false };
  }

  function readCard() {
    const acc = ops.cardAcc.trim().replace(/^act_/,'');
    const number = ops.cardNumber.replace(/[\s-]/g,'');
    const month = ops.cardMonth.trim().padStart(2,'0');
    const year = ops.cardYear.trim().replace(/^(\d{2})$/,'20$1');
    const csc = ops.cardCvc.trim();
    const name = ops.cardName.trim();
    const country = ops.cardCountry.trim().toUpperCase();
    if (!/^\d{6,}$/.test(acc)) throw new Error('Enter a numeric ad account ID.');
    if (!name) throw new Error('Enter the cardholder name.');
    if (!/^\d{13,19}$/.test(number)) throw new Error('Card number must be 13–19 digits.');
    if (!/^(0[1-9]|1[0-2])$/.test(month)) throw new Error('Month must be 01–12.');
    if (!/^20\d{2}$/.test(year)) throw new Error('Year must be YY or YYYY.');
    if (!/^\d{3,4}$/.test(csc)) throw new Error('CVV must be 3–4 digits.');
    if (!/^[A-Z]{2}$/.test(country)) throw new Error('Billing country: 2 letters, e.g. US.');
    return { acc, number, month, year, csc, name, country };
  }

  async function sendCard(c, docId) {
    const body = linkParams();
    const uid = body.get('__user');
    const secret = v => ({ sensitive_string_value:v });
    body.set('av', uid);
    body.set('payment_dev_cycle', 'prod');
    body.set('fb_api_caller_class', 'RelayModern');
    body.set('fb_api_req_friendly_name', CARD_MUTATION);
    body.set('server_timestamps', 'true');
    body.set('doc_id', docId);
    body.set('variables', JSON.stringify({ input: {
      billing_address: { country_code:c.country },
      billing_logging_data: { logging_counter:14, logging_id:String(Date.now()).slice(-9) },
      cardholder_name: c.name,
      credit_card_first_6: secret(c.number.slice(0,6)),
      credit_card_last_4: secret(c.number.slice(-4)),
      credit_card_number: secret(c.number),
      csc: secret(c.csc),
      expiry_month: c.month,
      expiry_year: c.year,
      payment_account_id: c.acc,
      payment_type: 'MOR_ADS_INVOICE',
      unified_payments_api: true,
      actor_id: uid,
      client_mutation_id: '1',
    }}));
    const host = location.hostname === 'business.facebook.com' ? 'business.secure.facebook.com' : 'secure.facebook.com';
    const path = '/ajax/payment/token_proxy.php';
    const t0 = performance.now();
    let err = '';
    try {
      const res = await fetch(`https://${host}${path}?tpe=%2Fapi%2Fgraphql%2F`, {
        method:'POST', mode:'cors', credentials:'include',
        headers:{'Content-Type':'application/x-www-form-urlencoded','x-fb-friendly-name':CARD_MUTATION}, body,
      });
      const txt = (await res.text()).replace(/^for\s*\(;;\);/, '');
      let json = null;
      try { json = JSON.parse(txt.split('\n')[0]); } catch {}
      const gql = json?.errors?.[0];
      if (!res.ok) err = `HTTP ${res.status}`;
      else if (!json) err = 'Unexpected response (not JSON)';
      else if (gql) err = gql.description || gql.summary || gql.message || 'GraphQL error';
      else if (json.error) err = [json.errorSummary, json.errorDescription].filter(x=>typeof x==='string'&&x).join(' — ') || `error ${json.error}`;
      else if (!json.data || Object.values(json.data).every(v=>v==null)) err = 'FB returned no data — card not confirmed';
    } catch(e) { err = e.message; }
    REQLOG('POST', path, !err, performance.now() - t0, err);
    if (err) throw new Error(err);
  }

  async function runAddCard() {
    let c;
    try { c = readCard(); } catch(e) { setStatus('error', e.message); return; }
    const last4 = c.number.slice(-4);
    if (!confirm(`Add card •••• ${last4} (${c.month}/${c.year}, ${c.country}) to ad account ${accTitle(c.acc)}?`)) return;
    const doc = cardDocId();
    const docId = ops.cardDocId.trim() || doc.id;
    ops.cardRunning = true; setStatus('info','Adding card...');
    try {
      await sendCard(c, docId);
      ops.cardNumber = ''; ops.cardCvc = '';
      addLog(ops.cardLog,'success',`✓ •••• ${last4} → ${c.acc}: accepted`);
      setStatus('success','FB accepted the card. Check Billing of this account.');
    } catch(e) {
      addLog(ops.cardLog,'error',`✗ •••• ${last4} → ${c.acc}: ${e.message}`);
      const stale = !doc.live && !ops.cardDocId.trim() ? ' Built-in doc_id is from 2022: open Billing → Add payment method, then retry.' : '';
      setStatus('error', e.message + stale);
    }
    ops.cardRunning = false; render();
  }

  function renderAddCard() {
    const field = (key, label, ph, extra='') => `
      <div class="ar-field">
        <label class="ar-label">${label}</label>
        <input class="ar-input" data-card="${key}" value="${esc(ops[key])}" placeholder="${ph}" autocomplete="off" ${extra}>
      </div>`;
    const doc = cardDocId();
    return `
      <div style="max-width:520px">
        <div style="display:grid;gap:8px;margin-bottom:12px">
          <div>${renderPicker('card')}${field('cardAcc','Ad account ID','act_…')}</div>
          ${field('cardName','Cardholder name','John Smith')}
          ${field('cardNumber','Card number','4111 1111 1111 1111','inputmode="numeric"')}
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px">
            ${field('cardMonth','Month','MM','maxlength="2"')}
            ${field('cardYear','Year','YY','maxlength="4"')}
            ${field('cardCvc','CVV','123','type="password" maxlength="4"')}
            ${field('cardCountry','Country','US','maxlength="2"')}
          </div>
          ${field('cardDocId', `doc_id (${doc.live?'taken from this page':'built-in, 2022'})`, doc.id)}
        </div>
        <button class="ar-btn ar-btn-primary" data-opsact="card-run" ${ops.cardRunning?'disabled':''}>${ops.cardRunning?'Adding…':'💳 Add card'}</button>
        ${ops.cardLog.length?`<div style="margin-top:10px;background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:8px 10px;max-height:140px;overflow:auto;font-family:var(--font-mono)">${logHtml(ops.cardLog)}</div>`:''}
      </div>
    `;
  }

  function renderBulkPause() {
    const accounts = OPS_ACCOUNTS_CACHE;
    const selCount = ops.pausePreviewSel.size;
    const previewRows = ops.pausePreview.map(i=>`
      <label style="display:flex;align-items:center;gap:7px;padding:5px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--txt);cursor:pointer;background:${ops.pausePreviewSel.has(i.id)?'var(--accent-bg)':''}">
        <input type="checkbox" data-pauseitem="${esc(i.id)}" ${ops.pausePreviewSel.has(i.id)?'checked':''} style="accent-color:var(--acc);flex-shrink:0">
        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(i.name)}</span>
        <span style="font-size:10px;color:var(--text-faint);flex-shrink:0">${esc(i.accName)}</span>
      </label>`).join('');

    return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
        <div class="ar-field">
          <label class="ar-label">Name contains (substring)</label>
          <input class="ar-input" id="pause-pattern" value="${esc(ops.pausePattern)}" placeholder="e.g. test, 0414, insurance...">
        </div>
        <div class="ar-field">
          <label class="ar-label">Action</label>
          <select class="ar-select" id="pause-action">
            <option value="PAUSED" ${ops.pauseAction==='PAUSED'?'selected':''}>Pause</option>
            <option value="ACTIVE" ${ops.pauseAction==='ACTIVE'?'selected':''}>Resume (set Active)</option>
          </select>
        </div>
        <div class="ar-field">
          <label class="ar-label">Level</label>
          <select class="ar-select" id="pause-level">
            <option value="campaign" ${ops.pauseLevel==='campaign'?'selected':''}>Campaigns</option>
            <option value="adset" ${ops.pauseLevel==='adset'?'selected':''}>Ad Sets</option>
            <option value="ad" ${ops.pauseLevel==='ad'?'selected':''}>Ads</option>
          </select>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;align-items:center">
        <button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="pause-load-accounts" ${ops.pauseLoadingAccounts?'disabled':''}>${ops.pauseLoadingAccounts?'Loading…': accounts.length ? `↻ Reload (${accounts.length})` : 'Load Accounts'}</button>
        <button class="ar-btn ar-btn-primary ar-btn-sm" data-opsact="pause-preview" ${!accounts.length||!ops.pausePattern.trim()?'disabled':''}>🔍 Preview across ${accounts.length||'?'} accounts</button>
      </div>
      ${ops.pausePreview.length?`
        <div style="background:var(--card);border:1px solid var(--bdr);border-radius:8px;margin-bottom:10px">
          <div style="padding:7px 10px;border-bottom:1px solid var(--bdr);display:flex;align-items:center;justify-content:space-between">
            <span style="font-size:12px;font-weight:700;color:var(--txt)">${ops.pausePreview.length} items found — <span style="color:var(--acc)">${selCount} selected</span></span>
            <div style="display:flex;gap:6px">
              <button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="pause-sel-all">All</button>
              <button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="pause-sel-none">None</button>
            </div>
          </div>
          <div style="max-height:220px;overflow:auto">${previewRows}</div>
        </div>
        <button class="ar-btn ar-btn-primary" data-opsact="pause-run" ${ops.pauseRunning||!selCount?'disabled':''}>
          ${ops.pauseRunning?'Running…':`▶ Apply ${ops.pauseAction} to ${selCount} items`}
        </button>` : ''}
      ${ops.pauseLog.length?`<div style="margin-top:10px;background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:8px 10px;max-height:140px;overflow:auto;font-family:var(--font-mono)">${logHtml(ops.pauseLog)}</div>`:''}
    `;
  }

  /* ==================== ZOMBIE CAMPAIGNS ==================== */
  /* Conversions = leads, registrations, purchases (web pixel, on-site, app). FB reports one event under several
     names (purchase / offsite_conversion.fb_pixel_purchase / omni_purchase), so take the max per kind, not the sum. */
  const ZOMBIE_CONV = {
    lead: ['lead','offsite_conversion.fb_pixel_lead','onsite_conversion.lead_grouped','onsite_web_lead'],
    reg:  ['complete_registration','offsite_conversion.fb_pixel_complete_registration','omni_complete_registration','app_custom_event.fb_mobile_complete_registration'],
    buy:  ['purchase','offsite_conversion.fb_pixel_purchase','omni_purchase','onsite_web_purchase','app_custom_event.fb_mobile_purchase'],
  };
  function zombieConversions(actions) {
    const v = t => actions.filter(a=>a.action_type===t).reduce((s,a)=>s+(parseInt(a.value,10)||0),0);
    return Object.values(ZOMBIE_CONV).reduce((sum,types)=>sum+Math.max(0,...types.map(v)),0);
  }
  function zombieFmt(n, cur) {
    try { return new Intl.NumberFormat('en-US',{style:'currency',currency:cur||'USD',maximumFractionDigits:2}).format(n); }
    catch { return `${n.toFixed(2)} ${cur||''}`.trim(); }
  }
  /* sums per currency: "$120.00 + €45.00" — never adds dollars to euros */
  function zombieMoney(list) {
    const by = {};
    list.forEach(z=>{ by[z.currency] = (by[z.currency]||0) + z.spend; });
    return Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,n])=>zombieFmt(n,c)).join(' + ') || zombieFmt(0,'USD');
  }
  async function loadZombies() {
    ops.zombieLoading=true; ops.zombies=[]; setStatus('info','Scanning for zombie campaigns...'); render();
    try {
      if (!OPS_ACCOUNTS_CACHE.length) await loadOpsAccounts();
      const accounts = OPS_ACCOUNTS_CACHE;

      /* v25.20: zombie = ACTIVE, older than N days, spend in the last N days >= min, zero conversions of ANY kind
         in those N days. Before: leads only (a gambling campaign with deposits was a "zombie"), and the window was
         lifetime insights' date_stop, which FB sets to today for a live campaign, so the age check never passed. */
      const days = Math.max(1, ops.zombieDays|0);
      const cutoff = Date.now() - days * 86400000;
      const ymd = t => new Date(t).toISOString().slice(0,10);
      const range = JSON.stringify({since: ymd(Date.now() - (days-1) * 86400000), until: ymd(Date.now())});
      const results=[], failed=[];

      setStatus('info',`Scanning ${accounts.length} accounts...`);

      await Promise.all(accounts.map(async acc => {
        try {
          const campaigns = await apiAll(`/act_${acc.id}/campaigns`,{
            fields:`id,name,status,objective,created_time,insights.time_range(${range}){spend,actions}`,
            limit:100,
            filtering: JSON.stringify([{field:'effective_status',operator:'IN',value:['ACTIVE']}]),
          });
          for (const c of campaigns) {
            const ins = c.insights?.data?.[0] || {};
            const spend = parseFloat(ins.spend||0);
            const conv = zombieConversions(ins.actions||[]);
            const created = new Date(c.created_time||0).getTime();
            if (spend >= ops.zombieMinSpend && spend > 0 && conv === 0 && created < cutoff) {
              results.push({ accId:acc.id, accName:acc.name, currency:acc.currency||'USD', id:c.id, name:c.name, spend, conv, objective:c.objective||'' });
            }
          }
        } catch(e) { failed.push(acc.name); }
      }));

      ops.zombies = results.sort((a,b)=>b.spend-a.spend);
      const tail = failed.length ? ` ${failed.length} account(s) not read: ${failed.slice(0,3).join(', ')}${failed.length>3?'…':''}.` : '';
      setStatus(results.length||failed.length?'warning':'success', (results.length?`Found ${results.length} zombie campaigns (${zombieMoney(ops.zombies)} with no conversions in ${days} d).`:`No zombies: every active campaign older than ${days} d has conversions in that window.`)+tail);
    } catch(e) { setStatus('error',e.message); }
    finally { ops.zombieLoading=false; render(); }
  }

  async function pauseAllZombies() {
    if (!ops.zombies.length) return;
    const accs = new Set(ops.zombies.map(z=>z.accId)).size;
    if (!confirm(`Pause ${ops.zombies.length} campaign(s) on ${accs} account(s)?\n\nSpent with no conversions: ${zombieMoney(ops.zombies)}.\nThey stay paused until someone turns them back on.`)) return;
    ops.zombiePausingAll=true; render();
    setStatus('info',`Pausing ${ops.zombies.length} zombie campaigns...`);
    let ok=0, err=0;
    for (const z of ops.zombies) {
      try {
        await apiFetch(`/${z.id}`,{method:'POST',body:{status:'PAUSED'}});
        ok++;
      } catch { err++; }
      await sleep(300);
    }
    ops.zombies = [];
    ops.zombiePausingAll=false;
    setStatus(err?'error':'success',`Paused ${ok} campaigns${err?`, ${err} errors`:''}. All zombies cleared.`);
    render();
  }

  function renderZombies() {
    const rows = ops.zombies.map(z=>`<tr>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr)">
        <div style="font-size:12px;font-weight:600;color:var(--txt)">${esc(z.name)}</div>
        <div style="font-size:10px;color:var(--text-faint)">${esc(z.accName)} · ${esc(z.objective)}</div>
      </td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--crit);text-align:right;font-weight:700">${zombieFmt(z.spend, z.currency)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--text-faint);text-align:center">${z.conv}</td>
    </tr>`).join('');

    return `
      <div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;align-items:flex-end">
        <div class="ar-field">
          <label class="ar-label">No conversions for (days)</label>
          <input class="ar-input" id="zombie-days" type="number" value="${ops.zombieDays}" min="1" max="90" style="width:80px">
        </div>
        <div class="ar-field">
          <label class="ar-label">Min spend (account currency)</label>
          <input class="ar-input" id="zombie-spend" type="number" value="${ops.zombieMinSpend}" min="0" step="1" style="width:80px">
        </div>
        <button class="ar-btn ar-btn-primary ar-btn-sm" data-opsact="zombie-scan" ${ops.zombieLoading||ops.zombiePausingAll?'disabled':''}>${ops.zombieLoading?'Scanning…':'🔍 Scan'}</button>
        ${ops.zombies.length?`
          <button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="zombie-csv">⬇ CSV</button>
          <button class="ar-btn ar-btn-sm" data-opsact="zombie-pause-all" ${ops.zombiePausingAll?'disabled':''} style="background:var(--crit-bg);color:var(--crit);border:1px solid var(--crit)">${ops.zombiePausingAll?'Pausing…':'⏸ Pause All Zombies'}</button>
        `:''}
      </div>
      ${ops.zombies.length?`
        <div style="display:flex;gap:10px;margin-bottom:10px">
          <div style="background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:10px 14px">
            <div style="font-size:11px;color:var(--text-faint)">Zombie campaigns</div>
            <div style="font-size:18px;font-weight:700;color:var(--warn)">${ops.zombies.length}</div>
          </div>
          <div style="background:var(--card);border:1px solid var(--bdr);border-radius:8px;padding:10px 14px">
            <div style="font-size:11px;color:var(--text-faint)">Spent with no conversions · ${ops.zombieDays} d</div>
            <div style="font-size:18px;font-weight:700;color:var(--crit)">${zombieMoney(ops.zombies)}</div>
          </div>
        </div>
        <div style="overflow:auto;max-height:280px;background:var(--card);border:1px solid var(--bdr);border-radius:8px">
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:var(--bg)">
              <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Campaign</th>
              <th style="padding:6px 8px;text-align:right;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Spent</th>
              <th style="padding:6px 8px;text-align:center;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)" title="Leads + registrations + purchases in the window">Conv.</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>` : `<div style="font-size:13px;color:var(--text-faint);padding:16px 0">Set parameters and click Scan.</div>`}
    `;
  }

  /* ==================== CUSTOM AUDIENCES ==================== */
  async function loadAudiences() {
    ops.audLoading=true; ops.audList=[]; setStatus('info','Loading audiences...'); render();
    try {
      if (!OPS_ACCOUNTS_CACHE.length) await loadOpsAccounts();
      const accounts = OPS_ACCOUNTS_CACHE;
      const allAud=[];
      await Promise.all(accounts.map(async acc=>{
        try {
          const auds = await apiAll(`/act_${acc.id}/customaudiences`,{
            fields:'id,name,subtype,approximate_count_lower_bound,approximate_count_upper_bound,data_source,delivery_status,operation_status',
            limit:100
          });
          auds.forEach(a=>allAud.push({
            accId:acc.id, accName:acc.name,
            id:a.id, name:a.name||'Untitled',
            subtype:a.subtype||'—',
            count: a.approximate_count_upper_bound>0 ? `${(a.approximate_count_lower_bound/1000).toFixed(0)}k–${(a.approximate_count_upper_bound/1000).toFixed(0)}k` : '<1k',
            status: a.operation_status?.code===200?'Ready':a.operation_status?.description||'—',
          }));
        } catch {}
      }));
      ops.audList = allAud.sort((a,b)=>a.name.localeCompare(b.name));
      setStatus('success',`${ops.audList.length} audiences across ${accounts.length} accounts.`);
    } catch(e) { setStatus('error',e.message); }
    finally { ops.audLoading=false; render(); }
  }

  function renderAudiences() {
    const searchLc = ops.audSearch.toLowerCase();
    const filtered = searchLc ? ops.audList.filter(a=>a.name.toLowerCase().includes(searchLc)||a.accName.toLowerCase().includes(searchLc)||a.subtype.toLowerCase().includes(searchLc)) : ops.audList;
    const subtypes=[...new Set(ops.audList.map(a=>a.subtype))].sort();
    const rows = filtered.map(a=>`<tr>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr)">
        <div style="font-size:12px;font-weight:600;color:var(--txt)">${esc(a.name)}</div>
        <div style="font-size:10px;color:var(--text-faint)">${esc(a.accName)}</div>
      </td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr)"><span style="font-size:11px;background:var(--accent-bg);color:var(--accent);border-radius:4px;padding:1px 6px">${esc(a.subtype)}</span></td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:var(--txt);text-align:right">${esc(a.count)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bdr);font-size:12px;color:${a.status==='Ready'?'var(--good)':'var(--warn)'}">${esc(a.status)}</td>
    </tr>`).join('');

    return `
      <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center">
        <button class="ar-btn ar-btn-primary ar-btn-sm" data-opsact="aud-load" ${ops.audLoading?'disabled':''}>${ops.audLoading?'Loading…':'↻ Load Audiences'}</button>
        ${ops.audList.length?`<button class="ar-btn ar-btn-ghost ar-btn-sm" data-opsact="aud-csv">⬇ CSV</button>`:''}
        ${ops.audList.length?`<span style="font-size:12px;color:var(--text-faint)">${filtered.length}${searchLc?` / ${ops.audList.length}`:''} audiences · ${subtypes.length} types</span>`:''}
      </div>
      ${ops.audList.length?`
        <input type="text" id="aud-search" placeholder="Search by name, account, type…" value="${esc(ops.audSearch)}" style="width:100%;padding:6px 8px;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;color:var(--txt);font-size:12px;margin-bottom:8px;box-sizing:border-box">
        <div style="overflow:auto;max-height:360px;background:var(--card);border:1px solid var(--bdr);border-radius:8px">
          <table style="width:100%;border-collapse:collapse">
            <thead><tr style="background:var(--bg)">
              <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Audience</th>
              <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Type</th>
              <th style="padding:6px 8px;text-align:right;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Size</th>
              <th style="padding:6px 8px;text-align:left;font-size:11px;color:var(--text-faint);font-weight:700;border-bottom:1px solid var(--bdr)">Status</th>
            </tr></thead>
            <tbody>${rows||`<tr><td colspan="4" style="padding:12px;text-align:center;color:var(--text-faint);font-size:12px">No results.</td></tr>`}</tbody>
          </table>
        </div>` : `<div style="font-size:13px;color:var(--text-faint);padding:16px 0">Click Load to scan all accounts for custom audiences.</div>`}
    `;
  }

  /* ==================== RENDER ==================== */
  const TABS = [
    {id:'bm-invite',label:'✉️ BM Bulk Invite'},
    {id:'bm-link',  label:'🔗 BM Link'},
    {id:'add-card', label:'💳 Add Card'},
    {id:'pause',    label:'⏸ Bulk Pause/Resume'},
    {id:'zombies',  label:'🧟 Zombie Campaigns'},
    {id:'audiences',label:'👥 Custom Audiences'},
  ];

  function render() {
    const tabBar = TABS.map(t=>`<button class="ar-tab ${ops.tab===t.id?'active':''}" data-opstab="${t.id}">${t.label}</button>`).join('');

    let content = '';
    if (ops.tab==='bm-invite') content = renderBmInvite();
    if (ops.tab==='bm-link')   content = renderBmLink();
    if (ops.tab==='add-card')  content = renderAddCard();
    if (ops.tab==='pause')     content = renderBulkPause();
    if (ops.tab==='zombies')   content = renderZombies();
    if (ops.tab==='audiences') content = renderAudiences();

    /* the tab is rebuilt from scratch (accounts finish loading, log lines): remember where the user was */
    const active = document.activeElement;
    let keep = null;
    if (active && container.contains(active)) {
      const sel = active.id ? `#${active.id}`
        : active.hasAttribute('data-card') ? `[data-card="${active.getAttribute('data-card')}"]`
        : active.hasAttribute('data-picksearch') ? '[data-picksearch]' : '';
      if (sel) keep = { sel, start: active.selectionStart, end: active.selectionEnd };
    }
    const listTop = container.querySelector('[data-picklist]')?.scrollTop || 0;

    container.innerHTML = `
      <div style="padding:6px 0">
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bdr)">${tabBar}</div>
        ${content}
        <div style="margin-top:12px;padding:9px 12px;border-radius:8px;border:1px solid;font-size:12px;line-height:1.5;color:${SC[ops.status.type]||SC.info};background:${SC[ops.status.type]||SC.info}18;border-color:${SC[ops.status.type]||SC.info}30">
          ${SI[ops.status.type]||'i'} ${esc(ops.status.text)}
        </div>
      </div>
    `;

    /* tab switcher */
    container.querySelectorAll('[data-opstab]').forEach(el => {
      el.addEventListener('click', () => { ops.tab = el.getAttribute('data-opstab'); render(); });
    });

    const sa = (id, fn) => { const el=container.querySelector(`[data-opsact="${id}"]`); if(el) el.addEventListener('click', fn); };

    /* bm bulk invite actions */
    MAIL_SERVICES.forEach(s => sa(`inv-svc-${s.id}`, () => { ops.invMailService = s.id; render(); }));
    sa('inv-random', () => {
      const svc = MAIL_SERVICES.find(s => s.id === ops.invMailService) || MAIL_SERVICES[0];
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      const list = [];
      for (let i = 0; i < 8; i++) {
        let s = '';
        for (let j = 0; j < 10; j++) s += chars[Math.floor(Math.random()*chars.length)];
        list.push(s + '@' + svc.domain);
      }
      ops.invEmails = list.join('\n');
      render();
    });
    sa('inv-clear', () => { ops.invEmails = ''; render(); });
    sa('inv-inboxes', () => {
      const svc = MAIL_SERVICES.find(s => s.id === ops.invMailService) || MAIL_SERVICES[0];
      const emails = ops.invEmails.split('\n').map(e=>e.trim()).filter(e=>e.includes('@')&&e.includes('.'));
      if (!emails.length) { alert('No valid emails.'); return; }
      if (!confirm(`Open ${emails.length} inbox tabs on ${svc.label}?`)) return;
      emails.forEach((e, i) => setTimeout(() => window.open(svc.inboxUrl(e), '_blank'), i * 800));
    });
    sa('inv-send', runBulkInvite);
    const invEmails = container.querySelector('#inv-emails');
    if (invEmails) invEmails.addEventListener('input', () => { ops.invEmails = invEmails.value; });
    const invRole = container.querySelector('#inv-role');
    if (invRole) invRole.addEventListener('change', () => { ops.invRole = invRole.value; });

    /* bm link actions */
    sa('link-run', runBmLink);
    const lbm = container.querySelector('#link-bm');
    if (lbm) lbm.addEventListener('input', ()=>{ ops.linkBmId=lbm.value; });
    const lids = container.querySelector('#link-ids');
    if (lids) lids.addEventListener('input', ()=>{ ops.linkIds=lids.value; syncPicker('link'); });

    /* account dropdown */
    container.querySelectorAll('[data-picktoggle]').forEach(el=>{
      el.addEventListener('click', ()=>{
        const key = el.getAttribute('data-picktoggle');
        ops.pickOpen = ops.pickOpen===key ? '' : key;
        ops.pickQuery = '';
        render();
        if (ops.pickOpen && !OPS_ACCOUNTS_CACHE.length) loadOpsAccounts();
      });
    });
    const search = container.querySelector('[data-picksearch]');
    if (search) { search.addEventListener('input', ()=>{ ops.pickQuery=search.value; filterPicker(); }); filterPicker(); }
    container.querySelectorAll('[data-pick]').forEach(el=>{
      el.addEventListener('change', ()=>{
        const id = el.getAttribute('data-pick');
        if (ops.pickOpen==='link') { setLinkPicked([id], el.checked); return; }
        ops.cardAcc = id; ops.pickOpen = ''; render();
      });
    });
    sa('pick-all', ()=>setLinkPicked([...container.querySelectorAll('[data-pickrow]')]
      .filter(row=>row.style.display!=='none').map(row=>row.querySelector('[data-pick]').getAttribute('data-pick')), true));
    sa('pick-none', ()=>{ ops.linkIds=''; setLinkPicked([], false); });

    /* add card actions */
    sa('card-run', runAddCard);
    container.querySelectorAll('[data-card]').forEach(el=>{
      el.addEventListener('input', ()=>{ ops[el.getAttribute('data-card')] = el.value; if (el.getAttribute('data-card')==='cardAcc') syncPicker('card'); });
    });

    /* pause actions */
    sa('pause-load-accounts', ()=>loadOpsAccounts(true));
    sa('pause-preview', buildPausePreview);
    sa('pause-run', runBulkPause);
    sa('pause-sel-all', ()=>{ ops.pausePreviewSel=new Set(ops.pausePreview.map(i=>i.id)); render(); });
    sa('pause-sel-none', ()=>{ ops.pausePreviewSel=new Set(); render(); });
    const ppat = container.querySelector('#pause-pattern');
    if (ppat) ppat.addEventListener('input', ()=>{ ops.pausePattern=ppat.value; });
    const pact = container.querySelector('#pause-action');
    if (pact) pact.addEventListener('change', ()=>{ ops.pauseAction=pact.value; });
    const plvl = container.querySelector('#pause-level');
    if (plvl) plvl.addEventListener('change', ()=>{ ops.pauseLevel=plvl.value; });
    container.querySelectorAll('[data-pauseitem]').forEach(el=>{
      el.addEventListener('change', ()=>{ const id=el.getAttribute('data-pauseitem'); el.checked?ops.pausePreviewSel.add(id):ops.pausePreviewSel.delete(id); render(); });
    });

    /* zombie actions */
    sa('zombie-scan', ()=>{
      const d=container.querySelector('#zombie-days'); if(d) ops.zombieDays=parseInt(d.value)||7;
      const s=container.querySelector('#zombie-spend'); if(s) ops.zombieMinSpend=parseFloat(s.value)||5;
      loadZombies();
    });
    sa('zombie-pause-all', pauseAllZombies);
    sa('zombie-csv', ()=>{
      exportCsv([['Campaign','Account','Spent','Currency','Conversions','Objective'],...ops.zombies.map(z=>[z.name,z.accName,z.spend.toFixed(2),z.currency,z.conv,z.objective])],'zombie_campaigns.csv');
    });

    /* audience actions */
    sa('aud-load', loadAudiences);
    sa('aud-csv', ()=>{
      exportCsv([['Audience','Account','Type','Size','Status'],...ops.audList.map(a=>[a.name,a.accName,a.subtype,a.count,a.status])],'custom_audiences.csv');
    });
    const audSearch = container.querySelector('#aud-search');
    if (audSearch) audSearch.addEventListener('input', ()=>{ ops.audSearch=audSearch.value; render(); });

    const list = container.querySelector('[data-picklist]');
    if (list) list.scrollTop = listTop;
    const again = keep && container.querySelector(keep.sel);
    if (again) {
      again.focus({ preventScroll:true });
      try { again.setSelectionRange(keep.start, keep.end); } catch {}  // number inputs and selects have no caret
    }
  }

  render();
  /* auto-load accounts in background only when we have a token (BM Invite works without one) */
  if (TOKEN) loadOpsAccounts();
}

/* -------------------- UI: AUTORULES -------------------- */
function mountAutorules(container) {
  container.innerHTML = '';
  const AR_TABS = [
    { id: 'gen', label: '⚙️ Generator' },
    { id: 'mgr', label: '📁 Manager' },
  ];
  let arTab = 'gen';

  const tabBar = document.createElement('div');
  tabBar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bdr)';

  const genDiv = document.createElement('div');
  const mgrDiv = document.createElement('div');

  function renderArTabs() {
    tabBar.innerHTML = AR_TABS.map(t =>
      `<button class="ar-tab${arTab===t.id?' active':''}" data-artab="${t.id}">${t.label}</button>`
    ).join('');
    tabBar.querySelectorAll('[data-artab]').forEach(btn => {
      btn.addEventListener('click', () => {
        arTab = btn.dataset.artab;
        genDiv.style.display = arTab === 'gen' ? 'block' : 'none';
        mgrDiv.style.display = arTab === 'mgr' ? 'block' : 'none';
        renderArTabs();
      });
    });
  }

  container.appendChild(tabBar);
  container.appendChild(genDiv);
  container.appendChild(mgrDiv);

  mountGenerator(genDiv);
  mountManager(mgrDiv);

  genDiv.style.display = 'block';
  mgrDiv.style.display = 'none';
  renderArTabs();
}

/* -------------------- UI: QUICK LINKS -------------------- */
function mountQuickLinks(container) {
  container.innerHTML = '';

  const groups = [
    {
      title: '📊 Ads Manager',
      links: [
        { label: 'Ads Manager', url: 'https://adsmanager.facebook.com/adsmanager' },
        { label: 'Ads Manager (business.facebook.com)', url: 'https://business.facebook.com/adsmanager' },
        { label: 'Campaign Reporting', url: 'https://adsmanager.facebook.com/adsmanager/reporting' },
        { label: 'Audiences', url: 'https://adsmanager.facebook.com/adsmanager/audiences' },
        { label: 'Creative Hub', url: 'https://www.facebook.com/ads/creativehub' },
        { label: 'Meta Business Suite', url: 'https://business.facebook.com/' },
      ]
    },
    {
      title: '🏢 Business Manager',
      links: [
        { label: 'BM Settings → People', url: 'https://business.facebook.com/settings/people' },
        { label: 'BM Settings → System Users', url: 'https://business.facebook.com/settings/system-users' },
        { label: 'BM Settings → Partners', url: 'https://business.facebook.com/settings/partners' },
        { label: 'BM Settings → Ad Accounts', url: 'https://business.facebook.com/settings/ad-accounts' },
        { label: 'BM Settings → Pages', url: 'https://business.facebook.com/settings/pages' },
        { label: 'BM Settings → Instagram Accounts', url: 'https://business.facebook.com/latest/settings/instagram_accounts' },
        { label: 'BM Settings → WhatsApp Accounts', url: 'https://business.facebook.com/latest/settings/whatsapp_accounts' },
        { label: 'BM Settings → Pixels', url: 'https://business.facebook.com/settings/events-manager' },
        { label: 'BM Settings → Owned Domains', url: 'https://business.facebook.com/settings/owned-domains' },
        { label: 'BM Settings → Requests', url: 'https://business.facebook.com/settings/requests' },
        { label: 'BM Settings → Notifications', url: 'https://business.facebook.com/settings/notifications' },
        { label: 'BM Security Center', url: 'https://business.facebook.com/settings/security' },
        { label: 'BM Billing', url: 'https://business.facebook.com/settings/billing-and-payments' },
      ]
    },
    {
      title: '📄 Page Management',
      links: [
        { label: 'My Pages (personal)', url: 'https://www.facebook.com/pages/?category=your_pages' },
        { label: 'Pages in Business', url: 'https://business.facebook.com/latest/settings/pages' },
        { label: 'Page Inbox', url: 'https://business.facebook.com/latest/inbox' },
        { label: 'Posts & Reels', url: 'https://business.facebook.com/latest/posts/published_posts' },
        { label: 'Scheduled Posts', url: 'https://business.facebook.com/latest/posts/scheduled_posts' },
        { label: 'Page Insights', url: 'https://business.facebook.com/latest/insights' },
        { label: 'Creator Studio', url: 'https://business.facebook.com/creatorstudio/home' },
        { label: 'Branded Content', url: 'https://www.facebook.com/business/help/branded-content' },
        { label: 'Page Verification Request', url: 'https://www.facebook.com/help/contact/342509036134712' },
      ]
    },
    {
      title: '🔗 Pixels & CAPI',
      links: [
        { label: 'Events Manager', url: 'https://business.facebook.com/events_manager' },
        { label: 'Test Events', url: 'https://business.facebook.com/events_manager/test-events' },
        { label: 'Aggregated Event Measurement', url: 'https://business.facebook.com/events_manager/aggregated-event-measurement' },
        { label: 'Offline Events', url: 'https://business.facebook.com/events_manager/offline-events' },
      ]
    },
    {
      title: '🛠 Tools & Debug',
      links: [
        { label: 'Facebook Graph API Explorer', url: 'https://developers.facebook.com/tools/explorer/' },
        { label: 'Access Token Debugger', url: 'https://developers.facebook.com/tools/debug/accesstoken/' },
        { label: 'Sharing Debugger (OG)', url: 'https://developers.facebook.com/tools/debug/' },
        { label: 'Meta for Developers', url: 'https://developers.facebook.com/' },
        { label: 'smvmail.com (temp email)', url: 'https://smvmail.com' },
        { label: 'fviadropinbox.com (temp email)', url: 'https://fviadropinbox.com' },
      ]
    },
    {
      title: '📋 Policies & Help',
      links: [
        { label: 'Ads Policy', url: 'https://www.facebook.com/policies/ads/' },
        { label: 'Meta Business Help Center', url: 'https://www.facebook.com/business/help' },
        { label: 'Account Quality', url: 'https://business.facebook.com/accountquality' },
        { label: 'Support Inbox', url: 'https://business.facebook.com/support' },
      ]
    },
  ];

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px';

  groups.forEach(g => {
    const card = document.createElement('div');
    card.style.cssText = 'background:var(--surf);border:1px solid var(--bdr);border-radius:10px;padding:14px';

    const title = document.createElement('div');
    title.style.cssText = 'font-weight:700;font-size:13px;color:var(--txt);margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--bdr)';
    title.textContent = g.title;
    card.appendChild(title);

    g.links.forEach(l => {
      const a = document.createElement('a');
      a.href = l.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = l.label;
      a.style.cssText = 'display:block;padding:6px 8px;border-radius:6px;font-size:12px;color:var(--acc);text-decoration:none;transition:background .12s;margin-bottom:2px';
      a.addEventListener('mouseenter', () => { a.style.background = 'var(--accent-bg)'; });
      a.addEventListener('mouseleave', () => { a.style.background = ''; });
      card.appendChild(a);
    });

    grid.appendChild(card);
  });

  container.appendChild(grid);
}

/* -------------------- BOOT -------------------- */
(function boot() {
  const ui = makeModal();
  /* Ops mounts always — BM Bulk Invite tab works without a global TOKEN (it loads its own from bootloader). */
  mountOperations(ui.ops);
  mountQuickLinks(ui.links);

  if (TOKEN) {
    mountAutorules(ui.ar);
    mountColumnManager(ui.col);
    mountAnalytics(ui.anl);
    mountMetrics(ui.met);
    mountInspector(ui.insp);
    mountTargeting(ui.tgt);
    mountPixelManager(ui.px);
    ui.setTab('insp');   // v25.14: first screen = Accounts (was Autorules)
  } else {
    const notice = `<div style="padding:40px;text-align:center;color:var(--muted)">
      <div style="font-size:32px;margin-bottom:12px">🔒</div>
      <div style="font-size:14px;font-weight:600;color:var(--txt);margin-bottom:8px">Ads Manager required</div>
      <div style="font-size:12px;line-height:1.6">This tab requires a Facebook access token.<br>
      Open <a href="https://adsmanager.facebook.com/adsmanager" target="_blank" style="color:var(--acc)">Ads Manager</a> and run the bookmarklet there.</div>
    </div>`;
    [ui.ar, ui.col, ui.anl, ui.met, ui.insp, ui.tgt, ui.px].forEach(el => { el.innerHTML = notice; });
    /* v25.16: the Events Manager page has no Ads token, but the CAPI-token reader needs none */
    const emBox = document.createElement('div');
    emBox.style.cssText = 'padding:0 16px 16px';
    ui.px.appendChild(emBox);
    mountEmToken(emBox, {});
    ui.setTab(/events_manager/.test(location.pathname) ? 'px' : 'ops');
  }
})();

})();