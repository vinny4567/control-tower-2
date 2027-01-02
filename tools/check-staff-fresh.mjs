// A JOB GIVEN ON A REGISTER SHOWS ON THE STAFF SHEET, AND AN OPEN SHEET CAN'T TAKE IT OFF — Vinny, 1/1/27:
// "when i add jobs from the register i need those to be reflected on the staff sheet."
//
//     node tools/check-staff-fresh.mjs
//
// The page read the staff list once per page load. A sheet left open kept the old jobs, and because jobs, pay and
// register settings are saved WHOLE, its next change put the old ones back over what a register had given since.
//
// The real page functions run here against a made-up register that saves the way the real one does (the list, the
// pay and the settings sent REPLACE what was there), and that a second device changes while the sheet is open.
// Made-up people only.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = (x) => JSON.parse(JSON.stringify(x));
process.on('unhandledRejection', (e) => ok('nothing on the page throws: ' + e.message, false));
const turn = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

// A function of the page, or '' when this page has none by that name (so an older page fails by its answers).
const grab = (name) => {
  let i = src.indexOf('async function ' + name + '(');
  if (i === -1) i = src.indexOf('function ' + name + '(');
  if (i === -1) return '';
  let depth = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}' && --depth === 0) return src.slice(i, k + 1) + '\n';
  }
  return '';
};
const line = (re) => (src.match(re) || [''])[0] + '\n';

const cleanPositions = (v) => [...new Set(v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()))];
const cleanRates = (v) => Object.fromEntries(Object.entries(v).filter(([, x]) => Number(x) > 0).map(([k, x]) => [k, Number(x)]));

const PAGE = ['staffStdJob', 'staffHolds', 'staffPositionsWith', 'staffRealRates', 'staffRegisterPatch', 'staffPidToPerson', 'staffJobs', 'staffTouch',
  'staffStripPersonal', 'staffSave', 'staffLoad', 'staffPutCopy', 'staffLookCopy', 'staffWriteOp', 'staffEdit', 'staffAddJob', 'staffDelPersonJob', 'staffBulkJob', 'staffSetJobRate',
  'staffAddJobRow', 'staffDelJobRow', 'staffSetPin', 'staffRestore', 'staffRetiredList', 'staffRetireRoles',
  'staffPut', 'staffAsk', 'staffAskNow', 'staffFresh', 'staffWithoutJob', 'staffBusy', 'staffLookTick', 'staffLook'].map(grab).join('');
const LINES = [/const STAFF_JOBS=\[[^\]]+\];/, /const staffJobCanon=[^\n]+/, /const staffJobKey=[^\n]+/, /const PRIV_RETIRED=[^\n]+/,
  /let staffAsked=[^\n]+/, /const staffSays=[^\n]+/, /const staffShowing=[^\n]+/, /const STAFF_LOOK_MS=[^\n]+/, /let staffLookAt=[^\n]+/].map(line).join('');

// ── the made-up register, and a page that has just opened on it ─────────────────────────────────────────────
async function open(people = {}, { jobs = {}, sec = 'staff', up = true, cloud = null, srv = 'https://mini.test' } = {}) {
  const W = { now: 1_800_000_000_000, alerts: [], confirms: [], draws: [], sent: [], asked: 0, local: 0, pushes: 0, cloudReads: 0, waits: [], timers: [], signups: [], answers: () => true };
  const mini = W.mini = { rows: {}, jobs: copy(jobs), up, says: null, refuse: null };
  for (const [name, p] of Object.entries(people)) {
    const key = name.toLowerCase();
    mini.rows[key] = { key, pid: 'pid-' + key.replace(/ /g, '-'), name, positions: [], rates: {}, register: {}, ...copy(p) };
  }
  W.row = (name) => mini.rows[name.toLowerCase()];
  // what a second device does: the register's own screen, or another Watch Tower
  W.gives = (name, job) => { W.row(name).positions.push(job); };
  W.takes = (name, job) => { const r = W.row(name); r.positions = r.positions.filter((j) => j !== job); };
  const answer = (path, o) => {
    if (!mini.up) throw new Error('Load failed');
    if (mini.says) return { ok: false, status: mini.says, body: {} };
    if (path === '/api/people/projection') { W.asked++; return { ok: true, status: 200, body: { ok: true, staff: copy({ people: mini.rows, jobs: mini.jobs, aliases: {}, at: W.now }) } }; }
    const b = JSON.parse(o.body);
    W.sent.push({ path, ...b });
    if (path !== '/api/people/write') return { ok: true, status: 200, body: path === '/api/employees/pin' ? { ok: true, id: 77, role: b.role } : { ok: true } };
    if (mini.refuse) return { ok: false, status: 400, body: { error: mini.refuse } };
    if (b.op === 'jobs') { mini.jobs = b.jobs; return { ok: true, status: 200, body: { ok: true } }; }
    const r = Object.values(mini.rows).find((x) => x.pid === b.pid), pt = b.patch || {};
    if (!r) return { ok: false, status: 404, body: { error: 'no such person' } };
    if (b.op === 'status') { if (b.status === 'active') delete r.removed; else r.removed = { at: 1 }; }
    if (pt.positions !== undefined) r.positions = cleanPositions(pt.positions);
    if (pt.rates !== undefined) r.rates = cleanRates(pt.rates);
    if (pt.register !== undefined) { const id = r.register.emp_id; r.register = { ...pt.register }; if (!('emp_id' in pt.register) && id != null) r.register.emp_id = id; }
    return { ok: true, status: 200, body: { ok: true } };
  };
  // W.hold = true keeps the answers back until W.let(): an answer is made when it is asked for, and lands when let go
  const net = async (path, o) => {
    let a, err; try { a = answer(path, o); } catch (e) { err = e; }
    if (W.hold) await new Promise((go, stop) => { W.waits.push(go); if (o && o.signal) o.signal.addEventListener('abort', () => stop(new Error('aborted'))); });
    if (err) throw err;
    return a;
  };
  W.let = async () => { W.waits.splice(0).forEach((f) => f()); await turn(); };

  // the page: what is on it, what somebody is typing in, and what gets drawn
  const boxes = W.boxes = { 'staff-body': [], 'jobrates-body': [] };
  const el = W.el = {};
  const listeners = {};
  const sheet = { '#sbj-job': { value: '' }, '#sbj-q': { value: '', focus() {} }, '#sbj-list': { innerHTML: '' }, '#sbj-count': { textContent: '' } };
  const wrap = { style: {}, set innerHTML(v) {}, querySelector: (q) => sheet[q], addEventListener: (t, f) => { listeners[t] = f; }, remove() { delete el['sbj-list']; } };
  const document = W.doc = { hidden: false, activeElement: null, createElement: () => wrap, addEventListener() {}, removeEventListener() {},
    body: { appendChild() { el['sbj-list'] = sheet['#sbj-list']; } },
    getElementById: (id) => el[id] || (boxes[id] ? { querySelectorAll: () => boxes[id] } : null) };
  const env = {
    document, W, posS: { srv, sec }, tab: { now: 4 }, staffPendingS: { err: '' }, staffPendingLoad: (force) => { W.signups.push(force); },
    alert: (m) => { W.alerts.push(m); }, confirm: (m) => { W.confirms.push(m); return W.answers(m); }, prompt: () => null,
    setTimeout: (f, ms) => { W.timers.push({ f, ms, on: true }); return W.timers.length; }, clearTimeout: (n) => { if (W.timers[n - 1]) W.timers[n - 1].on = false; },
    Date: { now: () => W.now }, localStorage: { getItem: () => null, setItem() {} },
    posFetch: (base, path, o) => net(path, o), posSrv: (path, o) => { W.local++; return net(path, o); },
    kvGet: async () => { W.cloudReads++; await W.onCloud?.(); return cloud ? { v: copy(cloud) } : null; }, kvPush: () => { W.pushes++; },
    drew: (what, S) => { W.draws.push(what); W.shown = copy({ people: S.people, jobs: S.jobs, readOnly: !!S.readOnly }); },
  };
  W.env = env;
  new Function(...Object.keys(env), 'out', `
    const POS=4,STAFF_KEY='ct_staff',STAFF_DEPARTMENTS=[],posInput='',POS_ROLES={};
    let staffResyncTimer=null,staffS={people:{},jobs:{},at:0,loaded:false};
    Object.defineProperty(globalThis,'activeTab',{configurable:true,get:()=>tab.now});
    ${LINES}
    const esc=(s)=>String(s==null?'':s),staffByFirst=(a,b)=>a.name.localeCompare(b.name),staffAllJobNames=()=>STAFF_JOBS.slice();
    const posAuthNote=()=>'⚠ this device has no back-office key',tipsActive=()=>false,tipsRedraw=()=>{},staffStripSignin=()=>{},privRefresh=()=>{};
    const staffRefresh=()=>drew('staff',staffS),posJobRatesRefresh=()=>drew('jobrates',staffS),staffRedrawAll=()=>drew('all',staffS);
    const staffRefreshNotes=()=>{},staffRedraw=()=>drew('staff',staffS),staffScheduleAppNote=()=>'',staffPushPaychex=async()=>true;
    const staffReconcileJobNums=()=>{W.reconciled=(W.reconciled||0)+1;};
    const staffPushRegister=async(p,what)=>{W.sent.push({path:'push '+what,pid:p.pid,role:p.register.role,drawer:p.register.drawer});return true;};
    ${PAGE}
    Object.assign(out,{S:()=>staffS,load:staffLoad,add:staffAddJob,del:staffDelPersonJob,edit:staffEdit,bulk:staffBulkJob,rate:staffSetJobRate,
      addRow:staffAddJobRow,delRow:staffDelJobRow,pin:staffSetPin,restore:staffRestore,retire:staffRetireRoles,
      tick:typeof staffLookTick==='function'?staffLookTick:()=>{}});
  `)(...Object.values(env), W);
  await W.load();
  await turn();
  W.draws.length = 0;
  // a second goes by (the page runs its look every second), and whatever was asked is answered
  W.secs = async (n) => { for (let i = 0; i < n; i++) { W.now += 1000; W.tick(); await turn(); } };
  W.saves = () => W.sent.filter((s) => s.path === '/api/people/write');
  // somebody's jobs as the sheet last drew them
  W.on = (name) => W.shown?.people[name.toLowerCase()]?.positions ?? null;
  W.addJob = async (name, job) => { el['staff-job-' + name.toLowerCase().replace(/[^a-z0-9]/gi, '_')] = { value: job }; await W.add(name.toLowerCase()); await turn(); };
  W.many = async (job, ticks) => {
    W.bulk(); sheet['#sbj-job'].value = job;
    listeners.change({ target: { id: 'sbj-job', closest: () => null } });
    for (const [n, on] of Object.entries(ticks)) listeners.change({ target: { id: '', closest: () => ({ dataset: { k: n.toLowerCase() }, checked: on }) } });
    return async () => { listeners.click({ target: { closest: () => ({ dataset: { a: 'yes' } }) } }); await turn(60); };
  };
  return W;
}
const ANN = 'Ann Testhand', BOB = 'Bob Testhand', CAL = 'Cal Testhand';
const box = (value, was = value, more = {}) => ({ tagName: 'INPUT', type: 'text', value, defaultValue: was, ...more });
const pick = (chosen, drawn = 0) => ({ tagName: 'SELECT', selectedIndex: chosen, options: [0, 1, 2].map((i) => ({ defaultSelected: i === drawn && drawn > 0 })) });

// ── 1. A CHANGE ON A SHEET THAT WAS ALREADY OPEN KEEPS WHAT A REGISTER GAVE SINCE ─────────────────────────────
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.gives(ANN, 'Busser'); W.gives(ANN, 'Host');
  await W.addJob(ANN, 'Food Runner');
  ok('⛔ adding a job on an open sheet keeps the two a register gave since', same(W.row(ANN).positions, ['Server', 'Busser', 'Host', 'Food Runner']));
  ok('…and the sheet shows all four', same(W.S().people['ann testhand'].positions, ['Server', 'Busser', 'Host', 'Food Runner']));
  ok('…with one save, and nothing said', W.saves().length === 1 && !W.alerts.length);
}
{
  const W = await open({ [ANN]: { positions: ['Server', 'Cook'], rates: { Server: 11, Cook: 20 } } });
  W.gives(ANN, 'Busser'); W.row(ANN).rates.Busser = 13;
  await W.del('ann testhand', 'Cook');
  ok('⛔ taking a job off keeps the job a register gave since', same(W.row(ANN).positions, ['Server', 'Busser']));
  ok('…its own pay goes with it, and no other pay', same(W.row(ANN).rates, { Server: 11, Busser: 13 }));
}
{
  const W = await open({ [ANN]: { positions: ['Server'], rates: { Server: 11 } } });
  W.gives(ANN, 'Busser'); W.row(ANN).rates.Busser = 13;
  await W.edit('ann testhand', 'rate:Server', '12.5');
  ok('⛔ a typed pay rate keeps the pay typed on another device since', same(W.row(ANN).rates, { Server: 12.5, Busser: 13 }));
  ok('…and the job given since', same(W.row(ANN).positions, ['Server', 'Busser']) && !('positions' in W.saves()[0].patch));
}
{
  const W = await open({ [ANN]: { positions: [], rates: { Cook: 20 } }, [BOB]: { positions: ['Cook'], rates: { Cook: 20 } } });
  W.gives(ANN, 'Busser');
  await W.edit('ann testhand', 'rate:Cook', '21');
  ok('a pay rate for a job held only by its pay adds that job to the list as it is now', same(W.row(ANN).positions, ['Busser', 'Cook']) && W.row(ANN).rates.Cook === 21);
  W.takes(BOB, 'Cook'); W.row(BOB).rates = {};
  await W.edit('bob testhand', 'rate:Cook', '');
  ok('⛔ emptying a pay box does not give back a job a register took off', same(W.row(BOB).positions, []) && same(W.row(BOB).rates, {}));
  W.gives(BOB, 'Host'); W.row(BOB).rates.Cook = 9;
  await W.edit('bob testhand', 'rate:Cook', '');
  ok('…and still keeps a job that was held by that pay alone', same(W.row(BOB).positions, ['Host', 'Cook']) && same(W.row(BOB).rates, {}));
}
{
  const W = await open({ [ANN]: { register: { role: 'server', emp_id: 5 } } });
  W.row(ANN).register = { role: 'server', emp_id: 5, drawer: true, pin_set: true };
  await W.edit('ann testhand', 'role', 'manager');
  ok('⛔ a new class keeps the register settings changed elsewhere since', same(W.row(ANN).register, { role: 'manager', drawer: true, pin_set: true, emp_id: 5 }));
  ok('…and the register itself is told the class', W.sent.some((s) => s.path === 'push role' && s.role === 'manager'));
  await W.edit('ann testhand', 'role', '');
  ok('…no class at all is saved as none', W.row(ANN).register.role === null);
  W.row(ANN).register.role = 'host';
  await W.edit('ann testhand', 'drawer', false);
  ok('⛔ the drawer tick keeps a class changed elsewhere since', W.row(ANN).register.role === 'host' && W.row(ANN).register.drawer === false);
  await W.edit('ann testhand', 'drawer', null);
  ok('…and "by job" stays no answer, not a no', W.row(ANN).register.drawer === null);
  await W.edit('ann testhand', 'drawer', 1);
  ok('…a yes is a yes', W.row(ANN).register.drawer === true);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] }, [BOB]: { positions: ['Host'], rates: { Host: 15, Cook: 20 } }, [CAL]: { positions: ['Host'] } });
  const apply = await W.many('Host', { [ANN]: true, [BOB]: false, [CAL]: false });
  for (const n of [ANN, BOB, CAL]) W.gives(n, 'Busser');
  await apply();
  ok('⛔ a job for several people at once: what each was given since stays', same([ANN, BOB, CAL].map((n) => W.row(n).positions), [['Server', 'Busser', 'Host'], ['Busser'], ['Busser']]));
  ok('…the pay for the job taken off goes, the rest stays', same(W.row(BOB).rates, { Cook: 20 }));
  ok('…and it says what was done', W.alerts.length === 1 && /Host: 1 given, 2 removed\.$/.test(W.alerts[0]));
}
{
  const W = await open({ [ANN]: {}, [BOB]: {} });
  const apply = await W.many('Host', { [ANN]: true, [BOB]: true });
  delete W.mini.rows['ann testhand'];
  await apply();
  ok('…somebody no longer on the list is counted as not done, and the rest go on', same(W.row(BOB).positions, ['Host']) && /1 refused/.test(W.alerts.at(-1)) && W.saves().length === 1);
}
{
  const W = await open({ [ANN]: { positions: ['Juggler', 'Server'], rates: { juggler: 30, Server: 11 } }, [BOB]: { positions: ['Server'] } }, { jobs: { Juggler: { rate: 25 }, Server: { rate: 9 } }, sec: 'jobrates' });
  W.gives(BOB, 'Juggler'); W.gives(ANN, 'Busser'); W.mini.jobs.Cook = { rate: 18 };
  await W.delRow('Juggler');
  ok('⛔ a job taken off everybody: also off the one a register gave it to since', same(W.row(BOB).positions, ['Server']));
  ok('…the question counted that person too', /^2 people are on "Juggler"/.test(W.confirms[0]));
  ok('…nobody loses another job or its pay', same(W.row(ANN).positions, ['Server', 'Busser']) && same(W.row(ANN).rates, { Server: 11 }));
  ok('⛔ …and a default rate typed on another device since stays', same(W.mini.jobs, { Server: { rate: 9 }, Cook: { rate: 18 } }));
}
{
  const W = await open({ [ANN]: { positions: ['Juggler'] } }, { jobs: { Juggler: { rate: 25 } }, sec: 'jobrates' });
  W.answers = () => { W.gives(ANN, 'Busser'); W.gives(BOB_IN(W), 'Juggler'); W.mini.jobs.Cook = { rate: 18 }; return true; };
  await W.delRow('Juggler');
  ok('⛔ what changed while the question was on the screen counts as well', same(W.row(ANN).positions, ['Busser']) && same(W.row(BOB).positions, []) && same(W.mini.jobs, { Cook: { rate: 18 } }));
}
function BOB_IN(W) { W.mini.rows['bob testhand'] = { key: 'bob testhand', pid: 'pid-bob', name: BOB, positions: [], rates: {}, register: {} }; return BOB; }
{
  const W = await open({}, { jobs: { Server: { rate: 9 }, Cook: { rate: 18 }, Juggler: { rate: 25 } }, sec: 'jobrates' });
  W.mini.jobs.Host = { rate: 15 };
  await W.rate('Cook', '19');
  ok('⛔ a default rate keeps one typed on another device since', same(W.mini.jobs, { Server: { rate: 9 }, Cook: { rate: 19 }, Juggler: { rate: 25 }, Host: { rate: 15 } }));
  W.mini.jobs.Busser = { rate: 10 };
  W.el['jobrate-new'] = { value: ' Sommelier ' };
  await W.addRow();
  ok('⛔ …so does a new job row', same(Object.keys(W.mini.jobs), ['Server', 'Cook', 'Juggler', 'Host', 'Busser', 'Sommelier']) && W.el['jobrate-new'].value === '');
  W.answers = () => { W.mini.jobs.Salads = { rate: 12 }; return true; };
  await W.delRow('Cook');
  ok('⛔ …and clearing a standard job\'s rate', same(W.mini.jobs.Cook, {}) && W.mini.jobs.Salads?.rate === 12);
  W.answers = () => { W.mini.jobs.Dishwasher = { rate: 14 }; return true; };
  await W.delRow('Juggler');
  ok('⛔ …and removing a job nobody is on', !W.mini.jobs.Juggler && W.mini.jobs.Dishwasher?.rate === 14 && W.mini.jobs.Salads?.rate === 12);
  const was = copy(W.mini.jobs), n = W.saves().length;
  W.answers = () => false;
  await W.delRow('Server'); await W.delRow('Sommelier');
  ok('…a No saves nothing', same(W.mini.jobs, was) && W.saves().length === n);
}
{
  const W = await open({ [ANN]: { register: { role: 'server' } } });
  W.row(ANN).register = { role: 'manager', drawer: false };
  await W.pin('ann testhand', '4321');
  ok('⛔ a new sign-in code goes with the class they have now, not the one this page loaded', W.sent.find((s) => s.path === '/api/employees/pin').role === 'manager');
  ok('⛔ …and keeps the settings changed elsewhere since', same(W.row(ANN).register, { role: 'manager', drawer: false, pin_set: true, emp_id: 77 }));
  ok('…the code itself is in no staff save', !/4321/.test(JSON.stringify(W.saves())));
}
{
  const W = await open({ [ANN]: { removed: { at: 1 }, register: { role: 'server', emp_id: 5 } } });
  W.row(ANN).register = { role: 'server', emp_id: 5, drawer: true };
  await W.restore('ann testhand');
  ok('⛔ putting somebody back clears the class and keeps what else changed since', !W.row(ANN).removed && same(W.row(ANN).register, { role: null, drawer: true, emp_id: 5 }));
}
{
  const W = await open({ [ANN]: { register: { role: 'busser', emp_id: 5 } }, [BOB]: { register: { role: 'busser', emp_id: 6 } } });
  W.row(ANN).register.drawer = true; W.row(BOB).register.drawer = false;
  await W.retire();
  ok('⛔ the Busser class move keeps the other settings too', same([ANN, BOB].map((n) => [W.row(n).register.role, W.row(n).register.drawer]), [['server', true], ['server', false]]));
}

// ── 2. NO ANSWER FROM THE REGISTER: NOTHING IS SAVED, AND IT SAYS SO ONCE ──────────────────────────────────────
{
  const W = await open({ [ANN]: { positions: ['Server'] } }, { jobs: { Juggler: { rate: 1 } } });
  const all = async () => {
    await W.addJob(ANN, 'Host'); await W.del('ann testhand', 'Server'); await W.edit('ann testhand', 'rate:Server', '9'); await W.edit('ann testhand', 'role', 'host');
    await W.edit('ann testhand', 'drawer', true); await W.rate('Cook', '9'); await W.delRow('Juggler'); await W.pin('ann testhand', '4321');
    await (await W.many('Host', { [ANN]: true }))();
  };
  W.mini.up = false;
  await all();
  ok('⛔ the register away: nine changes tried, each says so once, none is sent', W.alerts.length === 9 && W.alerts.every((a) => a === 'Could not reach the register.\n\nNothing was changed.') && !W.saves().length && !W.sent.some((s) => s.path === '/api/employees/pin'));
  ok('…and the page stays as it was: no read-only copy, no other register looked for', !W.S().readOnly && !W.cloudReads && W.local === 1);
  W.mini.up = true; W.mini.says = 401; W.alerts.length = 0;
  await W.addJob(ANN, 'Host');
  ok('no key on this device: the key is named', same(W.alerts, ['this device has no back-office key\n\nNothing was changed.']));
  W.mini.says = 503; W.alerts.length = 0;
  await W.addJob(ANN, 'Host');
  ok('any other answer: its number', same(W.alerts, ['The register did not send its staff list (HTTP 503).\n\nNothing was changed.']) && !W.saves().length);
  W.mini.says = null;
  await W.addJob(ANN, 'Host');
  ok('and with the register back, the same press saves', same(W.row(ANN).positions, ['Server', 'Host']));
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.row(ANN).removed = { at: 1 };
  await W.addJob(ANN, 'Host');
  ok('⛔ somebody taken off the list on another device: said by name, nothing saved', !W.saves().length && same(W.alerts, ['Ann Testhand is not on the staff list any more.\n\nNothing was changed.']));
  ok('…and the sheet is drawn from the list as it is now', W.draws.length === 1 && !!W.shown?.people['ann testhand'].removed);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } }, { up: false, cloud: { people: { 'ann testhand': { key: 'ann testhand', pid: 'pid-ann-testhand', name: ANN, positions: ['Server'] } } } });
  const asked = W.asked;
  W.mini.up = true;
  await W.addJob(ANN, 'Host');
  ok('a read-only page refuses as before, in its own words, and asks nothing', !W.saves().length && W.alerts.length === 1 && /^Changes can be made at the restaurant\./.test(W.alerts[0]) && W.asked === asked);
}

// ── 3. THE SHEET KEEPS UP BY ITSELF ───────────────────────────────────────────────────────────────────────────
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.gives(ANN, 'Busser');
  await W.secs(1);
  ok('⛔ opening the sheet shows the job within a second', W.draws.length === 1 && W.draws[0] === 'staff' && same(W.on(ANN), ['Server', 'Busser']));
  const asked = W.asked;
  W.gives(ANN, 'Host');
  await W.secs(14);
  ok('…while it stays open it is not asked every second', W.asked === asked && W.draws.length === 1);
  await W.secs(1);
  ok('⛔ …a job given while it is open shows within 15 seconds', W.asked === asked + 1 && W.draws.length === 2 && same(W.on(ANN), ['Server', 'Busser', 'Host']));
  await W.secs(60);
  ok('⛔ nothing new: asked four times a minute, and drawn not once', W.asked === asked + 5 && W.draws.length === 2);
  ok('…none of it saves anything, publishes rates, or looks for another register', !W.sent.length && !W.pushes && W.local === 1 && W.reconciled === 1);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } }, { jobs: { Server: { rate: 9 } }, sec: 'jobrates' });
  await W.secs(1);
  W.mini.jobs.Cook = { rate: 18 };
  await W.secs(15);
  ok('⛔ Job rates keeps up the same way, and only its own list is drawn', same(W.draws, ['jobrates']) && W.shown?.jobs.Cook?.rate === 18);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } }, { sec: 'registers' });
  const asked = W.asked;
  await W.secs(40);
  W.env.posS.sec = 'staff'; W.env.tab.now = 2; await W.secs(40);
  W.env.tab.now = 4; W.doc.hidden = true; await W.secs(40);
  ok('another part of the POS page, another tab, or a window nobody sees: the register is not asked', W.asked === asked);
  W.gives(ANN, 'Busser'); W.doc.hidden = false;
  await W.secs(1);
  ok('⛔ coming back to it shows what changed within a second', W.asked === asked + 1 && same(W.on(ANN), ['Server', 'Busser']));
  W.env.posS.sec = 'jobrates'; W.gives(ANN, 'Host');
  W.env.posS.sec = 'registers'; await W.secs(1); W.env.posS.sec = 'staff'; await W.secs(1);
  ok('…leaving and opening it again asks again at once', W.asked === asked + 2 && same(W.on(ANN), ['Server', 'Busser', 'Host']));
  const W2 = await open({ [ANN]: {} }, { srv: '' });
  await W2.secs(40);
  ok('no register set up on this device: nothing is asked', W2.asked === 0 && !W2.alerts.length);
}

// ── 4. …AND NEVER UNDER SOMEBODY'S HANDS ───────────────────────────────────────────────────────────────────────
for (const [what, where, make, done] of [
  ['the cursor in a box', 'staff-body', () => box(''), (W) => { W.doc.activeElement = null; }],
  ['half an address typed, the cursor elsewhere', 'staff-body', () => box('12 Made-up St', ''), (W, b) => { b.value = ''; }],
  ['a job picked and not added yet', 'staff-body', () => pick(2), (W, b) => { b.selectedIndex = 0; }],
  ['another class picked than the one drawn', 'staff-body', () => pick(1, 2), (W, b) => { b.selectedIndex = 2; }],
  ['a tick changed and not saved yet', 'staff-body', () => box('on', 'on', { type: 'checkbox', checked: true, defaultChecked: false }), (W, b) => { b.checked = false; }],
  ['a pay rate half typed on Job rates', 'jobrates-body', () => box('1', ''), (W, b) => { b.value = ''; }],
  ['a new job half typed there', 'jobrates-new', () => box('Hos', ''), (W, b) => { b.value = ''; }],
]) {
  const W = await open({ [ANN]: { positions: ['Server'] } }, { sec: where === 'staff-body' ? 'staff' : 'jobrates' });
  await W.secs(1);
  const b = make(), asked = W.asked;
  W.boxes[where] = [b];
  if (/^the cursor/.test(what)) W.doc.activeElement = b;
  W.gives(ANN, 'Busser');
  await W.secs(40);
  ok(`⛔ ${what}: nothing is drawn over it, nothing is asked`, !W.draws.length && W.asked === asked);
  done(W, b);
  await W.secs(1);
  ok('…and it catches up within a second of being done', W.draws.length === 1 && same(W.on(ANN), ['Server', 'Busser']));
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.boxes['staff-body'].push(box('15', '15'), pick(0), pick(2, 2), box('on', 'on', { type: 'checkbox', checked: true, defaultChecked: true }));
  W.doc.activeElement = { tagName: 'INPUT', type: 'text', value: 'ann', defaultValue: '' };
  W.gives(ANN, 'Busser');
  await W.secs(1);
  ok('boxes as they were drawn, and the cursor in the search box above the list, hold nothing up', W.draws.length === 1);
}
for (const id of ['staff-dupes', 'staff-pending', 'staff-filldept', 'staff-carry']) {
  const W = await open({ [ANN]: {} });
  W.boxes[id] = [box('x', '')]; W.gives(ANN, 'Busser');
  await W.secs(20);
  ok(`…typing in the "${id}" card above the list counts too`, !W.draws.length);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] }, [BOB]: {} });
  await W.secs(1);
  const asked = W.asked;
  const apply = await W.many('Host', { [BOB]: true });
  W.gives(ANN, 'Busser');
  await W.secs(40);
  ok('⛔ the list for giving a job to several people is open: nothing changes behind it', !W.draws.length && W.asked === asked);
  await apply();
  await W.secs(1);
  ok('…and after Apply the sheet has both changes', same(W.S().people['ann testhand'].positions, ['Server', 'Busser']) && same(W.row(BOB).positions, ['Host']));
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.gives(ANN, 'Busser'); W.hold = true;
  W.now += 1000; W.tick(); await turn();
  const b = box('1', ''); W.boxes['staff-body'].push(b);
  await W.let();
  ok('⛔ typing that began while the register was answering is not drawn over', !W.draws.length);
  W.hold = false; b.value = '';
  await W.secs(15);
  ok('…the next look shows it', W.draws.length === 1 && same(W.on(ANN), ['Server', 'Busser']));
  W.gives(ANN, 'Host'); W.hold = true; W.now += 15000; W.tick(); await turn();
  W.env.posS.sec = 'registers'; await W.let();
  ok('…nor is a page they left in the meantime', W.draws.length === 1);
}

// ── 5. ANSWERS OUT OF ORDER, LATE, OR NOT AT ALL ───────────────────────────────────────────────────────────────
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.gives(ANN, 'Cook');
  W.hold = true; W.now += 1000; W.tick(); await turn();      // the look asks…
  const late = W.waits.splice(0);
  W.hold = false; W.gives(ANN, 'Busser'); W.mini.refuse = 'not that one';
  await W.addJob(ANN, 'Host');                                // …a change asks after it, and is refused…
  late.forEach((f) => f()); await turn();                     // …and the look's answer comes in last
  ok('⛔ of two questions, the one asked last is the one kept', same(W.S().people['ann testhand'].positions, ['Server', 'Cook', 'Busser']));
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  W.hold = true; W.now += 1000; W.tick(); await turn();      // the look asks now…
  const late = W.waits.splice(0);
  W.hold = false;
  await W.addJob(ANN, 'Host');                                // …a job is added meanwhile…
  const drawn = W.draws.length;
  late.forEach((f) => f()); await turn();                     // …and then the look's old answer comes in
  ok('⛔ an older answer never lands over a newer one', same(W.S().people['ann testhand'].positions, ['Server', 'Host']) && same(W.on(ANN), ['Server', 'Host']) && drawn >= 1);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  await W.secs(1);
  W.hold = true; await W.secs(15);
  const asked = W.asked;
  await W.secs(30);
  ok('an answer that does not come: no second question is stacked on it', W.asked === asked);
  const t = W.timers.filter((x) => x.on && x.ms === 10000);
  ok('⛔ …and it is given up after ten seconds', t.length === 1);
  t.forEach((x) => x.f()); await turn();
  W.hold = false; W.gives(ANN, 'Busser');
  await W.secs(1);
  ok('⛔ …after which the sheet keeps up again', W.draws.length === 1 && same(W.on(ANN), ['Server', 'Busser']));
  ok('…and every question that is over has stopped its clock', W.timers.some((x) => x.ms === 10000) && !W.timers.some((x) => x.on && x.ms === 10000));
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  await W.secs(1);
  W.mini.up = false; await W.secs(40); W.mini.up = true; W.mini.says = 401; await W.secs(40);
  ok('⛔ a register that is away for a moment changes nothing on the screen and says nothing', !W.draws.length && !W.alerts.length && !W.S().readOnly && !W.cloudReads && W.local === 1);
  W.mini.says = null; W.gives(ANN, 'Busser'); await W.secs(15);
  ok('…and its answer shows when it is back', W.draws.length === 1);
}
{
  const W = await open({ [ANN]: { positions: ['Server'] } });
  await W.secs(1);
  W.mini.up = false; await W.load(true);
  ok('fixture: a save went in, and then neither the register nor the last-known copy answered', W.S().readOnly && W.cloudReads === 1);
  W.mini.up = true; W.draws.length = 0;
  await W.secs(15);
  ok('⛔ …the same list again still takes the read-only line off', same(W.draws, ['all']) && W.shown && !W.shown.readOnly && !W.signups.length);
}
{
  const away = { people: { 'ann testhand': { key: 'ann testhand', pid: 'pid-ann-testhand', name: ANN, positions: ['Server'] } } };
  const W = await open({ [ANN]: { positions: ['Server'] } }, { up: false, cloud: away });
  ok('fixture: away from the restaurant the page shows the last-known copy, read-only', W.S().readOnly && W.cloudReads === 1);
  away.people['ann testhand'].positions.push('Busser');
  await W.secs(1);
  ok('⛔ opening the sheet there reads that copy again', W.cloudReads === 2 && same(W.on(ANN), ['Server', 'Busser']) && W.shown?.readOnly);
  await W.secs(60);
  ok('…once per opening, not every 15 seconds', W.cloudReads === 2);
  const reopen = async (during) => { W.env.posS.sec = 'registers'; await W.secs(2); W.env.posS.sec = 'staff'; W.onCloud = during; W.draws.length = 0; await W.secs(3); W.onCloud = null; };
  await reopen();
  ok('…and the same copy again draws nothing', W.cloudReads === 3 && !W.draws.length);
  away.people['ann testhand'].positions.push('Cook');
  const typing = box('12 Made-up St', '');
  await reopen(() => { W.boxes['staff-body'] = [typing]; });
  ok('⛔ …nor over a box they put something in while it was on its way', W.cloudReads === 4 && !W.draws.length && same(W.S().people['ann testhand'].positions, ['Server', 'Busser']));
  W.boxes['staff-body'] = [];
  await reopen(() => { W.env.posS.sec = 'registers'; });
  ok('⛔ …nor on another page they went to', W.cloudReads === 5 && !W.draws.length);
  W.env.posS.sec = 'staff';
  ok('the register was never looked for anywhere else', W.local === 1);
  W.env.staffPendingS.err = 'Could not reach the register: HTTP 502';
  let copyLands; await reopen(() => new Promise((r) => { copyLands = r; }));
  W.mini.up = true;
  await W.secs(15);
  ok('⛔ …and with the register in reach again the whole page is drawn, and it can be changed', W.draws.at(-1) === 'all' && W.shown && !W.shown.readOnly);
  ok('…with a new try at the sign-ups, whose own line said the same', same(W.signups, [true]));
  copyLands?.(); await turn();
  ok('⛔ …and a copy that only comes in now is not put over the register\'s list', same(W.S().people['ann testhand'].positions, ['Server']) && W.draws.length === 1);
  await W.addJob(ANN, 'Host');
  ok('…the change is saved on the register\'s own list', same(W.row(ANN).positions, ['Server', 'Host']));
}
{
  const W = await open({ [ANN]: { positions: ['Server'], rates: { Server: 11 } } });
  await W.secs(1);
  W.mini.refuse = 'not that one';
  await W.edit('ann testhand', 'rate:Server', '99');
  ok('fixture: a pay rate the register refuses is still on the screen just after it said so', W.shown?.people['ann testhand'].rates.Server === 99 && W.row(ANN).rates.Server === 11 && /would not take that/.test(W.alerts[0]));
  await W.secs(15);
  ok('⛔ …then the sheet shows what the register has', W.shown?.people['ann testhand'].rates.Server === 11);
  const n = W.draws.length;
  await W.secs(30);
  ok('…once', W.draws.length === n);
  W.gives(ANN, 'Busser');
  await W.addJob(ANN, 'Host');
  ok('fixture: a job the register refuses is not on the sheet, nor is the one it gave itself, yet', W.draws.length === n && W.saves().length === 2);
  await W.secs(15);
  ok('⛔ …the next look shows the one it gave', same(W.on(ANN), ['Server', 'Busser']));
}

// A whole-page draw gives the cursor back to the box with the same data-pf (posRedrawKeepScroll).
ok('the search box keeps the cursor through a whole-page draw', /<input value="\$\{esc\(staffS\.q\|\|''\)\}" data-pf="staff-q"/.test(src));
// The page really runs it, every second (comments do not count).
const code = src.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
ok('⛔ the page runs the look every second', /\nsetInterval\(staffLookTick,1000\);/.test(code));
// Every save of somebody's jobs, pay or register settings is built from a person read for it.
ok('⛔ no save builds a whole list from the copy on the page', !/patch:\{(?:positions|rates|register):(?:staffPositionsWith|staffRealRates|staffRegisterPatch)\((?:x|p),/.test(code.replace(grab('staffSetPin').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n'), '')));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
