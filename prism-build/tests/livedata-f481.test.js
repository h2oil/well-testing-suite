// Release 4.8.1 "Review fixes" — lane livedata (re-audit of 4.8: livedata-19, livedata-18, wellperf-10, crosscut-48-01).
//
//   LF1  (livedata-19) toggling the 1,5 decimal-comma option on the Modbus page keeps the live monitor running: the same shared
//        station object, still polling, the button still "Stop live monitor", and a poll after the toggle reaches the live
//        column and the historian. Before: the re-render disposed the controller, the station was released and polling stopped.
//   LF2  (livedata-18) historian time-weighted mean on rolled-up history keeps the raw envelope: 1 day of 10-s samples at
//        100 psig with a 20-s spike to 900 psig every 6 h, rolled up to minutes. Hour bucket: max 900 (was 366.67 = the spike
//        minute's mean), min 100, n 360 samples (was 60 minutes); the mean is unchanged:
//          spike minute mean = (2 × 900 + 4 × 100) / 6 = 366.667; hour mean = (59 × 100 + 366.667) / 60 = 104.444
//          = the raw time-weighted mean (20 s × 900 + 3,580 s × 100) / 3,600 = 104.444.
//        The trend in Auto mode (time-weighted) shows the 900 band; the export rows carry min / max / n; util.twa without the
//        optional envelope argument is unchanged; a rolled-up minute split at a bucket edge puts its envelope in both buckets
//        and counts n once.
//   LF3  (wellperf-10) Well Performance list boxes follow a unit switch: GOR "300 500 800" scf/STB typed in Imperial becomes
//        53.4252 89.0420 142.467 Sm³/Sm³ (1 scf/STB = 0.028316846592 / 0.158987294928 = 0.178107607 m³/m³), the option
//        label names Sm³/Sm³, and the run uses 300 / 500 / 800 scf/STB (before: the text stayed, the run used 1,684 / 2,807 /
//        4,492 scf/STB). The forecast p̄r steps and the matrix values follow too; a switch made on another page converts the
//        saved lists on the next visit (the page keeps the system its lists were written in); a record without it is kept.
//   LF4  (crosscut-48-01) toolbar New in Metric with the Sm³ (15 °C) basis: the basis select and the factor go back to
//        "Sm³ = scf base" at once; 1,000 Sm³/d typed afterwards on the gas calculator is 1000 / 28.316846592 = 35.3147 MSCFD
//        (before: 35.3827 with the stale factor 1.0019245), and it reads 1,000 after a reload.
'use strict';

const WP = 'F481';
const tick = () => new Promise((r) => setImmediate(r));
const HOUR = 3600000, MIN = 60000, DAY = 86400000;
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
const SCF_STB = 0.028316846592 / 0.158987294928;       // m³/m³ per scf/STB

module.exports = [
  {
    name: 'LF1 Modbus page: the 1,5 option re-renders the page and the live monitor keeps polling into the historian (livedata-19)',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, H = W.WTS_historian;
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      app.click(app.find('.nav-btn[data-p="modbus"]'));
      app.click(app.find('[data-act="demo"]'));
      app.click(app.find('[data-act="monitor"]'));
      const st0 = M.station();
      assert.ok(st0 && st0.isRunning(), 'monitor running');
      await st0.pollNow();
      try {
        W.WTS_a11y.decimalComma(true); app.flush(50);
        const ctl = M.page.controller();
        assert.ok(ctl && ctl.root === app.el('mbc_root'), 'the page was rendered again (new root)');
        assert.strictEqual(M.station(), st0, 'the same shared station (4.8: released and disposed → null)');
        assert.ok(st0.isRunning(), 'still polling');
        assert.match(String(app.find('[data-act="monitor"]').textContent), /Stop live monitor/, 'button: ' + app.find('[data-act="monitor"]').textContent);
        assert.ok(ctl.monitoring(), 'the new controller owns the monitor');
        const t0 = W.Date.now();
        await st0.pollNow(); app.flush(5);
        const cells = app.findAll('#mbc_root [data-live]').map((c) => String(c.textContent).trim());
        assert.ok(cells.some((x) => /\d/.test(x)), 'a poll after the toggle fills the live column: ' + cells.slice(0, 3).join(' | '));
        await H.flush();
        const tags = (await H.listTags()).map((x) => x.name || x.tag);
        assert.ok(tags.length > 0, 'historian has the polled tags');
        const q = await H.query({ tags: [tags[0]], agg: 'raw', from: t0 - 1 });
        assert.ok(q.series[0].t.length >= 1, 'a sample logged after the toggle (' + tags[0] + ')');
        // leaving the page still lets the station go (unchanged)
        app.hook.nav('home'); app.flush(20);
        assert.strictEqual(M.station(), null, 'navigating away releases the station');
      } finally { W.WTS_a11y.decimalComma(false); app.flush(20); }
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors');
    },
  },
  {
    name: 'LF2 historian time-weighted mean on rolled-up minutes keeps min / max / n (900 psig spike, not 366.67); mean unchanged (livedata-18)',
    wp: WP, timeoutMs: 120000,
    async run(app, assert) {
      const W = app.win, H = W.WTS_historian, U = H.util;
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      const now = W.Date.now(), H0 = Math.floor((now - 12 * DAY) / HOUR) * HOUR, s = [];
      for (let t = H0; t < H0 + DAY; t += 10000) { const ph = (t - H0) % (6 * HOUR); s.push({ tag: 'P', t, v: ph < 20000 ? 900 : 100, q: 'good', unit: 'psig' }); }
      H.record(s); await H.flush();
      await H.setRetention({ days: 365, maxRows: 0, downsampleAfterDays: 7 });
      for (let i = 0; i < 80; i++) { await tick(); if (app.pendingTimers()) app.flushUntilIdle(20000); }
      const stt = await H.stats();
      assert.ok(stt.rollups >= 1440 && stt.samples === 0, 'rolled up: ' + JSON.stringify({ samples: stt.samples, rollups: stt.rollups }));
      const r = (await H.query({ tags: ['P'], agg: 'twa', bucketMs: HOUR, from: H0, to: H0 + DAY - 1 })).series[0];
      assert.strictEqual(r.t.length, 24, '24 hour buckets');
      const spike = (59 * 100 + (2 * 900 + 4 * 100) / 6) / 60;
      near(assert, r.v[0], spike, 1e-9, 'spike hour mean = raw time-weighted (20 × 900 + 3,580 × 100) / 3,600 = 104.444');
      near(assert, r.v[0], (20 * 900 + 3580 * 100) / 3600, 1e-9, 'hand value');
      assert.strictEqual(r.max[0], 900, 'spike hour max = the raw peak (4.8: 366.67)');
      assert.strictEqual(r.min[0], 100, 'min 100');
      assert.strictEqual(r.n[0], 360, 'n = raw samples (4.8: 60 minutes)');
      assert.strictEqual(r.max[1], 100, 'an hour without a spike: max 100'); near(assert, r.v[1], 100, 1e-12, 'mean 100');
      assert.strictEqual(r.max[6], 900, 'second spike hour');
      // the sample-mean path agrees on the envelope
      const a = (await H.query({ tags: ['P'], agg: 'avg', bucketMs: HOUR, from: H0, to: H0 + DAY - 1 })).series[0];
      assert.deepStrictEqual(Array.from(r.max), Array.from(a.max), 'max = sample-mean path'); assert.deepStrictEqual(Array.from(r.min), Array.from(a.min), 'min = sample-mean path');
      assert.deepStrictEqual(Array.from(r.n), Array.from(a.n), 'n = sample-mean path');
      // integrate() unchanged: 104.444 for the spike hour
      const ig = await H.integrate({ tag: 'P', from: H0, to: H0 + HOUR - 1 });
      near(assert, ig.mean, spike, 1e-9, 'integrate mean');
      // trend in Auto mode (time-weighted on this range) shows the peak in its band
      const d = await H._internal.trendData({ tags: ['P'], from: H0, to: H0 + DAY, px: 200, agg: 'auto' });
      const x = d.series[0];
      assert.strictEqual(x.mode, 'twa', 'Auto picks the time-weighted mean');
      assert.strictEqual(Math.max.apply(null, x.max.filter((v) => v != null)), 900, 'band max 900 (4.8: 366.67)');
      // util.twa: no envelope argument = 4.8 output; with it a split rollup carries its envelope into both buckets, n once
      const e8 = U.twa([30000], [5], [0], [60000], 60000, 0, 119999, HOUR);
      const e9 = U.twa([30000], [5], [0], [60000], 60000, 0, 119999, HOUR, { mn: [2], mx: [9], n: [6] });
      assert.deepStrictEqual(JSON.parse(JSON.stringify(e8.map((x) => [x.t, x.w, x.min, x.max, x.n]))), [[0, 30000, 5, 5, 1], [60000, 30000, 5, 5, 1]], '8 arguments: as 4.8');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(e9.map((x) => [x.t, x.w, x.avg, x.min, x.max, x.n]))), [[0, 30000, 5, 2, 9, 6], [60000, 30000, 5, 2, 9, 0]], 'envelope in both buckets, n counted once');
      // export rows (long layout): n / min / max columns
      const ex = await H.exportCSV({ tags: ['P'], agg: 'twa', bucketMs: HOUR, from: H0, to: H0 + DAY - 1, download: false });
      const row0 = ex.text.trim().split(/\r?\n/)[1].split(',');
      assert.deepStrictEqual([+row0[8], +row0[9], +row0[10]], [360, 100, 900], 'export row n / min / max: ' + row0.join(','));
    },
  },
  {
    name: 'LF3 Well Performance: sensitivity / forecast / matrix lists converted on a unit switch, labels relabelled, run in the typed values; switch away and reload (wellperf-10)',
    wp: WP, opts: { console: 'capture' }, timeoutMs: 180000,
    async run(A, assert) {
      const G = A.win, U = G.WTS_units;
      const runSens = async () => {
        G.WTS_state.wellperf.sens = null;
        A.click(A.find('[data-act="sens"]'));
        for (let i = 0; i < 60 && !(G.WTS_state.wellperf && G.WTS_state.wellperf.sens); i++) await A.flushAsync(1);
        return G.WTS_state.wellperf.sens;
      };
      const opt = (id) => { const s = A.el(id); const o = Array.from(s.querySelectorAll('option')).find((x) => x.getAttribute('value') === s.value); return String(o ? o.textContent : ''); };
      const nums = (id) => String(A.el(id).value).trim().split(/\s+/).map(Number);
      A.hook.nav('wellperf'); A.flush(30);
      A.click(A.find('[data-act="example"][data-ex="oil"]')); A.flush(30);
      try {
        A.select('wpv_svar', 'gor'); A.flush(5);
        A.change('wpv_svals', '300 500 800'); A.flush(5);
        A.change('wpv_fc_steps', '3000 2700 2400'); A.flush(5);
        A.select('wpv_mx4', 'gor'); A.flush(5); A.change('wpv_mxv4', '400 600'); A.flush(5);
        assert.match(opt('wpv_svar'), /scf\/STB/, 'imperial option label');
        U.setSystem('metric'); A.flush(40);
        const g = nums('wpv_svals');
        [300, 500, 800].forEach((v, i) => near(assert, g[i], v * SCF_STB, 1e-3, 'GOR ' + v + ' scf/STB in Sm³/Sm³'));
        assert.match(opt('wpv_svar'), /Sm³\/Sm³/, 'option label follows the unit: ' + opt('wpv_svar'));
        const p = nums('wpv_fc_steps');
        [3000, 2700, 2400].forEach((v, i) => near(assert, p[i], v * 6.894757293168, 0.06, 'p̄r step ' + v + ' psia in kPa(a)'));
        const m4 = nums('wpv_mxv4');
        near(assert, m4[0], 400 * SCF_STB, 1e-3, 'matrix GOR 400'); near(assert, m4[1], 600 * SCF_STB, 1e-3, 'matrix GOR 600');
        const sv = await runSens();
        assert.ok(sv && sv.cases && sv.cases.length === 3, 'sensitivity ran');
        [300, 500, 800].forEach((v, i) => near(assert, sv.cases[i].values.gor, v, 0.01, 'case ' + i + ' runs at ' + v + ' scf/STB (4.8: ' + Math.round(v / SCF_STB) + ')'));
        // a same-system unit event (a gas-basis or format refresh) converts nothing
        const before = A.el('wpv_svals').value;
        A.document.dispatchEvent(new G.CustomEvent('wts:unit-system-changed', { detail: { system: 'metric', previous: 'metric' } })); A.flush(10);
        assert.strictEqual(A.el('wpv_svals').value, before, 'same-system event: no second conversion');
        // back to Imperial: the typed values come back
        U.setSystem('imperial'); A.flush(40);
        assert.deepStrictEqual(nums('wpv_svals'), [300, 500, 800], 'round trip Imperial → Metric → Imperial');
        assert.deepStrictEqual(nums('wpv_fc_steps'), [3000, 2700, 2400], 'p̄r steps round trip');
        // a switch made on another page: the saved lists convert on the next visit
        G.WTS_pageAutosave.flush();
        A.hook.nav('home'); A.flush(20);
        U.setSystem('metric'); A.flush(20);
        A.hook.nav('wellperf'); A.flush(40);
        near(assert, nums('wpv_svals')[2], 800 * SCF_STB, 1e-3, 'revisit after a switch on another page: converted');
        assert.match(opt('wpv_svar'), /Sm³\/Sm³/, 'revisit: option label');
        // reload (same system): no second conversion
        G.WTS_pageAutosave.flush();
        const B = A.reload();
        try {
          B.hook.nav('wellperf'); B.flush(40);
          const g2 = String(B.el('wpv_svals').value).trim().split(/\s+/).map(Number);
          near(assert, g2[2], 800 * SCF_STB, 1e-3, 'after reload in Metric: unchanged');
          assert.strictEqual(B.win.WTS_units.getSystem(), 'metric');
          // 4.8.1 review: back to Imperial on another page after the reload (no in-memory memo): the typed values come back exactly
          B.win.WTS_pageAutosave.flush();
          B.hook.nav('home'); B.flush(20);
          B.win.WTS_units.setSystem('imperial'); B.flush(20);
          B.hook.nav('wellperf'); B.flush(40);
          assert.strictEqual(String(B.el('wpv_fc_steps').value).trim(), '3000 2700 2400', 'p̄r steps after reload + switch away: ' + B.el('wpv_fc_steps').value);
          assert.strictEqual(String(B.el('wpv_svals').value).trim(), '300 500 800', 'GOR list after reload + switch away: ' + B.el('wpv_svals').value);
        } finally { B.win.WTS_units.setSystem('imperial'); B.flush(20); B.dispose(); }
      } finally { U.setSystem('imperial'); A.flush(20); }
      // a saved record without the list-system marker (4.8) keeps its text (legacy behaviour)
      const C = A.reload();
      try {
        const rec = JSON.parse(C.storage.getItem('wts_page_wellperf') || '{"v":1,"f":{}}');
        delete rec.f.wpls_sys; rec.f.wpv_svar = 'gor'; rec.f.wpv_svals = '300 500 800';
        C.storage.setItem('wts_page_wellperf', JSON.stringify(rec));
        C.win.WTS_units.setSystem('metric'); C.flush(10);
        C.hook.nav('wellperf'); C.flush(40);
        assert.strictEqual(String(C.el('wpv_svals').value).trim(), '300 500 800', 'legacy record: text kept as it was');
      } finally { C.win.WTS_units.setSystem('imperial'); C.flush(10); C.dispose(); }
    },
  },
  {
    name: 'LF4 toolbar New resets the Metric Sm³ (15 °C) basis select and factor at once; 1,000 Sm³/d typed after New = 35.3147 MSCFD (crosscut-48-01)',
    wp: WP, opts: { console: 'capture' },
    run(app, assert) {
      const W = app.win, U = W.WTS_units;
      U.setSystem('metric'); app.flush(20);
      try {
        U.gasBasis.set('15C'); app.flush(20);
        assert.ok(U.gasBasis.k() > 1.0019, 'k 15 °C = ' + U.gasBasis.k());
        W.WTS_project.new(); app.flush(50);
        assert.strictEqual(U.gasBasis.get(), 'scf', 'storage: the scf base after New');
        assert.strictEqual(U.gasBasis.k(), 1, 'factor back to 1 at once (4.8: 1.0019245 until a reload)');
        const sel = app.el('wts_gasbasis_select');
        if (sel) assert.strictEqual(sel.value, 'scf', 'header select shows the scf base');
        app.hook.nav('gascalc'); app.flush(50);
        app.input('gv_q', '1000'); app.flush(20);
        const c = parseFloat(U.runCanonical(() => app.el('gv_q').value));
        near(assert, c, 1000 / 28.316846592, 2e-4, '1,000 Sm³/d → MSCFD (4.8: 35.3827)');
        W.WTS_pageAutosave.flush();
        const B = app.reload();
        try {
          B.hook.nav('gascalc'); B.flush(50);
          near(assert, parseFloat(B.win.WTS_units.displayValue(B.el('gv_q'))), 1000, 0.05, 'reads 1,000 after a reload (4.8: 1,001.9)');
        } finally { B.win.WTS_units.setSystem('imperial'); B.flush(10); B.dispose(); }
      } finally { U.gasBasis.set('scf'); U.setSystem('imperial'); app.flush(20); }
    },
  },
];
