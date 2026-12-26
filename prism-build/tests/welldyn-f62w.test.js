// Fault fixes on release 6.2, lane W — Well Dynamics (real engine).
//   W3 the toolbar boxes show what the run has, also after another example / model and over an older autosave
//   W4 the preset the select and the report name is the one that runs
//   W5 settings set back clear the message; no bean control without a choke; seconds on a short time axis; plain words; one KPI strip in the report
'use strict';
const WP = 'F62W';
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const plain = (x) => JSON.parse(JSON.stringify(x));
const go = (app, p) => { app.hook.nav(p); app.flush(60); };
const example = (app, k) => { go(app, 'wellperf'); app.click(app.find('[data-act="example"][data-ex="' + k + '"]')); app.flush(100); };
const P = (app) => app.win.WTS_welldyn_page;
const evs = (app) => plain(P(app).state().events).map((e) => [e.t / 3600, e.type, e.args.bean64]);
const selText = (app) => { const s = app.el('wd_preset'); return txt(Array.from(s.querySelectorAll('option')).filter((o) => o.getAttribute('value') === s.value)[0]); };
const pick = (app, k) => { const s = app.el('wd_preset'); s.value = k; app.fire(s, 'change'); app.flush(30); };
const run = (app, s) => { P(app).sim().run(s, {}); };

// 6.5: the question of the message line; the reason of an old result (it stands in the title of the page and on the result boxes, and Reset is orange)
const ask = (app) => { const b = app.find('[data-act="askyes"]'); return b ? txt(app.el('wd_banner')) : ''; };
const old = (app) => (app.el('wd_rsum').classList.contains('wts-old') ? app.win.WTS_ui.staleWhy() : '');

module.exports = [
  {
    name: 'F62W-6 Gas example, then ESP example: the separator box shows the 100 psig of the run, not the 800 psig left from before; Hz and lift gas as well',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); go(app, 'welldyn'); assert.strictEqual(app.el('wd_psep').value, '800');
      app.input(app.el('wd_psep'), '750'); app.flush(1000);                     // typed, never set: the autosave holds it
      example(app, 'esp'); go(app, 'welldyn');
      const chk = (w) => { assert.strictEqual(P(app).sim().state.psep_psig, 100, w); assert.strictEqual(app.el('wd_psep').value, '100', w); };
      chk('on opening');
      app.click(app.el('wd_reset')); app.flush(30); chk('after Reset');
      assert.strictEqual(+app.el('wd_hz').value, P(app).sim().state.lift.esp.fCmd);
      app.input(app.el('wd_psep'), '120'); app.click(app.el('wd_psep_go'));
      app.click(app.el('wd_step')); assert.strictEqual(P(app).sim().state.psep_psig, 120); assert.strictEqual(app.el('wd_psep').value, '120');
      example(app, 'gl'); go(app, 'welldyn');
      if (app.find('[data-act="rebuild"]')) app.click(app.find('[data-act="rebuild"]'));
      app.flush(30);
      assert.strictEqual(+app.el('wd_glq').value, app.win.WTS_wp_model.read().lift.gl.qinj_Mscfd); assert.strictEqual(+app.el('wd_psep').value, P(app).sim().state.psep_psig);
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'F62W-7 Metric: the separator box holds the run value in kPa and Set applies the same pressure',
    wp: WP,
    run(app, assert) {
      app.win.WTS_units.setSystem('metric'); example(app, 'gas'); go(app, 'welldyn'); example(app, 'esp'); go(app, 'welldyn');
      assert.near(+app.el('wd_psep').value, 100 * 6.894757, 1);
      app.click(app.el('wd_psep_go')); app.click(app.el('wd_step')); assert.near(P(app).sim().state.psep_psig, 100, 0.01);
    },
  },
  {
    name: 'F62W-8 choosing a preset loads it at once; events entered by hand are only replaced after a question; the select says "(events edited)"',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); go(app, 'welldyn');
      pick(app, 'shutin'); assert.deepStrictEqual(evs(app), [[2, 'shutin', null]].map((x) => [x[0], x[1], undefined])); assert.ok(!app.dialogs.some((d) => /preset/.test(d.message)), 'nothing asked');
      pick(app, 'cycle'); assert.deepStrictEqual(evs(app).map((e) => e[1]), ['cycle'], 'without Apply'); assert.strictEqual(P(app).sim().opts.events[0].type, 'cycle', 'the simulator has it');
      app.input(app.el('wd_ev_t'), '5'); app.el('wd_ev_type').value = 'bean'; app.input(app.el('wd_ev_v'), '16'); app.click(app.find('[data-act="evadd"]'));
      assert.strictEqual(selText(app), 'Intermittent (events edited)');
      // 6.5: the question stands in the message line of the page, with its two answers
      pick(app, 'beanup'); assert.ok(/^Load Bean-up steps\? .*[Tt]he events you entered/.test(ask(app)), ask(app));
      app.click(app.find('[data-act="askno"]')); assert.strictEqual(ask(app), '');
      assert.strictEqual(app.el('wd_preset').value, 'cycle', 'kept'); assert.strictEqual(evs(app).length, 2);
      pick(app, 'beanup'); app.click(app.find('[data-act="askyes"]')); assert.strictEqual(selText(app), 'Bean-up steps'); assert.strictEqual(evs(app).length, 3);
      // leaving and coming back keeps the truth
      app.flush(1000); go(app, 'home'); go(app, 'welldyn'); assert.strictEqual(selText(app), 'Bean-up steps'); assert.strictEqual(evs(app).length, 3);
    },
  },
  {
    name: 'F62W-9 an older page record whose select and events do not agree opens under the name of the events that run',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); go(app, 'welldyn'); pick(app, 'shutin'); app.flush(1000); go(app, 'home'); app.flush(1000);
      const mk = (sel, events) => { const r = JSON.parse(app.storage.getItem('wts_page_welldyn')); delete r.x.preset; r.f.wd_preset = sel; if (events) r.x.events = events; app.storage.setItem('wts_page_welldyn', JSON.stringify(r)); go(app, 'welldyn'); const t = selText(app); app.flush(1000); go(app, 'home'); app.flush(1000); return t; };
      assert.strictEqual(mk('cycle'), 'Shut-in build-up');
      assert.strictEqual(mk('cycle', [{ t: 100, type: 'psep', args: { psig: 700 }, src: 'user' }]), 'Own events');
      assert.strictEqual(mk('steady', []), 'Steady flow');
    },
  },
  {
    name: 'F62W-10 with a recorded run: a setting changed and set back clears the message; an added event is no settings change',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); go(app, 'welldyn'); run(app, 60); app.click(app.el('wd_step'));
      const ban = () => old(app), temp = (v) => { app.el('wd_temp').value = v; app.fire(app.el('wd_temp'), 'change'); app.flush(20); };
      temp('relax'); assert.strictEqual(ban(), 'Changed after this run: Temperature'); assert.ok(app.el('wd_rsum').classList.contains('wts-old') && /Reset to apply/.test(txt(app.el('wd_reset')))); temp('frozen'); assert.strictEqual(ban(), '');
      app.input(app.el('wd_ev_t'), '1'); app.el('wd_ev_type').value = 'bean'; app.input(app.el('wd_ev_v'), '16'); app.click(app.find('[data-act="evadd"]'));
      go(app, 'home'); go(app, 'welldyn'); assert.strictEqual(ban(), '');
    },
  },
  {
    name: 'F62W-11 no surface choke: Bean and Set are off with the reason; back on for a well with a choke',
    wp: WP,
    run(app, assert) {
      example(app, 'esp'); go(app, 'welldyn');
      assert.ok(app.el('wd_bean').readOnly && app.el('wd_bean').value === '' && app.el('wd_bean').placeholder === 'no choke'); assert.ok(/no surface choke/.test(app.el('wd_bean').closest('.fg-item').title), app.el('wd_bean').closest('.fg-item').title);      // 6.5: read-only, not switched off: a switched-off field is not saved
      example(app, 'gas'); go(app, 'welldyn');
      if (app.find('[data-act="rebuild"]')) app.click(app.find('[data-act="rebuild"]'));
      assert.ok(!app.el('wd_bean').readOnly); assert.strictEqual(+app.el('wd_bean').value, P(app).sim().state.bean64);
    },
  },
  {
    name: 'F62W-12 a run of three minutes has different time marks with seconds; hours keep h:mm; no program keys as text; the report has one KPI strip',
    wp: WP,
    run(app, assert) {
      const W = app.win; example(app, 'gas'); go(app, 'welldyn'); run(app, 180); app.click(app.el('wd_step'));
      const cv = app.document.createElement('canvas'), labels = (win) => {
        const c = app.document.createElement('canvas'); app.document.body.appendChild(c);
        W.WTS_wd_view.trend(c, P(app).rec(), app.toWin({ keys: ['qg'], window: win, w: 640, h: 220 })); return (c._log || []).filter((e) => e.op === 'fillText').map((e) => String(e.args[0])).filter((t) => /^\d+:\d\d(:\d\d)?$/.test(t));
      };
      assert.ok(cv);
      const s = labels([0, 180]); assert.ok(s.length >= 4 && new Set(s).size === s.length, JSON.stringify(s)); assert.ok(s.includes('0:01:00') && s.includes('0:03:00'), JSON.stringify(s));
      const h = labels([0, 4 * 3600]); assert.ok(h.includes('1:00') && new Set(h).size === h.length, JSON.stringify(h));
      assert.ok(/inflow LIT in p² \(Houpeurt\)/.test(txt(app.el('wd_model'))), txt(app.el('wd_model')));
      const pv = txt(app.el('wd_rprov')); assert.ok(/Well-state thresholds/.test(pv) && !/regime_lowv|res_back|driftflux/.test(pv), pv);
      const rows = (m) => { const L = []; JSON.stringify(m, (k, v) => { if (Array.isArray(v) && v[0] === 'THP') L.push(v); if (v && typeof v === 'object' && v.type === 'kv' && v.label === 'THP') L.push(v); return v; }); return L; }, kp = rows(W.WTS_reportModel.page());
      assert.strictEqual(kp.length, 1, JSON.stringify(kp));
      assert.ok(app.el('wd_kpis').classList.contains('rp-skip') && app.el('wd_rkpi').children.length >= 5);
    },
  },
  // ── repair round ──
  {
    name: 'F62R-19 a replay file: the report names the run of the file and lists only its events; the page keeps its own scenario for afterwards',
    wp: WP,
    run(app, assert) {
      const W = app.win; example(app, 'gas'); go(app, 'welldyn'); pick(app, 'beanup'); run(app, 4000); app.click(app.el('wd_step')); const file = JSON.stringify(P(app).runFile(false));
      pick(app, 'shutin'); app.click(app.find('[data-act="askyes"]')); assert.strictEqual(selText(app), 'Shut-in build-up');
      P(app).load(file); app.flush(30);
      const evTxt = () => txt(app.el('wd_evbody')), rep = () => JSON.stringify(W.WTS_reportModel.page());
      assert.strictEqual(selText(app), 'Replay file (Bean-up steps)'); assert.ok(!/Shut in/.test(evTxt()) && (evTxt().match(/Bean/g) || []).length === 2, evTxt());
      assert.ok(/Replay file \(Bean-up steps\)/.test(rep()) && !/Shut-in build-up/.test(rep()) && !/"Preset","Shut/.test(rep()));
      app.input(app.el('wd_ev_t'), '9'); app.el('wd_ev_type').value = 'open'; app.click(app.find('[data-act="evadd"]')); assert.ok(/A replay file is open/.test(P(app).state().note), P(app).state().note);
      app.flush(1000); go(app, 'home'); go(app, 'welldyn'); assert.strictEqual(selText(app), 'Replay file (Bean-up steps)');
      app.click(app.find('[data-act="closerun"]')); app.flush(30);
      assert.strictEqual(selText(app), 'Shut-in build-up'); assert.deepStrictEqual(evs(app).map((e) => [e[0], e[1]]), [[2, 'shutin']]); assert.ok(/Shut-in build-up/.test(rep()));
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'F62R-20 an event added between two setting changes: set back, the message goes away; an event taken out again leaves the plain preset',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); go(app, 'welldyn');
      const add = (h, type, v) => { app.input(app.el('wd_ev_t'), h); app.el('wd_ev_type').value = type; app.input(app.el('wd_ev_v'), v || ''); app.click(app.find('[data-act="evadd"]')); };
      // 6.5: the question is the message line
      pick(app, 'shutin'); add('5', 'open'); assert.strictEqual(selText(app), 'Shut-in build-up (events edited)');
      app.click(app.findAll('[data-act="evdel"]')[1]); assert.deepStrictEqual(evs(app).map((e) => [e[0], e[1]]), [[2, 'shutin']]); assert.strictEqual(selText(app), 'Shut-in build-up');
      app.click(app.el('wd_reset')); app.flush(30); pick(app, 'cycle'); assert.strictEqual(ask(app), '', 'nothing of yours is lost: no question');
      pick(app, 'steady'); run(app, 60); app.click(app.el('wd_step'));
      const cells = (v) => { app.input(app.el('wd_cells'), v); app.fire(app.el('wd_cells'), 'change'); app.flush(20); }, ban = () => old(app);
      cells('80'); assert.strictEqual(ban(), 'Changed after this run: Grid cells'); add('5', 'bean', '16'); assert.strictEqual(ban(), 'Changed after this run: Grid cells', 'the event does not hide the changed setting');
      cells('60'); assert.strictEqual(P(app).state().settingsStale, false); assert.strictEqual(ban(), '');
      go(app, 'home'); go(app, 'welldyn'); assert.strictEqual(ban(), '');
    },
  },
  // ── repair round 2 ──
  {
    name: 'R622-5 every provisional method of a settled gas run is in the report model, each on its own line; no check line is too long for the report',
    wp: WP,
    run(app, assert) {
      example(app, 'gas'); go(app, 'welldyn'); run(app, 600); app.click(app.el('wd_step'));
      const st = P(app).sim().state.provisional, M = app.win.WTS_wd_engine.METHODS, js = JSON.stringify(app.win.WTS_reportModel.page()); assert.ok(st.length >= 6, String(st.length));
      st.forEach((k) => assert.ok(js.includes(JSON.stringify('⚠ ' + M[k].label + ': provisional — not verified against a published example.').slice(1, -1)), k));
      app.findAll('#wd_rep .wd-v, #wd_rprov .wd-v, #wd_rverd .wd-v').forEach((e) => assert.ok(txt(e).length < 300, txt(e)));
    },
  },
  {
    name: 'R622-6 a gas-lift or ESP preset kept from another well: its events are ignored with the reason on a well without that lift; the state is never "lifting"',
    wp: WP,
    run(app, assert) {
      for (const [ex, key, why] of [['gl', 'glunload', /Lift gas .*the well has no gas lift/], ['esp', 'espstart', /ESP .*the well has no ESP/]]) {
        example(app, ex); go(app, 'welldyn'); pick(app, key); if (ask(app)) app.click(app.find('[data-act="askyes"]')); app.flush(1000);
        assert.ok(!/Not used in this run/.test(txt(app.el('wd_banner'))), 'used on its own well');
        example(app, 'oil'); go(app, 'welldyn'); if (app.find('[data-act="rebuild"]')) app.click(app.find('[data-act="rebuild"]')); app.flush(30);
        assert.ok(/⚠ Not used in this run/.test(txt(app.el('wd_banner'))) && why.test(txt(app.el('wd_banner'))), txt(app.el('wd_banner')));
        assert.strictEqual(app.win.WTS_wp_model.read().lift.type, 'none', 'the example without lift is a well on natural flow');
        run(app, 20); app.click(app.el('wd_step'));
        const s = P(app).sim(), e = s.log.filter((x) => x.type === (ex === 'gl' ? 'gl' : 'esp'))[0]; assert.ok(/has no/.test(e.ignored), JSON.stringify(e)); assert.ok(!s.state.lift.glCmd && !s.state.lift.espCmd);
        assert.ok(!/^(gl|esp)_/.test(s.state.well.state), s.state.well.state);
        assert.ok(why.test(txt(app.el('wd_rverd'))) && /ignored: the well has no/.test(txt(app.el('wd_evbody'))), txt(app.el('wd_evbody')));
      }
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
];
