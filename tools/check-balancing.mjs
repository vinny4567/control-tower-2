// BALANCING report — POS → Reports → Balancing (Vinny 11/29: the register's Cashier Report
// balance, saved nightly to the mini, listed in the back office).
//
//     node tools/check-balancing.mjs
//
// RUN, not read: the real posBalNight / posBalMoney / posRepBalancing are lifted out of
// index.html. The money is Vinny's own paper sheet of 11/6 (IMG_5945, recorded in
// project_scheduler_tipout): 736.32 + 4035.69 = 4772.01; + 761.47 = 5533.48;
// − 3549.56 − 120.30 = 1863.62 should be; 251.52 + 2285.83 = 2537.35 counted; 673.73 left over.
// The shape is Jarvis's contract for GET /api/balance/nights (integer cents or null).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const grab = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let depth = 0, j = src.indexOf('{', src.indexOf(')', i));
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1) + '\n'; }
  }
  throw new Error('unbalanced ' + name);
};
const grabConst = (name) => {
  const i = src.indexOf('const ' + name + '=');
  if (i < 0) throw new Error('missing const ' + name);
  let depth = 0, k = i;
  for (; k < src.length; k++) {
    const ch = src[k];
    if (ch === '[' || ch === '{' || ch === '(') depth++;
    else if (ch === ']' || ch === '}' || ch === ')') depth--;
    else if (ch === ';' && depth === 0) break;
  }
  return src.slice(i, k + 1) + '\n';
};
const B = new Function(`
  // the page's own esc() — throws on a number, exactly like the real one
  function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  const posCardCss='card';
  const posRepEmpty=(m)=>'EMPTY:'+m;
  const posRepMissing=(w,t)=>'MISSING:'+w;
  ${grabConst('BAL_LINES')}${grabConst('BAL_VERDICT')}
  ${grab('posBalNight')}${grab('posBalMoney')}${grab('posRepBalancing')}
  return {posBalNight,posBalMoney,posRepBalancing};`)();

let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };

const SHEET = { start_bar_cents: 73632, start_dine_cents: 403569, cash_cents: 76147, tips_paid_cents: 354956,
  pay_out_cents: 12030, end_bar_cents: 25152, end_dine_cents: 228583 };
const night = (extra = {}) => ({ date: '2026-11-06', saved: true, install: null, at: 1793300000000, saved_by: 'Host A', saves: 1,
  ...SHEET, bank_adds: [], pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17373 }, verdict: 'balanced', mismatch: [], ...extra });

// ── the maths, on Vinny's own sheet ──────────────────────────────────────────────────────────
{
  const c = B.posBalNight(night());
  ok('⛔ EQ1 = start bar + start dine = $4,772.01', c.eq1 === 477201);
  ok('EQ2 = EQ1 + cash = $5,533.48', c.eq2 === 553348);
  ok('⛔ EQ3 = EQ2 − tips paid − pay out = $1,863.62 (should be in the drawer)', c.eq3 === 186362);
  ok('EQ4 = ending bar + ending dine = $2,537.35 (counted)', c.eq4 === 253735);
  ok('⛔ counted − should be = $673.73, his margin figure', c.overShort === 67373);
  ok('⛔ pools summing to exactly $673.73 → BALANCED', c.owed === 67373 && c.gap === 0 && c.verdict === 'balanced');
}
ok('⛔ one cent MORE owed than left over → SHORT (the drawer holds less than is owed out)',
   B.posBalNight(night({ pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17374 } })).verdict === 'short');
ok('⛔ one cent LESS owed than left over → OVER (never balanced, never green)',
   B.posBalNight(night({ pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17372 } })).verdict === 'over');
ok('the gap is signed: short −1¢, over +1¢',
   B.posBalNight(night({ pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17374 } })).gap === -1 &&
   B.posBalNight(night({ pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17372 } })).gap === 1);

// ── bank adds ────────────────────────────────────────────────────────────────────────────────
{
  const c = B.posBalNight(night({ bank_adds: [
    { id: 'a1', cents: 10000, bank: 'bar', by: 'Mgr', note: 'more ones', at: 1, removed_at: null, removed_by: null },
    { id: 'a2', cents: 5000, bank: 'dine', by: 'Mgr', note: 'typo', at: 2, removed_at: 3, removed_by: 'Mgr' }] }));
  ok('⛔ a live bank add goes into EQ1 ($4,772.01 + $100)', c.eq1 === 487201 && c.addSum === 10000);
  ok('⛔ a REMOVED bank add does not count', c.eq3 === 196362);
  ok('…and moves the verdict: the same pools now leave the drawer $100 short of covering itself', c.overShort === 57373 && c.verdict === 'short');
}
{
  const c = B.posBalNight(night({ bank_adds: [{ id: 'a1', cents: null, bank: 'bar', by: 'Mgr', note: '', at: 1, removed_at: null, removed_by: null }] }));
  ok('⛔ a live bank add with no amount is NOT read as $0 — the night is "not filled in"', c.verdict === 'fill' && c.eq1 === null);
}

// ── null is not zero ────────────────────────────────────────────────────────────────────────
{
  const c = B.posBalNight(night({ pools: null }));
  ok('⛔ no pools saved → "not checked yet", NOT balanced (zeroes against a blank would sum to BALANCED)', c.verdict === 'unchecked' && c.owed === null);
  ok('…while the drawer maths still shows ($673.73 left over)', c.overShort === 67373);
}
ok('⛔ one pool null → not checked yet (half the tip-out is not a tip-out)',
   B.posBalNight(night({ pools: { busser_cents: 30000, bar_cents: null, runner_cents: 17373 } })).verdict === 'unchecked');
{
  const c = B.posBalNight(night({ end_dine_cents: null }));
  ok('⛔ a blank line → "not filled in", nothing computed, the missing line is named', c.verdict === 'fill' && c.overShort === null && c.missing.includes('Ending dine bank'));
}
{
  const all0 = { start_bar_cents: 0, start_dine_cents: 0, cash_cents: 0, tips_paid_cents: 0, pay_out_cents: 0, end_bar_cents: 0, end_dine_cents: 0 };
  ok('a TYPED zero is a real figure (0 ≠ null): an all-zero night with zero pools does balance',
     B.posBalNight(night({ ...all0, pools: { busser_cents: 0, bar_cents: 0, runner_cents: 0 } })).verdict === 'balanced');
}
ok('a string where cents should be is not money', B.posBalNight(night({ cash_cents: '76147' })).verdict === 'fill');
ok('a night with no save → verdict none', B.posBalNight({ date: '2026-11-07', saved: false }).verdict === 'none' && B.posBalNight(null).verdict === 'none');

// ── money format ────────────────────────────────────────────────────────────────────────────
ok('$1,863.62 with a thousands comma', B.posBalMoney(186362) === '$1,863.62');
ok('⛔ negative reads −$12.00, and zero never reads −$0.00', B.posBalMoney(-1200) === '−$12.00' && B.posBalMoney(0) === '$0.00' && B.posBalMoney(-0) === '$0.00');
ok('a fraction of a cent below zero still never reads −$0.00', B.posBalMoney(-0.4) === '$0.00');
ok('null → —', B.posBalMoney(null) === '—' && B.posBalMoney(undefined) === '—');

// ── TIPS RULE per night (mini 2da7829; Vinny 12/04: "What they walk out with at the end of the
//    night is what should be counted in the cashier report") ────────────────────────────────
// 'gross' (and missing) = balanced when Over/Short = pools; 'net' = balanced when Over/Short = 0.
const ruleChecks = (Bx) => {
  const r = {};
  r.missing = Bx.posBalNight(night());                                   // over/short 673.73 = pools
  r.gross = Bx.posBalNight(night({ tips_rule: 'gross' }));
  r.netAtPools = Bx.posBalNight(night({ tips_rule: 'net' }));            // 673.73 over under net
  r.netZero = Bx.posBalNight(night({ tips_rule: 'net', end_dine_cents: 228583 - 67373 }));
  r.netShort = Bx.posBalNight(night({ tips_rule: 'net', end_dine_cents: 228583 - 67373 - 10 }));
  r.netNoPools = Bx.posBalNight(night({ tips_rule: 'net', pools: null, end_dine_cents: 228583 - 67373 }));
  r.netBlank = Bx.posBalNight(night({ tips_rule: 'net', cash_cents: null }));
  r.odd = Bx.posBalNight(night({ tips_rule: 'half' }));
  r.html = Bx.posRepBalancing({ balance: { nights: [night({ date: '2026-12-05', tips_rule: 'net', end_dine_cents: 228583 - 67373 }), night({ date: '2026-12-04', tips_rule: 'half' })] } });
  return r;
};
const ruleOk = (r) => [
  ['missing tips_rule = gross: Over/Short $673.73 = pools → BALANCED', r.missing.verdict === 'balanced' && r.missing.owed === 67373],
  ["'gross' → same as today: BALANCED at the pools", r.gross.verdict === 'balanced' && r.gross.gap === 0],
  ["⛔ 'net' with Over/Short $673.73 → OVER by $673.73 (nothing is owed out of the drawer)", r.netAtPools.verdict === 'over' && r.netAtPools.gap === 67373 && r.netAtPools.owed === 0],
  ["⛔ 'net' with Over/Short $0 → BALANCED", r.netZero.verdict === 'balanced' && r.netZero.gap === 0],
  ["'net' 10¢ under → SHORT", r.netShort.verdict === 'short' && r.netShort.gap === -10],
  ["'net' needs no pools — none saved is still judged (BALANCED)", r.netNoPools.verdict === 'balanced'],
  ["'net' with a blank line is still 'not filled in', never BALANCED", r.netBlank.verdict === 'fill'],
  ['⛔ an unknown tips_rule is NOT judged (not checked yet), never guessed', r.odd.verdict === 'unchecked' && r.odd.gap === null],
  ["the net night's sheet says the drawer owes nothing, and shows no pool lines", (() => { const h = r.html.slice(r.html.indexOf('2026-12-05'), r.html.indexOf('2026-12-04')); return /drawer owes nothing/.test(h) && !/Busser pool/.test(h); })()],
  ['the unknown-rule night says why it is not judged, rule name escaped', /tips rule this page doesn’t know \(“half”\)/.test(r.html)],
];
for (const [name, c] of ruleOk(ruleChecks(B))) ok(name, c);
{
  const mk = (code) => new Function(`
    function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
    const posCardCss='card';const posRepEmpty=(m)=>'EMPTY:'+m;const posRepMissing=(w,t)=>'MISSING:'+w;
    ${grabConst('BAL_LINES')}${grabConst('BAL_VERDICT')}${code}
    return {posBalNight,posBalMoney,posRepBalancing};`)();
  const base = grab('posBalNight') + grab('posBalMoney') + grab('posRepBalancing');
  const MUT = [
    ['net judged like gross', "if(out.rule==='net'){", "if(false){"],
    ['every night judged as net', "if(out.rule==='net'){", "if(true){"],
    ['missing rule = net', "out.rule=(tr==null)?'gross':tr;", "out.rule=(tr==null)?'net':tr;"],
    ['unknown rule guessed as gross', "if(tr!=null&&tr!=='gross'&&tr!=='net'){", "if(false){"],
    ['net still owes the pools', "out.owed=0;out.gap=out.overShort;", "out.owed=67373;out.gap=out.overShort-67373;"],
  ];
  let killed = 0;
  for (const [name, a, b] of MUT) {
    if (!base.includes(a)) { bad++; console.log('  FAIL  mutant anchor missing: ' + name); continue; }
    let red; try { red = ruleOk(ruleChecks(mk(base.replace(a, b)))).some(([, c]) => !c); } catch (e) { red = null; }
    if (red === true) killed++; else bad++;
    console.log((red === true ? '  ok  ' : '  FAIL') + '  tips-rule mutant killed: ' + name + (red === null ? ' (crashed — not counted)' : ''));
  }
  console.log(`  ${killed}/${MUT.length} tips-rule mutants killed`);
}

// ── the report ──────────────────────────────────────────────────────────────────────────────
ok('a mini without the endpoint (404 → null) says "not served yet", never "empty"', /^MISSING:/.test(B.posRepBalancing({ balance: null })));
{
  const html = B.posRepBalancing({ balance: { ok: true, from: '2026-11-05', to: '2026-11-08', nights: [
    night({ date: '2026-11-06' }),
    { date: '2026-11-07', saved: false },
    night({ date: '2026-11-08', pools: { busser_cents: 30000, bar_cents: 20000, runner_cents: 17374 }, verdict: 'balanced', mismatch: ['cash_cents'], saves: 3 }),
    night({ date: '2026-11-05', pools: null, verdict: 'unchecked', saved_by: '<b>x</b>' }),
  ] } });
  const i6 = html.indexOf('2026-11-06'), i7 = html.indexOf('2026-11-07'), i8 = html.indexOf('2026-11-08'), i5 = html.indexOf('2026-11-05');
  ok('⛔ newest night first', i8 >= 0 && i8 < i7 && i7 < i6 && i6 < i5);
  ok('⛔ the night with NO save is still a row, saying so', i7 >= 0 && html.slice(i7, i7 + 400).includes('no balance saved'));
  ok('the tally counts each kind', /1 BALANCED/.test(html) && /1 SHORT/.test(html) && /1 not checked yet/.test(html) && /1 no balance saved/.test(html));
  const n8 = html.slice(i8, i7);
  ok('⛔ the register\'s own verdict is shown when it DISAGREES with the recompute', /register called this night “balanced”/.test(n8));
  ok('⛔ a mismatch gets its marker and names the line', /⚠/.test(n8) && /cash_cents/.test(n8));
  ok('⛔ …and the marker is on the ROW itself, visible without opening the night', /⚠/.test(n8.slice(0, n8.indexOf('</summary>'))));
  ok('recounts are shown ("counted 3 times")', /counted 3 times/.test(n8));
  const n6 = html.slice(i6, i5);
  ok('the sheet carries every Equals line ($4,772.01 / $5,533.48 / $1,863.62 / $2,537.35)', ['$4,772.01', '$5,533.48', '$1,863.62', '$2,537.35'].every((m) => n6.includes(m)));
  ok('…no "register called" note when the two agree', !/register called/.test(n6));
  ok('⛔ names are escaped (saved_by "<b>x</b>" never becomes markup)', !html.includes('<b>x</b>') && html.includes('&lt;b&gt;x&lt;/b&gt;'));
}
{
  // the real esc() throws on a number — every numeric field must be wrapped, or the WHOLE report dies
  let threw = null;
  try { B.posRepBalancing({ balance: { nights: [night({ date: 20261106, saved_by: 7, saves: 2, mismatch: [5],
    bank_adds: [{ id: 1, cents: 100, bank: 2, by: 3, note: 4, at: 1, removed_at: 2, removed_by: 9 }] })] } }); } catch (e) { threw = e; }
  ok('⛔ numbers where strings are expected do not crash the report (esc() throws on a number)', threw === null);
}
ok('an empty range says so', /^EMPTY:/.test(B.posRepBalancing({ balance: { nights: [] } })));

// ── wired in ────────────────────────────────────────────────────────────────────────────────
ok('listed as "Balancing" right after "Nightly cash count"', /\{ k:'nights',\s+name:'Nightly cash count' \},\n\s+\{ k:'balancing', name:'Balancing' \}/.test(src));
ok('⛔ fetches /api/balance/nights, and only that', /balancing:\['balance'\]/.test(src) && /balance:'\/api\/balance\/nights'/.test(src));
ok('the loader keeps the payload (and a 404 stays null)', /balance:got\.balance!==undefined\?got\.balance:null/.test(src));
ok('rendered by posRepBalancing', /balancing:posRepBalancing/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
