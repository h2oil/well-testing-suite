// A string inside the tubing, typed: the findings of the third review (docs/WELL-SCHEMATIC-PLAN.md section 19.16 V). Every line runs in feet and, where it has a
// unit of its own, in metres and with the decimal comma. Expected depths are the numbers typed or those of example A-1 (head of _schem-inner-cmd.js).
//
//   INY1  two things in one line: given back in two parts, nothing changed, nothing dropped (words-1, words-10); every part offered reads
//   INY2  "the packer" with the string inside as the current one, and a move to a depth only the other string has: a question, and its answers work (words-2)
//   INY3  the hang-off, the top and the end of the string, moved in every way of saying it: never bare pipe above the hang-off, the end items stay together (words-3, words-4)
//   INY4  pipe: an inside diameter as wide as the pipe is refused; another weight, size or kind of pipe never keeps the old inside diameter (words-5, -8, -17)
//   INY5  "the tubing" is never the string inside it, whatever that one is called and also when the tubing is gone; a name is given once (words-6, -7, -16)
//   INY6  every line a refusal offers is a line that works (words-9)
//   INY7  one delete line with a string and a row, from either tab: the row of a string that goes goes with it, a name on both sides is a question (words-11, re-2)
//   INY8  misspelled names in every verb are a question; the new name of a rename line is kept (words-12)
//   INY9  the everyday ways to change the string; a string that is there is never "not in this schematic" (words-13)
//   INY10 set, duplicate and select name the string of the row; a hang-off item on the tubing (words-14, -15)
//   INY11 a set line that names two strings: both parts are given back, or both are changed; the word tubing is never dropped (re-1)
//   INY12 the string whose tubing was removed: its end items stay together in every way of saying it (re-6)
'use strict';
const B = require('./_schem-inner-base.js');
const { plain, canon, freeze } = require('./_schem-env.js');
const WP = 'WSB-INNER', ONE = 'velocity string 1.9 from 330 ft to 7000 ft', V = 'Velocity string', T = 'Tubing', TPL = 'hangpack tubing nipple tubing muleshoe';
const E = {}, eng = (m, dc) => { const k = [!!m, !!dc].join(); if (!E[k]) { E[k] = B.load({ metric: !!m, dc: !!dc }); E[k].S.FEATURES.velocityTemplate = true; } return E[k]; };
const str = (M, n) => M.strings.filter((s) => s.name === n)[0], bot = (s) => s.rows.reduce((d, r) => d + r.len_ft, s.top_ft), kinds = (s) => s.rows.map((r) => r.kind).join(' ');
const said = (R) => R.lines.map((l) => l.text).join('\n');
const comma = (t) => t.replace(/(\d)\.(\d)/g, '$1,$2');
// plan of one entry; on = the string of the current tab
function run(M, t, on, m, dc) { const X = eng(m, dc), s = on ? str(M, on) : M.strings.filter((x) => x.role === 'tubing')[0]; const R = plain(X.C.plan(freeze(M), dc ? comma(t) : t, { metric: !!m, sid: s ? s.id : undefined })); if (!R.ok) { R.code = R.errors.map((e) => e.code).join(); if (R.M2 !== null) throw new Error('an error draws something: ' + t); } return R; }
const well = (lines, w) => (lines || []).reduce((M, t) => { const R = run(M, t); if (!R.ok) throw new Error(t + ': ' + said(R)); return R.M2; }, plain(eng().L.SAMPLES[w || 'a1'].build()));
const near = (assert, a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, what + ': ' + a + ' vs ' + b);
const only = (assert, R, M, n, what) => M.strings.forEach((s) => { if (s.name !== n) assert.strictEqual(canon(R.M2.strings.filter((x) => x.id === s.id)[0]), canon(s), what + ': ' + s.name + ' is as it was'); });

module.exports = [
  { name: 'INY1 two things in one line are given back in two parts: nothing is changed and nothing is dropped', wp: WP, opts: false, run(app, assert) {
    const A = well(), W = well([ONE]), X1 = 'One string per line, or a semicolon between them: ', X2 = 'One item per line, or a semicolon between them: ';
    const C = [[W, 'velocity string, tubing to 8000 ft', X1 + 'velocity string to 8000 ft; tubing to 8000 ft.'], [W, 'velocity string and tubing to 8000 ft', X1 + 'velocity string to 8000 ft; tubing to 8000 ft.'], [W, 'velocity string and the tubing to 8000 ft', X1 + 'velocity string to 8000 ft; tubing to 8000 ft.'],
      [W, 'velocity string with the tubing to 8000 ft', X1 + 'velocity string to 8000 ft; tubing to 8000 ft.'], [W, 'inner string and tubing to 8000 ft', X1 + 'inner string to 8000 ft; tubing to 8000 ft.'], [W, 'velocity string from 400 ft, tubing to 8000 ft', X1 + 'velocity string from 400 ft; tubing to 8000 ft.'],
      [W, 'velocity string and tubing to 2400 m', X1 + 'velocity string to 2400 m; tubing to 2400 m.'], [A, 'velocity string 1.9 from 330 ft, tubing to 8000 ft', X1 + 'velocity string 1.9 from 330 ft; tubing to 8000 ft.'],
      [A, 'coiled tubing 1.5 in from the wellhead, tubing to 8000 ft', X1 + 'coiled tubing 1.5 in from the wellhead; tubing to 8000 ft.'], [W, 'tubing to 9000 ft and velocity string to 8800 ft', X1 + 'tubing to 9000 ft; velocity string to 8800 ft.'],
      [W, 'velocity string to 8800 ft and tubing to 9000 ft', X1 + 'velocity string to 8800 ft; tubing to 9000 ft.'], [A, 'velocity string 1.9 from 330 ft to 7000 ft with a nipple at 6000 ft', X2 + 'velocity string 1.9 from 330 ft to 7000 ft; nipple at 6000 ft.'],
      [A, 'nipple at 6000 ft and velocity string 1.9 from 330 ft to 7000 ft', X2 + 'nipple at 6000 ft; velocity string 1.9 from 330 ft to 7000 ft.'],
      [A, 'velocity string 1.9 from 330 ft to 7000 ft, landing nipple at 6000 ft', X2 + 'velocity string 1.9 from 330 ft to 7000 ft; landing nipple at 6000 ft.']];
    C.forEach(([M, t, want]) => [null, V].forEach((on) => { if (on && !str(M, on)) return; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([m, dc]) => { const R = run(M, t, on, m, dc); assert.ok(!R.ok, t); assert.strictEqual(said(R), dc ? comma(want) : want, t); }); }));
    // what is not a second thing goes on reading: the pipe of the string, how it hangs, the string around it
    [['velocity string 1.9 from 330 ft to 7000 ft with a hang-off tool', 'hangslip'], ['velocity string 1.9 from 330 ft to 7000 ft, pipe tubing', 'hangpack'], ['velocity string 1.9 from 330 ft to 7000 ft on the tubing', 'hangpack'], ['velocity string 1.9 from 330 ft to 7000 ft, name "Siphon, tubing to 8000 ft"', 'hangpack']]
      .forEach(([t, k]) => { const R = run(A, t); assert.ok(R.ok, t + ': ' + said(R)); assert.strictEqual(R.M2.strings.filter((s) => s.in)[0].rows[0].kind, k); near(assert, bot(str(R.M2, T)), 7600, t); });
    let R = run(W, 'velocity string to 7200 ft; tubing to 8000 ft'); assert.ok(R.ok); near(assert, bot(str(R.M2, V)), 7200, 'both'); near(assert, bot(str(R.M2, T)), 8000, 'both');
    R = run(W, 'delete the tubing and the velocity string'); assert.ok(R.ok && !str(R.M2, V) && !str(R.M2, T));
  } },
  { name: 'INY2 "the packer" and a depth only the other string has are questions with two answers that work', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]);
    ['move the packer to 7400 ft', 'move packer to 7520 ft', 'lower the packer 20 ft', 'delete the packer', 'replace the packer with a retrievable packer', 'set packer bore to 2.5 in'].forEach((t) => { const R = run(W, t, V); assert.strictEqual(R.code, 'AMBIGUOUS', t);
      assert.strictEqual(said(R), 'Which packer: Hang-off packer of Velocity string at 330.00 ft, or Production packer of Tubing at 7,510.00 ft? Write: the hang-off packer, or: the packer on string 5.', t); assert.ok(run(W, t, T).ok, t + ' with the tubing as the current one'); });
    let R = run(W, 'move the packer on string 5 to 7400 ft', V); assert.ok(R.ok, said(R)); only(assert, R, W, T, 'packer'); assert.ok(/Production packer \(row 6\) of Tubing to 7,400/.test(said(R)));
    R = run(W, 'set bore of the hang-off packer to 1.5 in', V); assert.ok(R.ok, said(R)); assert.strictEqual(str(R.M2, V).rows[0].id_in, 1.5);
    R = run(W, 'move the nipple to 7590 ft', V); assert.strictEqual(R.code, 'AMBIGUOUS'); assert.ok(/7,590\.00 ft is a depth of Tubing only.*the nipple on string 5, or the nipple on string 6/.test(said(R)), said(R));
    assert.ok(run(W, 'move the nipple on string 5 to 7590 ft', V).ok); assert.ok(run(W, 'move the nipple to 6900 ft', V).ok); assert.ok(run(W, 'move LN2 to 7050 ft', V).ok);
    const M = plain(W); str(M, T).rows = str(M, T).rows.filter((r) => r.kind !== 'packer'); assert.ok(run(M, 'move the packer to 400 ft', V).ok, 'one packer: no question');
  } },
  { name: 'INY3 the top and the end of the string, moved in every way of saying it', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]), I9 = well([], 'i9'), OPEN = well([ONE + ', hang open']);
    const top = (M, t, want, on) => [[0, 0], [1, 0], [1, 1]].forEach(([m, dc]) => { if (m && !/ft|m\b/.test(t)) return; const R = run(M, t, on === undefined ? V : on, m, dc); assert.ok(R.ok, t + ': ' + said(R)); const s = str(R.M2, V), s0 = str(M, V); near(assert, s.top_ft, want, t); near(assert, bot(s), bot(s0), t + ': its end'); assert.strictEqual(kinds(s), kinds(s0), t); assert.ok(/its end stays at/.test(said(R)), said(R)); only(assert, R, M, V, t); });
    ['move the hang-off packer to 400 ft', 'move HOP1 to 400 ft', 'set hang-off packer top to 400 ft', 'move the top of the velocity string to 400 ft', 'move top to 400 ft', 'move the hang-off packer down 70 ft', 'move row 1 to 400 ft', 'move velocity string top to 400 ft', 'hang it at 400 ft', 'move the top of the velocity string down 70 ft', 'lower the top of the velocity string 70 ft'].forEach((t) => top(W, t, 400));
    ['move the hang-off packer to 320 ft', 'move the hang-off packer up 10 ft'].forEach((t) => top(W, t, 320)); top(OPEN, 'move the hang-off tool to 400 ft', 400); top(I9, 'move the hang-off packer to 500 ft', 500, T);
    // unset: still what it hangs by; the string whose tubing is gone too
    const U = plain(W); str(U, V).rows[0].state = 'unset'; top(U, 'move the hang-off packer to 400 ft', 400); const L = well([ONE, 'delete the tubing']); top(L, 'move the hang-off packer to 400 ft', 400);
    let R = run(W, 'move the hang-off packer to 312 ft', V); assert.strictEqual(R.code, 'BAD_DEPTH'); assert.ok(/first depth below it is 316\.00 ft/.test(said(R))); assert.strictEqual(run(W, 'move the hang-off packer down 1 row', V).code, 'BAD_KIND');
    const end = (t, want) => [[0, 0], [1, 1]].forEach(([m, dc]) => { const R1 = run(W, t, V, m, dc); assert.ok(R1.ok, t + ': ' + said(R1)); const s = str(R1.M2, V); near(assert, s.top_ft, 330, t); near(assert, bot(s), want, t); assert.strictEqual(kinds(s), TPL, t); assert.deepStrictEqual(s.rows.slice(-3).map((r) => r.len_ft), str(W, V).rows.slice(-3).map((r) => r.len_ft), t + ': nipple, joint and shoe together'); only(assert, R1, W, V, t); });
    ['raise the bottom of the velocity string 200 ft', 'move the bottom of the velocity string up 200 ft', 'shorten the velocity string by 200 ft', 'move bottom to 6800 ft'].forEach((t) => end(t, 6800));
    ['move the bottom of the velocity string to 7200 ft', 'move the end of the velocity string to 7200 ft', 'set end of the velocity string to 7200 ft', 'set bottom of the velocity string to 7200 ft', 'extend the velocity string 200 ft', 'move velocity string end to 7200 ft', 'velocity string to 7200 ft', 'change the velocity string to 7200 ft'].forEach((t) => end(t, 7200));
  } },
  { name: 'INY4 the inside diameter goes with the size, the weight and the kind of pipe', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]), P = (R, n) => { const p = str(R.M2, n).pipe; return [p.kind, p.od_in, p.id_in === undefined ? null : p.id_in, p.wt_ppf === undefined ? null : p.wt_ppf]; }, rows = (R, n) => str(R.M2, n).rows.filter((r) => r.od_in !== undefined && r.kind === str(R.M2, n).pipe.kind);
    [['velocity string id 40', 'The inside diameter (40 in) has to be smaller than the outside diameter (1.9 in). For millimetres write: id 40 mm.'], ['velocity string 2-3/8 id 40', 'The inside diameter (40 in) has to be smaller than the outside diameter (2.375 in). For millimetres write: id 40 mm.'], ['set id of the velocity string to 40', 'For millimetres write: id 40 mm.'], ['set tubing id to 3-1/2', 'has to be smaller than'], ['velocity string id 1.9 in', 'has to be smaller than']]
      .forEach(([t, x]) => { const R = run(W, t); assert.strictEqual(R.code, 'BAD_LEN', t); assert.ok(said(R).includes(x), said(R)); });
    let R = run(W, 'velocity string id 40.5', V, 1, 1); assert.strictEqual(R.code, 'BAD_LEN'); assert.ok(/For millimetres write: id 40,5 mm\./.test(said(R)), said(R)); assert.ok(run(W, 'velocity string id 40 mm').ok);
    [[W, 'velocity string 3.64 lb/ft', V, ['tubing', 1.9, null, 3.64], /not in the pipe table/], [W, 'set velocity string weight to 3.64 lb/ft', V, ['tubing', 1.9, null, 3.64], /not in the pipe table/], [W, 'velocity string pipe coiled tubing', V, ['ct', 1.9, null, null], /taken out until they are entered/],
      [W, 'velocity string 2-3/8 4.7 lb/ft', V, ['tubing', 2.375, 1.995, 4.7], /ID 1\.995 in/], [well(['velocity string 2-3/8 4.7 lb/ft from 330 ft to 7000 ft']), 'velocity string 5.3 lb/ft', V, ['tubing', 2.375, null, 5.3], /not in the pipe table/],
      [well(['velocity string 2-3/8 4.7 lb/ft from 330 ft to 7000 ft']), 'velocity string 5.95 lb/ft', V, ['tubing', 2.375, 1.867, 5.95], /1\.867 in/], [well([]), 'velocity string 1.9 3.64 lb/ft from 330 ft to 7000 ft', V, ['tubing', 1.9, null, 3.64], /not in the pipe table/],
      [well([]), 'set tubing size to 2-7/8', T, ['tubing', 2.875, null, null], /taken out/], [W, 'set tubing size to 2-7/8', T, ['tubing', 2.875, null, null], /taken out/], [W, 'set tubing weight to 10.3', T, ['tubing', 3.5, 2.922, 10.3], /2\.922 in/], [W, 'set tubing weight to 11', T, ['tubing', 3.5, null, 11], /not in the pipe table/],
      [W, 'set tubing size to 1.9', T, null, null]]
      .forEach(([M, t, n, want, note]) => { if (!want) return; const Q = run(M, t); assert.ok(Q.ok, t + ': ' + said(Q)); assert.deepStrictEqual(P(Q, n), want, t); assert.ok(note.test(said(Q)), t + ': ' + said(Q)); assert.ok(rows(Q, n).length); rows(Q, n).forEach((r) => assert.strictEqual(r.id_in === undefined ? null : r.id_in, want[2], t + ': its runs too')); });
    // one run of pipe follows the same rule
    const run3 = (t) => { const Q = run(W, t); assert.ok(Q.ok, t + ': ' + said(Q)); const r = str(Q.M2, T).rows[2]; return [r.od_in, r.id_in === undefined ? null : r.id_in, r.wt_ppf === undefined ? null : r.wt_ppf]; };
    assert.deepStrictEqual([run3('set size of row 3 to 2-7/8'), run3('set weight of row 3 to 10.3'), run3('set id of row 3 to 2.9 in')], [[2.875, null, null], [3.5, 2.922, 10.3], [3.5, 2.9, 9.3]]); assert.strictEqual(run(W, 'set id of row 3 to 40').code, 'BAD_LEN');
    // a typed inside diameter stays with another weight, and goes with another size
    R = run(run(W, 'velocity string id 1.5 in').M2, 'velocity string 3.64 lb/ft'); assert.deepStrictEqual(P(R, V), ['tubing', 1.9, 1.5, 3.64]); R = run(R.M2, 'velocity string 2-3/8'); assert.deepStrictEqual(P(R, V), ['tubing', 2.375, null, null]);
  } },
  { name: 'INY5 "the tubing" is never the string inside it, and a name is given once', wp: WP, opts: false, run(app, assert) {
    const L = well([ONE, 'delete the tubing']);
    ['delete the tubing', 'set tubing bottom to 8000 ft', 'set tubing grade to N80', 'rename the tubing to Main', 'nipple on the tubing at 5000 ft', 'select the tubing'].forEach((t) => { const R = run(L, t); assert.strictEqual(R.code, 'NO_TARGET', t); assert.strictEqual(said(R), 'There is no tubing in this schematic. Velocity string is a string of its own: write its name, for example: pull the velocity string.', t); });
    assert.ok(run(L, 'pull the velocity string').ok); let R = run(L, 'tubing to 8000 ft'); assert.ok(R.ok && R.M2.strings.filter((s) => s.role === 'tubing').length === 2); ['inner string to 7200 ft', 'velocity string inside the tubing', 'new velocity string 1.9 from 400 ft to 7000 ft'].forEach((t) => assert.strictEqual(run(L, t).code, 'NO_TARGET', t));
    R = run(L, 'velocity string to 7200 ft'); assert.ok(R.ok && R.M2.strings.filter((s) => s.role === 'tubing').length === 1); near(assert, bot(str(R.M2, V)), 7200, 'the string that is there');
    // the string inside is called Tubing too (an import, or the page): the word is the one around it
    const W = well([ONE]), same = plain(W); str(same, V).name = T; const id = W.strings.filter((s) => s.in)[0].id;
    ['Tubing', null].forEach(() => { R = plain(eng().C.plan(freeze(same), 'delete the tubing', { metric: false, sid: id })); assert.ok(R.ok, said(R)); assert.deepStrictEqual(R.M2.strings.filter((s) => s.role === 'tubing').map((s) => s.id), [id], 'the tubing around it went'); });
    R = plain(eng().C.plan(freeze(same), 'set tubing grade to N80', { metric: false, sid: id })); assert.strictEqual(R.M2.strings.filter((s) => s.id === id)[0].pipe.grade, ''); R = run(W, 'rename velocity string to Tubing'); assert.strictEqual(R.code, 'BAD_KIND'); assert.ok(/String 5 is called "Tubing" already/.test(said(R)));
    // one check wherever a name is typed: a change, a new string, the tubing itself (re-5); its own name in another spelling is no other name
    [[W, 'velocity string to 7200 ft, name Tubing', 'String 5 is called "Tubing" already. Give Velocity string a name of its own.'], [W, 'new velocity string 1.9 from 7100 ft to 7500 ft, name tubing', 'String 5 is called "Tubing" already. Give the new string a name of its own.'],
      [well(), 'velocity string 1.9 from 330 ft to 7000 ft, name Tubing', 'String 5 is called "Tubing" already. Give the new string a name of its own.'], [W, 'tubing to 7600 ft, name Velocity string', 'String 6 is called "Velocity string" already. Give Tubing a name of its own.']]
      .forEach(([M, t, x]) => [null, V].forEach((on) => { if (on && !str(M, on)) return; const Q = run(M, t, on); assert.strictEqual(Q.code, 'BAD_KIND', t); assert.strictEqual(said(Q), x, t); }));
    assert.ok(run(W, 'velocity string to 7200 ft, name VELOCITY string').ok && run(W, 'velocity string to 7200 ft, name Siphon').ok);
    { const D = plain(eng().C.describe(same, {})), lines = JSON.stringify(D); assert.ok(/name Tubing 2/.test(lines) && /described as Tubing 2/.test(lines), 'a record with two of one name still reads back'); }
    R = run(well(['velocity string 1.9 inside string 5 from 460 ft to 8000 ft'], 'e5'), 'delete the tubing'); assert.strictEqual(R.code, 'NO_TARGET'); assert.ok(/Say which one: Long string.*Short string/.test(said(R)), said(R));
  } },
  { name: 'INY6 every line a refusal offers is a line that works', wp: WP, opts: false, run(app, assert) {
    const A = well(), D = well([], 'e5');
    [[A, 'coiled tubing 1-1/2 to 7000 ft', 'NO_DEPTH', 2], [A, 'velocity string 1.9 to 7000 ft', 'NO_DEPTH', 1], [A, 'velocity string 1.9 at 7000 ft', 'AMBIGUOUS', 2], [A, 'coiled tubing 1-1/2 from 330 ft to 7000 ft', 'AMBIGUOUS', 2], [D, 'velocity string 1.9 at 7000 ft', 'AMBIGUOUS', 2]].forEach(([M, t, code, n]) => [[0, 0], [1, 0], [1, 1]].forEach(([m, dc]) => {
      const R = run(M, t, null, m, dc); assert.strictEqual(R.code, code, t); const offer = said(R).match(/(?:hang )?(?:coiled tubing|velocity string) [\d.,\/-]+ from .*? to (?:the bottom of (?:the tubing|string \d)|[\d.,]+ (?:ft|m)(?=[.,]))/g) || []; assert.strictEqual(offer.length, n, said(R));
      offer.forEach((x) => { const s = M.strings.filter((q) => q.role === 'tubing')[0], Q = plain(eng(m, dc).C.plan(freeze(M), x, { metric: !!m, sid: s.id })); assert.ok(Q.ok, x + ': ' + said(Q)); assert.strictEqual(Q.M2.strings.filter((q) => q.in).length, 1, x); }); }));
  } },
  { name: 'INY7 a string and a row in one delete line', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]), left = (R) => str(R.M2, T).rows.map((r) => r.kind);
    [V, T].forEach((on) => ['delete velocity string and packer', 'delete the packer and the velocity string'].forEach((t) => { const R = run(W, t, on); assert.ok(R.ok, t + ': ' + said(R)); assert.ok(!str(R.M2, V), t); assert.ok(!left(R).includes(/nipple/.test(t) ? 'nipple' : 'packer'), t + ': the one of the tubing'); assert.ok(left(R).includes('nipple')); }));
    // a row of the tubing that goes: it goes with it, and the velocity string keeps its hang-off; said in the preview
    [V, T].forEach((on) => [['delete tubing and packer', 'Production packer (row 6)'], ['delete the packer and the tubing', 'Production packer (row 6)'], ['delete tubing and LN1', 'Landing nipple (row 8)'], ['delete tubing and the valve', 'Subsurface valve (tubing-retrievable) (row 2)']].forEach(([t, x]) => {
      const R = run(W, t, on); assert.ok(R.ok, t + ': ' + said(R)); assert.ok(!str(R.M2, T), t); assert.strictEqual(canon(str(R.M2, V).rows), canon(str(W, V).rows), t + ': the velocity string keeps its rows'); assert.ok(said(R).includes(x + ' goes with Tubing.'), said(R)); assert.ok(!/Delete (?:Hang|Landing)/.test(said(R)), said(R)); }));
    // on both: a question, and what it offers works; a code is one row of the well, whatever goes
    [V, T].forEach((on) => [['delete tubing and nipple', T, V, 6], ['delete nipple and tubing', T, V, 6], ['delete velocity string and the nipple', V, T, 5]].forEach(([t, go, stay, n]) => {
      let R = run(W, t, on); assert.strictEqual(R.code, 'AMBIGUOUS', t); assert.ok(said(R).includes('the one of ' + go + ' goes with it, and ' + stay + ' has one too'), said(R)); assert.ok(said(R).includes('write: the nipple on string ' + n + '.'), said(R));
      R = run(W, t.replace(/(?:the )?nipple/, 'the nipple on string ' + n), on); assert.ok(R.ok, said(R)); assert.ok(!str(R.M2, go) && !/nipple/.test(kinds(str(R.M2, stay))), t); }));
    [V, T].forEach((on) => { let R = run(W, 'delete tubing and LN2', on); assert.ok(R.ok && !str(R.M2, T) && !/nipple/.test(kinds(str(R.M2, V))), said(R)); R = run(W, 'delete velocity string and all nipples', on); assert.ok(R.ok && !str(R.M2, V) && !/nipple/.test(kinds(str(R.M2, T))), said(R)); });
    let R = run(W, 'delete velocity string and row 3', V); assert.ok(R.ok && !str(R.M2, V)); assert.strictEqual(canon(str(R.M2, T)), canon(str(W, T)), 'row 3 went with its string'); R = run(W, 'delete velocity string and banana', V); assert.strictEqual(R.code, 'NO_TARGET'); assert.ok(/banana/.test(said(R)));
  } },
  { name: 'INY8 misspelled names are a question in every verb', wp: WP, opts: false, run(app, assert) {
    const A = well(), W = well([ONE]);
    [[A, 'velocity strnig 1.9 from 330 ft to 7000 ft', 'velocity string'], [A, 'velosity strnig 1.9 from 330 ft to 7000 ft', 'velocity string'], [A, 'coiled tubng 1-1/2 from surface to 7000 ft', 'coiled tubing'], [W, 'velocity stirng to 2200 ft', 'velocity string'], [W, 'pull velosity string', 'velocity string'], [W, 'delete the velocty string', 'velocity string'], [W, 'remove the velocity strng', 'velocity string'],
      [W, 'set velosity string top to 400 ft', 'velocity string'], [W, 'move the bottom of the velocity strng to 7200 ft', 'velocity string'], [W, 'rename velosity string to Siphon', 'velocity string']].forEach(([M, t, meant]) => { const R = run(M, t); assert.ok(R.ok, t + ': ' + said(R)); assert.strictEqual(R.ask, true, t); assert.ok(said(R).includes('Did you mean ' + meant + ' for "'), said(R)); });
    let R = run(W, 'rename velocity string to Velosity string'); assert.ok(R.ok && !R.ask && str(R.M2, 'Velosity string')); R = run(W, 'velocity string to 7100 ft'); assert.ok(R.ok && !R.ask);
    R = run(run(W, 'rename velocity string to Siphon').M2, 'delete the siphn'); assert.ok(R.ok && R.ask, said(R));
  } },
  { name: 'INY9 the everyday ways to change the string; one that is there is never said not to be', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]);
    ['change the velocity string to 2-3/8', 'make the velocity string 2-3/8'].forEach((t) => { const R = run(W, t); assert.ok(R.ok, said(R)); assert.strictEqual(str(R.M2, V).pipe.od_in, 2.375, t); });
    ['pull the velocity string out of the tubing', 'pull the velocity string from the tubing', 'take the velocity string out of the tubing'].forEach((t) => { const R = run(W, t); assert.ok(R.ok && !str(R.M2, V) && str(R.M2, T), t + ': ' + said(R)); });
    let R = run(W, 'replace the velocity string with coiled tubing'); assert.strictEqual(R.code, 'BAD_KIND'); assert.ok(/pull the velocity string/.test(said(R)));
    ['replace the velocity string with a nipple', 'move the velocity string top 400 ft', 'duplicate the velocity string', 'group the velocity string', 'move velocity string somewhere'].forEach((t) => { R = run(W, t); assert.ok(!R.ok, t); assert.ok(!/There is no "velocity/.test(said(R)), t + ': ' + said(R)); });
  } },
  { name: 'INY10 the preview names the string of a row; what holds a string inside is no part of the tubing', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]), A = well();
    [['set the nipple bore to 1.5 in', 'Landing nipple (row 3) of Velocity string'], ['set bore of the valve to 2.75 in', 'Subsurface valve (tubing-retrievable) (row 2) of Tubing'], ['duplicate the nipple', 'Landing nipple (row 3) of Velocity string'], ['set length of the hang-off packer to 5 ft', '(row 1) of Velocity string']].forEach(([t, x]) => { const R = run(W, t, V); assert.ok(R.ok, t + said(R)); assert.ok(R.lines.filter((l) => l.kind === 'do')[0].text.includes(x), said(R)); });
    assert.ok(!/ of Tubing/.test(run(A, 'set the nipple bore to 1.5 in').lines.filter((l) => l.kind === 'do')[0].text), 'a well without one reads as before');
    let R = run(W, 'hang-off packer at 400 ft', T); assert.strictEqual(R.code, 'BAD_KIND'); assert.ok(/To move the one of Velocity string write: velocity string from 400 ft\./.test(said(R)), said(R)); R = run(W, 'velocity string from 400 ft', T); near(assert, str(R.M2, V).top_ft, 400, 'the line offered'); assert.ok(run(W, 'hang-off packer on the tubing at 400 ft', T).ok, 'said in full');
    R = run(A, 'hang-off tool at 400 ft'); assert.ok(R.ok && R.ask && /holds a string inside the tubing/.test(said(R)), said(R));
  } },
  { name: 'INY11 a set line that names two strings changes both or is given back in two parts; tubing is never dropped', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]), X1 = 'One string per line, or a semicolon between them: ', both = (R, a, b) => { near(assert, bot(str(R.M2, V)), a, 'velocity string'); near(assert, bot(str(R.M2, T)), b, 'tubing'); };
    [['set velocity string and tubing to 8000 ft', 'set velocity string to 8000 ft; set tubing to 8000 ft', 8000, 8000], ['set velocity string, tubing bottom to 8000 ft', 'set velocity string bottom to 8000 ft; set tubing bottom to 8000 ft', 8000, 8000], ['set velocity string and tubing bottom to 7700 ft', 'set velocity string bottom to 7700 ft; set tubing bottom to 7700 ft', 7700, 7700],
      ['set velocity string top to 400 ft, tubing to 8000 ft', 'set velocity string top to 400 ft; set tubing to 8000 ft', 7000, 8000], ['set the velocity string to 8000 ft and the tubing', 'set velocity string to 8000 ft; set tubing to 8000 ft', 8000, 8000], ['set tubing bottom to 8000 ft and velocity string bottom to 7200 ft', 'set tubing bottom to 8000 ft; set velocity string bottom to 7200 ft', 7200, 8000],
      ['set velocity string and tubing grade to N80', 'set velocity string grade to N80; set tubing grade to N80', 7000, 7600], ['set velocity string and tubing top to 400 ft', 'set velocity string top to 400 ft; set tubing top to 400 ft']]
      .forEach(([t, two, a, b]) => [V, T].forEach((on) => [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([m, dc]) => { let R = run(W, t, on, m, dc); assert.ok(!R.ok && !R.lines.some((l) => l.kind === 'do'), t + ': ' + said(R)); assert.strictEqual(said(R), dc ? comma(X1 + two + '.') : X1 + two + '.', t);
        if (a) { R = run(W, two, on, m, dc); assert.ok(R.ok, two + ': ' + said(R)); both(R, a, b); } })));
    [V, T].forEach((on) => { let R = run(W, 'set tubing, velocity string bottom to 8000 ft', on); assert.ok(R.ok, said(R)); both(R, 8000, 8000); R = run(W, 'set velocity string to 7200 ft, nipple at 6000 ft', on); assert.strictEqual(said(R), 'One item per line, or a semicolon between them: set velocity string to 7200 ft; nipple at 6000 ft.');
      ['velocity string tubing to 8000 ft', 'set velocity string tubing to 8000 ft'].forEach((t) => { R = run(W, t, on); assert.strictEqual(R.code, 'UNKNOWN_VERB', t); assert.ok(/^"tubing" was not read in this line about the velocity string\./.test(said(R)), said(R)); });
      // the pipe, the string around it and a name with "and" are no second string
      ['set velocity string 1.9 tubing to 7200 ft', 'set velocity string in the tubing to 7200 ft', 'set velocity string to 7200 ft on the tubing', 'velocity string pipe tubing to 7200 ft', 'set velocity string to 7200 ft'].forEach((t) => { R = run(W, t, on); assert.ok(R.ok, t + ': ' + said(R)); both(R, 7200, 7600); });
      R = run(W, 'set velocity string name to Siphon and Tubing', on); assert.ok(R.ok && str(R.M2, 'Siphon and Tubing'), said(R)); });
  } },
  { name: 'INY12 a string whose tubing was removed keeps its nipple, its short joint and its shoe together at its end', wp: WP, opts: false, run(app, assert) {
    const W = well([ONE]), L = well([ONE, 'delete the tubing']), tail = (s) => s.rows.slice(-3).map((r) => r.len_ft);
    [['velocity string to 7200 ft', 7200], ['set velocity string to 7200 ft', 7200], ['set velocity string bottom to 7200 ft', 7200], ['set bottom of the velocity string to 7200 ft', 7200], ['set end of the velocity string to 7200 ft', 7200], ['move the bottom of the velocity string to 7200 ft', 7200], ['string to 7200 ft', 7200], ['extend the velocity string 200 ft', 7200], ['shorten the velocity string by 200 ft', 6800], ['raise the bottom of the velocity string 200 ft', 6800]]
      .forEach(([t, want]) => [[0, 0], [1, 1]].forEach(([m, dc]) => { const R = run(L, t, V, m, dc); assert.ok(R.ok, t + ': ' + said(R)); const s = str(R.M2, V); near(assert, s.top_ft, 330, t); near(assert, bot(s), want, t); assert.strictEqual(kinds(s), TPL, t); assert.deepStrictEqual(tail(s), tail(str(W, V)), t + ': what ends it stays together'); assert.strictEqual(R.M2.strings.filter((x) => x.role === 'tubing').length, 1, t); }));
    const R = run(L, 'velocity string to 7200 ft', V), D = eng().S.depths(freeze(R.M2)).byString[str(R.M2, V).id].rows; near(assert, D[2].top, 7165, 'the nipple as with the tubing there'); near(assert, D[4].top, 7198, 'the shoe');
    // the same step of the page; a tubing of its own goes on with setBottom
    const S = eng().S, r = plain(S.op.setEnd(freeze(L), str(L, V).id, 7200, {})); assert.ok(r.ok); assert.deepStrictEqual(tail(str(r.M, V)), tail(str(W, V))); const A = well(), id = str(A, T).id; assert.strictEqual(canon(plain(S.op.setEnd(freeze(A), id, 8000, {})).M), canon(plain(S.op.setBottom(freeze(A), id, 8000, {})).M));
  } },
];
