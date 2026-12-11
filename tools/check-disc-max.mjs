// ⚠️ MONEY. A discount's ceiling from the register is honoured in the Watch Tower.
//
//     node tools/check-disc-max.mjs
//
// Birthday is a dollar amount up to $6.95 (Vinny 11/8; catalog "max": 695). The Discounts box
// used to take any figure, so it could show $10 for a discount the register caps at $6.95.
// This RUNS the real posDiscMax / posSetDiscRate from index.html against the real catalog.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cat = JSON.parse(readFileSync(new URL('../pos-catalog.json', import.meta.url), 'utf8'));
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };
const grab = (name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing ' + name);
  let d = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
  return src.slice(i, j + 1);
};
function world(catalog = cat) {
  const ctx = { alerts: [], pushes: 0 };
  new Function('ctx', 'CAT', `
    let posS={cat:CAT}, posDiscRates={};
    const alert=(m)=>ctx.alerts.push(m);
    function kvPush(){ctx.pushes++;} function posKeepScroll(f){f();} function posRedraw(){}
    ${grab('posDiscMax')}${grab('posSetDiscRate')}
    Object.assign(ctx,{max:posDiscMax,set:posSetDiscRate,rates:()=>posDiscRates});
  `)(ctx, catalog);
  return ctx;
}

const bday = cat.discounts.find((d) => d.id === 'birthday');
ok('the real catalog has Birthday as a dollar amount, max $6.95', bday && bday.kind === 'amount' && bday.max === 695, bday);

let w = world();
ok('posDiscMax reads the ceiling (695) for Birthday', w.max('birthday') === 695);
ok('…and null for a discount with no ceiling', cat.discounts.filter((d) => d.max == null).every((d) => w.max(d.id) === null));

w.set('birthday', 'amount', '6.95');
ok('$6.95 on Birthday is accepted', w.rates().birthday === 695 && !w.alerts.length);
w.set('birthday', 'amount', '5');
ok('$5.00 is accepted', w.rates().birthday === 500);
w.set('birthday', 'amount', '10');
ok('⛔ $10 on Birthday is REFUSED and the $5 stays', w.rates().birthday === 500 && w.alerts.length === 1 && /6\.95/.test(w.alerts[0]), [w.rates(), w.alerts]);
w.set('birthday', 'amount', '6.96');
ok('⛔ even a cent over ($6.96) is refused', w.rates().birthday === 500 && w.alerts.length === 2);

w = world();
const open = cat.discounts.find((d) => d.kind === 'amount' && d.max == null);
if (open) { w.set(open.id, 'amount', '50'); ok('an amount discount with NO ceiling still takes any figure', w.rates()[open.id] === 5000 && !w.alerts.length); }
w.set('calendar', 'percent', '15');
ok('a percent discount is not affected by the dollar ceiling', w.rates().calendar === 1500);
w.set('calendar', 'percent', '101');
ok('the old 100% rule still holds', w.rates().calendar === 1500 && w.alerts.length === 1);

w = world({ discounts: [{ id: 'x', kind: 'amount', max: 'junk' }, { id: 'y', kind: 'amount', max: 0 }, { id: 'z', kind: 'amount', max: -5 }] });
ok('a junk, zero or negative max is no ceiling (never blocks every figure)', ['x', 'y', 'z'].every((id) => w.max(id) === null));
w = world({ discounts: [{ id: 'p', kind: 'percent', max: 695 }] });
w.set('p', 'percent', '15');
ok('a dollar ceiling never caps a PERCENT figure (15% is 1500 hundredths, not $15)', w.rates().p === 1500 && !w.alerts.length, [w.rates(), w.alerts]);
w = world({});
ok('no catalog loaded → no ceiling, no crash', w.max('birthday') === null);

ok('the Discounts table shows "up to $X" beside a capped dollar discount', /posDiscMax\(d\.id\)!=null\?`<span[^`]*>up to \$\$\{\(posDiscMax\(d\.id\)\/100\)\.toFixed\(2\)\}<\/span>`/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
