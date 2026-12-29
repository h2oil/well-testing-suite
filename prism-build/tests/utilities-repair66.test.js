// Release 6.6, lane P2, repair after the review (docs/UI-PLAN.md 5.5): faults of the new pages and the engineering corrections of Voltage Drop, Vessel, Pump Sizing, ARC Valve,
// Electrical & Pumps, Air Compressor, Generator, Fluid Properties and Cable Sizing.
//   UR1  Vessel, Electrical & Pumps, Fluid Properties: the report holds only the calculators that were used; the choice lasts and can be taken back; a refused entry is no use
//   UR2  Generator: the list of motors is saved after ×, + Add motor and Undo; Undo brings one motor back and leaves the others; focus; wrong numbers refused by name
//   UR3  an emptied field gets its value back on every page of the lane; limits of pH and gas gravity; whole number of pumps; units typed with the number
//   UR4  numbers the units layer wrote stand rounded and are stored exactly; what was typed in the shown unit stays as typed
//   UR5  D1 Voltage Drop: a current no cable of the size carries; largest cable; Cable Sizing marks the number that fails and says when none fits
//   UR6  D2 Vessel: allowable stress of the steels, stress above 20,000 psi, limit of the head formula
//   UR7  D5 Pump Sizing: vapour pressure of hot water, oil about to boil, negative and small NPSH, velocity, site pressure
//   UR8  D6 and D8 ARC valve: return above the discharge, normal flow through the valve, largest size
//   UR9  D11, D12, D13: motor current, air compressor at high pressure, generator at a high power factor
//   UR10 Fluid Properties opens at 200 °F and says when an entry is outside the data of the correlation
//   UR11 the lines of the corrections stand in the report as well and follow the unit system
'use strict';
const F = require('./_ui63-frame'), WP = 'V66P2';
const go = (app, r) => { app.hook.nav(r); app.flush(1200); };
const enter = (app, id, v) => { const e = typeof id === 'string' ? app.$(id) : id; if (e.tagName === 'SELECT') { e.value = v; e.dispatchEvent(new app.win.Event('change', { bubbles: true })); } else { F.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); } app.flush(50); };
const put = (app, o) => Object.keys(o).forEach((id) => { const e = app.$(id); if (e.tagName === 'SELECT') e.value = o[id]; else app.win.WTS_units.applyCanonical(e, o[id]) === null && (e.value = String(o[id])); ['input', 'change'].forEach((t) => e.dispatchEvent(new app.win.Event(t, { bubbles: true }))); app.flush(50); });
const shown = (app, id) => app.win.WTS_units.displayValue(app.$(id));
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const row = (app, res, label) => { const y = Array.from(app.$(res).querySelectorAll('.rrow')).filter((r) => !r.classList.contains('wts-pane-off')).find((r) => text(r.querySelector('.rl')).indexOf(label) === 0); return y ? text(y.querySelector('.rv')) : null; };
const says = (app, k) => (k ? text(k.querySelector('.pgk-say')) : text(app.find('.pgk-say')));
const said = (app) => text(Array.from(app.findAll('.wts-ue')).pop());
const model = (app) => app.win.WTS_reportModel.page({});
const titles = (app) => { const m = model(app); return Array.from(m.inputs, (s) => s.title).concat(Array.from(m.results, (s) => s.title)); };
const notes = (app) => { const m = model(app), l = []; Array.from(m.results).concat(Array.from(m.inputs)).forEach((s) => s.items.forEach((i) => { if (i.type === 'note') l.push(i.text); })); return l.join(' | '); };
const word = (app, k) => app.find('[data-fl=' + k + '] .pk-not');
const words = (app, k) => { const n = word(app, k); return n.hidden ? '' : text(n); };
const NOT = 'typical values, not in the report', OUT = 'take out of the report';

module.exports = [
  {
    name: 'UR1 only the calculators that were used are printed; the choice lasts over a page change and can be taken back', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'vessel'); assert.deepStrictEqual(titles(app), ['Cylindrical Shell — ASME', 'Shell Wall Thickness'], 'nothing used: the first'); assert.strictEqual(words(app, 'head'), NOT); assert.strictEqual(app.storage.getItem('wts_report_cards'), null, 'opening writes nothing');
      enter(app, 'vs_p', '900'); assert.deepStrictEqual(titles(app), ['Cylindrical Shell — ASME', 'Shell Wall Thickness']); assert.strictEqual(words(app, 'shell'), ''); enter(app, 'vh_e', '7'); assert.match(said(app), /Joint efficiency|Power factor|goes from|has to be/); assert.strictEqual(words(app, 'head'), NOT, 'a refused entry is no use');
      enter(app, 'vh_p', '900'); assert.deepStrictEqual(titles(app), ['Cylindrical Shell — ASME', '2:1 Elliptical Head — ASME', 'Shell Wall Thickness', 'Head Wall Thickness']);
      go(app, 'elec'); enter(app, 'mp_d', '6.25'); app.win.WTS_a11y.decimalComma(true); app.win.WTS_report.fingerprintSync(); assert.ok(titles(app).some((t) => /Pump Output/.test(t)), 'a typical value typed on purpose counts, also when the page draws itself again (fingerprint with the decimal comma on)'); app.win.WTS_a11y.decimalComma(false); app.win.document.dispatchEvent(new app.win.CustomEvent('wts:project-new'));
      go(app, 'elec'); enter(app, 'el_kw2', '75'); assert.deepStrictEqual(titles(app).slice(0, 1), ['kW ↔ HP Conversion']); assert.ok(!titles(app).some((t) => /Motor|Pump/.test(t)), titles(app).join()); enter(app, 'mp_d', '6'); assert.ok(titles(app).some((t) => /Pump Output/.test(t)) && !titles(app).some((t) => /Motor/.test(t)));
      enter(app, 'el_hp', ''); assert.match(said(app), /Horsepower needs a number/); assert.strictEqual(shown(app, 'el_kw2'), '75', 'a refused horsepower moves nothing');
      go(app, 'fluid'); enter(app, 'fp_sg', '0.86'); assert.strictEqual(titles(app).filter((t) => /Corrected/.test(t)).length, 0); assert.strictEqual(words(app, 'api'), NOT);
      app.click(word(app, 'bp')); app.flush(30); assert.strictEqual(words(app, 'bp'), OUT); assert.match(text(app.find('.wts-msg')), /Bubble Point Pressure Estimation is in the report now/); go(app, 'home'); go(app, 'fluid'); assert.strictEqual(words(app, 'bp'), OUT, 'still in after a page change'); assert.ok(titles(app).some((t) => /Bubble Point Results/.test(t)));
      app.click(word(app, 'bp')); app.flush(30); assert.strictEqual(words(app, 'bp'), NOT); assert.ok(!titles(app).some((t) => /Bubble/.test(t))); assert.match(text(app.find('.wts-msg')), /is out of the report/); assert.strictEqual(app.storage.getItem('wts_report_cards'), null, 'nothing is left behind');
      app.click(word(app, 'bp')); app.flush(30); app.win.document.dispatchEvent(new app.win.CustomEvent('wts:project-new')); app.storage.removeItem('wts_report_cards'); go(app, 'home'); go(app, 'fluid'); assert.strictEqual(words(app, 'bp'), NOT, 'nothing of the last project');
    },
  },
  {
    name: 'UR2 Generator: motors are saved after ×, + Add motor and Undo; Undo leaves what was entered since; focus and refusals', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, L = () => Array.from(W._genMotors, (m) => m.kw + m.method + m.qty).join(' '), rec = () => { const r = JSON.parse(app.storage.getItem('wts_page_gensz') || 'null'); return r && r.x ? r.x.motors.map((m) => m.kw + m.method + m.qty).join(' ') : null; }, rows = () => app.$('gs_motors').children, undo = () => { app.click(Array.from(app.findAll('.wts-msg button')).find((x) => text(x) === 'Undo')); app.flush(1000); };
      go(app, 'gensz'); assert.strictEqual(L(), '30dol1 15sd2'); const x = rows()[0].querySelector('button'); x.focus(); app.click(x); app.flush(1000); assert.strictEqual(rec(), '15sd2', 'saved'); assert.strictEqual(W.document.activeElement, rows()[0].querySelector('button'), 'focus on the row that moved up'); undo(); assert.strictEqual(rec(), '30dol1 15sd2');
      app.click(rows()[1].querySelector('button')); app.flush(50); app.click(app.find('.pk-mot .pgk-add')); app.flush(1000); assert.strictEqual(rec(), '30dol1 10dol1', 'a new motor is saved without an entry'); enter(app, rows()[1].querySelector('input'), '37'); const u = Array.from(app.findAll('.wts-msg button')).find((b) => text(b) === 'Undo'); assert.ok(u); app.click(u); app.flush(1000); assert.strictEqual(L(), '30dol1 15sd2 37dol1', 'one motor back, the new one stays'); assert.strictEqual(rec(), L()); assert.match(row(app, 'gs_res', 'Running Load'), /^147 kW/);
      const kw = rows()[0].querySelectorAll('input')[0], q = rows()[0].querySelectorAll('input')[1];
      enter(app, kw, ''); assert.match(said(app), /Motor 1 needs a rating in kW/); assert.strictEqual(kw.value, '30'); enter(app, kw, '-5'); assert.match(said(app), /Motor 1: the rating has to be 0 kW or more/); assert.strictEqual(kw.value, '30'); enter(app, q, '2.7'); assert.match(said(app), /Motor 1: the quantity is a whole number/); assert.strictEqual(q.value, '1'); assert.strictEqual(L(), '30dol1 15sd2 37dol1'); assert.ok(row(app, 'gs_res', 'Standard Size'));
      [2, 1, 0].forEach((i) => { const b = rows()[i].querySelector('button'); b.focus(); app.click(b); app.flush(50); }); assert.strictEqual(rows().length, 0); assert.match(text(W.document.activeElement), /Add motor/); assert.strictEqual(app.$('gs_motors').closest('.card').querySelectorAll('.pk-kw').length, 1);
      app.click(app.find('.pk-mot .pgk-add')); app.flush(50); assert.strictEqual(rows()[0].querySelector('input').getAttribute('data-find'), 'Motors: kW, start method, quantity');
    },
  },
  {
    name: 'UR3 an emptied field gets its value back everywhere; limits, whole numbers and units typed with the number', wp: WP,
    run(app, assert) {
      app.flush(5); const kept = [];
      ['fluid', 'gaspvt', 'scale', 'vessel', 'pumpsz', 'arc', 'aircomp', 'gensz', 'cablesz', 'vdrop', 'elec', 'analogsig'].forEach((r) => { go(app, r); Array.from(app.$('pgBody').querySelectorAll('input[type=number][id]')).filter((e) => !e.closest('.rp-skip.wts-pane-off')).map((e) => e.id).forEach((id) => { const was = shown(app, id); if (was === '') return; enter(app, id, ''); if (shown(app, id) !== was || !/needs a (whole )?number/.test(said(app))) kept.push(r + ' ' + id + ' ' + shown(app, id)); }); assert.ok(!app.$('pgBody').querySelector('.val-error'), r); });
      assert.deepStrictEqual(kept, []);
      go(app, 'scale'); enter(app, 'sc_ph', '12'); assert.match(said(app), /pH, measured goes from 3 to 11/); assert.strictEqual(shown(app, 'sc_ph'), '6.8'); go(app, 'gaspvt'); enter(app, 'gp_sg', '4'); assert.match(said(app), /Gas gravity goes from 0.55 to 3/);
      go(app, 'elec'); enter(app, 'mp_n', '2.5'); assert.match(said(app), /Number of pumps needs a whole number, 1 to 6/); assert.strictEqual(shown(app, 'mp_n'), '2');
      go(app, 'analogsig'); const R = (t) => app.$('as_val').__wtsEntry.read(t); assert.strictEqual(R('12 mA').value, 12); assert.match(R('5 V').error, /This field is in mA/); assert.ok(R('12 m').partial); app.win.WTS_units.setSystem('imperial'); enter(app, 'as_type', 'V'); assert.strictEqual(R('5 V').value, 5); assert.strictEqual(R('5 volts').value, 5); assert.match(R('5 mA').error, /This field is in V/); enter(app, 'as_type', 'PV'); assert.strictEqual(R('1750').value, 1750); assert.match(R('5 mA').error, /A process value has no unit here/);
    },
  },
  {
    name: 'UR4 numbers the units layer wrote stand rounded, the stored value stays exact; a number typed in the shown unit stays as typed after a page change', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; go(app, 'pumpsz'); const all = () => ['ps_hs', 'ps_ls', 'ps_hd', 'ps_ld'].map((i) => shown(app, i)).join(' '), st = (i) => F.stored(app, app.$(i)); assert.strictEqual(all(), '6.562 65.62 32.81 328.1'); assert.strictEqual(['ps_hs', 'ps_ls', 'ps_hd', 'ps_ld'].map(st).join(' '), '2 20 10 100');
      W.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(all(), '2 20 10 100'); assert.strictEqual(shown(app, 'ps_vp'), '13.79'); assert.strictEqual(st('ps_vp'), '2'); W.WTS_units.setSystem('imperial'); app.flush(50); assert.strictEqual(all(), '6.562 65.62 32.81 328.1'); assert.strictEqual(st('ps_hs'), '2');
      enter(app, 'ps_hs', '6.5617'); assert.strictEqual(shown(app, 'ps_hs'), '6.5617', 'a typed number stays as typed'); go(app, 'home'); go(app, 'pumpsz'); assert.strictEqual(shown(app, 'ps_hs'), '6.5617', 'also after a page change'); W.WTS_units.setSystem('metric'); go(app, 'arc'); assert.strictEqual(shown(app, 'av_qmin'), '79.49'); assert.strictEqual(st('av_qmin'), '500'); assert.match(row(app, 'av_res', 'Recirc Flow'), /^3\.31 m³\/h/);
    },
  },
  {
    name: 'UR5 Voltage Drop names a current the cable cannot carry; Cable Sizing marks the number that fails and says when nothing fits', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'vdrop'); assert.ok(!/⚠/.test(says(app))); assert.match(text(app.$('vd_res')), /Current not checked here: Cable Sizing says whether the cable carries 80 A/);
      put(app, { vd_i: 60, vd_l: 20, vd_mm: '2.5' }); assert.strictEqual(row(app, 'vd_res', 'Voltage Drop'), '16.79 V'); assert.match(row(app, 'vd_res', 'Drop %'), /^4\.05 %/); assert.match(says(app), /^⚠ 60 A is more than a 2\.5 mm² multi-core copper cable carries even in free air \(about 33 A\)/); assert.match(notes(app), /60 A is more than/);
      put(app, { vd_ins: 'pvc' }); assert.match(says(app), /about 26 A/); put(app, { vd_ins: 'xlpe', vd_i: 33, vd_mm: '2.5' }); assert.ok(!/⚠/.test(says(app))); put(app, { vd_con: 'al', vd_mm: '16', vd_i: 85 }); assert.match(says(app), /16 mm² multi-core aluminium cable carries even in free air \(about 81 A\)/);
      put(app, { vd_con: 'cu', vd_mm: '300', vd_i: 80, vd_l: 1828.8 }); assert.match(says(app), /⚠ The drop of 6\.23 % is just over the limit of 5%: take two cables side by side/); put(app, { vd_mm: '240', vd_l: 1400 }); assert.match(says(app), /take the next larger cable/);
      go(app, 'cablesz'); const line = (n) => Array.from(app.$('cs_res').querySelectorAll('tr')).find((r) => text(r.cells[0]) === String(n)); put(app, { cs_i: 61 }); assert.strictEqual(text(line(16).cells[1]), '60.9'); assert.ok(line(16).cells[1].classList.contains('pk-bad')); assert.ok(!line(16).cells[3].classList.contains('pk-bad')); assert.ok(line(6).cells[3].classList.contains('pk-bad')); assert.ok(!app.$('cs_res').querySelector('tr[style*="600"] .pk-bad'));
      put(app, { cs_i: 600 }); assert.match(says(app), /^✗ No cable of the list fits\. The largest, 300 mm², carries 348 A here and loses 2\.55 %\. Lay three cables side by side: set Cables together to 3 and type 200 A, the current of each\./); put(app, { cs_i: 50, cs_l: 9000 }); assert.match(says(app), /Shorten the run or raise the voltage/); assert.strictEqual(app.find('.pgk-col').getAttribute('data-find'), 'Table of cable sizes');
    },
  },
  {
    name: 'UR6 Vessel: allowable stress of the usual steels, a stress above them, and the limit of the head formula', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'vessel'); const card = (k) => app.find('[data-fl=' + k + ']'); assert.ok(!/SA-/.test(text(app.$('pgSub')))); ['shell', 'head'].forEach((k) => assert.match(text(card(k).querySelector('.vs-steel')), /SA-516 Gr\.70: 20,000 psi\. SA-285 Gr\.C: 15,700 psi/)); assert.strictEqual(row(app, 'vs_res', 'Min Wall (with CA)').split(' (')[0], '2.2132 in'); assert.ok(!/⚠|✗/.test(text(app.$('pgBody'))));
      put(app, { vs_s: 70000 }); assert.match(says(app, card('shell')), /⚠ More than SA-516 Gr\.70 is allowed \(20,000 psi\)/); put(app, { vs_s: 20000 }); assert.ok(!/⚠/.test(says(app, card('shell')))); assert.match(row(app, 'vs_res', 'Min Wall (with CA)'), /^1\.9404 in/); put(app, { vh_s: 25000 }); assert.match(says(app, card('head')), /⚠ More than SA-516/);
      put(app, { vh_s: 17500, vh_p: 6737 }); assert.ok(!/✗/.test(says(app, card('head')))); put(app, { vh_p: 15000 }); assert.match(says(app, card('head')), /✗ Outside the thin-wall limits \(P > 0\.385·S·E\): this formula does not hold/); assert.match(row(app, 'vh_res', 'Min Wall (without CA)'), /^19\.8/); assert.match(notes(app), /Outside the thin-wall limits/);
      app.win.WTS_units.setSystem('metric'); app.flush(50); assert.match(text(card('shell').querySelector('.vs-steel')), /SA-516 Gr\.70: 137,895 kPa/);
    },
  },
  {
    name: 'UR7 Pump Sizing says what the numbers mean for the suction side', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'pumpsz'); const N = () => row(app, 'ps_res', 'NPSHa'); assert.match(N(), /^171\.48 ft \(52\.27 m\)/); assert.match(says(app), /⚠ Oil straight from a separator or a fresh tank boils at the pressure there, 64\.7 psia\. The NPSH available is then 1\.2 ft \(0\.36 m\)\. Enter that vapour pressure or a measured one: 2 psia is only the start value/); assert.match(says(app), /⚠ The liquid runs at 6\.3 ft\/s\. Usual limits: 5 ft\/s in a suction line, 15 ft\/s in a discharge line/); assert.match(text(app.$('ps_res')), /NPSHa \(with the vapour pressure you entered\)/);
      put(app, { ps_vp: 64.7 }); assert.match(N(), /\(0\.36 m\)/); assert.match(says(app), /⚠ NPSH available is below 10 ft \(3 m\), a rule of thumb/); assert.ok(!/fresh tank boils/.test(text(app.$('pgBody'))));
      put(app, { ps_liq: 'water', ps_mu: 0.3, ps_ps: 0, ps_vp: 2, ps_t: 40 }); assert.match(N(), /\(9\.79 m\)/); assert.ok(!/Pure water/.test(says(app))); put(app, { ps_t: 95 }); assert.match(N(), /\(9\.79 m\)/); assert.match(says(app), /⚠ Pure water at 203 °F has a vapour pressure of 12\.3 psia, you entered 2 psia\. With 12\.3 psia the NPSH available is 8\.\d ft \(2\.6 m\)/); assert.ok(!/you entered\)/.test(text(app.$('ps_res').querySelector('.rrow:nth-last-child(4)'))));
      put(app, { ps_vp: 20 }); assert.match(says(app), /^✗ NPSH available is negative: the liquid boils before it reaches the pump/); assert.match(text(app.find('.pgk-now')), /^NPSHa/); assert.match(notes(app), /NPSH available is negative/); put(app, { ps_q: 20000, ps_vp: 2, ps_t: 40 }); assert.match(says(app), /a larger suction line and a larger discharge line/);
      put(app, { ps_q: 5000 }); app.win.WTS_baseConditions.patm.set(12.2); app.flush(20); assert.match(N(), /\(8\.03 m\)|\(8\.0\d m\)/); assert.match(row(app, 'ps_res', 'Atmospheric pressure'), /12\.200 psia/);
    },
  },
  {
    name: 'UR8 ARC valve: a return above the discharge protects nothing; the normal flow goes through the valve; the largest size says so', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'arc'); assert.strictEqual(row(app, 'av_res', 'Valve size for the recirculation flow'), '1.5"'); assert.match(row(app, 'av_res', 'Normal flow through this size'), /^33\.1 m³\/h, 23 ft\/s \(7 m\/s\)/); assert.match(says(app), /⚠ The whole normal flow also goes through this valve: 33\.1 m³\/h is .*7 m\/s\) in 1\.5"\. Ask the maker .* or take 3", where it is 6\.3 ft\/s \(1\.9 m\/s\)/);
      ['500', '440'].forEach((p) => { put(app, { av_ret: p }); assert.match(says(app), new RegExp('^✗ The bypass returns at ' + p + ' psig, but the pump gives only 440 psig at minimum flow: nothing goes through the bypass')); assert.strictEqual(row(app, 'av_res', 'Protection Severity'), null); assert.strictEqual(row(app, 'av_res', 'Valve size'), null); }); assert.match(text(app.find('.pgk-now')), /nothing flows back/); assert.match(notes(app), /the pump is not protected/);
      put(app, { av_ret: 400 }); assert.strictEqual(row(app, 'av_res', 'Bypass'), '40 psi'); assert.strictEqual(row(app, 'av_res', 'Protection Severity'), 'Normal'); put(app, { av_qmin: 499, av_qn: 50000 }); assert.match(says(app), /70 m\/s\) in 1\.5".*or take 8"/); put(app, { av_qn: 1000 }); assert.ok(!/⚠/.test(says(app))); assert.match(row(app, 'av_res', 'Normal flow'), /1\.4 m\/s/);
      put(app, { av_qn: 90000, av_qmin: 30000 }); assert.match(says(app), /^✗ 198\.7 m³\/h of recirculation flow is above the largest size of the list, 12" \(130 m³\/h\): take two valves/);
    },
  },
  {
    name: 'UR9 motor current, air compressor above plant air, generator at a high power factor', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'elec'); assert.strictEqual(row(app, 'el_res', 'Full Load Current'), '150 Amps'); assert.match(text(app.$('el_res')), /100 kW is taken as power from the supply.*divide it by the efficiency/); put(app, { el_v: 460, el_pf: 0.85, el_kw: 93.25 }); assert.strictEqual(row(app, 'el_res', 'Full Load Current'), '137.7 Amps'); assert.match(text(app.$('el_res')), /93\.25 kW is taken/); assert.match(notes(app), /93\.25 kW is taken/);
      go(app, 'aircomp'); const t = () => row(app, 'ac_res', 'Compressor Type'); put(app, { ac_q: 149, ac_p: 3000 }); assert.strictEqual(t(), 'Multi-stage reciprocating or booster'); assert.match(says(app), /⚠ Type and receiver are rules for plant air .* Check both with the supplier for 3,000 psig/); put(app, { ac_p: 200 }); assert.strictEqual(t(), 'Rotary Screw'); assert.match(says(app), /⚠/); put(app, { ac_p: 125 }); assert.strictEqual(t(), 'Rotary Screw'); assert.ok(!/⚠/.test(says(app)));
      app.win._genMotors = app.toWin([{ kw: 30, method: 'dol', qty: 1 }, { kw: 15, method: 'sd', qty: 2 }]); go(app, 'gensz'); const g = (l) => row(app, 'gs_res', l); assert.strictEqual(g('Standard Size'), '350 kVA (280 kW at pf 0.8)'); assert.strictEqual(g('Full Load Current at 301.7 kVA'), '362.9 A @ 480V'); assert.strictEqual(g('Rated current of the 350 kVA set'), '421 A');
      put(app, { gs_pf: 1 }); assert.strictEqual(g('Worst-Case'), '352 kVA'); assert.match(g('Recommended'), /^290\.4 kVA/); assert.match(g('Standard Size'), /^300 kVA/); put(app, { gs_nm: 856 }); assert.strictEqual(g('Standard Size'), '2000 kVA (1,600 kW at pf 0.8)'); assert.strictEqual(g('Rated current of the 2000 kVA set'), '2,406 A'); put(app, { gs_nm: 2400 }); assert.match(says(app), /^✗ 4,059 kVA is above the largest set of the list, 2000 kVA/); assert.strictEqual(g('Rated current'), null);
    },
  },
  {
    name: 'UR10 Fluid Properties opens at 200 °F and says when an entry is outside the data of the correlation', wp: WP,
    run(app, assert) {
      app.flush(5); go(app, 'fluid'); const c = (k) => says(app, app.find('[data-fl=' + k + ']')); assert.strictEqual(shown(app, 'bp_rt'), '200'); assert.match(row(app, 'bp_res', 'Bubble Point Pressure'), /^977\.3 psia/); assert.ok(!/⚠/.test(c('bp') + c('sf')));
      put(app, { bp_rt: 440 }); assert.match(c('bp'), /⚠ Outside the data of the Standing correlation: reservoir temperature 440 °F \(data 100 °F to 258 °F\)/); assert.strictEqual(words(app, 'bp'), NOT, 'the start value of earlier releases is no entry of the user'); put(app, { bp_gor: 2000, bp_rt: 200 }); assert.match(c('bp'), /GOR 2,000 SCF\/BBL/); put(app, { sf_st: 80, sf_api: 70 }); assert.match(c('sf'), /separator temperature 80 °F .* oil gravity 70 °API/);
    },
  },
  {
    name: 'UR11 Metric: the lines of the corrections name no Field unit', wp: WP,
    run(app, assert) {
      app.flush(5); app.win.WTS_units.setSystem('metric'); const bad = /\b(psig?|psia|°F|ft)\b|ft\/s/, all = () => Array.from(app.findAll('.pgk-say')).map(text).join(' ');
      go(app, 'pumpsz'); put(app, { ps_liq: 'water', ps_ps: 0, ps_t: 95 }); assert.match(all(), /95 °C.*84\.\d kPa\(a\)/); assert.ok(!bad.test(all()), all()); go(app, 'arc'); assert.ok(/m\/s/.test(all()) && !bad.test(all()), all()); put(app, { av_ret: 500 }); assert.match(all(), /3,447 kPa\(g\)/); assert.ok(!bad.test(all()), all());
      go(app, 'aircomp'); put(app, { ac_p: 3000 }); assert.ok(/20,684 kPa\(g\)/.test(all()) && !bad.test(all()), all()); go(app, 'vessel'); put(app, { vs_s: 30000 }); assert.ok(/137,895 kPa/.test(all()) && !bad.test(all()), all()); go(app, 'fluid'); put(app, { bp_rt: 300, sf_st: 80 }); assert.ok(/°C/.test(all()) && !bad.test(all()), all());
    },
  },
];
