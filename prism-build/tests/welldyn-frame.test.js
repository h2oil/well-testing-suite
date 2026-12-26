// Well Dynamics on the page kit (release 6.5, docs/UI-PLAN.md 4.5), on the real engine and the examples of Nodal Analysis.
//
// DF1  every control of the page of 6.4 is there once and stands in one tab, the bar or the strip; the ones that went are named with what took their place
// DF2  the report is the same from every tab, and no hidden cell or drawing of the new page is in it
// DF3  the strip shows the well (three stories: playing, paused, a past moment looked at); a number waits until Enter, Enter sets all that wait
// DF4  typed units: 55 bar = 797.71 psig; Metric 5,000 kPa(g) = 725.19 psig; a decimal comma; refused numbers name the field, the limits and the unit
// DF5  an old result carries three signs (Reset orange with "to apply", the boxes, the reason) and loses them when the value goes back
// DF6  a scenario over a run asks; Reset, a loaded scenario and an event taken out come back with Undo, inputs and run in one press
// DF7  a well without a choke, with gas lift, with a pump: which cells stand in the strip; what is not of this well is not on the page
// DF8  the menus: every function of the old bar has its row, and a row that cannot be pressed says why
// DF9  a message about one well does not stand on the next one; the page speaks of Nodal Analysis and shows no program keys
'use strict';
const WP = 'V65E1', KPA = 6.894757293168;
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const plain = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const P = (app) => app.win.WTS_welldyn_page;
function well(app, k) {
  const ex = app.win.WTS_wellperf_page.examples()[k], tb = plain(ex.tables); if (tb.pump === 'example') tb.pump = plain(app.win.WTS_wp_esp.example());
  app.storage.removeItem('wts_wellperf_model'); app.win.WTS_wp_model.write(app.toWin(tb)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
}
function open(app, k) { well(app, k); app.hook.nav('welldyn'); app.flush(30); P(app).build(); return P(app); }
const run = (app, s) => { P(app).sim().run(s, {}); P(app).step(); };
const type = (app, id, v) => { app.el(id).focus(); app.input(id, v, { change: false }); };
const enter = (app, id) => { app.key(id, 'Enter'); app.flush(30); };
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' against ' + b);
const undo = (app) => { const b = app.findAll('button').filter((x) => txt(x) === 'Undo')[0]; if (b) app.click(b); app.flush(30); return !!b; };
const said = (app) => app.findAll('.wts-msg, [role=alert]').map(txt).join(' | ');

module.exports = [
  {
    name: 'DF1 every control of the old page is there once, in one tab, the bar or the strip',
    wp: WP,
    run(app, assert) {
      open(app, 'gas');
      const bar = ['play', 'step', 'reset', 'speed', 'tread', 'note', 'model', 'go_wellperf', 'shut', 'take', 'send', 'more'], strip = ['preset', 'bean', 'foam', 'psep', 'dur'],
        live = ['kpis', 'timeline', 'scrub', 'cv_strip', 'cont', 'mark', 'marks', 'cv_well', 'cv_nav', 'layer', 'hover', 'tabs', 'cv_rates', 'cv_press', 'cv_nodal', 'cv_whp', 'cv_depth', 'cv_lift', 'cv_close'],
        setup = ['start', 'static', 'liquid', 'level', 'cells', 'closure', 'temp', 'fallback', 'belfroid', 'backflow', 'ramp', 'resmode', 'prior', 'prior_h', 'k', 'h', 'phi', 'ct', 'mu', 'B', 'rw', 're', 'S', 'res_miss', 'evbody', 'ev_t', 'ev_type', 'ev_v',
          'cyc_mode', 'cyc_open', 'cyc_shut', 'cyc_n', 'cyc_pon', 'cyc_poff', 'cyc_qoff', 'cyc_minon', 'cyc_minoff', 'case_name', 'cases', 'notes'],
        results = ['rinp', 'rsum', 'rstates', 'rverd', 'rprov', 'notesbox', 'liftstat', 'csvcols', 'csv_from', 'csv_to', 'csv_every', 'csv_unit'];
      const inside = (L, sel) => L.forEach((x) => { const a = app.findAll('[id="wd_' + x + '"]'); assert.strictEqual(a.length, 1, 'wd_' + x + ' is there ' + a.length + ' times'); assert.ok(a[0].closest(sel), 'wd_' + x + ' stands in ' + sel); });
      inside(bar, '#wd_toolbar'); inside(strip, '#wd_strip'); inside(live, '[data-wts-pane="live"]'); inside(setup, '[data-wts-pane="setup"]'); inside(results, '[data-wts-pane="results"]');
      inside(['glq', 'hz'], '#wd_park');       // lift gas and pump speed: not of this gas well
      // gone: two lists of the phone (tabs and a switch on every width), Off of the foamer (0 ppm), the lists Export and CSV range (menus), the button Build-up to PRiSM (Send to)
      ['tabsel', 'foam_off', 'export', 'trange', 'toprism'].forEach((x) => assert.ok(!app.document.getElementById('wd_' + x), x));
      assert.deepStrictEqual(app.findAll('#wd_toolbar [data-wts-tab]').map(txt), ['Live', 'Set-up', 'Results']);
      assert.deepStrictEqual(app.findAll('#wd_tabs [role=tab]').map(txt), ['Rates and pressures', 'Pressures', 'IPR / VLP', 'THP vs rate', 'Depth log', 'Lift', 'Close-up']);
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'DF2 the report is the same from every tab',
    wp: WP,
    run(app, assert) {
      open(app, 'gas'); P(app).scenario('gasload'); run(app, 4000);
      const rep = () => JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })), L = ['live', 'setup', 'results'].map((t) => { app.click(app.find('[data-wts-tab="' + t + '"]')); app.flush(30); return rep(); });
      assert.strictEqual(L[1], L[0]); assert.strictEqual(L[2], L[0]);
      const m = JSON.parse(L[0]), H = m.inputs.concat(m.results).map((s) => s.title); ['Scenario', 'Inputs', 'Run summary', 'State timeline', 'Checks', 'Provisional methods in this run', 'Lift status'].forEach((t) => assert.ok(H.includes(t), t + ' in ' + H.join(', ')));
      const sc = m.inputs.filter((s) => s.title === 'Scenario')[0].items; assert.deepStrictEqual(sc.slice(0, 3).map((x) => x.label), ['Preset', 'Start', 'Duration (h)']); assert.ok(sc.some((x) => x.type === 'table' && /Bean 12\/64/.test(JSON.stringify(x.rows))), 'the events under Scenario');
      assert.ok(!/Sep P|Run for|Looking at|Foamer conc/.test(L[0]));
    },
  },
  {
    name: 'DF3 the strip: what the well runs with; a number waits for Enter, one Enter sets all; playing, paused, looking back',
    wp: WP,
    run(app, assert) {
      open(app, 'gas'); const S = () => P(app).sim().state, v = (id) => app.el(id).value;
      assert.deepStrictEqual(['wd_preset', 'wd_bean', 'wd_foam', 'wd_psep', 'wd_dur'].map(v), ['steady', '24', '0', '800', '4']);
      run(app, 600); const t0 = S().t;
      type(app, 'wd_bean', '16'); app.key('wd_bean', 'Tab'); type(app, 'wd_psep', '700'); app.flush(30);
      assert.strictEqual(S().bean64, 24, 'nothing set yet'); assert.strictEqual(S().psep_psig, 800); assert.strictEqual(P(app).rec().events().length, 0);
      P(app).step(); assert.deepStrictEqual([v('wd_bean'), v('wd_psep')], ['16', '700'], 'a step leaves what waits');
      enter(app, 'wd_psep'); assert.strictEqual(S().bean64, 16); assert.strictEqual(S().psep_psig, 700);
      const ev = P(app).rec().events(); assert.deepStrictEqual(plain(ev.map((e) => e.type)).sort(), ['bean', 'psep']); assert.ok(ev[0].t === ev[1].t && ev[0].t > t0, 'both at one moment');
      assert.match(P(app).state().note, /at Play$/, 'paused: it acts when the run goes on'); assert.ok(app.el('wd_play').classList.contains('is-ring'));
      // Esc gives back
      type(app, 'wd_bean', '40'); app.key('wd_bean', 'Escape'); app.flush(30); assert.strictEqual(v('wd_bean'), '16'); enter(app, 'wd_bean'); assert.strictEqual(S().bean64, 16);
      // playing
      P(app).play(); assert.strictEqual(txt(app.el('wd_play')), '❚❚'); type(app, 'wd_foam', '1000'); enter(app, 'wd_foam'); assert.ok(!/at Play/.test(P(app).state().note), P(app).state().note); P(app).pause(); assert.strictEqual(v('wd_foam'), '1000');
      type(app, 'wd_foam', '0'); enter(app, 'wd_foam'); run(app, 60); assert.strictEqual(plain(P(app).rec().events()).filter((e) => e.type === 'foamer').length, 2, '0 ppm takes the foamer off');
      // ▶ and Step run what the strip shows; a refused number stops them
      type(app, 'wd_psep', '650'); app.click('wd_step'); assert.strictEqual(S().psep_psig, 650, 'Step takes what waits'); type(app, 'wd_bean', '999'); app.click('wd_play'); assert.ok(!P(app).state().playing && v('wd_bean') === '16', 'refused: nothing plays');
      type(app, 'wd_psep', '700'); app.click('wd_play'); assert.ok(P(app).state().playing && S().psep_psig === 700); app.click('wd_play'); assert.ok(!P(app).state().playing);
      // looking back: the values of that moment, locked; nothing can be set there
      run(app, 600); P(app).scrub(300); app.flush(30); assert.strictEqual(v('wd_bean'), '24'); assert.strictEqual(v('wd_psep'), '800'); assert.ok(app.el('wd_bean').readOnly && app.el('wd_psep').readOnly && !app.el('wd_dur').readOnly);
      assert.match(txt(app.el('wd_look')), /^Looking at 0:05:00$/); assert.ok(!app.el('wd_back').hidden && !app.el('wd_cont').hidden); const n = P(app).rec().events().length; app.click('wd_shut'); assert.strictEqual(P(app).rec().events().length, n); assert.match(P(app).state().note, /^You look at 0:05:00/);
      app.click('wd_back'); app.flush(30); assert.strictEqual(v('wd_bean'), '16'); assert.ok(!app.el('wd_bean').readOnly && app.el('wd_look').hidden);
      // an event of the schedule shows in the strip while the run plays: 24/64 goes to 12/64 at 1 h
      open(app, 'gas'); P(app).scenario('gasload'); P(app).sim().run(3595, {}); app.win.calcWellDyn(); assert.strictEqual(v('wd_bean'), '24'); P(app).speed(60); P(app).play(); let ts = 1000; for (let i = 0; i < 30; i++) { ts += 50; P(app).frame(ts); }
      assert.strictEqual(S().bean64, 12); assert.strictEqual(v('wd_bean'), '12', 'the strip follows'); P(app).pause();
      // a replay file: nothing of the strip can be set, the length neither
      const file = JSON.stringify(P(app).runFile()); assert.ok(P(app).load(file).ok); app.flush(30); assert.ok(app.el('wd_bean').readOnly && app.el('wd_dur').readOnly); app.click(app.find('[data-act="closerun"]')); app.flush(30); assert.ok(!app.el('wd_dur').readOnly && !app.el('wd_bean').readOnly);
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'DF4 typed units, Metric, a decimal comma, and refused numbers',
    wp: WP,
    run(app, assert) {
      open(app, 'gas'); const S = () => P(app).sim().state, U = app.win.WTS_units;
      const word = (id, t) => { const e = app.el(id); e.focus(); const r = U.openEntry ? U.openEntry(e, t) : null; const b = app.document.activeElement; if (r === false || b === e) return false; b.value = t; app.key(b, 'Enter'); app.flush(50); return true; };
      if (word('wd_psep', '55 bar')) { near(assert, S().psep_psig, 5500 / KPA, 0.01, '55 bar'); near(assert, U.readInput('wd_psep'), 797.7072, 0.001, 'the cell'); }
      try {
        U.setSystem('metric'); app.fire('document', 'wts:unit-system-changed', {}); app.flush(60);
        type(app, 'wd_psep', '5000'); enter(app, 'wd_psep'); near(assert, S().psep_psig, 5000 / KPA, 0.01, '5,000 kPa(g)');
        const was = S().psep_psig; type(app, 'wd_psep', '60000'); enter(app, 'wd_psep'); assert.strictEqual(S().psep_psig, was); assert.match(P(app).state().note + said(app), /separator pressure must be at least 0 kPa\(g\) and below p̄r \(34,3\d\d kPa\(g\)\)/, P(app).state().note + said(app));
      } finally { U.setSystem('imperial'); app.fire('document', 'wts:unit-system-changed', {}); app.flush(60); }
      near(assert, Number(app.el('wd_psep').value), 725.19, 0.01, 'back in psig');
      const A = app.win.WTS_a11y; try { A.decimalComma(true); app.flush(60); type(app, 'wd_dur', '2.5'); enter(app, 'wd_dur'); assert.strictEqual(P(app).settings().duration_s, 9000); } finally { A.decimalComma(false); app.flush(60); }
      // limits: the same sentence, the value stays
      [['wd_bean', '999', /between 0 and 128\/64/], ['wd_foam', '-5', /cannot be negative/], ['wd_dur', '0', /Run for goes from 0\.02 to 10,000 h/]].forEach(([id, t, re]) => {
        const b = app.el(id).value, n = P(app).rec().events().length; type(app, id, t); enter(app, id); assert.match(said(app) + ' ' + P(app).state().note, re, id); assert.strictEqual(app.el(id).value, b, id + ' gives back'); assert.strictEqual(P(app).rec().events().length, n);
      });
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'DF5 an old result: Reset orange, the boxes marked, the reason said; gone when the value goes back',
    wp: WP,
    run(app, assert) {
      open(app, 'gas'); run(app, 600); const R = app.el('wd_reset'), why = () => app.win.WTS_ui.staleWhy(), sum = txt(app.el('wd_rsum'));
      const signs = () => [R.classList.contains('wts-b--main'), app.el('wd_rsum').classList.contains('wts-old'), !!why()];
      assert.deepStrictEqual(signs(), [false, false, false]);
      const set = (id, v) => { app.input(id, v); app.flush(30); };
      set('wd_cells', '80'); assert.deepStrictEqual(signs(), [true, true, true]); assert.strictEqual(why(), 'Changed after this run: Grid cells'); assert.strictEqual(txt(app.el('wd_rsum')).replace(/ ?old$/i, ''), sum.replace(/ ?old$/i, ''), 'the run stays readable');
      set('wd_cells', '60'); assert.deepStrictEqual(signs(), [false, false, false]);
      set('wd_temp', 'relax'); assert.strictEqual(why(), 'Changed after this run: Temperature'); app.click(R); app.flush(30); assert.deepStrictEqual(signs(), [false, false, false]); assert.strictEqual(P(app).sim().state.t, 0);
      // the length of a run changes no number in it
      run(app, 300); type(app, 'wd_dur', '8'); enter(app, 'wd_dur'); assert.deepStrictEqual(signs(), [false, false, false]);
    },
  },
  {
    name: 'DF6 a scenario over a run asks; Undo brings run and inputs back in one press',
    wp: WP,
    run(app, assert) {
      open(app, 'gas'); app.click('wd_reset'); app.flush(30); assert.ok(!app.findAll('button').some((b) => txt(b) === 'Undo'), 'an empty Reset records no step');
      P(app).scenario('gasload'); run(app, 900); const sim = P(app).sim(), t = sim.state.t;
      const wait = (k) => { const e = app.el('wd_preset'); e.focus(); e.value = k; app.fire(e, 'change'); app.flush(30); };
      wait('beanup'); assert.strictEqual(P(app).sim(), sim); app.click('wd_play'); assert.ok(app.find('[data-act="askyes"]') && !P(app).state().playing, 'a scenario that waits is asked for by Play too'); app.click(app.find('[data-act="askno"]'));
      const pick = (k) => { app.el('wd_preset').value = k; app.fire('wd_preset', 'change'); app.flush(30); };
      pick('shutin'); assert.match(txt(app.el('wd_banner')), /^Load Shut-in build-up\? The run of 0:15:\d\d is discarded\. ?Load it ?Keep the run$/); assert.strictEqual(P(app).sim(), sim, 'nothing done yet'); app.click(app.find('[data-act="askno"]')); assert.strictEqual(app.el('wd_preset').value, 'gasload'); assert.strictEqual(P(app).sim().state.t, t);
      pick('shutin'); app.click(app.find('[data-act="askyes"]')); app.flush(30); assert.strictEqual(P(app).sim().state.t, 0); assert.strictEqual(app.el('wd_dur').value, '10'); assert.deepStrictEqual(plain(P(app).state().events).map((e) => e.type), ['shutin']);
      assert.ok(undo(app), 'Undo is offered'); assert.strictEqual(P(app).sim(), sim); assert.deepStrictEqual([app.el('wd_preset').value, app.el('wd_dur').value], ['gasload', '8']); assert.strictEqual(plain(P(app).state().events)[0].type, 'bean'); assert.ok(P(app).rec().count() > 10);
      app.click('wd_reset'); app.flush(30); assert.strictEqual(P(app).sim().state.t, 0); assert.ok(undo(app)); assert.strictEqual(P(app).sim().state.t, t);
      // an event typed in Set-up, taken out, brought back; Enter adds it
      type(app, 'wd_ev_t', '3'); app.el('wd_ev_type').value = 'bean'; type(app, 'wd_ev_v', '24'); app.key('wd_ev_v', 'Enter'); app.flush(30); assert.strictEqual(P(app).state().events.length, 2, 'Enter adds the event');
      const del = app.findAll('[data-act="evdel"]'); app.click(del[del.length - 1]); app.flush(30); assert.strictEqual(P(app).state().events.length, 1); assert.ok(undo(app)); assert.deepStrictEqual(plain(P(app).state().events).map((e) => e.t), [3600, 10800]);
    },
  },
  {
    name: 'DF7 the cells of the strip follow the well: choke, foamer, lift gas, pump',
    wp: WP,
    run(app, assert) {
      const cells = () => app.findAll('#wd_strip .fg-item').filter((c) => !c.hidden).map((c) => c.querySelector('input,select').id);
      open(app, 'gas'); assert.deepStrictEqual(cells(), ['wd_preset', 'wd_bean', 'wd_foam', 'wd_psep', 'wd_dur']);
      open(app, 'gl'); assert.deepStrictEqual(cells(), ['wd_preset', 'wd_bean', 'wd_glq', 'wd_psep', 'wd_dur']); assert.strictEqual(app.el('wd_glq').value, '800');
      assert.ok(app.el('wd_bean').readOnly && app.el('wd_bean').placeholder === 'no choke'); type(app, 'wd_glq', '900'); enter(app, 'wd_glq'); run(app, 60); assert.strictEqual(P(app).rec().events().slice(-1)[0].args.qinj_Mscfd, 900);
      open(app, 'esp'); assert.deepStrictEqual(cells(), ['wd_preset', 'wd_bean', 'wd_hz', 'wd_psep', 'wd_dur']); assert.strictEqual(app.el('wd_hz').value, '60'); type(app, 'wd_hz', '20'); enter(app, 'wd_hz'); assert.match(P(app).state().note + said(app), /between 30 and 90 Hz/); assert.strictEqual(app.el('wd_hz').value, '60');
      open(app, 'oil'); assert.deepStrictEqual(cells(), ['wd_preset', 'wd_bean', 'wd_psep', 'wd_dur']); assert.ok(!app.el('wd_bean').readOnly && app.el('wd_bean').value === '32');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'DF8 the menus hold every function of the old bar, and a grey row says why',
    wp: WP,
    run(app, assert) {
      open(app, 'gas'); const R = (w) => P(app).rows(w), why = (w, id) => R(w).filter((x) => x.id === id)[0].why;
      assert.deepStrictEqual([R('file').map((x) => x.id), R('export').map((x) => x.id), R('send').map((x) => x.id), R('more').map((x) => x.id)].map(plain), [['openrun', 'saverun'], ['csvopen'], ['toprism'], ['mark', 'savecase', 'gowp']]);
      assert.strictEqual(why('file', 'saverun'), 'Play the well first'); assert.strictEqual(why('export', 'csvopen'), 'Play the well first'); assert.strictEqual(why('send', 'toprism'), 'Shut the well in first');
      run(app, 600); assert.ok(!why('file', 'saverun') && !why('export', 'csvopen')); P(app).shut(); run(app, 600); assert.match(why('send', 'toprism'), /reservoir must be Transient/);
      R('export')[0].run(); assert.ok(!app.el('wd_csvbox').hidden && app.el('wts_t_welldyn_results').getAttribute('aria-selected') === 'true', 'the CSV box opens in Results');
      app.click(app.el('wd_go_wellperf')); app.flush(30); assert.ok(app.el('wp_root'));
    },
  },
  {
    name: 'DF9 a message belongs to its well; the page speaks of Nodal Analysis and shows no program keys',
    wp: WP,
    run(app, assert) {
      open(app, 'gl'); P(app).scenario('glunload'); app.flush(30); assert.match(txt(app.el('wd_banner')), /No gas-lift valves designed in Nodal Analysis/);
      app.hook.nav('home'); app.flush(30); well(app, 'gas'); app.fire('document', 'wts:wellperf-model-changed', { keys: ['lift'] }); app.hook.nav('welldyn'); app.flush(60);
      assert.ok(!/gas-lift valves/.test(txt(app.document.getElementById('wd_banner'))), txt(app.document.getElementById('wd_banner')));
      P(app).scenario('gasload'); run(app, 4200); const T = txt(app.el('wd_root')); assert.ok(!/regime_lowv|res_back|driftflux|gl_|esp_|\bsteady_root\b|NaN|undefined/.test(T.replace(/Drift flux everywhere/, '')), 'program keys');
      const seen = app.findAll('#wd_root button, #wd_root label, #wd_root h4, #wd_root option, #wd_note, #wd_banner span').map(txt).join(' | '); assert.ok(!/Well Performance|step [①-⑦]|STB\/day|bpd/.test(seen), seen.match(/.{30}(Well Performance|step [①-⑦]).{10}/));
    },
  },
];
