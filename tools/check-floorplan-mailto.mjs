// 📧 FLOOR PLAN → TO FROM THE INBOX (Vinny 12/06: "can the floor plan auto populate someones email thats in the inbox").
//
//     node tools/check-floorplan-mailto.mjs
//
// RUN, not read: the real functions are lifted out of index.html. Every name and address below is
// MADE UP (example.com / example.org) — the repo is public; real ones are only ever read at runtime.
import { readFileSync } from 'node:fs';
const SRC = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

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
const grabLine = (src, decl) => { const i = src.indexOf(decl); if (i < 0) throw new Error('missing ' + decl); return src.slice(i, src.indexOf('\n', i) + 1); };
const FNS = ['wmAddrOf', 'wmNameOf', 'wedInboxPeople', 'wedPersonByName', 'wmSugFilter'];
const build = (src) => new Function(`${grabLine(src, 'const MAIL_BLOCKED_SENDERS=')}${grabLine(src, 'const WM_SKIP=')}${FNS.map((f) => grab(src, f)).join('')}return {${FNS.join(',')}};`)();

let bad = 0;
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '  → ' + JSON.stringify(got))); };

const ACCTS = [{ id: 'cat', label: 'Catering', email: 'ourcatering@example.org' }, { id: 'rest', label: 'Restaurant', email: 'ourrestaurant@example.org' }];
const LISTS = {
  cat: [
    { from: 'Pat Rivera <PAT.Rivera@example.com>', fromAddr: 'pat.rivera@example.com', date: '2026-12-01T10:00:00Z' },
    { from: 'Venue Desk <events@venue.example.com>', fromAddr: 'events@venue.example.com', date: '2026-12-03T10:00:00Z' },
    { from: '"Our Catering" <ourcatering@example.org>', fromAddr: 'ourcatering@example.org', date: '2026-12-05T10:00:00Z' },
    { from: 'Shop <no-reply@shop.example.com>', fromAddr: 'no-reply@shop.example.com', date: '2026-12-05T11:00:00Z' },
    { from: 'Pinterest <hi@pins.example.com>', fromAddr: 'hi@pins.example.com', date: '2026-12-05T12:00:00Z' },
    { from: 'Sam Okafor <Sam@Example.com>', date: '2026-11-20T10:00:00Z' },
    { from: 'Dana Event <dana@example.com>', fromAddr: 'dana@example.com', date: '2026-09-01T10:00:00Z' },
  ],
  rest: [
    { from: 'Pat Rivera <pat.rivera@example.com>', fromAddr: 'pat.rivera@example.com', date: '2026-12-04T10:00:00Z' },
    { from: 'Lee Rivera <lee.r@example.com>', fromAddr: 'lee.r@example.com', date: '2026-11-01T10:00:00Z' },
    { from: 'junk', fromAddr: '', date: '2026-12-06T10:00:00Z' },
  ],
};
const EXTRA = [{ from: 'Jo Marsh <jo.marsh@example.com>', fromAddr: 'jo.marsh@example.com', date: '2026-10-01T10:00:00Z', acctId: 'cat' }];

const checks = (B) => {
  const r = [], t = (n, c, g) => r.push([n, c, g]);
  const P = B.wedInboxPeople(ACCTS, LISTS, EXTRA);
  const em = P.map((p) => p.email);
  t('people come from the cached inbox lists + this event\'s email search, newest first', JSON.stringify(em) === JSON.stringify(['pat.rivera@example.com', 'events@venue.example.com', 'sam@example.com', 'lee.r@example.com', 'jo.marsh@example.com', 'dana@example.com']), em);
  t('⛔ our own inboxes, no-reply robots, blocked senders and junk are never suggested', !em.some((e) => /ourcatering|ourrestaurant|no-reply|pins\./.test(e)) && em.every((e) => e.includes('@')));
  const pat = P.find((p) => p.email === 'pat.rivera@example.com');
  t('⛔ one row per address (lower-cased), carrying the inbox they LAST wrote to (Restaurant, Dec 4 — not Catering, Dec 1)', P.filter((p) => p.email === 'pat.rivera@example.com').length === 1 && pat.acctId === 'rest' && pat.acctLabel === 'Restaurant', pat);
  t('the name is the display name; an address with only <…> in from still parses, lower-cased', pat.name === 'Pat Rivera' && P.find((p) => p.email === 'sam@example.com')?.name === 'Sam Okafor');
  t('nothing cached → nobody (and no crash)', B.wedInboxPeople(ACCTS, {}, []).length === 0 && B.wedInboxPeople([], null, null).length === 0);
  t('by name: the ONE sender whose surname is in the event name', B.wedPersonByName(P, 'Okafor Wedding')?.email === 'sam@example.com' && B.wedPersonByName(P, 'Marsh 50th Anniversary')?.email === 'jo.marsh@example.com');
  t('⛔ two senders share the surname (Pat + Lee Rivera) → no guess', B.wedPersonByName(P, 'Rivera Wedding') === null);
  t('⛔ a stop word or a first name alone never matches ("Pat Party", "The Wedding"; Dana EVENT is not the Okafor event)', B.wedPersonByName(P, 'Okafor Event')?.email === 'sam@example.com' && B.wedPersonByName(P, 'Pat Party') === null && B.wedPersonByName(P, 'The Wedding') === null && B.wedPersonByName(P, '') === null);
  t('typing filters by name OR address, any case ("RIV" → both Riveras; "venue" → the venue desk); empty → everyone', JSON.stringify(B.wmSugFilter(P, 'RIV').map((p) => p.email)) === '["pat.rivera@example.com","lee.r@example.com"]'
    && B.wmSugFilter(P, 'venue')[0]?.email === 'events@venue.example.com' && B.wmSugFilter(P, 'SAM@')[0]?.email === 'sam@example.com' && B.wmSugFilter(P, 'SAM@').length === 1 && B.wmSugFilter(P, '').length === P.length);
  return r;
};
const res = checks(build(SRC));
for (const [n, c, g] of res) ok(n, c, g);

// ── MUTANTS ──
const MUT = [
  ['own inboxes suggested', "own.has(email)||WM_SKIP", "WM_SKIP"],
  ['robots suggested', "||WM_SKIP.test(email)||", "||"],
  ['oldest message wins the inbox', "if(!best[email]||t>best[email].t)", "if(!best[email]||t<best[email].t)"],
  ['oldest first', "sort((x,y)=>y.t-x.t)", "sort((x,y)=>x.t-y.t)"],
  ['a guess between two Smiths', "return hit.length===1?hit[0]:null;", "return hit[0]||null;"],
  ['stop words match', "filter(w=>w.length>2&&!stop.test(w)));", "filter(w=>w.length>2));"],
  ['name-only filter', "p.email.includes(q)||String(p.name||'').toLowerCase().includes(q)", "String(p.name||'').toLowerCase().includes(q)"],
  ['case-sensitive address', "return a.toLowerCase();}", "return a;}"],
  ['event search ignored', "(extra||[]).forEach(m=>add(m,(accts||[]).find(a=>a.id===m.acctId)));", ""],
];
let killed = 0;
for (const [name, a, b] of MUT) {
  if (!SRC.includes(a)) { bad++; console.log('  FAIL  mutant anchor missing: ' + name); continue; }
  let red; try { red = checks(build(SRC.replace(a, b))).some(([, c]) => !c); } catch (e) { red = 'crash'; }
  if (red === true) killed++; else bad++;
  console.log((red === true ? '  ok  ' : '  FAIL') + '  mutant killed: ' + name + (red === 'crash' ? ' (crashed — not counted)' : ''));
}
console.log(`  ${killed}/${MUT.length} mutants killed`);

// ── WIRED IN ──
const EP = SRC.slice(SRC.indexOf('function wedEmailPlan('), SRC.indexOf('function wedMailerClose('));   // (grab overruns on its template)
ok('⛔ (' + EP.length + ' chars) reads only what is cached — no new mail fetch on the way in (people from mailx.lists / the snapshot / this event\'s search)', /mailx\.lists&&mailx\.lists\[a\.id\+'\|inbox'\]\)\|\|\(mailSnapGet&&mailSnapGet\(a\.id\+'\|inbox'\)\)/.test(grab(SRC, 'wedPeopleNow')) && !/mailFetch|fetch\(/.test(grab(SRC, 'wedPeopleNow') + EP));
ok('pre-fill: the linked address first, else the one inbox sender named in the event; FROM follows that person unless this event\'s own search already said', /const known=to\?people\.find\(p=>p\.email===to\.trim\(\)\.toLowerCase\(\)\):wedPersonByName\(people,name\);/.test(EP) && /if\(!mailRows\)\{from=accts\.find\(a=>a\.id===known\.acctId\)\|\|from;/.test(EP));
ok('⛔ the To box is not an email-type field (Safari offers his Contacts there) and has autofill off', /<input id="wm-to" type="text" inputmode="email"[^>]*autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"/.test(EP));
ok('suggestions: rows light up on hover AND ↑/↓, pick on mousedown (blur can\'t close the list first)', /#wed-mailer \.wm-sug-row:hover,#wed-mailer \.wm-sug-row\.on\{background:var\(--accent\);color:#111\}/.test(SRC) && /onmouseenter="wmSugHi\(\$\{i\}\)" onmousedown="event\.preventDefault\(\);wmSugPick\(\$\{i\}\)"/.test(SRC));
const PK = grab(SRC, 'wmSugPick');
ok('⛔ picking fills To AND sets From to that person\'s inbox — and never sends', /to\.value=p\.email/.test(PK) && /from\.value=p\.acctId/.test(PK) && !/wedMailerSend|mailSend/.test(PK + grab(SRC, 'wmSugKey') + grab(SRC, 'wmSugOpen')));
ok('no cached list → it says so (open the Email tab once)', /No inbox list on this device yet — open the Email tab once/.test(SRC));
ok('⛔ no real address in the repo\'s check data (example.com / example.org only)', !/@(?![a-z0-9.-]*example\.(com|org)\b)[a-z0-9-]+\.[a-z]/i.test(readFileSync(new URL(import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/[^\n]*\/i\.test/g, '')));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
