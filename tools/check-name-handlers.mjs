// A name never becomes code (WT XSS sweep 12/23, HIGH-1 — board wt-watchtower-xss part B).
//
// The Tips/Staff buttons used to build their handlers as onclick="fn('${esc(name).replace(/'/g,"\\'")}')". esc() leaves a
// backslash alone, so a name holding \' closed the string and the rest of the name RAN — in a manager's Watch Tower, with
// its keys in reach. A schedule-app user can set their own name to anything, and the Tips tab pulls wedding names in on
// its own. Now every such button carries the name in a data- attribute and reads it back (this.dataset.name): the name is
// only ever an attribute value, never a piece of the script.
//
// RUNS each builder out of index.html — the "no ID" button, the "Type their ID" list, every Hours box and button, the
// "taken out" chips, the Tips grid row, the ⚑, the liquor "Copy list" and the calc boxes — with hostile names, then fires
// every handler it drew the way a browser does (its text as a function, `this` = the element, attribute values decoded)
// against stand-ins that record what they were handed. Made-up names only.
//     node tools/check-name-handlers.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 600))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } return ''; };
const line = (from) => { const i = src.indexOf(from); return i < 0 ? '' : src.slice(i, src.indexOf('\n', i)); };
const safe = (f) => { try { return { v: f() }; } catch (e) { return { err: String(e && e.message || e) }; } };

// ── the browser's side: attribute values are decoded, data-* become this.dataset, a handler's text is a function body ──
const decode = (v) => v.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function elements(html) {
  return [...html.matchAll(/<(button|input|select|td)\b((?:[^>"]|"[^"]*")*)>/g)].map((m) => {
    const attrs = {};
    for (const a of m[2].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:="([^"]*)")?/g)) attrs[a[1].toLowerCase()] = a[2] === undefined ? '' : decode(a[2]);
    const dataset = {};
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    return { tag: m[1], attrs, dataset };
  }).filter((e) => Object.keys(e.attrs).some((k) => /^on[a-z]+$/.test(k)));
}
const STUBS = ['tipOpenInStaff', 'tipHoursInput', 'tipHoursInputHand', 'tipHoursRenamePos', 'tipHoursAddRow', 'tipHoursDelPos', 'tipHoursDelPerson',
  'tipHoursDelGroup', 'tipHoursResync', 'tipHoursUndoOut', 'tipCellEditGroup', 'tipSetDept', 'staffFlagOpen', 'liqCopyOrder', 'calcSet',
  'liqSetCover', 'liqPrintOrder'];
function fire(el, attr) {
  const ctx = { calls: [], event: { stopPropagation() {}, preventDefault() {} } };
  for (const f of STUBS) ctx[f] = (...a) => { ctx.calls.push([f, ...a.map((x) => (x && typeof x === 'object' ? '<this>' : x))]); };
  ctx.window = ctx;
  ctx.__el = { tagName: el.tag.toUpperCase(), dataset: { ...el.dataset }, value: '7', checked: false, getAttribute: (k) => el.attrs[k] };
  vm.createContext(ctx);
  let err = null;
  try { vm.runInContext('(function(event){' + el.attrs[attr] + '\n}).call(__el, event)', ctx); } catch (e) { err = e.message; }
  return { calls: ctx.calls, pwned: ctx.__pwned, err };
}
// Every handler in `html` runs, and makes exactly the calls `want` lists (in order), and nothing else runs.
function check(label, html, want) {
  const els = elements(html);
  const got = [], errs = [], pwned = [];
  for (const el of els) for (const k of Object.keys(el.attrs).filter((a) => /^on[a-z]+$/.test(a))) {
    const r = fire(el, k); got.push(...r.calls); if (r.err) errs.push(r.err); if (r.pwned !== undefined) pwned.push(r.pwned);
  }
  const J = JSON.stringify;
  ok(label, els.length > 0 && !errs.length && !pwned.length && J(got) === J(want), { handlers: els.length, errs, pwned, got, want });
}

// ── the builders, out of index.html ──────────────────────────────────────────────────────────────────────────────
const ESC = brace('function esc(s){');
const parts = {
  badge: brace('function tipIdBadgeHTML(name){'), list: brace('function tipsCsvLeftOff(names){'), mark: brace('function staffDisplayMark(matched,rawName){'),
  inp: line('const inp=(name,sec,field,val,w,src)=>'), posInput: line('const posInput=(name,sec)=>'), addBtn: line('const addBtn=(name,src)=>'),
  delX: line('const delX=(name,sec)=>'), delPersonBtn: line('const delPersonBtn=(name)=>'), delGroupBtn: line('const delGroupBtn=(name)=>'),
  wtag: brace('const wtag=(all,sec,name)=>{'), outHTML: line('const outHTML=outNames.length?'), rowFor: brace('const rowFor=(g,isPool)=>{'),
  liq: brace('function liqOrderHTML(){'), calcRow: brace('const row=(g,r)=>{'),
};
ok('(every builder is where this check expects it: ' + Object.keys(parts).length + ')', ESC && Object.values(parts).every(Boolean), Object.keys(parts).filter((k) => !parts[k]));

let listOut = '';
// The builders with stand-ins for what they look up. Built fresh per case: outNames, the liquor groups and the calc value
// differ per case.
const builderSrc = ESC + `
  function tipPaychexId(){return {src:'none'}}
  function staffFlagIgnored(){return false}
  function staffDisplayName(n){return {name:String(n),matched:false}}
  function tipId(n){return 'id'}
  function hoursSrc(){return 'rest'}
  function tipGroupTotals(){return {paid:0,upt:0}}
  function tipDayLabel(){return '12/21'}
  function tipCompsHTML(){return ''}
  function tipGroupDayCell(){return {}}
  function staffResolveForTips(){return {department:'FOH'}}
  function tipMoney(x){return String(x)}
  function liqOrderGroups(){return outNamesIn.liq}
  function liqCfg(){return {cover:2}}
  function liqItems(){return []}
  function liqPar(){return 1}
  function liqMoney(x){return '$'+x}
  function liqSupUrl(){return ''}
  function liqOnHand(){return 0}
  function calcVal(){return outNamesIn.calcOn}
  const staffS={readOnly:false}, TIP_DEPT_CHOICES=[['FOH','Front'],['BOH','Back']], PAID_DIV='', PIN_P=()=>'', PIN_U=()=>'';
  const days=[new Date('2026-12-21T12:00:00')];
  let gp=0, gu=0;
  const outNames=outNamesIn.out;
  ${parts.badge}
  ${parts.list}
  ${parts.mark}
  ${parts.liq}
  ${parts.inp}
  ${parts.posInput}
  ${parts.addBtn}
  ${parts.delX}
  ${parts.delPersonBtn}
  ${parts.delGroupBtn}
  ${parts.wtag}
  ${parts.rowFor}
  ${parts.calcRow}
  ${parts.outHTML}
  return {tipIdBadgeHTML, tipsCsvLeftOff, staffDisplayMark, liqOrderHTML, inp, posInput, addBtn, delX, delPersonBtn, delGroupBtn, wtag, rowFor, row, outHTML};`;
const doc = { getElementById: (id) => (id === 'tips-csv-left' ? { set innerHTML(v) { listOut = v; }, get innerHTML() { return listOut; } } : null) };
const mk = (opts = {}) => { listOut = ''; return new Function('document', 'outNamesIn', builderSrc)(doc, { out: [], liq: [], calcOn: undefined, ...opts }); };
const B = safe(() => mk());
ok('(the builders load)', !B.err, B.err);
if (B.err) { console.log(`\n${bad} FAILED`); process.exit(1); }

// ── hostile names, and the plain ones that must keep working ─────────────────────────────────────────────────────
const NAMES = {
  'a plain name': 'Sam Lee',
  'an apostrophe (what the old replace was for)': "Sam O'Brien",
  '⛔ a backslash before the quote (the proven attack)': "Sam Lee\\');window.__pwned=1//",
  '⛔ the attack with double-quoted code': "Sam Lee\\');window.__pwned=\"ran:\"+typeof localStorage//",
  'double quotes': 'Sam "The Man" Lee',
  'angle brackets and an ampersand': 'Sam <b>Lee</b> & Co',
  'a trailing backslash (broke the old handler)': 'Lee\\',
  'a line break (broke the old handler)': 'Sam\nLee',
};
const SECS = ['Server', "Bar'back", "Bar\\');window.__pwned=2//"];
let sites = new Set();
for (const [what, nm] of Object.entries(NAMES)) {
  console.log('\n  name = ' + JSON.stringify(nm) + '  (' + what + ')');
  let T = mk();
  check('"no ID" button → tipOpenInStaff(the name, exactly)', T.tipIdBadgeHTML(nm), [['tipOpenInStaff', nm]]); sites.add('badge');
  T.tipsCsvLeftOff([nm, 'Pat Doe']);
  check('"Type their ID on Staff:" list → tipOpenInStaff for each name, exactly', listOut, [['tipOpenInStaff', nm], ['tipOpenInStaff', 'Pat Doe']]); sites.add('list');
  check('⚑ → staffFlagOpen(the name, exactly)', T.staffDisplayMark(false, nm), [['staffFlagOpen', nm]]); sites.add('mark');
  check('"taken out:" chip → tipHoursUndoOut(the name, exactly)', mk({ out: [nm] }).outHTML, [['tipHoursUndoOut', nm]]); sites.add('out');
  check('Hours ✕ → tipHoursDelPerson', T.delPersonBtn(nm), [['tipHoursDelPerson', nm]]); sites.add('delPerson');
  check('Hours ✕ (every spelling) → tipHoursDelGroup', T.delGroupBtn(nm), [['tipHoursDelGroup', nm]]); sites.add('delGroup');
  check('Hours ＋ → tipHoursAddRow(name, its source)', T.addBtn(nm, 'wed'), [['tipHoursAddRow', nm, 'wed']]); sites.add('add');
  for (const sec of SECS) {
    check('Hours box (' + JSON.stringify(sec) + ') → tipHoursInput(name, position, field, what was typed)', T.inp(nm, sec, 'h', 3, 54, ''), [['tipHoursInput', nm, sec, 'h', '7']]);
    check('…a hand-typed row → tipHoursInputHand(…, its source)', T.inp(nm, sec, 'o', '', undefined, 'hand'), [['tipHoursInputHand', nm, sec, 'o', '7', 'hand']]);
    check('position box → tipHoursRenamePos(name, position, the new position)', T.posInput(nm, sec), [['tipHoursRenamePos', nm, sec, '7']]);
    check('row × → tipHoursDelPos(name, position)', T.delX(nm, sec), [['tipHoursDelPos', nm, sec]]);
    check('✎ → tipHoursResync(name, position)', T.wtag({ [sec]: { m: 1 } }, sec, nm), [['tipHoursResync', nm, sec]]);
  }
  sites.add('inp'); sites.add('pos'); sites.add('delX'); sites.add('wtag');
  check('Tips grid row → day cell tipCellEditGroup(name, day), department tipSetDept(name, choice), plus its "no ID" and ⚑',
    T.rowFor({ primary: nm, members: [nm] }, false),
    [['tipOpenInStaff', nm], ['staffFlagOpen', nm], ['tipSetDept', nm, '7'], ['tipCellEditGroup', nm, '12/21']]); sites.add('grid');
  check('liquor "Copy list" → liqCopyOrder(the distributor, exactly, the button); the cover box and Print all as before', mk({ liq: [{ sup: nm, rows: [], cost: 0 }] }).liqOrderHTML(),
    [['liqSetCover', '7'], ['liqPrintOrder'], ['liqCopyOrder', nm, '<this>']]); sites.add('liq');
  check('calc box → calcSet(group, key, mode, typed); reset → calcSet(…, \'\')', mk({ calcOn: '5' }).row({ id: 'g1' }, { k: nm, d: 2, mode: 'per', label: 'x', unit: 'u' }),
    [['calcSet', 'g1', nm, 'per', '7'], ['calcSet', 'g1', nm, 'per', '']]); sites.add('calc');
}
ok('every handler site was run with every name (' + sites.size + ' builders)', sites.size === 14, [...sites]);

// ── and the pattern is gone from the page (code only — a comment about it doesn't count) ───────────────────────────
const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
ok('⛔ no handler builds a JS string out of a name any more (esc(…).replace(/\'/g,"\\\\\'") is gone)', !code.includes(`.replace(/'/g,"\\\\'")`), (code.match(/.{60}replace\(\/'\/g,"\\\\\\\\'"\).{20}/g) || []).slice(0, 3));
ok("⛔ …nor a '${en}' / '${es}' string built from one", !/'\$\{e[ns]\}'/.test(code));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
