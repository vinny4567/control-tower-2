// The page reloads itself when a new version is out. It never does it on top of typing (1/1/2027).
//   1. ⛔ an hours box saves what is in it: a reload between two keys kept half a number. So it waits for 5 quiet minutes after
//      the last thing typed;
//   2. ⛔ it still gets there: a version that has waited 30 minutes needs only 15 quiet seconds, and a page nobody types on reloads
//      at its next look, within 90 seconds, as it always did;
//   3. ⛔ an email that has been started, and a form that opens in the page (a catering order, a party, the tip-out), are kept only
//      by their own Send or Save: a reload lost them. They hold it for as long as they are open, 12 hours at most;
//   4. a tip box that is open holds it, as it always did, and "get the latest version" never waits.
// RUNS the page's own block on a made-up clock. Nothing is fetched.
//     node tools/check-self-reload.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 300))); };
const at = src.indexOf('(function(){\n  let baseTag=null'), end = src.indexOf('\n})();', at), block = at > 0 && end > at ? src.slice(at, end + 6) : '';
const force = (src.match(/^function forceUpdate\(\)\{.*\}$/m) || [''])[0];
ok('(the block that reloads the page, and the button\'s own function, are where this check expects them)', /location\.reload\(\)/.test(block) && !!force);

// One open page on a made-up clock. `go(seconds)` lets time pass, with the page's own timer running in it.
async function page(broken) {
  const on = {}, listen = (who) => ({ addEventListener: (e, f) => (on[who + e] = on[who + e] || []).push(f) });
  const w = { now: 1_000_000_000_000, tag: 'v1', down: false, reloads: 0, at: null, tip: null, looks: [] };
  const body = { tagName: 'BODY', isConnected: true, hasAttribute: () => false }; w.active = body; w.mail = { draft: '', draftNew: null };
  const document = { ...listen('d:'), visibilityState: 'visible', getElementById: (id) => (id === 'tip-pop' ? w.tip : null), get activeElement() { return w.active; } };
  const window = listen('w:'), location = { pathname: '/', reload: () => { w.reloads++; w.at ??= w.now; } };
  const fetch = async () => { if (w.down) throw new Error('offline'); const t = w.tag; return { headers: { get: (h) => (h === 'etag' ? t : null) } }; };
  const settle = async () => { for (let i = 0; i < 12; i++) await null; };
  const names = ['document', 'window', 'fetch', 'location', 'Date', 'setInterval', 'setTimeout'], parts = [document, window, fetch, location, { now: () => w.now }, (f, ms) => w.looks.push({ f, ms, next: w.now + ms }), (f) => { f(); }];
  new Function(...names, ...(broken ? [] : ['mailx']), block)(...parts, w.mail);   // broken: a page that stopped while it was loading has no mailx
  await settle();
  const run = async (f) => { try { await f({ target: {} }); } catch { w.threw = true; } await settle(); };
  const fire = async (k) => { for (const f of on[k] || []) await run(f); };
  w.go = async (sec) => { const until = w.now + sec * 1000; for (;;) { const l = w.looks.filter((x) => x.next <= until).sort((a, b) => a.next - b.next)[0]; if (!l) break; w.now = l.next; l.next += l.ms; await run(l.f); } w.now = until; };
  w.type = () => fire('d:input'); w.back = () => fire('d:visibilitychange'); w.focus = () => fire('w:focus');
  // a form that opens in the page: tapping into it gives it the focus; the tap that leaves it lands on the page first
  w.form = (mail) => ({ tagName: 'IFRAME', isConnected: true, hasAttribute: (n) => !!mail && n === 'srcdoc' });
  w.into = (f) => { w.active = f; }; w.tapPage = async () => { await fire('d:pointerdown'); w.active = body; }; w.tabOut = async () => { const f = w.active; await fire('w:blur'); w.active = body; return f; };
  return w;
}
const MIN = 60;

console.log('\n1. nobody is typing: as it always was');
{ const w = await page(); await w.go(60 * MIN); ok('no new version: an hour goes by and it never reloads', w.reloads === 0, w.reloads);
  w.tag = 'v2'; await w.go(90); ok('a new version: it reloads at its next look, within 90 seconds', w.reloads === 1, w.reloads); }
{ const w = await page(); w.tag = 'v2'; await w.focus(); ok('coming back to the window looks at once', w.reloads > 0, w.reloads); }
{ const w = await page(); w.tag = 'v2'; await w.back(); ok('so does coming back to the tab', w.reloads > 0, w.reloads); }
{ const w = await page(); w.down = true; w.tag = 'v2'; await w.go(10 * MIN); ok('offline, it stays as it is', w.reloads === 0, w.reloads); w.down = false; await w.go(90); ok('and it catches up once it is back', w.reloads === 1, w.reloads); }

console.log('\n2. ⛔ never on top of typing');
{ const w = await page(); w.tag = 'v2'; await w.go(80); await w.type(); await w.go(20); ok('a key 10 seconds before the look: it waits', w.reloads === 0, w.reloads);
  await w.focus(); await w.back(); ok('going to another window and back does not get around it', w.reloads === 0, w.reloads);
  await w.go(4 * MIN - 20); ok('four quiet minutes: it waits', w.reloads === 0, w.reloads);
  const typedAt = w.now - 4 * MIN * 1000; await w.go(3 * MIN); ok('after five it reloads at its next look', w.reloads > 0 && w.at - typedAt >= 5 * MIN * 1000 && w.at - typedAt <= 5 * MIN * 1000 + 90_000, (w.at - typedAt) / 1000); }
{ const w = await page(); await w.type(); await w.go(30); w.tag = 'v2'; await w.go(90); ok('typed before the new version was out: the same', w.reloads === 0, w.reloads); }
{ const w = await page(); w.tag = 'v2'; await w.type(); for (let i = 0; i < 7; i++) { await w.go(4 * MIN); await w.type(); } ok('every key starts the five minutes again: still there after 28 minutes of typing', w.reloads === 0, w.reloads); }

console.log('\n3. ⛔ and a busy iPad still gets the new version');
{ const w = await page(); w.tag = 'v2'; await w.type(); let n = 0; while (!w.reloads && n < 90) { await w.go(MIN); if (!w.reloads) await w.type(); n++; }
  ok('something typed every minute, all night: it reloads once the version has waited 30 minutes, in a pause of 15 seconds or more', w.reloads > 0 && n >= 30 && n <= 34, n); }
{ const w = await page(); w.tag = 'v2'; await w.type(); let n = 0; while (!w.reloads && n < 400) { await w.go(10); if (!w.reloads) await w.type(); n++; }
  ok('a key every 10 seconds for over an hour: never in the middle of it', w.reloads === 0, n); await w.go(2 * MIN); ok('and soon after the last one it reloads', w.reloads > 0, w.reloads); }

console.log('\n4. ⛔ never over work that only Send or Save keeps');
const HOUR = 60 * MIN;
{ const w = await page(), f = w.form(); w.into(f); w.tag = 'v2'; await w.go(3 * HOUR); ok('a catering order on the form, and the phone rings: three hours later it is still there', w.reloads === 0, w.reloads);
  await w.tapPage(); await w.go(3 * HOUR); ok('a tap next to it (the form on one side, the day on the other) does not let go of it', w.reloads === 0, w.reloads);
  f.isConnected = false; await w.go(90); ok('the form closed: it reloads at its next look', w.reloads === 1, w.reloads); }
{ const w = await page(), f = w.form(), g = w.form(); w.into(f); await w.tabOut(); w.into(g); await w.tapPage(); w.tag = 'v2'; g.isConnected = false; await w.go(HOUR);
  ok('two forms open, one of them closed: the other still holds it', w.reloads === 0, w.reloads); f.isConnected = false; await w.go(90); ok('both closed: it reloads', w.reloads === 1, w.reloads); }
{ const w = await page(); w.into(w.form(true)); w.tag = 'v2'; await w.go(90); ok('an email that is only being read does not hold it', w.reloads === 1, w.reloads); }
{ const w = await page(); w.mail.draft = 'See you at six'; await w.type(); w.tag = 'v2'; await w.go(3 * HOUR); ok('a reply that was started and left: still there three hours later', w.reloads === 0, w.reloads);
  w.mail.draft = ''; await w.go(90); ok('sent: it reloads at its next look', w.reloads === 1, w.reloads); }
for (const [what, n] of [['its words', { to: '', subject: '', body: 'Hello' }], ['its subject', { to: '', subject: 'Saturday', body: '' }], ['who it goes to', { to: 'a@b.test', subject: '', body: '' }]]) {
  const w = await page(); w.mail.draftNew = n; w.tag = 'v2'; await w.go(3 * HOUR); ok('a new email with only ' + what + ' typed: the same', w.reloads === 0, w.reloads); }
{ const w = await page(); w.mail.draftNew = { to: '', subject: '', body: '' }; w.mail.draft = '  '; w.tag = 'v2'; await w.go(90); ok('an empty one does not hold it', w.reloads === 1, w.reloads); }
{ const w = await page(); w.into(w.form()); w.mail.draft = 'Hi'; w.tag = 'v2'; await w.go(11.9 * HOUR); const before = w.reloads; await w.go(0.2 * HOUR); ok('12 hours is the most it waits, so nothing stays on an old version for days', before === 0 && w.reloads > 0, [before, w.reloads]); }
{ const w = await page(true); w.tag = 'v2'; await w.go(90); ok('a page that broke while it was loading still picks up the fix', w.reloads === 1, [w.reloads, w.threw]); }

console.log('\n5. a tip box, and the button');
{ const w = await page(); w.tip = { style: { display: 'block' } }; w.tag = 'v2'; await w.go(2 * 60 * MIN); ok('a tip box left open holds it, however long', w.reloads === 0, w.reloads);
  w.tip.style.display = 'none'; await w.go(90); ok('closed, it reloads at the next look', w.reloads === 1, w.reloads); }
{ let to = ''; new Function('location', 'Date', 'document', force + '\nforceUpdate();')({ pathname: '/x/', replace: (u) => { to = u; }, reload: () => { to = 'reload'; } }, { now: () => 5 }, { activeElement: { tagName: 'INPUT' } }); ok('"get the latest version" goes at once: it never asks whether anybody is typing', to === '/x/?v=5', to); }

console.log(bad ? `\n${bad} FAILED` : '\nall self-reload checks passed');
process.exit(bad ? 1 : 0);
