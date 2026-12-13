// The Reservations tab has its search box (Vinny 12/13: "on the reservations tab on the host stand the
// search bar is gone" — the Watch Tower had an older copy of the inbox list with no search).
//
//     node tools/check-res-search.mjs
//
// RUNS the real list functions from index.html with made-up emails (no real names: public repo).
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let bad = 0;
const ok = (t, c, x) => { if (!c) bad++; console.log((c ? '  ok  ' : '  FAIL') + '  ' + t + (c || x === undefined ? '' : '  → ' + JSON.stringify(x))); };

const block = src.slice(src.indexOf("let gmailFilter='';"), src.indexOf('function gmailDetailHTML(forSinglePane){'));
const els = {};
const document = { getElementById: (id) => els[id] || null, querySelector: () => null };
const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const gmailTab = { emails: [
  { id: 'a', sender: 'Test Guest One', from: 'one@example.com', subject: 'Table for 6 Friday', snippet: 'party of six', time: '1h', unread: true },
  { id: 'b', sender: 'Test Guest Two', from: 'two@example.com', subject: 'Anniversary dinner', snippet: 'Saturday 7pm', time: '2h' },
] };
const api = new Function('document', 'esc', 'gmailTab', 'setTimeout', 'selectEmail', block + '\nreturn { gmailListHTML, setGmailFilter, get f(){return gmailFilter} };')(document, esc, gmailTab, () => {}, () => {});

const html = api.gmailListHTML(false);
ok('⛔ the Reservations list has a search box', /<input id="gmail-filter" class="gmail-search" type="search" placeholder="Search inbox…"[^>]*oninput="setGmailFilter\(this\.value\)"/.test(html));
ok('…and both emails show with no search', (html.match(/class="gmail-row /g) || []).length === 2);

els['gmail-list-rows'] = { innerHTML: '' };
els['gmail-unread-count'] = { innerHTML: '' };
api.setGmailFilter('anniversary');
ok('⛔ typing filters the list (subject match, any case)', /Anniversary dinner/.test(els['gmail-list-rows'].innerHTML) && !/Table for 6/.test(els['gmail-list-rows'].innerHTML), els['gmail-list-rows'].innerHTML.slice(0, 80));
ok('…and the count says how many match', /1 of 2/.test(els['gmail-unread-count'].innerHTML));
api.setGmailFilter('one@example');
ok('the sender address is searched too', /Table for 6/.test(els['gmail-list-rows'].innerHTML) && !/Anniversary/.test(els['gmail-list-rows'].innerHTML));
api.setGmailFilter('zzz');
ok('no match → says so', /No matches for "zzz"/.test(els['gmail-list-rows'].innerHTML));
api.setGmailFilter('');
ok('clearing the box shows everything again', (els['gmail-list-rows'].innerHTML.match(/class="gmail-row /g) || []).length === 2);
ok('⛔ the search survives a redraw (the box keeps what was typed)', (api.setGmailFilter('six'), /value="six"/.test(api.gmailListHTML(false))));

ok('⛔ new mail arriving while typing updates the rows only (the box is not rebuilt, the keyboard stays up)',
  /if\(document\.getElementById\('gmail-list-rows'\)&&document\.activeElement&&document\.activeElement\.id==='gmail-filter'\)\{renderGmailListRows\(\);updateGmailListCount\(\);return\}\n  renderViewport\(\);/.test(src));
ok('the box is styled (and 16px on a phone, so iOS does not zoom)', /\n\s*\.gmail-search\{flex:1 1 200px/.test(src) && /body\.phone \.gmail-search\{font-size:16px!important\}/.test(src));

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
