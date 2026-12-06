// 🍝 SPECIALS TAB — the specials database + print template maker (Vinny 12/05).
//
//     node tools/check-specials-tab.mjs
//
// RUN, not read: the real functions and constants are lifted out of index.html. The sheet rows
// below are copied from the master specials sheet's own CSV (public menu text). The print layout
// is checked with a stand-in for font widths here; the real Times metrics are checked in a
// browser against the old ReportLab script's PDF.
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
const FNS = ['spNorm', 'spKey', 'spPrice', 'spDelivery', 'spCSV', 'spYMD', 'spLabel', 'spFileName', 'spDateShort', 'spMerge', 'spSig', 'spCount',
  'spItemsFromSheet', 'spApplyFixes', 'spSeedBuild', 'spHistoryOf', 'spWrap', 'spColumn', 'spFit', 'spRow', 'spProblems', 'spMenu', 'spSaveRotation'];
const CONSTS = ['SPEC_FIXES', 'SPEC_TABS', 'SPEC_TYPES', 'SPEC_SOUP_DEFAULT', 'SPEC_HISTORY', 'SP_MONTHS', 'SP_FIT', 'SP_BOTTOM', 'SP_PAGE'];
const build = (src) => new Function(`
  const spS={db:null,draft:null};let saved=0;function spSave(){saved++;} function spDraftSave(){}
  ${CONSTS.map((c) => grabConst(src, c)).join('')}${FNS.map((f) => grab(src, f)).join('')}
  return {${FNS.join(',')},${CONSTS.join(',')},spS,saved:()=>saved};`)();

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '  → ' + JSON.stringify(got))); };

// Rows exactly as the sheet's CSV export gives them (header row first).
const ENT = `"C2","Name","Description"," Price ",""
"1","Chicken Kalina","Two boneless breasts of chicken sliced and sautéed in our homemade vodka cream sauce with fresh asparagus and tomatoes tossed with cavatappi pasta"," $ 29.95 ",""
"25","","","",""
"177","","Smoked Chicken Ravioli             Ravioli stuffed with smoked chicken   $ 29.95 ","",""
"","Shrimp Angelo","Shrimp & Roasted Gnocchi with Pine Nuts, Sun-Dried Tomatoes, and Brussels Sprouts in a Light Lemon Garlic Sauce","$ 34.95",""
"","Veal Pesto","Tender veal medallions sauteed in a pesto sauce","34.95",""
"187","Chicken Trinetta ","Chicken Breast stuffed with spinach, mushrooms, & melted provolone cheese on top. Served in a garlic white wine sauce over angelhair pasta"," $ 32.95 ",""
"","Stuffed Salmon ","Red bell pepper, Yellow squash, Zucchini in puff pastry topped with lobster cream sauce","39.95",""`;
const APP = `""," "," Price ",""
"Crab Cakes","2 lump crab cakes baked and served with sauteed spinach and a lemon butter sauce"," $ 19.95 ",""
"Pesto Burrata","topped with a drizzle of aged balsamic, fresh basil served with garlic toast","$17.95",""
"Artichoke & Spinach Fried Ravioli","","",""`;

const checks = (B) => {
  const r = [];
  const t = (name, c, got) => r.push([name, !!c, got]);
  // prices
  t('"$ 28.95" → 28.95, "$19.95" → 19.95, "29" → 29.00', B.spPrice(' $ 28.95 ') === '28.95' && B.spPrice('$19.95') === '19.95' && B.spPrice('29') === '29.00');
  t('not a price → empty, never a guess', B.spPrice('abc') === '' && B.spPrice('') === '' && B.spPrice('1.2.3') === '');
  t('⛔ delivery = menu + 26% to the cent: 29.95→37.74, 5.95→7.50, 19.95→25.14, 39.95→50.34',
    B.spDelivery('29.95') === '37.74' && B.spDelivery('5.95') === '7.50' && B.spDelivery('19.95') === '25.14' && B.spDelivery('39.95') === '50.34',
    ['29.95', '5.95', '19.95', '39.95'].map(B.spDelivery));
  t('delivery of no price is blank', B.spDelivery('') === '');
  // dates — the past sheets' own date lines and file names
  t('one month: "June 9 - 23"', B.spLabel('2026-06-09', '2026-06-23') === 'June 9 - 23');
  t('two months: "November 17 - December 6"', B.spLabel('2026-11-17', '2026-12-06') === 'November 17 - December 6');
  t('file names match the past ones (angelis_specials_june_9_to_23.pdf / …november_17_to_december_6.pdf)',
    B.spFileName('2026-06-09', '2026-06-23') === 'angelis_specials_june_9_to_23.pdf' && B.spFileName('2026-11-17', '2026-12-06') === 'angelis_specials_november_17_to_december_6.pdf');
  // CSV
  const csv = B.spCSV('"a","b, c","say ""hi"""\n"d","",""\n');
  t('CSV: quoted commas and doubled quotes', csv.length === 2 && csv[0][1] === 'b, c' && csv[0][2] === 'say "hi"' && csv[1][0] === 'd');
  // sheet → items
  const E = B.spItemsFromSheet(B.spCSV(ENT), 'entree', { id: 0, name: 1, desc: 2, price: 3 }, 1);
  const A = B.spItemsFromSheet(B.spCSV(APP), 'app', { name: 0, desc: 1, price: 2 }, 1);
  t('entrées: 5 dishes; the header, a blank row and a whole dish typed in one cell are skipped', Object.keys(E).length === 5, Object.keys(E));
  t('Chicken Kalina: sheet ID 1, price 29.95, accents kept', E['entree-chicken-kalina'] && E['entree-chicken-kalina'].sheetId === '1' && E['entree-chicken-kalina'].price === '29.95' && /sautéed/.test(E['entree-chicken-kalina'].desc));
  t('a trailing space in a name is trimmed ("Stuffed Salmon ")', E['entree-stuffed-salmon'] && E['entree-stuffed-salmon'].name === 'Stuffed Salmon');
  t('appetizers tab has no ID column: 3 dishes, prices with or without $', Object.keys(A).length === 3 && A['app-crab-cakes'].price === '19.95' && A['app-pesto-burrata'].price === '17.95');
  t('a dish with no price on the sheet comes in with a blank price, not a made-up one', A['app-artichoke-and-spinach-fried-ravioli'] && A['app-artichoke-and-spinach-fried-ravioli'].price === '');
  // seed
  const seed = B.spSeedBuild({ Entrees: B.spCSV(ENT), Appetizers: B.spCSV(APP) }, B.SPEC_HISTORY);
  const rots = Object.values(seed.rotations);
  t('the seed carries all ' + B.SPEC_HISTORY.length + ' past rotations', rots.length === B.SPEC_HISTORY.length && B.SPEC_HISTORY.length >= 12, rots.length);
  t('⛔ every seeded record is at:1 (the Nov 17 fixes at:2), so any real edit beats it in a merge', Object.values(seed.items).every((i) => i.at === 1 || (i.at === 2 && B.SPEC_FIXES.some((f) => f.id === i.id))) && rots.every((r) => r.at === 1));
  t('a past dish the sheet lacks is added from the PDFs (Stuffed Puff Pastry, 19.95)', seed.items['app-stuffed-puff-pastry'] && seed.items['app-stuffed-puff-pastry'].price === '19.95' && seed.items['app-stuffed-puff-pastry'].src === 'history');
  t('…a sheet dish keeps the SHEET\'s text, not the PDF\'s (Chicken Kalina 29.95, not the May PDF\'s 27.95)', seed.items['entree-chicken-kalina'].price === '29.95' && seed.items['entree-chicken-kalina'].src === 'sheet');
  t('…and a history-only dish takes its LATEST printing (Crab Rotolo, Nov 17 wording)', seed.items['entree-crab-rotolo'] && /rolled up/.test(seed.items['entree-crab-rotolo'].desc));
  const nov = seed.rotations['r-2026-11-17'];
  t('Nov 17 – Dec 6 rotation: 2 apps, 4 entrées, the chowder at 5.95', nov && nov.apps.length === 2 && nov.entrees.length === 4 && nov.soups.length === 1 && nov.soups[0].price === '5.95' && nov.label === 'November 17 - December 6');
  t('rotation dishes are linked to database rows (Crab Cakes → the sheet\'s row)', nov.apps.some((x) => x.id === 'app-crab-cakes'));
  t('soups become database rows too', seed.items['soup-new-england-style-clam-chowder'] && seed.items['soup-new-england-style-clam-chowder'].type === 'soup');
  // the Nov 17 sheet edits nobody typed
  t('⛔ fix: Veal Pesto is 32.95 (the sheet still says 34.95)', seed.items['entree-veal-pesto'].price === '32.95' && seed.items['entree-veal-pesto'].at === 2, seed.items['entree-veal-pesto'].price);
  const sct = seed.items['entree-stuffed-chicken-trinetta'];
  t('⛔ fix: Stuffed Chicken Trinetta, Asiago (not provolone), 32.95, sheet ID 187', sct && /Asiago/.test(sct.desc) && !/provolone/i.test(sct.desc) && sct.price === '32.95' && sct.sheetId === '187');
  t('…and the old "Chicken Trinetta" row is retired, not deleted', seed.items['entree-chicken-trinetta'] && seed.items['entree-chicken-trinetta'].retired === true);
  t('fix: the veggie Stuffed Puff Pastry 19.95 is its own dish, apart from Puff Pastry With Shrimp', seed.items['app-stuffed-puff-pastry'].price === '19.95' && /bell peppers/.test(seed.items['app-stuffed-puff-pastry'].desc));
  const handEdited = { items: { 'entree-veal-pesto': { id: 'entree-veal-pesto', type: 'entree', name: 'Veal Pesto', desc: 'x', price: '36.95', at: 1733000000000 } }, rotations: {} };
  B.spApplyFixes(handEdited);
  t('⛔ a fix never undoes a hand edit', handEdited.items['entree-veal-pesto'].price === '36.95');
  const old = { items: { 'entree-veal-pesto': { id: 'entree-veal-pesto', type: 'entree', name: 'Veal Pesto', price: '34.95', at: 1 } }, rotations: {} };
  const nFix = B.spApplyFixes(old);
  t('a store seeded BEFORE the fixes gets them on its next pull (and only adds what has a name)', old.items['entree-veal-pesto'].price === '32.95' && old.items['app-stuffed-puff-pastry'] && !old.items['entree-chicken-trinetta'] && nFix === 3, nFix);
  t('applying twice changes nothing', B.spApplyFixes(old) === 0);
  // history
  const kal = B.spHistoryOf(seed, seed.items['entree-chicken-kalina']);
  t('Chicken Kalina\'s history: the May 20 rotation', kal.length === 1 && kal[0].from === '2026-05-20', kal.map((x) => x.from));
  const sa = B.spHistoryOf(seed, seed.items['entree-shrimp-angelo']);
  t('Shrimp Angelo ran twice, newest first', sa.length === 2 && sa[0].from > sa[1].from, sa.map((x) => x.from));
  // merge
  const mine = { items: { a: { id: 'a', name: 'Mine', at: 50 }, b: { id: 'b', name: 'Only mine', at: 5 } }, rotations: {} };
  const theirs = { items: { a: { id: 'a', name: 'Theirs', at: 40 }, c: { id: 'c', name: 'Only theirs', at: 1 } }, rotations: { r: { id: 'r', at: 3 } } };
  const m = B.spMerge(theirs, mine);
  t('⛔ merge: per dish, the newer edit wins', m.items.a.name === 'Mine');
  t('⛔ merge: nothing only one side has is dropped', m.items.b && m.items.c && m.rotations.r);
  const edited = B.spMerge({ items: { 'entree-chicken-kalina': { ...seed.items['entree-chicken-kalina'], price: '31.95', at: 1733000000000 } }, rotations: {} }, seed);
  t('⛔ a re-seed on another device never undoes a real edit', edited.items['entree-chicken-kalina'].price === '31.95');
  t('the signature changes when any record changes', B.spSig(m) !== B.spSig(B.spMerge(theirs, { items: { ...mine.items, a: { ...mine.items.a, at: 51 } }, rotations: {} })));
  // drafts and saving
  const d = { rid: null, from: '2026-12-08', to: '2026-12-27', label: 'December 8 - 27', apps: [{ id: 'app-crab-cakes', name: 'Crab Cakes', desc: seed.items['app-crab-cakes'].desc, price: '21.95' }],
    entrees: [{ name: 'Brand New Dish', desc: 'Something new', price: '30' }], soups: [{ name: 'New England Style Clam Chowder', price: '5.95' }] };
  t('a draft with a name and price on every row has no problems', B.spProblems(d).length === 0, B.spProblems(d));
  t('a row with no price is flagged by name', B.spProblems({ ...d, entrees: [{ name: 'X', desc: '', price: 'abc' }] }).some((p) => /X/.test(p) && /price/.test(p)));
  t('no dates and no dishes are both flagged', B.spProblems({ label: '', apps: [], entrees: [], soups: [] }).length === 2);
  B.spS.db = JSON.parse(JSON.stringify(seed));
  const before = B.saved();
  const rid = B.spSaveRotation(d);
  const db = B.spS.db;
  t('saving makes a rotation with what was printed', db.rotations[rid] && db.rotations[rid].apps[0].price === '21.95' && db.rotations[rid].entrees[0].price === '30.00');
  t('⛔ …and brings the dish\'s database row up to it (Crab Cakes 19.95 → 21.95, newer at)', db.items['app-crab-cakes'].price === '21.95' && db.items['app-crab-cakes'].at > 1);
  t('…a dish typed in fresh becomes a database row', db.items['entree-brand-new-dish'] && db.items['entree-brand-new-dish'].src === 'tab' && db.rotations[rid].entrees[0].id === 'entree-brand-new-dish');
  t('…and it is stored once (the save goes through spSave)', B.saved() > before);
  const n = Object.keys(db.rotations).length;
  d.apps[0].price = '22.95'; const rid2 = B.spSaveRotation(d);
  t('saving the same rotation again updates it, never a second copy', rid2 === rid && Object.keys(db.rotations).length === n && db.rotations[rid].apps[0].price === '22.95');
  t('the new rotation shows in the dish\'s history', B.spHistoryOf(db, db.items['app-crab-cakes']).some((x) => x.id === rid));
  // layout (stand-in widths: ~0.47em per character)
  const meas = (s, font, size) => String(s).length * size * 0.47;
  const menu = B.spMenu({ label: 'November 17 - December 6', apps: nov.apps, entrees: nov.entrees, soups: nov.soups });
  const L = B.spFit(menu, meas);
  const soupPrice = L.ops && L.ops.filter((o) => o.k === 'text' && o.t === '5.95');
  t('⛔ the Nov 17 rotation fits, and the soup price is ON the page (baseline ≥ 24pt up)', L.ok && soupPrice.length === 2 && soupPrice.every((o) => o.y >= B.SP_BOTTOM), L.ok && L.bottom);
  t('two identical copies, one per half of the page', L.ok && soupPrice.length === 2 && soupPrice[0].cx < 306 && soupPrice[1].cx > 306 && Math.abs((soupPrice[1].cx - 306) - soupPrice[0].cx) < 0.001);
  t('⛔ the fonts never shrink: only 12 / 13 / 13.5 / 14', L.ok && L.ops.filter((o) => o.k === 'text').every((o) => [12, 13, 13.5, 14].includes(o.size)));
  t('no $ on any price', L.ok && !L.ops.some((o) => o.k === 'text' && /\$/.test(o.t)));
  const small = B.spFit(B.spMenu({ label: 'June 9 - 23', apps: [nov.apps[0]], entrees: [nov.entrees[0]], soups: nov.soups }), meas);
  t('a short rotation uses the roomy spacing (step 0, the old script\'s)', small.ok && small.step === 0);
  const big = B.spMenu({ label: 'x', apps: Array(4).fill(nov.apps[0]), entrees: Array(8).fill(nov.entrees[0]), soups: nov.soups });
  const BIG = B.spFit(big, meas);
  t('⛔ too much for any spacing → refused, never printed off the page', BIG.ok === false);
  const mid = B.spMenu({ label: 'x', apps: Array(2).fill(nov.apps[0]), entrees: Array(5).fill(nov.entrees[1]), soups: nov.soups });
  const MID = B.spFit(mid, meas);
  t('a long rotation tightens SPACING (a later step) rather than give up', MID.ok && MID.step > 0, MID.ok && MID.step);
  t('names bold italic, descriptions regular, prices italic, headers maroon', L.ok && L.ops.some((o) => o.t === 'Crab Rotolo' && o.font === 'bolditalic' && o.size === 13.5)
    && L.ops.some((o) => o.t === 'Entree' && o.color === 'red' && o.font === 'bolditalic' && o.size === 14) && L.ops.some((o) => o.t === '39.95' && o.font === 'italic'));
  t('the date line reads "~ Specials ~    <dates>"', L.ok && L.ops.some((o) => o.t === '~ Specials ~    November 17 - December 6' && o.font === 'italic' && o.size === 13));
  return r;
};

const base = build(SRC);
const results = checks(base);
for (const [name, c, got] of results) ok(name, c, got);

// ── MUTANTS ─────────────────────────────────────────────────────────────────────────────────────
const MUT = [
  ['delivery at 25%', 'Math.round(+v*100)*126/100', 'Math.round(+v*100)*125/100'],
  ['merge keeps the OLDER edit', "((+y.at||0)>(+x.at||0)?y:x)", "((+y.at||0)<(+x.at||0)?y:x)"],
  ['seed stamped now instead of at:1', "Object.assign(items,got);", "Object.values(got).forEach(i=>i.at=Date.now());Object.assign(items,got);"],
  ['fit ignores the page bottom', 'if(bottom>=SP_BOTTOM)', 'if(true)'],
  ['refusal removed (prints the tightest step anyway)', "  return {ok:false};\n}", "  {const ops=[];const P=SP_FIT[SP_FIT.length-1];const bottom=spColumn(menu,0,SP_PAGE.w/2,P,measure,ops);return {ok:true,step:SP_FIT.length-1,ops,bottom};}\n}"],
  ['saving does not update the database row', "if(it.name!==row.name||it.price!==row.price", "if(false&&it.name!==row.name||false&&it.price!==row.price"],
  ['re-save makes a new rotation', "const rid=d.rid||('r-'+now);", "const rid='r-'+now+'-'+Math.random();"],
  ['sheet row with no name guessed from the description', "if(!name||/^name$/i.test(name))return;", "if(/^name$/i.test(name))return;"],
  ['history-only dish keeps its OLDEST printing', "if(!id||items[id].src==='history'){", "if(!id){"],
  ['fixes skipped in the seed', "const db={items,rotations};spApplyFixes(db);return db;}", "const db={items,rotations};return db;}"],
  ['fix overwrites hand edits', "if(cur&&(+cur.at||0)>=2)return;", "if(false)return;"],
  ['soup price lost a line', "T(s.name,'bold',13.5);y-=20;T(s.price,'italic',13);", "T(s.name+' '+s.price,'bold',13.5);"],
];
let killed = 0;
for (const [name, a, b] of MUT) {
  if (!SRC.includes(a)) { bad++; console.log('  FAIL  mutant anchor missing: ' + name); continue; }
  let red;
  try { red = checks(build(SRC.replace(a, b))).some(([, c]) => !c); } catch (e) { red = 'crash'; }
  if (red === true) killed++; else bad++;
  console.log((red === true ? '  ok  ' : '  FAIL') + '  mutant killed: ' + name + (red === 'crash' ? ' (crashed — not counted)' : ''));
}
console.log(`  ${killed}/${MUT.length} mutants killed`);

// ── WIRED IN ────────────────────────────────────────────────────────────────────────────────────
ok('a 🍝 Specials tab on the bar', /onclick="switchTab\('\$\{SPEC\}'\)">🍝 Specials<\/div>/.test(SRC));
ok('…and on the phone', /\{id:SPEC,emoji:'🍝',name:'Specials'\}/.test(SRC));
ok('opening the tab loads the database', /if\(id===SPEC\)spPull\(true\);/.test(SRC));
ok('⛔ one kv key, ct_specials — the store is never written under another name', (SRC.match(/kvPush\('ct_specials'/g) || []).length === 2 && !/kvPush\('ct_spec(?!ials')/.test(SRC));
ok('⛔ no standing "pull from the sheet" — the import button shows only while no sheet dish exists (Vinny: off Google)', !/Pull new dishes from the sheet/.test(SRC) && /some\(i=>i&&i\.src==='sheet'\)\?'':`<button onclick="spPullSheet\(\)"/.test(SRC));
ok('⛔ the sheet is only READ (no POST to Google anywhere in the tab)', !/docs\.google\.com[^'"]*'[^;]*method:'POST'/.test(SRC) && /SPEC_SHEET=/.test(SRC));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
