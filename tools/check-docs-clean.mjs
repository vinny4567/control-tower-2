// Docs: pasted HTML is cleaned in an INERT document, and a link or picture keeps only a safe address (WT XSS sweep 12/23,
// MEDIUM-LOW-3 — board wt-watchtower-xss part B).
//
// docsCleanHTML used to parse with document.createElement('div').innerHTML: a detached element, but THIS page's — every
// tag started loading, and a tag the cleaner throws away (an <audio>/<video>) still fired its error handler here, with the
// Watch Tower's keys in reach. A staff member pasting a customer's email or a web page into a Doc was enough. Now it
// parses with DOMParser, whose document loads, runs and fires nothing. Links keep only http(s)/mailto/tel; pictures only
// http(s), a pasted-in data:image or a blob.
//
// RUNS the real docsSafeUrl out of index.html. The inert parse itself needs a real browser — node has no HTML parser —
// so here its SHAPE is pinned (DOMParser in, the live-document parse out) and it was run in a real browser for the commit.
//     node tools/check-docs-clean.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x).slice(0, 400))); };
const brace = (from) => { const i = src.indexOf(from); if (i < 0) return ''; let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } return ''; };
const strip = (s) => s.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');

const SAFE = brace('function docsSafeUrl(kind,u){'), CLEAN = strip(brace('function docsCleanHTML(html){'));
ok('(docsSafeUrl and docsCleanHTML are where this check expects them)', !!SAFE && CLEAN.length > 200, { safe: !!SAFE, clean: CLEAN.length });
let U = () => '?';
try { U = new Function(SAFE + '\nreturn docsSafeUrl;')(); } catch (e) { ok('(docsSafeUrl loads)', false, e.message); }

console.log('\n1. a link keeps only a web, mail or phone address');
for (const [u, want] of [['https://example.test/menu', 'https://example.test/menu'], ['http://example.test', 'http://example.test'], ['mailto:events@example.test', 'mailto:events@example.test'],
  ['tel:7085550100', 'tel:7085550100'], ['HTTPS://EXAMPLE.TEST', 'HTTPS://EXAMPLE.TEST'], ['  https://example.test/a  ', 'https://example.test/a']])
  ok('kept: ' + JSON.stringify(u), U('href', u) === want, U('href', u));
for (const u of ['javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', "javascript:alert('https://example.test')", 'java\tscript:alert(1)', 'java\nscript:alert(1)', '\x01javascript:alert(1)',
  'vbscript:msgbox(1)', 'data:text/html,<script>alert(1)</script>', 'data:image/png;base64,AAAA', '#top', '/relative/page', '', null, undefined])
  ok('⛔ dropped: ' + JSON.stringify(u), U('href', u) === '', U('href', u));

console.log('\n2. a picture keeps only a web, pasted-in or blob address');
for (const [u, want] of [['data:image/png;base64,iVBORw0KGgo=', 'data:image/png;base64,iVBORw0KGgo='], ['https://example.test/i.png', 'https://example.test/i.png'],
  ['http://example.test/i.png', 'http://example.test/i.png'], ['blob:https://example.test/1234', 'blob:https://example.test/1234'], ['DATA:IMAGE/JPEG;base64,AA', 'DATA:IMAGE/JPEG;base64,AA']])
  ok('kept: ' + JSON.stringify(u).slice(0, 40), U('src', u) === want, U('src', u));
for (const u of ['javascript:alert(1)', "javascript:alert('https://example.test')", 'data:text/html,<script>alert(1)</script>', 'data:application/x-javascript,alert(1)', 'mailto:x@example.test', 'x.png', '', null])
  ok('⛔ dropped: ' + JSON.stringify(u), U('src', u) === '', U('src', u));

console.log('\n3. docsCleanHTML parses inertly (shape; run in a real browser for the commit)');
ok('⛔ it parses with DOMParser — a document that loads, runs and fires nothing', /new DOMParser\(\)\.parseFromString\(String\(html\|\|''\),'text\/html'\)\.body/.test(CLEAN), CLEAN.slice(0, 200));
ok('⛔ …and never in this page: no createElement, no innerHTML written', !/createElement\(/.test(CLEAN) && !/\.innerHTML\s*=/.test(CLEAN), CLEAN.match(/.{30}(createElement\(|\.innerHTML\s*=).{30}/g));
ok('a link’s address goes through docsSafeUrl, and a kept link opens apart from this page (noopener)', /const href=el\.tagName==='A'\?docsSafeUrl\('href',el\.getAttribute\('href'\)\):null;/.test(CLEAN)
  && /el\.setAttribute\('rel','noopener noreferrer'\)/.test(CLEAN));
ok('a picture’s address goes through docsSafeUrl', /const src=el\.tagName==='IMG'\?docsSafeUrl\('src',el\.getAttribute\('src'\)\):null;/.test(CLEAN));
ok('every kept tag still loses all its attributes first (only align, size, the safe address, an image’s class come back)', /\[\.\.\.el\.attributes\]\.forEach\(a=>el\.removeAttribute\(a\.name\)\);/.test(CLEAN));
ok('paste still goes through it', /document\.execCommand\('insertHTML',false,docsCleanHTML\(html\)\)/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
