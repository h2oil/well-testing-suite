// Release 4.8 lane livedata — engineering depth (audit livedata-05, -10, -15, -16, -17; batch 3).
//
//   LE1  more tag units (MPa(a), mbar, atm (absolute), kg/cm²(a), °R, 10⁶ m³/d, m³/min, L/s …) and the gas base of a gas
//        tag: a standard volume at 15 °C / 101.325 kPa (or 0 °C) is referred to the app scf base by the ideal-gas ratio;
//        no gas base = the volume factor alone (as before); config / CSV keep the new tag fields
//   (further LE tests follow below)
//
// Hand values: 1 psi = 6.894757293168 kPa, 1 atm = 101.325 kPa (NIST SP 811); 1 ft³ = 0.028316846592 m³,
// 1 bbl = 0.158987294928 m³ (exact). Base ratio = (Pb_tag / Pb_app) × (Tb_app / Tb_tag) with °R = °F + 459.67.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WP = 'MODBUS';
const D = path.resolve(__dirname, '..');
const KPA_PSI = 6.894757293168, ATM = 101.325 / KPA_PSI, FT3 = 0.028316846592, BBL = 0.158987294928;

function load(extra) {
  const ctx = Object.assign({ console: { log() {}, warn() {}, error() {} }, Math, Date, JSON, setTimeout, clearTimeout, Promise,
    Uint8Array, Uint16Array, Float64Array, DataView, ArrayBuffer, Buffer }, extra || {});
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['60-modbus-core.js', '61-modbus-station.js']) vm.runInContext(fs.readFileSync(path.join(D, f), 'utf8'), ctx, { filename: f });
  return ctx.WTS_modbus;
}
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);

module.exports = [
  {
    name: 'LE1 tag units: MPa(a) / mbar / atm / kg/cm²(a) / °R / 10⁶ m³/d / m³/min / L/s; gas base 15 °C and 0 °C → app scf base',
    wp: WP,
    run(app, assert) {
      const M = load();
      const tc = (v, u, c, b) => M.toCanonical(v, u, c, b);
      near(assert, tc(1, 'MPa(a)', 'pressureG'), 1000 / KPA_PSI - ATM, 1e-9, 'MPa(a) → psig');
      near(assert, tc(1000, 'mbar', 'pressureG'), 100 / KPA_PSI, 1e-9, 'mbar(g) → psig');
      near(assert, tc(2, 'atm', 'pressureG'), ATM, 1e-9, 'atm is absolute: 2 atm = 1 atm gauge');
      near(assert, tc(1, 'kg/cm2a', 'pressureG'), 98.0665 / KPA_PSI - ATM, 1e-9, 'kg/cm²(a)');
      near(assert, tc(519.67, '°R', 'temperature'), 60, 1e-9, '°R');
      near(assert, tc(1, '10^6 m3/d', 'gasRate'), 1 / FT3, 1e-9, '10⁶ m³/d → MMSCFD');
      near(assert, tc(1, 'm3/min', 'gasRate'), 1440 / (1e6 * FT3), 1e-12, 'm³/min gas');
      near(assert, tc(1, 'm3/min', 'liquidRate'), 1440 / BBL, 1e-9, 'm³/min liquid');
      near(assert, tc(1, 'L/s', 'liquidRate'), 86400 / 1000 / BBL, 1e-9, 'L/s → bbl/d (543.44)');
      // gas base: 100 10³ m³/d at 15 °C / 101.325 kPa → MMSCFD at 60 °F / 14.696 psia
      const vol = 100e3 / (1e6 * FT3);                                     // 3.5314667 MMSCFD by volume only
      const f15 = (ATM / 14.696) * ((60 + 459.67) / (59 + 459.67));       // 1.0019245
      near(assert, tc(100, 'e3m3/d', 'gasRate'), vol, 1e-12, 'no gas base: volume factor only (as before 4.8)');
      near(assert, tc(100, 'e3m3/d', 'gasRate', '15C_101.325'), vol * f15, 1e-12, '15 °C base');
      assert.ok(Math.abs(f15 - 1.0019245) < 1e-6, 'hand factor 15 °C → 60 °F ≈ +0.19 %: ' + f15);
      const f0 = (ATM / 14.696) * (519.67 / 491.67);
      near(assert, tc(1000, 'Sm3/d', 'gasRate', '0C_101.325'), 1000 / (1e6 * FT3) * f0, 1e-12, '0 °C base (+5.7 %)');
      near(assert, M.fromCanonical(tc(7, 'e3m3/d', 'gasRate', '15C_101.325'), 'e3m3/d', 'gasRate', '15C_101.325'), 7, 1e-12, 'round trip');
      assert.strictEqual(tc(5, 'barg', 'pressureG', '15C_101.325'), tc(5, 'barg', 'pressureG'), 'gas base ignored for pressure');
      // the app scf base follows the Std setting: at 15 °C / 101.325 kPa the factor is 1
      const M2 = load({ WTS_baseConditions: { resolve: () => ({ Tb_F: 59, Pb_psia: ATM }) } });
      near(assert, M2.toCanonical(100, 'e3m3/d', 'gasRate', '15C_101.325'), vol, 1e-12, 'app base 15 °C: no base factor');
      // config + CSV keep the new fields; the gas base picks gasRate for a shared spelling
      const cfg = M.demoConfig();
      const g = cfg.tags.find((t) => t.name === 'GAS_RATE');
      g.unit = 'e3m3/d'; g.gasBase = '15C_101.325'; g.flatS = 600; g.flatBand = 0.01;
      const n = M.normalizeConfig(cfg);
      const g2 = n.config.tags.find((t) => t.name === 'GAS_RATE');
      assert.strictEqual(g2.gasBase, '15C_101.325'); assert.strictEqual(g2.flatS, 600); assert.strictEqual(g2.flatBand, 0.01);
      const back = M.tagsFromCsv(M.tagsToCsv(n.config), n.config);
      const g3 = M.normalizeConfig(Object.assign({}, n.config, { tags: back.tags })).config.tags.find((t) => t.name === 'GAS_RATE');
      assert.deepStrictEqual([g3.gasBase, g3.flatS, g3.flatBand], ['15C_101.325', 600, 0.01], 'CSV round trip');
      assert.strictEqual(M.tagCat({ unit: 'Sm3/d', gasBase: '15C_101.325' }), 'gasRate');
      assert.strictEqual(M.tagCat({ unit: 'Sm3/d' }), null, 'm³/d alone is gas or liquid');
      const bad = M.normalizeConfig({ devices: cfg.devices, tags: [Object.assign({}, cfg.tags[0], { gasBase: '15C_101.325' })] });
      assert.ok(bad.errors.some((e) => /gas base/.test(e)), 'gas base on a pressure tag is reported');
    },
  },
];
