# Release 6.1 plan (final): "Schematic follow-up and safer hand-offs"

Base: branch `v61/int` = 939d766 (release 6.0). Both platforms. No DB migration, no server code, no accounts code, no new native plugin, no sidebar row, no new page, no redesign.
This file is complete for the builders. The `scout-*.md` files beside it are background only; where they differ, this plan wins. Line numbers are of 939d766: find code by function name.
"(read)" = the present behaviour was read in code, not run: the lane first writes a failing test that shows it. If it cannot, it drops the item and says so.
Source files are in `prism-build/`, tests in `prism-build/tests/`, unless said.

**Lead decision (2026-12-24): L7 (section 9, Well Kill with a tapered tubing) is not built in 6.1; it is first in line for 6.2.** Section 9 stays as its design. Wave 0 to L6 are binding.

## 1. What 6.1 is, in plain words

1. **Wrong numbers without a word are stopped**: the Test Data Sheet (historian fill, pasted tables with headings), the PRiSM import (units it does not know), "Send the strings" (an upper completion that stands in a lower one is lost
   today), serial numbers that land on the wrong tool, and a downhole injection warning that is not true.
2. **The schematic takes more of what people paste and type**: ditto marks, XN and RN nipples, injection strings and line sizes. What is not certain is asked; what cannot be read is refused with the way out.
3. **The strings that were missing**: a small-bore injection string (capillary) inside the tubing; a size and a valve setting on a line strapped outside.
4. **The drawing feeds the calculations** on a button: Circulation hydraulics, the downhole point of Chemical Injection and, if it is ready, Well Kill with a tapered tubing.
5. **Coiled tubing**: a size list and a hanging-load check on Casing & Integrity, which has none today.
6. **Better drawings to hand over**: before / after of two revisions on one sheet; a PDF whose text can be searched and copied.

## 2. Rules for every lane

- **R1 Missing key = 6.0.** A stored well, page, project or engine input without the new key gives the 6.0 result bit for bit and the same report rows. The only exceptions stand in section 13.
- **R2 Fail closed** (docs/WELL-SCHEMATIC-PLAN.md 17.9). Typed or pasted input is stored as written, asked about, or refused with nothing stored. A value taken from another page is a copy on a press: the source is named, an unknown value stays
  blank, nothing is filled from a guess, and a typed value is replaced only after it was named.
- **R3 New methods** are `provisional` or `assumption` in WTS_methods (`verified:false`, `isDefault:false`); no default changes.
- **R4 Look.** New controls stand in existing cards, menus and dialogs, with existing classes. The menu stays as it is; no new entry on the schematic toolbar.
- **R5 Names.** No other company, product or domain in code, tests, commits, examples, help. References as author + year, "title to confirm".
- **R6 Frozen files** are never edited: `_v*-frozen/*`, `_wts-*`, `_wp-v42/*`, `_v5*-shapes.js`, `_welldyn-shapes.js`, `_dfit-shapes.js`, `_buildup-shapes.js`, `_schem-inner-base.json`, `_schem-samples-60a.json`, goldens.
  The schematic contract fixture `_schem-shapes.js` is changed in Wave 0 only.
- **R7 A lane commits** its own sources and tests only. Never `well-testing-app.html`, `combined-*.js`, `ios-app/www`, `help/`, `48-calc-help-*.js`, `smoke-test.js`, release notes, PROJECT-NOTES, CLAUDE.md, `help-content.test.js`. Tests run from sources.
- **R8 One commit per numbered item**, sources and tests together, in the order of the section, so that one item can be taken out with `git revert`. Two items that touch the same function still get two commits.
- **R9 Machine:** 4 cores, 15 GB. At most three lanes at a time; none beside help-shots or a full suite. In a lane: one node process at a time, only the test files named for it, each with its full name (`--file <name>.test.js`), no browser.
  Generator runs in a lane: at most 1,000 cases per new form, `--workers 1`.
- **R10 One file, one lane** (section 4). A lane that needs a change elsewhere writes it in its hand-over and does not make it.
- **R11 Must-run tests.** Each lane section lists files that pin its code but that it may not edit. They are run before hand-over. A red one is a fault of the lane, unless section 13 names the pin.
- **R12 Hand-over** (final message, not a file): what works, what was cut, pins changed, one help paragraph per user-visible item (≤ 400 characters), one release-notes line, every new control with id and label, needs for integration.
- **R13 Freeze.** At the freeze an item that is not green is taken out in the cut order of its lane. Nothing half done is shipped behind a hint.

## 3. Shared shapes (fixed here: nobody waits)

### 3.1 Injection string inside the tubing

A string of the model: `role:'tubing'`, **`kind:'work'`**, `in:<host id>`, pipe `kind:'ct'`, plus one optional key

    s.inject = { set_psi: <number > 0> | null }      // opening pressure of the injection valve at its end

A mark on a job string, not a new kind: release 6.0 turns an unknown kind into `tubing`, which it can send as the flow path; a job string stays a job string there and is left out of the send. No entry is added to `KINDS`, `CHECK_CODES`, the catalogue or the ops.
**What 6.0 does with such a file:** its `normalize` rebuilds strings and lines from fixed key lists, so `inject` with its `set_psi`, and `od_in`, `id_in`, `set_psi` of a strapped line, are dropped without a word; the next save there removes them for good.
This stands in the release notes (14.8).
- Made with `S.op.addInner(M, {in, kind:'work', inject:{set_psi}, pipe:{kind:'ct', od_in, id_in}, top_ft, bot_ft, hang, equip:false, name})`; changed with `updateString(M, sid, {inject:…})`; `null` takes the mark off.
  `inject` without `in`, on a casing or on another kind = refusal `BAD_KIND`; in `normalize` = key dropped with a fix text.
- Flag `WTS_schem.INJECT === 1` (a constant; the keys of `WTS_schem.FEATURES` are pinned by EN1 and stay). Readers look at it at call time; without it the typed line is refused as in 6.0.

### 3.2 A line strapped outside

`M.lines[]` gets optional `od_in`, `id_in`, `set_psi` (numbers > 0, `id_in < od_in`), written only when given. Same flag.

### 3.3 `WTS_schem.injection(M, ctx)` (Wave 0; used by L2, L4, L5). Pure, writes nothing

    → [ { id, how:'inside'|'strapped', name, od_in|null, id_in|null, top_ft, md_ft, head_ft,
          tvd_ft|null, column_ft|null, tvdBasis:'survey'|'none', run_ft|null, runWhy:null|'hung',
          set_psi|null, through:[names of safety valves it passes], end:<name of what it ends at or in>, datum:<text> } ]

- `inside` = strings with `inject`; `md_ft` = its end. `strapped` = lines of kind `chem`; `md_ft` = `linePath().end_ft`, **never** `len_ft`. `top_ft` = where the drawn string or line starts. `head_ft` = depth of the wellhead (the top of the outermost tubing host).
- **No survey: `tvd_ft` and `column_ft` are null, `tvdBasis:'none'`.** TVD = MD is never filled in: too large a TVD makes the pump pressure read low (8,500 ft MD at 6,000 ft TVD, SG 0.7645: column 2,817 instead of 1,988 psi). The page asks.
- `column_ft` = TVD of the point less TVD of `head_ft`: the height of the liquid in the line. Depths are from the datum (RKB), the column is not.
- `run_ft` = `md_ft − head_ft`, but **null with `runWhy:'hung'` for every string or line whose top is more than 0.5 ft below `head_ft`**: the line above it is not drawn, so the total length and the smallest bore are asked.
- `through` = safety valves of the host between `top_ft` and `md_ft` for `how:'inside'`; empty for a strapped line. Empty list when there is no injection string or line.

### 3.4 `WTS_schem.flowRuns(M, o)` (Wave 0): the one rule for which tubing strings form the flow path

`exportTo` (L2) and `WTS_schem_take.path` (L3) both call it; no second copy of the rule.

    → { ok:true, runs:[{sid, name, from, to, id_in, od_in}], joins:[{upper, lower, inner, from, to}], beside:[sid] }   depths of the schematic
    → { ok:false, code:'NO_STRING'|'NO_HEAD', text }

- It looks at tubing-role strings that are not inside another one (`in`) and have no `inject`. Without a join it chooses the strings exactly as `exportTo` of 6.0 does: Wave 0 copies its sort and overlap test here word for word, L2 (2.1) then removes them from `exportTo`.
- **End to end** (a join): A starts higher than B and ends inside B's depths; over the shared part the largest OD of one is below the smallest bore of the other; they share under 100 ft, or under half of the shorter string. Kinds `long` and `short` are out of the rule.
- **Rows never overlap: the shared length is cut out of the outer pipe, the inner pipe (smaller bore) keeps it.** Checked with the engine: overlapping rows of a tapered tail are read by `WTS_wp_well.innerTubing` as a velocity string, cut rows are not.
- Tools count as pipe of the run they stand in; a tool between two sizes belongs to the lower one (as `intervals` in `exportTo`). A size that is not known, over the path: `NO_STRING` with the string named.
- A path that does not reach the wellhead while a left-out string does: `NO_HEAD`.

Known answers (all: `WTS_wp_well.innerTubing(rows)` = [] and no `STRING_OVERLAP` from `WTS_wp_well.build`):

| Drawing | runs |
|---|---|
| 2-7/8" (2.441) 0 to 7,005 + 4-1/2" (3.958) 7,000 to 7,600 | 0 to 7,005, 7,005 to 7,600 |
| 3-1/2" (2.992) 0 to 7,000 with a 2-3/8" (1.995) tail 7,000 to 7,140 + 4-1/2" (3.958) 7,010 to 7,600 | 0 to 7,000, 7,000 to 7,140, 7,140 to 7,600 |
| 4-1/2" (3.958) 0 to 7,005 + 2-7/8" (2.441) 7,000 to 7,600 | 0 to 7,000, 7,000 to 7,600 |
| 2-7/8" 0 to 7,200 + 4-1/2" 7,000 to 7,600 (200 of 600 ft) | 0 to 7,200, 7,200 to 7,600 |

### 3.5 `WTS_schem_take.path(M, o)` (L3, new `49-calc-schem-take.js`). Read only

    o = { flow: null | 'host' | <sid>, fmt }
    → { ok:true, name, hash, said:[text], tubing:[{from,to,id_in,od_in,name}], inner:[same shape], innerAtSurface:bool, casing:[{from,to,id_in,od_in,name}],
        packers:[{md,name}], perfs:[{top,bot}] (open only), pbtd|null, shoe:{md,name}|null, end:{tubing, inner|null}, survey:[[md,tvd]…]|null, tvdAt:fn|null }
    → { ok:false, code, text, choices? }

- `tubing` = `flowRuns().runs`, first section from 0 (`said` names the wellhead depth when the string hangs deeper than 0.5 ft). Casing from `S.nest` / `S.depths`. **Not** from the rows of `exportTo` (it moves hung strings to depth 0 and leaves job strings out).
- `inner` = a permanent string or a coiled tubing job inside that tubing; `flow:null` with one = `{ok:false, code:'ASK_FLOW', choices}`. `inject` strings are never `inner`: they are named in `said` with their share of the volume.
- A gap, a blank size, two strings side by side = `ok:false` with the name. `survey` ≤ 60 points; null without a survey. `hash` = string hash of the taken geometry **and** the survey, with an existing helper.
- `path` needs `flowRuns`; `tubing` and `inner` never hold an injection string. Volumes are those of the pipe, tools counted as pipe: 66.09 bbl for 7,600 ft of 2.992 in (`S.stats` says 65.92 for example a1 because it uses the bores of the tools). The page says which.

### 3.6 Coiled tubing data (L4, new `40-calc-ct.js`, `window.WTS_ctpipe`)

    ODS [1, 1.25, 1.5, 1.75, 2, 2.375, 2.625, 2.875, 3.25, 3.5]   WALLS [0.080, 0.087, 0.095, 0.102, 0.109, 0.118, 0.125, 0.134, 0.145, 0.156, 0.175, 0.188, 0.204, 0.224, 0.250]   (in)
    GRADES { CT70:70000, CT80:80000, CT90:90000, CT100:100000, CT110:110000 }  (psi)   status 'assumption', note 'sizes to confirm against the pipe certificate'
    props(od, wall) → { ok, id_in, area_in2, inertia_in4, wt_ppf } | { ok:false, code }

ID = OD − 2t; A = π t (OD − t); I = π/64 (OD⁴ − ID⁴); weight = 0.2833 × 12 × A. Two separate lists: no OD × wall pair is claimed as made. L2 reads it at call time; without it the add-string form is as in 6.0.

### 3.7 Coiled tubing record (L4)

`integrity.ct` in the well model through `WTS_integrity_page.write` (`'ct'` appended to `SUB_KEYS`), field units, ≤ 1.5 kB. No other well-model key is added in 6.1.

    ct: { use:'job'|'hung', src:'user'|'schematic:<sid>'|'model:<row>', topMd, botMd, sec:[{od_in, wall_in, len_ft}] (top down, 1..4; the last length may be null = to the end),
          grade|null, Yp_psi, collapse_psi|null, hostId_in, end:'open'|'closed', inPpg, outPpg, pIn_psig, whp_psig, bha_lbf, test:{F1_lbf, F2_lbf, stretch_in}|null }

## 4. Lanes, files, order (each source file in one lane only)

| Lane | Branch | Starts after | Files it may change |
|---|---|---|---|
| W0 | `v61/int` | – | `49-calc-schem-model.js`, `49-calc-schem-checks.js` (data layer only; both then pass to L2); `tests/_schem-shapes.js`, `schem-shapes.test.js`, `v5-names.test.js`, `_schem-gen-tables.js`, `_schem-gen-tables-run.js`, `schem-closed.test.js` (item 1.1; all three then pass to L1); new `tests/_v61-frozen/*`, `schem-inject-model.test.js`, `schem-flowruns.test.js` |
| L6 test data | `v61/L6` | W0 | `49-calc-testlog.js`, `07-data-enhancements.js`, `49-calc-wellperf.js` |
| L2 strings | `v61/L2` | W0 | `49-calc-schem-model.js`, `49-calc-schem-checks.js`, `49-calc-schem-draw.js`, `49-calc-schem-true.js`, `49-calc-schem-ui-lib.js`, `49-calc-schem-ui-row.js`, `49-calc-schem-ui-well.js`, `49-calc-schem.js` |
| L1 readers | `v61/L1` | W0 | `49-calc-schem-cmd.js`, `49-calc-schem-ui-tally.js`, `tests/_schem-gen-tables.js`, `_schem-gen-tables-run.js`, `_schem-gen-lines.js`, `_schem-gen-lines-run.js`, `_schem-inner-cmd.js`, `_schem-l5.js` |
| L4 loads, injection | `v61/L4` | W0, L6 | new `40-calc-ct.js`, `49-calc-wp-integ-ct.js`, `49-calc-integ-ctui.js`; `49-calc-integrity.js`, `49-calc-cheminj.js`, `49-calc-cheminj-info.js` |
| L5 output | `v61/L5` | W0, L2 | new `49-calc-schem-compare.js`; `49-calc-schem-sheet.js`, `49-calc-schem-io.js`, `49-calc-schem-ui-sheet.js` |
| L3 circulation | `v61/L3` | W0, L1 | new `49-calc-schem-take.js`; `49-calc-circ.js` |
| L7 well kill (stretch) | `v61/L7` | L3 | `48-calc-wellkill.js` |
| INT | `v61/int` | all | everything of R7, `tests/int-v61.test.js` |

"Starts after" holds the machine at three lanes; it is not a need for code, except L7, which branches from the hand-over commit of L3. **Every other lane branches from the Wave 0 commit.** L6 and L2 go first: they correct numbers in released pages.
Nobody changes `40-calc-schem-lib.js`, `40-calc-tubulars.js`, `40-calc-chemlib.js`, `48-calc-wk-dynamic.js`, `49-calc-hydraulics.js`, `49-calc-import.js`, `49-calc-wp-model.js`, `49-calc-wp-well.js`, `49-calc-schem-shop.js`, `22-units.js`, `61-modbus-station.js`, `66` to `69` (accounts), the host.
**Tests:** a lane edits the test files of its own sources, and a pinned expectation only when section 13 gives it to that lane. `schem-inner-cmd` and `schem-inner-words` belong to L1, `schem-inner-wp2` to L3, `schem-inner-int` to L5, the other `schem-inner-*` to L2.
Read-only for all: `schem-release*`, `schem-review`, `schem-int-w*`, `schem-replay`, `v5-review`.

## 5. Wave 0 (serial, small: every lane waits for it)

1. **Frozen 6.0 copy.** `tests/_v61-frozen/49-calc-schem-model.js`, `49-calc-schem-checks.js` and `48-calc-wellkill.js` = the files of 939d766, byte for byte, SHA-256 pinned in `schem-shapes.test.js` (as `_v53-frozen`, whose Well Kill file is the 5.2 one and not the 6.0 one). A test may not use git history or the scratchpad: CI checks out one commit.
2. **Data layer** (new test `schem-inject-model.test.js`): `normalize` keeps `inject` and the three line keys and cleans bad values with a fix text; `addInner` and `updateString` take `inject`; `_lineCheck`, `_lineMake`, `updateLine` take the line keys;
   `WTS_schem.INJECT = 1`; `WTS_schem.injection` (3.3) with these cases: end-to-end from the wellhead, **injection string 330 to 7,000 ft → `run_ft` null, `runWhy:'hung'`**, strapped line on a hung string, no survey → nulls, a deviated survey, a safety valve in `through`.
   `exportTo` never sends an injection string, never lists it in `choices`, refuses it as `o.flow`. No page control, no drawing, no other text: those are L2's. Models without the keys: `normalize` output byte-equal for every sample and fixture model.
3. **`WTS_schem.flowRuns`** (3.4, new test `schem-flowruns.test.js`): the four known answers, dual wells, a gap, an unknown size, and "same strings as `exportTo` of 6.0" on every sample. `exportTo` itself is not rewired here (L2, 2.1).
4. **1.1 Table generator with a forced kind.** Today `make(seed, {kind})` draws the extra columns for the kind of the seed and then changes the kind, so more than half of the forced runs throw. `features(seed, kind)`: draw the kind as now (same use of the random stream), then set the forced kind
   before `unitAt` and `dist` are drawn; `make` stands inside the try of `work()`. Test in `schem-closed`: seeds 1 to 300 of each kind do not throw and have that kind; `make(seed)` without a kind is byte-equal for seeds 1 to 5,000 and 5,000,001 to 5,000,130 (compared once with 939d766, the hash of the texts pinned).
5. **Fixture** `schem-8` → `schem-9`, new SHA-256 pin, record in the schematic plan: header line gets the optional keys of 3.1 and 3.2; IX-22 `capillary string inside the tubing to 7000` stays a refusal because it has no size: `err:'BAD_NUMBER'`, `say:['size', 'capillary string 1/4 x 0.049 in inside the tubing to 7000']`.
   Known red until the merge: IX-22 in every lane but L1.
6. **Names check:** `v5-names.test.js` lists every new source and test file of this plan at once (a file that does not exist yet is skipped).

## 6. L1: typed lines and pasted tables

New generator features are switched on by an explicit option only, never by the seed. `C.kit.feetIn` / `_feetIn` keep their name, meaning and return value (the survey reader of L2 calls them).

**1.1 use** (the fix itself is in Wave 0). Run 1,000 forced cases each of `joints` and `tops`; every silent case is fixed in the reader. The `survey` runs are L2's, whose file holds that reader.

**1.2 Serial numbers in "Fill in numbers"** ((read): `_matchFill` gives a pasted line the first unused row of that name or kind, and `_paste` empties the doubts in this mode). First the failing test: two landing nipples, one pasted line with the depth of the lower one.
- Certain: as many rows of that name or kind as lines, in the same order; or a depth within 1 ft, or a length within 0.05 ft, that points to one row only.
- Asked: more rows than lines without such a depth or length ("2 landing nipples in the string, 1 in the table: row 5 gets SN 123"); depth and order point to different rows; a number that is replaced (old and new named); the `turn`, `string`, `cols` doubts of `readTable`, kept in this mode.
- In a table that makes rows: one serial on several lines is a doubt that names the lines. Blank, `-`, `n/a`, `various`, `see list` are no serial. Serials of assembly records are not in 6.1.

**1.3 Injection string and line size, typed** (3.1, 3.2).
- `capillary string 1/4 x 0.049 in inside the tubing to 7000 ft`; `injection string 3/8 in inside the tubing from 330 ft to 7000 ft, id 0.277 in, valve 1500 psi, name DHCI`. Top not given = the wellhead.
- OD x wall is certain only for the pairs of `WTS_chemlib.capillary`: 1/4 x 0.035, 1/4 x 0.049, 3/8 x 0.049, 3/8 x 0.065 → ID 0.180, 0.152, 0.277, 0.245 in. Any other pair needs `id` or `wall` written; `wall` is a field for these two commands only. An OD without ID or wall is refused with both ways to write it.
- Without "inside" and without a row to end on: a question with both lines (inside the tubing / strapped outside). `capillary line 1/4 x 0.049 in to row 5, valve 1500 psi` sets the strapped line. `capillary line to 7000 ft` stays refused and offers the row at that depth.
- `describe()` writes both forms and they read back to the same well. The ledger (`_verify`) finds each number in its own field; a number that lands nowhere refuses the line.
- `wash pipe` / `washpipe` as a new item is asked: "inside a screen, or washover pipe for fishing?". Search fixtures and samples first; a line that says washover reads as before.

**1.4 Ditto marks.** Today refused cell by cell. Certain: `"`, `''`, `”`, `″`, `ditto`, `do`, `do.`, `-do-` alone in a cell = the cell above, in name, OD, ID, weight, grade, connection, maker, part number, model, under a row of the same family; chains go up to the first real cell. A note counts them; the preview shows the values.
Asked: a mark on a tool under a pipe or the reverse; a mark in a length. Refused: nothing (or an empty or total line) above; a mark under top, bottom, range, running total, serial. Read in pasted order, before `_bottomUp` turns the rows and after repeated headings are dropped; an inch mark in the units row stays a unit.

**1.6 XN, RN, X, R nipple.** `XN nipple`, `RN nipple` → `nogo`; `X nipple`, `R nipple` → `nipple`; asked at first use in a line, one doubt per table. Name kept as typed, letters to the existing field `profile`, which becomes a typed field so that `describe()` writes it back. Other letters stay unknown; letters alone (`XN at D`) are refused.
A bare number behind the name is refused, because nominal profile, seal bore and no-go bore are different numbers. **For XN and RN the offered line is `XN nipple at D, seal bore 2.75 in, id <no-go bore> in`**, never the seal bore alone: the no-go bore is the smaller one and limits what passes. For X and R: `…, seal bore 2.75 in`. For all: `name "XN 2.75"`.
A no-go nipple, typed or in a table, with a seal bore and no ID: one question or doubt, "no-go bore not entered: the smallest bore can be less than 2.75 in". The checks half is L2's (2.7).

**1.9 Words for tables that stay refused.** The casing programme test comes before the name-column test and also knows "casing size" and "size + setting depth"; a programme, two strings in one table and one depth per item keep their refusal, with the way out in the text ("one line per string in Describe it").

Tests: new `schem-input61.test.js`; own: `schem-closed`, `schem-closed2`, `schem-cmd`, `schem-inner-cmd`, `schem-inner-words`, `schem-l5-phrases`, `schem-l5-text`, `schem-l5-review`, `schem-p3-tally`. Judge: a new form is right, asked with the named words, or refused; never silent.
Must-run: `schem-release`, `schem-release2`, `schem-release3`, `schem-release4`, `schem-replay`, `schem-int-w1`.
**Cut order:** 1.9, 1.6, 1.4. 1.2 and 1.3 are the core.

## 7. L2: strings and lines in the drawing

**2.1 A stung-in upper completion is sent whole** (defect, seen in a run: strings 0 to 7,005 and 7,000 to 7,600 ft are sent as 7,000 to 7,600 ft only, with `ok:true`). `exportTo` takes its path from `flowRuns`; with a join it sends those runs as rows, with none its 6.0 code runs unchanged.
`NO_HEAD` = refusal, not `ok:true`. Said: "Upper stands 5.00 ft inside Lower completion: sent as one flow path; the shared 5.00 ft are sent with the smaller bore." No new check code (the 40 codes stay).
Known: the four rows of 3.4 arrive in the patch, the tubing ends at 7,600 ft, `innerTubing` = [], no `INNER_*` warning; dual wells and all samples byte-equal to 6.0.

**2.2 Injection string.**
- Dialog "String inside the tubing": third choice "Injection string (small bore)", size from `WTS_chemlib.capillary` or typed OD and ID, end depth, valve setting (optional).
- `job` in `_innerChecks` becomes "kind work and no `inject`". **An injection string is permanent: through a safety valve `INNER_VALVE` is `warn` with the text for a permanent string ("… cannot close with … through it: it does not shut the well in downhole …"), never the job note.** `INNER_BLOCKED` and `INNER_HANG` also take their permanent branch.
  `INNER_FIT` and the volumes stay as they are. `INNER_END` gets its own words ("ends 2,850 ft above the top perforation: chemical enters the tubing there"), and so does every text that says job, flow or coiled tubing. The lane lists each `kind === 'work'` place it looked at and what it decided.
- The send says it with numbers: "Injection string is left out: the flow is up Tubing. It takes 0.7 % of the flow area; the friction there is about 1.11 times higher than shown (estimate)." Estimate = (1/(1 − d²/D²))² · D/(D − d), constant friction factor. Known: 0.25 in 2.992 → 1.11; 0.375 in 2.992 → 1.18; 0.25 in 1.610 → 1.24; 0.375 in 1.610 → 1.46. Row `schem.inner_inject` in the methods register, assumption.
- Drawing: at least 2 px wide, in the colour of a chemical line, a tick at its end; both views and the legend. A picture without one is byte-equal.
- An injection string at the depths of another inner string stays refused, with the sentence "Strap the line on Velocity string instead", which works.

**2.3 Size and valve setting on a strapped line**: both line editors and their texts. A line on a string that starts below the wellhead says "from 330 ft, where Velocity string hangs; the part above is not counted".

**2.4 The send names perforations that differ.** `exportTo` with a well model handed in whose perforation top or bottom differs by more than 1 ft from the open ones drawn: one said line with both ("Set them on Well Performance step ③"). Nothing is written there.

**2.5 Coiled tubing sizes in the add-string form** (3.6): OD and wall lists when What = Coiled tubing; fills OD, ID = OD − 2 wall and the computed weight (needs its own value branch; today every value with "|" goes to `pipeSpec(…,'tubing')`). Known: 1.75 x 0.134 → ID 1.482 in, 2.31 lb/ft. Link "Check its loads" to Casing & Integrity on the row panel of a string inside the tubing.

**2.7 No-go nipple without its bore.** `_hostBore0`, the fit and pass checks and `stats().minId` take the seal bore as the smallest bore. For kind `nogo` with `sealBore_in` and no `id_in` the bore is **not known** there: listed as unknown, "no-go bore not entered: the smallest bore can be less than 2.75 in"; what lands in it still uses the seal bore.
This changes the checks of such stored wells on purpose (section 13). No sample or pinned fixture model holds such a row (checked: 3 no-go nipples, none with a seal bore and no ID). Condition: no INN9 well changes. If one does, leave 2.7 out and say so; the baseline is not edited.

**Survey reader.** 1,000 forced `survey` cases of the generator; silent cases are fixed in `readSurvey` (`49-calc-schem-ui-well.js`).

Tests: new `schem-inject.test.js`, `schem-stung.test.js`; own: `schem-inner-*` of section 4 (identity INN9 byte-equal), `schem-l1-*`, `schem-draw`, `schem-l3a-*`, `schem-tv-view`, `schem-engine`, `schem-page`, `schem-p2-*`, `schem-p3-well`, `schem-p1-*`, `wellperf-inner`.
Must-run: `schem-release`, `schem-release2`, `schem-release3`, `schem-release4`, `schem-review`, `schem-int-w1`, `schem-int-w2`, `schem-inject-model`, `schem-flowruns`.
**Order:** 2.1, 2.7, 2.2, 2.3, survey, 2.4, 2.5. **Cut order:** the link of 2.5, 2.4, 2.5, 2.7. 2.1 to 2.3 are the core.

## 8. L3: circulation from the schematic

**3.1 `WTS_schem_take`** (3.5). Tests: on all example wells the volume of `tubing` equals the hand sum; nothing in storage changes; a well with an inner string returns `ASK_FLOW` until `flow` is given; a coiled tubing job is in `inner`; an injection string is only in `said`; the four drawings of 3.4 give the runs of 3.4 (the lane tests against the real `flowRuns`).

**3.2 Circulation hydraulics.** Second button "Take the strings from the schematic" beside the present one. String and hole rows 3 → 5 (4 and 5 show only when used; saved cards keep their ids; `_secKey` covers all five). The present button then takes up to 5 sections as well (section 13).
More than 5 sections after merging equal sizes: refused, no part is taken, but the exact string and annulus volumes are shown. A gap in the casing: as today, the hole rows stay and it is said.
With a string inside, a select "Flow with the string inside", empty at first; *Calculate* says choose:

| Choice | String sections | Hole sections |
|---|---|---|
| Through it, the space around it is shut | smallest bore at each depth, OD of the tubing | casing |
| The tubing alone | as 6.0 | as 6.0, with its sentence |

The text under the select: "Down the inner string and back up around it is not worked out here." A saved card without the select = 6.0 result and sentence. Trip uses the same sections and says which string moves.
**Depth to TVD comes from the same drawing.** Third value of `circ_tvdsrc`: `schem`, "Survey of the well schematic". The button sets `circ_tvd` from `path().tvdAt` at the end of the string and the select to `schem`. The taken geometry, survey points and hash stand in one hidden id'd control (`circ_schem`, ≤ 6 kB, validated when read).
Without a survey the button does not leave the old TVD and does not set TVD = MD: `circ_tvd` is emptied, the select goes to `linear`, and the page asks "Is the well vertical to 7,600 ft?" (second press fills MD) or for the TVD.
If the string sections are edited after the take (compared as `_innerSaid` does: 0.02 ft, 0.002 in, canonical units), the survey still counts, the source line says "edited". If the schematic or its survey was changed since (hash), the source line says so and offers to take again.
**Older app (known limit, release note):** 6.0 has three rows and does not know `schem`. It shows a four- or five-section take as its first three sections; up to three sections it reads linearly to the taken TVD. The message of the button says for four or five: "Release 6.0 and older show only the first three".
Known: tubing 3.5 / 2.992 in to 7,600 ft, inner 1.9 / 1.610 in from 330 to 7,000 ft → 24.88 bbl through it, 66.09 bbl for the tubing alone (1029.4, ± 0.01). Two models with different surveys (Well Performance vertical, schematic deviated): each button gives the BHP of its own survey. Results equal a direct `WTS_hydraulics.circulate` call bit for bit.

Tests: new `schem-take.test.js`, `circ-take61.test.js`; own: `hydr-circ`, `hydr-surge`, `schem-inner-wp2`. Must-run: `schem-replay` (RP6 covers Circulation), `v53-shapes`, `v53-patch`, `units-f47`, `report-snapshots`.
**Cut order:** none; both are the core.

## 9. L7: Well Kill with a tapered tubing (stretch, 3.3)

Starts only when L3 is green, and only if the lead still has room before the freeze. It ships whole or not at all.

**Engine** (`wellkill(input)`): optional `path:{ sections:[{from,to,id_in,od_in,name,kind:'tubing'|'tailpipe'|'casing'}], packer:{md,tvd}, said }`, sections abutting from 0 to PBTD. Absent = the 6.0 code and **no new key in the output** (WKV1 compares JSON with the frozen engine). With a path: `tub` and `cas` are not read;
volumes, the friction of the page rows **and of the pumping schedule** (`fAt`, today `fric.tubing.grad × mdT + fric.casing.grad × mdC`) run over the sections; the fit check runs per section; packer MD and TVD come from the path. A path with a rheology fluid is refused in words, not approximated.

**Button "Take from the schematic"**: sections, packer, tailpipe end, open perforations, PBTD, shoe. Several packers: asked. No survey: "Is the well vertical to this depth?" (second press). Pressures, densities and fluids are never taken.
- **A string inside the tubing (permanent or job) is always asked**: "Down the string: the space around it is shut at surface and sealed at the hang-off" or "The string is not in the well (tubing alone)". **"Down both" is refused with its volume as a number**: the engine has one bore per depth and cannot split the rate. The choice stands in the result box and the report.
  An injection string is named with its share of the volume.
- Known, on 3.5 / 2.992 in to 7,600 ft with 1.9 / 1.610 in from 330 to 7,000 ft: through the string 24.88 bbl; down both 59.50 bbl (named in the refusal); tubing alone 66.09 bbl. Tapered, no string inside: 4,900 ft of 2.992 + 4,900 ft of 2.441 → 42.61 + 28.36 = 70.97 bbl; as one 2.441 in string 56.73, 14.25 bbl short.

**The old selects, and an older app.** The host restore skips a select value it does not know, so a "from the schematic" value in `wk_tub` would come back in 6.0 as the default 2-7/8 in and be calculated without a word. Therefore `wk_tub` / `wk_cas` are left as they are and shown as "not used: the sections from the schematic are used",
and **`wk_pmd` and `wk_ptvd` are emptied by the take**, with the depth as placeholder and as a row "Packer (from the schematic)" in the results. The 6.1 engine reads the packer from the path; 6.0 refuses with "Packer MD must be above 0". (The host saves and restores a blank field as blank: `__snapshotPage`, `__applyCtrlValue`.) Test: take on the 6.1 page, reload with the same storage and `_v61-frozen/48-calc-wellkill.js` as `sourceOverrides`: the page refuses. If this cannot be shown, 3.3 is dropped.
Known limit: the Dynamic Kill card of 6.0, with its own depth and density typed, still uses the size in `wk_tub`.
**Fail closed inside 6.1:** the path is shown as a table and kept in one hidden id'd control. A value typed into packer, tailpipe, perforations, PBTD or shoe that differs from the path by more than 0.02 ft (compared in canonical units, so a unit switch or a reload is no change) refuses the calculation:
"The sections from the schematic no longer fit the inputs: take them again, or clear them", with the two buttons. Clear puts the packer depths back as values and says which one size is used from then on.
**Dynamic Kill** (`_dkInput` reads OD and ID from `wk_tub`): while a path is active and its own size fields are blank, the card is refused with "Enter the diameters here: the tubing has several sizes". The lane lists every other reader of `wk_tub` / `wk_cas` on the page. The batch-run schema is unchanged.

Tests: new `wellkill-path.test.js` (one-section path = the plain input to the last bit; no path = the frozen engine; all volumes above); own: `calc-wellkill`, `wk-v53`. Must-run: `calc-review-pvt-wellkill`, `wk-dynamic`, `calcapi-engine`, `report-snapshots`, `units-f47`.

## 10. L4: coiled tubing check and downhole injection pressure

**4.3 Chemical Injection, downhole point** (first). Today the point `dh` is treated as the flowhead and warned with "the surface figure is a minimum", which is not true (the liquid column helps the pump). The warning becomes "The surface figure can be too high or too low" in every case where the simple figure is shown.
**All fields are per line** (`IDS.line`, `RANGES.line`, line defaults: blank), shown only for a line whose point is `dh`:

| Id (+ line number) | Field |
|---|---|
| `cj_dhcol_` | Height of the chemical column: TVD from the wellhead to the injection point (ft) |
| `cj_dhlen_` | Length of the line (ft), not less than the column |
| `cj_dhid_` | Smallest bore of the line (in) |
| `cj_dhpf_` / `cj_dhpm_` | Tubing pressure at the injection depth: flowing / lowest (free-fall check) (psig) |
| `cj_dhsi_` | **Fluid in the tubing at shut-in: blank, `gas` = gas column, `grad` = gradient, `pres` = shut-in pressure at the injection depth** |
| `cj_dhsg_` / `cj_dhsp_` | The gradient (0.02 to 0.60 psi/ft) for `grad` / the pressure (psig) for `pres`; two fields, because each has its own unit; only the chosen one shows. No unit category for a gradient in `22-units.js`: the lane converts it in the page and writes the unit in the label |
| `cj_dhtc_` | Temperature at the injection depth (°F) |
| `cj_dhcv_` | Opening pressure of the valve (psi) |

All blank = the 6.0 numbers bit for bit (also `breakdown`), with the reworded warning. Partly filled = the simple figure and the names of the missing fields; the shut-in fluid is one of them and is never assumed. No default of docs/CHEMICAL-INJECTION-PLAN.md 2.3 is filled in.

Method (provisional; "the line is taken as full of chemical"), z = column, L = length, SG(T) = SG₆₀·(1 − α_v·(T − 60)), T_mean between tank and injection depth:
- P_pump = P_tub(z) + P_valve + ΔP_fric − 0.4335·SG(T_mean)·z, for flowing and for shut-in; the larger one, plus the entered allowance, is the required pressure.
- Shut-in P_tub(z): `gas` = column below SITHP by `WTS_gradient_compute({dir:'s2b', p:SITHP, tvd:z, gasLen:z, mixLen:0, hl:0, rho:8.33, sg, t, z:Z})`, Z from `WTS_gaspvt_z` at the mean column pressure, two passes; `grad` = SITHP + g·z; `pres` = as typed (below SITHP: refused).
- Friction: laminar below Re 2000, ΔP = 1.896e-7·μ·L·Q/d⁴ (cP, ft, gal/d, in), Re = 7,738·SG·v·d/μ, v = 2.837e-4·Q/d²; above that `WTS_flowline_friction.colebrook`. μ(T) as in that plan, 4.11.4.
- Free fall: valve ≥ 0.4335·SG_cold·z − P_tub,min: ✓ from 1.1 times, ⚠ to 1.0, ✗ below with the setting needed.
- **Back pressure on the line** (rating, relief valve), ASSUMPTION "a leaking valve lets gas fill the line": P_back = max(SITHP, P_tub,shut-in(z) − weight of a gas column from SITHP over z). For `gas` that is SITHP.
- The basis of the shut-in case is printed with the result.

| Known answer | D1, gas column | D1 with 0.35 psi/ft in the tubing |
|---|---|---|
| Data | z 8,000 ft, L 8,500 ft, 0.152 in, methanol SG₆₀ 0.796 (α_v 6.6e-4), 30 gal/d, tank 60 °F, 180 °F at depth, flowing 2,800, lowest 1,500, SITHP 3,500 psig, valve 1,500 psi | same |
| Liquid column / friction | 2,651.4 / 36.0 psi (Re 834) | same |
| Shut-in pressure at depth | 4,242.2 psig | 3,500 + 2,800 = 6,300 |
| Pump, flowing / shut-in | 1,684.6 / 3,126.8 psig | 1,684.6 / 5,184.6 |
| With the 50 psi allowance | 3,176.8 | 5,234.6 |
| P_back / rating (10 %, 100 psi) | 3,500 / 3,850 | 6,300 − 742.2 = 5,557.8 / 6,113.6 |
| Free fall needs | 1,260.7 psi (1,500 ✓, 1,000 ✗) | same |

More tests: two `dh` lines with different depth and valve setting keep their own results; one filled and one not; Metric; `hooks.silent` restore = one calculation; a 6.0 page record.

**4.4 "Take from the well schematic"** on the line it stands in, from `WTS_schem.injection`. Several candidates = a list, nothing picked. It fills column, length, bore and valve setting only where they are known, names each typed value it would replace, and shows "Taken: …". No survey: "Is the well vertical to this depth?"; the second press fills `md_ft − head_ft`.
`run_ft` null: "The string starts at 330 ft: the line above it is not drawn. Enter the total length and the smallest bore"; length **and** bore stay blank. A safety valve in `through` is named: "It passes the safety valve: the valve cannot close on it." Pressures, temperature and the shut-in fluid stay with the user.

**4.1 Coiled tubing sizes** (3.6) **and hanging check.** A closed second card "Coiled tubing or velocity string" on tab ④ of Casing & Integrity: engine `49-calc-wp-integ-ct.js` merged into `WTS_wp_integrity` as `ct`, page part `WTS_integrity_ext.wct` (`tab:4`; the key sorts it behind `tsf`). `.rp-skip` and no result box until a record (3.7) exists, so the ten boxes of `int-v52` stay.
Signs: tension > 0. z = TVD, θ = inclination, g = 0.052·ppg.
- p_i(z) = pIn + g_i·z, p_o(z) = whp + g_o·z. Buoyed weight w_b = w + g_i·A_i − g_o·A_o per section. Effective force: at the end = buoyed BHA weight; upwards dF_eff/ds = w_b·cos θ. Real force F_a = F_eff + p_i·A_i − p_o·A_o.
- `job`: weight at the injector = F_eff(0) − whp·A_o; below 0 = "the pipe has to be pushed in". Balance depth = whp·A_o/w_b. `hung`: F_a at the hang-off instead.
- Pull: Yp·A/F_a against DF 1.30; triaxial by the existing `vme` with F_a/A ± `bendingStress(OD, DLS)` against 1.25; pull left = the least over the string of the triaxial and the tension limit less F_a. Burst by the existing `ratings`. **Collapse only against an entered rating, else "collapse rating needed" and never ✓**; a closed end is also checked with the inside bled to 0 at surface.
- `stringForces` is **not** used for the axial load (its end force is a packer formula). `loads` cases and `INNER_STRING` stay as they are.
- Inputs: a blank wall, yield, end depth, fluid density or end type is named and gives no result. Refused with the reason, record kept: wall ≥ OD/2; end ≤ top; end below the last survey station or TD; section lengths that miss end − top by more than 1 ft; OD ≥ the smallest host bore. A grade with another typed yield: asked. An open end with more than 50 psi of difference at the end: ⚠, no ✓.
- Copy from the schematic or the well model on a button, several candidates in a list; missing sizes stay blank. A drawn weight more than 2 % off the computed one: both shown.
- Notes: screening; no fatigue, reel, guide-arch bending, corrosion, weld or H2S allowance, no pumping friction, no lock-up; the entered collapse rating is without tension and ovality.
- **The result must not be missed in the handed-over report.** With a record, the existing "Integrity summary" box gets one row, as the worst annulus has: "Coiled tubing check: pass / rating needed / fail — see its own box", and `WTS_state.integrity.ct = {verdict, governing}`. The built-in "Well Integrity Check" template prints that box, so it shows the row. Without a record nothing changes.
Known (fixture in the test, 0.1 %): 1.5 x 0.125 in, 80 ksi, 10,000 ft, 8.6 ppg inside and out: A 0.539961 in², 1.8357 lb/ft, buoyed 1.5942, hanging 15,941.8 lbf; with 3,000 psig at the wellhead and inside: balance depth 3,325.5 ft, injector weight 10,640.4 lbf; with 5,000 psig inside only, closed end: F_a 22,077.7 lbf, VME 40,926 psi, pull left 11,150.6 lbf.

**4.2 Stretch and free length.** ΔL = Σ ∫[F_a − 2ν(p_i·A_i − p_o·A_o)] ds/(E·A), E 30e6 psi, ν 0.30; free length = E·A·ΔL/(F2 − F1). Known: 55.47 in for the case above; 30 in for 5,000 lbf more pull → 8,099 ft free. Longer than the string: no number, said. Above 20° of inclination: "reads short because of friction".

Tests: new `cheminj-dh.test.js`, `integ-ct.test.js`, `integ-ctui.test.js`; own: `cheminj-engine`, `cheminj-foundation`, `cheminj-info`, `cheminj-page`, `cheminj-review`, `integ-page`. Must-run: `integ-identity`, `integ-review52`, `int-v52`, `v5x-52-shapes`, `wellperf-identity` (FI6: `WTS_tubulars` untouched), `methods-register`, `units-f47`, `safety-f481`, `report-snapshots`.
**Cut order:** 4.2, 4.4, 4.1. 4.3 is the core; the reworded warning is never cut.

## 11. L5: drawings to hand over

**5.0 The new shapes on the sheet, the CSV and the workbook.** A string with `inject` is listed as "Injection string" with OD, ID, end depth and valve setting, never as a job string or a flow path; a strapped line shows its size and setting. A well without them: every sheet, CSV and workbook byte-equal to 6.0.

**5.1 Compare two revisions.** `WTS_schem_compare.diff(M, {from, to})`, `to:null` = the drawing now. It makes a temporary model of revision `to` that has only revision `from` in its list, and calls **`WTS_schem_sheet.changes(temp, client)`** (not `S.rev.diff`: that one does not see depth reference, open hole, surface equipment, dismissed checks or client). No second comparison code, no edit in the checks file.
- `client` = the client record stored with `to`, or the present one for `to:null`. If either revision stores none, the client is not compared and the list says so.
- A revision that kept no copy, or an unknown label, answers `{ok:false, text}`: "Revision A keeps no copy; only the last 3 issues do." It never reads as "no change".
- In the Revisions block: two selects and Show; words by the existing `changeText`. Comparison sheet through the existing PDF, PNG and Print: before left, after right, numbered change list; portrait = two sheets, list on the second. Both drawings take the marks through their existing option `diff` (removed items need `{id, sid, name, md}` from the list; `nid()` for unique ids).
  The sheet says that depths of two Simple views do not line up. Changes that have no place on the drawing (datum, client) stand in the list only.
- Known: compare(last revision → now) = `WTS_schem_sheet.changes(M, client)` on every sample; a change of only the datum, only the open-hole depth, only the client each gives one entry; A→B against B→A swaps added and removed; numbers on the drawing are numbers of the list; the model is unchanged.

**5.2 Text in the PDF.** The picture stays; an invisible text layer goes over it. Pure `textRuns(svg)` walks the sheet's own SVG (nested `svg` with viewBox, transforms, `text`, `tspan`, anchor, size), leaves out `title` / `defs` and text outside the window of a cut drawing, puts a space between a code and its name.
A page of `WTS_schem_io.pdf` may carry `text`: render mode 3, Helvetica by name, character codes given as they appear with a ToUnicode table, next font after 220 characters, width fitted with `Tz`. (`textlayer.js`, `textlayer-tall.js` beside this plan are working proofs.)
**Fail closed:** a page without text, any exception, or a number that is not finite → that page has today's bytes; the export never fails because of the text. Test with a small reader in the test: cross-reference table right, every tally row found once, positions inside the page, brackets, backslash, more than 300 different characters, same input = same bytes.
The button hint says "text you can search and copy" only after integration has opened the file in the container's viewer.

Tests: new `schem-compare.test.js`, `schem-pdftext.test.js`; own: `schem-p4-io`, `schem-p4-sheet`, `schem-p4-page`, `schem-inner-int`. Must-run: `schem-review`, `schem-l1-rev`, `schem-inner-identity`.
**Cut order:** 5.2, 5.1. 5.0 is not optional once L2 ships 2.2 or 2.3.

## 12. L6: test data that is read right

**6.1 Fill from historian** (seen in a run: 70 bar is stored as 70 psig, 1,014.7 psia as 1,014.7 psig).
- **Units** through `WTS_import.unitTable()`, never a third table. Absolute → gauge with the sheet's atmosphere (page value, site setting, 14.696). A bare unit is gauge (Live Data rule), and the message says so. Unknown unit: that column is left out and named. Blank unit: asked, second press.
- **Means.** Pressures, temperatures and rates stay time-weighted means over the step that **starts** at the row time (the historian labels a bucket with its start); the message says so.
- **Meters and choke are never means and never "last of the bucket"** (that reading is up to a step after the row time). They are raw samples: query `agg:'raw'`, `maxPoints:0`, from 35 min before the first row. The value of a row = the latest sample at or before the row time, if that sample is good and
  either not older than 5 min, or followed by another sample within 35 min of it. (The station logs an unchanged value by exception and at least every 30 min, so a still choke or a stopped-but-live meter keeps its value; a tag that went silent does not.) Otherwise the cell stays blank and is counted and named: "Oil meter: no reading for 3 rows from 10:00".
  A still choke near the end of the data has no later sample yet: blank after 5 min, with "last reading 12 min before the row". `maxPoints:0` returns every sample; a series marked `decimated` is never used.
  Rolled-up minutes (`rollup`) are means and are not used for these two: blank and named.
- **Choke** is taken only in 1/64 in, or converted from in or mm with the unit written; `%` or no unit: left out and named.
- **Differential**: conversion only, no atmosphere, to inH2O at 60 °F.
- New tag boxes: downstream choke pressure, separator temperature, static, differential, gas temperature, choke, rates (only in rate mode), meters.
Known: 70 bar or barg → 1,015.26 psig; 7 MPa → 1,015.26; 70 kg/cm² → 995.63; 1,014.7 psia → 1,000.00 (14.696) or 1,002.50 (site 12.2); 7,000 kPa(a) → 1,000.57; 100 mbar differential → 40.19 inH2O. Cases: a sample after the row time in the same bucket; a meter that went silent hours ago; a choke unchanged for 25 min; the same at the end of the data; a bean change 24/64 → 32/64 inside a step (never 28); a bad sample before the row time. TP5 and TP10 unchanged.

**6.2 Pasted rows with headings on the Test Data Sheet** (seen in a run). A first line that is not numbers = headings: the block goes through the same map and preview as Import…, confirmed before it is stored; a heading that cannot be placed is named. Without headings: 6.0 rule and results, but a cell without a column, or a value a list does not know, is named and that row is not stored.
Known: `Time (h) / WHT (°C) / WHP (barg)` with `1 60 70` → t 1 h, 140 °F, 1,015.26 psig, in any order of the columns.

**6.3 PRiSM import units** (seen in a run). kg/cm², kg/cm²(g), (a), mbar with exact factors. A heading with a unit the page does not know blocks *Apply mapping* until a unit is picked. A bare unit keeps its 6.0 value (absolute); the preview says "read as absolute", with one press to gauge.
Known: 100 kg/cm² = 1,422.33 psi, 100 mbar = 1.450 psi. Saved mappings and the demo sample are identical.

**6.4 Survey station being typed on Well Performance step ③.** `render()` no longer clears `ST.svDraft`; its key gets the well id, so two wells with equal surveys do not share it. On return the row stands there with its "missing" line. It never reaches the well model or the solve. Kept in memory only: a reload still loses it (known limit).

Tests: new `testlog-fill61.test.js`, `prism-import61.test.js`, `wellperf-draft61.test.js`; own: `testlog-page`, `testlog-engine`, `testlog-handoff`, `testlog-report`, `wellperf-page`, `wellperf-v5`. Must-run: `v5-review`, `import-engine`, `import-adapters`, `import-units`, `units-f47`, `wp8-shell`, and every test that a search for the changed functions of `07-data-enhancements.js` finds.
**Cut order:** 6.4, the new tag boxes of 6.1 except meters and choke, then those two. Units, 6.2 and 6.3 are the core.

## 13. Pins changed on purpose (anything else that turns red is a fault)

| Pin | New state | Lane |
|---|---|---|
| fixture version and SHA, IX-22 | section 5 | W0, L1 |
| `_schem-inner-cmd.js` 160 `capillary tube in the tubing to 7000 ft` | refused `BAD_NUMBER`, asks for the size | L1 |
| X / R / XN / RN nipple phrases; words of the programme refusal | 1.6, 1.9 | L1 |
| hint "Coiled tubing sizes are not listed" | size lists | L2 (2.5) |
| checks and smallest bore of a stored well with a no-go nipple that has a seal bore and no ID | bore not known (R1 exception, safe side) | L2 (2.7) |
| `cheminj-engine` 539 | "too high or too low" | L4 |
| Circulation: "the first 3 were taken" from a well model with 4 or 5 sections | all are taken (R1 exception, only on a new press) | L3 |
| Test Data Sheet: unit handling of a new fill | 6.1; stored rows are not touched | L6 |

Must stay green unchanged: the 40 check codes, the count of ops (`schem-engine` 102), CL12 (feet and inches refused), `TABLE_KEYS` ending in `plan`, the ten boxes of `int-v52`, FI1 to FI9, INN9, `wts-calc-golden`, `RP1` to `RP7`, `XS*` after the new pin, all `acct-*`.

## 14. Integration and gates (lead, serial, nothing beside it)

1. Merge into `v61/int` (which holds Wave 0) L6, L2, L1, L4, L5, L3, L7, in that order. No source conflict is expected; one means a broken R10. An unfinished item is reverted by its commit (R8).
2. `int-v61.test.js`, the seams: typed capillary → `injection()` → the Chemical Injection line (D1 with its depth and bore); schematic → circulation → *Use the string volume*; coiled tubing form → integrity card → report template row; two revisions with an injection string compared; schematic → Well Kill if L7 ships.
   **Tie between the two users of `flowRuns`:** on every sample and the four drawings of 3.4, the sections of `take.path` cover the same depths and bores as the tubing rows of `exportTo` (after its shift to depth 0).
   **Older app:** a 6.1 well opened, saved with the frozen 6.0 copies (`_v61-frozen`) and opened again in 6.1: no error, the injection string is never the flow path, it is a job string and the line has an unknown size.
3. Rebuild (phase 3+4 for 07, Round 9), line ends, sync, smoke checks for the new functions. `v5-names.test.js` lists every new source and test file.
4. Help: one paragraph per item from the hand-overs; the text cap is raised by the measured need (owner sign-off noted as pending, as before); no new picture, only pictures of pages whose view changed are taken again; user guide. help-shots runs alone with 8,192 MB.
5. Readers, seeds not used before: 12,000 lines and 1,500 tables without options, 1,000 per new form: **0 silent**; the cases without options against 6.0: none goes from right to refused. A second generator, written from section 6 by an agent that has not read the code, 1,000 cases. A form that is silent and wrong after one repair round is switched to refused.
6. Independent review of each lane by an agent that did not write it, with the numbers recomputed by hand: wrong numbers, silent assumptions, 6.0 identity, 390 px and 1440 px, Metric, decimal comma, both themes. Blockers and majors are fixed and checked again.
7. Gates: rebuild-check, node --check, smoke, full acceptance on the built page (one process per file, help-shots split), wts3d-test, wts-calc-golden --check, wellperf-validate --gate --check, welldyn-validate --gate, build-user-guide / publish-site / help-shots --check, www sync (no account text), `acct-*`.
   **The account digest equals 6.0** (`acct-hash.js` on both pages): 6.1 changes no accounts code. **perf-budget runs against the 6.0 baseline, which is not recorded again** (page 18,493,240 bytes, limit 19,930,986); if it fails, that is a finding.
8. Release notes 6.1 (engineering only; with "Update every device before you enter injection strings, line sizes, a downhole injection point or a coiled tubing check, or take the strings of Circulation hydraulics from the schematic or from a well model with more than three sections (release 6.0 shows only the first three)": release 6.0 shows a lower required pressure and pump rating for a downhole point and no coiled tubing check; with "PRiSM: pick the unit before you save a project whose loaded file waits for it: release 6.0 reads that file as psia after a reload"; and with "Test Data Sheet: a pasted row with text in a number cell stays in the paste box with its reason; n/a is an empty cell"), version pins for iOS 6.1, PROJECT-NOTES, CLAUDE.md, record in docs/WELL-SCHEMATIC-PLAN.md section 20.
9. Live by the usual route (`build-live.js`, `--check`). After the deploy: page loads, version 6.1, sign-in window opens, one schematic opened. The 6.0 bundle is kept ready to put back. **If a gate of step 7 is red, 6.1 is not put live**; 6.0 stays and the owner finds the branch and the reason.

## 15. Left out, and why

**Taken out of the draft for tonight.** New accepted forms in the readers cost the most time in 6.0 (about twenty commits in one day only to close gaps); refusals stay safe.
- Casing programme read as a table; joints without a name; feet and inches in one cell; "tail to D below the packer"; first line "Well NAME, RKB 25 m": all stay refused with the way out. 6.2.
- A question for metres under a feet heading (two groups 3.28 apart, or a whole column of single joints between 8 and 14.5 ft): 6.2, with its own generator run. **Known limit until then:** a tally typed in metres under "Length (ft)" is read in feet, as the heading says; the preview shows the total.
- Injection string beside another inner string; circulation down an inner string and back up around it; run-in and pull-out weights and buckling onset of coiled tubing.
- Foamer depth on Well Dynamics: capillaries often end below the tubing, so the field must take depths down to the bottom of the model grid, and the foamer balance below the tubing end has to be shown first. 6.2.
- Horizontal-well fits evaluated once: speed only, and it needs another build round. The draft survey station over a reload. A tick that marks changes on the normal sheet.
- The schematic's name in the cloud summary: it changes published account code for a label; goes with the next server release, as decided in 6.0.

**Left out from the start.**
- Two strings in one table, one depth per item, crossover A x B: new questions in the paste dialog and a new judge.
- A general second inner string, a string inside an inner string, wash pipe in a lower completion: about six places assume one level.
- A stored warning in every well engine that an injection string was left out: six engines and two pins. The send says it with numbers.
- Coiled tubing lock-up, reach, fatigue, pumping friction: no published example to check; said on the card.
- Sending perforations and survey to Well Performance, DFIT and PRiSM; survey paste by headings there (read in code only).
- Rates from tank levels; site atmosphere on the remaining pages; Pipe Sizing temperature and Z. First in line for 6.2; the last two are not conservative at altitude and at high temperature and are named in the notes.
- DFIT false leaks; the killed oil well in Well Dynamics: open-ended solver work.
- Publishing without comments: a new step in the live build with nobody watching. A last sheet with only notes. More than 3 kept revisions; assembly serials on the string.

Owner questions, with the default used until answered: coiled tubing size lists against the standard ("to confirm" on the card); XN / RN as no-go nipples (asked at first use); help text cap raised by the need; a look at the searchable PDF on an iPhone; the back-pressure assumption of 4.3.

## 16. How the 23 findings were settled

| # | Finding | Settled in |
|---|---|---|
| 1 | Well Kill, string inside the tubing | 9: always asked, "down both" refused with 59.50 bbl; 24.88 / 59.50 / 66.09 are known answers |
| 2 | Shut-in case always a gas column | 10, 4.3: required field gas / gradient / pressure; liquid case added; line back pressure follows |
| 3 | TVD = MD without a survey | 3.3: null, asked; `column_ft` from the wellhead |
| 4 | `run_ft` of a hung injection string | 3.3: null, `runWhy`; tested in Wave 0; 4.4 leaves length and bore blank |
| 5 | Circulation used the survey of another model | 8, 3.2: third TVD source with the taken survey and hash; two-survey test |
| 6 | Permanent injection string through a safety valve | 7, 2.2: `warn`, permanent text; named again in 4.4 |
| 7 | Historian "last", age, choke mean, differential | 12, 6.1. The proposed 5 min limit alone would blank a still choke (unchanged values are logged every 30 min): the rule uses the next sample as well |
| 8 | Tapered stinger still read as an inner string | 3.4: the shared length is always cut from the outer pipe; checked with the engine |
| 9 | No-go bore | 6, 1.6 and 7, 2.7 |
| 10 | Whole column of metre joints | 15: named as a known limit, 6.2 (the scope finding asks for no more reader forms tonight) |
| 11 | Foamer depth below the tubing | 15: item cut rather than shipped with the wrong refusal |
| 12 | Scope for one night | 15 for the cuts; 4 for three lanes at a time and the order; Well Kill is a stretch lane |
| 13 | Compare built on the wrong function | 11, 5.1: `WTS_schem_sheet.changes`, client per revision, three extra cases |
| 14 | Well Kill: tubing select, engine change, older app | 9: selects not used and said so, packer depth emptied so that 6.0 refuses, friction in the schedule, Dynamic Kill refused, no new key, canonical tolerance |
| 15 | "End to end" rule written twice | 3.4: one helper in Wave 0; tie test in 14.2 |
| 16 | Downhole fields for one line only | 10, 4.3: per line, two-line test |
| 17 | Coiled tubing failure missing in the report | 10, 4.1: row in the Integrity summary, `WTS_state.integrity.ct` |
| 18 | Lanes not told which pins to run | R11 and the must-run lists |
| 19 | Survey reader in another lane's file | feet and inches cut; `_feetIn` fixed; forced survey runs are L2's; 1.1 moved to Wave 0 |
| 20 | Accounts code changed for a label | 15: out; digest gate in 14.7 |
| 21 | Compatibility test cannot run in CI; loss not stated | 5.1 frozen copy, 3.1 the loss, 14.2 the test, 14.8 the release note |
| 22 | One commit per item; names check | R8; 5.6 and 14.3 |
| 23 | New perf baseline empties the gate | 14.7: no new baseline |

## 17. Integration record (2026-12-24, section 14 steps 1 to 4)

Merged into `v61/int` in the order L6, L2, L1, L4, L5, L3: no conflict, no item reverted. L7 is not built.

**Pins and results that differ from 6.0 on purpose, in addition to section 13:**
- PRiSM import, new loads only: an explicit gauge unit other than psig / barg (for example "bar gauge", "kPa g") and a rate per hour or in 10³ m³/d are converted; a heading with an unknown unit, two units or a factor beside the unit waits for a pick (6.0 loaded it). Stored texts and saved mappings keep their 6.0 values.
- Test Data Sheet: *Import…* of a file that is not the sheet's own export shows the preview first; a table whose days cannot be taken over beside a time of day is refused whole.
- A stored well with two completions drawn end to end no longer gets the note `INNER_ASK` (they are one flow path). `NO_HEAD` also refuses without a join.
- The smallest entered bore still counts the seal bore of a no-go nipple without an ID, marked as an upper limit ("or less"), instead of leaving the row out (2.7).
- The method register has one row more (`schem.inner_inject`): `schem-l1-checks`, `schem-l1-stats`.
- A no-go nipple typed with an ID that is not smaller than its seal bore, and "wash pipe" without a depth, are asked.
- `XS4` allows the two new globals `WTS_schem_compare` and `WTS_schem_take`.

**Changed at the integration:** in the Simple view an injection string was drawn as wide as the smallest pipe and filled the tubing; it is now a line of 2 to 3 px (JS4). The Save PDF hint says that the text can be searched: a saved file was opened in the browser's PDF viewer and in a second reader, the marked text lies on the drawn text. Row spacing on the coiled tubing card.

**Tests:** `int-v61.test.js` IV1 to IV6 (section 14.2). The bore rule of the coiled tubing copy and the one of the schematic agree on a no-go nipple with only a seal bore (IV3).

**Looked at in a browser:** the drawing in both views, the sheet with a comparison, circulation, the downhole point, the coiled tubing card and the heading preview at 1440 and 390 px, dark theme, field units. Not looked at: the light theme, Metric, the decimal comma.

**Left as they are (cosmetic, 6.2):** the default pipe name of an injection string is "Coiled tubing" in the preview and the tally; the page writes its diameters with one decimal in Metric; the warning lines of the circulation card are larger than the text around them (as in 5.3).

**Help caps** raised by the measured need: docs/HELP-GUIDE-PLAN.md, owner sign-off pending.

### 17.1 Fix round after the four checks of the integrated build (section 14, step 6)

Wrong without a word, now right or refused:
- **"inside diameter" typed for a capillary** (TYPED-1) was read as the place inside the tubing. Where nothing else in the line says the place, the line is refused and written out with `id`. Generator option `--words` writes the other spellings.
- **One tubing inside another, circulation** (N1): over the shared length a section now has the bore of the inner pipe and the OD of the outer one. This differs from the runs of 3.4 in the OD only: `flowRuns` and the rows of `exportTo` keep it, because a well model row is one pipe. The send says that the annulus there reads too low in pressure loss, and **refuses the send while the well model is set to annulus flow**.
  Known limit: "Take the strings from the well model" on Circulation hydraulics, after such a send, still has the OD of the inner pipe there. Since 17.2 the card says so.
- **PRiSM import read by 6.0** (C60-1): a record whose unit 6.0 does not read the same way is kept as converted numbers, all columns, after a second reading as 6.0 does it gave the same record. Checked once with the import file of release 6.0 itself, with and without the saved column settings: the same record on five tables. The original numbers are not kept in the box after a reload.
- **PRiSM import, unit pick pending** (GUI61-1): Analyse is held; the message, the rail and the unit line say that the record before is still in use.

Pins and results that differ from 6.0 on purpose, in addition to section 13:
- String volume of the schematic (sheet, workbook, results) for a well with two tubings drawn end to end with a shared length: that length counts once (N2). No other well changes (INN9 is unchanged).
- Test Data Sheet: a pasted row without headings that holds text in a number cell is not stored and stays in the box with its reason (6.0 stored the rest of the row). `n/a`, `na`, `nil` are an empty cell, as in 6.0 (C60-4).
- "Fill in numbers": a line without a number, in a table with numbers, takes its row and stores nothing; a line that is left out keeps its place in the order (TYPED-3).
- `with valve` behind the row of a strapped line is refused with the line written out (TYPED-4).

Also done: TYPED-2, TYPED-5, C60-2, C60-3 (14.8 and help), GUI61-2 to GUI61-10, N3, N4. In a comparison only a line with a size or a valve setting is named by kind and end; a line of 6.0 without a name reads as before (R1).

### 17.2 Second fix round (checks of the build of 17.1)

- **PRiSM import, unit pick pending** (C60B-1, GUI61-R1): the mark stands beside the stored text (`wts_prism_units`, key `ask`), so the hold on Analyse, the message and the rail come back with a reload, a well switch and a project. Another record or the picked unit takes it off; a crop or another view of the same record does not.
  Known limits: without the device database a reload does not bring the earlier record back (as in 6.0); release 6.0 reads the waiting text as psia after a reload (C60B-3, release note in 14.8).
- **No-go nipple without its bore, string inside the tubing** (C60B-2): the seal bore is the upper limit of the clearance again: 2.313 − 1.9 = "0.413 in or less"; the nipple stays in the list of bores that are not known. `innerOf().fit` has `upTo` only then.
- **Circulation, "Take the strings and survey from the Well Performance well model"** (NUM2-1): when the taken rows are those that the stored schematic sends and it has a stung-in completion, the message, both results and the report say that the annulus is taken around the smaller pipe and that annulus loss, ECD, EMW and the fracture check read too good.
  The numbers are not changed. With another well model of more than one section one general line stands in the message.
- **"Fill in numbers"** (TYPED2-1): the order of the lines counts only while all lines, of every kind, run in the order of the string. A table that fits from the last line up is turned and asked, any other order is asked, each time with the rows and numbers named.
  A table that fits the string from both ends (only equal tools, or nipple, packer, nipple) cannot be told apart from its order: known limit; the first line is the top unless *First line* says otherwise. 1,000 own fill tables (seed 47000001): 27 of this kind, no other silent case.
- **Refused capillary and injection lines** (TYPED2-2 to 4): the line written out keeps valve, name, top and a typed bore, and is offered only when it reads. A size or setting behind the row without a comma, a row behind the size, "inside bore" and ",25 in" are refused with the corrected line. Read since: `… to 7000 ft wall 0.049 in` for a string inside the tubing.
- **Pasted joints** (TYPED2-5, differs from 6.0): a joint count that was asked about and confirmed is stored; before, the length was divided by the joint of the rest of the string.
- Also: C60B-4 (`-`, `n/a` in a list column is an empty cell), C60B-6, GUI61-R2, GUI61-R3, C60B-5 (14.8).

### 17.3 Third fix round (checks of the build of 17.2)

- **"Fill in numbers", one kind in two wordings** (TYPED3-1): while a table names a kind in words that no row has ("Packer" where the rows are called Production packer), a name that several rows
  share says no more than the kind, and those lines are matched together by their order; the count names all of them. A name that one row alone has still finds it. The 1,000 tables of the check
  (seed 82000001): no complete table in the order of the string gets a wrong proposal (35 before) but one, whose cause is a choice under *First line* left from the table before; nothing that
  6.0 stored right is wrong or refused, 53 of them are asked; two tables with depths that 17.2 stored are asked now. A second run (500, seed 47110001): the same.
  **Known limit, stored wrong without a word:** 16 of 1,000 (11 with 17.2; 6.0: 217) and 8 of 500, all without depths and not in the order of the string: the lines are listed from the bottom up or shuffled, and their kinds still
  stand in the order of the string. 12 of the 16 and 7 of the 8 read the same from both ends, the others are shuffled within one kind. Nothing in such a table says so (6, 1.2: same order = certain); the preview names the row of each line.
- **A value behind a name without a comma** (TYPED3-2; differs from 6.0): valve setting, ID, OD, wall, seal bore, no-go bore, serial or part number typed into a name are asked, with the line to write;
  a pressure alone too for injection strings and strapped lines. In quote marks, and in "rename", the text is the name. "Gas lift valve 2" stays a name.
- **PRiSM import and wells** (GUI3-1, GUI3-2; differs from 6.0): when a well is opened, created or duplicated, and on Open and New, the table that was read, its open unit and the box go before the page is drawn again, and
  the box takes the stored text of what was opened. The way in was the browser: it saved the box of the old page into the new well while that page was taken down. A new well therefore starts
  empty (PRiSM then shows its demo data), also for a table with a known unit. A workbook sheet that waits for its unit is not kept over a well switch (as over a reload).
  Found beside it: a unit picked for the same headings in another well took the question away in the first one, but not the hold; the question stays now until it is answered there.

### 17.4 Two last points closed by the lead (2026-12-24)

- **"Fill in numbers" without depths** (the known limit of 17.3): when the lines fit the string from the top down and from the bottom up (equal tools, or the same kinds up and down), nothing in the table says
  which end the first line is. It is asked now, with the rows and numbers named; a choice under *First line* answers it. This replaces "same order = certain" of 1.2 for such tables. Left: a table whose equal tools are
  shuffled still asks only which end is first.
- **Circulation, strings of a stung-in completion from the well model** (NUM2-1): the fracture, surge and swab checks do not show a pass on numbers that are known to read too good; they say "Not assessed". A ✗ stays one.
