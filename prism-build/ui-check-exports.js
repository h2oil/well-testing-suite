// prism-build/ui-check-exports.js — part of ui-check.js --compare: the files a page makes with its own exports (window.WTS_pageExport[route]).
// A page like PRiSM writes its PDF, CSV, JSON and copied text from its analysis, not from the page that is open, so the report model of the host says
// little about them. A case that names its exports (tests/_ui63-cases.js, exports: ['pdf', 'csv', …]) gets them compared, line by line.
//   A kind may also be { name, js }: the value of that expression, as JSON (the report model of PRiSM, which the workbook and the snapshots use).
//   Such a page is compared by these files, its page state and its saved keys; the readers of the host that walk through the page are left out.
//   add(S, read, route, kinds, on)   S = [session of the old page, of the new page], read = what readPage gave for both; on(ms) lets both clocks go on
// The rules for drawing (<style>) are left out: words and numbers are compared here, the look of the paper by tests/report-fit65.test.js.
// Nothing leaves the browser: downloads, the report window and the clipboard are caught in the page. Times are taken out, pictures become "picture".
'use strict';

function hook() {      // in the page, once
  if (window.__uiExports) return; const X = window.__uiExports = { files: [], doc: null, copy: null };
  const make = URL.createObjectURL.bind(URL), blobs = {};
  URL.createObjectURL = (b) => { const u = make(b); blobs[u] = b; return u; };
  window.showSaveFilePicker = undefined;      // the file dialog: the page then makes a download
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (!this.hasAttribute('download')) return click.call(this); X.files.push({ name: this.download, blob: blobs[this.href] || null, href: this.href }); };
  window.open = () => { const w = { closed: false, document: { h: '', open() {}, close() {}, write(t) { this.h += t; } }, focus() {}, print() {}, close() {}, addEventListener() {}, setTimeout() {}, onload: null }; X.doc = w.document; return w; };
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { X.copy = t; return Promise.resolve(); }, write: () => Promise.resolve() } }); } catch (e) { /* the copy then goes the old way */ }
  const cmd = document.execCommand && document.execCommand.bind(document);
  document.execCommand = (c) => { if (c === 'copy') { const a = document.activeElement; X.copy = a && 'value' in a ? a.value : String(getSelection()); return true; } return cmd ? cmd(c) : false; };
}
async function start(o) { const X = window.__uiExports, E = (window.WTS_pageExport || {})[o.route] || {}; X.files = []; X.doc = X.copy = null; if (typeof E[o.kind] !== 'function') return 'none'; try { const r = E[o.kind](); if (r && r.catch) r.catch((e) => { X.copy = 'failed: ' + e.message; }); } catch (e) { return 'failed: ' + e.message; } return 'ok'; }
async function take() {
  const X = window.__uiExports, out = [];
  for (const f of X.files) { const t = f.blob ? f.blob.type : (/^data:([^;,]*)/.exec(f.href) || [])[1] || ''; out.push('file ' + f.name + ' ' + t); if (/text|json|xml|csv/.test(t)) out.push(f.blob ? await f.blob.text() : decodeURIComponent(f.href.slice(f.href.indexOf(',') + 1))); }
  if (X.doc) out.push(X.doc.h.replace(/></g, '>\n<')); if (X.copy !== null) out.push(X.copy);
  return out.join('\n');
}
function value(js) { const v = (0, eval)('(' + js + ')'); return JSON.stringify(v === undefined ? null : v, (k, x) => (x instanceof Element ? x.tagName : /^(generated|date|at|when|timestamp|ts|dt_ms)$/.test(k) ? undefined : x)); }
const TALLY = {}, tally = (k, n) => { const t = TALLY[k] = TALLY[k] || [0, 0]; if (n) { t[0]++; t[1] = Math.max(t[1], n); } };
const clean = (s) => s.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '<style>').replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, 'picture').replace(/\d{4}-\d\d-\d\d(T|[ _-])\d\d[:-]?\d\d([:-]?\d\d)?(\.\d+)?Z?/g, '(time)').replace(/\d{1,2}[ /][A-Za-z0-9]+[ /]\d{4},? \d\d:\d\d(:\d\d)?/g, '(time)').replace(/(app version: )v\d[\d.]*/g, '$1(version)');

async function add(S, read, route, kinds, on) {
  const both = (f) => Promise.all(S.map((s) => f(s.page))), out = [{}, {}];
  await both((p) => p.evaluate(hook));
  for (const K of kinds) {
    const kind = K.name || K;
    if (K.js) { (await both((p) => p.evaluate(value, K.js))).forEach((t, i) => { out[i][kind] = JSON.parse(clean(t)); if (i) tally(kind, t.length > 40 ? 1 : 0); }); continue; }
    const st = await both((p) => p.evaluate(start, { route, kind })); await on(1500);
    (await both((p) => p.evaluate(take))).forEach((t, i) => { const L = clean(t).split(/\r?\n/); out[i][kind] = { made: st[i] === 'ok' && !!t, said: st[i], lines: L.length, text: L }; if (i) tally(kind, st[i] === 'ok' && t ? L.length : 0); });
  }
  read.forEach((r, i) => { ['model', 'fingerprint', 'run', 'csv', 'json', 'page'].forEach((k) => delete r[k]); r.exports = out[i]; }); return read;
}
// what was really compared: a file that neither side made proves nothing
const sum = () => Object.keys(TALLY).map((k) => k + ' ' + TALLY[k][0] + ' times, ' + TALLY[k][1] + ' lines').join('; ');
module.exports = { add, sum };
