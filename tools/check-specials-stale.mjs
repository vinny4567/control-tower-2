// 🍝→🧾 A STALE DEVICE MUST NOT PUT LAST WEEK'S SPECIALS BACK (Jarvis review of 67aea67).
//
//     node tools/check-specials-stale.mjs
//
// (12/05–12/06 the Specials tab wrote each rotation straight into ct_pos_new_items / ct_pos_routing /
// ct_pos_live; Vinny 12/06 took that out — the guard stays: any device's newer store wins.) A device that loaded the POS stores BEFORE that, and then edits anything, used to
// rebuild the register blob and re-save those stores from its stale memory. posSpFresh() now reads
// the two stores fresh before every publish and every save of them, and a NEWER store's Specials
// entries/routes replace ours. RUN, not read: the real functions are lifted out of index.html.
import { readFileSync } from 'node:fs';
const SRC = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

// Lift `function name(` … matching brace, skipping braces inside strings / template literals.
function scanEnd(src, j, open, close) {
  let depth = 0, q = null;
  for (let k = j; k < src.length; k++) {
    const c = src[k];
    if (q) { if (c === '\\') { k++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === open) depth++;
    else if (c === close) { depth--; if (depth === 0) return k; }
  }
  throw new Error('unbalanced');
}
const grab = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  return src.slice(i, scanEnd(src, src.indexOf('{', src.indexOf(')', i)), '{', '}') + 1) + '\n';
};
const grabConst = (src, name) => {
  const i = src.indexOf('const ' + name + '=');
  if (i < 0) throw new Error('missing const ' + name);
  const j = i + ('const ' + name + '=').length, c = src[j];
  if (c === '[' || c === '{') return src.slice(i, scanEnd(src, j, c, c === '[' ? ']' : '}') + 1) + ';\n';
  return src.slice(i, src.indexOf(';', j) + 1) + '\n';
};
const FNS = ['posSpTake', 'posSpTakeRoutes', 'posSpFresh', 'posSpFreshOrThrow', 'posSpApply', 'posSpSave'];
const CONSTS = ['posSpIs', 'posSpKeyIs'];
const build = (src) => new Function(`
  const KV_FAIL=Object.freeze({fail:true});const kvFailed=r=>r===KV_FAIL;let STORE={};const kvGet=async k=>STORE[k]===KV_FAIL?KV_FAIL:(STORE[k]||null);
  let posNewItems=[],posRouting={};const kvPending={},kvPushTimers={},SENT=[];const kvSend=(k,p,ka)=>SENT.push({k,p});const posSpSeen={ct_pos_new_items:0,ct_pos_routing:0};
  ${src.match(/^const posSettings=.*$/m)[0]}${grab(src, 'posSaveSent')}  // 12/30/26: posSpSave says how long it is on its way (check-pos-settings-loaded)
  ${CONSTS.map((c) => grabConst(src, c)).join('')}${FNS.map((f) => (f === 'posSpFresh' || f === 'posSpFreshOrThrow' ? 'async ' : '') + grab(src, f)).join('')}
  return {${FNS.join(',')},KV_FAIL,posSpSeen,set:(s,ni,rt)=>{STORE=s;posNewItems=ni;posRouting=rt;},get:()=>({posNewItems,posRouting}),SENT,kvPending,kvPushTimers};`)();

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '  → ' + JSON.stringify(got))); };

// Device A loaded at 100: last week's specials. Then B (the Specials tab) wrote this week's at 500.
const A_ITEMS = [{ cat: 'Pasta', name: 'Gnocchi', cents: 1800 }, { cat: 'Specials', name: 'Old Special', cents: 2995 }, { cat: 'Pasta', name: 'A added', cents: 100 }];
const A_ROUTES = { 'm:Pasta:Gnocchi': ['Main'], 'm:Specials:Old Special': ['Salad'], 'm:Seafood:Y': ['Pizza'] };
const B_ITEMS = [{ cat: 'Pasta', name: 'Gnocchi', cents: 1800 }, { cat: 'Specials', name: 'Brussel Sprouts', cents: 1795 }, { cat: 'Specials', name: 'Veal Pesto', cents: 3295 }];
const B_ROUTES = { 'm:Pasta:Gnocchi': ['Main'], 'm:Specials:Veal Pesto': ['Pizza'] };

const checks = async (B) => {
  const r = []; const t = (n, c, g) => r.push([n, c, g]);
  // 1) the store is newer → adopt its Specials, keep everything else ours
  B.set({ ct_pos_new_items: { v: B_ITEMS, at: 500 }, ct_pos_routing: { v: B_ROUTES, at: 500 } }, A_ITEMS.map((x) => ({ ...x })), { ...A_ROUTES });
  B.posSpSeen.ct_pos_new_items = 100; B.posSpSeen.ct_pos_routing = 100;
  const f = await B.posSpFresh(); const g = B.get();
  t('⛔ a newer rotation\'s Specials replace this device\'s stale ones', JSON.stringify(g.posNewItems.filter((a) => a.cat === 'Specials').map((a) => a.name)) === '["Brussel Sprouts","Veal Pesto"]', g.posNewItems);
  t('…and this device\'s own non-Specials items stay (incl. one only it has)', g.posNewItems.some((a) => a.name === 'A added') && g.posNewItems.some((a) => a.name === 'Gnocchi'));
  t('⛔ routes: the old special\'s route goes, the new rotation\'s routes come in', !('m:Specials:Old Special' in g.posRouting) && g.posRouting['m:Specials:Veal Pesto'][0] === 'Pizza');
  t('…and every non-Specials route stays ours (even one the store lacks)', g.posRouting['m:Seafood:Y'][0] === 'Pizza' && g.posRouting['m:Pasta:Gnocchi'][0] === 'Main');
  t('what was adopted is remembered, so it isn\'t adopted again', B.posSpSeen.ct_pos_new_items === 500 && B.posSpSeen.ct_pos_routing === 500 && f.ct_pos_new_items && f.ct_pos_routing);
  // 2) a queued save of the stale list is corrected, and its at beats the store's
  const q = B.posSpApply('ct_pos_new_items', { v: A_ITEMS, at: 300 }, f);
  t('⛔ a queued save carrying the stale list goes out with the NEW Specials, at > the store\'s', q.at === 501 && q.v.filter((a) => a.cat === 'Specials').length === 2 && q.v.some((a) => a.name === 'A added'), q);
  const qr = B.posSpApply('ct_pos_routing', { v: A_ROUTES, at: 300 }, f);
  t('…same for routing', !('m:Specials:Old Special' in qr.v) && qr.v['m:Specials:Veal Pesto'][0] === 'Pizza' && qr.v['m:Seafood:Y'][0] === 'Pizza');
  t('a save with nothing newer found is sent exactly as it was', B.posSpApply('ct_pos_new_items', { v: A_ITEMS, at: 300 }, {}).v === A_ITEMS);
  // 3) store NOT newer than what this device loaded/wrote → ours stand (a hand-added special survives)
  const mine = [...A_ITEMS, { cat: 'Specials', name: 'Hand Added', cents: 999 }];
  B.set({ ct_pos_new_items: { v: B_ITEMS, at: 500 }, ct_pos_routing: { v: B_ROUTES, at: 500 } }, mine, { ...A_ROUTES });
  B.posSpSeen.ct_pos_new_items = 600; B.posSpSeen.ct_pos_routing = 600;
  const f2 = await B.posSpFresh();
  t('a store this device has already seen changes nothing here', !f2.ct_pos_new_items && B.get().posNewItems.some((a) => a.name === 'Hand Added') && B.get().posRouting['m:Specials:Old Special']);
  // 4) a failed read adopts nothing
  B.set({ ct_pos_new_items: B.KV_FAIL, ct_pos_routing: B.KV_FAIL }, A_ITEMS.map((x) => ({ ...x })), { ...A_ROUTES });
  B.posSpSeen.ct_pos_new_items = 0; B.posSpSeen.ct_pos_routing = 0;
  const f3 = await B.posSpFresh();
  t('⛔ a failed read adopts nothing (never treated as an empty list)', !f3.ct_pos_new_items && !f3.ct_pos_routing && B.get().posNewItems.length === 3 && B.get().posRouting['m:Seafood:Y']);
  // 5) ⛔ a failed read: a save is NOT sent unchecked — it waits in the queue for a retry
  t('the failed reads are reported', JSON.stringify(f3.failed) === '["ct_pos_new_items","ct_pos_routing"]', f3.failed);
  B.SENT.length = 0;
  B.posSpSave('ct_pos_new_items', { v: A_ITEMS, at: 900 }, false); await new Promise((r) => setTimeout(r, 5));
  t('⛔ a save whose fresh read failed is not sent; it is queued again', B.SENT.length === 0 && B.kvPending.ct_pos_new_items && B.kvPending.ct_pos_new_items.at === 900, B.SENT);
  clearTimeout(B.kvPushTimers.ct_pos_new_items); delete B.kvPending.ct_pos_new_items;
  let threw = false; try { await B.posSpFreshOrThrow(); } catch (e) { threw = /nothing was sent/.test(e.message); }
  t('⛔ a register publish stops on a failed read', threw);
  // …and with good reads the save goes out corrected
  B.set({ ct_pos_new_items: { v: B_ITEMS, at: 500 }, ct_pos_routing: { v: B_ROUTES, at: 500 } }, A_ITEMS.map((x) => ({ ...x })), { ...A_ROUTES });
  B.posSpSeen.ct_pos_new_items = 100; B.posSpSeen.ct_pos_routing = 100; B.SENT.length = 0;
  B.posSpSave('ct_pos_new_items', { v: A_ITEMS, at: 300 }, false); await new Promise((r) => setTimeout(r, 5));
  t('a save whose read worked goes out once, with the newer Specials', B.SENT.length === 1 && B.SENT[0].p.at === 501 && B.SENT[0].p.v.some((a) => a.name === 'Veal Pesto'), B.SENT);
  let ok2 = true; try { await B.posSpFreshOrThrow(); } catch (e) { ok2 = false; }
  t('…and a publish goes ahead when both reads work', ok2);
  return r;
};

for (const [n, c, g] of await checks(build(SRC))) ok(n, c, g);

const MUT = [
  ['store taken whole (wipes this device\'s own items)', "return (local||[]).filter(a=>!posSpIs(a)).concat((store||[]).filter(posSpIs));", "return (store||[]).slice();"],
  ['stale Specials kept', "return (local||[]).filter(a=>!posSpIs(a)).concat(", "return (local||[]).concat("],
  ['old special route kept', "for(const k of Object.keys(local||{}))if(!posSpKeyIs(k))out[k]=local[k];", "for(const k of Object.keys(local||{}))out[k]=local[k];"],
  ['always adopts (no at check)', "&&(+ni.at||0)>posSpSeen.ct_pos_new_items){", "){"],
  ['routing always adopts (no at check)', "&&(+rt.at||0)>posSpSeen.ct_pos_routing){", "){"],
  ['failed read sent anyway', "if((f.failed||[]).includes(k))return again();", ""],
  ['publish ignores a failed read', "if(f.failed.length)throw new Error(", "if(false)throw new Error("],
  ['adopted at not remembered', "posSpSeen.ct_pos_new_items=+ni.at;", ""],
  ['queued save keeps its old at', "at:Math.max(+p.at||0,(+g.at||0)+1)}", "at:p.at}"],
];
let killed = 0;
for (const [name, a, b] of MUT) {
  if (!SRC.includes(a)) { bad++; console.log('  FAIL  mutant anchor missing: ' + name); continue; }
  let red; try { red = (await checks(build(SRC.replace(a, b)))).some(([, c]) => !c); } catch (e) { red = 'crash'; }
  if (red === true) killed++; else bad++;
  console.log((red === true ? '  ok  ' : '  FAIL') + '  mutant killed: ' + name + (red === 'crash' ? ' (crashed — not counted)' : ''));
}
console.log(`  ${killed}/${MUT.length} mutants killed`);

// ── WIRED IN: every path that rebuilds the register blob, and every save of the two stores ──
const stripC = (s) => s.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const code = stripC(SRC);
const builds = [...code.matchAll(/posPublishSend\(posBuildLive\(\)\)|const blob=posBuildLive\(\);/g)];
ok('⛔ every publish built from posBuildLive is preceded by posSpFresh (' + builds.length + ')', builds.length === 3 && builds.every((m) => /await posSpFreshOrThrow\(\)/.test(code.slice(Math.max(0, m.index - 260), m.index))) && !/try\{await posSpFreshOrThrow\(\);\}catch\(e\)\{\}/.test(code));
const kp = code.slice(code.indexOf('function kvPush(k,v,at){'), code.indexOf('function kvFlushNow('));
ok('⛔ a debounced save of ct_pos_new_items / ct_pos_routing goes through posSpFresh + posSpApply', /hasOwnProperty\.call\(posSpSeen,k\)\)\{posSpSave\(k,p,false\);return;\}/.test(kp));
const fl = code.slice(code.indexOf('function kvFlushNow('), code.indexOf("window.addEventListener('pagehide'"));
ok('⛔ the page-hide/background flush of those two stores also goes through posSpFresh (never sent raw)', /hasOwnProperty\.call\(posSpSeen,k\)\)\{posSpSave\(k,p,keepalive\);continue;\}/.test(fl));
ok('…posSpSeen covers exactly those two stores', /const posSpSeen=\{ct_pos_new_items:0,ct_pos_routing:0\};/.test(code));
ok('loading the POS stores records what was seen', /posSpSeen\.ct_pos_new_items=Math\.max\(posSpSeen\.ct_pos_new_items,Number\(ni\.at\)\|\|0\)/.test(code) && /posSpSeen\.ct_pos_routing=Math\.max\(posSpSeen\.ct_pos_routing,Number\(rt\.at\)\|\|0\)/.test(code));
ok('the Specials tab no longer writes the POS stores (Vinny 12/06) — the guard stays for a newer store from any device\'s hand edit', !/posSpSeen\.ct_pos_new_items=Math\.max\(posSpSeen\.ct_pos_new_items,now\)/.test(code) && /function posSpFresh\(/.test(code));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
