// Release 6.6, corrections of the engineering check, lane E3: Pipe Service Life (pipelife), the erosional velocity and sand card of Pipe Sizing (pipesz)
// and the sand check of the Test Data Sheet (testlog). Every number here is worked out in the test on its own way, never with the function under test.
//   A1  a segment flowing above its MAWP or its typed Design P     A3  the wall a typed Design P needs ends the life     A4  a hose has no built-in rating
//   m1  a new pipe size starts from its own wall     m2  as A1     m3  a sand rate counts as sand expected     m4  sand without gas
//   C2  sand erosion in a bend: impact angle arctan(1/√(2·R/D)), the whole DNV-RP-O501 bend formula for R/D 1.5, 3, 5 and 10; the three readers of it
'use strict';
const F = require('./_ui63-frame');
const WP = 'V66G';
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, id, v) => {      // as a person does: type over the field, leave it; a list is chosen
  const e = app.$(id); if (!e) throw new Error('no field ' + id);
  if (e.tagName === 'SELECT') { e.value = String(v); e.dispatchEvent(new app.win.Event('input', { bubbles: true })); } else F.type(app, e, v);
  e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(500);
};
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const open = (app, r) => { F.go(app, r); app.flush(500); };
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(500); };
const cell = (app, i, k) => txt(app.$('wts_pl_seg' + i + '_' + k)), row = (app, i, k) => txt(app.find('[data-pl-m="' + i + '_' + k + '"]'));      // table of the report, row on the page
const lines = (app) => Array.from(app.$('pgBody').querySelectorAll('#wts_pl_warns>div,.pgk-l')).map(txt).filter((l) => /^[✗⚠]/.test(l) && !/type the rating of this hose/.test(l));      // the hose asks for its rating until one is typed (review of 6.6, p1: repair66-r2)

// DNV-RP-O501 (2015) section 4.7, pipe bend, step by step (SI inside); steel K 2.0e-9, n 2.6, 7800 kg/m³; sand 2650 kg/m³; C1 2.5; GF 1
function bend(o) {
  const mp = o.lbd * 0.45359237 / 86400, U = o.v * 0.3048, D = o.D * 0.0254, rm = o.rho * 16.018463, mu = o.mu / 1000;
  const alpha = Math.atan(1 / Math.sqrt(2 * o.R)), s = Math.sin(alpha);                                   // step 1: impact angle
  const At = Math.PI * D * D / (4 * s);                                                                    // step 2: area exposed to erosion
  const A = rm * rm * Math.tan(alpha) * U * D / (2650 * mu);                                               // step 3: dimensionless A
  let gc = rm / (2650 * (1.88 * Math.log(A) - 6.04)); if (!(gc > 0 && gc < 0.1)) gc = 0.1;                 // step 4: critical particle size γc
  const g = (o.dp || 250) * 1e-6 / D, G = g < gc ? g / gc : 1;                                             // step 5: particle size correction
  const Fa = 0.6 * Math.pow(s + 7.2 * (s - s * s), 0.6) * (1 - Math.exp(-20 * alpha));                     // step 6: ductile angle function
  return { mmy: 2.0e-9 * Fa * Math.pow(U, 2.6) / (7800 * At) * G * 2.5 * mp * 3.15e10, deg: alpha * 180 / Math.PI, A, gc, G, F: Fa };
}
// flow of the erosional card by API RP 14E, written out: mixture density (lb/ft³), velocity (ft/s), viscosity by volume share (gas 0.012 cP, liquid 1 cP)
function card(o) {
  const P = o.p + 14.696, T = o.t + 459.67, g = o.z * o.glr * T / (21.25 * P);
  return { rho: (12409 * o.sl * P + 2.7 * o.glr * o.sg * P) / (198.7 * P + o.glr * T * o.z), v: o.ql / 1000 * (9.35 + g) / (Math.PI / 4 * o.D * o.D), mu: (0.012 * g + 9.35) / (9.35 + g), qg: o.ql * o.glr / 1e6 };
}
const CARD = { p: 500, t: 100, ql: 5000, glr: 1000, sl: 0.85, sg: 0.7, z: 0.9, D: 3.826 };      // the card as it opens
// flow of a row of Pipe Service Life as the page opens (10 MMscf/d of SG 0.65, 1000 bbl/d oil SG 0.80, 200 bbl/d water), ideal gas at 14.696 psia and 60 °F
function rowFlow(o) {
  const P = o.p + 14.696, T = o.t + 459.67, qg = (o.qg == null ? 10 : o.qg) * 1e6 / 86400 * 14.696 / P * T / 519.67, qo = (o.qo == null ? 1000 : o.qo) * 5.615 / 86400, qw = 200 * 5.615 / 86400, q = qg + qo + qw, D = o.OD - 2 * o.wt;
  return { v: q / (Math.PI / 4 * D * D / 144), rho: (P * 28.9647 * 0.65 / (10.7316 * T) * qg + 62.37 * (0.8 * qo + qw)) / q, mu: (0.012 * qg + qo + qw) / q, D };
}
const wear = (o, lb) => { const f = rowFlow(o); return bend({ lbd: (lb == null ? 50 : lb) * (o.qg == null ? 10 : o.qg), v: f.v, D: f.D, rho: f.rho, mu: f.mu, R: 1.5 }).mmy / 0.0254; };      // mpy

module.exports = [
  {
    name: 'C2 sand erosion in a bend: angle arctan(1/√(2·R/D)); the whole bend formula worked out here for R/D 1.5, 3, 5 and 10 on the card and in the engine', wp: WP,
    run(app, assert) {
      open(app, 'pipesz'); const W = app.win, f = card(CARD), S = () => W.WTS_state.pipeErosion;
      const want = { 1.5: [30, 0.66], 3: [22.208, 0.4447], 5: [17.548, 0.3148], 10: [12.604, 0.1858] };      // degrees, mm/y at 200 lb/MMscf
      enter(app, 'ev_sand', '200');
      Object.keys(want).forEach((R) => {
        const own = bend({ lbd: 200 * f.qg, v: f.v, D: 3.826, rho: f.rho, mu: f.mu, R: +R });
        assert.near(own.deg, want[R][0], 1e-3, 'angle at R/D ' + R); assert.near(own.mmy, want[R][1], 1e-4, 'mm/y at R/D ' + R);
        enter(app, 'ev_rd', R); assert.rel(S().E * 0.0254, own.mmy, 1e-6, 'the card at R/D ' + R);
        const e = W.WTS_sandErosion_compute(app.toWin({ model: 'dnv_bend', sand_lb_d: 200 * f.qg, v_fps: f.v, D_in: 3.826, rho_m_lbft3: f.rho, mu_m_cp: f.mu, particle_um: 250, bend_RD: +R, GF: 1 }));
        [['alpha_deg', 'deg'], ['A', 'A'], ['gammaC', 'gc'], ['G', 'G'], ['F', 'F'], ['E_mm_y', 'mmy']].forEach((k) => assert.rel(e[k[0]], own[k[1]], 1e-9, k[0] + ' at R/D ' + R));
      });
      enter(app, 'ev_rd', '5'); assert.match(txt(app.$('ev_res')), /12\.4 mpy \(0\.31 mm\/y\).*⚠ Sand erosion exceeds 0\.1 mm\/y/); assert.match(report(app), /⚠ Sand erosion exceeds 0\.1 mm\/y/);
      enter(app, 'ev_rd', '1.5'); enter(app, 'ev_sand', '50'); assert.match(txt(app.$('ev_res')), /6\.5 mpy \(0\.16 mm\/y\).*⚠ Sand erosion exceeds 0\.1 mm\/y/); assert.ok(!/✓ Sand/.test(txt(app.$('ev_res'))));
      metric(app, true); assert.match(txt(app.$('ev_res')), /0\.16 mm\/y \(6\.5 mpy\).*⚠ Sand erosion exceeds/); metric(app, false);
      assert.match(txt(app.$('ev_res')), /α = arctan\(1\/√\(2R\/D\)\)/, 'the notes name the formula that is used');
    },
  },
  {
    name: 'C2 the same wear on Pipe Service Life (5.4 and 17.3 days as the page opens, INSPECT NOW twice) and in the sand check of the Test Data Sheet', wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); const W = app.win, seg = W.WTS_pipelife_lastReport.segments;
      const choke = wear({ p: 500, t: 100, OD: 3.5, wt: 0.6 }), sep = wear({ p: 250, t: 150, OD: 4.5, wt: 0.337 });
      const d1 = 75 / choke * 365.25, d2 = 42 / sep * 365.25; assert.near(d1, 5.4, 0.01); assert.near(d2, 17.27, 0.01);      // 0.600 − 0.525 in, 0.337 − 0.295 in
      assert.rel(seg[3].erosion_rate_mils_yr, choke, 1e-6); assert.rel(seg[4].erosion_rate_mils_yr, sep, 1e-6);
      assert.strictEqual(txt(app.$('wts_pl_seg3_rsl')), '5.4 days'); assert.strictEqual(txt(app.$('wts_pl_seg4_rsl')), '17.3 days');
      assert.strictEqual(txt(app.$('wts_pl_seg3_stat')), 'INSPECT NOW'); assert.strictEqual(txt(app.$('wts_pl_seg4_stat')), 'INSPECT NOW');
      const T = W.WTS_testlog.compute(app.toWin([{ t: 1, dsc_psig: 150, dsc_F: 100, oil: { mode: 'rate', rate_stbd: 1000 }, water: { mode: 'rate', rate_bwpd: 200 }, gas: { mode: 'rate', rate_mscfd: 1500 }, sand_pptb: 10 }]), app.toWin({ gas: { sg: 0.7 }, sand: { id_in: 3.068 } })).rows[0].erosion;
      const f = card({ p: 150, t: 100, ql: 1200, glr: 1250, sl: 0.85, sg: 0.7, z: 0.9, D: 3.068 });
      assert.rel(T.E_mm_y, bend({ lbd: 12, v: f.v, D: 3.068, rho: f.rho, mu: f.mu, R: 1.5 }).mmy, 1e-6, '10 lb in 1,000 bbl of 1,200 bbl/d = 12 lb/d');
    },
  },
  {
    name: 'A1 a segment flowing above what its wall holds, or above its typed Design P, is INSPECT NOW with the two numbers; a default Design P does not count', wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); const said = () => lines(app), W = app.win;
      assert.ok(!said().some((l) => /flowing at/.test(l)), 'no new line as the page opens');
      enter(app, 'wts_pl_seg1_dp', '3000'); assert.strictEqual(cell(app, 1, 'stat'), 'OK'); enter(app, 'wts_pl_seg1_pseg', '4500');
      const P = 2 * 20000 * 0.337 / (4.5 - 0.8 * 0.337); assert.strictEqual(Math.floor(P), 3186, 'B31.3 (3a), A333 Gr 6 at 20,000 psi');
      const one = '✗ Hose → SSV: flowing at 4500 psig, above the 3186 psig this wall can hold.';
      assert.ok(said().includes(one), said().join(' | ')); assert.strictEqual(cell(app, 1, 'stat'), 'INSPECT NOW'); assert.match(row(app, 1, 'stat'), /^✗ INSPECT NOW ?PRESSURE$/); assert.strictEqual(txt(app.$('wts_pl_status')), 'ATTENTION'); assert.ok(report(app).includes(one), 'in the report');
      // the page is not all right because of this row alone: the others made clean
      enter(app, 'wts_pl_sand', '1'); enter(app, 'wts_pl_seg2_dp', '5000'); [3, 4, 5].forEach((i) => enter(app, 'wts_pl_seg' + i + '_nps', '8')); enter(app, 'wts_pl_seg3_dp', '1440');
      assert.strictEqual(Array.from(W.WTS_pipelife_lastReport.segments, (s) => (s.ok_to_operate ? 'ok' : 'bad')).join(' '), 'ok bad ok ok ok ok'); assert.strictEqual(txt(app.$('wts_pl_status')), 'ATTENTION');
      const tile = Array.from(app.$('pgBody').querySelectorAll('.wts-ans button, .wts-ans .wts-a')).find((x) => /ATTENTION/.test(txt(x))); assert.ok(tile && !/ok/.test(tile.className), 'the tile on top is not green');
      enter(app, 'wts_pl_seg1_pseg', '3186'); assert.ok(!said().some((l) => /this wall can hold/.test(l)), 'the number of the message, typed in, cures that fault');
      assert.ok(said().includes('✗ Hose → SSV: flowing at 3186 psig, above the Design P 3000 psig of this row.')); enter(app, 'wts_pl_seg1_pseg', '3000'); assert.strictEqual(cell(app, 1, 'stat'), 'OK');
      enter(app, 'wts_pl_seg4_dp', '285'); enter(app, 'wts_pl_seg4_pseg', '1000'); const two = '✗ Heater → Separator: flowing at 1000 psig, above the Design P 285 psig of this row.'; assert.ok(said().includes(two)); assert.strictEqual(cell(app, 4, 'stat'), 'INSPECT NOW'); assert.ok(report(app).includes(two));
      metric(app, true); assert.ok(said().includes('✗ Heater → Separator: flowing at 6895 kPa(g), above the Design P 1965 kPa(g) of this row.'), said().join(' | ')); assert.match(report(app), /above the Design P 1965 kPa\(g\) of this row/); metric(app, false);
      enter(app, 'wts_pl_seg5_pseg', '300'); assert.strictEqual(cell(app, 5, 'stat'), 'OK', '285 psig is only the default of the row Separator → Flare Tip');
    },
  },
  {
    name: 'A3 the life ends at the wall the typed Design P needs when that is thicker than the min-spec wall; a default Design P changes nothing', wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); const T = (P, S) => P * 4.5 / (2 * (S + 0.4 * P)), days = (t, w) => t * 1000 / w * 365.25;
      const x52 = Math.min(66700 / 3, 2 * 52000 / 3), t1 = T(7500, x52), t2 = T(3000, 20000); assert.near(t1, 0.6688, 5e-5); assert.near(t2, 0.3184, 5e-5);
      enter(app, 'wts_pl_seg2_dp', '7500'); const w1 = wear({ p: 2900, t: 170, OD: 4.5, wt: 0.674 }), d1 = days(0.674 - t1, w1), old = days(0.674 - 0.59, w1) / 365.25; assert.ok(d1 > 355 && d1 < 365 && old > 15 && old < 16, d1 + ' days, ' + old + ' yr');      // 1.9 yr and 30.6 yr with the old angle
      const R = () => app.win.WTS_pipelife_lastReport.segments; assert.rel(R()[2].remaining_service_life_days, d1, 1e-6);
      const say = '⚠ SSV → Choke: the Design P 7500 psig needs 0.669 in. The wall gets there in ' + d1.toFixed(1) + ' days, before the min-spec 0.590 in (' + old.toFixed(1) + ' yr).';
      assert.ok(lines(app).includes(say), lines(app).join(' | ')); assert.strictEqual(cell(app, 2, 'rsl'), d1.toFixed(1) + ' days, to 0.669 in for Design P'); assert.match(row(app, 2, 'rsl'), /days ?to 0\.669 in for Design P$/); assert.ok(report(app).includes(say));
      enter(app, 'wts_pl_seg4_dp', '3000'); const d2 = days(0.337 - t2, wear({ p: 250, t: 150, OD: 4.5, wt: 0.337 })); assert.near(d2, 7.64, 0.02); assert.rel(R()[4].remaining_service_life_days, d2, 1e-6); assert.strictEqual(cell(app, 4, 'stat'), 'INSPECT NOW');      // 13.7 days with the old angle
      assert.strictEqual(txt(app.$('wts_pl_lim')), 'Choke → Heater'); enter(app, 'wts_pl_seg3_nps', '4'); assert.strictEqual(txt(app.$('wts_pl_lim')), 'Heater → Separator'); assert.strictEqual(txt(app.$('wts_pl_minlife')), '7.6 days', 'the answer on top follows');
      metric(app, true); assert.ok(lines(app).some((l) => l.startsWith('⚠ SSV → Choke: the Design P 51711 kPa(g) needs 16.99 mm. The wall gets there in ')), lines(app).join(' | ')); metric(app, false);
      app.win.WTS_a11y.decimalComma(true); app.flush(500); assert.ok(lines(app).some((l) => /needs 0,669 in\. The wall gets there in \d+,\d days, before the min-spec 0,590 in \(\d+,\d yr\)\.$/.test(l)), 'with the decimal comma: ' + lines(app).join(' | ')); app.win.WTS_a11y.decimalComma(false); app.flush(500);
      // the MAWP already under the Design P: the pressure message stays, and the life is the one to the min-spec wall
      enter(app, 'wts_pl_seg2_dp', '9000'); assert.rel(R()[2].remaining_service_life_days, days(0.674 - 0.59, w1), 1e-6); assert.ok(!lines(app).some((l) => /SSV → Choke: the Design P/.test(l))); assert.match(txt(app.$('wts_pl_warns')), /Max allowable pressure \(7567 psig\) is below the design pressure 9000 psig/);
      // a low Design P needs less than the min-spec wall
      enter(app, 'wts_pl_seg2_dp', '3000'); assert.rel(R()[2].remaining_service_life_days, days(0.674 - 0.59, w1), 1e-6); assert.ok(!/Design P/.test(cell(app, 2, 'rsl')));
      // the same number as a default changes nothing
      const S = (e) => app.win.WTS_pipelife_segment(app.toWin({ material: 'A333gr6', schedule_in: '80', nps_in: 4, measured_WT_in: 0.337, min_spec_WT_in: 0.295, failure_WT_in: 0.067, design_pressure_psig: 3000, design_p_entered: e, sand_rate_lbMMscf: 50, gas_rate_MMscfd: 10, mixture_velocity_fps: 95, rho_m_lbft3: 1.3, mu_m_cp: 0.03 }));
      assert.ok(S(false).remaining_service_life_days > 2 * S(true).remaining_service_life_days); assert.strictEqual(S(false).messages.length, 0);
    },
  },
  {
    name: 'A4 a hose has no built-in rating: its MAWP is the Design P the user typed, and flowing above it is said', wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); assert.strictEqual(cell(app, 0, 'mawp'), '—'); assert.strictEqual(cell(app, 0, 'stat'), 'TYPE THE RATING'); assert.strictEqual(row(app, 0, 'mawp'), '—');
      assert.strictEqual(app.win.WTS_state.pipelife.segments[0].max_allowable_pressure_psig, null, 'and none in the Quick Report');
      enter(app, 'wts_pl_seg0_dp', '3000'); assert.match(row(app, 0, 'mawp'), /^3000 ?your Design P$/); assert.strictEqual(cell(app, 0, 'stat'), 'HOSE', '3000 psig flowing is not above 3000');
      enter(app, 'wts_pl_seg0_pseg', '4500'); const say = '✗ Wellhead → Flexible Hose: flowing at 4500 psig, above the 3000 psig you typed for the hose (Design P).';
      assert.ok(lines(app).includes(say), lines(app).join(' | ')); assert.strictEqual(cell(app, 0, 'stat'), 'INSPECT NOW'); assert.match(row(app, 0, 'stat'), /^✗ INSPECT NOW ?PRESSURE$/); assert.strictEqual(txt(app.$('wts_pl_status')), 'ATTENTION'); assert.ok(report(app).includes(say)); assert.match(report(app), /3000 \(your Design P\)/);
      metric(app, true); assert.ok(lines(app).some((l) => /flowing at 31027 kPa\(g\), above the 20684 kPa\(g\) you typed for the hose/.test(l)), lines(app).join(' | ')); metric(app, false);
      enter(app, 'wts_pl_seg0_dp', '10000'); enter(app, 'wts_pl_seg0_pseg', '8000'); assert.strictEqual(cell(app, 0, 'mawp'), '10000 (your Design P)'); assert.strictEqual(cell(app, 0, 'stat'), 'HOSE'); assert.ok(!lines(app).some((l) => /Hose: flowing/.test(l)));
      // a record of 6.1.1 or before does not say whether its 5000 was typed: no rating is claimed
      const rec = JSON.parse(app.storage.getItem('wts_pipelife')); rec.wts_pl_seg0_dp = '5000'; rec.wts_pl_seg0_pseg = '3000'; delete rec.wts_pl_dp_src; F.go(app, 'home'); app.storage.setItem('wts_pipelife', JSON.stringify(rec)); app.storage.removeItem('wts_page_pipelife'); delete app.win.WTS_state.pipelife; open(app, 'pipelife');
      assert.strictEqual(cell(app, 0, 'mawp'), '—'); assert.strictEqual(cell(app, 0, 'stat'), 'TYPE THE RATING');
    },
  },
  {
    name: 'E3.m1 a pipe size changed by hand starts from the wall of new pipe and says so, with Undo; a wall over 15 % above new pipe is asked about, a stored one too', wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); const val = (id) => F.stored(app, app.$(id)), msg = () => txt(app.find('.wts-msg'));
      enter(app, 'wts_pl_seg2_dp', '5000'); enter(app, 'wts_pl_seg2_sch', '80'); assert.strictEqual(+val('wts_pl_seg2_meas'), 0.337); assert.match(msg(), /^SSV → Choke: Measured WT is now 0\.337 in, the wall of new pipe\. Type your reading\./);
      assert.strictEqual(Math.round(2 * 22233.33 * 0.337 / (4.5 - 0.8 * 0.337)), 3542); assert.strictEqual(cell(app, 2, 'mawp'), '3542'); assert.strictEqual(cell(app, 2, 'stat'), 'INSPECT NOW', '3542 psig under the 5000 typed');
      const thick = '⚠ SSV → Choke: Measured WT 0.674 in is thicker than new 4" SCH 80 pipe (0.337 in). Type the wall of this pipe.';
      app.click(Array.from(app.findAll('.wts-msg button')).find((x) => txt(x) === 'Undo')); app.flush(500); assert.strictEqual(+val('wts_pl_seg2_meas'), 0.674, 'Undo gives the reading back');
      assert.ok(lines(app).includes(thick), lines(app).join(' | ')); assert.strictEqual(cell(app, 2, 'stat'), 'CHECK WALL'); assert.match(row(app, 2, 'stat'), /^⚠ CHECK WALL ?WALL$/); assert.ok(report(app).includes(thick.replace('"', '\\"')));
      metric(app, true); assert.ok(lines(app).includes('⚠ SSV → Choke: Measured WT 17.12 mm is thicker than new 4" SCH 80 pipe (8.56 mm). Type the wall of this pipe.'), lines(app).join(' | ')); metric(app, false);
      // stored: the page opens with the number as it is, says what is wrong, and is not green
      F.go(app, 'home'); app.flush(300); open(app, 'pipelife'); assert.strictEqual(+val('wts_pl_seg2_meas'), 0.674, 'nothing changed in silence'); assert.strictEqual(val('wts_pl_seg2_sch'), '80'); assert.ok(lines(app).includes(thick)); assert.strictEqual(cell(app, 2, 'stat'), 'CHECK WALL');
      enter(app, 'wts_pl_seg2_meas', '0.38'); assert.ok(!lines(app).some((l) => /thicker than new/.test(l)), '13 % over nominal: mill tolerance');
      enter(app, 'wts_pl_seg3_dp', '5000'); enter(app, 'wts_pl_seg3_sch', '40'); assert.strictEqual(+val('wts_pl_seg3_meas'), 0.216); assert.strictEqual(cell(app, 3, 'mawp'), String(Math.round(2 * 20000 * 0.216 / (3.5 - 0.8 * 0.216)))); assert.strictEqual(cell(app, 3, 'mawp'), '2597');
      metric(app, true); enter(app, 'wts_pl_seg3_sch', '80'); assert.near(+val('wts_pl_seg3_meas'), 0.3, 1e-6); assert.match(msg(), /Choke → Heater: Measured WT is now 7\.62 mm/); metric(app, false);
    },
  },
  {
    name: 'E3.m2 285 psig typed as Design P and 1000 psig flowing is not OK, on a page where all else is right', wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); enter(app, 'wts_pl_sand', '0'); [1, 2, 3, 5].forEach((i) => { enter(app, 'wts_pl_seg' + i + '_nps', '8'); enter(app, 'wts_pl_seg' + i + '_dp', i === 5 ? '285' : '2950'); }); enter(app, 'wts_pl_seg4_dp', '285');
      enter(app, 'wts_pl_seg1_sch', '160'); enter(app, 'wts_pl_seg0_dp', '10000'); assert.match(txt(app.$('wts_pl_status')), /^(OK|1 to look at)$/, 'at most the speed in the flare line'); enter(app, 'wts_pl_seg4_pseg', '1000');
      assert.strictEqual(cell(app, 4, 'stat'), 'INSPECT NOW'); assert.strictEqual(txt(app.$('wts_pl_status')), 'ATTENTION'); assert.deepStrictEqual(lines(app), ['✗ Heater → Separator: flowing at 1000 psig, above the Design P 285 psig of this row.']);
    },
  },
  {
    name: 'E3.m3 a sand rate typed on the erosional card counts as sand expected: C 70, and the bore it advises is enough', wp: WP,
    run(app, assert) {
      open(app, 'pipesz'); const S = () => app.win.WTS_state.pipeErosion, f = card(CARD), t = () => txt(app.$('ev_res')); assert.strictEqual(S().C, 100); assert.strictEqual(S().velOk, true);
      enter(app, 'ev_sand', '5'); const Ve = 70 / Math.sqrt(f.rho), d = Math.sqrt(3.826 * 3.826 * f.v / Ve); assert.near(Ve, 21.5, 0.05); assert.near(d, 4.047, 6e-4);
      assert.strictEqual(S().C, 70); assert.rel(S().Ve, Ve, 1e-9); assert.strictEqual(S().velOk, false); assert.match(t(), /C-factor70 \(RP 14E table: continuous, sand expected because a sand rate is entered\)/); assert.match(t(), /112 % of Ve/);
      const say = /✗ Mixture velocity exceeds the erosional velocity: use a pipe ID of at least (\d+\.?\d*) (in|mm)\./, m = say.exec(t()); assert.strictEqual(m[1], '4.047'); assert.match(report(app), say); assert.strictEqual(app.$('ev_sol').value, 'free', 'the list keeps what the user chose');
      metric(app, true); const mm = say.exec(t()); assert.strictEqual(mm[2], 'mm'); enter(app, 'ev_id', mm[1]); assert.strictEqual(S().velOk, true, mm[1] + ' mm typed in is enough'); metric(app, false);
      [31, 77, 190].forEach((q) => { enter(app, 'ev_id', '1'); enter(app, 'ev_ql', String(q * 100)); enter(app, 'ev_id', say.exec(t())[1]); assert.strictEqual(S().velOk, true, 'the advised bore at ' + q * 100 + ' bbl/d'); });
      enter(app, 'ev_ql', '5000'); enter(app, 'ev_id', '3.826'); enter(app, 'ev_svc', 'int'); assert.strictEqual(S().C, 100, 'intermittent with sand'); enter(app, 'ev_c', '150'); assert.strictEqual(S().C, 150, 'a typed C stays'); enter(app, 'ev_c', ''); enter(app, 'ev_svc', 'cont');
      enter(app, 'ev_sand', '0'); assert.strictEqual(S().C, 100, 'a rate of 0 is no sand'); enter(app, 'ev_sand', ''); assert.strictEqual(S().C, 100);
    },
  },
  {
    name: 'C2 / E3.m4 sand without gas: no erosion, no life and no green line, but what to enter, on the card and on Pipe Service Life', wp: WP,
    run(app, assert) {
      open(app, 'pipesz'); const t = () => txt(app.$('ev_res')); enter(app, 'ev_sand', '500'); enter(app, 'ev_glr', '0'); const a = '⚠ Sand is entered per volume of gas and this line carries no gas, so no erosion is worked out. Enter a gas–liquid ratio above 0.';
      assert.ok(t().includes(a), t()); assert.ok(!/✓ Sand/.test(t())); assert.ok(!/0 mpy/.test(t())); assert.ok(report(app).includes(a)); assert.strictEqual(app.win.WTS_state.pipeErosion.sandOk, null); metric(app, true); assert.ok(t().includes(a)); metric(app, false);
      enter(app, 'ev_glr', '1000'); assert.ok(!/carries no gas/.test(t())); assert.match(t(), /⚠ Sand erosion exceeds/);
      open(app, 'pipelife'); enter(app, 'wts_pl_qo', '6000'); enter(app, 'wts_pl_qg', '0'); const b = '⚠ Sand is entered per volume of gas (lb/MMscf) and there is no gas, so no erosion and no life are worked out. Enter a gas rate above 0.';
      assert.strictEqual(lines(app).filter((l) => l === b).length, 1, lines(app).join(' | ')); assert.ok(report(app).includes(b)); [1, 2, 3, 4].forEach((i) => { ['ero', 'rsl', 'ttf'].forEach((k) => assert.strictEqual(cell(app, i, k), '—', i + ' ' + k)); assert.strictEqual(cell(app, i, 'stat'), 'ENTER GAS RATE'); });
      assert.strictEqual(txt(app.$('wts_pl_minlife')), '—'); assert.strictEqual(txt(app.$('wts_pl_lim')), '—'); assert.strictEqual(txt(app.$('wts_pl_status')), 'ENTER GAS RATE'); assert.strictEqual(app.win.WTS_state.pipelife.overall_min_life_days, null);
      metric(app, true); assert.ok(lines(app).some((l) => /per volume of gas \(kg\/10⁶ Sm³\)/.test(l)), lines(app).join(' | ')); metric(app, false);
      enter(app, 'wts_pl_sand', '0'); assert.ok(!lines(app).some((l) => /no gas/.test(l))); assert.strictEqual(cell(app, 3, 'rsl'), '> 50 yr', 'no sand: nothing wears');
    },
  },
  {
    name: 'E3 ordinary cases stay quiet: ten field cases without a new line', wp: WP,
    run(app, assert) {
      const NEW = /flowing at|the Design P|thicker than new|no gas|carries no gas/, set = (o) => Object.keys(o).forEach((k) => enter(app, k, o[k])), P = (o) => { const r = {}; Object.keys(o).forEach((k) => { r['wts_pl_' + k] = o[k]; }); return r; };
      const quiet = (what) => { const l = app.win.WTS_pageKit.get('pipelife') ? lines(app) : [txt(app.$('ev_res'))]; assert.ok(!l.some((x) => NEW.test(x)), what + ': ' + l.join(' | ')); };
      open(app, 'pipelife'); quiet('as it opens');
      set(P({ qg: 2, qo: 300, qw: 0, sand: 1, seg0_dp: 5000, seg1_dp: 2950, seg2_dp: 5000, seg3_dp: 1440, seg4_dp: 1440, seg5_dp: 285 })); quiet('small gas well, real design pressures');
      set(P({ qg: 40, qo: 200, qw: 50, sand: 0.5, seg3_nps: 6, seg4_nps: 6, seg5_nps: 8 })); quiet('large gas rate in larger pipe');
      set(P({ qg: 1.5, qo: 6000, qw: 1500, sand: 5, seg3_pseg: 300, seg4_pseg: 200 })); quiet('oil well with little gas');
      set(P({ qg: 0, qo: 3000, qw: 500, sand: 0 })); quiet('dead oil, no sand');
      set(P({ qg: 5, qo: 500, sand: 2, seg2_meas: 0.66, seg4_nps: 4, seg4_sch: '80', seg4_meas: 0.32 })); quiet('worn walls measured');
      metric(app, true); quiet('in Metric'); metric(app, false);
      open(app, 'pipesz'); const card = (o, sand) => { set(o); const t = txt(app.$('ev_res')); assert.ok(!NEW.test(t), t); assert.ok(!/✗/.test(t), JSON.stringify(o) + t); if (sand) assert.match(t, /✓ Sand erosion is within/); };
      card({ ev_sand: '' }); card({ ev_p: 100, ev_ql: 500, ev_glr: 300, ev_id: 3.826 }); card({ ev_p: 1000, ev_ql: 3000, ev_glr: 2000, ev_id: 4.026, ev_sand: 3 }, true); card({ ev_p: 300, ev_ql: 800, ev_glr: 0, ev_sand: 0 });
      const T = (row) => app.win.WTS_testlog.compute(app.toWin([Object.assign({ t: 1, dsc_psig: 400, dsc_F: 110 }, row)]), app.toWin({ gas: { sg: 0.7 }, sand: { id_in: 3.826 } })).rows[0].erosion;
      const a = T({ oil: { mode: 'rate', rate_stbd: 1500 }, gas: { mode: 'rate', rate_mscfd: 900 }, sand_pptb: 1 }), b = T({ oil: { mode: 'rate', rate_stbd: 300 }, gas: { mode: 'rate', rate_mscfd: 4000 }, sand_lbd: 1 }); [a, b].forEach((e) => assert.ok(e.ok && e.velOk && e.sandOk, JSON.stringify(e)));
    },
  },
  {
    name: 'E3 second look: the MAWP of the column typed in is no fault, no green life over a red line or with a foreign wall, and the sheet says when its sand check found no row to work on', wp: WP,
    run(app, assert) {
      const tile = (n) => app.findAll('.wts-a').find((e) => txt(e).startsWith(n)), W = app.win, none = (r) => !lines(app).some((l) => r.test(l));
      open(app, 'pipelife'); enter(app, 'wts_pl_seg3_sch', '40'); const cap = 2 * 20000 * 0.216 / (3.5 - 0.8 * 0.216); assert.near(cap, 2596.8, 0.05); assert.strictEqual(cell(app, 3, 'mawp'), '2597');
      enter(app, 'wts_pl_seg3_pseg', '2597'); assert.ok(none(/flowing at/), 'the number of the column typed in'); enter(app, 'wts_pl_seg3_pseg', '2598'); assert.ok(lines(app).includes('✗ Choke → Heater: flowing at 2598 psig, above the 2597 psig this wall can hold.'), lines(app).join(' | '));
      metric(app, true); const kpa = cell(app, 3, 'mawp'); enter(app, 'wts_pl_seg3_pseg', kpa); assert.ok(none(/flowing at/), kpa + ' kPa typed in'); enter(app, 'wts_pl_seg3_pseg', String(+kpa + 10)); assert.ok(lines(app).some((l) => /flowing at \d+ kPa\(g\), above the /.test(l) && l.includes(kpa)), lines(app).join(' | ')); metric(app, false);
      // all else right: 6" and little sand, real design pressures
      enter(app, 'wts_pl_sand', '0'); [1, 2, 3, 4, 5].forEach((i) => { enter(app, 'wts_pl_seg' + i + '_nps', '8'); enter(app, 'wts_pl_seg' + i + '_sch', '80'); enter(app, 'wts_pl_seg' + i + '_pseg', '250'); enter(app, 'wts_pl_seg' + i + '_dp', '285'); });
      enter(app, 'wts_pl_seg0_dp', '10000'); assert.match(txt(app.$('wts_pl_status')), /^(OK|1 to look at)$/, lines(app).join(' | ')); assert.ok(tile('Shortest life').classList.contains('is-ok'));
      enter(app, 'wts_pl_seg4_pseg', '1000'); assert.ok(!tile('Shortest life').classList.contains('is-ok'), 'over a red line'); assert.ok(tile('Status').classList.contains('is-bad')); enter(app, 'wts_pl_seg4_pseg', '250'); assert.ok(tile('Shortest life').classList.contains('is-ok'));
      enter(app, 'wts_pl_seg4_meas', '0.6'); assert.match(txt(app.$('wts_pl_status')), /^\d to look at$/); assert.strictEqual(cell(app, 4, 'stat'), 'CHECK WALL'); assert.ok(!tile('Shortest life').classList.contains('is-ok'), 'the wall of another pipe'); assert.match(app.$('wts_pl_seg4_rsl').style.color, /yellow/);
      // Test Data Sheet: with a flowline ID, sand in the rows and nothing to work it out from
      const keys = ['t', 'event.type', 'sep_psig', 'sep_F', 'oil.m1_bbl', 'bsw_pct', 'gas.hw_inH2O', 'gas.ps_psig', 'gas.tf_F', 'sand_pptb'], say = /⚠ Sand erosion not worked out on P1: no row has sand, a gas rate, a liquid rate, a pressure and a temperature together\./;
      const sheet = (id, gas, sand, n) => { F.go(app, 'home'); for (let i = app.storage.length - 1; i >= 0; i--) { const k = app.storage.key(i); if (/testlog/.test(k)) app.storage.removeItem(k); } open(app, 'testlog'); app.flush(1000); if (id) enter(app, 'tl_sand_id', id);
        const cols = Array.from(W.WTS_testlog_page.cols(), (c) => c.k); W.WTS_testlog_page.paste([0, 1, 2, 3].slice(0, n || 4).map((i) => { const r = [i, i ? '' : 'open', 500, 100, 1000 + 50 * i, 2, gas ? 50 : '', gas ? 500 : '', gas ? 100 : '', sand]; return cols.map((k) => (keys.indexOf(k) < 0 ? '' : r[keys.indexOf(k)])).join('\t'); }).join('\n'), 0, 0); app.flush(3000); return txt(app.$('pgBody')); };
      assert.match(sheet('3.826', false, 10), say); assert.match(report(app), say); assert.ok(!say.test(sheet('3.826', false, 10, 1)), 'a period that has no rate yet'); assert.ok(!say.test(sheet('', false, 10)), 'no flowline ID: no check was asked for'); assert.ok(!say.test(sheet('3.826', false, '')), 'no sand'); const ok = sheet('3.826', true, 10); assert.ok(!say.test(ok)); assert.match(ok, /Sand erosion \(largest/);
    },
  },
];
