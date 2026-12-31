// MODS FOR ONE ITEM, WITHOUT MAKING A GROUP — Vinny, 12/06/26: "sometimes i want to make mods
// for a individual item without making a group just for that." (Plan OK'd: "good plan".)
//
//     node tools/check-pos-own-mods.mjs
//
// "+ mods" on an item row → a group OWNED by that item (own: <item key>), named after it,
// attached to it alone, kept off the shared Mod groups page, published like any group made
// here. Never empty: made on the first mod, removed with the last, and never published empty.
// RUN, not read — the functions are lifted out of index.html and driven.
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

const ROWS = [
  { key: 'm:Pasta:ANGRY BUTRFLY', cat: 'Pasta', name: 'ANGRY BUTRFLY', groups: [] },
  { key: 'm:Red Wine:Cabernet', cat: 'Red Wine', name: 'Cabernet', groups: ['Pour'] },
  { key: 'm:Pasta:Dressing', cat: 'Pasta', name: 'Dressing', groups: [] },
];
function world({ catGroups = [{ num: 120, name: 'Pour', used_by: ['Cabernet'], choices: [{ name: '5oz', cents: 0 }] }, { num: 130, name: 'Dressing', used_by: [], choices: [] }] } = {}) {
  const ctx = { pushes: [], inputs: {}, rerenders: 0 };
  new Function('ctx', `
    let posS={cat:{mod_groups:${JSON.stringify(catGroups)},items:[]},q:''};
    let posNewGroups=[],posGroupMods={},posGroupAttach={},posGroupDetach={},posGroupNames={},posModNames={};
    let posChoiceEdits={},posChoiceCuts={},posChoiceOrder={},posGroupKinds={},posGroupRequired={},posDeletedGroups=[];
    const rows=${JSON.stringify(ROWS)};
    function posAllRows(){return rows;}
    let posNewItems=ctx.newItems||[];
    ${line('const posNewItemKey=')}
    ${grab('posNewItemRow')}${grab('posNewItemRows')}${grab('posRowByKey')}
    const document={getElementById:id=>ctx.inputs[id]?{value:ctx.inputs[id]}:null};
    function posEnc(s){return encodeURIComponent(s);} function esc(s){return String(s==null?'':s);}
    const posCardCss='',posInput=''; function posBtn(){return '';}
    function kvPush(k,v){ctx.pushes.push({k,v:JSON.parse(JSON.stringify(v))});}
    function posRedraw(){} function posRerenderList(){ctx.rerenders++;} function posKeepScroll(f){f();}
    ${line('const posGroupKey=')}
    ${line('const posGroupLabel=')}
    ${line('const posRowLabel=')}
    ${line('const posCutsFor=')}
    ${src.slice(src.indexOf('const posAddedTo='), src.indexOf('const posAttachOf='))}
    ${grab('posKindFlags')}${grab('posGroupIsRequired')}${grab('posForgetSwitches')}${grab('posSaveGroups')}${grab('posResolveGroup')}${grab('posBuildGroups')}
    ${grab('posRemoveGroupMod')}
    ${grab('posOwnGroupOf')}${grab('posOwnGroupName')}${grab('posOwnModsBtnHTML')}${grab('posOwnModsOpen')}${grab('posAddOwnMod')}
    ctx.st=()=>({posS,posNewGroups,posGroupMods,posGroupAttach});
    Object.assign(ctx,{posAddOwnMod,posRemoveGroupMod,posBuildGroups,posOwnModsBtnHTML,posOwnModsOpen,posOwnGroupName,rows});
    ctx.add=(row,name,price)=>{const e=posEnc(row.key);ctx.inputs['om-n-'+e]=name;ctx.inputs['om-p-'+e]=price||'';posAddOwnMod(e);};
  `)(ctx);
  return ctx;
}
const [BUTR, CAB, DRESS] = ROWS;

{
  const w = world();
  ok('the row offers "+ mods" while the item has none of its own', /\+ mods/.test(w.posOwnModsBtnHTML(BUTR)));
  w.posOwnModsOpen(encodeURIComponent(BUTR.key));
  ok('"+ mods" opens the box on that row — and makes NO group yet (an empty one would ask a question with no answers)',
    w.st().posS.ownModsFor === BUTR.key && w.st().posNewGroups.length === 0);
  w.add(BUTR, '   ', '2');
  ok('Add with no name does nothing', w.st().posNewGroups.length === 0);
  w.add(BUTR, 'no onions', '');
  w.add(BUTR, 'add shrimp', '$6.50');
  const S = w.st(), g = S.posNewGroups[0] || {};
  ok('the first mod makes ONE group, owned by the item and named after it',
    S.posNewGroups.length === 1 && g.own === BUTR.key && g.name === 'ANGRY BUTRFLY' && g.required === false);
  ok('…optional and pick-SEVERAL by default (no onions AND add shrimp)', g.multi === true);
  ok('…attached to that item alone (no category)', JSON.stringify(S.posGroupAttach[g.key]) === JSON.stringify({ cats: [], items: ['ANGRY BUTRFLY'] }));
  ok('…holding both mods, the second at $6.50', JSON.stringify(S.posGroupMods[g.key]) === JSON.stringify([{ name: 'no onions', cents: 0 }, { name: 'add shrimp', cents: 650 }]));
  w.add(BUTR, 'No Onions', '1');
  ok('the same mod twice (any case) is not added twice', S.posGroupMods[g.key].length === 2);
  ok('…and the box closes into the item\'s own group, open for editing', S.posS.ownModsFor === null
    && S.posS.openItemGroup && S.posS.openItemGroup.item === BUTR.key && S.posS.openItemGroup.name === 'ANGRY BUTRFLY');
  ok('saved and synced like every group (ct_pos_new_groups / _group_mods / _group_attach)',
    ['ct_pos_new_groups', 'ct_pos_group_mods', 'ct_pos_group_attach'].every(k => w.pushes.some(p => p.k === k)));
  ok('with its own group, the row stops offering "+ mods" (the chip opens it)', w.posOwnModsBtnHTML(BUTR) === '');
  const pub = w.posBuildGroups();
  ok('it reaches the registers as a normal group: its choices…',
    pub.groups[g.key] && JSON.stringify(pub.groups[g.key].choices) === JSON.stringify([{ name: 'no onions', cents: 0 }, { name: 'add shrimp', cents: 650 }])
    && pub.groups[g.key].name === 'ANGRY BUTRFLY' && pub.groups[g.key].multi === true && pub.groups[g.key].required === false);
  ok('…and the attachment to this one item', pub.attach[g.key] && JSON.stringify(pub.attach[g.key].items) === '["ANGRY BUTRFLY"]');
  ok('…without the private "own" marker leaking into what is published', !('own' in pub.groups[g.key]));

  // A belt-and-braces empty: published never.
  const keep = S.posGroupMods[g.key]; delete S.posGroupMods[g.key];
  const pub0 = w.posBuildGroups();
  ok('an own group that is somehow empty is NOT published, and nor is its attachment', !pub0.groups[g.key] && !pub0.attach[g.key]);
  S.posGroupMods[g.key] = keep;

  w.posRemoveGroupMod(encodeURIComponent(g.key), encodeURIComponent('no onions'));
  ok('taking one mod off keeps the group', w.st().posNewGroups.length === 1);
  w.posRemoveGroupMod(encodeURIComponent(g.key), encodeURIComponent('add shrimp'));
  const T = w.st();
  ok('taking the LAST one off removes the group and its attachment, and closes the panel',
    T.posNewGroups.length === 0 && !T.posGroupAttach[g.key] && !T.posGroupMods[g.key] && T.posS.openItemGroup === null);
  ok('…and "+ mods" is back on the row', /\+ mods/.test(w.posOwnModsBtnHTML(BUTR)));
}
{
  // Names the register can't confuse: it knows a group made here as 'n:' + its title.
  const w = world();
  w.add(DRESS, 'extra', '');
  ok('an item named like an existing group gets "<name> mods", not a second "Dressing"', w.st().posNewGroups[0].name === 'Dressing mods');
  ok('…and the next clash is numbered', w.posOwnGroupName('Dressing') === 'Dressing mods 2');
  ok('case does not dodge the check', w.posOwnGroupName('DRESSING') === 'DRESSING mods 2');
}
{
  // A normal (shared) group made on the groups page is untouched by any of this.
  const w = world();
  w.st().posNewGroups.push({ key: 'new:1', name: 'Steak Prep', required: true });
  w.st().posGroupMods['new:1'] = [{ name: 'rare', cents: 0 }];
  w.add(CAB, 'decant', '');
  const S = w.st();
  ok('a new own group takes the next free number, beside a shared one', S.posNewGroups.map(g => g.key).join() === 'new:1,new:2');
  w.posRemoveGroupMod('new%3A1', 'rare');
  ok('emptying a SHARED group does not delete it (only an item\'s own goes)', w.st().posNewGroups.some(g => g.key === 'new:1'));
}

// Wiring — read, because these are where it is drawn.
const gh = grab('posGroupsHTML'), ig = grab('posItemGroupsHTML'), panel = grab('posItemGroupPanelHTML');
ok('kept off the shared Mod groups page', /posNewGroups\.filter\(g=>!g\.own\)/.test(gh) && /posNewGroups\.some\(g=>!g\.own&&/.test(gh));
ok('the own group\'s chip on the row says "own mods", not the item\'s name again', /ownG&&n===ownG\.name\?'own mods'/.test(ig));
ok('"+ mods" is on the row both with groups and with "no mod groups"', (ig.match(/posOwnModsBtnHTML\(r\)/g) || []).length === 2);
ok('the row\'s box opens in the slot under the row', /if\(posS\.ownModsFor===r\.key\)return posOwnModsBoxHTML\(r\);/.test(panel));
ok('its panel says "Mods for this item" and has no attach-to-others box or shared-with list',
  /g\.own\?'Mods for this item':'Mod group'/.test(panel) && /g\.own\?'':posGroupAttachHTML\(g\)/.test(panel)
  && /g\.own\?'':posUsedByHTML\(g\)/.test(panel) && /if\(g\.own\)return '';/.test(panel));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
