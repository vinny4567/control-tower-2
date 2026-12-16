// RUN, not read:  node tools/check-specials-pos.mjs
// "Send to POS" (Vinny 12/16 via Jarvis). RUNS the real spPosSend / spPosList / spPosPatch from index.html
// against a fake store and checks the 4am switch's contract (angelis-pos server/specialsswitch.js):
// fresh reads, any failed read → nothing written, writes new_items → routing → live → marker, the marker
// says by:'wt' + the rotation id, print classes become routing, kitchen names ride as kname, other
// categories untouched, and the message comes from what was READ BACK. Fictitious dishes only.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const s = html.indexOf('// ── SEND TO POS'), e = html.indexOf('// ── PDF', s);
const SECTION = html.slice(s, e);
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };

export function harness(section, o = {}) {
  const store = JSON.parse(JSON.stringify(o.store || {}));
  const writes = [], mini = [];
  const FAIL = { fail: 1 };
  const draft = o.draft;
  const ctx = {
    KV_URL: 'https://kv/', POS_LIVE_KEY: 'ct_pos_live',
    KV_TOKEN: () => (o.noToken ? '' : 't'),
    kvFailed: (r) => r === FAIL,
    kvGet: async (k) => { if ((o.failRead || []).includes(k)) return FAIL; return store[k] ? JSON.parse(JSON.stringify(store[k])) : { v: null, at: 0 }; },
    fetch: async (url, opt) => { const k = decodeURIComponent(url.slice(ctx.KV_URL.length)); const b = JSON.parse(opt.body);
      if ((o.failWrite || []).includes(k)) return { ok: false, status: 500, json: async () => ({}) };
      writes.push(k); if (o.dropWrite !== k) store[k] = { v: b.v, at: b.at }; return { ok: true, json: async () => ({ ok: true, at: o.echoOld === k ? b.at - 5 : b.at }) }; },
    kvSendMini: (k, p) => { mini.push(k); return Promise.resolve({ outcome: 'won' }); }, posWatchMiniEcho: () => {},
    kvFlushNow: () => { if (!o.storeLoses) store.ct_specials = { v: ctx.spS.db, at: Date.now() }; },
    miniPoke: () => { ctx.poked = (ctx.poked || 0) + 1; },
    confirm: () => o.confirm !== false, esc: (x) => String(x), spBtn: () => '', spRender: () => {},
    spPrice: (p) => { const v = String(p == null ? '' : p).replace(/[$,\s]/g, ''); return /^\d+(\.\d{1,2})?$/.test(v) ? (+v).toFixed(2) : ''; },
    spRow: (sec, it) => { const r = { name: it.name, price: ctx.spPrice(it.price) }; if (it.pc) r.pc = it.pc; if (it.pname) r.pname = it.pname; return r; },
    spDraft: () => draft, spProblems: () => o.problems || [],
    spS: { db: { rotations: {}, items: {} } },
    spSaveRotation: (d) => { const rid = d.rid || 'r-new'; ctx.spS.db.rotations[rid] = { id: rid, label: d.label, apps: d.apps.map((r) => ctx.spRow('apps', r)), entrees: d.entrees.map((r) => ctx.spRow('entrees', r)), soups: [], at: Date.now() - 1 }; ctx.saved = (ctx.saved || 0) + 1; return rid; },
    posSpSeen: { ct_pos_new_items: 0, ct_pos_routing: 0 }, posLiveAt: 0, posNewItems: null, posRouting: null,
    setTimeout: (f) => f(),
  };
  const run = new Function('ctx', `with(ctx){ ${section}; return {spPosSend, spPosList, spPosPatch, spPosHTML}; }`);
  const F = run(ctx);
  return { ctx, F, store, writes, mini };
}

const LIVE = { at: 500, items: { 'm:Specials:Old Dish': { printers: ['Main'] }, 'm:Pasta:Penne': { printers: ['Pizza'] } },
  added: [{ cat: 'Specials', name: 'Old Dish', cents: 1500 }, { cat: 'Bar', name: 'House Red', cents: 900 }], groups: { g1: { choices: [] } } };
const STORE = { ct_pos_live: { v: LIVE, at: 500 }, ct_pos_new_items: { v: [{ cat: 'Specials', name: 'Old Dish', cents: 1500 }, { cat: 'Bar', name: 'House Red', cents: 900 }], at: 400 },
  ct_pos_routing: { v: { 'm:Specials:Old Dish': ['Main'], 'm:Pasta:Penne': ['Pizza'] }, at: 400 }, ct_specials_applied: { v: { rid: 'r-old' }, at: 300 } };
const DRAFT = { rid: 'r-1', label: 'Test week', apps: [{ name: 'Test Arancini', price: '12.95', pc: ['Pizza'], pname: 'ARANCINI' }],
  entrees: [{ name: 'Test Veal Chop', price: '$34', pc: ['Main', 'Grill'] }, { name: 'Test Fish', price: '29.5', pc: ['Main'] }], soups: [] };

{ const H = harness(SECTION, { store: STORE, draft: DRAFT }); await H.F.spPosSend();
  const lv = H.store.ct_pos_live.v, sp = lv.added.filter((a) => a.cat === 'Specials');
  ok('writes exactly new_items → routing → live → marker, in that order', JSON.stringify(H.writes) === JSON.stringify(['ct_pos_new_items', 'ct_pos_routing', 'ct_pos_live', 'ct_specials_applied']), H.writes);
  ok('…each mirrored to the mini too', H.mini.length === 4, H.mini);
  ok('saved the open sheet first (print classes + names)', H.ctx.saved === 1);
  ok('Specials replaced: the sheet’s 3 dishes, old one gone', sp.map((a) => a.name + ':' + a.cents).join(',') === 'ARANCINI:1295,Test Veal Chop:3400,Test Fish:2950', sp);
  ok('⛔ a print name IS the register name (button + check), no kname (Vinny 12/16)', sp[0].name === 'ARANCINI' && sp.every((a) => !('kname' in a)));
  ok('other categories untouched (Bar item, Pasta routing, groups)', lv.added.some((a) => a.name === 'House Red') && lv.items['m:Pasta:Penne'].printers[0] === 'Pizza' && !!lv.groups.g1);
  ok('print classes become routing, in the store AND on the live item', JSON.stringify(H.store.ct_pos_routing.v['m:Specials:Test Veal Chop']) === '["Main","Grill"]' && JSON.stringify((lv.items['m:Specials:ARANCINI'] || {}).printers) === '["Pizza"]');
  ok('every dish is routed by its own print class', JSON.stringify(H.store.ct_pos_routing.v['m:Specials:Test Fish']) === '["Main"]');
  ok('the old special’s live route is dropped', !lv.items['m:Specials:Old Dish']);
  ok('live `at` goes up past what it had', lv.at > 500 && H.store.ct_pos_live.at === lv.at);
  const m = H.store.ct_specials_applied.v;
  ok('marker = {rid, by:"wt", names, label} so the 4am switch sees it as applied', m.rid === 'r-1' && m.by === 'wt' && m.names.join('|') === 'ARANCINI|Test Veal Chop|Test Fish' && m.label === 'Test week', m);
  ok('new_items keeps the Bar item and gets the 3 specials', H.store.ct_pos_new_items.v.length === 4);
  ok('this device’s POS memory + stale guard updated', (H.ctx.posNewItems || []).length === 4 && H.ctx.posSpSeen.ct_pos_routing >= H.store.ct_pos_routing.at);
  ok('says ✓ from the read-back', /^✓ On the register now: ARANCINI \$12\.95 · Test Veal Chop \$34\.00/.test(H.ctx.spS.pos.msg) && !H.ctx.spS.pos.bad, H.ctx.spS.pos.msg);
  ok('the mini was poked', H.ctx.poked === 1);
  // re-run with nothing changed → marker only
  const H2 = harness(SECTION, { store: H.store, draft: DRAFT }); await H2.F.spPosSend();
  ok('pressed again with nothing changed → only the marker is written (no republish)', JSON.stringify(H2.writes) === '["ct_specials_applied"]' && /^✓/.test(H2.ctx.spS.pos.msg), H2.writes);
  const D3 = JSON.parse(JSON.stringify(DRAFT)); D3.entrees[1].pc = ['Grill'];
  const H3 = harness(SECTION, { store: H.store, draft: D3 }); await H3.F.spPosSend();
  ok('…but a changed print class alone DOES republish', H3.writes.length === 4 && JSON.stringify(H3.store.ct_pos_routing.v['m:Specials:Test Fish']) === '["Grill"]', H3.writes);
}
for (const k of ['ct_pos_live', 'ct_pos_new_items', 'ct_pos_routing', 'ct_specials_applied']) {
  const H = harness(SECTION, { store: STORE, draft: DRAFT, failRead: [k] }); await H.F.spPosSend();
  ok('⛔ failed read of ' + k + ' → nothing written', H.writes.length === 0 && H.ctx.spS.pos.bad, H.writes);
}
{ const H = harness(SECTION, { store: STORE, draft: DRAFT, failWrite: ['ct_pos_routing'] }); await H.F.spPosSend();
  ok('⛔ a failed write stops everything after it — no live, no marker', JSON.stringify(H.writes) === '["ct_pos_new_items"]' && H.ctx.spS.pos.bad, H.writes); }
{ const H = harness(SECTION, { store: STORE, draft: DRAFT, echoOld: 'ct_pos_live' }); await H.F.spPosSend();
  ok('⛔ the store keeping a newer live copy → no marker', !H.writes.includes('ct_specials_applied') && H.ctx.spS.pos.bad, H.writes); }
{ const D = JSON.parse(JSON.stringify(DRAFT)); D.entrees[0].price = '';
  const H = harness(SECTION, { store: STORE, draft: D }); let threw = false; try { await H.F.spPosSend(); } catch { threw = true; }
  ok('a dish with no price → refused, names it, nothing saved or written', !threw && H.writes.length === 0 && !H.ctx.saved && /“Test Veal Chop” has no price/.test((H.ctx.spS.pos || {}).msg), threw ? 'it threw' : (H.ctx.spS.pos || {}).msg); }
{ const H = harness(SECTION, { store: STORE, draft: DRAFT, dropWrite: 'ct_pos_live' }); await H.F.spPosSend();
  ok('the register reads back something else → says ⚠ (never ✓ from what was sent)', H.ctx.spS.pos.bad && /^⚠ Sent, but the register shows something else: Old Dish/.test(H.ctx.spS.pos.msg), H.ctx.spS.pos.msg); }
{ let q = ''; const H = harness(SECTION, { store: STORE, draft: DRAFT }); H.ctx.confirm = (t) => { q = t; return false; }; await H.F.spPosSend();
  ok('the confirm shows the register name with the dish beside it when they differ', /• ARANCINI {2}\$12\.95 {2}\(Test Arancini\)/.test(q) && /• Test Veal Chop {2}\$34\.00\n/.test(q), q); }
{ const D = JSON.parse(JSON.stringify(DRAFT)); D.entrees[1].pname = '  arancini '; D.entrees[1].name = 'Other';
  const H = harness(SECTION, { store: STORE, draft: D }); await H.F.spPosSend();
  ok('two dishes with the same register name (any case) → the first one only', H.store.ct_pos_live.v.added.filter((a) => a.cat === 'Specials').map((a) => a.name).join('|') === 'ARANCINI|Test Veal Chop'); }
{ const H = harness(SECTION, { store: STORE, draft: DRAFT, confirm: false }); await H.F.spPosSend();
  ok('Cancel on the confirm → nothing saved or written', H.writes.length === 0 && !H.ctx.saved); }
{ const H = harness(SECTION, { store: STORE, draft: DRAFT, storeLoses: true }); await H.F.spPosSend();
  ok('the rotation never reached the store → nothing put on the register', H.writes.length === 0 && /didn’t reach the store/.test(H.ctx.spS.pos.msg), H.ctx.spS.pos.msg); }
for (const [sec, i, pc] of [['entrees', 1, undefined], ['apps', 0, []], ['entrees', 0, ['  ']]]) {
  const D = JSON.parse(JSON.stringify(DRAFT)); if (pc === undefined) delete D[sec][i].pc; else D[sec][i].pc = pc;
  const H = harness(SECTION, { store: STORE, draft: D }); let asked = false; H.ctx.confirm = () => { asked = true; return true; }; await H.F.spPosSend();
  const dish = D[sec][i].name;
  ok('⛔ "' + dish + '" with no print class (' + JSON.stringify(pc) + ') → refused by name, nothing saved or written, not even asked', H.writes.length === 0 && !H.ctx.saved && !asked && H.ctx.spS.pos.msg === 'Not sent to the POS: “' + dish + '” has no print class — pick one so it prints.', H.ctx.spS.pos.msg); }
{ const D = JSON.parse(JSON.stringify(DRAFT)); D.soups = [{ name: 'Test Soup', price: '6' }];
  const H = harness(SECTION, { store: STORE, draft: D }); await H.F.spPosSend();
  ok('a soup with no print class does NOT block it', H.writes.length === 4 && !H.ctx.spS.pos.bad); }
{ const H = harness(SECTION, { store: STORE, draft: DRAFT, noToken: true }); await H.F.spPosSend();
  ok('no sync key → refused before saving', H.writes.length === 0 && !H.ctx.saved && /no sync key/.test(H.ctx.spS.pos.msg)); }
{ const H = harness(SECTION, { store: { ...STORE, ct_pos_live: { v: null, at: 0 } }, draft: DRAFT }); await H.F.spPosSend();
  ok('no published register menu → refused, nothing written', H.writes.length === 0 && /no published menu/.test(H.ctx.spS.pos.msg)); }

// in step with the mini: the same list + patch as specialsswitch.js on the same input
try {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const sw = req(process.env.SWITCH_JS || '/Users/ernest/angelis-pos-server-live/server/specialsswitch.js');
  const H = harness(SECTION, {});
  const rot = { apps: DRAFT.apps.map((r) => H.ctx.spRow('apps', r)), entrees: DRAFT.entrees.map((r) => H.ctx.spRow('entrees', r)) };
  const a = H.F.spPosList(rot), b = sw.regList(rot);
  ok('spPosList = the mini’s regList', JSON.stringify(a) === JSON.stringify(b), [a, b]);
  const pa = H.F.spPosPatch(LIVE, STORE.ct_pos_new_items.v, STORE.ct_pos_routing.v, a.list), pb = sw.regPatch(LIVE, STORE.ct_pos_new_items.v, STORE.ct_pos_routing.v, b.list);
  ok('spPosPatch = the mini’s regPatch', JSON.stringify(pa) === JSON.stringify(pb));
} catch (err) { console.log('  (skipped the in-step check: ' + err.message + ')'); }

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
