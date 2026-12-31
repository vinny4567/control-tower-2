// ⚠️ MONEY. A choice priced as a PERCENT of the item must publish as a percent.
//
//     node tools/check-pos-pct-choice.mjs
//
// The register's Liquor add-ons ($DOUBLE) is { pctOfItem: 100 }: a double costs what the drink
// costs, and it has no cents at all. The publish used to rebuild every choice as {name, cents},
// so a double went out as cents 0 and would have rung $0 (found 12/10 by the POS UI session,
// before any rang). This RUNS the real posResolveGroup / posBuildGroups / posDuplicateGroup /
// posAddFromInput from index.html. The rule it holds: a percent survives renames, reorders,
// copies and edits; a typed price above $0 is a FIXED price and replaces it (Vinny's choice);
// $0 or blank keeps the percent.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const grab = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let d = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1);
};
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };

const LIQ = { num: 120, name: 'Liquor Mods', required: false, multi: true, screen: null, choices: [
  { name: '$BIG CUBE', cents: 100 }, { name: '$DOUBLE', pctOfItem: 100 }, { name: '$NEAT', cents: 100 }] };

function world(state = {}) {
  const ctx = { inputs: {}, prompt: 'Liquor copy' };
  new Function('ctx', `
    let posGroupKinds={},posGroupRequired={},posGroupNames=${JSON.stringify(state.names || {})},posChoiceEdits=${JSON.stringify(state.edits || {})},
        posChoiceOrder=${JSON.stringify(state.order || {})},posChoiceCuts={},posGroupMods=${JSON.stringify(state.mods || {})},
        posGroupAttach={},posGroupDetach={},posNewGroups=${JSON.stringify(state.newGroups || [])},posDeletedGroups=[];
    let posS={cat:{mod_groups:${JSON.stringify([state.liq || LIQ])}},editChoice:${JSON.stringify(state.editChoice || {})}};
    const document={getElementById:id=>ctx.inputs[id]!=null?{value:ctx.inputs[id],focus(){}}:null};
    const prompt=()=>ctx.prompt, alert=()=>{};
    function kvPush(){} function posRedraw(){} function posSaveGroups(){}
    function posEnc(s){return encodeURIComponent(s);}
    ${line('const posGroupKey=')}
    ${line('const posCutsFor=')}
    ${line('const posEditingIn=')}
    ${line('const posGroupLabel=')}
    ${src.slice(src.indexOf('const posAddedTo='), src.indexOf('const posAttachOf='))}
    ${grab('posKindFlags')}${grab('posGroupKind')}${grab('posGroupIsRequired')}${grab('posForgetRequired')}${grab('posResolveGroup')}${grab('posBuildGroups')}
    ${grab('posDuplicateGroup')}${grab('posAddGroupMod')}${grab('posAddFromInput')}
    ctx.build=posBuildGroups; ctx.dup=posDuplicateGroup; ctx.save=posAddFromInput;
    ctx.st=()=>({posGroupMods,posChoiceEdits,posNewGroups});
  `)(ctx);
  return ctx;
}
const dbl = (g) => (g && g.choices || []).find((c) => /DOUBLE/.test(c.name));

// 1. The group as the register has it, touched only by a rename of the GROUP.
let w = world({ names: { 120: 'Liquor add ons' } });
let g = w.build().groups['120'];
ok('⛔ $DOUBLE publishes as pctOfItem 100 (not a bare cents 0)', dbl(g) && dbl(g).pctOfItem === 100 && !dbl(g).cents, dbl(g));
ok('the fixed-price choices still publish their cents, with no percent', g.choices.find((c) => c.name === '$NEAT').cents === 100 && !('pctOfItem' in g.choices.find((c) => c.name === '$NEAT')));

// 2. Reordered: still a percent.
w = world({ order: { 120: ['$NEAT', '$DOUBLE', '$BIG CUBE'] } });
g = w.build().groups['120'];
ok('reordering keeps the percent', g.choices[1].name === '$DOUBLE' && g.choices[1].pctOfItem === 100, g.choices);

// 3. Renamed in the back office (edit with no price): still a percent.
w = world({ edits: { 120: { '$DOUBLE': { name: '$DBL', cents: 0 } } } });
g = w.build().groups['120'];
ok('⛔ renaming the double keeps the percent', dbl({ choices: g.choices.filter((c) => c.name === '$DBL').map((c) => ({ ...c, name: 'DOUBLE' })) }).pctOfItem === 100, g.choices);

// 4. Vinny types a fixed price on it: that wins, no percent left to override it.
w = world({ edits: { 120: { '$DOUBLE': { name: '$DOUBLE', cents: 600 } } } });
g = w.build().groups['120'];
ok('a typed price above $0 is a FIXED price — cents 600, no percent', dbl(g).cents === 600 && !('pctOfItem' in dbl(g)), dbl(g));

// 5. The real edit path: open the chip, rename it, save with the price box blank.
w = world({ editChoice: { 120: { name: '$DOUBLE', cents: 0, shown: '$DOUBLE' } } });
w.inputs['gm-120'] = '$DOUBLE SHOT'; w.inputs['gp-120'] = '';
w.save('120');
g = w.build().groups['120'];
const ren = g.choices.find((c) => c.name === '$DOUBLE SHOT');
ok('⛔ editing the chip (rename, price blank) still publishes the percent', ren && ren.pctOfItem === 100 && !ren.cents, g.choices);

try {
// 6. Copy the group: the copy's double is a percent too, and publishes as one.
w = world();
w.dup(encodeURIComponent('120'));
const st = w.st();
const nk = st.posNewGroups[0] && st.posNewGroups[0].key;
const copied = (st.posGroupMods[nk] || []).find((c) => c.name === '$DOUBLE');
ok('⛔ copying the group keeps the percent on the copy', copied && copied.pctOfItem === 100, st.posGroupMods[nk]);
g = w.build().groups[nk];
ok('…and the copy publishes it', dbl(g) && dbl(g).pctOfItem === 100 && !dbl(g).cents, g);

// 7. A percent choice ADDED here (on a copy) that is then renamed keeps it.
w = world({ newGroups: [{ key: 'new:1', name: 'Liq copy', required: false }], mods: { 'new:1': [{ name: '$DOUBLE', cents: 0, pctOfItem: 100 }] },
  editChoice: { 'new:1': { name: '$DOUBLE', cents: 0, shown: '$DOUBLE' } } });
w.inputs['gm-' + encodeURIComponent('new:1')] = 'Double'; w.inputs['gp-' + encodeURIComponent('new:1')] = '';
w.save(encodeURIComponent('new:1'));
const nd = (w.st().posGroupMods['new:1'] || [])[0];
ok('renaming an added percent choice keeps the percent', nd && nd.name === 'Double' && nd.pctOfItem === 100, nd);

} catch (e) { ok('copy / added-choice paths ran without crashing (' + e.message + ')', false); }

// 8. Junk never becomes a percent.
w = world({ liq: { ...LIQ, choices: [{ name: 'A', cents: 0, pctOfItem: 'x' }, { name: 'B', cents: 0, pctOfItem: -5 }, { name: 'C', cents: 0, pctOfItem: 0 }] }, names: { 120: 'L' } });
g = w.build().groups['120'];
ok('a bad, negative or zero percent is dropped, never published', g.choices.every((c) => !('pctOfItem' in c)), g.choices);

// 9. The chip shows it, so a double never LOOKS free in the back office.
ok('the chip shows "+N% of item" for a percent choice', /pctTag\(ch\.pctOfItem\)/.test(src) && /pctTag\(m\.pctOfItem\)/.test(src) && /% of item/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
