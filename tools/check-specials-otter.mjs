// SEND TO OTTER — Vinny, 12/07/26: "setup a send to otter button at the bottom here that
// automatically does what you just did. Take the old ones out of the rotation and add the new"
// + "Yes, auto-publish".
//
//     node tools/check-specials-otter.mjs
//
// The page never talks to Otter: it saves the rotation, READS IT BACK from the store, writes a
// one-shot job (ct_otter_job) and watches the mini's ct_otter_status. RUN against a fake store.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const grab = (name) => {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('missing ' + name);
  let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
  throw new Error('unbalanced ' + name);
};
const grabA = (name) => (src.slice(src.indexOf('function ' + name + '(') - 6, src.indexOf('function ' + name + '(')) === 'async ' ? 'async ' : '') + grab(name);
const line = (start) => { const i = src.indexOf(start); if (i < 0) throw new Error('missing ' + start); return src.slice(i, src.indexOf('\n', i)); };
const tick = () => new Promise((r) => setImmediate(r));

function page({ token = 'T', confirmYes = true, storeLags = 0, storeNeverLands = false, draft, on = true } = {}) {
  const store = { ct_specials: null, ct_otter_status: null }, pushes = [], timers = [], confirms = [];
  let gets = 0, renders = 0;
  const d = draft || { rid: null, from: '2026-12-08', to: '2026-12-21', label: 'December 8 - 21', labelHand: false,
    apps: [{ name: 'Meatballs & Burrata', desc: 'x', price: '16.95' }], entrees: [{ name: 'Veal Angeli', desc: 'y', price: '29.95' }],
    soups: [{ name: 'Clam Chowder', price: '5.95' }] };
  const spS = { db: { items: {}, rotations: {} }, draft: d, otter: { status: null, job: null, sending: false, msg: '', bad: false, timer: null }, status: '', statusBad: false };
  const env = {
    spS, store, pushes, timers, confirms,
    ON: on,
    KV_TOKEN: () => token,
    kvFailed: (r) => r === 'FAIL',
    kvGet: async (k) => { gets++; if (k === 'ct_specials') { if (storeNeverLands || gets <= storeLags) return { v: { rotations: {} } }; return { v: store.ct_specials }; } return { v: store[k] }; },
    kvPush: (k, v, at) => { pushes.push({ k, v, at }); },
    kvFlushNow: () => { for (const p of pushes.filter((x) => !x.sent)) { p.sent = true; store[p.k] = JSON.parse(JSON.stringify(p.v)); } },
    confirm: (t) => { confirms.push(t); return confirmYes; },
    spRender: () => { renders++; },
    spDraft: () => d,
    spStatus: (t, b) => { spS.status = t; spS.statusBad = !!b; },
    spSaveRotation: (dd) => { const rid = dd.rid || 'r-1'; spS.db.rotations[rid] = { id: rid, at: 1000, apps: dd.apps, entrees: dd.entrees }; dd.rid = rid; pushes.push({ k: 'ct_specials', v: spS.db, at: 1000 }); return rid; },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
  };
  const names = Object.keys(env);
  const w = new Function(...names, `
    function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    const spBtn=()=>'';
    ${grab('spPrice')} ${grab('spDelivery')} ${grab('spMenu')} ${grab('spProblems')}
    const SP_OTTER_ON=ON;
    ${line('const SP_OTTER_POLL_MS=')}
    ${grab('spOtterLight')} ${grab('spOtterConfirmText')} ${grab('spOtterResult')} ${grabA('spOtterStatusPull')}
    ${grab('spOtterWatch')} ${grabA('spOtterSend')} ${grab('spOtterHTML')}
    return { spOtterLight, spOtterConfirmText, spOtterResult, spOtterWatch, spOtterSend, spOtterHTML };`)(...names.map((n) => env[n]));
  // run timers for real (the waits inside spOtterSend, and the 5s status poll) — one at a time
  const runTimer = async () => { const t = timers.shift(); if (t) { await t.fn(); await tick(); } return t; };
  return { w, env, spS, store, pushes, timers, confirms, runTimer, d, renders: () => renders };
}
// spOtterSend awaits real `new Promise(r=>setTimeout(r,…))` — drive those through our fake timers
async function drive(p, until, max = 40) { for (let i = 0; i < max && !until(); i++) { await tick(); if (p.timers.length) await p.runTimer(); } }

// ── the light ────────────────────────────────────────────────────────────────────────────
{ const p = page(); const now = 1e13;
  ok('green: signed in and checked within 30h', p.w.spOtterLight({ signedIn: true, checkedAt: now - 3600e3 }, now).ok);
  ok('red: signed in but not checked for 31h', !p.w.spOtterLight({ signedIn: true, checkedAt: now - 31 * 3600e3 }, now).ok);
  ok('red: signed out', !p.w.spOtterLight({ signedIn: false, checkedAt: now }, now).ok);
  ok('red (unknown): no status at all, with the sign-in hint', !p.w.spOtterLight(null, now).ok && /sign in there once/.test(p.w.spOtterLight(null, now).text)); }

// ── the confirm text ─────────────────────────────────────────────────────────────────────
{ const p = page(); const t = p.w.spOtterConfirmText(p.d);
  ok('confirm lists each dish with price AND delivery (menu + 26%, half-up)', /Meatballs & Burrata — \$16\.95 \/ delivery \$21\.36/.test(t) && /Veal Angeli — \$29\.95 \/ delivery \$37\.74/.test(t));
  ok('…says soups are skipped', /Soups are skipped/.test(t));
  ok('…warns the rest go off, and where it publishes (not ezCater)', /aren’t in this list will be turned off/.test(t) && /Direct, DoorDash, Grubhub, Uber Eats \(not ezCater\)/.test(t)); }

// ── reading the mini's status ────────────────────────────────────────────────────────────
{ const p = page(); const job = { id: 'j1' };
  ok('a status about ANOTHER job is not ours (still waiting)', p.w.spOtterResult({ jobId: 'j0', state: 'done' }, job) === null);
  ok('running → not done yet', p.w.spOtterResult({ jobId: 'j1', state: 'running' }, job).done === false);
  const done = p.w.spOtterResult({ jobId: 'j1', state: 'done', summary: { on: ['A', 'B'], off: ['C'], missing: [] , published: { ok: true } } }, job);
  ok('done → "Sent ✓ — on: … off: …"', done.done && !done.bad && done.msg === 'Sent ✓ — on: A, B · off: C.');
  const miss = p.w.spOtterResult({ jobId: 'j1', state: 'done', summary: { on: ['A'], off: [], missing: ['New Dish'] } }, job);
  ok('missing dishes are carried out to the yellow box (a send, not an error)', !miss.bad && miss.missing[0] === 'New Dish');
  for (const st of ['failed', 'refused', 'signed_out', 'busy']) {
    const r = p.w.spOtterResult({ jobId: 'j1', state: st, error: 'ERR ' + st }, job);
    ok(`${st} → the mini's error verbatim, in red`, r.done && r.bad && r.msg === 'ERR ' + st);
  }
  const pubCount = p.w.spOtterResult({ jobId: 'j1', state: 'done', summary: { on: ['A'], off: [], missing: [], published: { ok: 4, failed: 0 } } }, job);
  ok('published.ok is a channel COUNT, never read as a failure', !pubCount.bad && pubCount.note === '' && !/Publish/.test(pubCount.msg));
  const slow = p.w.spOtterResult({ jobId: 'j1', state: 'done', note: 'saved; publish still finishing on 2 channel(s)', summary: { on: ['A'], off: [], missing: [] } }, job);
  ok('a "publish still finishing" note on a done is carried through', !slow.bad && slow.note === 'saved; publish still finishing on 2 channel(s)'); }
{ const p = page(); p.spS.otter.msg = 'Sent ✓ — on: A · off: none.'; p.spS.otter.note = 'saved; publish still finishing on 2 channel(s)';
  ok('…and shown in YELLOW under the result', /color:#fbbf24">⚠ saved; publish still finishing on 2 channel\(s\)</.test(p.w.spOtterHTML())); }

// ── the send ─────────────────────────────────────────────────────────────────────────────
{ const p = page({ confirmYes: false }); p.w.spOtterSend(); await drive(p, () => false, 6);
  ok('⛔ cancel on the confirm → nothing saved, nothing sent', p.pushes.length === 0 && p.confirms.length === 1); }
{ const p = page({ token: '' }); p.w.spOtterSend(); await drive(p, () => false, 6);
  ok('no sync key → refuses before asking, says why', p.confirms.length === 0 && p.pushes.length === 0 && /no sync key/.test(p.spS.otter.msg)); }
{ const p = page({ draft: { rid: null, from: '', to: '', label: '', apps: [], entrees: [], soups: [] } }); p.w.spOtterSend(); await drive(p, () => false, 6);
  ok('an unfinished rotation (no dates, no dishes) is refused before asking', p.confirms.length === 0 && p.pushes.length === 0 && p.spS.statusBad); }
{ const p = page({ storeLags: 2 });
  const run = p.w.spOtterSend(); await drive(p, () => p.pushes.some((x) => x.k === 'ct_otter_job')); await run;
  const job = p.pushes.find((x) => x.k === 'ct_otter_job');
  const iSpec = p.pushes.findIndex((x) => x.k === 'ct_specials'), iJob = p.pushes.findIndex((x) => x.k === 'ct_otter_job');
  ok('the rotation is saved first, the job after it', iSpec > -1 && iJob > iSpec);
  ok('…and the job waited until the STORE had the rotation (read back, not assumed)', p.store.ct_otter_job && p.store.ct_otter_job.rid === 'r-1');
  ok('job shape: {id:"j<ms>", rid, at, by:"wt"} and no dry flag', job && /^j\d+$/.test(job.v.id) && job.v.rid === 'r-1' && typeof job.v.at === 'number' && job.v.by === 'wt' && !('dry' in job.v));
  ok('the button is now busy (one job at a time)', p.spS.otter.job && p.spS.otter.job.id === job.v.id && /disabled/.test(p.w.spOtterHTML()));
  const nConfirm = p.confirms.length, nJobs = p.pushes.filter((x) => x.k === 'ct_otter_job').length;
  p.w.spOtterSend(); await tick();
  ok('⛔ a second click while a job is in flight is ignored (no second confirm, no second job)', p.confirms.length === nConfirm && p.pushes.filter((x) => x.k === 'ct_otter_job').length === nJobs);

  // the mini answers
  p.store.ct_otter_status = { jobId: 'j-old', state: 'done', summary: { on: ['Old'] } };
  await p.runTimer();
  ok('an old job’s "done" is not taken as ours — still waiting', p.spS.otter.job && /Waiting for the mini/.test(p.spS.otter.msg));
  p.store.ct_otter_status = { jobId: job.v.id, state: 'running', log: ['12:00:01 publishing'] };
  await p.runTimer();
  ok('running shows the latest log line', /publishing/.test(p.spS.otter.msg) && p.spS.otter.job);
  p.store.ct_otter_status = { jobId: job.v.id, state: 'done', note: 'saved; publish still finishing on 1 channel(s)', summary: { on: ['Meatballs with Burrata', 'Veal Angeli'], off: ['Old Dish'], missing: [], published: { ok: 3, failed: 0 } } };
  await p.runTimer();
  ok('done → "Sent ✓", the button frees up, polling stops', /^Sent ✓ — on: Meatballs with Burrata, Veal Angeli · off: Old Dish\.$/.test(p.spS.otter.msg) && !p.spS.otter.job && p.timers.length === 0);
  ok('…and the mini’s note lands on screen (yellow)', p.spS.otter.note === 'saved; publish still finishing on 1 channel(s)' && /#fbbf24">⚠ saved; publish still finishing/.test(p.w.spOtterHTML()));
}
{ const p = page({ storeNeverLands: true });
  const run = p.w.spOtterSend(); await drive(p, () => !p.spS.otter.sending && p.timers.length === 0, 60); await run;
  ok('⛔ the rotation never reached the store → NO job is written, and it says so', !p.pushes.some((x) => x.k === 'ct_otter_job') && p.spS.otter.bad && /didn’t reach the store/.test(p.spS.otter.msg)); }
{ const p = page();
  p.spS.otter.job = { id: 'j9', at: Date.now() - 7 * 60 * 1000 };
  p.w.spOtterWatch();
  ok('gives up after 6 minutes and says to check Otter before sending again', !p.spS.otter.job && p.spS.otter.bad && /6 minutes/.test(p.spS.otter.msg)); }
{ const p = page();
  p.spS.otter.missing = ['Brand New Dish']; const h = p.w.spOtterHTML();
  ok('missing dishes are shown prominently', /Not in Otter yet — add by hand: Brand New Dish/.test(h)); }

// ── the off switch (shelved once on 12/07, then turned back on) ─────────────────────────────────────────────────────────────────────
ok('▶ back ON (Vinny 12/07 "Yes, turn it on")', /const SP_OTTER_ON=true;/.test(src));
{ const p = page({ on: false });
  ok('…so the panel is not drawn at all', p.w.spOtterHTML() === '');
  p.w.spOtterSend(); await drive(p, () => false, 6);
  ok('…and a send does nothing: no confirm, no save, no job', p.confirms.length === 0 && p.pushes.length === 0); }
ok('…and the tab does not poll the mini’s status while shelved', /if\(SP_OTTER_ON&&!spS\.otter\.job\)spOtterStatusPull\(\)/.test(src));
ok('the status poll interval is 5s and the give-up is 6 min', /SP_OTTER_POLL_MS=5000, SP_OTTER_GIVEUP_MS=6\*60\*1000/.test(src));
ok('the button sits under "Review before printing"', /Review before printing<\/button>\n    <\/div>\$\{rev\}\$\{spOtterHTML\(\)\}/.test(src));
ok('⛔ nothing in the Specials tab calls Otter directly', !/tryotter|otter\.com|api\.otter/i.test(src.slice(src.indexOf('// ── SEND TO OTTER'), src.indexOf('// ── PDF ──'))));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
