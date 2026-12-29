// Release 6.6, repair R5: what seven people found with the finished app on the utility pages, the tank, the analog signal, Mini WellOS and Modbus Configuration.
// Names begin with the id of the finding. Right numbers are worked out here on their own way.
'use strict';
const F = require('./_ui63-frame'), WP = 'V66R';
const go = (app, r) => { app.hook.nav(r); app.flush(1200); };
const enter = (app, id, v) => { const e = typeof id === 'string' ? app.$(id) : id; if (e.tagName === 'SELECT') { e.value = String(v); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); } else { F.type(app, e, String(v)); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); } app.flush(60); };
const all = (app, o) => Object.keys(o).forEach((k) => enter(app, k, o[k]));
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const row = (app, res, label) => { const y = Array.from(app.$(res).querySelectorAll('.rrow')).filter((r) => !r.classList.contains('wts-pane-off')).find((r) => text(r.querySelector('.rl')).indexOf(label) === 0); return y ? text(y.querySelector('.rv')) : null; };
const say = (app) => Array.from(app.findAll('.pgk-say')).map(text).join(' ');
const notes = (app) => { const m = app.win.WTS_reportModel.page({}), l = []; Array.from(m.results).concat(Array.from(m.inputs)).forEach((s) => s.items.forEach((i) => { if (i.type === 'note') l.push(i.text); })); return l.join(' | '); };
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(60); };
const cable = (app) => text(app.find('#cs_res .rbox-title')).replace(/ ?All \d+ sizes/, '');
const read = (app, id, t) => { const e = app.$(id), c = e.getAttribute('data-wts-unit-cat') || e.getAttribute('data-wts-entry').split('|')[0]; return app.win.WTS_units.parseEntry(c, t); };

module.exports = [
  {
    name: 'u1 Cable Sizing: cables that touch carry 0.80 / 0.70 of their current; the line names how many do it and the current to type, and that entry fits', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'cablesz'); const amb = 40; metric(app, true); all(app, { cs_v: 415, cs_pf: 0.85, cs_l: 70, cs_lay: '0.75', cs_amb: amb, cs_i: 500 });
      // 300 mm²: 400 A × 0.75 (enclosed) × 0.87 (40 °C) = 261 A; two touching 208.8 A < 250, three 182.7 A > 166.7
      assert.match(say(app), /^✗ No cable of the list fits\. The largest, 300 mm², carries 261 A here and loses [\d.]+ %\. Lay three cables side by side: set Cables together to 3 and type 167 A, the current of each\./); assert.match(notes(app), /set Cables together to 3 and type 167 A/);
      enter(app, 'cs_grp', '3'); enter(app, 'cs_i', 167); assert.strictEqual(cable(app), 'Recommended: 300 mm²'); assert.match(text(app.$('cs_res')), /300183/); assert.match(notes(app), /3 cables that touch heat each other: each carries 0\.7 of its current/);
      enter(app, 'cs_grp', '2'); enter(app, 'cs_i', 250); assert.strictEqual(cable(app), 'Recommended: None fit', 'half the current in one duct does not fit'); enter(app, 'cs_i', 208); assert.strictEqual(cable(app), 'Recommended: 300 mm²'); enter(app, 'cs_i', 209); assert.strictEqual(cable(app), 'Recommended: None fit'); assert.match(say(app), /Lay the cables apart from each other/);
      enter(app, 'cs_grp', '1'); enter(app, 'cs_i', 600); assert.match(say(app), /Two or three cables that touch do not carry it either/, '200 A each is above 182.7 A'); assert.ok(!/set Cables together/.test(say(app)));
      enter(app, 'cs_i', 50); assert.strictEqual(cable(app), 'Recommended: 25 mm²', 'one cable: as before'); assert.ok(!/touch/.test(text(app.$('cs_res')))); assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'u8 Cable Sizing says what the table is made for and what to take for a buried cable', wp: WP,
    run(app, assert) { app.flush(5); go(app, 'cablesz'); assert.match(text(app.$('cs_lay').closest('.fg-item')), /Table: copper, PVC\. Buried: take Enclosed, the temperature of the ground, and one size more\./); },
  },
  {
    name: 'u2 Pump Sizing: the line about boiling oil stays until the vapour pressure is near the suction pressure, also for an open tank; without ⚠ for a value of the user and a heavier oil', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'pumpsz'); metric(app, true); const boil = () => { const t = text(app.$('pgBody')); return (/Oil straight from a separator or a fresh tank boils at the pressure there, ([\d.]+) kPa\(a\)\. The NPSH available is then ([\d.]+) m/.exec(t) || []).slice(1); }, warn = () => /⚠ Oil straight/.test(say(app));
      all(app, { ps_q: 300, ps_api: 50, ps_mu: 0.6, ps_ps: 170, ps_hs: 1.2, ps_ls: 15, ps_vp: 136 });
      // by hand: 300 m³/d in 3" pipe (77.9 mm) = 0.7285 m/s, Re 73,700, f 0.0216: friction 15 m × f/D × v²/2g × 1.3 = 0.146 m; at boiling only level less friction is left
      assert.deepStrictEqual(boil(), ['271.4', '1.05']); assert.ok(warn()); assert.ok(!/start value/.test(say(app))); enter(app, 'ps_vp', 200); assert.ok(warn()); enter(app, 'ps_vp', 265); assert.deepStrictEqual(boil(), [], 'near the suction pressure'); assert.match(say(app), /⚠ NPSH available is below 3 m/);
      all(app, { ps_ps: 0, ps_hs: 2, ps_vp: 13.79 }); assert.strictEqual(boil()[0], '101.4'); assert.strictEqual(boil()[1], '1.85'); assert.ok(warn()); assert.match(say(app), /13\.8 kPa\(a\) is only the start value/); assert.match(notes(app), /fresh tank boils/);
      all(app, { ps_api: 35, ps_vp: 40 }); assert.ok(boil().length && !warn(), 'a plain line'); assert.match(notes(app), /fresh tank boils/, 'also in the report'); metric(app, false); assert.match(text(app.$('ps_res')), /14\.7 psia\. The NPSH available is then/); enter(app, 'ps_liq', 'water'); assert.ok(!/fresh tank/.test(text(app.$('pgBody'))));
    },
  },
  {
    name: 'u3 Pump Sizing: very little flow at a very high head is a plunger pump; ordinary duties stay centrifugal', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'pumpsz'); all(app, { ps_q: 100, ps_ps: 0, ps_pd: 5000 }); assert.strictEqual(row(app, 'ps_res', 'Pump Type'), 'Positive Displacement (plunger)'); assert.strictEqual(row(app, 'ps_res', 'Est. Stages'), '—'); assert.match(notes(app), /Less than 5 m³\/h at more than 1,000 m of head is work for a plunger pump/);
      metric(app, true); all(app, { ps_q: 16, ps_pd: 34000 }); assert.strictEqual(row(app, 'ps_res', 'Pump Type'), 'Positive Displacement (plunger)'); metric(app, false);
      [[5000, 300], [100, 300], [20000, 1000], [5000, 2000], [800, 5000]].forEach(([q, p]) => { all(app, { ps_q: q, ps_pd: p }); assert.strictEqual(row(app, 'ps_res', 'Pump Type'), 'Centrifugal', q + ' BPD to ' + p); assert.ok(+row(app, 'ps_res', 'Est. Stages') > 0); });
    },
  },
  {
    name: 'u4 Generator: the hardest case is the three starts that add most over their running load, and the set can give it', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'gensz'); const W = app.win, SF = { dol: 5, sd: 2.2, ss: 2.5, vfd: 1.2 }, SIZES = [10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 125, 150, 160, 200, 250, 300, 350, 400, 500, 600, 750, 800, 1000, 1250, 1500, 2000];
      const set = (l, nm, pf) => { W._genMotors = app.toWin(l.map(([kw, method, qty]) => ({ kw, method, qty }))); W.renderGenMotors(); W.genMotorsChanged(); app.flush(60); all(app, { gs_nm: nm, gs_pf: pf }); };
      // every choice of three motors, the largest one: no sorting rule at all
      const worst = (l, nm, pf) => { const u = []; l.forEach(([kw, m, q]) => { for (let i = 0; i < q; i++) u.push([kw, SF[m]]); }); const s = Math.min(pf, 0.8), run = u.reduce((a, x) => a + x[0], nm) / pf; let best = run; for (let a = 0; a < u.length; a++) for (let b = a; b < u.length; b++) for (let c = b; c < u.length; c++) best = Math.max(best, [...new Set([a, b, c])].reduce((t, i) => t + u[i][0] * u[i][1] / s - u[i][0] / pf, run)); return best * 1.1; };
      [[[[140, 'vfd', 1], [30, 'dol', 3]], 20, 0.8, 838.8, 750], [[[75, 'vfd', 1], [30, 'dol', 2], [22, 'sd', 2], [15, 'dol', 1]], 40, 0.85], [[[30, 'dol', 1], [15, 'sd', 2]], 50, 0.8, 365.8, 350], [[[200, 'vfd', 2], [45, 'ss', 3], [11, 'dol', 4]], 10, 0.95]].forEach(([l, nm, pf, kva, std]) => {
        set(l, nm, pf); const w = worst(l, nm, pf), g = parseFloat(row(app, 'gs_res', 'Worst-Case').replace(/,/g, '')); assert.ok(Math.abs(g - w) < 0.06, g + ' against ' + w); if (kva) assert.ok(Math.abs(w - kva) < 0.06);
        const s = parseFloat(row(app, 'gs_res', 'Standard Size')); assert.ok(SIZES.includes(s) && s * 1.6 >= w * 1.32 - 0.1, 'a set of ' + s + ' kVA gives 1.6 times its size at the start'); if (std) assert.strictEqual(s, std);
      });
    },
  },
  {
    name: 'u11 Generator: a motor rating in hp is taken in its row', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'gensz'); const e = app.find('#gs_motors input'); assert.strictEqual(e.getAttribute('data-wts-entry'), 'powerKw|kW|kW'); assert.ok(Math.abs(app.win.WTS_units.parseEntry('powerKw', '75 hp').value - 75 * 0.7457) < 0.01);
    },
  },
  {
    name: 'u5 Voltage Drop: the status names the voltage drop, warns when the cable is overloaded, and says in sight that the current is not checked', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'vdrop'); all(app, { vd_i: 60, vd_l: '65.6', vd_mm: '4' }); assert.strictEqual(row(app, 'vd_res', 'Status'), '⚠ Cable overloaded. Voltage drop: OK'); const v = Array.from(app.$('vd_res').querySelectorAll('.rrow')).find((r) => /^Status/.test(text(r))).querySelector('.rv'); assert.match(v.style.color, /yellow/);
      const m = app.win.WTS_reportModel.page({}).results[0].items.find((x) => x.label === 'Status'); assert.match(m.value, /^⚠ Cable overloaded/); assert.notStrictEqual(m.sem, 'green');
      all(app, { vd_i: 132, vd_l: 230, vd_mm: '70' }); assert.strictEqual(row(app, 'vd_res', 'Status'), 'Voltage drop: OK'); const n = app.find('#vd_res .pk-say'); assert.match(text(n), /Current not checked here: Cable Sizing says whether the cable carries 132 A\./); assert.ok(!n.closest('.wts-fold'), 'not in a fold'); assert.match(notes(app), /Current not checked here/); enter(app, 'vd_l', 4000); assert.match(row(app, 'vd_res', 'Status'), /^Voltage drop: NOT OK$/); assert.match(say(app), /✗ The drop of/);
    },
  },
  {
    name: 'u6 Electrical & Pumps: the hint about the plate stands under the field', wp: WP,
    run(app, assert) { app.flush(5); go(app, 'elec'); assert.match(text(app.$('el_kw').closest('.fg-item')), /kW from the supply: plate kW ÷ efficiency, about 0\.9\./); assert.ok(!app.$('el_kw').closest('.wts-fold')); },
  },
  {
    name: 'u7 u12 Vessel: 138 MPa passes; the wall you have is judged with the formula turned round; blank it changes nothing', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'vessel'); const c = () => text(app.find('[data-fl=shell]')); enter(app, 'vs_s', 20015.2); assert.ok(!/More than SA-516/.test(c())); enter(app, 'vs_s', 20101); assert.match(c(), /⚠ More than SA-516/); enter(app, 'vs_s', 17500);
      assert.strictEqual(row(app, 'vs_res', 'Validity'), '✓ Formula valid (P ≤ 0.385·S·E, t ≤ R/2)'); assert.strictEqual(row(app, 'vs_res', 'Pressure the wall you have'), null); assert.strictEqual(text(app.find('[data-fl=head] .pk-not')), 'typical values, not in the report', 'the empty new field is no entry');
      // shell R 24 + 0.125 in, S 17,500, E 1: the least wall 1440·24.125/(17500 − 864) = 2.0882 in; the pressure is found by trying, not by the formula turned round
      const holds = (need, t) => { let a = 0, b = 6700; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (need(m) < t) a = m; else b = m; } return a; }, shell = (P) => P * 24.125 / (17500 - 0.6 * P), head = (P) => P * 42.25 / (35000 - 0.2 * P), n = (s) => parseFloat(String(s).replace(/,/g, ''));
      [[2.3, /✓ The wall you have holds the design pressure/], [2.1, /⚠ The wall you have holds the pressure today, but only 0\.0117 in is left to corrode, less than the allowance of 0\.125 in/], [1.5, /✗ The wall you have is too thin: 1\.5 in, the pressure needs 2\.0883 in/]].forEach(([t, w]) => { enter(app, 'vs_tm', t); assert.match(c(), w); assert.match(notes(app), w); assert.ok(Math.abs(n(row(app, 'vs_res', 'Pressure the wall you have')) - holds(shell, t)) <= 1, 'at ' + t); });
      enter(app, 'vh_tm', 1.5); assert.ok(Math.abs(n(row(app, 'vh_res', 'Pressure the wall you have')) - holds(head, 1.5)) <= 1); assert.match(text(app.find('[data-fl=head]')), /✗ The wall you have is too thin/); enter(app, 'vs_p', 9000); assert.match(c(), /✗ The wall you have is not judged/); assert.ok(!/✓ The wall/.test(c()));
      metric(app, true); enter(app, 'vs_p', 9928.5); enter(app, 'vs_tm', '38.1'); assert.match(c(), /too thin: 38\.1 mm, the pressure needs 53\.0\d mm/);
    },
  },
  {
    name: 'u9 the four electrical pages hand their values on; nothing is offered without a result', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, send = (r, to) => { const b = app.find('#pgk_' + r + ' [id$="_send"]') || app.$('pgk_' + r + '_send'); assert.ok(b, r + ' has Send to'); app.click(b); app.flush(30); const i = Array.from(app.findAll('[role=menuitem]')).find((x) => text(x).indexOf(to) === 0); assert.ok(i, r + ' to ' + to); app.click(i); app.flush(500); };
      const take = () => { const d = Array.from(app.findAll('.wts-take-ov')).filter((x) => !x.hidden).pop(), t = text(d); app.click(Array.from(d.querySelectorAll('button')).find((b) => /^Take/.test(text(b)))); app.flush(400); return t; };
      go(app, 'elec'); all(app, { el_v: 415, el_kw: 75, el_pf: 0.85 }); send('elec', 'Cable Sizing'); take(); assert.ok(Math.abs(app.$('cs_i').value - 75000 / (Math.sqrt(3) * 415 * 0.85)) < 0.01); assert.strictEqual(app.$('cs_v').value, '415');
      enter(app, 'cs_lay', '0.75'); const mm = /(\d+) mm²/.exec(cable(app))[1]; send('cablesz', 'Voltage Drop'); take(); assert.strictEqual(app.$('vd_mm').value, mm); assert.strictEqual(app.$('vd_ins').value, 'pvc'); assert.ok(Math.abs(app.$('vd_i').value - 122.75) < 0.01);
      go(app, 'gensz'); W._genMotors = app.toWin([{ kw: 30, method: 'dol', qty: 1 }, { kw: 15, method: 'sd', qty: 2 }]); go(app, 'gensz'); send('gensz', 'Cable Sizing'); take(); assert.ok(Math.abs(app.$('cs_i').value - 350000 / (Math.sqrt(3) * 480)) < 0.01, '350 kVA at 480 V'); assert.deepStrictEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'u10 h11 Sm³/min and m³/min are read in the air flow, a clock time in a field of hours', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'aircomp'); ['4 m3/min', '4 Sm³/min', '4 m³/min'].forEach((t) => assert.ok(Math.abs(read(app, 'ac_q', t).value - 4 / 0.0283168466) < 1e-6, t));
      go(app, 'tank'); [['06:30', 6.5], ['8:05', 8 + 5 / 60], ['25:15', 25.25], ['06:30:36', 6.51]].forEach(([t, v]) => assert.ok(Math.abs(read(app, 'tk_t1', t).value - v) < 1e-9, t)); assert.ok(read(app, 'tk_t1', '6:').partial); assert.ok(read(app, 'tk_t1', '6:7').partial); assert.ok(read(app, 'tk_t1', '6:75').error); assert.ok(read(app, 'tr_h', '6:30').error, 'a length has no clock');
      assert.strictEqual(read(app, 'tk_t1', '90 min').value, 1.5);
    },
  },
  {
    name: 'u14 a field that does not count says why under it, and not only on hover; the words go with the reason', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'pumpsz'); const w = (id) => text(app.$(id).closest('.fg-item').querySelector('.pgk-dimwhy')); assert.match(w('ps_t'), /^Checks the vapour pressure of water only/); assert.strictEqual(w('ps_api'), ''); enter(app, 'ps_liq', 'water'); assert.strictEqual(w('ps_t'), ''); assert.match(w('ps_api'), /^Counts for crude oil only/); go(app, 'arc'); assert.match(w('av_api'), /^For the report only/); assert.ok(!/For the report only/.test(JSON.stringify(app.win.WTS_reportModel.page({}))));
    },
  },
  {
    name: 'u15 h12 Tank: the buttons at the volume say what they do and do it', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'tank'); const b = () => Array.from(app.$('tr_res').querySelectorAll('.pgk-give button')); assert.deepStrictEqual(b().map(text), ['Rate: start', 'Rate: end', 'Weight']); app.click(b()[0]); app.flush(50); enter(app, 'tr_fl', 30); app.click(b()[1]); app.flush(50); assert.ok(Math.abs(parseFloat(row(app, 'tk_res', 'Volume Change')) - 6 * 120 * 60 / 9702) < 0.002); app.click(b()[2]); app.flush(50); assert.ok(Math.abs(app.$('tw_gal').value - 30 * 120 * 60 / 231) < 0.01);
    },
  },
  {
    name: 'u16 Gas PVT: the second Bg names no barrels in Metric', wp: WP,
    run(app, assert) { app.flush(5); go(app, 'gaspvt'); assert.ok(row(app, 'gp_res', 'Bg (reservoir barrels)')); metric(app, true); app.flush(300); assert.ok(!/barrels/.test(text(app.$('gp_res')))); assert.match(row(app, 'gp_res', 'Bg (per thousand Sm³)'), /rm³\/10³ Sm³/); },
  },
  {
    name: 'h10 Analog Signal: the line on top is the answer that is asked for', wp: WP,
    run(app, assert) { app.flush(5); go(app, 'analogsig'); const n = () => text(app.find('.pgk-now')); assert.match(n(), /^Process Value ?50/); all(app, { as_type: 'PV', as_hi: 25000, as_val: 18000 }); assert.match(n(), /^Current ?15\.52 mA/); enter(app, 'as_type', 'V'); assert.match(n(), /^Process Value/); assert.ok(app.$('as_type').closest('.pgk-box'), 'the page has its form'); },
  },
  {
    name: 'h5 the help of Tank Calculator shows the unit of the fields', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'tank'); metric(app, true); const g = app.win.WTS_help.load().guides.tank, t = g.topics[0]; ['tr_h', 'tr_l', 'tr_w', 'tr_fl', 'tv_d', 'tv_h', 'tv_fl', 'tc_d', 'tc_fl'].forEach((id) => assert.strictEqual(t.inputs.find((i) => i.id === id).cat, app.$(id).getAttribute('data-wts-unit-cat'), id)); assert.ok(!/lengthSmall/.test(JSON.stringify(g)));
      app.win.WTS_help.dock.open('tank'); app.flush(60); const d = text(app.$('help_dock')); assert.match(d, /\b61(\.0)? cm deep, and 76\.2 cm deep/); assert.ok(!/\d mm deep/.test(d));
    },
  },
  {
    name: 'h3 Mini WellOS opens on the readings when live values run on Modbus Configuration, whatever way it is opened; else it stays as it was; the dot of the model is not that of a live source', wp: WP,
    run(app, assert) {
      app.flush(5); const M = app.win.WTS_modbus, src = () => M.wellos.controller().ui().source; go(app, 'wellos'); assert.strictEqual(src(), 'form'); assert.match(app.find('#wos_srcb .wos-dot').className, /\bsim\b/);
      go(app, 'modbus'); app.click(app.find('#mbc_first [data-act=demo]')); app.flush(300); go(app, 'wellos'); assert.strictEqual(src(), 'form', 'no live values ran'); go(app, 'modbus'); app.click('mbc_go'); app.flush(2500); go(app, 'wellos'); assert.strictEqual(src(), 'modbus'); app.flush(2500); assert.match(text(app.$('wos_srct')), /^Modbus/); assert.match(text(app.$('wos_srcflag')), /MODBUS DATA/);
      go(app, 'home'); app.flush(3000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'h15 Modbus: the message names the button as it stands there; Mini WellOS stays in the row while live values run; a word finds the tag, the report holds them all', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'modbus'); app.click(app.find('#mbc_first [data-act=demo]')); app.flush(300); assert.ok(text(app.$('mbc_imsg')).indexOf('Press ' + text(app.$('mbc_go')) + ' to read them') > 0, text(app.$('mbc_imsg')));
      assert.ok(app.$('mbc_wellos').hasAttribute('data-more')); app.click('mbc_go'); app.flush(1500); assert.ok(!app.$('mbc_wellos').hasAttribute('data-more')); assert.ok(app.$('mbc_add').parentNode.hasAttribute('data-more')); app.click('mbc_go'); app.flush(300); assert.ok(app.$('mbc_wellos').hasAttribute('data-more')); assert.ok(!app.$('mbc_add').parentNode.hasAttribute('data-more'));
      const s = app.find('[data-role=tagfind]'), rows = () => Array.from(app.findAll('#mbc_tags tr[data-row=tag]')), seen = () => rows().filter((r) => !r.classList.contains('mb-gone')), tbl = () => app.win.WTS_reportModel.page({}).inputs.find((x) => /Tags/.test(x.title)).items.find((i) => i.type === 'table').rows.length; assert.strictEqual(seen().length, 37);
      s.value = 'sep_p'; s.dispatchEvent(new app.win.Event('input', { bubbles: true })); app.flush(30); const n = seen().map((r) => r.querySelector('[data-f=name]').value); assert.ok(n.includes('SEP_P') && n.length < 8, n.join()); assert.strictEqual(text(app.find('.mb-find span')), n.length + ' of 37 tags'); assert.strictEqual(tbl(), 37);
      const hi = seen().find((r) => r.querySelector('[data-f=name]').value === 'SEP_P').querySelector('[data-f="alarm.hi"]'); enter(app, hi, 170); assert.strictEqual(app.win.WTS_modbus.getConfig().tags.find((t) => t.name === 'SEP_P').alarm.hi, 170); assert.strictEqual(seen().length, n.length, 'the word stays after an entry');
      app.click(app.find('[data-act=tag-add]')); app.flush(60); assert.strictEqual(s.value, ''); assert.strictEqual(seen().length, 38);
    },
  },
  {
    name: 'T1 Mini WellOS: with several wells the log file carries the name of its well; the worked example of the help holds then too', wp: WP,
    run(app, assert) {
      app.flush(5); const K = require('./_help63-keys.js').wellos, on = () => { const p = text(app.$('pgBody')); return (x) => assert.ok(typeof x === 'string' ? p.indexOf(x) >= 0 : x.test(text(app.$('pgBody'))), String(x)); };
      K.flows.logging(app, on()); assert.match(app.downloads[app.downloads.length - 1].filename, /^wellos-log-\d{4}-/); app.win.WTS_wells.create('Example 2'); app.flush(300); K.flows.logging(app, on()); assert.match(app.downloads[app.downloads.length - 1].filename, /^wellos-log-[A-Za-z][\w-]*-\d{4}-/);
    },
  },
  {
    name: 'h17 n8 the picture of Mini WellOS is no higher than the window in one column; the examples of the help stand on the page', wp: WP,
    run(app, assert) {
      app.flush(5); const t = app.win.WTS_help.load().guides.wellos.topics, J = (id) => JSON.stringify(t.find((x) => x.id === id).example); assert.ok(!/0 not linked/.test(J('all'))); assert.match(J('all'), /BHP_GAUGE/); assert.match(J('alarms'), /Value source.*Manual sliders/);
      go(app, 'modbus'); app.click(app.find('#mbc_first [data-act=demo]')); app.flush(200); app.click('mbc_go'); app.flush(1500); go(app, 'wellos'); app.click('wts_t_wellos_all'); app.flush(2500); const c = text(app.$('wos_chips')); assert.match(c, /BHP_GAUGE/); assert.match(c, /WHP/); go(app, 'home');
      const css = Array.from(app.findAll('style')).map((e) => e.textContent).join(''); assert.match(css, /\.wos-new \.wts3d-canvas\{filter:opacity/);
    },
  },
];
