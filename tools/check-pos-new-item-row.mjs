// A NEW ITEM IS A ROW LIKE ANY OTHER — Vinny 12/19/26, on QUART added to Sides: "how come when i
// added this item in the sides category it doesnt look like the rest and doesnt allow me to add mods".
//
//     node tools/check-pos-new-item-row.mjs
//
// An item added in a section is a full row straight away: price box, print picker, mod chips and
// "+ mods" — and a mod made there reaches the register the way any item's does (a group attached
// BY NAME, which the register's promptsFor applies to added items too). RUN, not read: the
// functions are lifted out of index.html and driven.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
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

function world(newItems) {
  const ctx = { pushes: [], inputs: {}, newItems };
  new Function('ctx', `
    let posS={cat:{mod_groups:[{num:120,name:'Pour',used_by:['Cabernet'],choices:[{name:'5oz',cents:0}]}],items:[]},q:''};
    let posNewGroups=[],posGroupMods={},posGroupAttach={},posGroupDetach={},posGroupNames={},posModNames={},posPrices={};
    let posChoiceEdits={},posChoiceCuts={},posChoiceOrder={},posGroupKinds={},posGroupRequired={},posDeletedGroups=[],posItemGroupOrder={};
    let posNewItems=ctx.newItems;
    const rows=[{key:'m:Sides:1 MT BALL',cat:'Sides',name:'1 MT BALL',groups:[]}];
    function posAllRows(){return rows;}
    const document={getElementById:id=>ctx.inputs[id]?{value:ctx.inputs[id]}:null};
    function posEnc(s){return encodeURIComponent(s);} function esc(s){return String(s==null?'':s);}
    const posCardCss='',posInput=''; function posBtn(){return '';}
    function kvPush(k,v){ctx.pushes.push({k,v:JSON.parse(JSON.stringify(v))});}
    function posRedraw(){} function posRerenderList(){} function posKeepScroll(f){f();}
    ${line('const posNewItemKey=')}
    ${line('const posGroupKey=')}
    ${line('const posGroupLabel=')}
    ${line('const posPromptKey=')}
    ${line('const posRowLabel=')}
    ${line('const posCutsFor=')}
    ${src.slice(src.indexOf('const posAddedTo='), src.indexOf('const posAttachOf='))}
    ${grab('posNewItemRow')}${grab('posNewItemRows')}${grab('posRowByKey')}
    ${grab('posKindFlags')}${grab('posGroupIsRequired')}${grab('posForgetRequired')}${grab('posSaveGroups')}${grab('posResolveGroup')}${grab('posBuildGroups')}
    ${grab('posOwnGroupOf')}${grab('posOwnGroupName')}${grab('posOwnModsBtnHTML')}${grab('posAddOwnMod')}
    ${grab('posItemGroupsHTML')}${grab('posItemGroupKeys')}${grab('posBuildPromptOrder')}
    ${grab('posNewPriceCell')}${grab('posSetNewPrice')}
    ctx.st=()=>({posNewGroups,posGroupMods,posGroupAttach,posPrices,posNewItems,posS});
    Object.assign(ctx,{posNewItemRow,posRowByKey,posAddOwnMod,posBuildGroups,posItemGroupsHTML,posBuildPromptOrder,
      posNewPriceCell,posSetNewPrice,setOrder:(k,v)=>{posItemGroupOrder[k]=v;},attach:(k,a)=>{posGroupAttach[k]=a;}});
    ctx.add=(row,name,price)=>{const e=posEnc(row.key);ctx.inputs['om-n-'+e]=name;ctx.inputs['om-p-'+e]=price||'';posAddOwnMod(e);};
  `)(ctx);
  return ctx;
}

// ── QUART, as Vinny added it: Sides, no price, no print class ───────────────────────────────
{
  const w = world([{ cat: 'Sides', name: 'Quart', cents: 0 }]);
  const r = w.posNewItemRow(w.st().posNewItems[0]);
  ok('the row has the key the register gives an added item (menulive keyOf: m:Sides:Quart)', r.key === 'm:Sides:Quart');
  ok('it can be found by that key, though the catalogue has never heard of it', w.posRowByKey('m:Sides:Quart')?.name === 'Quart');
  ok('a catalogue row is still found first, unchanged', w.posRowByKey('m:Sides:1 MT BALL')?.name === '1 MT BALL');
  const chips = w.posItemGroupsHTML(r);
  ok('the row shows "no mod groups" and a "+ mods" button, like every other row', /no mod groups/.test(chips) && /\+ mods<\/button>/.test(chips) && chips.includes("posOwnModsOpen('m%3ASides%3AQuart')"));

  w.add(r, 'Marinara', '1.50');
  const st = w.st();
  const g = st.posNewGroups[0] || { key: 'none' };
  ok('"+ mods" → a mod on QUART makes its own group (it used to do nothing: no catalogue row)', g.own === 'm:Sides:Quart', st.posNewGroups);
  ok('…attached to QUART BY NAME — the way the register matches an added item', JSON.stringify(st.posGroupAttach[g.key]) === JSON.stringify({ cats: [], items: ['Quart'] }));
  const b = w.posBuildGroups();
  ok('…and it PUBLISHES: the group with its choice and price', b.groups[g.key] && b.groups[g.key].choices.some((c) => c.name === 'Marinara' && c.cents === 150), b);
  ok('…with the attachment to QUART alongside it', JSON.stringify(b.attach[g.key]) === JSON.stringify({ items: ['Quart'], cats: [] }));
  ok('the row now shows its mods chip', /own mods/.test(w.posItemGroupsHTML(r)));

  // price: the box writes the added item's own cents (added[].cents), never posPrices
  ok('the price box is a real input, empty for no price', /<input value="" placeholder="—"/.test(w.posNewPriceCell(st.posNewItems[0])));
  w.posSetNewPrice('Sides', 'Quart', '$8.95');
  ok('typing $8.95 saves 895 on the added item itself', w.st().posNewItems[0].cents === 895);
  ok('…pushed in ct_pos_new_items, the store that publishes as added[]', w.pushes.some((p) => p.k === 'ct_pos_new_items' && p.v[0].cents === 895));
  ok('…and NOT as a posPrices override (an added item has no catalogue row to publish one against)', Object.keys(w.st().posPrices).length === 0 && !w.pushes.some((p) => p.k === 'ct_pos_prices'));
  ok('the box shows it back as 8.95', /value="8\.95"/.test(w.posNewPriceCell(w.st().posNewItems[0])));
  const n = w.pushes.length; w.posSetNewPrice('Sides', 'Quart', '8.95');
  ok('the same price again writes nothing', w.pushes.length === n);
  w.posSetNewPrice('Sides', 'Quart', '');
  ok('emptying the box makes it $0, as on every other row', w.st().posNewItems[0].cents === 0);
  w.posSetNewPrice('Sides', 'Nope', '5');
  ok('a price for an item that is not there changes nothing', w.st().posNewItems.length === 1 && w.st().posNewItems[0].cents === 0);
}

// ── prompt order travels for an added item too ──────────────────────────────────────────────
{
  const w = world([{ cat: 'Sides', name: 'Quart', cents: 0 }]);
  w.attach('120', { cats: [], items: ['Quart'] });
  w.add(w.posNewItemRow(w.st().posNewItems[0]), 'Marinara');
  const own = w.st().posNewGroups[0] || { name: 'none' };
  w.setOrder('m:Sides:Quart', [own.name, 'Pour']);
  const po = w.posBuildPromptOrder();
  ok('a dragged group order on QUART publishes under QUART\'s key', JSON.stringify(po['m:Sides:Quart']) === JSON.stringify(['n:' + own.name, '120']), po);
}

// ── the section draws it as a row (static: posItemsBodyHTML is too big to run here) ─────────
{
  const a = src.indexOf('const mine=posNewItems.filter(i=>posSectionOf(i)===k)'), b = src.indexOf('}).join(\'\');', a);
  const mine = a > 0 && b > a ? src.slice(a, b) : '';
  ok('the new row is laid out as a row (class pos-cols — the two-panel view sizes it the same)', /class="pos-cols"/.test(mine));
  ok('…with its mod chips and "+ mods" under the name', /\$\{posItemGroupsHTML\(r\)\}/.test(mine));
  ok('…the editable price box', /\$\{posNewPriceCell\(i\)\}/.test(mine));
  ok('…the print picker', /\$\{posNewRouteCell\(i\)\}/.test(mine));
  ok('…and the group panel opening beneath it', /\$\{posItemGroupPanelHTML\(r\)\}/.test(mine));
  ok('the whole row is no longer painted green (only the small "new" tag is)', mine.length > 0 && !/max-width:730px;color:#22c55e/.test(mine));
  // never published twice: posAllRows stays the catalogue, so posBuildLive does not walk added items
  const all = grab('posAllRows');
  ok('added items stay OUT of posAllRows, so their price and route are not published twice', !/posNewItems/.test(all));
}
console.log(bad ? `\n${bad} FAILED` : '\nall new-item-row checks passed');
process.exit(bad ? 1 : 0);
