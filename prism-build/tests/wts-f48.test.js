// Well Test Simulator — release 4.8 "Engineering depth and polish", lane sim (audit batch 3):
//   F48-1  speed lag (simulator-speed-lag-unreported): a real frame longer than cfg.realDtCap (0.1 s) is clamped in step(); the
//          clamped sim time is now counted (health.clampSimSec, also in droppedSimSec, lagging) and the speed achieved is published
//          (health.achievedSpeed, sim s per real s over ≥ 1 s of real time; speedLag below 0.9 × the chosen speed).
//          Hand: 8 frames of 0.25 s at ×600 → 8 × 0.1 × 600 = 480 sim s in 2 s real = ×240, 8 × 0.15 × 600 = 720 sim s lost.
//          4.7: lagging false, droppedSimSec 0, no achieved speed.
//   F48-2  the HUD speed chip shows the achieved speed (×600 → ×240) and says why in its title; the clock pop-up lists it
//   F48-3  batch meter factor (simulator-improve-batch-vs-meter): each batch carries the separator oil meter over its own window
//          (meterOil_stb, mf = tank ÷ meter) and gauge.mf the running Σ tank ÷ Σ meter and the time-weighted batch rate Σ STB ÷ Σ h,
//          checked against an independent integral of the snapshot oil-meter rate and the batch list (SAMPLE_FLOW, 1,000 STB/d, 12 h:
//          single batches 851–1,106 STB/d, the time-weighted rate 1,014.9 STB/d, factor 1.015)
//   F48-4  the T-301 card shows the batch average and the meter factor, the batch table an MF column, WTS_state.sim.meterFactor
//   F48-5  rig-aware steady block (simulator-results-ignore-rigup): with H-101 out handed over, the Choke / Heater / Separator rows,
//          the heater segments and the Heater box come from the walk without the heater (separator 126.1 °F = WHT − J-T by hand, duty 0;
//          4.7: 150 °F and 0.61 MMBtu/hr); the live engine with H-101 out settles within 0.5 °F of it; T-301 out marks its rows;
//          no rig-up → the page of the goldens
//   F48-6  Design vs live (simulator-improve-results-match-live): WTS_live.designVsLive against the rig-aware design point
//          (window.wtsDesignView), Δ % = (live − design) / design by hand; the rates / press pop-ups open it; WTS_state.sim.designVsLive
//   F48-7  CK-101 Sachdeva option (welltest-12): provisional label, gas only = the API 14B nozzle (15.14 MMscf/d), liquid only = the
//          incompressible orifice by hand (12,391 bbl/d at 32/64, Cd 0.85), the default stream's gas capacity falls with the liquid
//   F48-8  Beggs & Brill option (welltest-11): segments 1-4 take the Flowline page's march (dP = a direct WTS_flowline_march call,
//          pattern and holdup shown), the choke outlet moves 157.86 → 159.6 psig at the defaults; the default law is unchanged
//          (goldens) and a missing Flowline module falls back with a warning
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const GOLD = require('../wts-calc-golden.js');

const WP = 'WTSF48';
const J = (o) => JSON.parse(JSON.stringify(o));
const text = (el) => String(el ? el.textContent : '').trim();
const mix = (...a) => Object.assign({}, ...a);
const BASE = GOLD.SETS[0].vals;
const txt = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&deg;/g, '°').replace(/&mdash;/g, '—').replace(/&middot;/g, '·').replace(/&rarr;/g, '→').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
// the calcWTS region in the golden sandbox, optionally with the Flowline and Choke Performance modules (the option engines)
function calc(withOpt) {
  const C = GOLD.makeCalc(GOLD.hostRegion());
  if (withOpt) {
    const ectx = vm.createContext({ window: C.sandbox.window, console: { log() {}, warn() {}, error() {} }, Math, Date });
    ['49-calc-flowline.js', '49-calc-chokeperf.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('// === SELF-TEST ===')[0], ectx, { filename: f }));
  }
  return C;
}
const res = (C) => C.sandbox.$('wts_res').innerHTML;

function openWts(app) {
  const b = app.find('.nav-btn[data-p="wts"]');
  if (!b) throw new Error('no Well Test Simulator sidebar button');
  app.click(b); app.flush(500);
  const s = app.win.WTS_live && app.win.WTS_live.getSim && app.win.WTS_live.getSim();
  if (!s) throw new Error('live simulator did not start');
  return s;
}

module.exports = [
  {
    name: 'F48-1 speed lag: clamped frames are counted (720 sim s lost) and the achieved speed is ×240 by hand at ×600; advance() is unchanged',
    wp: WP,
    timeoutMs: 120000,
    run(app, assert) {
      const S = app.win.WTS_sim;
      const sim = S.create(S.SAMPLE_FLOW, app.toWin({ seed: 5, speed: 600 }));
      assert.strictEqual(sim.getState().speed, 600, 'speed 600');
      const t0 = sim.getState().t;
      for (let i = 0; i < 8; i++) sim.step(0.25);
      const st = J(sim.getState()), h = st.health;
      const adv = st.t - t0, handAdv = 8 * 0.1 * 600, handLost = 8 * (0.25 - 0.1) * 600;
      assert.ok(Math.abs(adv - handAdv) < 1e-6, 'sim time advanced ' + adv + ' = 480 by hand');
      assert.ok(Math.abs(h.clampSimSec - handLost) < 1e-6, 'clampSimSec ' + h.clampSimSec + ' = 720 by hand (4.7: not reported)');
      assert.ok(h.droppedSimSec >= handLost - 1e-6, 'droppedSimSec includes the clamp: ' + h.droppedSimSec);
      assert.strictEqual(h.lagging, true, 'lagging');
      assert.ok(Math.abs(h.achievedSpeed - adv / 2) < 1e-6 && Math.abs(h.achievedSpeed - 240) < 1e-6, 'achieved ×' + h.achievedSpeed + ' = ×240 by hand');
      assert.strictEqual(h.speedLag, true, 'speedLag at ×240 of ×600');
      // a device that keeps up: 16 ms frames at ×10 → ×10 achieved, no lag
      const ok = S.create(S.SAMPLE_FLOW, app.toWin({ seed: 5, speed: 10 }));
      for (let i = 0; i < 125; i++) ok.step(0.016);
      const ho = ok.getState().health;
      assert.ok(Math.abs(ho.achievedSpeed - 10) < 1e-6, 'achieved ×' + ho.achievedSpeed);
      assert.strictEqual(ho.speedLag, false, 'no lag at ×10');
      assert.strictEqual(ho.clampSimSec, 0, 'nothing clamped');
      // advance() (headless, tests, the perf gate) never clamps: the fields stay at their reset values
      const hl = S.create(S.SAMPLE_FLOW, app.toWin({ seed: 5 }));
      hl.advance(600);
      const hh = hl.getState().health;
      assert.ok(hh.clampSimSec === 0 && hh.achievedSpeed === null && hh.speedLag === false, 'advance leaves the speed fields alone');
      // a paused sim does not report lag; a speed change starts a new window
      sim.setSpeed(10);
      assert.ok(sim.getState().health.achievedSpeed === null && sim.getState().health.speedLag === false, 'speed change resets the window');
    }
  },
  {
    name: 'F48-2 HUD: the speed chip reads "×600 → ×240" with a reason in its title while the run falls behind; the clock pop-up lists the achieved speed',
    wp: WP,
    integration: true,
    timeoutMs: 180000,
    run(app, assert) {
      const sim = openWts(app);
      sim.setSpeed(600);
      app.flush(50);
      for (let i = 0; i < 8; i++) sim.step(0.25);
      const lg = app.win.WTS_live.speedLagOf(sim.getState());
      assert.ok(lg && lg.ach === 240, 'speedLagOf → ×240: ' + JSON.stringify(lg));
      app.flush(300);
      const chip = app.el('wtsl_tb').querySelector('[data-act="speedcycle"]');
      assert.ok(/×600 → ×240/.test(text(chip)), 'chip text: ' + text(chip));
      assert.ok(/cannot keep up with ×600/.test(chip.getAttribute('title') || ''), 'chip title: ' + chip.getAttribute('title'));
      assert.ok(chip.classList.contains('wtsl-lag'), 'chip marked');
      // the clock pop-up lists the achieved speed
      const ct = app.find('[data-act="tile"][data-v="clock"]');
      if (ct) { app.click(ct); app.flush(50); const pt = text(app.find('.wtsl-pop')); assert.ok(/Achieved\s*×240 \(falling behind\)/.test(pt), 'clock pop-up: ' + pt); app.click(ct); app.flush(20); }
      else assert.fail('no clock tile');
      // a fresh window at a speed the device keeps up with clears it
      sim.setSpeed(10);
      app.flush(300);
      assert.ok(!/→/.test(text(chip)), 'chip after the speed change: ' + text(chip));
      assert.ok(!chip.classList.contains('wtsl-lag'), 'mark cleared');
    }
  },
  {
    name: 'F48-2b the live loop hands slow frames (0.25 s) to the engine: ×600 runs at about ×240 and the chip says so (4.7 clamped them in 38, silently)',
    wp: WP,
    integration: true,
    timeoutMs: 180000,
    run(app, assert) {
      const sim = openWts(app);
      sim.setSpeed(600); sim.play();
      const W = app.win;
      W.requestAnimationFrame = (fn) => W.setTimeout(() => fn(W.performance.now()), 250);   // a device that draws 4 frames a second
      app.flush(4000);
      const h = J(sim.getState().health);
      assert.ok(h.speedLag === true && Math.abs(h.achievedSpeed - 240) < 1, 'achieved ×' + h.achievedSpeed + ' (×240 by hand: 0.1 s of 0.25 s × 600)');
      assert.ok(h.clampSimSec > 0, 'clamped time counted: ' + h.clampSimSec);
      const chip = app.el('wtsl_tb').querySelector('[data-act="speedcycle"]');
      assert.ok(/×600 → ×240/.test(text(chip)), 'chip: ' + text(chip));
    }
  },
  {
    name: 'F48-3 batch meter factor: per-batch tank ÷ meter, running factor and time-weighted batch rate = an independent integral of the meter rate (SAMPLE_FLOW 12 h)',
    wp: WP,
    timeoutMs: 180000,
    run(app, assert) {
      const S = app.win.WTS_sim;
      const sim = S.create(null, app.toWin({}));
      // independent integral of the snapshot oil-meter rate over each batch window (trapezoid on a 5 s grid)
      const tq = [];
      for (let t = 0; t < 12 * 3600; t += 5) { sim.advance(5); const s = sim.getState(); tq.push([s.t, s.rates.oilMeter_stbd]); }
      const st = J(sim.getState()), B = st.gauge.batches, mf = st.gauge.mf;
      const integ = (a, b) => { let m = 0; for (let i = 1; i < tq.length; i++) { const t0 = Math.max(a, tq[i - 1][0]), t1 = Math.min(b, tq[i][0]); if (t1 > t0) m += (tq[i - 1][1] + tq[i][1]) / 2 * (t1 - t0) / 86400; } return m; };
      assert.ok(B.length >= 6, 'batches ' + B.length);
      const rates = B.map((b) => b.oilRate_stbd);
      assert.ok(Math.max(...rates) - Math.min(...rates) > 100, 'single batches scatter (' + Math.min(...rates).toFixed(0) + '–' + Math.max(...rates).toFixed(0) + ' STB/d)');
      let so = 0, sm = 0, sh = 0;
      B.forEach((b) => {
        const m = integ(b.tOpen, b.tClose);
        assert.ok(Math.abs(b.meterOil_stb - m) / m < 0.01, 'batch ' + b.n + ' meter ' + b.meterOil_stb.toFixed(2) + ' vs integral ' + m.toFixed(2));
        assert.ok(Math.abs(b.mf - b.oil_stb / b.meterOil_stb) < 1e-12, 'batch ' + b.n + ' mf');
        so += b.oil_stb; sm += b.meterOil_stb; sh += b.hours;
      });
      assert.strictEqual(mf.n, B.length, 'every batch counted');
      assert.ok(Math.abs(mf.tankOil_stb - so) < 1e-9 && Math.abs(mf.meterOil_stb - sm) < 1e-9, 'running sums');
      assert.ok(Math.abs(mf.factor - so / sm) < 1e-12, 'factor = Σ tank ÷ Σ meter: ' + mf.factor);
      assert.ok(Math.abs(mf.twaRate_stbd - so / sh * 24) < 1e-9, 'time-weighted rate = Σ STB ÷ Σ h: ' + mf.twaRate_stbd);
      assert.ok(Math.abs(mf.twaRate_stbd - 1000) / 1000 < 0.02, 'time-weighted rate within 2 % of the true 1,000 STB/d: ' + mf.twaRate_stbd.toFixed(1));
      assert.ok(mf.factor > 0.97 && mf.factor < 1.05, 'factor near 1: ' + mf.factor.toFixed(4));
      assert.ok(Math.abs(mf.last - B[B.length - 1].mf) < 1e-12, 'last');
      // reset clears the running figures
      sim.reset();
      const r = sim.getState().gauge.mf;
      assert.ok(r.n === 0 && r.factor === null && r.twaRate_stbd === null, 'reset: ' + JSON.stringify(r));
    }
  },
  {
    name: 'F48-4 T-301 card: batch average and meter factor rows, MF column; WTS_state.sim.meterFactor',
    wp: WP,
    integration: true,
    timeoutMs: 240000,
    run(app, assert) {
      const sim = openWts(app);
      sim.pause(); for (let i = 0; i < 1800; i++) sim.advance(10);
      const st = sim.getState(), m = app.win.WTS_live.mfOf(st);
      assert.ok(m && m.n >= 2, 'meter factor after 5 h: ' + JSON.stringify(m && J(m)));
      app.win.WTS_live._internals.ctl()._debug.openCard('gauge');
      app.flush(5600);                                 // the summary is published every 5 s of frames
      const sum = app.win.WTS_state && app.win.WTS_state.sim;
      assert.ok(sum && sum.meterFactor && sum.meterFactor.n === m.n && Math.abs(sum.meterFactor.factor - m.factor) < 1e-12, 'summary meterFactor ' + JSON.stringify(sum && sum.meterFactor));
      const t = text(app.el('wtsl_card'));
      assert.ok(/T-301/.test(t), 'gauge card open: ' + t.slice(0, 120));
      assert.ok(/Batch average/.test(t) && /Meter factor/.test(t), 'card rows: ' + t.slice(0, 600));
      const fx = m.factor.toFixed(3);
      assert.ok(t.indexOf(fx + ' (tank ÷ oil meter)') >= 0, 'factor ' + fx + ' shown');
      assert.ok(/MF/.test(t), 'MF column');
    }
  },
  {
    name: 'F48-5 rig-aware steady block: H-101 out → separator 126.1 °F = WHT − J-T by hand, duty 0, heater box replaced; the live engine agrees within 0.5 °F; T-301 out marks its rows',
    wp: WP,
    opts: false,
    timeoutMs: 180000,
    run(app, assert) {
      const C = calc(false), r = C.run(BASE), f = r.flow, page0 = r.page.res;
      assert.ok(Math.abs(f.nodes[4].T - 150) < 0.05 && f.heater.dutyMMBtuHr > 0.5, 'base: heated to 150 °F: ' + f.nodes[4].T + ' / ' + f.heater.dutyMMBtuHr);
      assert.strictEqual(C.sandbox.window.wtsRenderResults(f, { heater: false }), true, 'painted');
      const h = res(C), t = txt(h), D = C.sandbox.window.wtsDesignView();
      assert.ok(h !== page0, 'the page changed with H-101 out (4.7: identical, the heater still heating)');
      assert.ok(/Heater H-101 — OUT OF THE RIG-UP/.test(t) && /Fired duty 0\.000 MMBtu\/hr/.test(t), 'heater box: ' + t.slice(t.indexOf('Heater H-101 —'), t.indexOf('Heater H-101 —') + 220));
      assert.ok(/Separator \(H-101 out\)/.test(t) && /Rig-up H-101 out/.test(t), 'rows and note');
      // hand: no heating → the separator sees the choke outlet temperature less the small segment J-T: WHT − ΔT_JT(Pci − Pco') − seg ΔT
      const dT = D.Tsep - 180;
      assert.ok(D.basis === 'H-101 out' && Math.abs(D.Tsep - 126.15) < 0.1, 'design separator T ' + D.Tsep);
      assert.ok(Math.abs(-dT - f.choke.dTjt) < 0.5, 'separator T = WHT − the choke J-T (' + f.choke.dTjt.toFixed(2) + ' °F) within the segment J-T: ' + dT.toFixed(2));
      assert.ok(Math.abs(D.Pco - (f.choke.Pout - 5)) < 0.5, 'choke outlet without the 5 psi heater drop: ' + D.Pco.toFixed(2) + ' vs ' + f.choke.Pout.toFixed(2));
      // the live engine with H-101 out (same host flow) settles on the same separator temperature
      const sb = { console: { log() {}, warn() {}, error() {} }, Math, JSON, Object, Array, Number, String, isFinite, isNaN, Error, Float64Array, Int32Array, Uint8Array, Symbol, Map, Set };
      sb.window = sb; vm.createContext(sb);
      vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '31-wts-sim.js'), 'utf8').split('// === SELF-TEST ===')[0], sb);
      const sim = sb.WTS_sim.create(JSON.parse(JSON.stringify(f)), { rigup: { heater: false } });
      for (let i = 0; i < 720; i++) sim.advance(10);
      const Tl = sim.getState().sep.T;
      assert.ok(Math.abs(Tl - D.Tsep) < 0.5, 'live separator ' + Tl.toFixed(2) + ' vs steady ' + D.Tsep.toFixed(2));
      // T-301 out: the transfer segment and the gauge tank row are marked not in line
      C.sandbox.window.wtsRenderResults(f, { gauge: false });
      const t2 = txt(res(C));
      assert.ok(/Surge→Gauge Tank not in line: T-301 out of the rig-up/.test(t2) && /Gauge Tank T-301 out of the rig-up/.test(t2), 'T-301 rows');
      // the full rig-up handed over: no rig-up note and the base rows (the page adds only its v3.4.2 LP flare line box)
      C.sandbox.window.wtsRenderResults(f, { heater: true, gauge: true });
      const h3 = res(C);
      assert.ok(!/Rig-up/.test(txt(h3)) && !/H-101 out/.test(h3) && h3.indexOf(page0.slice(0, page0.indexOf('Gas Properties'))) === 0, 'full rig-up: the base rows, no note');
    }
  },
  {
    name: 'F48-6 Design vs live: rows against the rig-aware design point, Δ % by hand; the pop-up and WTS_state.sim.designVsLive',
    wp: WP,
    integration: true,
    timeoutMs: 240000,
    run(app, assert) {
      const sim = openWts(app);
      sim.pause();
      for (let i = 0; i < 720; i++) sim.advance(10);
      app.win.WTS_live.hostResults && app.win.WTS_live._internals && 0;
      const D = app.win.wtsDesignView && app.win.wtsDesignView();
      assert.ok(D && D.basis === 'full rig-up' && D.Pwh === 3000, 'design point: ' + JSON.stringify(D && J(D)));
      const st = sim.getState(), dv = J(app.win.WTS_live.designVsLive(st, sim, D));
      const row = (k) => dv.rows.filter((r) => r.k === k)[0];
      ['Pwh', 'Pco', 'Psep', 'Tsep', 'gas', 'oil', 'water', 'gor', 'bsw'].forEach((k) => assert.ok(row(k) && row(k).design !== null && row(k).live !== null, k + ' ' + JSON.stringify(row(k))));
      // hand: the history mean of the last 300 s and Δ % = (live − design) / design × 100
      const h = sim.getHistory('Psep'), tN = st.t; let s = 0, n = 0;
      for (let i = 0; i < h.t.length; i++) if (h.t[i] >= tN - 300 - 1e-9) { s += h.y[i]; n++; }
      const pm = s / n, rp = row('Psep');
      assert.ok(Math.abs(rp.live - pm) < 1e-9, 'Psep live = 5-min mean ' + pm);
      assert.ok(Math.abs(rp.d - (pm - D.Psep) / D.Psep * 100) < 1e-9, 'Δ % by hand');
      const rg = row('gas');
      assert.ok(Math.abs(rg.d - (st.rates.gas_mmscfd - 10) / 10 * 100) < 1e-9 && Math.abs(rg.d) < 5, 'gas Δ ' + rg.d);
      assert.ok(Math.abs(row('Tsep').live - row('Tsep').design) < 1, 'separator T live ' + row('Tsep').live + ' design ' + row('Tsep').design);
      // the rates pop-up carries the Design vs live button; it opens the table
      const tile = app.find('[data-act="tile"][data-v="rates"]');
      assert.ok(tile, 'rates tile');
      app.click(tile); app.flush(50);
      const b = app.find('.wtsl-pop [data-act="tile"][data-v="design"]');
      assert.ok(b, 'Design vs live button in the rates pop-up');
      app.click(b); app.flush(300);
      const pt = text(app.find('.wtsl-pop'));
      assert.ok(/Design vs live · full rig-up/.test(pt) && /Separator P/.test(pt) && /BS&W/.test(pt), 'pop-up: ' + pt.slice(0, 300));
      // 4.8 review: the desktop HUD pressure / rate groups (md / lg widths, no tiles) open the same pop-ups
      ['press', 'rates'].forEach((g) => {
        const hg = app.find('.wtsl-hgrid [data-act="tile"][data-v="' + g + '"]');
        assert.ok(hg && hg.classList.contains('wtsl-hg') && hg.getAttribute('role') === 'button', 'HUD group ' + g + ' is a button');
      });
      app.click(app.find('.wtsl-hgrid [data-act="tile"][data-v="press"]')); app.flush(50);
      assert.ok(app.find('.wtsl-pop [data-act="tile"][data-v="design"]'), 'Design vs live button from the HUD pressure group');
      app.click(app.find('.wtsl-pop [data-act="tile"][data-v="design"]')); app.flush(300);
      assert.ok(/Design vs live · full rig-up/.test(text(app.find('.wtsl-pop'))), 'table from the HUD group');
      app.flush(5600);
      const sm = app.win.WTS_state.sim;
      assert.ok(sm && sm.designVsLive && sm.designVsLive.rows.length === 9 && sm.designVsLive.basis === 'full rig-up', 'summary ' + JSON.stringify(sm && sm.designVsLive && sm.designVsLive.basis));
    }
  },
  {
    name: 'F48-7 CK-101 Sachdeva option (provisional): gas only = the API 14B nozzle, liquid only = the incompressible orifice by hand (12,391 bbl/d), liquid lowers the gas capacity',
    wp: WP,
    opts: false,
    timeoutMs: 120000,
    run(app, assert) {
      const C = calc(true), opt = { wts_ckLaw: 'sachdeva' };
      const g0 = C.run(mix(BASE, { wts_Qo: '0', wts_Qw: '0' })).flow, g1 = C.run(mix(BASE, opt, { wts_Qo: '0', wts_Qw: '0' })).flow;
      assert.strictEqual(g1.laws.ck1, 'sachdeva', 'laws.ck1');
      assert.ok(Math.abs(g1.choke.QmaxMMscfd - g0.choke.QmaxMMscfd) / g0.choke.QmaxMMscfd < 0.002, 'gas only: ' + g1.choke.QmaxMMscfd.toFixed(3) + ' vs nozzle ' + g0.choke.QmaxMMscfd.toFixed(3));
      // liquid only: Q = Cd·A·√(2·g_c·144·ρ_L·Δp) / ρ_L by hand (ρ_L of 1,000 STB/d oil at API 35 + 200 bbl/d water)
      const rl = C.run(mix(BASE, opt, { wts_Qg: '0' })), L = rl.flow;
      const rhoO = 141.5 / (35 + 131.5) * 62.4, rhoL = (1000 * rhoO + 200 * 62.4) / 1200, A = Math.PI / 4 * Math.pow(32 / 64 / 12, 2);
      const dp = (L.choke.Pin + 14.696) - (L.choke.Pout + 14.696);
      const qHand = 0.85 * A * Math.sqrt(2 * 32.174 * 144 * rhoL * dp) / rhoL * 86400 / 5.614583;
      assert.ok(Math.abs(L.choke.QLcapBpd - qHand) / qHand < 0.001, 'liquid only: ' + L.choke.QLcapBpd.toFixed(1) + ' vs hand ' + qHand.toFixed(1));
      assert.ok(L.choke.regime === 'Subcritical', 'liquid only is never critical: ' + L.choke.regime);
      // the default stream: gas capacity below the gas-only nozzle (liquid takes part of the bean)
      const d0 = C.run(BASE).flow, d1 = C.run(mix(BASE, opt));
      assert.ok(d1.flow.choke.QmaxMMscfd < 0.9 * d0.choke.QmaxMMscfd, 'with liquid ' + d1.flow.choke.QmaxMMscfd.toFixed(2) + ' < gas law ' + d0.choke.QmaxMMscfd.toFixed(2));
      assert.ok(/Sachdeva et al\. \(1986\).*provisional/.test(txt(d1.page.warn)) && /provisional/.test(txt(d1.page.res)), 'provisional label');
      // a page without the Choke Performance module: the gas law with a warning
      const C0 = calc(false), n = C0.run(mix(BASE, opt));
      assert.ok(Math.abs(n.flow.choke.QmaxMMscfd - d0.choke.QmaxMMscfd) < 1e-9 && n.flow.laws.ck1 === 'gas (fallback)' && /Choke Performance module is not loaded/.test(txt(n.page.warn)), 'fallback');
      assert.ok(d0.laws.ck1 === undefined && d0.choke.law === undefined, 'default: no new keys');
      // the live engine on Sachdeva flows: bean 16 with liquid (gas cut to the two-phase capacity) and a liquid-only stream on 4/64
      const sb = { console: { log() {}, warn() {}, error() {} }, Math, JSON, Object, Array, Number, String, isFinite, isNaN, Error, Float64Array, Int32Array, Uint8Array, Symbol, Map, Set };
      sb.window = sb; vm.createContext(sb);
      vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '31-wts-sim.js'), 'utf8').split('// === SELF-TEST ===')[0], sb);
      const S = sb.WTS_sim, nul = S.NULLABLE;
      const finite = (o, p, bad) => { if (o === null) { if (nul.indexOf(p.replace(/\[\d+\]/g, '[*]')) < 0) bad.push(p); return bad; } if (typeof o === 'number') { if (!isFinite(o)) bad.push(p); return bad; }
        if (Array.isArray(o)) o.forEach((x, i) => finite(x, p + '[' + i + ']', bad)); else if (o && typeof o === 'object') Object.keys(o).forEach((k) => finite(o[k], p ? p + '.' + k : k, bad)); return bad; };
      [[mix(BASE, opt, { wts_bean: '16' }), 'gas'], [mix(BASE, opt, { wts_Qg: '0', wts_bean: '4' }), 'liquid']].forEach(([v, kind]) => {
        const fl = JSON.parse(JSON.stringify(C.run(v).flow)), sim = S.create(fl, {});
        for (let i = 0; i < 720; i++) sim.advance(10);
        const st = JSON.parse(JSON.stringify(sim.getState())), bad = finite(st, '', []);
        assert.ok(fl.choke.flowLimited === true, kind + ': flow-limited on the host');
        assert.deepStrictEqual(bad, [], kind + ': finite snapshot');
        const al = st.alarms.filter((a) => a.id === 'CHOKE_LIMIT')[0];
        if (kind === 'gas') assert.ok(Math.abs(st.rates.gas_mmscfd - fl.choke.QmaxMMscfd) / fl.choke.QmaxMMscfd < 0.01, 'gas cut to ' + fl.choke.QmaxMMscfd.toFixed(3) + ': live ' + st.rates.gas_mmscfd.toFixed(3));
        else {
          assert.ok(al && /194 STB\/d of 1,200 STB\/d liquid requested|liquid requested/.test(al.msg), 'liquid alarm: ' + (al && al.msg));
          assert.ok(st.cum.oilIn_stb + st.cum.waterIn_bbl < 0.25 * 1200 * 2 / 24 + 5, 'liquid cut by QLcap / (Qo + Qw): ' + (st.cum.oilIn_stb + st.cum.waterIn_bbl).toFixed(1) + ' bbl in 2 h');
        }
      });
    }
  },
  {
    name: 'F48-6b Design vs live Δ: % for any non-zero design (also below 1), a zero design in the row unit',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_live;
      assert.ok(L && typeof L.designVsLive === 'function', 'WTS_live.designVsLive');
      const dv = L.designVsLive({ t: 0, rates: { gas_mmscfd: 0.9, oil_stbd: 100, water_bpd: 5 } }, null, { Qg: 0.8, Qo: 100, Qw: 0, basis: 'full rig-up' });
      const row = (k) => dv.rows.filter((r) => r.k === k)[0];
      assert.ok(Math.abs(row('gas').d - 12.5) < 1e-9 && /^\+12\.5 %$/.test(row('gas').dTxt), 'gas 0.8 → 0.9: ' + row('gas').dTxt);
      assert.ok(row('water').d === 5 && /^\+5/.test(row('water').dTxt) && /[a-z]/i.test(row('water').dTxt) && !/%/.test(row('water').dTxt), 'zero design: unit ' + row('water').dTxt);
    }
  },
  {
    name: 'F48-8 Beggs & Brill option: segments 1-4 = a direct WTS_flowline_march (pattern, holdup); choke outlet 157.86 → 159.6 psig; default unchanged; fallback warning',
    wp: WP,
    opts: false,
    timeoutMs: 180000,
    run(app, assert) {
      const C = calc(true), d = C.run(BASE).flow, r = C.run(mix(BASE, { wts_lineLaw: 'bb' })), b = r.flow, W = C.sandbox.window;
      assert.strictEqual(b.laws.line, 'bb', 'laws.line');
      b.segs.slice(0, 4).forEach((sg, i) => {
        assert.strictEqual(sg.law, 'bb', 'seg ' + (i + 1) + ' law');
        const m = W.WTS_flowline_march([{ name: 'x', len: sg.L, id: sg.ID, dz: 0 }], { qo: 1000, qw: 200, qg: 10, api: 35, sgg: 0.65, sgw: 1.0 }, sg.P0, sg.T0, sg.T0, { rough: 0.0018, payne: true });
        assert.ok(Math.abs(m.dp - sg.dP) < 1e-9, 'seg ' + (i + 1) + ' dP ' + sg.dP + ' = march ' + m.dp);
        assert.ok(typeof sg.pattern === 'string' && sg.hl > 0 && sg.hl < 1, 'pattern / holdup');
      });
      assert.ok(Math.abs(d.choke.Pout - 157.86) < 0.01 && Math.abs(b.choke.Pout - 159.56) < 0.05, 'choke outlet ' + d.choke.Pout.toFixed(2) + ' → ' + b.choke.Pout.toFixed(2));
      assert.ok(b.segs[2].dP > d.segs[2].dP, 'slip holdup raises the loss of the choke → heater segment');
      assert.ok(!/provisional/.test(txt(r.page.res)) && /Beggs & Brill \(Payne\)/.test(txt(r.page.res)), 'label (verified, not provisional)');
      assert.ok(d.laws.line === undefined && d.segs[0].law === undefined, 'default: no new keys');
      const n = calc(false).run(mix(BASE, { wts_lineLaw: 'bb' }));
      assert.ok(Math.abs(n.flow.choke.Pout - d.choke.Pout) < 1e-9 && /Flowline module is not loaded/.test(txt(n.page.warn)), 'fallback: ' + txt(n.page.warn).slice(0, 200));
    }
  }
];
