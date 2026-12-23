// prism-build/tests/_schem-l5.js — lane L5 fixture: typed commands and text readers of the Well Schematic Builder (release 6.0, wave 1).
// docs/WELL-SCHEMATIC-PLAN.md sections 8 and 14 L5. Not a test: schem-l5-*.test.js read it. Every expected number is worked out by hand
// from the wells of tests/_schem-shapes.js (FIX.wellA in feet, FIX.wellB on round metres) and the wave-0 catalogue placeholders (packer
// 6 ft, nipple 2 ft = 0.6096 m, sleeve 4 ft, subsurface valve 6 ft, guide 2 ft, mandrel 8 ft); the comment of a case says how.
//
// Well B (metric), tubing s5:  1 tubing 0-50 · 2 sssv 50-52 · 3 tubing 52-2400 · 4 sleeve 2400-2401.5 · 5 tubing 2401.5-2440 ·
//   6 packer 2440-2442 · 7 tubing 2442-2470 · 8 nipple 2470-2470.5 · 9 tubing 2470.5-2480 · 10 guide 2480-2480.5 (bottom 2480.5 m).
//   Casing: s1 conductor 20" 0-60, s2 surface 13-3/8" 0-600, s3 production 9-5/8" 0-2600 (one row), s4 liner 7" 2500-3200 (liner, float
//   shoe 3198-3200). Perforation Zone 1 3050-3080; PBTD 3170; formations Cap shale 2950, Example sand 3040; mark Liner top 2500; a control
//   line to row 2 (the valve). No open hole: TD = the deepest shoe, 3200 m.
// Well A (feet), tubing s5:  1 tubing 0-310 · 2 sssv 310-316 · 3 tubing 316-7446 · 4 sleeve 7446-7450 · 5 tubing 7450-7512 · 6 packer
//   7512-7518 · 7 tubing 7518-7580 · 8 nipple 7580-7582 · 9 pup 7582-7592 · 10 guide 7592-7594 (bottom 7594 ft). Casing: conductor 20"
//   0-320, surface 13-3/8" 0-2000, production 9-5/8" 0-8000 (float shoe 7998-8000), liner 7" 7700-10180 (float shoe 10178-10180). Zone 1
//   9850-9910 (6 spf, 60 deg); PBTD 10150; Cap shale 9400, Example sand 9820; mark Liner top 7700; open hole 6" to 10400.
//
// A case: { id, t (the text), on (the model: A, B, blank, a PLACE base P1…P14 or a MODELS key), m (Metric display; default: true on B and
//   blank, false otherwise), dc (decimal comma), sid, sel, mode, tvd (a survey: TVD = MD × tvd), pageCmds,
//   expected: ops (parse: the op of each command), a (parse: fields of the first command's args), err ([code]: the entry fails with it),
//   ok (plan; default true unless err), ask, kinds (line kinds that must be there), say (a pattern some line matches), page,
//   str (the string the checks read: an id, or 'sel' = the string of the first selected id), top ([tops of the selected rows] in the display
//   unit), bot (that string's bottom), rows (its row kinds, space separated), x (a check of its own: (R, H) → nothing; H has the helpers),
//   noOp (an engine operation the case runs without) }
// READ cases: TABLE rows [kind, length in `unit`, count]; TOPS tops [name, top, bottom, rock] in `unit` (default ft)
'use strict';

const FT = 0.3048;
const NIP = 2 * FT, PKR = 6 * FT;      // placeholders in metres

// models built through the engine's own operations (ids from the engine)
const MODELS = {
  // a dual completion (feet): 9-5/8" casing to 9000 ft; long string 2-7/8" with two packers; short string 2-3/8" with a nipple
  DUAL(S) {
    let M = S.blank(), r;
    const run = (x) => { if (!x.ok) throw new Error('DUAL: ' + JSON.stringify(x.error)); M = x.M; return x; };
    run(S.op.addString(M, { role: 'casing', kind: 'production', pipe: { kind: 'casing', od_in: 9.625, wt_ppf: 47, id_in: 8.681, jt_ft: 40 }, bot_ft: 9000 }));
    r = run(S.op.addString(M, { role: 'tubing', kind: 'long', pipe: { kind: 'tubing', od_in: 2.875, wt_ppf: 6.5, id_in: 2.441, jt_ft: 31 }, bot_ft: 8500 }));
    const L = r.sel[0];
    run(S.op.placeAt(M, L, { kind: 'packer' }, 6000, { mode: 'fit' }));
    run(S.op.placeAt(M, L, { kind: 'packer' }, 8000, { mode: 'fit' }));
    r = run(S.op.addString(M, { role: 'tubing', kind: 'short', pipe: { kind: 'tubing', od_in: 2.375, wt_ppf: 4.7, id_in: 1.995, jt_ft: 31 }, bot_ft: 5990 }));
    run(S.op.placeAt(M, r.sel[0], { kind: 'nipple' }, 5900, { mode: 'fit' }));
    return M;
  },
  // a tubing string (feet) with two packers and a sleeve: tubing 0-5000, packer 5000-5006, tubing 5006-6000, sleeve 6000-6004,
  // tubing 6004-6500, packer 6500-6506, tubing 6506-7000
  TWO(S) {
    let M = S.blank();
    const run = (x) => { if (!x.ok) throw new Error('TWO: ' + JSON.stringify(x.error)); M = x.M; return x; };
    const sid = run(S.op.addString(M, { role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, wt_ppf: 9.3, id_in: 2.992, jt_ft: 31 }, bot_ft: 7000 })).sel[0];
    [['packer', 5000], ['sleeve', 6000], ['packer', 6500]].forEach(([k, d]) => run(S.op.placeAt(M, sid, { kind: k }, d, { mode: 'fit' })));
    return M;
  },
};

const CASES = [
  // ── placement at a depth ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-P01', t: 'landing nipple at 2455 m', on: 'B', ops: ['place'], a: { key: 'nipple' }, top: [2455], bot: 2480.5, rows: 'tubing sssv tubing sleeve tubing packer tubing nipple tubing nipple tubing guide' },
  { id: 'L5-P02', t: 'nipple 2455 m', on: 'B', ops: ['place'], a: { key: 'nipple' }, top: [2455], bot: 2480.5 },          // no "at": <item> <depth with a unit>
  { id: 'L5-P03', t: 'Please add a new landing nipple at 2455 m please.', on: 'B', ops: ['place'], top: [2455] },
  { id: 'L5-P04', t: 'LANDING NIPPLE @ 2455M', on: 'B', ops: ['place'], top: [2455] },
  { id: 'L5-P05', t: 'nipple at 2 455 m', on: 'B', top: [2455] },
  { id: 'L5-P06', t: 'sliding sleeve at 2300 m and 2350 m', on: 'B', top: [2300, 2350], bot: 2480.5 },
  { id: 'L5-P07', t: 'side-pocket mandrel at 1000, 1500 and 2000 m', on: 'B', a: { key: 'spm' }, top: [1000, 1500, 2000] },
  { id: 'L5-P08', t: 'mandrel at 1000 m', on: 'B', a: { key: 'spm', how: 'exact' }, top: [1000] },
  { id: 'L5-P09', t: 'pkr at 2300 m', on: 'B', a: { key: 'packer' }, top: [2300] },
  { id: 'L5-P10', t: 'ssd at 2300 m', on: 'B', a: { key: 'sleeve' }, top: [2300] },
  { id: 'L5-P11', t: 'x-over at 100 m', on: 'B', a: { key: 'xover' }, top: [100] },
  { id: 'L5-P12', t: 'weg at 2490 m', on: 'B', a: { key: 'guide' }, top: [2490] },                          // below the bottom: rule 2 adds pipe
  { id: 'L5-P13', t: 'production packer 7" at 2300 m', on: 'B', a: { size_in: 7 }, top: [2300], x: (R, H) => { const r = H.selRow(R); H.eq(r.opts && r.opts.size_in, 7, 'nominal size'); H.eq(r.od_in, undefined, 'no OD invented'); } },
  { id: 'L5-P14', t: 'packer 7 in at 2300 m', on: 'B', a: { size_in: 7 }, top: [2300] },
  { id: 'L5-P15', t: 'packer 177.8 mm at 2300 m', on: 'B', a: { size_in: 7 }, top: [2300] },
  { id: 'L5-P16', t: 'packer 7 at 2300 m', on: 'B', ask: true, a: { size_in: 7 }, top: [2300], say: 'pipe size of the pipe table' },       // a bare listed size
  { id: 'L5-P17', t: 'packer 3 at 2300 m', on: 'B', err: ['BAD_NUMBER'], say: '"3" was not used' },                         // 3 is no listed size
  { id: 'L5-P18', t: 'packer at 2300', on: 'B', a: { assumed: 'm' }, top: [2300], say: 'read in metres' },
  { id: 'L5-P19', t: 'landing nipple at 7550 ft', on: 'A', top: [7550], bot: 7594 },
  { id: 'L5-P20', t: "landing nipple at 7550'", on: 'A', top: [7550] },
  { id: 'L5-P21', t: 'landing nipple at 7550', on: 'A', a: { assumed: 'ft' }, top: [7550], say: 'read in feet' },
  { id: 'L5-P22', t: 'landing nipple at 7,550 ft', on: 'A', top: [7550] },
  { id: 'L5-P23', t: 'landing nipple at 2300 m', on: 'A', top: [2300 / FT] },
  { id: 'L5-P24', t: 'landing nipple at 7550,5 ft', on: 'A', dc: true, top: [7550.5] },
  { id: 'L5-P25', t: 'landing nipple at 7.550,5 ft', on: 'A', dc: true, top: [7550.5] },
  { id: 'L5-P26', t: 'landing nipple at 2455,5 m', on: 'B', dc: true, top: [2455.5] },
  { id: 'L5-P27', t: 'sliding sleeve at 2300,5 and 2350,5 m', on: 'B', dc: true, top: [2300.5, 2350.5] },
  { id: 'L5-P28', t: 'landing nipple at 2.455,5 m', on: 'B', dc: true, top: [2455.5] },
  { id: 'L5-P29', t: 'landing nipple at 2455,5 m', on: 'B', err: ['BAD_NUMBER'] },                                            // the 1,5 option is off
  { id: 'L5-P30', t: 'landing nipple at 2,455 m', on: 'B', top: [2455] },
  { id: 'L5-P31', t: 'landing nipple at 2,455 m', on: 'B', dc: true, top: [2.455] },                                         // 2,455 = 2.455 with 1,5
  { id: 'L5-P32', t: 'landing nipple at 2455 m md', on: 'B', top: [2455] },
  { id: 'L5-P33', t: 'landing nipple at 1000 m tvd', on: 'B', tvd: 0.5, top: [2000], say: /1,000\.00 m TVD is 2,000\.00 m MD through the survey/ },  // TVD = MD / 2; asked and reached (review L5V-2)
  { id: 'L5-P34', t: 'landing nipple at 1000 m tvd', on: 'B', err: ['TVD_NO_SURVEY'] },
  { id: 'L5-P35', t: 'landing nipple at 40000 m tvd', on: 'B', tvd: 0.5, err: ['OUT_OF_RANGE'] },
  { id: 'L5-P36', t: 'landing nipple at 2455 m on tubing', on: 'B', top: [2455] },
  { id: 'L5-P37', t: 'landing nipple at 2455 m on the production casing', on: 'B', str: 's3', top: [2455], say: 'usually on a tubing string' },
  { id: 'L5-P38', t: 'landing nipple at 2455 m on string 9', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-P39', t: 'landing nipple at 2455 m', on: 'B', sid: 's3', str: 's3', top: [2455] },                            // the active string
  { id: 'L5-P40', t: 'packer at 2455 m, length 1.5 m, rating 5000 psi, note "set 12 Dec, by wire"', on: 'B', top: [2455],
    x: (R, H) => { const r = H.selRow(R); H.near(r.len_ft, 1.5 / FT, 'length'); H.near(r.rating_psi, 5000, 'rating'); H.eq(r.note, 'set 12 Dec, by wire', 'note'); H.eq(r.lenNom, undefined, 'an entered length'); } },
  { id: 'L5-P41', t: 'packer at 2455 m, rating 35000 kpa', on: 'B', x: (R, H) => H.near(H.selRow(R).rating_psi, 35000 / 6.89476, 'kPa to psi', 1e-6) },
  { id: 'L5-P42', t: 'packer at 2455 m, rating 5000', on: 'B', say: 'read in kPa', x: (R, H) => H.near(H.selRow(R).rating_psi, 5000 / 6.89476, 'the display unit', 1e-6) },
  { id: 'L5-P43', t: 'packer at 2455 m, od 5.5 in, id 2.441 in', on: 'B', x: (R, H) => { H.eq(H.selRow(R).od_in, 5.5, 'od'); H.eq(H.selRow(R).id_in, 2.441, 'id'); } },
  { id: 'L5-P44', t: 'pup joint at 2455 m, length 3 m', on: 'B', a: { key: 'pup' }, x: (R, H) => H.near(H.selRow(R).len_ft, 3 / FT, 'length') },
  { id: 'L5-P45', t: '3 m pup joint at 2455 m', on: 'B', a: { key: 'pup' }, x: (R, H) => H.near(H.selRow(R).len_ft, 3 / FT, 'length') },
  { id: 'L5-P46', t: 'pup joint 3 m long at 2455 m', on: 'B', x: (R, H) => H.near(H.selRow(R).len_ft, 3 / FT, 'length') },
  { id: 'L5-P47', t: 'pup joint at 2455 m 3 m', on: 'B', err: ['BAD_NUMBER'], say: '"3"' },
  { id: 'L5-P48', t: '[nipple] at 2455 m', on: 'B', a: { key: 'nipple', literal: true }, top: [2455] },
  { id: 'L5-P49', t: 'packer at 2455 m\nnipple 10 m below the packer', on: 'B', ops: ['place', 'placeRef'], err: ['AMBIGUOUS'] },    // two packers now
  { id: 'L5-P50', t: 'packer at 2455 m then nipple 10 m below row 8', on: 'B', ops: ['place', 'placeRef'], top: [2455, 2455 + PKR + 10] },      // row 8 = the new packer (6 ft)
  { id: 'L5-P51', t: 'nipple at 7550 ft', on: 'A', m: true, top: [7550 * FT] },                                                 // feet typed in Metric
  { id: 'L5-P52', t: 'nipple at 2455 m', on: 'B', m: false, top: [2455 / FT] },                                                  // metres typed in Imperial
  { id: 'L5-P53', t: 'nipple at 8054', on: 'B', m: false, a: { assumed: 'ft' }, top: [8054] },
  // ── placement against a reference (gap rule: "above" = the item's bottom that far above the reference's top) ──────────────────────
  { id: 'L5-R01', t: 'nipple 30 m above the packer', on: 'B', ops: ['placeRef'], top: [2440 - 30 - NIP], bot: 2480.5 },
  { id: 'L5-R02', t: 'landing nipple 30 m below the packer', on: 'B', top: [2472] },
  { id: 'L5-R03', t: 'landing nipple below the packer', on: 'B', top: [2442] },
  { id: 'L5-R04', t: 'landing nipple above the packer', on: 'B', top: [2440 - NIP] },
  { id: 'L5-R05', t: 'nipple 30 m above row 6', on: 'B', top: [2440 - 30 - NIP] },
  { id: 'L5-R06', t: 'packer 30 m above the top perforation', on: 'B', top: [3050 - 30 - PKR] },
  { id: 'L5-R07', t: 'packer 30 m above the bottom perforation', on: 'B', top: [3050 - 30 - PKR] },
  { id: 'L5-R08', t: 'nipple 10 m above td', on: 'B', top: [3200 - 10 - NIP] },
  { id: 'L5-R09', t: 'nipple 10 m above pbtd', on: 'B', top: [3170 - 10 - NIP] },
  { id: 'L5-R10', t: 'nipple 20 m above the liner top', on: 'B', top: [2500 - 20 - NIP] },
  { id: 'L5-R11', t: 'nipple 10 m above the 7" shoe', on: 'B', top: [3200 - 10 - NIP] },
  { id: 'L5-R12', t: 'nipple 10 m above the shoe', on: 'B', err: ['AMBIGUOUS'] },                                              // four casing shoes
  { id: 'L5-R13', t: 'nipple 10 m above the 9-5/8" shoe', on: 'B', top: [2600 - 10 - NIP] },
  { id: 'L5-R14', t: 'nipple 10 m above the top of Example sand', on: 'B', top: [3040 - 10 - NIP] },
  { id: 'L5-R15', t: 'nipple 10 m above top of cap shale', on: 'B', top: [2950 - 10 - NIP] },
  { id: 'L5-R16', t: 'nipple 10 m above the base of Cap shale', on: 'B', top: [3040 - 10 - NIP] },                      // base = the next top
  { id: 'L5-R17', t: 'nipple 10 m above the top of Unknown', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-R18', t: 'nipple 10 m above mark Liner top', on: 'B', top: [2500 - 10 - NIP] },
  { id: 'L5-R19', t: 'nipple 10 m below the subsurface valve', on: 'B', top: [62] },
  { id: 'L5-R20', t: 'nipple 10 m below the sssv', on: 'B', top: [62] },
  { id: 'L5-R21', t: 'nipple 10 m below the valve', on: 'B', top: [62] },
  { id: 'L5-R22', t: 'nipple 10 m below the second packer', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-R23', t: 'nipple 10 m below packer 1', on: 'B', top: [2452] },
  { id: 'L5-R24', t: 'nipple 10 m below the packet', on: 'B', ask: true, kinds: ['ask'], top: [2452], say: 'Did you mean Production packer' },
  { id: 'L5-R25', t: 'nipple 10 m below the tubing', on: 'B', err: ['AMBIGUOUS'] },
  { id: 'L5-R26', t: 'nipple 10 m below the bottom', on: 'B', top: [2490.5] },
  { id: 'L5-R27', t: 'nipple 10 m below the top', on: 'B', top: [10], say: /below the top of Tubing/ },                       // the top of the string (0 m) + 10 (review L5V-6)
  { id: 'L5-R28', t: 'nipple 10 m above the bottom', on: 'B', top: [2480.5 - 10 - NIP] },                                    // the string bottom 2480.5 - 10 - the nipple (review L5V-6)
  { id: 'L5-R29', t: 'nipple 50 ft above the packer', on: 'B', top: [2440 - 50 * FT - NIP] },
  { id: 'L5-R30', t: 'nipple 30 above the packer', on: 'B', a: { assumed: 'm' }, top: [2440 - 30 - NIP], say: 'read in metres' },
  { id: 'L5-R31', t: 'nipple 30 m above the packer', on: 'B', mode: 'push', top: [2410], bot: 2480.5 + NIP,
    x: (R, H) => H.near(H.topOf(R, 's5', 'packer'), 2440 + NIP, 'tally mode: the packer moved down by the nipple, the gap stays 30 m', 1e-9) },
  { id: 'L5-R32', t: 'nipple 100 ft above the packer', on: 'A', top: [7410] },
  { id: 'L5-R33', t: 'packer 50 ft above the top perforation', on: 'A', top: [9794] },
  { id: 'L5-R34', t: 'nipple 20 ft above td', on: 'A', top: [10378] },
  { id: 'L5-R35', t: 'nipple 20 ft above the pbtd', on: 'A', top: [10128] },
  { id: 'L5-R36', t: 'nipple 20 ft above the liner top', on: 'A', top: [7678] },
  { id: 'L5-R37', t: 'nipple 20 ft above the 9-5/8 shoe', on: 'A', top: [7978] },
  { id: 'L5-R38', t: 'nipple 2 ft below the float shoe', on: 'A', err: ['AMBIGUOUS'] },                                    // on two strings
  { id: 'L5-R39', t: 'nipple 2 ft below the float shoe of the liner', on: 'A', str: 's4', top: [10182] },
  { id: 'L5-R40', t: 'nipple 2 ft below the re-entry guide', on: 'A', top: [7596] },                                      // a synonym of the guide (the mule shoe is an entry of its own in the full catalogue)
  { id: 'L5-R41', t: 'nipple 2 ft above the casing shoe', on: 'A', err: ['AMBIGUOUS'] },
  { id: 'L5-R42', t: 'nipple 3000 m above the packer', on: 'B', err: ['OUT_ABOVE'] },
  { id: 'L5-R43', t: 'nipple 100 ft above the upper packer', on: 'TWO', m: false, top: [4898] },                         // 5000 - 100 - 2
  { id: 'L5-R44', t: 'nipple 100 ft above the lower packer', on: 'TWO', m: false, top: [6398] },
  { id: 'L5-R45', t: 'nipple 100 ft above the packer', on: 'TWO', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-R46', t: 'nipple 100 ft above packer 2', on: 'TWO', m: false, top: [6398] },
  { id: 'L5-R47', t: 'nipple 10 ft below the last packer', on: 'TWO', m: false, top: [6516] },
  { id: 'L5-R48', t: 'nipple 100 ft above the packer', on: 'DUAL', m: false, err: ['AMBIGUOUS'] },                          // two on the long string
  { id: 'L5-R49', t: 'nipple 100 ft above the second packer', on: 'DUAL', m: false, top: [7898] },
  { id: 'L5-R50', t: 'pup joint 10 ft below the nipple, length 10 ft', on: 'DUAL', m: false, top: [5912] },                            // only on the short string
  // ── strings ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-S01', t: 'tubing 3-1/2" to 3000 m', on: 'blank', ops: ['stringTo'], a: { size_in: 3.5 }, str: 'sel', bot: 3000, rows: 'tubing' },
  { id: 'L5-S02', t: 'tubing 3-1/2 9.3# L80 to 3000 m', on: 'blank', str: 'sel', bot: 3000,
    x: (R, H) => { const r = H.str(R, 'sel').rows[0]; H.eq(r.od_in, 3.5, 'od'); H.eq(r.wt_ppf, 9.3, 'weight'); H.eq(r.grade, 'L80', 'grade'); H.eq(r.id_in, 2.992, 'the table ID'); } },
  { id: 'L5-S03', t: 'tubing 3.5 to 3000 m', on: 'blank', str: 'sel', bot: 3000, say: 'pipe size of the pipe table', x: (R, H) => H.eq(H.str(R, 'sel').rows[0].od_in, 3.5, 'od') },
  { id: 'L5-S04', t: 'tubing 3-1/2 13.84 kg/m to 3000 m', on: 'blank', str: 'sel', x: (R, H) => H.near(H.str(R, 'sel').rows[0].wt_ppf, 9.3, 'kg/m to lb/ft', 1e-3) },
  { id: 'L5-S05', t: 'string to 2500 m', on: 'B', bot: 2500, x: (R, H) => H.near(H.topOf(R, 's5', 'guide'), 2499.5, 'the guide moved with the bottom', 1e-9) },
  { id: 'L5-S06', t: 'tubing to 2400 m', on: 'B', err: ['WOULD_CUT'] },
  { id: 'L5-S07', t: 'tubing to 2475 m', on: 'B', bot: 2475 },
  { id: 'L5-S08', t: 'tubing to 7700 ft', on: 'A', bot: 7700, x: (R, H) => { H.near(H.topOf(R, 's5', 'packer'), 7512, 'the packer stays', 1e-9); H.no(R, /tail to/); } },
  { id: 'L5-S09', t: 'tubing to 300 ft', on: 'P11', bot: 300, say: 'tail to 300', x: (R, H) => H.near(H.topOf(R, 's1', 'packer'), 102 + 184, 'the packer moved with the bottom', 1e-9) },
  { id: 'L5-S10', t: 'tail to 300 ft', on: 'P11', ops: ['tail'], bot: 300, rows: 'tubing xover packer tubing nipple', x: (R, H) => H.near(H.topOf(R, 's1', 'packer'), 102, 'the packer stays', 1e-9) },
  { id: 'L5-S11', t: 'tail to 1600 ft', on: 'P1', bot: 1600, rows: 'tubing packer tubing', x: (R, H) => H.near(H.str(R, 's1').rows[2].len_ft, 590, 'the tail pipe', 1e-9) },
  { id: 'L5-S12', t: 'tail to 1400 ft', on: 'P1', bot: 1400, x: (R, H) => H.near(H.str(R, 's1').rows[2].len_ft, 390, 'the tail pipe', 1e-9) },
  { id: 'L5-S13', t: 'tail to 1000 ft', on: 'P1', err: ['WOULD_CUT'] },
  { id: 'L5-S14', t: 'tail to 1000 ft', on: 'P3', err: ['NO_TARGET'] },                                                       // no packer
  { id: 'L5-S15', t: 'tail to 100 ft', on: 'P4', err: ['NO_PIPE'] },
  { id: 'L5-S16', t: 'tail to 1200 ft', on: 'P13', bot: 1200, rows: 'tubing packer tubing tubing', x: (R, H) => H.near(H.str(R, 's1').rows[2].len_ft, 129, 'new tail pipe above the measured joints', 1e-9) },
  { id: 'L5-S17', t: 'new tubing string 2-3/8 to 1000 m', on: 'B', str: 'sel', bot: 1000, x: (R, H) => H.eq(R.M2.strings.length, 6, 'a sixth string') },
  { id: 'L5-S18', t: 'long string 2-7/8 to 2400 m', on: 'B', str: 'sel', bot: 2400, x: (R, H) => H.eq(H.str(R, 'sel').kind, 'long', 'a long string') },
  { id: 'L5-S19', t: 'short string 2-3/8 to 1500 m', on: 'B', str: 'sel', bot: 1500, x: (R, H) => H.eq(H.str(R, 'sel').name, 'Short string', 'named by its kind') },
  { id: 'L5-S20', t: 'string 3-1/2 to 3000 m', on: 'blank', str: 'sel', bot: 3000 },
  { id: 'L5-S21', t: 'tubing 3-1/2 to 2600 m', on: 'B', bot: 2600, x: (R, H) => { const s = H.str(R, 's5'), r = s.rows[s.rows.length - 1]; H.eq(r.od_in, 3.5, 'a run of the other size'); H.near(r.len_ft, (2600 - 2480.5) / FT, 'from the old bottom', 1e-9); } },
  { id: 'L5-S22', t: 'tubing 2-7/8 6.5# to 2600 m', on: 'B', bot: 2600, rows: 'tubing sssv tubing sleeve tubing packer tubing nipple tubing guide' },  // the same pipe: setBottom
  { id: 'L5-S23', t: '2-3/8" to 2600 m', on: 'B', ops: ['section'], bot: 2600, x: (R, H) => { const s = H.str(R, 's5'); H.eq(s.rows[s.rows.length - 1].od_in, 2.375, 'a 2-3/8" run'); } },
  { id: 'L5-S24', t: '9-5/8" 53.5# to 2700 m', on: 'B', sid: 's3', str: 's3', bot: 2700, x: (R, H) => { const s = H.str(R, 's3'); H.eq(s.rows[1].wt_ppf, 53.5, 'a second weight'); } },
  { id: 'L5-S25', t: 'tubing', on: 'B', err: ['NO_DEPTH'] },
  { id: 'L5-S26', t: 'tubing 3000 m', on: 'B', err: ['AMBIGUOUS'], say: 'tubing to' },
  { id: 'L5-S27', t: 'tubing to 2600', on: 'B', a: { assumed: 'm' }, bot: 2600 },
  { id: 'L5-S28', t: 'tubing from 10 m to 2600 m', on: 'B', bot: 2600, x: (R, H) => H.near(H.str(R, 's5').top_ft, 10 / FT, 'the hanger moved', 1e-9) },
  { id: 'L5-S29', t: 'tubing to 2600 m, name "Upper completion"', on: 'B', bot: 2600, x: (R, H) => H.eq(H.str(R, 's5').name, 'Upper completion', 'name') },
  { id: 'L5-S30', t: 'tubing to 2600 m, grade P110', on: 'B', bot: 2600, x: (R, H) => { const s = H.str(R, 's5'); H.eq(s.rows[s.rows.length - 1].grade, 'P110', 'a P110 section'); } },
  { id: 'L5-S31', t: 'tubing 3-1/2" from 30 ft to 7000 ft', on: 'blank', m: false, str: 'sel', bot: 7000, x: (R, H) => H.near(H.str(R, 'sel').top_ft, 30, 'string top', 1e-9) },
  { id: 'L5-S32', t: 'tubing 2-7/8 to 8000 ft', on: 'P1', bot: 8000, rows: 'tubing packer tubing tubing' },                  // PH-58's reading
  // ── casing, liner, open hole, TD, cement top ────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-C01', t: '20" conductor to 60 m', on: 'blank', ops: ['casing'], a: { kind: 'conductor', size_in: 20 }, str: 'sel', bot: 60 },
  { id: 'L5-C02', t: '13-3/8 68# K55 surface casing to 600 m in 17-1/2" hole', on: 'blank', str: 'sel', bot: 600,
    x: (R, H) => { const s = H.str(R, 'sel'); H.eq(s.kind, 'surface', 'kind'); H.eq(s.pipe.od_in, 13.375, 'od'); H.eq(s.pipe.wt_ppf, 68, 'weight'); H.eq(s.pipe.grade, 'K55', 'grade'); H.eq(s.hole_in, 17.5, 'hole'); } },
  { id: 'L5-C03', t: '9-5/8" casing to 2600 m', on: 'blank', str: 'sel', bot: 2600, x: (R, H) => { H.eq(H.str(R, 'sel').kind, 'production', 'kind'); H.eq(H.str(R, 'sel').name, '9-5/8" casing', 'name'); } },
  { id: 'L5-C04', t: '7" liner from 2500 m to 3200 m', on: 'blank', str: 'sel', bot: 3200, x: (R, H) => H.near(H.str(R, 'sel').top_ft, 2500 / FT, 'liner top', 1e-9) },
  { id: 'L5-C05', t: 'liner to 3200 m', on: 'blank', str: 'sel', bot: 3200, say: 'usually starts below the surface' },
  { id: 'L5-C06', t: '9-5/8" casing to 2650 m', on: 'B', str: 's3', bot: 2650, x: (R, H) => H.eq(R.M2.strings.length, 5, 'no new string') },
  { id: 'L5-C07', t: '7" liner from 2400 m', on: 'B', str: 's4', bot: 3200, x: (R, H) => H.near(H.str(R, 's4').top_ft, 2400 / FT, 'top moved, shoe kept', 1e-9) },
  { id: 'L5-C08', t: '7" liner from 2500 m to 3200 m', on: 'B', say: 'already runs from', x: (R, H) => H.eq(R.M2.strings.length, 5, 'nothing added') },
  { id: 'L5-C09', t: 'add 7" liner from 3100 m to 3300 m', on: 'B', a: { isNew: true }, str: 'sel', bot: 3300, x: (R, H) => H.eq(R.M2.strings.length, 6, 'a new string') },
  { id: 'L5-C10', t: 'casing to 2600 m', on: 'B', err: ['AMBIGUOUS'] },
  { id: 'L5-C11', t: 'production casing to 2650 m, cement top 1500 m', on: 'B', str: 's3', bot: 2650, x: (R, H) => H.near(H.str(R, 's3').toc_ft, 1500 / FT, 'cement top', 1e-9) },
  { id: 'L5-C12', t: '9-5/8" 53.5# casing to 2600 m', on: 'B', err: ['AMBIGUOUS'], say: 'set weight of Production casing to' },
  { id: 'L5-C13', t: 'run 4-1/2" tie-back from 0 m to 2500 m', on: 'B', str: 'sel', bot: 2500, x: (R, H) => H.eq(H.str(R, 'sel').kind, 'tieback', 'kind') },
  { id: 'L5-C14', t: 'open hole 6" to 3300 m', on: 'B', ops: ['openHole'], x: (R, H) => { H.eq(R.M2.openHole.dia_in, 6, 'dia'); H.near(R.M2.openHole.td_ft, 3300 / FT, 'td', 1e-9); } },
  { id: 'L5-C15', t: 'open hole 8-1/2 to 3300 m', on: 'B', x: (R, H) => H.eq(R.M2.openHole.dia_in, 8.5, 'dia') },
  { id: 'L5-C16', t: 'open hole 152.4 to 3300 m', on: 'B', say: 'millimetres', x: (R, H) => H.near(R.M2.openHole.dia_in, 6, 'a bare number that is no pipe size: the display unit', 1e-12) },
  { id: 'L5-C16b', t: 'open hole 6 to 3300 m', on: 'B', err: ['AMBIGUOUS'], say: /did you mean 6"\?/ },                        // 6 mm is no hole: a question, never a guess (review L5V-3)
  { id: 'L5-C16c', t: 'open hole 8.5 to 3300 m', on: 'B', err: ['AMBIGUOUS'], say: /did you mean 8-1\/2"\?/ },
  { id: 'L5-C16d', t: 'open hole 216 mm to 3300 m', on: 'B', say: /Open hole 216\.0 mm down/ },                                  // not a 64th: a diameter in mm, no inch mark
  { id: 'L5-C17', t: 'open hole to 3100 m', on: 'B', err: ['OUT_OF_RANGE'] },                                                 // above the 3200 m shoe
  { id: 'L5-C18', t: 'td 3300 m', on: 'B', ops: ['td'], x: (R, H) => H.near(R.M2.openHole.td_ft, 3300 / FT, 'td', 1e-9) },
  { id: 'L5-C19', t: 'td 3100 m', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-C20', t: 'total depth 10500 ft', on: 'A', x: (R, H) => { H.eq(R.M2.openHole.td_ft, 10500, 'td'); H.eq(R.M2.openHole.dia_in, 6, 'the hole size stays'); } },
  { id: 'L5-C21', t: 'cement top 1800 m', on: 'B', ops: ['toc'], x: (R, H) => H.near(H.str(R, 's3').toc_ft, 1800 / FT, 'on the production casing', 1e-9) },
  { id: 'L5-C22', t: 'cement top 2550 m on the liner', on: 'B', x: (R, H) => H.near(H.str(R, 's4').toc_ft, 2550 / FT, 'on the liner', 1e-9) },
  { id: 'L5-C23', t: 'toc 2550 m', on: 'B', ask: true, x: (R, H) => H.near(H.str(R, 's4').toc_ft, 2550 / FT, 'the innermost casing at that depth', 1e-9) },
  { id: 'L5-C24', t: 'cement top 1800 m on tubing', on: 'B', err: ['BAD_KIND'] },
  { id: 'L5-C25', t: 'cement top 4000 m', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-C26', t: 'set top of the liner to 2450 m', on: 'B', str: 's4', bot: 3200, x: (R, H) => H.near(H.str(R, 's4').top_ft, 2450 / FT, 'the liner top moved, the shoe stays', 1e-9) },
  // ── perforations, formations, plugs, marks, lines ─────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-F01', t: 'perforate 3100 to 3120 m', on: 'B', ops: ['perf'], x: (R, H) => H.eq(R.M2.perfs.length, 2, 'a second interval') },
  { id: 'L5-F02', t: 'perforate 3100-3120 m 6 spf 60 deg', on: 'B', x: (R, H) => { const p = H.last(R.M2.perfs); H.eq(p.spf, 6, 'spf'); H.eq(p.phase, 60, 'phasing'); } },
  { id: 'L5-F03', t: 'perfs 3100 to 3120 m and 3130 to 3140 m', on: 'B', x: (R, H) => H.eq(R.M2.perfs.length, 3, 'two intervals added') },
  { id: 'L5-F04', t: 'perforate 3100 to 3120 m 20 spm', on: 'B', x: (R, H) => H.near(H.last(R.M2.perfs).spf, 20 * FT, 'shots per metre to per foot', 1e-12) },
  { id: 'L5-F05', t: 'perforate 3100 to 3120 m squeezed', on: 'B', x: (R, H) => H.eq(H.last(R.M2.perfs).status, 'squeezed', 'status') },
  { id: 'L5-F06', t: 'perforate 3100 to 3120 m, name "Zone 2"', on: 'B', x: (R, H) => H.eq(H.last(R.M2.perfs).name, 'Zone 2', 'name') },
  { id: 'L5-F07', t: 'perforate 3100 to 3120', on: 'B', a: { assumed: 'm' }, say: 'read in metres', x: (R, H) => H.near(H.last(R.M2.perfs).bot_ft, 3120 / FT, 'bottom', 1e-9) },
  { id: 'L5-F08', t: 'perforate 3100 m', on: 'B', err: ['NO_DEPTH'] },
  { id: 'L5-F09', t: 'perforate 9950 to 9990 ft 12 spf', on: 'A', x: (R, H) => H.eq(H.last(R.M2.perfs).spf, 12, 'spf') },
  { id: 'L5-F10', t: 'perforate 9950,5 to 9990,5 ft', on: 'A', dc: true, x: (R, H) => { H.eq(H.last(R.M2.perfs).top_ft, 9950.5, 'top'); H.eq(H.last(R.M2.perfs).bot_ft, 9990.5, 'bottom'); } },
  { id: 'L5-F11', t: 'formation Lower sand at 3100 m sandstone', on: 'B', ops: ['form'], a: { name: 'Lower sand', rock: 'sand' }, x: (R, H) => H.eq(R.M2.forms.length, 3, 'added') },
  { id: 'L5-F12', t: 'formation "Upper, shale" at 2700 m, rock shale', on: 'B', a: { name: 'Upper, shale' }, x: (R, H) => H.eq(R.M2.forms.filter((f) => f.name === 'Upper, shale')[0].rock, 'shale', 'rock') },
  { id: 'L5-F13', t: 'top Cap rock at 2800 m', on: 'B', ops: ['form'], a: { name: 'Cap rock' } },
  { id: 'L5-F14', t: 'formation Deep sand at 3150 m to 3190 m', on: 'B', x: (R, H) => H.near(R.M2.forms.filter((f) => f.name === 'Deep sand')[0].bot_ft, 3190 / FT, 'bottom', 1e-9) },
  { id: 'L5-F15', t: 'formation at 3100 m', on: 'B', err: ['UNKNOWN_ITEM'] },
  { id: 'L5-F16', t: 'bridge plug at 3100 m', on: 'B', ops: ['plug'], a: { kind: 'bridge' }, x: (R, H) => H.eq(R.M2.plugs.length, 2, 'added') },
  { id: 'L5-F17', t: 'cement plug from 3100 m to 3150 m', on: 'B', a: { kind: 'cement' }, x: (R, H) => H.near(R.M2.plugs.filter((p) => p.kind === 'cement')[0].bot_ft, 3150 / FT, 'bottom', 1e-9) },
  { id: 'L5-F18', t: 'pbtd 3175 m', on: 'B', x: (R, H) => { H.eq(R.M2.plugs.length, 1, 'one PBTD: the one drawn moves'); H.near(R.M2.plugs[0].top_ft, 3175 / FT, 'pbtd', 1e-9); } },
  { id: 'L5-F19', t: 'pbtd 3175 m', on: 'blank', x: (R, H) => { H.eq(R.M2.plugs.length, 1, 'added'); H.eq(R.M2.plugs[0].name, 'PBTD', 'name'); } },
  { id: 'L5-F20', t: 'sand fill from 3150 m to 3170 m', on: 'B', a: { kind: 'sand' } },
  { id: 'L5-F21', t: 'fish at 3150 m', on: 'B', a: { kind: 'fish' } },
  { id: 'L5-F22', t: 'bridge plug in the well at 3100 m', on: 'B', a: { kind: 'bridge', inWell: true } },
  { id: 'L5-F23', t: 'mark Top of zone at 3000 m', on: 'B', ops: ['mark'], x: (R, H) => H.eq(H.last(R.M2.marks).name, 'Top of zone', 'name') },
  { id: 'L5-F24', t: 'mark at 3000 m', on: 'B', x: (R, H) => H.eq(H.last(R.M2.marks).name, 'Mark', 'a default name') },
  { id: 'L5-F25', t: 'reference mark "KOP" at 1200 m', on: 'B', x: (R, H) => H.eq(R.M2.marks.filter((k) => k.name === 'KOP').length, 1, 'name') },
  { id: 'L5-F26', t: 'control line to row 4', on: 'B', ops: ['line'], x: (R, H) => { const l = H.last(R.M2.lines); H.eq(l.kind, 'hyd', 'kind'); H.eq(l.toRow, 'r14', 'to the sleeve'); H.eq(l.side, 'L', 'left'); } },
  { id: 'L5-F27', t: 'electric cable to the packer on the right', on: 'B', x: (R, H) => { const l = H.last(R.M2.lines); H.eq(l.kind, 'elec', 'kind'); H.eq(l.toRow, 'r16', 'to the packer'); H.eq(l.side, 'R', 'right'); } },
  { id: 'L5-F28', t: 'line to the subsurface valve', on: 'B', say: 'hydraulic control line', x: (R, H) => H.eq(H.last(R.M2.lines).kind, 'hyd', 'the kind the valve takes') },
  { id: 'L5-F29', t: 'chemical injection line to the sliding sleeve', on: 'B', x: (R, H) => H.eq(H.last(R.M2.lines).kind, 'chem', 'kind') },
  { id: 'L5-F34', t: 'cable to row 8', on: 'B', say: /Add an electric cable from the surface/ },                                  // a / an by the first letter (review L5V-7)
  { id: 'L5-F35', t: 'mark Gauge 100 m below the liner top', on: 'B', err: ['NO_DEPTH'], say: /for example: mark Gauge at 2500 m/ },      // a mark has no offset: say how
  { id: 'L5-F36', t: 'mark X at 100 m below the liner top', on: 'B', err: ['NO_DEPTH'] },
  { id: 'L5-F37', t: 'set note of the packer to "<b>x</b> & y"', on: 'B', say: /\u2039b\u203ax\u2039\/b\u203a & y/, x: (R, H) => H.eq(H.row(R, 's5', 'r16').note, '<b>x</b> & y', 'stored as typed') },
  { id: 'L5-F30', t: 'control line to the production casing', on: 'B', err: ['NO_TARGET'] },
  // ── move, delete, duplicate, select, group, state ─────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-M01', t: 'move row 6 to 2450 m', on: 'B', ops: ['moveRow'], top: [2450] },
  { id: 'L5-M02', t: 'move the packer to 2450 m', on: 'B', ops: ['moveRef'], top: [2450], bot: 2480.5 },
  { id: 'L5-M03', t: 'move the packer 10 m down', on: 'B', top: [2450] },
  { id: 'L5-M04', t: 'move the packer down 10 m', on: 'B', top: [2450] },
  { id: 'L5-M05', t: 'move the packer by 10 m deeper', on: 'B', top: [2450] },
  { id: 'L5-M06', t: 'move the packer 10 m shallower', on: 'B', top: [2430] },
  { id: 'L5-M07', t: 'move the packer up', on: 'B', a: { places: -1 }, rows: 'tubing sssv tubing sleeve packer tubing nipple tubing guide' },
  { id: 'L5-M08', t: 'move row 4 down 2', on: 'B', ask: true, a: { places: 2 }, rows: 'tubing sssv tubing packer sleeve tubing nipple tubing guide' },
  { id: 'L5-M09', t: 'move the packer 10 m above the sleeve', on: 'B', top: [2388] },                                     // 2400 - 10 - 2
  { id: 'L5-M10', t: 'move the packer below the nipple', on: 'B', top: [2470.5] },
  { id: 'L5-M11', t: 'move row 3 to 100 m', on: 'B', err: ['BAD_KIND'] },                                                    // a pipe run
  { id: 'L5-M12', t: 'delete row 4', on: 'B', ops: ['deleteRows'], bot: 2480.5, rows: 'tubing sssv tubing packer tubing nipple tubing guide' },
  { id: 'L5-M13', t: 'delete the sleeve', on: 'B', ops: ['delRef'], rows: 'tubing sssv tubing packer tubing nipple tubing guide' },
  { id: 'L5-M14', t: 'remove the packer and the nipple', on: 'B', rows: 'tubing sssv tubing sleeve tubing guide' },
  { id: 'L5-M15', t: 'delete rows 4-6', on: 'B', rows: 'tubing sssv tubing nipple tubing guide' },
  { id: 'L5-M16', t: 'delete the top perforation', on: 'B', x: (R, H) => H.eq(R.M2.perfs.length, 0, 'gone') },
  { id: 'L5-M17', t: 'delete the pbtd', on: 'B', x: (R, H) => H.eq(R.M2.plugs.length, 0, 'gone') },
  { id: 'L5-M18', t: 'delete the control line', on: 'B', x: (R, H) => H.eq(R.M2.lines.length, 0, 'gone') },
  { id: 'L5-M19', t: 'delete mark Liner top', on: 'B', x: (R, H) => H.eq(R.M2.marks.length, 0, 'gone') },
  { id: 'L5-M20', t: 'delete the top of Cap shale', on: 'B', x: (R, H) => H.eq(R.M2.forms.length, 1, 'one formation left') },
  { id: 'L5-M21', t: 'delete the liner', on: 'B', x: (R, H) => { H.eq(R.M2.strings.length, 4, 'the liner string'); H.eq(R.M2.strings.some((s) => s.id === 's4'), false, 's4 gone'); } },
  { id: 'L5-M22', t: 'delete the open hole', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-M23', t: 'delete the open hole', on: 'A', x: (R, H) => H.eq(R.M2.openHole, null, 'gone') },
  { id: 'L5-M24', t: 'duplicate the packer', on: 'B', ops: ['dup'], rows: 'tubing sssv tubing sleeve tubing packer packer tubing nipple tubing guide', top: [2442] },
  { id: 'L5-M25', t: 'copy row 2', on: 'B', top: [52] },
  { id: 'L5-M26', t: 'select the packer', on: 'B', pageCmds: ['select'], ops: ['select'], page: 'select', x: (R, H) => H.same(R.pageArg.ids, ['r16'], 'the packer') },
  { id: 'L5-M27', t: 'row 6', on: 'B', pageCmds: ['select'], page: 'select', x: (R, H) => H.same(R.pageArg.ids, ['r16'], 'row 6') },
  { id: 'L5-M28', t: 'row 6', on: 'B', err: ['UNKNOWN_VERB'], say: 'click the row' },                                        // no page commands
  { id: 'L5-M29', t: 'select the packer; set rating to 5000 psi', on: 'B', ops: ['select', 'set'], x: (R, H) => { H.eq(R.page, null, 'no page command'); H.near(H.row(R, 's5', 'r16').rating_psi, 5000, 'rating', 1e-9); } },
  { id: 'L5-M30', t: 'group rows 6-8 as Tail assembly', on: 'B', ops: ['group'], x: (R, H) => H.same(H.str(R, 's5').rows.filter((r) => r.grp === 'Tail assembly').map((r) => r.id), ['r16', 'r17', 'r18'], 'grouped') },
  { id: 'L5-M31', t: 'ungroup Tail', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-M32', t: 'close the sleeve', on: 'B', ops: ['set'], x: (R, H) => H.eq(H.row(R, 's5', 'r14').state, 'closed', 'state') },
  { id: 'L5-M33', t: 'open the subsurface valve', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r12').state, 'open', 'state') },
  { id: 'L5-M34', t: 'row 4 delete', on: 'B', ops: ['deleteRows'], a: { rows: [4] } },                                       // a verb after the rest
  { id: 'L5-M35', t: 'the packer delete', on: 'B', ops: ['delRef'] },
  { id: 'L5-M36', t: 'packer at 2300 m add', on: 'B', ops: ['place'], top: [2300] },
  { id: 'L5-M37', t: 'delete the packet', on: 'B', ask: true, kinds: ['ask'] },
  { id: 'L5-M38', t: 'delete row 40', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-M39', t: 'move row 2 up', on: 'B', a: { places: -1 }, rows: 'sssv tubing sleeve tubing packer tubing nipple tubing guide' },
  { id: 'L5-M40', t: 'move rows 6-8 down', on: 'B', a: { places: 1 } },
  { id: 'L5-M41', t: 'move the packer', on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-M42', t: 'delete the packer on the short string', on: 'DUAL', m: false, err: ['NO_TARGET'] },
  { id: 'L5-M43', t: 'delete the nipple of the short string', on: 'DUAL', m: false, x: (R, H) => H.eq(R.M2.strings[2].rows.some((r) => r.kind === 'nipple'), false, 'gone') },
  // a singular name with several matches is a question for every verb; a plural or "all" acts on all of them (review L5V-1)
  { id: 'L5-M44', t: 'delete the packer', on: 'TWO', m: false, err: ['AMBIGUOUS'], say: /all packers/ },
  { id: 'L5-M45', t: 'duplicate the packer', on: 'TWO', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-M46', t: 'set od of the packer to 5.5 in', on: 'TWO', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-M47', t: 'group the packer as tail', on: 'TWO', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-M48', t: 'move the packer up', on: 'TWO', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-M49', t: 'select the packer', on: 'TWO', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-M50', t: 'delete the packer', on: 'DUAL', m: false, err: ['AMBIGUOUS'] },
  { id: 'L5-M51', t: 'delete the packers', on: 'TWO', m: false, x: (R, H) => H.eq(R.M2.strings[0].rows.some((r) => r.kind === 'packer'), false, 'both gone') },
  { id: 'L5-M52', t: 'delete all packers', on: 'TWO', m: false, x: (R, H) => H.eq(R.M2.strings[0].rows.filter((r) => r.kind === 'packer').length, 0, 'both gone') },
  { id: 'L5-M53', t: 'set od of every packer to 5.5 in', on: 'TWO', m: false, x: (R, H) => H.eq(R.M2.strings[0].rows.filter((r) => r.kind === 'packer' && r.od_in === 5.5).length, 2, 'both set') },
  { id: 'L5-M54', t: 'group the packers as tail', on: 'TWO', m: false, x: (R, H) => H.eq(R.M2.strings[0].rows.filter((r) => r.grp === 'tail').length, 2, 'both grouped') },
  { id: 'L5-M55', t: 'duplicate the packers', on: 'TWO', m: false, say: /each copy goes in below its row/, x: (R, H) => H.eq(R.M2.strings[0].rows.filter((r) => r.kind === 'packer').length, 4, 'two copies') },
  { id: 'L5-M56', t: 'delete the second packer', on: 'TWO', m: false, x: (R, H) => H.eq(R.M2.strings[0].rows.filter((r) => r.kind === 'packer').length, 1, 'one left') },
  // ── setters ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-V01', t: 'set length of row 2 to 9.6 m', on: 'B', ops: ['set'], bot: 2480.5, x: (R, H) => H.near(H.row(R, 's5', 'r12').len_ft, 9.6 / FT, 'length', 1e-9) },
  { id: 'L5-V02', t: 'change name of row 6 to Upper packer', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r16').name, 'Upper packer', 'name') },
  { id: 'L5-V03', t: 'set rating of the packer to 5000 psi', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r16').rating_psi, 5000, 'rating') },
  { id: 'L5-V04', t: 'set od of the packer to 5.5 in', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r16').od_in, 5.5, 'od') },
  { id: 'L5-V05', t: 'set the grade of row 3 to P110', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r13').grade, 'P110', 'grade') },
  { id: 'L5-V06', t: 'set depth of the packer to 2450 m', on: 'B', top: [2450] },
  { id: 'L5-V07', t: 'set depth of row 3 to 100 m', on: 'B', err: ['BAD_KIND'] },
  { id: 'L5-V08', t: 'set joints of row 3 to 240', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r13').count, 240, 'joint count') },
  { id: 'L5-V09', t: 'set note of the packer to "check depth, re-run"', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r16').note, 'check depth, re-run', 'note') },
  { id: 'L5-V10', t: 'set the barrier of the packer to primary', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r16').barrier, 'P', 'barrier') },
  { id: 'L5-V11', t: 'set name of the liner to "7 in liner"', on: 'B', x: (R, H) => H.eq(H.str(R, 's4').name, '7 in liner', 'the string') },
  { id: 'L5-V12', t: 'set hole of the production casing to 12-1/4', on: 'B', x: (R, H) => H.eq(H.str(R, 's3').hole_in, 12.25, 'hole') },
  { id: 'L5-V13', t: 'set cement top of the production casing to 1500 m', on: 'B', x: (R, H) => H.near(H.str(R, 's3').toc_ft, 1500 / FT, 'toc', 1e-9) },
  { id: 'L5-V14', t: 'set bottom of the tubing to 2500 m', on: 'B', bot: 2500 },
  { id: 'L5-V15', t: 'set spf of the top perforation to 12', on: 'B', x: (R, H) => H.eq(R.M2.perfs[0].spf, 12, 'spf') },
  { id: 'L5-V16', t: 'set shot density of the top perforation to 40', on: 'B', say: 'shots per metre', x: (R, H) => H.near(R.M2.perfs[0].spf, 40 * FT, 'per metre in Metric', 1e-12) },
  { id: 'L5-V17', t: 'set status of the top perforation to squeezed', on: 'B', x: (R, H) => H.eq(R.M2.perfs[0].status, 'squeezed', 'status') },
  { id: 'L5-V18', t: 'set rock of the top of Example sand to limestone', on: 'B', x: (R, H) => H.eq(R.M2.forms[1].rock, 'lime', 'rock') },
  { id: 'L5-V19', t: 'set name of mark Liner top to Hanger', on: 'B', x: (R, H) => H.eq(R.M2.marks[0].name, 'Hanger', 'name') },
  { id: 'L5-V20', t: 'set side of the control line to right', on: 'B', x: (R, H) => H.eq(R.M2.lines[0].side, 'R', 'side') },
  { id: 'L5-V21', t: 'pressure 5000 psi', on: 'B', sel: ['r16'], x: (R, H) => H.eq(H.row(R, 's5', 'r16').rating_psi, 5000, 'rating of the selection') },
  { id: 'L5-V22', t: 'length 2.5 m', on: 'B', sel: ['r16'], x: (R, H) => H.near(H.row(R, 's5', 'r16').len_ft, 2.5 / FT, 'length', 1e-9) },
  { id: 'L5-V23', t: 'od 5.5 in', on: 'B', sel: ['r16'], x: (R, H) => H.eq(H.row(R, 's5', 'r16').od_in, 5.5, 'od') },
  { id: 'L5-V24', t: 'grade L80', on: 'B', sel: ['r16'], x: (R, H) => H.eq(H.row(R, 's5', 'r16').grade, 'L80', 'grade') },
  { id: 'L5-V25', t: 'name Lower packer', on: 'B', sel: ['r16'], x: (R, H) => H.eq(H.row(R, 's5', 'r16').name, 'Lower packer', 'name') },
  { id: 'L5-V26', t: 'note "seal bore checked"', on: 'B', sel: ['r16'], x: (R, H) => H.eq(H.row(R, 's5', 'r16').note, 'seal bore checked', 'note') },
  { id: 'L5-V27', t: 'pressure 5000 psi', on: 'B', err: ['NO_TARGET'] },                                                       // nothing selected
  { id: 'L5-V28', t: 'set length of row 2 to about 2 m', on: 'B', x: (R, H) => { H.near(H.row(R, 's5', 'r12').len_ft, 2 / FT, 'length', 1e-9); H.eq(H.row(R, 's5', 'r12').lenNom, true, 'a placeholder'); } },
  { id: 'L5-V29', t: 'set length of row 2 to 0 m', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-V30', t: 'set rating of the packer to 345 bar', on: 'B', x: (R, H) => H.near(H.row(R, 's5', 'r16').rating_psi, 34500 / 6.89476, 'bar', 1e-6) },
  { id: 'L5-V31', t: 'set weight of row 3 to 6.5 lb/ft', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r13').wt_ppf, 6.5, 'weight') },
  { id: 'L5-V32', t: 'set length of row 2 to 9,6 m', on: 'B', dc: true, x: (R, H) => H.near(H.row(R, 's5', 'r12').len_ft, 9.6 / FT, 'length', 1e-9) },
  { id: 'L5-V33', t: 'set length of row 2 to 9,6 m', on: 'B', err: ['BAD_NUMBER'] },
  { id: 'L5-V34', t: 'set length of the pup joint to 8 ft', on: 'A', x: (R, H) => H.eq(H.row(R, 's5', 'r20').len_ft, 8, 'length') },
  { id: 'L5-V35', t: 'set length of row 2 to', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-V36', t: 'set state of the sleeve to shut', on: 'B', x: (R, H) => H.eq(H.row(R, 's5', 'r14').state, 'closed', 'state') },
  { id: 'L5-V37', t: 'set state of the sleeve to half open', on: 'B', err: ['BAD_NUMBER'] },
  // ── well data, view, sheet, model, undo, page ─────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-I01', t: 'datum rkb 25 m', on: 'B', ops: ['setRef'], x: (R, H) => { H.eq(R.M2.ref.datum, 'RKB', 'datum'); H.near(R.M2.ref.elev_ft, 25 / FT, 'elevation', 1e-9); } },
  { id: 'L5-I02', t: 'datum kb', on: 'B', x: (R, H) => H.eq(R.M2.ref.datum, 'KB', 'datum') },
  { id: 'L5-I03', t: 'datum df 85 ft above msl', on: 'A', x: (R, H) => { H.eq(R.M2.ref.datum, 'DF', 'datum'); H.eq(R.M2.ref.elev_ft, 85, 'elevation'); } },
  { id: 'L5-I04', t: 'ground level 12 m', on: 'B', ask: true /* the RKB of this well is 9 m above sea level: below that ground */, x: (R, H) => H.near(R.M2.ref.gl_ft, 12 / FT, 'gl', 1e-9) },
  { id: 'L5-I05', t: 'water depth 350 m', on: 'B', x: (R, H) => { H.near(R.M2.ref.water_ft, 350 / FT, 'water', 1e-9); H.eq(R.M2.ref.offshore, true, 'offshore'); } },
  { id: 'L5-I06', t: 'offshore', on: 'B', x: (R, H) => H.eq(R.M2.ref.offshore, true, 'offshore') },
  { id: 'L5-I07', t: 'onshore', on: 'A', x: (R, H) => H.eq(R.M2.ref.offshore, false, 'onshore') },
  { id: 'L5-I08', t: 'drawing no WS-0001', on: 'B', ops: ['setDoc'], x: (R, H) => H.eq(R.M2.doc.no, 'WS-0001', 'number') },
  { id: 'L5-I09', t: 'drawn by J. Smith', on: 'B', x: (R, H) => H.eq(R.M2.doc.by, 'J. Smith', 'by') },
  { id: 'L5-I10', t: 'title Example well B-2 completion', on: 'B', x: (R, H) => H.eq(R.M2.doc.title, 'Example well B-2 completion', 'title') },
  { id: 'L5-I11', t: 'status As built', on: 'B', x: (R, H) => H.eq(R.M2.doc.status, 'As built', 'status') },
  { id: 'L5-I12', t: 'checked by AB', on: 'B', x: (R, H) => H.eq(R.M2.doc.chk, 'AB', 'checked') },
  { id: 'L5-I13', t: 'approved by CD', on: 'B', x: (R, H) => H.eq(R.M2.doc.app, 'CD', 'approved') },
  { id: 'L5-I14', t: 'drawing note Depths are from the tally of 12 Dec', on: 'B', x: (R, H) => H.eq(H.last(R.M2.doc.notes), 'Depths are from the tally of 12 Dec', 'note') },
  { id: 'L5-I15', t: 'labels off', on: 'B', ops: ['setView'], x: (R, H) => H.eq(R.M2.view.labels, 'off', 'labels') },
  { id: 'L5-I16', t: 'show labels', on: 'B', x: (R, H) => H.eq(R.M2.view.labels, 'tools', 'labels') },
  { id: 'L5-I17', t: 'rock off', on: 'B', x: (R, H) => H.eq(R.M2.view.rock, false, 'rock') },
  { id: 'L5-I18', t: 'second line size', on: 'B', x: (R, H) => H.eq(R.M2.view.line2, 'size', 'line2') },
  { id: 'L5-I19', t: 'scale true', on: 'B', x: (R, H) => H.eq(R.M2.view.scale, 'true', 'scale') },
  { id: 'L5-I20', t: 'theme dark', on: 'B', x: (R, H) => H.eq(R.M2.view.theme, 'dark', 'theme') },
  { id: 'L5-I21', t: 'keep depths off', on: 'B', say: 'Keep depths off', x: (R, H) => H.eq(R.M2.view.keep, false, 'keep') },
  { id: 'L5-I22', t: 'paper a3 landscape', on: 'B', ops: ['setSheet'], x: (R, H) => { H.eq(R.M2.sheet.paper, 'A3', 'paper'); H.eq(R.M2.sheet.land, true, 'landscape'); } },
  { id: 'L5-I23', t: 'landscape', on: 'B', x: (R, H) => H.eq(R.M2.sheet.land, true, 'landscape') },
  { id: 'L5-I24', t: 'zoom in', on: 'B', err: ['UNKNOWN_VERB'], say: 'zoom buttons' },
  { id: 'L5-I25', t: 'zoom in', on: 'B', pageCmds: ['zoom'], page: 'zoom', x: (R, H) => H.same(R.pageArg, { zoom: 'in' }, 'arg') },
  { id: 'L5-I26', t: 'tally', on: 'B', pageCmds: ['view'], page: 'view', x: (R, H) => H.same(R.pageArg, { view: 'tally' }, 'arg') },
  { id: 'L5-I27', t: 'zoom 150 %', on: 'B', pageCmds: ['zoom'], page: 'zoom', x: (R, H) => H.same(R.pageArg, { zoom: 'pct', pct: 150 }, 'arg') },
  { id: 'L5-I28', t: 'zoom 300 %', on: 'B', pageCmds: ['zoom'], err: ['OUT_OF_RANGE'] },
  { id: 'L5-I29', t: 'whole well', on: 'B', pageCmds: ['zoom'], page: 'zoom', x: (R, H) => H.same(R.pageArg, { zoom: 'fit' }, 'arg') },
  { id: 'L5-I30', t: 'undo', on: 'B', ops: ['undo'], page: 'undo' },
  { id: 'L5-I31', t: 'undo; packer at 2000 m', on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-I32', t: 'new schematic', on: 'B', ops: ['newModel'], x: (R, H) => H.eq(R.M2.strings.length, 0, 'blank') },
  { id: 'L5-I33', t: 'sample a1', on: 'B', ops: ['sample'], say: 'Undo brings them back', x: (R, H) => H.eq(R.M2.strings.length, 5, 'the example well') },
  { id: 'L5-I34', t: 'sample example well b', on: 'B', a: { key: 'b2' } },
  { id: 'L5-I35', t: 'sample c9', on: 'B', err: ['UNKNOWN_ITEM'] },
  { id: 'L5-I36', t: 'layout land4', on: 'B', ops: ['layout'], x: (R, H) => H.eq(R.M2.strings.filter((s) => s.role === 'casing').length, 4, 'four casing strings') },
  { id: 'L5-I37', t: 'layout land4', on: 'blank', x: (R, H) => H.eq(R.M2.strings.filter((s) => s.role === 'casing').length, 4, 'four casing strings') },
  { id: 'L5-I38', t: 'template natflow', on: 'B', ops: ['template'], bot: 2480.5 },
  { id: 'L5-I39', t: 'template natflow', on: 'blank', err: ['NO_DEPTH'] },
  { id: 'L5-I40', t: 'example a1', on: 'blank', a: { key: 'a1' } },
  { id: 'L5-I41', t: 'redo', on: 'A', page: 'redo' },
  // ── joints and runs ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-J01', t: '10 jts of 2-7/8" below row 2', on: 'B', ops: ['joints'], bot: 2480.5, say: 'Keep depths is on' },
  { id: 'L5-J02', t: '10 jts below row 2', on: 'B', mode: 'push', bot: 2480.5 + 95 },                                         // 10 × 9.5 m
  { id: 'L5-J03', t: 'add 3 joints', on: 'B', mode: 'push', bot: 2480.5 + 28.5 },
  { id: 'L5-J04', t: 'add joints 9.45, 9.52 m below the packer', on: 'B', ops: ['joints'], x: (R, H) => { const r = H.row(R, 's5', R.sel[0]); H.same(r.lens_ft.map((x) => +(x * FT).toFixed(6)), [9.45, 9.52], 'measured'); } },
  { id: 'L5-J05', t: 'add 20 m of tubing below the packer', on: 'B', mode: 'push', ops: ['addRun'], bot: 2500.5 },
  { id: 'L5-J06', t: 'add 20 m of 3-1/2" tubing below the packer', on: 'B', bot: 2480.5, x: (R, H) => { const r = H.row(R, 's5', R.sel[0]); H.eq(r.od_in, 3.5, 'a 3-1/2" run'); H.near(r.len_ft, 20 / FT, 'length', 1e-9); } },
  { id: 'L5-J07', t: 'add 3 joints of pup joint', on: 'B', err: ['UNKNOWN_ITEM'] },
  // without op.spaceOut (lane L1 adds it) the plan refuses; noOp: the test removes the operation from its engine for these two cases
  { id: 'L5-J08', t: 'space out to 2480 m', on: 'B', ops: ['spaceOut'], err: ['UNKNOWN_VERB'], noOp: 'spaceOut' },
  { id: 'L5-J09', t: 'space out to 2480 m with 2.44, 1.22 m pups', on: 'B', ops: ['spaceOut'], a: { pups: [2.44 / FT, 1.22 / FT] }, err: ['UNKNOWN_VERB'], noOp: 'spaceOut' },
  // ── errors, typos, ambiguities, refusals ──────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-E01', t: 'frobnicate the well', on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-E02', t: 'thingamajig at 2000 m', on: 'B', err: ['UNKNOWN_ITEM'] },
  { id: 'L5-E03', t: 'packer at', on: 'B', err: ['NO_DEPTH'] },
  { id: 'L5-E04', t: 'add packer', on: 'B', err: ['NO_DEPTH'] },
  { id: 'L5-E05', t: 'packer at 12..5 m', on: 'B', err: ['BAD_NUMBER'] },
  { id: 'L5-E06', t: 'packer at 350 bar', on: 'B', err: ['BAD_UNIT'] },
  { id: 'L5-E07', t: 'packer at 99999 m', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-E08', t: 'packer at -5 m', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-E09', t: 'tub at 2000 m', on: 'B', err: ['AMBIGUOUS'] },
  { id: 'L5-E10', t: 'packet at 2000 m', on: 'B', a: { how: 'fuzzy' }, ask: true, top: [2000] },
  { id: 'L5-E11', t: 'landing niple at 1950 m', on: 'B', ask: true, top: [1950] },
  { id: 'L5-E12', t: 'packer 2500', on: 'A', err: ['BAD_NUMBER'], say: '"2500" was not used' },
  { id: 'L5-E13', t: 'packer at 2500 m 3', on: 'B', err: ['BAD_NUMBER'], say: '"3"' },
  { id: 'L5-E14', t: 'nipple 30 m above the packer 2', on: 'B', err: ['OUT_OF_RANGE'] },
  { id: 'L5-E15', t: 'delete', on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-E16', t: 'packer at 2000 m; frobnicate', on: 'B', err: ['UNKNOWN_VERB'], x: (R, H) => H.eq(R.errors[0].at, 1, 'the second line') },
  { id: 'L5-E17', t: 'x'.repeat(1001), on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-E18', t: 'zoom in; packer at 2000 m', on: 'B', pageCmds: ['zoom'], err: ['UNKNOWN_VERB'] },
  { id: 'L5-E19', t: 'datum xyz 25 m', on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-E20', t: 'top at 2400 ft', on: 'A', err: ['UNKNOWN_VERB'] },
  { id: 'L5-E21', t: 'packer at 2000 m and', on: 'B', err: ['BAD_UNIT'] },
  { id: 'L5-E22', t: 'delete the widget', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-E23', t: 'landing nipple at 4000 ft', on: 'P8', err: ['OUT_ABOVE'] },
  { id: 'L5-E24', t: 'packer @', on: 'B', err: ['NO_DEPTH'] },
  { id: 'L5-E25', t: 'set length of the packer to 3 furlongs', on: 'B', err: ['BAD_UNIT'] },
  { id: 'L5-E26', t: 'move row 2 to 100 m and 200 m', on: 'B', err: ['BAD_NUMBER'] },
  { id: 'L5-E27', t: 'nipple 10 m above the 5" shoe', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-E28', t: 'perforate 3100 to 3120 m 6', on: 'B', err: ['BAD_NUMBER'], say: '"6"' },
  { id: 'L5-E29', t: 'packer at 2000 m on the moon', on: 'B', err: ['NO_TARGET'] },
  { id: 'L5-E30', t: 'title', on: 'B', err: ['UNKNOWN_VERB'] },
  { id: 'L5-E31', t: 'landing nipple at 2455 m\npacker at nowhere\nzz at 1 m', on: 'B', err: ['BAD_NUMBER', 'UNKNOWN_ITEM'], x: (R, H) => { H.eq(R.M2, null, 'nothing applied'); H.eq(R.lines.filter((l) => l.kind === 'error').length, 2, 'each bad line shown'); } },
  { id: 'L5-E32', t: 'nippel at 2100 m', on: 'B', a: { key: 'nipple', how: 'fuzzy' }, ask: true, top: [2100], say: 'Did you mean Landing nipple' },      // two letters swapped
  { id: 'L5-E33', t: 'nipple 10 m above the pakcer', on: 'B', ask: true, top: [2440 - 10 - NIP], say: 'Did you mean Production packer' },
  { id: 'L5-E34', t: 'set top of the liner to 2450 m', on: 'B', str: 's4', bot: 3200,                                         // the shoe and its float shoe stay
    x: (R, H) => { H.near(H.str(R, 's4').top_ft, 2450 / FT, 'liner top', 1e-9); H.near(H.topOf(R, 's4', 'shoe'), 3198, 'float shoe', 1e-9); H.no(R, /moved down/); } },
  // ── the decimal comma ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
  { id: 'L5-D01', t: 'packer at 2450,5 m, length 1,83 m', on: 'B', dc: true, top: [2450.5], x: (R, H) => H.near(H.selRow(R).len_ft, 1.83 / FT, 'length', 1e-9) },
  { id: 'L5-D02', t: 'sliding sleeve at 2300,5; landing nipple at 2455,5 m', on: 'B', dc: true, top: [2300.5, 2455.5], say: 'read in metres' },
  { id: 'L5-D03', t: 'tubing to 7600,5 ft', on: 'A', dc: true, bot: 7600.5 },
  { id: 'L5-D04', t: 'perforate 3100,5 to 3120,5 m', on: 'B', dc: true, x: (R, H) => H.near(H.last(R.M2.perfs).top_ft, 3100.5 / FT, 'top', 1e-9) },
  { id: 'L5-D05', t: 'nipple 30,5 m above the packer', on: 'B', dc: true, top: [2440 - 30.5 - NIP] },
  { id: 'L5-D06', t: 'packer 88,9 mm at 2300 m', on: 'B', dc: true, a: { size_in: 3.5 } },
  { id: 'L5-D07', t: 'set length of row 2 to 2,5 m', on: 'B', dc: true, x: (R, H) => H.near(H.row(R, 's5', 'r12').len_ft, 2.5 / FT, 'length', 1e-9) },
  { id: 'L5-D08', t: 'datum rkb 25,5 m', on: 'B', dc: true, x: (R, H) => H.near(R.M2.ref.elev_ft, 25.5 / FT, 'elevation', 1e-9) },
  { id: 'L5-D09', t: 'packer at 2 300,5 m', on: 'B', dc: true, top: [2300.5] },
  { id: 'L5-D10', t: 'packer at 2300.5 m', on: 'B', dc: true, top: [2300.5] },                                               // a point is always a decimal mark
  { id: 'L5-D11', t: 'tubing 2,875" to 2600 m', on: 'B', dc: true, bot: 2600 },
  { id: 'L5-D12', t: 'open hole 152,4 mm to 3300 m', on: 'B', dc: true, x: (R, H) => H.near(R.M2.openHole.dia_in, 6, 'dia', 1e-12) },
];

// whole wells typed from a blank schematic: every line parses, the plan builds the well in one entry (one undo step on the page)
const WELLS = [
  { id: 'L5-W01', m: true, dc: false, text: [
    'new schematic', 'title Example completion M-1', 'datum rkb 25 m', '20" conductor to 60 m', '13-3/8" 68# K55 surface casing to 600 m',
    '9-5/8" 47# L80 casing to 2600 m, cement top 1500 m', '7" 29# L80 liner from 2500 m to 3200 m', 'open hole 6" to 3300 m',
    'tubing 3-1/2" 9.3# L80 to 2480 m', 'subsurface valve at 50 m', 'sliding sleeve at 2400 m', 'production packer at 2440 m',
    'landing nipple at 2470 m', 'wireline entry guide at 2480 m', 'perforate 3050 to 3080 m 6 spf', 'formation Cap shale at 2950 m shale',
    'formation Example sand at 3040 m sandstone', 'pbtd 3170 m', 'control line to the subsurface valve'].join('\n'),
    strings: 5, tubing: 'tubing sssv tubing sleeve tubing packer tubing nipple tubing guide', tops: { sssv: 50, sleeve: 2400, packer: 2440, nipple: 2470, guide: 2480 },
    bot: 2480 + NIP, perfs: 1, forms: 2, plugs: 1, lines: 1, td: 3300 },
  { id: 'L5-W02', m: false, dc: true, text: [
    '# a gas-lift well typed with the 1,5 option', '9-5/8" 47# casing to 8000 ft', 'tubing 2-7/8" 6.5# to 7500 ft',
    'mandrel at 2000, 4000 and 6000 ft', 'production packer at 7200 ft', 'landing nipple at 7300,5 ft', 'perforate 7600 to 7650 ft 6 spf'].join('\n'),
    strings: 2, tubing: 'tubing spm tubing spm tubing spm tubing packer tubing nipple tubing', tops: { packer: 7200, nipple: 7300.5 }, bot: 7500, perfs: 1 },
  { id: 'L5-W03', m: true, dc: false, text: 'new schematic; 9-5/8" casing to 2000 m then tubing 3-1/2" to 1900 m; packer at 1800 m; nipple 10 m below the packer; guide at 1900 m',
    strings: 2, tubing: 'tubing packer tubing nipple tubing guide', tops: { packer: 1800, nipple: 1800 + PKR + 10, guide: 1900 }, bot: 1900 + NIP },
  { id: 'L5-W04', m: false, dc: false, text: [
    'title "Test string, cased hole"', 'drawn by Engineer', '7" 29# casing to 9000 ft', 'tubing 3-1/2" to 8800 ft', 'packer at 8600 ft, name "Test packer"',
    'sliding sleeve 100 ft above the packer', 'landing nipple 20 ft below the packer', 'perforate 8900 to 8950 ft 12 spf', 'mark KOP at 3000 ft'].join('\n'),
    strings: 2, tubing: 'tubing sleeve tubing packer tubing nipple tubing', tops: { packer: 8600, sleeve: 8496, nipple: 8626 }, bot: 8800, perfs: 1, marks: 1 },
];

// text readers: pasted tallies, formation tops, joint lists
const READ = {
  TABLE: [
    { id: 'L5-T01', text: 'Item\tLength (m)\tOD (in)\nTubing\t2400\t3-1/2\nSliding sleeve\t1.2\t\nProduction packer\t2.1\t\nTubing\t30\t3-1/2', env: { metric: true, dc: false },
      rows: [['tubing', 2400], ['sleeve', 1.2], ['packer', 2.1], ['tubing', 30]], unit: 'm' },
    { id: 'L5-T02', unit: 'ft', text: 'Description;Qty;Length ft\nTubing 3-1/2" 9.3# L80;78 jts;2420,5\nPacker;1;6,2\nTubing;2;61,8', env: { metric: false, dc: true },
      rows: [['tubing', 2420.5, 78], ['packer', 6.2, 1], ['tubing', 61.8, 2]], unit: 'ft' },
    { id: 'L5-T03', unit: 'm', text: 'tubing,2400\nwidget,3\npacker,2', env: { metric: true, dc: false }, rows: [['tubing', 2400], [null, 3], ['packer', 2]], unknown: ['widget'] },
    { id: 'L5-T04', unit: 'm', text: 'Item  Length  Top  Bottom\nTubing  100.0  0.0  100.0\nPacker  2.0  100.0  102.5', env: { metric: true, dc: false },
      rows: [['tubing', 100], ['packer', 2]], check: 1 },                                     // the pasted bottom 102.5 disagrees with 102.0
    { id: 'L5-T05', unit: 'ft', text: 'Tubing\t31.2 ft\nPacker\t6.5 ft', env: { metric: false }, header: false, rows: [['tubing', 31.2], ['packer', 6.5]] },       // no heading row
    { id: 'L5-T06', text: 'Tubing 31.2\nPacker 6\nLanding nipple 2', env: { metric: false }, rows: [['tubing', 31.2], ['packer', 6], ['nipple', 2]], unit: 'ft' },  // single spaces
    { id: 'L5-T07', unit: 'm', text: 'Item;Length (m)\nTubing;100,25\nPacker;2,1', env: { metric: true }, dc: false, rows: [['tubing', 100.25], ['packer', 2.1]], decimalComma: true },  // detected
    { id: 'L5-T08', unit: 'ft', text: 'Item\tCum (ft)\nTubing\t100\nPacker\t106', env: { metric: false }, rows: [['tubing', 100], ['packer', 6]] },              // a cumulative column
    { id: 'L5-T09', unit: 'm', text: 'Item\tOD\tLength\nTubing\t88.9 mm\t9.5 m', env: { metric: false }, rows: [['tubing', 9.5]], od: [3.5] },                 // units in the cells
    { id: 'L5-T10', unit: 'ft', text: 'Item\tOD (in)\tLength (ft)\nTubing\t2-7/8\t31\nPacker\t5 1/2\t6', env: { metric: true }, rows: [['tubing', 31], ['packer', 6]], od: [2.875, 5.5] },  // fractions
    { id: 'L5-T20', unit: 'ft', text: 'Item;Length\nPacker;1 1/2 ft\nTubing;1-1/2\nLanding nipple;3/4 ft', env: { metric: false }, rows: [['packer', 1.5], ['tubing', 1.5], ['nipple', 0.75]] },  // fractions in the length column (review L5V-5)
    { id: 'L5-T21', unit: 'm', text: 'Item;Length (m)\nPacker;2 1/4', env: { metric: true }, rows: [['packer', 2.25]] },
    { id: 'L5-T11', unit: 'ft', text: 'packet\t6\ntubing\t31', env: { metric: false }, rows: [[null, 6], ['tubing', 31]], err: 'AMBIGUOUS', candidates: ['packer'] },     // one letter off: a question
    { id: 'L5-T12', text: 'Item\tOD\nTubing\t3-1/2', env: { metric: false }, err: 'NO_DEPTH' },
    { id: 'L5-T13', text: '', env: { metric: false }, err: 'EMPTY' },
    { id: 'L5-T14', text: 'Item\tLength\n', env: { metric: false }, err: 'EMPTY' },
    { id: 'L5-T15', unit: 'ft', text: 'Description;Length;Joints\nTubing 2-7/8" 6.5# N80;100;3\nPacker;2;', env: { metric: false }, rows: [['tubing', 100, 3], ['packer', 2]],
      x: (r) => r.rows[0].row.grade === 'N80' && r.rows[0].row.od_in === 2.875 && r.rows[0].row.wt_ppf === 6.5 },                                          // size, weight, grade in the name
    { id: 'L5-T16', text: 'Item\tLength (m)\nTubing\tabc', env: { metric: true }, err: 'BAD_NUMBER' },
  ],
  TOPS: [
    { id: 'L5-O01', unit: 'm', text: 'Cap shale 2950 m shale\nExample sand 3040 m sandstone', env: { metric: true }, tops: [['Cap shale', 2950, null, 'shale'], ['Example sand', 3040, null, 'sand']] },
    { id: 'L5-O02', text: 'Name\tTop\tBottom\nUpper\t9400\t9600\nLower\t9820\t', env: { metric: false }, tops: [['Upper', 9400, 9600, ''], ['Lower', 9820, null, '']] },
    { id: 'L5-O03', text: 'A 3000 m\nB 3000 m', env: { metric: true }, err: 'OVERLAP' },
    { id: 'L5-O04', text: 'A 3100 m\nB 3000 m', env: { metric: true }, err: 'BAD_ORDER' },
    { id: 'L5-O05', text: 'Top A, 2500\nTop B: 2600 m', env: { metric: true }, tops: [['A', 2500 / FT, null, ''], ['B', 2600 / FT, null, '']] },
    { id: 'L5-O06', text: 'Brent 9000 ft', env: { metric: true }, tops: [['Brent', 9000, null, '']] },                                     // a typed unit is honoured
    { id: 'L5-O07', text: '2950\tCap\tshale', env: { metric: true }, tops: [['Cap', 2950 / FT, null, 'shale']] },                          // any order
    { id: 'L5-O08', text: 'A 3000 2900 m', env: { metric: true }, err: 'BAD_ORDER' },
    { id: 'L5-O09', text: 'A 3000 3100 3200', env: { metric: true }, err: 'BAD_NUMBER' },
    { id: 'L5-O10', text: 'A 2950,5 m\nB 3040,25 m', env: { metric: true, dc: true }, tops: [['A', 2950.5 / FT, null, ''], ['B', 3040.25 / FT, null, '']] },
    { id: 'L5-O11', text: 'Formation\tTop (ft)\nA\t9000', env: { metric: true }, tops: [['A', 9000, null, '']] },                          // a unit in the heading
    { id: 'L5-O12', text: 'Example sand', env: { metric: true }, err: 'NO_DEPTH' },
    { id: 'L5-O13', text: '', env: { metric: true }, err: 'EMPTY' },
  ],
  JOINTS: [
    { id: 'L5-J1', text: '9.45 9.52 9.48', env: { metric: true, dc: false }, lens_m: [9.45, 9.52, 9.48] },
    { id: 'L5-J2', text: '31.02\n30.98\n31.10 ft', env: { metric: true, dc: false }, lens_ft: [31.02, 30.98, 31.10] },
    { id: 'L5-J3', text: '9,45; 9,52; 9,48 m', env: { metric: true, dc: true }, lens_m: [9.45, 9.52, 9.48] },
    { id: 'L5-J4', text: '1 9.45\n2 9.52\n3 9.48', env: { metric: true, dc: false }, lens_m: [9.45, 9.52, 9.48] },          // numbered
    { id: 'L5-J5', text: 'Length (ft)\n31.1\n31.2', env: { metric: true }, lens_ft: [31.1, 31.2] },                              // a unit in the heading
    { id: 'L5-J6', text: '1\t31.1\t31.1\n2\t31.2\t62.3', env: { metric: false }, lens_ft: [31.1, 31.2] },                       // numbered with a cumulative column
    { id: 'L5-J7', text: '31.1, 31.2, 31.3', env: { metric: false }, lens_ft: [31.1, 31.2, 31.3], assumed: 'ft' },
    { id: 'L5-J8', text: '31.1 0 31.2', env: { metric: false }, err: 'OUT_OF_RANGE' },
    { id: 'L5-J9', text: 'abc', env: { metric: false }, err: 'BAD_NUMBER' },
    { id: 'L5-J10', text: '', env: { metric: false }, err: 'EMPTY' },
  ],
};

module.exports = { VERSION: 'schem-l5-3', FT, NIP, PKR, MODELS, CASES, WELLS, READ };
