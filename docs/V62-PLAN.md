# Release 6.2 plan (final, reviewed): "Well Kill from the schematic, casing programmes, and totals that add up"

**Lead note (2026-12-24):** the integration branch is `v62/build` (worktree `v62b`), not `v62/int`: `v62/int` ships 6.1.1. Read `v62/build` wherever this plan says `v62/int`. B0 = 41b5e4227bd24769aed558210cd08f2e1ea5e5f4.

Base: **commit B0 on `v62/int`, made by step 0 of Wave 0** (section 5). It is release 6.1 (2ac1cd0) + the site icon (ce6f769) + the maker's mark on the schematic sheets (41b5e42, "6.1.1", committed while this plan was closed): B0 = 41b5e42 unless something was added after it. Both platforms. No DB migration, no server code, no accounts code, no native plugin, no sidebar row, no new page, no redesign.
This file is complete for the builders. The `s62-*.md` files beside it are background; where they differ, this plan wins. Line numbers are of 2ac1cd0 and approximate (the HTML and the host patches have moved since): find code by function name.
"6.1" as a reference for numbers means the engines of 2ac1cd0; the well kill, test sheet and table reader sources are unchanged from there to 41b5e42 (checked). Where this plan says "6.1", an installed 6.1.1 behaves the same.
"Hand" = recalculated for this plan without app code. "Run" = seen by a scout on the app's own engines. "(read)" = read in code only: the lane first writes a failing test that shows it; if it cannot, it drops the item and says so.
Source files are in `prism-build/`, tests in `prism-build/tests/`, unless said.

## 1. What 6.2 is, in plain words

1. **Wrong numbers without a word are stopped.** Four faults in the live Dynamic Kill card (a lost path gives a kill rate that is far too low; typed values ignored; pumping down the pipe that is blowing out; lists misread). Cumulative volumes on the Test Data Sheet that lose
   the hours of rows without a meter reading. A pipe tally in metres under a feet heading. A gas rate on Oil & Gas Rate that ignores the site pressure.
2. **Well Kill takes a tapered tubing**, a tailpipe and several casing sizes from the schematic on a button, with the survey, for the bullhead. Dynamic Kill refuses the default sizes while such a well is in use; the kill rate over the drawn path comes later (section 13).
3. **Pasted lists:** a casing programme as a table; feet and inches in one cell; joints under a blank name.
4. **Pipe Sizing** takes the line temperature and Z.

**Core** (6.2 is not released without them): 6.1 to 6.5, 7.1, 7.2, 8.1, 9.1, 10.0 to 10.2. Everything else has a place in a cut order.

## 2. Rules for every lane

- **R1 Missing key = 6.1.** A stored well, page, project or engine input without the new key gives the 6.1 result bit for bit and the same report rows. The only exceptions stand in section 11.1, each with a release-note line.
- **R2 Fail closed** (docs/WELL-SCHEMATIC-PLAN.md 17.9). Typed or pasted input is stored as written, asked about, or refused with nothing stored. A value taken from another page is a copy on a press: the source is named, an unknown value stays blank, nothing is filled from a guess.
- **R3 New methods** are `provisional` or `assumption` in WTS_methods (`verified:false`, `isDefault:false`); no default changes.
- **R4 Look.** New controls stand in existing cards and dialogs, with existing classes. Menu, toolbar and page order stay as they are.
- **R5 Names.** No other company, product or domain in code, tests, commits, examples, help. References as author + year, "title to confirm".
- **R6 Frozen files are never edited:** `_v*-frozen/*`, `_wts-*`, `_wp-v42/*`, `_v5*-shapes.js`, `_welldyn-shapes.js`, `_dfit-shapes.js`, `_buildup-shapes.js`, `_schem-inner-base.json`, `_schem-samples-60a.json`, goldens. `_schem-shapes.js` stays `schem-9`: 6.2 changes no schematic shape.
- **R7 A lane commits** its own sources and tests only. Never `combined-*.js`, `ios-app/www`, `help/`, `48-calc-help-*.js`, `smoke-test.js`, release notes, PROJECT-NOTES, CLAUDE.md, `help-content.test.js`. Never `well-testing-app.html`,
  **except L5**, whose code is host code: it edits the host functions named in section 10, directly, and never one byte between injection markers. Tests run from sources (the harness takes the host part from the HTML of the worktree).
- **R8 One commit per numbered item**, sources and tests together, in the order of the section, so that one item can be taken out with `git revert`.
- **R9 Machine:** 4 cores, 15 GB. At most three lanes at a time; none beside help-shots or a full suite. In a lane: one node process at a time, only the test files named for it (`--file <name>.test.js`), no browser. Generator runs in a lane: at most 1,000 cases per form (4,000 for the programme), `--workers 1`.
- **R10 One file, one lane** (section 4). A lane that needs a change elsewhere writes it in its hand-over and does not make it.
- **R11 Must-run tests** of each section are run before hand-over. A red one is a fault of the lane, unless section 11.2 names the pin.
- **R12 Older app.** An item that stores something new has a test that opens the stored state with the frozen 6.1 file and shows what is said there. A wrong number without a word in 6.1 is not allowed, or it is a named limit in the release note.
- **R13 Hand-over** (final message, not a file): what works, what was cut, pins changed, one help paragraph per visible item (≤ 400 characters), one release-notes line, every new control with id and label, needs for integration.
- **R14 Freeze.** An item that is not green at the freeze is taken out in the cut order of its lane. Nothing half done is shipped behind a hint.

## 3. Shared shapes (fixed here: nobody waits)

### 3.1 Path of a well for the kill: `path` in `WTS_wellkill_compute(input)` (L1)

    path: { sections: [{from, to, id_in, od_in|null, name, kind:'tubing'|'tailpipe'|'casing'}],      // abutting, 0 to PBTD, MD in ft, one bore each
            annulus:  [{from, to, d2_in|null, d1_in}],                                             // around the tubing, 0 to the tubing end
            packer: {md, tvd}, perfs: {top, bot}, pbtd,
            tvd: {basis:'survey'|'vertical', pts:[[md,tvd]…]|null}, topTvd }

`tvd.pts`: the points of `T.survey` **and** the TVD of packer, tailpipe end, top and bottom of the perforations and PBTD, each read from `T.tvdAt`, never from the straight line between two stored points.

Built by one pure function in the new file `48-calc-wk-path.js`, so that the page file stays readable and the ask / refuse table is tested without a page:

    WTS_wk_path.fromTake(T, M, {flow, packer:<md>|null, confirmed:[key…], fmt}) → {ok:true, path, rec, said:[text]}
                                                                                | {ok:false, code:'ASK', asks:[{key, text, choices?}]}      every open question at once
                                                                                | {ok:false, code, text}                                  refused
    WTS_wk_path.ports(M, F, fmt) → [{md, name, kind, sid, state:'open'|'live'|null}]                                                  F = WTS_schem.flowRuns(M, …)

`T` = the answer of `WTS_schem_take.path`, `M` = the schematic model; both read, never changed. `M` is needed because `T` holds only what **shuts** the bore, not what is open in the wall of the pipe, and cannot tell "no survey" from "a survey that could not be used". `rec` = the record of 3.2.

### 3.2 Records of the Well Kill page (L1). One hidden control each, inside `<div class="rp-skip">`, JSON, read strictly (a record that does not parse, has another `v`, or a number out of range = "take it again")

    wk_path   {v:1, name, flow, packer, confirmed:[key…], key, path:<3.1>, said:[text]}   ≤ 6 kB; larger = refused ("too many sections")
    wk_dk_src {v:1, key, label, md, tvd, pres, kind, inj, hash}                          the take from Well Performance; no geometry in it
    wk_dk_lfmt  '62'                                                                    the lists were written by the reader of 6.2 (6.4); absent = text of 6.1

`key` of `wk_path` = `WTS_runSnap.sha256` (first 16) over sections to PBTD, annulus, packers, open perforations, PBTD, closed items, **ports with their state**, survey. **The hash of `WTS_schem_take` is not used and not changed:** it does not see the liner below the tubing, the perforations or the PBTD (run), and saved circulation cards hold it.

### 3.3 Casing programme (L3, new `49-calc-schem-prog.js`, `window.WTS_schem_prog`). Pure, stores nothing

    is(text, env)   → true when the text is a table of strings (headings of a shoe, hole, cement top or casing size, or sizes with setting depths under string names)
    read(text, env) → { ok, rows:[{line, kind, name, od_in, wt_ppf, grade, hole_in, top_ft, topStated, shoe_ft, toc_ft, tocSurface:bool}], cols, reading, doubts:[{key,text,say}], issues:[{row,code,text}], lines:[typed line per string, widest first] }

`env` carries the drawing (`W`, for its well reference and the strings already there), the unit of the page and `fmt`. `tocSurface` = the word "surface" was written: `toc_ft` stays null and the line says "cement to surface" (8.1).
`doubts`, `issues`, `reading` have the shape of `readTable`, so the dialogs show them with the code they have. `lines` go through `WTS_schem_cmd.plan()` in one step.

### 3.4 Rule R-CUM-2 (L4). A metered rate stands for the time it was measured over, and no hour is counted twice

For each channel, over the rated rows of a period in order of time, with `last` = the time of the last row counted in that channel (at first t0 of the period):

    implied row  (its opening reading is an earlier row's, and its interval was worked out from the two times):  start = max(time of that earlier row, t0, last)
    every other row  (typed rate, orifice, typed interval, own opening reading):                                 start = time of the row before it in the period  (= R-CUM)
    cum = Σ q_i · (t_i − start_i) / 24

- `time of that earlier row` is **stored on the row by compute()**; it is never worked back from the minutes, or the sums stop being equal bit for bit.
- Water from BS&W takes the class and the start of the oil row it comes from.
- The rates do not change: `lastOil` / `lastWat` are not reset when a row of another kind stands between.
- **Lead decision:** the text of R-CUM stands in the hash-pinned `_v5-l1-shapes.js`; that file stays untouched, its cases keep their values under R-CUM-2, and the refined rule is written in `_v62-shapes.js` and in the engine header.

### 3.5 Atmosphere as an engine input (L5 writes, L4 calls)

`WTS_pipeErosion_compute` (10.0, the first commit of L5) and the `WTS_separator` functions (10.3) take an optional `patm` (psia); absent = the constant of today, bit for bit. Host helper `_siteAtm(def)` = `WTS_baseConditions.patm.resolve(def).psia`. L4 may pass `patm` before L5 is merged: an engine that does not know it ignores it. 9.2 has no effect without 10.0: the two stay or go together, and int-v62 checks the effect.

## 4. Lanes, files, order (each source file in one lane only)

| Lane | Branch | Starts after | Files it may change |
|---|---|---|---|
| W0 | `v62/int` | – | step 0 (check of the base; generated files only if the check asks for a rebuild). Then `49-calc-schem-cmd.js` (kit exports only; then passes to L2); `tests/_schem-gen-tables.js`, `_schem-gen-tables-run.js` (then L2); `v5-names.test.js`, `schem-shapes.test.js` (XS4); new `tests/_v62-frozen/*`, `_v62-shapes.js`, `v62-shapes.test.js` |
| L1 well kill | `v62/L1` | W0 | `48-calc-wellkill.js`, new `48-calc-wk-path.js` |
| L2 tally readers | `v62/L2` | W0 | `49-calc-schem-cmd.js`, `tests/_schem-gen-tables.js`, `_schem-gen-tables-run.js`, `_schem-gen-lines.js`, `_schem-gen-lines-run.js` |
| L3 casing programme | `v62/L3` | W0 | new `49-calc-schem-prog.js`; `49-calc-schem-ui-tally.js`, `49-calc-schem-ui-well.js` |
| L4 test sheet | `v62/L4` | W0 (fourth in the queue) | `49-calc-testlog-engine.js`, `49-calc-testlog.js` |
| L5 host pages | `v62/L5` | W0 (fifth in the queue) | host functions of section 10 in `well-testing-app.html`; `40-calc-separator.js`; one list in `v5-shell-host-patch.js` (10.1, 10.3) |
| INT | `v62/int` | all | everything of R7, `tests/int-v62.test.js` |

No lane needs another lane's code; the queue only keeps the machine at three lanes: L1, L2, L3 go first (they hold the owner's picks), L4 and L5 start as slots become free. **Every lane branches from the last Wave 0 commit, and nobody commits to `v62/int` between Wave 0 and the merges** (a hotfix goes through the lead, who tells every lane).
Read-only for all: `49-calc-schem-take.js`, `48-calc-wk-dynamic.js`, `49-calc-hydraulics.js`, `49-calc-circ.js`, `49-calc-schem-model.js`, `49-calc-schem-checks.js`, both drawing files, `49-calc-schem-sheet.js`, `-shop.js`, `-compare.js`, `49-calc-schem.js`, `26-liquidline.js`, `27-pipelife.js`, `49-calc-api.js`, `22-units.js`, `49-calc-import.js`, `49-calc-uncert.js`, `07-data-enhancements.js`, `66` to `69` (accounts), simulator and `calcWTS`.
**Why L2 and L3 can run side by side:** L3 decides that a text is a programme before `readTable` is called, so it needs nothing from L2 but the kit exports of Wave 0. L2 adds only doubts and issues, which the dialogs show already.

## 5. Wave 0 (serial, small: every lane waits for it)

0. **A clean base.** The maker's mark was committed as 41b5e42 ("6.1.1"). Check that nothing is open: `git status` empty, `rebuild-check` clean, www in step, `schem-maker` and `schem-inner-int` green. Anything still open is finished by whoever started it, or dropped by the lead.
   That commit is **B0**: write its hash into this file and into `_v62-shapes.js`. The 6.1 literals of sections 9 to 11, the frozen files and the "injected blocks are equal" check of L5 are taken from B0, not from 2ac1cd0. Go on only when `git diff 2ac1cd0 B0` is empty for `48-calc-wellkill.js`, both test sheet files and `49-calc-schem-cmd.js`.
1. **Frozen 6.1 copies.** New directory `tests/_v62-frozen/` with `49-calc-testlog.js` and `49-calc-testlog-engine.js` of B0, byte for byte, SHA-256 and directory list pinned in `v62-shapes.test.js`. Nothing is added to `_v61-frozen` (XS6 pins its list).
   `48-calc-wellkill.js` of 6.1 is byte-equal to `_v61-frozen/48-calc-wellkill.js`: that copy is the 6.1 base for L1 (the test says so with the hash). The readers store ordinary strings, no new key, so they need no copy.
2. **Fixture `_v62-shapes.js`** (`VERSION 'v62-1'`, plain data, frozen, SHA-256 pinned): the shapes of section 3 and the hand numbers of sections 6, 9 and 10. Lanes read known answers from it and never retype them.
3. **Kit exports** in `49-calc-schem-cmd.js`, additive, no change of behaviour: every shared helper that `readTops` calls and that `C.kit` does not hold yet (`_splitLines`, `_cells`, `_decimalMark`, `_mark`, `_asLen`, `_clip`, `_isTitle`), plus `_unitOf`, the number reader, the size reader, the bore-size snap used by the size cells of `readTable`, and `surfDepth(W)` (pure: how deep ground level or seabed lies below the depth reference; `_surfDepth` of today).
   Test: the outputs of the three readers on seeds 1 to 1,500 are byte-equal before and after (run once), and the names exist.
4. **Table generator, new forms.** All opt-in through `over`, each with a random stream of its own (`rng(seed + ':name')`); **CL13's hash of the texts does not move.**
   - `wrongHead:'ft'` (tally, joints): metre values under a feet heading; truth = the metre lengths; must be `warned` with both units named. `pups:true` on right feet tables counts needless questions.
   - `ftin:'marks'|'dash'|'cols'|'bad'` (feet tables: length, top, bottom, running total, tops, joints); printed to 1/8 in, the printed value is the truth, tolerance 0.001 ft; `bad` must be refused.
   - `blankName` (must be `warned`), `blankTool` (the name of one tool emptied: must be refused).
   - programme: `heads` (Setting depth, Casing size), `noTop`, `lostTop` (liner without top: refused), `swap` (hole and OD swapped: asked), `drawn` (one string is in the well already), `ref` (a well with RKB above ground, or RKB + water depth: cement "surface" and 0). A generated cement top that is a negative depth carries `mustRefuse` in the truth; the texts stay.
   - Judge: `mustRefuse` = refused is right, anything stored is silent. **Both drivers press a second time for a programme** (`ptgo` and `stgo`, sources and page form) and count the first press as a question, as they do for a tally: today the `stgo` branch presses once, so an asked programme would be judged wrong. L3 may not edit this file.
5. **Names check:** `v5-names.test.js` lists every new source and test file of this plan at once (a missing file is skipped); `schem-shapes.test.js` XS4 allows the new global `WTS_schem_prog`.

**Wave 0 record (2026-12-24, built).** `_v62-shapes.js` is `v62-1`; every hand number of sections 6, 9 and 10 was worked out again without app code and holds, the numbers of the example wells, the separator and Z on the engines too (`v62-shapes`). Not repeated: the gpm and psi of the 6.1 Dynamic Kill faults (`WK.dk61`, src `scout`): L1 checks them first.
- `C.kit` got more than the list: `delim`, `q`, `norm`, `unitName`, `nameNums`, `listed`, `near`, `nearMm`. A size cell is `nameNums` + `parseSize`, or a bare number put on a listed size with `near` / `nearMm` / `snap64`; a typed size is `size`.
- Generator: `--over '{"ftin":"marks"}'` gives a form to every case; the forms stand in the head of `_schem-gen-tables.js`. Besides `truth.mustRefuse` there is `truth.mustAsk` (metre lengths under feet, `30-6`, Feet | Inches, blank names, hole and OD swapped, drawn already, cement top 0): stored without a question = silent, refused = never wrong. A programme is also compared in grade and kind of string. `ftin:'bad'` draws one of six faults (`f.bad`). `--page` now covers *Describe it*.
- `v5-names` is red on B0 for one line of the maker's mark (`49-calc-schem-shop.js` 845, the SVG name written as an address); d626001 on `v62/int` has mended it. It comes in with that merge, not here.

## 6. L1: Well Kill

Items 6.1 to 6.4 repair the live card and need nothing else. They are committed first and ship even if 6.5 to 6.7 slip. No change in `48-calc-wk-dynamic.js`.

**6.1 A path taken from Well Performance is never replaced by the default tubing without a word** (run). `render()` drops the path, the depths and pressure stay in saved fields: the minimum kill rate falls from 601 to 231 gpm (tubing path) and from 3,111 to 231 gpm (annulus path).
- The take writes `wk_dk_src`. With a record and no path in memory: **no kill rate**, and "The path was taken from Well Performance and is not kept: take it again, or use the manual conduit." No silent second take, because the worst-case run may be gone.
- *Use the manual conduit* clears the record and says what is used from then on: "Manual conduit: pipe 2.441 in. The depths and the pressure stay as they were taken."
- `WTS_state.wkdyn` keeps `pulled:null` and a manual `input.path`, with `result.ok:false`. An older save has no record and cannot be recognised: release note.

**6.2 Values typed after the take count, or the card says no** (run: TVD 8,000 → 4,000 leaves 600.94 gpm, while the injection path uses the typed TVD). Path kind, MD and TVD that differ from the take (canonical, 0.02 ft; a unit switch or a reload is no change) = refused with the two ways out. **The take empties `d2`, `d1` and the injection ID**: a taken path has several sizes, so any value typed there afterwards is the refusal and nothing has to be compared.
Injection path (run: today "Separate line", "Down the annulus" and ID 1.5 all leave the pump pressure at 9,941 psi): the take sets the select to the injection of the hand-off and stores it in `wk_dk_src.inj`. Changed to "Separate line" = used: no pump rows. Changed to any other path = refused: the other paths have no size but those of the two selects. The fields stay editable. The reservoir pressure and the exit pressure are inputs and are used as typed.

**6.3 No injection down the pipe that is blowing out** (run: 10,735 psi pump pressure shown). A taken tubing or open-hole path uses the injection `none` of the hand-off. Manual "Pipe" with injection "Down the tubing": the kill rate stays, the pump rows go, one line: "The pipe is the blowout path: enter a separate line for the pump pressure." The select is not changed.

**6.4 Lists read as typed, or refused** (run: `1,200 5000` → 1.2 gpm; `600 psi 3500` and `800` dropped; `9,9.5,10 abc` → one density 9.9; `9,10` → 9.10). One reader and **one writer** for the curve and both lists; the writer serves the unit switch. Whole tokens only, parted by spaces, tabs, `;` or a comma followed by a space.

| Between digits | Decimal comma off | Decimal comma on |
|---|---|---|
| point | decimal mark | decimal mark, but with exactly three digits behind it (`1.200`): refused, "write 1200 or 1,2" |
| comma | **always refused**, quoted: `9,10` "write 9.10, or 9 10"; `1,200` "write 1200 or 1.2"; `200,50 4000` | decimal mark (the setting says so) |
| both, or two of one kind (`9,9.5,10`) | refused | refused |

- Refused too: a token that is not a number; a curve line that is not two numbers. A refused list gives no pump check and no grid, the kill rate stays, and a unit switch does not rewrite it. The results name the densities and rates that were used.
- The writer uses the decimal mark of the app and stamps `wk_dk_lfmt` = '62'. The 6.1 writer always wrote a point (`200 5000` → `757.082 34473.8` in Metric, run). **Text without the stamp** is therefore read with "point = decimal mark" in both settings, as 6.1 read it; its commas follow the table. The stamp is set when the user edits a list or the new writer runs. A change of the decimal comma setting rewrites stamped lists.

**6.5 Bullhead with a path** (3.1). Engine: `path` absent = the 6.1 code, no new key in the output. With a path:
- `tub`, `cas`, `pmd`, `ptvd`, `tpmd` are not read. `tvd` blank = `path.topTvd`; `tmd`, `bmd`, `pbtd` come from the fields and must fit the path (page rule below).
- Volumes: one row per bore, also cut at packer, tailpipe end, top and bottom of the perforations. **Friction: touching sections of equal bore are made one first**, else a one-size path is not equal to the plain input to the last bit. Capacity = `WTS_tubulars.capacity` (π/4 · 12/9702), not the 1029.4 of the take.
- A rheology fluid: one `WTS_hydraulics.pipe` call per merged section, summed; provisional as today.
- Annulus above the packer as a **volume per section**, not one capacity; the dead volume beside the tailpipe over the real casing pieces; the fit check per section. `tubing` and `casing` are null in the output, `_paintKill` must not read `.label`.
- The schedule walks the sections for front MD and friction, and takes the front TVD from the path (6.6).

**Button "Take from the schematic"** in the button row of Completion & Pumping. It asks everything that is open **in one step** (list of statements, one button "Yes, take it so"; the packer and the string are chosen first when there are several). It writes `wk_tmd`, `wk_bmd`, `wk_pbtd`, `wk_tpmd` (only when the tubing ends below the packer) and the record, and **empties `wk_pmd`, `wk_ptvd` and `wk_tvd`** with the value as placeholder and as a result row "… (from the schematic)".
Never taken: pressures, densities, fluids, pump, **shoe** (the take gives the deepest casing end, which lies below the perforations on all seven examples that have both; the engine would refuse every take). The shoe fields stay as typed, and it is said.
**What was not taken is listed with the values in use** (the page opens with working examples): "Not from the schematic: reservoir pressure 5,400 psi, overbalance 200 psi, fracture gradient 15 ppg, well fluid 1.9 ppg, annulus fluid 8.6 ppg, pump 0.1 bbl per stroke: check them." While the path is active and reservoir pressure, fracture gradient or well fluid still has the value the page opens with, the results and the report carry a ⚠ line that names it: "Reservoir pressure 5,400 psi is the example value of this page." Each line goes when its value changes, or when the user presses "This is the value of this well" (its key goes into `confirmed`).

| Drawn | Answer |
|---|---|
| no set packer (`set:false` counts as none) | refused: "No set packer on the tubing: this page bullheads below a packer." |
| two or more set packers | asked which one |
| open interval above the chosen packer or above the tubing end | refused, depths named: fluid leaves there, not modelled |
| closed plug, check valve or valve in the flow | refused, named (an item in an inner string counts only when the flow is that string) |
| **open port in the wall of a pipe in the flow path** (sleeve, interval control valve, circulating, reversing or bypass valve, frac or toe sleeve with state "open"; perforated or ported pipe, screen, slotted pipe always), above the chosen packer | refused, named with its depth: "Sliding sleeve at 7,440 ft is open: the fluid leaves the tubing there." |
| the same below the packer | said: "Fluid also leaves at … ft; the volume is taken to the tubing end." |
| the tubing ends in a bull plug | refused, named: the end is closed |
| gas-lift mandrel with a live valve, or a conventional one | asked: "The gas-lift valves at 2,200 to 7,800 ft (6) are taken as holding: their check valves stop fluid from the tubing." Assumption in the record and the report |
| a sleeve, valve or mandrel whose state is not entered (three of the example wells) | asked: "The drawing does not say whether Sliding sleeve at 7,440 ft is open or closed. It is taken as closed." Nothing is entered on the schematic |
| ports when the flow goes through an inner string | those of the inner string **and** those of the tubing around it: fluid that leaves the inner string below reaches the space between them |
| several open intervals below | top of the first to bottom of the last, said |
| no open perforations | refused |
| no PBTD | the field is emptied and asked for; no calculation until it is typed |
| no casing with a bore between tubing end and PBTD, or open hole | refused with the depths |
| no casing around the tubing, or no casing ID there | volumes yes; annulus and fit rows "not known" |
| no survey entered (`M.survey` empty) | asked: "Is the well vertical to 9,850 ft?"; the basis stands in the record and the report |
| a survey is entered but cannot be used (`M.survey` set, `T.survey` null) | refused, "enter it again on the schematic". **Never the vertical question** |
| the survey ends above the top perforation | asked, both depths and the TVD that comes out: "The survey ends at 8,000 ft; the top perforation at 9,850 ft is reached by carrying its last direction on (TVD 9,120 ft)." |
| a string inside the tubing | asked: through it, or the tubing alone. **Down both is refused with its volume.** The choice stands in the results and the report |
| refusals of `WTS_schem_take` | passed on with their text |

- `wk_tub` / `wk_cas` stay as they are; under each: "not used: the sections from the schematic are used", also in the report.
- **Fail closed:** a typed packer, tailpipe, perforation, PBTD or top-perforation TVD that differs from the record by more than 0.02 ft (canonical): "The sections from the schematic no longer fit the inputs: take them again, or clear them", two buttons. *Clear* puts packer depths and TVD back as values and names the one size used from then on. The drawing has changed (`key`): said, the numbers stay those of the take.
- `_errors()` gets a line for `path`, which has no control to frame. Method row `wk.path.schematic`, assumption, usedBy wellkill. The batch-run schema is unchanged (a case with `path` stays refused).
- **Older app (tested, go / no-go):** take on 6.2, reload with the frozen file: the bullhead refuses ("Packer MD must be above 0"), field and Metric; Dynamic Kill refuses too ("MD and TVD must be above 0"), because `wk_tvd` is empty. Back in 6.2 the record is still there.
  Named limit: Dynamic Kill of 6.0 / 6.1 with its own density **and** its own TVD typed still uses the size in `wk_tub`.

**6.6 Front TVD of the pumping schedule** (hand: `tvdAt()` is a straight line from surface to packer and from packer to top perforation; the front is really deeper, so the limit reads too high, the unsafe side). With a path that has a survey: the survey. Without a path: numbers unchanged; `_paintKill` adds a line with the size of the error. For each leg with ΔM of measured and ΔT of true vertical depth the front can be at most ΔT · (1 − ΔT/ΔM) deeper than the line says; the error is at most 0.052 · (kill − well fluid) times that. The larger leg counts:
- shown when ΔT < 0.98 ΔM on **either** leg: "The depth of the front is a straight line from surface to packer and from there to the perforations. In a well that is vertical first and builds later, the maximum surface pressure in the rows between can read up to 486 psi too high."
- ΔT more than ΔM on a leg: "The true vertical depth grows more than the measured depth between packer and perforations: check these depths." The page defaults (380 ft over 350 ft) show this line: the numbers and the defaults stay.
- Known (hand): packer 7,000 / 7,000, perforations 12,000 / 8,500, 10.8 over 1.9 ppg: 1,050 ft → **486 psi** (the review saw 436 psi at the 40 % row on the engine). Both lines may ship before 6.5.

**6.7 Dynamic Kill while a path of the schematic is active: refused, never the select sizes.** The kill rate over the drawn path is **not** in 6.2 (section 13 has the reasons and the design). 6.5 is committed together with this rule:
- The card calculates with a path taken from Well Performance, or with everything typed in the card itself: diameters, MD and TVD, and the injection ID when the injection is "Down the tubing". Missing ones are refused by name: "Enter the diameters and the depth here: the tubing has several sizes." MD is not filled from TVD.
- "Down the annulus" has no size fields of its own and always reads the two selects: refused, "The packer at 9,800 ft closes the annulus."
- `_dkInput` never reads `wk_tub` or `wk_cas` while `wk_path` holds a record, **also when the record does not parse or no longer fits**. Test: every pair of blowout path and injection with the selects set to sizes that would change the answer.

**Known answers.** Well "tapered": 4,900 ft of 2.992 + 4,900 ft of 2.441, 350 ft of 6.184 in, 10 % over-displacement, kill fluid 10.8 ppg, 2 cp, roughness 0.0018 in.

| Case | Result | Source |
|---|---|---|
| tapered tubing | 42.612 + 28.362 = **70.974 bbl**; as one 2.441 in size 56.725 | hand |
| friction 0 to 9,800 ft at 2 / 4 bbl/min | **210.8 / 777.5 psi**; as one 2.441 in size 308.9 / 1,144.0 | hand |
| 3.5 / 2.992 in to 7,600 ft, 1.9 / 1.610 in from 330 to 7,000 ft | through **24.883**, both ways **59.496** (named in the refusal), alone **66.092** bbl | hand |
| two casing sizes below the packer, 200 ft of 8.681 + 150 ft of 6.184 | **20.214 bbl** | hand |
| schedule: pres 4,000 psi, tvd 7,575, fg 15, wf 1.9, kwo 10.8, tubing 2.441, casing 6.184, packer 9,800 / 7,400, perforations 10,150; vertical to 5,000 ft, then 60° | 40 % row: front 4,818.5 ft MD; straight line 3,638.5 ft → 3,476.2 psi; **survey 4,818.5 ft → 2,930.1 psi**. 20 % 4,318.1 → 4,045.1; 70 % 2,213.3 → 2,051.8 | hand |
| the nine example wells, tubing volume once every question is confirmed: a1 66.092, b2 48.615, c3 173.750, g7 77.223, i9 79.310 bbl; casing to the top perforation a1 87.191, b2 76.641. Asked before that: a1, b2, c3 (sleeve state), g7 (6 live valves), i9 (which string), and "vertical?" on every well without a survey. d4 refused (bull plug), e5 `BESIDE`, f6 no packer, h8 no open perforations | table test, each question and refusal text pinned | run |
| a1 with its sleeve set open; g7 with the operating valve; i9 through the inner string with an open sleeve in the tubing | refused at 7,440 ft; asked; refused | rule |
| a taken path on a page that was just opened | the list of values not taken and three ⚠ lines | rule |

**Tests.** New `wk-dynamic62` (WD1 to WD4 = 6.1 to 6.4; WD2 with the injection select and ID after both takes; WD4 with 2,000 random separators: a number that is used is always a whole token of the text; `9,10`, `8,9`, `200,50 4000` in both settings; 1,000 random lists imperial → Metric → imperial, comma off and on, never refused and equal to 6 figures; the same lists as the 6.1 writer left them, without the stamp); `wellkill-path` (no path = the frozen file over the WKV1 cases, JSON equal; one-size path with and without tailpipe = the plain input **to the last bit** for volume, friction and schedule;
the tables above; packer and perforation TVD equal to `T.tvdAt`; rheology = the sum of direct `WTS_hydraulics.pipe` calls, bit for bit); `wk-path-page` (take, asks, typed 0.03 ft off refused and 0.01 not, unit switch and reload no change, liner below the tubing changed = said, shoe untouched, report rows, storage of the schematic unchanged, older app). Own: `calc-wellkill`, `wk-v53`.
Must-run: `calc-v3-followups` (friction and tailpipe, engine and page), `v53-shapes`, `calc-review-pvt-wellkill`, `wk-dynamic`, `calcapi-engine`, `schem-take`, `circ-take61`, `report-snapshots`, `units-f47`, `v53-scope`, `int-v61`.
**Cut order:** the survey part of 6.6 (its lines stay, and with a path they are shown too). 6.1 to 6.5 with the rule of 6.7 are the core; if 6.5 fails its older-app test it is dropped and 6.1 to 6.4 ship.

## 7. L2: tally readers

All in `readTable`, `readTops`, `readJoints` of `49-calc-schem-cmd.js`. Gate per form: 1,000 cases on unused seeds, 0 silent, 0 "noted" where a question is demanded. Without options, 12,000 lines and 1,500 tables: nothing goes from right to refused. A form that is still silent after one repair round is switched back to refused (one constant per form).
One constant `JT_MIN_FT = 15.9` for "no full joint is that short", used in 7.1 and 7.3 (general knowledge; owner to confirm against the size standard).

**7.1 Metre tally under a feet heading** (run: 9.45 m joints are stored as 9.45 ft joints; 179 of 231 generated cases without a question). Collect the pipe rows (tubing, casing, liner; no pup joints, no drill collars) that are single joints: count 1, or length ÷ count. Two or more with a median below `JT_MIN_FT` → doubt `metreFt`, in `_tableSane` and in the joint list:
"The joints are about 9.48 ft long under "Length (ft)", and no full joint is that short. Are the lengths in metres? As metres a joint is 31.1 ft." The press says "the lengths are in feet, as the heading says" and keeps feet. For metres the user picks m in the unit list of that column; the joint list has no such list, so there the text says "write m in the heading, or behind the numbers". **Never a conversion of its own.**
Known: 9.45 / 9.51 / 9.48 asked, with m 31.00 / 31.20 / 31.10 ft. `Joints 240, Length (ft) 2270` asked, as metres 7,447.5 ft. 31.2 / 30.9: no question. Pup joints 10.1 / 9.9: no question.
Named limit: one long run without a joint count gives no sign and is read in feet; the preview shows the total.

**7.2 Feet and inches in one cell** (tables only). One new function `_ftInVal(cell, heading) → {v, sure} | {bad}` for length, top, bottom, running total, tops and joints; it runs before a dash is taken for a range and before the decimal mark is looked for. Never under OD, ID or weight. `C.kit.feetIn` keeps its name, meaning and return value: the survey reader stays as it is (refused).

| Certain | Asked | Refused |
|---|---|---|
| both marks, whole feet, inches 0 to below 12: `30' 6"`, `30 ft 6 in`, `30'-6 1/2"`; the column may also hold `31'` and `31.0` | one mark (`30' 6`); `30-6` under a heading that says ft-in; `Feet` and `Inches` as two columns with whole feet and every inch below 12 | inches of 12 or more; decimals in the feet with inches; minus; `30-6` under another heading; `30.6` under ft-in (both 30.6 and 30.5 ft named); any heading in metres; text whose cells are not parted |

Typed lines stay refused, now with the finished line: `packer at 8000' 6"` → "Write: packer at 8000.5 ft", offered only when it reads.
Known: `30' 6"` 30.5; `30'-6 1/2"` 30.541667; `30' 12"` refused; `10-6` under ft-in asked, 10.5; `Feet 10, Inches 6` asked, 10.5; `10' 6"` under `Length (m)` refused.

**7.3 Joints under a blank name.** Always asked, never silent. A line without a name is a joint of the pipe row above when size, weight, grade and connection are blank or equal, count is blank or 1, the length is `JT_MIN_FT` to 55 ft, there is no serial, part number or remark, and no empty line or total stands between. Read in pasted order, before the rows are turned.
Doubt `blankName`: "18 lines without an item (lines 3 to 20, 30.8 to 31.4 ft) are read as joints of "Tubing"."; say "lines without an item are joints of the pipe above". Refused: on the first line, under a tool, another size, another length, a list whose name stands on the lowest line. `Joint 1, 2, 3` stays refused.
Known: Tubing 31.2 / blank 30.9 / blank 31.1 / Packer 6.5 → asked, 3 joints 93.2 ft, then the packer. A blank line under the packer → refused.

**Tests:** new `schem-input62.test.js`; own `schem-closed` (CL12, pin of 11.2), `schem-closed2`, `schem-cmd`, `schem-input61`, `schem-inner-cmd`, `schem-inner-words`, `schem-l5-phrases`, `schem-l5-text`, `schem-l5-review`.
Must-run: `schem-release`, `schem-release2`, `schem-release3`, `schem-release4`, `schem-replay`, `schem-int-w1`, `schem-p3-tally`.
**Cut order:** 7.3; in 7.2 the asked column first (then only both marks read). 7.1 and the certain column of 7.2 are the core.

## 8. L3: casing programme as a table

**8.1 Reader** (3.3). `readTable` is not touched and still refuses a programme: test IN9 stays as it is. The dialogs ask `WTS_schem_prog.is()` first.
**Every question and refusal is decided on the table, before a line is made.** The typed lines behind it do not protect it (run): they store a liner without a top from surface, a cement top below the shoe and 9-5/8 in casing in an 8-1/2 in hole, with a note or a later check only.

- **Certain:** OD and shoe with known units; kind from the words conductor, surface, intermediate, production, liner, tieback; weight, grade, hole, cement top under their headings; "surface" under Top, or no Top column at all, gives a casing the same top as a typed casing line without "from" (said in the preview).
- **"Surface" as cement top stays a word** (`tocSurface`): the line says "cemented to surface", and the reader of typed lines gives ground level or the seabed (`_surfToc`; RKB 80 ft + 300 ft of water = 380 ft, not 0). The check afterwards compares with max(`surfDepth(W)`, top of the string). The preview shows the depth: "cement to surface: the seabed, 380 ft".
- **Asked** (one doubt each, rows named): no unit given (the unit of the page, as in `readTable`); a row without a kind word ("read as production casing"); a hole not wider than its casing; a string not smaller than the one outside it; "Depth" that says neither shoe nor setting depth; a column that is left out; a cement top typed as `0`, or a depth above `surfDepth(W)`, in a well whose reference lies above ground or seabed ("0 is the rig floor; ground level is at 30 ft. Read it as cement to surface");
  a string of the same kind and size that is drawn already (the press leaves that line out: a drawn string is never changed from here).
- **Refused whole:** a liner without a top; no shoe depth; shoe at or above the top; cement top below the shoe or above the top of the string; a hole row without casing (the open hole line is offered); TVD only; two depths for one shoe that do not agree; two rows of one kind and size; a table with tools in it; a shoe deeper than 60,000 ft.
- **Stored** in one step (one Undo), widest string first, whole or not at all. After the plan the stored strings are compared with `rows` (OD, weight, grade, top, shoe, hole, cement top, tolerance 0.01 ft and 0.0005 in; tops as the typed line stores them); a difference refuses the paste.

**8.2 Where.** The paste dialog of the tally (`_paste`, `_build`) shows a programme as "One string per line" with the reading table and the same buttons; *Describe it* (`_describe`) uses the same reader when the whole text is such a table. No new button outside the dialogs. The generator's driver presses the buttons that exist (`ptgo`, `stgo`): keep their names.

**Known answers.** Conductor 20 in 94 K-55, hole 26, 300 ft, TOC 0 / Surface 13-3/8 in 68 K-55, 17-1/2, 2,500, 0 / Production 9-5/8 in 47 L-80, 12-1/4, 8,000, 2,000 → 3 strings with these numbers. With `Liner 7" 29 L-80, 8-1/2, 10,000, TOC 7,800` and no Top column → refused whole, "Liner: give its top". With Top 7,800 → 4 strings, liner 2,200 ft long.
Shoes 91.44 / 762 / 2,438.4 m → the same well. Cement top 3,000 over a shoe at 2,500 → refused. 9-5/8 in in an 8-1/2 in hole → asked.
The first table in a well with RKB 80 ft and 300 ft of water: "surface" → cement top 380 ft without a question about it; `0` → asked, then 380 ft. RKB 30 ft above ground: 30 ft. No well reference entered: 0, as in the first line.
**Generator:** 4,000 programmes with and without the options of Wave 0: 0 silent; every `mustRefuse` refused; at least 90 % of the plain ones stored right, in one or two presses.
**Tests:** new `schem-prog.test.js` (reader), `schem-prog-page.test.js` (both dialogs, Undo, Metric, decimal comma, a well with strings). Own: `schem-p3-tally`, `schem-p3-well`, `schem-p2-*`. Must-run: `schem-input61`, `schem-closed`, `schem-closed2`, `schem-release` to `schem-release4`, `schem-replay`, `schem-page`, `schem-int-w1`, `schem-int-w2`.
**Cut order:** *Describe it* as a second way in. 8.1 with the paste dialog is the core. If the reader is still silent after its repair round, the lane ships only `is()` with the right refusal words in the dialog.

## 9. L4: Test Data Sheet

**9.1 Cumulative volumes** (run: oil meter 1000 / – / 1050 / – / 1100 over 2 h shows 50 STB, the meter moved 100; water 0 / – / 50 in 1 h shows 25). Rule R-CUM-2 (3.4). Cases first in `_v62-shapes.js`, then the code. One helper for the sum in `periods()` and for its copy in the clean-up advisory ("load fluid recovered").
- The start time and the class stand on the computed row, for oil and water.
- `CUM_GAP` (info): hours inside a period that no rate covers. "Oil cumulative leaves out 1.50 h without a rate (rows 3, 5)." Also after the last reading of a period: what the meter moved from there to the next period's first reading is given to neither period, and is said. Nothing is filled in.
- `INTERVAL_SPANS` (info): the rate is an average that began in another period or runs over a shut-in, or part of its time was counted already by a row of another kind, or a typed interval differs from the time since the reading it starts from. The text says which. The number stays.
- Known: 50 → **100**; 25 → **50**; the same data with and without pressure rows equal to 1e-12; readings at 0 and 2 h, 100 bbl, period from 1 h → 50; a spot test (`m0`, `interval_min` 30) on a 1 h row unchanged; typed rates 1,200 / – / 1,200 unchanged plus `CUM_GAP`;
  **no hour twice:** meter 1000 at 0 h, typed 1,200 STB/d at 1 h, meter 1100 at 2 h → **100**, not 150; water meter 10 bbl at 1 h, then water from BS&W (240 bbl/d) over the oil interval 0 to 2 h → **20**, not 30; typed interval 60 min with a blank opening reading, meter 1000 at 0 h and 1100 at 2 h, a row between → **100**, not 200; the same without the row between → 200 as in 6.1, with `INTERVAL_SPANS` (the row says 60 min, the readings are 120 min apart); a falling meter gives no volume; L1-CUM-1 stays 200 STB.
- **Where every row has a rate, rates, periods and advisory are equal to the frozen 6.1 engine bit for bit** (new findings and row fields aside).
- Random test, 5,000 sheets of mixed rows: the hours counted in a channel never exceed the length of the period; over implied rows alone the gross volume never exceeds what the meter moved.

**9.2 Sand check** passes the atmosphere of the sheet (`_patm(setup)`) to `WTS_pipeErosion_compute` as `patm` (3.5), so that sheet and engine agree. Without a setting: 14.696, as today. Needs 10.0.

**Tests:** new `testlog-cum62`. Own: `testlog-engine` (its fixture values unchanged), `testlog-page`, `testlog-handoff`, `testlog-report`, `testlog-fill61`. Must-run: `uncert-engine`, `uncert-page`, `report-v5`, `int-v5`, `testcost-*`, `units-f47`, `v5-shapes`.
**Cut order:** 9.2. 9.1 is the core.

## 10. L5: host pages

Rule for each 14.7 in the code: **A** gauge to absolute at the site = takes the setting; **B** standard base = never; **C** constant of a correlation = never. `_siteAtm(def)` gets the constant that stands there today, so a job without the setting is bit for bit the same. Line numbers in the scout file are a guide; the lane lists every A it changed and every B and C it left.

**10.0 First commit: `patm` as an optional input of `WTS_pipeErosion_compute`** (3.5). Outside the cut order, because 9.2 depends on it. The Erosional Velocity page itself does not pass it yet. Test: absent = 6.1 bit for bit over 200 random inputs; 12.2 changes the velocity.

**10.1 Oil & Gas Rate follows the site pressure** ((read); by hand the gas rate is about 5.5 % high at 10 psig and 12.2 psia). `Patm:_siteAtm(14.696)` in its AGA-3 call; the same for the pressure in its solution-gas line. Three rules, for this page and for those of 10.3:
- A result row "Atmospheric pressure 12.200 psia (site setting)" only when the setting is used, so reports without it are equal. The vacuum limit follows the value.
- The open page recalculates on `wts:site-patm-changed` when it shows results.
- Its route joins the list of stale report pages in the shell (`oilgas` here): the same change in `v5-shell-host-patch.js` and in the HTML, character for character, else `v5-patches` turns red.

Test: with 12.2 psia set, one orifice row gives the same rate on this page and on the Test Data Sheet (same bore, ID, differential, static, temperature, gravity, base); without a setting both are as in 6.1.
Hand: at 10 psig the factor is √(22.2 / 24.696) = 0.9481 before the change of Z.

**10.2 Pipe Sizing, gas: line temperature and Z.** Two optional fields for gas, "Temperature (°F)" and "Z-factor", blank by default; the temperature is tagged in `renderPipeSz` with `WTS_units.tagInput`, as the `ev_` fields are (`22-units.js` is read-only). Both blank: every number as today and one row "Assumed: 80 °F, Z 0.900. Enter the line temperature." Temperature entered, Z blank: `WTS_gaspvt_z({sg, p, t})`, shown with its range warnings; if it fails, Z is asked for. Z entered: used as entered (0.2 to 2). Z entered alone: 80 °F, said.
ρ = P · SG · 28.97 / (Z · 10.7316 · (T + 460)); Q = Qsc · (14.7 / P) · (T + 460)/520 · Z. **The 14.7 in the numerator is the standard base and stays.**
Known (hand, 3 in, 3.068 in bore): 100 psig, 2.0 MMscf/d, SG 0.65: 16.46 m/s OK → at 150 °F, Z 0.9882: **20.42 m/s HIGH**, the recommendation goes from 3 to 4 in. 500 psig, 5 MMscf/d, Z 0.9: 9.17 → 10.36 m/s at 150 °F.

**10.3 Site pressure on the separator and relief pages**, one commit per page, in this order: Separator Rating and Separator Handling (`WTS_separator` input `patm`, and the host lines of `_shCompute`), Pressure Relief gas and steam (`calcPRVgas`, `calcPRVsteam`). The three rules of 10.1 apply; the routes join the stale list with their page.
- **Host patches:** a line that lies inside the `replace` text of a `*-host-patch.js` may not be changed in the HTML alone (`unpatchedHtml` would fail). Checked by text: of all lines with 14.7 or 14.696 in the host calculators only the Heater row of `v5-calc-host-patch.js` C1 and the page map of C5 do, and neither is touched. The lane repeats the check on its own diff before hand-over; a hit goes to the lead, except the stale list.
- Relief valve: the test for critical flow and the back pressure use the same atmosphere.
- Known, no setting / 12.2 psia (hand or run): relief area, critical, 50 psig set, 10 %: × 1.0372. Separator 36 in × 10 ft, 50 %, 10 psig, 100 °F, SG 0.75, 35 API, 3.42 MMscf/d, 1,000 + 100 BPD: 7.148 of 7.345 ft/s passes → 7.956 of 7.750 fails.
- **Not touched:** the pages and engines listed in section 13. The help of the setting names the pages that follow it.

**Tests:** new `calc-f62-pipesz`, `calc-f62-patm` (each known answer; and with the setting cleared, the numbers of 6.1 as literals recorded on B0 before the first edit). Own: `calc-g2` to `calc-g5`, `safety-f48`. Must-run: `v5-patches`, `v53-patch`, `v55-patch`, `calc-v5-minors`, `shell-v5`, `calc-f48-metering`, `report-snapshots`, `help-content` (help checks call host functions by name: read the failures and hand them over, do not restamp), `units-sweep`, `units-f47`, `wp-integrity`; `wts-calc-golden.js --check`.
Before hand-over: the injected blocks of the HTML are byte-equal to B0, and the file has LF line ends as in git.
**Cut order:** 10.3 from its last page upwards. 10.0, 10.1 and 10.2 are the core.

## 11. What changes on purpose

### 11.1 Stored results that differ from 6.1 without a new key (exceptions to R1; each one gets a release-note line)

| What | Change | Lane |
|---|---|---|
| Test Data Sheet with rows between meter readings | higher cumulatives, and the load-recovered advisory with them; new info findings | L4 |
| Dynamic Kill with a list that was misread | the list is refused on opening (`1,200`; with the decimal comma off also `9,10`, which 6.1 read as 9.10) | L1 |
| Dynamic Kill lists typed in one unit system and switched to the other | rewritten with up to 9 figures instead of 6, so they come back as typed: the last shown digit of a table cell can differ (23,940 kPa and 5,159 against 5,158 kPa; the kill rate never differed in 120 cases) | L1 |
| Dynamic Kill, blowout path "Pipe" with injection down the tubing | the pump rows go; the kill rate stays | L1 |
| Dynamic Kill, blowout path "Annulus" with injection down the annulus (finding L1-R6, added in the release step) | the same | L1 |
| Dynamic Kill with a path from Well Performance, saved before 6.2 | cannot be recognised: 6.1 numbers stay (release note) | L1 |
| Well Kill, TVD below 0.98 of MD on a leg, or more TVD than MD between packer and perforations (**the page defaults do this**) | one or two more lines under the schedule; numbers equal | L1 |
| Pages of 10.1, 10.3 and the sand check, **only in jobs where a site pressure is set** (or typed on the sheet) | follow that pressure | L5, L4 |
| Pipe Sizing, gas | one row that names the assumed 80 °F and Z 0.900; the table equal | L5 |

### 11.2 Pins (anything else that turns red is a fault)

| Pin | New state | Lane |
|---|---|---|
| `wk-v53` WKV4 "after a re-render the manual conduit is used" | no kill rate until the path is taken again or the manual conduit is chosen. The only pin of the fall-back (searched) | L1 |
| `wk-v53`, `wk-dynamic`: pump rows with pipe and pipe, if a case pins them | 6.3 | L1 |
| `schem-closed` CL12, feet and inches in table cells | both marks read (7.2); typed lines and the survey table stay refused. The only file that pins this text (searched) | L2 |
| `testlog-*` that pin the whole list of findings, if a case has a gap | `CUM_GAP`, `INTERVAL_SPANS` added | L4 |
| `v5-shapes` / `v5-patches`: the text of the stale list, only if a test pins it word for word | 10.1, 10.3 | L5 |

Must stay green unchanged: IN9, CL13 (hash of the texts), XS1 (`schem-9`), XS6, INN9, WKV1, the hashes of `WTS_schem_take.path`, the seven result cases of `_v5-l1-shapes`, FI1 to FI9, both goldens, `RP1` to `RP7`, all `acct-*`.

## 12. Integration and gates (lead, serial, nothing beside it)

1. Merge into `v62/int` L1, L2, L3, L4, L5, in that order. No source conflict is expected; one means a broken R10. An unfinished item is reverted by its commit (R8).
2. `int-v62.test.js`, the seams: pasted programme + pasted tapered tally in feet and inches → schematic → Well Kill take (volumes by hand) → report and workbook row; Dynamic Kill refuses on that well and works with typed sizes; the same well → circulation, its hash as in 6.1; the drawn sleeve set open → the take refused; site pressure set → Oil & Gas Rate = Test Data Sheet for one orifice row, and **the sand check changes at 12.2 psia**; sheet with rows between readings → periods → hand-off to PRiSM.
   Older app: a 6.2 project with a kill path opened and saved with the frozen files and opened again in 6.2: refusals as planned, no error, no wrong number.
3. Rebuild (Round 9), line ends, sync, smoke checks for `WTS_wk_path`, `WTS_schem_prog`.
4. Help: one paragraph per item from the hand-overs (wellkill, schematic paste guide, testlog, pipesz, site pressure); text cap raised by the measured need (owner sign-off noted as pending); only pictures whose view changed are taken again (expected: Well Kill, Pipe Sizing, release notes, and the schematic sheet if the change of step 0 shows in one); user guide. help-shots runs alone with 8,192 MB.
5. Readers, seeds not used before: 12,000 lines and 1,500 tables without options, 1,000 per new form, 4,000 programmes: **0 silent**; none of the cases without options goes from right to refused against 6.1. A second generator, written from sections 7 and 8 by an agent that has not read the code, 1,000 cases. The marked cases are read by someone who did not write the reader.
6. Independent review of each lane by an agent that did not write it, numbers recomputed by hand: wrong numbers, silent assumptions, 6.1 identity, 390 px and 1440 px, Metric, decimal comma, both themes. For L1 also: every path to a kill rate that is too low. Blockers and majors are fixed and checked again.
7. Gates: rebuild-check, node --check, smoke, full acceptance on the built page (one process per file, help-shots split), wts3d-test, wts-calc-golden --check, wellperf-validate --gate --check, welldyn-validate --gate, build-user-guide / publish-site / help-shots --check, www sync (no account text), `acct-*`. The account digest equals 6.1. perf-budget runs against the baseline that is recorded; it is not recorded again.
8. Release notes 6.2 (engineering only), with every line of 11.1, the maker's mark on schematic sheets if 6.1.1 did not go out on its own, and:
   "Take the Well Performance path of Dynamic Kill again on wells saved before 6.2: an older save does not show that its path was lost"; "Update every device before you use Take from the schematic on Well Kill: release 6.1 refuses the bullhead, but its Dynamic Kill card with its own density and TVD typed still uses the size in the tubing list";
   "Dynamic Kill does not take the path of the schematic yet: it asks for the sizes". Version pins for iOS 6.2, PROJECT-NOTES, CLAUDE.md, record in docs/WELL-SCHEMATIC-PLAN.md section 21, this plan as docs/V62-PLAN.md with its integration record.
9. Live by the usual route (`build-live.js`, `--check`). After the deploy: page loads, version 6.2, sign-in window opens, one schematic taken to Well Kill. The 6.1 bundle is kept ready to put back. **If a gate of step 7 is red, 6.2 is not put live**; 6.1 stays and the owner finds the branch and the reason.
10. After the live check `v62/int` is merged to `master` by the usual route, and the `v62/*` branches are deleted once each is contained in it. No lane deletes a branch.

**Integration record (2026-12-25, steps 1 to 4).** Merged on `v62/build` without a conflict: `v62/int` (6.1.1, a040e6b), L1 a90f861, L2 a20bf5b, L3 2629ec0, L4 16b2592, L5 57c4598. Nothing was cut or reverted. Only Round 9 and the host part changed.
- `int-v62.test.js` IV1 to IV6 hold the seams of step 2; no code repair was needed. The hash of `WTS_schem_take.path` for the pasted well was read in the 6.1.1 tree. The plan's literal first table is not used (its conductor would end above the seabed); the test pastes surface casing, production casing and liner.
- Decided: finding L1-R6 (blowout up the annulus with injection down the same annulus still shows a pump pressure that means nothing) stayed as in 6.1 at the integration, because 11.1 did not list it; repaired in the release step (row in 11.1, test WD3). The pin `wk-v53` WKV3 (one more line at the page defaults) is accepted: it follows from the 11.1 row on TVD. An open Orifice Plate Selection result follows the site pressure only after an input changes (as in 6.1): said in the help.
- 6.3 of this plan asked for a separate injection line when the pipe is the blowout path; the page says instead that nothing is pumped down that pipe and works out no pump pressure (finding L1-R5).
- Also a limit, as in 6.1: `WTS_schem_take.path` does not report bridge plugs, guns or the plugs of the well list, so Circulation hydraulics gets no word of them. Well Kill reads them itself.
- Help: guides wellkill, schematic (new part "Paste a casing programme"), testlog, pipesz, oilgas, seprate, sephand, prv, start; one task "Bullhead a well with a tapered tubing" (28 tasks). The text caps rose by the measured need (`help-content.test.js`), owner sign-off pending. Pictures taken again: Pipe Sizing and Well Kill.

**Release record (2026-12-25, step 8 and the gates of step 7 without the full suite).** `v62/int` stood at a040e6b, which was merged already: no further merge.
- Review of the integrated build: repaired in 764e618 (survey that starts deep, climbing well, entries above a casing programme, words of the manual conduit, the row on lists in 11.1).
- Release notes, version pins (6.2), PROJECT-NOTES, README, CLAUDE.md and docs/WELL-SCHEMATIC-PLAN.md section 21 are written. The maker's mark is not in the note of 6.2: 6.1.1 went out on its own.
- Built, not cut: every item of sections 6 to 10. Left out: section 13, unchanged. The named limits of section 13 stand in the release note.
- Gates: rebuild-check, node --check, smoke (391), perf-budget against the baseline of 6.0 (one run of five on the loaded machine read a start-up ratio of 13.13 against 12.88, the others 5.4 to 10.8;
  bytes inside the budget), help-shots --check (234 pictures, 8,527,330 bytes; only the release notes pictures taken again), build-user-guide / publish-site --check, wts-calc-golden --check,
  wellperf-validate --html --gate --check, welldyn-validate --html --gate, account block digest equal to 6.1, name scans, ios-native, wts3d-test 147 of 149 (the two CRLF checks of an LF checkout); 44
  acceptance files on the built page (the 6.2 files, int-v62, help, reports, host patches, accounts host / iOS / privacy / migration, names); 2,000 casing programmes of the generator on new seeds: 0
  stored wrong in silence. The full acceptance run and the server tests are not part of this step. Counts: 4156 tests in 426 files (accept-test.js --list --integration). Help text about 441.6 kB raw,
  cap 441.62 kB.
- Open: the full acceptance run on the built page (step 7), steps 9 and 10.

## 13. Left out, and why

**First in line for 6.3.**
- **Circulation down the inner string and back up around it** (coiled tubing clean-out), with pipe on the reel. Sound and well prepared (`s62-strings.md` S1, S2, with hand numbers), but 6.1 says plainly that it does not work it out, so nothing is wrong today; the machine holds three lanes.
- **Kill rate over the drawn path (Dynamic Kill).** Cut from 6.2, because each open point errs to a kill rate that is too low. What the design needs:
  - Injection at the tubing end: fluid leaving there goes up, so **no credit for a kill-fluid column below it**. Work the rate out on the path cut at the injection end; the rate with the column down to the perforations is a second row, named. Hand: annulus 6.276 over 3.5 / 2.875 in to 9,800 ft, 200 ft of bore below, 5,200 psi, 9.0 ppg, 1.5 cp: **654.6 gpm**, not the 598.8 of the full column; up the pipe 2.992 / 2.441 in 164.1, not 150.5. The fracture check at the perforations adds the column back.
  - The take always has a set packer: a blowout up the annulus is only the case "the packer at … ft has failed or the tubing leaks", in the result and the report; injection down the annulus is refused.
  - Every section cut at the survey points, or the friction below the shoe is wrong. Hand: 6.276 × 3.5 in, vertical to 5,000 ft, then 60° to 10,000 / 7,500 ft, shoe at 5,000 ft TVD, 5,200 psi, 9 ppg, 1.5 cp, 978 gpm: **3,185 psi** at the shoe, 3,467 as one segment.
  - The first point holds for a path from Well Performance too: it stays as in 5.3, down to the perforations, and is looked at together. **Known limit, named in the notes of 6.2.**
- **Rates from tank levels on the Test Data Sheet.** Needs 9.1 in the field first. Two things to repair in the design: release 6.1 refuses only **oil** rows with mode "tank"; a water row falls back to BS&W without a word, so water needs a form that 6.1 cannot misread. And the shrinkage of the meter set-up must not be applied to a dip: oil in an atmospheric tank has flashed already (a pressurised tank gets its own field; vertical 120 in, 24 → 30 in in 30 min, 2 % BS&W, CTL 0.9809686 = 322.75 STB/d whatever the meter shrinkage).
- **Pipe Sizing: the bore of the schedule in the title.** The page says already that velocities use SCH 40 / STD bores and that the schedule is a guide. The ready bores (2 to 12 in, SCH 40 / 80 / 160) are private in `26-liquidline.js`: one read-only export there, with a rebuild of Round 5; no third table. Known: 1,200 psig, 15 MMscf/d: 11.66 m/s at 3.068 in, 15.94 at 2.624 in.
- **Item lists with depths and gaps no row covers:** one press ("the lengths are right, not the depths") still puts the tools end to end. It is asked, so nothing is silent; `schem-p3-tally` pins that press for a row taken out of a tally.
- **A pipe that is wider than the lower completion it runs through gives no check** (4.0 in through 3.958 in, both of tubing role; run). *Send* and *Take* refuse it, but only when pressed. The repair touches `nest`, the checks, both drawings and the identity base of 68 wells. **Known limit, named in the notes of 6.2**, together with the stung-in completion that is drawn beside its lower completion.
- **Foamer depth on Well Dynamics:** the page doses at the tubing end only, where the balance closes; the wrong dose below the tubing cannot be reached from the page. A depth needs a new dose rule first. **Known limit, named in the notes of 6.2:** the recorded curve "Foamer at the bottom" is the lowest cell of the well and reads 0 ppm while the tubing end, where the foamer goes in, is at the dose.

**Stays refused, with the way out in the words.** Two strings in one table (a missing crossover cannot be told from a new string without a separator; finding the separator by rule is not tested); one depth per item; crossover A x B (the text does not say which end is up); "tail to D below the packer"; "Well NAME, RKB 25 m" (sea level or ground is an owner question);
`Joint 1, 2, 3`; feet and inches in typed lines and in the survey table; a liner without its top.

**Not in one release.** Flow up the space between two strings in Well Performance (an older app reads the unknown path as tubing flow without a word), flow both ways, a string in a string in the tubing, "down both" in a bullhead, nitrogen or gas lift through coiled tubing.
**Site pressure** on Flame Arrestor, Pump Sizing, Pipe Sizing, Erosional Velocity (page) and Solution GOR with bubble point: next, one page at a time (6.3). On Heater, Pipe Service Life, Hydrate, Liquid Line, ESD pilots, Flowline and the well engines: small above 100 psig, or tied to frozen files. Not on the PRiSM import at all: the DFIT code corrects imported data for it already, a change would correct twice. The liquid viscosity on Pipe Sizing (fixed 5 cP).
**From 6.1, unchanged:** coiled tubing lock-up, reach and fatigue; DFIT false leaks; the killed oil well in Well Dynamics; perforations and survey sent to other pages; the schematic's name in the cloud summary (next server release).

## 14. Corrections to the design of V61-PLAN section 9

| Section 9 | Now | Why |
|---|---|---|
| take the shoe | never | the take's shoe is the deepest casing end; every take would end in a refusal |
| Dynamic Kill refused while a path is active | kept, and wider (6.7): own ID for the injection, no injection down the annulus, never the selects | the engine takes segments, but the column below the tubing end and the set packer need a rule first |
| closed items refuse the take | open ports, live gas-lift valves and unknown states too | the take reports only what shuts the bore |
| rheology fluid with a path refused | summed per section | the pipe friction is worked out per section anyway |
| schedule on the straight line | survey | 546 psi too high in the 40 % row of the known case |
| "drawing was changed" by the hash of the take | own key over casing, perforations, PBTD | that hash does not see them |
| packer fields emptied | top-perforation TVD emptied too | else Dynamic Kill of an older release gives 764 gpm from the default sizes |
| one packer, one casing below it, PBTD known | the table in 6.5 | seen in the nine example wells |
| one 2.441 in string 56.73 bbl | 56.72 | constant of the engine; the 14.25 bbl difference stands |

**Owner questions, with the default used until answered:** 15.9 ft as the shortest full joint; wording of the vertical question; help text cap raised by the need; a look at Take from the schematic on an iPhone.

## 15. Findings of the plan review and where they went

| Finding | Answer |
|---|---|
| open sleeve, circulating valve, live gas-lift valve not seen | 3.1 (`M` and `ports`), table and known answers of 6.5. Wider than asked: ports of the tubing count for an inner flow too, a state that is not entered is asked |
| R-CUM-2 counts hours twice (both reviews) | 3.4 rewritten by class of row, cases 100 / 20 / 100 in 9.1. **Not followed:** resetting the last reading on another kind of row (it would change 6.1 rates), and the span "time minus interval" for typed intervals (it would change spot tests); a typed interval that does not fit is said |
| shrinkage on tank dips; older app wrong for water | tank levels moved to 6.3 |
| set packer and kill column below the tubing end; injection down the annulus; cut at survey points | kill rate over the drawn path moved to 6.3 with these rules and hand numbers; refusal in 6.7 |
| front TVD below the packer | 6.6, both legs, with the size of the error in psi |
| example pressures joined to a real well | 6.5, list of what was not taken and the ⚠ lines |
| "surface = 0" for cement tops | 3.3, 8.1, generator form `ref` |
| `9,10` as one density; lists the app itself wrote | 6.4: one table, one writer, a stamp for lists of 6.2 |
| base out of date, worktree changing | step 0 of Wave 0, B0 |
| injection path and ID ignored after a take | 6.2 |
| 10.3 bore table | moved to 6.3 |
| 9.2 depends on an item that may be cut | 10.0 |
| 10.1 without row, stale mark, recalculation | the three rules in 10.1 |
| 10.4 too wide | two groups of pages kept (10.3), the others in 6.3 |
| survey that cannot be used or ends early | 3.1, table of 6.5 |
| 8.3 changes a pin that is not listed | cut |
| must-run lists | L1: `calc-v3-followups`, `v53-shapes`; L5: `help-content`, `units-sweep` |
