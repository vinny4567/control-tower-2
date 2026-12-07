// THE "NO PRICE" TILE OPENS ITS LIST — Vinny, 12/06/26: "let me click this and see what items
// dont have prices".
//
//     node tools/check-pos-no-price-tile.mjs
//
// ONE rule for the tile and the list (posNoPriceRows), so the number and the rows agree —
// the old count included Wine/DISCOUNTS rows this tab never shows, and deleted ones. The
// list holds what had no price WHEN OPENED, so a row being priced does not vanish under the
// cursor; the tile counts down live. RUN, not read.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const grab = (name) => {
  let i = src.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return src.slice(i, j + 1);
};
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };

const P = ['price'];
const ITEMS = [
  { key: 'a', cat: 'Pasta', name: 'Ziti', gaps: P },
  { key: 'b', cat: 'Pasta', name: 'Penne', gaps: [] },
  { key: 'c', cat: 'Pizza', name: 'Cheese', gaps: P },
  { key: 'd', cat: 'Wine', name: 'Hidden red', gaps: P },          // a category this tab never shows
  { key: 'e', cat: 'Pizza', name: 'Gone pie', gaps: P },           // deleted
  { key: 'f', cat: 'Food Mods', name: 'xtra cheese', gaps: P },
  { key: 'g', cat: 'Dessert', name: 'Cannoli', gaps: P },          // priced here already
];
function world() {
  const ctx = { redraws: 0 };
  new Function('ctx', `
    let posS={cat:{items:${JSON.stringify(ITEMS)}},q:'pas',catFilter:'Pasta',noPrice:null};
    let posPrices={g:500},posNewMods=[],posDeletedItems=['e'],posDeletedMods=[],posPanelActive=2;
    let posP2={open:true,q:'',catFilter:'Pizza'};
    function posRedraw(){ctx.redraws++;} function esc(s){return String(s);} 
    function posAllRows(){return posS.cat.items;}
    ${line('const POS_HIDDEN_CATS=')}
    const POS_CLASSES_CAT='__classes';
    ${line('const posCatOf=')}
    ${line('const posEntered=')}
    ${line('const posModDeleted=')}
    ${line('const posItemDeleted=')}
    ${line('const posNoPriceRow=')}
    ${grab('posNoPriceRows')}${grab('posNoPriceNow')}${grab('posNoPriceToggle')}${grab('posNoPriceChipHTML')}
    ${grab('posItemRows')}${grab('posInPanel2')}
    ctx.S=()=>posS; ctx.price=(k,c)=>{posPrices[k]=c}; ctx.active=()=>posPanelActive;
    Object.assign(ctx,{posNoPriceNow,posNoPriceToggle,posNoPriceChipHTML,posItemRows,posInPanel2});
  `)(ctx);
  return ctx;
}
const keys = (rows) => rows.map(r => r.key).sort().join();

{
  const w = world();
  ok('the tile counts only what the list can show: not Wine/DISCOUNTS, not deleted, not priced here (a, c, f → 3)', w.posNoPriceNow() === 3);
  w.posNoPriceToggle();
  ok('clicking it shows EXACTLY those rows — the count and the list agree', keys(w.posItemRows()) === 'a,c,f' && w.posItemRows().length === w.posNoPriceNow());
  ok('…across every category, with the search cleared (a filter left over would hide some)', w.S().catFilter === 'all' && w.S().q === '');
  ok('…on the LEFT list (the tile sits over it), and redraws the tab', w.active() === 1 && w.redraws === 1);
  ok('the chip says how many, and offers the way back', /Showing the <b>3<\/b> items with no price/.test(w.posNoPriceChipHTML()) && /posNoPriceToggle\(\)[^]*✕ show all/.test(w.posNoPriceChipHTML()));
  w.price('a', 450);
  ok('pricing a row keeps it in the list — it does not vanish under the cursor', keys(w.posItemRows()) === 'a,c,f');
  ok('…the tile counts down live', w.posNoPriceNow() === 2);
  ok('…and the chip counts it as done', /1 priced since ✓/.test(w.posNoPriceChipHTML()));
  w.price('a', 0);
  ok('a deliberate $0 is a price too (typed 0 = this item costs nothing)', w.posNoPriceNow() === 2);
  w.S().catFilter = 'Pizza';
  ok('a category picked while it is on narrows it further', keys(w.posItemRows()) === 'c');
  w.S().catFilter = 'all';
  ok('the right-hand panel never inherits it', w.posInPanel2(() => keys(w.posItemRows())) === 'c,e' && w.S().noPrice instanceof Set);
  w.posNoPriceToggle();
  ok('clicking again (or ✕ show all) turns it off — the whole menu is back', w.S().noPrice === null && w.posItemRows().length === 6 && w.posNoPriceChipHTML() === '');
}

// Wiring — read, because it is layout.
const items = grab('posItemsHTML'), body = grab('posItemsBodyHTML');
ok('the tile is a control, marked selected while showing', /posStat\('No price',String\(posNoPriceNow\(\)\),[^)]*'posNoPriceToggle\(\)',!!posS\.noPrice\)/.test(items));
ok('the chip sits at the top of the list', /return posNoPriceChipHTML\(\)\+head\+/.test(body));
ok('Food Mods does not fold its rows into closed letters while showing it', /posS\.catFilter==='Food Mods'&&!posS\.q&&!posS\.noPrice\)\{/.test(body));
ok('no "add an item" boxes or empty sections in it — it is a way of looking, like a search', /const searching=!!\(posS\.q\|\|''\)\.trim\(\)\|\|!!posS\.noPrice;/.test(body));
ok('an empty result says why, instead of "No items in all"', /if\(posS\.noPrice\)return `<div[^`]*every item has a price/.test(body));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
