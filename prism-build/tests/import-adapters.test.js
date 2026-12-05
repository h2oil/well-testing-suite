// 5.0 lane L2 — import adapters (docs/V5-PLAN.md §4.2 "each keeps its current output for current files (identity)"):
//   PRiSM data loader (07-data-enhancements.js), Build-up gauge reader (49-calc-buildup-data.js), historian restore (47-calc-historian.js).
// Identity: the SHA-256 (first 16 hex) of each parser's output on the own sample texts of tests/_v5-l2-adapter-samples.js, captured on
// v5/w0 (4.8.1 + Wave 0) BEFORE any adapter edit (case L2-ID-PRISM and its Build-up / historian twins). New paths go through the unified
// import (WTS_import, looked up at call time): LAS files in the PRiSM and Build-up readers, decimal-comma ';' restores in the historian.
// Each test also asserts a WTS_import call, so it fails on the Wave-0 stub.
'use strict';

const crypto = require('crypto');
const S = require('./_v5-l2-adapter-samples.js');

const WP = 'V5L2';
const h16 = (x) => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const GOLD = { P1: 'b342d26c852b55c8', P2: 'deb20b05e96edf39', P3: 'ea80882bd85798a0', P4: '7df208f775f14930', P5: 'fc3e09d1545c13f1',
  B1: '6a5f97aae93f588f', B2: 'cd110f28959437d8', B3: 'f62b920e81290eb3', B4: '65fccbed52129fed', H1: '23ba6ba62da09f5c', H2: '825a2d0d9dce0681' };
const LAS = '~VERSION INFORMATION\n VERS.   2.0 : LAS VERSION 2.0\n WRAP.   NO  :\n~WELL INFORMATION\n NULL.  -999.25 : NULL VALUE\n WELL.  Sample well C :\n' +
  '~CURVE INFORMATION\n TIME.H     : Elapsed time\n PRES.PSIA  : Gauge pressure\n TEMP.DEGF  : Gauge temperature\n~ASCII\n0 3000 180\n0.5 3100.5 180.1\n1 3150.25 180.1\n2 -999.25 180.2\n4 3195 180.2\n';
function spy(W, fn) {   // count calls of WTS_import.<fn> (a test-only counter; restored by the caller)
  const I = W.WTS_import, path = fn.split('.'), owner = path.length === 2 ? I[path[0]] : I, key = path[path.length - 1], orig = owner[key];
  const c = { n: 0, restore() { owner[key] = orig; } };
  owner[key] = function () { c.n++; return orig.apply(this, arguments); };
  return c;
}
const tick = () => new Promise((r) => setImmediate(r));
async function settle(app) { let q = 0; for (let i = 0; i < 4000 && q < 25; i++) { await tick(); if (app.pendingTimers()) { app.flushUntilIdle(20000); q = 0; } else q++; } }

module.exports = [
  {
    name: 'IA1 PRiSM loader: identity on the sample texts (4.8.1 output unchanged); a LAS file reads through WTS_import as "MNEM (unit)" columns',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      Object.keys(S.PRISM).forEach((k) => {
        const p = W.PRiSM_parseTextEnhanced(S.PRISM[k]), m = W.PRiSM_autoMapColumns(p.headers, p.rows, p.dateCols), u = W.PRiSM_inferColumnUnits(p.headers, m, p.dateCols);
        assert.strictEqual(h16({ p, m, u }), GOLD[k], 'identity ' + k);
      });
      assert.strictEqual(typeof W.PRiSM_lasToText, 'function');
      const c = spy(W, 'las.read');
      try {
        const p = W.PRiSM_parseTextEnhanced(LAS);
        assert.ok(c.n >= 1, 'went through WTS_import.las.read');
        assert.deepStrictEqual(Array.from(p.headers), ['TIME (H)', 'PRES (PSIA)', 'TEMP (DEGF)']);
        assert.strictEqual(p.rows.length, 5); assert.strictEqual(p.rows[1][1], 3100.5);
        const m = W.PRiSM_autoMapColumns(p.headers, p.rows, p.dateCols), u = W.PRiSM_inferColumnUnits(p.headers, m, p.dateCols);
        assert.strictEqual(m[0], 'time'); assert.strictEqual(m[1], 'pressure');
        assert.strictEqual(u.units.time, 'h'); assert.strictEqual(u.units.pressure, 'psi', 'psia header → absolute psi');
      } finally { c.restore(); }
      assert.strictEqual(W.PRiSM_lasToText('time,p\n0,1\n'), 'time,p\n0,1\n', 'non-LAS text untouched');
    }
  },
  {
    name: 'IA2 Build-up reader: identity on the sample texts (incl. the 4.8.1 bare-kPa reading); a LAS gauge file parses through WTS_import',
    wp: WP,
    run(app, assert) {
      const W = app.win, D = W.WTS_buildup.data;
      Object.keys(S.BUILDUP).forEach((k) => {
        const t = S.BUILDUP[k], sn = D.sniff(t);
        const r = D.parse(t, { cols: sn.cols, timeFormat: sn.timeFormat, t0_ms: Date.UTC(2026, 0, 1), zone: { mode: 'fixed', offsetMin: 0 }, pUnit: sn.pUnitGuess || 'psia', patm: 14.696, source: 'csv', name: k });
        const rec = r.record || r;
        assert.strictEqual(h16({ sn, n: rec.n, t: Array.from(rec.t || []), p: Array.from(rec.p || []), T: rec.T ? Array.from(rec.T) : null, ok: rec.ok, err: rec.errors }), GOLD[k], 'identity ' + k);
      });
      const c = spy(W, 'las.read');
      try {
        const sn = D.sniff(LAS);
        assert.ok(c.n >= 1, 'went through WTS_import.las.read');
        assert.strictEqual(sn.timeFormat, 'elapsed_h'); assert.strictEqual(sn.pUnitGuess, 'psia');
        const r = D.parse(LAS, { cols: sn.cols, timeFormat: sn.timeFormat, t0_ms: Date.UTC(2026, 0, 1), zone: { mode: 'fixed', offsetMin: 0 }, pUnit: 'psia', patm: 14.696 });
        const rec = r.record || r;
        assert.ok(rec.n >= 4, 'rows read: ' + rec.n);
        assert.strictEqual(rec.p[0], 3000); assert.strictEqual(rec.t[1] - rec.t[0], 1800000, '0.5 h');
      } finally { c.restore(); }
      assert.strictEqual(D.lasText('a,b\n1,2'), 'a,b\n1,2');
    }
  },
  {
    name: 'IA3 historian restore: identity on the comma CSV samples (long and wide); a ";" file with decimal commas reads through WTS_import.parseNumber',
    wp: WP,
    async run(app, assert) {
      const W = app.win, Hh = W.WTS_historian;
      for (const k of Object.keys(S.HISTORIAN)) {
        await Hh.purge({ all: true });
        const r = await Hh.importFile(S.HISTORIAN[k], { name: k + '.csv' });
        const tags = (await Hh.listTags()).map((x) => x.tag || x.name).sort();
        const q = await Hh.query({ tags });
        assert.strictEqual(h16({ r: [r.inserted, r.invalid, r.tagsCreated, r.format], s: q.series.map((s) => ({ tag: s.tag, unit: s.unit, t: Array.from(s.t), v: Array.from(s.v), q: Array.from(s.q) })) }), GOLD[k], 'identity ' + k);
      }
      const c = spy(W, 'parseNumber');
      try {
        const r = await Hh.importFile('time_utc;tag;value;unit\r\n2026-09-29T08:00:00Z;Z1;7,25;psig\r\n', { name: 'z.csv' });
        assert.strictEqual(r.inserted, 1); assert.ok(c.n >= 1, 'went through WTS_import.parseNumber');
        assert.deepStrictEqual(Array.from((await Hh.query({ tags: ['Z1'] })).series[0].v), [7.25]);
      } finally { c.restore(); }
      await settle(app);
    }
  }
];
