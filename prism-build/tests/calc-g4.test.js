// Calculator audit G4 — Safety & relief, driven through the real page
// (host nav → set inputs → Calculate → read result rows).
//
//   flare · prv · flamearr · arc · esdhi · esdlo · hydrate · liquidline · pipelife
//
// Expected values are independent hand calculations:
//   • API 521 flame length fit L[m] = 0.00326·Q[W]^0.478 (Annex example
//     Q = 6.15e8 W → L ≈ 52 m); point-source D = √(τ·F·Q/(4π·K)).
//   • API 520 Part I: gas Eq. 2 / subcritical F2 form, steam 51.5 form,
//     liquid 38·Kd·Kw·Kc·Kv form (Kv from R = 2800·Q·G/(μ√A)); Kb/Kw for
//     balanced bellows only (straight-line Fig. 30 / Fig. 32); API 526 areas.
//   • K (resistance-coefficient) method: ΔP = K·ρ·V²/(2·gc·144); compressible discharge
//     w = 0.525·Y·d²·√(ΔP·ρ1/K) with the standard expansion-factor chart limits (k = 1.3).
//   • Critical-flow Cv gas equation Q[scfh] = 816·Cv·P1/√(G·T).
//   • Towler & Mokhatab (2005) hydrate T; Hammerschmidt inhibitor balance.
//   • ASME B31.3 Eq. 3a, S = min(UTS/3, 2Sy/3).
// Tests for the ESD / hydrate / liquid-line / pipe-life pages (round 5) used to
// force opts.fromSources while round 5 was unbuilt; round 5 is now rebuilt, so
// they follow the runner mode (--html exercises the built HTML).
'use strict';

const WP = 'G4';
const SRC = {};

function rows(app, resId) {
  return app.findAll('#' + resId + ' .rrow').map((r) => {
    const l = r.querySelector('.rl'), v = r.querySelector('.rv');
    return { l: String(l ? l.textContent : '').trim(), v: String(v ? v.textContent : '').trim() };
  });
}
function num(s) {
  const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?(e[-+]?\d+)?/i);
  if (!m) throw new Error('no number in: ' + s);
  return parseFloat(m[0]);
}
function rv(app, resId, label) {
  const r = rows(app, resId).find((x) => x.l.indexOf(label) !== -1);
  if (!r) throw new Error('no result row "' + label + '" in #' + resId + ': ' + JSON.stringify(rows(app, resId)));
  return num(r.v);
}
function rvText(app, resId, label) {
  const r = rows(app, resId).find((x) => x.l.indexOf(label) !== -1);
  return r ? r.v : null;
}
// Table row whose first cell STARTS WITH `first` → array of cell texts.
// (reportHas() below checks .fg-item/.rrow/notes; the harness DOM models
// table.rows / tr.cells, so collectPageReport captures tables here too.)
function trow(app, rootId, first) {
  const tr = app.findAll('#' + rootId + ' tr').find((r) => {
    const c = r.querySelector('td'); return c && String(c.textContent).trim().indexOf(first) === 0;
  });
  if (!tr) throw new Error('no table row "' + first + '" in #' + rootId);
  return tr.querySelectorAll('td').map ? tr.querySelectorAll('td').map((c) => String(c.textContent).trim())
    : Array.prototype.map.call(tr.querySelectorAll('td'), (c) => String(c.textContent).trim());
}
function errText(app, resId) {
  return app.findAll('#' + resId + ' .val-error').map((e) => e.textContent).join(' | ');
}
function noBadNumbers(assert, app, where) {
  const t = String(app.el('pgBody').textContent || '');
  assert.ok(!/NaN|Infinity|∞|undefined/.test(t), where + ': page shows NaN/Infinity/undefined');
}
function setMetric(app, on) { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); }
function set(app, vals) { for (const k of Object.keys(vals)) app.input(k, String(vals[k])); }
function reportHas(app, assert, needles) {
  const model = app.win.collectPageReport(app.el('pgBody'), { charts: false });
  const s = JSON.stringify(model);
  for (const n of needles) assert.includes(s, n, 'page report contains ' + n);
  assert.ok(model.inputs.length > 0, 'report has input sections');
  assert.ok(model.results.length > 0, 'report has result sections');
}

// ── Independent references ───────────────────────────────────────────────
// Nielsen–Bucklin ΔT = −129.6·ln(1 − x_inh) inverted for wt %; methanol K-value loss
// (Moshfeghian 2011 express form), lb/MMscf at 14.696 psia / 60 °F (379.48 scf/lbmol).
function nbW(dT, M) { const x = 1 - Math.exp(-dT / 129.6); return 100 * x * M / (18.015 + x * (M - 18.015)); }
// 4.8: the ESD pages hold the inventory as P/Z (real gas). Independent Sutton (1985) + DAK (1975) Z for the hand checks.
function dakZ(sg, pPsia, tF) {
  const Tpc = 169.2 + 349.5 * sg - 74.0 * sg * sg, Ppc = 756.8 - 131.0 * sg - 3.6 * sg * sg;
  const Tr = (tF + 459.67) / Tpc, Pr = pPsia / Ppc;
  const A = [0.3265, -1.0700, -0.5339, 0.01569, -0.05165, 0.5475, -0.7361, 0.1844, 0.1056, 0.6134, 0.7210];
  const c1 = A[0] + A[1] / Tr + A[2] / Tr ** 3 + A[3] / Tr ** 4 + A[4] / Tr ** 5, c2 = A[5] + A[6] / Tr + A[7] / Tr ** 2, c3 = A[8] * (A[6] / Tr + A[7] / Tr ** 2);
  const zOf = (r) => 1 + c1 * r + c2 * r * r - c3 * r ** 5 + A[9] * (1 + A[10] * r * r) * (r * r / Tr ** 3) * Math.exp(-A[10] * r * r);
  let r = 0.27 * Pr / Tr;
  for (let k = 0; k < 200; k++) {
    const f = zOf(r) - 0.27 * Pr / (r * Tr), h = 1e-7 * Math.max(r, 1e-3);
    const d = (zOf(r + h) - 0.27 * Pr / ((r + h) * Tr) - f) / h, rn = r - f / d;
    if (Math.abs(rn - r) < 1e-13) { r = rn; break; } r = rn;
  }
  return 0.27 * Pr / (r * Tr);
}
function meohLossLbMMscf(pPsia, tF, W) {
  const Ps = pPsia / 35, Ts = (tF + 459.67) / 615;
  const om = 2.95 - 0.02607 * Ps + 8.92828e-5 * Ps * Ps - 0.851257 / Ts;
  const K = Math.exp(5.37 * (1 + om) * (1 - 1 / Ts)) / Ps;
  const x = (W / 32.04) / (W / 32.04 + (100 - W) / 18.015);
  return 1e6 * 32.04 / 379.48 * K * x;
}
const W_PER_BTUH = 0.29307107;
function gasC(k) { return 520 * Math.sqrt(k * Math.pow(2 / (k + 1), (k + 1) / (k - 1))); }
function kvRef(A, Q, G, mu) {
  const R = Q * 2800 * G / (mu * Math.sqrt(A));
  return 1 / (0.9935 + 2.878 / Math.sqrt(R) + 342.75 / Math.pow(R, 1.5));
}
function liquidAreaRef(Q, G, mu, dp, Kd, Kw) {
  let Kv = 1, A = 0;
  for (let i = 0; i < 50; i++) {
    A = Q / (38 * Kd * Kw * Kv) * Math.sqrt(G / dp);
    const nk = kvRef(Math.max(A, 0.110), Q, G, mu);
    if (Math.abs(nk - Kv) < 1e-7) { Kv = nk; A = Q / (38 * Kd * Kw * Kv) * Math.sqrt(G / dp); break; }
    Kv = nk;
  }
  return A;
}
function kMethodVent(tankPsig, idIn, L, SG, TF) {
  const P1 = tankPsig + 14.7, M = SG * 28.9647, T = TF + 459.67, rho = P1 * M / (10.732 * T);
  const f = 0.25 / Math.pow(Math.log10(0.0018 / (3.7 * idIn)), 2);
  const K = f * L / (idIn / 12) + 1.5;
  const KT = [1.2, 1.5, 2, 3, 4, 6, 8, 10, 15, 20, 40, 100];
  const XT = [0.525, 0.55, 0.593, 0.642, 0.678, 0.722, 0.75, 0.773, 0.807, 0.831, 0.877, 0.92];
  const YT = [0.612, 0.631, 0.635, 0.658, 0.67, 0.685, 0.698, 0.705, 0.718, 0.718, 0.718, 0.718];
  let i = 0; while (i < KT.length - 2 && K > KT[i + 1]) i++;
  const fr = (Math.log(K) - Math.log(KT[i])) / (Math.log(KT[i + 1]) - Math.log(KT[i]));
  const xl = XT[i] + fr * (XT[i + 1] - XT[i]), yl = YT[i] + fr * (YT[i + 1] - YT[i]);
  let x = tankPsig / P1, Y; if (x >= xl) { x = xl; Y = yl; } else Y = 1 - (1 - yl) * x / xl;
  const w = 0.525 * Y * idIn * idIn * Math.sqrt(x * P1 * rho / K);
  return w * 86400 / M * 379.49 / 1e6;
}
function idealOrificeMMscfd(d64, P1, SG, TR) {
  const A = Math.PI / 4 * Math.pow(d64 / 64, 2), M = 28.9647 * SG;
  const W = gasC(1.27) * A * P1 * Math.sqrt(M / TR);     // lb/h, Kd = 1
  return W / M * 379.49 * 24 / 1e6;
}
function towler(Ppsia, SG) {
  const a = Math.log(Ppsia), b = Math.log(SG);
  return 13.47 * a + 34.27 * b - 1.675 * a * b - 20.35;
}

module.exports = [
  // ── Flare (API 521) ────────────────────────────────────────────────────
  {
    name: 'G4 flare: 10 MMSCFD default — Q, API 521 flame length (SI fit), point-source radii, labels',
    wp: WP,
    run(app, assert) {
      app.hook.nav('flare'); app.flush(300);
      app.win.calcFlare();
      const Qb = 10e6 / 24 * 1000 * 0.98;                       // 408,333,333 BTU/h
      const QW = Qb * W_PER_BTUH;
      assert.near(rv(app, 'fl_res', 'Heat Release (MW)'), QW / 1e6, 0.01);
      const Lm = 0.00326 * Math.pow(QW, 0.478);                  // 23.7 m (was 13.0)
      assert.near(rv(app, 'fl_res', 'Flame Length (m)'), Lm, 0.06);
      assert.near(rv(app, 'fl_res', 'Flame Length (ft)'), Lm / 0.3048, 0.06);
      const r = (I) => Math.sqrt(0.2 * 1 * QW / 1000 / (4 * Math.PI * I));
      assert.near(num(trow(app, 'fl_res', '500 BTU')[3]), r(1.58), 0.06);   // 34.7 m
      assert.near(num(trow(app, 'fl_res', '3000 BTU')[3]), r(9.46), 0.06);  // 14.2 m
      assert.includes(trow(app, 'fl_res', '1500 BTU')[0], '2–3 min');
      assert.includes(trow(app, 'fl_res', '2000 BTU')[0], '30 s');
      noBadNumbers(assert, app, 'flare');
      reportHas(app, assert, ['Gas Flow Rate', 'Flame Length']);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'G4 flare: API 521 annex anchor Q = 6.15e8 W → L ≈ 52 m; calm wind accepted; bad inputs rejected',
    wp: WP,
    run(app, assert) {
      app.hook.nav('flare'); app.flush(300);
      const flow = 6.15e8 / W_PER_BTUH * 24 / (1000 * 1e6);    // MMSCFD at 1000 BTU/scf, 100 %
      set(app, { fl_flow: flow, fl_nhv: 1000, fl_eff: 100 });
      app.win.calcFlare();
      assert.within(rv(app, 'fl_res', 'Flame Length (m)'), 50, 54);
      // Calm wind: 0 m/s must not be replaced by the 5 m/s default (tilt ≈ 0°)
      set(app, { fl_W: 0 });
      app.win.calcFlare();
      assert.ok(rv(app, 'fl_res', 'Flame Tilt Angle') < 1, 'calm wind gives ~vertical flame');
      set(app, { fl_flow: 0 }); app.win.calcFlare();
      assert.match(errText(app, 'fl_res'), /Gas Flow Rate/);
      set(app, { fl_flow: -5 }); app.win.calcFlare();
      assert.match(errText(app, 'fl_res'), /Gas Flow Rate/);
      set(app, { fl_flow: 10, fl_F: 1.5 }); app.win.calcFlare();
      assert.match(errText(app, 'fl_res'), /Fraction Heat Radiated/);
      noBadNumbers(assert, app, 'flare invalid');
      // Navigating away before the 120 ms auto-calc timer must not throw.
      app.hook.nav('flare'); app.hook.nav('prv'); app.flush(300);
      assert.deepEqual(app.errors.map((e) => e.message), []);
    },
  },

  {
    name: 'G4 flare (6.6): fl_flow / fl_nhv stand in the unit of the header (10³ Sm³/d, MJ/Sm³ in Metric) and are stored in MMSCFD and BTU/SCF; the same physical result',
    wp: WP,
    run(app, assert) {
      // until 6.5 the fields stayed in field units and a small text under them gave the metric value; now the field itself follows the header
      app.hook.nav('flare'); app.flush(300);
      assert.strictEqual(String(app.el('fl_flow').value), '10');
      setMetric(app, true);
      try {
        app.hook.nav('flare'); app.flush(300);
        const U = app.win.WTS_units; for (const [id, v] of [['fl_flow', 10], ['fl_nhv', 1000]]) U.applyCanonical(app.el(id), v);
        // 1 MMSCF = 10⁶·0.0283168466 m³ = 28.3168 10³ m³; 1 Btu/scf = 1055.056 J / 0.0283168466 m³ = 0.0372589 MJ/m³
        const lab = (id) => String(app.el(id).closest('.fg-item').textContent); assert.includes(lab('fl_flow'), '10³ Sm³/d'); assert.includes(lab('fl_nhv'), 'MJ/Sm³');
        assert.near(num(app.el('fl_flow').value), 10 * 28.3168466, 0.06, 'flow'); assert.near(num(app.el('fl_nhv').value), 1000 * 1055.05585 / 0.0283168466 / 1e6, 0.006, 'NHV');
        assert.near(U.runCanonical(() => parseFloat(app.el('fl_flow').value)), 10, 1e-9, 'stored in MMSCFD');
        app.win.calcFlare();
        const Qb = 10e6 / 24 * 1000 * 0.98;
        assert.near(rv(app, 'fl_res', 'Heat Release (MW)'), Qb * W_PER_BTUH / 1e6, 0.01, 'same physical result in Metric');
      } finally { setMetric(app, false); }
      noBadNumbers(assert, app, 'flare companions');
    },
  },

  // ── PRV (API 520 / 526) ────────────────────────────────────────────────
  {
    name: 'G4 prv gas: conventional default A = 2.546 in² (L); Kb = 1 for conventional; balanced 40 % BP → Kb 0.845',
    wp: WP,
    run(app, assert) {
      app.hook.nav('prv');
      app.win.calcPRVgas();
      const P1 = 250 * 1.1 + 14.7, T = 760;
      const A = 50000 / (gasC(1.4) * 0.975 * P1) * Math.sqrt(T / 28.97);
      assert.near(rv(app, 'pg_res', 'Gas Coefficient C'), 356.1, 0.06);
      assert.near(rv(app, 'pg_res', 'Required Area A'), A, 2e-4);       // 2.5464 (was 2.771 with Kb 0.919)
      assert.near(rv(app, 'pg_res', 'Kb'), 1, 1e-9);
      assert.includes(rvText(app, 'pg_res', 'Selected API 526 Orifice'), 'L (2.853');
      // Balanced bellows, Pb = 100 psig = 40 % of set → Fig. 30 (10 % OP): 1 − 0.10·1.55
      app.select('pg_vtype', 'balanced'); set(app, { pg_pb: 100 });
      app.win.calcPRVgas();
      assert.near(rv(app, 'pg_res', 'Kb'), 0.845, 1e-3);
      assert.near(rv(app, 'pg_res', 'Required Area A'), A / 0.845, 2e-3);
      assert.includes(rvText(app, 'pg_res', 'Selected API 526 Orifice'), 'M (3.6');
      reportHas(app, assert, ['Set Pressure', 'Required Area A']);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'G4 prv gas: subcritical Eq. 12 (Pb 200 psig); k = 1 rejected; metric entry gives same area',
    wp: WP,
    run(app, assert) {
      app.hook.nav('prv');
      set(app, { pg_pb: 200 });
      app.win.calcPRVgas();
      const P1 = 289.7, P2 = 214.7, r = P2 / P1, k = 1.4;
      const F2 = Math.sqrt(k / (k - 1) * Math.pow(r, 2 / k) * (1 - Math.pow(r, (k - 1) / k)) / (1 - r));
      const A = 50000 / (735 * F2 * 0.975) * Math.sqrt(760 / (28.97 * P1 * (P1 - P2)));
      assert.includes(rvText(app, 'pg_res', 'Flow Regime'), 'Subcritical');
      assert.near(rv(app, 'pg_res', 'Required Area A'), A, 2e-4);
      set(app, { pg_pb: 30, pg_k: 1 });
      app.win.calcPRVgas();
      assert.match(errText(app, 'pg_res'), /Specific Heat Ratio/);
      noBadNumbers(assert, app, 'prv k=1');
      // Metric: same physical case entered in kPa(g), °C, kg/h
      app.hook.nav('home'); setMetric(app, true); app.hook.nav('prv');
      set(app, { pg_ps: 250 * 6.894757, pg_pb: 30 * 6.894757, pg_t: (300 - 32) / 1.8, pg_w: 50000 * 0.45359237, pg_k: 1.4 });
      app.win.calcPRVgas();
      // Metric results: area in mm² (1 in² = 645.16 mm²), P1 = 289.7 psia = 1,997 kPa(a)
      assert.near(rv(app, 'pg_res', 'Required Area A'), 2.5464 * 645.16, 1.5);
      assert.includes(rvText(app, 'pg_res', 'Required Area A'), 'mm²');
      assert.near(rv(app, 'pg_res', 'Relieving Pressure P₁'), 289.7 * 6.894757, 1);
      assert.includes(rvText(app, 'pg_res', 'Relieving Pressure P₁'), 'kPa(a)');
    },
  },
  {
    name: 'G4 prv liquid: certified 200 gpm (Kv iterated); non-certified uses 1.25·Ps − Pb; steam 51.5 form',
    wp: WP,
    run(app, assert) {
      app.hook.nav('prv');
      app.click('prvt3');
      app.win.calcPRVliquid();
      const Acert = liquidAreaRef(200, 0.85, 1.0, 330 - 30, 0.65, 1);
      assert.near(rv(app, 'pl_res', 'Required Area A'), Acert, 2e-4);          // ≈ 0.4297 in²
      app.select('pl_cert', 'no');
      app.select('pl_op', '25');
      app.win.calcPRVliquid();
      const Anc = liquidAreaRef(200, 0.85, 1.0, 1.25 * 300 - 30, 0.62, 1);    // Δp = 345 (was 382.5), Kp(25 %) = 1
      assert.near(rv(app, 'pl_res', 'Required Area A'), Anc, 2e-4);
      assert.near(rv(app, 'pl_res', 'Kp'), 1, 1e-9);
      app.select('pl_op', '10');
      app.win.calcPRVliquid();                                                  // Kp(10 %) ≈ 0.6 (Fig. 37)
      assert.near(rv(app, 'pl_res', 'Required Area A'), liquidAreaRef(200, 0.85, 1.0, 345, 0.62 * 0.6, 1), 2e-4);
      app.select('pl_op', '25');
      // Balanced bellows, Pb 30/300 = 10 % → Kw = 1 (Fig. 32 flat to 15 %)
      app.select('pl_cert', 'yes'); app.select('pl_vtype', 'balanced');
      app.win.calcPRVliquid();
      assert.near(rv(app, 'pl_res', 'Kw'), 1, 1e-9);
      app.click('prvt2');
      app.win.calcPRVsteam();
      assert.near(rv(app, 'ps_res', 'Required Area A'), 10000 / (51.5 * 564.7 * 0.975), 2e-4); // 0.3527
      app.select('ps_type', 'sup'); set(app, { ps_t: '' });
      app.win.calcPRVsteam();
      assert.match(errText(app, 'ps_res'), /Superheat temperature/);
      noBadNumbers(assert, app, 'prv liquid/steam');
    },
  },
  {
    name: 'G4 prv liquid regression: non-certified 10 % OP applies Kp 0.6 (150 psig, 500 gpm → 2.574 in², L); basis 1.25·Ps shown',
    wp: WP,
    run(app, assert) {
      app.hook.nav('prv');
      app.click('prvt3');
      set(app, { pl_ps: 150, pl_pb: 0, pl_q: 500, pl_sg: 1.0, pl_mu: 1 });
      app.select('pl_cert', 'no'); app.select('pl_op', '10'); app.select('pl_vtype', 'conv'); app.select('pl_rd', 'no');
      app.win.calcPRVliquid();
      const A25 = liquidAreaRef(500, 1.0, 1, 187.5, 0.62, 1);                  // 1.544 in² without Kp
      const A10 = liquidAreaRef(500, 1.0, 1, 187.5, 0.62 * 0.6, 1);            // ≈ 2.574 in²
      assert.near(A25, 1.544, 2e-3);
      assert.near(rv(app, 'pl_res', 'Kp'), 0.6, 1e-9);
      assert.near(rv(app, 'pl_res', 'Required Area A'), A10, 2e-4);
      assert.within(rv(app, 'pl_res', 'Required Area A'), 2.56, 2.59);
      assert.includes(rvText(app, 'pl_res', 'Selected API 526 Orifice'), 'L (2.853');
      assert.near(rv(app, 'pl_res', 'Relieving Pressure'), 165, 1e-6);
      assert.includes(rvText(app, 'pl_res', 'Sizing Basis'), '187.5');
      assert.includes(rvText(app, 'pl_res', 'Equation Used'), '10% OP');
      assert.ok(!/25% OP/.test(rvText(app, 'pl_res', 'Equation Used')), 'equation label follows the selected overpressure');
      app.select('pl_op', '25'); app.win.calcPRVliquid();
      assert.near(rv(app, 'pl_res', 'Required Area A'), A25, 2e-4);
      assert.includes(rvText(app, 'pl_res', 'Selected API 526 Orifice'), 'K (1.838');
      app.select('pl_cert', 'yes'); app.win.calcPRVliquid();                  // certified: no Kp row
      assert.ok(!rows(app, 'pl_res').some((r) => r.l.indexOf('Kp') !== -1), 'certified result has no Kp row');
      noBadNumbers(assert, app, 'prv liquid Kp');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'G4 prv metric regression: Steam / Liquid / Gas tabs keep kPa(g), °C, L/min after tab switches; gas area unchanged',
    wp: WP,
    run(app, assert) {
      const label = (id) => { const e = app.el(id); const it = e && e.parentNode; const l = it && it.querySelector('label'); return l ? String(l.textContent) : ''; };
      const shown = (id) => parseFloat(app.win.WTS_units.displayValue(app.el(id)));
      app.hook.nav('home'); setMetric(app, true); app.hook.nav('prv'); app.flush(100);
      assert.includes(label('pg_ps'), 'kPa(g)');
      assert.near(shown('pg_ps'), 250 * 6.89476, 0.2);
      app.click('prvt2'); app.flush(10);
      assert.includes(label('ps_ps'), 'kPa(g)');
      assert.near(shown('ps_ps'), 500 * 6.89476, 0.2);
      assert.includes(label('ps_w'), 'kg/hr');
      app.click('prvt3'); app.flush(10);
      assert.includes(label('pl_ps'), 'kPa(g)');
      assert.includes(label('pl_q'), 'L/min');
      assert.near(shown('pl_q'), 200 * 3.78541, 0.2);
      app.click('prvt1'); app.flush(10);
      assert.includes(label('pg_ps'), 'kPa(g)');
      assert.includes(label('pg_t'), '°C');
      assert.near(shown('pg_ps'), 250 * 6.89476, 0.2);
      assert.near(shown('pg_t'), (300 - 32) / 1.8, 0.06);                  // 148.9 °C (1 dp display)
      app.win.calcPRVgas();
      assert.near(rv(app, 'pg_res', 'Required Area A'), 2.5464 * 645.16, 1.5);   // mm² in Metric
      // Round trip back to imperial restores the canonical values.
      app.hook.nav('home'); setMetric(app, false); app.hook.nav('prv'); app.flush(100);
      app.click('prvt3'); app.click('prvt1'); app.flush(10);
      assert.includes(label('pg_ps'), 'psig');
      assert.near(shown('pg_ps'), 250, 1e-6);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'G4 prv inlet line: K-method ΔP includes gc (default 3" line ≈ 18.3 psi, 7.3 % → FAIL)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('prv');
      app.click('prvt4');
      app.win.calcPRVinlet();
      const A = Math.PI / 4 * Math.pow(3.068 / 12, 2), V = 50000 / (3600 * 1.2 * A);
      const K = 0.018 * 15 * 12 / 3.068 + 0.5 + 2 * 30 * 0.018 + 8 * 0.018;
      const dP = K * 1.2 * V * V / (2 * 32.174 * 144);
      assert.near(rv(app, 'pi_res', 'Gas Velocity'), V, 0.01);
      assert.near(rv(app, 'pi_res', 'Inlet ΔP'), dP, 0.01);                  // 18.3 psi (was 588)
      assert.includes(rvText(app, 'pi_res', 'Status'), 'FAIL');
      set(app, { pi_el: '', pi_gv: '' });                                      // blank = none, no NaN
      app.win.calcPRVinlet();
      noBadNumbers(assert, app, 'prv inlet blank fittings');
    },
  },

  // ── Flame arrestor ─────────────────────────────────────────────────────
  {
    name: 'G4 flamearr: 500 MSCFD MW 18 @ 30 °C → 364.6 ACFM; K-method ΔP with K 11 → 3" recommended; metric same',
    wp: WP,
    run(app, assert) {
      app.hook.nav('flamearr');
      app.win.calcFlameArr();
      const TR = 86 + 460, acfm = 500e3 / 1440 * TR / 520, rho = 14.7 * 18 / (10.7316 * TR);
      assert.near(rv(app, 'fa_res', 'ACFM'), acfm, 0.1);
      assert.near(rv(app, 'fa_res', 'Gas Density'), rho, 1e-4);
      const dp = (id, K) => { const V = acfm / (Math.PI / 4 * Math.pow(id / 12, 2)) / 60; return K * rho * V * V / (2 * 32.174 * 144); };
      assert.near(num(trow(app, 'fa_res', '3"')[2]), dp(3.068, 11), 2e-3);   // 0.751 psi
      assert.near(num(trow(app, 'fa_res', '2"')[2]), dp(2.067, 11), 2e-3);   // 3.645 psi → FAIL
      assert.includes(app.el('fa_res').textContent, 'Recommended: 3"');
      set(app, { fa_k: 30 }); app.win.calcFlameArr();
      assert.near(num(trow(app, 'fa_res', '4"')[2]), dp(4.026, 30), 2e-3);
      set(app, { fa_q: 0 }); app.win.calcFlameArr();
      assert.match(errText(app, 'fa_res'), /Gas Flow/);
      noBadNumbers(assert, app, 'flamearr');
      app.hook.nav('home'); setMetric(app, true); app.hook.nav('flamearr');
      set(app, { fa_q: 500 * 28.316847, fa_p: 0, fa_dp: 6.894757, fa_k: '' });
      app.win.calcFlameArr();
      assert.near(rv(app, 'fa_res', 'ACFM'), acfm, 0.2);
      assert.includes(app.el('fa_res').textContent, 'Recommended: 3"');
      reportHas(app, assert, ['Gas MW', 'ACFM']);
    },
  },
  {
    name: 'G4 flamearr metric regression: ΔP / velocity / density results shown in kPa, m/s, kg/m³ (same units as the ΔP input)',
    wp: WP,
    run(app, assert) {
      const TR = 86 + 460, acfm = 500e3 / 1440 * TR / 520, rho = 14.7 * 18 / (10.7316 * TR);
      const V = (id) => acfm / (Math.PI / 4 * Math.pow(id / 12, 2)) / 60;          // ft/s
      const dp = (id) => 11 * rho * V(id) * V(id) / (2 * 32.174 * 144);            // psi
      const hdr = () => app.findAll('#fa_res th').map((t) => String(t.textContent));
      // Imperial: psi / ft/s headers, psi values
      app.hook.nav('flamearr'); app.win.calcFlameArr();
      assert.ok(hdr().some((h) => /ΔP \(psi\)/.test(h)), 'imperial ΔP header in psi: ' + hdr());
      assert.ok(hdr().some((h) => /Velocity \(ft\/s\)/.test(h)), 'imperial velocity header in ft/s');
      assert.near(num(trow(app, 'fa_res', '3"')[1]), V(3.068), 0.06);
      assert.near(rv(app, 'fa_res', 'Allowable'), 1, 1e-9);
      // Metric: same case entered in m³/d and kPa
      app.hook.nav('home'); setMetric(app, true); app.hook.nav('flamearr');
      set(app, { fa_q: 500 * 28.3168, fa_p: 0, fa_dp: 6.89476, fa_k: '' });
      app.win.calcFlameArr();
      assert.ok(hdr().some((h) => /ΔP \(kPa\)/.test(h)), 'metric ΔP header in kPa: ' + hdr());
      assert.ok(hdr().some((h) => /Velocity \(m\/s\)/.test(h)), 'metric velocity header in m/s');
      assert.near(num(trow(app, 'fa_res', '3"')[2]), dp(3.068) * 6.89476, 0.01);   // ≈ 5.18 kPa
      assert.near(num(trow(app, 'fa_res', '3"')[1]), V(3.068) * 0.3048, 0.06);     // m/s
      assert.near(rv(app, 'fa_res', 'Gas Density'), rho * 16.0185, 2e-3);         // kg/m³
      assert.includes(rows(app, 'fa_res').find((r) => r.l.indexOf('Gas Density') !== -1).l, 'kg/m³');
      assert.near(rv(app, 'fa_res', 'Allowable'), 6.89476, 1e-3);
      assert.includes(rows(app, 'fa_res').find((r) => r.l.indexOf('Allowable') !== -1).l, 'kPa');
      assert.includes(trow(app, 'fa_res', '3"')[3], 'OK');
      assert.includes(trow(app, 'fa_res', '2"')[3], 'FAIL');
      assert.includes(app.el('fa_res').textContent, 'Recommended: 3"');
      noBadNumbers(assert, app, 'flamearr metric');
      // Flip back to imperial without recalculating: outputs revert to psi.
      setMetric(app, false);
      assert.near(num(trow(app, 'fa_res', '3"')[2]), dp(3.068), 2e-3);
      assert.ok(hdr().some((h) => /ΔP \(psi\)/.test(h)), 'header back to psi after flip');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },

  // ── ARC (automatic recirculation) valve ────────────────────────────────
  {
    name: 'G4 arc: Pd@Qmin = Pn + 0.6(Pso − Pn) = 440 psig, ΔP 390, 3.31 m³/h → 1.5"; invalid rejected; metric same',
    wp: WP,
    run(app, assert) {
      app.hook.nav('arc');
      app.win.calcARC();
      assert.near(rv(app, 'av_res', 'discharge'), 440, 1e-6);
      assert.near(rv(app, 'av_res', 'Bypass'), 390, 1e-6);
      assert.near(rv(app, 'av_res', 'Recirc Flow'), 500 * 0.158987 / 24, 0.01);
      assert.includes(rvText(app, 'av_res', 'Valve size for the recirculation flow'), '1.5"');      // 6.6: the row says what the size is for
      set(app, { av_qmin: 6000 }); app.win.calcARC();
      assert.match(errText(app, 'av_res'), /Min process flow/);
      set(app, { av_qmin: '' }); app.win.calcARC();
      assert.match(errText(app, 'av_res'), /Min Process Flow/);
      noBadNumbers(assert, app, 'arc');
      app.hook.nav('home'); setMetric(app, true); app.hook.nav('arc');
      set(app, { av_qn: 5000 * 0.158987, av_qmin: 500 * 0.158987, av_pso: 500 * 6.894757, av_pdn: 350 * 6.894757, av_ret: 50 * 6.894757 });
      app.win.calcARC();
      // v3.0: results follow the unit system (v1.8 showed 390 psi / 440 psig in Metric too).
      assert.near(rv(app, 'av_res', 'Bypass'), 390 * 6.894757, 1);                 // 2689 kPa
      assert.includes(rvText(app, 'av_res', 'Bypass'), 'kPa');
      assert.near(rv(app, 'av_res', 'discharge'), 440 * 6.894757, 1);              // 3034 kPa(g)
      assert.includes(rvText(app, 'av_res', 'discharge'), 'kPa(g)');
      assert.includes(rvText(app, 'av_res', 'Recirc Flow'), 'm³/d');
      // Unit flip re-runs the shown result: back to psi.
      setMetric(app, false); app.flush(10);
      assert.near(rv(app, 'av_res', 'Bypass'), 390, 0.06);
      assert.includes(rvText(app, 'av_res', 'Bypass'), 'psi');
    },
  },

  // ── ESD Hi-Pilot (prism-build/23) ──────────────────────────────────────
  {
    name: 'G4 esdhi: heater shell 292 ft³ @ 23 °F (Hi-Pilot 112 = 90 % of MAWP 125, RV 125) — inventory referred to 60 °F; t_fill 0.61 s FAIL; 1 MMscfd PASS; Hi-Pilot above 90 % of MAWP cautioned',
    wp: WP, opts: SRC,
    run(app, assert) {
      app.hook.nav('esdhi');
      app.click('wts_esdhi_calc');
      const Vstd = 292 * 519.67 / (23 + 459.67);
      const q = 39.28e6 / 86400;
      const cell = (lbl) => num(trow(app, 'wts_esdhi_results', lbl)[1]);
      // 4.8: real gas — inventory V_std·(P/Z)/14.7 with Z (SG 0.78, 23 °F) by Sutton + DAK (ideal: 2,710 scf, 0.61 s).
      const m = (pg) => (pg + 14.7) / dakZ(0.78, pg + 14.7, 23), tF = Vstd * (m(125) - m(112)) / 14.7 / q;
      assert.near(cell('Inventory @ Hi-Pilot'), Vstd * m(112) / 14.7, 2);          // 2,816 scf
      assert.near(cell('Time to reach RV'), tF, 0.006);                            // 0.66 s
      // defaults follow the 10 %-below-MAWP rule: no Hi-Pilot or RV caution
      assert.ok(!/Caution/.test(app.el('wts_esdhi_results').textContent), 'no caution at the defaults');
      // 4.6.2: q·t_resp is the gas entering the section; only q·(t_resp − t_fill) vents through the RV
      // (the whole q·t_resp = 2,273 scf was reported as vented, on a PASS too).
      assert.near(cell('Gas entering section'), q * 5, 1);
      // 6.6 (A10): the shorter time counts, with the gas warming up: t_fill ÷ Cp/Cv of the real gas at the RV (1.30 for SG 0.78 at 140 psia)
      const tW = cell('Time to reach RV, gas warming up'); assert.within(tF / tW, 1.27, 1.33);
      assert.near(cell('Gas released'), q * (5 - tW), 3);                                // 2,041 scf (1,971 at constant temperature)
      assert.includes(app.el('wts_esdhi_results').textContent, 'FAIL');
      set(app, { wts_esdhi_q: 1 });
      app.click('wts_esdhi_calc');
      assert.near(cell('Time to reach RV'), Vstd * (m(125) - m(112)) / 14.7 / (1e6 / 86400), 0.03); // 26.1 s (ideal 24.0)
      assert.includes(app.el('wts_esdhi_results').textContent, 'PASS');
      set(app, { wts_esdhi_hp: 120 }); app.click('wts_esdhi_calc');      // 96 % of MAWP
      assert.match(app.el('wts_esdhi_results').textContent, /less than 10 % below MAWP.*≤ 112 psig/);      // 6.6: 112.5 is rounded down, 113 is above 90 % of the MAWP
      set(app, { wts_esdhi_hp: 112 });
      set(app, { wts_esdhi_volume: '' });
      app.click('wts_esdhi_calc');
      assert.match(app.el('wts_esdhi_results').textContent, /Section volume must be > 0/);
      noBadNumbers(assert, app, 'esdhi');
      set(app, { wts_esdhi_volume: 292 }); app.click('wts_esdhi_calc');
      reportHas(app, assert, ['Section Volume', 'Rationale', 'PASS']);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },

  // ── ESD Lo-Pilot (prism-build/24) ──────────────────────────────────────
  {
    name: 'G4 esdlo (v3.0 trip criterion): 4.36 ft³, 0.05 MMscfd, 5 s → ΔP 9.76 psi, PSL 1966 psig trips in 2.56 s; slow / nuisance cases fail',
    wp: WP, opts: SRC,
    run(app, assert) {
      app.hook.nav('esdlo');
      set(app, { wts_esdlo_volume: 4.36, wts_esdlo_pflow: 1971, wts_esdlo_qleak: 0.05, wts_esdlo_whsip: 1500, wts_esdlo_tresp: 5, wts_esdlo_margin: 5 });
      app.click('wts_esdlo_calc_btn');
      // Hand calc: 0.05e6/86400·5 = 2.8935 scf; ideal ΔP = 2.8935·14.7/4.36 = 9.7557 psi; dP/dt = 1.9511 psi/s.
      // 4.8: the page balances P/Z (real gas): M(p) = (p + 14.7)/Z − 14.7/Z_atm falls at that rate (Z by Sutton + DAK).
      const dP = 0.05e6 / 86400 * 5 * 14.7 / 4.36, rate = dP / 5;
      const Mf = (tF) => (pg) => (pg + 14.7) / dakZ(0.78, pg + 14.7, tF) - 14.7 / dakZ(0.78, 14.7, tF);
      const inv = (M, t) => { let lo = 0, hi = 3000; for (let k = 0; k < 80; k++) { const x = (lo + hi) / 2; if (M(x) < t) lo = x; else hi = x; } return lo; };
      const M60 = Mf(60), dPr = 1971 - inv(M60, M60(1971) - dP);
      assert.near(num(trow(app, 'wts_esdlo_results', 'Pressure drop')[1]), dPr, 0.01);                 // 6.18 psi
      // Before (v1.8): PSL = 1971 − 9.76 − 5 = 1956 psig, status 'PSL reachable' only because WHSIP 1500 < P_after.
      assert.near(rv(app, 'wts_esdlo_results', 'Recommended PSL setpoint'), 1966, 0.51);
      assert.near(num(trow(app, 'wts_esdlo_results', 'Time to reach PSL')[1]), (M60(1971) - M60(1966)) / rate, 0.01);   // 4.05 s (ideal 2.56)
      assert.includes(app.el('wts_esdlo_status').textContent, 'PASS');
      // WHSIP above the flowing pressure (every flowing well) no longer fails the case (v1.8: 'below WHSIP').
      set(app, { wts_esdlo_whsip: 2100 }); app.click('wts_esdlo_calc_btn');
      assert.includes(app.el('wts_esdlo_status').textContent, 'PASS');
      // Section at 160 °F: the P/Z rate × 619.67/519.67, Z at 160 °F.
      set(app, { wts_esdlo_temp: 160 }); app.click('wts_esdlo_calc_btn');
      const M160 = Mf(160);
      assert.near(num(trow(app, 'wts_esdlo_results', 'Pressure drop')[1]), 1971 - inv(M160, M160(1971) - dP * 619.67 / 519.67), 0.01);
      // Too slow: 2 s required → reaches only 1971 − 2·rate·(619.67/519.67) = 1966.35 > PSL 1966 → FAIL.
      set(app, { wts_esdlo_tresp: 2 }); app.click('wts_esdlo_calc_btn');
      assert.includes(app.el('wts_esdlo_status').textContent, 'FAIL');
      assert.ok(app.win.WTS_state.esdLoPilot.inTime === false, 'not in time');
      // A set point inside the false-trip margin fails.
      set(app, { wts_esdlo_tresp: 5, wts_esdlo_temp: 60, wts_esdlo_psl: 1968 }); app.click('wts_esdlo_calc_btn');
      assert.includes(app.el('wts_esdlo_status').textContent, 'false-trip margin');
      // A checked set point below the window: 1950 psig needs 21/1.9511 = 10.8 s > 5 s → FAIL.
      set(app, { wts_esdlo_psl: 1950 }); app.click('wts_esdlo_calc_btn');
      assert.near(app.win.WTS_state.esdLoPilot.timeToTrip_s, (M60(1971) - M60(1950)) / rate, 0.02);   // 17.0 s (ideal 10.8)
      assert.includes(app.el('wts_esdlo_status').textContent, 'FAIL');
      set(app, { wts_esdlo_volume: '' }); app.click('wts_esdlo_calc_btn');
      assert.match(app.el('wts_esdlo_results').textContent, /Section volume must be > 0/);
      noBadNumbers(assert, app, 'esdlo');
      set(app, { wts_esdlo_volume: 4.36, wts_esdlo_psl: '' }); app.click('wts_esdlo_calc_btn');
      reportHas(app, assert, ['Section Gas Temperature', 'Recommended PSL', 'PASS']);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },

  // ── Hydrate (prism-build/25) ───────────────────────────────────────────
  {
    name: 'G4 hydrate: Towler–Mokhatab T_hyd (SG 0.6 @ 1000 psia ≈ 61 °F, rises with SG); MeOH rate (larger of Hammerschmidt / Nielsen–Bucklin + K-value vapour loss, 4.6.2)',
    wp: WP, opts: SRC,
    run(app, assert) {
      const Th = app.win.WTS_hydrate_temp;
      assert.near(Th(1000, 0.6), towler(1000, 0.6), 1e-9);
      assert.within(Th(1000, 0.6), 59, 64);                                   // Katz chart ≈ 61-62 °F
      assert.ok(Th(1000, 0.7) > Th(1000, 0.6), 'heavier gas → higher hydrate T');
      app.hook.nav('hydrate'); app.flush(10);
      set(app, { wts_hydrate_sg: 0.65, wts_hydrate_qw: 400, wts_hydrate_safety: 5 });
      for (let i = 0; i < 4; i++) set(app, { ['wts_hydrate_inj_' + i]: 0 });
      app.click('wts_hydrate_run');
      const TH = towler(885 + 14.696, 0.65);
      const dT = TH - (41 - 5);
      // 4.6.2: design wt % = the larger of Hammerschmidt and Nielsen–Bucklin (the Chemical
      // Injection rule) and the methanol lost to the gas = K-value loss × 25 MMscf/d (was a flat
      // +30 % on Hammerschmidt: 24.7 wt %, 13,990 cc/min at this node).
      const W = Math.max(dT * 32 * 100 / (2335 + dT * 32), nbW(dT, 32.04));
      // 4.8: the Chemical Injection node engine and defaults — free water at SG 1.05 (350.2 lb/bbl) plus the water
      // condensed between the 2,000 psig / 105 °F inflow and this node (Bukacek, Wagner–Pruss vapour pressure), neat
      // methanol at ρ = 0.796 × 8.337 lb/gal (was free water at 350 lb/bbl and 6.6 lb/gal: 25,837 cc/min).
      const pvW = (tF) => { const A = [-7.85951783, 1.84408259, -11.7866497, 22.6807411, -15.9618719, 1.80122502];
        const T = (tF + 459.67) / 1.8, u = 1 - T / 647.096;
        return 22.064e6 * Math.exp(647.096 / T * (A[0] * u + A[1] * u ** 1.5 + A[2] * u ** 3 + A[3] * u ** 3.5 + A[4] * u ** 4 + A[5] * u ** 7.5)) / 6894.757293168; };
      const buk = (p, tF) => 47484 * pvW(tF) / p + Math.pow(10, -3083.87 / (tF + 459.6) + 6.69449);
      const water = 400 * 350.2 * 1.05 / 24 + 25 * (buk(2000 + 14.696, 105) - buk(885 + 14.696, 41)) / 24;
      const mi = water * W / (100 - W);
      const vap = meohLossLbMMscf(885 + 14.696, 41, W) * 25 / 24;
      const cc = (mi + vap) / (0.796 * 8.337) * 3785.411784 / 60;
      const r = trow(app, 'wts_hydrate_summary', 'WH Choke → Heater Inlet');
      assert.near(num(r[1]), TH, 0.06);
      assert.near(num(r[3]), dT, 0.06);
      assert.near(num(r[4]), W, 0.06);
      assert.near(num(r[5]), cc, 0.06 * cc / 100 + 0.1);
      noBadNumbers(assert, app, 'hydrate');
      // Results are a plain table (not visible to the harness DOM) — inputs only here.
      const hm = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.includes(hm, 'Gas SG'); assert.includes(hm, 'Upstream P');
    },
  },

  // ── Liquid line / RO (prism-build/26) ──────────────────────────────────
  {
    name: 'G4 liquidline: 4" LCV Cv 230 @ 1440 psig blowby 313.6 MMscfd; K-method vent 29.5 MMscfd; RO ideal-nozzle',
    wp: WP, opts: SRC,
    run(app, assert) {
      app.hook.nav('liquidline'); app.flush(10);
      app.click('wts_ll_calc_btn');
      const P1 = 1454.7, TR = 559.67, SG = 0.78;
      const qLcv = 816 * 230 * P1 / Math.sqrt(SG * TR) * 24 / 1e6;
      const qVent = kMethodVent(50, 6.065, 100, SG, 100);
      const cell = (lbl) => num(trow(app, 'wts_ll_results', lbl)[1]);
      assert.near(cell('Max Gas Rate Through LCV'), qLcv, 0.01);
      assert.near(cell('Vent Line Max Capacity'), qVent, 0.01);
      assert.near(cell('Installed RO Throughput'), idealOrificeMMscfd(58, P1, SG, TR) / Math.sqrt(cell('Gas Z in front of the RO')), 0.03);      // real gas since 6.6 (review p12)
      // Required bore: ideal-nozzle flow at that bore equals the vent capacity
      const dReq = cell('Required RO Bore');
      assert.near(idealOrificeMMscfd(dReq, P1, SG, TR) / Math.sqrt(cell('Gas Z in front of the RO')), qVent, 0.05);
      assert.includes(trow(app, 'wts_ll_results', 'RO Required?')[1], 'YES');
      // Tank rated 5 psig, 2" × 300 ft vent — subsonic branch of the K-method vent form
      assert.near(app.win.WTS_vent_capacity(2, 40, 300, 5, 0.65, 60), kMethodVent(5, 2.067, 300, 0.65, 60), 1e-6);
      noBadNumbers(assert, app, 'liquidline');
    },
  },

  // ── Pipe life (prism-build/27) ─────────────────────────────────────────
  {
    name: 'G4 pipelife: B31.3 MAWP (4" SCH80 A333-6 → 3186 psig), mixture velocity, B36.10 XXS walls',
    wp: WP, opts: SRC,
    run(app, assert) {
      app.storage.removeItem && app.storage.removeItem('wts_pipelife');
      app.hook.nav('pipelife'); app.flush(500);
      const mawp = (S, t, od) => 2 * S * t / (od - 0.8 * t);
      assert.near(num(app.el('wts_pl_seg1_mawp').textContent), mawp(20000, 0.337, 4.5), 1);          // 3186
      assert.near(num(app.el('wts_pl_seg2_mawp').textContent), mawp(66700 / 3, 0.674, 4.5), 1);      // 7566 (X52)
      // Choke → Heater: 10 MMscfd at 500 psig / 100 °F + 1200 bpd liquid in 3" XXS
      // (v3.0 default: ID 3.500 − 2·0.600 = 2.300"; v1.8 'SCH 180' 0.552" wall gave ID 2.396", 116.2 ft/s)
      const acfs = 10e6 / 86400 * (14.696 / 514.696) * (559.67 / 519.67) + 1200 * 5.615 / 86400;
      const v = acfs / (Math.PI / 4 * Math.pow(2.300 / 12, 2));
      assert.near(num(app.el('wts_pl_seg3_vel').textContent), v, 0.06);                            // 126.1 ft/s
      // ASME B36.10M XXS walls (Sch 180 is not a B36.10M schedule and is gone from the table)
      const S = app.win.WTS_PIPELIFE_SCHEDULES;
      [['2', 0.436], ['3', 0.600], ['4', 0.674], ['6', 0.864], ['8', 0.875]].forEach(([n, t]) => assert.near(S[n].XXS, t, 1e-9, n + '" XXS'));
      [['2', 0.344], ['3', 0.438], ['4', 0.531], ['6', 0.719], ['8', 0.906]].forEach(([n, t]) => assert.near(S[n]['160'], t, 1e-9, n + '" Sch 160'));
      assert.ok(!Object.keys(S).some((n) => S[n]['180'] != null), 'no Sch 180 entries');
      assert.includes(app.el('wts_pl_seg3_pipe').textContent, 'XXS');
      noBadNumbers(assert, app, 'pipelife');
      reportHas(app, assert, ['Sand Production', 'Overall min RSL']);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
