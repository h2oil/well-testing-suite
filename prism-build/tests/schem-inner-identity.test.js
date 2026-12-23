// Section 19 of docs/WELL-SCHEMATIC-PLAN.md — a string inside the tubing: the gate for wells without one.
//
//   INN9  on every example well and every fixture model without a string inside another one: the drawing in both views and themes, the layout,
//         the depth probe, the codes, the statistics, the checks and the normal form are byte-identical to the hashes recorded from the sources
//         before the first edit of section 19 (tests/_schem-inner-base.js / .json). The strings sent to Well Performance are compared too; a model
//         listed in EXP_CHANGED sends another string on purpose (section 19.9: a work string is the path only when there is no other string)
'use strict';

const B = require('./_schem-inner-base.js');
// plan section 17.8, model3-3 and model3-6: the lines left out name what is missing (two wells with a conductor that has an OD and no ID), and a tubing
// without a size is refused instead of left out (P4)
const EXP_CHANGED = ['sample h8', 'drawing subsea', 'place P4'];
// SC11B is the one fixture model that nests by the new rule on the pipe alone (a 2-3/8" work string whose tool is wider than the tubing): it gets the
// question INNER_ASK, a note, and is drawn inside the tubing instead of beside it; nothing else of it changes (plan section 19.16)
const ASKED = ['svg', 'paper', 'true', 'layout', 'probe', 'checks'].map((m) => 'scenario SC11B: ' + m);

// the legs of the True view are named by what the survey holds (plan section 17.8, user-17): "Hold 48.0" and "48.0 to 55.0" in place of "Hold 51.5", and one
// kick-off point where the well has a mark of that name. Only the deviated example has such a leg
const LEGS = ['sample d4: true'];

// cement is no longer drawn above ground level, nor above the seabed round the outermost casing (plan section 17.8, user-16). The models that have such cement look
// different on purpose; the rest of their drawing is held to the record by drawing them once more with that one rule taken out
const AIR = { '49-calc-schem-draw.js': (s) => s.replace(/(function _cemFrom\([^)]*\) \{)/, '$1 return 0;'), '49-calc-schem-true.js': (s) => s.replace(/(function _cemFrom\([^)]*\) \{)/, '$1 return 0;') };
const inAir = (M) => { const r = M.ref, sea = r.offshore || r.water_ft > 0, g = r.elev_ft == null ? 0 : sea ? (r.water_ft > 0 ? r.elev_ft + r.water_ft : 0) : (r.gl_ft != null ? r.elev_ft - r.gl_ft : 0); return M.strings.some((s) => s.role === 'casing' && s.toc_ft != null && Math.max(s.toc_ft, s.top_ft) < g - 1e-6); };

// the codes of the casing strings count on from one string to the next (user-18): the record has them counted from 1 in every string
const CODES = { '49-calc-schem-model.js': (s) => s.replace("s.role === 'tubing' ? inner : casing", "s.role === 'tubing' ? inner : {}") };

// the names of the formations in the True view stand in the order of their depths (plan section 17.8, flow1-4): one more rule taken out for the record. Only the
// drawings of G-7 and H-8 differ by it
const NAMES = (s) => { const t = s.replace('T.dim, true, last)', 'T.dim, true)'); if (t === s) throw new Error('the rule for the names has moved'); return t; };
AIR['49-calc-schem-true.js'] = ((f) => (s) => NAMES(f(s)))(AIR['49-calc-schem-true.js']);

module.exports = [
  {
    name: 'INN9 wells without a string inside the tubing: drawings, layout, probe, codes, statistics, checks, normal form and hand-off as before section 19',
    wp: 'WSB-INNER', opts: false,
    run(app, assert) {
      const E = B.load(), base = B.read(), names = Object.keys(base);
      assert.ok(names.length >= 60 && names.filter((k) => /^sample /.test(k)).length === 8, 'the eight examples and the fixture models (' + names.length + ')');
      const d = B.differences(B.load({ edit: Object.assign({}, AIR, CODES) })), exp = d.filter((x) => /: exp$/.test(x)).map((x) => x.replace(/: exp$/, ''));
      assert.deepStrictEqual(d.filter((x) => !/: exp$/.test(x)), LEGS.concat(ASKED), 'no difference but the named legs of D-4, and the question and the picture of SC11B');
      const now = B.differences(B.load({ edit: CODES })).filter((x) => d.indexOf(x) === -1), models = B.models(E); assert.ok(now.length > 10 && now.every((x) => /: (svg|paper|true|probe)$/.test(x)), now.join(', '));
      const air = names.filter((k) => inAir(models[k])); assert.deepStrictEqual(names.filter((k) => now.includes(k + ': svg')), air, 'only the wells with cement above the ground or in the sea'); assert.ok(air.includes('sample h8') && air.includes('sample c3') && !air.includes('sample a1'));
      const named = B.differences(B.load({ edit: { '49-calc-schem-true.js': NAMES } })), full = B.differences(E); assert.deepStrictEqual(full.filter((x) => named.indexOf(x) === -1), ['sample g7: true', 'sample h8: true'].filter((x) => named.indexOf(x) === -1), 'the order of the names changes nothing else');
      const M = models['scenario SC11B'], ask = E.S.checks(M).filter((c) => c.code === 'INNER_ASK'); assert.strictEqual(ask.length, 1); assert.strictEqual(ask[0].sev, 'note');
      const all = models; names.filter((k) => k !== 'scenario SC11B').forEach((k) => assert.deepStrictEqual(Object.keys(E.S.nest(all[k])), [], k + ': no string inside another one'));
      assert.deepStrictEqual(exp, EXP_CHANGED, 'the hand-off changed exactly where it is meant to');
    },
  },
];
