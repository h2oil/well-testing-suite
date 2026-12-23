// prism-build/tests/_schem-env.js — loaders and small doubles for the Well Schematic Builder engine tests (docs/WELL-SCHEMATIC-PLAN.md).
// Not a test and not a fixture. The engines are pure, so most tests load the source files into a bare vm context (no app, milliseconds);
// the real units layer, number format and WTS_lsSet are checked once per area through the app harness.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { stripSelfTest } = require('../concat-round8');

const BUILD = path.join(__dirname, '..');
const quiet = { log() {}, warn() {}, error() {} };
// Round-9 load order (numeric prefix, then plain string compare): fmt, lib, tubulars, cmd, draw, model.
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-model.js'];
const SOURCES = FILES.filter((f) => f !== '40-calc-tubulars.js');

// The arithmetic of WTS_units.convertCategory (22-units.js) for the categories these tests switch: metric = (imperial − offset) · factor.
// linearMass is left out on purpose: the display helpers add it the first time they see the layer.
function unitsDouble(state) {
  const side = (unit, factor, offset) => ({ unit, label: unit, factor, offset: offset || 0 });
  const CATEGORIES = {
    length: { imperial: side('ft', 0.3048), metric: side('m', 1) },
    lengthSmall: { imperial: side('in', 25.4), metric: side('mm', 1) },
    pressure: { imperial: side('psi', 6.89476), metric: side('kPa', 1) },
    torque: { imperial: side('lbf\u00b7ft', 1.35582), metric: side('N\u00b7m', 1) },
    temperature: { imperial: side('\u00b0F', 0.5555555556, 32), metric: side('\u00b0C', 1) },
  };
  return {
    CATEGORIES,
    getSystem: () => (state.metric ? 'metric' : 'imperial'),
    convertCategory(v, cat, from, to) {
      if (from === to) return v;
      const c = CATEGORIES[cat]; if (!c) return v;
      if (typeof v !== 'number' || !isFinite(v)) return NaN;
      return (v - c[from].offset) * c[from].factor / c[to].factor + c[to].offset;
    },
  };
}

// engines(o) → { win, ctx, logs, state, F, L, S, D, C, T }
//   o.files    the source files to load, in order (default: all six that exist)
//   o.strip    true = load each file as the build does (self-test tail cut by the concat's own stripSelfTest)
//   o.smoke    true = `window` is a separate plain object and nothing else is defined (the smoke-test stub's shape): a bare
//              cross-module global, or a missing guard, then throws at load
//   o.metric   true | false = a units double in that system (undefined = no units layer at all)
//   o.dc       true | false = a number-format double with only decimalComma() (the module's own strict reader and printer run)
//   o.edit     {<file>: (source) → source}: a changed copy of a source file, to test what one rule of it does
//   o.store    true = localStorage / WTS_lsSet / WTS_lsRemove / document doubles; state.failWrites makes WTS_lsSet answer false
function engines(o) {
  o = o || {};
  const logs = [];
  const con = { log() {}, info() {}, warn(...a) { logs.push({ level: 'warn', text: a.join(' ') }); }, error(...a) { logs.push({ level: 'error', text: a.join(' ') }); } };
  const ctx = { console: con, Math, JSON };
  const win = o.smoke ? {} : ctx;
  ctx.window = win;
  vm.createContext(ctx);
  const state = { metric: !!o.metric, dc: !!o.dc, ls: {}, events: [], writes: [], failWrites: false };
  if (o.metric != null) win.WTS_units = unitsDouble(state);
  if (o.dc != null) win.WTS_numFormat = { decimalComma: () => state.dc };
  if (o.store) {
    ctx.localStorage = { getItem: (k) => (Object.prototype.hasOwnProperty.call(state.ls, k) ? state.ls[k] : null) };
    ctx.document = { dispatchEvent(ev) { state.events.push({ type: ev.type, detail: ev.detail }); return true; } };
    ctx.CustomEvent = function (type, init) { this.type = type; this.detail = init && init.detail; };
    win.WTS_lsSet = (k, v) => { if (state.failWrites) return false; state.ls[k] = String(v); state.writes.push(k); return true; };
    win.WTS_lsRemove = (k) => { delete state.ls[k]; state.writes.push('-' + k); return true; };
  }
  const files = (o.files || FILES).filter((f) => fs.existsSync(path.join(BUILD, f)));
  files.forEach((f) => {
    let src = fs.readFileSync(path.join(BUILD, f), 'utf8');
    if (o.edit && o.edit[f]) { const was = src; src = o.edit[f](src); if (src === was) throw new Error(f + ': the edit found nothing to change'); }
    vm.runInContext(o.strip ? stripSelfTest(src, f, quiet) : src, ctx, { filename: f });
  });
  return { win, ctx, logs, state, files, F: win.WTS_schem_fmt, L: win.WTS_schem_lib, S: win.WTS_schem, D: win.WTS_schem_draw, C: win.WTS_schem_cmd, T: win.WTS_tubulars };
}

// plain copy: objects made in the vm realm have other prototypes, so deepStrictEqual needs a JSON round trip
const plain = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
// deep freeze: an op that mutates its input then throws (strict mode)
function freeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.keys(x).forEach((k) => freeze(x[k])); }
  return x;
}
// canonical text of a model: keys sorted, so two equal models give equal strings whatever the key order
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x === undefined ? null : x);
}
const errors = (E) => E.logs.filter((l) => l.level === 'error').map((l) => l.text);

// A one-string model from a PLACE base of the fixture (role 'tubing', id 's1', rows 'r2', 'r3', …): rows exactly as the engine makes a
// run of S.pipe (name from the catalogue, the pipe's fields, a joint count). L = the catalogue (WTS_schem_lib), S = the engine.
// A base row is [kind, len_ft] or [kind, len_ft, measured joints | null, {field overrides}] (schem-3: the tapered base P12 carries a
// run of another size this way).
const BLANK_PIPE = { kind: '', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
function baseModel(S, L, FX, name) {
  const B = FX.PLACE.BASE[name], P = FX.PLACE.PIPE;
  let n = 2;
  const rows = B.rows.map(([kind, len, joints, over]) => {
    const e = L.entry(kind), r = { id: 'r' + (n++), kind, name: e.name, len_ft: len };
    if (e.pipe) {
      Object.assign(r, { od_in: P.od_in, id_in: P.id_in, wt_ppf: P.wt_ppf, grade: P.grade, jt_ft: P.jt_ft }, over || {});
      if (joints) { r.lens_ft = joints.slice(); r.count = joints.length; } else r.count = Math.max(1, Math.round(len / r.jt_ft));
    }
    return r;
  });
  const M = plain(S.blank());
  M.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: B.top_ft, pipe: B.pipe === null ? Object.assign({}, BLANK_PIPE) : Object.assign({}, P), hole_in: null, toc_ft: null, rows });
  M.next = n;
  return M;
}

module.exports = { BUILD, FILES, SOURCES, BLANK_PIPE, engines, unitsDouble, plain, freeze, canon, errors, baseModel };
