// OPTIONAL ⇄ REQUIRED, per mod group. Vinny, 12/30/26: "i need to be able to click this and change it to required"
// (the word "optional" on an item's own mods, SORBET: lemon, mango, blood orange).
//
//     node tools/check-pos-group-required.mjs
//
// The word is a switch now: saved per group (ct_pos_group_required) and published as the group's own `required`, the
// field the register already reads (angelis-pos pos/src/menulive.js promptsFor / promptFromGroup). RUN, not read: the
// page's own functions are lifted out of index.html, the cards are drawn for real, and the button's own code is what
// gets clicked.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '   got ' + JSON.stringify(got))); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// A name the page doesn't have is a FAIL here, never a crash: `missing` stands in and says so.
const missing = [];
const grab = (name) => {
  let i = src.indexOf('async function ' + name + '(');
  if (i === -1) i = src.indexOf('function ' + name + '(');
  if (i === -1) { missing.push(name); return `function ${name}(){}\n`; }
  let depth = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) { j = k; break; } }
  }
  return src.slice(i, j + 1) + '\n';
};
const upTo = (start, end) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf(end, i) + end.length) + '\n'; };
const line = (start) => upTo(start, '\n');

// ── a made-up menu: two groups the catalogue has, one that opens its own screen, and an item with mods of its own ──
const CATALOG = [
  { num: 20, name: 'Soup type', required: false, multi: false, used_by: ['Bowl'], choices: [{ name: 'Chowder', cents: 995 }, { name: 'Bisque', cents: 995, kname: 'BSQ' }] },
  { num: 14, name: 'Meat Temp', required: true, multi: false, used_by: ['Filet'], choices: [{ name: 'Rare', cents: 0 }, { name: 'Medium', cents: 0 }] },
  { num: 250, name: 'All Food Mods', required: false, multi: true, screen: 'mods', used_by: ['Filet'], choices: [] },
  { num: null, name: "Chef's flavors", required: false, multi: true, used_by: [], choices: [{ name: 'Mint', cents: 0 }] },
];
const ROWS = [
  { key: 'm:Dessert:SORBET', cat: 'Dessert', name: 'SORBET', cents: 0, groups: [] },
  { key: 'm:Dessert:GELATO', cat: 'Dessert', name: 'GELATO', cents: 0, groups: [] },
];
const SORBET = ROWS[0], GELATO = ROWS[1];
// Vinny's picture: an item's own mods, optional, pick several.
const OWN = {
  newGroups: [{ key: 'new:9', name: 'SORBET', required: false, multi: true, own: SORBET.key }],
  mods: { 'new:9': [{ name: 'lemon', cents: 500 }, { name: 'mango', cents: 600 }, { name: 'blood orange', cents: 600 }] },
  attach: { 'new:9': { cats: [], items: ['SORBET'] } },
};

function world({ required = {}, kinds = {}, newGroups = [], mods = {}, attach = {}, cuts = {}, answers = {}, store = null } = {}) {
  const ctx = { pushes: [], redraws: 0, published: 0, alerts: [], stopped: 0, timers: [], answers, store };
  new Function('ctx', `
    let posS={sec:'items',cat:{mod_groups:${JSON.stringify(CATALOG)},items:[]},q:''};
    const activeTab=1, POS=1;
    let posGroupRequired=${JSON.stringify(required)}, posGroupKinds=${JSON.stringify(kinds)};
    let posNewGroups=${JSON.stringify(newGroups)}, posGroupMods=${JSON.stringify(mods)}, posGroupAttach=${JSON.stringify(attach)};
    let posChoiceCuts=${JSON.stringify(cuts)}, posChoiceEdits={}, posChoiceOrder={}, posGroupNames={}, posGroupDetach={}, posDeletedGroups=[];
    let posModNames={}, posNewItems=[], posPrices={}, posRouting={}, posNewClasses=[], posNewMods=[], posModLetters={}, posDeletedMods=[];
    let posItemGroupOrder={}, posItemOrder={}, posDeletedItems=[], posSectionAdds={}, posDiscRates={}, posNewDiscounts=[], posDeletedDiscounts=[];
    let posBtnStore=null, posBtnAt=0, posNewDiscAt={at:0}, posPrunedDeletes=[], posModsOpen={};
    const POS_LIVE_KEY='ct_pos_live';
    const rows=${JSON.stringify(ROWS)};
    function posAllRows(){return rows;}
    function posRedraw(){ctx.redraws++;}
    function posMigrateDeleted(){}
    const posCardCss='', posInput=''; function posBtn(){return '';}
    function posGroupModsHTML(){return '';} function posGroupAttachHTML(){return '';} function posUsedByHTML(){return '';}
    function posOwnModsBoxHTML(){return '';} function posGroupOnItems(){return [];}
    const document={getElementById:(id)=>ctx.boxes&&ctx.boxes[id]!==undefined?{value:ctx.boxes[id]}:null};
    const alert=(t)=>{ctx.alerts.push(t);}, confirm=()=>true, prompt=()=>ctx.answers.name;
    const posAsk=async()=>ctx.answers.required;
    // the real save, on a clock the test winds: any ct_pos_* save arms the publish and is sent 1.2 s later
    const setTimeout=(f)=>{ctx.timers.push(f);return ctx.timers.length;}, clearTimeout=(n)=>{if(n)ctx.timers[n-1]=null;};
    const kvRefused=new Set(), kvPending={}, kvPushTimers={}, posSpSeen={ct_pos_new_items:0,ct_pos_routing:0};
    function posLiveSoon(){ctx.published++;}
    function kvSend(k,p){ctx.sent=ctx.sent||{};ctx.sent[k]=JSON.parse(JSON.stringify(p.v));}
    // 12/30/26: nothing is saved before his settings have been read once (check-pos-settings-loaded tests that). Here they have
    // been, so every load below is a LATER one. The page's own code for it runs too.
    ${line('const posSettings=')} posSettings.ok=true; ${line('const POS_NEEDS_SETTINGS=')}
    ${['posMaySave', 'posSaveMade', 'posSaveOpen', 'posReadAgain', 'posRead', 'posHeard', 'posSettingsCheck'].map(grab).join('')} function posSettingsSay(){}
    ${grab('kvPush').replace('function kvPush(', 'function kvPushReal(')}
    function kvPush(k,v,at){ctx.pushes.push({k,v:JSON.parse(JSON.stringify(v))});kvPushReal(k,v,at);}
    ${line('const KV_FAIL=')}${grab('kvFailed')}
    async function kvGet(k){const got=ctx.store[k];return got==='FAIL'?KV_FAIL:(got===undefined?{v:null,at:0}:{v:got,at:5});}
    ${line('function esc(')}
    ${line('const posEnc=')}${line('const posGroupKey=')}${line('const posGroupLabel=')}${line('const posRowLabel=')}${line('const posCutsFor=')}
    ${line('const posNewItemKey=')}${upTo('const posAddedTo=', ';\n')}${line('const posAttachOf=')}${upTo('const posGroupByName=', ';\n')}
    ${['posKn', 'posWithPct', 'posSaveGroups', 'posNewItemRow', 'posNewItemRows', 'posRowByKey',
    'posGroupKind', 'posKindFlags', 'posGroupKindHTML',
    'posGroupIsRequired', 'posSetGroupRequired', 'posForgetSwitches', 'posGroupRequiredHTML',
    'posResolveGroup', 'posBuildGroups', 'posNewGroup', 'posDuplicateGroup', 'posDeleteNewGroup',
    'posOwnGroupOf', 'posOwnGroupName', 'posAddOwnMod', 'posRemoveGroupMod',
    'posGroupsHTML', 'posItemGroupPanelHTML', 'posPruneOrphans', 'posPendingCount', 'posClearChanges', 'posLoadPrices'].map(grab).join('')}
    // press the button exactly as the page would: its own onclick text, run where the page's functions are
    ctx.run=(code)=>{const event={stopPropagation(){ctx.stopped++;}};eval(code);};
    ctx.wind=()=>{const t=ctx.timers.splice(0);t.forEach((f)=>f&&f());};
    Object.assign(ctx,{posBuildGroups,posGroupsHTML,posItemGroupPanelHTML,posNewGroup,posDuplicateGroup,posDeleteNewGroup,posAddOwnMod,posRemoveGroupMod,
      posPruneOrphans,posPendingCount,posClearChanges,posLoadPrices,posEnc,posGroupIsRequired});
    ctx.open=(item,name)=>{posS.openItemGroup={item,name};};
    ctx.st=()=>({posGroupRequired,posGroupKinds,posNewGroups,posGroupMods,posGroupAttach,posGroupNames,posItemGroupOrder,posBtnStore,posDeletedDiscounts,posPrices});
  `)(ctx);
  return ctx;
}
// the optional / required word on ONE card, by the card's key: what it says, how it looks, and its click
const cardOf = (html, key) => { const i = html.indexOf(`data-gk="${key}"`); if (i < 0) return ''; const j = html.indexOf('data-gk="', i + 9); return html.slice(i, j < 0 ? undefined : j); };
const pill = (card) => {
  const b = card.match(/<button data-required="(yes|no)" onclick="([^"]*)" title="([^"]*)"\s*style="([^"]*)">(required|optional)<\/button>/);
  return b ? { on: b[1] === 'yes', click: b[2], title: b[3], style: b[4], word: b[5] } : { click: '', title: '', style: '', word: '' };
};
const last = (w, k) => (w.pushes.filter((p) => p.k === k).at(-1) || {}).v;
// a group as it is published; {} when it isn't, so a group that is left out reads as a FAIL and never stops the file
const pub = (w, k) => w.posBuildGroups().groups[k] || {};
const KEY = 'ct_pos_group_required';

// ── Vinny's own case: SORBET, on the item's panel ───────────────────────────────────────────────────────────────
{
  const w = world(OWN);
  w.open(SORBET.key, 'SORBET');
  let p = pill(w.posItemGroupPanelHTML(SORBET));
  ok('⛔ on his SORBET panel the word "optional" is a button', p.word === 'optional' && p.on === false && p.click !== '', p);
  ok('it is grey, and says what optional means and what a click does', /var\(--text-muted\)/.test(p.style) && !/ef4444/.test(p.style) && /they can skip it/.test(p.title) && /Click to make it required/.test(p.title), p);
  ok('before the click the register is told SORBET is optional', pub(w, 'new:9').required === false);

  w.run(p.click);
  p = pill(w.posItemGroupPanelHTML(SORBET));
  ok('⛔ one click and it reads "required", in red', p.word === 'required' && p.on === true && /#ef4444/.test(p.style), p);
  ok('…saying the server has to answer it, and that a click makes it optional again', /has to answer it before the item rings in/.test(p.title) && /Click to make it optional/.test(p.title), p);
  let g = pub(w, 'new:9');
  ok('⛔ the register is told so: SORBET publishes required: true', g.required === true, g);
  ok('…and nothing else about it moved: still pick several, the same three choices and prices, still on SORBET',
    g.multi === true && g.qty === false && g.name === 'SORBET' && eq(g.choices, [{ name: 'lemon', cents: 500 }, { name: 'mango', cents: 600 }, { name: 'blood orange', cents: 600 }])
    && eq(w.posBuildGroups().attach['new:9'], { items: ['SORBET'], cats: [] }), g);
  ok('⛔ it is saved under its own key, by the group\'s key', eq(last(w, KEY), { 'new:9': true }) && w.pushes.length === 1, w.pushes);
  ok('⛔ the save arms the publish by itself (nothing to press), and is sent', w.published === 1 && (w.wind(), eq((w.sent || {})[KEY], { 'new:9': true })), w.sent);
  ok('the page redraws once, keeping the scroll', w.redraws === 1);
  ok('⛔ the click never also opens or closes the card it sits on', w.stopped === 1);

  w.run(p.click);
  p = pill(w.posItemGroupPanelHTML(SORBET));
  g = pub(w, 'new:9');
  ok('⛔ a second click puts it back: "optional", published required: false', p.word === 'optional' && g.required === false && eq(last(w, KEY), { 'new:9': false }), [p.word, g.required]);
}

// ── the same switch on the Mod groups page: a catalogue group, and one made here ────────────────────────────────
{
  const w = world({ newGroups: [{ key: 'new:3', name: 'Steak Prep', required: true }], mods: { 'new:3': [{ name: 'butterfly', cents: 0 }] } });
  const at = (k) => pill(cardOf(w.posGroupsHTML(), k));
  ok('a group nobody switched reads as it was made: Soup type optional, Meat Temp required, Steak Prep required',
    at('20').word === 'optional' && at('14').word === 'required' && at('new%3A3').word === 'required', [at('20').word, at('14').word, at('new%3A3').word]);
  ok('…and no catalogue group is published just for being there', eq(Object.keys(w.posBuildGroups().groups), ['new:3']));
  w.run(at('20').click);
  const G = w.posBuildGroups().groups;
  ok('⛔ a catalogue group whose ONLY change is this switch is published', !!G['20'] && G['20'].required === true, G['20']);
  ok('…whole: its name, pick one, and its choices with their prices and kitchen names',
    !!G['20'] && G['20'].name === 'Soup type' && G['20'].multi === false && eq(G['20'].choices, [{ name: 'Chowder', cents: 995 }, { name: 'Bisque', cents: 995, kname: 'BSQ' }]), G['20']);
  ok('…and no other catalogue group goes with it', !('14' in G) && !('250' in G), Object.keys(G));
  ok('only the card he clicked changed', at('20').word === 'required' && at('14').word === 'required' && at('new%3A3').word === 'required');
  w.run(at('14').click);
  w.run(at('new%3A3').click);
  ok('⛔ it works the other way too: a required group can be made optional, one of the catalogue\'s and one made here',
    pub(w, '14').required === false && pub(w, 'new:3').required === false && at('14').word === 'optional' && at('new%3A3').word === 'optional', [pub(w, '14'), pub(w, 'new:3')]);
  ok('the first group\'s switch is still there after the others', eq(last(w, KEY), { 20: true, 14: false, 'new:3': false }), last(w, KEY));
}
{
  const w = world();
  const at = () => pill(cardOf(w.posGroupsHTML(), w.posEnc("n:Chef's flavors")));
  w.run(at().click);
  ok('⛔ a group with no number and an apostrophe in its name switches like the rest', pub(w, "n:Chef's flavors").required === true && at().word === 'required', last(w, KEY));
}
{
  const w = world({ required: { 20: true }, kinds: { 20: 'multi' } });
  const g = pub(w, '20');
  ok('required and pick several are two settings: a group can be both', g.required === true && g.multi === true, g);
}

// ── what must never happen ──────────────────────────────────────────────────────────────────────────────────────
{
  const w = world({ required: { 250: true } }), card = cardOf(w.posGroupsHTML(), '250');
  ok('⛔ All Food Mods opens its own screen and the register ignores this on it, so there it is a word, not a button',
    !/data-required/.test(card) && !/posSetGroupRequired/.test(card) && /<span title="This one opens its own screen[^"]*"[^>]*>(optional|required)<\/span>/.test(card));
}
{
  const empty = { newGroups: [{ key: 'new:4', name: 'Sauce', required: true }], attach: { 'new:4': { cats: [], items: ['SORBET'] } } };
  ok('⛔ a required group with no choices is published optional: the register would show only Cancel, and the item could not be rung',
    pub(world(empty), 'new:4').required === false);
  ok('…and required again as soon as it has one', pub(world({ ...empty, mods: { 'new:4': [{ name: 'red', cents: 0 }] } }), 'new:4').required === true);
  ok('⛔ …the same when every choice was taken out of a catalogue group', pub(world({ required: { 20: true }, cuts: { 20: ['Chowder', 'Bisque'] } }), '20').required === false);
}
{
  const w = world({ required: { 20: 'yes', 14: null } });
  ok('⛔ a stored value that is not true or false is ignored: the group reads as it was made', w.posGroupIsRequired('20', CATALOG[0]) === false && w.posGroupIsRequired('14', CATALOG[1]) === true
    && pub(w, '20').required === false);
}

// ── a new group never picks up a deleted one's switch (its key is handed out again) ─────────────────────────────
{
  const w = world({ newGroups: [{ key: 'new:4', name: 'Stays', required: false }, { key: 'new:5', name: 'Old', required: false }], mods: { 'new:5': [{ name: 'a', cents: 0 }] }, required: { 'new:5': true, 20: true }, answers: { name: 'Fresh', required: false } });
  w.posDeleteNewGroup('new%3A5');
  ok('⛔ deleting a group takes its switch with it, and leaves the others\'', eq(last(w, KEY), { 20: true }), last(w, KEY));
  await w.posNewGroup();
  const fresh = w.st().posNewGroups.at(-1);
  ok('the new group really does get the old key', fresh.name === 'Fresh' && fresh.key === 'new:5', w.st().posNewGroups);
  ok('⛔ …and is optional, as he answered', w.posGroupIsRequired('new:5', fresh) === false);
}
{
  // the old switch was put back by a device that had not heard of the delete
  const w = world({ required: { 'new:1': true }, answers: { name: 'Fresh', required: false } });
  await w.posNewGroup();
  ok('⛔ a leftover switch under that key is dropped when the group is made: "No" means optional', w.posGroupIsRequired('new:1', w.st().posNewGroups[0]) === false && eq(last(w, KEY), {}), last(w, KEY));
}
{
  const w = world({ required: { 'new:1': false }, answers: { name: 'Fresh', required: true } });
  await w.posNewGroup();
  ok('⛔ …and "Yes" means required', w.posGroupIsRequired('new:1', w.st().posNewGroups[0]) === true);
}
{
  const w = world({ required: { 'new:1': true } });
  w.boxes = { ['om-n-' + w.posEnc(GELATO.key)]: 'vanilla', ['om-p-' + w.posEnc(GELATO.key)]: '' };
  w.posAddOwnMod(w.posEnc(GELATO.key));
  const g = w.st().posNewGroups[0] || {};
  ok('⛔ an item\'s own mods start optional, whatever was left under that key', g.key === 'new:1' && g.own === GELATO.key && w.posGroupIsRequired('new:1', g) === false, w.st().posGroupRequired);
}
{
  const w = world({ ...OWN, mods: { 'new:9': [{ name: 'lemon', cents: 500 }] }, required: { 'new:9': true, 14: false } });
  w.posRemoveGroupMod('new%3A9', 'lemon');
  ok('⛔ taking the last mod off an item removes its group and the switch with it', w.st().posNewGroups.length === 0 && eq(last(w, KEY), { 14: false }), last(w, KEY));
}
{
  const w = world({ ...OWN, required: { 'new:9': true, 14: false } });
  w.posRemoveGroupMod('new%3A9', 'lemon');
  ok('…but taking one of three off keeps it required', w.posGroupIsRequired('new:9', w.st().posNewGroups[0]) === true && last(w, KEY) === undefined);
}

// ── a copy starts as the original reads on screen ───────────────────────────────────────────────────────────────
{
  const w = world({ required: { 20: true, 14: false, 'new:1': false }, answers: { name: 'Copy' } });
  w.posDuplicateGroup('20');
  w.posDuplicateGroup('14');
  const [a, b] = w.st().posNewGroups;
  ok('⛔ a copy of a group he made required is required, and a copy of one he made optional is optional',
    w.posGroupIsRequired(a.key, a) === true && w.posGroupIsRequired(b.key, b) === false, [a, b]);
  ok('the originals keep their own setting', w.posGroupIsRequired('20', CATALOG[0]) === true && w.posGroupIsRequired('14', CATALOG[1]) === false);
}

// ── loading: each store lands in its own place, and a failed read keeps what is held ────────────────────────────
{
  const w = world({ store: { [KEY]: { 20: true }, ct_pos_group_kinds: { 20: 'multi' }, ct_pos_buttons: { v: 1 }, ct_pos_deleted_discounts: ['x'], ct_pos_prices: { p: 1 } } });
  await w.posLoadPrices();
  const s = w.st();
  ok('⛔ it loads what another device saved', eq(s.posGroupRequired, { 20: true }), s.posGroupRequired);
  ok('⛔ …and its neighbours still land where they belong (pick one / several, the buttons, the deleted discounts)',
    eq(s.posGroupKinds, { 20: 'multi' }) && eq(s.posBtnStore, { v: 1 }) && eq(s.posDeletedDiscounts, ['x']) && eq(s.posPrices, { p: 1 }), [s.posGroupKinds, s.posBtnStore, s.posDeletedDiscounts]);
  ok('…and the page redraws, because it changed', w.redraws >= 1);
}
{
  const w = world({ required: { 14: false }, store: { [KEY]: { 14: false } } });
  await w.posLoadPrices();
  ok('a load that changes nothing does not redraw', w.redraws === 0);
}
{
  const w = world({ required: { 14: false } , store: { [KEY]: { 14: false, 20: true } } });
  await w.posLoadPrices();
  ok('⛔ this switch alone having changed elsewhere is enough to redraw', w.redraws >= 1 && eq(w.st().posGroupRequired, { 14: false, 20: true }));
}
{
  const w = world({ required: { 20: true }, store: { [KEY]: 'FAIL' } });
  await w.posLoadPrices();
  ok('⛔ a failed read keeps the switches it holds: SORBET must not go optional because the wifi dropped', eq(w.st().posGroupRequired, { 20: true }) && last(w, KEY) === undefined, w.st().posGroupRequired);
}
{
  const w = world({ required: { 20: true }, store: {} });
  await w.posLoadPrices();
  ok('a store that was really cleared reads as cleared', eq(w.st().posGroupRequired, {}));
}

// ── housekeeping ────────────────────────────────────────────────────────────────────────────────────────────────
{
  const w = world({ ...OWN, required: { 20: false, 14: false, 'new:9': false } });
  w.posPruneOrphans();
  ok('⛔ a switch that only repeats the catalogue is dropped and saved; a real one, and one on a group made here, stay',
    eq(last(w, KEY), { 14: false, 'new:9': false }), last(w, KEY));
}
{
  const w = world({ required: { 20: true, 14: false } });
  ok('the switches count as changes', w.posPendingCount() === 2, w.posPendingCount());
  w.posClearChanges();
  ok('…and putting everything back clears them, saved', eq(w.st().posGroupRequired, {}) && eq(last(w, KEY), {}), last(w, KEY));
}
{
  const list = src.slice(src.indexOf('const POS_SYNC_KEYS=['), src.indexOf('];', src.indexOf('const POS_SYNC_KEYS=[')));
  ok('the "registers are behind" card watches it like the other stores', list.includes(`['${KEY}',`));
}

ok('every function this runs is still in the page', missing.length === 0, missing);
console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
