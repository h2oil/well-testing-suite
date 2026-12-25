// PRiSM faults found by the page audit after 6.2 (P1-P14): header exports of the analysis, straight line and rail that
// follow the period and the rate table, Δp_skin / FE / J held back while an input is a default, help icon in the match box,
// DFIT step-down chart / demo preview / help section, rate-only checks, confirming a default by typing it, repeated stamps,
// Tools list and unit list, narrow labels.
// Known answer: a line-source well made here with k 85 md, S 6, h 42 ft, q 1,450 STB/d for 36 h, then shut in for 72 h.
'use strict';

const K = 85, H = 42, S = 6, Q = 1450, B = 1.28, MU = 0.9, PHI = 0.19, CT = 1.4e-5, RW = 0.354, PI = 4350, TP = 36;
const M = 162.6 * Q * B * MU / (K * H);                                               // 76.08 psi/cycle
const dp = (t) => t <= 0 ? 0 : M * (Math.log10(K * t / (PHI * MU * CT * RW * RW)) - 3.2275 + 0.8686 * S) * (1 - Math.exp(-t / 0.06));
const WELL = { q: Q, B, mu: MU, h: H, phi: PHI, ct: CT, rw: RW, pi: PI };
const near = (assert, a, b, rel, msg) => assert(Math.abs(a - b) <= rel * Math.abs(b), msg + ': ' + a + ' against ' + b);

function record(withRate, repeats) {
  const T = [];
  for (let t = 0.01; t < TP; t *= 1.12) T.push(t);
  T.push(TP);
  for (let d = 0.005; d < 72; d *= 1.08) { T.push(TP + d); if (repeats && d > 1 && repeats-- > 0) T.push(TP + d); }
  const o = [withRate ? 'Time (h),Pressure (psia),Oil rate (STB/d)' : 'Time (h),Pressure (psia)', withRate ? '0,4350,1450' : '0,4350'];
  T.forEach((t) => {
    const p = PI - dp(t) + (t > TP ? dp(t - TP) : 0);
    o.push([t.toPrecision(12), p.toFixed(4)].concat(withRate ? [t > TP ? 0 : Q] : []).join(','));
  });
  return o.join('\n');
}
function load(app, text) {
  app.openPRiSM(); app.gotoTab(1); app.flush(100);
  app.input('prism_data_paste', text); app.click('prism_data_parse'); app.flush(800);
}
const plain = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const text = (app, id) => { const e = app.document.getElementById(id); return e ? plain(e.innerHTML) : ''; };
const rail = (app) => { app.flush(800); return text(app, 'prism_rail'); };
const ev = (app, el, type, x) => el.dispatchEvent(Object.assign(new app.win.Event(type, { bubbles: true }), x || {}));
function rate(app, i, k, v) {
  const el = Array.from(app.document.querySelectorAll('input[data-mrate-i]')).filter((e) => e.getAttribute('data-mrate-i') === String(i) && e.getAttribute('data-mrate-k') === k)[0];
  app.input(el, v);
}
// a fit with the known answer, stored as a regression would
const fitted = (W) => W.PRiSM_setLastFit({ modelKey: 'homogeneous', kind: 'pressure', source: 'regression', converged: true, r2: 0.9999, params: { Cd: 300, S }, phys: { k: K, kh: K * H, S, C: 0.01, Cd: 300 } });

module.exports = [
  {
    name: 'PF1 (P2) the straight line and the rail follow the chosen period; both periods give k 85, S 6',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win;
      load(app, record(true));
      W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300);
      let sl = W.PRiSM_state.semilog;
      assert.strictEqual(sl.method, 'horner'); near(assert, sl.k, K, 0.02, 'build-up k'); near(assert, sl.S, S, 0.04, 'build-up S');
      app.gotoTab(2); app.flush(300);
      app.input('prism_sl_t0', '5');
      app.select('prism_plot_period', '0');
      app.flush(300);
      sl = W.PRiSM_state.semilog;
      assert.strictEqual(sl.testType, 'drawdown'); assert.strictEqual(sl.method, 'mdh');
      near(assert, sl.k, K, 0.02, 'drawdown k'); near(assert, sl.S, S, 0.04, 'drawdown S');
      assert(sl.window.t1 <= TP + 1e-9, 'the window lies inside the drawdown');
      const r = rail(app);
      assert(/#1 Drawdown/.test(r) && /Straight line · MDH/.test(r) && !/HORNER/.test(r), r);
      const t0 = app.document.getElementById('prism_sl_t0');
      assert(!t0 || t0.value === '', 'the window typed for the other period is cleared');
      // a fit of the build-up is marked while the drawdown is shown
      W.PRiSM_setLastFit({ modelKey: 'homogeneous', kind: 'pressure', source: 'regression', converged: true, testType: 'buildup', params: { Cd: 300, S }, phys: { k: K, kh: K * H, S } });
      assert(/The fit was made on the buildup, not on the period shown/.test(rail(app)));
      app.select('prism_plot_period', '1'); app.flush(300); assert(!/The fit was made on/.test(rail(app)));
    },
  },
  {
    name: 'PF1b (P2) a Horner choice does not carry over to a flowing period, and comes back as automatic',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win;
      load(app, record(true)); W.PRiSM_setWell(WELL, { source: 'user' });
      W.PRiSM_semilogAnalysis(null, null, { method: 'horner' });
      W.PRiSM_state.activePeriod = 0;
      W.dispatchEvent(new W.CustomEvent('prism:period-changed', { detail: { period: 0 } }));
      assert.strictEqual(W.PRiSM_state.semilog.method, 'mdh');
      W.PRiSM_state.activePeriod = null;
      W.dispatchEvent(new W.CustomEvent('prism:period-changed', { detail: { period: null } }));
      assert.strictEqual(W.PRiSM_state.semilog.method, 'horner');
    },
  },
  {
    name: 'PF2 (P3) entering the rate table recomputes the rail: k 85; no timer stays',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win;
      load(app, record(false));
      W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300);
      assert.strictEqual(W.PRiSM_state.semilog.testType, 'drawdown', 'one period before the rates');
      const seen = [];
      ['prism:period-changed', 'prism:well-changed'].forEach((t) => W.addEventListener(t, (e) => { if (e.detail && e.detail.source === 'rates') seen.push(t); }));
      app.click('prism_mrate_add');
      assert.deepStrictEqual(seen, [], 'an empty row changes nothing');
      rate(app, 0, 'q', '1450'); app.click('prism_mrate_add'); rate(app, 1, 't', '36');
      app.flush(800);
      const sl = W.PRiSM_state.semilog;
      assert.strictEqual(sl.testType, 'buildup'); assert.strictEqual(sl.method, 'horner'); near(assert, sl.k, K, 0.02, 'k');
      const r = rail(app), k = /HORNER .*? k ([\d.]+) md/.exec(r);
      const rep = W.PRiSM_reportData();
      assert(k, r); near(assert, +k[1], K, 0.02, 'k on the rail'); near(assert, rep.semilog.k, sl.k, 1e-9, 'the same line in the report'); near(assert, rep.res.k, K, 0.02, 'report k before a fit');
      const n = seen.length; rate(app, 0, 'q', '1450');
      assert.strictEqual(seen.length, n, 'the same number again sends nothing');
      // a chosen period stays while the number of periods stays, and falls back to automatic when it changes
      W.PRiSM_state.activePeriod = 1; rate(app, 0, 'q', '1400'); assert.strictEqual(W.PRiSM_state.activePeriod, 1);
      near(assert, W.PRiSM_state.semilog.k, K * 1400 / 1450, 0.02, 'k follows the rate');
      const rm = Array.from(app.document.querySelectorAll('button[data-mrate-rm]')); app.click(rm[1]);
      assert.strictEqual(W.PRiSM_state.activePeriod, null); assert.strictEqual(W.PRiSM_state.semilog.testType, 'drawdown');
      app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'PF3 (P4) Δp_skin, FE and J wait for the inputs they need, in the rail, the panel, the report and the copied text',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win;
      load(app, record(false));
      let r = rail(app);
      assert(/Δp_skin, FE, J — enter p_i, q, h, B, μ, φ, c_t, r_w/.test(r), r);
      assert(!/FE -?\d/.test(r) && !/ J -?\d/.test(r) && !/DR -?\d/.test(r), r);
      load(app, record(true)); r = rail(app);
      assert(/enter h, B, μ, φ, c_t, r_w/.test(r), 'q from the file and p_i of a build-up are not asked for: ' + r);
      fitted(W);
      let d = W.PRiSM_reportData();
      assert(d.fit, 'a fit is there');
      ['dpS', 'FE', 'J'].forEach((k) => { const x = d.results.filter((q) => q.key === k)[0]; assert(x && isNaN(x.value) && /not shown: enter h, B, μ, φ, ct, rw/.test(x.text), k); });
      assert(isNaN(W.PRiSM_reportResults().FE) && isNaN(d.skin.FE));
      assert(/uses default h, B, μ/.test(d.results.filter((q) => q.key === 'k')[0].note), 'k names the defaults it rests on');
      assert(/not shown: enter/.test(W.PRiSM_reportText()) && !/Flow efficiency FE[\t:] ?-?\d/.test(W.PRiSM_reportText()));
      assert(/Δp skin: —/.test(W.PRiSM_reportText()) && !/Flow efficiency: \d/.test(W.PRiSM_reportText()), 'skin check section');
      app.gotoTab(2); app.flush(300);
      assert(/are not shown: enter h, B, μ, φ, ct, rw/.test(text(app, 'prism_sl_root')), 'straight-line panel');
      // the inputs entered: every number is there, against the closed form
      W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300);
      const dpS = 0.8686 * M * S, dd = PI - (PI - dp(TP)), fe = (dd - dpS) / dd;
      fitted(W);
      const sl = W.PRiSM_state.semilog;
      near(assert, sl.dpS, dpS, 0.04, 'ΔpS'); near(assert, sl.FE, fe, 0.04, 'FE'); near(assert, sl.J, Q / dd, 0.02, 'J');
      r = rail(app); assert(/Δp_skin \d/.test(r) && /FE 0\.\d/.test(r) && / J \d/.test(r) && !/enter h/.test(r), r);
      d = W.PRiSM_reportData(); near(assert, d.skin.FE, fe, 0.02, 'report FE'); assert(!/default/.test(d.results.filter((q) => q.key === 'k')[0].note));
    },
  },
  {
    name: 'PF3b (P4) which inputs count: pi of a build-up with its own reference, pi of a fit, B of gas on m(p); no provenance = nothing held back',
    wp: 'WPF62P',
    run(app, assert) {
      const f = app.win.PRiSM_skinNeeds, all = { q: 'default', h: 'default', B: 'default', mu: 'default', phi: 'default', ct: 'default', rw: 'default', pi: 'default' };
      const keys = (o, p) => Array.from(f({ provenance: p || all }, o).keys).join();
      assert.strictEqual(keys({ testType: 'drawdown', pRefSource: 'extrapolated' }), 'pi,q,h,B,mu,phi,ct,rw');
      assert.strictEqual(keys({ testType: 'buildup', pRefSource: 'pwf0' }), 'q,h,B,mu,phi,ct,rw');
      assert.strictEqual(keys({ testType: 'buildup', pRefSource: 'first-sample' }).indexOf('pi'), 0);
      assert.strictEqual(keys({ testType: 'drawdown', piFitted: true, pseudo: true }), 'q,h,mu,phi,ct,rw');
      assert.strictEqual(keys({}, { q: 'dataset', h: 'user', B: 'correlation', mu: 'sample', phi: 'user', ct: 'user', rw: 'default', pi: 'user' }), 'rw');
      assert.strictEqual(f({ q: 1 }, {}).keys.length, 0); assert.strictEqual(f(null, null).keys.length, 0);
    },
  },
  {
    name: 'PF4 (P1) the header exports hand over the analysis; without data they say so and do nothing',
    wp: 'WPF62P',
    async run(app, assert) {
      const W = app.win;
      app.openPRiSM(); app.gotoTab(1); app.flush(200); app.click('prism_data_clear'); app.flush(200);
      const E = W.WTS_pageExport.prism;
      ['pdf', 'png', 'csv', 'json', 'copy'].forEach((k) => {
        app.document.getElementById('prism_status').textContent = '';
        assert.strictEqual(E[k](), false, k); assert(/No data loaded/.test(app.document.getElementById('prism_status').textContent), k);
      });
      load(app, record(true)); W.PRiSM_setWell(WELL, { source: 'user' }); fitted(W);
      app.gotoTab(1);
      let doc = null; W.__reportOverride = (t, h) => { doc = h; };
      const saved = [], mk = W.document.createElement.bind(W.document);
      W.document.createElement = (t) => { const e = mk(t); if (String(t).toLowerCase() === 'a') { const c = e.click; e.click = function () { saved.push(this.download); return c.apply(this, arguments); }; } return e; };
      const pdf = E.pdf();
      assert(pdf && pdf.method, 'report PDF');
      const csv = E.csv();
      assert(/^dt_hr,p_psia,q_stb_d/.test(csv.text) && csv.rows.length > 60, 'results CSV');
      const t = W.PRiSM_reportText();
      assert(/Permeability k\t8\d\.\d/.test(t) && !/prism_data_paste|0\.0112,/.test(t), t.slice(0, 600));
      let clip = null; try { W.navigator.clipboard = { writeText: (x) => { clip = x; return Promise.resolve(); } }; } catch (e) { clip = null; }
      const ok = await E.copy();
      if (clip !== null) { assert.strictEqual(ok, true); assert.strictEqual(clip, t); assert(/Results copied/.test(app.document.getElementById('prism_status').textContent)); }
      assert.strictEqual(JSON.parse(JSON.stringify(W.PRiSM_reportModel())).format, 'prism');
    },
  },
  {
    name: 'PF5 (P5) the help icon of a value goes into its name: the match box keeps name, value, name, value',
    wp: 'WPF62P',
    run(app, assert) {
      load(app, record(true));
      app.win.PRiSM_gotoStep(4, { tab: 5 }); app.flush(800); app.win.WTS_helpTooltips.refresh();
      const v = app.document.getElementById('prism_match_k'), box = v.parentNode, kids = Array.from(box.children);
      assert(kids.length % 2 === 0, 'pairs only: ' + kids.length);
      kids.forEach((e, i) => assert.strictEqual(!!e.id, i % 2 === 1, 'child ' + i + ' ' + e.id));
      assert(kids.some((e) => e.querySelector && e.querySelector('.wts-help-icon, [data-wts-id]')), 'the icons are there');
      assert(/^k/.test(v.previousElementSibling.textContent) && !/kh/.test(v.previousElementSibling.textContent));
    },
  },
  {
    name: 'PF6 (P6, P7, P8) DFIT: step-down and step-rate charts on every call, Summary / Preview of the demo, the DFIT help sections',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win;
      load(app, record(true));
      assert(/N points 2\d\d /.test(text(app, 'prism_data_stats')));
      W.PRiSM.setMode('dfit'); app.flush(200);
      W.PRiSM_dfit_ui.loadDemo('reference'); app.flush(300);
      const n = W.PRiSM_dataset.t.length, st = text(app, 'prism_data_stats');
      assert(st.indexOf('N points ' + n + ' ') >= 0 && /8,187/.test(st), st);
      assert(text(app, 'prism_data_preview').indexOf('4,349') < 0, 'preview of the record before');
      const run = W.PRiSM_dfit_ui.runFast('test');
      const x = (k) => { const b = W.PRiSM_buildPlotData(k); return b.error || (b.data && b.data.error) || JSON.stringify(b.data.series.map((s) => s.x.length)); };
      const a = x('dfitStepDown'); assert(/^\[\d/.test(a), a); assert.strictEqual(x('dfitStepDown'), a); assert.strictEqual(x('dfitStepDown'), a);
      run.events.steps = [1, 2, 3, 4, 5].map((q, i) => ({ dir: 'up', q: q, t0: i * 0.1, t1: i * 0.1 + 0.1, pSettled: 5000 + 300 * q, n: 20 }));
      const u = x('dfitStepRate'); assert.strictEqual(x('dfitStepRate'), u, 'step-rate, second call'); assert(!/Cannot read/.test(u), u);
      const want = ['', 'dfit', 'dfit-closure', 'dfit-closure', 'dfit-aca', 'dfit-report'];
      for (let s = 1; s <= 5; s++) {
        W.PRiSM_gotoStep(s); app.flush(100); app.click('pgHelpBtn'); app.flush(100);
        assert.strictEqual(W.WTS_help.view().sec, want[s], 'step ' + s); app.openPRiSM(); app.flush(50);
      }
      W.PRiSM.setMode('transient'); W.PRiSM_gotoStep(2); app.flush(100); app.click('pgHelpBtn'); app.flush(100);
      assert.strictEqual(W.WTS_help.view().sec, 'step-2');
    },
  },
  {
    name: 'PF7 (P9) rates only in decline mode: no pressure or well-input checks, EUR with its unit; the check stays in build-up mode',
    wp: 'WPF62P',
    async run(app, assert) {
      const W = app.win, rows = ['time (d),oil rate (STB/d)'];
      for (let i = 0; i < 60; i++) rows.push([i * 30.4 + 1, (1200 / Math.pow(1 + 0.8 * 0.003 * i * 30.4, 1 / 0.8)).toFixed(1)].join(','));
      load(app, rows.join('\n')); W.PRiSM.setMode('transient');
      assert(/no pressure column/.test(rail(app)));
      W.PRiSM.setMode('decline');
      assert(!/no pressure column|Defaulted inputs|Missing inputs/.test(rail(app)), rail(app));
      W.PRiSM_analyse({}); await app.flushAsync(6000);
      const r = rail(app);
      assert(/EUR [\d,]+ STB/.test(r) && !/no pressure column|Defaulted inputs/.test(r), r);
    },
  },
  {
    name: 'PF8 (P11) typing the default value again confirms it (leaving the field or Enter); touching or emptying it does not',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win; load(app, record(true));
      const pv = () => W.PRiSM_getWell().provenance, el = (k) => app.document.getElementById('prism_well_' + k);
      assert.strictEqual(pv().rw, 'default');
      ev(app, el('rw'), 'focusout'); assert.strictEqual(pv().rw, 'default', 'only passed through');
      ev(app, el('rw'), 'input'); ev(app, el('rw'), 'focusout'); assert.strictEqual(pv().rw, 'user'); assert.strictEqual(W.PRiSM_getWell().rw, 0.354);
      ev(app, el('h'), 'input'); ev(app, el('h'), 'keydown', { key: 'a' }); assert.strictEqual(pv().h, 'default');
      ev(app, el('h'), 'keydown', { key: 'Enter' }); assert.strictEqual(pv().h, 'user');
      const mu = el('mu'); mu.value = ''; ev(app, mu, 'input'); ev(app, mu, 'focusout'); assert.strictEqual(pv().mu, 'default');
    },
  },
  {
    name: 'PF9 (P12) repeated time stamps are counted in the message and Δt is used; one stamp, singular',
    wp: 'WPF62P',
    run(app, assert) {
      load(app, record(true, 12));
      const a = app.win.PRiSM_getAnalysisData();
      assert.strictEqual(a.timeFn, 'dt'); assert(a.warnings.some((w) => /^12 repeated time stamps in this period: superposition time needs increasing times, so Δt is used/.test(w)), a.warnings.join('|'));
      load(app, record(true, 1)); assert(app.win.PRiSM_getAnalysisData().warnings.some((w) => /^1 repeated time stamp in/.test(w)));
      load(app, record(true)); const b = app.win.PRiSM_getAnalysisData(); assert.strictEqual(b.timeFn, 'superposition'); assert(!b.warnings.some((w) => /repeated/.test(w)));
    },
  },
  {
    name: 'PF10 (P13) Tools lists the panels that apply; the liquid unit list has STB/d once and a stored stb/d stays chosen',
    wp: 'WPF62P',
    run(app, assert) {
      load(app, record(true));
      const t = app.win.PRiSM_listTools().map((x) => x.title);
      assert(t.indexOf('Previous dataset not restored') < 0 && t.indexOf('Well & Test') >= 0, t.join('|'));
      const opts = () => Array.from(app.document.getElementById('prism_unit_rate').querySelectorAll('option')).map((o) => [o.getAttribute('value'), o.textContent, o.hasAttribute('selected')]);
      let o = opts(); assert.strictEqual(o.filter((x) => /stb\/d/i.test(x[1])).length, 1); assert.strictEqual(o[0][0], 'bbl/d'); assert.strictEqual(o.length, 6);
      const ls = app.win.localStorage, k = Object.keys(ls).filter((x) => /^wts_prism_mapping_/.test(x))[0] || (() => { for (let i = 0; i < ls.length; i++) if (/^wts_prism_mapping_/.test(ls.key(i))) return ls.key(i); return null; })();
      if (k) {
        const s = JSON.parse(ls.getItem(k)); s.units.rate = 'stb/d'; ls.setItem(k, JSON.stringify(s));
        load(app, record(true)); o = opts();
        assert.strictEqual(o.filter((x) => /stb\/d/i.test(x[1])).length, 1); assert(o.some((x) => x[0] === 'stb/d' && x[2]), JSON.stringify(o)); assert.strictEqual(app.win.PRiSM_dataset.q[1], 1450);
      }
    },
  },
  {
    name: 'PF11 (P10, P14) style rules: the fit-window labels stay in a row beside the decline panel styles; step ④ tabs are never narrower than a word',
    wp: 'WPF62P',
    run(app, assert) {
      load(app, record(true)); app.win.PRiSM_gotoStep(4, { tab: 6 }); app.flush(500);
      const css = Array.from(app.document.querySelectorAll('style')).map((s) => s.textContent).join('\n');
      assert(/\.prism-w7 \.prism-field\{[^}]*flex-direction:row/.test(css)); assert(/\.prism-subtabs \.tab-btn\{min-width:min-content/.test(css));
    },
  },
];
