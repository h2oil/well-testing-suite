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
'use strict';

const WP = 'WTSF48';
const J = (o) => JSON.parse(JSON.stringify(o));
const text = (el) => String(el ? el.textContent : '').trim();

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
      // a fresh window at a speed the device keeps up with clears it
      sim.setSpeed(10);
      app.flush(300);
      assert.ok(!/→/.test(text(chip)), 'chip after the speed change: ' + text(chip));
      assert.ok(!chip.classList.contains('wtsl-lag'), 'mark cleared');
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
  }
];
