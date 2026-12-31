// The kitchen name (kname) the mini's 4am Specials switch writes survives every back-office publish.
//
//     node tools/check-pos-kname.mjs
//
// Jarvis 12/14: the switch puts `kname` (the Specials tab's print name) on a Specials item in
// ct_pos_new_items and on the rotating soup choice in ct_pos_group_mods; the mini's ticket prints
// kname || name. posBuildLive / posResolveGroup rebuilt items and choices as bare {name,cents}, so the
// next publish from the back office would have wiped every print name. RUNS the real functions.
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

const SOUP = { num: 20, name: 'Soup type Bowl', required: true, multi: false, screen: null, choices: [
  { name: 'Clam Chowder', cents: 995 }, { name: 'Mushroom Bisque', cents: 995, kname: 'MUSH BISQ' }] };
const LIQ = { num: 120, name: 'Liquor Mods', required: false, multi: true, screen: null, choices: [
  { name: '$BIG CUBE', cents: 100 }, { name: '$DOUBLE', pctOfItem: 100 }, { name: '$NEAT', cents: 100 }] };

function world(state = {}) {
  const ctx = { inputs: {}, prompt: 'Liquor copy' };
  new Function('ctx', `
    let posGroupKinds={},posGroupRequired={},posGroupNames=${JSON.stringify(state.names || {})},posChoiceEdits=${JSON.stringify(state.edits || {})},
        posChoiceOrder=${JSON.stringify(state.order || {})},posChoiceCuts={},posGroupMods=${JSON.stringify(state.mods || {})},
        posGroupAttach={},posGroupDetach={},posNewGroups=${JSON.stringify(state.newGroups || [])},posDeletedGroups=[];
    let posS={cat:{mod_groups:${JSON.stringify([state.liq || SOUP])}},editChoice:${JSON.stringify(state.editChoice || {})}};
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

const ch = (g, n) => (g && g.choices || []).find((c) => c.name === n);
const OWN = { newGroups: [{ key: 'new:9', name: 'CUP SOUP', required: false, own: 'm:Soup & Salad:CUP SOUP' }],
  mods: { 'new:9': [{ name: 'Pasta Fagiol', cents: 0 }, { name: 'Clam Chow', cents: 595 }, { name: 'Pumpkin Bisque', cents: 595, kname: 'PUMPKIN' }] } };

let w = world(OWN);
let g = w.build().groups['new:9'];
ok('⛔ the rotating soup on CUP SOUP publishes WITH its kitchen name', ch(g, 'Pumpkin Bisque') && ch(g, 'Pumpkin Bisque').kname === 'PUMPKIN' && ch(g, 'Pumpkin Bisque').cents === 595, g && g.choices);
ok('…the others publish without one (nothing invented)', ch(g, 'Clam Chow') && !('kname' in ch(g, 'Clam Chow')) && !('kname' in ch(g, 'Pasta Fagiol')));

w = world({ names: { 20: 'Soup Bowl' } });
g = w.build().groups['20'];
ok('a register group\'s own choice keeps a kitchen name it carries', ch(g, 'Mushroom Bisque') && ch(g, 'Mushroom Bisque').kname === 'MUSH BISQ', g && g.choices);
w = world({ edits: { 20: { 'Mushroom Bisque': { name: 'Mushroom Bisque', cents: 1095 } } } });
g = w.build().groups['20'];
ok('…repriced (same name) it keeps it', ch(g, 'Mushroom Bisque') && ch(g, 'Mushroom Bisque').kname === 'MUSH BISQ' && ch(g, 'Mushroom Bisque').cents === 1095, g && g.choices);
w = world({ edits: { 20: { 'Mushroom Bisque': { name: 'Tomato Basil', cents: 995 } } } });
g = w.build().groups['20'];
ok('⛔ …RENAMED by hand it drops it (it names a different soup now)', ch(g, 'Tomato Basil') && !('kname' in ch(g, 'Tomato Basil')), g && g.choices);

// the real edit path on an own-group choice
const enc = encodeURIComponent('new:9');
w = world({ ...OWN, editChoice: { 'new:9': { name: 'Pumpkin Bisque', cents: 595, shown: 'Pumpkin Bisque' } } });
w.inputs['gm-' + enc] = 'Pumpkin Bisque'; w.inputs['gp-' + enc] = '6.25';
w.save(enc);
let m = (w.st().posGroupMods['new:9'] || []).find((x) => x.name === 'Pumpkin Bisque');
ok('⛔ repricing the rotating soup in the back office keeps its kitchen name in the store', m && m.kname === 'PUMPKIN' && m.cents === 625, m);
w = world({ ...OWN, editChoice: { 'new:9': { name: 'Pumpkin Bisque', cents: 595, shown: 'Pumpkin Bisque' } } });
w.inputs['gm-' + enc] = 'Lentil'; w.inputs['gp-' + enc] = '5.95';
w.save(enc);
m = (w.st().posGroupMods['new:9'] || []).find((x) => x.name === 'Lentil');
ok('…renaming it by hand drops it', m && !('kname' in m), m);

try {
  w = world(OWN);
  w.dup(enc);
  const st = w.st(); const nk = st.posNewGroups.find((x) => x.key !== 'new:9').key;
  const c = (st.posGroupMods[nk] || []).find((x) => x.name === 'Pumpkin Bisque');
  ok('copying the group keeps the kitchen name on the copy', c && c.kname === 'PUMPKIN', st.posGroupMods[nk]);
} catch (e) { ok('copy path ran (' + e.message + ')', false); }

// the register's added items (posBuildLive)
const addedLine = line('    added:(posNewItems||[])');
const added = new Function('posNewItems', `${src.slice(src.indexOf('function posKn('), src.indexOf('\n', src.indexOf('function posKn(')))}
  return {${addedLine}}.added;`)([{ cat: 'Specials', name: 'Crab Cakes', cents: 1995, kname: 'CRAB CK' }, { cat: 'Specials', name: 'Veal', cents: 3000 }]);
ok('⛔ a Specials item publishes WITH its kitchen name', added[0].kname === 'CRAB CK' && added[0].cents === 1995, added);
ok('…one without a kitchen name publishes exactly as before', JSON.stringify(added[1]) === '{"cat":"Specials","name":"Veal","cents":3000}', added[1]);
ok('a blank kitchen name is never published', !('kname' in new Function('posNewItems', `${src.slice(src.indexOf('function posKn('), src.indexOf('\n', src.indexOf('function posKn(')))}
  return {${addedLine}}.added;`)([{ cat: 'Specials', name: 'X', cents: 1, kname: '  ' }])[0]));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
