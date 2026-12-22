// Release 6.0 Wave 1, lane L1 — the checks, statistics and fit verdicts in the APP build (review L1-V5): the real units layer, the app
// number format with the 1,5 option and the methods register, not the vm doubles of the other schem-l1 files
// (49-calc-schem-checks.js; docs/WELL-SCHEMATIC-PLAN.md sections 14, D8, D14).
//
//   AP1  Metric with the decimal comma: every check text, fix label, fit text and statistic of the two fixed wells and every scenario has
//        no imperial unit token (the UA10 list), no NaN / undefined; a depth is written with the decimal comma; back to imperial: ft again
//   AP2  the methods register lists the three schematic rows with status 'assumption'; the checks file leaves no timer
'use strict';

const WP = 'WSB-L1';
const FX = require('./_schem-shapes.js');
const L1 = require('./_schem-l1.js');

// the UA10 metric sweep's own token list (tests/units-f47.test.js, as schem-page SP5 reads it)
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/;
const plain = (x) => JSON.parse(JSON.stringify(x));

function texts(S, M) {
  const out = [];
  plain(S.checks(M)).forEach((c) => {
    out.push(c.text);
    [c.fix].concat(c.fixes || []).filter(Boolean).forEach((f) => out.push(f.label));
  });
  M.strings.forEach((s) => s.rows.forEach((r) => {
    const f = S.fitAt(M, r.id);
    if (f && typeof f.text === 'string' && f.text) out.push(f.text);
  }));
  return out;
}

module.exports = [
  {
    name: 'AP1 (app) Metric with the decimal comma: no imperial unit token, NaN or undefined in any check text, fix label or fit text; depths with the decimal comma; imperial again after the switch back',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.WTS_schem, A = W.WTS_a11y;
      assert.ok(S && typeof S.checks === 'function' && typeof S.fitAt === 'function' && typeof S.stats === 'function', 'the checks are in the app build');
      const models = [['wellA', app.toWin(plain(FX.FIX.wellA))], ['wellB', app.toWin(plain(FX.FIX.wellB))]]
        .concat(L1.SCEN.map((sc) => [sc.id, app.toWin(L1.build(S, sc))]));
      W.WTS_units.setSystem('metric'); if (A && A.decimalComma) A.decimalComma(true);
      app.flush(500);
      const t0 = app.pendingTimers();                                   // the host's own after the switch; the checks add none
      let n = 0, comma = 0;
      try {
        models.forEach(([id, M]) => {
          texts(S, M).forEach((t) => {
            n++;
            assert.ok(typeof t === 'string' && t.length < 300, id + ': plain text');
            const m = t.match(UA10); assert.ok(!m, id + ': imperial unit "' + (m && m[1]) + '" in Metric — ' + t);
            assert.ok(!/NaN|undefined|\[object/.test(t), id + ': ' + t);
            if (/\d,\d\d m\b/.test(t)) comma++;
          });
          const st = plain(S.stats(M));
          Object.keys(st).forEach((k) => assert.ok(!(typeof st[k] === 'number' && !isFinite(st[k])), id + ' stats ' + k));
          assert.ok(st.checksOpen === null || Number.isInteger(st.checksOpen), id + ' checksOpen');
        });
        assert.ok(n >= 60, 'texts read: ' + n);
        assert.ok(comma >= 5, 'depths written with the decimal comma: ' + comma);
        assert.strictEqual(app.pendingTimers(), t0, 'the checks, fit texts and statistics start no timer');
      } finally { if (A && A.decimalComma) A.decimalComma(false); W.WTS_units.setSystem('imperial'); }
      // imperial again: the same texts carry ft
      const back = texts(S, models[2][1]).concat(texts(S, models[0][1])).join(' ');
      assert.ok(/\d ft\b/.test(back), 'imperial after the switch back');
    },
  },
  {
    name: 'AP2 (app) the methods register lists buoyed weight, fit verdict and protector rule with status assumption',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.WTS_methods;
      assert.ok(M && typeof M.list === 'function', 'the methods register is in the app build');
      const rows = plain(M.list()).filter((e) => /^schem\./.test(e.key));
      const byKey = {}; rows.forEach((e) => { byKey[e.key] = e; });
      ['schem.buoyed_weight', 'schem.fit_verdict', 'schem.protector_rule'].forEach((k) => {
        assert.ok(byKey[k], k + ' listed'); assert.strictEqual(byKey[k].status, 'assumption', k + ' status');
        assert.ok(!byKey[k].isDefault, k + ' never a default');
      });
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left');
    },
  },
];
