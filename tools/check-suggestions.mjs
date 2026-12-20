// POS back office → 💡 Suggestions (Vinny 12/19/26: "give me a new tab in the back office called
// suggestions where i can set them to cycle through the suggestions board"). Built to the MINI's
// contract (Jarvis 12/19): GET/POST /api/host/suggest-config, whole config, 400 + reason.
// RUN against a fake mini: load, edit, save, READ-BACK before "Saved", 404 = "doesn't have this yet".
//     node tools/check-suggestions.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const a = src.indexOf('// ─── SUGGESTIONS (Vinny 12/19/26)'), s1 = src.indexOf('function sgHTML(){', a), b = src.indexOf('\n}\n', s1) + 3;
const BLOCK = src.slice(a, b);
const DEF = { rotate_sec: 8, rules: {
  'cut-labor': { on: true, text: "It's slow. You can send a server home.", slow_guests_per_server: 8, min_servers: 2 },
  'busser-silverware': { on: true, text: 'Slow stretch: put a busser on silverware.', slow_guests_per_server: 8 },
  'start-closing': { on: true, text: 'Time to start closing work.', lead_min: 60 } }, custom: [] };
const clone = (x) => JSON.parse(JSON.stringify(x));
function world(mini) {
  const ctx = { calls: [], alerts: [], confirms: true, mini };
  new Function('ctx', `
    const POS='pos'; let activeTab='pos'; const posS={sec:'suggest',srv:'http://localhost:4320'};
    function posRedraw(){ctx.redraws=(ctx.redraws||0)+1;} ${src.slice(src.indexOf('function esc(s){'), src.indexOf('\n', src.indexOf('function esc(s){')))}   // the PAGE's esc — it throws on a number, and a kinder stub hid that once
    const posCardCss='',posInput=''; function posBtn(){return '';}
    function posAuthNote(){return '⚠ no key';}
    function alert(m){ctx.alerts.push(m);} function confirm(){return ctx.confirms;}
    const document={getElementById:()=>null}; function setTimeout(){}
    async function posSrv(p,o){ctx.calls.push({p,m:(o&&o.method)||'GET',body:o&&o.body?JSON.parse(o.body):null});return ctx.mini(p,o);}
    ${BLOCK}
    Object.assign(ctx,{sgLoad,sgSave,sgSet,sgNum,sgTime,sgDay,sgAddCustom,sgDelCustom,sgHTML,sgProblem,st:()=>sgS});
  `)(ctx);
  return ctx;
}
// a fake mini that stores what it is sent
function store(initial) {
  let cfg = initial ? clone(initial) : null, at = 1;
  return { f: async (p, o) => {
    if (p !== '/api/host/suggest-config') return { ok: false, status: 404, body: {} };
    if (o && o.method === 'POST') { cfg = clone(JSON.parse(o.body).config); at++; return { ok: true, status: 200, body: { ok: true, config: cfg, at } }; }
    return { ok: true, status: 200, body: { ok: true, config: clone(cfg || DEF), at } };
  }, get: () => cfg };
}

// ── load + render ─────────────────────────────────────────────────────────────
{
  const m = store(); const w = world(m.f);
  await w.sgLoad();
  ok('loads the defaults from GET /api/host/suggest-config', w.st().draft && w.st().draft.rotate_sec === 8 && w.calls[0].p === '/api/host/suggest-config' && w.calls[0].m === 'GET');
  let h = '', threw = null; try { h = w.sgHTML(); } catch (e) { threw = String(e); }
  ok('the tab draws with numbers in its boxes (the page\'s esc throws on a raw number — it did, 12/19)', !threw, threw);
  ok('the tab shows seconds per suggestion and all three built-ins with their words', /Seconds per suggestion/.test(h) && /Cut labor/.test(h) && /Busser to silverware/.test(h) && /Start closing work/.test(h) && h.includes('Time to start closing work.'));
  ok('…their numbers in plain words', /Slow = fewer than/.test(h) && /guests per server in the last hour/.test(h) && /Only when at least/.test(h) && /servers are on/.test(h) && /minutes before close/.test(h));
  ok('…the note: Host Stand 1, 4:30 until close, nothing on Mondays', /Shows on Host Stand 1 from 4:30 until close\. Nothing on Mondays\./.test(h));
  if (threw) { console.log('\n1+ FAILED (render threw)'); process.exit(1); }
  ok('a fresh load is not "Saved" and not "Not saved yet"', !/Saved ✓|Not saved yet/.test(h));

  // ── edit + save ─────────────────────────────────────────────────────────────
  w.sgSet('rules.cut-labor.on', false, true);
  w.sgNum('rules.cut-labor.slow_guests_per_server', '6');
  w.sgSet('rules.start-closing.text', '  Start side work now.  ', false);
  w.sgNum('rotate_sec', '10');
  w.sgAddCustom();
  w.sgSet('custom.0.text', 'Check the patio heaters', false);
  w.sgDay(0, 5); w.sgDay(0, 6); w.sgDay(0, 5);
  w.sgTime('custom.0.from', '17:00'); w.sgTime('custom.0.to', '19:30');
  ok('unsaved edits say "Not saved yet"', /Not saved yet/.test(w.sgHTML()));
  await w.sgSave();
  const post = w.calls.find((c) => c.m === 'POST');
  ok('Save POSTs the WHOLE config as {config}', post && post.body && post.body.config && post.body.config.rules && post.body.config.rules['busser-silverware'] && post.body.config.custom);
  const c = post.body.config;
  ok('…with the edits: cut labor off, 6 guests, 10 seconds, trimmed words', c.rules['cut-labor'].on === false && c.rules['cut-labor'].slow_guests_per_server === 6 && c.rotate_sec === 10 && c.rules['start-closing'].text === 'Start side work now.');
  ok('…and the custom one: id c_…, on, days [6] (Fri toggled off again), 17:00–19:30', /^c_[a-z0-9]+$/.test(c.custom[0].id) && c.custom[0].on === true && JSON.stringify(c.custom[0].days) === '[6]' && c.custom[0].from === '17:00' && c.custom[0].to === '19:30' && c.custom[0].text === 'Check the patio heaters', c.custom);
  ok('"Saved" only after a GET read it back', w.calls.at(-1).m === 'GET' && /Saved ✓/.test(w.sgHTML()), w.calls.map((x) => x.m));
  ok('the mini really holds it', m.get() && m.get().rotate_sec === 10);
  w.sgDay(0, 6);
  ok('no days picked = null (every open day)', w.st().draft.custom[0].days === null);
}
// ── read-back that differs is NOT "Saved" ─────────────────────────────────────
{
  let cfg = clone(DEF);
  const w = world(async (p, o) => {
    if (o && o.method === 'POST') return { ok: true, status: 200, body: { ok: true, config: JSON.parse(o.body).config, at: 2 } };   // echoes…
    return { ok: true, status: 200, body: { ok: true, config: clone(cfg), at: 2 } };                                                     // …but stored nothing
  });
  await w.sgLoad(); w.sgNum('rotate_sec', '20'); await w.sgSave();
  ok('⛔ a POST that echoes but stored nothing is NOT "Saved" — it says so', !/Saved ✓/.test(w.sgHTML()) && /kept something different/.test(w.sgHTML()));
  ok('…and shows what the mini actually has (8)', w.st().draft.rotate_sec === 8);
}
// ── 400 shows the reason; client checks catch the limits ──────────────────────
{
  const w = world(async (p, o) => (o && o.method === 'POST') ? { ok: false, status: 400, body: { ok: false, reason: 'text too long on cut-labor' } } : { ok: true, status: 200, body: { ok: true, config: clone(DEF), at: 1 } });
  await w.sgLoad(); w.sgNum('rotate_sec', '9'); await w.sgSave();
  ok('a 400 shows the mini\'s reason', /Not saved: text too long on cut-labor/.test(w.sgHTML()));
  const P = (d) => w.sgProblem(d);
  const D = () => clone(DEF);
  ok('limits: rotate_sec 2 and 61 refused, 3 and 60 fine', P({ ...D(), rotate_sec: 2 }) && P({ ...D(), rotate_sec: 61 }) && !P({ ...D(), rotate_sec: 3 }) && !P({ ...D(), rotate_sec: 60 }));
  let d = D(); d.rules['cut-labor'].min_servers = 11; ok('min_servers 11 refused', /Cut labor/.test(P(d)));
  d = D(); d.rules['start-closing'].lead_min = 4; ok('lead_min 4 refused', /Start closing/.test(P(d)));
  d = D(); d.rules['busser-silverware'].slow_guests_per_server = 51; ok('slow_guests_per_server 51 refused', /Busser/.test(P(d)));
  d = D(); d.rules['cut-labor'].text = '   '; ok('empty words refused', /1 to 200/.test(P(d)));
  d = D(); d.rules['cut-labor'].text = 'x'.repeat(201); ok('201 characters refused', /1 to 200/.test(P(d)));
  d = D(); d.custom = [{ id: 'c_1', text: 'a', on: true, days: null, from: '19:00', to: '18:00' }]; ok('from after to refused', /before the to/.test(P(d)));
  d = D(); d.custom = [{ id: 'c_1', text: 'a', on: true, days: null, from: '19:00', to: null }]; ok('only one of from/to refused', /both/.test(P(d)));
  d = D(); d.custom = Array.from({ length: 21 }, (_, i) => ({ id: 'c_' + i, text: 'a', on: true, days: null, from: null, to: null })); ok('21 custom refused', /20/.test(P(d)));
  const before = w.calls.length; w.sgNum('rotate_sec', '99'); await w.sgSave();
  ok('a bad value is stopped here with words, no POST sent', w.calls.length === before && /3 to 60/.test(w.sgHTML()));
}
// ── the mini without the route ────────────────────────────────────────────────
{
  const w = world(async () => ({ ok: false, status: 404, body: {} }));
  await w.sgLoad();
  ok('no route on the mini → "the back office doesn\'t have this yet", not an error', /doesn\u2019t have this yet/.test(w.sgHTML()) && !/Could not/.test(w.sgHTML()));
}
// ── wiring ────────────────────────────────────────────────────────────────────
ok('Suggestions is a back-office section', /\['suggest','Suggestions'\]/.test(src) && /posS\.sec==='suggest'\?sgHTML\(\)/.test(src) && /if\(s==='suggest'\)sgLoad\(\);/.test(src));
console.log(bad ? `\n${bad} FAILED` : '\nall suggestions checks passed');
process.exit(bad ? 1 : 0);
