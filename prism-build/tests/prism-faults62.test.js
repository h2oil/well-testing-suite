// PRiSM faults found by the page audit after 6.2 (P1-P14): header exports of the analysis, straight line and rail that
// follow the period and the rate table, Δp_skin / FE / J held back while an input is a default, help icon in the match box,
// DFIT step-down chart / demo preview / help section, rate-only checks, confirming a default by typing it, repeated stamps,
// Tools list and unit list, narrow labels. PF12-PF18: findings of the review (rates after a reload, fits out of date with their
// inputs, fits made on defaults, fits of another period, decline results in the copy, XML, DFIT CSV).
// Known answer: a line-source well made here with k 85 md, S 6, h 42 ft, q 1,450 STB/d for 36 h, then shut in for 72 h.
'use strict';

const { settle } = require('./_store-helpers');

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
const plain = (h) => String(h || '').replace(/<sub>([^<]*)<\/sub>/g, '_$1').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const text = (app, id) => { const e = app.document.getElementById(id); return e ? plain(e.innerHTML) : ''; };
const rail = (app) => { app.flush(800); return text(app, 'prism_rail'); };
const ev = (app, el, type, x) => el.dispatchEvent(Object.assign(new app.win.Event(type, { bubbles: true }), x || {}));
function rate(app, i, k, v) {
  const el = Array.from(app.document.querySelectorAll('input[data-mrate-i]')).filter((e) => e.getAttribute('data-mrate-i') === String(i) && e.getAttribute('data-mrate-k') === k)[0];
  app.input(el, v);
}
// a fit with the known answer, stored as a regression would
const fitted = (W, testType, x) => { W.PRiSM_state.model = 'homogeneous'; return W.PRiSM_setLastFit(Object.assign({ modelKey: 'homogeneous', kind: 'pressure', source: 'regression', converged: true, r2: 0.9999, params: { Cd: 300, S }, phys: { k: K, kh: K * H, S, C: 0.01, Cd: 300 } }, testType ? { testType, pRefSource: 'pwf0', pRef: PI - dp(TP) } : {}, x || {})); };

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
      const per = app.document.querySelector('#prism_strip select');      // 6.4: the strip names the period, the head of the rail the method
      assert(/^#1 drawdown/i.test(per.options[per.selectedIndex].textContent) && /Line \(MDH\)/.test(r) && !/Horner/i.test(r), r + ' · ' + per.innerHTML);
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
      const r = rail(app), k = /Line \(Horner\).*? k md ([\d.]+)/.exec(r);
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
      r = rail(app); assert(/Δp_skin psi \d/.test(r) && /FE 0\.\d/.test(r) && / J STB\/d\/psi \d/.test(r) && !/enter h/.test(r), r);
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
      const want = ['', 'dfit-data', 'dfit-closure', 'dfit-closure', 'dfit-aca', 'dfit-report'];
      const D = W.WTS_help.dock;                       // 6.3: the ? button opens the panel beside the page; it follows the step and the mode. 6.4: the topic of the step
      for (let s = 1; s <= 5; s++) {
        W.PRiSM_gotoStep(s); app.flush(100); if (s === 1) app.click('pgHelpBtn'); app.flush(100);
        assert.strictEqual(D.isOpen() && D.topic(), 'prism:' + want[s], 'step ' + s);
      }
      D.close(); W.PRiSM.setMode('transient'); W.PRiSM_gotoStep(2); app.flush(100); app.click('pgHelpBtn'); app.flush(100);
      assert.strictEqual(D.topic(), 'prism:periods');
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
      assert(/EUR STB [\d,]+/.test(r) && !/no pressure column|Defaulted inputs/.test(r), r);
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
    name: 'PF11 (P10, P14) style rules: the fit-window labels stay in a row beside the decline panel styles; the small tabs of a step never break a word',
    wp: 'WPF62P',
    run(app, assert) {
      load(app, record(true)); app.win.PRiSM_gotoStep(4, { tab: 6 }); app.flush(500);
      const css = Array.from(app.document.querySelectorAll('style')).map((s) => s.textContent).join('\n');
      assert(/\.prism-w7 \.prism-field\{[^}]*flex-direction:row/.test(css)); assert(/\.wts-tab\{[^}]*white-space:nowrap/.test(css.replace(/\s*([{};:])\s*/g, '$1')), 'the kit tab (6.4: the wide model tabs are gone)');
    },
  },
  // ── second round: findings of the review of this lane ──
  {
    name: 'PF12 (review 1) a typed rate table survives a page reload: the same Horner line, FE 0.57 and J 1.59, on the rail and in the report, also with a period picked',
    wp: 'WPF62P', opts: { idb: 'fake' },
    async run(app, assert) {
      await settle(app, 60);
      load(app, record(false));
      app.click('prism_mrate_add'); rate(app, 0, 'q', '1450'); app.click('prism_mrate_add'); rate(app, 1, 't', '36');
      app.win.PRiSM_setWell(WELL, { source: 'user' }); app.flush(800); await settle(app, 60);
      const was = app.win.PRiSM_state.semilog, dd = dp(TP);
      assert.strictEqual(was.method, 'horner'); near(assert, was.J, Q / dd, 0.02, 'J before'); near(assert, was.FE, (dd - 0.8686 * M * S) / dd, 0.04, 'FE before');
      const b = app.reload();
      try {
        await settle(b, 60);
        assert.strictEqual(b.win.PRiSM.multiRate.length, 2, 'the table is there before the page opens');
        b.openPRiSM(); await settle(b, 30);
        const sl = b.win.PRiSM_state.semilog;
        ['method', 'k', 'S', 'FE', 'J', 'pStar'].forEach((k) => assert.strictEqual(sl[k], was[k], k + ' after the reload'));
        assert(/Line \(Horner\)/.test(rail(b)) && /FE 0\.57/.test(rail(b)), rail(b));
        assert(/horner/i.test(b.win.PRiSM_reportData().semilog.method));
        b.win.PRiSM_state.activePeriod = 1; b.win.PRiSM_saveState(); await settle(b, 30);
        const c = b.reload();
        try { await settle(c, 60); c.openPRiSM(); await settle(c, 30); assert.strictEqual(c.win.PRiSM_state.semilog.method, 'horner'); assert.strictEqual(c.win.PRiSM_state.semilog.FE, was.FE); } finally { c.dispose(); }
      } finally { b.dispose(); }
    },
  },
  {
    name: 'PF13 (review 2) a rate or an input changed after the fit puts it out of date on the rail and in the report, holds back Δp_skin, FE and J, and changing it back clears the mark',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win, st = () => app.document.getElementById('prism_rail_headline').textContent;
      load(app, record(false));
      app.click('prism_mrate_add'); rate(app, 0, 'q', '1450'); app.click('prism_mrate_add'); rate(app, 1, 't', '36');
      W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300);
      fitted(W, 'buildup');
      const fe = W.PRiSM_reportResults().FE, dd = dp(TP);
      near(assert, fe, (dd - 0.8686 * M * S) / dd, 0.03, 'FE of the fit'); assert.strictEqual(W.PRiSM_getLastFit().stale, false); assert(/FE \d+%/.test((rail(app), st())), 'headline: ' + st() + ' FE ' + fe);
      const marked = (re, what) => {
        const r = rail(app), d = W.PRiSM_reportData(), o = W.PRiSM_reportResults();
        assert(re.test(r) && !/check the radial-flow window/.test(r), what + ': ' + r); assert(!/FE/.test(st()), what + ' headline ' + st());
        assert.strictEqual(d.stale, true, what); assert(re.test(d.check), d.check);
        ['dpS', 'FE', 'DR', 'J', 'J_ideal', 'rwa'].forEach((k) => assert(!isFinite(o[k]), what + ' ' + k + ' ' + o[k]));
        near(assert, o.k, K, 1e-9, 'k stays the value of the fit');
        assert(/not shown: re-run the fit/.test(W.PRiSM_reportText()) && re.test(W.PRiSM_reportText()) && !/Confidence in this interpretation is high/.test(W.PRiSM_reportText()), what);
        let doc = ''; W.__reportOverride = (t, h) => { doc = h; }; const pdf = W.PRiSM_exportReport(); doc = doc || (pdf && pdf.html) || ''; if (doc) assert(re.test(plain(doc)), what + ' PDF');
      };
      rate(app, 0, 'q', '2900'); app.flush(300);
      near(assert, W.PRiSM_state.semilog.k, 2 * K, 0.02, 'the line follows the rate');
      marked(/Rates changed since this fit: re-run the fit/, 'rate');
      rate(app, 0, 'q', '1450'); app.flush(300);
      assert.strictEqual(W.PRiSM_getLastFit().stale, false, 'back to the rate of the fit'); assert.strictEqual(W.PRiSM_reportResults().FE, fe); assert(/FE \d+%/.test((rail(app), st())), 'headline: ' + st() + ' FE ' + fe);
      ['h', 'B', 'mu', 'phi', 'ct', 'rw', 'fluid'].forEach((k) => {
        const n = { mu: 'μ', phi: 'φ' }[k] || k;
        W.PRiSM_setWell({ [k]: k === 'fluid' ? 'water' : WELL[k] * 1.2 }, { source: 'user' }); app.flush(50);
        const g = W.PRiSM_getLastFit(); assert(g.stale && g.staleWhy === 'inputs' && g.staleText.indexOf(n) >= 0, k + ': ' + g.staleText);
        W.PRiSM_setWell({ [k]: k === 'fluid' ? 'oil' : WELL[k] }, { source: 'user' }); app.flush(50); assert.strictEqual(W.PRiSM_getLastFit().stale, false, k + ' back: ' + W.PRiSM_getLastFit().staleText);
      });
      W.PRiSM_setWell({ h: 50 }, { source: 'user' }); app.flush(300); marked(/h changed since this fit/, 'h');
      W.PRiSM_setWell({ h: H, pi: 4400 }, { source: 'user' }); assert.strictEqual(W.PRiSM_getLastFit().stale, false, 'p_i is not used by a build-up from its own reference');
      // the same rates typed over a rate column are the same rates
      load(app, record(true)); W.PRiSM.multiRate = []; W.PRiSM_setWell(WELL, { source: 'user' }); fitted(W, 'buildup');
      W.PRiSM.multiRate = [{ t: 0, q: 1450 }, { t: 36, q: 0 }]; assert.strictEqual(W.PRiSM_getLastFit().stale, false, W.PRiSM_getLastFit().staleText);
      W.PRiSM.multiRate = [{ t: 0, q: 1500 }, { t: 36, q: 0 }]; assert.strictEqual(W.PRiSM_getLastFit().staleWhy, 'inputs');
    },
  },
  {
    name: 'PF14 (review 3) a fit made on defaults gives no FE when the inputs are entered later; a default confirmed as it stands does; fits stored by an earlier release',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win; load(app, record(true));
      const def = ['B', 'mu', 'ct', 'h', 'phi', 'rw'];
      fitted(W, 'buildup', { inputsDefaulted: def });
      assert(/based on default/.test(rail(app)));
      W.PRiSM_setWell(WELL, { source: 'user' }); let r = rail(app), d = W.PRiSM_reportData();
      assert(/made with the default B, μ, ct, h, φ, rw: re-run the fit with the entered inputs/.test(r) && !/FE \d+%/.test(r) && /based on default/.test(r), r);
      assert(d.stale && isNaN(d.skin.FE) && isNaN(d.skin.J) && isNaN(d.skin.dpS)); assert(/uses default h, B, μ/.test(d.results.filter((x) => x.key === 'k')[0].note)); assert(/uses default/.test(d.results.filter((x) => x.key === 'S')[0].note));
      // the same numbers confirmed: the fit holds and FE is there
      load(app, record(true)); W.PRiSM_pvt = null; W.localStorage.removeItem('wts_prism_pvt'); W.PRiSM_pvt = W.PRiSM_pvt_defaults(); W.PRiSM_pvt_compute();
      fitted(W, 'buildup', { inputsDefaulted: def });
      const w = W.PRiSM_getWell(); assert(w.defaulted.indexOf('h') >= 0, 'defaults again'); assert(isNaN(W.PRiSM_reportResults().FE));
      W.PRiSM_setWell({ B: w.B, mu: w.mu, ct: w.ct, h: w.h, phi: w.phi, rw: w.rw }, { source: 'user' });
      const g = W.PRiSM_getLastFit(); assert.strictEqual(g.stale, false, g.staleText); assert.strictEqual(g.inputsDefaulted.length, 0); assert(isFinite(W.PRiSM_reportResults().FE)); assert(!/based on default/.test(rail(app)));
      // a fit of an earlier release: without a list of defaults as before, with one refused in words
      const old = W.PRiSM_state.lastFit; delete old.inputs; delete old.inputsDefaulted; assert.strictEqual(W.PRiSM_getLastFit().stale, false); assert(isFinite(W.PRiSM_reportResults().FE));
      old.inputsDefaulted = ['h']; assert(/default h: re-run/.test(W.PRiSM_getLastFit().staleText)); assert(isNaN(W.PRiSM_reportResults().FE));
      // a saved fit put back after a change of h says so; one saved by an earlier release is not given the inputs of now
      fitted(W, 'buildup'); const id = W.PRiSM_saveFit('a').id; W.PRiSM_setWell({ h: 77 }, { source: 'user' }); W.PRiSM_adoptFit(id); assert(/^h changed/.test(W.PRiSM_getLastFit().staleText), W.PRiSM_getLastFit().staleText);
      W.PRiSM_state.fits.forEach((x) => { delete x.fit.inputs; }); W.PRiSM_adoptFit(id); assert.strictEqual(W.PRiSM_state.lastFit.inputs, null); assert.strictEqual(W.PRiSM_getLastFit().stale, false);
    },
  },
  {
    name: 'PF15 (review 5) a fit shown beside another flow period carries the same sentence on the rail, in the report, the PDF, the copied text and the workbook model; also for a second build-up',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win; load(app, record(true)); W.PRiSM_setWell(WELL, { source: 'user' }); fitted(W, 'buildup');
      const everywhere = (re) => {
        assert(re.test(rail(app)), 'rail ' + rail(app)); assert(re.test(W.PRiSM_reportData().check)); assert(re.test(W.PRiSM_reportText()));
        assert(W.PRiSM_reportModel({ plots: false }).sections.some((s) => s.title === 'Check' && re.test(s.items[0].text)));
        let doc = ''; W.__reportOverride = (t, h) => { doc = h; }; const p = W.PRiSM_exportReport(); doc = doc || (p && p.html) || ''; if (doc) assert(re.test(plain(doc)), 'PDF');
        W.PRiSM_gotoStep(5); app.flush(300); assert(re.test(text(app, 'prism_report_root')), 'step ⑤'); app.gotoTab(2); app.flush(100);
      };
      app.gotoTab(2); app.flush(200); assert.strictEqual(W.PRiSM_reportData().check, '');
      app.select('prism_plot_period', '0'); app.flush(300);
      everywhere(/The fit was made on the buildup, not on the period shown/);
      app.select('prism_plot_period', '1'); app.flush(300); assert.strictEqual(W.PRiSM_reportData().check, ''); assert(!/Check\n/.test(W.PRiSM_reportText()));
      // two build-ups at two rates: the fit of the last one beside the first; its FE is not worked out with the other rate
      const T = [], q = (t) => (t <= 12 ? 1000 : t <= 24 ? 0 : t <= 48 ? 1450 : 0), o = ['Time (h),Pressure (psia),Oil rate (STB/d)', '0,4350,1000'];
      [0, 12, 24, 48].forEach((a, i) => { const e = [12, 24, 48, 96][i]; for (let x = 0.01; a + x < e; x *= 1.2) T.push(a + x); T.push(e); });
      T.forEach((t) => { const f = (a, dq) => (t > a ? dq / Q * dp(t - a) : 0); o.push([t.toPrecision(12), (PI - f(0, 1000) + f(12, 1000) - f(24, 1450) + f(48, 1450)).toFixed(4), q(t)].join(',')); });
      W.PRiSM_state.activePeriod = null; load(app, o.join('\n')); W.PRiSM_setWell(WELL, { source: 'user' }); fitted(W, 'buildup');
      assert(!/The fit was made/.test(rail(app)));
      app.gotoTab(2); app.flush(200); app.select('prism_plot_period', '1'); app.flush(300);
      everywhere(/The fit was made on period 4 \(buildup\), not on the period shown/);
      assert(!/FE \d+%/.test(app.document.getElementById('prism_rail_headline').textContent));
    },
  },
  {
    name: 'PF16 (review 4, 7, 8) decline: the copied text and the report model carry EUR and the decline results; the pressure message is back in build-up mode after the fit; DFIT CSV without a result says so',
    wp: 'WPF62P',
    async run(app, assert) {
      const W = app.win, rows = ['time (d),oil rate (STB/d)'];
      for (let i = 0; i < 60; i++) rows.push([i * 30.4 + 1, (1200 / Math.pow(1 + 0.8 * 0.003 * i * 30.4, 1 / 0.8)).toFixed(1)].join(','));
      load(app, rows.join('\n')); W.PRiSM.setMode('decline'); W.PRiSM_analyse({}); await app.flushAsync(6000);
      const t = W.PRiSM_reportText(), d = W.PRiSM_reportData().decline;
      // closed form: q_ab = 1 % of q_i, N_p(q) = q_i^b/((1−b)·D_i)·(q_i^(1−b) − q_ab^(1−b))
      const eur = Math.pow(d.qi, d.b) / ((1 - d.b) * d.Di) * (Math.pow(d.qi, 1 - d.b) - Math.pow(d.q_ab, 1 - d.b));
      near(assert, d.EUR, eur, 1e-3, 'EUR');
      assert(t.indexOf('EUR: ' + String(Math.round(d.EUR)).replace(/\B(?=(\d{3})+$)/g, ',') + ' STB') > 0 && /EUR: 1,204,408 STB/.test(t), t.slice(0, 900));
      assert(/Remaining: [\d,]+ STB/.test(t) && /Produced to date: 683,624 STB/.test(t) && /Abandonment rate: 12\.0 STB\/d/.test(t));
      assert(/Initial rate qi\t[^\t]+\tSTB\/d/.test(t), 'the unit of qi');
      assert(W.PRiSM_reportModel({ plots: false }).sections.some((s) => s.title === 'Decline results' && s.items.some((i) => i.label === 'EUR')), 'JSON and workbook');
      ['transient', 'combined'].forEach((m) => { W.PRiSM.setMode(m); assert(/no pressure column/.test(rail(app)), m + ': ' + rail(app)); });
      W.PRiSM.setMode('dfit'); app.flush(200); app.document.getElementById('prism_status').textContent = '';
      assert.strictEqual(W.WTS_pageExport.prism.csv(), false); assert(/Nothing to export yet/.test(app.document.getElementById('prism_status').textContent));
    },
  },
  {
    name: 'PF17 (review 6, 9) XML: no Δp_skin, FE, DR, J, r_w′ from default inputs, the missing ones named; an indicative line says once that they are not shown',
    wp: 'WPF62P',
    run(app, assert) {
      const W = app.win, xml = () => /<Semilog[\s\S]*?<\/Semilog>/.exec(W.PRiSM_exportXML().xmlString)[0], names = ['dpS', 'FE', 'DR', 'J', 'J_ideal', 'rwEff', 'CDe2S'];
      load(app, record(true)); let x = xml();
      names.forEach((n) => assert(x.indexOf('name="' + n + '"') < 0, n)); assert(/name="needs">h, B, μ, φ, ct, rw</.test(x), x); assert(/name="k">/.test(x) && /name="S">/.test(x));
      W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300); x = xml();
      names.forEach((n) => assert(x.indexOf('name="' + n + '">' + W.PRiSM_state.semilog[n] + '<') > 0, n)); assert(!/needs/.test(x));
      load(app, record(false)); W.PRiSM_pvt = W.PRiSM_pvt_defaults(); W.PRiSM_pvt_compute(); W.PRiSM_semilogAnalysis(null, null, {}); assert(/Δp_skin, FE, J — enter/.test(rail(app)), rail(app));
      W.PRiSM_state.semilog.indicative = true; W.PRiSM_renderRail(); const r = text(app, 'prism_rail');
      assert(/Indicative: see the checks/.test(r) && !/Δp_skin, FE, J — enter/.test(r), r);
    },
  },
  {
    name: 'PF18 (review 1, 2) a project with a typed rate table and a fit opens with the fit up to date and its FE in the headline',
    wp: 'WPF62P',
    run(app, assert, ctx) {
      const W = app.win; load(app, record(false));
      app.click('prism_mrate_add'); rate(app, 0, 'q', '1450'); app.click('prism_mrate_add'); rate(app, 1, 't', '36');
      W.PRiSM_setWell(WELL, { source: 'user' }); app.flush(300); fitted(W, 'buildup');
      const head = W.PRiSM_state.interp.headline, fe = W.PRiSM_reportResults().FE; assert(/FE \d+%/.test(head), head);
      const p = JSON.stringify(W.WTS_project._buildPayload()), b = ctx.loadApp();
      try {
        b.win.WTS_project.loadFromObject(b.toWin(JSON.parse(p))); b.flush(300);
        assert.strictEqual(b.win.PRiSM_state.interp.headline, head); assert.strictEqual(b.win.PRiSM_getLastFit().stale, false, b.win.PRiSM_getLastFit().staleText); assert.strictEqual(b.win.PRiSM_reportResults().FE, fe);
      } finally { b.dispose(); }
    },
  },
];
