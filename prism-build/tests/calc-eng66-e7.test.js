// Release 6.6, corrections of the engineering check, lane E7: Turbine Meter, Orifice Plate Selection, Oil & Gas Rate, Meter Proving, Sampling & GOR QC,
// Test Data Sheet, Gas Calculations and the note on rich gas of AGA-3. Values are entered as a person does it; the right numbers are worked out here on
// their own way (steam table, closed-form equations, hand calculation), not with the function under test.
//   C4 water above 212 °F · C7 rich gas on a plate · C9 the notes of the orifice engine on Oil & Gas Rate and the sheet · C10 shrinkage and meter factor
//   C11 a proving that failed, a liquid that boils · C12 every plate off scale · C14 °F typed as °R, gas faster than sound · E7.m1 … E7.m7 · Q quiet cases
'use strict';
const F = require('./_ui63-frame');
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, id, v) => {
  const e = app.$(id); assert0(e, 'no field ' + id);
  if (e.tagName === 'SELECT') { e.value = v; } else F.type(app, e, v);
  e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(1300);
};
function assert0(x, m) { if (!x) throw new Error(m); }
const put = (app, o) => Object.keys(o).forEach((k) => enter(app, k, o[k]));
const open = (app, r) => { F.go(app, r); app.flush(1300); };
const lines = (app) => Array.from(app.$('pgBody').querySelectorAll('.pgk-l')).map(txt);
const bad = (app) => lines(app).filter((l) => /^[⚠✗]/.test(l));
const res = (app, id) => txt(app.$(id));
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(1300); };
const said = (app) => app.findAll('.wts-ue,.wts-msg').map(txt).join(' / ');
const val = (app, id) => { let v; app.win.WTS_units.runCanonical(() => { v = app.$(id).value; }); return v; };
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' instead of ' + b);
// a stored value of an older release: written without a person, as project files and hand-overs do it
const store = (app, id, v) => { const e = app.$(id); const U = app.win.WTS_units; if (U.applyCanonical(e, v) === null) e.value = String(v); ['input', 'change'].forEach((t) => e.dispatchEvent(new app.win.CustomEvent(t, { bubbles: true }))); app.flush(1300); };
const menu = (app, name) => {
  const B = () => app.findAll('button,[role=menuitem]'); app.click(B().filter((b) => new RegExp('^' + name, 'i').test(txt(b)))[0]); app.flush(300);
  const r = B().filter((b) => /menuitem/.test(b.getAttribute('role') || '')).map((b) => ({ el: b, t: txt(b), off: !!(b.disabled || b.getAttribute('aria-disabled') === 'true') })); return r;
};
const shut = (app) => { app.win.WTS_ui.closeMenus(); app.flush(100); };
// the Test Data Sheet: rows pasted by column key
const KEYS = ['t', 'event.type', 'choke_64', 'whp_psig', 'sep_psig', 'sep_F', 'oil.m1_bbl', 'bsw_pct', 'gas.hw_inH2O', 'gas.ps_psig', 'gas.tf_F'];
const hours = (o) => [0, 1, 2, 3, 4].map((t) => [t, t ? '' : 'open', 32, 1500 - 7 * t, o.p + t, 100 + t, o.oil ? o.oil[t] : 1000 + 50 * t, 2, o.hw, o.p + t, 100 + t]);
const sheet = (app, rows) => { const T = app.win.WTS_testlog_page, C = T.cols().map((c) => c.k); T.paste(rows.map((r) => C.map((k) => { const i = KEYS.indexOf(k); return i < 0 || r[i] == null ? '' : String(r[i]); }).join('\t')).join('\n'), 0, 0); app.flush(3000); };
const tileOf = (app, n) => (Array.from(app.$('pgBody').querySelectorAll('.wts-a')).filter((x) => txt(x).replace(/^[⚠✗✓×]\s*/, '').indexOf(n) === 0)[0] || {}).className || 'no tile ' + n;
const cell = (app, n) => { const t = app.$('tl_ptable').rows, h = Array.from(t[0].cells).map(txt), i = h.findIndex((x) => x.indexOf(n) === 0); return txt(t[1].cells[i]); };
const checks = (app) => Array.from(app.$('tl_ftable') ? app.$('tl_ftable').rows : []).slice(1).map((r) => txt(r.cells[2]));

module.exports = [
  {
    name: 'C4 turbmeter: water above 212 °F has its real vapour pressure, and the margins fail', wp: 'V66G',
    run(app, assert) {
      open(app, 'turbmeter'); put(app, { tm_liq: 'water', tm_mu: '0.2', tm_tf: '120', tm_p: '40' });
      assert.match(res(app, 'tm_res'), /water at 120 °F\) ?1\.69 psia/, 'below the boiling point nothing changes');
      enter(app, 'tm_tf', '300');
      // steam table, saturation pressure: 67.03 psia at 300 °F, 29.84 at 250 °F, 247.3 at 400 °F
      const pv = () => parseFloat(/water at [\d.]+ °F\) ?([\d.]+) psia/.exec(res(app, 'tm_res'))[1]);
      near(assert, pv(), 67.03, 0.01 * 67.03, 'at 300 °F');
      const p = pv(), t = res(app, 'tm_res');
      near(assert, parseFloat(/Cavitation Margin ?(-?[\d.]+)/.exec(t)[1]), 40 + 14.7 - p, 0.06, 'margin to the vapour pressure');
      near(assert, parseFloat(/Minimum Back Pressure \(MPMS 5\.3\) ?([\d.]+)/.exec(t)[1]), 2 * 5 + 1.25 * p, 0.06, 'minimum back pressure');
      near(assert, parseFloat(/Back Pressure Margin ?(-?[\d.]+)/.exec(t)[1]), 40 - (10 + 1.25 * p), 0.11, 'back pressure margin');
      const L = lines(app); assert.ok(L.some((x) => /^✗ Back pressure is below/.test(x)) && L.some((x) => /^✗ Cavitation margin is below/.test(x)), L.join(' | '));
      assert.match(report(app), /LOW/, 'the report says it');
      metric(app, true); near(assert, parseFloat(/water at [\d.]+ °C\) ?([\d.]+) kPa/.exec(res(app, 'tm_res'))[1]), 462.2, 4.7, 'in kPa'); metric(app, false);
      put(app, { tm_tf: '250', tm_p: '30' }); near(assert, pv(), 29.84, 0.3, 'at 250 °F'); assert.ok(bad(app).some((x) => /Back pressure/.test(x)));
      enter(app, 'tm_tf', '392'); near(assert, pv(), 225.6, 2.3, 'at the end of the field');
    },
  },
  {
    name: 'C7 orifice: a rich gas is checked with Sutton, and a plate that leaves the window then has no ✓', wp: 'V66G',
    run(app, assert) {
      open(app, 'orifice'); assert.ok(lines(app).some((l) => /^✓ 1\.875"/.test(l)) && !bad(app).length, 'opening values: ✓ and no ⚠: ' + lines(app).join(' | '));
      put(app, { op_CO2: '60', op_SG: '1.2', op_P: '800' });
      let L = lines(app), w = L.filter((l) => /Rich or sour gas/.test(l))[0]; assert.ok(w, L.join(' | '));
      assert.strictEqual(L.filter((l) => /^✓/.test(l)).length, 0, 'no ✓');
      const m = /Z is ([\d.]+), not ([\d.]+)\. This plate then passes ([\d,]+) MSCFD, not 5,000 MSCFD, and the target reads (\d+) % of range/.exec(w); assert.ok(m, w);
      // own calculation: the rate goes with 1/√Z (Fpv) but for the base Z, and the differential with the square of the rate
      const q = +m[3].replace(',', ''); near(assert, q, 5000 * Math.sqrt(m[2] / m[1]), 12, 'rate from the two Z');
      near(assert, +m[4], 47.8 * (5000 / q) ** 2, 2, 'differential from the rate'); assert.strictEqual(m[1], '0.781');
      assert.match(report(app), /Rich or sour gas: with the Sutton/, 'the report has the line');
      metric(app, true); assert.ok(lines(app).some((l) => /passes [\d,.]+ Sm³\/d, not 141,58\d Sm³\/d/.test(l)), lines(app).join(' | ')); metric(app, false);
      put(app, { op_CO2: '45', op_SG: '1.1' }); L = lines(app);
      assert.ok(L.some((l) => /^✓ 1\.750"/.test(l)) && L.some((l) => /^⚠ Rich or sour gas.* 61 % of range/.test(l)), L.join(' | '));
    },
  },
  {
    name: 'C12 orifice: when every plate is off scale the largest stands there, and it is not handed over', wp: 'V66G',
    run(app, assert) {
      open(app, 'orifice'); put(app, { op_P: '20', op_q: '8000' });
      const l = bad(app).filter((x) => /^✗/.test(x)); assert.strictEqual(l.length, 1); const m = /^✗ Even the largest plate, 3\.000", passes only ([\d,]+) MSCFD at 80 % of range: use a larger meter run/.exec(l[0]); assert.ok(m, l[0]);
      // own rate: Q = 338.178·Cd·Ev·d²·Y·Fpb·Ftf·√(hw·Pf/(G·Z))·24/1000 with Cd about 0.60 at beta 0.745
      const b = 3 / 4.026, Ev = 1 / Math.sqrt(1 - b ** 4), pf = 34.696, x = 160 / (27.707 * pf), Y = 1 - (0.41 + 0.35 * b ** 4) * x / 1.3;
      near(assert, +m[1].replace(',', ''), 338.178 * 0.6 * Ev * 9 * Y * (14.73 / 14.696) * Math.sqrt(519.67 / 539.67) * Math.sqrt(160 * pf / (0.65 * 0.9943)) * 24 / 1000, 70, 'rate at 80 %');
      assert.match(res(app, 'op_res'), /Orifice bore ?3\.000"/); assert.match(report(app), /Even the largest plate/);
      const r = menu(app, 'Send to').filter((x) => /AGA-3|Oil & Gas/.test(x.t)); assert.ok(r.length === 3 && r.every((x) => x.off && /No plate fits/.test(x.t)), JSON.stringify(r.map((x) => x.t))); shut(app);
      assert.ok(Array.from(app.$('op_res').querySelectorAll('.op-go')).every((x) => x.disabled), 'the buttons of the table too');
      open(app, 'oilgas'); assert.ok(menu(app, 'Take from').filter((x) => /Orifice Plate/.test(x.t)).every((x) => x.off), 'and nobody takes it'); shut(app);
      open(app, 'orifice'); put(app, { op_P: '500', op_q: '20' }); assert.match(res(app, 'op_res'), /Orifice bore ?0\.500"/, 'far too little gas: the smallest');
      metric(app, true); put(app, { op_P: '140', op_q: '226000' }); assert.ok(lines(app).some((x) => /passes only [\d,]+ Sm³\/d at 80 %/.test(x)), lines(app).join(' | '));
    },
  },
  {
    name: 'C9 oilgas: beta ratio, rich gas and a high differential are said', wp: 'V66G',
    run(app, assert) {
      open(app, 'oilgas'); assert.strictEqual(bad(app).length, 0, 'opening values');
      enter(app, 'og_plate', '3.3'); assert.deepStrictEqual(bad(app).map((l) => l.slice(0, 21)), ['⚠ Beta ratio 0.825 is']); assert.match(report(app), /Beta ratio 0\.825 is outside 0\.1 to 0\.75/); assert.match(tileOf(app, 'Gas'), /warn/, 'the tile on top is no plain number'); assert.ok(!/warn/.test(tileOf(app, 'Oil')));
      put(app, { og_plate: '2', og_gg: '1.0', og_sp: '800', og_gt: '80' }); const w = bad(app).filter((l) => /Rich gas/.test(l))[0], m = /give Z ([\d.]+), not ([\d.]+), and a gas rate of ([\d,]+) MSCFD \((-[\d.]+) %\)/.exec(w || ''); assert.ok(m, bad(app).join(' | '));
      near(assert, +m[4], 100 * (Math.sqrt(m[2] / m[1]) - 1), 0.3, 'difference from the two Z'); near(assert, +m[4], -7, 0.4, 'as the AGA-3 page says for this gas');
      metric(app, true); assert.ok(bad(app).some((l) => /a gas rate of [\d,.]+ Sm³\/d/.test(l)), bad(app).join(' | ')); metric(app, false);
      put(app, { og_gg: '0.75', og_sp: '5', og_dp: '150' }); assert.ok(bad(app).some((l) => /^⚠ x1 = 0\.275 is above 0\.2/.test(l)));
    },
  },
  {
    name: 'C9 testlog: one line per message with its rows, no ±U95 of such a gas rate', wp: 'V66G',
    run(app, assert) {
      open(app, 'testlog'); enter(app, 'tl_api', '35'); sheet(app, hours({ p: 500, hw: 50 }));
      assert.ok(!checks(app).some((t) => /gas rate/.test(t)), checks(app).join(' | ')); assert.match(cell(app, '±U95 gas'), /^±0\.6\d$/); const oil = cell(app, 'Oil');
      enter(app, 'tl_d', '3.4'); assert.ok(checks(app).indexOf('Rows 1–5: beta ratio 0.845 is outside 0.10 to 0.75, the gas rate is not reliable.') >= 0, checks(app).join(' | '));
      assert.match(tileOf(app, 'Gas'), /warn/); assert.ok(!/warn/.test(tileOf(app, 'Oil'))); assert.strictEqual(cell(app, '±U95 gas'), '—'); assert.match(cell(app, '±U95 oil'), /^±0\.5\d$/); assert.strictEqual(cell(app, 'Oil'), oil, 'the oil stays'); assert.match(report(app), /beta ratio 0\.845/);
      const J = app.win.WTS_testlog.reportModel({}); assert.ok(JSON.stringify(J.sections).indexOf('beta ratio 0.845') > 0, 'the job report has it');
      enter(app, 'tl_d', '2'); assert.match(cell(app, '±U95 gas'), /^±/, 'it comes back');
      sheet(app, hours({ p: 5, hw: 150 })); near(assert, 150 / (27.707 * 19.696), 0.275, 0.0005); assert.ok(checks(app).some((t) => /^Rows 1–5: x1 .*up to 0\.275, above 0\.2: the gas rate is not reliable/.test(t)), checks(app).join(' | ')); assert.strictEqual(cell(app, '±U95 gas'), '—');
      sheet(app, hours({ p: 800, hw: 50 })); enter(app, 'tl_sg', '1.0'); const r = checks(app).filter((t) => /rich gas/.test(t))[0]; assert.ok(/up to \d\.\d % lower\. Choose Sutton in Set-up\.$/.test(r || ''), checks(app).join(' | '));
      enter(app, 'tl_pc', 'sutton'); assert.ok(!checks(app).some((t) => /rich gas/.test(t)), 'with Sutton the line goes');
      metric(app, true); enter(app, 'tl_d', String(3.4 * 25.4)); assert.ok(checks(app).some((t) => /beta ratio 0\.845/.test(t)));
    },
  },
  {
    name: 'C10 shrinkage and meter factor: refused at the field, stored ones give no result', wp: 'V66G',
    run(app, assert) {
      // 4.5 bbl in 60 min, BS&W 2 %, oil 35 °API at 80 °F, line at 120 °F: 97.72 BPD with a factor of 0.95
      open(app, 'oilgas'); ['15', '1.05', '0.3'].forEach((v) => { enter(app, 'og_sf', v); assert.strictEqual(val(app, 'og_sf'), '0.95', v + ' goes back'); }); assert.match(said(app), /Shrinkage factor \(15 % shrinkage is 0\.85\) has to be above 0\.3 and at most 1/);
      enter(app, 'og_mf', '10'); assert.strictEqual(+val(app, 'og_mf'), 1); assert.match(said(app), /Meter factor goes from 0\.5 to 1\.5/);
      enter(app, 'og_sf', '0.85'); near(assert, app.win.WTS_state.oilgas.oil_stbd, 97.72 * 0.85 / 0.95, 0.01); assert.match(res(app, 'og_res'), /Oil Rate ?87\.4 BPD/);
      store(app, 'og_sf', 15); assert.strictEqual(res(app, 'og_res'), 'Shrinkage factor must be above 0.3 and no more than 1 (stock-tank volume per metered volume). For 15 % shrinkage type 0.85.'); assert.strictEqual(+val(app, 'og_sf'), 15, 'the stored value stays'); assert.strictEqual(app.win.WTS_state.oilgas.ok, false);
      store(app, 'og_sf', 1); store(app, 'og_mf', 10); assert.match(res(app, 'og_res'), /^Meter factor must be between 0\.5 and 1\.5$/); store(app, 'og_mf', 1);
      open(app, 'proving'); enter(app, 'pv_ashr', '15'); assert.strictEqual(val(app, 'pv_ashr'), '0.95'); enter(app, 'pv_amf', '10'); assert.strictEqual(+val(app, 'pv_amf'), 1);
      store(app, 'pv_ashr', 15); assert.match(res(app, 'pv_res'), /shrinkage factor must be above 0\.3 and no more than 1 .*For 15 % shrinkage type 0\.85\./); store(app, 'pv_ashr', 0.95); store(app, 'pv_amf', 10); assert.match(res(app, 'pv_res'), /meter factor must be between 0\.5 and 1\.5/); store(app, 'pv_amf', 1);
      enter(app, 'pv_ashr', '1'); assert.match(res(app, 'pv_unc'), /Shrinkage/); assert.ok(!/ROWS_EXCLUDED|perturbed calculation failed/.test(JSON.stringify(app.win.WTS_state.uncert.proving.warnings)), 'a factor of 1 keeps its line in the uncertainty budget'); assert.ok(app.win.WTS_state.uncert.proving.rows.every((r) => r.S !== null));
      open(app, 'testlog'); enter(app, 'tl_api', '35'); sheet(app, hours({ p: 500, hw: 50 })); enter(app, 'tl_shrink', '15'); assert.strictEqual(+val(app, 'tl_shrink'), 1); enter(app, 'tl_shrink', '0.85'); near(assert, parseFloat(cell(app, 'Oil').replace(',', '')), 1176 * 0.85, 0.06);
      store(app, 'tl_shrink', 15); assert.strictEqual(cell(app, 'Oil'), '—'); assert.ok(checks(app).indexOf('Rows 2–5: no oil rate. The shrinkage factor 15 must be above 0.3 and no more than 1. For 15 % shrinkage type 0.85.') >= 0, checks(app).join(' | ')); assert.match(report(app), /no oil rate\. The shrinkage factor 15/);
      metric(app, true); assert.ok(checks(app).some((t) => /shrinkage factor 15 must/.test(t)));
    },
  },
  {
    name: 'C11 proving: a failed proving gives no proven factor, a boiling liquid no volumes', wp: 'V66G',
    run(app, assert) {
      open(app, 'proving'); const tile = (n) => { const e = Array.from(app.$('pgBody').querySelectorAll('.wts-a')).filter((x) => txt(x).indexOf(n) === 0)[0]; return e.className; };
      let t = res(app, 'pv_res'); assert.match(t, /Meter factor MF \(proven\) ?1\.0012/); assert.match(t, /6,188\.04 bbl/); assert.strictEqual(bad(app).length, 0, bad(app).join(' | ')); assert.ok(!/bad/.test(tile('Net std')));
      enter(app, 'pv_tsw', '0.36'); /* a ticket of one's own: that of the page is an example beside own runs (R4 s3) */ enter(app, 'pv_iv3', '48.5'); t = res(app, 'pv_res'); assert.match(t, /Meter factor MF \(proving failed\)/); assert.ok(!/\(proven\)/.test(t));
      const rng = 100 * (49.97 / 48.5 - 1);      // about the range of the volumes: 3.03 %
      const m = /✗ The proving failed \(repeatability ([\d.]+) %, limit 0\.05 %\): this factor is not proven\. Repeat the proving, or type the factor to use\./.exec(t); assert.ok(m, t.slice(0, 200)); near(assert, +m[1], rng, 0.02);
      assert.match(report(app), /The proving failed \(repeatability/); ['Meter factor', 'Repeatability', 'Net std'].forEach((n) => assert.match(tile(n), /bad/, n));
      let s = menu(app, 'Send to').filter((x) => /Oil & Gas/.test(x.t)); assert.ok(s.length === 1 && s[0].off && /The proving failed/.test(s[0].t), JSON.stringify(s.map((x) => x.t))); shut(app);
      enter(app, 'pv_amf', ''); assert.match(res(app, 'pv_res'), /× meter factor \(proving failed\)/); assert.match(tile('Net oil'), /bad/);
      enter(app, 'pv_tmf', '1.0012'); assert.match(res(app, 'pv_res'), /Meter factor MF \(typed\)/); assert.ok(!/bad/.test(tile('Net std')), 'a typed factor is the user\'s own');
      open(app, 'oilgas'); s = menu(app, 'Take from').filter((x) => /Meter Proving/.test(x.t)); assert.ok(s.length === 1 && s[0].off && /proving failed/.test(s[0].t), JSON.stringify(s.map((x) => x.t))); shut(app);
      open(app, 'proving'); put(app, { pv_iv3: '49.951', pv_tmf: '', pv_amf: '1', pv_pe: '150' }); assert.strictEqual((res(app, 'pv_res').match(/✗ The vapour pressure is above the pressure at the meter: the liquid boils there/g) || []).length, 2, 'at the runs and at the ticket'); assert.match(tile('Repeatability'), /bad/);
      assert.ok(menu(app, 'Send to').filter((x) => /Oil & Gas/.test(x.t))[0].off); shut(app);
      put(app, { pv_pe: '0', pv_tpm: '0' }); assert.strictEqual(bad(app).length, 0, 'ticket at 0 psig with no vapour pressure: quiet');
      enter(app, 'pv_pe', '100'); assert.ok(!/✗ Repeat/.test(res(app, 'pv_res'))); assert.match(res(app, 'pv_res'), /liquid boils/, 'prover at 95 psig');
      metric(app, true); enter(app, 'pv_pe', '1000'); assert.ok(bad(app).some((l) => /vapour pressure is above/.test(l)));
    },
  },
  {
    name: 'C14 gascalc: °F typed as °R is caught, a gas faster than sound is not a result', wp: 'V66G',
    run(app, assert) {
      open(app, 'gascalc'); assert.strictEqual(bad(app).length, 0); assert.match(res(app, 'gv_res'), /38\.88 ft\/sec/);
      enter(app, 'gg_t', '140'); assert.match(res(app, 'gg_res'), /This temperature is in °R \(°F \+ 460\): 140 °F is 600 °R/); assert.ok(!/BHP/.test(res(app, 'gg_res'))); enter(app, 'gs_t', '140'); assert.match(res(app, 'gs_res'), /140 °F is 600 °R/);
      enter(app, 'gg_t', '600'); near(assert, parseFloat(/BHP \(exponential\) ?([\d,.]+)/.exec(res(app, 'gg_res'))[1].replace(',', '')), 2500 * Math.exp(0.01875 * 0.7 * 13650 / (0.831 * 600)), 0.06); enter(app, 'gs_t', '600');
      enter(app, 'gv_p', '50'); const w = bad(app).filter((l) => /cannot flow this fast/.test(l))[0], m = /speed of sound is about ([\d,]+) ft\/s\. This rate needs at least (\d+) psia here/.exec(w || ''); assert.ok(m, bad(app).join(' | '));
      // own: c = 223·√(k·T/G) (field units, Z 1) = 1,325 to 1,346 ft/s; the velocity 3,110 ft/s falls with the pressure
      const c = Math.sqrt(1.27 * 0.9727 * 49720 * 539.67 / (28.9647 * 0.65)); near(assert, +m[1].replace(',', ''), c, 2); near(assert, c, 1340, 20); near(assert, +m[2], Math.ceil(50 * 3110.03 / c), 0);
      assert.match(report(app), /gas cannot flow this fast/); enter(app, 'gv_p', m[2]); assert.strictEqual(bad(app).length, 0, 'the advised pressure cures it');
      enter(app, 'gv_p', '50'); metric(app, true); const k = /speed of sound is about (\d+) m\/s\. This rate needs at least (\d+) kPa\(a\) here/.exec(bad(app).join(' ')); assert.ok(k, bad(app).join(' | ')); near(assert, +k[1], c * 0.3048, 1); enter(app, 'gv_p', k[2]); assert.strictEqual(bad(app).length, 0, 'in kPa too');
      enter(app, 'gg_t', '60'); assert.match(res(app, 'gg_res'), /This temperature is in K \(°C \+ 273\): 60 °C is 333 K/); enter(app, 'gg_t', '333.15'); assert.match(res(app, 'gg_res'), /BHP/);
    },
  },
  {
    name: 'E7.m1 proving: a 17-4PH prover expands by three times its linear coefficient', wp: 'V66G',
    run(app, assert) {
      open(app, 'proving'); [1, 2, 3, 4, 5].forEach((i) => put(app, { ['pv_tp' + i]: '160', ['pv_tm' + i]: '160' })); enter(app, 'pv_steel', 'ph17');
      near(assert, 1 + 3 * 6.0e-6 * 100, 1.0018, 1e-12); const t = res(app, 'pv_res'); assert.match(t, /CTSp · CPSp ?1\.00180/); assert.match(t, /Meter factor \(average data method\) ?1\.0027/); assert.match(t, /6,197\.38 bbl/);
      enter(app, 'pv_steel', 'cs'); assert.match(res(app, 'pv_res'), /CTSp · CPSp ?1\.00186/, 'the other steels stay');
    },
  },
  {
    name: 'E7.m2 aga3: the note on rich gas stands over the result when it counts', wp: 'V66G',
    run(app, assert) {
      open(app, 'aga3'); assert.strictEqual(bad(app).length, 0); put(app, { a_Ps: '800', a_CO2: '0', a_SG: '1.0' });
      const w = bad(app).filter((l) => /^⚠ Rich gas/.test(l)); assert.strictEqual(w.length, 1, bad(app).join(' | ')); assert.match(w[0], /-7\.25 % different\. Choose Sutton under Pseudo-criticals/); assert.match(report(app), /Rich gas \(ideal gravity/);
      metric(app, true); assert.ok(bad(app).some((l) => /^⚠ Rich gas/.test(l))); metric(app, false);
      enter(app, 'a_pc', 'sutton'); assert.ok(!bad(app).some((l) => /Rich gas/.test(l)), 'gone with Sutton'); put(app, { a_pc: 'standing', a_SG: '0.8', a_Ps: '300' }); assert.strictEqual(bad(app).length, 0, 'under 2 % it stays in the notes'); assert.match(res(app, 'a_res'), /Rich gas/);
      enter(app, 'a_oD', '3.4'); assert.deepStrictEqual(bad(app), ['⚠ Beta ratio 0.845 is outside the AGA-3 RG range 0.10–0.75.']); assert.match(report(app), /Beta ratio 0\.845/, 'and the note on the plate is printed now');
    },
  },
  {
    name: 'E7.m3 oilgas: the box of Take from names what does not come along', wp: 'V66G',
    run(app, assert) {
      const box = () => { open(app, 'oilgas'); const r = menu(app, 'Take from').filter((x) => /^AGA-3/.test(x.t))[0]; assert.ok(r && !r.off, 'AGA-3 is offered: ' + JSON.stringify(r && r.t)); app.click(r.el); app.flush(600); const b = app.findAll('.wts-take').filter((x) => /^From AGA/.test(txt(x)))[0], t = txt(b); assert.ok(b && b.querySelector('button'), 'the box: ' + t + said(app)); app.click(Array.from(b.querySelectorAll('button')).filter((x) => /Cancel/.test(txt(x)))[0]); app.flush(200); return t; };
      open(app, 'aga3'); put(app, { a_SG: '1.2', a_CO2: '60', a_H2S: '2', a_Ps: '800', a_pc: 'sutton', a_Patm: '12' }); assert.match(box(), /Not taken: CO2, H2S, pseudo-criticals, atmospheric pressure.*This page works with sweet gas/);
      open(app, 'aga3'); put(app, { a_SG: '0.65', a_CO2: '0', a_H2S: '0', a_Ps: '400', a_pc: 'standing', a_Patm: '14.696' }); assert.ok(!/Not taken/.test(box()), 'nothing is lost: no line');
    },
  },
  {
    name: 'E7.m4 gravities that cannot be: Oil & Gas Rate and Test Data Sheet', wp: 'V66G',
    run(app, assert) {
      open(app, 'oilgas'); put(app, { og_gg: '0.075', og_api: '350' }); assert.strictEqual(val(app, 'og_gg'), '0.75'); assert.strictEqual(val(app, 'og_api'), '35'); assert.match(said(app), /Gas gravity goes from 0\.5 to 1\.8/); assert.match(said(app), /API gravity has to be above 0 and at most 100/);
      store(app, 'og_gg', 0.075); assert.strictEqual(res(app, 'og_res'), 'Gas gravity must be between 0.5 and 1.8 (air = 1)'); store(app, 'og_gg', 0.75); store(app, 'og_api', 350); assert.match(res(app, 'og_res'), /^API gravity must be above 0 and no more than 100$/);
      open(app, 'testlog'); enter(app, 'tl_api', '35'); sheet(app, hours({ p: 500, hw: 50 })); enter(app, 'tl_sg', '0.07'); assert.strictEqual(val(app, 'tl_sg'), '0.65'); enter(app, 'tl_api', '350'); assert.strictEqual(val(app, 'tl_api'), '35');
      store(app, 'tl_sg', 0.07); assert.strictEqual(cell(app, 'Gas'), '—'); assert.ok(checks(app).indexOf('Rows 1–5: no gas rate. The gas gravity 0.07 must be between 0.5 and 1.8 (air = 1).') >= 0, checks(app).join(' | '));
      store(app, 'tl_sg', 0.65); store(app, 'tl_api', 350); assert.strictEqual(cell(app, 'Oil'), '—'); assert.ok(checks(app).some((t) => /The oil gravity 350 °API must be no more than 100\./.test(t)));
    },
  },
  {
    name: 'E7.m5 gascalc: Z and gravity have the limits of the other gas pages', wp: 'V66G',
    run(app, assert) {
      open(app, 'gascalc'); enter(app, 'gg_z', '8.31'); assert.match(res(app, 'gg_res'), /Z-factor must be between 0\.2 and 2/); enter(app, 'gg_z', '0.831'); assert.match(res(app, 'gg_res'), /3,580\.9 psia/);
      enter(app, 'gg_sg', '7'); assert.match(res(app, 'gg_res'), /Gas gravity must be between 0\.5 and 1\.8 \(air = 1\)/); enter(app, 'gs_z', '0.05'); assert.match(res(app, 'gs_res'), /Z-factor must be/); enter(app, 'gv_z', '9'); assert.match(res(app, 'gv_res'), /Z-factor must be/); enter(app, 'gv_z', '0.9727');
      enter(app, 'gv_sg', ''); assert.match(res(app, 'gv_res'), /38\.88/, 'an empty gravity of the velocity card is no fault'); enter(app, 'gv_p', '50'); assert.match(res(app, 'gv_res'), /\(gravity 0\.65 assumed\)/);
    },
  },
  {
    name: 'E7.m6 sepqc: no ✓ for the recombination while a bottle fails', wp: 'V66G',
    run(app, assert) {
      open(app, 'sepqc'); assert.ok(lines(app).some((l) => /^✓ Recombine the separator gas/.test(l)) || /✓ Recombine/.test(res(app, 'sq_res')));
      put(app, { sq_shr: '0.91', /* one's own rates, or the box is an example and not in the report (R4 s3); the factor counts only with Typed */ sq_bps1: '300', sq_bps2: '300', sq_bpo3: '200', sq_bpo4: '200' }); const t = res(app, 'sq_res'); assert.ok(!/✓ Recombine/.test(t)); assert.match(t, /✗ Do not recombine yet: 4 checks failed\./); assert.match(t, /Recombination GOR \(separator gas \/ separator liquid\) ?2,422\.8/, 'the number stays'); assert.match(report(app), /Do not recombine yet/);
      metric(app, true); assert.match(res(app, 'sq_res'), /✗ Do not recombine yet: 4 checks failed\./); const e = Array.from(app.$('pgBody').querySelectorAll('.wts-a')).filter((x) => /^Recombine at/.test(txt(x)))[0]; assert.match(e.className, /bad/);
    },
  },
  {
    name: 'E7.m7 testlog: the row after a reading that ran backwards gets no rate', wp: 'V66G',
    run(app, assert) {
      open(app, 'testlog'); enter(app, 'tl_api', '35'); sheet(app, hours({ p: 500, hw: 50 })); const good = cell(app, 'Oil');
      near(assert, parseFloat(good.replace(',', '')), 50 * 24 * 0.98, 0.06, '50 bbl an hour at 60 °F, BS&W 2 %');
      sheet(app, hours({ p: 500, hw: 50, oil: [1000, 1050, 110, 1150, 1200] })); assert.strictEqual(cell(app, 'Oil'), good); assert.ok(checks(app).indexOf('The oil meter runs backwards on row 3: no rate there, and none on row 4, which counts from it. Correct the reading.') >= 0, checks(app).join(' | ')); assert.match(report(app), /runs backwards on row 3/);
      const T = app.win.WTS_testlog, R = T.compute([[0, 1000], [1, 1050], [2, 110], [3, 1150], [4, 1200]].map(([t, m]) => ({ t, water: { mode: 'meter', m1_bbl: m } })), {}).rows; assert.deepStrictEqual(R.map((r) => r.water_bwpd), [null, 1200, null, null, 1200], 'the water meter too');
      metric(app, true); assert.ok(checks(app).some((t) => /runs backwards on row 3/.test(t)));
      metric(app, false);      // a meter that was set to zero runs on from its new start: the next row counts, as before
      sheet(app, hours({ p: 500, hw: 50, oil: [1000, 1050, 0, 50, 100] })); assert.strictEqual(cell(app, 'Oil'), good); assert.ok(checks(app).indexOf('The oil meter runs backwards on row 3: no rate there. Correct the reading, or leave it when the meter was set to zero.') >= 0, checks(app).join(' | '));
      const Z = T.compute([[0, 1000], [1, 1050], [2, 0], [3, 50], [4, 100]].map(([t, m]) => ({ t, water: { mode: 'meter', m1_bbl: m } })), {}).rows; assert.deepStrictEqual(Z.map((r) => r.water_bwpd), [null, 1200, null, 1200, 1200]);
    },
  },
  {
    name: 'R1 testlog: a meter reading typed far too high gives no rate, a meter set to zero after a short run counts on', wp: 'V66G',
    run(app, assert) {
      const T = app.win.WTS_testlog, F = (l) => T.compute(l.map((m, t) => ({ t, water: { mode: 'meter', m1_bbl: m } })), {}).rows.map((r) => r.water_bwpd);
      assert.deepStrictEqual(F([1000, 1050, 11000, 1150, 1200]), [null, 1200, null, null, 1200], '11000 typed for 1100');
      assert.deepStrictEqual(F([0, 45, 0, 48, 96]), [null, 1080, null, 1152, 1152], 'set to zero after one interval'); assert.deepStrictEqual(F([1000, 1050, 0, 1150, 1200]), [null, 1200, null, null, 1200], '0 for a missing reading');
      assert.deepStrictEqual(F([1000, 1050, 1049, 1100, 1150]), [null, 1200, null, null, 1200], 'a small step back takes no good row before it away');
      open(app, 'testlog'); enter(app, 'tl_api', '35'); sheet(app, hours({ p: 500, hw: 50 })); const good = cell(app, 'Oil'); sheet(app, hours({ p: 500, hw: 50, oil: [1000, 1050, 11000, 1150, 1200] })); assert.strictEqual(cell(app, 'Oil'), good);
      const say = 'The oil meter reading on row 3 is too high: the next one is lower. No rate on rows 3, 4. Correct the reading.'; assert.ok(checks(app).indexOf(say) >= 0, checks(app).join(' | ')); assert.ok(report(app).indexOf(say) >= 0);
    },
  },
  {
    name: 'R2 CO2 typed without its gravity: no ✓ for a plate, a line on AGA-3 and on the sheet; the advised gravity clears it', wp: 'V66G',
    run(app, assert) {
      const least = 0.6 * 44.01 / 28.9625 + 0.4 * 0.55; assert.ok(least > 1.13 && least < 1.14);      // the lightest gas with 60 % CO2: the rest is methane
      open(app, 'orifice'); put(app, { op_CO2: '60', op_N2: '0' }); assert.ok(!/✓/.test(res(app, 'op_res'))); assert.match(res(app, 'op_res'), /⚠ Gas gravity 0\.65 is too low for this CO2, H2S and N2: such a gas has at least 1\.14/); assert.match(report(app), /at least 1\.14/);
      put(app, { op_SG: '1.14' }); assert.ok(!/is too low for/.test(res(app, 'op_res'))); assert.match(res(app, 'op_res'), /⚠ Rich or sour gas/, 'Sutton can judge it now');
      open(app, 'aga3'); put(app, { a_CO2: '60' }); assert.match(res(app, 'a_res'), /⚠ Gas gravity 0\.65 is too low/); put(app, { a_CO2: '3' }); assert.ok(!/is too low for/.test(res(app, 'a_res')));
      const T = app.win.WTS_testlog, f = (sg, co2) => T.validate([0, 1].map((t) => ({ t, gas: { mode: 'orifice', hw_inH2O: 50, ps_psig: 500 + t, tf_F: 90 + t } })), {}, { setup: { gas: { D_in: 4.026, d_in: 2, sg, co2_pct: co2 } } }).filter((x) => x.why === 'mix').length;
      assert.deepStrictEqual([f(0.65, 60), f(1.14, 60), f(0.6, 3)], [1, 0, 0]);
    },
  },
  {
    name: 'R3 no line where nothing is wrong: 2 in schedule 80 run, light pressure rich gas, no differential, 0.5 % CO2 in Take from', wp: 'V66G',
    run(app, assert) {
      const quiet = (r, o) => { open(app, r); put(app, o); assert.deepStrictEqual(bad(app), [], r + ' ' + JSON.stringify(o)); };
      quiet('oilgas', { og_run: '1.939', og_plate: '1' }); quiet('orifice', { op_D: '1.939', op_q: '200' }); quiet('aga3', { a_pD: '1.939', a_oD: '1' }); quiet('oilgas', { og_run: '4', og_plate: '2', og_gg: '1.15', og_sp: '30', og_dp: '20' }); quiet('aga3', { a_pD: '4.026', a_oD: '2', a_SG: '1.15', a_Ps: '30' });
      quiet('oilgas', { og_gg: '0.75', og_dp: '0' }); assert.ok(!app.$('pgBody').querySelector('.wts-a.is-warn'), 'a gas rate of 0 is not in doubt');
      open(app, 'oilgas'); put(app, { og_dp: '50', og_run: '1.6', og_plate: '1' }); assert.match(res(app, 'og_res'), /⚠ The meter run is below the smallest of AGA-3, 1\.687 in/); put(app, { og_run: '4', og_plate: '3.001' }); assert.match(res(app, 'og_res'), /Beta ratio 0\.75025 is outside 0\.1 to 0\.75/, 'the figure shows why');
    },
  },
  {
    name: 'Q ordinary cases stay quiet on the metering pages', wp: 'V66G',
    run(app, assert) {
      const quiet = (r, l) => l.forEach((o) => { open(app, r); put(app, o); assert.deepStrictEqual(bad(app), [], r + ' ' + JSON.stringify(o)); assert.ok(!app.$('pgBody').querySelector('.val-error'), r + ' ' + JSON.stringify(o) + ' is worked out'); });
      quiet('oilgas', [{ og_dp: '8', og_sp: '30', og_plate: '0.75', og_run: '2.067', og_gg: '0.95', og_api: '42' }, { og_dp: '120', og_sp: '1100', og_plate: '3', og_run: '5.761', og_gg: '0.62', og_gt: '110', og_api: '22', og_ht: '90', og_sf: '1', og_mf: '0.985' }, { og_dp: '60', og_sp: '350', og_run: '4.026', og_plate: '2', og_gg: '0.85', og_api: '30', og_mf: '1.02', og_sf: '0.78' }]);
      quiet('aga3', [{ a_Ps: '60', a_dP: '20', a_SG: '0.9' }, { a_Ps: '1200', a_dP: '90', a_SG: '0.62', a_CO2: '5', a_oD: '2.5' }]);
      quiet('orifice', [{ op_q: '1500', op_P: '120', op_SG: '0.8', op_urv: '100' }, { op_q: '15000', op_P: '1000', op_D: '5.761', op_SG: '0.63', op_CO2: '6', op_H2S: '1' }]);
      quiet('gascalc', [{ gv_p: '65', gv_q: '1200', gv_d: '4.026', gg_t: '560', gg_z: '0.9', gg_sg: '0.6', gg_d: '7500' }, { gv_p: '2200', gv_q: '60000', gv_d: '3.068', gv_sg: '' }]);
      quiet('proving', [{ pv_api: '42', pv_pe: '60', pv_steel: 'ss316' }, { pv_pe: '0', pv_tpm: '0', pv_ashr: '1', pv_amf: '' }]);
      open(app, 'turbmeter'); put(app, { tm_liq: 'water', tm_mu: '0.4', tm_tf: '210', tm_p: '150', tm_qmin: '2000' }); assert.deepStrictEqual(bad(app), []);
      open(app, 'testlog'); enter(app, 'tl_api', '38'); [{ p: 60, hw: 20 }, { p: 900, hw: 90 }].forEach((o) => { sheet(app, hours(o)); assert.ok(!checks(app).some((t) => /gas rate|no oil rate|backwards/.test(t)), checks(app).join(' | ')); assert.match(cell(app, '±U95 gas'), /^±/); });
      enter(app, 'tl_sg', '0.8'); sheet(app, hours({ p: 250, hw: 50 })); assert.ok(!checks(app).some((t) => /gas rate/.test(t)), 'SG 0.8 at 250 psig');
      const T = app.win.WTS_testlog, shut0 = T.validate([0, 1, 2].map((t) => ({ t, gas: { mode: 'orifice', hw_inH2O: 0, ps_psig: 500, tf_F: 90 } })), {}, { setup: { gas: { D_in: 4.026, d_in: 2, sg: 0.65 } } }); assert.ok(!shut0.some((f) => f.code === 'GAS_RANGE'), 'no flow, no word');
    },
  },
];
