// PICK ONE / PICK SEVERAL / HOW MANY OF EACH, per mod group — Vinny, 11/20/26: "i need to set up
// certain mod groups to allow multiple selections."
//
//     node tools/check-pos-group-kind.mjs
//
// The register already reads prompt.multi (pick several, then Done) and prompt.qty (a count per
// choice). This is the switch: a three-way control on each group card, saved per group
// (ct_pos_group_kinds) and published on the group like any other group edit. RUN, not read.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c, d) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || d === undefined ? '' : '  → ' + JSON.stringify(d))); };
const grab = (name) => {
  let i = src.indexOf('async function ' + name + '(');
  if (i === -1) i = src.indexOf('function ' + name + '(');
  if (i === -1) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return src.slice(i, j + 1);
};
const grabLine = (name) => { const i = src.indexOf('const ' + name + '='); return src.slice(i, src.indexOf('\n', i)); };
const grabArrow2 = (name) => { const i = src.indexOf('const ' + name + '='); const a = src.indexOf('\n', i); return src.slice(i, src.indexOf('\n', a + 1)); };

// The real group: "Platter flavors" is unnumbered, so its key is 'n:Platter flavors'.
const platter = { num: null, name: 'Platter flavors', required: false, choices: [{ name: 'Mango', cents: 0 }, { name: 'Vanilla', cents: 0 }] };
const wings = { num: 410, name: 'Wing sauce', required: true, multi: true, choices: [{ name: 'Hot', cents: 0 }] };
function world(kinds = {}, edits = {}, groups = [platter, wings]) {
  const ctx = { pushes: [], redraws: 0 };
  new Function('ctx', `
    let posGroupKinds=${JSON.stringify(kinds)},posGroupNames={},posChoiceEdits=${JSON.stringify(edits)},posChoiceOrder={},posChoiceCuts={},posGroupMods={},
        posGroupAttach={},posGroupDetach={},posNewGroups=[],posDeletedGroups=[];
    let posS={cat:{mod_groups:${JSON.stringify(groups)}}};
    function kvPush(k,v){ctx.pushes.push({k,v:JSON.parse(JSON.stringify(v))});}
    function posRedraw(){ctx.redraws++;}
    function posEnc(s){return encodeURIComponent(s);}
    ${grabLine('posGroupKey')}
    ${grabLine('posCutsFor')}
    ${grabArrow2('posAddedTo')}
    ${grab('posKn')}${grab('posWithPct')}
    ${grab('posGroupKind')}${grab('posKindFlags')}${grab('posSetGroupKind')}${grab('posGroupKindHTML')}
    ${grab('posResolveGroup')}${grab('posBuildGroups')}
    ctx.kind=posGroupKind;ctx.set=posSetGroupKind;ctx.html=posGroupKindHTML;ctx.resolve=posResolveGroup;ctx.build=posBuildGroups;ctx.kinds=()=>posGroupKinds;
  `)(ctx);
  return ctx;
}
const K = 'n:Platter flavors', enc = encodeURIComponent(K);

// ── Jarvis's test: Platter flavors → pick several → multi; → how many of each → qty, not multi ──
{
  const w = world();
  ok('untouched, a group reads as the catalog has it: a catalog "pick one" → one; Platter flavors, which the catalog says nothing\n'
     + '     about (no group in pos-catalog.json carries multi), → neither (\'\'), not a made-up "pick one"', w.kind(K, { ...platter, multi: false }) === 'one' && w.kind(K, platter) === '');
  w.set(enc, 'multi');
  let g = w.build().groups[K];
  ok('⛔ "pick several" → the published groups[\'n:Platter flavors\'].multi === true', !!g && g.multi === true && g.qty === false);
  ok('…saved where the publish reads it (ct_pos_group_kinds), and the card redraws keeping the scroll', w.pushes.at(-1).k === 'ct_pos_group_kinds' && w.pushes.at(-1).v[K] === 'multi' && w.redraws === 1);
  // 11/20/26, Vinny: "you can get rid of the how many of each button, if its several just let me
  // click unlimited" — two options; the switch never publishes qty.
  w.set(enc, 'qty');
  ok('⛔ "how many of each" is gone: the switch refuses qty and nothing is saved for it', w.kinds()[K] === 'multi' && w.pushes.length === 1);
  w.set(enc, 'one');
  g = w.build().groups[K];
  ok('"pick one" → both off', g.multi === false && g.qty === false);
  ok('…and the rest of the group still publishes as before (name, required, choices)', g.name === 'Platter flavors' && g.required === false && g.choices.length === 2);
}

// ── only a group that was switched is published; untouched groups keep the catalog's flags ──────
{
  const w = world();
  ok('nothing switched → no group is published for this reason alone', Object.keys(w.build().groups).length === 0);
  w.set(enc, 'multi');
  ok('switching one group publishes that group only', JSON.stringify(Object.keys(w.build().groups)) === JSON.stringify([K]));
  ok('a catalog group that is already "pick several" reads that way untouched', w.kind('410', wings) === 'multi');
}
{
  const w = world({ [K]: 'everything' });
  ok('⛔ a stored value that is not one of the three is ignored (catalog setting used — here none, so neither), never published as-is', w.kind(K, platter) === '');
  w.set(enc, 'nonsense');
  ok('⛔ and the switch refuses anything but one / multi / qty', w.pushes.length === 0 && w.kinds()[K] === 'everything');
}

// ── the control itself ─────────────────────────────────────────────────────────────────────
{
  const w = world({ [K]: 'multi' });
  const h = w.html(platter);
  ok('⛔ TWO choices — "pick one" and "pick several" — and no "how many of each"', h.includes('>pick one<') && h.includes('>pick several<') && !/how many/.test(h));
  ok('the current setting is the highlighted one', /data-kind="multi"/.test(h));
  ok('each button sets that group\'s kind by its key', h.includes(`posSetGroupKind('${enc}','multi')`) && h.includes(`posSetGroupKind('${enc}','one')`) && !h.includes(`'qty')`));
  ok('⛔ a click on the switch never also opens/closes the card it sits on', (h.match(/event\.stopPropagation\(\);posSetGroupKind/g) || []).length === 2);
  const u = world().html(platter);
  ok('never switched, on a group the catalog says nothing about: neither button lit, and the switch says the register keeps its own',
     /data-kind=""/.test(u) && !/background:var\(--accent\)/.test(u) && u.includes('title="Not set here: the register asks it the way it ships"'));
  ok('…while a set switch carries no such note', !h.includes('Not set here'));
}
{
  // a 'qty' stored by the brief three-way version: ignored, never published as qty
  const w = world({ [K]: 'qty' });
  const g = w.build().groups[K];
  ok('⛔ a leftover stored "qty" is ignored — the group publishes the catalog\'s own flags (Platter flavors: none, so no flag at all), never qty:true from the switch', !!g && !('qty' in g) && !('multi' in g));
  ok('…and reads as the catalog default on the card (none: neither)', w.kind(K, platter) === '');
  const g2 = world({ [K]: 'qty' }, {}, [{ ...platter, multi: false }, wings]).build().groups[K];
  ok('…and where the catalog does say (pick one), its flag, still never qty:true', !!g2 && g2.multi === false && g2.qty !== true);
}
{
  // a BUILT-IN group whose own catalog setting is qty keeps it — the switch only overrides when set
  const w = world();
  const g = w.resolve({ num: 77, name: 'Wings count', qty: true, choices: [] });
  ok('a built-in qty group (switch never touched) keeps its own qty — nothing here changes it', g.qty === true);
}
// ── 12/21: one price edit to Salad Prep (chicken $6 → $8) published multi:false and turned the register's pick several into
// pick one. The catalog's real group, as exported: no multi.
{
  const real = JSON.parse(readFileSync(new URL('../pos-catalog.json', import.meta.url), 'utf8')).mod_groups.find((g) => g.num === 80);
  ok('the real catalog has Salad Prep (80) with its Chicken choice', !!real && real.name === 'Salad Prep' && real.choices.some((c) => c.name === 'Chicken'));
  const asExported = { ...real }; delete asExported.multi; delete asExported.qty;
  const edit = { '80': { Chicken: { name: '$Chicken', cents: 800 } } };
  const g = world({}, edit, [platter, wings, asExported]).build().groups['80'];
  ok('⛔ a price edit to Salad Prep publishes the group with NO multi (was multi:false) — the register keeps what it ships',
     !!g && !('multi' in g) && !('qty' in g) && g.choices.find((c) => c.name === '$Chicken').cents === 800, g);
  ok('…once the catalog carries the register\'s own flag, the publish carries it (multi:true)', world({}, edit, [platter, wings, { ...asExported, multi: true }]).build().groups['80'].multi === true);
  ok('…and "pick one" set here still publishes multi:false', world({ '80': 'one' }, edit, [platter, wings, asExported]).build().groups['80'].multi === false);
}
ok('⛔ the switch sits next to optional/required on ALL THREE group card headers', (src.match(/\?'required':'optional'\}<\/span>\$\{posGroupKindHTML\(g\)\}/g) || []).length === 3);
ok('⛔ it loads with the other stores, through the failure-safe take() (a failed read keeps what is held)',
   /kvGet\('ct_pos_group_kinds'\)\]\);/.test(src) && /kinds:take\(gk,posGroupKinds,\{\}\)/.test(src));

// ── a setting equal to the catalog's own is dropped by the settle step (no override for ever) ──
{
  const prune = grab('posPruneOrphans');
  ok('the settle step drops a kind that just repeats the catalog (so "pick one" on a pick-one group leaves nothing behind)',
     /for\(const \[k,v\] of Object\.entries\(posGroupKinds\)\)\{/.test(prune) && /if\(\(own&&v===own\)\|\|v==='qty'\)drop\(posGroupKinds,k,'ct_pos_group_kinds'\);/.test(prune)
     && /ct_pos_group_kinds:posGroupKinds\}/.test(prune));
  // RUN, not read: that block of the real posPruneOrphans, against catalog groups that do and don't carry the flag
  const block = prune.slice(prune.indexOf('  for(const [k,v] of Object.entries(posGroupKinds)){'), prune.indexOf('  // prices and routing the catalog now matches'));
  const settle = (kinds, cat) => new Function('kinds', 'cat', `let posGroupKinds=kinds; const byKey={}; for(const g of cat)byKey[g.num!=null?String(g.num):'n:'+g.name]=g;
    const dirty=new Set(); const drop=(store,key,which)=>{delete store[key];dirty.add(which)};\n${block}\nreturn {kinds:posGroupKinds, dirty:[...dirty]};`)(JSON.parse(JSON.stringify(kinds)), cat);
  const real = JSON.parse(readFileSync(new URL('../pos-catalog.json', import.meta.url), 'utf8')).mod_groups.find((g) => g.num === 80);
  const r = settle({ '80': 'one', [K]: 'multi', '410': 'multi', '12': 'qty' }, [real, platter, wings, { num: 12, name: 'Twelve', required: false, multi: false, choices: [] }]);
  ok('⛔ RUN: a setting on a group the catalog says nothing about is KEPT — it is the only word on it (dropping Salad Prep\'s "pick one"\n'
     + '     would hand it back to the register\'s pick several)', r.kinds['80'] === 'one' && r.kinds[K] === 'multi', r);
  ok('…one that repeats what the catalog says is dropped (Wing sauce: pick several), and a leftover qty always', !('410' in r.kinds) && !('12' in r.kinds) && r.dirty.includes('ct_pos_group_kinds'), r);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
