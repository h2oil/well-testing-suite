// Chemical Injection, downhole point (release 6.1, docs/V61-PLAN.md section 10, item 4.3): the known answers D1 with a gas column and with
// 0.35 psi/ft in the tubing, blank fields = the 6.0 figure, partly filled lines, two lines with their own data, Metric, the silent restore.
'use strict';
const WP = 'CHEM';
const J = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const codes = (vs) => Array.from(vs || []).map((v) => v.code);
const calc = (app, inp) => { const r = app.win.WTS_cheminj_compute(inp); if (!r.ok) throw new Error(r.errors.join(' | ')); return r; };
// methanol, 30 gal/d (dose per gas volume 3 gal/MMscf at 10 MMscf/d)
const LINE = { point: 'dh', chem: 'meoh', basis: 'gal_mmscf', dose: 3, dhcol: 8000, dhlen: 8500, dhid: 0.152, dhpf: 2800, dhpm: 1500, dhsi: 'gas', dhtc: 180, dhcv: 1500 };
const D1 = (over, more) => ({ lines: [Object.assign({}, LINE, over)].concat(more || []) });
const IDS = ['dhcol', 'dhlen', 'dhid', 'dhpf', 'dhpm', 'dhsi', 'dhsg', 'dhsp', 'dhtc', 'dhcv'];
const open = (app) => { app.hook.nav('cheminj'); app.flush(20); };
const row = (app, box, label) => { const r = app.findAll('#' + box + ' .rrow').find((x) => txt(x.querySelector('.rl')).indexOf(label) === 0); return r ? txt(r.querySelector('.rv')) : null; };
const fill = (app, n, o) => { for (const k of Object.keys(o)) { const id = 'cj_' + k + '_' + n; if (app.el(id).tagName === 'SELECT') app.select(id, String(o[k])); else app.input(id, String(o[k])); } };
const shown = (app, id) => { for (let e = app.el(id); e; e = e.parentElement) if (e.style && e.style.display === 'none') return false; return true; };

module.exports = [
  {
    name: 'CJDH1 D1 with a gas column: column 2,651.4, friction 36.0 (Re 834), depth 4,242.2, pump 1,684.6 / 3,126.8, with allowance 3,176.8, rating 3,850, free fall 1,260.7', wp: WP,
    run(app, assert) {
      const ln = calc(app, D1()).lines[0], p = ln.pressure, d = p.downhole;
      assert.near(ln.rate.gal_d, 30, 1e-9);
      assert.near(d.sgMean, 0.7645, 0.0001); assert.near(d.head, 2651.4, 0.5);
      // the library holds 0.58 cP at 68 °F (the plan's own fit 0.583): 0.4 % on viscosity and friction
      assert.near(d.mu, 0.397, 0.002); assert.near(d.friction, 36.0, 0.2); assert.near(d.Re, 834, 5);
      assert.near(d.pTubShut, 4242.2, 1); assert.near(d.pumpFlow, 1684.6, 0.5); assert.near(d.pumpShut, 3126.8, 1);
      assert.near(p.pReq, 3176.8, 1); assert.near(p.pReqFlow, 1734.6, 0.5); assert.strictEqual(p.pBack, 3500); assert.near(p.pRating, 3850, 1e-6);
      assert.near(d.holdNeed, 1260.7, 0.5); assert.strictEqual(d.governing, 'shutin');
      const b = p.breakdown; assert.near(b.line + b.allowance + b.friction + b.hydrostatic + b.civ + b.vacuum, p.pReq, 1e-9, 'the parts add up');
      const v = ln.verdicts.find((x) => x.code === 'free_fall'); assert.strictEqual(v.level, 'ok');
      assert.ok(!p.warnings.some((w) => /surface figure/.test(w)), 'no simple-figure warning');
      const low = calc(app, D1({ dhcv: 1000 })).lines[0].verdicts.find((x) => x.code === 'free_fall');
      assert.strictEqual(low.level, 'bad'); assert.match(low.text, /at least 1,261 psi/);
      assert.strictEqual(calc(app, D1({ dhcv: 1300 })).lines[0].verdicts.find((x) => x.code === 'free_fall').level, 'warn');
    },
  },
  {
    name: 'CJDH2 D1 with 0.35 psi/ft in the tubing: 6,300 at depth, pump 5,184.6, with allowance 5,234.6, back-pressure 5,557.8, rating 6,113.6; the same shut-in pressure typed gives the same', wp: WP,
    run(app, assert) {
      const g = calc(app, D1({ dhsi: 'grad', dhsg: 0.35 })).lines[0].pressure, s = calc(app, D1({ dhsi: 'pres', dhsp: 6300 })).lines[0].pressure;
      for (const p of [g, s]) {
        assert.near(p.downhole.pTubShut, 6300, 1e-6); assert.near(p.downhole.pumpFlow, 1684.6, 0.5); assert.near(p.downhole.pumpShut, 5184.6, 0.5);
        assert.near(p.pReq, 5234.6, 0.5); assert.near(p.pBack, 5557.8, 1); assert.near(p.pRating, 6113.6, 1.1);
      }
      assert.match(g.downhole.basis, /gradient/); assert.match(s.downhole.basis, /entered/);
      const bad = app.win.WTS_cheminj_compute(D1({ dhsi: 'pres', dhsp: 3400 }));
      assert.ok(!bad.ok && bad.bad.indexOf('cj_dhsp_1') !== -1, 'below SITHP refused');
      const short = app.win.WTS_cheminj_compute(D1({ dhlen: 7900 }));
      assert.ok(!short.ok && short.bad.indexOf('cj_dhlen_1') !== -1, 'line shorter than its column refused');
    },
  },
  {
    name: 'CJDH3 All blank = the 6.0 figure with every number and part, only the warning reworded; partly filled = the simple figure and the names of what is missing', wp: WP,
    run(app, assert) {
      const C = app.win.WTS_cheminj, base = { point: 'dh', chem: 'meoh', sithp: 3500, fwhp: 3000, pck: 1000, psep: 1000, psvsep: 1440, whclass: 5000 };
      const p = calc(app, { lines: [{ point: 'dh', chem: 'meoh' }] }).lines[0].pressure, wh = calc(app, { lines: [{ point: 'wh', chem: 'meoh' }] }).lines[0].pressure;
      assert.deepStrictEqual(J(p.breakdown), { line: 3500, allowance: 50, friction: 0, hydrostatic: 0, civ: 0 });
      for (const k of ['pLine', 'pBack', 'pReq', 'pReqFlow', 'pReqShutin', 'pRating']) assert.strictEqual(p[k], wh[k], k);
      assert.deepStrictEqual(Object.keys(p).sort(), Object.keys(wh).sort(), 'no new key'); assert.strictEqual(p.warnings.length, 1);
      assert.match(p.warnings[0], /can be too high or too low/); assert.ok(!/minimum/.test(p.warnings[0]));
      assert.deepStrictEqual(J(C.injectionPressure(Object.assign({ downhole: { si: '' } }, base))), J(C.injectionPressure(base)));
      const part = calc(app, D1({ dhsi: '', dhcv: '' })).lines[0].pressure;
      assert.strictEqual(part.pReq, 3550); assert.ok(!part.downhole);
      assert.match(part.warnings[0], /too high or too low/); assert.match(part.warnings[1], /Still to enter: fluid in the tubing at shut-in, valve opening pressure\.$/);
      const one = calc(app, { lines: [{ point: 'dh', chem: 'meoh', dhcol: 8000 }] }).lines[0].pressure;
      assert.ok(one.warnings[1].length <= 296, 'fits a verdict line: ' + one.warnings[1].length);
      assert.match(calc(app, D1({ dhsi: 'grad' })).lines[0].pressure.warnings[1], /shut-in gradient/);
      // zero is a value: an open-ended line
      const open0 = calc(app, D1({ dhcv: 0 })).lines[0]; assert.ok(open0.pressure.downhole); assert.ok(codes(open0.verdicts).indexOf('free_fall') !== -1);
      // fields of another point or another shut-in choice never act and never stop the page
      assert.strictEqual(calc(app, D1({ point: 'wh', dhcol: -5, dhlen: 1 })).lines[0].pressure.pReq, 3550);
      assert.near(calc(app, D1({ dhsg: 99, dhsp: 1 })).lines[0].pressure.pReq, 3176.8, 1);
    },
  },
  {
    name: 'CJDH4 Two downhole lines keep their own depth and valve; one filled and one not; turbulent friction and a line under vacuum', wp: WP,
    run(app, assert) {
      const two = calc(app, D1({}, [Object.assign({}, LINE, { dhcol: 5000, dhlen: 5200, dhcv: 900 })])).lines;
      assert.strictEqual(two[0].pressure.downhole.column, 8000); assert.strictEqual(two[1].pressure.downhole.column, 5000); assert.strictEqual(two[1].pressure.downhole.cv, 900);
      assert.near(two[0].pressure.pReq, 3176.8, 1); assert.strictEqual(two[1].pressure.pReq, calc(app, D1({ dhcol: 5000, dhlen: 5200, dhcv: 900 })).lines[0].pressure.pReq);
      const mix = calc(app, D1({}, [{ point: 'dh', chem: 'meoh', basis: 'gal_mmscf', dose: 3 }])).lines;
      assert.ok(mix[0].pressure.downhole && !mix[1].pressure.downhole); assert.strictEqual(mix[1].pressure.pReq, 3550);
      const t = calc(app, D1({ dose: 30 })).lines[0].pressure.downhole;             // 300 gal/d
      // by hand: v 3.684 ft/s, Re 8,341 at 0.397 cP, f 0.0337 → 0.0337 · 671,053 · 47.68 · 13.57 / 9,264.9 = 1,580 psi
      assert.ok(!t.laminar); assert.near(t.Re, 8341, 50); assert.near(t.friction, 1580, 40);
      const v = calc(app, D1({ dhpf: 100, dhpm: 100, dhcv: 0, dhsi: 'pres', dhsp: 3500, dhcol: 14000, dhlen: 14000 })).lines[0].pressure;
      assert.strictEqual(v.pReq, 50); assert.ok(v.warnings.some((w) => /outweighs/.test(w))); assert.ok(v.breakdown.vacuum > 0);
      const b = v.breakdown; assert.near(b.line + b.allowance + b.friction + b.hydrostatic + b.civ + b.vacuum, 50, 1e-9);
    },
  },
  {
    name: 'CJDH4b Friction at the peak rate sets the rating, the relief band and the pump check: 0.152 in, 150 gal/d, peak 300: 466 / 1,543 psi, 3,606 at design, 4,683 at peak, not within 4,000', wp: WP,
    run(app, assert) {
      const P = { dose: 15, peak: 2, pump: 'elec_plunger', plunger: 0.875, mawp: 4000 }, a = calc(app, D1(P)).lines[0], p = a.pressure, d = p.downhole;
      assert.near(a.rate.gal_d, 150, 1e-9); assert.near(d.friction, 465.9, 3); assert.near(d.frictionPeak, 1543.2, 40);
      assert.near(p.pReq, 3606, 5); assert.near(p.pReqPeak, p.pReq + d.frictionPeak - d.friction, 1e-9); assert.near(p.pReqPeak, 4683, 40);
      assert.near(p.pRating, 1.1 * p.pReqPeak, 1e-6); assert.near(p.psvBand.lo, 1.1 * p.pReqPeak, 1e-6); assert.strictEqual(p.psvBand.ok, false);
      assert.ok(codes(a.verdicts).indexOf('below_rating') !== -1, 'the rating of the circuit is too low'); assert.strictEqual(a.pump.pOk, false); assert.strictEqual(a.level, 'bad');
      const same = calc(app, D1(Object.assign({}, P, { peak: 1 }))).lines[0]; assert.strictEqual(same.pressure.pReqPeak, same.pressure.pReq); assert.ok(same.pump.pOk && same.pressure.psvBand.ok);
      // air-driven: the pressure said for the peak rate is the one of the peak rate
      const air = calc(app, D1({ dose: 30, peak: 2, pump: 'air_liquid' })).lines[0], v = air.verdicts.find((x) => x.code === 'air_rate');
      assert.ok(air.pressure.pReqPeak > 8000, 'about 8,350 at 600 gal/d: ' + air.pressure.pReqPeak); assert.ok(v && v.text.indexOf(Math.round(air.pressure.pReqPeak).toLocaleString('en-US')) !== -1, v && v.text);
      // another point has no such key
      assert.ok(!('pReqPeak' in calc(app, D1({ point: 'wh' })).lines[0].pressure));
      open(app); fill(app, 1, { pt: 'dh', basis: 'gal_mmscf', dose: 15, peak: 2, dhcol: 8000, dhlen: 8500, dhid: 0.152, dhpf: 2800, dhpm: 1500, dhtc: 180, dhcv: 1500, dhsi: 'gas' });
      assert.match(row(app, 'cj_rb_line_1', 'The same at the peak rate'), /^4,[67]\d\d psig$/); assert.match(txt(app.el('cj_rb_summary')), /3,60\d, at peak 4,[67]\d\d/);
    },
  },
  {
    name: 'CJDH5 Page: the fields show for the downhole point only, the chosen shut-in field only; D1 on the page with its basis; the report carries them; another point is as before', wp: WP,
    run(app, assert) {
      open(app); IDS.forEach((k) => assert.ok(!shown(app, 'cj_' + k + '_1'), k + ' hidden'));
      fill(app, 1, { pt: 'dh', basis: 'gal_mmscf', dose: 3 });
      assert.ok(shown(app, 'cj_dhcol_1') && shown(app, 'cj_dhsi_1') && !shown(app, 'cj_dhsg_1') && !shown(app, 'cj_dhsp_1'));
      assert.strictEqual(row(app, 'cj_rb_line_1', 'Required discharge pressure: line + allowance'), '3,550 psig (3,500 + 50)');
      fill(app, 1, { dhcol: 8000, dhlen: 8500, dhid: 0.152, dhpf: 2800, dhpm: 1500, dhtc: 180, dhcv: 1500, dhsi: 'grad' });
      assert.ok(shown(app, 'cj_dhsg_1') && !shown(app, 'cj_dhsp_1')); fill(app, 1, { dhsg: 0.35 });
      assert.match(row(app, 'cj_rb_line_1', 'Required discharge pressure, downhole point'), /^5,23[45] psig \(shut-in case/);
      assert.match(row(app, 'cj_rb_line_1', 'Back-pressure basis'), /^5,55[89] psig \(shut-in pressure at depth less a gas column/);
      assert.strictEqual(row(app, 'cj_rb_line_1', 'Shut-in basis'), 'SITHP plus the entered gradient');
      fill(app, 1, { dhsi: 'gas' });
      assert.match(row(app, 'cj_rb_line_1', 'Required discharge pressure, downhole point'), /^3,17[67] psig/); assert.match(row(app, 'cj_rb_line_1', 'Downhole method'), /^Provisional/);
      assert.ok(!/NaN|undefined|Infinity/.test(txt(app.el('cj_res'))));
      fill(app, 1, { pt: 'wh' }); assert.strictEqual(row(app, 'cj_rb_line_1', 'Required discharge pressure: line + allowance'), '3,550 psig (3,500 + 50)');
    },
  },
  {
    name: 'CJDH6 Metric: the fields convert with their labels, the gradient too, the result stays; a silent restore runs one calculation; a 6.0 record keeps its figures', wp: WP,
    run(app, assert) {
      open(app); fill(app, 1, { pt: 'dh', basis: 'gal_mmscf', dose: 3, dhcol: 8000, dhlen: 8500, dhid: 0.152, dhpf: 2800, dhpm: 1500, dhtc: 180, dhcv: 1500, dhsi: 'grad', dhsg: 0.35 });
      const st = () => app.win.WTS_state.cheminj.lines[0].pReq_psig, p0 = st();
      app.win.WTS_units.setSystem('metric'); app.flush(20);
      assert.near(st(), p0, 0.05, 'same result in Metric');
      const lab = (k) => txt(app.el('cj_' + k + '_1').closest('.fg-item').querySelector('label'));
      assert.match(lab('dhcol'), /\(m\)$/); assert.match(lab('dhid'), /\(mm\)$/); assert.match(lab('dhsg'), /\(kPa\/m\)$/); assert.match(lab('dhtc'), /\(°C\)$/); assert.match(lab('dhcv'), /\(kPa\)$/);
      assert.near(parseFloat(app.el('cj_dhsg_1').value), 7.917, 0.01); assert.match(row(app, 'cj_rb_line_1', 'Required discharge pressure, downhole point'), /kPa\(g\)/);
      assert.ok(!/psi|°F| ft\b/.test(app.findAll('#cj_rb_line_1 .rrow').filter((r) => /downhole|depth|column|Friction|Valve opening/i.test(txt(r))).map(txt).join(' ')), 'no field units in the downhole rows');
      app.win.WTS_units.setSystem('imperial'); app.flush(20); assert.near(st(), p0, 0.05);
      app.flush(3000); app.hook.nav('home'); app.flush(20);
      const n0 = app.win.WTS_cheminj.pageCalcs(); open(app);
      assert.strictEqual(app.win.WTS_cheminj.pageCalcs() - n0, 1, 'one calculation'); assert.near(st(), p0, 0.05); assert.ok(shown(app, 'cj_dhsg_1'));
      // a page record of 6.0: no downhole field in it
      app.hook.nav('home'); app.flush(20);
      const K = 'wts_page_cheminj', rec = JSON.parse(app.win.localStorage.getItem(K)); for (const k of Object.keys(rec.f)) if (/^cj_dh/.test(k)) delete rec.f[k];
      app.win.localStorage.setItem(K, JSON.stringify(rec)); open(app);
      assert.strictEqual(st(), 3550); assert.ok(app.findAll('#cj_rb_line_1 .cj-v').some((e) => /too high or too low/.test(txt(e))));
    },
  },
  {
    name: 'CJDH7 The two methods stand in the register as provisional and assumption, never default', wp: WP,
    run(app, assert) {
      const a = Array.from(app.win.WTS_methods.list()).filter((e) => /^cheminj\.dh\./.test(e.key));
      assert.deepStrictEqual(J(a.map((e) => [e.key, e.status, e.isDefault])), [['cheminj.dh.pressure', 'provisional', false], ['cheminj.dh.backpressure', 'assumption', false]]);
    },
  },
  {
    name: 'CJDH8 Take from the well schematic: one candidate is filled, a survey gives the column, a typed value is replaced only after it was named', wp: WP,
    run(app, assert) {
      const S = app.win.WTS_schem, put = (o, survey) => {
        const M = J(app.win.WTS_schem_lib.SAMPLES.a1.build()), T = M.strings.find((s) => s.role === 'tubing').id; M.survey = survey ? { rows: survey } : M.survey; if (!survey) delete M.survey;
        const r = S.op.addInner(M, Object.assign({ in: T, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, name: 'DHCI' }, o));
        if (!r.ok) throw new Error(JSON.stringify(r.error)); const w = S.store.write(r.M, { reason: 'test' }); if (!w.ok) throw new Error(JSON.stringify(w)); return S.injection(r.M)[0];
      };
      const press = (act, n) => app.click(app.findAll('#cj_line_' + (n || 1) + ' [data-cj-take="' + act + '"]')[0]), msg = () => txt(app.el('cj_dhtake_1')), v = (k) => app.el('cj_' + k + '_1').value;
      open(app); fill(app, 1, { pt: 'dh' }); press('list'); assert.match(msg(), /no injection string/); IDS.forEach((k) => assert.strictEqual(v(k), ''));
      const x = put({}); assert.strictEqual(x.head_ft, 0);
      press('list');
      assert.deepStrictEqual(['dhlen', 'dhid', 'dhcv', 'dhcol'].map(v), ['7000', '0.152', '1500', ''], 'no survey: the column stays blank'); assert.match(msg(), /Taken from DHCI: line length 7,000 ft, bore 0\.152 in, valve setting 1,500 psi/);
      assert.match(msg(), /no survey\. Is the well vertical/); assert.match(msg(), /passes the safety valve .*cannot close on it/); assert.match(msg(), /shut-in fluid are yours/); assert.strictEqual(v('dhsi') + v('dhpf') + v('dhpm') + v('dhtc'), '');
      const n0 = app.win.WTS_cheminj.pageCalcs(); press('vertical'); assert.strictEqual(v('dhcol'), '7000'); assert.strictEqual(app.win.WTS_cheminj.pageCalcs() - n0, 1); assert.ok(!/Is the well vertical/.test(msg()));
      app.flush(3000); app.hook.nav('home'); app.flush(50); open(app); assert.deepStrictEqual(['dhcol', 'dhlen', 'dhid', 'dhcv'].map(v), ['7000', '7000', '0.152', '1500'], 'all four are saved');
      // typed values: named first, replaced on the second press only
      fill(app, 1, { dhlen: 7400, dhcv: 1500 }); press('list'); assert.match(msg(), /replaces what is typed: line length 7,400 ft by 7,000 ft\./); assert.strictEqual(v('dhlen'), '7400'); press('fill'); assert.strictEqual(v('dhlen'), '7000');
      // a field changed after the text: asked again
      fill(app, 1, { dhlen: 7400 }); press('list'); fill(app, 1, { dhid: 0.2 }); press('fill'); assert.strictEqual(v('dhlen'), '7400'); assert.match(msg(), /bore 0\.2 in by 0\.152 in/);
      // a deviated survey: the column is the TVD from it
      const y = put({}, [[0, 0, 0], [2000, 0, 0], [3000, 30, 0], [8000, 30, 0]]); IDS.forEach((k) => fill(app, 1, { [k]: '' })); press('list');
      assert.ok(y.column_ft < 6600 && y.column_ft > 6300); assert.near(Number(v('dhcol')), y.column_ft, 0.01); assert.ok(!/survey/.test(msg()));
      // hung at 330 ft: length and bore stay blank
      put({ top_ft: 330, hang: 'sealed', inject: { set_psi: null } }); IDS.forEach((k) => fill(app, 1, { [k]: '' })); press('list');
      assert.match(msg(), /starts at 330 ft: the line above it is not drawn\. Enter the total length and the smallest bore/); assert.strictEqual(v('dhlen') + v('dhid') + v('dhcv'), ''); assert.match(msg(), /valve setting is not known/); assert.ok(!/still in the fields/.test(msg()), 'nothing left over to name');
      // the values of another string are still there: named one by one, also after the question about the column
      fill(app, 1, { dhcol: 7000, dhlen: 7000, dhid: 0.152, dhcv: 1500 }); press('list');
      assert.match(msg(), /still in the fields and used as they stand: column 7,000 ft, line length 7,000 ft, bore 0\.152 in, valve setting 1,500 psi\. Check or clear them/); assert.deepStrictEqual(['dhcol', 'dhlen', 'dhid', 'dhcv'].map(v), ['7000', '7000', '0.152', '1500'], 'nothing changed');
      put({ top_ft: 330, bot_ft: 5000, hang: 'sealed', inject: { set_psi: null } }); press('list'); press('vertical'); assert.strictEqual(v('dhcol'), '5000');
      assert.match(msg(), /still in the fields and used as they stand: line length 7,000 ft, bore 0\.152 in, valve setting 1,500 psi\./);
    },
  },
  {
    name: 'CJDH9 Take from the well schematic: several candidates are a list and nothing is picked; Metric fills metres', wp: WP,
    run(app, assert) {
      const S = app.win.WTS_schem, M = J(app.win.WTS_schem_lib.SAMPLES.a1.build()), T = M.strings.find((s) => s.role === 'tubing'); delete M.survey;
      const rows = T.rows.filter((r) => r.id); M.lines = [{ id: 'l' + M.next, kind: 'chem', name: 'CI line', sid: T.id, toRow: rows[rows.length - 3].id, side: 'L', clamp: 'cross', ch: 1, od_in: 0.25, id_in: 0.18, set_psi: 900 }]; M.next++;
      const r = S.op.addInner(M, { in: T.id, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, name: 'DHCI' }); assert.ok(r.ok, JSON.stringify(r.error)); assert.ok(S.store.write(r.M, { reason: 'test' }).ok);
      app.win.WTS_units.setSystem('metric'); app.flush(20); open(app); fill(app, 1, { pt: 'dh' });
      const btn = (a) => app.findAll('#cj_line_1 [data-cj-take="' + a + '"]'); app.click(btn('list')[0]);
      assert.strictEqual(btn('pick').length, 2); assert.deepStrictEqual(IDS.map((k) => app.el('cj_' + k + '_1').value).join(''), ''); assert.match(txt(btn('pick')[1]), /CI line, strapped outside/);
      app.click(btn('pick')[0]); assert.near(Number(app.el('cj_dhlen_1').value), 2133.6, 0.01); assert.near(Number(app.el('cj_dhid_1').value), 3.861, 0.01); assert.match(txt(app.el('cj_dhtake_1')), /2,133\.6 m/); assert.ok(!/ ft\b| psi/.test(txt(app.el('cj_dhtake_1'))));
      app.click(btn('vertical')[0]); assert.near(Number(app.el('cj_dhcol_1').value), 2133.6, 0.01);
      app.win.WTS_units.setSystem('imperial'); app.flush(20); assert.near(Number(app.el('cj_dhlen_1').value), 7000, 0.01);
      // a depth typed as 2100 m stands as 2100 in the fields, not 2099.999 (review of 6.1, GUI61-R3)
      app.win.WTS_units.setSystem('metric'); app.flush(20); const M2 = J(M), r2 = S.op.addInner(M2, { in: T.id, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 2100 / 0.3048, name: 'DHCI' }); assert.ok(r2.ok && S.store.write(r2.M, { reason: 'test' }).ok); IDS.forEach((k) => fill(app, 1, { [k]: '' }));
      app.click(btn('list')[0]); app.click(btn('pick')[0]); app.click(btn('vertical')[0]); assert.deepStrictEqual(['dhcol', 'dhlen'].map((k) => app.el('cj_' + k + '_1').value), ['2100', '2100']);
    },
  },
  {
    name: 'CJDH10 A downhole line without a value gives the report rows of 6.0; the second press keeps the words of the first; the limit of the gradient in Metric (review of 6.1, C60-2, GUI61-4, N4)', wp: WP,
    run(app, assert) {
      const inputs = () => JSON.stringify(J(app.win.collectPageReport(app.el('pgBody'), { charts: false }).inputs)), S = app.win.WTS_schem, press = (a) => app.click(app.findAll('#cj_line_1 [data-cj-take="' + a + '"]')[0]);
      open(app); fill(app, 1, { pt: 'dh' }); assert.ok(shown(app, 'cj_dhsi_1')); assert.ok(!/Fluid in the tubing/.test(inputs()), 'no row more than 6.0'); fill(app, 1, { dhcol: 7000 }); assert.ok(/Fluid in the tubing at shut-in/.test(inputs()), 'asked for once a value stands there'); fill(app, 1, { dhcol: '' }); assert.ok(!/Fluid in the tubing/.test(inputs()));
      const M = J(app.win.WTS_schem_lib.SAMPLES.a1.build()), r = S.op.addInner(M, { in: M.strings.find((s) => s.role === 'tubing').id, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, name: 'DHCI' }); assert.ok(r.ok && S.store.write(r.M, { reason: 'test' }).ok);
      press('list'); press('vertical'); assert.match(txt(app.el('cj_dhtake_1')), /^Taken from DHCI: line length 7,000 ft, bore 0\.152 in, valve setting 1,500 psi, column 7,000 ft\. It passes the safety valve .*cannot close on it\. The well was said to be vertical/);
      app.win.WTS_units.setSystem('metric'); app.flush(20); fill(app, 1, { dhsi: 'grad', dhsg: 13.8 }); assert.match(txt(app.el('cj_res')), /must be between 0\.46 and 13\.5 kPa\/m/);
    },
  }
];
