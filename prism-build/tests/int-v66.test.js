// Release 6.6, the seams between the lanes (lead): what goes from page to page is checked over all pages in one run, and three hand-overs that carried a wrong or unknown value.
//   XV1  every row of "Take from" and "Send to" of every page: the box opens, each ticked row reaches its field with the value it showed, Undo brings every field of the page back
//   XV2  Pipe Service Life takes the pressure behind the gas valve for the flare line, not that of the separator (its gas was about six times too slow)
//   XV3  Well Dynamics leaves values out that nobody entered in PRiSM, and the menus say when PRiSM still holds its sample data
//   XV4  the pressure steps of the depletion forecast follow the reservoir pressure until somebody types others, also over a change of units and a reload
//   XV6  results of one well or project are never offered in another: after a change of well, New and Open the rows are grey until their page was opened here
//   XV5  a report made at once after a finished entry (PDF pressed with the field still open) holds the result of that entry, on every page and tab
'use strict';
const WP = 'V66INT';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const go = (app, r) => { app.hook.nav(r); app.flush(400); };
const box = (app) => app.findAll('.wts-take-ov').find((o) => !o.hidden && o.querySelector('.wts-take-r'));
const canon = (app) => { const o = {}; app.win.WTS_units.runCanonical(() => app.findAll('#pgBody input[id],#pgBody select[id]').forEach((e) => { if (!e.closest('.wts-take-ov')) o[e.id] = e.type === 'checkbox' ? String(e.checked) : e.value; })); return o; };
const same = (a, b) => a === b || Math.abs(parseFloat(a) - parseFloat(b)) < 1e-9 * Math.max(1, Math.abs(parseFloat(a)));
const bar = (app, word) => app.findAll('#pgBody .wts-bar button').find((b) => txt(b).indexOf(word) === 0);
const rowsOf = (app, b) => { app.click(b); app.flush(60); const p = b.nextElementSibling; return p ? Array.from(p.querySelectorAll('.wts-row')) : []; };
const off = (r) => r.disabled || r.getAttribute('aria-disabled') === 'true' || r.classList.contains('is-off');
// a test with five hours of steady rates, and the simulator with its own values
const fill = (app) => {
  const rows = [0, 1, 2, 3, 4, 5].map((t) => ({ t, choke_64: 28, whp_psig: 2100 - t * 10, wht_F: 140 + t, dsc_psig: 480 + t, sep_psig: 420 + t, sep_F: 95 + t, oil: { rate_stbd: 1800 + t }, gas: { rate_mscfd: 2600 + t }, water: { rate_bwpd: 150 + t } }));
  app.storage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows })); app.storage.setItem('wts_page_testlog', JSON.stringify({ f: { tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' } })); go(app, 'wts'); go(app, 'testlog');
};
const sweep = (sys) => ({
  name: 'XV1 every row of Take from and Send to of every page reaches its field with the value it showed, and Undo brings the page back (' + sys + ')', wp: WP, timeout: 180000,
  run(app, assert) {
    app.flush(5); const W = app.win, D = W.document, R = [...new Set(app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry)))].filter((r) => !/^(home|help|releasenotes|privacy|account|admin|modbus|wellos|historian|gaevents)$/.test(r));
    fill(app); R.forEach((r) => go(app, r)); W.WTS_units.setSystem(sys); app.flush(300); const errs = app.errors.length, bad = []; let boxes = 0, values = 0;
    R.forEach((r) => { go(app, r); ['Take from', 'Send to'].forEach((word) => {
      if (!bar(app, word)) return; const list = rowsOf(app, bar(app, word)).map((x) => [txt(x), off(x)]); app.click(bar(app, word)); app.flush(20);
      list.forEach((n, i) => {
        if (n[1]) return; go(app, r); const row = rowsOf(app, bar(app, word))[i], at = r + ', ' + word + ' ' + n[0]; if (!row || off(row)) return; app.click(row); app.flush(400); const o = box(app); if (!o) return; boxes++;
        const l = Array.from(o.querySelectorAll('.wts-take-r')).filter((x) => !x.classList.contains('is-off')), ok = o.querySelector('.wts-take-f .wts-b--main'); l.forEach((x) => { values++; const t = txt(x.children[3]); if (!t || /NaN|undefined|null|Infinity/.test(t)) bad.push(at + ': ' + txt(x)); });
        if (new Set(l.map((x) => txt(x.children[1]))).size !== l.length) bad.push(at + ': two rows of one name'); const before = canon(app); app.click(ok); app.flush(400); const mid = canon(app), n1 = Object.keys(mid).filter((k) => before[k] !== mid[k]).length; if (n1 < l.length) bad.push(at + ': ' + l.length + ' ticked, ' + n1 + ' fields changed');
        const u = app.findAll('.wts-msg button').find((x) => /Undo/.test(txt(x))); if (!u) { bad.push(at + ': no Undo'); return; } app.click(u); app.flush(400); const back = canon(app), left = Object.keys(before).filter((k) => !same(before[k], back[k])); if (left.length) bad.push(at + ': Undo leaves ' + left.map((k) => k + ' ' + before[k] + ' / ' + back[k]).join(', '));
      });
    }); });
    assert.deepStrictEqual(bad, []); assert.ok(boxes >= 28 && values >= 140, boxes + ' boxes, ' + values + ' values'); assert.strictEqual(app.errors.length, errs, app.errors.slice(errs).map((e) => String(e.message || e)).join('; ')); assert.ok(D);
  },
});

module.exports = [
  sweep('imperial'), sweep('metric'),
  {
    name: 'XV2 Pipe Service Life: the flare line gets the pressure behind the gas valve PCV-101 and the gas velocity of the simulator there; the other segments are as before', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'wts'); const L = W.WTS_lastCalc, F = L.flow.flareLine; assert.ok(F.Pin_psig > 5 && F.Pin_psig < 40 && L.segs[4].P0 === 150, 'the simulator: ' + F.Pin_psig + ' behind the valve, ' + L.segs[4].P0 + ' before it');
      go(app, 'pipelife'); app.click(rowsOf(app, bar(app, 'Take from')).find((x) => /^Well Test Simulator/.test(txt(x)))); app.flush(300);
      const r = Array.from(box(app).querySelectorAll('.wts-take-r')).map((x) => Array.from(x.children).slice(1).map(txt)), P = r.find((x) => x[0] === 'Separator → Flare Tip: flowing pressure'), H = r.find((x) => x[0] === 'Hose → SSV: flowing pressure'); assert.strictEqual(P[2], '14.6 psig'); assert.deepStrictEqual(H.slice(1), ['2,950 psig', '3,000 psig'], 'numbers in the form of the app');
      app.click(box(app).querySelector('.wts-take-f .wts-b--main')); app.flush(400); const S = W.WTS_pipelife_lastReport.segments; assert.rel(S[5].mixture_velocity_fps, F.velIn, 0.02, 'velocity at the head of the flare line'); assert.rel(S[4].mixture_velocity_fps, L.segs[3].vel, 0.12, 'heater to separator');
      // laws of 3.3.1: the simulator has no flare line of its own there, the segment is taken as it stands
      W.WTS_wtsLaws = 'v331'; go(app, 'wts'); assert.strictEqual(W.WTS_lastCalc.flow.flareLine, null); go(app, 'pipelife'); app.click(rowsOf(app, bar(app, 'Take from')).find((x) => /^Well Test Simulator/.test(txt(x)))); app.flush(300);
      assert.ok(Array.from(box(app).querySelectorAll('.wts-take-r')).some((x) => txt(x.children[1]) === 'Separator → Flare Tip: flowing pressure' && /^\d+ psig$/.test(txt(x.children[3])))); delete W.WTS_wtsLaws;
    },
  },
  {
    name: 'XV3 Well Dynamics: what nobody entered in PRiSM is greyed and not taken; an entered value is; the menus of three pages say when PRiSM holds its sample data', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; W.PRiSM_setWell({ h: 61 }, { source: 'user' }); go(app, 'welldyn'); const pick = () => rowsOf(app, bar(app, 'Take from')).find((x) => /^PRiSM/.test(txt(x))); let p = pick(); assert.ok(!off(p)); assert.ok(!/sample data/.test(txt(p))); app.click(p); app.flush(300);
      const L = Array.from(box(app).querySelectorAll('.wts-take-r')), of = (n) => L.find((x) => txt(x.children[1]).indexOf(n) === 0); assert.ok(!of('Net thickness h').classList.contains('is-off')); assert.strictEqual(txt(of('Net thickness h').children[3]), '61 ft');
      ['Porosity', 'Viscosity', 'Volume factor', 'Wellbore radius'].forEach((n) => { assert.ok(of(n).classList.contains('is-off'), n); assert.match(txt(of(n).children[3]), /only a typical value there/); });
      app.click(box(app).querySelector('.wts-take-f .wts-b--main')); app.flush(300); assert.strictEqual(Number(app.el('wd_h').value), 61); assert.strictEqual(app.el('wd_phi').value, '');
      go(app, 'prism'); app.flush(500); assert.ok(Object.values(W.PRiSM_getWell().provenance).includes('sample'), 'the demo of PRiSM'); go(app, 'welldyn'); p = pick(); assert.match(txt(p), /sample data/); app.click(p); app.flush(200); assert.strictEqual(txt(app.find('#wts_take_h')), 'From PRiSM, sample data'); app.click(box(app).querySelector('.wts-take-f .wts-b')); app.flush(50);
      go(app, 'buildup'); assert.match(txt(rowsOf(app, bar(app, 'Take from')).find((x) => /^PRiSM/.test(txt(x)))), /sample data/); go(app, 'wellperf'); assert.match(txt(rowsOf(app, app.$('wp_takeb')).find((x) => /^PRiSM/.test(txt(x)))), /sample data/);
    },
  },
  {
    name: 'XV4 Nodal Analysis: the steps of the depletion forecast follow the reservoir pressure until somebody types others; a list somebody typed is never touched', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, st = () => app.el('wpv_fc_steps').value, pr = (v) => { app.input('wp_pr', v); app.flush(600); }; go(app, 'wellperf'); pr('3000'); assert.strictEqual(st(), '3000 2700 2400 2100 1800 1500'); pr('2500'); assert.strictEqual(st(), '2500 2250 2000 1750 1500 1250');
      W.WTS_units.setSystem('metric'); app.flush(300); assert.strictEqual(st(), '17240 15510 13790 12070 10340 8618'); pr('20000'); assert.strictEqual(st(), '20000 18000 16000 14000 12000 10000'); W.WTS_units.setSystem('imperial'); app.flush(300); assert.strictEqual(st(), '2901 2611 2321 2031 1740 1450', 'round numbers again');
      const B = app.reload(); B.hook.nav('wellperf'); B.flush(800); assert.strictEqual(B.el('wpv_fc_steps').value, '2901 2611 2321 2031 1740 1450'); B.input('wp_pr', '3000'); B.flush(600); assert.strictEqual(B.el('wpv_fc_steps').value, '3000 2700 2400 2100 1800 1500', 'after a reload too');
      B.change('wpv_fc_steps', '2800 2400 2000'); B.flush(200); B.input('wp_pr', '3300'); B.flush(600); assert.strictEqual(B.el('wpv_fc_steps').value, '2800 2400 2000');
    },
  },
  {
    name: 'XV5 a report made at once after a finished entry holds the result of that entry, on every page and in every tab', wp: WP, timeout: 180000,
    run(app, assert) {
      app.flush(5); const W = app.win, bad = [], body = app.$('pgBody'), U = W.WTS_units; let n = 0;
      const R = [...new Set(app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry)))].filter((r) => !/^(home|help|releasenotes|privacy|account|admin|modbus|wellos|historian|prism|schematic|buildup|clientinfo|wells)$/.test(r));
      const vis = (e) => { for (let x = e; x && x !== body; x = x.parentElement) { if (x.hidden || x.classList.contains('wts-pane-off') || (x.style && x.style.display === 'none')) return false; } return true; };
      const said = () => { const o = {}, walk = (x, p) => { if (Array.isArray(x)) x.forEach((y) => walk(y, p)); else if (x && typeof x === 'object') { if (x.type === 'kv') o[p + ' | ' + x.label] = x.value; else if (x.type === 'table') o[p + ' | table'] = JSON.stringify(x.rows || x); else Object.keys(x).forEach((k) => walk(x[k], p + (x.title && k !== 'title' ? '/' + x.title : ''))); } }; walk(W.WTS_reportModel.page({}), ''); delete o['/Well Test Simulator/Rig-up | T-201 → T-301 transfer']; return o; };      // that line follows the running simulation
      const press = () => { const K = W.WTS_pageKit.get(); if (K && K.live) return; Array.from(body.querySelectorAll('button')).filter((b) => vis(b) && /^\W*(calculate|calc|size|check|compute|estimate|solve)\b/i.test(b.textContent)).slice(0, 4).forEach((b) => app.click(b)); };
      const enter = (id, v) => { const e = app.$(id); e.focus(); e.value = v; ['input', 'change'].forEach((t) => e.dispatchEvent(new W.CustomEvent(t, { bubbles: true, detail: { user: true } }))); };
      R.forEach((r) => {
        go(app, r); app.flush(2000); press(); app.flush(2000); const tabs = Array.from(body.querySelectorAll('[role=tab],.tab-btn')).filter((t) => t.id && vis(t)).map((t) => t.id);
        (tabs.length ? tabs.slice(0, 8) : [null]).forEach((t) => {
          if (t && app.$(t)) { app.click(app.$(t)); app.flush(900); } const e = Array.from(body.querySelectorAll('input[type=number][id]')).find((x) => vis(x) && !x.disabled && !x.readOnly && parseFloat(x.value)); if (!e) return; const id = e.id, was = U.displayValue(e);
          enter(id, String(+(parseFloat(was) * 1.1).toPrecision(4))); const at = said(); app.flush(2500); const later = said(), k = Object.keys(later).filter((x) => later[x] !== at[x]); n++; if (k.length) bad.push(r + ' ' + id + ': ' + k[0] + ' ' + String(at[k[0]]).slice(0, 60) + ' / ' + String(later[k[0]]).slice(0, 60)); if (app.$(id)) { enter(id, was); app.flush(1500); }
        });
      });
      assert.deepStrictEqual(bad, []); assert.ok(n >= 60, n + ' entries');
    },
  },
  {
    name: 'XV6 results of one well or project are never offered in another: after a change of well, New and Open the simulator and the other pages count as not worked out yet', wp: WP,
    async run(app, assert) {
      app.flush(5); const W = app.win, P = W.WTS_project, names = ['WTS_lastCalc', 'WTS_pipelife_lastReport', '_agaLast', '_chokeLast', '_prvBy', '_prvLast', '_tankOut', '_ppSize', '_flKeep', '_shKeep'];
      const fillAll = () => { ['wts', 'aga3', 'choke', 'prv', 'tank', 'pipesz', 'pipelife', 'lineheat', 'flowline', 'hydrate', 'dispersion', 'flare', 'home'].forEach((r) => { go(app, r); app.flush(1200); }); assert.ok(W.WTS_lastCalc && W.WTS_state.lineheat && W.WTS_state.flowline); };
      const sim = (r) => { go(app, r); const l = rowsOf(app, bar(app, 'Take from')), x = l.find((y) => /^Well Test Simulator/.test(txt(y))); app.click(bar(app, 'Take from')); app.flush(20); return x; };
      const clean = (at) => { assert.deepStrictEqual(names.filter((n) => W[n] != null), [], at); assert.deepStrictEqual(Object.keys(W.WTS_state).filter((k) => !/^(units|historian|ctx|modbus|station|pvt)$/.test(k) && W.WTS_state[k] != null && W.WTS_state[k].ok !== false), [], at); ['orifice', 'flowline', 'pipelife'].forEach((r) => { const x = sim(r); assert.ok(off(x), at + ', ' + r); assert.match(txt(x) + (x.title || ''), /Open the simulator once/, at); }); };
      const saved = JSON.parse(JSON.stringify(P.payload({}))); fillAll(); assert.ok(!off(sim('orifice'))); go(app, 'home');
      const id = W.WTS_wells.create('W2'); app.flush(200); W.WTS_wells.switchTo((id && id.id) || id); app.flush(1500); clean('change of well'); go(app, 'wts'); app.flush(1200); assert.ok(!off(sim('orifice')), 'the simulator of this well');
      fillAll(); P.new(); app.flush(1500); clean('New'); fillAll(); const o = P.loadFromObject(saved, {}); app.flush(1500); if (o && o.then) await o; app.flush(1500); clean('Open');
    },
  },
];
