// Vinny 12/21 "get rid of this": the amber "N discounts without a rate" box under the POS Discounts list is gone.
// It said the register refuses a discount until its rate is set — no longer true (every discount is typed at the
// register when given). The "No rate" stat tile stays; the rest of the page is untouched.
import { readFileSync } from 'node:fs';
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const page = readFileSync(new URL(process.env.PAGE || '../index.html', import.meta.url), 'utf8');
const code = page.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
ok('the amber "without a rate" box is gone', !/without a rate/.test(code) && !/refuse to take anything off until the rate is set/.test(code) && !/\$\{unset\?`<div/.test(code));
ok('the "No rate" stat tile is still there', /\$\{posStat\('No rate',String\(unset\),'rates still to be set'\)\}/.test(code));
ok('…and the discount list is followed straight by "Add a discount"', /\$\{KINDS\.map\(group\)\.join\(''\)\}\n  <\/div>\n  <div style="\$\{posCardCss\};margin-top:14px">\n    <div style="font-weight:800;font-size:15px;margin-bottom:2px">Add a discount<\/div>/.test(code));
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
