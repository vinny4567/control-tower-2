// 📱 PHONE LAYOUT — Vinny 12/02: "have the watch tower session do the same phone view for the
// watch tower" (the old Control Tower got it in control-tower 70a655d).
//
//     node tools/check-phone.mjs
//
// RUN, not read, for the bar/More/switch: the real functions against a tiny fake page. The CSS is
// parsed rule by rule: anything new must hang off body.phone, or an iPad would change too.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const grab = (name) => {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name);
  let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
  throw new Error('unbalanced ' + name);
};
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };

function page({ stored, active = 'dashboard', panels } = {}) {
  const mk = () => ({ _c: new Set(), _a: {}, innerHTML: '', textContent: '', classList: null, setAttribute(k, v) { this._a[k] = v; } });
  const els = { 'phone-bar': mk(), 'phone-more': mk(), 'phone-title': mk(), 'phone-sw': mk() }, body = mk();
  for (const e of [...Object.values(els), body]) e.classList = { contains: (c) => e._c.has(c), toggle: (c, on) => { const v = on === undefined ? !e._c.has(c) : !!on; v ? e._c.add(c) : e._c.delete(c); return v; } };
  const store = { ...(stored || {}) }, calls = { render: 0, sw: [] };
  const boot = line('applyPhone((()=>');
  const w = new Function('document', 'localStorage', 'calls', 'cfg', 'start', `
    const DASH='dashboard',MAIL='mailbox',DOCS='docs',WED='weddings',LIQ='liquor',BANK='banking',POS='pos',ONLINE='online',XMAS='xmas',SPEC='specials';
    let activeTab=start;
    function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    function renderViewport(){calls.render++} function renderAll(){calls.render++} function renderTabs(){calls.render++}
    function switchTab(id){calls.sw.push(id);activeTab=id;renderPhoneBar()}
    ${line('const PHONE_LS=')}
    ${line('const PHONE_PINS=')}
    var HOST=false,HOST_PHONE_PINS=[]; function hostTabs(){return []}  // the host version is off here (check-host-version covers it)
    ${grab('phoneTabs')} ${grab('renderPhoneBar')} ${grab('togglePhoneMore')} ${grab('applyPhone')} ${grab('togglePhone')}
    return {boot(){${boot}},renderPhoneBar,togglePhone,togglePhoneMore,PHONE_PINS,click:(h)=>eval(h)};`)(
    { getElementById: (id) => els[id], body }, { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, calls,
    { panels: panels || [{ id: 1, name: 'Schedule', emoji: '📅' }, { id: 2, name: 'Tipout', emoji: '💵' }, { id: 5, name: 'Map', emoji: '🗺️' }, { id: 4, name: 'Catering', emoji: '🍝' }, { id: 7, name: 'Private Party', emoji: '🎉' }, { id: 8, name: 'Calculator', emoji: '🧮' }, { id: 99, name: 'Added <one>', emoji: '🔗' }] }, active);
  return { w, els, body, store, calls };
}
const btns = (h) => [...h.matchAll(/<button class="([^"]*)" onclick="([^"]*)">/g)].map((m) => ({ cls: m[1], go: m[2] }));
const target = (b) => { const m = b.go.match(/switchTab\((?:'([^']+)'|(\d+))\)/); return m ? (m[1] || +m[2]) : null; };

// ── the switch ───────────────────────────────────────────────────────────────────────────────
{ const p = page(); p.w.boot(); ok('⛔ off by default on a device that never touched it', !p.body._c.has('phone') && p.els['phone-sw']._a['aria-checked'] === 'false'); }
{ const p = page({ stored: { angeli_tower_phone: '1' } }); p.w.boot(); ok('⛔ the OLD Control Tower’s switch (same origin) does not turn this one on', !p.body._c.has('phone')); }
{ const p = page(); p.w.boot(); p.w.togglePhone();
  ok('on: applies at once and is remembered', p.body._c.has('phone') && p.els['phone-sw']._a['aria-checked'] === 'true' && Object.keys(p.store).length === 1);
  ok('…under its own key, never the old tower’s', !('angeli_tower_phone' in p.store));
  ok('⛔ and nothing re-renders, so nothing half-typed is lost', p.calls.render === 0 && p.calls.sw.length === 0);
  const again = page({ stored: p.store }); again.w.boot(); ok('still on after a reload', again.body._c.has('phone'));
  p.w.togglePhoneMore(true); p.w.togglePhone(); ok('off again: class gone, More closed, remembered off', !p.body._c.has('phone') && !p.els['phone-more']._c.has('open') && Object.values(p.store)[0] === '0'); }

// ── every tab is one or two taps away ────────────────────────────────────────────────────────
{ const p = page(); p.w.renderPhoneBar();
  const bar = btns(p.els['phone-bar'].innerHTML), more = btns(p.els['phone-more'].innerHTML);
  ok('the bar is four tabs and More', bar.length === 5 && bar.slice(0, 4).every((b) => target(b) !== null) && target(bar[4]) === null && /More/.test(p.els['phone-bar'].innerHTML));
  ok('Dashboard, Email, Schedule, POS', JSON.stringify(bar.slice(0, 4).map(target)) === '["dashboard","mailbox",1,"pos"]');
  const reach = [...bar.slice(0, 4), ...more].map(target);
  const want = ['dashboard', 'mailbox', 'docs', 1, 2, 5, 4, 'weddings', 7, 8, 99, 'liquor', 'banking', 'pos', 'xmas', 'specials', 'online'];
  ok('⛔ bar + More = every tab, once each', reach.length === want.length && want.every((t) => reach.filter((r) => r === t).length === 1));
  // the desktop tab bar is the truth: whatever it can open, the phone must too
  const desk = [...grab('renderTabs').matchAll(/switchTab\('\$\{([A-Z]+)\}'\)/g)].map((m) => m[1]);
  const list = grab('phoneTabs'); ok('every fixed tab in the desktop bar is in the phone list (' + desk.length + ')', desk.length >= 8 && desk.every((k) => new RegExp('id:' + k + '\\b').test(list)));
  ok('a panel name is escaped', p.els['phone-more'].innerHTML.includes('Added &lt;one&gt;') && !p.els['phone-more'].innerHTML.includes('<one>'));
  p.w.togglePhoneMore(); const opened = p.els['phone-more']._c.has('open'); p.w.click(more[0].go);
  ok('a tap in More opens that tab and closes the sheet', opened && p.calls.sw[0] === target(more[0]) && !p.els['phone-more']._c.has('open'));
  const n = p.calls.sw.length; p.w.click(more[0].go); ok('a tap on the tab already open does not reload it', p.calls.sw.length === n);
  ok('the header shows the open tab’s name', p.els['phone-title'].textContent === 'Docs');
  ok('More lights up when the open tab lives in it', / active/.test(btns(p.els['phone-bar'].innerHTML)[4].cls)); }
{ const p = page({ panels: [{ id: 2, name: 'Tipout' }] }); let threw = false; try { p.w.renderPhoneBar(); } catch { threw = true; } ok('a removed Schedule panel leaves three tabs and More, not a crash', !threw && btns(p.els['phone-bar'].innerHTML).length === 4); }
ok('the bar is redrawn with the normal tabs', /renderPhoneBar\(\)/.test(grab('renderTabs').replace(/\/\/.*$/gm, '')));

// ── the CSS never reaches an iPad ────────────────────────────────────────────────────────────
{ const a = src.indexOf('/* ── PHONE LAYOUT'), b = src.indexOf('</style>', a);
  const css = src.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media\([^)]*\)\{/g, '');
  const OWN = /^(#phone-bar|#phone-more|\.phone-only|\.pb-btn|\.pm-sheet|\.pm-btn|\.phone-row|\.sw)(?![\w-])/;   // elements that only exist for this feature
  const sels = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(/,(?![^(]*\))/)).map((s) => s.trim()).filter(Boolean);
  const leak = sels.filter((s) => !/^body\.phone(?![\w-])/.test(s) && !OWN.test(s));
  ok('⛔ all ' + sels.length + ' selectors hang off body.phone or a phone-only element' + (leak.length ? ' — LEAK: ' + leak.join(' | ') : ''), sels.length > 60 && !leak.length);
  ok('the bar and More are hidden until the switch is on', /^\s*#phone-bar,#phone-more,\.phone-only\{display:none\}/m.test(css));
  ok('fields are 16px (iOS zooms the page into anything smaller)', /body\.phone input:not\(\[type=checkbox\]\)[^{]*body\.phone select,body\.phone textarea\{font-size:16px!important\}/.test(css));
  // the pinned-column rule once matched "border-right:" and un-pinned the NAMES
  ok('⛔ Tips: only the right-pinned totals are let go, never the name column', /\[style\*="sticky;right:"\]\{position:static/.test(css) && !/\[style\*="right:"\]/.test(css) && /position:sticky;right:\$\{PIN_W\}px/.test(src) && /position:sticky;right:0/.test(src)); }
// the report wrappers the phone CSS relies on
ok('each report is wrapped in rep-<name>', /<div class="rep-\$\{esc\(String\(show\)\)\}">/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
