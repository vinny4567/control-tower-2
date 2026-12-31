// HIS SAVED PRICES AND MENU CHANGES COME FIRST. Vinny, 12/30/26: "Fix it now" (the bug that wiped prices).
//
//     node tools/check-pos-settings-loaded.mjs
//
// Every menu setting (ct_pos_*) is saved WHOLE, and the registers are sent the WHOLE menu. A page that had missed one read
// saved and sent what little it had: one price typed after one failed read, and every other price was gone.
//
// The whole page runs here, started fresh for every case: its own script, on a make-believe document, clock and store.
// Nothing in the page is stood in for except the pop-up questions, which get answered. What Vinny could press or type in is
// looked up in the HTML the page has drawn, and pressed by its own onclick; what was saved, and what the registers were
// sent, is read where it arrives.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SCRIPTS = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map((m, i) => new vm.Script(m[1], { filename: 'index.html script ' + (i + 1) }));
const STATIC_IDS = new Set([...html.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/id="([^"]+)"/g)].map((m) => m[1]));

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '   got ' + JSON.stringify(got))); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const unhandled = []; process.on('unhandledRejection', (e) => unhandled.push(String((e && e.stack) || e)));

// ── a made-up menu file, and a made-up value for every setting he can save ──
const item = (cat, name, cents, more = {}) => ({ key: `m:${cat}:${name}`, no: 1, num: null, name, cat, page: 'food', hidden: false, cents, itemClass: 102, printers: ['Salad'], station: 'Salad', course: 3, prompts: 0, groups: [], deferredGroups: [], source: 'menu', gaps: [], ...more });
const MENU = {
  generated_at: '2026-12-11T03:44:13.471Z', printers: ['Bar', 'Salad', 'Main', 'Pizza'], print_classes: [], order_rules: [], item_classes: [], summary: { total: 8, noPrice: 2, noPrinter: 0 }, nextNo: {},
  items: [item('Dessert', 'GELATO', 600, { groups: ['Gelato flavor'] }), item('Dessert', 'SORBET', 0), item('Dessert', 'CANNOLI', 595), item('Dessert', 'SPUMONI', 500), item('Soup & Salad', '$ CUP SOUP', 0),
    item('Pasta', 'ROTINI', 1500, { printers: ['Main'], groups: ['Pasta Shape'] }), item('Pasta', 'OLD PASTA', 1400),
    { ...item('Food Mods', 'ADD', 0), key: 'c:1', page: 'mods', source: 'mod' }, { ...item('Food Mods', 'EXTRA', 0), key: 'c:2', page: 'mods', source: 'mod' }],
  mod_groups: [
    { num: 20, name: 'Gelato flavor', required: false, screen: null, used_by: ['GELATO'], choices: [{ name: 'mint', cents: 0 }, { name: 'lemon', cents: 0 }, { name: 'plum', cents: 0 }] },
    { num: 21, name: 'Pasta Shape', required: true, screen: null, used_by: ['ROTINI'], choices: [{ name: 'short', cents: 0 }, { name: 'long', cents: 0 }] },
    { num: 22, name: 'Old Group', required: false, screen: null, used_by: [], choices: [{ name: 'x', cents: 0 }] }],
  discounts: [{ id: 'vip_amt', name: '$VIP', kind: 'amount', rate: null, manager: true }, { id: 'friend_amt', name: '$FRIEND', kind: 'amount', rate: null, manager: true }],
};
const RAIL = { food: [{ cat: 'Dessert' }, { cat: 'Pasta' }], bar: [{ cat: 'GIN' }] };
const BUTTONS = { v: 1, food: [{ cat: 'Dessert', color: '#2C7BE5' }, { cat: 'Pasta', color: '#2C7BE5' }, { cat: 'Soup & Salad', color: '#2C7BE5' }], bar: [{ cat: 'GIN', color: '#2C7BE5' }], openers: [], defaultColor: '#7C86A8', colors: ['#2C7BE5'] };
const STORE = {
  ct_pos_prices: { 'm:Dessert:GELATO': 725, 'm:Soup & Salad:$ CUP SOUP': 450, 'm:Dessert:SPUMONI': 675 },
  ct_pos_new_groups: [{ key: 'new:9', name: 'SORBET', required: false, multi: true, own: 'm:Dessert:SORBET' }, { key: 'new:3', name: 'Steak Prep', required: true }],
  ct_pos_group_mods: { 'new:9': [{ name: 'lemon', cents: 500 }, { name: 'mango', cents: 600 }], 'new:3': [{ name: 'butterfly', cents: 0 }], 20: [{ name: 'honey', cents: 100 }] },
  ct_pos_group_attach: { 'new:9': { cats: [], items: ['SORBET'] }, 'new:3': { cats: ['Pasta'], items: ['GELATO'] } },
  ct_pos_group_names: { 20: 'Gelato Flavors' }, ct_pos_group_detach: { 21: ['ROTINI'] }, ct_pos_group_required: { 20: true }, ct_pos_group_kinds: { 20: 'multi' },
  ct_pos_choice_cuts: { 20: ['plum'] }, ct_pos_choice_edits: { 20: { mint: { name: 'mint chip', cents: 50 } } }, ct_pos_choice_order: { 20: ['lemon', 'mint', 'honey'] },
  ct_pos_deleted_groups: ['22'], ct_pos_item_group_order: { 'm:Dessert:GELATO': ['Steak Prep', 'Gelato flavor'] }, ct_pos_item_order: { Dessert: ['m:Dessert:SORBET', 'm:Dessert:GELATO'] },
  ct_pos_routing: { 'm:Pasta:ROTINI': ['Main', 'Salad'] }, ct_pos_print_classes: [{ key: 'pc:1', name: 'Main / Salad', printers: ['Main', 'Salad'] }],
  ct_pos_new_mods: [{ name: 'EXTRA SAUCE', cents: 100 }], ct_pos_mod_letters: { 'EXTRA SAUCE': 'S' }, ct_pos_deleted_mods: ['c:2'], ct_pos_mod_names: { 'm:Dessert:CANNOLI': 'CANNOLI (2)' },
  ct_pos_new_items: [{ cat: 'Dessert', name: 'TIRAMISU', cents: 900 }, { cat: 'Specials', name: 'VEAL', cents: 3000 }], ct_pos_deleted_items: ['m:Pasta:OLD PASTA'], ct_pos_section_adds: { Pasta: ['SORBET'] },
  ct_pos_disc_rates: { vip_amt: 500 }, ct_pos_new_discounts: [{ id: 'new:house', name: 'House', kind: 'percent', rate: 1000, manager: true }], ct_pos_deleted_discounts: ['friend_amt'],
  ct_pos_buttons: { v: 1, draft: { ...RAIL, off: [] }, live: { v: 1, at: 900, ...RAIL, off: [] } },
};
const ALL = Object.keys(STORE), SAVED_AT = 1000;
// What the registers must be sent when all that is read and he types SORBET 5.50: every setting in its own place.
const group = (key, name, required, multi, choices) => [key, { key, name, required, multi, qty: false, screen: null, choices: choices.map(([c, cents]) => ({ name: c, cents })) }];
const SENT = {
  v: 1, base: MENU.generated_at,
  items: { 'm:Dessert:GELATO': { cents: 725, no: 1 }, 'm:Dessert:SORBET': { cents: 550, no: 1 }, 'm:Dessert:CANNOLI': { name: 'CANNOLI (2)', no: 1 }, 'm:Dessert:SPUMONI': { cents: 675, no: 1 }, 'm:Soup & Salad:$ CUP SOUP': { cents: 450, no: 1 }, 'm:Pasta:ROTINI': { printers: ['Main', 'Salad'], no: 1 } },
  deleted: STORE.ct_pos_deleted_items, added: STORE.ct_pos_new_items, gone: STORE.ct_pos_deleted_groups, attach: STORE.ct_pos_group_attach, detach: STORE.ct_pos_group_detach, itemOrder: STORE.ct_pos_item_order,
  groups: Object.fromEntries([group('20', 'Gelato Flavors', true, true, [['lemon', 0], ['mint chip', 50], ['honey', 100]]), group('21', 'Pasta Shape', true, false, [['short', 0], ['long', 0]]),
    group('new:9', 'SORBET', false, true, [['lemon', 500], ['mango', 600]]), group('new:3', 'Steak Prep', true, false, [['butterfly', 0]])]),
  promptOrder: { 'm:Dessert:GELATO': ['n:Steak Prep', '20'] },
  discounts: STORE.ct_pos_disc_rates, newDiscounts: STORE.ct_pos_new_discounts, deletedDiscounts: STORE.ct_pos_deleted_discounts,
  deletedMods: STORE.ct_pos_deleted_mods, newMods: [{ name: 'EXTRA SAUCE', cents: 100, letter: 'S' }], modLetters: STORE.ct_pos_mod_letters, buttons: STORE.ct_pos_buttons.live,
};
// the same content, whatever order it was written in
const sorted = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

// ── the page, running ──
// Anything the page touches that is not under test: takes any call, gives nothing back.
const inert = () => { const own = {}; return new Proxy(function () {}, {
  get: (_, k) => (k === Symbol.toPrimitive ? (h) => (h === 'number' ? 0 : '') : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'length' ? 0 : k === 'toString' ? () => '' : k in own ? own[k] : inert()),
  set: (_, k, v) => { own[k] = v; return true; }, apply: () => inert(), construct: () => inert(), has: () => true }); };
const undo = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
// the element with this id, inside the HTML the page has drawn: where it starts and ends
const span = (h, id) => {
  const m0 = new RegExp(`<(\\w+)(?:[^<>"]|"[^"]*")*? id="${id}"`).exec(h); if (!m0) return null;
  const from = m0.index, tag = m0[1]; if (tag === 'input') return [from, h.indexOf('>', from + m0[0].length) + 1];
  const re = new RegExp(`<(/?)${tag}\\b`, 'g'); re.lastIndex = from;
  for (let d = 0, m; (m = re.exec(h));) { d += m[1] ? -1 : 1; if (!d) return [from, h.indexOf('>', m.index) + 1]; }
  return null;
};

// trouble(key, nth): what goes wrong with the nth read of that setting: '500', '401', '403', 'down', 'hang', a reply that isn't the store's, or null
// w.saveTrouble(key, nth), the same for a save: '500' or 'down' (it never gets there), 'hang' (it does, but no answer comes). w.late: how long one takes to get there
// storage: what an earlier page left in the browser, for the page that opens after it
function page({ db = STORE, key = 'made-up', menuFile = () => 200, trouble = () => null, slow = 0, menuSlow = 0, storage } = {}) {
  const w = { db: Object.fromEntries(Object.entries(clone(db)).map(([k, v]) => [k, { v, at: SAVED_AT }])), mini: {}, saves: [], reads: [], said: [], timerErrors: [], html: '', draws: 0, touched: [], boxes: {}, slow, late: 0, saveTrouble: () => null, answers: { ask: true, prompt: null } };
  let now = Date.UTC(2026, 11, 30, 18), seq = 0, booted = false; const timers = [], nth = {}, held = new Map(storage || [['wt_role', 'owner'], ...(key ? [['ct_kv_key', key]] : [])]);
  const set = (f, ms = 0, ...a) => { timers.push({ at: now + (+ms || 0), id: ++seq, f: () => f(...a) }); return seq; };
  const clear = (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); };
  const reply = (status, body, ms) => new Promise((done) => set(() => done({ ok: status >= 200 && status < 300, status, text: async () => String(body), json: async () => { if (body === 'not JSON') throw new SyntaxError('Unexpected token'); return clone(body); } }), ms));
  const fetch = (u, o = {}) => {
    const url = String(u), kv = /^https:\/\/([^/]+)\/api\/kv\/([^?]+)$/.exec(url);
    if (url.endsWith('pos-catalog.json')) return reply(menuFile(nth.menu = (nth.menu || 0) + 1), MENU, menuSlow);
    if (url.endsWith('pos-buttons.json')) return reply(200, BUTTONS, 0);
    if (!kv) return reply(404, {}, 0);
    const k = decodeURIComponent(kv[2]), cloud = kv[1] === 'order.angeliscatering.com';
    if (o.method === 'POST') {
      const p = JSON.parse(o.body), yes = { ok: true, at: p.at }, put = () => { (cloud ? w.db : w.mini)[k] = clone(p); };
      if (!cloud || !/^ct_pos_/.test(k)) { put(); return reply(200, yes, 0); }
      w.saves.push({ k, ...clone(p) }); const t = w.saveTrouble(k, nth['save ' + k] = (nth['save ' + k] || 0) + 1);
      if (t === 'down') return Promise.reject(new TypeError('Failed to fetch'));
      if (t === '500') return reply(500, { error: 'made up' }, w.slow);
      if (w.late) { set(put, w.late); return reply(200, yes, w.late); }
      put(); return t === 'hang' ? new Promise(() => {}) : reply(200, yes, w.slow);
    }
    if (!cloud) return Promise.reject(new TypeError('Failed to fetch'));                     // reading the mini: not on its network
    if (!/^ct_pos_/.test(k)) return reply(200, { v: null, at: 0 }, 0);
    w.reads.push({ k, at: now });
    const t = trouble(k, nth[k] = (nth[k] || 0) + 1), has = clone(w.db[k]) || { v: null, at: 0 };   // read now, answered later
    if (t === 'hang') return new Promise(() => {});
    if (t === 'down') return Promise.reject(new TypeError('Failed to fetch'));
    return /^\d+$/.test(t) ? reply(+t, { error: 'made up' }, w.slow) : reply(200, t ? t.body : has, w.slow);
  };
  const element = (id) => ({ get value() { return w.boxes[id] ?? ''; }, set value(v) { w.boxes[id] = v; }, checked: false, dataset: {}, style: {}, scrollTop: 0, focus() {}, closest: () => null, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ height: 0 }),
    set outerHTML(h) { const s = span(w.html, id); w.html = w.html.slice(0, s[0]) + h + w.html.slice(s[1]); w.touched.push(id); }, set innerHTML(h) { const s = span(w.html, id), a = w.html.indexOf('>', s[0]) + 1, b = w.html.lastIndexOf('</', s[1]); w.html = w.html.slice(0, a) + h + w.html.slice(b); w.touched.push(id); } });
  const blank = inert(), viewport = new Proxy(blank, { get: (t, k) => (k === 'innerHTML' ? w.html : k === 'scrollTop' ? 0 : t[k]), set: (t, k, v) => { if (k === 'innerHTML') { w.html = String(v); w.draws++; } return true; } });
  const document = new Proxy(blank, { get: (t, k) => {
    if (k === 'getElementById') return (id) => (id === 'viewport' ? viewport : !booted || STATIC_IDS.has(id) ? blank : span(w.html, id) ? element(id) : null);
    if (booted && k === 'querySelectorAll') return () => [];
    if (booted && k === 'querySelector') return () => null;
    return k === 'activeElement' ? null : k === 'visibilityState' ? 'visible' : t[k];
  } });
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const quiet = class { observe() {} disconnect() {} postMessage() {} }, leaving = [];
  const win = { document, fetch, Date: Clock, setTimeout: set, clearTimeout: clear, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    localStorage: { getItem: (k) => (held.has(k) ? held.get(k) : null), setItem: (k, v) => held.set(k, String(v)), removeItem: (k) => held.delete(k), key: (i) => [...held.keys()][i] ?? null, get length() { return held.size; } },
    navigator: { userAgent: 'made up', onLine: true }, location: { search: '', hash: '', href: 'https://made.up/', host: 'made.up', origin: 'https://made.up', pathname: '/', reload() {} }, history: { replaceState() {}, pushState() {} },
    alert: (t) => w.said.push(String(t)), confirm: () => true, prompt: () => w.answers.prompt, addEventListener: (e, f) => { if (e === 'pagehide') leaving.push(f); }, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), getComputedStyle: () => blank, scrollTo() {}, scrollY: 0, innerWidth: 1200, innerHeight: 800,
    console: { log() {}, warn() {}, error() {}, info() {} }, AbortController, URL, URLSearchParams, TextEncoder, TextDecoder, crypto, Blob, btoa, atob, structuredClone, performance, Headers, MutationObserver: quiet, ResizeObserver: quiet, IntersectionObserver: quiet, BroadcastChannel: quiet, HTMLElement: class {}, Image: class {}, Audio: class {} };
  win.sessionStorage = win.localStorage; win.window = win.self = win.top = win.parent = win.globalThis = win;
  vm.createContext(win); for (const s of SCRIPTS) s.runInContext(win);
  booted = true;
  w.run = (code) => vm.runInContext(code, win);
  w.run('posAsk=async()=>window.__ask();'); win.__ask = () => w.answers.ask;
  const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };
  // let time pass: everything that falls due, in order
  w.wait = async (ms) => { const end = now + ms; for (;;) { await settle(); const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!t) break; clear(t.id); now = Math.max(now, t.at); try { t.f(); } catch (e) { w.timerErrors.push(String(e.stack || e)); } } now = end; await settle(); };
  w.leave = async () => { leaving.forEach((f) => f({})); await settle(); };
  w.now = () => now; w.storage = held;
  // what he sees and does
  w.tab = (id) => w.run(`switchTab(${id})`);
  w.section = (s) => w.press(new RegExp(`^posSec\\('${s}'\\)$`));
  w.press = (re, th = {}) => { for (const m of w.html.matchAll(/onclick="([^"]*)"/g)) { const code = undo(m[1]); if (!re.test(code)) continue; const tag = w.html.slice(w.html.lastIndexOf('<', m.index), w.html.indexOf('>', m.index + m[0].length)); if (/ disabled(?=[\s/]|$)/.test(tag.replace(/"[^"]*"/g, ''))) return false; win.__this = th; w.run(`(function(){const event={stopPropagation(){},preventDefault(){}};${code}}).call(window.__this)`); return true; } return false; };
  w.search = (q) => { if (!w.html.includes('posSetPrice') && !w.open()) return; w.run(`posS.q=${JSON.stringify(q)};posRedraw()`); };
  w.type = (cat, name, dollars) => { w.search(name); const code = `posSetPrice('${w.run(`posEnc(${JSON.stringify(`m:${cat}:${name}`)})`)}',this.value)`; if (!undo(w.html).includes(`onchange="${code}"`)) return false; win.__this = { value: dollars }; w.run(`(function(){${code}}).call(window.__this)`); return true; };
  w.card = () => { const s = span(w.html, 'pos-wait'); return s ? undo(w.html.slice(...s).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim() : ''; };
  // the button that SAYS this, whatever its function is called; false when it isn't there or can't be pressed
  w.click = (label) => { for (const [, attrs, inner] of w.html.matchAll(/<button\b((?:[^>"]|"[^"]*")*)>([\s\S]*?)<\/button>/g)) { if (undo(inner.replace(/<[^>]*>/g, '')).trim() !== label) continue; if (/ disabled(?=[\s/]|$)/.test(attrs.replace(/"[^"]*"/g, ''))) return false; w.run(undo(/onclick="([^"]*)"/.exec(attrs)[1])); return true; } return false; };
  // everything on the page that can be pressed or typed in, apart from the list of sections and the connection details
  w.controls = () => [...w.html.matchAll(/<(\w+)\b((?:[^>"]|"[^"]*")*)>([^<]*)/g)].filter(([, tag, attrs]) => /^(input|select|textarea|button)$/.test(tag) || / on\w+="/.test(attrs)).filter(([, , attrs]) => !/onclick="pos(Sec\('\w+'\)|ToggleConn\(\))"/.test(attrs)).map(([, tag, , text]) => (tag === 'button' ? undo(text).trim() : tag));
  w.open = () => /id="pos-items-body"/.test(w.html);
  w.text = () => undo(w.html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ');
  w.sent = () => clone(w.db.ct_pos_live && w.db.ct_pos_live.v) || { items: {}, groups: {}, attach: {} };
  return w;
}
const PRICES = (w, from) => Object.fromEntries(Object.entries(from).map(([k, v]) => [k.split(':')[2], v.cents ?? v]));
const opened = async (o) => { const w = page(o); await w.wait(50); w.tab('POS'); await w.wait((o && o.look) || 100); return w; };
// he types the moment there is a box to type in
const typeWhenHeCan = async (w, cat, name, dollars, upTo = 90000) => { for (let t = 0; t <= upTo; t += 250) { if (w.type(cat, name, dollars)) return t; await w.wait(250); } return -1; };
const stored = (w) => Object.fromEntries(ALL.map((k) => [k, w.db[k] && w.db[k].v]));
const noClock = (b) => { const c = clone(b); delete c.at; return c; };
// how often the page has read everything; a price that is on the screen; and a price saved on someone else's device, stamped by its clock
const rounds = (w) => w.reads.filter((r) => r.k === 'ct_pos_prices').length;
const shows = (w, name, dollars) => { w.search(name); return w.html.includes(`value="${dollars}"`); };
const elsewhere = (w, name, cents, at) => { w.db.ct_pos_prices = { v: { ...clone(w.db.ct_pos_prices.v), ['m:Dessert:' + name]: cents }, at }; };
const four = { GELATO: 725, '$ CUP SOUP': 450, SPUMONI: 675, SORBET: 550 };

// ── nothing goes wrong ──
const clean = await opened();
{
  const w = clean;
  ok('nothing wrong: Menu items opens, and there is a box to type a price in', w.open() && w.card() === '' && w.type('Dessert', 'SORBET', '5.50'), w.card());
  await w.wait(4000);
  ok('…the price is saved with the others, and the registers are sent all four', eq(PRICES(w, w.db.ct_pos_prices.v), four) && eq(Object.entries(PRICES(w, w.sent().items)).filter(([, v]) => typeof v === 'number').sort(), Object.entries(four).sort()), [w.db.ct_pos_prices.v, w.sent().items]);
  const gone = Object.keys(SENT).concat(Object.keys(noClock(w.sent()))).filter((k) => sorted(SENT[k]) !== sorted(w.sent()[k]));
  ok('⛔ …with every other setting he has, each in its own place', !gone.length, [...new Set(gone)].map((k) => [k, w.sent()[k]]));
  const pasta = (w.run(`posS.q='';posS.catFilter='Pasta';posRedraw()`), w.html); w.section('printers');
  ok('…and the two only this page uses are on it: an item borrowed by another section, and a print class', pasta.includes('SORBET') && w.html.includes('Main / Salad'), [pasta.includes('SORBET'), w.html.includes('Main / Salad')]);
  ok('…every other setting is left as he had it, and nothing else was saved', ALL.every((k) => k === 'ct_pos_prices' || eq(w.db[k].v, STORE[k])) && eq([...new Set(w.saves.map((s) => s.k))].sort(), ['ct_pos_live', 'ct_pos_prices']), w.saves.map((s) => s.k));
  const asked = [...new Set(w.reads.map((r) => r.k))].sort();
  ok(`this check has a made-up value for every setting the page reads (${asked.length})`, eq(asked, [...ALL].sort()), asked.filter((k) => !ALL.includes(k)).concat(ALL.filter((k) => !asked.includes(k))));
}
const GOOD = { stored: stored(clean), sent: noClock(clean.sent()) };
// …and in the end, is everything saved and sent exactly as when nothing goes wrong?
const asGood = (w) => eq(stored(w), GOOD.stored) && eq(noClock(w.sent()), GOOD.sent);
const word = (k) => k.slice(7).replace(/_/g, ' ');
const nothingOut = (w) => w.saves.length === 0 && Object.keys(w.mini).length === 0 && eq(stored(w), STORE);

{
  const w = await opened({ db: {}, slow: 500, look: 1000 }); const typed = w.type('Dessert', 'SORBET', '5.50'); await w.wait(4000);
  ok('settings he never changed count as read: a new store opens straight away, and saves', typed && eq(w.db.ct_pos_prices.v, { 'm:Dessert:SORBET': 550 }) && eq(PRICES(w, w.sent().items), { SORBET: 550 }), [w.card(), w.sent().items]);
}

// ── ⛔ THE WIPE: one failed read of his prices, then one price typed ──
{
  const w = await opened({ trouble: (k, n) => (k === 'ct_pos_prices' && n === 1 ? '500' : null) });
  const at = await typeWhenHeCan(w, 'Dessert', 'SORBET', '5.50');
  await w.wait(4000);
  ok('⛔ one read of his prices fails, then he types one: all four prices are saved, none is wiped', eq(PRICES(w, w.db.ct_pos_prices.v), four), PRICES(w, w.db.ct_pos_prices.v));
  ok('⛔ …and the registers are sent all four', eq(noClock(w.sent()), GOOD.sent), w.sent().items);
  ok('…he could type it about 3 seconds later, once the page had read them again by itself', at >= 2500 && at <= 3500, at);
}
{
  // the page reloads itself after an update, and opens on the tab he left it on
  const left = await opened(), w = page({ storage: left.storage, slow: 300, trouble: (k, n) => (k === 'ct_pos_prices' && n === 1 ? '500' : null) });
  const first = w.card(), shut = !w.open(); await w.wait(1000); const said = w.card();
  await typeWhenHeCan(w, 'Dessert', 'SORBET', '5.50'); await w.wait(4000);
  ok('⛔ the same when the page opens straight on Menu items: it waits, says so, and nothing is wiped', shut && first === 'Loading your saved prices and menu changes…' && said.includes('still waiting for: prices.') && asGood(w), [first, said.slice(0, 60), PRICES(w, w.db.ct_pos_prices.v)]);
}
// ── ⛔ THE TIDY-UP: his groups were not read, the menu file was, and he only looks ──
{
  const w = await opened({ slow: 700, trouble: (k, n) => (k === 'ct_pos_new_groups' && n === 1 ? '500' : null) });
  await w.wait(2500);
  ok('⛔ his own groups were not read: just opening Menu items throws away none of their choices or items', eq(w.db.ct_pos_group_mods.v, STORE.ct_pos_group_mods) && eq(w.db.ct_pos_group_attach.v, STORE.ct_pos_group_attach), [w.db.ct_pos_group_mods.v, w.db.ct_pos_group_attach.v]);
  ok('⛔ …and nothing at all is saved or sent while he only looks', w.saves.length === 0, w.saves.map((s) => s.k));
  ok('…and the page doesn’t tell him a change was not saved: he made none', w.card().includes('still waiting for: new groups') && !w.card().includes('not saved'), w.card());
}
// ── ⛔ NOTHING FAILS, the replies are just slow, and he types as soon as there is a box ──
{
  const w = await opened({ slow: 900, look: 20 });
  await typeWhenHeCan(w, 'Dessert', 'SORBET', '5.50');
  await w.wait(9000);
  ok('⛔ nothing fails, the settings are only slower than his hands: all four prices are saved and sent', asGood(w), [PRICES(w, w.db.ct_pos_prices.v), Object.keys(w.sent().items)]);
}
// ── whichever setting it is, and whatever goes wrong with the read ──
{
  const typedOver = [], quiet = [], after = [], went = [];
  for (const k of ALL) {
    const w = await opened({ slow: 300, look: 1000, trouble: (x, n) => (x === k && n === 1 ? '500' : null) });
    if (w.open() || w.type('Dessert', 'SORBET', '5.50')) typedOver.push(k);
    if (!/didn’t load/.test(w.card()) || !w.card().includes(`26 of 27 loaded so far, still waiting for: ${word(k)}.`)) quiet.push(k + ': ' + w.card());
    if (!nothingOut(w)) went.push(k);
    await typeWhenHeCan(w, 'Dessert', 'SORBET', '5.50'); await w.wait(5000);
    if (!asGood(w)) after.push(k);
  }
  ok(`⛔ any ONE of the ${ALL.length} settings not read: there is nothing to type in yet`, !typedOver.length, typedOver);
  ok('…the page says so, and names the one it is waiting for', !quiet.length, quiet.slice(0, 3));
  ok('⛔ …and nothing is saved or sent', !went.length, went);
  ok('⛔ …and once it is in, what is saved and sent is exactly the same as if nothing had failed', !after.length, after);
}
{
  const HOW = { 'the server says 500': '500', 'the server says 401': '401', 'no internet': 'down', 'no answer at all': 'hang', 'a reply that isn’t JSON': { body: 'not JSON' }, 'an empty object': { body: {} }, 'an empty list': { body: [] }, 'a bare word': { body: 'x' }, nothing: { body: null }, 'a time but no value': { body: { at: 5 } } };
  const shut = [], after = [];
  for (const [how, t] of Object.entries(HOW)) for (const which of ['ct_pos_prices', '*']) {
    const w = await opened({ trouble: (k, n) => ((which === '*' || k === which) && n === 1 ? t : null), look: 500 });
    if (w.open()) shut.push(how + ' (' + which + ')');
    await typeWhenHeCan(w, 'Dessert', 'SORBET', '5.50'); await w.wait(5000);
    if (!asGood(w)) after.push(how + ' (' + which + ')');
  }
  ok(`⛔ however a read fails (${Object.keys(HOW).length} ways, one setting or all of them), the menu stays closed`, !shut.length, shut);
  ok('⛔ …and it opens by itself with everything he had, and takes his price', !after.length, after);
}
// ── what he sees while it is closed ──
{
  let missing = ['ct_pos_prices', 'ct_pos_routing']; const w = await opened({ slow: 200, look: 50, trouble: (k) => (missing.includes(k) ? '500' : null) });
  ok('before the first replies are in it only says it is loading', w.card() === 'Loading your saved prices and menu changes…' && !w.open(), w.card());
  await w.wait(300);
  ok('then: they didn’t load, the page keeps trying by itself, and nothing can be changed or saved until they do', w.card() === '⚠ Your saved prices and menu changes didn’t load The page keeps trying by itself, and the menu opens as soon as they are in. Until then nothing here can be changed or saved, so nothing you already set gets lost. 25 of 27 loaded so far, still waiting for: prices, routing. If this stays up, check this device’s internet connection. Try again now', w.card());
  const draws = w.draws; w.touched.length = 0; missing = ['ct_pos_prices'];
  await w.wait(3200);
  ok('a retry that brings in one more says so, and draws only that message again', w.card().includes('26 of 27 loaded so far, still waiting for: prices.') && w.draws === draws && w.touched.every((id) => id === 'pos-wait' || id === 'pos-drift-card'), [w.card().slice(-140), w.draws - draws, w.touched]);
  const rail = [...new Set([...w.html.matchAll(/onclick="posSec\('(\w+)'\)"/g)].map((m) => m[1]))], shut = [], left = [];
  for (const s of [...rail, 'items']) { w.section(s); if (!w.card()) continue; shut.push(s); left.push(...w.controls()); }
  ok(`⛔ of the ${rail.length} sections, exactly Menu items, Register buttons, Discounts and Printers are closed`, eq(shut.slice(0, -1).sort(), ['discounts', 'items', 'printers', 'regbuttons']) && rail.length > 10, shut);
  ok('⛔ …with nothing in them to press or type in but "Try again now"', eq([...new Set(left)], ['Try again now']), [...new Set(left)]);
  missing = []; await w.wait(6500);
  ok('⛔ …and when the last one is in, the menu opens by itself', w.open() && w.card() === '', w.card());
}
{
  const w = await opened({ trouble: () => 'down' });
  const at = () => w.reads.filter((r) => r.k === 'ct_pos_prices').map((r) => r.at);
  await w.wait(280000);
  const gaps = at().slice(1).map((t, i) => Math.round((t - at()[i]) / 1000));
  ok('it asks again after 3 seconds, then 6, 12, 24, 48, and once a minute from there', eq(gaps.slice(0, 8), [3, 6, 12, 24, 48, 60, 60, 60]), gaps);
  ok('…every setting, once per try', w.reads.length === at().length * ALL.length, [w.reads.length, at().length]);
  let n = at().length; w.tab('DASH'); await w.wait(300000);
  ok('…and not while another tab is open', at().length === n, at().length - n);
  w.tab('POS'); await w.wait(100);
  ok('coming back to the tab asks at once', at().length === n + 1);
  n = at().length;
  ok('⛔ "Try again now" asks at once, and shows that it is trying', w.click('Try again now') && w.card().endsWith('Trying…') && at().length === n + 1 && !w.click('Trying…'), w.card().slice(-40));
  await w.wait(1000);
  ok('…then it is there to press again', w.card().endsWith('Try again now'), w.card().slice(-40));
  n = at().length; await w.wait(60500);
  ok('…and pressing it never starts a second round of retries', at().length === n + 1, at().length - n);
}
{
  const w = await opened({ trouble: () => 'down' }); for (let i = 0; i < 6; i++) { w.section('items'); await w.wait(200); }
  const n = w.reads.length; await w.wait(3000);
  ok('clicking around while it is closed asks at once, and never makes the page’s own next try later', n === 7 * ALL.length && w.reads.length === n + ALL.length, [n, w.reads.length]);
}
{
  const w = await opened({ key: '' , trouble: () => '401' }); await w.wait(70000);
  ok('a device with no sync key is told where to put it, and does not keep asking', w.card() === '⚠ Your saved prices and menu changes didn’t load This device has no sync key, so they can’t load here. Put the key in under ⚙ Settings.' && w.reads.length === ALL.length, [w.card(), w.reads.length]);
}
{
  // signed in with a name of their own, no sync key. The store decides what each account may read
  const storage = [['wt_role', 'user'], ['wt_user', JSON.stringify({ name: 'Made Up', perms: ['owner'], tabs: [] })], ['wt_user_token', 'made-up']], of = (w, k) => w.reads.filter((r) => r.k === k).length;
  const all = await opened({ storage, look: 1000, trouble: () => '403' }); await all.wait(300000);
  ok('an account that isn’t allowed to read them is told so, not to check its internet or to try again, and the page stops asking', all.card() === '⚠ Your saved prices and menu changes didn’t load This account isn’t allowed to read them. The menu stays closed here until it is.' && !all.open() && all.reads.length === ALL.length && nothingOut(all), [all.card(), all.reads.length]);
  const w = await opened({ storage, look: 1000, trouble: (k, n) => (k === 'ct_pos_prices' || k === 'ct_pos_mod_letters' ? '403' : k === 'ct_pos_routing' && n < 3 ? '500' : null) });
  ok('…it names them when it is only some', w.card() === '⚠ Your saved prices and menu changes didn’t load This account isn’t allowed to read some of them: prices, mod letters. The menu stays closed here until it is.' && !w.open(), w.card());
  await w.wait(300000);
  ok('…and one that only failed is still asked for again, until it is in', of(w, 'ct_pos_routing') === 3 && of(w, 'ct_pos_prices') === 1 && nothingOut(w), [of(w, 'ct_pos_routing'), of(w, 'ct_pos_prices')]);
  const mine = await opened({ storage, look: 1000 }); mine.type('Dessert', 'SORBET', '5.50'); await mine.wait(4000);
  ok('…and an account that may read them works like the key does', mine.open() && eq(PRICES(mine, mine.db.ct_pos_prices.v), four), mine.card());
}
// ── a save that gets tried anyway, from anywhere in the page ──
{
  const NOT_SAVED = 'The last change was not saved. Make it again once the menu is back.';
  let broken = true; const w = await opened({ trouble: (k) => (broken && k === 'ct_pos_group_names' ? '500' : null) });
  w.run(`kvPush('ct_pos_prices',{made:'up'},Date.now())`); const atOnce = w.card().includes(NOT_SAVED);
  for (const k of ALL) w.run(`kvPush(${JSON.stringify(k)},{made:'up'},Date.now())`);
  w.run(`posSetPrice(posEnc('m:Dessert:SORBET'),'5.50')`);
  w.run(`posCompareAndSetWrite('ct_pos_new_discounts',posNewDiscAt,()=>[{id:'new:x',name:'X',kind:'amount',rate:1}],'')`);
  w.run(`posBtnMove('food',0,1)`); w.run('posBtnSend(true)'); w.run('posLiveSoon()'); w.run('posPublish()');
  await w.wait(2000); await w.leave(); await w.wait(20000);
  ok(`⛔ while it is closed, a save of any of the ${ALL.length} settings goes nowhere: not to the store, not to the registers, not when he leaves the page`, nothingOut(w), w.saves.map((s) => s.k));
  ok('⛔ …and it is never quiet about it: the message says the last change was not saved', atOnce && w.card().includes(NOT_SAVED), [atOnce, w.card()]);
  broken = false; await w.wait(60000);
  ok('…once it is open he makes it again, and it is saved with the others', w.type('Dessert', 'SORBET', '5.50') && (await w.wait(4000), asGood(w)), PRICES(w, w.db.ct_pos_prices.v));
}
{
  const direct = [...html.matchAll(/^.*\bkvSend\(.*$/gm)].map((m) => { const up = html.slice(0, m.index).match(/^(?:async )?function (\w+)\(/gm); return /^function kvSend/.test(m[0].trim()) ? null : up.at(-1).match(/function (\w+)/)[1]; }).filter((f) => f && f !== 'kvSend');
  ok('a save goes out from these five places only: two ask the lock themselves, three send what kvPush let through (a sixth needs the lock too)', eq([...new Set(direct)].sort(), ['kvFlushNow', 'kvPush', 'posBtnWrite', 'posCompareAndSetWrite', 'posSpSave']), [...new Set(direct)]);
}
// ── a read that fails LATER closes nothing ──
{
  let broken = false; const w = await opened({ trouble: () => (broken ? 'down' : null) });
  broken = true; w.section('printers'); await w.wait(500); w.section('items'); await w.wait(30000);
  ok('⛔ once open, a later failed read closes nothing: his prices stay on the screen', w.open() && w.card() === '' && w.html.includes('value="7.25"'), w.card());
  broken = false; const typed = w.type('Dessert', 'SORBET', '5.50'); await w.wait(12000);
  ok('…and he keeps working: the next price is saved and sent with everything he had', typed && asGood(w), PRICES(w, w.db.ct_pos_prices.v));
}
{
  // the first round is slow and fails, he goes back in meanwhile, and the second one gets everything
  const w = await opened({ slow: 3000, look: 100, trouble: (k, n) => (n === 1 ? '500' : null) });
  w.slow = 50; w.section('items'); await w.wait(200);
  const typed = w.type('Dessert', 'SORBET', '5.50'); await w.wait(8000);
  ok('an old failed round that lands after a good one closes nothing and undoes nothing', typed && w.open() && w.type('Dessert', 'SORBET', '5.50') && asGood(w), [w.card(), PRICES(w, w.db.ct_pos_prices.v)]);
}
// ── ⛔ NOTHING FAILS: he types a price and clicks away, and the page reads everything again before that price is saved ──
{
  const w = await opened({ slow: 150, look: 1000 });
  w.type('Dessert', 'SORBET', '5.50'); w.section('printers'); await w.wait(6000);
  ok('⛔ a price typed, then Printers clicked straight away: the registers get that price', asGood(w), w.sent().items);
}
for (const [where, go] of [['Menu items is clicked', (w) => w.section('items')], ['the Dashboard and back', (w) => { w.tab('DASH'); w.tab('POS'); }]]) {
  const w = await opened({ slow: 150, look: 1000 });
  w.type('Dessert', 'SORBET', '5.50'); go(w); await w.wait(3000);
  const shown = (w.search('SORBET'), w.html.includes('value="5.50"')); w.type('Dessert', 'CANNOLI', '6.25'); await w.wait(4000);
  ok(`⛔ a price typed, ${where}, and another one typed: both are kept`, shown && eq(PRICES(w, w.db.ct_pos_prices.v), { ...four, CANNOLI: 625 }) && w.sent().items['m:Dessert:SORBET']?.cents === 550, [shown, PRICES(w, w.db.ct_pos_prices.v)]);
}
{
  const w = await opened({ slow: 1500, look: 4000 });
  w.section('items'); await w.wait(200); w.type('Dessert', 'SORBET', '5.50'); await w.wait(1400);
  const shown = (w.search('SORBET'), w.html.includes('value="5.50"')); await w.wait(9000);
  ok('⛔ a price typed while the settings are being read again stays on the screen, and is saved and sent', shown && asGood(w), [shown, PRICES(w, w.db.ct_pos_prices.v)]);
}
{
  const w = await opened({ slow: 100, look: 1000 });
  w.slow = 3000; w.section('printers'); w.slow = 50; w.section('discounts');
  Object.assign(w.boxes, { 'nd-name': 'Neighbor', 'nd-kind': 'percent', 'nd-rate': '15' }); const added = w.press(/^posAddDiscount\(\)$/);
  await w.wait(4000);
  ok('⛔ the same for a discount added in that moment: it stays, and the registers get it', added && w.html.includes('Neighbor') && w.sent().newDiscounts?.some((d) => d.name === 'Neighbor' && d.rate === 1500), w.sent().newDiscounts);
}
{
  const w = await opened({ slow: 100, look: 1000 });
  w.slow = 3000; w.section('printers'); w.slow = 50; w.section('regbuttons'); const moved = w.press(/^posBtnMove\('food',0,1\)$/);
  await w.wait(4000); const order = () => w.run('posBtnDraft().food.map((e)=>e.cat).join()');
  ok('⛔ …and for a button moved on Register buttons: it stays moved', moved && order() === 'Pasta,Dessert' && w.db.ct_pos_buttons.v.draft.food[0].cat === 'Pasta', order());
}
for (const theirs of [false, true]) {
  // …and for an item added: before it is sent, the page takes a moment to check the specials. This read is answered in that moment
  const w = await opened({ slow: 600, look: 2000 }); w.run(`posS.q='';posS.catFilter='Dessert';posRedraw()`);
  if (theirs) w.db.ct_pos_new_items = { v: [...clone(STORE.ct_pos_new_items), { cat: 'Dessert', name: 'PANNA COTTA', cents: 800 }], at: 5 };
  Object.assign(w.boxes, { 'ni-n-Dessert': 'BISCOTTI', 'ni-p-Dessert': '3' }); const added = w.press(/^posAddItem\('Dessert'\)$/);
  await w.wait(900); w.section('items'); await w.wait(6000); const there = w.html.includes('BISCOTTI'), had = (b) => b?.some((i) => i.name === 'BISCOTTI' && i.cents === 300);
  ok(`⛔ …and for an item he adds${theirs ? ', someone else’s list being the one that is read' : ''}: it stays on the page, is saved, and the registers get it`, added && there && had(w.db.ct_pos_new_items.v) && had(w.sent().added), [added, there, w.db.ct_pos_new_items.v, w.sent().added]);
}
{
  const w = await opened({ slow: 100, look: 1000 }); w.late = 3000;
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(2000); w.section('items'); await w.wait(500);
  const kept = shows(w, 'SORBET', '5.50'); await w.wait(12000);
  ok('⛔ a save that takes 3 seconds to get there, and Menu items clicked meanwhile: his price stays, and is saved and sent', kept && shows(w, 'SORBET', '5.50') && asGood(w), [kept, PRICES(w, w.db.ct_pos_prices.v)]);
}
{
  const w = await opened({ slow: 100, look: 1000 }), n = rounds(w);
  w.slow = 5000; w.section('items'); w.slow = 50; w.type('Dessert', 'SORBET', '5.50'); await w.wait(3000); const early = rounds(w) - n; await w.wait(9000);
  ok('⛔ a read so slow that his price is typed AND saved before it is answered: his price stays', shows(w, 'SORBET', '5.50') && asGood(w), PRICES(w, w.db.ct_pos_prices.v));
  ok('…that answer is dropped, so the page reads once more, and only once', early === 1 && rounds(w) === n + 2, [early, rounds(w) - n]);
}
// …and what is read in that moment can be someone else's copy, which doesn't have his price in it: his save is about to replace it, or just did
for (const [when, go] of [
  ['is waiting to be saved', async (w) => { elsewhere(w, 'CANNOLI', 700, 5); w.type('Dessert', 'SORBET', '5.50'); await w.wait(300); w.section('items'); }],
  ['is on its way', async (w) => { w.late = 3000; w.type('Dessert', 'SORBET', '5.50'); await w.wait(1900); elsewhere(w, 'CANNOLI', 700, 5); w.section('items'); }],
  ['was saved while the page was still reading', async (w) => { elsewhere(w, 'CANNOLI', 700, 5); w.slow = 5000; w.section('items'); w.slow = 100; w.type('Dessert', 'SORBET', '5.50'); await w.wait(5000); }]]) {
  const w = await opened({ slow: 100, look: 1000 }); await go(w); await w.wait(500); const kept = shows(w, 'SORBET', '5.50'); await w.wait(12000);
  const sent = w.sent().items['m:Dessert:SORBET']?.cents; w.late = 0; w.type('Dessert', 'GELATO', '8.00'); await w.wait(4000);
  ok(`⛔ someone else’s copy is read while his price ${when}: his price stays, reaches the registers, and his next one doesn’t wipe it`, kept && sent === 550 && PRICES(w, w.db.ct_pos_prices.v).SORBET === 550 && w.sent().items['m:Dessert:SORBET']?.cents === 550, [kept, sent, PRICES(w, w.db.ct_pos_prices.v)]);
}
{
  // Menu items is clicked while his price is waiting to leave; someone else saves right after it. He clicks nothing more.
  const w = await opened({ slow: 100, look: 1000 }), n = rounds(w);
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(300); w.section('items'); await w.wait(950); elsewhere(w, 'CANNOLI', 700, 5); await w.wait(3000);
  ok('⛔ a read that crossed his save is done again by itself once the save is in, so a newer price from elsewhere isn’t missed', shows(w, 'CANNOLI', '7.00') && shows(w, 'SORBET', '5.50'), PRICES(w, w.run('posPrices')));
  ok('…once, not over and over', rounds(w) === n + 2, rounds(w) - n);
}
{
  const w = await opened({ slow: 100, look: 1000 }), n = rounds(w);
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(300); w.section('items'); await w.wait(300); w.tab('DASH'); await w.wait(5000); const away = rounds(w) - n;
  w.tab('POS'); await w.wait(500);
  ok('…and not while another tab is open: coming back reads everything anyway', away === 1 && rounds(w) === n + 2 && shows(w, 'SORBET', '5.50'), [away, rounds(w) - n]);
}
for (const [how, first] of [['500', 0], ['down', 0], ['500', 1], ['down', 1]]) {
  const w = await opened({ slow: 100, look: 1000 }), all = { ...four, ...(first ? { GELATO: 800 } : {}) }; w.saveTrouble = (k, n) => (k === 'ct_pos_prices' && n === 1 + first ? how : null);
  if (first) { w.type('Dessert', 'GELATO', '8.00'); await w.wait(4000); }
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(300); w.section('items'); await w.wait(4000); w.section('items'); await w.wait(500); const n = rounds(w), kept = shows(w, 'SORBET', '5.50'); await w.wait(60000);
  const calm = rounds(w) === n; w.type('Dessert', 'CANNOLI', '6.25'); await w.wait(4000);
  ok(`⛔ a save that failed (${how}${first ? ', the one before it went well' : ''}): what he typed stays on the screen when the page reads again, and is saved with his next price`, kept && calm && eq(PRICES(w, w.db.ct_pos_prices.v), { ...all, CANNOLI: 625 }), [kept, calm, PRICES(w, w.db.ct_pos_prices.v)]);
}
{
  const w = await opened({ slow: 100, look: 1000 }); w.saveTrouble = (k, n) => (k === 'ct_pos_prices' ? 'down' : null);
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(3000); elsewhere(w, 'CANNOLI', 700, 5); w.section('items'); await w.wait(500);
  ok('…but a newer copy from someone else still comes in after a failed save', shows(w, 'CANNOLI', '7.00'), PRICES(w, w.run('posPrices')));
}
{
  const w = await opened({ slow: 100, look: 1000 }); w.saveTrouble = (k) => (k === 'ct_pos_prices' ? 'hang' : null);
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(2000); elsewhere(w, 'CANNOLI', 700, 5); w.section('items'); await w.wait(5000); const early = shows(w, 'CANNOLI', '7.00'); await w.wait(20000);
  ok('a save that is never answered holds this up for 20 seconds, not for good', !early && shows(w, 'CANNOLI', '7.00') && shows(w, 'SORBET', '5.50'), [early, PRICES(w, w.run('posPrices'))]);
}
{
  // two reads, and the first is answered last
  const w = await opened({ slow: 100, look: 1000 });
  w.slow = 5000; w.section('items'); w.slow = 100; await w.wait(200); elsewhere(w, 'CANNOLI', 700, 5); w.section('items'); await w.wait(1000);
  const came = shows(w, 'CANNOLI', '7.00'); await w.wait(6000);
  ok('⛔ the late answer to an earlier read doesn’t put the older copy back', came && shows(w, 'CANNOLI', '7.00'), [came, PRICES(w, w.run('posPrices'))]);
}
{
  // someone else, on another device, saves a price after his: that IS news
  const w = await opened({ slow: 100, look: 1000 });
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(4000);
  w.db.ct_pos_prices = { v: { ...clone(w.db.ct_pos_prices.v), 'm:Dessert:CANNOLI': 700 }, at: w.now() }; w.section('items'); await w.wait(1000); w.search('CANNOLI');
  ok('a price saved later on another device still comes in the next time it is read', w.html.includes('value="7.00"') && PRICES(w, w.run('posPrices')).SORBET === 550, PRICES(w, w.run('posPrices')));
}
{
  // Jarvis, 12/30/26: the times in the store come from whichever device saved, and this one's clock is a minute behind
  const w = await opened({ slow: 100, look: 1000 });
  w.type('Dessert', 'SORBET', '5.50'); await w.wait(4000); const his = w.db.ct_pos_prices.at; elsewhere(w, 'CANNOLI', 700, his - 60000);
  w.section('items'); await w.wait(1000); const came = shows(w, 'CANNOLI', '7.00') && shows(w, 'SORBET', '5.50'); w.type('Dessert', 'GELATO', '8.00'); await w.wait(4000);
  ok('⛔ a newer price from a device whose clock is a minute behind comes in too, and his next price doesn’t wipe it', came && eq(PRICES(w, w.db.ct_pos_prices.v), { ...four, GELATO: 800, CANNOLI: 700 }), [came, PRICES(w, w.db.ct_pos_prices.v)]);
}
// ── the menu file itself: his prices are matched to it, so without it the registers would be sent a menu with none ──
{
  const w = await opened({ menuFile: (n) => (n < 3 ? 500 : 200), look: 1000 });
  w.section('regbuttons'); const pressed = w.press(/^posBtnSend\(/) || w.press(/^posBtnMove\(/);
  w.run('posBtnSend(true)'); await w.wait(3000);
  ok('⛔ no menu file: Register buttons has nothing to press, and a Send sends nothing', !pressed && !w.db.ct_pos_live, w.sent().items);
  ok('…it says so', /the menu has not finished loading on this page — nothing was sent/.test(w.run('posBtnS.err')), w.run('posBtnS.err'));
  ok('…and offers to load it again', /Couldn't load the item database/.test(w.html) && w.press(/^posRetryCatalog\(\)$/) && (await w.wait(500), w.press(/^posRetryCatalog\(\)$/)) && (await w.wait(500), w.press(/^posBtnMove\('food',0,1\)$/)), w.html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(-200));
}
{
  const w = await opened({ menuFile: () => 500, look: 1000 }); w.run('posPublish()'); await w.wait(3000);
  ok('⛔ …the same for Publish: nothing goes out, and it says so', !w.db.ct_pos_live && !w.mini.ct_pos_live && /nothing was sent/.test(w.run('posS.publishErr')), [w.run('posS.publishErr'), w.sent().items]);
}
// ── ⛔ …and for the send he actually uses, the one that goes by itself after every change: it waits for the menu file ──
const sends = (w) => w.saves.filter((s) => s.k === 'ct_pos_live').length;
const WAITS = 'waiting for the menu to load Your change is saved. It goes to the registers by itself as soon as the menu has loaded.';
{
  const w = await opened({ menuFile: (n) => (n < 2 ? 500 : 200), look: 1000 });
  w.run(`posSetPrice(posEnc('m:Dessert:SORBET'),'5.50')`); await w.wait(5000);
  ok('⛔ no menu file: a price is saved with the others, and nothing goes to the registers', eq(PRICES(w, w.db.ct_pos_prices.v), four) && !w.db.ct_pos_live && !w.mini.ct_pos_live, [PRICES(w, w.db.ct_pos_prices.v), w.sent().items]);
  const quiet = ['items', 'regbuttons', 'discounts', 'printers'].filter((s) => { w.section(s); return !w.text().includes(WAITS) || !w.html.includes('posRetryCatalog()'); });
  ok('⛔ …all four menu sections say it is waiting, and offer to load the menu again', !quiet.length, quiet.concat(w.text().slice(-260)));
  await w.wait(60000); const none = !w.db.ct_pos_live; w.press(/^posRetryCatalog\(\)$/); await w.wait(20000);
  ok('⛔ …and once the menu is in, it goes out by itself: once, with every price he has', none && sends(w) === 1 && asGood(w) && eq(noClock(w.mini.ct_pos_live.v), GOOD.sent), [none, sends(w), w.sent().items]);
  ok('…and nothing says it is waiting any more', !w.text().includes('waiting for the menu') && !w.text().includes('as soon as the menu has loaded'), w.text().slice(-200));
}
{
  const w = await opened({ menuSlow: 8000, look: 1000 }); w.run(`posSetPrice(posEnc('m:Dessert:SORBET'),'5.50')`); await w.wait(4000);
  const said = w.text().includes(WAITS) && w.text().includes('Loading the item database'), none = !w.db.ct_pos_live; await w.wait(10000);
  ok('…the same when the menu file is only slow', said && none && sends(w) === 1 && asGood(w), [said, none, sends(w)]);
}
{
  const w = await opened({ menuFile: (n) => (n < 2 ? 500 : 200), look: 1000 }); w.press(/^posRetryCatalog\(\)$/); await w.wait(20000);
  ok('…and when nothing was waiting, loading the menu sends nothing', w.open() && sends(w) === 0 && nothingOut(w), sends(w));
}
{
  const w = await opened({ menuFile: () => 500, look: 1000 }); w.run(`posSetPrice(posEnc('m:Dessert:SORBET'),'5.50')`); w.section('reports'); const draws = w.draws; await w.wait(5000);
  ok('…and the note doesn’t redraw another section under his hands', w.draws === draws, w.draws - draws);
}
// ── no redraw where it isn't needed ──
{
  const w = await opened({ slow: 1000, look: 100 }); w.section('reports'); const draws = w.draws; await w.wait(3000);
  ok('settings that arrive while he is in another section don’t redraw it under his hands', w.draws === draws && (w.section('items'), w.open()), w.draws - draws);
  const again = w.draws; w.section('items'); await w.wait(3000);
  ok('…and reading the same settings again redraws nothing', w.draws === again + 1, w.draws - again);
}
{
  const w = await opened({ slow: 1000, look: 100 }); w.tab('DASH'); const draws = w.draws; await w.wait(3000);
  ok('…nor on another tab', w.draws === draws && (w.tab('POS'), w.open()), w.draws - draws);
}
// ── the tidy-up still runs, once everything is in ──
{
  const db = { ...STORE, ct_pos_prices: { ...STORE.ct_pos_prices, 'm:Dessert:CANNOLI': 595 } };
  const w = await opened({ db, trouble: (k, n) => (k === 'ct_pos_new_groups' && n === 1 ? '500' : null) }); await w.wait(2000);
  const waited = eq(w.db.ct_pos_prices.v, db.ct_pos_prices); await w.wait(8000);
  ok('a price that only says what the menu already says is still tidied away, after everything is in', waited && eq(w.db.ct_pos_prices.v, STORE.ct_pos_prices) && eq([...new Set(w.saves.map((s) => s.k))].sort(), ['ct_pos_live', 'ct_pos_prices']), [waited, w.saves.map((s) => s.k)]);
}
// ── the two small ones: a copied group keeps "pick several", and a new group never gets a deleted one's ──
const groups = async (o) => { const w = await opened({ look: 500, ...o }); w.run('posS.catFilter=POS_GROUPS_CAT;posRedraw()'); return w; };
const pub = (w, name) => Object.values(w.sent().groups || {}).find((g) => g.name === name) || {};
const make = async (w, name, required) => { w.answers = { prompt: name, ask: required }; const did = w.press(/^posNewGroup\(\)$/); await w.wait(3000); return did; };
const copy = async (w, key, name) => { w.answers = { prompt: name, ask: false }; const did = w.press(new RegExp(`posDuplicateGroup\\('${encodeURIComponent(key)}'\\)`)); await w.wait(3000); return did; };
const kind = (w, key, k) => w.press(new RegExp(`posSetGroupKind\\('${encodeURIComponent(key)}','${k}'\\)`));
{
  const w = await groups();
  kind(w, 'new:3', 'multi'); await copy(w, 'new:3', 'Steak Prep 2'); await copy(w, '20', 'Gelato 2'); await copy(w, '21', 'Shape 2');
  const a = pub(w, 'Steak Prep 2'), b = pub(w, 'Gelato 2'), c = pub(w, 'Shape 2');
  ok('⛔ a copy of a group set to "pick several" picks several too (one of his own)', a.multi === true && a.required === true && eq(a.choices, [{ name: 'butterfly', cents: 0 }]), a);
  ok('⛔ …and of one that came with the menu', b.multi === true && b.required === true && eq(b.choices.map((x) => x.name), ['lemon', 'mint chip', 'honey']), b);
  ok('a copy of a "pick one" group still picks one', c.multi === false && c.required === true && c.choices?.length === 2, c);
  kind(w, 'new:3', 'one'); await w.wait(3000);
  ok('the copy is its own: putting the original back to "pick one" leaves the copy alone', pub(w, 'Steak Prep').multi === false && pub(w, 'Steak Prep 2').multi === true, [pub(w, 'Steak Prep'), pub(w, 'Steak Prep 2')]);
}
{
  const w = await groups();
  await make(w, 'First', true); const first = pub(w, 'First'), key = Object.keys(w.sent().groups || {}).find((k) => w.sent().groups[k].name === 'First');
  kind(w, key, 'multi'); await w.wait(3000); const wasMulti = pub(w, 'First').multi;
  w.press(new RegExp(`^posDeleteNewGroup\\('${encodeURIComponent(key)}'\\)`)); await w.wait(3000);
  ok('deleting a group takes its "pick several" out of the store with it', first.multi === false && wasMulti === true && !(key in w.db.ct_pos_group_kinds.v) && eq(w.db.ct_pos_group_kinds.v, STORE.ct_pos_group_kinds), w.db.ct_pos_group_kinds.v);
  await make(w, 'Second', false); const second = pub(w, 'Second');
  ok('⛔ the next new group gets the same key, and still starts as "pick one", optional', !!w.sent().groups?.[key] && w.sent().groups[key].name === 'Second' && second.multi === false && second.required === false, [key, second]);
}
{
  // left in the store by a group deleted before today
  const db = { ...STORE, ct_pos_group_kinds: { ...STORE.ct_pos_group_kinds, 'new:10': 'multi' }, ct_pos_group_required: { ...STORE.ct_pos_group_required, 'new:10': true } };
  const w = await groups({ db }); await make(w, 'Fresh', false); const g = pub(w, 'Fresh');
  ok('⛔ the same when the old one was deleted before this fix and left its two switches behind', w.sent().groups?.['new:10']?.name === 'Fresh' && g.multi === false && g.required === false && eq(w.db.ct_pos_group_kinds.v, STORE.ct_pos_group_kinds) && eq(w.db.ct_pos_group_required.v, STORE.ct_pos_group_required), [g, w.db.ct_pos_group_kinds.v]);
  const v = await groups({ db }); await copy(v, 'new:3', 'Steak copy');
  ok('⛔ …and for a copy that gets that key', v.sent().groups?.['new:10']?.name === 'Steak copy' && pub(v, 'Steak copy').multi === false && !('new:10' in v.db.ct_pos_group_kinds.v), [pub(v, 'Steak copy'), v.db.ct_pos_group_kinds.v]);
}
{
  // an item’s own mods: taken down to none, the group goes; the next one gets its key back, and starts over at "pick several"
  const db = JSON.parse(JSON.stringify(STORE).replaceAll('new:9', 'new:4')), w = await groups({ db }), key = 'new:4';
  w.run(`posSetGroupKind(posEnc('${key}'),'one')`); await w.wait(2500); const one = w.sent().groups?.[key]?.multi;
  for (const m of ['lemon', 'mango']) w.run(`posRemoveGroupMod(posEnc('${key}'),posEnc('${m}'))`); await w.wait(2500);
  const gone = !w.sent().groups?.[key] && !(key in w.db.ct_pos_group_kinds.v);
  w.run(`posS.catFilter='all';posS.ownModsFor='m:Dessert:SORBET'`); w.search('SORBET'); const enc = w.run(`posEnc('m:Dessert:SORBET')`); Object.assign(w.boxes, { ['om-n-' + enc]: 'plum', ['om-p-' + enc]: '4' });
  const did = w.press(new RegExp(`^posAddOwnMod\\('${enc}'\\)$`)); await w.wait(3000); const g = w.sent().groups?.[key] || {};
  ok('⛔ an item’s own mods taken down to none, then a new one under the same key: "pick several" again, whatever the old ones were set to', one === false && did && g.multi === true && eq(g.choices, [{ name: 'plum', cents: 400 }]), [one, did, g]);
  ok('…and the old switch went out of the store with them', gone, w.db.ct_pos_group_kinds.v);
}
{
  const db = { ...STORE, ct_pos_new_groups: STORE.ct_pos_new_groups.slice(1), ct_pos_group_kinds: { 'new:4': 'one' }, ct_pos_group_required: { 'new:4': true } }, w = await groups({ db });
  const enc = w.run(`posEnc('m:Dessert:SORBET')`); w.run(`posS.catFilter='all';posS.ownModsFor='m:Dessert:SORBET'`); w.search('SORBET'); Object.assign(w.boxes, { ['om-n-' + enc]: 'plum', ['om-p-' + enc]: '4' });
  const did = w.press(new RegExp(`^posAddOwnMod\\('${enc}'\\)$`)); await w.wait(3000); const g = w.sent().groups?.['new:4'] || {};
  ok('⛔ …the same when the key was used and its switches left behind before this fix: optional, "pick several"', did && g.multi === true && g.required === false, [did, g]);
}
// ── the page's count moves on with the answer to his save, not only with the next read (from Jarvis's review, 12/30/26) ──
{
  // He sets Pasta Shape to "pick several". While that save is on its way a round of reads leaves, and what it finds is someone else's copy from before his
  // save was in. The last read of the round and the store's answer to him come right after each other, with nothing counted in between.
  const w = await groups({ slow: 100 }), n = rounds(w); w.late = 1000;
  const set = kind(w, '21', 'multi'); await w.wait(1300); w.db.ct_pos_group_kinds = { v: { ...STORE.ct_pos_group_kinds, 'new:9': 'one' }, at: 5 };
  const from = w.reads.length; w.slow = 3000; w.section('items'); await w.wait(50); const last = w.reads.slice(from).at(-1)?.k; w.slow = 100; await w.wait(8000); const again = rounds(w) - n;
  ok('(this case only means something for the setting a round reads LAST. If another one is now, use that one here)', last === 'ct_pos_group_kinds', last);
  w.late = 0; w.run('posS.catFilter=POS_GROUPS_CAT;posRedraw()'); kind(w, 'new:3', 'multi'); await w.wait(4000);
  ok('⛔ the last thing the page read before the store answered his save doesn’t count either: his change stays, and his next one doesn’t wipe it', set && w.db.ct_pos_group_kinds.v[21] === 'multi' && w.db.ct_pos_group_kinds.v['new:3'] === 'multi' && pub(w, 'Pasta Shape').multi === true, [set, w.db.ct_pos_group_kinds.v, pub(w, 'Pasta Shape')]);
  ok('…it is read once more by itself', again === 2, again);
}
ok('nothing in the page threw while all this ran', !unhandled.length, unhandled.slice(0, 2));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
