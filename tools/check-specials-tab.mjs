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
const FNS = ['spDraftSet', 'spPcClean', 'spPname', 'spPcOptions', 'spPcSet', 'spNorm', 'spKey', 'spPrice', 'spDelivery', 'spCSV', 'spYMD', 'spLabel', 'spFileName', 'spDateShort', 'spMerge', 'spSig', 'spCount',
  'spItemsFromSheet', 'spApplyFixes', 'spSeedBuild', 'spHistoryOf', 'spWrap', 'spColumn', 'spFit', 'spRow', 'spProblems', 'spMenu', 'spSaveRotation', 'spUpcoming', 'spDateLong', 'spChicago', 'spSugFilter'];
const CONSTS = ['SP_CHIT_MAX', 'SPEC_FIXES', 'SPEC_TABS', 'SPEC_TYPES', 'SPEC_SOUP_DEFAULT', 'SPEC_EXTRA', 'SPEC_DROPPED_ROTATIONS', 'spLive', 'spIsFuture', 'spIsOn', 'SP_MONTHS', 'SP_FIT', 'SP_ITEM_GAP_MIN', 'spSoupOnePrice', 'SP_BOTTOM', 'SP_PAGE'];
const build = (src) => new Function(`
  const spS={db:null,draft:null};let saved=0;function spToday(){return '2026-12-05';}function spSave(){saved++;} function spDraftSave(){}
  const POS_PRINTERS=['Bar','Salad','Main','Pizza'];const posPrinters=()=>POS_PRINTERS;const posSameSet=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));function spDraft(){return spS.draft;}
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
  const seed = B.spSeedBuild({ Entrees: B.spCSV(ENT), Appetizers: B.spCSV(APP) }, B.SPEC_EXTRA);
  const rots = Object.values(seed.rotations);
  t('⛔ Vinny 12/05 "i dont need the past rotations": the seed has NO live rotation', rots.filter(B.spLive).length === 0, rots.filter(B.spLive).map((x) => x.id));
  t('…only the 12 tombstones, so an old seeded copy can never come back', rots.length === 12 && rots.every((x) => x.gone === true && x.at === 3) && B.SPEC_DROPPED_ROTATIONS.every((id) => seed.rotations[id]), rots.length);
  t('the baked-in list is dishes only (no dates, no rotations)', B.SPEC_EXTRA.length > 0 && B.SPEC_EXTRA.every((x) => !('from' in x) && !('apps' in x) && x.type && x.name));
  t('⛔ every seeded dish is at:1 (the Nov 17 fixes at:2), so any real edit beats it in a merge', Object.values(seed.items).every((i) => i.at === 1 || (i.at === 2 && B.SPEC_FIXES.some((f) => f.id === i.id))));
  t('a past dish the sheet lacks is still in the database (Crab Claws, from the printed sheets)', seed.items['app-crab-claws'] && seed.items['app-crab-claws'].price === '29.95' && seed.items['app-crab-claws'].src === 'pdf');
  t('…a sheet dish keeps the SHEET\'s text (Chicken Kalina 29.95, src sheet)', seed.items['entree-chicken-kalina'].price === '29.95' && seed.items['entree-chicken-kalina'].src === 'sheet');
  const clash = B.spSeedBuild({ Entrees: B.spCSV(ENT), Appetizers: B.spCSV(APP) }, [{ type: 'entree', name: 'Chicken Kalina', desc: 'old PDF wording', price: '27.95' }]);
  t('⛔ a past-PDF dish never overwrites the sheet\'s row of the same name (Kalina stays 29.95)', clash.items['entree-chicken-kalina'].price === '29.95' && clash.items['entree-chicken-kalina'].src === 'sheet');
  t('…and with no rotations, no dish has any history', Object.values(seed.items).every((i) => B.spHistoryOf(seed, i).length === 0));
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
  t('a store seeded BEFORE the fixes gets them on its next pull (and only adds what has a name)', old.items['entree-veal-pesto'].price === '32.95' && old.items['app-stuffed-puff-pastry'] && !old.items['entree-chicken-trinetta'] && nFix === 15, nFix);
  t('applying twice changes nothing', B.spApplyFixes(old) === 0);
  // tombstones
  const staleRot = (id) => ({ id, from: id.slice(2), to: id.slice(2), label: 'old', apps: [], entrees: [], soups: [], at: 1 });
  const stale = { items: {}, rotations: Object.fromEntries(B.SPEC_DROPPED_ROTATIONS.map((id) => [id, staleRot(id)])) };
  const nDrop = B.spApplyFixes(stale);
  t('⛔ a store that already holds the 12 seeded rotations gets them tombstoned on its next pull', B.SPEC_DROPPED_ROTATIONS.every((id) => stale.rotations[id]?.gone === true && stale.rotations[id]?.at === 3) && nDrop === 14, nDrop);   // 12 tombstones + the 2 named fixes this empty store lacked
  t('⛔ a device still holding an at:1 copy loses the merge to the tombstone (either side)', B.SPEC_DROPPED_ROTATIONS.every((id) => B.spMerge(stale, { items: {}, rotations: { [id]: staleRot(id) } }).rotations[id]?.gone && B.spMerge({ items: {}, rotations: { [id]: staleRot(id) } }, stale).rotations[id]?.gone));
  const resaved = { items: {}, rotations: { 'r-2026-11-17': { ...staleRot('r-2026-11-17'), label: 'Saved for real', at: 1733000000000 } } };
  B.spApplyFixes(resaved);
  t('…but a rotation somebody actually saved in the tab (newer at) is left alone', !resaved.rotations['r-2026-11-17'].gone && resaved.rotations['r-2026-11-17'].label === 'Saved for real');
  t('tombstones are hidden from history', B.spHistoryOf({ items: {}, rotations: { 'r-2026-11-17': { id: 'r-2026-11-17', gone: true, apps: [{ id: 'x', name: 'X' }], at: 3 } } }, { id: 'x', type: 'app', name: 'X' }).length === 0);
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
  const dOld = { ...d, rid: 'r-2026-11-17', apps: d.apps.map((x) => ({ ...x })), entrees: d.entrees.map((x) => ({ ...x })), soups: d.soups.map((x) => ({ ...x })) };
  const rid3 = B.spSaveRotation(dOld);
  t('⛔ a draft opened from a dropped rotation saves under a NEW id (the tombstone stays)', rid3 !== 'r-2026-11-17' && db.rotations['r-2026-11-17']?.gone === true && db.rotations[rid3] && !db.rotations[rid3].gone);
  // layout (stand-in widths: ~0.47em per character) — the Nov 17 sheet, typed in as a fixture
  const nov = { label: 'November 17 - December 6',
    apps: [{ name: 'Stuffed Puff Pastry', price: '19.95', desc: 'Stuffed with red and yellow bell peppers, yellow squash, goat cheese, served with a pesto sauce and aged balsamic' }, { name: 'Crab Cakes', price: '19.95', desc: '2 lump crab cakes baked and served with sauteed spinach and a lemon butter sauce' }],
    entrees: [{ name: 'Crab Rotolo', price: '39.95', desc: 'Homemade pasta rolled up and stuffed with fresh crabmeat and ricotta cheese, three portions topped with shrimp, smothered in our own lobster cream sauce' }, { name: 'Shrimp Angelo', price: '34.95', desc: 'Shrimp and roasted gnocchi with pine nuts, sun-dried tomatoes, and Brussels sprouts in a light lemon garlic sauce' }, { name: 'Stuffed Chicken Trinetta', price: '32.95', desc: 'Stuffed with spinach, mushrooms, topped with Asiago cheese, served in a garlic white wine sauce over angel hair' }, { name: 'Veal Pesto', price: '32.95', desc: 'Tender veal medallions sauteed in a pesto sauce with sun-dried tomatoes, pine nuts, and goat cheese, served over pasta with vegetables' }],
    soups: [{ name: 'New England Style Clam Chowder', price: '5.95' }] };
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
  // ── Vinny 12/06: "we dont need the price listed twice" + "the 44.95 price of the rotolo is right on top of the scallops" ──
  t('⛔ every spacing step leaves ≥ 22pt from a price to the next dish\'s name (the tightest was 12)', B.SP_ITEM_GAP_MIN === 22 && B.SP_FIT.every((P) => P.appGap >= B.SP_ITEM_GAP_MIN && P.entGap >= B.SP_ITEM_GAP_MIN));
  const gapsOf = (ops) => { const tx = ops.filter((o) => o.k === 'text' && o.cx < 306), g = [];
    for (let i = 0; i < tx.length - 1; i++) if (tx[i].font === 'italic' && tx[i].size === 13 && tx[i + 1].size === 13.5) g.push(tx[i].y - tx[i + 1].y); return g; };
  const two = (n) => 'Sauteed with garlic, white wine and fresh herbs, served over angel hair pasta ' + n;   // 2 lines in this check's widths
  const six = B.spMenu({ label: 'December 8 - December 27', apps: [1, 2].map((i) => ({ name: 'App ' + i, price: '19.95', desc: two(i) })),
    entrees: [1, 2, 3, 4, 5, 6].map((i) => ({ name: 'Entree ' + i, price: i === 1 ? '44.95' : '34.95', desc: two(i) })),
    soups: [{ name: 'New England Style Clam Chowder', price: '5.95' }, { name: 'Mushroom Bisque', price: '5.95' }] });
  const SIX = B.spFit(six, meas);
  const sixG = SIX.ok ? gapsOf(SIX.ops) : [];
  t('⛔ 6 entrées + 2 apps + 2 soups fits, and the soup price is still ON page 1', SIX.ok && SIX.ops.filter((o) => o.t === '5.95').every((o) => o.y >= B.SP_BOTTOM), SIX.ok && [SIX.step, SIX.bottom]);
  t('⛔ …with ≥ 22pt after every price, before the next name (44.95 → Entree 2 included)', sixG.length === 6 && sixG.every((g) => g >= 22), sixG);
  t('⛔ the fonts still never shrink on the tightest step', SIX.ok && SIX.ops.filter((o) => o.k === 'text').every((o) => [12, 13, 13.5, 14].includes(o.size)));
  const three = (n) => two(n) + ' with a side of seasonal vegetables and garlic bread ' + n;
  const SIX3 = B.spFit({ ...six, entrees: six.entrees.map((e, i) => (i ? e : { ...e, desc: three(1) })) }, meas);
  t('…and one with a longer description still fits (the last, tightest step: smaller logo, never smaller type)', SIX3.ok && SIX3.step === B.SP_FIT.length - 1 && SIX3.bottom >= B.SP_BOTTOM && gapsOf(SIX3.ops).every((g) => g >= 22), SIX3.ok && [SIX3.step, SIX3.bottom]);
  const sp = SIX.ok ? SIX.ops.filter((o) => o.k === 'text' && o.cx < 306) : [];
  const chow = sp.find((o) => o.t === 'New England Style Clam Chowder'), bis = sp.find((o) => o.t === 'Mushroom Bisque'), price = sp.filter((o) => o.t === '5.95');
  t('⛔ soups at one price: each name, then the price ONCE, under the last soup', price.length === 1 && chow && bis && chow.y > bis.y && price[0].y < bis.y && SIX.ops.filter((o) => o.t === '5.95').length === 2);
  const diff = B.spFit(B.spMenu({ label: 'x', apps: [], entrees: [six.entrees[0]], soups: [{ name: 'Chowder', price: '5.95' }, { name: 'Bisque', price: '6.95' }] }), meas);
  const dt = diff.ok ? diff.ops.filter((o) => o.k === 'text' && o.cx < 306) : [];
  t('…different prices: a price under each soup', dt.filter((o) => o.t === '5.95').length === 1 && dt.filter((o) => o.t === '6.95').length === 1
    && dt.find((o) => o.t === '5.95').y < dt.find((o) => o.t === 'Chowder').y && dt.find((o) => o.t === 'Bisque').y < dt.find((o) => o.t === '5.95').y);
  t('…one soup: its own price', B.spSoupOnePrice([{ price: '5.95' }]) === false && B.spSoupOnePrice([{ price: '5.95' }, { price: '5.95' }]) === true && B.spSoupOnePrice([{ price: '5.95' }, { price: '6.95' }]) === false);
  t('⛔ dates are required (Safari shows today in an EMPTY date box)', B.spProblems({ ...d, from: '' }).some((x) => /From and To/.test(x)));
  // ── upcoming rotations (today = 2026-12-05 in this check) ──
  const RR = { rotations: {
    past: { id: 'past', from: '2026-11-17', to: '2026-12-04', label: 'past', at: 9 },
    now: { id: 'now', from: '2026-11-25', to: '2026-12-05', label: 'now', at: 9 },
    next: { id: 'next', from: '2026-12-08', to: '2026-12-27', label: 'next', at: 9 },
    soon: { id: 'soon', from: '2026-12-06', to: '2026-12-07', label: 'soon', at: 9 },
    open: { id: 'open', from: '2026-12-01', label: 'open-ended', at: 9 },
    gone: { id: 'gone', from: '2026-12-10', to: '2026-12-20', gone: true, at: 3 } } };
  const up = B.spUpcoming(RR).map((x) => x.id);
  t('⛔ Upcoming lists only rotations that haven\'t ended, soonest first (ended ones and tombstones out)', JSON.stringify(up) === '["now","open","soon","next"]', up);
  t('…ended rotations are still STORED (the dish history reads them)', !!RR.rotations.past);
  t('on now = started and not ended (the last day counts)', B.spIsOn(RR.rotations.now) && B.spIsOn(RR.rotations.open) && !B.spIsOn(RR.rotations.next) && !B.spIsOn(RR.rotations.past));
  t('future = starts after today', B.spIsFuture(RR.rotations.next) && B.spIsFuture(RR.rotations.soon) && !B.spIsFuture(RR.rotations.now));
  const c1 = B.spChicago(new Date('2026-12-08T10:15:00Z')), c2 = B.spChicago(new Date('2026-12-08T05:59:00Z'));
  t('today is Chicago\'s whatever the device\'s (10:15Z = 04:15 Dec 8; 05:59Z = 23:59 Dec 7)', c1.ymd === '2026-12-08' && c1.hm === '04:15' && c2.ymd === '2026-12-07' && c2.hm === '23:59', [c1, c2]);
  const NAMES = ['Scallops Carciofe', 'Scallops Piccata', 'Chicken Moscato', 'Crab Cakes'];
  t('suggestions: any-case substring ("sCaL" → both scallops; "moscato" → Chicken Moscato; empty → all)', JSON.stringify(B.spSugFilter(NAMES, 'sCaL')) === '["Scallops Carciofe","Scallops Piccata"]' && B.spSugFilter(NAMES, 'moscato')[0] === 'Chicken Moscato' && B.spSugFilter(NAMES, '').length === 4);
  t('"starts Tuesday December 8"', B.spDateLong('2026-12-08') === 'Tuesday December 8', B.spDateLong('2026-12-08'));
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
  ['re-save makes a new rotation', "?d.rid:('r-'+now);", "?'r-'+now+'-'+Math.random():('r-'+now);"],
  ['sheet row with no name guessed from the description', "if(!name||/^name$/i.test(name))return;", "if(/^name$/i.test(name))return;"],
  ['fixes skipped in the seed', "const db={items,rotations:{}};spApplyFixes(db);return db;}", "const db={items,rotations:{}};return db;}"],
  ['tombstones never written', "db.rotations[id]={id,gone:true,at:3};n++;", "n+=0;"],
  ['tombstone at:1 (ties a stale copy)', "db.rotations[id]={id,gone:true,at:3};", "db.rotations[id]={id,gone:true,at:1};"],
  ['tombstone overwrites a real re-save', "if(cur&&((+cur.at||0)>1))return;", "if(false)return;"],
  ['gone rotations shown', "const spLive=r=>!!r&&!r.gone&&!r.hidden;", "const spLive=r=>!!r&&!r.hidden;"],
  ['extra dish overwrites the sheet row', "const id=spKey(x.type,x.name);if(items[id])return;", "const id=spKey(x.type,x.name);"],
  ['draft from a dropped rotation resurrects it', "(d.rid&&!SPEC_DROPPED_ROTATIONS.includes(d.rid))?d.rid:", "d.rid?d.rid:"],
  ['fix overwrites hand edits', "if(cur&&(+cur.at||0)>=2)return;", "if(false)return;"],
  ['dates not required', "if(!d.from||!d.to)p.push(", "if(false)p.push("],
  ['ended rotations listed', "filter(r=>spLive(r)&&(!r.to||r.to>=t))", "filter(r=>spLive(r))"],
  ['upcoming sorted latest first', "(a.from||'9999').localeCompare(b.from||'9999')", "(b.from||'').localeCompare(a.from||'')"],
  ['last day not counted as on', "(!r.to||r.to>=spToday())", "(!r.to||r.to>spToday())"],
  ['soup price lost a line', "if(!one||i===menu.soups.length-1){y-=20;T(s.price,'italic',13);}", "if(!one||i===menu.soups.length-1){T(s.price,'italic',13);}"],
  ['soup price printed under every soup again', "if(!one||i===menu.soups.length-1){y-=20;", "if(true){y-=20;"],
  ['soups merged even at different prices', "soups.every(x=>x.price===soups[0].price)", "soups.every(x=>true)"],
  ['price → next name back to 12 on the tightest step', "descGap:3,appGap:22,entGap:22,secPad:0}", "descGap:3,appGap:22,entGap:12,secPad:0}"],
  ['the extra tight step dropped (6 entrées no longer fit)', "  {logoW:85,logoH:38,start:62,date:20,sec:18,nameGap:16,line:14,descGap:3,appGap:22,entGap:22,secPad:0},\n", ""],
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

// ── SAFARI CONTACT AUTOFILL (Vinny 12/05: "this is pulling up my contacts") ──────────────────
{
  const mod = SRC.slice(SRC.indexOf('const SPEC_SHEET'), SRC.indexOf('// ── XMAS EVE: pickup time sheet'));
  const tags = (mod.match(/<(input|textarea)\b[^>]*>/g) || []).filter((t) => !/type="(checkbox|date)"/.test(t));
  const noFill = (t) => /\$\{spNoFill\}|\$\{spNoFillText\}/.test(t);
  ok('every Specials text box (' + tags.length + ') turns off AutoFill + autocorrect', tags.length >= 9 && tags.every(noFill), tags.filter((t) => !noFill(t)));
  // strip the value="${…}" expression (that is the dish text, not an attribute Safari reads as a hint)
  const hints = tags.map((t) => t.replace(/value="\$\{[^}]*\}[^"]*"/g, '').replace(/\$\{esc\([^)]*\)\}/g, ''));
  ok('⛔ no Specials text box has "name" in any attribute (Safari reads it as a person\'s name)', hints.every((t) => !/name/i.test(t)), hints.filter((t) => /name/i.test(t)));
  const NF = (SRC.match(/const spNoFill='([^']*)'/) || [])[1] || '', NFT = (SRC.match(/const spNoFillText='([^']*)'/) || [])[1] || '';
  ok('…the flags are autocomplete=off + autocorrect=off on both kinds', [NF, NFT].every((x) => /autocomplete="off"/.test(x) && /autocorrect="off"/.test(x)));
}

// ── SCROLLING + NO SOUP PAGE (Vinny 12/05) ──
ok('⛔ the Specials body sits in its OWN overflow-y:auto scroller (#viewport is fixed + overflow:hidden)', /<div id="sp-scroll" style="height:100%;overflow-y:auto;[^"]*">/.test(SRC));
ok('⛔ a re-render keeps #sp-scroll\'s place (not the viewport\'s, which is always 0)', /const sc=document\.getElementById\('sp-scroll'\),y=\(sc&&spS\.shownView===spS\.view\)\?sc\.scrollTop:0;/.test(SRC) && /const sc2=document\.getElementById\('sp-scroll'\);if\(sc2\)sc2\.scrollTop=y;/.test(SRC));
ok('no Soups filter on the Database screen, and soups are not listed (under All too)', !/fb\('soup','Soups'\)/.test(SRC) && /const list=Object\.values\(db\.items\)\.filter\(i=>i&&i\.type!=='soup'&&/.test(SRC));
ok('…the Database badge counts no soups', /n=db\?Object\.values\(db\.items\)\.filter\(i=>!i\.retired&&i\.type!=='soup'\)\.length:0/.test(SRC));
ok('⛔ …but soup RECORDS stay for the template\'s soup picker (the suggestion list reads type soup)', /const SP_SEC_TYPE=\{apps:'app',entrees:'entree',soups:'soup'\};/.test(SRC) && /filter\(i=>i&&!i\.retired&&i\.type===type\)/.test(SRC));
// ── find-a-dish suggestions (Vinny 12/05: "when i hover over these i want it to highlight which one im on") ──
ok('the native datalists are gone (Safari showed no hover highlight)', !/<datalist|list="sp-dl-/.test(SRC.slice(SRC.indexOf('const SPEC_SHEET'), SRC.indexOf('// ── XMAS EVE: pickup time sheet')).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')));
ok('…our own list: rows light up on hover AND on ↑/↓ (.on), readable (dark text on the accent)', /\.sp-sug-row:hover,\.sp-sug-row\.on\{background:var\(--accent\);color:#111\}/.test(SRC) && /onmouseenter="spSugHi\('\$\{sec\}',\$\{i\},false\)"/.test(SRC));
ok('⛔ rows pick on MOUSEDOWN with preventDefault (the field\'s blur can\'t close the list first)', /onmousedown="event\.preventDefault\(\);spSugPick\('\$\{sec\}',\$\{i\}\)"/.test(SRC));
ok('⛔ a re-render (a background pull) never wipes the open list', /if\(spS\.sug&&a&&a\.id==='sp-add-'\+spS\.sug\.sec\)return;/.test(SRC));
ok('…~10 rows tall and scrolling', /max-height:\$\{SP_SUG_ROWS\*35\}px;overflow-y:auto/.test(SRC) && /const SP_SUG_ROWS=10;/.test(SRC));
ok('Vinny 12/05 "get rid of all these": no soup quick-pick buttons on Make (default chowder included)', !/soupQuick|spAddSoupOpt|soupOpts/.test(SRC));

ok('"Clear all" sits right after the Upcoming rotations tab, only on Make, plain style', /\$\{tab\('past','Upcoming rotations'\+\(db\?' \('\+nr\+'\)':''\)\)\}\$\{db&&spS\.view==='make'\?`<button onclick="spFresh\(\)" style="\$\{spBtn\(\)\}">Clear all<\/button>`:''\}/.test(SRC));
ok('…the old "Start fresh" button is gone, and the confirm matches', !/Start fresh/.test(SRC) && /confirm\('Clear all\? What is on screen now is cleared \(saved rotations stay in Upcoming rotations\)\.'\)/.test(SRC));

// ── PRINT CLASS + PRINT NAME per dish (Vinny 12/14: "set the print classes and print names right from here") ──
{ const B = build(SRC);
  B.spS.pcls = [{ key: 'pc:1', name: 'Main + Pizza', printers: ['Main', 'Pizza'] }, { key: 'pc:2', name: 'Empty', printers: [] }];
  const o = B.spPcOptions();
  ok('⛔ the choices are the back office\'s classes, then each printer alone (an empty class is not offered)', o.map((x) => x.label).join('|') === 'Main + Pizza|Bar only|Salad only|Main only|Pizza only', o.map((x) => x.label));
  B.spS.pcls = [{ key: 'pc:3', name: 'Just Main', printers: ['Main'] }];
  ok('…a class that equals one printer is offered once (the class name wins)', B.spPcOptions().filter((x) => x.printers.join() === 'Main').length === 1 && B.spPcOptions()[0].label === 'Just Main');
  B.spS.pcls = [{ key: 'pc:1', name: 'Main + Pizza', printers: ['Main', 'Pizza'] }];
  B.spS.draft = { apps: [{ name: 'Crab Cakes', desc: 'x', price: '19.95' }], entrees: [], soups: [{ name: 'Clam Chowder', price: '5.95' }] };
  B.spPcSet('apps', 0, 'pc:1');
  ok('⛔ picking a class stores its PRINTERS on the dish row', JSON.stringify(B.spS.draft.apps[0].pc) === '["Main","Pizza"]', B.spS.draft.apps[0]);
  B.spPcSet('apps', 0, '');
  ok('…the blank choice removes it (no route stored)', !('pc' in B.spS.draft.apps[0]));
  B.spPcSet('apps', 0, '__keep');
  ok('the "keep what it has" choice changes nothing', !('pc' in B.spS.draft.apps[0]));
  B.spPcSet('soups', 0, 'sMain');
  ok('⛔ soups get no print class (the register already sells its own soup)', !('pc' in B.spS.draft.soups[0]));
  B.spDraftSet('soups', 0, 'chit', ' CHOWDA ');
  ok('a soup row takes a typed print name', B.spS.draft.soups[0].pname === 'CHOWDA');
  B.spDraftSet('apps', 0, 'chit', '  CRAB  CK ');
  ok('⛔ typing a print name stores it (trimmed) on the row', B.spS.draft.apps[0].pname === 'CRAB CK', B.spS.draft.apps[0]);
  B.spDraftSet('apps', 0, 'chit', '   ');
  ok('…emptying the box removes it (back to the dish name)', !('pname' in B.spS.draft.apps[0]));
  ok('print name: trimmed, spaces squeezed, capped at 40', B.spPname('  Crab   Cakes ') === 'Crab Cakes' && B.spPname('x'.repeat(60)).length === 40 && B.spPname(null) === '');
  const r = B.spRow('apps', { id: 'app-crab', name: 'Crab Cakes', desc: 'd', price: '19.95', pc: ['Salad'], pname: 'CRAB CK' });
  ok('⛔ picking a dish from the database brings its print class + print name with it', JSON.stringify(r.pc) === '["Salad"]' && r.pname === 'CRAB CK', r);
  { const sr = B.spRow('soups', { name: 'S', price: '5', pc: ['Main'], pname: 'MUSH BISQ' });
    ok('⛔ a soup row carries its print NAME but never a print class (it is a choice on the cup/bowl button)', !('pc' in sr) && sr.pname === 'MUSH BISQ', sr); }
  ok('…a dish with none set carries none (default route, dish name)', !('pc' in B.spRow('apps', { name: 'A', price: '5' })) && !('pname' in B.spRow('apps', { name: 'A', price: '5' })));
  B.spS.db = { items: { 'app-crab-cakes': { id: 'app-crab-cakes', type: 'app', name: 'Crab Cakes', desc: 'x', price: '19.95', src: 'pdf', at: 1 } }, rotations: {} };
  B.spS.draft = { from: '2026-12-15', to: '2026-12-28', label: 'December 15 - 28', apps: [{ id: 'app-crab-cakes', name: 'Crab Cakes', desc: 'x', price: '19.95', pc: ['Main', 'Pizza'], pname: 'CRAB CAKES' }], entrees: [{ name: 'New Veal', desc: 'y', price: '30', pname: 'VEAL' }], soups: [] };
  const rid = B.spSaveRotation(B.spS.draft);
  const it = B.spS.db.items['app-crab-cakes'];
  ok('⛔ saving the rotation stores print class + print name ON THE DISH in ct_specials', JSON.stringify(it.pc) === '["Main","Pizza"]' && it.pname === 'CRAB CAKES' && it.at > 1, it);
  ok('…and on the rotation\'s copy of the dish', JSON.stringify(B.spS.db.rotations[rid].apps[0].pc) === '["Main","Pizza"]' && B.spS.db.rotations[rid].apps[0].pname === 'CRAB CAKES');
  const nv = Object.values(B.spS.db.items).find((x) => x.name === 'New Veal');
  { B.spS.db.items['soup-mushroom-bisque'] = { id: 'soup-mushroom-bisque', type: 'soup', name: 'Mushroom Bisque', desc: '', price: '5.95', src: 'pdf', at: 1 };
    B.spS.draft.soups = [{ id: 'soup-mushroom-bisque', name: 'Mushroom Bisque', price: '5.95', pname: 'MUSH BISQ', pc: ['Main'] }];
    const r2 = B.spSaveRotation(B.spS.draft); const so = Object.values(B.spS.db.items).find((x) => x.name === 'Mushroom Bisque');
    ok('⛔ a soup saves its print name on the dish (and no print class)', so && so.pname === 'MUSH BISQ' && !('pc' in so), so);
    B.spS.draft.soups = []; }
  ok('…a dish typed in fresh keeps its print name too', nv && nv.pname === 'VEAL' && !('pc' in nv), nv);
  B.spS.draft.apps[0] = { id: 'app-crab-cakes', name: 'Crab Cakes', desc: 'x', price: '19.95' };
  B.spSaveRotation(B.spS.draft);
  ok('⛔ clearing them in the tab clears them on the dish (not left behind)', !('pc' in B.spS.db.items['app-crab-cakes']) && !('pname' in B.spS.db.items['app-crab-cakes']), B.spS.db.items['app-crab-cakes']);
}
ok('the row shows a Print class picker (blank "— pick a print class —" first, no "Register default (Main)" — Vinny 12/16) and a Print name box with no example text (Vinny 12/14: "take out the example text")', /<select id="sp-pc-\$\{sec\}-\$\{i\}" onchange="spPcSet\('\$\{sec\}',\$\{i\},this\.value\)"/.test(SRC) && /<option value=""\$\{r\.pc\?'':' selected'\}>— pick a print class —<\/option>/.test(SRC) && !/Register default/.test(SRC) && /<input id="sp-pn-\$\{sec\}-\$\{i\}"[^>]*oninput="spDraftSet\('\$\{sec\}',\$\{i\},'chit',this\.value\)"/.test(SRC) && !/<input id="sp-pn-[^>]*placeholder=/.test(SRC));

// The print names the 4am switch puts on the register (kname) must survive a back-office publish
// (Jarvis 12/14). The full proof RUNS in check-pos-kname.mjs; this pins the two publish lines.
ok('⛔ the register publish carries kname on Specials items and on group choices', /added:\(posNewItems\|\|\[\]\)\.map\(i=>posKn\(\{cat:i\.cat,name:i\.name,cents:i\.cents\|\|0\},i\)\)/.test(SRC) && /choices:items\.map\(x=>posKn\(posWithPct\(\{name:x\.name,cents:x\.cents\},x\.pctOfItem\),x\)\)/.test(SRC));

// ── NOT ON THE REGISTER (Vinny 12/06: "forget wiring it up to be on the register i changed my mind on that") ──
// The Specials tab writes ONLY ct_specials. Pinned on the module's CODE (comment lines stripped, so a
// comment naming a key can't pass or fail it), and mutant-proved below.
const regChecks = (src) => {
  // 12/16 Vinny asked for "Send to POS" (Jarvis relayed): the ONE register writer, its own section
  // (// ── SEND TO POS … // ── PDF), proved by RUNNING it in check-specials-pos.mjs. Everything else in the
  // tab is still held to "writes only ct_specials" below — the section is cut out before these checks,
  // and the section itself may only be reached from its own button.
  const full = src.slice(src.indexOf('const SPEC_SHEET'), src.indexOf('// ── XMAS EVE: pickup time sheet'));
  const ps = full.indexOf('// ── SEND TO POS'), pe = full.indexOf('// ── PDF', ps);
  const pos = (ps >= 0 && pe > ps ? full.slice(ps, pe) : '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const mod = (ps >= 0 && pe > ps ? full.slice(0, ps) + full.slice(pe) : full).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const r = [];
  const T = (n, c) => r.push([n, c]);
  T('⛔ Send to POS is reached ONLY from its own button (no auto-run, no PDF hook)', pos.length > 2000
    && (mod.match(/\bspPos|\bSP_POS/g) || []).length === 1 && /onclick="spPosSend\(\)"/.test(pos) && /\$\{spPosHTML\(\)\}/.test(mod)
    && (full.match(/spPosSend\(/g) || []).length === 2 && !/setInterval\(|setTimeout\(spPos/.test(pos));
  T('⛔ …and its register writes are exactly new_items → routing → live → marker, never kvPush (no posLiveSoon rebuild)',
    (pos.match(/await spPosPut\(/g) || []).length === 4 && !/kvPush\(|posLiveSoon|posBuildLive|posPublishSend/.test(pos)
    && /spPosPut\('ct_pos_new_items'[\s\S]*spPosPut\('ct_pos_routing'[\s\S]*spPosPut\(POS_LIVE_KEY[\s\S]*spPosPut\(SP_POS_MARKER/.test(pos));
  // 12/14: the print-class picker READS the back office's classes — that one read, nothing else.
  T('⛔ the Specials tab names no register store (ct_pos_live / POS_LIVE_KEY / ct_pos_new_items / ct_pos_routing / ct_specials_applied) — only READS ct_pos_print_classes once', mod.length > 20000 && (mod.match(/kvGet\('ct_pos_print_classes'\)/g) || []).length === 1 && !/ct_pos_|POS_LIVE_KEY|ct_specials_applied/.test(mod.replace("kvGet('ct_pos_print_classes')", '')));
  T('⛔ …calls nothing that publishes or mirrors to the registers (posPublishSend, posPublish, posLiveSoon, posBuildLive, kvSendMini, miniPoke)', !/posPublishSend|posPublish\(|posLiveSoon|posBuildLive|kvSendMini|miniPoke/.test(mod));
  // 12/07 Vinny asked for "Send to Otter": ONE more write, the mini's one-shot job key. Exactly that key,
  // exactly once — anything else still fails here.
  T('⛔ …its only kv writes are kvPush(\'ct_specials\') + ONE kvPush(\'ct_otter_job\') — no hand-rolled POST',
    (mod.match(/kvPush\(/g) || []).length === (mod.match(/kvPush\('ct_specials',/g) || []).length + 1
    && (mod.match(/kvPush\('ct_otter_job',/g) || []).length === 1 && !/method:'POST'/.test(mod));
  T('⛔ …and nothing runs on a timer in the background (the 4:15 runner is gone)', !/setInterval\(/.test(mod) && !/spAutoSwitch|spToRegister|spPutDraftNow|spAfterSave/.test(mod));
  T('no "On the register" line, no "Put … on the register" buttons, no 4am message', !/On the register<\/b>|on the register now|Put on the register|Switches automatically at 4am|✓ on the register/.test(mod));
  T('the PDF save still saves the rotation (Upcoming + scheduling stay)', /spSaveRotation\(d\);\n    spS\.pdf=\{url:URL\.createObjectURL\(blob\)/.test(mod) && /PDF ready and the rotation is saved to Upcoming rotations\./.test(mod));
  return r;
};
for (const [n, c] of regChecks(SRC)) ok(n, c);
const REGMUT = [
  ['the PDF save writes the register again', "spSaveRotation(d);\n    spS.pdf=", "spSaveRotation(d);kvPush('ct_pos_new_items',[],1);\n    spS.pdf="],
  ['a hand-rolled POST to the store', "function spSave(){spSaveLocal();", "function spSave(){fetch(KV_URL+'x',{method:'POST'});spSaveLocal();"],
  ['the blob published from the tab', "function spSave(){spSaveLocal();", "function spSave(){posPublishSend({});spSaveLocal();"],
  ['a background runner back', "function spSave(){spSaveLocal();", "setInterval(()=>{},600000);function spSave(){spSaveLocal();"],
  ['the marker written', "function spSave(){spSaveLocal();", "function spSave(){kvGet('ct_specials_applied');spSaveLocal();"],
  ['Send to POS run from the PDF save', "spSaveRotation(d);\n    spS.pdf=", "spSaveRotation(d);spPosSend();\n    spS.pdf="],
  ['Send to POS run on a timer', "function spSave(){spSaveLocal();", "setTimeout(spPosSend,9);function spSave(){spSaveLocal();"],
  ['Send to POS goes through kvPush', "await spPosPut('ct_pos_routing',X.routing,rtAt);", "kvPush('ct_pos_routing',X.routing,rtAt);"],
  ['the marker written before the live menu', "await spPosPut(POS_LIVE_KEY,X.live,liveAt);", "await spPosPut(SP_POS_MARKER,{},1);await spPosPut(POS_LIVE_KEY,X.live,liveAt);"],
];
let rk = 0;
for (const [name, a, b] of REGMUT) {
  if (!SRC.includes(a)) { bad++; console.log('  FAIL  mutant anchor missing: ' + name); continue; }
  const red = regChecks(SRC.replace(a, b)).some(([, c]) => !c);
  if (red) rk++; else bad++;
  console.log((red ? '  ok  ' : '  FAIL') + '  mutant killed: ' + name);
}
console.log(`  ${rk}/${REGMUT.length} not-on-the-register mutants killed`);

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
