// Dashboard → Upcoming Orders: a box next to each delivery to type a name (Vinny 12/21: "give me a type box here next to
// each delivery that lets me type a name"), saved onto the order as deliveryDriver.
// RUNS the real rqItems / readyCardHTML / rqName… functions and the real dashboard branch of renderViewport out of
// index.html against made-up orders and a fake server.
//     node tools/check-rq-driver.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
// 12/23 backend sweep F1: the PAID chip carries the order id in data-id, read back by the click — never inside the onclick
const TOG = (id) => 'data-id="' + id + '" onclick="rqTogglePaid(this.getAttribute(\'data-id\'))"';
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return ''; };
const a = src.indexOf('function rqItems(){'), b = src.indexOf('function agendaCardHTML(){');
const fa = src.indexOf("let rqFilter='all';"), fb = src.indexOf('\n', src.indexOf('function rqSetFilter(f){'));
const realEsc = brace('function esc(s){');
// 12/23 (board wt-watchtower-xss A): esc() takes String() first, so a number where a name goes can't throw — same clauses
ok('the page’s own esc() is the one used here', /^function esc\(s\)\{return String\(s\|\|''\)\.replace/.test(realEsc));

// ── a fake page ─────────────────────────────────────────────────────────────
const T = '2026-12-21';
const ORDERS = () => [
  { id: '101', name: 'Del Dana', eventDateRaw: '2026-12-24', serviceType: 'Delivery', isDelivery: true, total: '$20', updatedAt: '2026-12-20T10:00:00.000Z' },
  { id: '102', name: 'Round Ray', eventDateRaw: '2026-12-24', serviceType: 'Round Trip', isRoundTrip: true, deliveryDriver: 'Sam "Quick" <b>', updatedAt: '2026-12-20T10:00:00.000Z' },
  { id: '103', name: 'Pick Up Pat', eventDateRaw: '2026-12-24', serviceType: 'Pickup', deliveryDriver: 'Nobody', total: '$10' },
  { id: 'party-1', type: 'party-booking', eventDate: '2026-12-24', customer: { firstName: 'Party', lastName: 'Pam' }, serviceType: 'Delivery' },
  { id: '104', name: 'Past Paula', eventDateRaw: '2026-12-01', serviceType: 'Delivery', isDelivery: true },
];
const ag = { orders: ORDERS() };
const calls = [];                 // every fetch the page made
let reply = null;                 // how the fake server answers the next fetch
const fetchStub = (url, init) => { calls.push({ url, init }); const r = reply; return r ? r(url, init) : Promise.reject(new Error('no server')); };
const answer = (o) => () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(o) });
let timers = [];
const setTimeoutStub = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
const runTimers = () => { const t = timers; timers = []; t.forEach((x) => x.fn()); };
let boxes = [];                   // the inputs "on screen" (for rqNamePaint)
const doc = { activeElement: null, getElementById: () => null, querySelectorAll: (sel) => (sel === '#rq-card .rq-name' ? boxes : []) };
let redraws = 0;
const W = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport',
  "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';" +
  "function ordersReadHeaders(){return {'x-sync-token':'made-up-key'}}\n" + realEsc + '\n' +
  src.slice(fa, fb) + '\n' + src.slice(a, b) +
  '\nreturn {rqItems,readyCardHTML,rqNameSave,rqNameLeave,rqNameKey,rqNameInput,rqNameFlush,rqNameClean,' +
  'get draft(){return rqNameDraft},get state(){return rqNameState},get mine(){return rqNameMine},' +
  'get redrawHeld(){return rqNameRedraw},set redrawHeld(v){rqNameRedraw=v},set tab(v){activeTab=v}};')(
  ag, doc, fetchStub, setTimeoutStub, () => T, (d) => d, () => { redraws++; });
const flush = () => new Promise((r) => setImmediate(r));
const box = (id, value) => ({ dataset: { id }, value, className: 'rq-name', title: '', isConnected: true,
  classList: { contains: (c) => c === 'rq-name' }, blur() { if (doc.activeElement === this) doc.activeElement = null; W.rqNameLeave(this); } });
const boxesIn = (h) => [...h.matchAll(/<input class="rq-name[^"]*" data-id="([^"]*)" value="([^"]*)"/g)].map((m) => ({ id: m[1], value: m[2] }));
const type = (el, text) => { doc.activeElement = el; el.value = text; W.rqNameInput(el); };
const leave = async (el) => { el.blur(); await flush(); await flush(); };
const bodyOf = (c) => JSON.parse(c.init.body);

// 1. where the boxes are
let h = W.readyCardHTML();
let bx = boxesIn(h);
ok('a box on each upcoming DELIVERY (Delivery and Round Trip) and nowhere else — not the pickup, not the party',
  bx.map((x) => x.id).join(',') === '101,102', bx);
ok('it sits between the name and the chips', /<\/span>\s*<input class="rq-name"[^>]*data-id="101"[\s\S]*?>\s*<span class="rq-chips">/.test(h));
ok('it shows the name already on the order, escaped (quotes and brackets cannot break out of the box)',
  bx[1].value === 'Sam &quot;Quick&quot; &lt;b&gt;' && !/value="Sam "Quick"/.test(h), bx[1]);
ok('an order with no name yet → an empty box with "Driver" in grey', bx[0].value === '' && /data-id="101" value="" placeholder="Driver"/.test(h));
ok('a pickup’s stray deliveryDriver never shows', !/Nobody/.test(h));

// 2. typing, then leaving the box → ONE write, of that one field
let el = box('101', '');
type(el, '  Mike   O\u0007Neil ');
ok('nothing is sent while typing', calls.length === 0);
ok('a redraw while typing keeps what was typed', boxesIn(W.readyCardHTML())[0].value === '  Mike   O\u0007Neil ');
reply = answer({ success: true, order: { id: '101', deliveryDriver: 'Mike O Neil', updatedAt: '2026-12-21T18:00:00.000Z' } });
await leave(el);
ok('leaving the box sends one save', calls.length === 1, calls.length);
const c0 = calls[0], b0 = c0 && bodyOf(c0);
ok('…a POST to the orders API with the Watch Tower’s own headers',
  c0 && c0.url === 'https://order.example.test/api/orders' && c0.init.method === 'POST'
  && c0.init.headers['Content-Type'] === 'application/json' && c0.init.headers['x-sync-token'] === 'made-up-key', c0 && c0.init.headers);
ok('⛔ …carrying ONLY the order id and the name — nothing else on the order can move', b0 && Object.keys(b0).sort().join(',') === '_id,deliveryDriver' && b0._id === '101', b0);
ok('…the name cleaned: spaces trimmed and collapsed, control characters gone', b0 && b0.deliveryDriver === 'Mike O Neil', b0);
ok('the order on screen now carries the name, and the box is green for a moment',
  ag.orders[0].deliveryDriver === 'Mike O Neil' && W.state['101'] === 'ok' && !('101' in W.draft), [ag.orders[0].deliveryDriver, W.state['101']]);
ok('…the new updatedAt is kept too', ag.orders[0].updatedAt === '2026-12-21T18:00:00.000Z');
runTimers();
ok('…then the green goes', !W.state['101']);
ok('the redrawn box shows the saved name', boxesIn(W.readyCardHTML())[0].value === 'Mike O Neil');

// 3. no change → no write
calls.length = 0;
el = box('101', 'Mike O Neil'); type(el, 'Mike O Neil  '); await leave(el);
ok('leaving with the same name (give or take spaces) writes nothing', calls.length === 0, calls.length);
el = box('102', ''); doc.activeElement = el; await leave(el);
ok('clicking in and out without typing writes nothing', calls.length === 0, calls.length);

// 4. a 40-character cap, and clearing a name
calls.length = 0;
reply = answer({ success: true, order: { id: '101', updatedAt: '2026-12-21T18:01:00.000Z' } });
el = box('101', ''); type(el, 'x'.repeat(60)); await leave(el);
ok('a long paste is cut to 40 characters', calls.length === 1 && bodyOf(calls[0]).deliveryDriver.length === 40, calls.length && bodyOf(calls[0]).deliveryDriver.length);
reply = answer({ success: true, order: { id: '101', updatedAt: '2026-12-21T18:02:00.000Z' } });
el = box('101', ''); type(el, '   '); await leave(el);
ok('emptying the box clears the name on the order', calls.length === 2 && bodyOf(calls[1]).deliveryDriver === '' && ag.orders[0].deliveryDriver === '', calls.length && bodyOf(calls[calls.length - 1]));
runTimers();

// 5. the save fails → keep what they typed, say so, and only try again when they do
calls.length = 0;
reply = () => Promise.resolve({ ok: false, status: 401, json: () => Promise.resolve({ success: false }) });
el = box('101', ''); boxes = [el]; type(el, 'Jo'); await leave(el);
ok('a refused save: the order is NOT changed on screen', calls.length === 1 && ag.orders[0].deliveryDriver === '', ag.orders[0].deliveryDriver);
ok('…what was typed stays in the box, through a redraw', W.draft['101'] === 'Jo' && boxesIn(W.readyCardHTML())[0].value === 'Jo');
ok('…and the box turns red with a reason', W.state['101'] === 'bad' && el.className === 'rq-name rq-name-bad' && /Not saved/.test(el.title), [el.className, el.title]);
ok('…drawn red again after a redraw', /class="rq-name rq-name-bad" data-id="101"/.test(W.readyCardHTML()));
reply = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: false, error: 'nope' }) });
W.rqNameFlush(); await flush(); await flush();
ok('a failed box is NOT retried by the background flush (a dead connection is not hammered)', calls.length === 1, calls.length);
await leave(el);
ok('…a server answering success:false is a failure too', calls.length === 2 && W.state['101'] === 'bad', [calls.length, W.state['101']]);
reply = answer({ success: true, order: { id: '101', updatedAt: '2026-12-21T18:05:00.000Z' } });
doc.activeElement = el; await leave(el);
ok('leaving the box again retries, and a success clears the red', calls.length === 3 && W.state['101'] === 'ok' && ag.orders[0].deliveryDriver === 'Jo', [calls.length, W.state['101']]);
runTimers();

// 6. one save at a time, and the last word wins
calls.length = 0;
let release; reply = () => new Promise((r) => { release = () => r({ ok: true, status: 200, json: () => Promise.resolve({ success: true, order: { id: '101', updatedAt: '2026-12-21T18:10:00.000Z' } }) }); });
el = box('101', 'Jo'); type(el, 'Joe'); el.blur(); await flush();
doc.activeElement = el; el.value = 'Joey'; W.rqNameInput(el); el.blur(); await flush();
ok('leaving twice while the first save is still out sends only one', calls.length === 1, calls.length);
reply = answer({ success: true, order: { id: '101', updatedAt: '2026-12-21T18:11:00.000Z' } });
release(); await flush(); await flush(); await flush(); await flush();
ok('…then the newer name goes out by itself once the first lands', calls.length === 2 && bodyOf(calls[1]).deliveryDriver === 'Joey', calls.map((c) => bodyOf(c).deliveryDriver));
ok('…and that is what the order says', ag.orders[0].deliveryDriver === 'Joey' && !('101' in W.draft));
runTimers();

// 7. a read of the orders that left before the save landed must not put the old name back
ag.orders = ORDERS();             // the 2-minute refresh, carrying the copy from BEFORE the saves
ok('an older copy of the order (updatedAt before the save) → the box still shows what was saved here',
  boxesIn(W.readyCardHTML())[0].value === 'Joey', boxesIn(W.readyCardHTML())[0]);
ag.orders = ORDERS(); ag.orders[0].deliveryDriver = 'Ann'; ag.orders[0].updatedAt = '2026-12-21T19:00:00.000Z';
ok('a NEWER copy (another screen changed it later) → that name shows', boxesIn(W.readyCardHTML())[0].value === 'Ann', boxesIn(W.readyCardHTML())[0]);

// 8. Enter saves, Escape puts the saved name back
calls.length = 0;
reply = answer({ success: true, order: { id: '101', updatedAt: '2026-12-21T19:05:00.000Z' } });
el = box('101', 'Ann'); type(el, 'Ann B');
let prevented = false;
W.rqNameKey({ key: 'Enter', preventDefault: () => { prevented = true; } }, el); await flush(); await flush();
ok('Enter leaves the box and saves', prevented && calls.length === 1 && bodyOf(calls[0]).deliveryDriver === 'Ann B' && doc.activeElement === null, calls.length);
runTimers();
el = box('101', 'Ann B'); type(el, 'Wrong');
W.rqNameKey({ key: 'Escape', preventDefault() {} }, el); await flush(); await flush();
ok('Escape throws the typing away, puts the saved name back and writes nothing', calls.length === 1 && el.value === 'Ann B' && !('101' in W.draft), [calls.length, el.value]);

// 9. the background flush: boxes that went away get saved, the one being typed in does not
calls.length = 0;
reply = answer({ success: true, order: { id: '102', updatedAt: '2026-12-21T19:10:00.000Z' } });
const gone = box('102', ''); W.rqNameInput(Object.assign(gone, { value: 'Lee' }));
const typing = box('101', ''); type(typing, 'Half typed');
W.rqNameFlush(); await flush(); await flush();
ok('flush saves a name whose box went away, and leaves the box still being typed in alone',
  calls.length === 1 && bodyOf(calls[0])._id === '102' && bodyOf(calls[0]).deliveryDriver === 'Lee' && W.draft['101'] === 'Half typed', calls.map(bodyOf));
runTimers();

// 10. putting back the redraw that was held while typing
redraws = 0; W.redrawHeld = true; doc.activeElement = typing;
const other = box('102', 'Lee');
typing.blur(); doc.activeElement = other; await flush(); runTimers();
ok('going straight from one name box into another: still no redraw', redraws === 0 && W.redrawHeld === true, redraws);
other.blur(); await flush(); runTimers();
ok('leaving the boxes: the held redraw happens, once', redraws === 1 && W.redrawHeld === false, redraws);
W.redrawHeld = true; W.tab = 'pos'; doc.activeElement = box('101', ''); doc.activeElement.blur(); await flush(); runTimers();
ok('…but not after they have gone to another tab', redraws === 1, redraws);
W.tab = 'dash'; W.redrawHeld = false;

// 10b. a name typed for an order that has since left the list (deleted, or moved off the date) — nothing to write to
calls.length = 0;
W.rqNameInput(box('999', 'Ghost'));
let threw = null;
try { await W.rqNameSave('999'); } catch (e) { threw = e.message; }
ok('an order no longer in the list: no write, no error, and the stray name is dropped', threw === null && calls.length === 0 && !('999' in W.draft), [threw, calls.length]);

// 11. the real dashboard branch of renderViewport, run
const rv = brace('function renderViewport(){');
const di = rv.indexOf("if(activeTab===DASH){const vp=document.getElementById('viewport');");
const dEnd = rv.indexOf('return}', rv.indexOf('vp.innerHTML=dashboardHTML();')) + 'return}'.length;
const branch = rv.slice(di, dEnd);
let built = 0;
const vp = { innerHTML: '', querySelector: () => null };
const runBranch = (active) => new Function('document', 'dashboardHTML', 'rqNameTyping', 'st',
  'const DASH="dash";let activeTab="dash";var rqNameRedraw=st.held;(function(){' + branch + '})();st.held=rqNameRedraw;')(
  { getElementById: (id) => (id === 'viewport' ? vp : null) }, () => { built++; return '<div class="dashboard"></div>'; }, () => active, st);
const st = { held: false };
runBranch(true);
ok('a poll while a name is being typed: the dashboard is NOT rebuilt, and the rebuild is remembered', built === 0 && st.held === true, [built, st.held]);
runBranch(false);
ok('a poll with nobody typing: rebuilt as before, nothing left held', built === 1 && st.held === false, [built, st.held]);

// 12. wiring, on the code with the comments stripped
const code = src.split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/ .*$/, '')).join('\n');
const rvCode = code.slice(code.indexOf('function renderViewport(){'));
ok('every render saves the boxes that are going away, before anything is drawn', /^function renderViewport\(\)\{\s*rqNameFlush\(\);/.test(rvCode));
ok('the filter buttons save them too before redrawing the card', /function rqSetFilter\(f\)\{rqFilter=f;rqNameFlush\(\);const el=document\.getElementById\('rq-card'\);if\(el\)el\.outerHTML=readyCardHTML\(\)\}/.test(code));
ok('the iPad going to sleep leaves the box (saving it) and flushes the rest',
  /document\.addEventListener\('visibilitychange',\(\)=>\{if\(document\.hidden\)\{const a=document\.activeElement;if\(a&&a\.classList&&a\.classList\.contains\('rq-name'\)\)a\.blur\(\);rqNameFlush\(\)\}\}\);/.test(code));
ok('the box state is var (no temporal-dead-zone crash when an early render flushes)', /\nvar rqNameDraft=\{\};/.test(code) && !/\blet rqName(Draft|State|Mine|Redraw)\b/.test(code));
ok('one place sends deliveryDriver (as an object key): rqNameSave', (code.match(/[{,]\s*deliveryDriver\s*:/g) || []).length === 1 && /body:JSON\.stringify\(\{_id:id,deliveryDriver:v\}\)/.test(brace('async function rqNameSave(')));
ok('the box is drawn only for delivery rows', /\$\{r\.delivery\?rqNameBoxHTML\(r\):''\}/.test(code));

// 13. an order deleted while this screen held its copy. The server answers a write to it with 404 {notFound:true} and
// saves NOTHING (angelis-app server.js, Jarvis 12/21 — it used to plant a new, nameless order made of the one field
// sent). The box and the PAID chip go red and stop writing to it; a fresh read that still lists it clears that.
// A second page, this time with the PAID chip (rqTogglePaid) loaded too, alert/confirm recorded.
const ag2 = { orders: ORDERS() };
const calls2 = [], alerts2 = [], asked2 = [];
let reply2 = null, boxes2 = [];
const card2 = { outerHTML: '' };
const doc2 = { activeElement: null, getElementById: (id) => (id === 'rq-card' ? card2 : null), querySelectorAll: (sel) => (sel === '#rq-card .rq-name' ? boxes2 : []) };
const W2 = new Function('ag', 'document', 'fetch', 'setTimeout', 'agToday', 'agPretty', 'renderViewport', 'alert', 'confirm',
  "const CATERING_ORDERS_API='https://order.example.test/api/orders';const DASH='dash';let activeTab='dash';" +
  "function ordersReadHeaders(){return {'x-sync-token':'made-up-key'}}\n" + realEsc + '\n' + src.slice(fa, b) +
  '\nreturn {readyCardHTML,rqNameSave,rqNameInput,rqNameFlush,rqTogglePaid,rqGoneSeen,get gone(){return rqGone},get state(){return rqNameState},MSG:RQ_GONE_MSG};')(
  ag2, doc2, (url, init) => { calls2.push({ url, init }); return reply2 ? reply2(url, init) : Promise.reject(new Error('no server')); },
  () => 0, () => T, (d) => d, () => {}, (m) => alerts2.push(m), (m) => { asked2.push(m); return true; });
const notFound = () => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ success: false, notFound: true, error: 'That order is no longer in the order log — nothing was saved.' }) });
const page404 = () => Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('not json')) });
const box2 = (id, value) => { const e = { dataset: { id }, value, className: 'rq-name', title: '', isConnected: true, classList: { contains: (c) => c === 'rq-name' } }; boxes2.push(e); return e; };
const chipOf = (h, id) => { const row = h.split('<div class="rq-row').find((r) => r.includes(`data-id="${id}"`) || r.includes(`rqTogglePaid('${id}')`) || r.includes(`agOpenCat('${id}')`)) || ''; return row; };
ok('the message says it was deleted and nothing was saved', /no longer in the order log/.test(W2.MSG) && /nothing was saved/.test(W2.MSG), W2.MSG);

// the name box on an order that is gone
const g1 = box2('101', 'Lee'); W2.rqNameInput(g1);
reply2 = notFound;
await W2.rqNameSave('101'); await flush();
ok('a name saved onto an order the server says is gone: ONE write, of that one field', calls2.length === 1 && calls2[0].init.body === JSON.stringify({ _id: '101', deliveryDriver: 'Lee' }), calls2.map((c) => c.init.body));
ok('…the box goes red as GONE (not “try again”), its title saying so, what was typed kept on screen',
  W2.state['101'] === 'gone' && typeof W2.gone['101'] === 'number' && g1.className === 'rq-name rq-name-gone' && g1.title === W2.MSG
    && /<input class="rq-name rq-name-gone" data-id="101" value="Lee"/.test(W2.readyCardHTML()), [W2.state['101'], g1.className, g1.title]);
ok('…the card is redrawn so the PAID chip says it too: a red ⚠ NOT IN THE LOG chip, no paid toggle for that order',
  /<span class="rq-chip no" title="[^"]*no longer in the order log[^"]*">⚠ NOT IN THE LOG<\/span>/.test(chipOf(card2.outerHTML, '101')) && !card2.outerHTML.includes(TOG('101')) && card2.outerHTML.includes(TOG('102')), chipOf(card2.outerHTML, '101').slice(0, 300));
W2.rqNameInput(Object.assign(g1, { value: 'Lee B' }));
await W2.rqNameSave('101'); W2.rqNameFlush(); await flush();
ok('…and it is never written to again (leaving the box, a flush): no second write, still GONE', calls2.length === 1 && W2.state['101'] === 'gone', [calls2.length, W2.state['101']]);
// a 404 that is not the server's "not in the log" (a wrong address, a proxy page) is an ordinary failure
const g2 = box2('102', 'Kim'); W2.rqNameInput(g2);
reply2 = page404;
await W2.rqNameSave('102'); await flush();
ok('a 404 that isn’t “not in the log”: the ordinary red “try again”, the order NOT marked gone', W2.state['102'] === 'bad' && !('102' in W2.gone) && W2.readyCardHTML().includes(TOG('102')), [W2.state['102'], W2.gone]);

// the PAID chip
calls2.length = 0; alerts2.length = 0; asked2.length = 0;
await W2.rqTogglePaid('101');
ok('the PAID chip on an order already known gone: says so, asks nothing, sends nothing', calls2.length === 0 && asked2.length === 0 && alerts2.length === 1 && alerts2[0] === W2.MSG, [calls2.length, asked2, alerts2]);
reply2 = notFound;
await W2.rqTogglePaid('103'); await flush();
const o103 = ag2.orders.find((x) => x.id === '103');
ok('marking PAID on an order that turns out gone: the one write {_id, paidManual, paidManualAt}, the mark undone, the message says why',
  calls2.length === 1 && JSON.stringify(Object.keys(JSON.parse(calls2[0].init.body))) === '["_id","paidManual","paidManualAt"]' && o103.paidManual === false
    && alerts2.length === 2 && alerts2[1] === W2.MSG, [calls2.length, o103.paidManual, alerts2]);
ok('…and its chip is the red ⚠ NOT IN THE LOG one', /⚠ NOT IN THE LOG/.test(chipOf(card2.outerHTML, '103')) && !/rqTogglePaid\('103'\)/.test(card2.outerHTML), chipOf(card2.outerHTML, '103').slice(0, 200));
reply2 = () => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({ success: false, error: 'boom' }) });
await W2.rqTogglePaid('102'); await flush();
ok('an ordinary failure on the chip is as before: undone, “Could not save that”, not marked gone',
  /^Could not save that — the mark has been undone\./.test(alerts2[2] || '') && !('102' in W2.gone) && ag2.orders.find((x) => x.id === '102').paidManual === false, [alerts2[2], W2.gone]);

// a fresh read: an order that came back (restored from Deleted) is ordinary again; a read that left BEFORE the 404 proves nothing
const at101 = W2.gone['101'];
W2.rqGoneSeen(ORDERS(), at101 - 1);
ok('a read that started before the server said “gone” and still lists it: still gone (it is older news)', '101' in W2.gone);
W2.rqGoneSeen(ORDERS().filter((x) => x.id !== '103'), at101 + 1);
ok('a read that started after and lists it again: no longer gone (it was restored); one it doesn’t list stays marked (its row is gone anyway)',
  !('101' in W2.gone) && '103' in W2.gone && W2.readyCardHTML().includes(TOG('101')), Object.keys(W2.gone));
const agl = code.slice(code.indexOf('async function agendaLoad(force){'));
ok('the Dashboard’s own read is that fresh read: the time taken before it leaves, the orders checked when they land',
  /const t0=Date\.now\(\);\s*const \[o,f\]=await Promise\.all\(\[\s*fetch\(AG_ORDERS_API/.test(agl) && /if\(o\)\{ag\.orders=o;rqGoneSeen\(o,t0\)\}/.test(agl));
ok('the gone list and its message are var (read by the render, like the box state)', /\nvar rqGone=\{\};/.test(code) && /\nvar RQ_GONE_MSG=/.test(code));

console.log(bad ? `\n${bad} FAILED` : '\nall rq-driver checks passed');
process.exit(bad ? 1 : 0);
