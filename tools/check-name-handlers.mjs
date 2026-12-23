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
function elements(html, tags = 'button|input|select|td') {
  return [...html.matchAll(new RegExp('<(' + tags + ')\\b((?:[^>"]|"[^"]*")*)>', 'g'))].map((m) => {
    const attrs = {};
    for (const a of m[2].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:="([^"]*)")?/g)) attrs[a[1].toLowerCase()] = a[2] === undefined ? '' : decode(a[2]);
    const dataset = {};
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    return { tag: m[1], attrs, dataset };
  }).filter((e) => Object.keys(e.attrs).some((k) => /^on[a-z]+$/.test(k)));
}
const STUBS = ['tipOpenInStaff', 'tipHoursInput', 'tipHoursInputHand', 'tipHoursRenamePos', 'tipHoursAddRow', 'tipHoursDelPos', 'tipHoursDelPerson',
  'tipHoursDelGroup', 'tipHoursResync', 'tipHoursUndoOut', 'tipCellEditGroup', 'tipSetDept', 'staffFlagOpen', 'liqCopyOrder', 'calcSet',
  'liqSetCover', 'liqPrintOrder',
  // the Staff handlers (section K)
  'staffOpen', 'staffRemove', 'staffMergeInto', 'staffNotDupe', 'staffRedraw', 'staffScanSource', 'staffFillDeptSetRow', 'staffFillDeptBuild',
  'staffFillDeptApply', 'staffEdit', 'staffDelPersonJob', 'staffAddJob', 'staffSaveNumber', 'staffHideNumber', 'staffShowNumber', 'staffSaveAddress',
  'staffAddSpelling', 'staffRename', 'staffSetJobRate', 'staffDelJobRow', 'staffRestore', 'staffFlagAlias', 'staffFlagRestore', 'staffFlagClose',
  'staffFlagSearch', 'staffFlagCreate', 'staffFlagIgnore', 'staffPendingNew', 'staffPendingLinkTo', 'staffPendingLinkPrompt', 'staffPendingReject',
  // the wedding hub's customer emails (section L)
  'wedMailOpen'];
function fire(el, attr, extra = {}) {
  const ctx = { calls: [], event: { stopPropagation() {}, preventDefault() {} }, ...extra };
  for (const f of STUBS) ctx[f] = (...a) => { ctx.calls.push([f, ...a.map((x) => (x && typeof x === 'object' ? '<this>' : x))]); };
  ctx.window = ctx;
  ctx.__el = { tagName: el.tag.toUpperCase(), dataset: { ...el.dataset }, value: '7', checked: false, getAttribute: (k) => el.attrs[k], removeAttribute: () => {} };
  vm.createContext(ctx);
  let err = null;
  try { vm.runInContext('(function(event){' + el.attrs[attr] + '\n}).call(__el, event)', ctx); } catch (e) { err = e.message; }
  return { calls: ctx.calls, pwned: ctx.__pwned, err };
}
// Every handler in `html` runs, and makes exactly the calls `want` lists (in order), and nothing else runs.
function check(label, html, want, opts = {}) {
  const els = elements(html, opts.tags);
  const got = [], errs = [], pwned = [];
  for (const el of els) for (const k of Object.keys(el.attrs).filter((a) => /^on[a-z]+$/.test(a))) {
    const r = fire(el, k, opts.extra); got.push(...r.calls); if (r.err) errs.push(r.err); if (r.pwned !== undefined) pwned.push(r.pwned);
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


// ═══ K. KEYS, PERSON IDS, JOB NAMES (WT XSS review 12/23 — the HIGH-1 follow-up) ═══
// A Staff key is a name run through staffKeyOf: lowercase, quotes and dots out, one-letter words dropped — and a
// backslash KEPT. The Staff buttons put keys inside quotes: onclick="staffNotDupe('${esc(a.key)}','${esc(b.key)}')". A
// first key ending in \ swallowed its closing quote and the second key RAN, in the owner's session: two sign-ups with the
// scheduler PIN (same surname, same first letter) show up as a possible duplicate, and the owner clicks "Not a dupe". A
// single key ending in \ broke that person's buttons. Now every Staff handler carries its keys — and person ids and job
// names — in data-* attributes. RUNS each Staff builder out of index.html and fires every handler it drew.
console.log('\nK. a Staff key, person id or job name is never code either');
const KB = {
  keyOf: brace('function staffKeyOf(name){'), noFill: brace('function staffNoFill(){'),
  posBtn: line('function posBtn(c){'), posInput: line("const posInput='"), posCardCss: line("const posCardCss='"),
  depts: line('const STAFF_DEPARTMENTS=['), labels: line('const STAFF_DEPARTMENT_LABELS={'), via: line('const STAFF_PENDING_VIA_LABELS={'),
  dupes: brace('function staffDupesHTML(){'), body: brace('function staffBodyHTML(){'), detail: brace('function staffDetail(p){'),
  fill: brace('function staffFillDeptHTML(){'), pending: brace('function staffPendingRowHTML(row){'),
  flagRes: brace('function staffFlagResultsHTML(){'), flag: brace('function staffFlagHTML(){'), jobs: brace('function posJobRatesBody(){'),
  removed: brace('function(){const rm=Object.values(staffS.people).filter(p=>p.removed)'),
};
ok('(every Staff builder is where this check expects it: ' + Object.keys(KB).length + ')', Object.values(KB).every(Boolean), Object.keys(KB).filter((k) => !KB[k]));
const staffSrc = ESC + `
  ${KB.keyOf}
  ${KB.posBtn}
  ${KB.posInput}
  ${KB.posCardCss}
  ${KB.depts}
  ${KB.labels}
  ${KB.via}
  ${KB.noFill}
  const POS_ROLES={server:{label:'Server'},clockonly:{label:'Clock in only'}};
  let staffRawRows=null, staffNoFillN=0;
  const staffS=W.staffS, staffFlagS=W.staffFlagS;
  function staffDupePairs(){return W.pairs}
  function staffRows(){return W.rows}
  function staffJobKey(n){return String(n).toLowerCase()}
  function staffJobRate(){return 15}
  function staffAllJobNames(){return W.jobs}
  function staffDrawer(){return {on:false}}
  function staffCanSignIn(){return true}
  function staffAliasesFor(){return []}
  function staffPendingMatches(){return W.matches}
  function staffPendingAgo(){return '2 days ago'}
  function staffPendingAddrLine(){return ''}
  function staffByFirst(){return 0}
  ${KB.dupes}
  ${KB.detail}
  ${KB.body}
  ${KB.fill}
  ${KB.pending}
  ${KB.flagRes}
  ${KB.flag}
  ${KB.jobs}
  const staffRemovedHTML=${KB.removed};
  return {staffKeyOf, staffDupesHTML, staffBodyHTML, staffFillDeptHTML, staffPendingRowHTML, staffFlagHTML, posJobRatesBody, staffRemovedHTML};`;
// Built fresh per case (each case has its own Staff state). A builder that throws is a FAIL here, never a crash.
const SB = (w = {}) => {
  const b = new Function('W', staffSrc)({ staffS: { people: {}, reveal: {}, q: '', filter: 'all' }, staffFlagS: {}, pairs: [], rows: [], jobs: [], matches: [], ...w });
  return Object.fromEntries(Object.entries(b).map(([n, f]) => [n, n === 'staffKeyOf' ? f : (...a) => { try { return f(...a); } catch (e) { ok('(' + n + ' draws)', false, e.message); return ''; } }]));
};
const SL = safe(() => SB());
ok('(the Staff builders load)', !SL.err, SL.err);
if (!SL.err) {
  // what a browser has when a Staff handler runs: the page's staffS (the ✕ buttons write to it), the document (Save number
  // reads the box), and the key that was pressed (Enter, for the boxes that save on Enter)
  const SO = { tags: 'button|input|select|td|div', extra: { staffS: {}, document: { getElementById: (id) => ({ id }) }, event: { key: 'Enter', stopPropagation() {}, preventDefault() {} } } };
  const keyOf = SL.v.staffKeyOf;
  const BS = keyOf('Sam Smith\\'), PAYLOAD = keyOf('+(__pwned=1))//');
  ok('(both are keys staffKeyOf really makes: one ends in a backslash, one is code that ran after it)', BS === 'sam smith\\' && PAYLOAD === '+(__pwned=1))//', [BS, PAYLOAD]);
  const KEYS = { 'a key ending in \\': BS, 'a key with quotes, markup and &': keyOf('Ana "Ann" <b>Ríos&co'), 'a plain key': keyOf('Sam Lee') };
  const PIDS = { 'a sign-up id ending in \\': 'p-1\\', 'a sign-up id with a quote': "p');__pwned=1;//", 'a plain sign-up id': 'p-123' };
  const JOBS = { 'a job name with a quote and a backslash': 'Chef\'s "Special" \\', 'a plain job name': 'Server' };
  const ksites = new Set();

  // ⭐ the attack itself, clicked
  { const A = { key: BS, name: 'Sam Smith', paychex_id: '' }, B = { key: PAYLOAD, name: 'Sam Smyth', paychex_id: '123' };
    check('⭐ "Not a dupe" CLICKED on the pair (a first key ending in \\, a second key that is code): staffNotDupe(first, second) exactly, and nothing runs',
      SB({ staffS: { showDupes: true, people: {}, reveal: {} }, pairs: [{ a: A, b: B, strength: 3, why: 'same surname and first initial' }] }).staffDupesHTML(),
      [['staffRedraw'], ['staffScanSource'], ['staffRemove', BS], ['staffMergeInto', BS], ['staffRemove', PAYLOAD], ['staffMergeInto', PAYLOAD], ['staffNotDupe', BS, PAYLOAD]], SO); ksites.add('dupes'); }

  for (const [label, k] of Object.entries(KEYS)) {
    console.log('  — ' + label + ': ' + JSON.stringify(k));
    const other = keyOf('Sam Smythe');
    check('Possible duplicates → Delete / Keep as alias each hand over their own key; "Not a dupe" both, in order', SB({ staffS: { showDupes: true, people: {}, reveal: {} },
      pairs: [{ a: { key: k, name: 'Sam Smith', paychex_id: '' }, b: { key: other, name: 'Sam Smythe', paychex_id: '' }, strength: 2, why: 'same surname' }] }).staffDupesHTML(),
      [['staffRedraw'], ['staffScanSource'], ['staffRemove', k], ['staffMergeInto', k], ['staffRemove', other], ['staffMergeInto', other], ['staffNotDupe', k, other]], SO);
    const P = { key: k, name: 'Sam Smith', paychex_id: '', positions: ['Server', JOBS['a job name with a quote and a backslash']], rates: {},
      register: { emp_id: 5, role: 'server', access: true }, email: '', birthday: '', address: {}, department: 'server' };
    const J2 = JOBS['a job name with a quote and a backslash'];
    const detail = [['staffOpen', k],
      ['staffEdit', k, 'rate:Server', '7'], ['staffDelPersonJob', k, 'Server'], ['staffEdit', k, 'rate:' + J2, '7'], ['staffDelPersonJob', k, J2], ['staffAddJob', k],
      ['staffSaveNumber', k, '<this>'], ['staffSaveNumber', k, '<this>'], ['staffShowNumber', k], ['staffEdit', k, 'drawer', false],
      ['staffEdit', k, 'paychex', '7'], ['staffEdit', k, 'role', '7'], ['staffEdit', k, 'department', '7'], ['staffEdit', k, 'email', '7'], ['staffEdit', k, 'birthday', '7'],
      ['staffSaveAddress', k], ['staffAddSpelling', k], ['staffAddSpelling', k], ['staffRename', k], ['staffRemove', k]];
    check('the Staff row and its open panel → every button and box hands over the key exactly (and a job name, where it takes one)',
      SB({ staffS: { open: k, q: '', filter: 'all', people: {}, reveal: {} }, rows: [P] }).staffBodyHTML(), detail, SO);
    check('…with the number showing, "hide" → staffHideNumber(key)', SB({ staffS: { open: k, q: '', filter: 'all', people: {}, reveal: { [k]: { code: '1234' } } }, rows: [P] }).staffBodyHTML(),
      detail.map((c) => (c[0] === 'staffShowNumber' ? ['staffHideNumber', k] : c)), SO);
    check('Fill departments → the pick hands over the key: staffFillDeptSetRow(key, choice)', SB({ staffS: { showFillDept: true, people: {}, reveal: {},
      fillDept: { rows: [{ key: k, name: 'Sam Smith', pick: '', options: ['server'], conflict: false }], applying: false } } }).staffFillDeptHTML(),
      [['staffRedraw'], ['staffFillDeptSetRow', k, '7'], ['staffFillDeptApply']], SO);
    check('Removed → Put back hands over the key: staffRestore(key)', SB({ staffS: { people: { x: { key: k, name: 'Sam Smith', removed: { at: '2026-12-20T12:00:00Z' } } }, reveal: {} } }).staffRemovedHTML(),
      [['staffRestore', k]], SO);
    for (const [plabel, pid] of Object.entries(PIDS))
      check('a sign-up (' + plabel + ') → New person / Same as (with the key) / Same as… / Reject hand over exactly what they were given',
        SB({ matches: [{ person: { name: 'Sam Smith', key: k } }] }).staffPendingRowHTML({ pid, name: 'Sam Smith', department: 'server', extra: { via: 'qr', signed_up_at: '2026-12-21T12:00:00Z' }, address: null }),
        [['staffPendingNew', pid], ['staffPendingLinkTo', pid, k], ['staffPendingLinkPrompt', pid], ['staffPendingReject', pid]], SO);
    ksites.add('dupes'); ksites.add('body'); ksites.add('detail'); ksites.add('fill'); ksites.add('removed'); ksites.add('pending');
  }
  for (const [plabel, pid] of Object.entries(PIDS))
    check('⚑ on a name not on Staff (' + plabel + ') → Restore and "Same as" hand over the person id; the rest as before',
      SB({ staffFlagS: { name: 'Sam Smith', removedPerson: { pid, name: 'Sam Smith' }, q: 'sam', results: [{ pid, name: 'Sam Smith' }], busy: false, err: null } }).staffFlagHTML(),
      [['staffFlagClose'], ['staffFlagClose'], ['staffFlagRestore', pid], ['staffFlagSearch', '7'], ['staffFlagAlias', pid], ['staffFlagCreate'], ['staffFlagIgnore']], SO);
  ksites.add('flag'); ksites.add('flagResults');   // the results list draws inside the ⚑ panel: its staffFlagAlias call above is from it
  for (const [jlabel, job] of Object.entries(JOBS))
    check('Job rates (' + jlabel + ') → the rate box and × hand over the job name: staffSetJobRate(job, typed), staffDelJobRow(job)', SB({ jobs: [job] }).posJobRatesBody(),
      [['staffSetJobRate', job, '7'], ['staffDelJobRow', job]], SO);
  ksites.add('jobs');
  ok('every Staff builder was run (' + ksites.size + ')', ksites.size === 9, [...ksites]);
}
{ const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const left = code.match(/staff[A-Za-z]*\('\$\{[^}]*\}'/g) || [];
  ok('⛔ no Staff handler puts a value inside quotes any more (staffX(\'${…}\') is gone from the page)', left.length === 0, left.slice(0, 6)); }

// ═══ L. THE WEDDING HUB'S CUSTOMER EMAILS (12/23, found during the key-header work) ═══
// Each row opened its conversation with onclick="wedMailOpen('${m.acctId}',${m.uid})": the message id went in BARE. A
// Gmail account's ids are hex, so its rows were a syntax error and opened nothing; an all-digit id past 2^53 lost digits
// and opened the wrong message. Now both ride in data-* and arrive as text. RUNS the real list builder, fires each row.
console.log('\nL. a message id in the wedding hub is handed over exactly, as text');
{
  const WL = brace('function wedMailListHTML(){');
  ok('(wedMailListHTML is where this check expects it)', !!WL);
  if (WL) {
    const rows = [{ acctId: 'a1', uid: 4123, from: 'Test Guest', subject: 'Menu question', date: '2026-12-20T12:00:00Z' },
      { acctId: 'gm', uid: '18d2c4b5a6e7f890', from: 'Test Guest', subject: 'Re: tasting', date: '2026-12-21T12:00:00Z' },
      { acctId: 'gm', uid: '1234567890123456789', from: 'Test Guest', subject: 'Deposit', date: '2026-12-21T12:00:00Z' },
      { acctId: "a');__pwned=1;//", uid: '7', from: 'Test Guest', subject: 'x', date: '2026-12-21T12:00:00Z' },
      { acctId: 'a"1&b', uid: 'u"9&x', from: 'Test Guest', subject: 'y', date: '2026-12-21T12:00:00Z' }];
    const html = safe(() => new Function('W', ESC + "\n  const wed=W.wed; function mailTime(){return '12/20'}\n  " + WL + '\n  return wedMailListHTML;')({ wed: { mailRes: { loading: false, rows, failed: [] } } })());
    ok('(the list draws)', !html.err, html.err);
    if (!html.err)
      check('each row opens exactly its own message: an IMAP id, a Gmail hex id, a 19-digit id, and names with quotes and & in them',
        html.v, [['wedMailOpen', 'a1', '4123'], ['wedMailOpen', 'gm', '18d2c4b5a6e7f890'], ['wedMailOpen', 'gm', '1234567890123456789'], ['wedMailOpen', "a');__pwned=1;//", '7'],
          ['wedMailOpen', 'a"1&b', 'u"9&x']], { tags: 'div' });
  }
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
