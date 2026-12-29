// Fault-fix release, lane H: typed units on every page. Each number field with a unit tag, on every page of the app, gets a value in EVERY unit
// its box offers, on an Imperial and on a Metric page; the stored (field unit) value is compared with a factor table of this file, written from the
// definitions of the units and not from the app. The value of the field is put back afterwards.
//   UTS1 all tagged fields × both systems: the first field of each quantity on each page gets every offered unit, the others their own two units and
//        a third in turn (all fields × all units, 10,472 entries, were run once when this was written: 85 s); the field's Metric unit gives the
//        same stored value in both systems to 1e-11
//   UTS2 no control of any page is changed by looking at it in the other unit system (stored record before = after)
'use strict';

const WP = 'V62FH';
// ── the independent table: unit → how many of the FIRST unit of its row one unit is ([factor] or [factor, offset]: first = (n − offset)·factor) ──
const IN = 0.0254, FT = 0.3048, GAL = 231 * IN ** 3, BBL = 42 * GAL, LB = 0.45359237, LBF = LB * 9.80665, PSI = LBF / IN ** 2, ATM = 14.696, FT3 = FT ** 3;
const SCF = FT3, SM3 = 1;                                   // the app's Sm³ on the default basis is the scf's own condition
const NM3 = (288.7055556 / 273.15) * (101.325 / 101.3253529);   // 0 °C gas at 60 °F / 14.696 psia
const press = { psi: PSI, bar: 1e5, kPa: 1e3, MPa: 1e6, 'kg/cm²': 98066.5 };
const R = [];                                               // [first unit, {unit: value in SI-like units}]
const row = (o) => R.push(o);
row(press);
row({ inH2O: 249.089, mbar: 100, kPa: 1000, Pa: 1, psi: PSI, mmH2O: 249.089 / 25.4 });
const W60 = { inH2O: 248.845, mbar: 100, kPa: 1000, Pa: 1, psi: PSI, mmH2O: 248.845 / 25.4 };   // water at 60 °F (orifice meters)
row({ ft: FT, m: 1, in: IN, cm: 0.01, mm: 0.001, km: 1000 });
row({ 'ft²': FT ** 2, 'm²': 1, 'in²': IN ** 2, 'cm²': 1e-4 });
row({ bbl: BBL, 'm³': 1, L: 0.001, gal: GAL, 'US gal': GAL, 'ft³': FT3, 'in³': IN ** 3, mL: 1e-6 });
row({ MMSCF: 1e6 * SCF, '10³ Sm³': 1e3 * SM3, MSCF: 1e3 * SCF, scf: SCF, 'Sm³': SM3, 'Nm³': NM3 });
row({ MMSCFD: 1e6 * SCF, '10³ Sm³/d': 1e3, MSCFD: 1e3 * SCF, 'scf/d': SCF, 'Sm³/d': 1, 'Nm³/d': NM3 });
row({ BPD: BBL, 'bbl/d': BBL, 'm³/d': 1, 'm³/h': 24, 'L/min': 1.44, 'bbl/h': 24 * BBL, 'bbl/min': 1440 * BBL, gpm: 1440 * GAL });
row({ 'bbl/ft': BBL / FT, 'm³/m': 1, 'L/m': 0.001 });
row({ lb: LB, kg: 1, t: 1000, tons: 2000 * LB, tonnes: 1000 });
row({ 'lb/hr': LB, 'kg/hr': 1, 't/h': 1000, 'kg/s': 3600, 'lb/d': LB / 24, 'kg/d': 1 / 24 });
row({ 'lb/ft³': LB / FT3, 'kg/m³': 1, 'g/cm³': 1000, 'kg/L': 1000, ppg: LB / GAL, SG: 999.016 });
row({ cp: 0.001, 'mPa·s': 0.001, 'Pa·s': 1 });
row({ 'ft/s': FT, 'm/s': 1, 'ft/min': FT / 60, 'm/min': 1 / 60, mph: 1609.344 / 3600, 'km/h': 1 / 3.6, kn: 1852 / 3600 });
row({ md: 1, mD: 1, D: 1000 });
row({ 'md·ft': FT, 'mD·m': 1 });
row({ '1/psi': 1 / PSI, '1/kPa': 1e-3, '1/bar': 1e-5, '1/MPa': 1e-6, '10⁻⁶/psi': 1e-6 / PSI, '10⁻⁶/kPa': 1e-9 });
row({ hp: 0.7457, kW: 1, MW: 1000, 'MMBtu/hr': 293.071, 'Btu/hr': 0.000293071 });
row({ Btu: 1.055056, kJ: 1, MJ: 1000 });
row({ 'BTU/SCF': 1.055056 / SCF / 1000, 'MJ/Sm³': 1 });
row({ lbf: LBF, N: 1, kN: 1000, daN: 10, kgf: 9.80665 });
row({ 'lbf·ft': LBF * FT, 'N·m': 1, 'kN·m': 1000 });
row({ 'Btu/hr/ft²': 0.000293071 / FT ** 2, 'kW/m²': 1 });
row({ V: 1, kV: 1000 }); row({ A: 1, mA: 0.001 }); row({ Hz: 1 }); row({ dBA: 1 }); row({ '°API': 1 }); row({ SCFM: SCF, 'Sm³/min': 1 }); row({ ppm: 1, '%': 1e4 });
row({ 'SCF/STB': SCF / BBL, 'Sm³/Sm³': 1 }); row({ 'bbl/MMscf': BBL / SCF, 'm³/10⁶ Sm³': 1 }); row({ 'gal/MMscf': GAL * 1000 / SCF, 'L/10⁶ Sm³': 1 });
row({ 'STB/d/psi': BBL / PSI * 1000, 'm³/d/kPa': 1, 'm³/d/bar': 0.01 }); row({ 'Mscf/d/psi': 1000 * SCF / PSI * 1000, 'Sm³/d/kPa': 1 });
row({ hr: 3600, h: 3600, min: 60, s: 1, d: 86400 });
row({ 'mpy': 0.0254, 'mm/y': 1 }); row({ 'lb/MMscf': LB / SCF, 'kg/10⁶ Sm³': 1 }); row({ 'lb/1000 bbl': LB / BBL, 'g/m³': 1 }); row({ 'lbf/100 ft²': LBF / (100 * FT ** 2), Pa: 1 }); row({ 'lbf·sⁿ/100 ft²': LBF / (100 * FT ** 2), 'Pa·sⁿ': 1 });
row({ 'psi/ft': PSI / FT / 1000, 'kPa/m': 1, 'bar/m': 100 }); row({ 'bbl/psi': BBL / PSI * 1000, 'm³/kPa': 1 }); row({ 'psi²/cp': (PSI / 1000) ** 2, 'kPa²/(mPa·s)': 1 }); row({ 'psi/d': PSI / 1000, 'kPa/d': 1 });
row({ 'per bbl': 1 / BBL, 'per m³': 1 }); row({ 'gal/d': GAL * 1000, 'L/d': 1, 'gal/h': 24 * GAL * 1000, 'L/h': 24, 'mL/min': 1.44 }); row({ 'lb/bbl': LB / BBL, 'kg/m³': 1, 'g/L': 1 }); row({ 'lb/ft·s²': LB / FT, 'kg/m·s²': 1 });
row({ 'Btu/hr·ft²·°F': 5.678263, 'W/m²·K': 1 }); row({ 'Btu/hr·ft·°F': 1.730735, 'W/m·K': 1 }); row({ 'Btu/lb·°F': 4.1868, 'kJ/kg·K': 1 }); row({ '°F/psi': (5 / 9) / (PSI / 1e5), '°C/bar': 1 }); row({ 'Btu/hr/°F': 0.5275279, 'W/K': 1 });
row({ 'd/Mscf': 1 / (1000 * SCF), 'd/Sm³': 1 }); row({ 'US gal/lb': GAL * 1000 / LB, 'L/kg': 1 });
const TEMP = { '°F': (n) => n, '°C': (n) => n * 1.8 + 32, K: (n) => (n - 273.15) * 1.8 + 32, '°R': (n) => n - 459.67 };
// n of unit u → the value in the unit `own` of the field; undefined when the table does not know it (that fails the test)
function independent(cat, own, u, n) {
  if (u === own) return n;
  if (cat === 'temperature@degC') return TEMP[u] && (TEMP[u](n) - 32) / 1.8;      // 6.6: a field that stores °C and shows the unit of the header
  if (cat === 'temperature') return TEMP[u] && TEMP[u](n);
  if (cat === 'tempAbsolute') return TEMP[u] && TEMP[u](n) + 459.67;
  if (cat === 'tempDelta' || cat === 'tempDiff') return { '°F': n, '°C': n * 1.8, K: n * 1.8, '°R': n }[u];
  let a = own, b = u, shift = 0;
  if (/^(pressureG|pressureA|pressureBase)$/.test(cat)) {
    const g = (x) => (/g$|\(g\)$/.test(x) && !/^kg\/cm²$/.test(x) ? 'g' : 'a'), bare = (x) => x.replace(/\([ag]\)$/, '').replace(/^psi[ag]$/, 'psi');
    shift = g(own) === g(u) ? 0 : g(own) === 'g' ? -ATM : ATM; a = bare(own); b = bare(u);
  }
  const t = cat === 'pressureSmall60' ? W60 : R.find((x) => a in x && b in x);
  return t ? n * t[b] / t[a] + shift : undefined;
}

module.exports = [
  {
    name: 'UTS1 every tagged number field of every page × every unit offered × Imperial and Metric page: the stored value is the one worked out from the unit definitions',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units, doc = app.document;
      app.flush(5);
      // page calculations are not the subject: the events of the entry stop at the document (the units layer listens before)
      const stop = (e) => { if (e.target && e.target.getAttribute && e.target.getAttribute('data-wts-unit-cat')) { e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); } };
      const routes = Array.from(new Set(app.findAll('#sidebar [data-p], .nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry || {})))).filter((r) => !/^(help|account|admin|releasenotes|privacy|home|wells|modbus|wellos)$/.test(r));
      const bad = [], cats = {}, unknown = {}; let fields = 0, entries = 0, pages = 0;
      const canonOf = (el) => U.runCanonical(() => parseFloat(el.value));
      const kept = {}, seen = {};                                         // field|unit → stored value typed on the Imperial page
      ['imperial', 'metric'].forEach((sys) => {
        U.setSystem(sys); app.flush(500);
        routes.forEach((r) => {
          try { app.hook.nav(r); } catch (e) { return; }
          app.flush(400); pages++;
          doc.addEventListener('input', stop, true); doc.addEventListener('change', stop, true);
          try {
            app.findAll('#pgBody input[type="number"][data-wts-unit-cat]').forEach((el, k) => {
              const cat = el.getAttribute('data-wts-unit-cat');
              if (el.disabled || el.readOnly || !U.CATEGORIES[cat]) return;
              if (el.closest('.wts-strip .is-calc')) return;      // GOR of the simulator: worked out from the rates, never stored or read as a value; the strip converts it (wts-frame FR4b)
              const own = U.CATEGORIES[cat].imperial.label, list = U.entryUnits(cat); if (!list.length) return;
              const first = !(r + sys + cat in seen); seen[r + sys + cat] = 1;
              const own2 = [own, U.CATEGORIES[cat].metric.label], rest = list.filter((x) => own2.indexOf(x.unit) === -1);
              const units = first ? list : list.filter((x) => own2.indexOf(x.unit) !== -1 || (rest.length && x === rest[k % rest.length]));
              fields++; cats[cat] = 1;
              const was = String(el.value), memo = el.__wts_memo, lo = el.getAttribute('min'), hi = el.getAttribute('max'), tip = el.getAttribute('title');
              el.removeAttribute('min'); el.removeAttribute('max');
              const patm = app.findAll('#pgBody input[id$="_patm"], #pgBody input[id$="_Patm"]').length;
              units.forEach((x) => {
                const want = independent(cat, own, x.unit, 12.5);
                if (want === undefined) { unknown[cat + ' ' + x.unit] = 1; return; }
                U.openEntry(el, '12.5 ' + x.unit); app.key(app.find('.wts-ue input'), 'Enter'); entries++;
                if (app.find('.wts-ue')) { bad.push(r + ' ' + (el.id || k) + ' ' + cat + ' 12.5 ' + x.unit + ': ' + app.find('.wts-ue-r').textContent); app.key(app.find('.wts-ue input'), 'Escape'); return; }
                const got = canonOf(el), crossing = /pressure[GAB]/.test(cat) && patm;   // a page with its own atmosphere is tested in UT6
                if (!crossing && !(Math.abs(got - want) <= 6e-4 * Math.max(Math.abs(want), 1e-12))) bad.push(sys + ' ' + r + ' ' + (el.id || k) + ' ' + cat + ' 12.5 ' + x.unit + ' → ' + got + ', want ' + want);
                const key = r + '|' + (el.id || k) + '|' + x.unit;
                if (sys === 'imperial') kept[key] = got; else if (key in kept && !(Math.abs(got - kept[key]) <= 1e-11 * Math.max(Math.abs(got), 1e-12))) bad.push(key + ': Imperial page ' + kept[key] + ', Metric page ' + got);
              });
              // the Metric unit of the field, typed in the field itself on a Metric page, is the reference to 1e-11 (one factor per quantity)
              const m = U.CATEGORIES[cat].metric.label, ref = U.convertCategory(12.5, cat, 'metric', 'imperial'), key = r + '|' + (el.id || k) + '|' + m;
              if (sys === 'imperial' && m !== own && key in kept && !(Math.abs(kept[key] - ref) <= 1e-11 * Math.max(1e-12, Math.abs(ref)))) bad.push(key + ' typed with its unit ' + kept[key] + ', typed on the Metric page ' + ref);
              el.value = was; el.__wts_memo = memo;
              if (lo !== null) el.setAttribute('min', lo); if (hi !== null) el.setAttribute('max', hi); if (tip === null) el.removeAttribute('title');
            });
          } finally { doc.removeEventListener('input', stop, true); doc.removeEventListener('change', stop, true); }
        });
      });
      assert.deepStrictEqual(Object.keys(unknown), [], 'units the table of this test does not know');
      assert.deepStrictEqual(bad.slice(0, 20), [], bad.length + ' wrong of ' + entries);
      assert.ok(pages > 80 && fields > 900 && entries > 4000, pages + ' pages, ' + fields + ' fields, ' + entries + ' entries, ' + Object.keys(cats).length + ' quantities');
    },
  },
  {
    name: 'UTS2 looking at a page in the other unit system and back changes no stored input: every page, three switches, record before = record after',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units; app.flush(5);
      const routes = Array.from(new Set(app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry || {})))).filter((r) => !/^(help|account|admin|releasenotes|privacy|home|wells|modbus|wellos|schematic|wts)$/.test(r));
      const bad = []; let n = 0;
      const recOf = (r) => { W.WTS_pageAutosave.flush(); try { return JSON.parse(app.storage.getItem('wts_page_' + r) || '{}').f || {}; } catch (e) { return {}; } };
      U.setSystem('metric'); app.flush(500);
      routes.forEach((r) => {
        app.hook.nav(r); app.flush(400);
        // a value of a Metric crew: 1.7 % more than what the page shows, rounded as people type
        const L = app.findAll('#pgBody input[type="number"][data-wts-unit-cat][id]').filter((e) => !e.disabled && !e.readOnly).slice(0, 12);
        L.forEach((e) => { const v = parseFloat(e.value); if (isFinite(v) && v !== 0 && e.isConnected) app.input(e, String(Number((v * 1.017).toPrecision(5))), { allowErrors: true }); });
        app.flush(400);
        const a = recOf(r);
        U.setSystem('imperial'); app.flush(400); const b = recOf(r); U.setSystem('metric'); app.flush(400); const c = recOf(r);
        L.forEach((e) => { if (!(e.id in a)) return; n++; if (String(a[e.id]) !== String(b[e.id]) || String(a[e.id]) !== String(c[e.id])) bad.push(r + ' ' + e.id + ': ' + a[e.id] + ' → ' + b[e.id] + ' → ' + c[e.id]); });
      });
      assert.deepStrictEqual(bad.slice(0, 25), [], bad.length + ' of ' + n + ' changed');
      assert.ok(n > 200, n + ' values');
    },
  },
];
