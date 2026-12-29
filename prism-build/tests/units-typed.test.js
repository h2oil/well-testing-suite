// Fault-fix release, lane H: a value typed with its unit ("150 bar" in a psig field) and the exact value in both unit systems.
// 6.1.1: a number field dropped the letters, so "150 bar" was stored as 150 psig without a word; a Metric value looked at in Imperial was
// stored as the rounded number (15000 kPa(g) = 2175.56521184 psig came back as 2175.6 = 15000.2 kPa(g)).
// Known answers are worked out by hand from 1 psi = 6.89476 kPa (the factor of the unit layer; bar = 100 kPa), 14.696 psi atmosphere, °F = °C·1.8 + 32,
// 1 scf = 0.0283168 Sm³, 1 bbl = 0.158987 m³, 1 ft = 0.3048 m.
//   UT1  the reader: units × quantities            UT2  every own unit name of the unit layer is read back as itself, in both systems
//   UT3  refused in words (M / MM / k, another quantity, gauge on a difference, digit groups that do not fit)
//   UT4  "150 bar" key by key: nothing of it stays in the field before Enter, then the same stored record, result and report as 2175.56521184 typed
//   UT5  Esc, and Enter without a change, write nothing      UT6  gauge / absolute with the page's own atmosphere, and it is said
//   UT7  Metric page: psi typed; a °C difference has no 32   UT8  gas: basis named; Nm³; the 15 °C basis
//   UT9  decimal comma on / off                              UT10 range check in the typed unit
//   UT11 fractions and 64ths                                 UT12 a browser that lets letters in: the last good value comes back, in words
//   UT13 fields without a unit tag: fixed units (PRiSM, Flare, Heater, Pump Sizing, Separator Handling), number only elsewhere
//   UT14 exact value: Metric → Imperial → Metric, reload, project record, calculation   UT15 the wheel scrolls the page
//   UT16 paste                                               UT17 leaving with the mouse; a text that cannot be read holds the click
//   UT18 text and list fields, typed digits, 1.5e3: as before; the last unit is remembered on this device
//   UT19 iPhone app: 16 px text, 44 px buttons, clear of the notch and the home indicator
//   UT20 "- 10", "9-5/8": the characters the browser holds back are in the box     UT21 a comma that is no thousands comma, with 1,5 off
//   UT22 a way out: Cancel, the second click, a box that stays in the window       UT23 the box in a full-screen layer; Esc and Tab stay in it
//   UT24 "164 " in 64ths; the unit buttons after 10³ Sm³/d; Unit Conversions: 10 MM and 20 m3/h      UT25 Esc puts the marks back
//   UT28 feet and inches in one entry, by hand 5 ft 6 in = 5.5 ft, 1 ft 2 1/2 in = 14.5 in
//   UT26 a number typed again is the typed one; a small value reads as it is calculated              UT27 words; a touch screen
'use strict';

const WP = 'V62FH';
const near = (assert, a, b, m, rel) => assert.ok(Math.abs(a - b) <= (rel || 1e-9) * Math.max(1e-9, Math.abs(b)), (m || '') + ': ' + a + ' against ' + b);
const box = (app) => app.find('.wts-ue');
const boxIn = (app) => app.find('.wts-ue input');
const boxText = (app) => { const r = app.find('.wts-ue-r'); return r ? r.textContent : ''; };
// keys as a browser sends them: beforeinput, and only when it is not stopped the character and 'input'
function type(app, el, text) {
  const doc = app.document, W = app.win;
  if (doc.activeElement !== el) el.focus();
  for (const ch of String(text)) {
    const t = doc.activeElement && doc.activeElement.localName === 'input' ? doc.activeElement : el;
    const ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ch;
    t.dispatchEvent(ev);
    if (!ev.defaultPrevented) { t.value = String(t.value) + ch; t.dispatchEvent(new W.InputEvent('input', { bubbles: true })); }
  }
}
// the same as a browser really does it: text that is no number yet ("-", "9-", "1.500.") reads '' and is "bad input"
function typeReal(app, el, text) {
  const W = app.win, NUM = /^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/; let raw = String(el.value);
  el.focus();
  if (!Object.prototype.hasOwnProperty.call(el, 'validity')) Object.defineProperty(el, 'validity', { configurable: true, get: () => ({ badInput: el._bad === true }) });
  for (const ch of String(text)) {
    const inBox = boxIn(app), t = inBox || el, ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ch;
    t.dispatchEvent(ev);
    if (ev.defaultPrevented) continue;
    if (inBox) t.value += ch; else { raw += ch; el._bad = !NUM.test(raw); t.value = el._bad ? '' : raw; }
    t.dispatchEvent(new W.InputEvent('input', { bubbles: true }));
  }
  el._bad = false;
}
function paste(app, el, text) {
  const W = app.win, ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertFromPaste'; ev.data = text;
  el.dispatchEvent(ev);
  return ev.defaultPrevented;
}
const clear = (app, el) => { const W = app.win, ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'deleteContentBackward'; ev.data = null; el.focus(); el.dispatchEvent(ev); el.value = ''; el.dispatchEvent(new W.InputEvent('input', { bubbles: true })); };
const canon = (app, id) => app.win.WTS_units.readInput(id);
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(500); };
const rec = (app, key) => JSON.parse(app.storage.getItem(key) || '{}');
const page = (app, route) => { app.win.WTS_pageAutosave.flush(); return rec(app, 'wts_page_' + route).f || {}; };
const open = (app, route) => { app.flush(5); app.hook.nav(route); app.flush(500); };

module.exports = [
  {
    name: 'UT1 the reader: pressures, temperatures, lengths, rates and volumes in the units of the field',
    wp: WP,
    run(app, assert) {
      const P = app.win.WTS_units.parseEntry;
      const T = [
        ['pressureG', '150 bar', 15000 / 6.89476], ['pressureG', '150bar', 15000 / 6.89476], ['pressureG', '150 BAR(G)', 15000 / 6.89476], ['pressureG', '150 barg', 15000 / 6.89476],
        ['pressureG', '15 MPa', 15000 / 6.89476], ['pressureG', '15000 kPa', 15000 / 6.89476], ['pressureG', '100 kg/cm2', 9806.65 / 6.89476], ['pressureG', '2000 psi', 2000], ['pressureG', '2000 psig', 2000], ['pressureG', '2000#', NaN],
        ['pressureG', '10 bara', 1000 / 6.89476 - 14.696], ['pressureG', '2014.696 psia', 2000], ['pressureA', '100 psig', 114.696], ['pressureA', '10 bar', 1000 / 6.89476], ['pressureA', '10 barg', 1000 / 6.89476 + 14.696],
        ['pressure', '5 bar', 500 / 6.89476], ['pressureSmall', '100 mbar', 100 / 2.49089, 2e-3],
        ['temperature', '60 °C', 140], ['temperature', '60C', 140], ['temperature', '60 deg C', 140], ['temperature', '333.15 K', 140], ['temperature', '140F', 140], ['temperature', '-40 C', -40],
        ['length', '3000 m', 3000 / 0.3048], ['length', '9842.5 ft', 9842.5], ['length', '30 cm', 0.3 / 0.3048], ['lengthSmall', '100 mm', 100 / 25.4], ['lengthSmall', '9 5/8 in', 9.625], ['lengthSmall', '9-5/8"', 9.625], ['lengthSmall', '7/8', 0.875],
        ['liquidRate', '100 m3/d', 100 / 0.158987], ['liquidRate', '100 m³/d', 100 / 0.158987], ['liquidRate', '5 m3/h', 120 / 0.158987], ['liquidRate', '100 STB/D', 100], ['liquidRate', '2 bpm', 2880], ['liquidRate', '10 gpm', 14400 / 42],
        ['volume', '10 m3', 10 / 0.158987], ['volume', '420 gal', 10], ['viscosity', '1.5 mPa.s', 1.5], ['gor', '100 m3/m3', 100 * 0.158987 / 0.0283168, 2e-4], ['densityLiquid', '1.2 SG', 1.2 * 0.999016 / 0.119826, 1e-5],
        ['gasRate', '283 10³ Sm³/d', 283 / 28.3168], ['gasRate', '283 e3m3/d', 283 / 28.3168], ['gasRate', '10 MMscf/d', 10], ['gasRate', '5000 mscfd', 5], ['gasRateSmall', '5 MMscfd', 5000], ['gasRateSmall', '283168 m3/d', 10000],
        ['time', '90 min', 1.5], ['time', '2 d', 48], ['windSpeed', '10 m/s', 10 / 0.44704, 1e-5],
      ];
      T.forEach(([cat, text, want, tol]) => {
        const r = P(cat, text);
        if (isNaN(want)) { assert.ok(r.error, text + ' is refused'); return; }
        assert.ok(!r.error, cat + ' "' + text + '": ' + r.error);
        near(assert, r.value, want, cat + ' "' + text + '"', tol || 1e-6);
      });
      // the bare number is the field's own unit
      assert.strictEqual(P('pressureG', '1500').value, 1500);
      // "150" / "150 b" on the way to "150 bar" is not an error yet
      assert.ok(P('pressureG', '150 b').partial, '"150 b" is a beginning');
      assert.deepStrictEqual(Array.from(app.win.WTS_units.entryUnits('pressureG'), (x) => x.unit), ['psig', 'bar(g)', 'kPa(g)', 'MPa(g)', 'kg/cm²(g)', 'psia', 'bar(a)', 'kPa(a)']);
      assert.strictEqual(app.win.WTS_units.entryUnits('sg').length, 0, 'no unit list for a specific gravity');
    },
  },
  {
    name: 'UT2 every unit name the layer itself writes (92 quantities, both systems) is read as itself: 7 of it gives 7 · factor',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units, bad = []; let n = 0;
      [['imperial', false], ['metric', false], ['metric', true]].forEach(([sys, c15]) => {
        if (c15) U.gasBasis.set('15C');
        for (const cat of Object.keys(U.CATEGORIES)) {
          const lab = U.CATEGORIES[cat][sys].label; if (!lab) continue;
          for (const text of ['7 ' + lab, (/^\d/.test(lab) ? '7 ' : '7') + lab /* a unit that starts with a digit needs its space */, '7 ' + lab.toUpperCase().replace('MSCF', 'MSCF')]) {
            if (/^7 (MPA·S|MMBTU|MJ|KJ)/.test(text) && text !== '7 ' + lab) continue;   // upper case would change M/m there; the exact spelling is tested
            const r = U.parseEntry(cat, text), want = U.convertCategory(7, cat, sys, 'imperial'); n++;
            if (r.error || !(Math.abs(r.value - want) <= 1e-9 * Math.max(1e-12, Math.abs(want)))) bad.push(cat + ' "' + text + '" → ' + (r.error || r.value) + ' want ' + want);
          }
        }
        if (c15) U.gasBasis.set('scf');
      });
      assert.ok(n > 500, n + ' names read');
      assert.deepStrictEqual(bad, []);
    },
  },
  {
    name: 'UT3 what cannot be read is refused in words: M / MM / k with the two readings, another quantity, (a) on a difference, digit groups, two numbers',
    wp: WP,
    run(app, assert) {
      const P = app.win.WTS_units.parseEntry;
      const no = (cat, text, re) => { const r = P(cat, text); assert.ok(r.error && r.value === undefined, cat + ' "' + text + '" must be refused, got ' + JSON.stringify(r)); assert.ok(!re || re.test(r.error), text + ': ' + r.error); return r; };
      [['gasRate', '5 M', ['MSCFD', 'MMSCFD']], ['gasRate', '5 k'], ['gasRate', '5 Mm3/d'], ['gasRate', '5 kscm/d'], ['gasRateSmall', '5 MM']].forEach(([c, t, want]) => {
        const r = no(c, t); assert.strictEqual(r.choices.length, 2, t + ': two readings'); if (want) assert.deepStrictEqual(Array.from(r.choices, (x) => x.unit), want);
      });
      no('pressure', '5 barg', /does not tell gauge from absolute/); no('pressure', '5 psia', /does not tell gauge/);
      no('pressureG', '60 °C'); no('temperature', '5 bar'); no('length', '5 bbl'); no('pressureG', 'abc'); no('pressureG', '150 xyz', /xyz/); no('pressureG', ''); no('pressureG', 'bar');
      no('pressureG', '1.500,5 bar'); no('pressureG', '1.500,5'); no('pressureG', '12 13 14'); no('pressureG', '12 13 bar'); no('pressureG', '1,5 bar', /does not fit the number format/);
      assert.ok(!P('pressureG', '1,500.5 psi').error, 'groups that fit are read'); assert.strictEqual(P('pressureG', '1,500.5 psi').value, 1500.5);
    },
  },
  {
    name: 'UT4 "150 bar" typed in Upstream Pressure (psig): the field keeps its value until Enter, then 2,175.57 shown and 2175.56521184 stored; result, record and report as if that psig value had been typed',
    wp: WP,
    run(app, assert) {
      // the report of the page; the input itself reads as it is shown (2175.57 psig), everything else must be equal
      const read = (a) => { const d = a.win.WTS_pageResults(); return JSON.stringify([d.inputs, d.results]).replace(/"value":"2175\.5\d+","number":2175\.5\d+|"value":"2175\.5\d+"/, '"value":"P1"'); };
      open(app, 'choke');
      const el = app.el('c_P1'), was = String(el.value);
      clear(app, el); type(app, el, '150 bar');
      assert.ok(box(app), 'the box opened'); assert.strictEqual(app.document.activeElement, boxIn(app)); assert.strictEqual(boxIn(app).value, '150 bar');
      assert.strictEqual(String(el.value), was, 'the field holds the value from before the edit while the box is open');
      assert.ok(/^= 2,175\.57 psig/.test(boxText(app)), boxText(app)); assert.ok(/read as bar\(g\)/.test(boxText(app)), boxText(app));
      app.flush(500);
      assert.strictEqual(String(page(app, 'choke').c_P1), was, 'nothing of it is saved before Enter');
      app.key(boxIn(app), 'Enter');
      assert.ok(!box(app), 'the box closed'); assert.strictEqual(app.document.activeElement, el, 'the focus is back in the field');
      assert.strictEqual(String(el.value), '2175.57'); near(assert, canon(app, 'c_P1'), 15000 / 6.89476, 'canonical', 1e-11);
      assert.strictEqual(el.getAttribute('title'), 'entered as 150 bar(g)');
      app.flush(500); assert.strictEqual(page(app, 'choke').c_P1, '2175.56521184', 'autosave holds all digits');
      app.click(app.find('[onclick*="calcChoke("]')); app.flush(500);
      const r1 = app.el('c_res').textContent, legacy = JSON.stringify(rec(app, 'wts_choke')), rep = read(app); assert.ok(/"value":"P1"/.test(rep) && rep.length > 1500, 'a report with the input in it');
      app.input('c_P1', '2175.56521184'); assert.strictEqual(el.getAttribute('title'), null, 'the note goes with a new number');
      app.click(app.find('[onclick*="calcChoke("]')); app.flush(500);
      assert.strictEqual(app.el('c_res').textContent, r1, 'same results'); assert.ok(r1.length > 100);
      assert.strictEqual(JSON.stringify(rec(app, 'wts_choke')), legacy, 'same stored record'); assert.strictEqual(page(app, 'choke').c_P1, '2175.56521184');
      assert.strictEqual(read(app), rep, 'same report, apart from how the input itself is written'); assert.strictEqual(app.findAll('.wts-ue').length, 0);
    },
  },
  {
    name: 'UT5 Esc brings back the value from before the edit ("60 °C" must not leave 60); openEntry shows the present value in a unit and Enter without a change writes nothing',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'), was = String(el.value), U = app.win.WTS_units; let n = 0;
      clear(app, el); type(app, el, '60 b'); assert.ok(box(app));
      app.key(boxIn(app), 'Escape');
      assert.ok(!box(app)); assert.strictEqual(String(el.value), was); assert.strictEqual(app.document.activeElement, el);
      ['input', 'change'].forEach((t) => el.addEventListener(t, () => { n++; }));
      assert.strictEqual(U.openEntry(el), true); assert.ok(/psig|bar/.test(boxIn(app).value), boxIn(app).value);
      Array.from(app.findAll('.wts-ue-u button')).find((b) => b.textContent === 'kPa(g)').click();
      assert.ok(/kPa\(g\)$/.test(boxIn(app).value), 'the present value in the unit clicked: ' + boxIn(app).value);
      app.key(boxIn(app), 'Enter');
      assert.strictEqual(n, 0, 'no event, nothing written'); assert.strictEqual(String(el.value), was); near(assert, canon(app, 'c_P1'), +was, 'exact');
      // the same with another number is written
      U.openEntry(el); boxIn(app).value = '104 bar'; boxIn(app).dispatchEvent(new app.win.InputEvent('input', { bubbles: true })); app.key(boxIn(app), 'Enter');
      near(assert, canon(app, 'c_P1'), 10400 / 6.89476, '104 bar', 1e-11); assert.ok(n >= 2, 'input and change');
    },
  },
  {
    name: 'UT6 gauge and absolute: the page\'s own atmosphere is used and named, else the site setting, else 14.696 psia',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const enter = (id, t) => { app.win.WTS_units.openEntry(app.el(id), t); const s = boxText(app); app.key(boxIn(app), 'Enter'); return s; };
      let s = enter('c_P1', '10 bara'); near(assert, canon(app, 'c_P1'), 1000 / 6.89476 - 14.696, 'standard', 1e-9); assert.ok(/14\.696 psi atmosphere/.test(s), s);
      app.input('c_patm', '12.2');
      s = enter('c_P1', '10 bara'); near(assert, canon(app, 'c_P1'), 1000 / 6.89476 - 12.2, 'atmosphere of the page', 1e-9); assert.ok(/12\.2 psi atmosphere \(this page\)/.test(s), s);
      s = enter('c_P1', '100 psig'); assert.strictEqual(canon(app, 'c_P1'), 100); assert.ok(!/atmosphere/.test(s), 'no atmosphere in it: ' + s);
      // a page without its own field: the site setting
      app.win.WTS_baseConditions.patm.set(13.1); open(app, 'flowline');
      const id = app.find('#pgBody input[data-wts-unit-cat="pressureG"]').id; assert.ok(id);
      s = enter(id, '10 bara'); near(assert, canon(app, id), 1000 / 6.89476 - 13.1, 'site atmosphere', 1e-9); assert.ok(/site setting/.test(s), s);
      app.win.WTS_baseConditions.patm.set(null);
    },
  },
  {
    name: 'UT7 Metric page: psig typed into a kPa(g) field stores exactly that psig; a temperature difference in °C is ·1.8 without 32',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); metric(app, true);
      const U = app.win.WTS_units, el = app.el('c_P1');
      clear(app, el); type(app, el, '2000 psi'); app.key(boxIn(app), 'Enter');
      assert.strictEqual(canon(app, 'c_P1'), 2000); assert.strictEqual(String(el.value), String(Math.round(2000 * 6.89476 * 10) / 10));
      metric(app, false); assert.strictEqual(String(el.value), '2000'); assert.strictEqual(canon(app, 'c_P1'), 2000);
      assert.strictEqual(U.parseEntry('tempDelta', '10 °C').value, 18); assert.strictEqual(U.parseEntry('tempDiff', '10 K').value, 18); assert.strictEqual(U.parseEntry('temperature', '10 °C').value, 50);
    },
  },
  {
    name: 'UT8 gas: the box names the standard conditions; Nm³ is at 0 °C; with the 15 °C basis an Sm³ is the 15 °C one',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units, P = U.parseEntry;
      const a = P('gasRateSmall', '1000 Sm3/d'); near(assert, a.value, 1000 / 28.3168, 'Sm³ on the scf basis', 1e-6); assert.ok(/same standard conditions as the scf/.test(a.basisNote), a.basisNote);
      const n = P('gasRateSmall', '1000 Nm3/d'); assert.ok(/0 °C/.test(n.basisNote), n.basisNote);
      near(assert, n.value, 1000 / 28.316846592 * (288.7055556 / 273.15) * (101.325 / 101.3253529), 'Nm³ at 0 °C → scf at 60 °F', 1e-4);
      U.gasBasis.set('15C');
      const b = P('gasRateSmall', '1000 Sm3/d'); assert.ok(/15 °C/.test(b.basisNote), b.basisNote); near(assert, b.value / a.value, 288.7055556 / 288.15, '15 °C basis', 2e-4);
      near(assert, P('gasRateSmall', '1000 Nm3/d').value, n.value, 'Nm³ does not move with it', 1e-9);
      U.gasBasis.set('scf');
      assert.ok(!P('liquidRate', '100 m3/d').basisNote, 'no gas note on a liquid');
    },
  },
  {
    name: 'UT9 decimal comma: read by the setting of the app, in the box and with a unit',
    wp: WP,
    run(app, assert) {
      const P = app.win.WTS_units.parseEntry, dc = app.win.WTS_a11y;
      assert.ok(P('pressureG', '1,5 bar').error, 'comma off: refused, not 15');
      assert.ok(dc && typeof dc.decimalComma === 'function', 'the setting exists');
      dc.decimalComma(true); app.flush(20);
      near(assert, P('pressureG', '1,5 bar').value, 150 / 6.89476, '1,5 bar', 1e-9); near(assert, P('pressureG', '1.500,5 psi').value, 1500.5, '1.500,5');
      dc.decimalComma(false); app.flush(20);
      near(assert, P('pressureG', '1.5 bar').value, 150 / 6.89476, '1.5 bar', 1e-9);
    },
  },
  {
    name: 'UT10 the range of a field is checked in its own unit and said in the unit typed; the box stays open',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'); el.setAttribute('min', '0'); el.setAttribute('max', '1000'); const was = String(el.value);
      app.win.WTS_units.openEntry(el, '100 bar');
      assert.ok(/takes 68\.9476 bar\(g\) or less/.test(boxText(app)), boxText(app));
      app.key(boxIn(app), 'Enter'); assert.ok(box(app), 'still open'); assert.strictEqual(String(el.value), was);
      boxIn(app).value = '60 bar'; boxIn(app).dispatchEvent(new app.win.InputEvent('input', { bubbles: true })); app.key(boxIn(app), 'Enter');
      assert.ok(!box(app)); near(assert, canon(app, 'c_P1'), 6000 / 6.89476, '60 bar', 1e-11);
    },
  },
  {
    name: 'UT11 fractions: 9 5/8 in a diameter; 42/64 and 0.5 in in a field of 64ths',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units, P = U.parseEntry;
      assert.strictEqual(P('lengthSmall', '9 5/8').value, 9.625); assert.strictEqual(P('lengthSmall', '13 3/8"').value, 13.375);
      assert.ok(P('lengthSmall', '1 5/0').error); assert.ok(P('pressureG', '1/2 bar').error || Math.abs(P('pressureG', '1/2 bar').value - 50 / 6.89476) < 1e-9);
      app.flush(5);
      const id = app.document.createElement('div'); id.className = 'fg-item'; id.innerHTML = '<label>Choke Size (64ths)</label><input type="number" id="zz64" value="20">'; app.hook.page() || app.hook.nav('home'); app.el('pgBody').appendChild(id);
      U.openEntry(app.el('zz64'), '42/64 in'); assert.ok(/^= 42\/64 in/.test(boxText(app)), boxText(app)); app.key(boxIn(app), 'Enter'); assert.strictEqual(String(app.el('zz64').value), '42');
      U.openEntry(app.el('zz64'), '0.5 in'); app.key(boxIn(app), 'Enter'); assert.strictEqual(String(app.el('zz64').value), '32');
    },
  },
  {
    name: 'UT12 a browser that lets letters into the field (it then reports "bad input"): the last good value comes back with a note, and nothing is stored',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'), was = String(el.value), W = app.win;
      el.focus();
      const ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = '1'; el.dispatchEvent(ev);   // the edit starts
      el.value = ''; Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: true } });
      el.dispatchEvent(new W.InputEvent('input', { bubbles: true })); app.change(el);
      assert.strictEqual(String(el.value), was, 'the last good value'); assert.ok(/could not be read/.test(app.find('.wts-ue').textContent), app.find('.wts-ue').textContent);
      delete el.validity; app.flush(500); assert.strictEqual(canon(app, 'c_P1'), +was);
      app.fire(app.document.body, 'mousedown'); assert.ok(!app.find('.wts-ue'), 'the note goes with the next click');
    },
  },
  {
    name: 'UT13 fields without a unit tag: PRiSM, Flare, Heater, Pump Sizing and Separator Handling convert to their fixed unit; others take the number only and say in which unit',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      const set = (id, t) => { const e = app.el(id); assert.ok(e, id); assert.ok(U.openEntry(e, t), id + ' opens'); const s = boxText(app); app.key(boxIn(app), 'Enter'); if (box(app)) { app.key(boxIn(app), 'Escape'); return { s }; } return { v: +app.el(id).value, s }; };
      open(app, 'flare'); const kept = (id, t) => { set(id, t); return +U.storedNow(app.el(id)); };      // 6.6: these fields stand in the unit of the header and keep the fixed unit in the record
      near(assert, kept('fl_flow', '283.168 e3m3/d'), 10, 'Flare gas rate, MMSCFD', 1e-5); near(assert, kept('fl_W', '20 mph'), 8.9408, 'wind m/s', 1e-5); near(assert, kept('fl_H', '100 ft'), 30.48, 'flare height m', 1e-6); near(assert, kept('fl_Ta', '100 F'), 37.77778, 'ambient °C', 1e-5); near(assert, +app.el('fl_W').value, 20, 'mph on the screen', 1e-6);
      open(app, 'heater'); near(assert, set('ih_ti', '50 F').v, 50, 'heater inlet: °F on the screen since 6.6', 1e-6); near(assert, +U.storedNow(app.el('ih_ti')), 10, 'and °C in the record', 1e-6);
      open(app, 'pumpsz'); near(assert, set('ps_hs', '10 ft').v, 10, 'pump suction head: ft on the screen since 6.6', 1e-6); near(assert, +U.storedNow(app.el('ps_hs')), 3.048, 'and m in the record', 1e-6);
      open(app, 'sephand'); near(assert, kept('sh_t', '140 F'), 60, 'separator °C', 1e-6);
      app.openPRiSM(); app.flush(500); app.gotoTab(2); app.flush(500);
      const pi = app.el('prism_well_pi'); if (pi) near(assert, set('prism_well_pi', '300 bara').v, 30000 / 6.89476, 'PRiSM pi psia', 1e-6);
      const h = app.el('prism_well_h'); if (h) near(assert, set('prism_well_h', '10 m').v, 32.80840, 'PRiSM h ft', 1e-6);
      assert.ok(pi && h, 'the PRiSM well fields are there');
      app.win.PRiSM_gotoStep(2); app.flush(300); assert.ok(app.el('prism_fp_tp'), 'step 2'); near(assert, set('prism_fp_tp', '2 d').v, 48, 'producing time h', 1e-9);
      // no known unit: the number only, the label says which
      open(app, 'chem'); const q = app.el('ch_q'); q.removeAttribute('data-wts-unit-cat'); const was = String(q.value), r = set('ch_q', '100 m3/d');
      assert.ok(/^Type the number only: this field is in BPD\.$/.test(r.s), r.s); assert.strictEqual(String(q.value), was);
      assert.strictEqual(set('ch_q', '100 BPD').v, 100, 'its own unit after the number is fine');
    },
  },
  {
    name: 'UT14 the exact value stays in both unit systems: 15000 kPa(g) looked at in Imperial is still 15000 kPa(g); saved, reloaded and calculated with all digits',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); metric(app, true); app.input('c_P1', '15000'); app.flush(500);
      const want = 15000 / 6.89476;
      near(assert, canon(app, 'c_P1'), want, 'stored', 1e-11);
      metric(app, false);
      assert.strictEqual(String(app.el('c_P1').value), '2175.6', 'shown in Imperial'); near(assert, canon(app, 'c_P1'), want, 'still exact in Imperial', 1e-11);
      near(assert, +page(app, 'choke').c_P1, want, 'autosave', 1e-11);
      metric(app, true); assert.strictEqual(String(app.el('c_P1').value), '15000', 'back in Metric (6.1.1: 15000.2)');
      metric(app, false);
      for (let i = 0; i < 6; i++) metric(app, i % 2 === 0);
      near(assert, canon(app, 'c_P1'), want, 'after six more switches', 1e-11);
      // reload in Imperial, then Metric
      app.flush(500); const b = app.reload(); open(b, 'choke');
      assert.strictEqual(String(b.el('c_P1').value), '2175.565'); near(assert, canon(b, 'c_P1'), want, 'after a reload', 1e-11);
      metric(b, true); assert.strictEqual(String(b.el('c_P1').value), '15000');
      // typed over: the exact value of before is gone
      metric(b, false); b.input('c_P1', '2175.57'); near(assert, canon(b, 'c_P1'), 2175.57, 'typed 2175.57 is 2175.57', 1e-12); assert.strictEqual(canon(b, 'c_P1') === want, false);
      // a value typed in Imperial has no second value: exactly as before
      b.input('c_P1', '1500'); b.flush(500); assert.strictEqual(page(b, 'choke').c_P1, '1500');
    },
  },
  {
    name: 'UT15 the wheel over a focused number field leaves the number alone and scrolls the page; Ctrl + wheel (zoom) is not touched; an unfocused field has no listener',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'), was = String(el.value), W = app.win, doc = app.document;
      const wheel = (o) => { const ev = new W.WheelEvent('wheel', Object.assign({ bubbles: true, cancelable: true, deltaY: 120 }, o)); el.dispatchEvent(ev); return ev; };
      assert.strictEqual(wheel().defaultPrevented, false, 'not focused: the browser scrolls by itself');
      const root = doc.scrollingElement || doc.documentElement, sc = { top: 0 };
      Object.defineProperty(root, 'scrollHeight', { configurable: true, value: 3000 }); Object.defineProperty(root, 'clientHeight', { configurable: true, value: 800 });
      Object.defineProperty(root, 'scrollTop', { configurable: true, get: () => sc.top, set: (v) => { sc.top = v; } });
      el.focus();
      const ev = wheel(); assert.strictEqual(ev.defaultPrevented, true, 'the number must not step'); assert.strictEqual(String(el.value), was);
      if (doc.documentElement === root || doc.scrollingElement === root) assert.strictEqual(sc.top, 120, 'the page moved by the turn');
      wheel({ deltaY: 3, deltaMode: 1 }); assert.strictEqual(sc.top, 216, 'three lines more');
      assert.strictEqual(wheel({ ctrlKey: true }).defaultPrevented, false, 'zoom stays with the browser');
      el.blur(); assert.strictEqual(wheel().defaultPrevented, false, 'listener gone with the focus');
    },
  },
  {
    name: 'UT16 paste: "150 bar", a value with tabs, groups that do not fit; a plain number goes in as ever',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'), was = String(el.value); el.focus();
      assert.strictEqual(paste(app, el, '1500.5'), false, 'a plain number is left to the browser'); assert.ok(!box(app));
      assert.strictEqual(paste(app, el, ' 150 bar\n'), true); assert.strictEqual(boxIn(app).value, '150 bar'); app.key(boxIn(app), 'Enter'); near(assert, canon(app, 'c_P1'), 15000 / 6.89476, 'pasted', 1e-11);
      app.input('c_P1', was);
      ['12\t13\n14\t15', '1.500,5'].forEach((t) => { el.focus(); assert.strictEqual(paste(app, el, t), true, JSON.stringify(t)); assert.ok(app.find('.wts-ue-r').classList.contains('bad'), boxText(app)); app.key(boxIn(app), 'Escape'); assert.strictEqual(String(el.value), was, JSON.stringify(t) + ' stores nothing'); });
    },
  },
  {
    name: 'UT17 a click elsewhere sets the value before it acts (Calculate uses it); a text that cannot be read keeps the box and that click does nothing; another page closes the box',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'), btn = app.find('[onclick*="calcChoke("]'), W = app.win, was = String(el.value);
      const press = (t) => { const down = new W.MouseEvent('mousedown', { bubbles: true, cancelable: true }); t.dispatchEvent(down); const c = new W.MouseEvent('click', { bubbles: true, cancelable: true }); t.dispatchEvent(c); app.flush(50); return { down, c }; };
      W.WTS_units.openEntry(el, '150 zz'); const before = app.el('c_res').textContent, r = press(btn);      // 6.6: the result stands there on opening
      assert.ok(box(app), 'the box stays'); assert.ok(r.c.defaultPrevented && r.down.defaultPrevented, 'the click is held'); assert.strictEqual(app.el('c_res').textContent, before); assert.strictEqual(String(el.value), was);
      boxIn(app).value = '150 bar'; boxIn(app).dispatchEvent(new W.InputEvent('input', { bubbles: true }));
      press(btn);
      assert.ok(!box(app)); near(assert, canon(app, 'c_P1'), 15000 / 6.89476, 'set by the click', 1e-11);
      app.click(btn); app.flush(50); assert.ok(app.el('c_res').textContent.length > 100); near(assert, +rec(app, 'wts_choke').c_P1, 15000 / 6.89476, 'calculated with it', 1e-11);
      W.WTS_units.openEntry(el, '99 bar'); app.hook.nav('aga3'); app.flush(50); assert.ok(!box(app), 'closed with its page');
    },
  },
  {
    name: 'UT18 digits, sign, point, comma and 1.5e3 are typed as ever; text and list fields are not touched; the last unit per quantity is remembered on this device only',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const el = app.el('c_P1'); clear(app, el); type(app, el, '-1.5e3'); assert.ok(!box(app)); assert.strictEqual(String(el.value), '-1.5e3'); app.change(el);
      const txt = app.document.createElement('input'); txt.type = 'text'; app.el('pgBody').appendChild(txt); type(app, txt, '10 bar, 20'); assert.ok(!box(app)); assert.strictEqual(txt.value, '10 bar, 20');
      app.win.WTS_units.openEntry(el, '100 bar'); app.key(boxIn(app), 'Enter');
      assert.deepStrictEqual(JSON.parse(app.storage.getItem('wtspref_entry_unit')), { pressureG: 'bar(g)' });
      app.win.WTS_units.openEntry(el); assert.strictEqual(boxIn(app).value, '100 bar(g)', 'opens in the last unit'); app.key(boxIn(app), 'Escape');
      const file = app.win.WTS_project && app.win.WTS_project.collect ? JSON.stringify(app.win.WTS_project.collect()) : ''; assert.ok(!/wtspref_entry_unit/.test(file), 'not in a project');
    },
  },
  {
    name: 'UT19 iPhone app: the rule for the box (16 px text so that the page does not zoom, 44 px targets, safe area) and the box above its field when the home indicator is in the way',
    wp: WP,
    run(app, assert) {
      const css = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8'), rule = (sel) => { const i = css.indexOf('html.ios-app ' + sel + ' {'); assert.ok(i > 0, sel); return css.slice(i, css.indexOf('}', i)); };
      ['left', 'right', 'top', 'bottom'].forEach((k) => assert.ok(rule('.wts-ue').indexOf('safe-area-inset-' + k) > 0, k)); assert.ok(/font-size: 16px/.test(rule('.wts-ue input')) && /min-height: 44px/.test(rule('.wts-ue input'))); assert.ok(/min-height: 44px/.test(rule('.wts-ue button')));
      open(app, 'choke'); app.resize(390, 844);
      const el = app.el('c_P1'), G = app.win, gcs = G.getComputedStyle, ins = { '--ue-st': '47px', '--ue-sb': '34px' };
      el.getBoundingClientRect = () => ({ left: 29, right: 361, top: 560, bottom: 598, width: 332, height: 38 });
      G.getComputedStyle = (e, p) => { const c = gcs.call(G, e, p); if (e && String(e.className).indexOf('wts-ue') !== -1) { const g = c.getPropertyValue; c.getPropertyValue = (n) => ins[n] || g.call(c, n); } return c; };
      G.WTS_units.openEntry(el, '150 bar'); const b = box(app); b.getBoundingClientRect = () => ({ left: 0, top: 0, right: 300, bottom: 215, width: 300, height: 215 });
      boxIn(app).dispatchEvent(new G.InputEvent('input', { bubbles: true }));
      // below the field it would end at 598 + 4 + 215 = 817, in the last 34 + 8 px: it goes above, 560 − 215 − 4 = 341
      assert.strictEqual(b.style.getPropertyValue('--ue-y'), '341px'); assert.strictEqual(b.style.getPropertyValue('--ue-x'), '29px');
      ins['--ue-sb'] = '0px'; boxIn(app).dispatchEvent(new G.InputEvent('input', { bubbles: true })); assert.strictEqual(b.style.getPropertyValue('--ue-y'), '602px', 'without an inset it fits below');
      app.key(boxIn(app), 'Escape'); G.getComputedStyle = gcs;
    },
  },
  {
    name: 'UT20 the characters a browser holds back are not lost: "- 10" is -10, "- 10 C" is 14 °F, "- 5 bar" is negative, "9-5/8" opens as typed',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const T = app.el('c_T'), P = app.el('c_P1');
      clear(app, T); typeReal(app, T, '- 10'); assert.strictEqual(boxIn(app).value, '- 10'); app.key(boxIn(app), 'Enter'); assert.strictEqual(canon(app, 'c_T'), -10, '- 10');
      clear(app, T); typeReal(app, T, '- 10 C'); app.key(boxIn(app), 'Enter'); near(assert, canon(app, 'c_T'), 14, '- 10 C');
      clear(app, P); typeReal(app, P, '- 5 bar'); assert.ok(!boxText(app) || /= -72\.5188/.test(boxText(app)) || /or more/.test(boxText(app)), boxText(app)); app.key(boxIn(app), 'Escape');
      const p = app.win.WTS_units.parseEntry; near(assert, p('pressureG', '- 5 bar').value, -500 / 6.89476, '- 5 bar'); near(assert, p('temperature', '− 10').value, -10, 'a real minus sign');
      clear(app, T); typeReal(app, T, '-10'); assert.ok(!box(app), 'typed in one piece: no box'); assert.strictEqual(String(T.value), '-10'); app.change(T);
      const d = app.document.createElement('div'); d.className = 'fg-item'; d.innerHTML = '<label>Pipe OD (in)</label><input type="number" id="zzod" value="">'; app.el('pgBody').appendChild(d); app.win.WTS_units.tagInput('zzod', 'lengthSmall');
      typeReal(app, app.el('zzod'), '9-5/8'); assert.strictEqual(boxIn(app).value, '9-5/8'); assert.ok(/= 9\.625 in/.test(boxText(app)), boxText(app)); app.key(boxIn(app), 'Enter'); assert.strictEqual(+app.el('zzod').value, 9.625);
    },
  },
  {
    name: 'UT21 the 1,5 option off: "1,5" and "150,5 bar" are refused in words with one button for the other reading; "1,500" and "12,000,000" are grouped numbers; with the option on nothing opens',
    wp: WP,
    run(app, assert) {
      open(app, 'choke');
      const P = app.el('c_P1'), was = String(P.value), btns = () => app.findAll('.wts-ue-u button').map((b) => b.textContent);
      const fresh = (t) => { clear(app, P); typeReal(app, P, t); };
      fresh('1,'); assert.strictEqual(boxIn(app).value, '1,'); assert.ok(/Go on with the number/.test(boxText(app)) && app.find('.wts-ue-r').classList.contains('part'), boxText(app));
      typeReal(app, P, '5'); assert.ok(/“1,5” does not fit the number format 1,234\.5\. The decimal comma is switched on under Numbers in the Units menu\./.test(boxText(app)), boxText(app)); assert.deepStrictEqual(Array.from(btns()), ['Take it as 1.5']);
      app.key(boxIn(app), 'Enter'); assert.ok(box(app), 'refused'); assert.strictEqual(String(P.value), was); app.findAll('.wts-ue-u button')[0].click(); assert.ok(!box(app)); assert.strictEqual(String(P.value), '1.5'); assert.strictEqual(canon(app, 'c_P1'), 1.5);
      fresh('1,500'); assert.ok(/= 1,500 psig/.test(boxText(app)), boxText(app)); app.key(boxIn(app), 'Enter'); assert.strictEqual(String(P.value), '1500');
      const p = app.win.WTS_units.parseEntry; assert.strictEqual(p('pressureG', '12,000,000').value, 12000000);
      [['12,75', '12.75'], ['150,5 bar', '150.5 bar'], ['1.500,5 bar', '1500.5 bar'], ['0,500', '0.500'], ['-0,5', '-0.5'], [',5', '0.5']].forEach(([t, want]) => { const e = p('pressureG', t); assert.ok(e.error, t); assert.deepStrictEqual(Array.from(e.choices, (c) => c.text), [want], t); });
      assert.ok(p('pressureG', '1,50,000').error && !p('pressureG', '1,50,000').choices, 'no other reading to offer');
      fresh('150,5 bar'); assert.strictEqual(boxIn(app).value, '150,5 bar'); app.findAll('.wts-ue-u button')[0].click(); near(assert, canon(app, 'c_P1'), 15050 / 6.89476, '150.5 bar', 1e-11);
      P.focus(); assert.strictEqual(paste(app, P, '1,5'), true, 'pasted'); assert.deepStrictEqual(Array.from(btns()), ['Take it as 1.5']); app.key(boxIn(app), 'Escape'); near(assert, canon(app, 'c_P1'), 15050 / 6.89476, 'the value from before', 1e-11);
      ['1,500', '0,500'].forEach((t, i) => { let put = null; app.document.execCommand = (c, u, v) => { put = v; return true; }; P.focus(); const ev = new app.win.Event('paste', { bubbles: true, cancelable: true }); ev.clipboardData = { getData: () => t }; P.dispatchEvent(ev); assert.strictEqual(put, i ? null : '1500', 'pasted ' + t + (i ? ': no thousand, left to the box' : '')); });
      // a field that takes the number only
      app.hook.nav('gensz'); app.flush(300); const g = app.el('gs_nm'); clear(app, g); typeReal(app, g, '12,5'); app.findAll('.wts-ue-u button')[0].click(); assert.strictEqual(String(g.value), '12.5');
      app.win.WTS_a11y.decimalComma(true); app.flush(50); const h = app.el('gs_nm'); clear(app, h); const ev = new app.win.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ','; h.dispatchEvent(ev); assert.ok(!ev.defaultPrevented && !box(app), 'option on: as before'); app.win.WTS_a11y.decimalComma(false); app.flush(50);
    },
  },
  {
    name: 'UT22 there is always a way out: Cancel, or a second click elsewhere, which keeps the old value and says so; the box stays in the window when its field is scrolled away',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); const W = app.win, el = app.el('c_P1'), was = String(el.value), btn = app.find('[onclick*="calcChoke("]');
      const press = (t) => { const a = new W.MouseEvent('mousedown', { bubbles: true, cancelable: true }); t.dispatchEvent(a); const c = new W.MouseEvent('click', { bubbles: true, cancelable: true }); t.dispatchEvent(c); app.flush(50); return c.defaultPrevented; };
      W.WTS_units.openEntry(el, '500 lb'); assert.strictEqual(press(btn), true, 'first click held'); assert.ok(boxIn(app));
      assert.strictEqual(press(btn), false, 'the second one goes through'); assert.ok(!boxIn(app), 'closed'); assert.ok(app.el('c_res').textContent.length > 100, 'Calculate ran'); assert.strictEqual(String(el.value), was);
      W.WTS_units.openEntry(el, '35 b'); press(btn); boxIn(app).value = '35 bb'; assert.strictEqual(press(btn), true, 'a changed text is looked at again'); const down = new W.MouseEvent('mousedown', { bubbles: true, cancelable: true }); app.document.body.dispatchEvent(down);
      assert.ok(/“35 bb” was not set: the value is still /.test(app.find('.wts-ue').textContent), app.find('.wts-ue').textContent); app.fire(app.document.body, 'mousedown'); assert.ok(!box(app));
      W.WTS_units.openEntry(el, ''); app.findAll('.wts-ue-f button').filter((b) => b.textContent === 'Cancel')[0].click(); assert.ok(!box(app)); assert.strictEqual(String(el.value), was);
      app.resize(1280, 720); el.getBoundingClientRect = () => ({ left: 300, right: 600, top: -965, bottom: -929, width: 300, height: 36 });
      W.WTS_units.openEntry(el, '35 b'); const b = box(app); b.getBoundingClientRect = () => ({ left: 0, top: 0, right: 300, bottom: 200, width: 300, height: 200 }); app.document.dispatchEvent(new W.Event('scroll')); assert.strictEqual(b.style.getPropertyValue('--ue-y'), '8px', 'above the window: at its top');
      el.getBoundingClientRect = () => ({ left: 300, right: 600, top: 2000, bottom: 2036, width: 300, height: 36 }); app.document.dispatchEvent(new W.Event('scroll')); assert.strictEqual(b.style.getPropertyValue('--ue-y'), String(720 - 200 - 8) + 'px', 'below the window: at its foot');
      app.key(boxIn(app), 'Escape');
    },
  },
  {
    name: 'UT23 the box opens inside the layer its field is in (full screen, aria-modal dialog); Esc closes the box only; a box whose panel is gone holds no click',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); const W = app.win, D = app.document, lay = D.createElement('div'); lay.id = 'zzlay'; lay.setAttribute('role', 'dialog'); lay.setAttribute('aria-modal', 'true'); lay.innerHTML = '<div id="zzpan"><label>Min (psig)<input type="number" id="zzmin" value="3"></label></div>'; D.body.appendChild(lay);
      let esc = 0; const onKey = (e) => { if (e.key === 'Escape') esc++; }; D.addEventListener('keydown', onKey, true);
      typeReal(app, app.el('zzmin'), ' b'); assert.strictEqual(box(app).parentNode, lay, 'in the layer'); assert.ok(/Type the number only: this field is in psig\./.test(boxText(app)), boxText(app));
      app.key(boxIn(app), 'Escape'); assert.ok(!box(app)); assert.strictEqual(esc, 0, 'the layer does not hear the Esc of the box'); app.key(app.el('zzmin'), 'Escape'); assert.strictEqual(esc, 1, 'its own it does');
      const inner = D.createElement('div'); inner.innerHTML = '<input type="number" id="zzfs" aria-label="Max">'; D.body.appendChild(inner); Object.defineProperty(D, 'fullscreenElement', { configurable: true, value: inner }); typeReal(app, app.el('zzfs'), '1 b'); assert.strictEqual(box(app).parentNode, inner, 'in the full-screen element'); delete D.fullscreenElement;
      inner.parentNode.removeChild(inner); const c = new W.MouseEvent('mousedown', { bubbles: true, cancelable: true }); D.body.dispatchEvent(c); assert.ok(!c.defaultPrevented, 'gone with its panel'); assert.strictEqual(W.WTS_units.openEntry(app.el('c_P1'), '2 bar'), true, 'and a new one opens'); app.key(boxIn(app), 'Escape');
      D.removeEventListener('keydown', onKey, true); lay.parentNode.removeChild(lay);
    },
  },
  {
    name: 'UT24 "164 " stays 164 in a field of 64ths; the unit buttons after 10³ Sm³/d keep the number; Unit Conversions refuses 10 MM and 5 M and reads 20 m3/h of a liquid as liquid',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units, P = U.parseEntry;
      [['164 ', 164], ['1.64 ', 1.64], ['164', 164], ['20 64', 20], ['20/64', 20], ['20 64ths', 20], ['1/2 in', 32]].forEach(([t, v]) => near(assert, P('size64', t).value, v, JSON.stringify(t)));
      open(app, 'choke'); clear(app, app.el('c_s1') || app.el('c_P1'));
      const el = app.document.createElement('div'); el.className = 'fg-item'; el.innerHTML = '<label>Gas (MMSCFD)</label><input type="number" id="zzg" value="1">'; app.el('pgBody').appendChild(el); U.tagInput('zzg', 'gasRate');
      const pick = (u) => app.findAll('.wts-ue-u button').filter((b) => b.textContent === u)[0].click();
      U.openEntry(app.el('zzg'), '283 '); pick('10³ Sm³/d'); assert.strictEqual(boxIn(app).value, '283 10³ Sm³/d'); near(assert, app.findAll('.wts-ue').length, 1); pick('MSCFD'); assert.strictEqual(boxIn(app).value, '283 MSCFD'); app.key(boxIn(app), 'Enter'); near(assert, canon(app, 'zzg'), 0.283, 'MSCFD', 1e-9);
      app.hook.nav('units'); app.flush(300); const said = (t) => { U.openEntry(app.el('uc_val'), t); const s = boxText(app); return s; }, tab = (n) => { app.findAll('#pgBody .tab-btn').filter((b) => b.textContent === n)[0].click(); app.flush(20); };
      tab('Gas Flow Rate'); assert.ok(/“MM” can be read in more than one way/.test(said('10 MM')), boxText(app)); assert.deepStrictEqual(app.findAll('.wts-ue-u button').map((b) => b.textContent).join(), 'MMSCF/D'); app.key(boxIn(app), 'Escape');
      assert.ok(/more than one way/.test(said('5 M'))); pick('MSCF/D'); app.key(boxIn(app), 'Enter'); assert.deepStrictEqual([String(app.el('uc_val').value), app.el('uc_from').value], ['5', 'MSCF/D']);
      tab('Liquid Flow Rate'); said('20 m3/h'); app.key(boxIn(app), 'Enter'); assert.deepStrictEqual([app.find('#pgBody .tab-btn.active').textContent, app.el('uc_from').value], ['Liquid Flow Rate', 'm3/hr']); app.el('uc_to').value = 'BPD'; app.change(app.el('uc_to'));
      near(assert, +String(app.el('uc_res').value).replace(/,/g, ''), 480 / 0.158987294928, '20 m³/h = 480 m³/d in BPD', 1e-6);
      assert.ok(/not a unit of this page/.test(said('20 ft3/h'))); app.key(boxIn(app), 'Escape'); said('5 MMscfd'); assert.ok(/opens Gas Flow Rate/.test(boxText(app)), boxText(app)); app.key(boxIn(app), 'Escape');
    },
  },
  {
    name: 'UT25 Esc brings the value back and with it the marks: the result of the same inputs is not "out of date"; a mark from an earlier edit stays',
    wp: WP,
    run(app, assert) {
      app.flush(5); require('./_ui63-frame').bare(app, 'aga3'); app.flush(500);      // the page as it draws itself: in the frame it calculates by itself and is never marked
      app.find('[onclick*="calcAGA3("]').click(); app.flush(50); const el = app.el('a_dP'), old = () => app.findAll('#a_res .wts-stale').length;
      assert.strictEqual(old(), 0); clear(app, el); typeReal(app, el, '60 mb'); assert.ok(old() > 0, 'marked while typing'); app.key(boxIn(app), 'Escape'); assert.strictEqual(String(el.value), '50'); assert.strictEqual(old(), 0, 'taken back'); assert.strictEqual(app.findAll('#a_res > .rp-skip').length, 0, 'and in the exports again');
      app.input('a_Tf', '70'); const n = old(); assert.ok(n > 0); clear(app, el); typeReal(app, el, '60 mb'); app.key(boxIn(app), 'Escape'); assert.strictEqual(old(), n, 'the other edit still counts');
    },
  },
  {
    name: 'UT26 the shown number typed again is stored as typed; a small Metric value reads in Imperial as it is calculated',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); metric(app, true); app.input('c_P1', '7000'); metric(app, false); const el = app.el('c_P1');
      assert.strictEqual(String(el.value), '1015.3'); near(assert, canon(app, 'c_P1'), 7000 / 6.89476, 'only looked at', 1e-10);
      clear(app, el); typeReal(app, el, '1015.3'); app.change(el); assert.strictEqual(canon(app, 'c_P1'), 1015.3, 'typed');
      metric(app, true); app.input('c_P1', '7000'); metric(app, false); clear(app, el); typeReal(app, el, '99 b'); app.key(boxIn(app), 'Escape'); near(assert, canon(app, 'c_P1'), 7000 / 6.89476, 'Esc brings the exact value back', 1e-10);
      const d = app.document.createElement('div'); d.className = 'fg-item'; d.innerHTML = '<label>Roughness (in)</label><input type="number" id="zzr" value="0.0018">'; app.el('pgBody').appendChild(d); app.win.WTS_units.tagInput('zzr', 'lengthSmall');
      metric(app, true); app.input('zzr', '0.0015'); metric(app, false); near(assert, +app.el('zzr').value, 0.0015 / 25.4, 'on screen', 1e-5); near(assert, canon(app, 'zzr'), 0.0015 / 25.4, 'calculated', 1e-10);
      metric(app, true); app.input('zzr', '0.0472'); metric(app, false); near(assert, +app.el('zzr').value, 0.0472 / 25.4, '0.0472 mm', 1e-3);
    },
  },
  {
    name: 'UT27 words: a unit is named only when the label holds one; a plain psi field and a fraction in a pressure field; no promise of letters or Esc on a touch screen',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); const U = app.win.WTS_units, body = app.el('pgBody'), W = app.win;
      const ask = (lab) => { const d = app.document.createElement('div'); d.className = 'fg-item'; d.innerHTML = '<label>' + lab + '</label><input type="number" value="1">'; body.appendChild(d); U.openEntry(d.querySelector('input'), '5 zz'); const s = boxText(app); app.key(boxIn(app), 'Escape'); return s; };
      ['Pressure (flowing)', 'Probe (bore)', 'pH, measured', 'Exponent n (gas)', 'Temperature (for calculated Z)'].forEach((l) => assert.strictEqual(ask(l), 'Type the number only.', l)); assert.strictEqual(ask('Sodium, mg/L'), 'Type the number only: this field is in mg/L.'); assert.strictEqual(ask('Load (kW)'), 'Type the number only: this field is in kW.');
      assert.ok(/does not tell gauge from absolute: type the unit without/.test(U.parseEntry('pressure', '5000 psia').error)); assert.ok(/is a fraction: type it as a decimal number\./.test(U.parseEntry('pressureG', '3 1/2').error)); assert.ok(/add the unit \(in\)/.test(U.parseEntry('length', '3 1/2').error));
      const el = app.el('c_P1'), mm = W.matchMedia, bad = () => { el.focus(); const ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = '1'; el.dispatchEvent(ev); const v = el.value; el.value = ''; Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: true } }); app.change(el); delete el.validity; const t = app.find('.wts-ue').textContent; app.fire(app.document.body, 'mousedown'); assert.strictEqual(String(el.value), String(v)); return t; };
      assert.ok(/Type the number, a space and the unit\./.test(bad())); W.matchMedia = (q) => ({ matches: /pointer: coarse/.test(q), addEventListener() {}, removeEventListener() {} });
      { const n = bad(); assert.ok(/Type the number only\.$/.test(n), n); } U.openEntry(el, '5 b'); assert.ok(!/Esc|Enter/.test(app.find('.wts-ue').textContent)); assert.ok(app.findAll('.wts-ue-f button').length === 2); app.key(boxIn(app), 'Escape'); W.matchMedia = mm;
    },
  },
  {
    name: 'UT28 feet and inches in one entry: read once and exactly, in both unit systems; the inches have to be below 12, the feet whole; half an entry is asked on',
    wp: WP,
    run(app, assert) {
      open(app, 'flowline'); const P = app.win.WTS_units.parseEntry, v = (c, t) => P(c, t).value;
      ['5 ft 6 in', '5\'6"', '5 feet 6 inches', '5′ 6″', '5 ft-6 in'].forEach((t) => near(assert, v('length', t), 5.5, t, 1e-11)); near(assert, v('length', '10,250 ft 6 1/2 in'), 10250 + 6.5 / 12, 'a depth', 1e-11); near(assert, v('length', '5 ft 1/2 in'), 5 + 0.5 / 12, 'a fraction alone', 1e-11);
      near(assert, v('lengthSmall', '1 ft 2 1/2"'), 14.5, 'in a field of inches', 1e-11); near(assert, v('length', '-5 ft 6 in'), -5.5, 'below zero', 1e-11); assert.strictEqual(P('length', '5 ft 6 in').basisNote, 'read as feet and inches');
      ['5 ft 6', '5 ft 6 i', '5 ft 6 1/'].forEach((t) => { const r = P('length', t); assert.ok(r.partial && /Go on with the inches/.test(r.error), t); }); assert.match(P('length', '5 ft 14 in').error, /a foot or more/); assert.match(P('length', '5.5 ft 6 in').error, /two ways/); assert.ok(P('pressureG', '5 ft 6 in').error); assert.ok(P('length', '5 ft 6 m').error);
      near(assert, v('length', '7 in'), 7 / 12, 'inches alone as before', 1e-11); assert.strictEqual(v('length', '5 ft'), 5); assert.strictEqual(v('lengthSmall', '3 1/2 in'), 3.5);
      const el = app.el('fl_w1_len'); clear(app, el); type(app, el, '150 ft 6 in'); assert.ok(/read as feet and inches/.test(boxText(app)), boxText(app)); app.key(boxIn(app), 'Enter'); assert.strictEqual(box(app), null); assert.strictEqual(String(el.value), '150.5'); near(assert, canon(app, 'fl_w1_len'), 150.5, 'stored', 1e-11); near(assert, +page(app, 'flowline').fl_w1_len, 150.5, 'record', 1e-11);
      metric(app, true); clear(app, el); type(app, el, '100 ft 3 in'); app.key(boxIn(app), 'Enter'); near(assert, +el.value, 30.5562, 'shown in metres', 2e-4); near(assert, canon(app, 'fl_w1_len'), 100.25, 'stored in feet', 1e-11);
      app.win.WTS_a11y.decimalComma(true); near(assert, v('length', '5 ft 6,5 in'), 5 + 6.5 / 12, 'decimal comma', 1e-11); app.win.WTS_a11y.decimalComma(false); metric(app, false);
    },
  },
];
