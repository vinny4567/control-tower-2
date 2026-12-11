// EVERY TAB IN THE SIDE PANE — Vinny, 12/07/26: "add the rest of the tabs in here as options".
//
//     node tools/check-split-tabs.mjs
//
// The side pane's picker used to list only URL panels (Schedule, Tipout, Map, Catering,
// Private Party), because a built-in tab rendered twice in ONE document collides on its
// fixed element ids — on Tips, that is somebody's pay. Now a built-in tab in the pane is
// this page loaded again as `?pane=<tab>`: its own document. This suite RUNS the picker
// list, the pane renderer and pane mode's settings guard.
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

const PANELS = [
  { id: 1, emoji: '📅', name: 'Schedule', url: 'https://sched.example.com/dashboard' },
  { id: 2, emoji: '💰', name: 'Tipout', url: 'https://tip.example.com/' },
  { id: 4, emoji: '🍱', name: 'Catering', url: 'https://order.example.com/catering-internal.html' },
  { id: 8, emoji: '🧮', name: 'Calculator', url: '' },
  { id: 9, emoji: '🔗', name: 'Launcher', url: 'https://x.example.org/', launcher: true },
];

function page({ active = 'docs', split = { on: true, panel: 'pos', pct: 50 }, search = '' } = {}) {
  const mk = () => ({ innerHTML: '', style: {}, classList: { toggle() {} } });
  const els = { viewport: mk(), viewport2: mk(), 'split-grip': mk() };
  const flushed = [];
  const fakeFrame = { contentWindow: { ctEmbedFlush: () => flushed.push(1) } };
  const store = {};
  const w = new Function('document', 'localStorage', 'location', 'cfgIn', 'start', `
    const DASH='dashboard',MAIL='mailbox',DOCS='docs',WED='weddings',LIQ='liquor',BANK='banking',POS='pos',ONLINE='online',XMAS='xmas',SPEC='specials';
    const KEY='angeli_tower_v2';
    ${line('const EMBED=(()=>')}
    let cfg=cfgIn, activeTab=start;
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    ${line('const SPLIT_MIN=')}
    var HOST=false,HOST_PHONE_PINS=[]; function hostTabs(){return []}  // the host version is off here (check-host-version covers it)
    ${grab('saveCfg')} ${grab('phoneTabs')} ${grab('splitPanels')} ${grab('splitState')} ${grab('splitSave')} ${grab('splitTabs')} ${grab('splitFlush')}
    let _splitLastKey='';
    ${grab('renderSplit')} ${grab('splitSetPanel')}
    return { EMBED, splitTabs, renderSplit, splitSetPanel, saveCfg, cfg: () => cfg, setActive: (t) => { activeTab = t; } };`)(
    {
      getElementById: (id) => els[id],
      body: { classList: { toggle() {}, remove() {} } },
      querySelector: (q) => (q === '#viewport2 iframe[data-pane]' && /data-pane=/.test(els.viewport2.innerHTML) ? fakeFrame : null),
    },
    { setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] ?? null },
    { search, pathname: '/control-tower-2/' },
    { panels: PANELS.map((p) => ({ ...p })), split: { ...split } }, active);
  return { w, els, store, flushed };
}

// ── the picker lists every tab ───────────────────────────────────────────────────────────
{
  const p = page();
  const tabs = p.w.splitTabs();
  const ids = tabs.map((t) => t.id);
  for (const id of ['dashboard', 'mailbox', 'docs', 'weddings', 'liquor', 'banking', 'pos', 'xmas', 'specials', 'online'])
    ok(`built-in tab "${id}" is offered`, ids.includes(id));
  ok('the URL panels are still offered (Schedule, Tipout, Catering)', [1, 2, 4].every((i) => ids.includes(i)));
  ok('the Calculator (a panel with no URL) is offered', ids.includes(8));
  ok('a launcher panel is NOT (it only opens a new window)', !ids.includes(9));
  ok('bar order: Weddings sits right after Catering, like the tab bar', ids.indexOf('weddings') === ids.indexOf(4) + 1);
  const cat = tabs.find((t) => t.id === 4), pos = tabs.find((t) => t.id === 'pos'), calc = tabs.find((t) => t.id === 8);
  ok('a URL panel loads its own URL', cat.url === 'https://order.example.com/catering-internal.html' && !cat.builtin);
  ok('a built-in tab loads THIS page in pane mode', pos.url === '/control-tower-2/?pane=pos' && pos.builtin);
  ok('the Calculator loads in pane mode too', calc.url === '/control-tower-2/?pane=8' && calc.builtin);
}

// ── the pane renders it ──────────────────────────────────────────────────────────────────
{
  const p = page({ active: 'docs', split: { on: true, panel: 'pos', pct: 50 } });
  p.w.renderSplit();
  const h = p.els.viewport2.innerHTML;
  ok('POS on the right while Docs is on the left → a separate document (iframe ?pane=pos)', /<iframe src="\/control-tower-2\/\?pane=pos" data-pane="pos"/.test(h));
  ok('…and it is NOT tagged data-panel (ctPanelFrame looks those up for real panels)', !/data-panel=/.test(h));
  ok('the picker lists all 14 choices (this fixture) with POS selected', (h.match(/<option /g) || []).length === 14 && /<option value="pos" selected>/.test(h));

  p.w.setActive('pos'); p.w.renderSplit();
  ok('⛔ the same built-in tab never opens on BOTH sides — the pane says so instead', /is open on the left/.test(p.els.viewport2.innerHTML) && !/<iframe/.test(p.els.viewport2.innerHTML));
  ok('…and the pane document was asked to save its typing before it was thrown away', p.flushed.length === 1);

  p.w.setActive('docs'); p.w.renderSplit();
  ok('moving the left side away brings the right pane back', /data-pane="pos"/.test(p.els.viewport2.innerHTML));
  const again = p.els.viewport2.innerHTML; p.els.viewport2.innerHTML = again + '<!--untouched-->'; p.w.renderSplit();
  ok('a re-render with nothing changed does not rebuild (no reload of what is being typed)', /untouched/.test(p.els.viewport2.innerHTML));

  p.w.splitSetPanel('4');
  ok('picking a numbered panel stores the NUMBER (so it matches the panel id)', p.w.cfg().split.panel === 4);
  ok('…and loads its URL as a real panel', /data-panel="4"/.test(p.els.viewport2.innerHTML));
  p.w.splitSetPanel('liquor');
  ok('picking a built-in stores its string id', p.w.cfg().split.panel === 'liquor' && /\?pane=liquor/.test(p.els.viewport2.innerHTML));
}
{
  const p = page({ active: 4, split: { on: true, panel: 4, pct: 50 } });
  p.w.renderSplit();
  ok('a URL panel on both sides is still allowed (separate frames, as before)', /data-panel="4"/.test(p.els.viewport2.innerHTML));
}

// ── pane mode ────────────────────────────────────────────────────────────────────────────
{
  ok('no ?pane → normal Watch Tower', page({ search: '' }).w.EMBED === null);
  ok('?pane=pos → pane mode for POS', page({ search: '?pane=pos' }).w.EMBED === 'pos');
  ok('?pane=8 → the number 8 (panel ids are numbers)', page({ search: '?pane=8' }).w.EMBED === 8);
  const main = page({ search: '' }); main.w.saveCfg();
  ok('the main window still saves its settings', 'angeli_tower_v2' in main.store);
  const pane = page({ search: '?pane=pos' }); pane.w.saveCfg();
  ok('⛔ pane mode NEVER writes the shared settings (it would clobber the left tab + split)', !('angeli_tower_v2' in pane.store));
}
ok('pane mode starts on its own tab, not the saved one', /activeTab=EMBED!=null\?EMBED:\(cfg\.activeTab\|\|DASH\)/.test(src));
ok('pane mode hides the header from the first paint', /html\.embed-boot #app-header/.test(src) && /document\.documentElement\.classList\.add\('embed-boot'\)/.test(src));
ok('pane mode does not poll Gmail unless it shows mail', /if\(EMBED!=null&&EMBED!==DASH&&EMBED!==3\)return;/.test(grab('startGmailPolling')));
ok('pane mode does not register the service worker', /if\('serviceWorker'in navigator&&EMBED==null\)/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
