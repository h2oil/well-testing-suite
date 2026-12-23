// prism-build/tests/_schem-inner-base.js — gate INN9 of docs/WELL-SCHEMATIC-PLAN.md section 19.13: wells without a string inside another string give the
// same drawings, layout, codes, statistics, checks and normal form as before section 19. Not a test: the models, the measures and the reader of
// _schem-inner-base.json, whose hashes were recorded from the sources before the first edit of section 19.
//
//   node prism-build/tests/_schem-inner-base.js --write     records the hashes again (only from a tree whose output is known to be right)
//   node prism-build/tests/_schem-inner-base.js             lists every difference to the recorded hashes
//
//   models(E)      {<name>: model} — the eight samples and every whole-well model of the schematic fixtures (E = engines of load())
//   measure(E, M)  {svg, paper, true, layout, probe, codes, stats, checks, norm, exp} — a short SHA-256 of each; exp (the strings sent to Well
//                  Performance) stands alone, because section 19.9 changes the choice of the path string where a work string is in the well
//
// Measured on the base commit: none of the 68 models has a string drawn inside another one by the size rule of that commit.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const env = require('./_schem-env.js');
const L1 = require('./_schem-l1.js');
const L3A = require('./_schem-l3a.js');
const L5 = require('./_schem-l5.js');
const TV = require('./_schem-tv.js');
const FX = require('./_schem-shapes.js');

const FILE = path.join(__dirname, '_schem-inner-base.json');
const FILES = L1.FILES_ALL.slice(0, 7).concat(['49-calc-schem-draw.js', '49-calc-schem-model.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js', '49-calc-wp-model.js'])
  .filter((f, i, a) => a.indexOf(f) === i);
const MEASURES = ['svg', 'paper', 'true', 'layout', 'probe', 'codes', 'stats', 'checks', 'norm', 'exp'];

const load = (o) => env.engines(Object.assign({ files: FILES }, o || {}));
const sha = (x) => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x === undefined ? null : x)).digest('hex').slice(0, 16);

function models(E) {
  const out = {}, P = env.plain;
  // the example wells as they were when the hashes were recorded: their depths changed on purpose at 6.0 (wellhead and cement at ground level or the
  // seabed, plan section 17.8, user-16), so the record is kept for the old models, stored beside it
  const OLD = JSON.parse(fs.readFileSync(path.join(__dirname, '_schem-samples-60a.json'), 'utf8'));
  Object.keys(OLD).forEach((k) => { out['sample ' + k] = OLD[k]; });
  out['fixed A'] = P(FX.FIX.wellA); out['fixed B'] = P(FX.FIX.wellB);
  L1.SCEN.forEach((s) => { out['scenario ' + s.id] = P(L1.build(E.S, s)); });
  Object.keys(L3A.MODELS).forEach((k) => { out['drawing ' + k] = L3A.model(k); });
  Object.keys(TV.MODELS).forEach((k) => { out['path ' + k] = P(TV.MODELS[k].M); });
  Object.keys(L5.MODELS).forEach((k) => { out['typed ' + k] = P(L5.MODELS[k](E.S)); });
  Object.keys(FX.PLACE.BASE).forEach((k) => { out['place ' + k] = env.baseModel(E.S, E.L, FX, k); });
  // a well with a string inside another one (example I-9 of section 19.12) is no part of the record
  Object.keys(out).forEach((k) => { if (JSON.stringify(out[k]).indexOf('"in":') !== -1) delete out[k]; });
  return out;
}
function measure(E, M) {
  const S = E.S, D = E.D, c = S.ctxOf(M), Z = S.depths(M), o = { width: 900, height: 700, theme: 'dark' }, out = {};
  out.svg = sha(D.svg(M, c, o).svg); out.paper = sha(D.svg(M, c, { width: 390, theme: 'paper', barriers: true }).svg);
  const t = D.trueView(M, c, o); out.true = sha(t ? t.svg : null);
  out.layout = sha(D.layout(M, c, o)); out.probe = sha([0, 0.02, 0.05, 0.2, 0.5, 0.8, 0.95].map((f) => D.probe(M, c, f * (Z.td || Z.stringBot || 1000))));
  out.codes = sha(S.codes(M)); out.stats = sha(S.stats(M, { fluid_ppg: 8.6 })); out.checks = sha(S.checks(M, c)); out.norm = sha(S.normalize(M)); out.exp = sha(S.wp.exportTo(M));
  return out;
}
const read = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
function record(E) {
  const ms = models(E), out = {};
  Object.keys(ms).forEach((k) => { out[k] = measure(E, ms[k]); });
  return out;
}
// the differences to the record: ['<model>: <measure>', …]
function differences(E) {
  const base = read(), now = record(E), out = [];
  Object.keys(base).forEach((k) => { if (!now[k]) out.push(k + ': missing'); else MEASURES.forEach((m) => { if (now[k][m] !== base[k][m]) out.push(k + ': ' + m); }); });
  return out;
}
module.exports = { FILE, FILES, MEASURES, load, models, measure, read, record, differences };

if (require.main === module) {
  const E = load();
  if (process.argv.includes('--write')) { const r = record(E); fs.writeFileSync(FILE, JSON.stringify(r, null, 1) + '\n'); console.log(Object.keys(r).length + ' models recorded'); }
  else { const d = differences(E); console.log(d.length ? d.join('\n') : 'no difference'); }
}
