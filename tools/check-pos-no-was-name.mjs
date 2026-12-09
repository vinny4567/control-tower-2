// POS menu editor: no grey "was <old name>" after a rename (Vinny 12/08, via Jarvis: "take out the
// was shrimp after i change the name of something"). Display only: the rename maps stay.
import { readFileSync } from 'node:fs';
let bad = 0;
const ok = (t, c) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t); };
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// code only: drop // comment lines so a note about the rule can't pass or fail it
const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
ok('⛔ no "was ${…}" old-name label anywhere in the page', !/>\s*was \$\{/.test(code));
ok('the rename maps are still read and written (posModNames, posGroupNames)',
  (code.match(/posModNames\[/g) || []).length >= 2 && (code.match(/posGroupNames\[/g) || []).length >= 2);
ok('a renamed modifier still shows its NEW name (posRowLabel)', /\$\{esc\(posRowLabel\(r\)\)\}<\/span>`/.test(code));
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
