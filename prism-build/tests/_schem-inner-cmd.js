// prism-build/tests/_schem-inner-cmd.js — typed forms of a string inside the tubing beyond the 22 of the contract fixture (docs/WELL-SCHEMATIC-PLAN.md section
// 19.11), read by schem-inner-cmd.test.js. Not a test. Every expected depth is the number typed (in ft, metres / 0.3048) or worked out from example A-1:
//   Tubing 3-1/2" (ID 2.992, drift 2.867) 0-7600 with the valve 310-316, sleeve 7440, packer 7510, nipple 7570, guide 7598; top perforation 9850.
// Every case runs in feet and in metres, with the decimal point and with the decimal comma (then "1.9" is typed "1,9"). A depth without a unit is read in
// the display unit, so such a case says for which one it is (u: 'ft' | 'm').
//   t      the text                     u      only in this display unit          on     the active string when it is not Tubing
//   after  lines typed before it        w      the example well (default a1)       n      strings inside another one afterwards (default 1)
//   s      the string it makes or changes: host, name, kind, pipe, top, bot (ft), od, id, wt (in, lb/ft; null = not entered), first (the kind of its first row),
//          rows (all kinds)            tbg    the bottom of the Tubing afterwards (default 7600)
//   err    the refusal instead; the well is unchanged                            say    texts of the preview, a note or the refusal        ask    a question to confirm
'use strict';
const M = (m) => m / 0.3048, MM = (x) => x / 25.4;
const VS = { host: 'Tubing', name: 'Velocity string', kind: 'tubing', pipe: 'tubing', od: 1.9, id: 1.61, wt: 2.9, top: 330, bot: 7000, first: 'hangpack' };
const CT = { host: 'Tubing', name: 'Coiled tubing', kind: 'work', pipe: 'ct', od: MM(50), id: null, wt: null, top: 0, bot: M(2100), first: 'ct', rows: 'ct' };
const vs = (o) => Object.assign({}, VS, o), ct = (o) => Object.assign({}, CT, o);
const ONE = 'velocity string 1.9 from 330 ft to 7000 ft';
const TPL = 'hangpack tubing nipple tubing muleshoe';

const CASES = [
  // ── a new one: word order, verbs, units ──
  { t: 'hang a velocity string 1.9 at 330 ft down to 7000 ft', s: vs({ rows: TPL }) },
  { t: 'Please run a new 1.9" velocity string from 330 ft to 7000 ft.', s: VS },
  { t: 'install 1.9" 2.9 lb/ft L80 velocity string 330-7000 ft', s: vs({ grade: 'L80' }) },
  { t: '1.9 velocity string from 330 to 7000 ft', s: VS },
  { t: 'velocity string 1.9 330 ft to 7000 ft', s: VS },
  { t: 'velocity string 1.9 to 7000 ft from 330 ft', s: VS },
  { t: 'velocity string 1.9 from 330 ft - 7000 ft', s: VS },
  { t: 'velocity string 1.9 in 2.9 lb/ft inside the tubing from 330 to 7000 ft', s: VS },
  { t: 'velocity string 1.9 in the 3-1/2" tubing from 330 to 7000 ft', s: VS },
  { t: 'velocity string from 330 to 7000 ft 1.9 in 2.9 lb/ft', s: VS },
  { t: 'velocity string 1.9 hung off at 330 ft, landed at 7000 ft', s: VS },
  { t: 'velocity string 1.9, top 330 ft, end 7000 ft', s: VS },
  { t: 'velocity string 48.3 mm from 330 ft to 7000 ft', s: VS },
  { t: 'siphon string 1.9 in a hang-off packer at 330 ft to 7000 ft', s: VS },
  { t: 'syphon string 1.9 from 330 ft to 7000 ft', s: VS },
  { t: 'hang 1.9 tubing inside the tubing from 330 ft to 7000 ft', s: VS },
  { t: 'tubing 1.9 inside string 5 from 330 ft to 7000 ft', s: VS },
  { t: 'inside the tubing run a velocity string 1.9 from 330 ft to 7000 ft', s: VS },
  { t: 'inner string 1.9 inside Tubing from 330 ft to 7000 ft', s: VS },
  { t: 'hang off a velocity string 1.9 at 330 ft, end 7000 ft', s: VS },
  { t: 'velocity string 1.9 from 330 to 7000 ft on the tubing', s: VS },
  { t: 'velocity string 1.9 x 2.9# from 330 ft to 7000 ft', s: VS },
  { t: 'velocity string 1.9 OD 1.61 ID from 330 ft to 7000 ft', s: VS },
  { t: 'velocity string OD 1.9 in ID 1.61 in from 330 ft to 7000 ft', s: VS },
  { t: 'velocity string 1.9 from 100 to 2100', u: 'm', s: vs({ top: M(100), bot: M(2100) }) },
  { t: 'velocity string 1.9 from 100 to 2 100 m', s: vs({ top: M(100), bot: M(2100) }) },
  { t: 'velocity string 1.9 from 100 metres to 2100 metres', s: vs({ top: M(100), bot: M(2100) }) },
  { t: 'velocity string 1.9 from 100 m to 7000 ft', s: vs({ top: M(100), bot: 7000 }) },
  // ── how it hangs ──
  { t: 'velocity string 1.9 from 330 ft to 7000 ft with a hang-off tool', s: vs({ first: 'hangslip' }), say: ['without a seal'] },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, no seal', s: vs({ first: 'hangslip' }) },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, sealed', s: VS },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, hang none', s: vs({ first: 'tubing', rows: 'tubing' }) },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, bare pipe', s: vs({ rows: 'hangpack tubing' }) },
  { t: 'velocity string 1.9 from surface to 7000 ft', s: vs({ top: 0, first: 'thanger' }), say: ['cannot close'] },
  { t: 'hang velocity string 1.9 from the wellhead to 7000 ft', s: vs({ top: 0, first: 'thanger' }) },
  { t: 'velocity string 1.9 to 7000 ft, hang wellhead', s: vs({ top: 0, first: 'thanger' }) },
  { t: 'velocity string 1.9 from 0 ft to 7000 ft', s: vs({ top: 0, first: 'thanger' }) },
  { t: 'velocity string 1.9 from 200 ft to 7000 ft', s: vs({ top: 200 }), say: ['cannot close'] },
  // ── depths against something ──
  { t: 'velocity string 1.9 from below the valve to 7000 ft', s: vs({ top: 316 }) },
  { t: 'velocity string 1.9 from 20 ft below the subsurface valve to 100 ft above the packer', s: vs({ top: 336, bot: 7410 }) },
  { t: 'velocity string 1.9 from 330 ft to the bottom of the tubing', s: vs({ bot: 7600 }) },
  { t: 'velocity string 1.9 from 330 ft to 50 ft above the top perforation', s: vs({ bot: 9800 }), say: ['below Tubing'] },
  // ── sizes and fields ──
  { t: 'velocity string from 330 ft to 7000 ft', s: vs({ od: null, id: null, wt: null }), say: ['Its size is not known yet.'] },
  { t: 'velocity string 2 in from 330 ft to 7000 ft', s: vs({ pipe: 'ct', od: 2, id: null, wt: null }), say: ['No inside diameter'] },
  { t: 'velocity string 1-3/4 from 330 ft to 7000 ft, id 1.5 in', s: vs({ pipe: 'ct', od: 1.75, id: 1.5, wt: null }) },
  { t: 'velocity string 2 in from 330 ft to 7000 ft, pipe tubing, id 1.7 in', s: vs({ od: 2, id: 1.7, wt: null }) },
  { t: 'velocity string of 50 mm coiled tubing from 330 ft to 7000 ft', s: vs({ pipe: 'ct', od: MM(50), id: null, wt: null }) },
  { t: 'coiled tubing velocity string 50 mm from 330 ft to 7000 ft', s: vs({ pipe: 'ct', od: MM(50), id: null, wt: null }) },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, name Siphon A, grade L80, connection EUE', s: vs({ name: 'Siphon A', grade: 'L80', conn: 'EUE' }) },
  // ── coiled tubing ──
  { t: 'coiled tubing 50 mm, id 40 mm, from the wellhead, to 2100 m', s: ct({ id: MM(40) }) },
  { t: 'coiled tubing OD 50 mm ID 40 mm from surface to 2100 m', s: ct({ id: MM(40) }) },
  { t: 'run coiled tubing 50 mm od 40 mm id from surface to 2100 m', s: ct({ id: MM(40) }) },
  { t: 'ct 50 mm from surface to 2100 m', s: CT },
  { t: 'coiled tubing 1.9 from the wellhead to 2100 m', s: ct({ od: 1.9 }), say: ['No inside diameter'] },      // the bore of jointed 1.9" pipe is not the bore of coiled tubing
  { t: 'hang coiled tubing 50 mm from 330 ft to 7000 ft', s: ct({ kind: 'tubing', top: 330, bot: 7000, first: 'hangpack', rows: 'hangpack ct nipple ct muleshoe' }) },
  { t: 'work string 1.9 inside the tubing from the wellhead to 7000 ft', s: vs({ name: 'Work string', kind: 'work', top: 0, first: 'tubing', rows: 'tubing' }) },
  // ── the string that is there ──
  { after: [ONE], t: 'velocity string to 6000 ft', s: vs({ bot: 6000, rows: TPL }) },
  { after: [ONE], t: 'velocity string 1.9 from 330 ft to 7000 ft', s: VS, say: ['nothing to change'] },
  { after: [ONE], t: 'velocity string from 400 ft', s: vs({ top: 400 }) },
  { after: [ONE], t: 'velocity string from 400 ft to 6500 ft', s: vs({ top: 400, bot: 6500 }) },
  { after: [ONE], t: 'velocity string from 7100 ft to 7500 ft', s: vs({ top: 7100, bot: 7500 }) },
  { after: [ONE], t: 'velocity string from the wellhead', s: vs({ top: 0, first: 'thanger' }), say: ['in place of the hang-off packer', 'cannot close'] },
  { after: ['velocity string 1.9 from the wellhead to 7000 ft'], t: 'velocity string from 330 ft', s: vs({ rows: TPL }) },
  { after: [ONE], t: 'velocity string, hang open', s: vs({ first: 'hangslip' }) },
  { after: [ONE], t: 'velocity string 2 in, id 1.7 in', s: vs({ pipe: 'ct', od: 2, id: 1.7, wt: null }) },
  { after: ['velocity string from 330 ft to 7000 ft'], t: 'velocity string 1.9', s: VS },
  { after: [ONE], t: 'set bottom of velocity string to 7100 ft', s: vs({ bot: 7100 }) },
  { after: [ONE], t: 'set velocity string bottom to 7100 ft', s: vs({ bot: 7100 }) },
  { after: [ONE], t: 'template velocity to 6900 ft', s: vs({ bot: 6900, rows: TPL }) },
  { after: [ONE], on: 'Velocity string', t: 'string to 7100 ft', s: vs({ bot: 7100 }) },
  { after: [ONE], on: 'Velocity string', t: 'tubing to 7700 ft', s: VS, tbg: 7700 },
  { after: [ONE], on: 'Velocity string', t: 'tubing 3-1/2" to 7700 ft', s: VS, tbg: 7700 },
  { after: [ONE], t: 'nipple on the velocity string at 5000 ft', s: vs({ rows: 'hangpack tubing nipple tubing nipple tubing muleshoe' }), say: ['on Velocity string'] },
  { after: [ONE], t: 'delete the landing nipple on the velocity string', s: vs({ rows: 'hangpack tubing muleshoe' }) },
  { after: [ONE], t: 'delete LN2', s: vs({ rows: 'hangpack tubing muleshoe' }) },
  { after: [ONE, 'rename velocity string to Siphon'], t: 'Siphon to 7100 ft', s: vs({ name: 'Siphon', bot: 7100 }) },
  { after: [ONE, 'rename velocity string to Siphon'], t: 'velocity string to 7100 ft', s: vs({ name: 'Siphon', bot: 7100 }) },
  { after: [ONE], t: 'velocity string to 7650 ft', s: vs({ bot: 7650 }), say: ['50.00 ft below Tubing|15.24 m below Tubing'] },
  { after: [ONE, 'velocity string to 7590 ft'], t: 'tubing to 7580 ft', s: vs({ bot: 7590 }), tbg: 7580, say: ['below Tubing'] },
  { after: [ONE], t: 'new velocity string 1.9 from 7100 ft to 7500 ft', n: 2, s: vs({ name: 'Velocity string 2', top: 7100, bot: 7500 }) },
  { after: [ONE], on: 'Velocity string', t: 'delete the velocity string', n: 0 },
  { after: [ONE], t: 'remove string Velocity string', n: 0 },
  { after: [ONE], on: 'Velocity string', t: 'delete the tubing and the velocity string', n: 0, tbg: null },
  { after: [ONE], on: 'Velocity string', t: 'delete the tubing', n: 0, tbg: null, say: ['delete the tubing and the velocity string', 'now stands on its own'] },
  { after: [ONE, 'delete the tubing', 'tubing 3-1/2" 9.3 lb/ft to 7600 ft'], t: 'velocity string inside the tubing', s: VS },
  { after: [ONE], on: 'Velocity string', t: 'nipple at 7590 ft on the tubing', s: VS, tbg: 7600 },
  { after: [ONE], on: 'Velocity string', t: 'nipple at 7590 ft', err: 'AMBIGUOUS', say: ['a depth of Tubing only'] },      // it would lengthen the velocity string by 590 ft
  { after: [ONE], on: 'Velocity string', t: 'nipple at 200 ft', err: 'AMBIGUOUS' },
  // ── the dual well: two strings can hold one ──
  { w: 'e5', on: 'Short string', t: 'velocity string 1.9 from 460 ft to 8000 ft', s: vs({ host: 'Short string', top: 460, bot: 8000 }) },
  { w: 'e5', t: 'velocity string 1.9 inside the long string from 460 ft to 8000 ft', s: vs({ host: 'Long string', top: 460, bot: 8000 }) },
  { w: 'e5', on: null, t: 'velocity string 1.9 from 460 ft to 8000 ft', err: 'AMBIGUOUS', say: ['Long string', 'Short string'] },
  // ── one letter off is a question to confirm ──
  { t: 'velocty string 1.9 from 330 ft to 7000 ft', s: VS, ask: true },
  // ── questions and refusals: nothing is drawn ──
  { t: 'velocity string', err: 'NO_DEPTH', say: ['where it hangs and where it ends'] },
  { t: 'velocity string 1.9 at 330 ft', err: 'AMBIGUOUS', say: ['hang at 330 ft or end there'] },
  { t: 'velocity string 1.9 7000 ft', err: 'AMBIGUOUS' },
  { t: 'hang velocity string 1.9 at 330 ft', err: 'NO_DEPTH', say: ['where it ends'] },
  { t: '1.9 tubing inside the tubing at 330 ft', err: 'AMBIGUOUS' },                                  // never a run of 1.9" pipe on the tubing
  { t: 'coiled tubing inside the tubing at 330 ft', err: 'AMBIGUOUS' },
  { t: '2-3/8 drill pipe inside the tubing at 330 ft', err: 'NO_DEPTH' },
  { t: 'velocity string 1.9 330 to 7000 ft', err: 'BAD_NUMBER', say: ['"330"'] },
  { t: 'velocity string 2 from 330 ft to 7000 ft', err: 'BAD_NUMBER', say: ['"2"'] },
  { t: 'velocity string 2 330 ft to 7000 ft', err: 'BAD_NUMBER', say: ['"2"'] },                      // never 2,330 ft
  { t: 'velocity string 1.9 from 330 ft to 7000 ft 25', err: 'BAD_NUMBER', say: ['"25"'] },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft to 7200 ft', err: 'BAD_NUMBER', say: ['twice'] },
  { t: 'velocity string 1.9 from 7000 ft to 330 ft', err: 'BAD_ORDER' },
  { t: 'velocity string 1.9 banana from 330 ft to 7000 ft', err: 'UNKNOWN_VERB', say: ['banana'] },
  { t: 'velocity string 1.9 from 330 ft to 7000 bar', err: 'UNKNOWN_VERB|BAD_NUMBER|BAD_UNIT', say: ['bar'] },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, colour blue', err: 'UNKNOWN_VERB|BAD_NUMBER' },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft, serial 12', err: 'BAD_KIND', say: ['serial'] },
  { t: 'velocity string 2-7/8" from 330 ft to 7000 ft', err: 'BAD_LEN', say: ['does not go inside Tubing'] },
  { t: 'coiled tubing 50 x 40 mm from the wellhead to 2100 m', err: 'AMBIGUOUS', say: ['wall'] },
  { t: 'coiled tubing 50 mm from the wellhead to 2100 m, id 60 mm', err: 'BAD_LEN', say: ['smaller than the outside diameter'] },
  { t: 'coiled tubing 50 mm to 2100 m', err: 'NO_DEPTH', say: ['wellhead'] },
  { t: 'coiled tubing 50 mm from 330 ft to 7000 ft', err: 'AMBIGUOUS', say: ['hang coiled tubing 50 mm'] },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft inside the production casing', err: 'BAD_KIND', say: ['Production casing is a casing string'] },
  { t: 'velocity string 1.9 inside the long string from 330 ft to 7000 ft', err: 'NO_TARGET' },
  { t: 'velocity string 1.9 from 7700 ft to 8000 ft', err: 'BAD_DEPTH', say: ['above the end of Tubing'] },
  { after: [ONE], t: 'velocity string from 312 ft', err: 'BAD_DEPTH', say: ['is inside Subsurface valve'] },
  { after: [ONE], t: 'velocity string to 340 ft', err: 'WOULD_CUT' },
  { after: [ONE], t: 'velocity string to 200 ft', err: 'BAD_ORDER' },
  { after: [ONE], t: 'velocity string 3-1/2"', err: 'BAD_LEN' },
  { after: [ONE], t: 'coiled tubing 50 mm from the wellhead to 2100 m', err: 'OVERLAP' },
  { after: [ONE], t: 'velocity string', err: 'NO_DEPTH', say: ['is there already'] },
  { after: [ONE], t: 'raise the velocity string 10 ft', err: 'AMBIGUOUS', say: ['hangs at', 'ends at'] },
  { after: [ONE], t: 'move the velocity string to 400 ft', err: 'AMBIGUOUS' },
  { after: [ONE], t: 'set depth of velocity string to 400 ft', err: 'AMBIGUOUS' },
  { after: [ONE], t: 'coiled tubing inside the velocity string to 5000 ft', err: 'BAD_KIND' },
  { t: 'coiled tubing connector at 2000 ft', err: 'UNKNOWN_ITEM' },
  { t: 'velocity string 1.9 from 330 ft to 7000 ft and nipple at 6000 ft', err: 'UNKNOWN_VERB', say: ['One item per line', 'velocity string 1.9 from 330 ft to 7000 ft; nipple at 6000 ft'] },
  { t: 'velocity string 1.9 from -5 ft to 7000 ft', err: 'OUT_OF_RANGE|BAD_NUMBER' },
  { t: 'pull the velocity string', err: 'NO_TARGET' },
  { t: 'capillary tube in the tubing to 7000 ft', err: 'BAD_NUMBER', say: ['size', 'capillary string 1/4 x'] }
];
module.exports = { VERSION: 'schem-inner-cmd-2', CASES, ONE, M, MM };
