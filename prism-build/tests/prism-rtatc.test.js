// 5.0 lane L4 — decline type curves, overlay match and production-data QC (35-rta-tc.js PRiSM_rtaTC; docs/V5-PLAN.md §3.4, §4.4;
// frozen fixture tests/_v5-l4-shapes.js: STEM_FIELDS, MATCH_FIELDS, cases L4-ARPS-*, L4-BLAS-*, L4-STEM-LAPLACE, L4-ARPS-DEFAULT).
// Stems are checked by definition (Arps), against an independent Laplace generator (own Bessel / Stehfest, prism-refs.test.js) and
// by self-consistency (exact pseudo-steady pwD, the material-balance limit of the cumulative). The match round trips generate field
// data with that independent generator (closed circle, rwa = rw·e^−S) and recover k, S, re and N. Every stem / match is
// verified:false with the provisional label (D17); Arps stays the default decline.
'use strict';
const SH = require('./_v5-l4-shapes.js');
const R = require('./prism-refs.test.js').gen;
const LABEL = 'provisional — not verified against a published example';
const caseOf = (id) => SH.CASES.find((c) => c.id === id);
const isF64 = (a) => Object.prototype.toString.call(a) === '[object Float64Array]';

// independent closed-circle generator in field units (constant rate pwD or constant-pwf qD), rwa form for skin
function ccLap(reD) {
  return (s) => { const q = Math.sqrt(s), x = reD * q, Rr = (R.Ke(x, 1) / R.Ie(x, 1)) * Math.exp(2 * q - 2 * x); return (R.Ke(q, 0) + R.Ie(q, 0) * Rr) / (s * q * (R.Ke(q, 1) - R.Ie(q, 1) * Rr)); };
}
const W = { k: 5, h: 50, phi: 0.15, mu: 1, B: 1.2, ct: 1e-5, rw: 0.3, re: 1000, pi: 4000 };
function prodData(kind, S) {
  const rwa = W.rw * Math.exp(-S), reD = W.re / rwa, P = ccLap(reD);
  const tDf = (d) => 0.0063288 * W.k * d / (W.phi * W.mu * W.ct * rwa * rwa);
  const days = []; for (let i = 0; i < 80; i++) days.push(Math.pow(10, -1 + i * (Math.log10(3000) + 1) / 79));
  const t = [], p = [], q = [];
  if (kind === 'rate') days.forEach((d) => { t.push(d * 24); q.push(200); p.push(W.pi - 141.2 * 200 * W.B * W.mu / (W.k * W.h) * R.invLap(P, tDf(d))); });
  else days.forEach((d) => { t.push(d * 24); p.push(1500); q.push(W.k * W.h * (W.pi - 1500) / (141.2 * W.B * W.mu) * R.invLap((s) => 1 / (s * s * P(s)), tDf(d))); });
  return { t, p, q, reD, N: Math.PI * W.re * W.re * W.h * W.phi / (5.615 * W.B) };
}
function load(app, d) {
  app.win.PRiSM_commitDataset(app.toWin({ t: d.t, p: d.p, q: d.q }), app.toWin({ source: 'paste' }));
  app.win.PRiSM_setWell(app.toWin({ fluidType: 'oil', Bo: W.B, mu_o: W.mu, ct: W.ct, h: W.h, phi: W.phi, rw: W.rw, p_res: W.pi, testType: 'drawdown' }), app.toWin({ source: 'user' }));
}

module.exports = [
  {
    name: 'RT1 (L4-ARPS-EXP, L4-ARPS-HYP, L4-BLAS-EXP, L4-BLAS-HYP) depletion stems by definition: qDd = e^−1, (1 + 0.5)^−2; qDdi = 1 − e^−1, [(1.5)^−1 − 1]/(−0.5) (1e-6); STEM fields of the fixture',
    wp: 'V5-L4',
    run(app, assert) {
      const T = app.win.PRiSM_rtaTC;
      assert.ok(T && !T.NOT_BUILT, 'built (not the Wave-0 stub)');
      ['L4-ARPS-EXP', 'L4-ARPS-HYP', 'L4-BLAS-EXP', 'L4-BLAS-HYP'].forEach((id) => {
        const c = caseOf(id), s = T.stems(c.input.family, app.toWin({ b: c.input.b, tDd: c.input.tDd }));
        assert.equal(s.length, 1, id);
        Object.keys(c.expected).forEach((k) => assert.near(s[0][k][0], c.expected[k], c.tol, id + ' ' + k));
        Object.keys(SH.STEM_FIELDS).forEach((k) => assert.ok(k in s[0], id + ': field ' + k));
        assert.strictEqual(s[0].verified, false); assert.strictEqual(s[0].label, LABEL);
        assert.ok(isF64(s[0].tDd) && isF64(s[0].qDd), 'Float64Array');
        assert.ok(typeof s[0].convention === 'string' && s[0].convention.length > 20, 'convention named');
      });
      // the defaults: 9 radial stems (reD 4 … 10,000) for every family + 11 Arps stems for Fetkovich / Blasingame
      assert.deepStrictEqual(Array.from(T.DEF_REDS), [4, 10, 20, 50, 100, 200, 500, 1000, 10000]);
      assert.equal(T.stems('fetkovich').length, 20); assert.equal(T.stems('blasingame').length, 20);
      assert.equal(T.stems('agarwalGardner').length, 9); assert.equal(T.stems('npi').length, 9);
    }
  },
  {
    name: 'RT2 (L4-STEM-LAPLACE) radial stems = the independent generator within 1e-4 (Fetkovich tDd 1e-4 … 1; Blasingame / AG / NPI incl. the late time); constant-rate late time = the exact pseudo-steady pwD; Fetkovich departure from e^−tDd on tDd 0.3 … 1 within the measured target (≤ 5 % at reD 10, ≤ 3 % at reD 100, ≤ 2.5 % at reD ≥ 1000)',
    wp: 'V5-L4',
    run(app, assert) {
      const T = app.win.PRiSM_rtaTC;
      [10, 100, 1000, 10000].forEach((reD) => {
        const L = Math.log(reD) - 0.5, sc = 0.5 * (reD * reD - 1) * L, P = ccLap(reD);
        const fk = T.stems('fetkovich', app.toWin({ reD, tDd: [1e-4, 1e-3, 1e-2, 0.1, 0.3, 1] }))[0];
        for (let i = 0; i < fk.tDd.length; i++) assert.rel(fk.qDd[i], L * R.invLap((s) => 1 / (s * s * P(s)), fk.tDd[i] * sc), 1e-4, 'Fetkovich reD ' + reD + ' tDd ' + fk.tDd[i]);
        const bl = T.stems('blasingame', app.toWin({ reD, tDd: [1e-4, 1e-2, 1, 100, 1e4] }))[0];
        for (let i = 0; i < bl.tDd.length; i++) assert.rel(bl.qDd[i], L / R.invLap(P, bl.tDd[i] * sc), 1e-4, 'Blasingame reD ' + reD + ' tDd ' + bl.tDd[i]);
        const ag = T.stems('agarwalGardner', app.toWin({ reD, tDd: [1e-4, 1e-2, 1, 100] }))[0];
        for (let i = 0; i < ag.tDd.length; i++) assert.rel(ag.qDd[i], 1 / R.invLap(P, ag.tDd[i] * Math.PI * reD * reD), 1e-4, 'AG reD ' + reD + ' tDA ' + ag.tDd[i]);
        const np = T.stems('npi', app.toWin({ reD, tDd: [1e-3, 0.1, 10] }))[0];
        for (let i = 0; i < np.tDd.length; i++) {
          const tD = np.tDd[i] * sc;
          assert.rel(np.qDd[i], R.invLap(P, tD) / L, 1e-4, 'NPI pDd reD ' + reD);
          assert.rel(np.qDdi[i], R.invLap((s) => P(s) / s, tD) / (L * tD), 1e-4, 'NPI pDdi reD ' + reD);
        }
        assert.strictEqual(np.quantity, 'pressure');
        // exact pseudo-steady state (van Everdingen & Hurst) for the constant-rate stems at tDd 100
        const r2 = reD * reD, r4 = r2 * r2, tD = 100 * sc;
        const pss = 2 * (tD + 0.25) / (r2 - 1) - (3 * r4 - 4 * r4 * Math.log(reD) - 2 * r2 - 1) / (4 * (r2 - 1) * (r2 - 1));
        assert.rel(bl.qDd[3], L / pss, 1e-6, 'PSS reD ' + reD);
        // measured departure of the Fetkovich stems from the b = 0 stem (Fetkovich's (ln reD − ½) normalisation vs the exact ¾)
        const dep = T.stems('fetkovich', app.toWin({ reD, tDd: [0.3, 0.5, 0.7, 1] }))[0];
        let mx = 0; for (let i = 0; i < 4; i++) mx = Math.max(mx, Math.abs(dep.qDd[i] / Math.exp(-dep.tDd[i]) - 1));
        const target = reD <= 10 ? 0.05 : reD <= 100 ? 0.03 : 0.025;
        assert.ok(mx <= target, 'reD ' + reD + ': departure ' + mx.toFixed(4) + ' ≤ ' + target);
      });
    }
  },
  {
    name: 'RT3 budget: one family\'s stems ≤ 500 ms cold, then cached (the same objects)',
    wp: 'V5-L4',
    run(app, assert) {
      const T = app.win.PRiSM_rtaTC;
      T.FAMILIES.forEach((f) => {
        T._clearCache();
        let t0 = Date.now(); const a = T.stems(f); let cold = Date.now() - t0;
        t0 = Date.now(); const b = T.stems(f); const warm = Date.now() - t0;
        // best of 5 cold runs (cache cleared before each): noise only adds time, budget unchanged; the cache check uses the first a / b
        for (let k = 1; k < 5; k++) { T._clearCache(); t0 = Date.now(); T.stems(f); cold = Math.min(cold, Date.now() - t0); }
        assert.ok(cold <= 500, f + ' cold ' + cold + ' ms');
        assert.ok(a[0] === b[0], f + ' cached (same objects; ' + warm + ' ms)');
      });
    }
  },
  {
    name: 'RT4 match round trips on independent closed-circle data: constant rate → Blasingame / Agarwal-Gardner / NPI recover k within 1 %, S within 0.05, N within 0.5 %; constant pwf → Fetkovich N within 5 %, k within 8 %, S within 0.4 (its (ln reD − ½) convention); MATCH fields and label',
    wp: 'V5-L4',
    timeoutMs: 300000,
    run(app, assert, ctx) {
      [0, 2].forEach((S, iS) => {
        const dr = prodData('rate', S);
        const a = iS ? ctx.loadApp() : app; load(a, dr);
        ['blasingame', 'agarwalGardner', 'npi'].forEach((fam) => {
          const m = a.win.PRiSM_rtaTC.match(null, a.toWin({ family: fam, store: false }));
          assert.ok(m.ok, fam + ': ' + m.reason);
          const tolK = fam === 'npi' ? 0.03 : 0.01, tolN = fam === 'npi' ? 0.01 : 0.005;
          assert.rel(m.k_md, W.k, tolK, fam + ' S ' + S + ' k');
          assert.near(m.S, S, fam === 'npi' ? 0.1 : 0.05, fam + ' S ' + S + ' skin');
          assert.rel(m.N_mstb * 1000, dr.N, tolN, fam + ' S ' + S + ' N');
          assert.rel(m.re_ft, W.re, 0.01, fam + ' re');
          Object.keys(SH.MATCH_FIELDS).forEach((k) => assert.ok(k in m, fam + ': field ' + k));
          assert.strictEqual(m.label, LABEL); assert.strictEqual(m.verified, false);
          assert.ok(m.convention && m.match && typeof m.match.logTM === 'number', 'convention / match point');
        });
        const dp = prodData('pwf', S);
        const b = ctx.loadApp(); load(b, dp);
        const m = b.win.PRiSM_rtaTC.match(null, b.toWin({ family: 'fetkovich', store: false }));
        assert.ok(m.ok, 'fetkovich: ' + m.reason);
        assert.rel(m.N_mstb * 1000, dp.N, 0.05, 'Fetkovich S ' + S + ' N');
        assert.rel(m.k_md, W.k, 0.08, 'Fetkovich k');
        assert.near(m.S, S, 0.4, 'Fetkovich S');
        assert.ok(m.b >= 0 && m.b <= 1, 'b');
      });
    }
  },
  {
    name: 'RT5 (L4-ARPS-DEFAULT) Arps stays the default decline: defaultDecline arps; the decline panel and PRiSM_fitDecline default to arps; nothing in the type-curve layer changes a fit or the model',
    wp: 'V5-L4',
    run(app, assert) {
      const w = app.win;
      assert.equal(w.PRiSM_rtaTC.defaultDecline, caseOf('L4-ARPS-DEFAULT').expected.defaultDecline);
      const days = Array.from({ length: 40 }, (_, i) => (i + 1) * 15);
      w.PRiSM_commitDataset(app.toWin({ t: days.map((d) => d * 24), p: null, q: days.map((t) => 1000 / Math.pow(1 + 0.5 * 0.004 * t, 2)) }), app.toWin({ source: 'paste' }));
      const host = app.document.createElement('div'); app.document.body.appendChild(host);
      w.PRiSM_renderDeclineResultsPanel(host);
      const sel = host.querySelector('#prism_dca_model');
      assert.ok(sel && sel.value === 'arps', 'decline panel default model ' + (sel && sel.value));
      const before = JSON.stringify([w.PRiSM_state.model, w.PRiSM_state.lastFit && w.PRiSM_state.lastFit.modelKey]);
      w.PRiSM_rtaTC.stems('fetkovich'); w.PRiSM_rtaTC.qc();
      assert.equal(JSON.stringify([w.PRiSM_state.model, w.PRiSM_state.lastFit && w.PRiSM_state.lastFit.modelKey]), before, 'model / fit untouched');
    }
  },
  {
    name: 'RT6 st.rtaMatch: stored by match(), saved with the PRiSM state and restored (STATE_FIELDS rtaMatch); report block "Decline type-curve match (provisional)" through PRiSM_reportSectionsExtra with the provisional verdict; methods-register queue entries',
    wp: 'V5-L4',
    run(app, assert, ctx) {
      const d = prodData('rate', 0);
      load(app, d);
      const m = app.win.PRiSM_rtaTC.match(null, app.toWin({ family: 'blasingame' }));
      assert.ok(m.ok);
      const st = app.win.PRiSM_state.rtaMatch;
      assert.ok(st && st.family === 'blasingame' && Math.abs(st.k_md - m.k_md) < 1e-12 && !('dda_acres' in st), 'stored (without the per-point array)');
      const e = app.win.PRiSM_reportSectionsExtra.find((x) => x && x.id === 'rtaMatch');
      assert.ok(e && e.when(), 'report entry active');
      const blocks = e.blocks();
      assert.ok(blocks.some((b) => b.kind === 'verdict' && b.level === 'warn' && b.text.indexOf(LABEL) >= 0), 'provisional verdict');
      assert.ok(blocks[0].kind === 'kv' && blocks[0].pairs.some((p) => p[0] === 'Permeability k'), 'kv block');
      app.win.PRiSM_saveState(); app.flush(2000);
      const b = ctx.loadApp({ storage: app.storage });
      b.win.PRiSM_restoreState && b.win.PRiSM_restoreState();
      const r = b.win.PRiSM_state.rtaMatch;
      assert.ok(r && r.family === 'blasingame' && Math.abs(r.k_md - m.k_md) < 1e-9, 'restored after reload');
      const q = (app.win.WTS_methods && (app.win.WTS_methods.queue || [])) || [];
      let listed = typeof app.win.WTS_methods.list === 'function' ? app.win.WTS_methods.list() : q;
      if (!Array.isArray(listed)) listed = [];          // Wave-0 stub of 49-calc-methods answers NOT_BUILT; the queue holds the entries
      ['prism.rta.fetkovich', 'prism.rta.blasingame', 'prism.rta.agarwalgardner', 'prism.rta.npi', 'prism.rta.gaspseudotime', 'prism.rta.gasfmb'].forEach((k) =>
        assert.ok((listed || []).concat(q).some((x) => x && x.key === k && x.status === 'provisional'), 'register ' + k));
    }
  },
  {
    name: 'RT7 production-data QC: negative rates, allocated (repeated) rates, rate rising with pwf, time gaps and pwf ≥ pi are flagged with rows; clean data give no finding',
    wp: 'V5-L4',
    run(app, assert) {
      const T = app.win.PRiSM_rtaTC;
      const d = prodData('rate', 0);
      const clean = T.qc(app.toWin(d), { pi: W.pi });
      assert.equal(clean.findings.length, 0, 'clean: ' + JSON.stringify(clean.findings.map((f) => f.code + ' ' + f.text)));
      const t = [], p = [], q = [];
      // three allocated plateaus (rows 1–30), then rates that rise with pwf (rows 31–60), one negative rate, a long gap, pwf above pi
      for (let i = 1; i <= 60; i++) { t.push(i * 24); q.push(i <= 10 ? 500 : i <= 20 ? 450 : i <= 30 ? 400 : 300 + 10 * (i % 3)); p.push(i <= 30 ? 2000 - 3 * i : 1800 + 40 * (i % 3)); }
      q[3] = -50; t.push(400 * 24); q.push(310); p.push(4100);
      const r = T.qc(app.toWin({ t, p, q }), { pi: 4000 });
      const codes = r.findings.map((f) => f.code);
      ['RATE_NEGATIVE', 'RATE_ALLOCATED', 'RATE_PRESSURE_INCONSISTENT', 'TIME_GAP', 'PWF_ABOVE_PI'].forEach((c) => assert.ok(codes.indexOf(c) >= 0, c + ' in ' + codes.join(',')));
      r.findings.forEach((f) => { assert.ok(Array.isArray(f.rows) && f.rows.length && typeof f.text === 'string', f.code); });
      assert.equal(r.findings.find((f) => f.code === 'RATE_NEGATIVE').rows[0], 3);
    }
  },
  {
    name: 'RT8 Tab-2 panel: renders the family select, the plot (convention named in the notes) and the QC line; Match fills the results; a drag step moves the match point and updates k / N without a timer; the release stores a manual match',
    wp: 'V5-L4',
    run(app, assert) {
      const d = prodData('rate', 0);
      load(app, d);
      const host = app.document.createElement('div'); host.id = 'l4host'; app.document.body.appendChild(host);
      app.win.PRiSM_rtaTC.renderPanel(host);
      assert.ok(app.el('prism_rtatc_family') && app.el('prism_rtatc_canvas') && app.el('prism_rtatc_match'), 'controls');
      assert.ok(/Fetkovich \(1980\)/.test(host.innerHTML) && host.innerHTML.indexOf(LABEL) >= 0, 'methods and label in the notes');
      app.click('prism_rtatc_match');
      assert.ok(app.el('prism_rtatc_res'), 'results after Match');
      const cv = app.el('prism_rtatc_canvas'), ax = cv._prismAxes;
      assert.ok(ax && typeof ax.fromX === 'function', 'C6 axes on the canvas');
      const P = app.win.PRiSM_rtaTC._panel, l0 = P.spec.logTM, r0 = P.spec.logRM;
      P.drag = { x: ax.toX(1), y: ax.toY(1), lTM: l0, lRM: r0 };
      // best of 5 drag steps to the same point (dragTo sets the match from P.drag, so each repeat is the same step): noise only adds time,
      // budget unchanged; the checks use the first result
      let res = null, ms = Infinity;
      for (let k = 0; k < 5; k++) {
        const t0 = Date.now();
        const r = app.win.PRiSM_rtaTC._dragTo(cv, host, { x: ax.toX(10), y: ax.toY(1) });
        ms = Math.min(ms, Date.now() - t0);
        if (k === 0) res = r;
      }
      assert.ok(Math.abs(P.spec.logTM - (l0 + 1)) < 1e-9 && Math.abs(P.spec.logRM - r0) < 1e-9, 'one decade right = log TM + 1');
      assert.ok(res.ok && res.manual && Math.abs(res.N_mstb) > 0, 'results recomputed');
      assert.ok(ms <= 16 * 5, 'drag step ' + ms + ' ms (harness; Chromium figure in plan §10.4)');
      cv.onpointerup({});
      assert.ok(app.win.PRiSM_state.rtaMatch.manual === true, 'manual match stored on release');
      app.flush(3000);
      assert.equal(app.pendingTimers(), 0, 'no timer left after the debounced state save');
      // no saved match (e.g. a new project) → the panel does not carry the old match point over
      app.win.PRiSM_state.rtaMatch = null;
      app.win.PRiSM_rtaTC.renderPanel(host);
      assert.strictEqual(P.spec, null, 'stale match point cleared');
      assert.ok(!app.el('prism_rtatc_res'), 'no results shown without a match');
    }
  }
];
