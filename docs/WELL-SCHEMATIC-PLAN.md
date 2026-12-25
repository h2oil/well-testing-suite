# Well Schematic Builder — plan and contracts (release 6.0)

Status: plan v2 (2026-12-20). Lead-owned; lanes build against this file and the frozen fixture
`prism-build/tests/_schem-shapes.js`. A lane that needs a contract change asks the lead — it never edits the
fixture.

Changes in v2 (after the Wave 0 slice was specified; applied to the slice by the lead's amendment step):
section 4.3 rewritten (one "give and take" rule for inserts, deletes and length edits; `setBottom` adjusts the
last free pipe run; notes `TOOK`, `SLID`); model gains `surface`, `view.keep`, `asmNext`; derived row codes
(`codes`); more check codes; engineer references and information setters in the typed grammar; lane scopes
(sections 14–16).

## 1. What it is

A new page, **Well Schematic Builder** (route `schematic`), for building a well completion or test-string
schematic row by row: casing programme, open hole, tubing and work strings, downhole equipment, control lines,
perforations, plugs, formations and reference depths. One model drives an interactive drawing, a tally table, a
printable drawing sheet, assembly make-up records and the exports. A typed plain-words box adds and edits
("packer at 2500 m", "tubing to 3000 m"; a pasted multi-line description builds a whole well). Both platforms
(web and iOS), offline, no server, no language model, no external library.

Everything is original work: own code, own parametric symbols, own catalogue, own wording, own samples with
neutral names and numbers ("Example well A-1").

## 2. Decisions

- **D1 Route and place.** Route `schematic`, title "Well Schematic Builder", navTitle "Well Schematic", group
  `Production & Reservoir` (7th of 8 rows, appended after `buildup`; no host edit, no hub). ONE sidebar row with
  in-page views **Drawing | Tally | Sheet | Assemblies**. Registry `title` / `sub` / `desc` / `navTitle` must not
  contain: safety, electrical, voltage, kill, vogel, deliverab, meter proving (sidebar search pins).
- **D2 Units.** Every engine works in field units with full-precision doubles: ft (depths, lengths), in
  (diameters), lb/ft, psi, lbf·ft, °F, bbl. Conversion happens only in the page, through `WTS_schem_fmt`. "2500 m"
  is stored as `2500 / 0.3048` ft and shows back as 2,500.00 m. Model values never live in unit-tagged inputs
  (they truncate to 7 significant digits); cells are untagged text inputs converted only when edited (the Test
  Data Sheet pattern).
- **D3 Storage.** One well-scoped key `wts_schematic` (JSON; cap `CAP_BYTES` = 400,000 characters; a write
  above the cap is refused with `TOO_BIG`, never truncated). Device library `wtspref_schem_lib` (kept assemblies
  and string templates, ≤ 60 entries, export / import as a file). Pictures of assembly records: `WTS_store` area
  `schem` behind an own project module (W2, §11); never localStorage. All writes through `WTS_lsSet` /
  `WTS_lsRemove`; no method of ours is named `setItem` / `removeItem`. Never a key starting `wts_well_`.
- **D4 Model-backed page.** Every editor control sits under `data-no-persist`; text fields also carry
  `data-no-decimal-comma`. One writer, `WTS_schem.store.write`. Reading never writes (project Open may write
  only the frozen key list): no default record, no migration marker.
- **D5 Typed commands** live in a VISIBLE input at the top of the editor (`#wsb_cmd`), focus key `/` while the
  page is open and no field has the focus. Ctrl/Cmd+K stays the host command palette (it lists the page itself).
  Every command is previewed in display units before it is applied; one entry = one undo step.
- **D6 One placement rule set.** `WTS_schem.op.placeAt` is the only code that puts a row at a depth, and every
  insert, delete and length edit follows the one "give and take" rule of §4.3. The parser, drag and drop, the
  library click, paste-a-tally, assembly insert and the fix buttons all call these operations. The user-visible
  switch is **Keep depths** (`M.view.keep`, on by default = mode `fit`; off = mode `push`, a plain tally). Every
  result says what moved; nothing moves silently.
- **D7 No dimension from memory.** Pipe OD / weight / ID / drift come from `WTS_tubulars` (frozen — never
  extended), the surrounding string, or the user. Grades come from `WTS_wp_integrity.GRADES`. Tool OD / ID /
  ratings / torque / connection data are blank until entered. A tool's default length is a PLACEHOLDER
  (`lenNom:true`, shown with "≈", counted by check `LEN_NOMINAL`). Symbols use schematic proportions when a size
  is blank. Coupling ODs are not in our data: the fit check uses the pipe body OD and says so.
- **D8 Screening numbers.** Every derived number (weights, volumes, drift rule, protector counts, fit) is a
  screening value and says so; register rows in `WTS_methods` with status `assumption` (never `verified`), never a
  default over an existing method. No new physics.
- **D9 Well Performance hand-off** is two explicit buttons, never live sync: *Import strings* (reads
  `WTS_wp_model.read()` — strings, perforation / datum scalars) and *Send strings* (a ≤ 10-row summary through
  `WTS_wp_model.write`; refused while that model holds integrity ratings, because those refer to string
  positions). TVD comes from that model's survey through `WTS_wellbore.surveyMC`; no survey → vertical, labelled.
- **D10 Touch first.** No feature depends on right-click, Shift-click, hover or a keyboard: every row has a "⋯"
  menu, there is a select mode, every drag has a tap twin (move up / down, "move to depth"). Pointer events,
  drag slop 6 px, long press 400 ms read from event time stamps, no timers. Panels are in-flow or sticky; each
  `position:fixed` overlay gets an `html.ios-app` safe-area rule in `ios-styles.css` and a test that reads it.
- **D11 Reports for free.** `#wsb_res` holds `.rbox` blocks: a compact static report figure (height / width ≤
  1.3, print theme, own background rectangle), Summary (`.rrow`), Casing programme, String tally (≤ 60 rows, run
  rows not expanded), Checks (✓ / ⚠ / ✗ lines under 300 characters), and a `<div><b>Notes</b> …</div>` box. The
  interactive drawing and all editor chrome are `.rp-skip` and outside `.rbox`.
- **D12 Ship-hidden rule.** A feature that fails verification ships switched off (`WTS_schem.FEATURES.<name> =
  false`) and is named in the release record. Nothing goes live broken.
- **D13 Wording.** No other company, product or site is named anywhere. The spreadsheet file is a "workbook
  (.xlsx)". No button text starts with Calculate / Calc / Compute / Run / Solve (a test clicks such buttons on
  the empty page). No literal closing script tag inside any string.
- **D14 Metric display.** Depths and lengths m, numeric diameters mm, weights kg/m, pressures kPa (the app's
  metric pressure), torque N·m, volumes m³. Nominal size NAMES stay inch fractions in both systems (`9-5/8"`),
  as elsewhere in the app. No imperial unit token may appear in Metric text (the metric sweep gate).
- **D15 Journal.** Issuing a revision and releasing an assembly record each append one `WTS_audit` entry of the
  existing kind `well` (the kind list is pinned).

## 3. Files

Round 9, auto-discovered (`4N-calc-*.js`, loaded by number then name; `49-calc-schem-*.js` sort before
`49-calc-schem.js`). Each file: one IIFE, loads without `document` / `WTS_units` / other modules, reads other
namespaces only at call time through `G.`, no timers, self-test after `// === SELF-TEST ===`.

| file | namespace | owner | content |
|---|---|---|---|
| `40-calc-schem-fmt.js` | `WTS_schem_fmt` | W0, then L5 | display helpers, strict numbers, sizes and fractions, unit words; the ONE add-if-absent `linearMass` category |
| `40-calc-schem-lib.js` | `WTS_schem_lib` | W0, then L2 | catalogue, casing layouts, string templates, samples, rock types |
| `40-calc-schem-qr.js` | `WTS_qr` | P5 | QR encoder (byte mode) |
| `49-calc-schem-model.js` | `WTS_schem` | W0, then L1 | model, normalize / validate, depths, ops, tally, store |
| `49-calc-schem-checks.js` | `WTS_schem.checks / stats / rev` | L1 | checks + fixes, statistics, revisions and diff, Well Performance hand-off, space-out |
| `49-calc-schem-draw.js` | `WTS_schem_draw` | W0, then L3a | depth map, radial map, layout, SVG, labels, hit attributes, themes |
| `49-calc-schem-sym.js` | `WTS_schem_draw.symbols` | L3b | the symbol set |
| `49-calc-schem-cmd.js` | `WTS_schem_cmd` | W0, then L5 | typed commands: tokenise, parse, plan, describe |
| `49-calc-schem-sheet.js` | `WTS_schem_sheet` | P4 | drawing sheet (paper, frame, blocks, tables, multi-sheet), PNG, picture PDF |
| `49-calc-schem-io.js` | `WTS_schem_io` | P4 | schematic file, workbook, tally paste reader, clipboard |
| `49-calc-schem-shop.js` | `WTS_schem_shop` | P5 | assembly records engine, pictures store / project module |
| `49-calc-schem-ui-lib.js`, `-ui-row.js` | `WTS_schem_ext.lib / .row` | P2 | library rail, row panel, row menu |
| `49-calc-schem-ui-tally.js`, `-ui-well.js` | `WTS_schem_ext.tally / .well` | P3 | tally view + paste, well data, perforations, formations, lines, start flows |
| `49-calc-schem-ui-sheet.js` | `WTS_schem_ext.sheet` | P4 | sheet view and export menu |
| `49-calc-schem-ui-shop.js` | `WTS_schem_ext.shop` | P5 | assemblies view |
| `49-calc-schem.js` | registry entry, `WTS_schem_page`, `WTS_schem_ext` host | W0, then P1 | shell, state, toolbar, canvas interaction, undo / redo, command box |

ids `wsb_*`; `window.calcSchematic`; `WTS_state.schematic` (small summary only); document event
`wts:schematic-changed {reason}`. Tests `prism-build/tests/schem-*.test.js`; fixture `_schem-shapes.js`.

## 4. Engine contract — `WTS_schem` (pure: no DOM, storage or timers outside `.store`)

### 4.1 Model (`v: 1`)

```
M = { v:1, next:<int>,                                   // next id counter; ids are 's3', 'r12', 'p2', 'f1', 'k1', 'l1', 'g1', 'a1'
  ref:   { datum:'RKB'|'KB'|'DF'|'GL'|'MSL', name:'', elev_ft:null, gl_ft:null, water_ft:null, offshore:false },
  strings: [ S ],                                        // casing strings first, outer → inner, then inner strings
  openHole: null | { dia_in, td_ft },
  surface: null | { kind:'tree'|'flowhead'|'bop'|'subsea', size:'', rating_psi:null, note:'' },   // drawn above the datum
  perfs:  [ { id, top_ft, bot_ft, spf:null, phase:null, status:'open'|'squeezed'|'planned', name:'' } ],
  plugs:  [ { id, kind:'bridge'|'cement'|'retainer'|'sand'|'pbtd'|'fish', top_ft, bot_ft:null, name:'', note:'' } ],
  forms:  [ { id, name, top_ft, bot_ft:null, rock:'' } ],
  marks:  [ { id, name, md_ft } ],
  lines:  [ { id, kind:'hyd'|'elec'|'fibre'|'chem', name:'', sid, toRow, side:'L'|'R', clamp:'cross'|'mid'|'both'|'none', ch:1 } ],
  doc:    { title:'', no:'', by:'', chk:'', app:'', status:'', notes:[] },
  sheet:  { paper:'A4'|'A3'|'Letter'|'Tabloid', land:false, parts:{ rows:true, casing:true, lines:true, rock:true, notes:true, checks:true },
            views:''|'simple'|'true'|'both', survey:true },    // views '' = the view the model is in; the report shows the same drawings
  view:   { labels:'tools'|'all'|'off', line2:'md'|'size'|'tvd'|'len'|'rating'|'none', shoes:true, marks:true, rock:true,
            scale:'fit'|'true', barriers:false, theme:'auto'|'dark'|'paper', keep:true, numbers:true, tvd:false,
            mode:'simple'|'true', planInset:true, exag:null },  // exag: diameter factor of the True view, null = automatic
  revs:   [ { rev, status, desc, by, date, snap:null|<model without revs / asm> } ],       // snap kept for the last 3
  asm:    [ assembly record ],  asmNext:1,               // §11; record numbers are never issued twice
  ignore: [ check keys dismissed by the user ] }

S = { id, role:'casing'|'tubing', kind, name, top_ft:0,
      pipe:{ kind, od_in, id_in, wt_ppf, grade:'', conn:'', jt_ft },
      hole_in:null, toc_ft:null,                         // casing only
      rows:[ R ] }
   role 'casing' kinds: conductor | surface | intermediate | production | liner | tieback | slotted
   role 'tubing' kinds: tubing | long | short | work

R = { id, kind, name, len_ft, od_in:null, id_in:null,
      jt_ft, count, lens_ft,                             // pipe runs only (catalogue entry pipe:true); lens_ft = measured joints
      wt_ppf, grade, conn, topEnd, botEnd, rating_psi, sealBore_in, material, equip, partNo, serial, pen,
      opts:{}, state, label, note, grp, barrier:''|'P'|'S', lenNom:true }
   only id, kind, name, len_ft are always present; every other field is omitted when empty
```

The depth of a row is `S.top_ft + Σ len_ft` of the rows above it. No row stores a depth. A casing string's shoe
is its bottom. Unknown `kind` values are kept and drawn with the generic symbol.

### 4.2 Functions

```
VERSION '1.0.0'   CAP_BYTES 400000   EPS 1e-6   FEATURES {…}
blank(o) → M                    normalize(M) → { M, fixes:[] }       validate(M) → { ok, errors:[], warnings:[] }
clone(M)                        find(M, id) → { type, sid, i, obj } | null
depths(M, ctx) → { byString:{ <sid>:{ top, bot, rows:[{ id, i, top, bot, len, tvdTop, tvdBot }] } },
                   td, deepestShoe, stringBot, order:[sid…] }
at(M, sid, md) → { i, id, top, bot, pipe, edge:'top'|'bot'|null } | null
casingAt(M, md) → { sid, od_in, id_in, drift_in|null } | { open:true, dia_in } | null
op.<name>(M, …) → { ok:true, M:<new>, sel:[ids], notes:[{ code, text }] } | { ok:false, error:{ code, text } }
   never mutates its input; text is plain, < 300 characters, built with canonical numbers passed through opts.fmt
   placeAt(M, sid, item, md, { mode:'fit'|'push' })        insertRow(M, sid, i, row)        appendRow(M, sid, row)
   moveTo(M, sid, rowId, md)       moveBy(M, sid, ids, n)       deleteRows(M, sid, ids)       duplicate(M, sid, ids)
   updateRow(M, sid, rowId, patch) setBottom(M, sid, md)        addJoints(M, sid, refId, 'below'|'above', n, spec)
   group(M, sid, ids, tag) / ungroup(M, sid, tag)
   addString(M, spec) / updateString(M, sid, patch) / removeString(M, sid)             setOpenHole(M, oh)
   addPerf / updatePerf / removePerf, addPlug / …, addForm / …, addMark / …, addLine / …, setRef(M, patch), setDoc, setView, setSheet
   applyLayout(M, key)   applyTemplate(M, sid, key, { bottom_ft })   insertAssembly(M, sid, i, rows, tag)
   spaceOut(M, sid, md, pups) → adds the pup combination that lands the string bottom on md (W1)
codes(M) → { <rowId>: 'PKR1' }                          unique label codes: the catalogue entry's `abbr` + an ordinal per string
tally(M, sid, { joints:false }) → [ { n, id, code, kind, name, top, bot, len, od, id_in, cum, jointsText, grp, lenNom } ]
checks(M, ctx) → [ { key, code, sev:'error'|'warn'|'note', text, at:{ sid, rowId }, fix:{ label, op, args } | null } ]     (W1)
applyFix(M, check) → op result                                                                                        (W1)
stats(M, ctx) → { td, stringBot, deepestShoe, tools, lines, checksOpen, joints, pups, len_ft, wtAir_lb, wtBuoy_lb,
                  minId:{ in, rowId }, capTbg_bbl, capAnn_bbl, ratingMin:{ psi, rowId }, fit:{ rowId, setId_in, aboveShoe_ft } }  (W1; W0 = first six)
rev.issue(M, { rev, status, desc, by, date }) / rev.diff(M) → { since, added:[], changed:[], removed:[], n } / rev.next(M)   (W1)
wp.importFrom(M, wpModel) / wp.exportTo(M) → op-style results                                                          (W1)
store.KEY 'wts_schematic'   store.read() → M | null   store.write(M, { reason }) → { ok, bytes } | { ok:false, error }
```

`ctx = { tvdAt(md) | null, fluid_ppg | null }` — supplied by the page; every engine runs without it.

Codes (frozen in the fixture). Errors: `OUT_ABOVE NO_PIPE NO_STRING NO_ROW WOULD_CUT BAD_DEPTH BAD_LEN BAD_KIND
BAD_ORDER OVERLAP TOO_BIG LOCKED STORAGE`. Notes: `EXTENDED PUSHED SNAPPED OCCUPIED SPLIT MERGED NOMINAL_LEN TOOK SLID`.
A note is `{ code, text, ids:[row ids], by_ft }` (`ids` / `by_ft` where they apply).

### 4.3 Placement and length edits (D6) — the one rule set

Terms. A row is *pipe* when its catalogue entry has `pipe:true` (a run of joints: tubing, casing, liner, drill
pipe; a pup joint is NOT pipe). A pipe run is *free* when it has no measured joints (`lens_ft`). Mode `fit` =
Keep depths; mode `push` = tally mode.

**Give and take (mode `fit`).** When rows are added or lengthened by L, the length is taken from the nearest free
pipe run BELOW the change that is longer than L: that run is shortened by L (note `TOOK`), rows between the change
and that run slide down by L (`SLID`), and every row below that run — and the string bottom — stays. With no such
run the rows below move down and the string gets longer (`PUSHED`). When rows are removed or shortened by L, the
length goes to a free pipe run directly above or directly below the gap when there is one (nothing else moves);
else to the nearest free pipe run below (rows between slide up, `SLID`); else the rows below move up (`PUSHED`).
Length is never taken from a run above. In mode `push` nothing is given or taken: the rows below move by L.

`placeAt(M, sid, item, md, { mode })` puts the TOP of `item` at `md`:

1. `md` above the string top → `OUT_ABOVE`.
2. `md` below the string bottom → the last pipe run is lengthened (when free and of `S.pipe`'s spec) or a new run
   of `S.pipe` is added down to `md`; then the item is appended. Note `EXTENDED`. No usable `S.pipe` → `NO_PIPE`.
3. `md` inside a free pipe run → the run is split at `md` (`SPLIT`); the lower part is the first run to give. When
   it is shorter than the item it is removed and the rest of the length follows the general rule.
4. `md` inside a pipe run WITH measured joints → split at the joint boundary nearest `md` (a tie goes to the upper
   one); note `SNAPPED` carries the actual depth; the general rule applies from there (a measured run never gives).
5. `md` on a row boundary (within `EPS`) → inserted there; general rule.
6. `md` inside a row that is not pipe → placed at that row's bottom (`OCCUPIED` with the actual depth), then rule 5.
7. The item's blank fields are never filled with invented numbers. A pipe item takes `S.pipe`. A tool keeps its
   blank OD / ID; its nominal size for display is the pipe it sits in.
8. After every operation: adjacent free pipe runs with equal spec (kind, OD, ID, weight, grade, connection, joint
   length) merge (`MERGED`); zero-length runs are removed.

Other operations:

- `insertRow` / `appendRow` (no depth given): the row goes in at index `i`; general rule in the given mode.
- `updateRow` with a new `len_ft` / `count`: the difference follows the general rule in the given mode.
- `deleteRows(M, sid, ids, { mode })`: general rule.
- `moveTo` = `deleteRows` (fit) then `placeAt` (fit). `moveBy` only re-orders (the string length does not change).
- `setBottom(M, sid, md)`: the LAST free pipe run of the string is lengthened or shortened so that the string
  bottom is `md`; rows below that run move with the bottom (`PUSHED` names them). A run that would become
  shorter than `EPS` → `WOULD_CUT` (names the rows in the way). An empty string gets one run of `S.pipe`.
- Asked and achieved depth: whenever they differ (`SNAPPED`, `OCCUPIED`) the note carries both and the page shows both.

## 5. Catalogue — `WTS_schem_lib`

```
CATS: [ { key, name } ]                                   ENTRIES: { <key>: E }
E = { key, cat, name, abbr:'PKR', syn:[lower-case words and phrases], sym:<symbol key>, pipe?:true, role?, len_ft?:<placeholder>,
      roles:['tubing'|'casing'], fields:[extra field keys shown in the row panel], opts?:{ defaults }, endOfLine?:<line kind> }
find(text) → [ { key, score, how:'exact'|'prefix'|'fuzzy' } ]      entry(key)      byCat(cat)      search(text)
LAYOUTS (casing programmes)      TEMPLATES (strings)      SAMPLES (whole wells)      ROCKS (rock types + pattern keys)
pipeSpec(od_in, wt_ppf, type) → { od_in, id_in, wt_ppf, drift_in, key } | null      (looks up WTS_tubulars within 0.002 in)
sizes(type) → [ { od_in, name:'9-5/8"', weights:[…] } ]
```

Categories (own list): wellhead and tree · tubulars · packers and anchors · seals · nipples and plugs · subsurface
valves · flow control · gas lift · artificial lift · monitoring · lines and cables · sand control and lower
completion · casing and conductor · liner and tie-back · casing accessories · cement and plugs · open hole ·
well testing (downhole test tools, tubing-conveyed perforating, surface test tree) · perforating · drilling ·
intervention · fishing · running tools. Layouts, templates and samples carry own neutral names and numbers, with
pipe sizes only from `WTS_tubulars`; metric samples sit on round metres.

## 6. Drawing — `WTS_schem_draw`

```
map(M, ctx, o) → { yOf(md), mdOf(y), height, breaks:[{ md0, md1, y0, y1, short }] }     monotone, piecewise linear
radial(M, o) → { rOf(dia_in), width }                                                    monotone, minimum gaps
layout(M, ctx, o) → { map, radial, cols:{ ruler, rock, shoes, well, labels }, width, height, items:[…], labels:[…] }
svg(M, ctx, o) → { svg, width, height, map }             self-contained SVG text with explicit colours and width / height
o = { scale:'fit'|'true', zoom:1, width:<px>, height:<px, optional: in `fit` the drawing is at most this high>,
      theme:'dark'|'paper', labels, line2, rock, shoes, marks, barriers,
      sel:[ids], diff:{ added, changed, removed }, compact:false, fmt:<WTS_schem_fmt view>, uid:'' }
SYMBOL_KEYS (frozen)      symbol(key, g) → SVG fragment      g = { cx, y0, y1, ri, ro, rc, theme, state, opts, uid }
```

- Depth map: break points at every row top / bottom, shoe, perforation edge, plug, formation top and mark. An
  interval holding a non-pipe row keeps at least that symbol's minimum height; a plain pipe interval is capped in
  `fit` (flagged `short`, drawn with a break mark); `true` is linear. Depth is linear inside an interval.
- Radial map: distinct diameters get positions with minimum wall, annulus and bore widths, proportional beyond
  the minima. Dual strings sit side by side.
- Every drawn part carries `data-wsb="row|casing|perf|plug|form|mark|line"`, `data-id` and (rows) `data-sid`;
  no `onclick` attributes; the root has `role="img"` and an `aria-label` in the report figure, and the editor
  wraps it in a `role="application"` container with a label.
- Deterministic: same model and options → the same string (no time, no random ids; `o.uid` prefixes pattern ids).
- Labels: one column with leaders and greedy de-collision; second line per `line2`.
- Colours are explicit (no CSS variables); `paper` theme = white background rectangle, dark ink.

## 7. Display helpers — `WTS_schem_fmt`

```
metric()  dc()  esc(s)  lab(cat, impLabel)  dv(v, cat)  fromDisp(v, cat)  fmt(v, min, max)  num(text) → number | null | NaN
cellText(v, cat)          depth(md_ft) → '2,500.00 m'      len(ft)      dia(in) → '8.681 in' | '220.5 mm'
sizeName(in) → '9-5/8"'   parseSize(text) → { in, how } | null     ('9-5/8', '9 5/8', '9-5/8"', '9.625', '244.5 mm', '9,625' in comma mode)
unitWord(text) → { cat, toCanon(v) } | null     (aliases → WTS_import.unit / WTS_units; exact decimal factors for bar, MPa, cm)
qty(text, defCat) → { v:<canonical>, cat, unit, assumed:bool } | null     ('2500m', '2 500 m', '8,200 ft', '350 bar')
CATS: length, lengthSmall, pressure, torque, capacity, volume, mass, densityLiquid, temperature, linearMass
```

Numbers are printed with `WTS_fmtNum` and read with `WTS_numFormat.parse` (strict). No `toFixed` /
`toLocaleString` in visible text; empty → "—", never NaN / undefined.

## 8. Typed commands — `WTS_schem_cmd` (deterministic, no network)

```
parse(text, env) → { ok, cmds:[{ op, args, src }], errors:[{ code, text, at, candidates:[] }] }
plan(M, textOrCmds, env) → { ok, M2, lines:[{ kind:'do'|'note'|'ask'|'error', text }], sel:[ids], label, errors:[] }    dry run
env = { metric:bool, sid:<active string>, sel:[ids], ctx, fmt }
EXAMPLES: [ phrases ]      HELP: [ { title, lines } ]
```

- Tokeniser: glued units (`2500m`), unit words through `WTS_schem_fmt.unitWord`, sizes through `parseSize` (a size
  always has a slash, an inch mark or a size unit; `3-5` after "rows" is a range), numbers through the strict
  parser. A depth without a unit takes the display system's unit and the preview says which unit was assumed.
- Names: exact synonym → unique prefix → edit distance 1 for words of five letters or more ("packet" → packer),
  shown as a `ask` line "Did you mean …?" that Enter confirms. More than one candidate → listed, never applied.
- Grammar (verbs optional where unambiguous):
  `[add|insert|place|put|set] <item> [<size>] at|@ <depth> [and <depth>…]` · `<item> <distance> above|below <ref>` ·
  `<n> jts|joints [of <size>] above|below <ref>` · `tubing|string [<size>] to <depth>` · `<size> casing|liner [from <depth>]
  to <depth>` · `open hole <size> to <depth>` · `td <depth>` · `cement top <depth> [on <string>]` ·
  `perforate|perfs <depth> to|- <depth> [<n> spf]` · `formation|top <name> at <depth> [to <depth>]` ·
  `bridge plug|cement plug|pbtd … at|from … to …` · `mark <name> at <depth>` · `line|cable|control line to <ref>` ·
  `move <ref> to <depth>` · `move <ref> up|down <length> <unit> | <n> rows` · `[<size>] casing|liner shoe [at] <depth>` / `liner top [at] <depth>` (17.6) · `delete|remove <ref>|rows a-b` · `duplicate <ref>` ·
  `replace <ref> with <item>` · `raise|lower <ref> <length>` · `change <interval|plug|formation> to <depth>-<depth>` · `<ref> at <depth>` as a selector (17.7) · `move the top|base of <formation> …` (that edge) / `move the formation <name> …` (all of it) (17.6) ·
  `row <n>` / `select <ref>` · `set|change <field> [of <ref>] to <value>` (also `pressure 5000 psi`, `length 9.6 m`,
  `od 5.5 in`, `grade L80`, `name …`, `note …`) · `datum rkb 25 ft` · `space out to <depth>` · view words (`zoom in`,
  `whole well`, `labels off`, `tally`, `drawing`, `paper a3 landscape`) · `sample <name>` · `layout <name>` ·
  `template <name>` · `undo` · `redo`.
  `<ref>` = `row <n>` | a catalogue name ("the packer"; ambiguous when several match → candidates) | `top` | `bottom` |
  `the [<size>] shoe` | `the liner top` | `the top perforation` / `the bottom perforation` | `td` | `pbtd` |
  `top of <formation>`. So "nipple 50 m above the packer" and "packer 30 m above the top perforation" work.
  `at <depth> tvd` converts through the survey (`TVD_NO_SURVEY` without one).
  Information setters: `datum rkb 25 ft`, `ground level 12 m`, `water depth 350 m`, `drawing no <text>`, `drawn by <text>`,
  `title <text>`, `status <text>`.
  A bare number where a size is expected is read as inches when it matches a listed pipe size (within 0.002 in) in
  both unit systems, and the preview says so.
- Several commands per entry: new line, `;` or ` then `. A pasted description builds a whole well; the plan is
  applied as one undo step only when every line parsed — otherwise nothing is applied and each bad line is shown.
- Error codes: `EMPTY UNKNOWN_VERB UNKNOWN_ITEM AMBIGUOUS NO_DEPTH BAD_NUMBER BAD_UNIT NO_TARGET TVD_NO_SURVEY
  OUT_OF_RANGE` plus the engine's.

## 9. Page — `49-calc-schem.js` and the `WTS_schem_ext` modules

```
WTS_schem_page = { api(), state(), model(), load(M, reason), run(text) → plan result, commit(result, label),
                   select(ids), view(name), undo(), redo(), dropAt(item, md), test:{…} }
WTS_schem_ext.<key> = { key, order, slot:'rail'|'side'|'view:<name>'|'dialog'|'menu:<name>', title,
                        html(api) → string, bind(root, api), render(api, why), act(name, target, api), onModel(api, reason) }
api = { M(), ctx(), fmt, lib, sid(), setSid(id), sel(), select(ids, { add }), view(), setView(name),
        commit(opResult, label) → bool, preview(lines) / clearPreview(), run(text), flash(text, kind),
        open(key, arg) / close(), busy(fn), ui:{ esc, btn, field, table } }
```

- Layout ≥ 1100 px: toolbar (views, string tabs, undo / redo, zoom, View, File), command box, KPI strip, "fits
  the well" bar; then rail (library) | drawing | side (row panel / checks). 760–1100 px: rail collapses to a
  button. < 760 px: one column, rail and side as in-flow sheets, sticky toolbar.
- Undo / redo: page-owned stack of ≤ 50 model strings in memory; Ctrl/Cmd+Z, Ctrl/Cmd+Y, Shift+Ctrl/Cmd+Z on
  the page root when no field has the focus, and in the command box while it is empty or unchanged since the last change (17.7). Lost on reload and on a well switch (the house convention).
- Listens to `wts:unit-system-changed` (repaint everything, also on the 1,5 toggle), `wts:well-changed` (the host
  re-renders on a switch), `wts:project-new` / `wts:project-loaded`. Checks `#wsb_root` exists first.
- `window.calcSchematic()` re-renders `#wsb_res` from the stored model and publishes
  `WTS_state.schematic = { ok, strings, rows, tools, checksOpen, rev, td_ft, ts }`.

## 10. Sheet and exports — `WTS_schem_sheet`, `WTS_schem_io` (W2)

Paper A4 / A3 / Letter / Tabloid, portrait or landscape; frame with zones; title block from Client & Well Info
(read-only through the report model) plus `M.doc`; revision block; parts (drawing, row table, casing programme,
lines, rock legend, notes, open checks); continuation sheets for long tables. Outputs: PNG per sheet, drawing-only
PNG, copy to clipboard (with a fallback message), picture PDF (own minimal writer: one JPEG per page, ≤ 12 MP per
page), "Print…" on the web (vector, exact `@page` size), tally workbook (.xlsx) through `WTS_xlsx.build`, schematic
file (`.wsb.json`) export / import. File names from the well name and revision. Files save through
`saveBlobWithDialog` (host scope, guarded with `typeof`).

## 11. Assembly records — `WTS_schem_shop` (W2)

Numbered records in `M.asm`: name, size, rows (same row shape), items (part number, unique serial, measured
length, pre-drift pass / fail), make-up (by, date, torque minimum / optimum / maximum / applied per connection —
entered, never looked up), drift (rule from the pipe table or a special drift, against the smallest bore),
pressure-test steps, function tests, material, sign-off; states draft → released (locked, Rev A) → revised.
Print sheet A4 with a QR of record number + revision + fingerprint (`WTS_report.sha256`, first 16 hex). Insert
into a string as a group. Pictures: ≤ 6 per record, each re-encoded to ≤ 200 kB JPEG, kept in `WTS_store` area
`schem` with an own project module (`null` when empty, cleared on project New / Open).
A copy of a record starts without pictures (they show one physical assembly); a copy of a well keeps them.

## 12. Gates every lane meets

`node prism-build/smoke-test.js`; `node --check prism-build/.tmp/wts-main.js`; own `schem-*.test.js` files by full
name (`accept-test.js --file <name>.test.js`); and the sweeps that pick up a new route: metric sweep (UA10, no
imperial token or NaN in Metric), number format (F47-6), tagged inputs (US1), accessible names (a11y), UX
consistency (Notes box, export bar, verdict colours), sidebar rows, help content (guide or `GUIDE_PENDING` until
W3), names scan. Never the full suite in a lane. Real-browser checks (Playwright from the session's Chromium)
at 1440 px and 390 px for anything visual.

House trap: `tests/help-content.test.js` treats every Round-9 file whose text contains `key: '<route>'` as a source of
that route's help guide. A new file must never contain that text for an existing route name (casing, gaslift, tank,
fluid, help, wells, flare, choke …): pass catalogue keys as arguments or build the string. `schem-shapes` XS4 guards it.
Shared test files (`v5-names.test.js` FILES, `smoke-test.js`, `sidebar-nav.test.js`, `help-content.test.js`) are edited
by the lead only; a lane lists what it needs in its report.

## 13. Waves

- **W0 slice:** fmt, a 12-entry catalogue, model with `placeAt`, depth / radial map and SVG with eight symbols, a
  three-verb command subset, the page shell with the ext host, one sample, report markup, fixture + tests.
- **W1 engines (parallel):** L1 engine and checks · L2 catalogue · L3a drawing core · L3b symbols · L5 commands.
- **W2 page (parallel, on merged W1):** P1 shell and canvas · P2 library and row panel · P3 tally and well data ·
  P4 sheet and exports · P5 assembly records.
- **W3:** help guide and shots, integration review (code and real browser, GUI sweep desktop and mobile), fixes,
  perf baseline, release 6.0.

## 14. Wave 1 lane scopes (engines; pure code and tests, no page work)

Every lane: own files only (§3), own `schem-*.test.js` files, no fixture edit, no generated files committed.
A lane that needs something from another lane's file writes it in its report instead of editing that file.

### L1 — engine and checks (`49-calc-schem-model.js`, `49-calc-schem-checks.js`)

- Every operation of §4.2 with the §4.3 rule set, including `addJoints`, `group` / `ungroup`, `insertAssembly`
  (rows go in as one group in one result), `applyLayout`, `applyTemplate` (delegates to the catalogue's template
  function), `spaceOut` (pup combination from a given pup set that lands the string bottom on a depth; reports the
  remainder it cannot make up), `codes`.
- Casing programme: `addString` (casing, liner with a top below surface, tie-back, slotted section, a second weight
  section = another pipe run in the same string, a tapered string with a crossover row), ordering outer → inner,
  `updateString` (top, shoe through `setBottom`, hole, cement top, pipe spec with re-spec of its free runs),
  `removeString` (its perforations are reported, never left behind silently).
- Depth lists: perforations (no overlap, touching allowed, names P1… derived by depth), plugs and PBTD,
  reference marks, formations (touching neighbours stay touching when an edge is edited; split at a depth; delete
  gives the interval to a neighbour), lines (`linePath(M, id)` → length, rows passed, rows needing a feed-through,
  couplings passed), `protectors(M)` → per side and per channel count, mid-joint clamps, total to order.
- Tally: per-joint expansion (measured lengths or joint length with the remainder flagged), totals (joints, pups,
  length, weight in air from entered lb/ft with the count of rows without a weight).
- `stats`: all fields of §4.2. Buoyed weight uses the steel density 65.5 ppg (assumption, D8). Capacities through
  `WTS_tubulars.capacity / annularCapacity / displacement` (never a second copy of the constant). `fit` = for each
  packer-role row: the casing it sits in, that casing's ID and drift, clearance, distance above the shoe and above
  the top perforation.
- Fit verdict (own words, D8): `passes` (OD below the drift by ≥ `FIT_TIGHT_IN` 0.125 in, an assumption),
  `close` (below the drift by less), `tooWide` (OD ≥ drift or ≥ ID), `outsideRange` (a packer with entered
  setting range `setMin_in` / `setMax_in` that the casing ID is outside of), `noSize` (OD not entered).
- Checks (codes frozen in the fixture; each with plain text, the rows concerned and a fix where one is safe):
  `XOVER_MISSING` (fix: insert a crossover, placeholder length), `CONN_MISMATCH`, `TOO_WIDE`, `NOT_IN_CASING`,
  `OPENHOLE_IN_CASING`, `BELOW_TD`, `BELOW_PBTD`, `STRING_BELOW_SHOE` (fixes: land the string a distance above the
  top perforation or above the shoe — the distance is asked, default 30 m / 100 ft labelled as a default),
  `IN_PERFS` (string bottom inside a perforated interval, note), `ROW_NO_SIZE`, `ROW_NO_LEN`, `LEN_NOMINAL`,
  `LINE_NO_FEED` (fix: set the feed-through count), `FEED_NOT_SET`, `VALVE_NO_LINE` (fix: add the line the tool
  needs), `NIPPLE_ORDER` (entered bores must not grow downward), `HANGER_NOT_TOP`, `END_NOT_LAST`, `FLOAT_POS`,
  `CASING_ORDER`, `HOLE_TOO_SMALL`, `CASING_TOO_BIG` (inner pipe body OD against the outer drift; says that
  coupling ODs are not checked), `TOC_BAD`, `LINER_LAP` (gap = error; lap shown as a number, no threshold),
  `PERF_NOT_CASED`, `PERF_ORPHAN`, `DUAL_STAGGER` (fix: move the short string's valve one joint down),
  `DUAL_FIT` (sum of entered ODs against the casing drift), `DUAL_LAND` (fix: land the short string in the dual
  packer), `SERIAL_DUP`, `REF_MISSING`, `INFO_MISSING`. `M.ignore` hides dismissed keys; `checks` returns them with
  `ignored:true` when asked.
- Revisions: `rev.next` (A … Z, AA …), `rev.issue` (statuses Draft / For review / Approved / As built; a label used
  before is refused; stores a compact snapshot; snapshots kept for the last 3 issues), `rev.diff` (rows, strings,
  perforations, plugs, lines, formations: added / changed / removed; helper pipe splits are not counted as changes
  when the pipe spec is unchanged), `rev.restore(M, rev)` (the snapshot becomes the current model, one result).
- Well Performance hand-off: `wp.importFrom(M, wpModel)` and `wp.exportTo(M)` (≤ 10 rows per the well model's own
  rules; the page does the write and applies the D9 refusal). `ctxFromSurvey(rows)` → `{ tvdAt, incAt }` through
  `WTS_wellbore.surveyMC`.
- `WTS_methods.register` rows, status `assumption`: buoyed weight, fit verdict thresholds, protector count rule.
- Speed: `depths` on a 300-row string under 1 ms; any single operation under 5 ms.

### L2 — catalogue (`40-calc-schem-lib.js`)

- About 150 entries in the 23 categories of §5, each with `abbr`, synonyms (short forms, plural, common
  misspellings are NOT listed — the matcher handles those), a symbol key from `SYMBOL_KEYS`, `roles`, a placeholder
  length, the extra `fields` its row panel shows (for example: packer — setting method, setting range, feed-throughs,
  rating; subsurface valve — type, rating; nipple — profile text, seal bore; mandrel — valve type, port size; screen —
  gauge text; pump — stages / power as text; test tools — operating method as text) and `endOfLine` where a line
  kind may end at it. No numeric defaults except the placeholder length (D7). States are a row property
  (`state`), not separate entries.
- Well-testing category in depth (the app's own field): tester valve, circulating / reversing valves, test packer
  (cased hole and open hole), safety joint, hydraulic jar, slip joint, gauge carrier, sampler carrier, drill collars,
  tubing-conveyed guns with firing head, gun release, shock absorber, debris / ported sub, radioactive marker sub,
  retainer valve, lubricator valve, subsea test tree, fluted hanger, surface test tree.
- Casing layouts (own names, pipe from `WTS_tubulars` only, a conductor above 20 in carries an OD and a blank ID),
  each as a function of a few depths with metric defaults on round metres and imperial defaults on round feet.
- String templates as functions `(M, sid, { bottom_ft, … }) → rows` that fit a bottom depth: tool lengths never
  change, pipe runs take up the difference. At least: natural flow, gas well with a permanent packer, gas lift
  (mandrel spacing illustrative, said so), electric pump, rod pump, stand-alone screens, two-zone with interval
  valves, dual strings, water injector, velocity string, cased-hole test string with tubing-conveyed guns,
  open-hole test string, test string with surface read-out. `fits(template, M)` says why a template does not suit a
  well (size against the innermost casing).
- Samples: eight whole wells with own neutral names and numbers (four authored on round metres), one of them a
  deviated well that reads TVD from a survey carried in the sample's `ctx`, one dual, one test string.
- Rock types (about 28 in groups, each with a pattern key and a plain description of the pattern for the drawing lane).
- `find` / `search`: all words must match the start of a word of the name, a synonym, the category or the abbreviation;
  size words are ignored for matching and returned as a size hint; edit distance 1 for words of five letters or more
  comes back as `how:'fuzzy'`.
- Device library (`userLib`): kept assemblies and own templates in `wtspref_schem_lib` (≤ 60, each ≤ 20 kB), export
  to and import from a small JSON file with a version; same-name import asks before replacing (returns a `conflict`).
  An alias memory for pasted tally names (name → kind, ≤ 200).

### L3a — drawing core (`49-calc-schem-draw.js`)

- Columns: depth ruler (MD, and TVD beside it when `view.tvd` and a survey exist), row numbers, rock column, shoe
  labels with dotted leaders, the well, tool labels. Break marks on shortened intervals; the heading text says which
  convention is drawn. `true` scale is linear.
- The well: casing walls per string (one colour per nesting rank), tapered strings drawn narrower below the
  crossover, shoes, cement band from cement top to shoe, hole wall, open hole to total depth, under-gauge plug-back,
  perforation marks by status (open / squeezed / planned), plugs (bridge plug, cement plug, retainer, sand fill,
  PBTD line, fish), reference marks, formation tops across the well as faint lines.
- Strings: any number of inner strings; two side by side for a dual completion (the inactive one dimmed when
  `o.sid` is given); pipe as two wall bands with a collar tick at each joint top when the band is tall enough;
  symbols through `symbol(key, g)`; group brackets with the group tag; row codes.
- Lines and cables beside the string from the top to their end row, one colour per kind, on their side, with
  protector ticks; a clear mark where a line passes a tool that needs a feed-through.
- Surface: datum line with its name and elevation, ground level or seabed and water depth when set, the surface
  equipment of `M.surface` above the datum with one casing head per casing string.
- Labels: modes tools / all / off; second line per `line2`; de-collision; leaders; selected rows outlined; diff
  marks (added green, changed amber, removed red with the name struck through) and a pending-revision triangle;
  barrier colouring when `view.barriers` (primary blue, secondary red) with a small legend.
- `compact` report figure (no rail columns that do not fit, larger type), `o.height`, zoom, both themes,
  `legend(M, o)` (rock types and line kinds in use) for the sheet, `probe(M, ctx, md)` → what is at a depth (strings,
  row, casing strings with cement yes / no, formation, TVD, inclination) for the page's depth probe.
- Rock patterns as SVG pattern defs keyed by the catalogue's pattern keys (`o.uid`-prefixed ids).
- Speed: 300 rows under 60 ms in node; output size for the eight samples reported in the lane report.

### L3b — symbols (`49-calc-schem-sym.js`, `49-calc-schem-sym2.js`)

- All `SYMBOL_KEYS` as functions on shared primitives (body with bore, swell, taper, hatch, slips, element,
  ports, spring, flapper, ball, pocket, mesh). Each stays inside `[cx − rc, cx + rc] × [y0, y1]` (surface
  equipment may be wider and says so in `SYMBOL_INFO[key].wide`), declares `minH` and whether it reaches the
  casing (`seals:true` for packers, plugs, hangers), reads `g.state` (open / closed, set / unset, live / dummy)
  and both themes, and draws its inner bore clear so pipe continuity reads through it.
- Recognisable at a glance (own drawings): hanger = wide landing shoulder; nipple = thick wall with profile
  grooves (no-go adds a shoulder); subsurface valve = flapper with a control port; sliding sleeve = wall ports and an
  inner sleeve; side-pocket mandrel = offset pocket with a valve; gauge mandrel = side carrier; packer = element
  stack and slips reaching the casing; seal assembly = seal stack on a stinger; swell packer = long sleeve; screen =
  jacket over base pipe; bridge plug = bore closed; pump = stage stack, intake, protector, motor; crossover = taper;
  entry guide = bevelled or belled end; tester valve = ball valve; guns = charge marks along a carrier; jar = spline
  and mandrel; and so on for every key.
- `gallery(theme, o)` → one SVG with every symbol at three sizes and its key, for review and for the help guide.
- Tests: every key returns a non-empty fragment without NaN at tiny, normal and huge boxes and with `ri` 0; bounds
  respected (parse the numbers of every path); deterministic; no ids without the `uid` prefix.
- The lane looks at its own gallery in a real browser (both themes) and iterates until a completion engineer would
  recognise each symbol.

### L5 — typed commands and text readers (`49-calc-schem-cmd.js`, `40-calc-schem-fmt.js`)

- The whole grammar of §8 with previews in display units that name everything that moves, asked and achieved depths,
  assumed units, and "did you mean" confirmations. Ambiguity is always a question, never a guess. Nothing is applied
  when any line of an entry fails.
- Forgiving input: filler words (please, a, the, new, one), verbs before or after, "at", "@", "to" (for strings and
  casing), numbers with spaces or the app's group separators, glued units, capital letters, trailing full stops,
  a missing "at" when the phrase is exactly `<item> <depth with a unit>`. Never drop a number silently: a number
  that was not used makes the line an error that says which number.
- `describe(M, env)` → the current well as command lines (so a description can be copied, edited and re-applied);
  `complete(text, env)` → suggestions for the box; `EXAMPLES`, `HELP`.
- Text readers: `readTable(text, env)` for a pasted tally (tab, semicolon, comma or runs of spaces; a header row
  detected when the first row has no number where numbers must be; units from headings and from cells; fractions;
  decimal comma detection through `WTS_import.detect` with the app setting as fallback; "78 jts" style counts; depth
  columns kept for a cross-check; unknown names returned for a kind picker), `readTops(text, env)` for formation tops
  (name, top, optional bottom and rock in any order; a typed unit is honoured; equal or reversed tops are errors),
  `readJoints(text, env)` for a list of measured joint lengths.
- At least 250 phrase cases in the lane's own test (both unit systems, decimal comma on and off, every verb, every
  reference kind, typos, ambiguities, refusals) and a fuzz test: random text never throws and never returns a plan
  that changes the model without `ok:true`.

## 15. Wave 2 lane scopes (page; each lane owns its files of §3 and registers through `WTS_schem_ext`)

The shell lane (P1) may add to the `api` of §9 but never rename or remove; the module lanes use only what the
fixture lists. Every lane tests through the harness and checks its work in a real browser at 1440 px and 390 px.

### P1 — shell and canvas (`49-calc-schem.js`)

- Toolbar: views; string tabs (every casing string and inner string, the active one marked, a "+" menu to add a
  string, liner, tie-back, open hole or a second tubing string); Undo / Redo with the step named in the tooltip; zoom
  (whole well, 25–200 % steps, Ctrl + wheel, pinch); Keep depths switch; theme; View menu (labels, second line, shoes,
  marks, rock, numbers, TVD ruler, barriers, scale); File menu (new, start, examples, schematic file, the export
  entries that P4 registers); full screen (FEATURES.fullscreen; fixed overlay with a safe-area rule and a test).
- Command box: preview list, a dashed line with a depth tag on the drawing for placements, Enter to preview and
  Enter again to apply (Ctrl / Cmd + Enter applies and keeps the text), ↑ / ↓ recall of the last 20 entries, a "?"
  popover from `WTS_schem_cmd.HELP`, example chips, a message strip after every applied change that says what moved
  and offers Undo.
- KPI strip (total depth, string bottom, deepest shoe, tools, lines, open checks — clicking the checks count opens the
  list) and the fit bar (a string-bottom field that lands the string through `setBottom`; each packer's casing,
  clearance and verdict; distance above the shoe and the top perforation).
- Drawing: select by click or tap; Shift-click range, Ctrl / Cmd-click toggle, a select mode for touch; keys
  (arrows, Delete, Ctrl + A, Ctrl + D, Alt + arrows to move, Enter to open the row panel); drag a row by its grip or
  after a long press to ANY depth (exact placement, asked and achieved shown) or between rows; drop from the
  library; Esc cancels; a context menu on right-click, long press and the "⋯" button (P2 registers its items).
- Depth probe: hover on a desktop, a probe mode on touch → MD, TVD, inclination, what is in the string, casing
  strings and cement, formation at that depth (`WTS_schem_draw.probe`).
- Side: checks list by severity with fix, dismiss and "show dismissed"; build checklist with the next step.
- Empty model: a start panel (from the casing, from the string, from a test string, describe it, example wells,
  import from Well Performance, open a schematic file, assemblies); P3 registers the wizards as dialogs.
- Report blocks of D11, `WTS_state.schematic`, events, unit and number-format repaint, storage-full message, the
  undo stack, redraw under 50 ms for the samples, no panel re-render on pointer move.

### P2 — library and row panel (`49-calc-schem-ui-lib.js`, `49-calc-schem-ui-row.js`)

- Rail: quick buttons (tubing, packer, valve, mandrel, screen, lift, test tools, assembly, template, line) and the
  full library (categories, search with synonyms / sizes / "did you mean", recently used, a symbol thumbnail per
  entry). Click = insert below the selected row (at the string end when nothing is selected) in the current mode;
  drag = place at a depth; on touch a tap opens "below row n / at depth…". A casing tab shows the entries whose
  `roles` include casing.
- Kept assemblies (save the selection, ghost preview with top and bottom depth, insert as one group) and string
  templates (apply to an empty string, or replace after a confirm that lists what goes and what stays); device
  library with export and import.
- Row panel: head (code, name, MD and TVD range, previous / next); actions (up, down, duplicate, group, delete,
  move to depth); fit card (the casing it is in, clearance against drift and ID, verdict in the words of L1, the
  OD | drift | ID gauge); Size (pipe: size-and-weight list from `WTS_tubulars` plus other; OD, ID, length, joints ×
  joint length, seal bore, rating); Make-up (grade list from `WTS_wp_integrity.GRADES` plus free text, connection
  as free text with suggestions, top and bottom end, weight, feed-throughs); the entry's own `fields`; state;
  barrier; label (shown or not, note ≤ 80 characters); note; lines through this row; protectors (per pipe run:
  every coupling / ends only / none, channel type, mid-joint clamps); measured joints (paste a list); group.
- Fields commit on Enter, Tab or leaving; a refused value stays marked with one plain reason and Esc restores;
  typed units and fractions are accepted; bounds are sane (OD > ID, length > 0, upper limits).
- Row menu: copy, paste below, duplicate, insert below…, move up / down, move to depth…, save as assembly…, group /
  ungroup, barrier, delete. Row clipboard in memory, and as text on the system clipboard where allowed.

### P3 — tally and well data (`49-calc-schem-ui-tally.js`, `49-calc-schem-ui-well.js`)

- Tally view: an even grid of the active string (number, code, name, OD × ID, length, top, bottom, TVD, joints,
  cumulative length, group; optional maker / part number / serial number columns); edit in place (Enter commits,
  Tab moves on, Esc cancels); totals (joints, pups, length, weight in air and buoyed, protectors to order); expand
  a run joint by joint; re-order by grip and by buttons; selection in step with the drawing; copy the table.
- Paste a tally: text box and paste button; modes replace the string / insert below a row / fill maker, part and
  serial numbers onto existing rows; a read-out table with computed top depths, recognised kinds, a kind picker for
  unknown names ("apply to all the same", remembered in the device library), units read from headings and cells,
  the decimal mark that was assumed, pasted depths compared with computed ones; nothing is applied while a row
  needs attention.
- Well data: depth reference (datum, name, elevation, ground level, water depth, offshore), casing table with
  live validation that lists every problem at once (name, kind, size with a fit mark against the string it runs
  through and a "usual next size" hint, weight, ID, drift, grade, connection, top, shoe, hole, cement top), open
  hole, an add menu (another weight section, crossover to a smaller size, liner with a lap, slotted liner, open
  hole, a string inside or around), perforations (top, bottom, shot density, phasing, status, name), plugs and
  PBTD, formations with paste, split and merge, reference depths, lines (kind, name, end row limited to suitable
  tools with the reason shown, side, protectors; length, rows passed and feed-through state computed), surface
  equipment.
- Start wizards as dialogs: from the casing (layout cards with a live sketch → depths → tubing choice with the
  reason a template does not suit), from the string (size and weight → depth → template or bare pipe), from a test
  string, describe it (multi-line box with a live preview), import from Well Performance, examples. Metric mode
  starts from round metres.
- Well Performance buttons: import, and send with the D9 refusal.

### P4 — sheet and exports (`49-calc-schem-sheet.js`, `49-calc-schem-io.js`, `49-calc-schem-ui-sheet.js`)

- Sheet engine: paper sizes and orientation; frame with zones; heading with the depth convention; title block
  (well, field, operator, client, rig, country, drawn / checked / approved, date, revision and status, drawing
  number, depth unit and datum, sheet n of N, the client logo when one is set); revision block (last three and a
  pending mark); well data box; tables (string or strings, casing programme, perforations, plugs, lines and cables
  with feed-through and protector summaries, formations with the rock legend, revisions, notes with the open
  checks or "none open", the placeholder-length caution and the survey note); the drawing cut at a row boundary when
  it does not fit; continuation sheets; type never below a minimum size. Sheet settings live in `M.sheet`.
- Sheet view: read-only pages with the controls, fit to width, page count.
- Outputs: picture PDF (own writer, one JPEG per page, ≤ 12 MP per page), Print… on the web (vector, `@page` size),
  PNG per sheet, drawing-only PNG (white, labels optional), copy the drawing (with a fallback message), tally
  workbook (.xlsx) with sheets Tally, Casing, Lines, Perforations, Formations, Checks, Information and a picture
  sheet, tally CSV, schematic file export and import (version check, validation, never applied when invalid).
  File names: well name slug + revision + kind. iOS through the share sheet.
- Typed commands `export pdf | png | workbook`, `paper a3 landscape`, `print` (hooks into `WTS_schem_cmd`).

### P5 — assembly records (`49-calc-schem-shop.js`, `49-calc-schem-ui-shop.js`, `40-calc-schem-qr.js`)

- Records list (number, name, size, state, revision, length, items) with new / copy / delete (a delete asks).
- Record editor: the same row operations and command box on the record's own rows; items table (number, tag, name,
  OD × ID, entered and measured length with the difference, part number, serial number unique in the record and
  across the well's records, pre-drift pass / fail, own drift); "use measured lengths" as one step.
- Steps Items → Made up → Drifted → Tested → Released with their rules shown; cards: make-up (by, date, thread
  compound, per connection minimum / optimum / maximum / applied torque with an out-of-range mark and "copy the
  range to the others"), drift (standard from the pipe row's table drift, or a special drift; against the smallest
  bore; post-make-up result), pressure tests (steps with name, side, pressure, hold time, end pressure; drop shown
  in the unit and in %; an optional acceptance limit the user sets), function tests, material (tools only),
  pictures and certificates, notes, sign-off.
- Release (asks who and in what role; lists open steps; locks the record; one journal entry), revise (next letter,
  earlier releases listed and viewable), device templates, print sheet (A4: header with the QR, key figures, items,
  make-up, drift and tests, sign-off lines, notes, a small drawing with numbered balloons, a picture page),
  workbook (.xlsx, a form sheet and an item list), put into a string as a group, "differs from its record" with
  re-sync.
- `WTS_qr.encode(text, { ec:'M' })` → module matrix; `svg(matrix, size)`; verified by decoding in development (the
  decoder is a scratch tool, never a dependency).
- Pictures per D3 behind `FEATURES.pictures`.

## 16. Wave 3

Help guide `schematic` in `48-calc-help-production.js` (parts for the drawing, typed input, tally, well data,
sheet, assembly records; tasks; search words), screenshots through `help-shots.js` recipes, caps raised by the
measured need and recorded. Integration review: code review by dimension, real-browser flows on desktop and phone,
`gui-sweep.js --route schematic` desktop and `--mobile`, the ship-hidden rule for anything that fails. Then the
perf baseline (own commit), release notes v6.0, versions, records, full gates, merge, deploy.

## 17. Wave 0 decisions (lead, 2026-12-21)

The Wave 0 engine step recorded deviations D-a … D-k in the fixture header. Accepted as written, except:

- **D-f** (where freed length goes) follows §4.3 v2: the free pipe run directly below the gap, else directly above,
  else the nearest free run below (rows between slide up, `SLID`), else the rows below move up (`PUSHED`). Never a run
  further above.
- **D-g** (`setBottom` removing the last run): v2 applies — a free run that would become shorter than `EPS` gives
  `WOULD_CUT`; the page offers "remove the bottom rows" as a separate, explicit action.
- **Roles**: the engine does not refuse a row on the "wrong" kind of string; check `ROLE_MISMATCH` (note) says so.
- **Codes**: `STORAGE` joins the error codes (a device write that failed); `ROLE_MISMATCH` joins the checks.
- **TVD**: "at X tvd" takes the first measured depth, from the top, at which the survey reaches X.
- **Plug / mark ids**: plug `k…`, mark `m…` as built.

### 17.1 The v2 amendment of the Wave 0 slice (lead, 2026-12-21; fixture `schem-3`)

The engine, the command box and the page now follow §4.3 v2. The fixture header records D-p … D-u; in short:

- **Notes** are `{code, text, ids, by_ft}` (`SHAPE.noteKeys` per code). A note names every row it lists as "Name (row k)", in
  pieces under 300 characters; the page shows every note after a change and in the command preview.
- **Who moved**: `PUSHED` lists the rows at the end of the string that moved with its bottom (in mode `push` every row that moved,
  also a row between two deleted blocks, PL-96; an empty list when only the bottom moved); every other row that moved is `SLID` (also
  the rows `moveBy` passes). A row is compared, as it stands before rule 8 merges runs, with where it was before the operation: a run
  that moved and then took in the run below it is named with its own move (PL-97, PL-99); one that merged into a run that did not move
  is not (PL-98). `TOOK`
  names a run that gave length for an add or a longer row (the lower part of a split run too, when it stays). The run that takes up a
  removed length is not named.
- **Modes**: `opts.mode`, else `view.keep` (Keep depths, on by default). `deleteRows` keeps `keepDepths` as a synonym. `moveTo`
  keeps depths whatever the mode (§4.3: remove, then place); `moveBy` and `setBottom` have no mode. A new joint length keeps the
  row's length and recounts the joints.
- **Model**: `surface` (null), `view.keep` / `numbers` / `tvd`, `asmNext` (1), read with their defaults and never written back on a
  read. `codes(M)` is built (catalogue `abbr`, else the initials of the entry name, numbered per string).
- **Page**: a "Keep depths" toggle in the toolbar (one undo step; disabled while nothing is drawn, as the theme).
- **Gate**: `schem-shapes` XS5 (integration) checks the wave-1 half of the API table; it fails until every Wave 1 lane has landed.
- **Open**: rule 2 on a tapered string adds pipe of the string's `pipe` spec below a smaller last run (PL-64, read literally);
  codes are unique within a string, not across the well; `surface` has no setter in the operation list yet.
- **Review of the amendment (2026-12-21)**: findings F1 (a run that moved and then merged was not named) and F2 (a perforation with
  a negative end survived one `normalize` pass and was dropped without a word by the next) are fixed in the engine. F3 is settled by
  §4.3's own words: mode `push` gives and takes nothing, so every row it moves is `PUSHED` (D-a; PL-96). Rule 2 reads as D-b, accepted
  in §17: the last ROW is lengthened when it is a free run of `S.pipe`'s spec, and a string that ends with a tool, a measured run or
  another size gets a new run of `S.pipe` below it (PL-05, PL-08, PL-64), while `setBottom` moves a trailing tool down with the bottom
  (PL-38, PL-39). The fixture gained PL-96 … PL-100 and base P14 (VERSION stays `schem-3`).
- **Waiting for the lead** (amendment decisions that §4.3 does not settle; the fixture pins each, so a change is a fixture change):
  (1) `TOOK` is dropped when the run that gave merges with the row the operation put in: adding the string's own pipe into a run of it
  in Keep depths changes nothing and says only `MERGED` (PL-29, PL-81). (2) The rows `moveBy` passes are `SLID` (PL-94, PL-97).
  (3) A shortened row's gap is below it; the run above the edited row is never "directly above the gap" (PL-85, PL-88, PL-89).
  (4) `WOULD_CUT` lists the rows the new bottom would cut through or leave below it, above the rows that move with the bottom: enough
  for the same `setBottom` to succeed once they are removed, not the fewest; proposed as the list the page's "remove the bottom rows"
  acts on (PL-36, PL-37, PL-40, PL-42). (5) A run exactly as long as the item: the lower part of a split is used up (rule 3, PL-11);
  a separate run below a boundary is not longer than the item and does not give (PL-61). (6) `setBottom` on a string with no free run
  lengthens with a run of `S.pipe` after the last pipe run and refuses to shorten (PL-42, PL-43). (7) `PUSHED` with an empty list when only the bottom
  moved (PL-19, PL-28, PL-45, PL-79, PL-82). (8) The run that takes up a removed length is not named (PL-44, PL-47, PL-70, PL-71,
  PL-85). (9) Whether rule 2 should keep a trailing end tool last (check `END_NOT_LAST` comes in wave 1).

### 17.2 Lead answers to §17.1 (2026-12-21)

- (1), (2), (3), (5), (6), (7), (8): confirmed as built and pinned.
- (4): confirmed; the page's explicit "remove the bottom rows" action (wave 2, P1) removes exactly the `WOULD_CUT` rows in one undo step,
  after a confirmation that names them, then repeats the `setBottom`.
- (9): **changed in wave 1 (lane L1, fixture edit at the wave-1 merge)**: rule 2 keeps the string's end assembly last. When the string
  ends with one or more end items (catalogue entries whose symbol info says `end: 'bot'`, plus `shoe`, `guide`, `bullplug`, mule-shoe and
  float equipment on casing), the added pipe and the item go in ABOVE those end items, which move down with the new bottom (`PUSHED`
  names them). A string that ends with any other row keeps D-b.
- `normalize` reports every repair as a fix (plug or formation bottoms not below their tops, invalid perforation status, negative shot
  density or phasing, invalid line side, clamp or channel); nothing is changed without a fix entry (lane L1).
- The integration-only test XS5 fails until every wave-1 lane has landed: `wsb/int` reaches Dev / master only after the wave-1 merge.

### 17.3 Owner request (2026-12-22): Simple view and True view

Two drawing views, switched in the toolbar (`M.view.mode: 'simple' | 'true'`, default `'simple'`):

- **Simple** — the schematic as built so far: a vertical section, shortened pipe intervals with break marks, symbols at
  legible sizes, MD (and optionally TVD) rulers.
- **True** — the well drawn along its real path: the vertical section (horizontal displacement against TVD, equal scales) from
  the survey through `WTS_wellbore.surveyMC` / minimum curvature (survey from the schematic's own `M.survey`, else imported from
  the Well Performance model), each casing, open hole, cement, tubing and tool placed at its MD along the curve, drawn to scale
  lengthwise (no break marks), with an exaggeration factor for diameters (shown on the drawing), kick-off / build / hold / drop
  annotations, inclination labels, TVD and departure axes, an optional plan-view inset (north / east), formation tops as
  horizontal TVD bands, and tool symbols as compact markers along the path with the same labels and selection as Simple.
  A vertical well in True view is a straight, to-scale stick. No survey → True view says so and draws vertical.
- Both views come from the same model and selection; typed commands and edits work in both; reports and the drawing sheet
  can include either or both (sheet option). The survey editor (paste MD / inclination / azimuth, import from Well
  Performance) is part of Well data (wave 2, P3); the True-view renderer is a wave-2 lane (49-calc-schem-true.js,
  `WTS_schem_draw.trueView(M, ctx, o)`).

### 17.4 Record of the wave-1 merge (integration, 2026-12-22; fixture `schem-5`)

Lanes L1, L2, L3a, L5 and TV run together on `wsb/int`. Decisions recorded here:

- **Float equipment on casing (17.2 (9))** is read as the whole **shoe track**: on a casing string the end assembly runs from the uppermost
  float or landing collar (catalogue `floatEq`) when only float equipment, end items and pipe runs lie below it. Rule 2 and `setBottom` keep it
  last and change the last free run above it. Limit: any other tool inside the track (a centralizer row between collar and shoe) stops the walk.
- **`KIND_SET`**: `applyTemplate` makes a tubing string the template's kind when the template is for a work string and the string is production
  tubing, or the other way round (long / short stay); the note names the string.
- **Slotted liner and open hole**: a slotted liner does not case the hole. Checks and drawing let the open hole start at the deepest shoe that is
  not a slotted liner.
- **Under-gauge plug-back is not built** (section 14, L3a "The well"): the model has no field for a second, smaller diameter below a plug-back.
  Wave 2 must not assume it. It needs an open-hole diameter on the plug or a second open-hole section first.
- **End items**: the catalogue entry's own `end` wins over its symbol info (one symbol serves the tubing hanger, the fluted hanger and the mudline
  hanger). A kind without an entry still asks the symbol info.
- **Velocity string**: `FEATURES.velocityTemplate` is false. `WTS_schem_lib.templateKeys()` leaves the template out, the command box does not name, read or
  suggest it, and `applyTemplate` refuses it (`BAD_KIND`). Reason: a string inside another string has no drawing yet. Pages list templates only
  through `templateKeys()`. To be named in the release record (D12).
- **Survey**: one reader. `WTS_schem.surveyRows` holds the one rule for a blank azimuth (the inclined station before, else the first one below, else
  north) and `ctxFromSurvey` is the only caller of the minimum-curvature code; the True view reads `ctx.path` or calls the same function, and what the
  survey reader assumed (rows not used, tie-in, blank azimuths) travels on the path, so the drawing states it either way. `op.setSurvey` refuses a
  bad row with its index (`error.row`); only `normalize` of a stored record repairs. `ctxOf(M)` is the ctx for every engine; the page makes it once
  per stored model.
- **rev.diff** lists the survey as one item, type and id `survey`, without depths. A full survey (2,000 rows) in the model and in three snapshots can reach the
  400,000-character limit: `rev.issue` then refuses with `TOO_BIG` and says so.
- **Commands**: "at X tvd" goes through the survey of the model when the caller gives no `ctx.tvdAt`; "true view", "simple view", "plan view on | off".
  A survey is not typed: `describe` names it in `left`. Surface equipment and lines (catalogue `roles: []`) are no rows: a typed one is refused with
  the way that works. A name that ends in s by itself ("the drill collars") with several matches is a question, not a plural. `describe` writes the pipe
  below an end item or a shoe track as its own line, because rule 2 would add it above.
- **Page**: the toolbar has a Simple | True switch (`view.mode`, one undo step). A press more than 24 px from the well has no
  depth in the True view. (Changed in wave 2, section 17.5: a tool is dragged along the path too, and the report shows the drawing chosen for the sheet.)
- **True view at a given width** keeps to that width on every sample at 358, 500 and 760 px (≤ 6 px over): names are cut first, never below the widest
  second line; on a phone a depth range writes its unit once and a vertical well's bottom label is one depth. The whole box of a label takes the press.
- **Names beyond the fixture**: `WTS_schem.endAssembly(s)` (rows of the end assembly); survey warning `SURVEY_NO_AZIMUTH`; `WTS_schem_lib.fits()` codes
  `TOO_DEEP` and `NOT_OFFSHORE`; the retrievable and permanent bridge plugs, the cement retainer, the whipstock and a lost tool now end a string (entry
  `end:'bot'`).
- **For the lead**: in D-4's True view the sample's mark and the path note both say "Kick-off point" at one depth.
- **Lane L2's question on e5**: a short string whose latch reaches into the top of the dual packer is landed (`DUAL_LAND` is not raised).

### 17.5 Record of the wave-2 merge (integration, 2026-12-22; fixture `schem-6`)

Lanes P1 to P5 run together on `wsb/int`. Test file of the seams: `schem-int-w2.test.js` (IX1 to IX11).

**Switched on**: `sheet`, `shop`, `pictures`, `qr`, `fullscreen`, `wpSend`. Each was used end to end on the merged page in Chromium at 1440 x 900 and 390 x 844
(`wpSend` at 1440 only, with the refusal while integrity ratings exist; pictures at 1440 only).

**Hidden, to be named in the release record (D12)**

- `velocityTemplate` false: a string inside another string has no drawing (17.4).
- `WTS_schem_shop.iosPics` false (**switched on in 17.6**): the iPhone / iPad app shows the pictures of a record and does not offer to add one. It needs a camera-use text in the
  app's Info.plist first (the file chooser offers the camera).
- `SERIALS_IN_STRING` false (assembly records): the serial numbers of an assembly stay on its record and are not copied to the rows of the string, because the
  check `SERIAL_DUP` would count one part twice. The page says so.

**Contract changes** (fixture note D-ab): `view.exag`, `sheet.views`, `sheet.survey`, row field `maker`; `applyFix(M, check, { fmt })`; `WTS_schem_page.api()` gains
`mode`, `checks`, `reveal`, `openRow`, `fill`, `rail(on)`, `drag.over / end / done`; a view module may say `solo: true` (the shell hides what acts on the strings) and
`cmd: '<id>'` (the box the "/" key goes to). A record without the new keys reads with the defaults, without a repair.

**Decisions**

- **True view**: a tool is dragged along the path as in the Simple view, and the library shows the same line there.
- **Report figure**: the drawing or drawings chosen for the sheet (`sheet.views`), else the view the model is in.
- **Maker**: the pasted maker, the row panel, a typed `maker ...` and the tally files use the one row field `maker`; `equip` is "Type or model", a column of its own.
- **Example wells** replace the strings and keep the issued revisions and the assembly records of the well. *New* clears everything; Undo brings it back.
- **Send the strings**: the well model holds one flow path, so of two inner strings side by side only the deeper one is sent and the other one is named. The
  question before sending holds for the schematic it was asked for.
- **Messages**: an answer or a refusal whose place is scrolled out of sight stays under the toolbar until it is closed or replaced. The message of a change does
  not, so it never covers the fields being worked on.
- **Commands**: `export pdf | png | workbook | csv`, `save as pdf` and `print` act at the first Enter, inside the key event (print window, clipboard).

**Deviations and limits**

- Not built (section 15 P2): protectors "ends only" and channel type per pipe run; a switch per row that hides its label.
- *(changed in 17.6, L-1)* A revision's snapshot does not hold the client and well details of Client & Well Info, though the sheet prints them: a later change there is not marked. Open
  question for the lead.
- `rev.diff` does not compare the depth reference, open hole, reference depths, surface equipment, title block or dismissed checks; `WTS_schem_sheet.changes` adds them, and the
  sheet and the workbook use that.
- Undo restores the whole stored text, so a release taken back by Undo is issued again as Rev A with another fingerprint; the journal keeps both entries.
- *(changed in 17.6, L-5)* Changing an item after a drift or a pressure test does not mark that result as out of date.
- *(changed in 17.6, L-6)* The model accepts a row of any positive length (a row of 3e8 ft was accepted); typed commands and assembly records stop at 60,000 ft.
- The PDF holds one picture per sheet: its text cannot be searched. *Print* gives vector lines.
- The sheets are rebuilt on every change while the Sheet view is open (about 0.8 s for example D-4 with both views on A3, up to 3.7 s for a survey of 2,000 rows).
- A text still being typed in a field is dropped when another schematic takes the place of the one shown (load, project, well switch, an outside write): it is
  never stored on a row of the new one with the same id.
- *(changed in 17.6, L-3)* A value refused in the row panel can still disappear without a word when the press that leaves the field changes the same row (read in the code, not tested).
- The survey and start dialogs drop their unfinished drafts on a unit switch (kept as built).
- *(changed in 17.6, L-4)* A project saved in the first moments after start, before the picture store has loaded, lists its pictures as missing.
- Without IndexedDB, pictures last only while the page is open; the view says so.

**Checked in the test harness only**: tally paste in fill and insert-below mode, joint lists, formation split and merge. **At 1440 px only**: pictures, the print sheet and workbook of a record,
sending to Well Performance.

**Not run**: cloud save with pictures, WebKit, a real iPhone or iPad (share sheet, picture copy, pinch), opening the workbooks in more than one spreadsheet program, the full test suite, the GUI sweep.

### 17.6 Review record (2026-12-22)

Every finding below was reproduced first, then fixed at its cause. Tests: `schem-review.test.js` (RW1 to RW18), `schem-p2-row` PR11, `schem-p5-page` SU2 / SU7,
`ios-native`. The fixture `_schem-shapes.js` (`schem-6`) is unchanged.

| Finding | What was wrong | What it does now | Test |
|---|---|---|---|
| words-01, -08 | "9-5/8 casing shoe at 2650 m" did not move the shoe | The end of a casing string: "SIZE casing / liner shoe at D", "liner top at D", "move the liner top to / up / down". No size and no liner is a question. "add float shoe" is still the item | RW1 |
| words-02 | An item went on whatever string was active | The string is chosen by the roles of the catalogue item: the current one, else the only one that fits, else a question; none is an error. "on STRING" is obeyed | RW2 |
| words-03 | A cement top went to a string that does not reach that depth | The current casing only when the depth lies in it, else the string that covers it; a top outside a named string is refused | RW2 |
| words-04 | "move the packer up 20" moved 20 rows | A bare number after a name is a question ("20 m or 20 rows?"); "row 5 up 2" keeps rows and refuses past the end; the preview gives the old and the new depth | RW3 |
| words-05, -09, -11 | Common string phrases were not read or used mixed units | From and to share one unit; size first or last, csg / tbg, "set at", "D1-D2", "8-1/2 hole to D"; strings found by size and kind; a hint for drill pipe | RW4, RW6 |
| words-06 | With the decimal comma, "2.500" was read as a length | "2.500" and "2550,2560" are questions; the described text can be read back | RW5 |
| words-07 | "name the packer X" was not read | "rename REF to NAME", "name REF to NAME"; without "to" the message gives the phrase that works | RW6 |
| words-10, -12 | "3 joints of 9.6 m" and joints without a size | "of 9.6 m" and "length 9.6 m" are joint lengths; joints without a size take the pipe beside them and say its size (first done for `add 100 ft of tubing` only; for joints since chk-2 below) | RW7, RW30 |
| desktop-01 | The size in a pasted tool name became the OD | It is the nominal size; the OD stays blank and the row says so | RW8 |
| engine-1 | A replaced run of pipe was missing from the changes | Only added or removed tools explain a changed pipe depth | RW9 |
| engine-2 | Sheet, checks and tables used two different casing sizes | One reader, `WTS_schem.mainPipe(s)`; `s.pipe` follows the rows | RW10 |
| engine-3 | A formation inside another cut off its lower part | The outer one goes on below it as a third interval, with a note | RW11 |
| system-1 | Depths outside the strings were not in the results, reports or fingerprint | Result box "Depths in the well" (`#wsb_depths`) | RW16 |
| desktop-02 | Shoes, liner tops and cement tops close together were drawn on one line | 16 px between them in a drawing of limited height; the labels keep the true depths | RW15 |
| desktop-03, -04, phone-01 to -04 | The drawing started low, the tally hid its depths, the toolbar covered low windows, menus and library opened out of sight, double scroll in the app | See the measures below | RW18, browser |

**Decisions of the lead**

- **L-1** A revision keeps the client and well details (`rev.client`; a picture as its fingerprint only). A later change shows in the change list as type `client` (RW12).
- **L-2** `Info.plist` has a camera text and `WTS_schem_shop.iosPics` is true: the iPhone / iPad app offers to add pictures. Not run on a device.
- **L-3** A refused value of the row panel always says why, also when the press that leaves the field changes the row (PR11).
- **L-4** Project save waits until the project store has loaded, 8 s at most; when the store fails or never answers, Save ends with its reason instead of waiting for ever. File 29 (Round 6) has a new hook: a project module may give `busy()`; `payload()` answers
  `STORE_LOADING` while a module is busy (RW14). **Round 6 has to be rebuilt too.**
- **L-5** A drift or pressure test is marked "entered before the last change" (`stale: true`, note `RESULT_OLD`) after a change of an item. It is cleared by a new entry or
  by *It still holds*. Filling a blank serial number or using the measured lengths does not mark it (RW13).
- **L-6** A row longer than 60,000 ft is refused; a stored one is cut with a repair entry (RW11).
- **L-7** Depth fields show at most two decimals (`WTS_schem_fmt.cellDepth`); the stored value is kept until the field is edited. The survey text keeps all digits (RW17).
- **L-8** Page layout, top of the drawing in px before and after: 1440 x 900 623 / 410; 1280 x 800 661 / 435 (example D-4 694 / 450); 1000 x 768 824 / 530; 844 x 390 925 / 517, the
  toolbar no longer sticks in a window 520 px high or lower; iPad 820 x 1180 1277 / 871; 390 x 844 unchanged (491). The width of the tally in sight at 1440: 562 / 819, with top and bottom
  before the joints. The hints and the actions are all still there: the examples open below the command line while it has the focus, view fields moved below the drawing.
- **L-9** `SERIALS_IN_STRING` stays hidden (D12): copying the serial numbers would make the check `SERIAL_DUP` count one part twice.

**Pins changed**: `schem-cmd` CM8 (a casing string no longer takes a nipple), `schem-page` SP3 (one more result box), SP14 (two decimals), SP15 (media query), `schem-p5-page` SU2 and SU7,
`schem-p1-side` PS8 (two decimals), `ios-native` (camera text).

**Limits that stay**: `velocityTemplate` hidden (17.4). A formation with no bottom is not taken up again below one inside it. An iPhone on its side leaves about 76 px of page below the
header of the app itself; the full-screen button is always in the toolbar for that. The help guide of this page was not changed. Not run: WebKit, a real iPhone or iPad.

**Check of 17.6 and 17.7 (2026-12-22), findings chk-1 to chk-6**

| Finding | What it does now | Test |
|---|---|---|
| chk-1 | "the base of X" moves only the base, "the top of X" only the top; "the formation X" moves both and keeps its height. An edge never crosses the other one (`BAD_ORDER`). A neighbour that touches the edge goes on touching it and the preview names it. A base that is the next top is shared: both move, and the base is entered from then on. A row whose name starts with "formation" is still found when no formation has the name | RW29 |
| chk-2 | One rule for added runs and added joints (`_asNext` in the command file): size, inside diameter, weight, grade, connection and joint length of the pipe beside the place. A weight typed alone is a weight of that size. The preview of joints always names size and weight | RW30 |
| chk-3 | New result box "Well path" (only with a survey): stations, last station, largest inclination, true vertical depth at total depth, at the deepest shoe, at the string bottom and at the last station, horizontal distance and direction. "Depths in the well" also lists each formation with top, base and rock, shots and phasing of the perforations, channels and protectors of the lines, and inner tools with a state or a label | RW32 |
| chk-4 | "casing shoe 7000 ft" and "9-5/8 casing shoe 9150 ft" read as with "at" when a size, casing or liner stands before the shoe. The answer for a shoe that is there already offers no "add" phrase | RW31 |
| chk-5 | Tally at 761 to 1100 px: the row panel stands below the tally. In the Tally view at every size the packer lines fold behind "2 packers: how they sit", always open when one does not fit, else as it was left. The command examples were folded already: from 761 px they show only while the box has the focus (L-8) | RW33, browser |
| chk-6 | "Add an intermediate casing" | RW31 |

Measured in Chromium, example D-4, Tally, box of the table: 820 x 1180 in the app styling 289 px wide from y 1166 before, 556 px from y 917 now, with Length and Top in sight and five rows on the
first screen; 1000 x 768 469 px from y 625 before, 736 px from y 590 now, with Length, Top and Bottom. The Drawing view did not move (1280 x 800 450 px, 390 x 844 532 px). No pin was changed.

Not in the results, so a change of one of them alone keeps the fingerprint: rating, serial and part number, maker, material, grade, end connections and note of a tool, connection and joint
length of a casing. None of them is on the report of the page; they are in the sheet, the workbook and the change list of the revisions. (Since 19.16: the content code of the report changes with each of them.)

### 17.7 Second review record: the minor and cosmetic findings (2026-12-22)

Tests: `schem-review.test.js` RW19 to RW28. The fixture `_schem-shapes.js` is unchanged. Layout findings were checked in Chromium at 1440 x 900, 1280 x 800, 390 x 844 (web and app
styling) and 844 x 390.

| Finding | What it does now | Test |
|---|---|---|
| words-13 to -16 | A refused line is tried once more in everyday forms (`ALTS` in the command file); a line that reads keeps its meaning (all pinned phrases parse as before). New: "REF at D", `replace`, `setIval`, moves of plugs, intervals, marks and formations. Items parted by commas and "packer is at D" are answered with phrases that work | RW19 to RW21 |
| words-17 | Built-in words are no filler; an unknown [key] is said | RW21 |
| engine-4, -5, desktop-15 | mm sizes snap to the inch size as in a field; the tally CSV reads back for every example and string; Joints is a number with a column "Joints are"; the open hole has its top | RW22, RW23 |
| engine-6, -9 | Rows left out of the weight and the volume are counted beside them; the annulus label follows the packer | RW23 |
| engine-7 | The TVD column of the tally is the top, headed "Top TVD", as in the files | TA1 |
| engine-8 | The fix moves by the smallest whole number of joints that clears the check, or is not offered | RW24 |
| system-3, -4, -6, -7 | The schematic file names the pictures it leaves out; a damaged record is repaired and named; a shorter first line; count badges at full contrast | RW25, RW26 |
| system-2 | The host makes the Quick Report and the .docx without drawings, on every page. The Notes say where the drawing is | RW26 |
| desktop-05 | The library folds in the True view: drawing of example D-4 562 x 379 before, 815 x 784 now at 1440 px, no label left out | RW26, browser |
| desktop-06 | Size, weight and pressure fields are short (`WTS_schem_fmt.cellNum`); an unchanged field keeps the stored value | RW27 |
| desktop-07 to -10, -16, -18 | Esc closes menus and help; undo from the empty command box; "Undone" is not pinned; a link brings the row into the window; "Open checks 0" opens the notes; files first in the File menu, examples folded | RW26, browser |
| desktop-11 | No open check is one line in Notes; a nearly empty last sheet is laid out again closer. Example A-1 on A4: 3 sheets before, 2 now | RW28 |
| desktop-12 | Codes count on through the inner strings of a dual well (LN1, LN2) | RW27 |
| desktop-13, -14, -17 | Three shots at least per interval; a long name takes a second line; a tool as wide as the casing wall adds no step to it | RW28 |
| phone-05 to -09 | Row menu inside the page area; the open section is in sight; dialogs open below the toolbar; the room is measured again when the second toolbar row or full screen changes; full screen: 475 px of drawing instead of 301 | browser |
| phone-10 to -14 | 40 px controls for fingers (zoom steps behind the dots); depths of eight digits fit in the app; one toolbar row in Tally, Sheet and Assemblies; the handle takes the free place nearest to the tool; the hint names the dots | RW26, browser |

**Left**: system-5 (the cloud project summary does not name this module). It is in the accounts block of `67-cloud-sync.js`, whose hash is published with a server release. The change for
the next one: in `modulesOf` add `else if (k === 'wts_schematic') into.schematic = 1;` and in `MODULE_ALIAS` add `schem_pics: 'schematic'`.

**Rules kept on purpose**: "packer at 100 m above the shoe" means the same as "packer 100 m above the shoe": the bottom of the packer stands 100 m above it.
"Packer in the casing" is not put on the casing string: the answer says the packer is a part of the tubing.

**Limits that stay**: a long well can still end with a sheet of notes only (H-8 on A4 portrait, C-3 landscape). While the command box has the focus its examples cover the figures strip.
The 40 px controls for fingers cost some height above the drawing. Top of the drawing now, web / iOS styling: 390 x 844 532 / 641 px, 844 x 390 570 / 669 px, 820 x 1180 iOS 896 px
(17.6 had 491, 517 and 871). Accepted: full screen gives the drawing the whole window. No WebKit and no real iPhone or iPad was used.

### 17.8 User review before release 6.0 is published (2026-12-23)

Findings user-1 to user-18: eighteen faults found by building wells on the page as a user would. Tests: `schem-release.test.js` RU1 to RU10 and the changed cases in the files named. Seen in Chromium at 1440 x 900 and 390 x 844.

| Finding | What it does now | Test |
|---|---|---|
| user-1 | **No name takes in a depth.** `_nameGuard` in the command file looks at every text a command would store (formation, rock, tool, string, group, label, line, interval, plug, mark, title block, status, datum, "called ..."). A depth, a number with a length unit, at / to / from, or a word that is left over beside a depth ("3190 through", "between 3190 and", "below") is a question, `AMBIGUOUS`, with the line to type when it is the name: in quote marks. A number at the end is a question from three digits, for a formation or a mark always ("Sand 3" goes in quote marks). `describe` writes such names in quote marks, so its text reads back. "formation NAME A to B" reads as top and base in every form tried (with or without from, unit once or twice, "top A base B", "between A and B", "A through B", "A down to B"); the same words in pasted tops are no part of the name | RU1, RU2 |
| user-2 | Tally paste has **New tubing string**. It is the default when the rows are tubing items and the active string is a casing or a liner, or there is no tubing yet. Replacing a casing by tubing items (or a tubing by casing items) says what goes and takes a second press; a changed text or another choice takes the question back | RU3 |
| user-3 | The joint length comes from single joints (rows up to 55 ft), else from a run with a joint count, never from a run alone. A run without a count stays uncounted, or is counted with the average of the measured joints | RU3 |
| user-4 | Every largest, smallest and total says what it rests on. Assembly record: "Not known: 2 items have no OD (3.5 in of the sizes entered)", an open point under Items, and the drift is not "passes" while a bore is blank. Sheet, tally tiles, results and workbook give the number of rows without an ID, an OD, a weight, a joint count, or with a placeholder length (`WTS_schem.leftOut`) | RU5 |
| user-5 | Import the strings, loading an example, a start layout, opening a schematic file (`api.askOver`): a second press whenever something is drawn. New, Bring back of a revision and Replace the tops asked already. Any other press takes the question back | RU6 |
| user-6 | `WTS_schem_sheet.revText` is the one wording: "A + changes, not issued" in the results (so in PDF, PNG, CSV, JSON, workbook and Quick Report), "A + changes" in the title block of the sheet | RU7 |
| user-7 | "cemented to surface", "cement to surface", "TOC [at] surface", "cemented to 1200 m", behind a casing line or on its own. Surface = ground level, offshore the seabed, never above the top of the string. Messages quote the words typed | RU8 |
| user-8 | The five phrases of the release notes make one well in the order printed, in both unit systems, with no error among the checks. The test reads them from the release notes. A tubing without a size says so | RU9 |
| user-9 | With a mouse or a pen, a drag that starts on a tool of an inner string selects it and moves it. A finger scrolls the page unless the tool is selected (or held first). A tool of a casing string still has to be selected; a drag on it says so, and the click that ends that drag selects nothing | `schem-page` SP13, browser |
| user-10 | "above the next perforations" in the figures strip | RU7 |
| user-11 | A cased-hole test string without a casing: "Draw the casing first: this test string is for a cased hole." | RU10 |
| user-12 | No open-hole warning when the total depth is the deepest shoe | RU10 |
| user-13 | A hanger at the top of a string sits in the wellhead: its OD is not compared with the casing | RU10 |
| user-14 | "(245 jts)" is the joint count; a second size and "ppf" are read; for a name that is not known the closest items are offered, never taken | RU4 |
| user-15 | "Production packer moved from 7,510.00 ft to 7,505.00 ft"; a run of pipe that only made room is no line of the list. A run of another size, weight or grade is | RU7 |
| user-16 | See below | RU8, INN9 |
| user-17 | True view: "Hold 48.0°", then "48.0° to 55.0°, slow build" where a leg changes by more than 1° | RU10 |
| user-18 | (a) headings stand over their numbers; (b) each example has a few words beside its name; (c) a view change brings the command box and the message below the toolbar; (d) one kick-off point; (e) the active string tab is in sight on a phone; (f) codes count on through the casing strings, so FS1 and FS2 are two shoes; (g) a tree, a wellhead or a preventer points to Well, Surface equipment | RU10, browser |

**Wellhead and cement (user-16).** The onshore examples with a ground level (C-3 to G-7, I-9) hang the casing and the tubing hanger at ground level, and the cement of conductor and surface casing ends there. H-8 is a jack-up well: its casing goes
back to the rig, and "cement to surface" ends at the seabed. The tree and the wellhead stand on the casing where it hangs below the reference (up to 200 ft). A string that hangs there is no liner, and it goes to Well Performance from depth 0, with a
sentence that says so (that model reads a deeper top as a liner). In both views cement is never drawn above ground level, nor above the seabed round the outermost casing, whatever depth is stored; between two casings of an offshore well it may stand
higher. The stored depth stays as typed.

**Recorded hashes (INN9), changed on purpose.** The eight examples as they were recorded are kept in `_schem-samples-60a.json`, so the record itself is not written again. The legs of D-4 are listed by name. The cement rule and the codes
change drawings, probes and codes of many recorded wells: the test takes those two rules out of a copy of the sources and holds everything else to the record; then it checks that the cement rule changes exactly the wells with cement above the ground
or in the sea. The volumes of example I-9 in 19.12 are 0.157 bbl smaller (tubing from 18 ft): 79.154 bbl in the tubing, 70.571 bbl of liquid.

**Limits that stay.** A schematic sent to Well Performance and taken back starts at depth 0, not at ground level. An offshore well without a water depth has no seabed, so "cement to surface" is 0 there. A layer whose name ends in a number needs quote
marks. The cement top of a casing typed as "TOC 0" on a well with a ground level is listed at 0.00 ft and drawn from ground level.

**Second pass (2026-12-23): type1-1 to -16, flow1-1 to -9, model1-1 and -2.** Tests: `schem-release2.test.js` RX1 to RX11 (RX1 and RX3 run every heading word with every unit in every column order), the changed cases in `schem-p3-tally` (TA6: a tubing of another
size takes a second press), `schem-review` (RW4: drill pipe reads), `schem-int-w1` (IW4: a description keeps drill pipe) and `schem-inner-identity`. The fixtures are unchanged.

| Finding | What it does now | Test |
|---|---|---|
| type1-1, -3, -12 | **A pasted list is read by its headings.** `_hdr` gives the words, the unit and the way of measuring (MD, TVD, TVDSS) of a heading, for tops, tallies and joint lists. Tops: row numbers, TVD beside MD, planned beside actual, a second unit and a thickness are left out and named; a base is a base; a Unit column counts for its row; TVD alone goes through the survey of the well, or is refused. A base without a top, depths below sea level, two equal columns, and a heading that names no top are refused. The dialog says what each column was read as | RX1, RX8 |
| type1-2 | Tops without headings: numbers that count 1, 2, 3 in front number the lines; a small number before the depth, a single small number without a unit, and two numbers without "to" between them are questions, with the line to type. A name in quote marks is taken as it is | RX2 |
| type1-4 | A weight column in lb, kg, klb or t is a total and is left out. Without a unit it is held against the weight in the name and the listed weights of the size; what is not clearly a weight per length is left out, and the page says so | RX3 |
| type1-5 | Tally paste has **New casing string**: the default for casing items when no casing of that size is open. A liner starts at the first depth of its tally. Replacing a string by pipe of another size says so and takes a second press | RX8 |
| type1-6 | "7 casing ..." is not the 7 in liner: from the surface, or with a shoe at or above the liner top, it is a string of its own; in the other cases the page asks and gives both lines | RX6 |
| type1-7 | "pup of 6 ft above the packer" is a 6 ft pup right above it; without a unit it is a question | RX6 |
| type1-8 | Lengths in in, mm, cm and km are converted; any other unit in the heading is refused by name | RX3 |
| type1-9 | Survey: headings without a measured depth are refused and say what is missing; radians become degrees; other units are refused | RX5 |
| type1-10 | A tally from the bottom up (falling depths, or a hanger last, or an end item first) is turned round and says so. **First line** in the dialog takes the choice by hand. Depths that do not fit the lengths by more than 10 ft: a warning, no green line | RX4, RX8 |
| type1-11 | One unit for the bare numbers of the OD and ID columns, shown by the listed sizes of the pipe rows. Both units in one column, or an OD that no pipe has, are refused | RX4 |
| type1-13, flow1-1, -9 | A number of three digits anywhere in the name of a formation or mark is a question, with the two lines to type. "base", "about", "extends" and the like before the depth too. "top" and a colon beside the name are dropped | RX7 |
| type1-14 | Read: thousands commas, sizes with a space, "RKB" behind a depth, a list mark in front, a colon behind the string, a tool "from A to B", "cemented to surface" on a casing that is drawn. A word that was not understood is named | RX7 |
| type1-15, -16 | "move packer and nipple ..." is answered with the user's own words; 178 mm is 7 in and 43 kg/m the listed weight, with a note | RX7 |
| flow1-2 | "casing shoe 9-5/8 at 8100 ft" moves the shoe. A second shoe is refused with the two lines that work; two shoes in one string are a check (code `FLOAT_POS`) | RX6 |
| flow1-3 | "drill pipe SIZE WEIGHT to D" and "work string ... drill pipe to D" draw drill pipe; a work string of a weight that only drill pipe has, too; the hint says a line that does it | RX7 |
| flow1-4 | True view: the names of the formations stand in the order of their depths. On a small drawing one name more may be left out (it is counted). The recorded hashes stay: the identity test takes this one rule out of a copy, as for user-16 and -18 | RX10, INN9 |
| flow1-5 | A pasted row has the drawing options of its catalogue entry | RX4 |
| flow1-6 | **Save as assembly** follows the selection and refuses rows with a gap | RX8 |
| flow1-7 | The change list opens to its end and is in the workbook. Depth reference and total depth stand first, with both values; a new string is one line | RX8 |
| flow1-8 | An item that can only end a string goes to its end; a tubing hanger is answered with "at 0"; examples are in the unit of the page | RX7 |
| model1-1 | Import from Well Performance asks `WTS_wp_well.innerTubing`, the one rule of the well engines. Tubing sections that overlap by a joint are one tapered string; the overlap is taken out and said | RX9 |
| model1-2 | Casing & Integrity shows the line about the outer casing beside the one about the inner string | RX10 |

**Limits that stay.** Two depths in two cells without headings are read as top and base when the base is not below the next top; a table with TVD and MD in a single row and no headings cannot be told apart, and the dialog says how it was read. A tally of lengths only,
without a hanger or an end item, says nothing about its order: it is read from the top down. The two-shoe check uses the code `FLOAT_POS`, because the list of codes is frozen for 6.0. The example phrases of the help list stay in metres with their unit written.

**Third pass (2026-12-23): type2-1 to -14, flow2-1 to -10, model2-1 to -7.** Tests: `schem-release3.test.js` RY1 to RY10, and the changed cases in `_schem-l5` (L5-R50, L5-O05), `schem-release2` (RX6), `schem-p3-tally` (TA5), `schem-inner-wp` (INW1, INW3), `schem-inner-page` (ING7), `schem-p1-side` (PS1) and `schem-review` (RW29: the base of the lowest formation can be set with "move the base of X to D").
No fixture that is pinned by a hash changed.

| Finding | What it does now | Test |
|---|---|---|
| type2-1 | **A range is a depth.** Two numbers with a dash or a wave between them, and four digits beside a dash, are a question in the name of a formation or a mark ("J-120" stays a name). A line with several formations is answered with one line each, ranges as "from A to B" | RY1 |
| type2-2, flow2-5, -10 | "ITEM set (landed, located, installed, run, setting) at D" is "ITEM at D". An item is not taken from the cut start of a synonym, or from a synonym without its noun: "Did you mean ...?" ("packer s", "sidetrack"). The start of the item's own name is enough ("sliding"). The same in a tally. "plug at D" below the end of the tubing asks which plug | RY2 |
| type2-3 | Survey and joint list read a heading with `WTS_schem_cmd.heading` (the reader of the tops and the tally): usft, US ft, ftUS, f, mts, and a reference behind the unit (mBRT, mDF, ftKB, mMDRKB). A unit in brackets that is not known is refused by name. A US survey foot is read as a foot (0.02 ft at 10,000 ft) | RY4 |
| type2-4, -5, flow2-2 | A new string from a tally starts at the first depth of the tally, and the dialog says so. A casing hanger makes a casing; liner pipe, a liner hanger, or a top below 200 ft makes a liner. "Depth to top", "Top RKB", "Item top", "Start depth" are tops; a column "Depth" is a top or a bottom by the lengths beside it | RY5, RY7 |
| type2-6 | A liner tally of lengths only: a field **Top of the liner** in the dialog, and no green line before it is filled in | RY7, browser |
| type2-7 | "Chalk 2 743 m": the question gives the line with 2743 first, then the name in quote marks. In a cell of its own the space is a thousands mark | RY1, RY6 |
| type2-8 | A formation that is cut off by a new top is named, with the base it had and what the new one took over (note `SPLIT`) | RY3 |
| type2-9 | Every usual word for the azimuth is read. Of two such columns a corrected one counts before a plain, a grid, a true and a magnetic one; the dialog names both. Columns that are not used are named | RY4 |
| type2-10 | "set top of the tubing to D" says where the bottom is after the change | RY3 |
| type2-11 | "pup 6 ft above the packer": is it the length, or the distance? Both lines are given. The same for blast joints and other items named by their length | RY2 |
| type2-12, model2-7 | Read: a liner "A to B" without "from", "SIZE cemented to D", "TOC SIZE at D", two perforation options, OWC / GOC / KOP, EOT, "top of NAME at D", "shoe of STRING at D". A line is offered only when it reads. The help examples stand between semicolons | RY1, RY3 |
| type2-13, flow2-8, model2-7 | Total rows are left out and named; quoted cells with commas; "Length each", "Total length"; every usual heading of a joint count; a refusal names the headings that were read | RY5 |
| type2-14 | "=", "-" and ":" at the end of a typed name are dropped; a word in brackets stays in a pasted name | RY1, RY6 |
| flow2-1 | Pasted "Top of X" and "Base of X" are the edges of X. A base without its top is a question. "Base X" in a list that has no X stays a name, as does a single "Top X" among plain names. The typed "formation base of X" is a question | RY6 |
| flow2-3 | Never "✓ No open checks" while an error or a warning is dismissed: page results, exports, Quick Report and the checks list say it in the words of the sheet (`WTS_schem_sheet.ignText`). A dismissal is for the values it was given for: `M.ignore` holds `<key>~<mark>`, the mark a short code of the text of the check in one fixed unit system, without the row number. A key without a mark holds for every value, as before | RY8 |
| flow2-4 | An own template brings its pipe; the question says "The pipe becomes ...", and the pipe of the string follows | RY9 |
| flow2-6 | "move / raise / lower the end (bottom, top) of STRING" sets that end. An item that ends a string and is moved up, typed, in the tally or by dragging, takes the end with it (`WTS_schem.moveItem`); `op.moveTo` is unchanged | RY3, RY9 |
| flow2-7 | "Make the string as the record" keeps the state, label, barrier mark and note of the drawn row, and every field that the record leaves blank | RY9 |
| flow2-9 | A control line starts where its string hangs, in the results too | RY9 |
| model2-1 | Sending keeps the roughness of the well model for the pipe of the same kind and size; what cannot be kept is said | RY10 |
| model2-2 | Every row of a string sent inside another one has `inner: true`. `WTS_wp_well.innerTubing` takes a marked lower size of such a string along; without the mark nothing changes | RY10 |
| model2-3 | Annulus flow: the strings are sent, and a line says that the inner string is not in the flow path. The code `ANNULUS_PATH` of the fixture is not used any more | RY10, INW3 |
| model2-4 | Test-string movement: a flow step with an inner string has the warning `INNER_PRESSURE` | RY10 |
| model2-5 | A second casing typed without a kind: a note says that it is listed as production casing, and how to change it | RY3 |
| model2-6 | A rock word is the name when no other name is on the line; the depth may stand in front | RY6 |

The checks of a well with 2 x 400 rows were about ten times slower than needed: the bore of a row of the outer string is worked out once per pass now.

**Limits that stay.** Ditto marks, joints under a blank name, "Joint 1, 2, 3" as names and a tally that has only one depth per item still have to be edited by hand (type2-13): the page says which line, and stores nothing. A list of tops with spaces as thousands marks is asked about line by line. Two casings typed without a kind stay
"production casing" until a kind is given. A dismissed check comes back when the item is renamed, because its text changes.

**Fourth pass (2026-12-23): type3-1 to -12, flow3-1 to -9, model3-1 to -6.** Tests: `schem-release4.test.js` RX1 to RX10, and the changed cases in `schem-inner-words` (INY4, the
new text of a weight that is not listed) and `schem-inner-identity` (INN9: the hand-off of three record wells, see model3-3 and -6).

| Finding | What it does now | Test |
|---|---|---|
| type3-1 | **"ITEM at D above REF" is a question** when D can be the depth as well as the distance: both lines are given, each one reads, nothing is done. The same for move, raise and lower, for "to D above REF" of the tubing and for the top or the end of a string inside the tubing (its distance is offered as a depth). The rule: D is on the stated side of REF, and for "above" more than a fifth of the depth of REF; "at 50 ft above the packer" and "200 m above the shoe" stay distances. Without at, to or @ in front D is a distance | RX1 |
| type3-2 | Pasted tally: a column of the pipe body (body, pipe, tube, nominal) comes before "Max OD", which then counts for the tools only. Pipe takes the size in its name when the only column is "Max OD", or when the weight says so, with a note; a name and a column that differ without such a reason are refused; pipe without a size in its name under "Max OD" alone is refused | RX5 |
| type3-3 | Another size after a casing line ("13-3/8 to 3000 ft") is a casing string of its own from the surface, with a note that gives the line for pipe below the casing. After a liner both ways are asked. Another weight of the same size still goes on below | RX2 |
| type3-4 | Another tubing pipe with a top of its own is a question (in the place of the tubing, or a string beside it); a top at the end of the string goes on there | RX2 |
| type3-5 | A table whose pipe rows of another size start more than 20 ft above the end of the pipe before them holds several strings: refused, with the lines for the command box | RX5, RX7 |
| type3-6 | A retrievable or permanent bridge plug, a retainer or a whipstock below the end of the tubing is a question; the tubing is not lengthened to it. A whipstock that stays in the well is offered as a mark, because the well data have no whipstock | RX1 |
| type3-7 | "thick 80 ft", "for 80 ft", "thickness 80 ft" give the base of a formation; these words are never offered as names | RX6 |
| type3-8, flow3-3, model3-2, flow3-9 (d) | A listed size with a weight that is not listed says so, with the listed weights, wherever a pipe is typed or pasted; the inside diameter stays blank and that is said | RX3 |
| type3-9 | "packer A", "packer #2", "upper packer": the letter, number or place becomes a part of the name, which the preview says. A line that starts with the whole name of an item is never offered another item for it | RX6 |
| type3-10, flow3-8, model3-5 | Read: "and at", @ for cement tops and perforations, "cement SIZE back to D", "29 lb", "driven to", a colon behind the first word, "(12 spf)", a bare weight on either side of casing, id before "to", "top NAME D", "bottom of tubing D", "move Chalk to D" and "set top of Chalk". Several items with " / " or a full stop between them, and "above and below", get the lines to write | RX2, RX6 |
| type3-11 | Joint lists: total lines, "Jt 1" and "2)" are left out. Tallies: Footage (in feet), "1 ea", "x 10 ft" and "jt 1" behind a name, a row of units with ftMD | RX5, RX7 |
| type3-12 | Semicolons between the cells make the comma the decimal mark; no joint is taken as 9,450 long; a tally that would end below 60,000 ft is refused | RX5, RX7 |
| flow3-1 | **"in" before a unit is no inch** in a heading ("in m", "depths in ft MD"), for tops, tallies, joints and the survey. Inches are refused for a depth | RX4, RX7 |
| flow3-2 | The unit in a line above the headings counts when the headings have none, and the note says so. A line that names metres and feet is refused; a unit behind a number ("RKB 25 m") is not taken | RX4, RX7 |
| flow3-4 | Pipe without an inside diameter limits what goes in by its own outside diameter: the size list, the form, typed lines and the checks; the same for a string in casing without an inside diameter | RX7 |
| flow3-5 | While there are changes since the last revision the status on the sheet is "Not issued", unless another status than that of the revision was typed | RX9 |
| flow3-6 | An open hole that ends at the deepest shoe and has no size is not listed (results, sheet, CSV, workbook) | RX9 |
| flow3-7 | Tops: a row of units with a unit or a dash in the name column; "Dammam - 1200" | RX4 |
| flow3-9 | (a) offered lines keep the weight and the grade; (b) "Cannot space out" when no pup fits; (c) the message says that a length cannot be below 0: 0 is allowed on purpose, for a tool whose length is not counted | RX2 |
| model3-1 | **The tubing of the flow path and every casing that is no liner start at the depth 0 of the well model** when their top is within 200 ft; each string is looked at by itself, and a line says it. A string inside the tubing follows when it hangs from the top of its host. The paste dialog has a note when the tubing and the casing start at two depths | RX7, RX8, RX8b |
| model3-3 | A tubing without an inside diameter is refused by Send: the well model would lose its tubing | RX8 |
| model3-4 | Well Performance, strings table: an edited row keeps the mark of an inner string only while half of its length lies inside the other tubing | RX10 |
| model3-6 | The hand-off names what is missing: the OD, the ID or both | RX8 |

**Left.** The strings table of Well Performance does not show the mark of an inner string (model3-4 offered this as the other way). A pasted tally names the listed weights but does not put one in. Subsea wells: strings that hang deeper than
200 ft are sent from their own depth, as before.

**Last step before release (2026-12-23).** All release gates pass (PROJECT-NOTES 6.0). Speed with 300 rows, idle machine, fastest run: True view 43 to 50 ms, Simple view 44 to 47 ms, the same as before the user review. The fail lines of TV12, DR9
and the speed case of `schem-l3a-parts` are now twice the budget of the plan, as in `schem-l1-ops`: with other work on the machine these three failed on time alone.

### 17.9 The readers fail closed (rule R-CLOSED, 2026-12-23)

Five review rounds each found input that was read wrong under a green line. The method was changed: no more single cases, one mechanism per reader.

**R-CLOSED.** For any typed line and any pasted table, the stored well is what the text says, or the page asks, refuses, or marks the doubtful reading for a confirming press. Silent and wrong is the only result that is not allowed.

**Tables** (`readTable`, `readTops`, `readJoints` in `49-calc-schem-cmd.js`, `readSurvey` in `49-calc-schem-ui-well.js`).

| Part | What it does |
|---|---|
| `reading` | One entry per column: heading, meaning, unit, where the unit came from (heading, row of units, lines above, unit column, cells, chosen here, assumed), first and last value. The dialogs show it as a table with a list for the meaning and one for the unit. A choice there counts as given |
| `doubts` | What was taken for granted, each with a sentence and a short form. While one is open there is no green line, and the button carries the short forms: "Lengths are in feet; sizes are in inches: correct". The first press confirms, the next one makes the change. Another text, or another reading, takes the confirmation back. The joint list of the selected row asks in the same way: its own button takes the words |
| What makes a doubt | A unit that is given nowhere (length, size or weight; the listed weights of a size only propose one). A decimal mark that can be read two ways. A column without a heading, or under a heading that is not known. Numbers under a heading that is not known and are left out. A number in the name of a pipe that is no size, weight, joint count or joint number. Two azimuth columns, or none |
| Checks | Depths against lengths; a total line against the sum; weight against size (listed weights, a solid bar, the wall from OD and ID); 5 to 55 ft per joint; the checks `TOO_WIDE` and `BELOW_TD` of the finished string that were not there before; the top against the casing in the wellhead; tops below the total depth; a survey more than a quarter deeper than the well; a TVD above its MD |
| Aligned columns | In a table aligned with spaces a cell belongs to the heading it stands under when the lines have different numbers of cells. A cell under two headings, or under none, is refused |
| Read now | Pup joints take the size in their name; sizes in millimetres, with a fraction sign or with the other decimal mark; "Interval" with both depths in a cell; headings again after a page break; units in lb/ft or inches in the lines above; tops from the bottom up when there are headings; joint lists with headings, commas or upright lines |

**Typed lines** (`_verify`, the ledger). The grammar is as before. After each command of `plan()` the ledger reads the typed line once more with a small reader of its own and compares it with the difference between the well before and after:

1. Each number has a part in the line (depth, distance, length, size, weight, value, count), from its unit and the words beside it, and has to be found again in that part and in its own unit. A number without a unit takes the unit of the other depths of the line, else that of the page. A depth or a length without a unit beside one in the other unit is refused, in one line ("set at 2570, cemented back to 1650 m") and in an entry of several lines. A bore or a diameter without a unit that would be less than 25 mm is a question. An item that an entry adds cannot get a second depth later in the same entry, except with a word such as move or set ("packer at 657 m", then "top of packer at 510 m").
2. Each word is a word of the command, of the item, of a string or an object in the well, or of the stored name. Any other word is named and the line is refused.
3. A stored name stands in the line as it is stored. A name that ends in equipment ("ret packer", "cemment"), holds two sentences, two numbers, a word such as is, called, never, or a misspelt place word is a question. So is a second formation or mark with a name that is there already. Quote marks take a name as it is.
4. Only the named string changes. A tool with two depths that would become longer than 45 ft, or stands where one of its kind stands, is refused. So are "bottom of" and "middle of" a tool, a question mark, and a grade of two words.

Lines that the page offers go through the same rules for names. After a refusal some short words are tried once more as whole ones ("ret packer", "ldg nipple", "DHSV", "TOC = 5220", "750 mMD", "squeezed perforations A to B"); the ledger checks the result as for any line. Error codes are unchanged.

**Measured** with the generators `_schem-gen-tables.js` and `_schem-gen-lines.js`, on seeds not used while the readers were changed.

| | Before | Now |
|---|---|---|
| Tables stored wrong or short without a word | 199 of 3,600 | 0 of 11,000 |
| Tables stored wrong with a grey note only | 262 of 3,600 | 0 of 11,000 |
| Tables with units, right without any question (casing programmes and two strings in one table not counted) | 43 % | 66 % |
| Lines stored wrong without a word | 282 of 24,000 | 0 of 60,000 |
| Clear lines, right in one go | 87 % | 92 % |

The 0 does not count what was confirmed. The generators press the button once when the page asks, also where the assumption is false: then 660 of the 11,000 tables and 44 of the 60,000 lines are stored other than meant. They were checked against the wrong value (tables with a script, lines by reading them): the words on the button, or the note of the preview with the unit of the page, name what was false (most: the unit of the lengths, or the depth where the rows start). One table had a total under another heading in a joint list; a last number that is the sum of the others is left out now.

All phrases of the fixtures, the help, the release notes and the descriptions of the examples read as before, with one exception: "sliding sleeve at 2300,5; landing nipple at 2455,5 m" on a page in feet is refused, because the first depth has no unit. "top sub at 2400 ft" was a formation called sub and is a question now.
The copied tally and the CSV of every example are read without a question. Tests: `schem-closed.test.js` CL1 to CL8 (a fixed slice of both generators in 35 to 45 s). Two faults of the line judge were corrected: a cement top that stands at the typed depth already was called dropped, and with two sleeves in one entry the moved one was compared with the wrong line.

**Changed on purpose in other tests.** A table without units, a table whose depths do not fit its lengths, and two depths in two cells without headings take the confirming press first (`schem-p2-row`, `schem-p3-tally`, `schem-p3-well`, `schem-release2`, `-3`, `-4`).

**Limits that stay.** No switch in `FEATURES` was needed. A casing programme (one line per string) and two strings in one table are refused; the page says to use Describe it. The meaning of a formation name is not known to the page: a name of ordinary words that is not meant as a name is stored, and the preview shows it. A confirmed assumption is stored as confirmed. A size behind an x ("crossover 3-1/2 x 2-7/8") is refused, before it was dropped after a question.

### 17.10 The gaps that independent generators found in the guard (2026-12-23)

Two generators written separately from the readers found lines and tables stored wrong without a word (1,285 of 30,070 lines, 168 of 3,860 tables). Each class was traced to a part of the well that the guard of 17.9 did not look at. The guard was widened there; most of the changes are rules for a whole class, a few are word lists (joining words, command words, words such as "not run").

| Gap | What closes it |
|---|---|
| The ledger looked at numbers and words, never at where a stored **text** ends | `_lgSource` compares every text of the well before and after (names, notes, serials, title block, groups). A text without quote marks that goes on behind a joining word with something that reads as a command, or with a phrase of three words, is a question |
| The **target** of a line without an item came from the line before | A field whose text names another item is refused. A line that names no string and would work on the string of the line before is asked. An item below the end that the same entry gave its string is refused. An item that lands beside the typed depth, because another tool is there, is asked |
| A **new item** was only checked against its own depth | One of the same kind that is there already ("the packer at …", a line without a depth), a perforation over another one, and a formation or mark whose name differs by a slip of the pen are asked. An item that is on several strings is asked with "all" and after an entry that added one |
| A number has a **sign and a neighbour** | "+10 ft" is a distance; "at 7000 ft, 6 ft", "pup joint 10 ft" and a whole number read as a pipe size are asked |
| List marks were read in two places with two rules | One `LIST_MARK` for the grammar and the ledger, also for several marks |
| A table column that was **left out** was only asked about when its cells looked like plain numbers | Any column that holds something under a heading that is not known, or without a heading, is asked about with an example of a cell. The known ones that are not needed (drift, torque, TVD …) keep the grey note |
| A **choice between two columns** was silent | Two lengths, sizes, depths or weights with other values: the used and the left-out one are named. An effective or net length comes before a gross one. The largest OD of a tool is said |
| A **meaning chosen by hand** could be dropped again | It is used, or the table is refused with the reason (`mineKey`) |
| The **order of the rows** came from one sign | `_bottomUp` reads the depths, the running total (also one that counts from the lowest line), a true vertical depth, the lines above the headings, the items at both ends and the place of the long pipe. Signs against each other, or none beside a tool on the first line and the long pipe on the last one, are asked |
| A number in a **name** was read with the decimal mark of the columns | It keeps its own mark. A pipe size that no pipe has is asked |
| The kind of string was decided from **another reading** than the one that is stored | Both use the text without its title lines, so a kind that is picked counts in both |
| Tops: several cells of words were **joined** to one name | One cell gives the name; the others are left out and asked about. An age is taken for the name only when nothing else can be, and is asked |
| One inch mark alone in a cell opened a quoted cell, and the columns behind it moved | A quote mark opens a cell only when one closes it at the end of a cell |
| Several strings in one table | Asked, except in the file that the page writes itself |

Read now without a question: weights in lbs/ft, lbf/ft, "lb per ft", "kg / m"; inches as "ins"; "millimetres" in a heading; "String component" and "Tubular" for the item; net, section and made-up length; "Depth from" and "Depth to"; an interval with a decimal comma.

**Asked or refused now, and read before.** A pipe size without a unit in front of a tool ("packer 7 at 2300 m"); a cement top without a string when more than one casing could be meant; "the X at D" beside an X that is there (without "the" the line still adds one, as described in the help).

**Measured on the final code**, with seeds not used before. The differences that the judges marked were read by the agent that made the change, not by an independent reviewer; another holdout run by somebody else is still useful.

| Generator | Cases | What the judge still marks as wrong without a question |
|---|---|---|
| Independent lines (from 12,000,000) | 60,000 | 40. 22 are "put X at D" beside an X that is there: the line adds another one, as the help says, and nothing is asked (decided and closed, see 17.11). One is "jar 4.0 at 1555", where 4.0 is read as the size, with a note only (closed, see 17.11). The other 17 are: no change because the well holds the value already, a name with a letter that the generator changed, or "Top Salt fm" stored as "Salt fm" |
| Independent tables (from 90,000, built page) | 1,000 | 3. In all three the page did ask (the button says "The first line is the top"); the judge does not know that sentence |
| `_schem-gen-lines.js` (from 12,000,000) | 24,000 | 0 |

`_schem-gen-tables.js` gave 0 in 1,500 cases (from 8,000,000) one step before the last change, which touched typed lines only. Earlier ranges were not clean at the first try: 1,500 tables (from 50,000) showed that a lone inch mark moved columns, and 30,000 lines (from 8,000,000) showed three more forms. They were closed, so small classes that no range has hit yet are possible.

A case that is confirmed although the assumption is false is stored wrong and is not in this table: 139 of the 1,000 independent tables and 485 of the 60,000 independent lines, with a press that names a doubt. The two independent generators are not in the repository. Tests: `schem-closed.test.js` CL9 to CL11.

Limits: a name is not checked for sense ("Top Salt fm" is stored as "Salt fm"). The size in the name of a jar, a motor or a bit is kept as its nominal size, with a note. A misspelt name in quote marks, or a new name with a slip of the pen, is stored as typed.

**Open after round 8** (minor, not closed in 6.0): "XN nipple", "X nipple", "R nipple" and "RN nipple" are not read as a landing nipple, and "Well NAME, RKB 25 m" is refused in Describe it (walk-4; both say so and store nothing). "below the top perforation" is measured from the bottom of that interval, as for a tool; the string end asks and names the other depth, a tool shows the interval and the depth in the preview.
A draft station of step ③ is lost when the page is left. "tail to D below the packer" is still a question.

### 17.11 The open points of 17.10, decided and closed (2026-12-23)

| Point | Now |
|---|---|
| "put ITEM at D", also with set, place and install, without "the" (lead decision) | Asks when an item of that kind is in the same string already: add a second one, or move the one at X; the line that moves the nearest one is written out. No question for add, insert, a line without a verb, "new", "second", an item of the same entry, or a place given beside another item ("put nipple above the packer"). The list of phrases and the guide say so |
| "jar 4.0 at 1555" (lead decision) | A number with a decimal behind the item name and without a unit is asked, like a whole number. In front of the name ("4.0 jar") it is a size with a note, as before |
| Headings | "OD body", "ID body", "OD pipe", "Outer diam", "Internal diameter" and the like are read, also with O.D. and I.D. "Body OD", "Inner dia" and "Inside dia" read already, but not over a row of units with an inch mark under both sizes: the two marks were taken for one quoted cell and the columns moved. A mark that is alone in its cell is the inch mark |
| A depth in feet and inches in one cell (30' 6", 30 ft 6 in, 30'-6") | Refused in the tally, tops, joints and survey readers with one text that gives the number to write (30.5 ft). "5-6" under a heading of a length is read as a top and a bottom, and asked |

Measured on seeds not used before: `_schem-gen-lines-run.js --n 12000 --seed 21000000`: 0 stored wrong in silence, 60 of 60 cases the same on the page;
`_schem-gen-tables-run.js --n 1200 --seed 31000000`: 1 marked (seed 31000259). Read by the agent that made the change: the stored rows are right (29 lb/ft where the table
says 43.16 kg/m); two of three single joints became one run, and the judge then compares the next run with the wrong row. Tests: `schem-closed.test.js` CL12.

### 17.12 What the independent runs of round 8 found, and what closes it (2026-12-23)

Two new independent generators, a walk through the page, a replay of old findings and a comparison with the last release gave 27 findings; six of them were blockers, two on lines and four on tables.
Each cause is closed in the general guard, and the forms are read where there is one sure reading.

| Finding | Now |
|---|---|
| holdout-lines-1: "tubing to 90 ft below the packer" added a joint there, or nothing | The end (or the top) of a string beside something is read by `_kEndRel`: the line is read once with a depth in that place, and `plan()` puts the depth beside the reference in. So it does what "tubing to DEPTH" does, for tubing, casing, liner, shoe and liner top. The ledger refuses a string whose end is not where the line says, and a run of pipe that changes nothing. "tubing at 7650 ft" and "tubing 90 ft below the packer" are asked: the end, or a run with a length |
| holdout-lines-2: "datum rkb 80 ft above ground level" stored as 80 ft above sea level | The ground level is added, also when it stands earlier in the entry; the note says the sum. Refused when the ground level is not known, and for the datum GL. Also "agl", "amsl" and "rkb elevation …". The preview says "above sea level" |
| holdout-lines-3: a casing size alone went below the tubing | Refused with both lines when the size is that of a casing or liner that is drawn, is wider than the casing, or is no tubing size |
| holdout-lines-4: "name it Alpha", "note that it leaks" | "it", "is", "as", "it is", "it to" (a note: "that", "is") belong to the command; in quote marks they are kept |
| holdout-lines-5: a text took the state, the serial number or the next command | A state, a short field word (sn, L, drift, qty …) and a line or cable behind a comma or a joining word are asked, in the rock and the connection too, and at the end of a name without a comma. A text longer than its field is refused, never cut. "existing", "our" and the like do not hide the item behind "note" |
| holdout-lines-6, -7 | "move row 6 up 5" and a move that lands beside another tool are asked; the main line gives the final depth |
| holdout-lines-8 | "rock coal, thickness 40" is asked, and so is a rock with a number in it or one letter away from a known one. Quote marks round a name with an inch mark are taken off |
| found while rerunning | "set note of the packer to none" and "note at 5000 ft: scale" are refused with the line to write; "packer at 4.201 ft" is asked when 4201 ft fits the well |
| holdout-tables-1: a line that starts with an empty cell moved its values one column | One function (`kit.bars`) for the four readers. The outer upright lines are edges only when every line has them; a line with another number of cells than the headings is refused. Sizes in metres and lengths in inches are asked |
| holdout-tables-2: "Average", "Max", "spare", "Packer" counted as joints | Averages and the like are left out with a note; any other word where the joint number stands is asked |
| holdout-tables-3: "No" with 225 and 1 taken for line numbers | A column that does not go up or down in small steps is asked about, in the tally and in the joint list |
| holdout-tables-4: two strings listed by length joined | Casing with tubing, or a casing that would run inside the one before it, is refused; with a liner, a hanger or a crossover between them it is asked |
| holdout-tables-5, -6, -8 | Survey: two blocks side by side and a factor in a heading are refused; two inclination columns are asked; a station marked bad, rejected, void, failed or not accepted is asked |
| holdout-tables-7 | spare, standby, backup, void, not needed, surplus, extra, optional, scrap … are asked like "not run" |
| holdout-tables-9 | A unit in the lines above the headings that differs from the heading is asked in all four readers |
| found in the last table runs | "From bottom" and "To bottom" were read as depths, so a string listed with its distance from the bit was turned upside down with only a note: such a column gives the order of the lines now, and is asked about when the items say the other end. In the joint list, "All lengths feet" above the headings, "Tally length, ft" over a column with decimal commas, and a unit behind each length ("9.61 m") in aligned text are read. Rows above a second heading line (a page break) are no longer left out as titles |
| replay-1 | The same depth in metres and in feet: the column in the unit of the page is used; asked when the two do not agree |
| differential-1 | Two rows of the well model that become one pipe: nothing is said when the roughness is the same, else the value kept, the value dropped and its depths |
| walk-1 (also in the public release) | Well Performance step ③: a station that is not complete, or that the model does not take, stays in the table as a draft with a line that says what is missing. Only whole stations go to the model; another survey, another well or an example takes the place of a draft. Checked with key presses in Chromium |
| walk-2 | The drawing in the page PDF and PNG has the small marks on the depth axis that the drawing sheet has |
| walk-3, walk-5 | "Please check, then press Enter again …"; the help says "without a gap" and "the role" |

**Asked or refused now, and read before.** "tubing at D" and "tubing D above X" without a length; a size alone that no tubing has; "move row N up M" with M above 1; a word in the joint number column; casing and tubing by length in one table (`schem-review` RW22 changed for it).
`L5-M08` of the lane fixture has `ask` now.

**Measured** with seeds not used before. The differences that the judges mark were read by the agent that made the change, not by an independent reviewer. The rows marked * are on the last code; after the other runs only the table readers and one question were changed.

| Run | Result |
|---|---|
| Repo generator, 30,000 lines from 51000000 | 0 silent, 213 asked, 19 warned; 40 of 40 the same on the page |
| The same 9,000 lines from 53000000 before this round and after it | silent 108 → 0, right 2,837 → 3,025, warned 58 → 7, refused 5,924 → 5,894 (many of its lines mix units or leave them out) |
| Independent lines, 15,000 from 45000000 | the judge marks 46 as different and 12 as no change; each one read, or its kind: 16 datum above the ground with a known ground level (it is added now, the judge expects nothing stored), 4 "move row N down by 1", the rest a value that was there already, quote marks, capital letters and slips of the judge. No wrong store seen |
| Independent tables, 1,500 from 9200000 * | 15 marked; in each the page asked and named the column or the unit |
| Independent tables, second runner, 223 from 9200000 * | 8 marked: 6 asked, 2 one depth in two units that differ by the rounding |
| Repo generators, 12,000 lines and 800 tables from 57000000 * | lines: 4,166 right, 7,757 refused, 70 asked, 7 warned, 0 silent, 60 of 60 the same on the page; tables: 639 right, 114 refused, 47 warned, 0 silent |
| Replay of the old findings * | 8 of 8 |

The two repo generators have the new forms now (ends beside something, the datum above the ground, a size alone; upright lines without outer edges). Tests: `schem-closed2.test.js` HO1 to HO9.

### 17.13 The last check of round 8 and what closes it (2026-12-23)

Eight findings of the check after 17.12; two of them were faults of the fixes there (recheck-1 and recheck-5).

| Finding | Now |
|---|---|
| recheck-1: a joint with the remark "Range 2", "Min wall" or "average wear" was dropped | Average, Max, Range and the like count only in the column of the joint number or the name (the first cell when there is none), never in a remark, and only when the word stands alone ("Avg", "Max length"); with more behind it ("Range 2", "Max OD pup") the joint is counted and asked. A cell with a joint label is a joint. "Average" or "Total" alone in a remark, without a joint number, is asked. The message names the lines that are left out, and says "Every joint of the list is counted" only when it is true |
| recheck-2: "5000 ft below the surface" was measured from the subsurface valve | The surface, the ground, the wellhead, the seabed, sea level, the rig floor and the datums are fixed words (`SURF_REF`), never a part of the name of an item. A distance from them is refused with the depth to write |
| recheck-3: "No" with 5 and 1, 2 and 1, or "225 jts" taken for line numbers | A cell with jts, joints, pcs or ea is a count: asked. Numbers that go down are line numbers only when they end at 1 on the last line. In lists of two or three lines a pipe line with one joint length (2 to 55 ft) and a number that is not its place is asked |
| recheck-4: the datum above the ground with the ground level behind it | Refused, with the two lines in the right order, when that ground level is another one than the well has. The same for well data behind "cemented to surface" that move that depth. RKB, KB or DF below the ground level on land is asked, and stays an open check (`REF_MISSING`, key `ground`) |
| recheck-5: "As Built Packer" became "Built Packer" | The words it, is and as are taken off only right behind the field word, not behind to, as, is or =; not when they have a capital letter in a line with small letters; and not in "as built", "as run", "as per" and the like. So "As Built Packer" and any text behind "to" or "is" is stored whole; "label as built", "note as built 2 ft deeper" and "note as leaking" in small letters are asked, and go in quote marks |
| recheck-6 | "note at 5000: scale", "note near 5000 scale" and "note 855: scale" are refused like the line with a unit |
| recheck-7 | `kit.bars` leaves title lines above a table with upright lines as they are, in all four readers |
| recheck-8 | Survey: a column headed Use, Valid, OK, QC, Status, Flag or the like whose cells are not all the same, or all say no, is asked, with the station that differs |

Lane case `L5-I04` ("ground level 12 m" on a well whose RKB is 9 m above sea level) has `ask` now. Tests: `schem-closed2.test.js` HO10 to HO14.
Measured before and after with the repo generators: 8,000 lines (seeds from 1 and from 90000001) the same counts, 0 silent; 500 tables (seeds from 700001): 383 right, 80 refused, 37 warned before, 388, 74 and 38 now, 0 silent in both (the six tables read now have a title line above upright lines). The new forms were typed by the agent that made the change, not by an independent reviewer.

"X nipple" and "R nipple" (17.10, open points) are asked now; "XN nipple" and "RN nipple" are still not known. The replay of the old findings is in the repository now: `schem-replay.test.js` RP1 to RP7 types or pastes every blocker and major finding of the review rounds as it was written.

## 18. Release 6.0 plan (2026-12-22)

Contract additions for the two views: `M.survey: null | { rows:[{ md_ft, inc_deg, azi_deg }], source:'typed'|'pasted'|'wellperf' }`
(≤ 2,000 rows, MD increasing, normalize reports repairs) and `M.view.mode: 'simple'|'true'`, `M.view.planInset: bool`,
added to the model at the wave-1 merge (done; defaults: `survey` null, `mode` 'simple', `planInset` true; `azi_deg` null = blank). `ctx` gains
`path` = `ctxFromSurvey(M.survey)`: `{ ok, kind:'mc'|'tvd'|'vertical', tvdAt(md), incAt(md), tdMd, warnings, at(md) → { tvd, n, e, inc, azi, dep } | null,
stations, dropped, tieIn, noAzi, anyAzi }` (the last five for kind `mc`); `WTS_schem.ctxOf(M, { fluid_ppg })` → `{ tvdAt, incAt, path, fluid_ppg }`.
`trueView(M, ctx, o)` returns the same shape as `svg()` plus `mdAt(x, y)` for picking.

1. **Wave 1 merge** — L2, L1, L3a, L5 into `wsb/int`; model additions above; cross-lane fixes; XS5 passes.
2. **Wave 2 page lanes** — P1 shell and canvas (incl. the Simple | True switch), P2 library and row panel, P3 tally and well
   data (incl. the survey editor), P4 sheet and exports (sheet option: Simple, True or both), P5 assembly records,
   TV True view (`49-calc-schem-true.js`; starts ahead of the others, it is a new file).
3. **Integration review** — code, real browser (1440 px, 390 px, iOS styling), GUI sweep; fixes; D12 for anything that fails.
4. **Help** — guide, tasks, screenshots; caps by measured need, recorded.
5. **Release** — notes v6.0, MARKETING_VERSION / VERSION_BASE 6.0, PROJECT-NOTES, CLAUDE.md, perf baseline (own commit), full gates,
   merge to master / Dev / dev-87qwkg, deploy, live check, CI and iOS archive check.

## 19. A string inside the tubing: velocity string and coiled tubing (2026-12-22; fixture `schem-7`)

Owner request 2026-12-22: "plan this also" (the velocity string template, switched off because the drawing could not show a string inside
another string). Goal: a user can add, change, move and remove a small string inside the tubing by clicking and by typing, sees it inside the tubing in
both views, gets the right checks and volumes, and can send it to Well Performance. One lane (`inner`), built on the reviewed `wsb/int`.
The base files are being edited by the review while this is written: places are named by function, never by line; if the review takes
fixture version `schem-7` or a note letter, this lane takes the next free one.

### 19.1 State today

- Both drawings nest a smaller sized string (`_lanes` in `-draw.js` and in `-true.js`), but by two different rules, and only while every size
  fits: without a size, or after a tool bore below the string's OD is entered, the Simple view draws it beside the tubing.
- On the page nobody can make one: the library card refuses while the tubing is active, and the add form makes a second string called "Tubing".
- Turning `velocityTemplate` on alone would be harmful: `template velocity to 7000 ft` replaces the rows of the production tubing.
- Checks, fit, volumes and the hand-off do not know the nesting: the fit is measured against the casing, `capTbg_bbl` adds the inner bore to the
  tubing's, a packer on the inner string ends the casing annulus, dual checks fire, and `exportTo` drops the string (or, if it is the deeper one, the tubing).

### 19.2 Scope

Built: **one** string inside **one** unhosted tubing-role string (tubing, long, short or work): a permanent velocity string (jointed or coiled) or a job
string of coiled tubing. Hung at the wellhead or at a depth. Its end may be above, at or below the end of the tubing.
Left out: section 19.14.

### 19.3 Contract

**Field.** `S.in = '<sid>'` on a string of role tubing: "S hangs in, or is run through, that string". Written only when set (never `null`, never on
casing). It is the only new model field. Absent = the string is on its own, as before.

**normalize**
1. `in` joins the known keys of a tubing string only (`_block`); on a casing string it is dropped with a `BAD_KIND` fix.
2. Remember raw string id -> string object while reading (a repeated raw id: the first one). Resolve `in` after the pending ids are given out, because the
   host may have got a new id.
3. Drop it, with a `BAD_KIND` fix that names the string, when the host is missing, is the string itself, is a casing, or itself has a valid `in` (one level).
   For a -> b -> a both are dropped.
4. Depths and sizes are never judged here (a check does that), so an edit of the host cannot silently detach the string.
5. String order becomes: casing, tubing-role strings without `in`, then those with `in`; stable inside each group. A record without `in` keeps its order. The
   engines may therefore rely on "host first".

**Functions** (names go to the fixture API lists)

```
S.nest(M) -> { <sid>: { host:<sid>, how:'in'|'size' } }                                   49-calc-schem-model.js; reads sizes and depths only
S.innerOf(M, sid, ctx) -> null for a string without `in`, else                            49-calc-schem-checks.js
  { sid, host,
    hang: { how:'wellhead'|'sealed'|'open'|'none', rowId|null, md_ft },
    over: { top_ft, bot_ft } | null,          // the depths both strings share
    belowHost_ft,                             // >= 0: how far it reaches below the end of the host
    toTopPerf_ft | null,                      // top open perforation - string end
    fit:  { verdict, od_in, lim_in, clear_in, hostRowId, rowId, unknown:[host row ids], noOd:[own row ids] },
    valves:[ids], blocks:[ids], behind:[ids], packers:[own row ids],
    vol:  { in_bbl, ann_bbl, above_bbl, below_bbl, liquid_bbl, metal_bbl, host_bbl, tail_bbl, closed_bbl } | null,
    area: { in_in2, ann_in2, host_in2 } | null,
    wtAir_lb | null, on:'wellhead' | <host sid> }
S.op.addInner(M, spec, o) -> op result; spec = { in, name, kind:'tubing'|'work', pipe:{kind, od_in, id_in, wt_ppf, grade, conn, jt_ft},
                              top_ft, bot_ft, hang:'wellhead'|'sealed'|'open'|'none', equip:true|false }     // no bot_ft: an empty string, only with hang 'none' or
                                                                                                              // 'wellhead' and equip false (describe uses it)
S.op.updateString(M, sid, { ..., in:<sid>|null })                S.op.addString(M, { ..., in })
S.op.removeString(M, sid, { inner:'keep'|'remove' })              // default 'keep'
S.wp.exportTo(M, { ..., flow:'<inner sid>'|'host' })              // section 19.9
S.stats(M, ctx).inner = [innerOf ...]                             // key present only when a string has `in`
S.fitAt(...).host = <sid>, .unknown = [ids]                       // keys present only for a string with `in`
```

**Refusals** (existing codes; `ok:false`, nothing changed)

| When (`addInner`, `addString`, `updateString`) | Code and text |
|---|---|
| host not found | `NO_STRING` "There is no string ..." (existing) |
| host is casing, itself, or already inside another string; or S already holds a string | `BAD_KIND` "<name> can hang inside a tubing or work string that is not inside another one." |
| top of S above the top of the host | `BAD_DEPTH` "<name> cannot start above <host>, which starts at <d>." |
| the top of S is not above the end of the host (an empty S is judged by its top alone) | `BAD_DEPTH` "<name> has to start above the end of <host> (<d>)." |
| S has kind long or short | `BAD_KIND` "A string inside another one is a tubing or a work string." |
| another string with the same host overlaps S in depth | `OVERLAP` "<other> is already inside <host> from <d> to <d>." |
| `addInner` with `hang:'wellhead'` and a top below the top of the host, or `sealed` / `open` at the top of the host | `BAD_DEPTH` "Give the depth it hangs at, or hang it from the wellhead." |

`addInner` without a size sets the pipe kind only: `ct` for a job string, `tubing` for a permanent one, or the kind given; the template can then be built (it needs `pipe.kind`, not a size).
A size that does not fit is **not** refused by the engine (old wells, imports); the add form and the typed command refuse it (19.10, 19.11).

**Codes added**: `CHECK_CODES` + `INNER_FIT INNER_VALVE INNER_BLOCKED INNER_HANG INNER_END INNER_BEHIND INNER_ASK` (33 -> 40; the self-test in the checks
file too); verdict `partial` "not fully checked" (5 -> 6); L1 note code `HOST_GONE`; hand-off refusals `ASK_FLOW`, `ANNULUS_PATH`; command op `innerTo`.

**Catalogue**: two entries, category `packers`, sizes blank, lengths are placeholders as for every tool:
`hangpack` "Hang-off packer (seals in the tubing)", abbr `HOP`, sym `packer_ret`, `end:'top'`, states set / unset, synonyms hang-off packer, hang-off pack-off;
`hangslip` "Hang-off tool (no seal)", abbr `HOT`, sym `anchor`, `end:'top'`, states set / unset, synonyms hang-off tool, slip hang-off.
"Does it seal the annulus?" is therefore answered by the item, needs no new field, and survives tally, CSV and describe.
Run test CL1 (no synonym shared between entries) before anything else is built on them.

`hang.how` = first row: `sealed` for `hangpack`, `latch`, `locator`, `seal` or any packer that seals; `open` for `hangslip`; `wellhead` when S starts at the top of
the host (with or without a hanger row); else `none`.

**Feature flag**: `FEATURES.velocityTemplate` stays in the frozen list; the lane sets it true in its **last** commit. The template gets
`makes:'inner'` and its first part follows `o.hang` (wellhead -> `thanger`, sealed -> `hangpack`, open -> `hangslip`, none -> no hang-off; no `o.hang`:
`thanger` when S starts at the host's top, else `hangpack`).
`op.applyTemplate` refuses a template with `needs.inTubing` on a string without `in`: `BAD_KIND` "The template Velocity string makes a string inside <name>: add it
as a new string." This guard is in the engine, so the command, the library card and the add form are all covered.

### 19.4 Rules

**R-NEST (who is drawn inside whom).** `in` always wins, whatever the sizes say. For strings without `in` (drawing only): S is drawn inside H when both have a pipe
OD (H an ID), neither is long or short (H may be long), S starts at or below the top of H, they share depth, and the largest pipe OD of S is below the smallest
pipe ID of H over the shared depths by more than 0.02 in. Pipe rows only, so entering a tool size never moves a string. Of several hosts the widest one, then list
order (as today). Both views read `S.nest`; their own copies of the rule go. Release 6.0 is not out and no pinned model nests, so no
user drawing changes; pin one model that nests by size to hold the rule.
`how:'size'` decides the drawing and check `INNER_ASK`, nothing else: volumes, codes, fit, dual checks and hand-off change only with an explicit `in`.

**R-IN (depth by depth).** A row of S is "in the host" where its middle lies between the host's top and bottom; elsewhere it stands in the casing. So below the end of
the tubing the fit, the seals and the drawing use the casing.

**R-FIT.** S is run through the host from its top, not from its hang-off. For each row of S with an OD:
limit = the smallest of the bores of the host rows from the host's top down to the row's own bottom (pipe row: drift from the pipe table, else ID; tool: entered `id_in` or
`sealBore_in`, the smaller), and, for the part below the host's end, the casing limit of today's rule.
Verdict: OD >= limit -> `tooWide`; else, when a tool on the way has no bore entered -> `partial`; else less than `FIT_TIGHT_IN` (0.125 in) clearance, or a host pipe on the way whose drift is not in the pipe table (as today) -> `close`; else `passes`.
No OD -> `noSize`. "passes" is never said while a bore on the way is unknown. The string's `fit` is its worst row: tooWide, then close, partial, noSize, passes; for equal verdicts the
smallest clearance.
*Seat exception*: a `latch`, `locator` or `seal` row whose middle lies in a host nipple, polished bore, seal bore extension or packer is compared with that
bore: OD up to 0.02 in larger or equal = "lands in <code>". That host row then does not count as a restriction for this row; the rows above it do.

Worked (example a1 + 1.9 in, 2.9 lb/ft, ID 1.610 in from 330 to 7,000 ft; tubing 3-1/2 in 9.3 lb/ft, ID 2.992 in, drift 2.867 in, all from the pipe table):

| Case | Limit | Clearance on diameter | Verdict |
|---|---|---|---|
| pipe body, no tool bore entered | 2.867 (drift) | 2.867 - 1.900 = 0.967 in | partial: the valve at 310 ft has no bore |
| valve bore 2.75 (an example value) | 2.750 | 2.750 - 1.900 = 0.850 in | passes |
| valve bore 1.80 (an example value) | 1.800 | 1.800 - 1.900 = -0.100 in | tooWide, drawn inside |

**R-VOL.** Capacity c(d) = d² x K, K = `WTS_tubulars.capacity(1)` = 0.000971426 bbl/ft per in². Intervals are cut at every pipe-size change of both strings; a tool counts as pipe of
its string (nominal size), and the text says so. `in` = c(id_S) L; `ann` = (c(ID_H) - c(od_S)) L; `metal` = (c(od_S) - c(id_S)) L; `above` = host bore over S's hang-off;
`below` = host bore under S's end; `liquid` = in + ann + above + below; `host` = host bore over its whole length; `closed` = c(od_S) x length of S;
`tail` = c(id_S) x the part below the host's end (not in `liquid`). If any pipe ID or OD needed is missing: `vol:null` and the page says which one.

Worked, S from 330 to 7,000 ft (6,670 ft), host 0 to 7,600 ft:
c(2.992) = 8.952064 K = 0.00869627; c(1.9) = 3.61 K = 0.00350685; c(1.61) = 2.5921 K = 0.00251803 bbl/ft.

| Part | Calculation | bbl |
|---|---|---|
| inside the string | 0.00251803 x 6,670 | 16.795 |
| string to tubing | (0.00869627 - 0.00350685) x 6,670 | 34.613 |
| tubing above the hang-off | 0.00869627 x 330 | 2.870 |
| tubing below the string | 0.00869627 x 600 | 5.218 |
| liquid | sum | 59.496 |
| pipe metal | (0.00350685 - 0.00251803) x 6,670 | 6.595 |
| tubing bore | 0.00869627 x 7,600 | 66.092 = 59.496 + 6.595 |
| closed-end displacement | 0.00350685 x 6,670 | 23.391 |

Flow areas (pi/4 d²): string 2.036 in², string to tubing 4.196 in², bare tubing 7.031 in². Weight in air 2.9 x 6,670 = 19,343 lb (bare pipe), carried by the
tubing at 330 ft; hung from the wellhead: by its own hanger. No strength verdict.

**R-TOT (existing totals, only when a string has `in`).**
- `capTbg_bbl` leaves out strings with `in`: it is the bore of the tubing, as before the string was added. Example a1: its tools have no ID and are skipped as today, so it stays
  0.00869627 x 7,580 = 65.918 bbl (today it wrongly rises). The liquid with the string in place comes only from `innerOf().vol.liquid_bbl` (59.496); no second figure is derived for it.
- `capAnn_bbl`: where S is in the host it takes no part, and its packers do not end the annulus. a1 stays (8.681² - 3.5²) K x 7,510 = 460.41 bbl.
- `stats.fit` and its list: packers of S that sit in the host are left out (they are in `innerOf.packers`).
- `minId`, `wtAir_lb`, `len_ft`, `joints` stay sums over all strings; every place that shows `minId` names the string of its row, and weights are shown per string.

**R-CODE.** `codes(M)`: a string with `in` goes on counting where its host ended (host `LN1`, inner `LN2`; the first tubing run of S after the host's `T3` is `T4`).
Strings without `in` keep today's codes, also when they repeat between two strings.

### 19.5 Checks (screening; texts under 290 characters; every text through the caller's number format)

| Code | Severity | When | Text |
|---|---|---|---|
| `INNER_FIT` | error | a row of S is `tooWide` (replaces `TOO_WIDE` for S), or two strings in one host overlap | "<row> does not pass <host row>: OD 1.9 in against 1.8 in. Coupling ODs are not checked (screening)." |
| `INNER_VALVE` | warn; note for kind work | S passes a host valve that has to close: symbols `sssv`, `sssv_wr`, `injv`, `tester`, `lubricator`, `sstt`. Not the annular valve | permanent: "<valve> cannot close with <S> through it: it does not shut the well in downhole. Hang the string below it, or show the valve that takes over." Wireline-retrievable: "... Its insert has to come out before the string is run." Work: "Hold <valve> open while <S> is through it: it is no barrier until the string is above it." If the row is marked as a barrier: "It is marked as a barrier and is not drawn as one." |
| `INNER_BLOCKED` | error | between S's top and end the host has a nipple plug, a standing valve, a check valve, or a valve / shear-out sub with state closed | "<row> closes the bore of <host> at <d>: <S> cannot be run through it." (then no `INNER_VALVE` for that row) |
| `INNER_HANG` | warn | S starts below the host's top with `hang.how` none; or its first row is a latch, locator or seal and no nipple, polished bore or packer of the host is there; or S starts above the host's top; or S has a hang-off item and no `in` | "<S> starts at <d> without a hang-off: say what holds it." / "<row> has no nipple or seal bore of <host> at <d> to land in." / "<S> hangs at <d>, but nothing is said about what it hangs in." |
| `INNER_END` | note | always for a permanent S, when an open perforation is known or S ends below the host | "<S> ends 2,850.00 ft above the top perforation, inside <host>. Below it the flow is through larger bores, where liquid can still collect: see the loading check in Well Performance." / "<S> ends <L> below <host>: from there it stands in <casing>." |
| `INNER_BEHIND` | note; warn when a sleeve is open or a gas-lift mandrel is live | a sleeve, control valve or mandrel of the host lies behind S; or S has a packer below its hang-off | "Behind <S>: <rows>. A sleeve cannot be shifted and a side-pocket valve cannot be pulled with the string in; what enters there goes into the space between the strings." / "<packer row> closes the space between <S> and <host>." |
| `INNER_ASK` | note, with fix | `nest` says `how:'size'` | "<S> is drawn inside <H> because it fits. Say so, and the checks and volumes follow." fix: `updateString` args [sid, {in:host}], label "Set inside <H>" |

Keys: code + the ids concerned. `INNER_END` with a1: 9,850 - 7,000 = 2,850 ft.
For S the existing checks change as follows: `TOO_WIDE` and `NOT_IN_CASING` are not raised for rows in the host; `_dualPair` answers false when either string has `in` (so
`DUAL_STAGGER`, `DUAL_FIT`, `DUAL_LAND` and the dual part of `_annulus` skip it); all others are as today.

`fitAt` texts for S: "<row> passes Tubing: OD 1.9 in, tightest bore 2.75 in (Subsurface valve, row 2); 0.85 in clearance (screening; body OD only)." and for `partial`:
"<row> against Tubing: OD 1.9 in, tightest known bore 2.867 in; not checked through 1 tool without a bore: Subsurface valve (row 2)." Its `aboveShoe_ft` is null for a row in the host.

### 19.6 Removing the tubing

`removeString(host)` with `keep`: `in` is deleted from the string that pointed at it, inside the operation (not left to `normalize`: `_ok` throws its fixes away), with note `HOST_GONE`
"<S> was inside <host>, which is gone: it now stands on its own. Remove it too, or choose what it hangs in." (ids: S). The standing `INNER_HANG` (a hang-off item without `in`) keeps saying it
afterwards for a string hung at a depth. With `remove` both go, notes as today. The page asks first: **Remove both** | **Keep <S>** | Cancel.

### 19.7 Drawing (both views)

1. `_info`: `host` from `S.nest`, then the drawn sizes. No OD: drawn at 0.55 of the host's pipe bore, ID 0.86 of that, `sized:false`, dashed walls. OD that does not pass: drawn at 0.80 of that bore, and a tool OD wider than the bore is drawn as wide as the bore. Text and checks
   always carry the real sizes. With `in` a string is never put in a lane of its own, and never makes one.
2. `boreAround(I, S, md)`: the host's row bore at md (the smaller of pipe ID and entered tool ID) while md is in the host, else the casing or hole there. Used in `rcOf`, `sideRoom` and the line
   routing of `-draw.js`, and in place of `S.host.id_in * s` in `-true.js`. So a packer below the tubing end reaches the casing.
3. Paint order: dimmed first, then strings without a host, then hosted ones, then list order. Same output as today for wells without nesting.
4. Gap: Simple keeps `MIN_ANN` (5 px, 1.5 px at the narrowest squeeze today): for a hosted string the least is 3 px, taken from the inner bore. True view: when the host's
   drawn half-bore is under 5 px the inner string is one 2 px line in its colour, else it keeps 1.5 px to each host wall.
5. Colour: three keys `inner`, `innerEdge`, `innerBore` in every theme (dark, paper, print), beside the 13 symbol keys (`SKEYS` is pinned by `schem-sym` and `schem-l3a-parts` and stays);
   the pipe symbol of a hosted string gets the usual palette with steel, steelEdge and bore replaced by them; contrast of `innerEdge` to `bg` and to `steelEdge` at least 3 : 1. They colour the pipe of a hosted
   string; its tools keep the tool colours. Legend row "String inside the tubing", only when there is one.
6. Names: one label per hosted string at its top row, type `inner`: "Velocity string 1.9\" in Tubing" / "330 to 7,000 ft" (without a size: "size not entered"). Its row labels carry a 3 px mark in
   `innerEdge`, and their leader ends on the inner row. Labels outside the tubing are unchanged.
7. A host valve in `innerOf.valves` is drawn with state open (flapper folded back) and a small warning mark; in the barrier view its barrier outline is not drawn. The stored state and barrier stay.
8. The row-number column says whose numbers it shows ("No. - Velocity string") when a hosted string exists and the drawing is at least 480 px wide.
9. `probe().strings[]` gains `inside:<sid>` for a hosted string; `_probeText` says "inside Tubing".
10. A well with no hosted and no size-nested string gives byte-identical SVG, layout and probe (gate INN9).

### 19.8 Pressing, dragging, dropping

- Simple view: as today, a press picks what is drawn there (inner string over its width, tubing on its walls and in the gap).
- True view: a press inside the tubing picks a row of the **active** string where that string has that depth, else of the string under the pointer. (Today the 7 px hit band of the inner string covers
  the tubing completely.) The string tabs choose the string; this needs no extra control on a phone.
- `api.mdAt` keeps its meaning (fixture D-n). `dropAt` and the drop of a library drag use the active string when it is the tubing or its inner string and reaches that depth, else the string under
  the pointer. The ghost line names the string, as today.
- Dragging the hang-off row changes the top of S and keeps its end (`updateString {top_ft}` in mode fit).

### 19.9 Well Performance

Rows sent: the **whole** tubing, then the **whole** inner string, then the casing. Not cut pieces. The well model already takes the smallest bore at each depth. Measured on `wsb/int` with the
19.4 example: flow bores 2.992 in (7,600 to 7,000 ft), 1.610 in (7,000 to 330 ft), 2.992 in (330 ft to surface); annulus A 460.42 bbl, as with the tubing alone. Cut into three pieces the
bores are the same, but annulus A becomes 516.40 bbl and the tubing is read as one tapered string.

`exportTo` chooses the path string among the strings without `in`; work strings come after all others (today the deepest string wins, even a work string: this changes for records without `in` too, and is recorded; before the change,
search the tests that export a tubing with a deeper work string and list them under "changed on purpose").
A hosted string never counts as "beside" its host. Then, if the path string holds S:

| Case | Without `o.flow` |
|---|---|
| S is a job string (kind work) | sent without S. said: "<S> is a job string and is left out: the flow is up <host>. With it in place the flow area is smaller." |
| hang-off sealed | sent with S. said: "The flow is up <S>: <host> to 7,000 ft, <S> from 7,000 to 330 ft, <host> above it." |
| wellhead, open or no hang-off | `ASK_FLOW` "Which way does the well flow: up <S>, or up <host> as if <S> were not there? Flow up the space between them cannot be sent." with `error.choices` = [{flow:<sid>, text}, {flow:'host', text}] |

`o.flow` = a sid or `'host'` overrides all three. When S is sent from an unsealed hang-off, said adds: "The space between the strings is taken as shut in at surface."
`ANNULUS_PATH`: S would be sent and the stored path of the well model (`o.wp.well.path`) is annulus: "The well model is set to annulus flow. It would use the space between the casing and <S> and leave out <host>. Set its
flow path to tubing first." (Measured today, without any message: 8.681 - 1.900 = 6.781 in.)
S without an OD or ID while asked for: refused as today's "no OD and ID", naming S; never silently sent as the bare tubing.

The overlap warning and the extra tubing load case on Casing & Integrity: one helper in `49-calc-wp-well.js`, `innerTubing(strings)` -> indexes of tubing rows that share more than 0.5 ft with another tubing row and
whose OD is below that row's ID. Uses, each a few lines and without effect when it returns []:
- `_strings` there: the `STRING_OVERLAP` text for such a pair: "The 1.900 in string runs inside the 3.500 in tubing between 330 and 7,000 ft MD: the flow is up the inner string there." Code unchanged. If the path is annulus, one more
  warning `ANNULUS_INNER`: "Annulus flow is worked out between the casing and the inner string: the tubing around it is left out."
- `49-calc-wp-integ-loads.js` (`tubs`) and `49-calc-wp-integ-tsf.js` (`_strings`): inner rows are not part of the production tubing; warning `INNER_STRING` "The inner string is not load-checked." (Read in the code: with a tapered
  tubing the string-force grid would otherwise take the inner string as tubing below the first section, and without a packer depth it would take its end as the shoe.)
- `49-calc-wp-system.js` `_tubingDesign`: with an inner row it answers `NO_TUBING` "The tubing-size study does not size a string inside the tubing."
These three files belong to released pages: this is its own commit, last before the flag. If a frozen identity test (`wellperf-identity`, `integ-identity`) changes, the commit is dropped and `exportTo` says instead:
"Casing & Integrity lists <S> as a second tubing row: ignore its load case."

`importFrom`: take the rows of `innerTubing` out before the tubing rows are grouped (otherwise an inner row splits a tapered tubing into two strings), add them last with `in` = the string around them, name "Inner string", said "inner
string 1.9\" 330 to 7,000 ft, inside the tubing".

Page (`_wpHtml`, `_wpOut` of `-ui-well.js`): for `ASK_FLOW` two radio buttons and the pipe table of the picked choice; *Send* stays off until one is picked. The choice is not stored.

### 19.10 Page

- **Add**: `ADD_ITEMS` gains `['inner', 'String inside the tubing']` right after *Tubing string* (off, with the reason "Add the tubing first", when no string can be a host). The dialog `addstring` takes `inner`:

  | Field | Rule |
  |---|---|
  | What | Velocity string (stays in the well) \| Coiled tubing (a job) -> kind tubing \| work |
  | Inside | the possible hosts; preset = the active one, else the only one |
  | Size | listed tubing sizes that pass the host's drift, "Other size: type OD and ID", "Not known yet" |
  | OD, ID, weight | for "Other size"; pipe kind `ct`. No coiled tubing size is listed: the pipe table has none (D7) |
  | Hangs | From the wellhead \| Hang-off packer, seals \| Hang-off tool, no seal \| Nothing entered |
  | Hang-off depth | preset, when the host has a valve of `INNER_VALVE`: the bottom of the lowest one, and Hangs = hang-off packer |
  | End depth | required |
  | Equipment | Velocity string template (preset for a velocity string) \| Bare pipe |

  Under the fields, live: the `fit` text, and "<valve> cannot close on it" when that applies. OD >= the limit: "3-1/2\" does not go inside Tubing (tightest bore 2.867 in). Pick a smaller size." and *Add* refuses.
  No size: "Fit not checked." *Add* = `op.addInner`, one undo step, the new string becomes active.
- **Change**: next to *Remove <name>* a button *Change <name>...* for every tubing-role string: the same dialog as `addstring` arg `edit`, with Name, Inside (with "not inside another string"), top or hang-off depth, end depth, OD, ID,
  weight, grade, Remove. One `updateString`. A new hang-off depth keeps the end; the dialog says so. (There is no such panel today for tubing; no new module is added.)
- **Names**: default "Velocity string" / "Coiled tubing", then " 2", " 3".
- **Library pane**: the velocity card reads "adds a new string inside <active tubing>" and opens the dialog; on an active hosted string it fills that string like any template. Suggestions and the example chips for a hosted string: "velocity string to <d>", "landing nipple at <d>",
  "pull the velocity string"; never a production packer or a sleeve.
- **Row panel**: the fit box title is "Fit in <host>" for a row in the host.
- **Tiles and lines**: "String bottom" -> "Bottom of <active string>"; the packer line stays about packers against the casing. Report summary "Bottom of the inner string" -> "Bottom of the tubing" (deepest string without `in`), and per hosted string one `.rbox` "<S> - inside <host>": size, hangs at / by,
  end, fit, the volumes of R-VOL (two lines first: "Liquid in the tubing with the string in", "Pipe metal displaced"), flow areas, weight and what carries it, "Pipe body only; tools counted as pipe (screening)".
- **Phone (390 px)**: opening the string tools scrolls the active tab into view; the name in "Commands work on: ..." is a button that lists the strings; under 480 px the drawing shows the string's name label and its row labels without the mark's second line.
- **Exports** (only when a string has `in`, so other files stay identical): tally and sheet titles "String tally - Velocity string, inside Tubing"; a last column "Inside" in the CSV and workbook tally; the report box as rows of the sheet's data table; "Volume of the inner strings" -> "Volume of the tubing bore", and
  one row "Liquid in the tubing with <S> in" per hosted string; "Smallest entered ID" with the string's name. The numbers beside the drawing on a sheet are those of the named string.

### 19.11 Typed commands

Grammar, before `_kTubing` in `KEYWORDS`:
`[run|hang|add] [new] NAME [SPEC] [inside STRING] [from DEPTH | from the wellhead] [to DEPTH] [inside STRING] [, FIELD VALUE ...]`, NAME = velocity string | siphon string | coiled tubing | inner string;
also "SPEC NAME ..." and "run SPEC inside STRING ...". `to DEPTH` may be left out only with `hang none` or when the line changes a string that exists.
New field words for this op: `pipe coiled tubing | tubing | drill pipe`, `kind permanent | work`, `hang sealed | open | none`.
`-> { op:'innerTo', args:{ what, host, size_in, wt_ppf, grade, top_ft|'wellhead'|null, md, opts, assumed } }`.

EXEC rules, in this order:
1. A hosted string that the name means already exists (its name, or the only hosted string of that kind) and the line has no `new`: the line changes it (end, top, size).
2. Host: `inside STRING`, else the active string if it can be a host, else the only one; none -> `NO_TARGET` "There is no tubing to hang it in: start one, for example tubing 3-1/2 to 3000 m."; several -> `AMBIGUOUS`.
3. Where it hangs, not said: host without such a valve -> the wellhead, said in a note. With one -> `NO_DEPTH` "Say where it hangs: from <d> (right below <valve>), or from the wellhead (then <valve> cannot close)."
4. A stated depth: hang-off packer unless `hang` says otherwise, said in the preview. A depth inside a valve row -> `BAD_DEPTH` with the first depth below it.
5. Size: a listed one gives ID and weight and pipe kind tubing; another needs its unit, gives pipe kind `ct`, and without `id` the note "No inside diameter: volumes and the flow path cannot be worked out. Add, for example: id 40 mm." No size: added, note
   "Its size is not known yet." OD >= the limit -> `BAD_LEN` with the fit text.
6. "coiled tubing" makes kind work with bare pipe, unless the verb is `hang`; the others make kind tubing with the template.
7. The preview always contains "inside <host>".

General rules, needed as soon as two tubing strings exist:
- A string name in the command wins over the active tab: `<string name> to DEPTH`, `rename STRING to TEXT` (the existing `set name`), `set STRING top to DEPTH`, `pull|remove|delete [the|string] STRING`.
- "tubing to DEPTH" with a hosted string active means the tubing around it, and the preview names it. Today it moves the velocity string.
- `velocity string`, `siphon string`, `coiled tubing` and `inner string` join `_resolveString` for hosted strings (a name first); several -> `AMBIGUOUS`.
- A row code or name typed for the tubing or its inner string is looked for on the string it is aimed at first; a **code** not found there is then looked for on the other one of the pair (`_matchRows` / `_resolve` look at one string only
  today). The preview names the string.
- `at DEPTH to DEPTH` after one of the names reads as `from DEPTH to DEPTH`; the names are also taken out of the item reader, so "hang coiled tubing at ..." is no longer an unknown item.
- `template velocity [to DEPTH]` = `velocity string [to DEPTH]`.
- "capillary string inside ..." -> `UNKNOWN_ITEM` "A capillary inside the tubing is not drawn yet. A line clamped outside it: capillary line to <row>." The names of the external line stay.

`describe`: `inner string 1.9 in 2.9 lb/ft inside string 5 from 330 ft, name Velocity string[, id ...][, pipe coiled tubing][, kind work], hang none`; the rows follow as for every string (`hang none` keeps the template and the hang-off out: the rows bring them). Host lines always come first (19.3, rule 5). The
sentence in `left` about a coiled tubing pipe goes for hosted strings.

**Phrases** (fixture `PHRASES`, base a1, Tubing active, feet unless noted; preview and refusal texts pinned)

| # | Typed | Result |
|---|---|---|
| 1 | velocity string 1.9 from 330 to 7000 | new, inside Tubing, 1.9 / 1.610 in, 2.9 lb/ft, hang-off packer at 330, end 7,000 |
| 2 | velocity string 1.9 to 7000 | `NO_DEPTH`, names 316 ft and the wellhead |
| 3 | velocity string 1.9 from the wellhead to 7000 | hanger at 0; the preview says the valve cannot close |
| 4 | velocity string from 330 to 7000 | added without a size, note |
| 5 | velocity string 3-1/2" from 330 to 7000 | `BAD_LEN`: does not go inside Tubing |
| 6 | run 1.9 inside the tubing from 330 ft to 7000 ft | as 1 |
| 7 | siphon string 1.9 from 330 to 7000, hang open | hang-off tool, no seal |
| 8 | coiled tubing 50 mm from the wellhead to 2100 m, id 40 mm | work string, bare pipe `ct`, OD 1.9685 in, ID 1.5748 in, end 6,889.76 ft (sizes are free examples, not a product) |
| 9 | coiled tubing 50 mm from the wellhead to 2100 m | as 8 without an ID, note |
| 10 | hang coiled tubing 50 mm from 330 ft to 7000 ft, id 40 mm | permanent, template |
| 11 | velocity string 1.9 from 312 to 7000 | `BAD_DEPTH`: 312 ft is inside the valve, first depth below it 316 ft |
| 12 | (after 1) velocity string to 7200 | end 7,200, top stays |
| 13 | (after 1, Velocity string active) tubing to 7500 | the Tubing ends at 7,500, not the velocity string |
| 14 | (after 1) set velocity string top to 400 | top 400, end stays |
| 15 | (after 1) rename velocity string to Siphon | name |
| 16 | (after 1) pull the velocity string | removed |
| 17 | (after 1) move LN2 to 6900 | the inner nipple, whichever of the two strings is active; LN1 is the tubing's |
| 18 | (after 1) new velocity string 1.9 from 330 to 7000 | `OVERLAP`: Velocity string is already inside Tubing from 330 to 7,000 ft |
| 19 | template velocity to 7000 | as 2; the rows of Tubing are unchanged |
| 20 | velocity string 1.9 to 7000 on a blank well | `NO_TARGET` |
| 21 | hang coiled tubing 50 mm at 330 ft to 7000 ft, id 40 mm | as 10 |
| 22 | capillary string inside the tubing to 7000 | `UNKNOWN_ITEM`, the text above |

### 19.12 Example well i9

`SPEC_I` "Example well I-9", ft, elev 420, gl 402 and surface tree as the other samples (else `REF_MISSING` is a warning), the usual example note, gas producer, `_make` with a new optional spec key `in:<index of the inner entry>` per inner string. Pipe from the pipe table only.
Casing: conductor 20 in to 150 ft; surface 13-3/8 in 68 lb/ft to 1,800 ft; production 7 in 29 lb/ft to 9,600 ft, cement top 6,000 ft.
Tubing 3-1/2 in 9.3 lb/ft to 9,120 ft: hanger, pup, valve at 300 ft with control line (ends 306 ft), packer at 9,000 ft, landing nipple at 9,060 ft, entry guide. Bores of hanger, valve, packer and nipple 2.75 in, each row with the note "Example value"; the pup joint has the tubing's ID.
Velocity string 1.9 in 2.9 lb/ft inside it: hang-off packer at 400 ft, landing nipple, one joint, mule shoe, end 9,080 ft. Perforations 9,200 to 9,260 ft, PBTD 9,500 ft.
Expected by hand: string end 9,200 - 9,080 = 120 ft above the top perforation, 40 ft above the tubing end; pipe clearance 2.75 - 1.9 = 0.850 in, `passes` (the string's own tools have no OD, so its `fit.verdict` is `noSize` and names them); over 8,680 ft: inside 21.857, string to tubing 45.044, above 3.479, below 0.348, liquid 70.727, metal 8.583, tubing bore 79.310 bbl.
Checks: notes only (the valve is above the hang-off, so no `INNER_VALVE`; `INNER_END` is one of the notes). Send: with the string, no question (sealed).
Tests that loop over all samples with exact key lists of a string or of `stats` will meet `in` and `stats.inner`: they get the optional keys, not a relaxed test. Sample lists to extend: `schem-lib` LB, `schem-l2-samples` SW1, `_schem-l2.js` SAMPLES, and the "eight samples" wording.

### 19.13 Edits, tests, order

**Edits per file**

| File | Functions |
|---|---|
| `49-calc-schem-model.js` | `normalize`, `_stringPatch`, `addString`, `updateString`, `removeString`, `codes`, `_applyTemplate` (guard); new `nest`, `op.addInner` |
| `49-calc-schem-checks.js` | codes, severities, verdicts, methods row `schem.inner_volumes` (assumption); `_fitOf`, `_runChecks`, `_dualPair`, `_packerRows`, `stats`, `_annulus`, `exportTo`, `importFrom`; new `innerOf` |
| `40-calc-schem-lib.js` | two entries; template `velocity`; `fits` (host = `in` of the string, else the named, else the only one; judges with `innerOf` rules, all host rows, and the host's end); `SPEC_I`, `_make`, `SAMPLES` |
| `49-calc-schem-draw.js` | themes, `_info`, `_lanes`, `_radial1` (3 px), `boreAround`, `layout` (`rcOf`, `sideRoom`, lines, order, labels, numbers heading), valve state, barrier outline, `legend`, `probe` |
| `49-calc-schem-true.js` | `_info`, `_lanes`, paint order, `drawTool` bore, thin inner line, labels |
| `49-calc-schem-cmd.js` | `_kInner`, `EXEC.innerTo`, `_resolveString`, `_target` use in `stringTo`, `EXEC.template`, `describe`, `complete`, HELP, EXAMPLES |
| `49-calc-schem.js` | `ADD`, `ADD_ITEMS`, `_addHtml` / `_addRead` / `_addAct` (inner, edit), remove question, `_hitRow` (True view), `dropAt`, tiles, chips, summary, tab scroll, string list button |
| `49-calc-schem-ui-lib.js`, `-ui-row.js`, `-ui-well.js`, `-ui-tally.js` | template card; fit title; hand-off choice; tally title |
| `49-calc-schem-sheet.js`, `-io.js` | titles, last column, summary rows |
| own commit: `49-calc-wp-well.js`, `49-calc-wp-integ-loads.js`, `49-calc-wp-integ-tsf.js`, `49-calc-wp-system.js` | `innerTubing` and its uses (19.9) |

**Fixture** `_schem-shapes.js` -> `schem-7` (new pin in `schem-shapes`): string key `in` (optional), 40 check codes and severities, 6 verdicts, `HOST_GONE`, hand-off codes, `innerTo`, API names, `innerOf` shape, optional `stats.inner` / `fitAt.host` / `fitAt.unknown`, phrases, header note D-ac. New base models in
`tests/_schem-inner.js`: IN1 a1 + example 19.4 (sealed); IN2 the same from the wellhead; IN3 the same with the valve bore 1.8; IN4 no size; IN5 coiled tubing job; IN6 end below the tubing (7,650 ft) with a packer below it; IN7 dual e5 with a string in the short string; IN8 seal assembly landed in a nipple of its own bore;
IN9 a closed plug on the way; IN10 a tapered tubing; SZ1 two strings without `in` that nest by size.

**Tests** (new files; every expected number is written as a term, e.g. `cap(2.992) * 7600`, never read back from the engine)

- `schem-inner-model.test.js`: INM1 `in` survives every op, clone, undo, restore, file and `rev.diff` (listed as "changed"); INM2 normalize: absent key never written, new host id followed, self, casing, chain and loop dropped with a fix, idempotent, order; INM3 every refusal of 19.3 changes nothing; INM4 `addInner` for the four hang-offs;
  INM5 `removeString` keep and remove, the notes, `INNER_HANG` afterwards; INM6 codes: LN2, unique in the pair, a1 and e5 unchanged; INM7 the template guard.
- `schem-inner-checks.test.js`: INC1 fit table of 19.4 and the seat exception; INC2 never "passes" with an unknown bore; INC3 each new check with its text, severity and fix, and silence in the opposite case; INC4 wireline-retrievable, annular valve, job string, barrier; INC5 no dual check and unchanged casing annulus on IN7; INC6 volumes by hand on IN1, IN6, IN10 and
  in + ann + above + below + metal = tubing bore; INC7 `capTbg_bbl`, `capAnn_bbl` and `stats.fit` equal to the well without the string (65.918 and 460.41 bbl on a1); INC8 `INNER_ASK` and its fix.
- `schem-inner-draw.test.js`: IND1 both views agree on every base model; IND2 IN3 and IN4 stay inside, dashed or clamped; IND3 gap >= 3 px at 900, 390 and 330 px; IND4 paint order whatever the list order; IND5 packer width below the tubing end; IND6 names, marks, legend, open valve, barrier; IND7 a press in the True view follows the active string; **INN9** SVG, layout, codes, stats, checks and normalize byte-identical to the base commit, except the hand-off rule for work strings,
  (hashes recorded before the first edit) for the eight samples and every fixture model without nesting.
- `schem-inner-cmd.test.js`: INX1 the 22 phrases; INX2 `describe` -> `plan` gives the same model for IN1 to IN10, feet and metres, with and without the decimal comma; INX3 suggestions; INX4 no other pinned phrase changes.
- `schem-inner-wp.test.js`: INW1 rows whole and host first; bores by depth as in 19.9; INW2a (always) on IN1: annulus A and every value of the tubing's own load cases equal to the tubing-only run; INW2b (only with the commit of step 10; dropped with it) no load case for the inner string, and string forces equal to the tubing-only run, also for IN10; INW3 `ASK_FLOW`, its choices, `ANNULUS_PATH`, job string, missing ID; INW4 export -> import gives `in` back, also for a tapered tubing; INW5 a work string is not the path; INW6 the three released engines unchanged on wells without an inner row.
- `schem-inner-page.test.js`: ING1 add, change, remove through the dialog; ING2 refusals in the form; ING3 library card; ING4 drop on the active string; ING5 tiles, report box, CSV, workbook, sheet; ING6 no imperial unit in Metric.

Changed on purpose: `schem-int-w1` IW5 (its loop allows notes only, so it adds the string below the valve), `schem-l2-templates` (flag, `fits`), `schem-l5-text` (template suggestion), `schem-p2-lib` (template list), `schem-l1-checks` (33 codes), the sample lists. No schematic test pins "Bottom of the inner string" or the tile "String bottom"
(`hydr-circ` has the words for another page); search again before the change.

**Browser gate** (Chromium, clicks and typing only, 1440 and 390 px, both views, dark and paper; look at each picture): make by form and by typing, no size, bore too small, end below the tubing, hang-off at the wellhead and at depth, move, rename, change size, remove the tubing (both answers), send with each answer, sheet and report.
Then the gates of section 12.

**Order**: (1) hashes for INN9, fixture and base models, hand numbers; (2) catalogue entries; (3) model; (4) checks, volumes, stats; (5) both drawings; (6) commands and describe; (7) hand-off in the schematic; (8) page, sheet, exports; (9) example i9; (10) the Well Performance and integrity commit; (11) browser gate; (12) flag on, the four flag tests, rebuild.
Until (12) nothing is offered. If (5) or (11) fails, the flag stays off and the release record says so (D12); a stored `in` is then still read, kept and drawn.

**Help** (wave 3): one part "A string inside the tubing" in the page guide and the task "How do I add a velocity string?" from i9. A picture only if the caps decision of wave 3 has room; the image cap is not raised for this.

### 19.14 Left out, and why (named in the release record)

- **Capillary inside the tubing**: "capillary string" is the clamped outside line in the catalogue, and it needs a thin drawing and its own end tools.
- **Wash pipe and stinger in a lower completion**: they need a host that changes with depth and screens on a casing-role liner. Such a string can be drawn, but not by the rules above.
- **A string inside a string inside the tubing**, and two strings beside each other in one tubing: refused with a reason.
- **Flow up the space between the strings, or both ways at once**: the well model has one path, and its annulus is casing to tubing. Listing the tubing as a liner would give the bore but damage the integrity page.
- **Coiled tubing sizes, coupling and upset ODs**: not in the pipe table (D7). Typed sizes; the texts say "body OD only".
- **Loads, stretch, buckling, critical rate**: no new physics here (D8); the notes point to Well Performance and Casing & Integrity.
- **A switch that hides or shows the inner string** and a second press that goes one string out: the tabs do it.

### 19.15 How the critiques were settled

| Question | Decision |
|---|---|
| Cut pieces or whole rows to Well Performance | whole rows, tubing first; both reviewers and the measurement agree |
| Two nesting rules, or "as today" | one rule on pipe bodies, drawing only; `in` always wins |
| Two or three levels | one: every real case in scope needs one, and rules, codes and order stay simple |
| Codes: prefix or count on | count on from the host; typed references stay unique |
| Drop and press: inner first or active first | active first, except a press in the Simple view, which picks what is drawn there |
| "Seals the annulus" as a field | two catalogue items instead of a field |
| Host removed | asked on the page; engine keeps, says so, and a check stays |
| Change released engines | yes, small and in an own commit that can be dropped |

### 19.16 Record of the engine half (steps 1 to 4, and the engine part of step 7; 2026-12-22; fixture `schem-7`)

Files: `40-calc-schem-lib.js`, `49-calc-schem-model.js`, `49-calc-schem-checks.js`. Tests: `schem-inner-identity` (INN9), `schem-inner-model` (INM1 to INM8), `schem-inner-checks` (INC1 to INC8),
`schem-inner-wp` (INW1, INW2a, INW3 to INW5). Base models and hand numbers: `tests/_schem-inner.js`; recorded hashes: `tests/_schem-inner-base.js` / `.json` (68 wells, both views, dark and paper). The names and
shapes of 19.3 are built as written; the phrases of 19.11 are in the fixture key `INNER.PHRASES` for the command lane. `FEATURES.velocityTemplate` is off.

**Where the plan met the reviewed engine or said two things**

| Point | Built |
|---|---|
| R-CODE | Nothing to change: since 17.7 the codes count on through all inner strings, and a string with `in` stands last. A-1 has five pipe runs, so the first run of the string inside is T6 |
| The feature flag and `op.addInner` | The flag is about what a page offers (`templateKeys`, `applyTemplate`, the typed template). `addInner` uses the template's rows also while the flag is off, so the other lanes can be tested; until the flag is on **no page control or command may call it** |
| `addInner`, not said in 19.3 | `hang` not given: the wellhead at the top of the host, else sealed (permanent) or none (job). `equip` not given: true for a permanent string, false for a job. Bare pipe with `sealed` / `open` starts with the hang-off item; with `wellhead` / `none` it has no item. A name already used gets 2, 3. A job string with the template stays a job string |
| Refusals of `updateString` | A hosted string is judged again only when the change touches `in`, its top, its end or its kind, so a string that already breaks a rule (an old record, a host cut short) can be renamed or taken out |
| R-NEST | As written, and: a string that holds one by `in` is itself not put inside another one by its size (one level). One fixture scenario (SC11B, a 2-3/8" work string with a tool wider than the tubing bore) nests by the new rule and not by the old one: it gains the note `INNER_ASK`, and the drawing lane will meet it. The other 67 wells are identical |
| Verdict `outsideRange` | Kept for a packer with an entered setting range, against the bore it sets in. Order of the worst row: tooWide, outsideRange, close, partial, noSize, passes |
| `partial` | Also when a pipe run of the host, or the casing below the host, has no bore entered |
| `fitAt` of a row of S | `host` = the string the row stands in; `null` for a row below the host, in the casing. `casing` and `pass` name the host by its id where the row is in it |
| `innerOf().valves` / `.blocks` | A valve whose state is entered as closed is in `blocks` only. A state that is not entered is not taken as closed |
| `innerOf().packers` | Packers that seal and stand in the host (the hang-off packer too). One below the end of the host stands in the casing: it stays in `stats.fit` and, being the deepest, ends the annulus as in every well (model IN6: 460.41 bbl becomes 468.02 bbl, the 9-5/8" by 3-1/2" to 7,600 ft and by 1.9" to 7,630 ft) |
| `INNER_HANG` | Two more cases: the string starts above the host, or below its end (possible after an edit of the host) |
| `toTopPerf_ft` | Open intervals only; squeezed and planned ones do not count |
| Volumes | A tool counts as the pipe above it (at the top: the first pipe below). `vol` and `area` are `null` when a size is missing and also when the string is as wide as the bore. In a tapered tubing the areas are those of the longest interval |
| `leftOut()` | The rows of S without a bore are not counted: they are no part of `capTbg_bbl` |
| `exportTo` | A missing size of S is refused also for a sealed hang-off, with `error.choices` = the host. `o.flow` = S makes the host of S the path string (a string inside the short string of a dual well). S whose host is not sent is named. No existing test sends a tubing with a deeper work string |
| `importFrom` | Has the rule of `innerTubing` itself, so it does not depend on the commit of step 10. A second inner row at one depth stands on its own instead of failing the import |
| `fits()` | A string named that hangs in nothing is the host of the new string (that is what the library card asks); several hosts and none named is refused |
| Catalogue | One synonym more on `hangpack`, so that the text `describe` writes ("add hang-off packer (seals in the tubing)") reads back |

**Measured (INW2a)**: with the released engines unchanged, annulus A and every point of every load case of the tubing's own rows are identical with and without the string inside.

**For the other lanes**

- `setBottom` changes the last free run (rule 4.3). The template ends with nipple, one joint, mule shoe, so an end more than that joint shallower answers `WOULD_CUT`, and a deeper end lengthens the tail joint while the nipple stays. The
  command and the *Change* dialog should build the string again (template) or say so.
- The new verdict `partial` needs its colour and word on the page (`VERDICT_WORDS.partial`).
- Not built here: drawings, commands, page, sheet and exports, example i9, the commit of step 10 with INW2b and INW6, the flag.

#### 19.16 I — integration (steps 11 and 12, needs of the lanes, leftovers of the review; 2026-12-22; fixture `schem-8`)

The three lanes are merged and `FEATURES.velocityTemplate` is **on** (default of `49-calc-schem-model.js`). Tests: `schem-inner-int` (INZ1 to INZ7). Of the notes below, this block wins.

| Point | Built |
|---|---|
| End of a string inside the tubing | The page took the longest run, the typed line the deepest run longer than 2.5 joints. One operation now, `op.setEnd`: the deepest one, so a tool in the middle of the string keeps its depth. Page, typed line, *Land here* and the fixes call it; a string on its own is `setBottom` |
| Fixture | `schem-8`, header note D-ad: `op.setEnd`, phrase IX-13 is "tubing to 7700" ("tubing to 7500" cuts the packer of A-1 at 7,510 ft and is tested as a refusal), the optional keys of a string inside, `innerRows` / `innerFit` / `odName` |
| Gate INN9 | One listed exception, confirmed: SC11B, a 2-3/8" work string without `in` that fits by its pipe, is drawn inside the tubing as R-NEST asks and gets the note `INNER_ASK`. The other 67 wells are byte-identical |
| Suggestions | The page hands the well to `complete()` (`env.model`), so "velocity string to …" and "pull the …" are offered (0.04 ms a call) |
| Press in the True view | Two layers do the same thing: the bands of the drawing and `_tvPick` of the page. Both follow the active string; kept, because the page rule also serves presses beside the bands. Real presses at 150, 3,500 and 7,300 ft with either string active and on labels, 1440 and 390 px, are right |
| Sheet | The legend also shows when the string inside is the only thing it explains |
| Help | One part of the page guide; the caps rise by the measured need (`help-content.test.js`). The task "How do I add a velocity string?" of 19.13 is **not** written |

**Leftovers of the review**

| Point | Built |
|---|---|
| (a) A change of only a grade, connection, joint length, rating, serial or part number, maker, material or note kept the report fingerprint | Result row "Content code, changes with any detail of the well" in the Summary: twelve letters from the SHA-256 of the stored schematic. Left out: view, sheet settings, kept revisions (their snapshots), dismissed checks, id counters; ids count by their order. Numbers are taken to 12 digits. Letters without vowels, so no unit system, decimal mark or number reader touches it. It shows that something changed, not what; the change list of the revisions does. It takes the place of the last paragraph of the check in 17.6 ("not in the results") |
| (b) Labels cut on the sheet | Option `whole` of the drawing, set by the sheet only, so the drawing on the page is unchanged. Real text widths instead of a count of characters; a name goes on in a second line, else is shortened at a word (or a hyphen); a depth range is written shorter, then smaller (8 px at least), at last the first depth with its unit. Also: names in the well data and `_cut` stop at a word. No cut number on A4, A3 and Letter, both ways, for all nine examples in ft and m (INZ4) |
| (c) Pre-drift lists past the edge | The cause was the least width of the columns: 22 px over at 1280, 121 px at 1181, up to 108 px at 985 and, in the list of records, 230 px. The figure steps aside below 1310 px, records become cards below 1270 px and items and make-up below 1130 px. Nothing stands out from 985 to 1440 px |
| (d) A last sheet of notes only | When the last sheet has nothing but notes and legend, the sheets are laid out again closer (2 px between table rows instead of 4) and kept when one is saved. Of 162 combinations 27 ended so before, 9 now. Still so: C-3 on A4 portrait, on A4 landscape in the True view and on A3 landscape; H-8 on Letter portrait |

**Browser gate of 19.13** (Chromium; 1440 and 390 px, dark and paper; both views; clicks and typing, the well itself loaded from the File menu): form and typing, no size, narrow valve bore, end below the tubing, hang-off at a depth and at the
wellhead, coiled tubing, move, rename, new size, dragging the hang-off (the end stays), removing the tubing with both answers and one undo, sending with each answer, tally, sheet, report. No page error, no page wider than the window. Pictures were looked at.

**Left**: no WebKit and no real device. On the Well Performance page two side-by-side tubing rows whose smaller OD is below the larger bore are read as one inside the other (19.9; the rows hold no more).

#### 19.16 D — drawings (step 5; 2026-12-22)

Files: `49-calc-schem-draw.js`, `49-calc-schem-true.js`. Tests: `schem-inner-draw` (IND1 to IND8); `schem-inner-identity` (INN9) now lists the picture of SC11B too. The symbol files did not change.

| Point | Built |
|---|---|
| Nesting | Both views read `S.nest`; their own rules are gone. Without the engine nothing is nested. A host without rows is not drawn, so a string in it stands on its own |
| SC11B | Drawn inside the tubing instead of beside it (`svg`, `paper`, `true`, `layout`, `probe`). The other 67 wells are byte-identical |
| "Every theme (dark, paper, print)" | The drawing has two themes; print uses paper. Both have the three keys, in the drawing's own table; `innerEdge` is 3.7 : 1 or more to the sheet and 3.3 : 1 or more to `steelEdge` |
| Colour of its tools | Tool, rubber and accent colours stay. The parts of a tool drawn in the colour of the pipe (mule shoe, mandrel, slips) take the colour of the string, so it reads as one string. In the True view the pipe is drawn in `innerEdge`: its walls are one pixel |
| Pipe that does not pass | Judged against the pipe bore of the host, not a tool bore: with the valve bore of 1.8 in (IN3) the string keeps its size and the check says what does not pass. That bore gets no step of its own in the width scale |
| Tools | A seal or latch that stands in a nipple, polished bore or packer of the host is drawn as wide as the bore (seated) |
| No size | The second line says "330 to 7,000 ft, size not entered"; where it does not fit, "size not entered" alone |
| Phone, True view | The label is the name alone; the size stands before the depths ("1.9", 0 to 7,000 ft"). In a crowded picture the second lines go, as for every label |
| Valve held open | Only for a string with `in` (`innerOf().valves`): state open, a warning triangle beside it, no barrier outline, and the row's title says what holds it. A string nested by size changes no valve |
| Row-number heading | The label of the datum gives way to it |
| Press in the True view (19.8) | Done in the drawing: with the tubing or the string in it as `o.sid`, its rows lie once more on top as transparent bands as wide as the tubing (`data-active="1"`, same `data-id` and `data-sid`). The page needs nothing for a press on the drawing |
| New optional keys | `legend().inside: true`, `probe().strings[].inside`; label type `inner` |

For the page and sheet lanes: `_probeText` says "inside <host>" from `probe().strings[].inside`; `49-calc-schem-sheet.js` shows the legend only when it has rocks, lines, perforations or barriers, and needs `|| has.inside`.

#### 19.16 W — typed commands and example I-9 (steps 6 and 9; 2026-12-22)

Files: `49-calc-schem-cmd.js`, `40-calc-schem-lib.js` (example I-9, `_make`). Tests: `schem-inner-cmd` (INX1 to INX8, lane phrases in `tests/_schem-inner-cmd.js`), `schem-l2-samples` SW7; sample lists in `schem-lib` LB1,
`schem-l2-samples`, `schem-int-w1` IW4, `schem-l5-text` L5X3 and `schem-page` SP2. The template, its hang-off part and `fits()` were already right (engine half); SW7 checks them on I-9.

| Point | Built |
|---|---|
| Feature flag | With `velocityTemplate` off no line makes a string inside the tubing, nothing of it is suggested and `HELP` does not name it (`HELP` is read through a getter). A string that is stored already can be changed, named and pulled. The description of such a well needs the flag to be typed again. Example I-9 is in the list whatever the flag says |
| Phrase 13 "tubing to 7500" | On A-1 the end of the Tubing cannot go to 7,500 ft: its packer stands at 7,510 ft (`WOULD_CUT`, rule 4.3, as without the string inside). The refusal names the rows of the Tubing, never the velocity string; "tubing to 7700" is the phrase that works (INX5). The fixture keeps its text |
| End of the string (12, open item of the engine half) | The deepest run longer than 2.5 joints gives or takes the length, so the nipple and the shoe at the end go with the end, and an end much shallower works. Without such a run: `setBottom`. An end that would cut through that run is `WOULD_CUT` |
| Top of the string | The end stays in both modes. A tubing hanger is exchanged for a hang-off packer when the top goes down from the wellhead, and the other way round; `hang open / sealed / none` exchanges the item. Said in the preview |
| "add" | Makes a new string, as for casing ("add", "new", "another", "second"); "run", "hang" and no verb change the one that is there |
| Two strings of that kind (dual well) | The name wins; when the current tab is on, or around, another one of that kind, it is `AMBIGUOUS`. "inside STRING" says which |
| Coiled tubing | Never takes a bore or a weight from the pipe table, also for a listed size (1.9 in jointed pipe has another bore). A size in mm is kept as typed, not rounded to a 64th of an inch |
| Coiled tubing "from D" without "hang" | `AMBIGUOUS`: a job runs from the wellhead, a string hung at a depth stays in the well; both phrases are given |
| "at D" alone, two sizes with an x, a wall | Questions. "at D" is the top when the line says hang or gives the end |
| A size that does not fit after a change | Refused too (`BAD_LEN`); a string that was too wide before can still be changed |
| A closed valve or a plug on the way | Added, and the text of `INNER_BLOCKED` is a note of the preview (the plan refuses only a size) |
| Depths | Also "below the valve", "100 ft above the top perforation", "to the bottom of the tubing" |
| "the tubing" after its removal | A string that still starts with its hang-off is never taken for the tubing: a new one starts. In wells without `in` "tubing to" and "string to" keep the target they had, whatever the name of the string (INX4b) |
| An item at a depth of the tubing only, with the string inside as the current tab | A question ("on string 5" or "on string 6"): below its end the item would have lengthened the string inside (19.8 has the rule for a drop) |
| Refusals | Final: no other form of the grammar makes something else of the line (before, "1.9 tubing inside the tubing at 330 ft" put a joint of 1.9 in pipe on the production tubing) |
| Raise, lower, move the velocity string | A question: it has two depths |
| Capillary | "capillary line to ROW" was not read; it is now a chemical injection line |
| `describe` | As 19.11, always with `hang none`; "new inner string" for a second one; the bare run of a job string is a line of its own, so a string that is too wide comes back |
| Suggestions | At most eight, so "sample " shows the first eight of nine examples |

#### 19.16 P — page half (steps 7, 8 and 10; 2026-12-22)

Files: `49-calc-schem.js`, `-ui-lib.js`, `-ui-row.js`, `-ui-tally.js`, `-ui-well.js`, `-sheet.js`, `-io.js`; as its own commit `49-calc-wp-well.js`, `-wp-integ-loads.js`, `-wp-integ-tsf.js`, `-wp-system.js`.
Tests: `schem-inner-page` (ING1 to ING9) and `schem-inner-wp2` (INW2b, INW6; it goes with the commit of step 10).

**Where the plan met the page or said two things**

| Point | Built |
|---|---|
| The feature flag | What makes a string inside another one (the entry *String inside the tubing*, the library card, "Inside" in the *Change* dialog of a string that has none, the chips with velocity string phrases, the fix *Set inside …* of `INNER_ASK`) is there only with `FEATURES.velocityTemplate`. What shows a stored `in` (tiles, report block, tally title, files, fit title, the question before removing, the hand-off question) does not depend on it |
| Words of old wells | 19.10 renames the tile "String bottom" and the summary row "Bottom of the inner string" for every well; the gate INN9 asks for unchanged results. The new words are used only when a string has `in`. With several strings inside, the bottom of the tubing is that of the deepest string without `in` |
| End depth | `setBottom` changes the short joint above the mule shoe. On a string with `in`, *Change*, *Land here* and the fixes that land a string lengthen or shorten its longest free run instead (`updateRow` in push mode), so nipple, joint and shoe stay together. No such run, or too short: `setBottom` and its refusal, as before. The typed command should do the same |
| Presets of a job string | Coiled tubing (a job) starts with "From the wellhead", bare pipe and "Other size"; the preset below the valve is for a permanent string |
| Hang-off inside a valve | The form refuses it with the first depth below, as the typed command does |
| Typed sizes | OD and ID of a string of coiled tubing are taken exactly (50 mm stays 50 mm); the size fields of other rows go on snapping to the nearest inch size (17.7) |
| *Change* | Another OD takes the ID and the weight of the pipe table, or blanks them, unless they were typed. A new hang-off depth keeps the end. *Change* is offered for every tubing or work string, also with the flag off |
| Library | On a string inside the tubing only the velocity template and coiled tubing templates are listed, and the quick buttons are those of what hangs in the tubing. On a tubing the velocity card opens the form. The template on a string that is inside already keeps the way it hangs, so an open hang-off never becomes one that seals |
| "Commands work on" | The name is a button that lists the strings on every well with more than one string, also without a string inside; the text of the line is the same |
| Drop | `api.drag.on(sid, md)` is the one rule of 19.8 (the active string of the pair where it reaches that depth, else the other one); `dropAt` uses it too, so a caller of the library and a test get the same answer |
| Hang-off row | Also "Move to a depth" in the row panel and the Top cell of the tally move the top of the string. A tubing hanger at the wellhead is moved as any row |
| Numbers of the string | One list, `WTS_schem_io.innerRows`, for the report block, a table of its own on the sheet and the sheet Information of the workbook. Flow areas use the length unit twice (in², mm²) |
| Hand-off | The radio buttons are the `choices` of the engine; with a missing size only "Up the tubing" is offered. The choice is kept with the schematic it was given for and is gone after any change |
| `innerTubing` | A side-by-side pair typed on the Well Performance page whose smaller OD is below the bore of the larger one is read as inner too: the rows carry no more than sizes and depths |
| Integrity without a packer depth | The end of the tubing is taken from the rows that are not inner, so a string that ends below the tubing does not move the packer |

**Measured (INW2b)**: loads, string forces and annulus temperatures with the string inside equal those of the tubing alone on IN1, IN6 and IN10, with and without a packer depth (only the row numbers of the casing move). **INW6**: the
results of the eight examples and of a tapered tubing are byte for byte those recorded on the engines before the change.

#### 19.16 V — third review of the string inside the tubing (2026-12-22)

Every finding was reproduced first, then fixed at its cause. Of the notes above, this block wins. No check code, no name of the frozen interface and no field was added; wells without `in` draw and calculate as before (INN9).
Tests: `schem-inner-fix` (INV1 to INV10), `schem-inner-words` (INY1 to INY10), `schem-inner-wp2` INW7 and INW8 (they go with the commit of step 10 and its follow-up), `schem-inner-int` INZ7.

| Finding | What it does now |
|---|---|
| eng-1 Circulation hydraulics | "Take the strings" leaves the string inside out (`WTS_wp_well.innerTubing`) and says that the numbers are for the tubing alone, that the pump pressure is higher and the string volume smaller with it. The real path is **not** offered: the card has three sections, a tapered tubing needs four, and the well model does not say whether the space between the strings is shut |
| eng-5 Annulus pressure build-up | The rows of the string inside bound no annulus and do not set its end. A string that ends below the tubing no longer lengthens annulus A |
| eng-2 "sealed" | Only when the item is not unset and, for a latch, locator or seal, when the host has a seat there. Else `hang.how` is `none`, the hand-off asks, and `INNER_HANG` says what is wrong. `hang.rowId` still names the item, so the row goes on being the one the string hangs by |
| eng-3, page-4 hang-off in a valve | One refusal in the engine (`updateString` for a new top, `addInner`): drop, drag, *Change*, tally, *Move to a depth* and the typed line give the same text with the first depth below the valve, rounded down the hole. A string that already stands there (old record, valve moved) gets `INNER_HANG` with that depth, and may be renamed and moved out |
| eng-4 end into another string | `setEnd` and `setBottom` refuse (`OVERLAP`) a string that gets **longer** and would meet another one in the same host. Pulling the end up is always allowed. Rows added in Push mode are not refused: the check `INNER_FIT` says it |
| eng-6 text of `INNER_VALVE` | Built whole: what is said of the insert and of the barrier stays, the advice goes first when the text is too long |
| page-6 | The moved hang-off row stays selected |
| words-3, words-4 | Top, hang-off, end: every way of saying it goes to the rules of the string (`_innerSet`), so no bare pipe above the hang-off and the end items stay together. Also for an unset hang-off and for a string whose tubing was removed. "down 1 row" for the hang-off is refused |
| words-1, words-10 | A second string, or an item, after *and*, *with*, *plus* or a comma is given back in two parts; only parts that read are offered. After *inside*, *in*, *into*, *within*, *through* **and *on*** "the tubing" is the string around it: "velocity string 1.9 from 330 to 7000 ft on the tubing" was in the pinned phrases, and the preview says "inside Tubing". One lane phrase ("… and nipple at 6000 ft") is still refused, with the useful text and another code |
| words-2 | With the string inside as the current one, "the packer" is a question when the tubing has a packer too; never a guess, because *delete* and *replace* take the same words. A move to a depth that only the other string has is a question when both have an item of that name; "move the mule shoe to 7200 ft" is not |
| words-6, words-7, words-16 | One rule for every verb: "the tubing" is never the string inside it, nor one that hung there and still starts with its hang-off, also when that one is called Tubing. A second string with the name of another one is refused when typed |
| words-5, words-8, words-17 | One rule for the pipe of every string, casing too: another size, weight or kind takes the inside diameter of the pipe table or leaves it blank with a note; a typed inside diameter stays with another weight; an inside diameter as wide as the pipe is refused. This changes what "set tubing size to …" stores in wells without `in`; stored wells do not change |
| words-9 | Every line a refusal offers is planned in a test (INY6) |
| words-11 | Strings named in the line go first; the other names are looked for on the strings that stay |
| words-12 | One letter off in either word, in every verb, as a question. The new name of a rename line is never touched |
| words-13 | *change / make / extend / shorten / pull … out of*, *top* and *end* after the name, "hang it at". "Replace the velocity string with …" is refused with the two lines that do it: replacing a string is not one operation |
| words-14, words-15 | A row is named with its string as soon as one string is inside another. A hang-off item on the tubing: refused when a string hangs in it, else a question; a described well reads back as it was |
| page-1 | In a well with `in` the Simple view of the sheet is laid out up to 12.5 % wider and set smaller by the same share (no text under 8 px), so that the labels have 150 px where that is possible and never pass the drawing |
| page-2, page-3 | The reasons and the screening sentence stand in a Notes box, which the reports take. One thing a row and no value over 32 characters ("sealed hang-off", "3 tools: rows 1, 3, 5"; the end, its distances, the clearance and what carries the weight are rows of their own), looked at in the real page picture in Metric |
| page-5, page-8 | The name of the string inside goes before shoes and path notes. Its depth range has shorter wordings (330 to 7,000 ft, 330–7,000 ft, at last the first depth) and is never cut |
| page-7, page-9 | Break of items and make-up at 1,145 px (measured: 0 px over at 1,131, 1,143 and 1,146 px). Closer cells of the pipe table at 480 px and below (measured at 390 px: 336 of 336 px) |

The rule for the pipe also holds for a run typed as "set … of row N". A stored record with an inside diameter as wide as the pipe has no volumes, and the report says why.
**Also changed**: "the packer" is asked in "below the packer" and in a line about its state too. A hang-off item typed alone on a tubing that holds nothing is a question in wells without `in` as well.
Read in the code, not changed: Dynamic Kill (`48-calc-wk-dynamic.js`) takes the flow bores of the well model by depth, so a string inside is in its path.
**Not built**: a check of its own for such a record (it needs a new check code, and the 40 codes are part of the frozen interface).

#### 19.16 L — last findings of the re-check (2026-12-23)

Of the notes above, this block wins. No check code, op name or field was added; wells without `in` draw and calculate as before (INN9). Tests: `schem-inner-words` INY5, INY7, INY11, INY12, `schem-inner-fix` INV11,
`schem-inner-wp2` INW8, INW9 (the last two go with step 10).

| Finding | What it does now |
|---|---|
| re-1 (rest of words-1) | A line that starts with *set* and names two strings is asked too. "set velocity string and tubing bottom to 7200 ft" is given back as "set velocity string bottom to 7200 ft; set tubing bottom to 7200 ft"; "set tubing, velocity string bottom to 8000 ft" (a list and one field) goes on changing both. The word *tubing* in a line about the string inside is its pipe only after a size, a weight or *pipe*, *coiled*, *jointed*; else the line is refused |
| re-2 (changes words-11) | A name that a string deleted in the same line has goes with that string, and the preview says so. The same item on a string that stays as well ("delete tubing and nipple", "delete velocity string and the nipple") is a **question**, never a guess; the second one took the nipple of the tubing before. "all nipples" takes both. Explicit rule: the hang-off is not "the packer" as long as there is another packer, so "delete velocity string and packer" still takes the production packer and "delete tubing and packer" leaves the hang-off. A code (LN2) is read on the well as it is before the line |
| re-3 | The card keeps what was left out and the sections it was said of in `circ_inner` (not shown, saved with the page). The sentence stands in the result box while the string sections are still those, so it comes back after a reload and is in the report. Sections are compared, not cleared on a change event: a reload fires those too. Cards saved before this have no such record until the strings are taken again |
| re-4 | The hang-off holds only when its top is between the top and the end of the host; else `hang.how` is `none` and the hand-off asks. `hang.rowId` still names it |
| re-5 | One check for a name in use: *set name*, *rename*, a changed or new string inside, and the tubing around it. A record that already holds two strings of one name is described with a number ("Tubing 2"), which is said in `left` |
| re-6 | `setEnd` treats a string whose tubing was removed as one with `in`; also for *set*, *move*, *extend*, *shorten* and "string to …" |

#### 19.16 H — help (2026-12-23)

The help of 19.13 is written: the part *A string inside the tubing* of the page guide and the task "Add a velocity string" (id `velstring`), both tried step by step in the browser on example well I-9, from the typed line to
the solve in Well Performance. It replaces the note in block I that the task is not written. The guide was read again against the page and its `reviewedSrc` restamped. Caps: docs/HELP-GUIDE-PLAN.md, Appendix D.

| Point | Seen |
|---|---|
| Loading margin after sending | I-9 on the gas example of Well Performance: in the string the critical rate (Turner) falls to about 1.0 MMscf/d, but the verdict stays 3.68 MMscf/d, limiting at 9,084 ft, in the 40 ft of 3-1/2 in tubing between the end of the string and the end of the tubing. That is right for the path, so the task says to read the depth of the limit |
| Which way the well flows | Asked for a permanent string from the wellhead, with an open hang-off or with none; not asked for a sealed one; a job string is left out and the page says so |
| Old restrictions | Sending replaces the strings only. A safety valve or crossover entered in the Well Performance model before stays there |

#### 19.16 R — tapered tubings and "the tubing" in the well engines (findings regress-1 and regress-2; 2026-12-23)

Of the notes above (19.9, blocks V and L) this block wins. Tests: `wellperf-inner` IR1 to IR8; `schem-inner-wp2` INW6 (one text). No schematic file is changed.

**What is a string inside the tubing** (`WTS_wp_well.innerTubing`). A tubing row that fits into wider tubing rows (OD below their ID) and shares with them, taken together, at least 100 ft **and** at least half of its own length.
The union counts, not each pair: a string in a tubing of three sections is found. Also: a row with the mark `inner: true` that shares more than 0.5 ft with a row it fits into; and a shorter row that stands end to end with an inner
string and is itself at least half inside (the last piece of a tapered inner string). Every other overlap is a joint of a tapered tubing.

| Checked against commit 978955a (release 5.6.8, own work tree, same script) | Result |
|---|---|
| First run: 3-1/2" x 2-7/8" with 0, 0.4, 1, 10, 60 and 99 ft of overlap on three base wells; tailpipe end to end, with 20 and 50 ft of lap; the released fixtures; the page examples except Gas lift | 861 results (well path, solve, checks, loads, string forces, temperatures, build-up, limits, sensitivity, tornado, size study, worst case, dynamic kill, bending, gas lift, circulation) equal, texts too. The nine wells made from the integrity fixture (six overlaps, three tailpipes) have no inflow data: for them only the well path, loads, forces, build-up and circulation say something |
| Second run: the same overlaps and tailpipes on the oil and the gas fixture with a casing around the tubing, and all seven page examples | 500 results (solve, annulus solve, heat with U, worst case and dynamic kill on three paths, tornado, sensitivity, size study, shut-in, envelope, forecast, lift table, tuning, all wells, Well Dynamics, gas lift curve and design) equal, texts too |
| The same comparison with commit 5c76c68 (before the fix) | 120 of them differ, so the comparison sees the fault |
| The repro of regress-1 in the browser (Gas example, 5,001 ft) | the page texts are those of 5.6.8 |

**Mark.** `WTS_wp_model` keeps `inner: true` on a tubing row (only when set; no new field in other wells). The strings table keeps it while the size and one depth of the row stay. **Not set yet by `wp.exportTo`**: until it is,
an inner string shorter than 100 ft, or with less than half of its length in the tubing, is read as an overlap, as in 5.6.8.

| Reader of "the tubing" | With a string inside the tubing |
|---|---|
| Sensitivity (1, 2, 3 or 4 variables), tornado | Tubing ID is not varied: "Tubing ID: not varied for a well with a string inside the tubing". The tornado leaves the bar out and says it under the table |
| Tubing-size study; *Use* in its table | refused as before; *Use* on a table made before the string was sent is refused too |
| Annulus path; worst case and dynamic kill up the annulus | **changed**: between the casing and the tubing (it was the casing and the inner string, 6.781 in instead of 5.181 in with 1.9" in 3-1/2"). `ANNULUS_INNER` says that the string inside is not in the flow path. Below the end of the tubing the string itself is the inner wall |
| Worst case and dynamic kill up the tubing | up the inner string, and a note says that the rate, or the kill rate needed, is higher when that string is lost or the space around it is open. Kill down the tubing: the higher pump pressure is said |
| Gas lift: solve, performance curve, valve design and diagnosis, lift screening, Well Dynamics | refused (`GL_INNER`): a valve would let the gas into the space around the string |
| ESP | default depth = the end of the tubing, not of the string inside. Refused (`ESP_INNER`) when the string reaches the pump; above the pump the discharge runs up the string |
| Annulus limits (5.0) | an inner string from the surface was taken as the inside of annulus A: left out |
| Bending OD of the path plan; "from Casing & Tubing" on Casing & Integrity; tubing shoe on step 3 | the tubing, not the string inside it |
| Temperature with U | the inside radius follows the flow path; `INNER_HEAT` says that U must include the space around the string |
| Column volume; diameter range of the correlations; drawing of the flow path | the bores that carry the flow |
| Traverse, loading, erosion, shut-in, tuning, lift table, envelope, forecast, all wells, Well Dynamics grid | right before: they take the flow path by depth. IR8: the same numbers as the same bores written end to end, on an oil and a gas well. Tuning fits the path as it is now, so tests from before the string was run must be left out by the user |
| Check of a restriction against its string | **changed**: against the bore with the flow (it was the first row at that depth, the outer tubing) |
| Well Kill (static part), Gas Lift Quick Design page | do not read the well model |

**Was needed in the schematic files, done in the third pass (17.8, model2-2 and model2-3):** `exportTo` should set `inner: true` on the rows of S; the text of `ANNULUS_PATH` still says that the annulus path "would use the space between the casing and S and leave out" the
host, which is no longer so.

## 20. Release 6.1: injection strings, line sizes, the flow path (docs/V61-PLAN.md)

### 20.1 Record of Wave 0 (2026-12-24; fixture `schem-9`, header D-ae)

The data layer only; the page, the drawing and the typed line follow in the lanes of docs/V61-PLAN.md. Where that plan left a point open, this was decided:

| Point | Decision |
|---|---|
| `inject` on a string | written after `in`; judged when the hosts are known. `{}` and a blank setting read as `{set_psi: null}` without a word; a setting that is not a number above 0 is cleared with a text |
| A change that would lose the mark | `updateString` with another kind or `in: null`, and a template of a production string, are refused (`BAD_KIND`) until the mark is taken off with `inject: null` (the same call may do both). `removeString` of the host keeps the string as a job string and the `HOST_GONE` note says that it is no injection string any more |
| Default name | "Injection string" |
| `od_in`, `id_in`, `set_psi` of a line | on every kind of line; `null` or `''` in `updateLine` takes one off; `id_in` not below `od_in`: refused, and in `normalize` the bore is the one that is cleared |
| `injection().head_ft` | the shallowest top of the tubing strings that stand on their own and start within 200 ft (a job string only when it is the one concerned), else where the casing hangs. So a line on a lower completion that starts at 7,650 ft is `hung`, not a run from there |
| `injection()` sizes | the widest OD and the smallest ID of the pipe; tools are not counted; a missing size gives null |
| `injection().through` | every item of the host that closes on the string, the list of the check `INNER_VALVE` (safety, injection and test valves) |
| `injection()` and a survey | `ctx.tvdAt` when it is given, else the survey of the well. Below the last station the depth context runs on along the last direction, as everywhere on the page |
| `exportTo` | refuses an injection string as `o.flow` (`NO_STRING`); it is left out with the sentence of a job string until lane L2 writes its own. The function that makes the size intervals moved out of it unchanged, so `flowRuns` uses the same one |
| `flowRuns` errors | flat `{ok: false, code, text}`. A well without tubing is `NO_STRING`: a caller that sends casing alone asks first. Where only a missing size could say whether two strings join, the string is named (`NO_STRING`). An ID that is not below the OD counts as not known. "Reaches the wellhead" = a top within 200 ft |
| `flowRuns` and a join | A has to end above the end of B; two strings that end at one depth stay beside each other, as in 6.0. A job string may join a lower completion. Tool sizes play no part. `o.flow` = a string inside puts its host first |
| Table generator | a forced kind is set right after the draw, `make` stands inside the try of `work()` |

Checked against the frozen 6.0 files (`tests/_v61-frozen`): `normalize`, `exportTo`, checks and statistics of 88 wells byte-equal; no example or fixture well has a join; `flowRuns` gives the strings, sizes and depths that 6.0 sends, before its shift to depth 0.
Red until lane L1 is merged: phrase IX-22 in the phrase replay of `schem-inner-cmd.test.js`.

### 20.2 Record of the release (2026-12-24)

What the builder has since 6.1; numbers, methods and the three fix rounds stand in docs/V61-PLAN.md (sections 6, 7, 8, 11 and 17).

| Part | State |
|---|---|
| Injection string (`inject`), size and valve setting of a strapped line | dialogs, typed line, drawing (both views, legend), tally, checks, sheet, CSV, workbook; never the flow path; named with its share when the strings are sent |
| `WTS_schem.flowRuns` | the one rule for the flow path: a completion that stands in a lower one is sent whole; `WTS_schem_take.path` uses the same rule |
| No-go nipple | with a seal bore and no ID its bore is not known: an upper limit, "or less" |
| Typed lines | capillary and injection strings, XN / RN / X / R nipples, line sizes; a value behind a name without a comma is asked |
| Pasted tables | ditto marks; "Fill in numbers" by depth, length or order, else asked; joint counts as confirmed; the refused kinds say the way out |
| Coiled tubing | OD and wall lists in the add-string form (`WTS_ctpipe`, sizes to confirm), link to the check on Casing & Integrity |
| Sheet | two revisions compared on one sheet; an invisible text layer in the PDF, a page without it when anything fails |
| Taken by other pages | Circulation hydraulics (strings, hole, survey, up to five sections), Chemical Injection (injection point), Casing & Integrity (coiled tubing) |

**Left out of 6.1** (reasons in docs/V61-PLAN.md section 15): Well Kill with a tapered tubing (its design is section 9 there, first in line for 6.2); a casing programme read as a table; joints without a name; feet and inches in one
cell; "tail to D below the packer"; a first line with the well name and RKB; two strings in one table; one depth per item; crossover A x B; an injection string beside another inner string; a second
string inside, or one in another; wash pipe; circulation down an inner string and back up around it; buckling, run-in and pull-out weights, fatigue and friction of coiled tubing; foamer depth on Well
Dynamics; a tick for changes on the normal sheet; serial numbers of assembly records on the string; the name of the module in the cloud summary (next server release).

**Known limits.** A tally typed in metres under a heading in feet is read in feet; the preview shows the total. A "Fill in numbers" table without depths that fits the string from both ends is asked which end is first; equal tools in a shuffled order that nothing in the table shows are taken in the order of the lines (docs/V61-PLAN.md 17.4). Release 6.0 drops the mark
of an injection string and the line sizes when it saves such a well, so every device is to be updated first. After *Send the strings* of a stung-in completion the well model holds the smaller OD over the shared length, which Circulation
hydraulics says when it takes that model. Sizes of coiled tubing, XN / RN as no-go nipples and the raised help caps wait for the owner.

## 21. Release 6.2: record (2026-12-25)

What the builder has since 6.2. No shape of the model changed: the fixture stays `schem-9`, and 6.1 opens every schematic of 6.2. Numbers, known answers and reviews stand in docs/V62-PLAN.md (sections 7, 8 and 12).

| Part | State |
|---|---|
| Casing programme as a table | `WTS_schem_prog` (49-calc-schem-prog.js; `is`, `read`; stores nothing), in *Paste a tally* and *Describe it*. Every question and refusal is decided on the table, before a line is made; the lines go through `WTS_schem_cmd.plan()` in one step, and the stored strings are compared with the rows. `readTable` still refuses a programme by itself |
| "Surface" as cement top | stays a word (`tocSurface`): ground level or the seabed of the well |
| Feet and inches in one cell | tables and joint lists: both marks read, one mark or two columns asked. Typed lines and the survey table stay refused, with the finished line |
| Joints under a blank name | asked, never silent |
| Joints too short to be in feet | asked (`metreFt`, constant `JT_MIN_FT` = 15.9 ft, owner to confirm); nothing is converted without a choice |
| Entries above the headings of a programme | a string, liner, open hole, tool, plug or cement line there is refused or asked with its words |
| Taken by Well Kill | tubing sections, tailpipe, casing sizes, packer, perforations, PBTD, survey, with the state of every port (`WTS_wk_path.ports`); read only. The hash of `WTS_schem_take.path` is not changed |

**Left out of 6.2** (reasons in docs/V62-PLAN.md section 13): two strings in one table; one depth per item; crossover A x B; "tail to D below the packer"; a first line with the well name and RKB; `Joint 1, 2, 3`; circulation down an inner string
and back up around it; the kill rate of Dynamic Kill over the drawn path; a string in a string in the tubing; the name of the module in the cloud summary (next server release).

**Known limits.** One long run in metres under a feet heading without a joint count gives no sign and is read in feet; the preview shows the total. A pipe wider than the lower completion it runs through gives no check (*Send* and
*Take* refuse it), and a completion that stands in a lower one is drawn beside it. `WTS_schem_take.path` does not report bridge plugs, guns or the plugs of the well list: Well Kill reads them itself, Circulation hydraulics gets no word of them.
The raised help caps wait for the owner.
