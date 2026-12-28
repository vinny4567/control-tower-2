// THE REGISTERS SCREEN SHOWS WHAT EVERY REGISTER REPORTS (Jarvis 12/28). About twice a minute each register tells the mini
// which update it runs and what it still has to send. This screen used to show only when the mini last heard from each one, so
// an iPad that went quiet with three payments still on it looked the same as one that went quiet with nothing. It also shows the
// alerts no manager has checked yet (a register set up again, a register gone quiet with work on it) and the kitchen tickets that did not
// print. It only reads.
//
//     node tools/check-registers-report.mjs
//
// RUN, not read: the screen, its refresh, and the page's own address and key code, lifted out of index.html. The answers are in
// fixture-registers.json: made by the mini's own code on an empty database, for made-up registers. This repo is public.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const F = JSON.parse(readFileSync(new URL('./fixture-registers.json', import.meta.url), 'utf8'));

let bad = 0;
process.on('unhandledRejection', (e) => ok('nothing is thrown while it refreshes', false, String(e)));
const ok = (t, c, got) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || got === undefined ? '' : '\n          got ' + String(JSON.stringify(got)).slice(0, 420))); };
const S = 1000, M = 60 * S, H = 60 * M;
const copy = (x) => JSON.parse(JSON.stringify(x));
const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const cut = (i, open) => { let d = 0; for (let k = src.indexOf('{', open); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1) + '\n'; } throw new Error('unbalanced at ' + i); };
const grab = (name) => { let i = src.indexOf('\nasync function ' + name + '('); if (i === -1) i = src.indexOf('\nfunction ' + name + '('); if (i === -1) throw new Error('missing ' + name); return cut(i + 1, src.indexOf(')', i)); };
const line = (name) => { const i = src.indexOf('\nconst ' + name + '=') + 1; return src.slice(i, src.indexOf('\n', i) + 1); };
const between = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const SCREEN = between('let posStationsS=', '// ─── TAX ─'), CONN = between('const posTrustedHost=', 'function posSaveConn');
const TIMERS = code.split('\n').filter((l) => /posLoadStations\(true\)/.test(l) && /^(setInterval|document\.)/.test(l)).join('\n');
const MINI = 'https://mini.example.ts.net', LOCAL = 'http://localhost:4320';
const text = (h) => h.replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const STRICT = `function esc(s){if(typeof s!=='string')throw new Error('esc was handed a '+typeof s);return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}`;
const NAMES = F.stations_answer.stations.map((s) => s.name);
const PIECES = ['posStationsTopHTML', 'posStationsListHTML', 'posStationState', 'posBeatWaiting', 'posBeatUpdate'], has = (n) => new RegExp('(function ' + n + '\\(|const ' + n + '=)').test(code);

// `skew`: how far this computer's clock is from the mini's. `edit` changes the two answers before they are given.
function world({ skew = 0, edit = () => {}, esc = STRICT, srv = MINI } = {}) {
  const ctx = { clock: F.now + skew, start: F.now + skew, calls: [], redraws: 0, jobs: [], on: {}, hidden: false, tab: 1, store: { ct_office_key: 'made-up-key', ct_pos_srv: srv }, els: {}, page: '', threw: '' };
  const mini = () => { const a = copy(F); a.stations_answer.now = a.beats_answer.now = F.now + ctx.clock - ctx.start; edit(a); return a; };
  ctx.net = { '/api/stations': () => ({ status: 200, body: mini().stations_answer }), '/api/pos/stations': () => ({ status: 200, body: mini().beats_answer }),
    '/api/stations/pending': () => ({ status: 200, body: { ok: true, count: 0, pending: [] } }), '/api/health': () => 'throw' };
  ctx.fetch = (url, o = {}) => new Promise((yes, no) => {
    const u = new URL(url), call = { at: ctx.clock, host: u.origin, path: u.pathname, query: u.search, method: o.method || 'GET', key: (o.headers || {})['x-office-token'], signal: o.signal };
    ctx.calls.push(call);
    if (o.signal) o.signal.addEventListener('abort', () => no(new Error('aborted')));
    const give = (r) => { if (r === 'throw') no(new TypeError('Failed to fetch')); else if (r !== 'hang') yes({ ok: r.status < 400, status: r.status, json: async () => copy(r.body) }); };
    Promise.resolve(ctx.net[u.pathname](call)).then(give);
  });
  const document = { get hidden() { return ctx.hidden; }, getElementById: (id) => ctx.els[id] || null, addEventListener: (t, f) => { ctx.on[t] = f; }, querySelectorAll: () => [], activeElement: null };
  const localStorage = { getItem: (k) => ctx.store[k] || null, setItem: (k, v) => { ctx.store[k] = String(v); } };
  const FakeDate = class extends Date { static now() { return ctx.clock; } };
  const setTimeout$ = (f, ms) => { ctx.jobs.push({ at: ctx.clock + ms, f }); return ctx.jobs.length; }, clearTimeout$ = (n) => { if (ctx.jobs[n - 1]) ctx.jobs[n - 1].f = null; };
  const setInterval$ = (f, ms) => { ctx.jobs.push({ at: ctx.clock + ms, f, every: ms }); return ctx.jobs.length; };
  new Function('ctx', 'document', 'localStorage', 'Date', 'setTimeout', 'clearTimeout', 'setInterval', 'fetch', 'window', `
    ${esc}
    const POS=1,posS={srv:${JSON.stringify(srv)},url:'',sec:'stations'},posToken=()=>'',POS_SRV_KEY='ct_pos_srv',POS_URL_KEY='ct_pos_url';
    Object.defineProperty(globalThis,'activeTab',{configurable:true,get:()=>ctx.tab});
    ${between('const posCleanUrl=', '// An https page cannot call')}${CONN}${grab('posStat')}${grab('posBtn')}${line('posInput')}${line('posCardCss')}${grab('posDriftAgo')}${grab('posScrollers')}${grab('posRedrawKeepScroll')}
    // the page's own redraw rebuilds everything, so the two boxes come back empty
    function posRedraw(){ctx.redraws++;ctx.page=posStationsHTML();ctx.els={'station-code':{value:''},'station-name':{value:''}};
      for(const [id,f] of [['pos-stations-top',posStationsTopHTML],['pos-stations-list',posStationsListHTML]])if(ctx.page.includes('id="'+id+'"'))ctx.els[id]={innerHTML:f()};}
    ${SCREEN}
    ${PIECES.filter((n) => !has(n)).map((n) => 'function ' + n + "(){return ''}").join('\n')}
    ${TIMERS}
    ctx.S=posStationsS;ctx.posS=posS;ctx.load=posLoadStations;ctx.approve=posApproveStation;ctx.state=posStationState;ctx.waiting=posBeatWaiting;ctx.update=posBeatUpdate;ctx.redraw=()=>{try{posRedraw()}catch(e){ctx.threw=String(e)}};
  `)(ctx, document, localStorage, FakeDate, setTimeout$, clearTimeout$, setInterval$, ctx.fetch, {});
  const settle = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
  ctx.settle = settle;
  ctx.open = async () => { ctx.redraw(); const p = ctx.load().catch((e) => { ctx.threw = String(e); }); await settle(); return p; };
  // time passes: every timer in its turn, and each answer lands before the next one runs
  ctx.wait = async (ms) => { const end = ctx.clock + ms; await settle();
    for (;;) { const j = ctx.jobs.filter((x) => x.f && x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; ctx.clock = Math.max(ctx.clock, j.at); const f = j.f; if (j.every) j.at += j.every; else j.f = null; try { f(); } catch (e) { ctx.threw = String(e); } await settle(); }
    ctx.clock = end; };
  ctx.top = () => (ctx.els['pos-stations-top'] || {}).innerHTML || ''; ctx.list = () => (ctx.els['pos-stations-list'] || {}).innerHTML || '';
  // one register's row, whatever it is drawn with: from its name to the next one's
  ctx.row = (name) => { const l = ctx.list(), i = l.indexOf('>' + name + '</span>'); if (i === -1) return ''; const ends = NAMES.map((n) => l.indexOf('>' + n + '</span>')).filter((k) => k > i); return l.slice(i + 1, ends.length ? Math.min(...ends) : l.length).replace(/<[^>]*$/, ''); };
  ctx.say = (name) => text(ctx.row(name)); ctx.colors = (name) => (ctx.row(name).match(/[^-]color:#[0-9a-f]{6}/g) || []).map((c) => c.slice(-7)); ctx.color = (name) => ctx.colors(name)[0];
  return ctx;
}
const RED = '#f87171', AMBER = '#fbbf24', GREEN = '#34d399';
// what the registers’ own Dashboard puts over the same two alerts
const AGAIN = 'A register was set up again: check what may not have reached the back office ', QUIET = 'A register stopped reporting with work waiting ';
const beatOf = (a, id) => a.beats_answer.stations.find((b) => b.station_id === id);
const only = (...ids) => (a) => { a.stations_answer.stations = a.stations_answer.stations.filter((s) => ids.includes(s.id)); a.beats_answer.alerts = []; delete a.beats_answer.print_trouble; };

console.log('Each register, in its own words');
ok('the screen is on the page in its pieces', PIECES.every(has) && /setInterval/.test(TIMERS) && /visibilitychange/.test(TIMERS), PIECES.filter((n) => !has(n)));
let w = world(); await w.open();
const all = text(w.top() + w.list());
ok('the screen draws with nothing thrown', !w.threw && w.top() && w.list(), w.threw);
ok('every enrolled register has a row, in the order the mini gives', NAMES.every((n) => w.say(n)) && NAMES.map((n) => w.list().indexOf('>' + n + '</span>')).every((k, i, l) => !i || k > l[i - 1]));
ok('one that is fine: when it reported, its update, nothing waiting', w.say('Stand A').startsWith('Stand A reported 12 seconds ago Update 1a2b3c4d · nothing waiting to send') && w.color('Stand A') === GREEN, w.say('Stand A'));
ok('the office register’s update too', /Update 99887766 · nothing/.test(w.say('Desk A')), w.say('Desk A'));
ok('one with work in line says how much, and that the first job is stuck', /reported 20 seconds ago Update 1a2b3c4d · 3 jobs waiting to send, and the first one is stuck/.test(w.say('Stand B')) && w.row('Stand B').includes(AMBER), w.say('Stand B'));
ok('one that went quiet with work on it is red, and says what was left', /SILENT FOR 14 minutes Update 1a2b3c4d · 3 jobs still waiting to send at its last report/.test(w.say('Bar A')) && w.colors('Bar A').join() === RED + ',' + RED, [w.say('Bar A'), w.colors('Bar A')]);
ok('one that went quiet with nothing on it says so', /SILENT FOR 11 hours .* · nothing was waiting at its last report/.test(w.say('Patio A')) && w.colors('Patio A').join() === RED, [w.say('Patio A'), w.colors('Patio A')]);
ok('an update that would not start is said', /Update 0f9e8d7c — ⚠ its last update would not start/.test(w.say('Patio A')) && !/would not start/.test(w.say('Stand A')), w.say('Patio A'));
ok('an older register app: unknown, never 0', /Update unknown · what it still has to send: unknown/.test(w.say('Old A')) && !/\b0\b|nothing/.test(w.say('Old A')), w.say('Old A'));
ok('one that never called home is still “never seen”', /^New A never seen\b/.test(w.say('New A')) && !/Update|report/.test(w.say('New A')), w.say('New A'));
ok('the two counts: 9 enrolled, 6 talking now', /Registers 9 enrolled/i.test(all) && /Talking now 6 2 silent — check them/i.test(all), all.slice(-900, -500));
ok('the red card counts them, and leaves what was on one to the mini’s alert: said once', /2 registers have gone quiet A register that stops listening/.test(all) && !/still had/.test(all), all.slice(all.indexOf('2 registers have'), all.indexOf('2 registers have') + 200));
ok('the hand-typed build label is not passed off as the update', !/merge1/.test(all));

console.log('\nWhen it turns amber, and when red');
{
  const x = { id: 'x', active: true, last_seen: F.now }, b = (ago, n = 0) => ({ seen_at: F.now - ago, pending: n, parked: 0, held: 0 });
  const st = (x, b) => w.state(x, b, w.waiting(b), F.now), k = (ago, n) => st(x, b(ago, n)).kind;
  ok('up to two minutes: live. From two minutes: late', k(2 * M - 1) === 'live' && k(2 * M) === 'late', [k(2 * M - 1), k(2 * M)]);
  ok('with work on it: silent from ten minutes', k(10 * M - 1, 1) === 'late' && k(10 * M, 1) === 'silent', [k(10 * M - 1, 1), k(10 * M, 1)]);
  ok('with nothing on it: silent from fifteen, as it always was here', k(10 * M, 0) === 'late' && k(15 * M - 1, 0) === 'late' && k(15 * M, 0) === 'silent', [k(10 * M, 0), k(15 * M - 1, 0), k(15 * M, 0)]);
  ok('late is amber, silent is red', st(x, b(3 * M)).color === AMBER && st(x, b(20 * M)).color === RED);
  ok('set aside for a person, and held from an older update, are work too', w.waiting({ pending: 1, parked: 2, held: 4 }) === 7);
  ok('any of the three missing means unknown', ['pending', 'parked', 'held'].every((f) => w.waiting({ pending: 0, parked: 0, held: 0, [f]: null }) === null) && w.waiting({ pending: 0, parked: 0 }) === null && w.waiting({ pending: 0, parked: 0, held: 0 }) === 0);
  ok('it goes by the report, not by some other request the register made since', st({ ...x, last_seen: F.now }, b(30 * M)).kind === 'silent');
  ok('one job is “1 job”', await (async () => { const o = world({ edit: (a) => { Object.assign(beatOf(a, 'bar-a'), { pending: 1, parked: 0 }); } }); await o.open(); return /· 1 job still waiting to send/.test(o.say('Bar A')); })());
  ok('updates: none since it was installed; a short name; a register with only the old label', w.update({ caps: ['sw:builtin'] }) === 'No update since it was installed' && w.update({ caps: ['sw:1a2b3c4d'] }) === 'Update 1a2b3c4d' && w.update({ caps: ['tx2:1'], build: 'r9' }) === 'Version r9' && w.update({ caps: null, build: null }) === 'Update unknown',
    [w.update({ caps: ['sw:builtin'] }), w.update({ caps: ['sw:1a2b3c4d'] }), w.update({ caps: ['tx2:1'], build: 'r9' })]);
}

{
  const late = world({ edit: (a) => { only('stand-a', 'side-a')(a); beatOf(a, 'side-a').seen_at = F.now - 5 * M; } }), fine = world({ edit: only('stand-a', 'side-a') }); await late.open(); await fine.open();
  ok('one that is late is counted as late, not as talking', /Talking now 1 1 late to report/i.test(text(late.top())) && /Side A last report 5 minutes ago/.test(text(late.list())) && !/gone quiet/.test(text(late.top())), text(late.top()));
  ok('all of them reporting: all current', /Registers 2 enrolled Talking now 2 all current$/i.test(text(fine.top())), text(fine.top()));
}

console.log('\nTaken out of service');
{
  const o = world({ edit: (a) => { a.stations_answer.stations.filter((s) => /^(bar|patio)-a$/.test(s.id)).forEach((s) => { s.active = false; }); } }); await o.open(); const t = text(o.top());
  ok('one that was revoked is not an alarm, and not in the counts', /^Patio A revoked/.test(o.say('Patio A')) && /Registers 7 enrolled, 2 revoked Talking now 6 1 never seen/i.test(t) && !/gone quiet|SILENT/.test(t + text(o.list())), [o.say('Patio A'), t.slice(-300)]);
  ok('its row still says what was left on it, in red', /^Bar A revoked Update 1a2b3c4d · 3 jobs still waiting to send at its last report/.test(o.say('Bar A')) && o.colors('Bar A').join() === RED + ',' + RED, [o.say('Bar A'), o.colors('Bar A')]);
}

console.log('\nThe alerts, as the mini words them');
{
  const [a1, gone, a2] = F.beats_answer.alerts, t = text(w.top()), times = (x) => t.split(x).length - 1;
  ok('(the sample: set up again with work on it; gone quiet with work on it; set up again after a report that was old)', F.beats_answer.alerts.map((a) => a.kind).join() === 'waiting,silent,stale');
  ok('each open alert’s sentence is on the screen exactly as it came', [a1, gone, a2].every((a) => times(a.words) === 1));
  ok('each right under its own heading, the one the registers’ Dashboard has', t.startsWith(AGAIN + a1.words) && t.includes(QUIET + gone.words) && t.includes(AGAIN + a2.words) && times(AGAIN) === 2 && times(QUIET) === 1, t.slice(0, 200));
  ok('the headings are in red', [AGAIN, QUIET].every((h) => new RegExp('color:' + RED + '[^>]*>' + h.trim() + '<').test(w.top())));
  const after = t.slice(t.indexOf(a1.words) + a1.words.length, t.indexOf(gone.words)).trim();
  const named = a1.items.filter((i) => a1.words.includes(i.words)), rest = a1.items.slice(named.length);
  ok('(the sample: 22 jobs, 20 listed, 5 of them named in the sentence)', a1.waiting === 22 && a1.items.length === 20 && a1.items_more === 2 && named.length === 5);
  ok('the jobs the sentence did not name are under it, all of them, in order', after.startsWith('The other 17: • ' + rest.map((i) => i.words).join(' • ') + ' and 2 more it did not list'), after);
  ok('and none of them twice', a1.items.every((i) => t.split(i.words).length === 2), a1.items.filter((i) => t.split(i.words).length !== 2).map((i) => i.words));
  ok('it says who can clear one, and where', times('A manager marks it checked on any register’s Dashboard, with their own code.') === 3);
  ok('they come first, above the counts, in the mini’s order', [t.indexOf(a1.words), t.indexOf(gone.words), t.indexOf(a2.words), t.search(/Registers 9/i)].every((k, i, l) => k > (i ? l[i - 1] : -1)));
  const o = world({ edit: (a) => { const x = a.beats_answer.alerts[0]; a.beats_answer.alerts = [x]; x.items = [x.items[3], x.items[3], x.items[4]]; x.items_more = 0; x.words = 'It said 3 jobs were waiting: ' + x.items[0].words + '; and 2 more. Check it.'; } }); await o.open();
  ok('two jobs that read the same are still two jobs', text(o.top()).includes('Check it. The other 2: • ' + a1.items[3].words + ' • ' + a1.items[4].words + ' A manager'), text(o.top()).slice(0, 300));
  const p = world({ edit: (a) => { const x = a.beats_answer.alerts[0]; a.beats_answer.alerts = [x]; x.items = x.items.slice(0, 2); x.items_more = 0; } }); await p.open();
  ok('a sentence that named them all has no list under it', !/The other|•/.test(text(p.top())) && gone.items.length === 3 && !/The other|•/.test(t.slice(t.indexOf(gone.words), t.indexOf(a2.words))));
  const q = world({ edit: (a) => { a.beats_answer.alerts = null; } }); await q.open();
  ok('alerts the mini could not read are said, never taken for none', /could not read its alerts just now/.test(text(q.top())), text(q.top()).slice(0, 160));
  const r = world({ edit: (a) => { delete a.beats_answer.alerts; } }); await r.open();
  const n = world({ edit: (a) => { a.beats_answer.alerts = []; } }); await n.open();
  ok('no alerts, or a mini from before them: nothing about alerts', ![r, n].some((x) => /alert|manager/.test(text(x.top()))));
  const e = world({ edit: (a) => { a.beats_answer.alerts = [{ id: 4, station_name: 'Bar A', words: null, items: null }, null]; } }); await e.open();
  ok('an alert without its sentence is still an alert', /Bar A has an alert this screen could not read/.test(text(e.top())) && !e.threw, e.threw || text(e.top()).slice(0, 200));
  const as = async (kind) => { const x = world({ edit: (a) => { a.beats_answer.alerts = [{ ...a.beats_answer.alerts[2], kind }]; } }); await x.open(); return text(x.top()); };
  ok('set up again when the last report did not say what was waiting: the same heading', (await as('unknown')).startsWith(AGAIN + a2.words), (await as('unknown')).slice(0, 160));
  const odd = [await as('something new'), await as(undefined)];
  ok('a kind this page has never heard of: its sentence, under no heading', odd.every((x) => x.startsWith(a2.words)), odd.map((x) => x.slice(0, 120)));
}

console.log('\nA register gone quiet with work on it, in each state its alert can be in');
{
  const L = F.quiet_alert, see = async (x) => { const o = world({ edit: (a) => { a.beats_answer.alerts = [x]; } }); await o.open(); return text(o.top()); };
  ok('(the sample: eight jobs on it, five of them named in every sentence, and four different sentences)', Object.values(L).every((a) => a.kind === 'silent' && a.items.length === 8 && a.items_more === 0 && a.items.slice(0, 5).every((i) => a.words.includes(i.words)) && !a.words.includes(a.items[5].words)) && new Set(Object.values(L).map((a) => a.words)).size === 4);
  // the list under it is what it had WHEN IT STOPPED: one that is back has sent some of those since, and its sentence says what still waits
  for (const [k, what] of [['quiet', 'still quiet'], ['sending', 'back, with two still to send'], ['after_close', 'back, but only after the night was closed'], ['set_up_again', 'set up again since']]) {
    const t = await see(L[k]);
    ok(what + ': the heading, its sentence, and the three it left out as what it had when it stopped', t.startsWith(QUIET + L[k].words + ' The other 3 it had when it stopped: • ' + L[k].items.slice(5).map((i) => i.words).join(' • ') + ' A manager marks it checked'), t.slice(L[k].words.length, L[k].words.length + 300));
  }
  const c = world({ edit: only('bar-a') }); await c.open();
  ok('checked by a manager while it is still quiet: no alert, and its row still says what is on it', /^Bar A SILENT FOR 14 minutes .* 3 jobs still waiting to send at its last report/.test(c.say('Bar A')) && /1 register has gone quiet/.test(text(c.top())) && !/job/.test(text(c.top())), [c.say('Bar A'), text(c.top())]);
}

console.log('\nKitchen tickets that have not printed');
{
  const P = F.beats_answer.print_trouble, t = text(w.top()), HEAD = 'Kitchen tickets that have not printed ', up = (x) => text(x.top()).includes(HEAD.trim()), under = (x) => text(x.list()).includes(HEAD.trim());
  const show = async (f) => { const x = world({ edit: (a) => { a.beats_answer.print_trouble = f(a.beats_answer.print_trouble); } }); await x.open(); return x; };
  const pick = (...l) => (p) => ({ ...p, jobs: p.jobs.filter((j) => l.includes(j.status)) });
  ok('(the sample: two still trying, one that could not be made, two with no printer, one a person stopped)', P.jobs.map((j) => j.status).join() === 'retrying,queued,unprintable,no_printer,no_printer,cancelled');
  ok('every ticket the mini lists is on the screen, in its words and its order', t.includes(HEAD + P.jobs.map((j) => j.words).join(' ')), t.slice(t.indexOf(HEAD), t.indexOf(HEAD) + 400));
  ok('up top, above the counts, in red, and only there', t.indexOf(HEAD) > 0 && t.indexOf(HEAD) < t.search(/Registers 9/i) && !under(w) && w.top().slice(0, w.top().indexOf(HEAD.trim())).split('<div').slice(-2).join().includes(RED));
  for (const [what, ...l] of [['one that could not be made', 'unprintable'], ['one with no printer at its station', 'no_printer']]) { const x = await show(pick(...l)); ok(what + ' goes up top by itself too', up(x) && !under(x), text(x.top()).slice(-300)); }
  const calm = await show(pick('cancelled'));
  ok('one a person stopped, and nothing else: a quiet line under the registers', !up(calm) && text(calm.list()).endsWith(HEAD + P.jobs[5].words) && !calm.list().slice(calm.list().lastIndexOf('</span>')).includes(RED), text(calm.list()).slice(-160));
  const odd = await show((p) => ({ ...p, jobs: [{ ...p.jobs[0], status: 'something new' }] }));
  ok('a kind of trouble this page has never heard of is shown like the rest', up(odd) && text(odd.top()).includes(P.jobs[0].words));
  const more = await show((p) => ({ ...p, more: 11 }));
  ok('more than the mini lists: it says how many', text(more.top()).includes(P.jobs[5].words + ' and 11 more') && !/ and \d+ more/.test(t.slice(t.indexOf(HEAD))));
  const off = await show(() => ({ ...F.print_trouble_off, no_printer: 214 }));
  ok('until the printers are hooked up (none listed, only counted): nothing', F.print_trouble_off.jobs.length === 0 && F.print_trouble_off.no_printer === 2 && !up(off) && !under(off) && !/214|printer/.test(text(off.top() + off.list())));
  const none = []; for (const f of [() => undefined, () => null, () => ({ jobs: null }), () => ({ jobs: [null, { words: null }] })]) { const x = await show(f); none.push(up(x) || under(x) || !!x.threw || !x.say('Stand A')); }
  ok('a mini that does not keep them yet, or an answer without them: nothing', none.join() === 'false,false,false,false', none);
}

console.log('\nIt only reads');
ok('three addresses, all GET, at the mini, with nothing in the address line', w.calls.map((c) => c.method + ' ' + c.host + c.path + c.query).sort().join() === ['/api/pos/stations', '/api/stations', '/api/stations/pending'].map((p) => 'GET ' + MINI + p).join(), w.calls.map((c) => c.method + ' ' + c.host + c.path));
ok('the back-office key goes along as a header', w.calls.every((c) => c.key === 'made-up-key'));
ok('nothing in either piece is a button, a link or a box', !/<button|<a[ >]|<input|<select|\son\w+\s*=|cursor:pointer/i.test(w.top() + w.list()), (/<button|<a[ >]|<input|<select|\son\w+\s*=|cursor:pointer/i.exec(w.top() + w.list()) || [])[0]);
{
  const evil = '<img src=x onerror=alert(1)>', o = world({ edit: (a) => { a.stations_answer.stations[0].name = evil; const x = a.beats_answer; x.alerts[0].words = evil; x.alerts[0].items[0].words = evil + 1; x.print_trouble.jobs.forEach((j) => { j.words = j.station_name = evil; }); x.stations[0].caps = ['sw:' + evil]; x.stations[1].caps = null; x.stations[1].build = evil; } }); await o.open();
  ok('whatever a register calls itself or says is text, never page', !/<img/.test(o.top() + o.list()) && (o.top() + o.list()).includes('&lt;img') && !o.threw, o.threw);
  const real = world({ esc: grab('esc') }); await real.open();
  ok('and with the page’s own esc it reads the same', text(real.top() + real.list()) === all);
}

console.log('\nEvery 30 seconds, while it is showing');
{
  const o = world(); await o.open(); const boxes = o.els['station-code'], n = o.redraws; boxes.value = '12345'; o.els['station-name'].value = 'Patio B'; o.calls.length = 0;
  await o.wait(29 * S); const early = o.calls.length; await o.wait(2 * S);
  ok('it asks again after 30 seconds, not sooner', early === 0 && o.calls.length === 3, [early, o.calls.length]);
  ok('what the registers say is repainted', /reported 42 seconds ago/.test(o.say('Stand A')), o.say('Stand A'));
  ok('the code and the name he is typing are left alone', o.redraws === n && o.els['station-code'] === boxes && boxes.value === '12345' && o.els['station-name'].value === 'Patio B', [o.redraws - n, boxes.value]);
  o.net['/api/stations/pending'] = () => ({ status: 200, body: { ok: true, pending: [{ name: 'Patio B', hint: 'iPad', source_ip: '10.0.0.7' }] } }); await o.wait(30 * S);
  ok('an iPad asking to be let in shows up by itself', /1 device waiting .* Patio B iPad 10\.0\.0\.7/.test(text(o.list())), text(o.list()).slice(0, 200));
  o.calls.length = 0; o.hidden = true; await o.wait(3 * M); const hid = o.calls.length; o.hidden = false; o.on.visibilitychange && o.on.visibilitychange(); await o.settle();
  ok('nothing is asked while the page is out of sight, and it asks at once when it is back', hid === 0 && o.calls.length === 3, [hid, o.calls.length]);
  o.calls.length = 0; o.posS.sec = 'reports'; await o.wait(2 * M); const other = o.calls.length; o.posS.sec = 'stations'; o.tab = 7; await o.wait(2 * M);
  ok('nor on another screen or another tab', other === 0 && o.calls.length === 0, [other, o.calls.length]);
  // opening the POS tab on this section, and pressing the section: the page's own code, with everything it does not know a no-op
  const went = (fn, arg) => { let n = 0; const known = { POS: 1, posS: { sec: 'stations' }, posLoadStations: () => { n++; }, gmailValid: () => false, HOST: false, DASH: 2, WED: 3, LIQ: 4, CRMT: 5, BANK: 6, XMAS: 7, SPEC: 8, MAIL: 9, TIPS: 'tips' };
    new Function('scope', 'with(scope){' + grab(fn) + 'return ' + fn + '}')(new Proxy({}, { has: (_, k) => typeof k === 'string' && k !== fn, get: (_, k) => (k in known ? known[k] : typeof k === 'string' ? () => {} : undefined) }))(arg); return n; };
  ok('it reads when the POS tab opens on it, and when it is picked', went('loadTabData', 1) === 1 && went('posSec', 'stations') === 1, [went('loadTabData', 1), went('posSec', 'stations')]);
}

console.log('\nWhen the mini does not answer');
{
  const o = world(); await o.open(); o.net['/api/stations'] = () => 'throw'; await o.wait(31 * S);
  ok('the last answer stays, and it says it could not get a new one', /^Could not reach the register server\. This is what it said 30 seconds ago\. /.test(text(o.top())) && o.say('Stand A').includes('nothing waiting to send'), text(o.top()).slice(0, 160));
  await o.wait(40 * M - 31 * S);
  ok('the registers do not go red because nobody could ask', o.color('Stand A') === GREEN && /reported 42 seconds ago/.test(o.say('Stand A')) && /This is what it said 40 minutes ago/.test(text(o.top())), [o.say('Stand A'), text(o.top()).slice(0, 120)]);
  ok('a refresh never moves the server address', o.posS.srv === MINI && o.store.ct_pos_srv === MINI && !o.calls.some((c) => c.host === LOCAL), o.calls.filter((c) => c.host === LOCAL).length);
  o.net['/api/stations'] = world().net['/api/stations']; o.net['/api/stations'] = () => ({ status: 503, body: { error: 'busy' } }); await o.wait(30 * S);
  ok('an error answer keeps the list too', /^The register server said: busy\. This is what it said/.test(text(o.top())) && NAMES.every((n) => o.say(n)), text(o.top()).slice(0, 120));
  o.net['/api/stations'] = () => ({ status: 401, body: {} }); await o.wait(30 * S);
  ok('a refused key is said as that', /^⚠ the register refused this browser's back-office key/.test(text(o.top())), text(o.top()).slice(0, 120));
  o.net['/api/stations'] = world().net['/api/stations']; await o.wait(30 * S);
  ok('and it is gone once an answer comes', text(o.top()).startsWith(AGAIN + F.beats_answer.alerts[0].words), text(o.top()).slice(0, 120));

  const h = world(); await h.open(); h.calls.length = 0; h.net['/api/stations'] = () => 'hang'; await h.wait(30 * S); const c = h.calls[0]; await h.wait(7 * S); const at7 = c && c.signal && c.signal.aborted; await h.wait(2 * S);
  ok('one that hangs is given up after 8 seconds', at7 === false && c.signal.aborted === true && /^Could not reach/.test(text(h.top())), [at7, text(h.top()).slice(0, 60)]);

  const s = world(); s.hidden = false; await s.open(); s.hidden = true; await s.wait(5 * M); s.hidden = false; s.redraw();
  ok('an answer that is minutes old says how old it is', /^This is what the register server said 5 minutes ago\./.test(text(s.top())) && /reported 42 seconds ago/.test(s.say('Stand A')), [text(s.top()).slice(0, 90), s.say('Stand A')]);

  const f = world(); f.net['/api/stations'] = () => 'throw'; await f.open();
  ok('nothing read yet: no “0 enrolled”, no “no registers”', /^Could not reach the register server\.$/.test(text(f.top())) && !/No registers enrolled/.test(text(f.list())) && f.redraws === 2, [text(f.top()), text(f.list()).slice(-60)]);
  const z = world({ edit: (a) => { a.stations_answer.stations = []; a.beats_answer.stations = []; a.beats_answer.alerts = []; delete a.beats_answer.print_trouble; } }); await z.open();
  ok('a mini with none enrolled says none', /No registers enrolled yet\./.test(text(z.list())) && /Registers 0 enrolled/i.test(text(z.top())));
  const u = world({ srv: '' }); await u.open();
  ok('no server set: it says where to set it, and asks nobody', /No register server set/.test(text(u.top())) && !u.calls.length);
  // the one move to this computer that was always here: a person opened the screen, and the address on file is dead
  const m = world(); const up = m.net; m.net = Object.fromEntries(Object.entries(up).map(([p, g]) => [p, (x) => (x.host === LOCAL ? (p === '/api/health' ? { status: 200, body: {} } : g(x)) : 'throw')])); await m.open();
  ok('opening it still finds the mini it is running on', m.posS.srv === LOCAL && /nothing waiting to send/.test(m.say('Stand A')), m.posS.srv);
}

console.log('\nWhen only the reports cannot be read');
{
  const o = world(); await o.open(); o.net['/api/pos/stations'] = () => ({ status: 500, body: { error: 'x' } }); await o.wait(31 * S);
  ok('the registers go by the last thing each one asked for, as before', /^Stand A seen just now/.test(o.say('Stand A')) && /^Patio A SILENT FOR 11 hours/.test(o.say('Patio A')) && !/Update|waiting|report from/.test(o.say('Stand A') + o.say('Patio A').slice(0, 40)), [o.say('Stand A'), o.say('Patio A')]);
  ok('it says so, and an alert that was up stays up', /^Could not read what the registers report \(the register server said 500\)\./.test(text(o.top())) && text(o.top()).includes(F.beats_answer.alerts[0].words), text(o.top()).slice(0, 200));
  const half = world(); await half.open(); half.net['/api/pos/stations'] = () => ({ status: 200, body: null }); await half.wait(31 * S);
  ok('reports cut off half way are not “no alerts”', /^Could not read what the registers report\. /.test(text(half.top())) && text(half.top()).includes(F.beats_answer.alerts[0].words), text(half.top()).slice(0, 160));
  half.net['/api/stations'] = () => ({ status: 200, body: null }); await half.wait(30 * S);
  ok('and a list cut off half way is not “no registers”', /^Could not reach the register server\. This is what it said 30 seconds ago/.test(text(half.top())) && NAMES.every((n) => half.say(n)), text(half.top()).slice(0, 160));
  const old = world(); old.net['/api/pos/stations'] = () => ({ status: 404, body: {} }); await old.open();
  ok('a mini from before the reports is not a fault', /^Registers 9/i.test(text(old.top())) && /^Stand A seen just now/.test(old.say('Stand A')) && !/Could not|no report/i.test(text(old.top() + old.list())), text(old.top()).slice(0, 120));
  const one = world({ edit: (a) => { a.beats_answer.stations = a.beats_answer.stations.filter((b) => b.station_id !== 'stand-a'); } }); await one.open();
  ok('one register with no report yet is said to have none', /^Stand A seen just now No report from it yet/.test(one.say('Stand A')), one.say('Stand A'));
}

console.log('\nTwo reads at once');
{
  const gate = () => { let go; const p = new Promise((r) => { go = r; }); return { p, go }; };
  const named = (n) => ({ status: 200, body: { ...copy(F.stations_answer), stations: F.stations_answer.stations.slice(0, n) } });
  const o = world(), a = gate(); o.net['/api/stations'] = () => a.p; o.redraw(); o.load().catch(() => {}); await o.settle(); o.net['/api/stations'] = () => named(3); await o.wait(30 * S); const mid = o.S.list.length, n = o.redraws; a.go(named(9)); await o.settle();
  ok('an older answer that lands late does not replace a newer one', mid === 3 && o.S.list.length === 3, [mid, o.S.list.length]);
  ok('but the screen he pressed is still redrawn (its button comes back)', o.redraws === n + 1, o.redraws - n);
  const q = world(), b = gate(); q.net['/api/stations'] = () => b.p; q.redraw(); q.load().catch(() => {}); await q.settle(); q.net['/api/stations'] = () => 'throw'; await q.wait(30 * S); const err = text(q.top()); b.go(named(9)); await q.settle();
  ok('a slow first answer is not lost to a refresh that failed', /Could not reach/.test(err) && q.S.list.length === 9 && !/Could not reach/.test(text(q.top())), [q.S.list.length, text(q.top()).slice(0, 80)]);
  const r = world(); await r.open(); r.els['station-code'].value = '123456'; r.els['station-name'].value = 'Patio B'; r.net['/api/stations/claim/approve'] = () => ({ status: 200, body: { ok: true, id: 'patio-b', name: 'Patio B' } }); await r.approve().catch((e) => { r.threw = String(e); });
  ok('approving an iPad still works, says so, and reads the list again', /✓ Approved as “Patio B” \(patio-b\)/.test(text(r.page)) && !r.S.busy && r.calls.filter((c) => c.method === 'POST').length === 1 && r.calls.filter((c) => c.path === '/api/stations').length === 2, text(r.page).slice(-200));
}

console.log('\nThis computer’s clock');
const right = world(); await right.open(); await right.wait(31 * S);
for (const skew of [-3 * H, 3 * H]) {
  const o = world({ skew }); await o.open(); await o.wait(31 * S);
  ok('three hours ' + (skew < 0 ? 'behind' : 'ahead') + ' changes no register’s age', /reported 42 seconds ago/.test(o.say('Stand A')) && text(o.top() + o.list()) === text(right.top() + right.list()), [o.say('Stand A'), o.say('Bar A')]);
}

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
