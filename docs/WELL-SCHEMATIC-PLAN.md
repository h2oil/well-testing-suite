# Well Schematic Builder — plan and contracts (release 6.0)

Status: plan v1 (2026-12-20). Lead-owned; lanes build against this file and the frozen fixture
`prism-build/tests/_schem-shapes.js`. A lane that needs a contract change asks the lead — it never edits the
fixture.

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
- **D6 One placement operation.** `WTS_schem.op.placeAt` is the only code that puts a row at a depth. The
  parser, drag and drop, the library click, paste-a-tally and the fix buttons all call it. Rules in §4.3.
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
  perfs:  [ { id, top_ft, bot_ft, spf:null, phase:null, status:'open'|'squeezed'|'planned', name:'' } ],
  plugs:  [ { id, kind:'bridge'|'cement'|'retainer'|'sand'|'pbtd'|'fish', top_ft, bot_ft:null, name:'', note:'' } ],
  forms:  [ { id, name, top_ft, bot_ft:null, rock:'' } ],
  marks:  [ { id, name, md_ft } ],
  lines:  [ { id, kind:'hyd'|'elec'|'fibre'|'chem', name:'', sid, toRow, side:'L'|'R', clamp:'cross'|'mid'|'both'|'none', ch:1 } ],
  doc:    { title:'', no:'', by:'', chk:'', app:'', status:'', notes:[] },
  sheet:  { paper:'A4'|'A3'|'Letter'|'Tabloid', land:false, parts:{ rows:true, casing:true, lines:true, rock:true, notes:true, checks:true } },
  view:   { labels:'tools'|'all'|'off', line2:'md'|'size'|'tvd'|'len'|'rating'|'none', shoes:true, marks:true, rock:true,
            scale:'fit'|'true', barriers:false, theme:'auto'|'dark'|'paper' },
  revs:   [ { rev, status, desc, by, date, snap:null|<model without revs / asm> } ],       // snap kept for the last 3
  asm:    [ assembly record ],                           // §11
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
tally(M, sid, { joints:false }) → [ { n, id, kind, name, top, bot, len, od, id_in, cum, jointsText, grp, lenNom } ]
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
BAD_ORDER OVERLAP TOO_BIG LOCKED`. Notes: `EXTENDED PUSHED SNAPPED OCCUPIED SPLIT MERGED NOMINAL_LEN`.

### 4.3 Placement (D6) — the one rule set

A row is *pipe* when its catalogue entry has `pipe:true` (a run of joints). `placeAt` puts the TOP of `item` at
`md` on string `sid`.

1. `md` above the string top → `OUT_ABOVE`.
2. `md` below the string bottom → the last pipe run is lengthened (same spec, no measured joints) or a new run of
   `S.pipe` is added down to `md`; then the item is appended. Note `EXTENDED`. No usable `S.pipe` → `NO_PIPE`.
3. `md` inside a pipe run without measured joints → the run is split at `md` (note `SPLIT`).
   - mode `fit` (default): the lower part gives up the item's length, so no other row moves and the string bottom
     stays. If the lower part is shorter than the item, it is removed and the rows below move down by the shortfall
     (note `PUSHED`).
   - mode `push`: the lower part keeps its length; every row below moves down by the item's length (`PUSHED`).
4. `md` inside a pipe run WITH measured joints (`lens_ft`) → split at the joint boundary nearest `md` (a tie goes
   to the upper one); the mode is forced to `push`; notes `SNAPPED` (with the actual depth) and `PUSHED`.
5. `md` on a row boundary (within `EPS`) → inserted there. `fit`: when the row below is a pipe run without
   measured joints and longer than the item, that run is shortened by the item's length; otherwise `PUSHED`.
6. `md` inside a row that is not pipe → placed at that row's bottom (note `OCCUPIED` with the actual depth),
   then rule 5.
7. The item's blank fields are never filled with invented numbers. A pipe item takes `S.pipe`. A tool keeps its
   blank OD / ID; its nominal size for display is the pipe it sits in.
8. After every operation: adjacent pipe runs with equal spec (kind, OD, ID, weight, grade, connection, joint
   length) and no measured joints merge (`MERGED`); zero-length runs are removed.

`moveTo` = remove (the freed length goes back into the neighbouring pipe run, so the other rows keep their
depths) then `placeAt`. `deleteRows` in the row menu closes the gap (rows below move up); `deleteRows` called
with `{ keepDepths:true }` returns the length to the neighbouring pipe run. `setBottom` lengthens or trims the
LAST pipe run; trimming through a non-pipe row → `WOULD_CUT` (lists the rows). The row menu's "insert below"
uses mode `push` (a tally edit: lengths are the truth); anything given a depth uses `fit` (depths are the truth).

## 5. Catalogue — `WTS_schem_lib`

```
CATS: [ { key, name } ]                                   ENTRIES: { <key>: E }
E = { key, cat, name, syn:[lower-case words and phrases], sym:<symbol key>, pipe?:true, role?, len_ft?:<placeholder>,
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
  `move <ref> to <depth>` · `move <ref> up|down [n]` · `delete|remove <ref>|rows a-b` · `duplicate <ref>` ·
  `row <n>` / `select <ref>` · `set|change <field> [of <ref>] to <value>` (also `pressure 5000 psi`, `length 9.6 m`,
  `od 5.5 in`, `grade L80`, `name …`, `note …`) · `datum rkb 25 ft` · `space out to <depth>` · view words (`zoom in`,
  `whole well`, `labels off`, `tally`, `drawing`, `paper a3 landscape`) · `sample <name>` · `layout <name>` ·
  `template <name>` · `undo` · `redo`.
  `<ref>` = `row <n>` | a catalogue name ("the packer"; ambiguous when several match → candidates) | `top` | `bottom`.
  `at <depth> tvd` converts through the survey (`TVD_NO_SURVEY` without one).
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
  the page root when no field has the focus. Lost on reload and on a well switch (the house convention).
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
`schem` with an own project module (`null` when empty, cleared on project New / Open, copied on duplicate).

## 12. Gates every lane meets

`node prism-build/smoke-test.js`; `node --check prism-build/.tmp/wts-main.js`; own `schem-*.test.js` files by full
name (`accept-test.js --file <name>.test.js`); and the sweeps that pick up a new route: metric sweep (UA10, no
imperial token or NaN in Metric), number format (F47-6), tagged inputs (US1), accessible names (a11y), UX
consistency (Notes box, export bar, verdict colours), sidebar rows, help content (guide or `GUIDE_PENDING` until
W3), names scan. Never the full suite in a lane. Real-browser checks (Playwright from the session's Chromium)
at 1440 px and 390 px for anything visual.

## 13. Waves

- **W0 slice:** fmt, a 12-entry catalogue, model with `placeAt`, depth / radial map and SVG with eight symbols, a
  three-verb command subset, the page shell with the ext host, one sample, report markup, fixture + tests.
- **W1 engines (parallel):** L1 engine and checks · L2 catalogue · L3a drawing core · L3b symbols · L5 commands.
- **W2 page (parallel, on merged W1):** P1 shell and canvas · P2 library and row panel · P3 tally and well data ·
  P4 sheet and exports · P5 assembly records.
- **W3:** help guide and shots, integration review (code and real browser, GUI sweep desktop and mobile), fixes,
  perf baseline, release 6.0.
