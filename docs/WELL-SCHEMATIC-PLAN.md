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
length of a casing. None of them is on the report of the page; they are in the sheet, the workbook and the change list of the revisions.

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
