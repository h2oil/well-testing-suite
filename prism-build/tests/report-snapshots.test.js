// Release 5.0 — report-model snapshot pins (docs/V5-PLAN.md §3.9 item 5, fixture L7-SNAP-ID; lead, Wave 0).
//
// L7 (Reports 2.0) starts from a pinned model: every page model below (collectPageReport at the page defaults, virtual clock of the
// harness) and the Quick Report bodies of the built-in templates all / daily / final are pinned by SHA-256 (first 16 hex). A lane that
// changes one of them on purpose updates the pin in the same commit and records why in plan §10 (L7-SNAP-ID: pages WITHOUT the new
// sections must not change). Set REPORT_SNAP_PRINT=1 to print the current hashes.
//
//   RS1  ten representative page models (host Calculate pages, live plug-ins, a safety page, a hub member, a process page).
//   RS2  the Quick Report bodies of the three built-in templates after those pages were captured.
'use strict';

const crypto = require('crypto');

const WP = 'V5W0';
// route → the calc to run once after the page is shown (host Calculate-button pages); null = the page computes on render.
const PAGES = {
  aga3: 'calcAGA3', oilgas: 'calcOilGas', choke: 'calcChoke', gascalc: ['calcGasVel', 'calcGasQuick', 'calcGasGrad', 'calcGasGradSimple'], seprate: 'calcSepRate',
  flareghg: null, esdhi: '#wts_esdhi_calc', hydrate: null, gasdeliv: null, oilipr: null,   // '#id' = press that button
};
// Pinned 2026-12-05 on v5/w0 (= 4.8.1 7e658e3 + Wave 0, no report change); --sources and --html give the same values.
// Re-pinned after 6.1.1 (UI audit, lane S, tests/safety-audit61.test.js SA3): the Hydrate "Operating-T target" field now opens
// empty and means "= outlet temperature", so the page no longer reports a target row of its own for a segment nobody typed one
// for (hydrate a9e62d82f169a805 → aa872476354ab00c; a typed target still appears). The two Quick Report templates that carry the
// Hydrate page follow (tpl:all c0b61e8c5a2a26a8 → dbaa186f497ae0e8, tpl:final df5ea701cde52e7e → 0ff7428031fa07df); tpl:daily,
// the nine other pages and their result-block counts are unchanged.
// Re-pinned at 6.6: Gas Calculations works out its four small calculators as it opens, so all four are pinned and no longer only the velocity (gascalc 529a4f9bcdfa1f95 →
// 5ad69257ca56e47b, the same hash as the page of 6.5 after its four buttons; tpl:all, which carries the page, dbaa186f497ae0e8 → cbab4ddd2438cf82). All others unchanged.
// Re-pinned at 6.6, choke and pilot pages: the equivalent choke names the Cd it belongs to in its row (choke 8309da969ae3ec16 → 774694853c2e9796) and the limits of the
// Hi-Pilot rationale are rounded to the safe side, 207 → 208 psig (esdhi d3d19683793a3f9c → 561ebfaac94542aa); one text each, no other row, seen line by line against 6.5.1.
// Re-pinned at 6.6, engineering check A10 (tests/calc-eng66-e8.test.js): ESD Hi-Pilot reports the time with the gas warming up, and margin, vented gas and the advised setting go by it
// (esdhi 561ebfaac94542aa → 90022f955ace3a86; tpl:all 8a07f281fc999f63 → ef6486e63cd28e78 and tpl:final 0b99125b17d4b3cb → c618a7e7f0dbc167 carry the page). All others unchanged.
// Re-pinned when the lanes of 6.6 came together: Dual Choke is that of 6.5 again (8309da969ae3ec16), so the Quick Reports that carry it moved with it.
// Re-pinned at 6.6 (s9 of the user review, tests/repair66-r1.test.js): the summary names what fails first, else the main answer of the page, no longer the first row
// (tpl:all c269ddef38e71977 → d8eeceebf13ed358, tpl:final c618a7e7f0dbc167 → 04fe8939b8a4a0f9). The ten page models are unchanged.
// Re-pinned at 6.6, review p17 (tests/repair66-r2.test.js): ESD Hi-Pilot names the relief device for the full gas rate under a verdict that fails: one line more
// (esdhi 90022f955ace3a86 → ea0b183060811abf; tpl:all c269ddef38e71977 → b0269611e99cb892 and tpl:final c618a7e7f0dbc167 → 4bb4ba46481d1b1c carry the page). All others unchanged.
// Joined at 6.6: s9 and p17 together give the two template pins below.
// Re-pinned at 6.8 (gas composition): Hydrate Management has the input "Hydrate curve" and the section "Hydrate curves" (chart and table); every number of before is equal
// (hydrate aa872476354ab00c → 0900c0f291d806eb; tpl:all f85b474d96f481b8 → 7e49bae17699b6f6 and tpl:final dffc6ecffcf03dd0 → 7cdba08093067fc1 carry the page). All others unchanged.
const PINS = {
  aga3: 'abaf9924810ca406', oilgas: 'e7719e71fdbe59a3', choke: '8309da969ae3ec16', gascalc: '5ad69257ca56e47b', seprate: 'db8019da3f6b76f8',
  flareghg: 'f7e293c89837d229', esdhi: 'ea0b183060811abf', hydrate: '0900c0f291d806eb', gasdeliv: '1d8629cb2ffe8399', oilipr: 'ff259c24f7cc7f49',
  'tpl:all': '7e49bae17699b6f6', 'tpl:daily': '18d0d00a220e9277', 'tpl:final': '7cdba08093067fc1',
};
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

function capture(app) {
  const W = app.win, out = {};
  Object.keys(PAGES).forEach((r) => {
    app.hook.nav(r); app.flush(200);
    if (PAGES[r] && PAGES[r][0] === '#') { app.click(PAGES[r].slice(1)); app.flush(50); }
    else if (PAGES[r]) [].concat(PAGES[r]).forEach((f) => { if (typeof W[f] === 'function') { W[f](); app.flush(50); } });
    const m = W.collectPageReport(app.el('pgBody'), { charts: false });
    out[r] = h16(JSON.stringify({ title: m.title, subtitle: m.subtitle, inputs: m.inputs, results: m.results, notes: m.notes }));
    out['n:' + r] = m.results.length;
    if (typeof W.WTS_snapshotNow === 'function') W.WTS_snapshotNow();
  });
  app.hook.nav('home'); app.flush(50);
  ['all', 'daily', 'final'].forEach((t) => {
    const p = W.WTS_reportParts.job({ template: t });
    out['tpl:' + t] = p ? h16(String(p.title) + '\n' + String(p.subtitle) + '\n' + String(p.html)) : 'empty';
  });
  return out;
}

let _cache = null;
function hashes(app) { if (!_cache) _cache = capture(app); return _cache; }

module.exports = [
  {
    name: 'RS1 report-model pins: ten page models at their defaults (L7 starts from these; a change needs a pin update + plan §10 record)',
    wp: WP,
    run(app, assert) {
      _cache = null;
      const got = hashes(app);
      if (process.env.REPORT_SNAP_PRINT) console.log(JSON.stringify(got, null, 1));
      Object.keys(PAGES).forEach((r) => {
        assert.ok(got[r] && got['n:' + r] > 0, r + ' model has results (' + got['n:' + r] + ' result blocks)');
        assert.strictEqual(got[r], PINS[r], r + ' page report model changed (pin ' + PINS[r] + ', now ' + got[r] + ')');
      });
    },
  },
  {
    name: 'RS2 Quick Report pins: the bodies of the built-in templates all / daily / final after the ten pages were captured',
    wp: WP,
    run(app, assert) {
      _cache = null;
      const got = hashes(app);
      ['tpl:all', 'tpl:daily', 'tpl:final'].forEach((k) => {
        assert.ok(got[k] !== 'empty', k + ' has content');
        assert.strictEqual(got[k], PINS[k], k + ' Quick Report body changed (pin ' + PINS[k] + ', now ' + got[k] + ')');
      });
    },
  },
];
