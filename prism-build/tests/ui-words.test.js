// UW1: no text of the app sends the user to a button the 6.3 header no longer has (docs/UI-PLAN.md 3.2): the File menu, the row of export buttons, the "Std"
// selector and the Imperial / Metric buttons in the header. Sentences that are printed in a report keep their words, because the report and its fingerprint
// stay those of the release before: they stand in PRINTED with the page.
'use strict';
const fs = require('fs');
const path = require('path');
const BUILD = path.resolve(__dirname, '..');

const GONE = [
  [/\bFile (→|&rarr;|▸|&#9656;|>|menu:) ?(New|Open|Save)/, 'File → …: Save has its own button, New project, Open… and Save as… are under the arrow beside it'],
  [/\b(export|exports) (bar|row)\b|\brow of export buttons\b/i, 'the export row: PDF is a button, the other forms are under the arrow beside it'],
  [/["“]Std["”] (selector|setting)|\bStd (selector|setting|base)\b|\(Std\)|header (standard-conditions|base-conditions) selector/, 'the Std selector: Standard conditions of gas in the Units menu'],
  [/Imperial \/ Metric/, 'the buttons say Field units and Metric'],
  [/\b(in|under|of) the sidebar\b|\bsidebar search\b/i, 'the user reads "menu"'],
];
const PRINTED = [
  { file: '43-calc-flareghg.js', text: 'the header standard-conditions selector sets them', page: 'Flare Emissions, Notes' },
  { file: '45-calc-orifice.js', text: 'they follow the header "Std" setting until you type your own', page: 'Orifice Plate Selection, Notes' },
  { file: '62-modbus-page.js', text: 'referred to the app&rsquo;s Std base', page: 'Modbus Setup, Notes' },
];
// one sentence of the help answers this question on purpose
const ASKED = [{ file: '48-calc-help-t-start.js', text: 'Where did File, the units buttons and the export row go?' }];

// the lines of a source without its comments (whole comment lines, and // at the end of a line with code)
const lines = (src) => src.split('\n').map((l, i) => ({ n: i + 1, raw: l, l: /^\s*(\/\/|\/\*|\*)/.test(l) ? '' : l.replace(/([;,){}\]'])\s*\/\/ .*$/, '$1').replace(/<!--.*?-->/g, '') }));

module.exports = [
  {
    name: 'UW1 no text names a button of the old header; the printed sentences that still do are listed with their page', wp: 'UI63', opts: false,
    run(app, assert) {
      const bad = [], left = PRINTED.map((p) => p.file + ': ' + p.text);
      const look = (file, n, text) => {
        [...PRINTED, ...ASKED].forEach((p) => { if (p.file === file && text.indexOf(p.text) >= 0) { text = text.split(p.text).join(''); const k = left.indexOf(p.file + ': ' + p.text); if (k >= 0) left.splice(k, 1); } });
        GONE.forEach(([re, why]) => { const m = re.exec(text); if (m) bad.push(file + ':' + n + ' “' + text.slice(Math.max(0, m.index - 50), m.index + 70).trim() + '” — ' + why); });
      };
      fs.readdirSync(BUILD).filter((f) => /^\d\d-.*\.js$|-host-patch\.js$/.test(f)).forEach((f) => lines(fs.readFileSync(path.join(BUILD, f), 'utf8').split(/^\/\/ === SELF-TEST ===/m)[0]).forEach((x) => look(f, x.n, x.l)));
      // the host page: outside the injected rounds and the release notes, which tell what each release was like
      let inside = false, notes = false;
      let seen = 0;
      lines(fs.readFileSync(path.join(BUILD, '..', 'well-testing-app.html'), 'utf8')).forEach((x) => {
        if (/^\s*\/\/ ── .* injection START/.test(x.raw)) { inside = true; seen++; }
        if (/^\s*const RELEASE_NOTES = \[/.test(x.raw)) { notes = true; seen++; }
        if (!inside && !notes) look('well-testing-app.html', x.n, x.l);
        if (/^\s*\/\/ ── .* injection END/.test(x.raw)) inside = false;
        if (notes && /^\s*\];\s*$/.test(x.raw)) notes = false;
      });
      assert.ok(seen >= 9 && !inside && !notes, 'the rounds and the release notes of the page were found (' + seen + ')');
      assert.deepStrictEqual(bad, [], 'texts that name a place that is gone:\n  ' + bad.join('\n  '));
      assert.deepStrictEqual(left, [], 'listed as printed but no longer in the source: take the line out of PRINTED');
    },
  },
];
