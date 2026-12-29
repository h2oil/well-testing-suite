# New toolbars and layout: build plan for releases 6.3 and 6.4

> **Record, release 6.3 (what the lead changed).** (a) Release 6.3 holds only the shared parts on all 70 pages: Wave 0 (W0a, W0b) and the help panel (lane H). The modules of sections 4 and 5 are rebuilt in the releases after it; every page is complete in its present form under the new header.
> (b) The base is release 6.2.1 (45ba272), not 6.1.1; the old page of every comparison is the page of that commit. (c) The code of the trials stands in `docs/ui63/`; the pictures and logs were not kept. (d) The new simulator pictures are built by another lane.
> **Record, W0a first half.** The kit is `prism-build/29-ui-kit.js`; beyond 3.16 it has `WTS_ui.staleWhy()` (the reason for the one writer of the chip), `WTS_ui.count()` (tests), `WTS_panes.list()` and `.open(key, id)` (`ui-check`, search box), `P.marked(id)`, `P.ids()`, `WTS_header.rows(route, which)`, `.only(route)`. `WTS_ui.take` writes lists first (each with its own `change`), then all numbers with one `change` for all; a page that stores field by field asks for `each: true`. A cell with `rp-skip` is left out of tables of inputs only: Well Performance marks its action column so in tables of results, and that column stands in today's reports. The rules of the header, the left menu and the dashboard are not in the page yet: `node docs/ui63/css-block.js --header` writes the whole block.
> **Record, W0a second half.** The CSS block of the page is the source now (`docs/ui63/css-block.js` refuses to write it again). Beyond 3.2 to 3.18: `WTS_header.saved()` and `.failed(reason)` make the words *Saved* / *Not saved* in the button (`failed` also stands for a full storage), `WTS_header.fill()` writes the module's rows into both panels; menus take `pick` (rows that stand in the page: the menu closes, then the row works). The timer of the mark in *Save* runs only when there is a project file to compare with. The older record of a calculator (`wts_choke` beside `wts_page_choke`) does not count as a change while it only repeats the page. The chip has a third reason: a result on the page that waits for *Calculate*. `status('prism')` asks the fit (`stale`, `staleWhy`) **and** keeps the rule "a well value changed" until lane B1 marks that itself: without it 6.3 would show an old fit as good. Patch texts changed together with the page: S3 (a box around the two buttons), S5, X1 (Workbook is the first row beside PDF), X2 (`__settle`). Open for W0b: search box commands, Settings rows, site pressure in the Units menu, the one-time line, dashboard, iPhone rules.
>
> **Record, repair of W0a.** Full device storage: the host keeps the text of a write that failed (`WTS_lsLost`, event `wts:ls-lost`); Save, the parked copy of a well and the page itself take it before the older stored text, so the file always holds what the screen shows, and the state line says that this browser could not keep it. The checksums behind the mark in *Save* follow the well (`w2/wts_page_choke`), not the key: looking at another well and coming back is no change. An opened file shows when it was saved (`wts:projectfile` carries `opened`, `savedAt`). Without a project file on the device the line names the cloud version (event `wts:sync-status`). While the menu lies over the page a clear layer (`#sidebarOverlay`) takes the press beside it; the phone drawer closes when the window passes 768 px. The chip is looked at again after every change of units, standard conditions, site pressure and number format. On paper every box with its own scroll is open and tables have 9 px letters. A list whose chosen text is cut shows it as its tooltip. `ui-check --compare` compares each page once more with the menu hidden and prints how many times it did.
>
> **Record, W0b.** *Unit button* (3.9): made in `tagInput()` and by `WTS_units.unitButtons(root)` (after each drawing, `prism:tab-open`, `prism:step-changed`, `wts:pane-changed`, `WTS_ui.strip`). One `ResizeObserver` watches fields and buttons: the class `is-off` takes a button away where the field is under 110 px or less than 78 px stay for the number; its unit then stands in the label again. In a field of today the button carries `wts-u--in`, the field `has-u`; in a strip or one-line field neither. The label writer changes only the unit inside a label (`span.wts-lu`): help marks and source marks stay. The grey unit `wts-u0` is made in strips and one-line fields only. On paper the unit stands in the label.
> *Units menu*: Site atmospheric pressure is its last row (field `wtsSetPatm`, set by a finished entry, shown in the unit system on the screen, refused outside 4 to 16 psia). `WTS_header.openUnits(id)` opens the menu wherever it stands. *Search box*: its commands are `WTS_header.table()`; fields are rows of kind `field`, named by `WTS_panes.where(el)` or by the heading of their card. `_v5-l8-shapes.js` is version v5-l8-3 for it. *One-time line*: `WTS_header.hint()`; other words on the phone, where there is no Ctrl+K and no icon beside the logo.
> *Dashboard* (3.14): a name longer than 26 letters gives way to the name of the menu row; pages whose inputs changed stand in a group of their own on the job line, four pages at most, the rest behind "n more"; on the phone the heading of a group is a button.
> *Gates*: `ui-check-forms.js` holds `--layout`, `--keys`, `--tasks`, `--access`, `--app`. `_ui63-limits.js`: `screens` per page (Appendix B, measured again), `known` = findings that pages waiting for their new form may still have, with their number: never more, and a lane takes its lines out. `--access` looks at the print form of the page in the browser, not at a PDF file.
>
> **Record, W0b after its check.** *Entry box*: a pressed unit is the one a bare number is read in, until another unit is typed or pressed; the marked button always says which. The box opens in the last unit used, and a number typed over the value it shows is in that unit too (6.2 read it in the unit of the field). The site pressure is written with three decimals, the exact value stays behind it. A press in the box counts as a press at its field, so the menu it belongs to stays open (`el.__wtsFor`).
> *Search box*: a field in a closed fold opens the fold, one in a tab the host draws itself (`__tabOpen`) opens the tab; fields that are off or hidden by their page are not listed. *Dashboard*: a page without its own `status()` is judged by its kept results: the note "Results out of date" gives "Inputs changed", a red value or a ✗ line gives ⚠. Red cells of a table do not count.
> *Kit*: a text that is cut gets its full wording as tooltip on the first touch of the pointer (`pointerover`), on touch a press shows it. A menu a page makes as a fold is moved back when it would open outside the page (Schematic on a tablet).
> *Gates*: `ui-check-tabs.js` opens the tabs a page draws itself (`lists`, `tabs`, `tabsFrom` in `_ui63-cases.js`) and once all folds, in every part of ui-check; fewer tabs than stated fail the run. `--compare` also compares what stands on the page (`page`: label, value and state of every field in sight, lines of the results), as the report of PRiSM and others does not read it. `--keys` picks every field in the search box once.
>
> **Record, tools and words (last lane of 6.3).** *Pictures*: `help-shots.js --check` reads the pages in child processes, ten folders each (`fingerprintAll`, `--fp-child`): a page gives its memory back only after the event loop has turned, and the check never let it turn. Measured: 0.4 GB in the parent, at most 1.5 GB in a child, 46 s; `help-shots.test.js` passes with a heap of 4096 MB.
> *Words*: no text names the File menu, the export row, the "Std" selector or the sidebar any more; `tests/ui-words.test.js` keeps it so. Three sentences are printed in a report and keep their words until those pages get their new form: the Notes of Flare Emissions, Orifice Plate Selection and Modbus Setup.
> *Cloud, tried with the real account server on this machine at 1440, 1024, 820 and 390 px*: the list *Cloud projects* lies open when *Save ▾* opens (two presses to *Save to cloud*, as before 6.3; in the narrow panel it waits for a press). The message "Saved to the cloud" stood over Quick Report, search and settings and never went away: the kit tells it in the one place for finished actions, a failure in the reminder line (`cloudSays`). A press beside the menu of the account closes it. The first line of *Save ▾* says "signed out" behind the cloud version when nobody compares it. The account part sends its last cloud status before the sign-out, so the line also follows `wts:account-changed` (`HEADER.signed`).
> Left in the account files, the same in 6.2.2: after *Open from cloud…* the chip can read "Not saved to cloud" though nothing changed (`markDirty` in 67: what the page writes while the project is still being opened counts as a change and is not looked at again).

One document for all builders. SP = the scratch folder of the planning session (gone; what was worth keeping is in docs/ui63/).
The owner said about the trial pictures: "Yes, build this layout", and asked for a small icon that hides the left menu. The look stays as it is. This plan builds that.

**Proof.** *Measured* = read from the running 6.1.1 page in the test browser of this machine, at the size named. *Computed* = added up from measured parts. *Estimate* = not tried.
Nothing was tried in another browser, on an iPhone or with a real screen reader.
Line numbers in this plan are those of 6.1.1. On the tree you start from look for the text, not for the number.

**Order of truth, when two things differ**

1. The text of sections 2 and 3 for behaviour, sections 4 and 5 for one module.
2. `kit-ref.js`, `shell-ref.js`, `ios-ref.css` for sizes, colours and CSS. They were run on the real page. If the text gives another size, the file holds; tell the lead.
3. Pictures `shell-*`, `kit-*` for the look.
4. Pictures `m-*` only for what stands where and how high. They show the frame of an earlier trial, not the final buttons.

**Reference files** (all in the scratch folder of the planning session; Wave 0 copies them into the repo as `docs/ui63/` on its first day, because the scratch folder goes away)

| File | What it is |
|---|---|
| `docs/ui63/kit-ref.js` | Tool row, switch, strip, answers, tabs and panes, one-line fields, folds, menus, messages, free height: all CSS and script |
| `docs/ui63/shell-ref.js` | Header, left menu, reminder line, compact rows, dashboard, place of the help panel, print: all CSS and the script that puts today's buttons into the new places |
| `docs/ui63/ios-ref.css` | The new rules for the iPhone app, and which old ones go |
| `docs/ui63/host-ref.js` | Four small changes in the host page, with their exact places |
| `docs/ui63/frame-flow.js`, `frame-wts.js`, `frame-aga3.js`, `frame-prism.js` | Four real pages put into the frame. Best start for a lane: read the one nearest to your module |
| `docs/ui63/lib.js`, `t30.js` to `t65.js`, `sweep2.js` | The trials. First draft of the tool `ui-check` (8) |
| `kit-flowline-*`, `kit-aga3-*`, `kit-wts-live-*`, `kit-wts-steady-*`, `kit-prism-*`, `kit-strip-*`, `kit-old-result-*` | The four pages, the states of the strip and an old result, final look |
| `shell-*` | Header, its menus, left menu, reminder line, help panel, dashboard, final look |
| `m-wts-*`, `m-schem-*`, `m-prism-*`, `m-wp-*`, `m-wd-*`, `m-bu-*` | Heavy modules, old trial look (`d` or `1440` = 1440x900, `l` or `1280` = 1280x720) |
| The audits (scratch, not kept) | The twelve audits: findings line by line, ids, longer lists of tests that will move. Where an audit and this plan differ, this plan wins (3.19) |

**Words used here.** *Bar* = tool row of a module. *Strip* = the line with the driving values. *Answers* = the line of read-only results. *Pane* = the content of a tab. *Fold* = a box that opens and closes; closed, its line shows the values inside.
*Room* = free height from the top of a tab to the lower edge of the page. *Field unit system* and *Metric* = the two unit systems of the app. *Lane* = one builder with their own files.

---------------------------------------------------------------------------------------------------------------------------------------------------
## 1. What the user gets
---------------------------------------------------------------------------------------------------------------------------------------------------

1. A small icon on the left menu hides it, and every page gets the full width of the screen. A button at the left end of the header brings it back. The device remembers the choice.
2. One header line, 52 px high, instead of 175 to 330. Well, save, units, PDF, report, search and settings always stand in the same place.
3. Every module has the same tool row: tabs or steps at the left, then the tools, the main button at the right, the rest under *More*.
4. In the simulator, PRiSM, Nodal Analysis, Gas Lift and Well Dynamics the values you steer by are always in view. Change them where they stand and see the answer beside them.
5. While a test runs, type all new values first and set them with one Enter. The test gets them together, not one by one.
6. Press the unit in a field, or just type `150 bar`: the value is converted.
7. Inputs left, results right. Plots and drawings take the rest of the screen. Small tabs instead of scrolling.
8. Simulator 5.5 screens, Schematic 4.8, PRiSM up to 8.5, Nodal Analysis up to 13.5, Build-up 18.5: now one screen per tab for the daily work.
9. When an input changed and the result is old, every page says so in the same way: a mark in the title line, the result pale, the run button orange.
10. The PDF, the workbook, Quick Report and saved projects hold what they held before, whatever tab is open.
11. *?* opens the help beside the page, at the tab you are in: a quick start on top, then every field, every mark, the method, the limits, an example.
12. The look stays: dark, orange, same fonts, same menu groups in the same order.

---------------------------------------------------------------------------------------------------------------------------------------------------
## 2. Rules for every lane
---------------------------------------------------------------------------------------------------------------------------------------------------

**R1 Numbers.** No engine is touched. Same inputs give the same numbers, bit for bit. The gates of 7.6 prove it.

**R2 Reports.** For the same inputs a report holds the same headings, rows, units, texts and charts in the same order as before. So its fingerprint and all run hashes are equal, and *Check report* says "Unchanged since export" for a file made with 6.2.
This holds from every tab, with the menu shown or hidden, with help open or closed. A field that moved on the screen is printed under its old heading through a small table (3.15). Charts follow the page width as today; comparisons are made at the same page width.
Named exceptions, all wanted. Each has a line in `tests/_ui63-allowed.js`:

| Page | What changes in the report |
|---|---|
| Nodal Analysis | all inputs of the well instead of those of the step that happens to be open (4.4, owner question 3) |
| Well Dynamics | the seven tiles are printed once instead of twice (4.5; falls away when B0 has it already) |
| PRiSM | a line on top of the results when an input changed after the fit (4.3) |
| Simulator | the picture stands under the heading "Process view" (comes with the new pictures, 4.1) |
| Integrity | "step ①" of Nodal Analysis becomes "Annuli" in two sentences (4.4) |

**R3 Saved work.** Ids of inputs, storage keys and project file format stay. Old saves and project files open as before, and a file saved in the new version opens in 6.2 with the same values. A control that only steers the view has no id or carries `data-no-persist`. No id exists twice.

**R4 Look.** Only the colours, fonts and corner sizes that the app has now (`--bg0` to `--bg4`, `--border`, `--text` to `--text3`, `--accent`, `--on-accent`, `--green`, `--yellow`, `--red`, `--blue`). No new colour, no shadow except under menus, no animation. The sidebar keeps its groups, order, names and symbols.
**Orange fill** means one of three things: the open tab of the first level, the picked part of a switch in the bar, or the main button. Nothing else is filled orange. A switch that is on has an orange outline and a ✓ behind its word. Small tabs have an orange outline.
One exception: inside `#wtsl_stage` the CAD model and the live P&ID keep the light sheet and the service colours the owner approved. Frame, cards, menus and messages around them stay dark.

**R5 Words.** Plain field English, sentence case on buttons and tabs, short. One thing has one name everywhere (3.17). No program keys on the screen. No other company, product, web address or model name. Spreadsheet files are "workbook (.xlsx)".
No text names the step number of another module, only the name of the tab ("Nodal Analysis, Annuli").

**R6 One screen.** Every daily tab fits 1440x900 without page scroll, and 1280x720 as far as sections 4 and 5 say. A long table or list scrolls in its own box with a fixed heading row, never the page. Nothing scrolls sideways except such a table box and a list of tabs.

**R7 Phone and tablet.** A page column under 600 px has one column, tabs in one line that slides sideways, and nothing hidden without another way to it. Touch targets are 36 px high, 40 px in menus; a unit and a reading at least 24 px. Text in fields is 16 px on every touch screen, or the phone zooms the page.
A tooltip never holds the only copy of a text: fingers have no tooltip. On touch a press on a text that is cut shows it in full (3.18).

**R8 iPhone app.** The app can run on iOS 15.0. No container queries, no `:has()`, `100vh` before `100dvh`, and nothing depends on `inert` alone (iOS knows it from 15.5): closed panes also carry `aria-hidden`.
The only `!important` in the new CSS is in the rule for closed panes and in the print block. No size is set on an id. So the app's own rules can win.

**R9 Keyboard and screen reader.** Everything a mouse can do works with keys. A tab list or a switch is one Tab stop with arrow keys. Esc closes the top menu, panel or box and gives the focus back. A closed pane is out of the Tab order. A control that has the focus is always in sight. Nothing is spoken by itself while a test runs, except a trip.

**R10 No polling.** No timer that runs on, no `setInterval`, no wrapping of functions. The smoke test fails on pending timers.

**R11 One file, one lane.** Each source file belongs to one lane per release (7.1, 7.3). What you need from another file goes to the lead as a request, not as an edit. Never edit frozen files (`tests/_v*-frozen`, `_wts-*`, `_wp-v42`, `*-shapes.js`, goldens).

**R12 Finished means** code, tests with a known answer, help text of the new tabs, one release-note line per thing a user notices, and the measured table of 8.2 for the lane's pages. No lane sets the version.

**R13 Tests that turn red.** Because a control moved: change the test on purpose and name it in the hand-over with the reason. For a number, a label in a report or a saved value: the new code is wrong.

---------------------------------------------------------------------------------------------------------------------------------------------------
## 3. The shared parts (Wave 0)
---------------------------------------------------------------------------------------------------------------------------------------------------

Wave 0 is one builder in two steps: **W0a** first and alone, **W0b** beside the first lanes (7.1, 7.2).

### 3.1 Files

| File | Round | Holds | Step |
|---|---|---|---|
| `well-testing-app.html` (host) | - | one new block at the **end** of the main style sheet between `/* UI63:START */` and `/* UI63:END */`, in this order: CSS of `shell-ref.js`, CSS of `kit-ref.js`, print block; markup of header and sidebar (3.2, 3.3); small calls in `nav()` and `render()`; the changes of `host-ref.js` | W0a |
| | | dashboard (3.14), commands of the search box, Settings row | W0b |
| **new** `29-ui-kit.js` | 6, **first** in the FILES list of `concat-round6.js` | `WTS_ui`, `WTS_panes`, `WTS_sidebar`, `WTS_header`, `WTS_takeFrom`. No CSS in script | W0a |
| `22-units.js` | 4 | four functions of the entry box made public (3.9) | W0a |
| | | unit button, label writer; the row *Site atmospheric pressure* of the units panel | W0b |
| `29-project-save.js`, `29-multiwell.js`, `30-quick-report.js` | 6 | their header controls print the classes of 3.4 instead of inline styles; state of Save (3.2) | W0a |
| `50-a11y.js` | 6 | names of symbol buttons, heading roles (3.15) | W0a |
| `49-calc-wp-view.js` | 9 | three options of the shared chart (3.10). After W0a the file belongs to lane C1 | W0a |
| `49-calc-help.js` | 9 | one rule of the loader (6.1). After W0a the file belongs to lane H | W0a |
| `v5-shell-host-patch.js`, `v51-xlsx-host-patch.js` | patch | where the text of a patch changes, the patch file **and** the HTML change together in one commit. W0a: chip "Inputs changed" (3.11), place and label of *Workbook*. W0b: list of commands, Settings, dashboard | both |
| **new** `ui-check.js` | tool | compares old page and new page, layout, keys, access, app (8) | `--compare` W0a, the rest W0b |
| `ios-additions/ios-styles.css` | app | `ios-ref.css`, and one marked empty block per module of 6.3 (3.15) | W0b |

`WTS_nav` is **not** free: it is the app's page opener and nine places call it. The left menu object is `WTS_sidebar`.

**What the reference files do not contain** and W0a writes from this text: `WTS_ui.refuse` (3.11), `WTS_ui.take` and `WTS_takeFrom` (3.12), `WTS_header` (3.2), the checksums behind the mark in *Save* (3.2; the trial only paints its three forms), and the calls in the host page, here in the order in which they run:

| Place in the host | Call |
|---|---|
| `nav(p)`, first line | `const left = WTS_ui.settle(true); WTS_ui.closeMenus();` before the snapshot and the autosave of the old page, so they hold the values that are set |
| `render()`, just before `body.innerHTML = ''` | `WTS_ui.clear()`: the message and the notes of the old page go. Here and not at `h2oil:pagechange`, which comes after the drawing and would take away a note that the new page has just written |
| `render()`, after the two `syncHeader` lines | `WTS_header.page(page)`, when the page has written its title |
| `render()`, `h2oil:pagechange` | nothing new; the kit listens: the left menu that lies over the page closes, and lists, strips, folds and menus that are no longer on the page are forgotten |
| `render()`, after `__wtsStackTables(body)` | `WTS_ui.layout()`: measures the new page; one without `.wts-top` loses `wts-loose` and `--wts-stick` of the page before |
| `nav(p)`, last line, after `render()` | `if(left) WTS_ui.done(left)`: the sentence "Not set: …" stands on the new page |
| `nav()` and the script of `#pgMoreBtn` | `__phoneHeaderMore` goes, the button is a menu of the kit |

The well switch and the unit switch do the same three steps: `settle(true)`, the change, `done(left)`. `render()` alone (as after a change of 1,5) closes no menu, so the Units panel stays open while the page behind it is drawn again.
*Tried* with these calls written into the page (`t64`), Field units and Metric.
Without a measured width (test harness) `data-w` is `xl` and `data-h` is `ok`, and all calls work without elements.

**Host patches.** The older host patches are undone in tests by looking for their exact text. So a line written by a patch may be **moved** as a whole, but its bytes stay (help H1 to H8, S2, S3, X1, E1, E2). To make it look different use the new CSS block.
Where the text itself must change, change patch and HTML the same: list of commands, backup line and dashboard buttons in `v5-shell`; in `v51-xlsx` the label of the workbook button and its place (Workbook becomes the first row of the panel). No new patch file.

### 3.2 The header: one row, 52 px

**Markup** (inside `.main`, in this order; every id that exists today stays):

```html
<div class="page-header" …>
  <button type="button" id="navOpenBtn" class="wts-b wts-b--ic nav-open-btn" aria-controls="sidebar" aria-expanded="false" aria-label="Open the menu" title="Open the menu"><span aria-hidden="true">☰</span></button>
  <div class="pg-head"> … bytes as today: title, subtitle, ?, Why?, chip "Inputs changed" …
    <span class="wts-m pg-hub-m"><button class="wts-b pg-hub">▾</button><div class="wts-p wts-p--l"></div></span>      (hub pages in a low window, before the ?)
  </div>
  <div class="page-actions" …>
    <div id="wts_account_host"></div>                       (inside its ACCT markers, as today)
    <div id="wts_well_host"></div>                          29-multiwell: the native list + ⋯ as one split control
    <button type="button" id="pgMoreBtn" class="pg-more" …>⋯</button>       before the panel it opens, so Tab goes from it into the panel; CSS order puts it at the right end
    <div id="pgRest" class="pg-rest">
      <button type="button" class="wts-row rest-well">Well: new, copy, rename, compare…</button>     (narrow form only)
      <div id="wts_project_toolbar_host"></div>             29-project-save: [○ Save][▾]
      <div id="pgRest2" class="pg-rest2">
        <div class="wts-m"><button id="pgUnitsBtn" class="wts-b wts-b--menu">…</button><div id="pgUnitsPanel" class="wts-p" role="group" aria-label="Units"> … </div></div>
        <div id="exportBtns" class="export-btns wts-m">     [PDF][▾] + panel; its display rule stays (help H4, H10)
        <div id="wts_quick_report_host"></div>              30-quick-report: [Quick Report][▾]
        <div class="rest-two"> the two buttons of patch S3 (search, settings), bytes as today, icon look by CSS </div>
      </div>
    </div>
  </div>
</div>
```

`#pgMoreBtn` is an ordinary menu button with `group:true` (3.4). `#mobHeader` gets `<span class="mob-well"></span>` as its last child (phone, below).

**What decides the form is the width of the page column, not of the window**, because the hidden menu and the help panel change it. One function, `WTS_ui.layout()`, writes `data-w` and `data-h` on `.main` (at start, on `resize`, by one `ResizeObserver` on `.main`; a new `data-w` closes open panels):

| `data-w` | width of `.main` | what is in the row (*measured* width of the controls) |
|---|---|---|
| `xl` | 1160 and more | title, ?, Why?, subtitle, all controls, "Field units" (595 px) |
| `l` | 1000 to 1159 | the same without subtitle, "Field" / "Metric" (564 px) |
| `m` | 600 to 999 | title, ?, Why?, Well, Save, ⋯ (246 to 268 px); the rest lies open in one panel, 330 px wide, at the right |
| `s` | under 600 | title, ?, Well, ⋯ (111 px); everything else in one panel over the full width |

| `data-h` | window height | what changes |
|---|---|---|
| `ok` | 700 and more | nothing |
| `low` | 521 to 699 (a laptop of 1366x768 with its browser bars) | header 44 px; the hub tabs become ▾ behind the title and give 32 px; small tabs and the tools of the view share one row; answers are one line of 26 px |
| `min` | 520 and less (a phone held sideways, large zoom) | also: bar on one line, strip with its key cells on one line (3.5) |

`data-h` is not written while someone types on a touch screen, because the screen keyboard makes the window low.
*Measured*: 52 px at 1920, 1440, 1280, 1180, 1024, 820, 390 and 320 px of width, 44 px in low windows; no sideways overflow. No title of the 70 pages is cut at 1440, 1366 and 1280 px, menu shown (18 px letters, 17 px in form `l`).

- **Title** in one line; its tooltip is "title — subtitle". On `s`, and wherever the title does not fit (two titles at 1440 with help open, 17 at 820 px with the menu shown), the header shows the short name of the sidebar row instead: `WTS_header.page()` writes it as `data-short` on `#pgTitle`, `layout()` sets the class. The text of `#pgTitle` and `#pgSub` never changes, reports read it.
- **Chip "Inputs changed"** (3.11) stands after *Why?*, at most 260 px, and gives way before the title does.
- **Well**: the native list stays (`#wts_well_select`, the phone's wheel keeps working), at most 260 px on `xl` (the subtitle gives way), 160 on `l` and `m`, 120 on `s`. Its tooltip is the full name with field and pad. `aria-label` "Well". `#wts_well_menu_btn` is its right half with today's menu.
  On the phone the full name stands in the logo bar, right, 11 px, at most two lines (`.mob-well`). The first line of the *Save ▾* panel names the well too. Test: two wells whose names differ only at the end can be told apart at 390 px.
- **Save** is one press as today. The mark in it has three forms, so nobody depends on its colour:

  | Mark | Means | First line of *Save ▾* |
  |---|---|---|
  | empty ring | only in this browser | "Jebel 7 · No project file yet. Kept in this browser, last change 06:10" |
  | filled, green | equal to the project file | "Jebel 7 · Equal to jebel7.wts, saved 21:52" |
  | half filled, yellow | changed since that file | "Jebel 7 · Changed since jebel7.wts of 21:52" |

  The `aria-label` says it in words ("Save, changed since the last project file"). While it works the button reads "Saved" for 4 s. When storing failed it reads **Not saved**, red, until the next action, and the reminder line gives the reason. The backup reminder of today stays.
  Rule for *changed*: compare content, not writes. At Save, Open and New take a checksum of each key that goes into a project file (`WTS_project._internals.isProjectKey`; the parked wells count as one value), without time stamps, without `wts_base_auto`, `wts_report_snapshots`, `wts_mw_results` and the one-time markers. One second after the last `wts:ls-write` (one timer that is started again, never a running one) look at the keys named in those events only. Equal again: green again. Nine of the 70 pages write a key when they are only opened, so counting writes would be wrong. Test: open all 70 pages, the mark stays green.
- **▾ beside Save**: state line; the module's own rows if it has any (below); New project, Open…, Save as…; a line; the cloud entries (`data-role="items"`, unchanged).
- **Units ▾**: Field / Metric (`#wts_units_imperial`, `#wts_units_metric`), Standard conditions of gas (`#wts_base_select`), Sm³ basis (`#wts_gasbasis_select`, only in Metric), Numbers 1,234.5 or 1234,5 (`#wts_dec_comma`), Site atmospheric pressure (the row moves here from Settings, same handler). A change does not close it. The word "Imperial" stays in the tooltip for one release.
- **PDF** is one press and is **the** report button of every page (one exception: 3.4). **▾ beside it**, always in this order and with these names: Workbook `.xlsx`, Charts `.png`, CSV table `.csv`, JSON data `.json`, a line, Copy results. Under them the rows of the module.
- **Quick Report** and its ▾ (templates) unchanged, blue as today. **Search** and **Settings** are two square buttons with a tooltip. Their text is written by a host patch and stays byte for byte; CSS takes the word *Search* away in the row and adds *Settings* in the narrow panel.

| Today (clicks) | New place | Clicks |
|---|---|---|
| Well list, well actions | same list, ⋯ beside it | same |
| Save | Save | 1 |
| New, Open…, Save As…, cloud entries (1) | ▾ beside Save | 2 |
| Units, Std, Sm³, 1,5 (1) | Units ▾ | 2 |
| PDF; Quick Report; templates; Search; Settings | same | 1 |
| Workbook, PNG, CSV, JSON, Copy (1) | ▾ beside PDF | 2 |

Nothing goes from one click to three.

**Rows of a module.** A page adds its own rows to the two panels, so no module needs a second *File* or *Export* menu. Everything that opens or saves a file of the module stands under *Save ▾*, everything that is written out stands under *PDF ▾* (table in 4.0). *More ▾* never holds a file.

```js
WTS_header.items('schematic', {
  file:   function () { return [row, …]; },     // group with a heading, on top of the Save ▾ panel
  first:  function () { return [row, …]; },     // over the five common rows of the PDF ▾ panel ("Sheet as PDF")
  export: function () { return [row, …]; },     // group under the five common rows
  only:   false                                 // true: the module's rows replace the five common rows
});                                             // rows as in WTS_ui.rows (3.4); asked again at every opening; a route without items has no group
WTS_header.page(route)                          // called by render(): short name into data-short of #pgTitle, tooltip, class has-hub on .main, tooltip of the PDF button
WTS_header.table()                              // every command of the header: [{id, label, keywords, run}]
WTS_header.saveState()                          // looks again at the mark in Save
```
The PDF button and the five common rows call `window.exportPagePDF()` and its neighbours as today. Those ask `WTS_pageExport[route]` of the fault release first, so a module that has its own PDF, CSV or picture gives that. The tooltip of the button names it ("Report as PDF", "Sheet as PDF").

**Reminder line** `WTS_ui.note`. `<div id="pgNote" class="pg-note rp-skip">` between hub tabs and page body, in the flow, 34 px (on `s` as high as its text needs), empty = not there. One at a time; when it is closed the next one comes. Its buttons have the plain look. It is for things that need a decision or block the result (3.18).
- Three bars of today go in there instead of into `body`, with their ids and buttons: `wtsNudge` (backup, always first), `wtsB9` (15 °C), `wts_sw_bar` (new version). `WTS_ui.note({id, el, first, keep})` takes such an element as it is. A bar that waits behind another one is not on the page: so its code takes its buttons from the bar (`bar.querySelector('#wtsB9Yes')`; `$('wtsB9Yes')` is null then and stops the page), asks `WTS_ui.note.has('wtsB9')` instead of the document, and closes with `WTS_ui.note('wtsB9')`. *Tried* with all three on desktop and phone (`t64`). The account's own bar stays where it is (its files are not touched). The Terms notice stays above the header.
- `WTS_ui.note({id, text, bad, first, keep, actions:[{label, run}]})`; the same id replaces, `WTS_ui.note('id')` takes it away, also while it waits. A note without `keep:true` goes when a page is drawn again; the page writes it while it draws if it still holds. Showing and closing sends one `refit()`, so plots give the 34 px back.
- Once per device, after the update: "Save, units, PDF and reports now stand in one line at the top. The small icon beside the logo hides the menu. Ctrl+K finds every page and every field. [Show me]" opens the help panel at `start:screen` (`WTS_help.open('start', {section:'screen'})`; until lane H is merged the Help page opens; `wtspref_ui63_hint` = shown). When the menu starts hidden the second sentence reads "The menu is behind ☰".

**"Inputs saved" flash** (`#saveFlash`): the page's own save no longer flashes, the mark in *Save* says it. The element and its class stay for tests.

**Search box (Ctrl+K).** A field of the open page whose short name (`data-short`) or label is what was typed stands first, then those that begin with it, then the pages. A control without a label says its name in `data-find`; a page that draws its fields only while they are looked at hands them over: `WTS_calcRegistry[route].find()` → `[{id, label, names, run}]` (the schematic does). Its commands come from `WTS_header.table()`, so header and search box can never differ. The rows have the form of `ACTIONS` in `v5-shell-host-patch.js` and keep its ids (`save open quickReport switchWell units decimalComma analyse settings help`); new are Save as, New project, PDF, Workbook, Charts, CSV, JSON, Copy results, Report templates, New well, Rename well, Compare wells, Field units, Metric, Standard conditions, Hide or show the menu, Help for this page. The frozen list in `tests/_v5-l8-shapes.js` gets a new version by the lead.
It also lists the **fields of the open page**: "Pipe roughness · Fluid and heat" (label without unit, tab). The choice calls `WTS_panes.reveal(field, {focus:true, ring:true})`.

**Settings** keeps what is set once (storage, methods register, offline copy, analytics, cloud). Units, Std and numbers become one line "in the Units menu" with a button.

### 3.3 The left menu: shown or hidden

**Fully hidden, not a narrow strip.** Three reasons. A strip of 52 px would keep a fifth of the gained width for symbols nobody can read: 70 pages share a few of them. A press on it saves nothing, because the group has to be opened anyway. And the owner asked for bigger apps: hidden gives 250 px. *Measured* at 1440: simulator picture 1,156 → 1,406 px, drawing of the schematic 604 → 854, PRiSM plot 834 → 1,084.

**How it works**

- Icon `#navHideBtn` (a panel with an arrow, 28 px, 40 on touch) at the top right of the sidebar's logo block. One press: the menu is gone, the page takes the full width.
- `#navOpenBtn` (☰, 32 px, 40 on touch) is then the first thing in the header, on every page, and never shrinks. One press opens the menu **over** the page, 250 px wide, with a shadow; the page does not move and is not drawn again. Pick a page: it opens and the menu goes away again. A press beside it, Esc, or the focus leaving it closes it.
- While it lies over the page the icon at the top reads **Keep open**: that docks the menu again and is remembered.
- The choice is kept in `wts_ui_nav_hidden` ('1' / '0'), per device, not in project files. **Without a choice** the menu is hidden when the window is under 1,000 px wide or at most 480 px high. This is looked at again when the width changes (the tablet was turned), never when only the height changes and never while a field has the focus. A stored choice always wins.
- It does not matter how a page is opened (menu, search, link, dashboard, Ctrl+K): the menu stays as chosen.
- All of it works from 769 px window width, also on tablets and in the iPhone app. Below, the phone drawer is unchanged. In a window under 769 px and at most 480 px high the logo bar goes and its ☰ stands in the header.
- In a window up to 520 px high the menu over the page shows search field and *Keep open* on one line, without logo, version and links, so the groups have room.
- The sign-in chip at the foot of the menu belongs to the menu. The sign-in window comes by itself as today, the cloud entries stand under *Save ▾*. Files 66 to 69 are not touched.

**API** (`29-ui-kit.js`, complete in `shell-ref.js`):

| Call | Does |
|---|---|
| `WTS_sidebar.hide()` / `.show()` | changes and stores the choice, closes the menu that lies over the page, then `WTS_ui.refit()` |
| `WTS_sidebar.pop(on, byKey)` | opens or closes it over the page. Focus goes to the search field when opened by key or with a mouse, not on touch; to ☰ after Esc; to `#pgBody` after a page was picked |
| `WTS_sidebar.hold(on)` | the help panel asks for room: treated as hidden while on, the stored choice is not touched. "Keep open" ends the hold |
| `WTS_sidebar.state()` | `{off, pop, held}` |

**After a change** one `resize` event goes out in the next frame. *Measured* on open pages: canvases follow and come back equal; the redraw takes 39 to 278 ms. Two do not listen and are mended: the state strip `wd_cv_strip` (lane E1) and the flare noise drawing `fl_canvas2` (W0b).
**Keyboard**: Tab reaches the icon after the *What's new* link; `aria-label` "Hide the menu" / "Keep the menu open"; ☰ has `aria-expanded`. No new global key.

### 3.4 Buttons, menus, switches: one set for header and modules

| Class | Values |
|---|---|
| `.wts-b` | 32 px high (36 on touch), 12 px text, weight 500, padding 0 10, radius 6, border `--border`, ground `--bg3`; open: accent border and text |
| `.wts-b--l`, `.wts-b--r` | left and right half of a split button; the right half at least 28 px wide, 40 on touch |
| `.wts-b--ic` | square 32 px (40 on touch), symbol 15 px, needs an `aria-label` |
| `.wts-b--main` | orange ground, `--on-accent` text, weight 600 |
| `.wts-b--stop` | red border and text (ESD only) |
| `[aria-pressed=true]` | a switch that is on: accent border and text and a ✓ behind the word, no fill. Also for ticks like *Model*, *Regimes*, *Picks* |
| `.wts-m` / `.wts-p` | group around a button and its panel / the panel: 6 px under the button, 236 to 360 px wide, `--bg2`, radius 8, own scroll. Opaque. `.wts-p--l` = left edges in line |
| `.wts-row` | row in a panel: 34 px (40 on touch), 13 px, text left, grey hint right |
| `.wts-h`, `.wts-sep` | small grey heading, line |

Hover looks stand inside `@media (hover:hover)`, or a finger leaves a button lit.

**The main button** (one rule for all modules)
- The report PDF is always the header's PDF button. No bar and no pane has a second one, and a Report tab has no main button. One exception: on the tab *Sheet* of the Schematic the main button saves the sheet, the same file as the header's button there (4.2).
- A run button (*Analyse*, *Solve*, *Compare and QC*, *Run*, ▶) stays in its place. It is orange only while its result is missing or old, else it has the plain outline. While it runs it reads *Cancel*. What it did stands as grey text at its left: "Solved 0.2 s", "9 build-ups".
- A page that calculates by itself has no main button.
- *Apply*, *Show the first*, *Whole well* and the like are plain buttons.

**Menus**

```js
WTS_ui.menu(button, panel, {rows, group, isOpen, show, onOpen, onClose}) → {open(byKey), close(), isOpen(), btn, panel}
WTS_ui.rows(panel, [row, …])     row = {label, hint, run, id, title, checked, why, stay, view} | {head} | {sep:true}
WTS_ui.closeMenus()
```
`why` = text: the row is greyed (`aria-disabled`), the arrow keys still reach it, and the reason stands as grey text in the row. `checked` = tick. `stay` = the panel stays open and the focus stays on the row. `view:true` = the press changes only what is shown: it does not count as work on the page (`data-rp-nosnap`). `id` becomes `data-act`, so a page's present click handler can do the work without `run`. With `rows` as a function the panel is built new at each opening, so nothing in it can be old.
One menu is open in the whole app at a time. A press outside (`pointerdown`: a tap on plain ground sends no click on some phones), Esc, `nav()` and a change of width close it. ↓ opens from the button and goes to the first row, ↑ ↓ Home End move, Esc closes wherever the focus is; a pressed row gives the focus back to the button. There are no menus inside menus.
A module's own *More ▾* is `button.wts-b.wts-more` with its panel in one `.wts-m`, made with `WTS_ui.menu(…, {rows})`: what the bar has no room for (3.5) comes on top of these rows by itself. Only a *More* that is no menu, the drawer of PRiSM, asks for them with `WTS_ui.more(button)`.
`group:true` for panels that hold fields (Units, the narrow panel of the header): no menu role; Tab goes through the fields; Tab past the last or a press outside closes it; Esc goes back to the button.

**Switch: choose one of two to five**

```js
WTS_ui.seg(host, {label, items:[{id, label, title, why}], value, onPick, small, short}) → {el, set(id), pick(id), value()}
```
Joined buttons, 30 px, picked part orange, for the bar (`3D|2D`, `Simple|True`, speed). `small:true` in a pane: 26 px, accent outline. `short:true`: in a narrow bar the same choice is a ▾ list. Arrow keys change the choice. More than five choices are a ▾ list from the start. The group *Log-log | Semilog | …* above a plot is `small`.

### 3.5 The top of a module: bar, strip, answers

```html
<div id="fl_root" data-help="flowline">
  <div class="wts-top">                                     stays in view while the page scrolls
    <div class="wts-bar">
      [tab list, put here by WTS_panes]  [tools: .wts-b / .wts-m / switch]
      <span class="wts-sp"></span>                          everything after it stands at the right
      [grey text .is-soft] [Take from ▾] [Send to ▾] [More ▾] [main button]
    </div>
    <div class="card wts-strip" data-help="strip">          the real inputs (moved here, never copied)
      <div class="card-title wts-vh">Stream &amp; Conditions</div>
      <div class="fg-item"><label for="fl_pwh" data-short="WHP">Wellhead pressure, upstream of the choke, WHP (psig)</label><input type="number" id="fl_pwh" data-inc="50" …><button class="wts-u" …>psig</button></div> …
    </div>
    <div class="wts-ans rp-skip"></div>                     read-only answers, written by WTS_ui.answers
  </div>
  <div class="wts-body"> … panes … </div>
</div>
```

`WTS_ui.layout()` measures this block and does everything that hangs on size; a module writes no rule of its own for width or height of bar, strip and answers. The host calls it after each drawing of a page (3.1); a module that writes its top again by itself calls it once when the top stands. Answers that come later or need another line and marks on the tabs are seen by the kit itself.

**Bar** (40 px, controls 32 px). Order always: tabs or steps · tools · free space · grey text · *Take from ▾* · *Send to ▾* · *More ▾* · main button. For the two running models (Simulator, Well Dynamics): tabs · ▶/❚❚ · speed · Step · clock · Start or Reset · model tools · free space · … · the button that closes the well (*ESD*; *Shut in* / *Open*). ▶ is orange while nothing runs.
Hub tabs (Well Performance, Chokes, Casing & Integrity, ESD Pilots, Separators, Electrical) stay a row of their own above it, 32 px, without the group word: hub tabs change the page, the bar changes the view.
A page without tabs has a bar only when it has *Take from*, *Send to*, *Import* or a tool of its own. When a tool does not apply in the open tab it is greyed with the reason, not removed, so nothing moves.

When it gets narrow the kit does this, in this order, the same in every module:
1. everything on one line;
2. short forms: a switch with `short:true` becomes a list; a button with a short form shows that (tooltip and `aria-label` keep the long one);
3. rare tools (`data-more="rare"`: *Take from*, *Send to*) go into *More ▾*;
4. the tab list gets a line of its own over the full width and everything is back in the second line (36 px more height);
5. short forms again, then the tools marked `data-more`, the last one first, go into *More ▾*. A menu of up to eight rows stands there with its heading and its rows; nothing opens a menu out of a menu.
In a window up to 520 px high there are never two lines: the tab list slides and keeps at least 150 px. Main button and ESD never go into *More*.
The text of a button in the bar is written with `WTS_ui.text(button, 'Solve for 700 STB/d', 'Solve')`, long and short form, or `WTS_ui.text(button, 'Cancel')`; also when a count changes (*Upsets 1 ▾*). Never with `textContent`: the bar keeps the long text and would write the old one back.
`data-end` marks what stands behind *More*; the kit makes a *More ▾* by itself when the module has none and needs one.

*Measured* with the bars of section 4 (lines, and what goes into *More*):

| Page column less padding | Simulator | Schematic | PRiSM | Nodal Analysis | Well Dynamics | Build-up |
|---|---|---|---|---|---|---|
| 1,158 (1440, menu shown) | 1 | 1 | 1 | 1 | 1 | 1 |
| 1,084 (1366) | 1, speed as list | 1; Send to | 1 | 1, short main button | 1 | 1 |
| 998 (1280) | 1, speed as list | 1; Take from, Send to | 1 (DFIT: Send to) | 1; Send to | 1 | 1 |
| 846 (1280, help open) | 2 | 2 | 2 | 2 | 1 | 1; Send to |
| 788 (820, menu hidden) | 2 | 2 | 2 | 2 | 1 | 1; both |
| 364 (phone) | 2; Start, Rig-up, Upsets, View, picture, full screen | 2; Simple/True, View, Take from, Send to, full screen | 2 (DFIT: undo, redo, Send to) | 2 | 2; Reset, Take from, Send to | 2 |

So the phone has one form for all modules: line 1 the tabs, line 2 the tools that fit, *More ▾*, main button at the right end. No button is fixed at the bottom of the screen.

**Strip.** One form everywhere, 52 px: name and unit on the first line, the field under them. The strip of the simulator has a third line with the reading (61 px, class `wts-strip--live`).

- Only for modules that are steered by a few values: Simulator, PRiSM, Nodal Analysis, Gas Lift, Well Dynamics (6.3); Flowline, Line Heat Loss, Hydrate, Chemical Injection, Pipe Service Life, Separator Handling, Well Kill (6.4). It stands on every tab of its module or the module has none.
- **Order of the cells**, everywhere: reservoir pressure · WHP · WHT · Gas · Oil · Water · GOR · Water cut · Bean · lift value · values downstream. Every strip is written out in its module.
- A cell is the page's own `.fg-item` with its own id. The short name comes from `label[data-short]` through CSS and has at most ten characters ("T choke"); the full label text stays in the label, so reports, help checks and screen readers see what they see now. No span inside a label.
- `WTS_ui.strip(stripElement, {keys, together, after, derive, onSet})`. The kit works out the columns: at least 99 px per cell, rows of equal length (ten cells: one row from 990 px, two rows of five below, three columns on the phone). *Measured* on all five strips in both unit systems at 1440, 1280, 820 and 390 px: no number, no name and no list text is cut.
- `keys` = the three cells that stay on a phone and in a window up to 520 px high; the others fold behind "All 10 values ▾" (closed by the pane rule, so still in the report). In the low window the three key cells stand on one line with that button, 42 px.
- No small arrows in the fields. The keys ↑ ↓ change by `data-inc` (Field units); in Metric by the nearest step of 1, 2 or 5 (5 psi becomes 50 kPa).
- A cell without a unit shows an empty place, one that has only one unit shows it grey, one with several shows the blue unit button (3.9). A list shows ▾ there.
- A cell that counts for nothing in the open case is pale (`is-off`). The reason is its tooltip and, when the cell gets the focus, the small note at the field (`entryNote`, 3.9). It can still be edited.
- A cell that is worked out from others has a dashed border (`is-calc`).
- **A cell with several fields** (the bean of the two choke legs): `<div class="wts-cell">` around them. `S.pick(cell, id)` says which one stands in the closed cell. A press on its unit place opens the cell as a small box over the strip: every field on one line with its long name (`label[data-long]`) and the page's own button or word behind it (`.wts-cell-x`). Esc, a press outside or Enter closes it. *Tried* with the two choke legs.
- Two exceptions to "never copied". **PRiSM**: its inputs live in a store (`PRiSM_pvt`), not in the page; the present card is already a view of the store, and neither the page autosave nor the report reads it. A second view that writes through `PRiSM_setWell` doubles nothing, while moving nine of 14 fields out of the card would tear off their source marks and *Accept* buttons. **GOR and water cut in the simulator**: worked out from the rates, no id today, none later.

**The reading** (Simulator only) is a button under the field: 14 px bold, green while it is within 5 % of the set value, yellow outside, red beyond an alarm limit (`.is-warn`, `.is-bad`). The set value is 12.5 px in a field of 20 px: what flows is the big number. While the ESD valve is shut the set values are pale (`is-shut`). The focus ring goes round the field only. A press opens the pop-up with the details. The buttons are out of the Tab order and hidden from screen readers; the same pop-ups are rows in *View ▾*.

**Answers** (42 px + 6, 45 on touch, 26 in a low window). Read only, directly under strip or bar, at most seven.

```js
WTS_ui.answers(host, [{label, value, st:'ok'|'warn'|'bad'|null, open, title, old}, …], onPick)
```
The state stands in front of the name as ✓ ⚠ ✗ and as a 3 px mark at the left; the text keeps the normal colour except for ✗. `open` = what a press opens: `onPick(open)` shows the tab or view that explains the answer. The values stand in the results as well, so the row is `rp-skip`. Pages that have a tile row that belongs in the report (Nodal Analysis `#wp_kpis`, Build-up S1) restyle that row to the same size instead of adding one.
Nothing in this row is spoken by itself. A page with answers sets `aria-live="off"` on its `*_res` box.

### 3.6 Tabs and panes

**The rule** (D1; tried on 66 of 66 pages: report model equal to the letter and chart sizes equal with every card but one closed; nothing inside can be focused):

```css
.wts-pane-off{position:relative;height:0;min-height:0;overflow:hidden;margin-top:0;margin-bottom:0;padding-top:0;padding-bottom:0;border-top-width:0;border-bottom-width:0}   /* all !important */
```
plus the attributes `inert` and `aria-hidden="true"`. It is the only name for it.

- Never `display:none`, `hidden` or `visibility:hidden` on anything that belongs in a report: the first two lose it, the third prints drawings invisible. Allowed: on `rp-skip` parts, on single **result** cells of a table (the report reads rows, not cells), on blank rows of input tables (`tr.wts-row-off`), and everywhere in PRiSM, whose report does not read the page.
- The parent of closed panes is a plain block or a multi-column box, never a grid or flex box with a gap.
- A closed `<details>` loses its content in the report: use a fold (3.7).

**The helper**

```js
var P = WTS_panes(root, {
  key:   'flowline',            // name for ids, preference and event; one per page and level
  host:  barElement,            // the tab list becomes its first child
  panel: bodyElement,           // the box of the panes, default .wts-body of root; gets role=tabpanel and its name from the open tab
  label: 'Flowline views',      // aria-label of the list
  attr:  'data-wts-pane',       // which attribute of the panes counts; second level: 'data-wts-sub' or 'data-wts-view' and sub:true
  tabs:  [{id:'well', label:'Well line', title:'…', help:'well', when:function(){…}, why:'Press Analyse first', el:null}, …],
  start: 'well',                // tab of the first visit and after New project (default: the first)
  first: null,                  // only for a jump from another place: open this one now
  remember: true,               // device preference wtspref_tab_<key>; without start and first the remembered tab opens
  onOpen: function (id, prev) {}  // draw the canvases of the pane that just opened; also called for the first tab, before WTS_panes returns
});
P.open(id) · P.id() · P.refresh() · P.mark(id, 'ok'|'warn'|'bad'|null, words) · P.badge(id, n) · P.paneOf(el) · P.idOf(el)
P.destroy()                     // opens what this list had closed and takes its buttons away, so a list with other tabs can take its place
WTS_panes.register({key, root, attr, id(), idOf(el), open(id)})      a list with its own switch
WTS_panes.changed(key, id, prev)                                     that list calls it after each change
WTS_panes.reveal(el, {focus, ring})
```

- Elements say where they belong: `data-wts-pane="well"` or `data-wts-pane="well flare"` (in both). Cards of inputs and boxes of results carry it alike; nothing is moved when a tab changes. An element may also carry the attribute of the second level; it is closed when one of the two closes it.
- **Not `data-pane`.** The fault release uses that name for the panes of PRV and Fluid Properties, and the report prints their `data-pane-label` in front of every heading inside (*seen* in a trial on its tree: "null — Pipe Segments").
- `tabs[].el`: a button that is there already is taken over; its ids and data marks stay. Without `el` the kit makes the button.
- **Lists with their own switch** stay as they are and only register, so that `reveal`, the event and the help know them: `#prism_steps` (opens through `PRiSM_gotoStep`), `#wp_steps [data-step]`, the seven `#wd_tabs [role=tab]`.
- Buttons made by the kit are `button.wts-tab[role=tab][data-wts-tab][data-help]`. Do **not** use `.tabs` / `.tab-btn`: the page autosave stores and replays those by index. And no `[data-tab]`: pages use it for their own small tabs. Test: a press on each kit tab leaves the page's own small tabs and charts as they were.
- A page that writes a result box again with `innerHTML` writes the `data-wts-pane` into the new markup and calls `P.refresh()` right after. In the browser an observer on the root does it as well, so a forgotten call cannot leave a wrong pane open; the test harness has no observer, there the call counts. One refresh takes 0.02 to 0.12 ms (*measured*).
- `when()` false: the tab is greyed (`aria-disabled`), its tooltip gives `why`, the arrow keys still reach it, and a press on it writes the reason into the reminder line. Tabs are never taken away while a page is open; only PRiSM makes its small tabs anew, with another step or another kind of data (4.3).
- **Marks** ✓ ⚠ ✗ stand in front of the name, with hidden words "done", "needs a look", "not right". A number behind the name = how many things need a look; none = no number.
- A list longer than its box slides, fades at the edge and shows › and ‹, which slide it by one box (out of the Tab order: the arrow keys bring the open tab into sight). The same for small tabs and hub tabs (`WTS_ui.slide(list)`).
- Event `wts:pane-changed` on `document` with `{route, key, id, prev}`; the help panel follows it.
- Each tab keeps its own scroll place while the page is open; opened for the first time it starts at the top.
- `reveal(el)` opens every tab, small tab and fold around an element, outermost first, scrolls **only** `#pgBody`, puts the element into the free area between the top that stays in view and the lower edge (or the help sheet of the phone), and can focus it or ring it. Every page error that names a field, every link "go to the field", the search box and the help panel use it. The tab of a refused entry gets a red ✗ until it is right.
- On a system that does not know `inert` a field in a closed pane can still be reached with the keyboard's arrows: the kit then opens its pane (*not testable here*).
- Second level (`sub:true`): 28 px, accent outline instead of orange fill. Not more than two levels.
- **The row over a view**, `div.wts-row2`: the small tabs (first child, `host` of their list) and the tools of the open view. Two lines, in a low window one. When the tools do not fit, `WTS_ui.layout()` shortens them like the bar: a switch with `short:true` becomes a list, then tools with `data-more` go into the row's *Options ▾* (`button.wts-more`). *Tried* with the eight tools of the PRiSM plot: one line down to 700 px.
- Arrow keys, Home and End on a tab list come from `50-a11y.js`, which serves every `role="tablist"`; the kit adds none of its own.
- Circled numbers (① ② …) stand in a label only where the tabs are steps in the order of the work: PRiSM, Nodal Analysis, Build-up, Integrity.

**Canvases in panes.** A closed pane keeps its width, so a canvas in it can be drawn. A canvas that belongs in the report is drawn once after each calculation even when its pane is closed, with the height it has when open: `WTS_ui.room()` gives the same number whichever tab is open (3.10). There is no other default height. When its pane opens it is drawn again only if its size differs.

### 3.7 Inputs left, results right

```html
<div class="wts-io" style="--wts-in:348px">
  <div class="wts-in"> cards of inputs, folds </div>
  <div class="wts-out" id="fl_res"> result boxes </div>
</div>
```
- `.wts-io` is a wrapping flex row: left part `flex:1 1 var(--wts-in)`, right part `flex:999 1 430px`. When both do not fit (a page column under about 790 px) the results go under the inputs by themselves. No width rule needed for the help panel or the hidden menu. Nodal Analysis and Gas Lift use `--wts-in:min(440px,39%)`; one step of Nodal Analysis with a wide table uses 56 : 44.
- `.wts-out--col` sets results in as many columns of 300 px as fit; a table with five or more columns gets `.wts-wide` and spans them. Boxes that are written again keep flowing in columns.
- Cards and boxes: padding 8 / 12, gap 8. Verdict lines ✓ ⚠ ✗ 12.5 px, never the 16 px of today. A result row is at most 560 px wide, a verdict or note about 110 letters, so the eye finds the number.

**One-line fields**: class `wts-line` on the `.fg` box (`--wts-n` columns, `--wts-fw` field width 96 px, `--wts-uw` unit width 50 px, 78 px in a card with long units).

| | one-line field | field of today (stays on pages not yet rebuilt) |
|---|---|---|
| Height | 27 px + 3 px gap (38 on touch) | label 11 px above, field 30 px |
| Label | left, 12 px, sentence case, at most two lines | capitals as today |
| Field | 26 px high, 13 px text (34 px and 16 px on touch) | 30 px |
| A list | from the field to the right edge | |

32 labels of the app would need three lines at 348 px: they get a shorter visible name through `data-short`; the label text stays.

**Fold** (rarely changed inputs, notes): the closed line shows the values, so nothing is hidden without a trace.

```html
<section class="card wts-fold"><div class="card-title wts-vh">Site and base</div>
  <button type="button" class="wts-fold-b"><span class="wts-fold-t">Site and base</span><span class="wts-fold-v"></span></button>
  <div class="wts-fold-p"><div class="fg wts-line"> fields </div></div></section>
```
`WTS_ui.fold(section, {key:'aga3_base', ids:['a_Patm','a_Tb','a_Pb'], sum, open, onOpen})` → `{open(on), isOpen(), sum()}`. The line reads "14.696 psia · 60 °F · 14.696 psia" from the fields as shown, and follows entry and unit change; `sum` may write its own text. State per device in `wtspref_fold_<key>`. A closed fold uses the pane rule, so it is in the report. **Notes** are a fold titled "Method and limits", closed, last in the results; a ⚠ line is never folded.

**Four rules that keep a report as it was**
1. No field with an id stands inside a `*_res` box, and no printed result row inside a card with fields: the report sorts by them.
2. A fold that is only put round something that is printed already has no `.card` and no `.card-title`, or it adds a heading.
3. A new short word goes into `data-short`; the label text stays.
4. What was `rp-skip` stays `rp-skip` where it moves to.

**Proof**: AGA-3 with this kit, all 20 inputs, two folds, 34 of 34 report rows equal: 543 px of content, one screen at 1440x900 and 1280x720 (2.93 and 4.51 today), 1.0 at 820x1180, 2.3 on the phone. Flowline with bar, strip, answers and three tabs: 84 of 84 rows equal from every tab, at seven sizes and in Metric (*measured*).

### 3.8 Compact rows on every page

These replace the present values in the main style sheet, for all 70 pages, in 6.3 (complete list in `shell-ref.js`, part 3): page body padding 10 / 16 / 12 (12 at the sides on `s`); `.card` 12 / 14, margin 10; `.card-title` 12.5 px; `.fg` columns `minmax(180px,1fr)`, gap 8 / 12 (today 210 px: at 1280 every form fell to one column for want of one pixel); label 11 px; fields 30 px (36 px and 16 px letters on touch); `.rbox` 10 / 14;
`.rrow` 3.5 px; `.dtable` cells 4 / 8; `.cols-2 > *`, `.card`, `.rbox{min-width:0}`; `.tabs` slides in its own box at every width; `.btn` 7 / 14.

Effect with header and rows alone, no page touched (*measured*, 70 pages with results on screen): pages that fit one screen 12 → 25 at 1440x900 and 0 → 18 at 1280x720; mean 2.69 → 1.97 and 4.02 → 2.48 screens; no control outside its page, no page error. The list per page is in Appendix B.
Charts of `drawLineChart` that are drawn 560 to 720 px wide and stretched to the box get `max-width:900px` until their page is rebuilt; without it a chart on the full width becomes taller than the screen (flowline: 1,352 x 721).

### 3.9 The unit button

The fault release gives the box: `WTS_units.entryUnits(cat)`, `parseEntry(cat, text)`, `openEntry(el, text)`, the attribute `data-wts-entry` for fields without a unit tag, and the last unit per quantity in `wtspref_entry_unit`. Fields stay `type=number`. This release adds the button.

- Wave 0a makes four functions of `22-units.js` public, because the kit needs them: `entryNow(el)` → `{v, memo}` = the shown text and the exact stored value behind it (new; the reference kit reads `__wts_memo` itself); `entryBack(el, both, before)` = gives the field its value from before the edit back, or `before` when it is given (from `entryNow`), exact, with one `input`, with `both` also a `change` (today `_entryBack`, without the third argument); `entryNote(el, text)` = the small note at the field (`_ueNote`); `typeInto(el, text)` = writes the shown text and forgets the exact stored value, without an event (new). `WTS_ui.refuse(el, text)` = `entryBack(el, true)` and `entryNote(el, text)`. Tests in both unit systems.
- **Trap.** Inside an event of the page body `.value` of a tagged field is the *stored* unit. Kit code reads `WTS_units.displayValue(el)` and writes through `typeInto`.
- **Second trap.** The units layer takes every `input` during an open edit for typing and forgets the exact stored value; only `entryBack` is exempt. So Esc and the way back at a page change go through `entryBack(el, false, before)`: written by hand, 3,000 psig came back as 3,000.003 in Metric (*measured*). The strip gives `before`, because a cell that was left and still waits is no open edit any more.
- `22-units.js` puts `<button type="button" class="wts-u" tabindex="-1">psig</button>` right after the input of every `.fg-item` whose field has a unit tag or `data-wts-entry` and more than one unit to offer. Text = `WTS_units.label(cat)` in its own capitals; for a field with `data-wts-entry="liquidRate|BPD|STB/d"` the word of the page (third part, new; without it the second). Label "Unit psig, press to type another unit". It is made where the field gets its unit: in `tagInput()`; for a field known only by `data-wts-entry` or by the table `ENTRY_FIELDS` by the new `WTS_units.unitButtons(root)`, which runs after each drawing of a page and which `WTS_ui.strip()` and a page that adds rows later call for their own part. Out of the Tab order on purpose (455 more stops otherwise): the keyboard way is to type the unit. A press calls `openEntry(el)`. On touch the button is **the** way, because the number keypad has no letters.
- One unit only: the unit stands as grey text (`span.wts-u0`). Blue is only what can be pressed; with ▾ behind it where there is room. A strip cell of a quantity with a unit always shows it; `ui-check` fails when it is missing.
- No button: fields in tables; a field narrower than 110 px (today only Hydrate at 1280). Typed units work there too.
- **The label.** `_updateLabelText` writes the label as text plus `<span class="wts-lu"> (psig)</span>`; `label.has-u .wts-lu` is not shown when the button is there. `textContent` is the same as today, so reports, CSV, help checks and `_ctlUnit` do not notice. It must write these two nodes and stop writing `textContent`, which would destroy the span. The button is never inside the label.
- Three looks, one element: in the strip at the right of the name; in a one-line field as third column; in today's field inside the right end of the box (28 px high, margin −29 px, the field gets `padding-right` = button + 6 px and loses the small arrows, ↑ ↓ keys still step). The press area is 24 px high, 36 on touch.
- *Measured* in today's fields on all pages, both unit systems, 1440 and 1280: 455 of 593 fields get a button, none lies outside its field, no page changes its height, and eight numbers are cut, all on Hydrate at 1280 in Metric (therefore the 110 px rule).
- Pressure in Metric as kPa, bar or MPa comes in **6.4**: its 16 pages to correct belong to lanes of 6.4 (5.0). In 6.3 bar can be typed and picked in every field, only the display is kPa.

### 3.10 Free height

```js
WTS_ui.room(el | {above, below, min, max}) → px
```
From the lower edge of the module top (`.wts-top`) to the lower edge of the page body, less its padding and `below`. With an element, everything that stands over it is taken off as well: its place inside its own pane, and what stands over that pane without belonging to a tab (small tabs, a heading, padding of a card).
**The number is the same whichever tab is open**, also for an element in a closed pane, so a chart keeps its size when tabs change. `below` is what stands under the element in the same pane: a line of text, padding and margin of its card. *Tried*: five elements at different depths, twelve combinations of open tabs, three window sizes: one number each, and the element of that height ends exactly at the edge of the page.
The number without an element stands in `--wts-room` on `#pgBody`, written by `layout()`, on pages without a bar too, for CSS (`height:calc(var(--wts-room) - 40px)`). `WTS_ui.refit()` sends one `resize` in the next frame, however often it is called.
It replaces `_plotH` (PRiSM), `_room` (Schematic), the aspect rules of the shared chart and the fixed heights of Well Dynamics and Build-up. Canvas size = box size x `devicePixelRatio` (at most 2). Every SVG drawing gets its size in px: the report drops drawings under 80 x 40.

**The shared chart** `WTS_wp_view.chart` (Nodal Analysis, Well Dynamics) makes its height from its width today (x 0.62). Wave 0a adds three options, today's behaviour when they are missing: `h` (px), `legend:'row'` (one row above the plot), `ticks:'round'` (0, 20, 40 and whole numbers).

**Room for a tab in px** (*measured*):

| Top of the module | 1440x900 | 1366x768 | 1366x633 | 1280x720 | 1920x1080 |
|---|---|---|---|---|---|
| nothing | 826 | 694 | 567 | 646 | 1006 |
| bar | 778 | 646 | 519 | 598 | 958 |
| bar, answers | 730 | 598 | 487 | 550 | 910 |
| bar, strip | 720 | 588 | 461 | 540 | 900 |
| bar, strip, answers | 672 | 540 | 429 | 492 | 852 |
| bar, live strip | 711 | 579 | 452 | 531 | 891 |

A hub page has 32 px less, except at 1366x633, where the hub tabs are a ▾. A bar on two lines costs 36 px more. A row of small tabs costs 34 px.
Touch: bar and strip 1180x820 631, 820x1180 991, 390x844 566; bar, strip, answers 580, 889, 362.
Width of the page column less padding: 1,158 px at 1440 (1,408 with the menu hidden), 1,084 at 1366, 998 at 1280 (1,248 hidden).

**What stays in view.** Normally the whole `.wts-top`. On a page column under 600 px, in a window up to 520 px high, or when the block is higher than 30 % of the page body, only the bar stays (`#pgBody.wts-loose`). `--wts-stick` holds the height of what stays; `#pgBody{scroll-padding-top:calc(var(--wts-stick) + 6px)}` keeps a focused field from hiding under it. *Tried* with Tab and Shift+Tab over a whole page at five sizes: the focused control is always on top.

### 3.11 When a value counts, and when a result is old

**A value counts when it is finished**: Enter, Tab, leaving the field, ↑ ↓, or a choice in a list; never per key. The page gets exactly one `change` per finished entry. Esc puts back the value from before the edit, exact to the last digit in both unit systems.
The strip holds every `input` event back in the capture phase: the autosave and the units layer hear it (they listen further up), the page and the field's own listeners do not.

**Three looks, three words.** Waiting must never look like set.

| State | Look | Words | What is saved |
|---|---|---|---|
| under the cursor, not changed | blue focus ring | – | the set value |
| **waiting**: typed, not finished | yellow border, yellow digits | in the place of the unit "Enter sets it" ("Enter ↵" in a narrow cell) | the value that is set, not the typed one |
| **set** | grey border, also with the cursor still in the cell | "✓ set" behind the name (✓ alone in a narrow cell), until the next entry | the new value |
| moved by another cell | as waiting, then as set | "was 1000" until the next entry | as waiting, then as set |

**Two kinds of strips**

- *Simple* (PRiSM, Nodal Analysis, Gas Lift, all of 6.4): each finished entry sets one value and the page calculates. Enter keeps the focus in the cell; on touch it closes the screen keyboard, so the result can be seen.
- *Together* (`together:true`; Simulator, Well Dynamics), because the model runs on while someone types: Tab, leaving, ↑ ↓ and lists only mark the cell as waiting. **Enter in any cell, or the button "Set 3 values"** that hangs under the right end of the strip, sends all waiting cells in one go: one calculation, one line per kind of change in the event list. Esc takes one waiting value back.
  The page gives `onSet(list)`: called once with `[{key, el, from, to, auto}]`; the fields hold the new values already; no `change` reaches the page. `after()` returns the element that gets the focus then: the picture (`#wts_viz`) or ▶, so the keys of the running model work at once. *Tried*: the first task of 4.1 (WHP, gas, oil, bean) leaves exactly one rates line and one bean line; setting the values one by one had given a false alarm that stayed for 91 s.
- `derive(key, S)` is asked after each finished cell and may move other cells: `S.num('wts_Qg')` gives the number in Field units, `S.set('gor', 8571, 'was 1000')` writes it in the unit shown (`data-dp` = decimals of a cell). Moved cells wait too and are sent with `auto:true`; the count on the button names only what was typed.

**What is saved and printed while an entry is open.** `WTS_ui.committed(el)` gives the value and exact stored text from before the open entry, or null. The host asks it first when it saves the page and when it collects a report (`__fieldNow`, `host-ref.js`, *tried*). So a reload in the middle of an entry brings back the old value.
`WTS_ui.settle(leave)` finishes the open entry. W0a puts the call at the head of page change, well change and unit change (these three with `true`: they leave), of Save, Save as, Open and New, of `window.exportPage*` and `copyPageResults`, and of Quick Report. A simple strip then sets its open entry. Waiting cells of a running model never set themselves: every export and Save take the set values; the three that leave take the waiting ones back. `settle(true)` returns the sentence "Not set: WHP 2400, Gas 12" or null, and the caller shows it with `WTS_ui.done()` when the new page, well or unit stands (3.1): a message shown earlier would go with the old page.

**The first change of Wave 0** cures a fault of today that every new link between pages would make worse. In Metric, type a value and press at once a link to another page: the page is saved in the wrong unit (25,000 kPa becomes 525.9 psia, 20 fields changed). `__ctrlValue` and `_ctlValue` read `.value` inside a page event, which is the stored unit there; they must read `WTS_units.displayValue(el)`. `ui-check --keys` types and presses at once on every page that has such a link, in both unit systems, and compares saved with shown.

**A refused entry**: the page calls `WTS_ui.refuse(el, 'Water cut goes from 0 to 99 %')`. The old value comes back and the sentence stands in the small note at the field. Never clamp in silence.

**Who changed it.** Strip and entry box mark their events with `detail:{user:true}`. A page that keeps a mark "taken from …" at a field takes the mark away for such an event or for the browser's own (today `49-calc-wellperf.js` accepts only the browser's own, line 4246). Test: take from Build-up, press ↑, the mark is gone.

**When a result is old.** One rule: a result is old when an input behind it changed and it was not worked out again. Always the same three signs, made by one call:

```js
WTS_ui.stale(on, {why:'h 42 to 84 ft', boxes:[resultBox, …], answers:ansElement, run:runButton})
```
1. The chip "⚠ Inputs changed" in the header, the reason as its tooltip.
2. The answers read "… · old" in grey, and every letter of a result box is grey (no green, yellow or red left), pictures are pale, with a small chip "Inputs changed" in its title (picture `kit-old-result-1440x900`; contrast of the letters 5.9 to 1, *measured*).
3. The run button is orange.

It uses the chip `#pgStaleChip` and the class `wts-stale` of the fault release, so there is one look in the app; W0a gives that class the look of `.wts-old` in `kit-ref.js`. What an export says about an old result stays as each module does it today. The marks the modules have now go (`.wp-stalechip`, `#bu_stale`, "Fit is out of date").
**The chip has one writer**, `chip()` in `v5-shell-host-patch.js` (W0a). It shows the reason `WTS_ui.stale` has given for the open page, else what its own list says (client data, standard conditions or site pressure changed on another page). The text is always "⚠ Inputs changed", the reason is the tooltip. The reason of a module goes only by `stale(false)` or with the page, not by a new Quick Report snapshot as today.
For PRiSM `status('prism')` in the same file asks `PRiSM_getLastFit()` (`stale`, and `staleWhy` once lane B1 has written it), so the dashboard says the same as the page; its present rule "old after any change of a well value" goes. A module whose table column is old, not a box, gives `why` and `run` only and puts `wts-old` on the cells itself.

| Module | Old is | When |
|---|---|---|
| Simulator | nothing | the test runs, the steady results are worked out at once |
| PRiSM | the column of the model, the fit | the period or one of the nine strip values differs from what the fit was made with |
| Nodal Analysis | answers and right side; a study its own result | an input changed and solving is by button; in target modes the target or an input changed |
| Gas Lift, IPR, Gas Deliverability | nothing | they calculate at once |
| Well Dynamics | tiles and Results | a setting of *Set-up* changed after the run |
| Build-up | everything but ① and ② | data, well or settings changed after *Analyse* |

One test per module (8.5).

**Pages that calculate by themselves.** In 6.3 this is so already on all heavy modules, except where a run is started on purpose (Solve when it is slow, ▶ Analyse, ▶, Compare, Run). The Calculate pages of 6.4 follow in 6.4 (5.0). Until then they keep their button and the marks of the fault release.

### 3.12 Take from, Send to, Import

Two buttons in the whole app, always menus, at the right side of the bar before *More ▾*:

- ***Take from ▾*** copies values of another page into this one. ***Send to ▾*** gives values of this page to another one and opens it.
- A row reads: name of the page, and in grey what goes over ("PRiSM · k, h, skin, p̄r · 21:36"). No button in a pane and no row in *More ▾* does the same thing. A page shows a button only when it has at least one row.
- ***Import ▾*** at the left of the bar, after the tabs: *From a file…*, *Paste a table…*, and a source that is no page (a historian tag). Build-up has two records, so its two *Import ▾* stand at the head of the two halves of ① Data.
- An empty page may show the same rows as buttons on its start card, until there is data.

```js
WTS_takeFrom.register({ id:'prism', label:'PRiSM', hint:'k, h, skin, p̄r', to:['wellperf'],
  ready: function () { return {ok:true, when:'21:36'}; },              // or {ok:false, why:'No fit yet'}
  rows:  function (route) { return [{id:'gl_api', label:'Oil gravity', now:'35 °API', next:'32 °API', value:32}, …]; },
  run:   function (route) {} });                                       // instead of rows: a hand-over that has its own dialog today keeps it
WTS_takeFrom.menu(route) → rows for WTS_ui.menu: every source of the page; one without a result is greyed and says why
WTS_ui.take({title:'From Nodal Analysis, Well 1', rows:[…], done:function (n) {}})
```
`WTS_ui.take` is a modal box in the middle of the window (at most 520 px wide, on the phone the full width inside the insets, `rp-skip`, outside `#pgBody`; the focus goes to its main button, Esc = Cancel): field, now, new, a tick each (all ticked), button "Take 9 values", Cancel. It writes Field units through `WTS_units.applyCanonical`, then one calculation, and says "9 values taken from Nodal Analysis. [Undo]" (3.18). Undo puts all of them back. Rows with equal values are not listed. `value:null`: the row is greyed as "not known there" and never written. Nothing is ever taken without a press.
W0a builds register and box. Each page registers its own sources in its own file (tables in 4.0 and 5.0).

### 3.13 Help beside the page

What `?`, F1, the search box and *Why?* open is a panel, not another page.

- **Element**: `<aside id="help_dock" class="help-dock rp-skip" data-rp-nosnap data-no-persist role="complementary" aria-label="Help">`, made once by `49-calc-help-dock.js` as the next sibling of `.main`, so outside `#pgBody`. CSS in the Wave 0 block.
- **Where**: from 760 px window width **always beside the page**, never over it: a panel over the right side would hide the results. Its width is the window less 480 px, at least 320, at most 400. Below 1600 px it asks for the room of the left menu: `WTS_sidebar.hold(true)` while it is open.
  Under 760 px: a sheet from the bottom, 62 % high. Its handle is a button "Full height" with `aria-expanded`. While it is open `#pgBody` has its height as `padding-bottom` and `scroll-padding-bottom`, so the page can be scrolled past it and a focused field stands above it. One `WTS_ui.refit()` after opening and closing.
  *Measured*: simulator beside the panel at 1440: picture 1,006 x 643; at 1280: 846 x 376 with the bar on two lines.
- **Head** (46 px): title of the topic, Search, Full page, ×. **Section buttons** (40 px): Quick start · Fields · Results and marks · Method · Limits · Example · Problems. They scroll inside the panel; a section without text has no button. Foot (36 px): one level up, *Print this card*.
- **What it shows**: `WTS_help.resolve()` → `{route, key, field}`, first hit wins: (1) the topmost open dialog, drawer or panel with `data-help`; (2) the field that had the focus last, if still visible: `closest('[data-help]')`, and the field is lit up; (3) the innermost open tab with `data-help`; (4) `data-help` of the module root; (5) the route. A key without a topic goes one level up, never to an empty panel.
- **It follows**: on `wts:pane-changed`, `h2oil:pagechange` and `focusin` in the page it shows the new topic or lights up the line of the field. A press on a field name in the panel calls `WTS_panes.reveal(field, {ring:true})`.
- **Example**: "Load this example" sets the fields through `input` + `change` and keeps the old values; the button then reads "Put my values back". Pages with their own demo call that.
- **Keys**: ? or F1 opens and moves the focus to the title; F1 again or Esc inside closes and gives it back. The simulator keeps `?` for its list of keys. Over a modal dialog the same panel opens as a second dialog at the right.
- **Full page** opens the present Help page at the same topic (reading, courses, scenarios, printing). That page stays; its second list of all modules becomes a button below 1440 px.
- **API**: `WTS_help.resolve()`, `WTS_help.dock = {open(key, {section, field, focus}), close(), isOpen(), topic()}`. `open`, `openCurrent`, `search`, `syncHeader`, `hasGuide`, `load`, `mount` stay with their signatures. `openCurrent` now opens the panel.
- **Attributes**: `data-help="<key>"` on the module root, on each tab and on each pane, dialog and drawer. The key is short and belongs to the route: `data-help="setup"` on the simulator is topic `wts:setup`. Modules need no script for help.
- The ⓘ marks of PRiSM (`28-help-tooltips.js`) stay and stand inside the label of their field.
- **Texts**: section 6. Until a module has its new topics the panel shows the old part or guide through an alias table in `49-calc-help-dock.js`. `ctxFor` in `49-calc-help.js` (which part belongs to which PRiSM step) and the table `help` of the DFIT mode in `59` serve until B1 and B2 have put `data-help` on their tabs; then they go.

### 3.14 Dashboard

W0b, with CSS and small markup changes; the tiles stay the same elements (`.dash-card`, id, role, star, `data-search`), the sections get one box `div.dash-list` around them.

```
Job line      Well 1 · phases DD1 ✓ BU1 · pages ✓ Dual Choke ⚠ AGA-3 (inputs changed) · last report 21:52                         34 px
Search        [Search calculators          ]   ★ favourites and recently used as chips                                         36 px
Groups        four columns, one box per menu group in the menu's order; a row per page 29 px: symbol, name, star
```
Columns by page column: 4 from 1160 px, 3 from 1000, 2 from 600, 1 below. Badge and description leave the row; the description is the tooltip and stays searchable. The two buttons in the Job card (search, settings) and the tile Help go, both stand in the header. On the phone: favourites, recent, then the groups closed.
*Measured* with the CSS alone (picture `shell-dashboard-*`): 1.0 screen at 1440x900, 1.5 at 1280x720, 1.4 at 820x1180; 4.2 on the phone before the groups are closed. Today 8.3, 11.5 and 18.7.

### 3.15 How the shared parts behave everywhere

| | Rule |
|---|---|
| **Reports** (PDF, workbook, CSV, JSON, Quick Report, snapshot) | read the page as now. Closed panes and folds are in. Header, bar tools, answers, readings, unit buttons, short names, help panel, reminder line are not (`rp-skip` or outside `#pgBody`) |
| **Autosave, project files** | fields by id as before. Open tab, folds, menu, help are device preferences and never in a project file. Presses on tabs, on menu rows with `view:true` and on bar buttons that only steer the view do not count as work on the page (`data-rp-nosnap`) |
| **Quick Report snapshot** | taken from a press or an entry in the page, never by opening a page or changing a tab |
| **Metric** | unit buttons, folds, answers and readings are written again on `wts:unit-system-changed`. Long units: a one-line field has 50 px for the unit, 78 px where the card says so |
| **1,5** | fields and results use `WTS_numFormat`; every number the kit writes as text goes through `WTS_ui.num` |
| **1440x900** | menu shown, `xl` |
| **1280x720, 1366x768** | menu shown, `l`; with the menu hidden `xl` |
| **1024x768** | menu shown, `m`; hidden `l` |
| **820x1180** | starts with the menu hidden, `m` (820 px); menu shown 620 px |
| **390x844** | `s`. Logo bar 57 px + header 52 px. The bar alone stays in view, two lines; strip and answers scroll away; one-line fields full width |
| **Window under 700 px high** (1366x768 with browser bars leaves 1366x633) | header 44 px, hub tabs as ▾, small tabs and tools on one line, answers one line, alarm text in the status line (Simulator) |
| **Window up to 520 px high** | bar on one line, strip = three key cells and "All 10 values ▾" on one line, only the bar stays in view, a picture or plot gets at least 150 px |
| **Large screens** | nothing is stretched for its own sake: input columns keep their width, plots and drawings grow |

**A field that moved keeps its place in the report.** The report prints a field under the heading of the card it stands in, and the fingerprint and the run hashes hang on that. So a page whose fields move brings a small table: old heading, ids in the old order. `collectPageReport` prints a listed field there (`host-ref.js`, *tried* on the simulator: fingerprint and all run hashes equal, "Unchanged since export", also with a tab closed and the menu hidden).

```js
(window.WTS_rpOrder = window.WTS_rpOrder || {}).wts = [{title:'Well Parameters', ids:['wts_Pwh','wts_Twh','wts_Qg', …]}, {title:'Choke', ids:['wts_ckLeg', …]}, …, {title:'Pipe Segments', ids:[]}, …];
```
A heading whose inputs stand in a table has an empty `ids`; it is in the list to keep its place. `ui-check --compare --write-order <route>` writes this table from the old page; the lane puts it into its module file. PRiSM needs none: its report does not read the page.
Live values in a table of inputs (velocity beside a pipe size): the cells carry `rp-skip` and the collector leaves them out of heading and rows (`host-ref.js`; today `rp-skip` on a cell does nothing).

**Browser print** (Ctrl+P). The print block at the very end of the style sheet hides menu, buttons and messages, opens a folded strip, and prints dark letters on white (`shell-ref.js`, part 6). `ui-check` prints each heavy page to PDF and looks for the title and every strip value in its text (*tried* on two pages, wide and phone).

**iPhone app.** The web rules read two variables, `--wts-it` (top inset) and `--wts-ib` (bottom inset); only `ios-styles.css` gives them a value. `ios-ref.css` is section 15 of that file and says which old rules go. *Tried* on the page of the app with insets as numbers (phone 47 / 34, sideways 0 / 21 with 47 at both sides, tablet 24 / 20): no control inside an inset, no field under 16 px, no page wider than the screen.
Behind it W0b makes one empty marked block per module of 6.3 (`/* 6.3 wts:START */ … END`). A lane edits only its own block and names the rules it added or took out in the hand-over.

**Touch.** Everything under `@media (pointer:coarse)`, also on the web: fields and lists 16 px, controls 36 px, menu rows 40 px, units and readings 24 px or more.

**Screen reader and keyboard**
- Lists, switches and panes have the roles of 3.4 and 3.6; the box of the panes is `role="tabpanel"` with the name of the open tab. `50-a11y.js` gives `.card-title` and `.rbox-title` `role="heading"` level 3, and a symbol button its name from its title when its text has no letters ("Pause", "Full screen", "Undo", "Speed, ×10").
- The short name of a cell is read with a space behind it (`content:attr(data-short) "\00a0"`).
- One hidden line speaks: `WTS_ui.say(text)`, `role="status"`, once per finished entry ("Rate 1,139 STB/d"), never while a run plays. Answers, results and readings have no `aria-live`. A reading becomes the description of its field when the field gets the focus.
- A trip or an alarm while another tab is open also writes "ESD CLOSED (cause) [Open Live] [Reset ESD]" into the reminder line, `role="alert"`.
- Focus rings lie inside tabs and rows (3 px in), dark on the orange one. Under a contrast theme of the computer the open tab keeps its mark (`forced-colors`).

### 3.16 Preferences, events, attributes (complete list)

| Key (device only) | Holds |
|---|---|
| `wts_ui_nav_hidden` | left menu '1' hidden, '0' shown; missing = by window size |
| `wtspref_tab_<key>` | open tab of a tab list |
| `wtspref_fold_<key>` | fold open '1' |
| `wtspref_file_state` | checksums per key at the last Save or Open, name and time of the file |
| `wtspref_ui63_hint` | the one-time line about the new header was shown |
| `wtspref_entry_unit` | last unit per quantity (fault release) |
| `wtspref_help_*` | as today |

Existing module preferences go over once: `wtspref_wp_step` → `wtspref_tab_wellperf`; `wtspref_wd_tab` stays for the chart tabs. Events: `wts:pane-changed` new; `h2oil:pagechange`, `wts:unit-system-changed`, `resize` as today.
Calls of `WTS_ui`: `strip` `committed` `settle` `refuse` `stale` (3.5, 3.11) · `answers` `layout` (3.5) · `bar(el)` fits one bar or one row over a view again; `layout()` does it, a module calls it only after it has shown or hidden one of its tools, or changed marks in a list with its own switch (`#prism_steps`, `#wp_steps`) · `text` (3.5) · `menu` `rows` `closeMenus` `more` `seg` (3.4) · `slide` (3.6) · `fold` (3.7) · `room` `refit` (3.10) · `take` (3.12) · `note` `clear` (3.1, 3.2) · `done` (3.18) · `say` `num` (3.15).
Attributes: `data-wts-pane`, `data-wts-sub`, `data-wts-view` (panes of the first and second level), `data-wts-tab` (buttons of the kit), `data-help`, `data-short`, `data-long`, `data-brief`, `data-inc` (step of a field), `data-dp`, `data-more`, `data-end`, `data-w` and `data-h` (on `.main`).

### 3.17 One word for one thing

| Say | Not |
|---|---|
| Field units / Metric | Imperial (tooltip for one release) |
| WHP, WHT, Gas, Oil, Water, GOR, Water cut, Bean, Sep P (short names in every strip) | Operating pressure, BSW, choke size |
| THP, THT in Nodal Analysis and Well Dynamics, in strip, tiles, plots and chart tabs alike ("THP vs rate") | WHP on one tab and THP on the next. The glossary says that both names mean the same gauge |
| Nodal Analysis (in buttons, menus, texts; the title of the page stays) | Well Performance for the page |
| Steady results (tab of the simulator) | Results |
| Start ▾ (simulator), Reset (Well Dynamics) | Reset to steady |
| Upsets | Scenarios (simulator); the help names both for one release |
| Set-up | Scenario, Configuration |
| Profile | Traverse (Nodal Analysis) |
| Inputs changed | stale, out of date, not up to date |
| Take from · Send to · Import | Copy from, Use …, Use in, Open in, Load. Values of another page are taken, a file is imported: *Take the strings*, *Take from Nodal Analysis* |
| More ▾ (one per screen, in the bar; in PRiSM it opens the drawer with its search) | Tools, File |
| Options ▾ (a list inside a pane) | More |
| ⋯ (the narrow header, and the actions of one row) | anywhere else |
| View ▾ (Simulator, Schematic) | Show |
| Columns ▾ · Example · Analysis settings… · Engineer notes | four other words each (*Demo data*, *Try demo data*, *Load the example*). The record of the example is still called "Demo data", because the reports print it |
| Build-up, fall-off | buildup, falloff (in texts; the keys and the reports stay) |
| typical value | default input |
| Data, Well & fluid · Data, Gauges & events (places in PRiSM, step and small tab) | Tab 1, step ① |
| Reset ESD (always both words) · ESD TRIPPED (a safety trip) · ESD CLOSED (manual) | Reset, ESD CLOSED for a trip |
| STB/d for oil in the simulator, as in PRiSM | BPD. The report keeps its label |
| Alarm limits, Demo device, Logging (Modbus and Mini WellOS alike) | Alarms (for the limits), Simulator, Record |
| Method and limits (fold on the page), Method (section of the help) | Notes, Reference, How it works |
| Gas lift: Quick look, Valve design (Nodal Analysis), Gas Lift Quick Design (the page) | three mixed names |

▸ opens something here. → goes to another tab or page.

### 3.18 Messages: one table

| | What it is about | Where it stands | Call |
|---|---|---|---|
| 1 | an entry that is wrong | small note at the field, the old value is back | `WTS_ui.refuse(el, text)` |
| 2 | something was done and can be undone | one place with *Undo* and ×: in the status line of the module when it has one (Simulator, Schematic), else a small layer at the lower left of the working area. It never moves the page and stays until the next message or change of page. There is one at a time, and text and *Undo* can always be read and pressed: a line that has no room for it whole gives it to the layer, and the layer stands above what lies at the lower edge (the help sheet, a sheet marked `data-wts-low`, the status line). A line that writes its own messages takes it over: `line.__say(text or null, {undo})` | `WTS_ui.done(text, {undo})` |
| 3 | something needs a decision or blocks the result: survey missing, backup, storage full, a trip while another tab is open | reminder line under the header | `WTS_ui.note({…})` |
| 4 | what a run did or does | grey text at the left of the main button | the module writes `.is-soft` |

A button that takes work away (*Example* or *Clear* over a record of one's own) asks first, in all modules in the same way: the first press writes the question into the button ("Press again to clear the record (Undo brings it back)"), the second does it, a press anywhere else takes the question back: `if (WTS_ui.ask(button, text)) return;`. A page that is left with something typed and never applied adds it to `detail.left` of `wts:page-leave`; the next page says "Not set: …".

*Save* speaks in its own button. A text that is cut ends with "…" and has a tooltip; on touch a press on it shows it in full in the reminder line. The old places go: `#wd_note`, the banner of Nodal Analysis, the boxes over the simulator's picture (4.1 has the one exception), the status line under the head of PRiSM (its element becomes the grey text of the bar), the storage flash.

### 3.19 Where an audit says something else

| Question | An audit says | Build |
|---|---|---|
| Closed pane | off screen, `visibility:hidden`, `content-visibility`, a switch in the report code | height 0 + `inert` (3.6) |
| Class of a closed pane | `.ui-off`, `.wts-park`, `.wsb-park`, `px-park` | `wts-pane-off` |
| Header, bar, strip, one-line field | 44 to 56, 32 to 46, 36 to 60, 24 to 30 px | 52, 40, 52 (61 with a reading), 27 + 3 px |
| Fields as text | several ask for `type=text` | stays `type=number` with the entry box |
| Unit per quantity for the whole display | simulator, Nodal Analysis, live data | not now; the button converts the entry. bar and MPa display in Metric in 6.4 |
| Strip on Build-up, Schematic, Bottoms Up | none, facts line, strip | none (Build-up has its key results, the Schematic keeps its facts line with its own CSS) |
| Strip on Nodal Analysis | copies | the real inputs |
| Calculate button | keep in the bar | none on a page that calculates by itself |
| Hub tabs and module tabs | one row | two rows |
| Panes on the phone | stack when short | tabs stay tabs |
| Help key attribute | `data-help-sec` | `data-help` |

---------------------------------------------------------------------------------------------------------------------------------------------------
## 4. Release 6.3: the heavy modules
---------------------------------------------------------------------------------------------------------------------------------------------------

For every module: ids of inputs and results stay; the audit named in the heading has the findings in full and the longer list of tests that move. "Room" is the table in 3.10.

### 4.0 Tables for all heavy modules

**Tab that opens.** On the first visit and after *New project* the tab named here; later the one that was open last on this device. A jump from another page opens the tab it names.

| Simulator | Schematic | PRiSM | Nodal Analysis | Gas Lift | Well Dynamics | Build-up |
|---|---|---|---|---|---|---|
| Live | Drawing | ① Load & check | ① Fluid | no tabs | Live | ① Data |

**Strips**

| Module | Cells in this order | On the phone | Kind |
|---|---|---|---|
| Simulator | WHP · WHT · Gas · Oil · Water · GOR · Water cut · Bean · Heater out · Sep P | WHP, Bean, Sep P | together, with readings |
| PRiSM | Period ▾ · pᵢ · q · h · φ · r_w · B · μ · c_t (other cells for rate data and DFIT, 4.3) | Period, pᵢ, q | simple |
| Nodal Analysis | p̄r · THT · GOR · Water cut · Bean · Sep P (own list per kind of well, 4.4) | p̄r, Bean, Sep P | simple |
| Gas Lift | WHP · Oil · Water · GOR · P inj · Total GLR | WHP, Oil, P inj | simple |
| Well Dynamics | Scenario ▾ · Bean · lift value · Sep P · Run for | Bean, Sep P | together |

**Take from ▾, Send to ▾, Import ▾.** Old name → new row. What is not marked *new* is a function of today, only moved.

| Page | Take from ▾ | Send to ▾ | Import ▾ |
|---|---|---|---|
| Schematic | Nodal Analysis: strings, survey (section *Well Performance* of the form) | Nodal Analysis: strings, survey (the same section). Both rows open Well data at that section, where the list of what goes over stands | – (*Paste a tally…* is the main button of Tally) |
| PRiSM | – | in DFIT: Pressure transient ("Open in PTA", F1, F2 or transient chain) | – (① Data is the import) |
| Nodal Analysis | PRiSM ("Import from PRiSM") · Build-up Surveillance ("Import from …") · DFIT test: survey, strings ("Import well geometry from a DFIT test") · Separator & GOR QC: GOR ("Use the Separator QC GOR") | Well Dynamics: play this well ("Play in time") | – (tables keep *Paste a table…* under *Options ▾*) |
| Gas Lift | Nodal Analysis: fluid, rates, depths (*new*) | Nodal Analysis: lift gas rate, valves (*new*) | – |
| Gas Deliverability | Test Data Sheet: stable points (today the sheet pushes them) | Nodal Analysis: C and n, or a and b (*new*) | From a file…, Paste a table… ("Paste / import CSV") |
| Oil Well IPR | – | Nodal Analysis: J or q_max (*new*) | the same |
| Well Dynamics | PRiSM: k, h, φ, c_t, μ, B, r_w ("Import from PRiSM") | PRiSM: the last shut-in as a build-up ("Build-up to PRiSM…"), greyed before a shut-in | – |
| Build-up | PRiSM: well inputs ("Copy from PRiSM well inputs") | PRiSM: the picked build-up ("Open this build-up in PRiSM") | two, at the head of the two halves of ① Data: file, paste, historian tag, PRiSM dataset, example |

**Rows of the module in the header**

| Page | Save ▾ | PDF ▾ |
|---|---|---|
| Simulator | – | Alarm list `.csv` |
| Schematic | This schematic: New schematic · Start… · Open a schematic file… · Save as a schematic file | first row *Sheet as PDF* (`first`, 3.2), then the five common rows, then This drawing: Print the sheet… · Sheet as PNG · Drawing as PNG · Copy the drawing · Tally as workbook · Tally as CSV · Page report as PDF |
| PRiSM | PRiSM file: Open… · Save as… | instead of the five (`only:true`): Report PDF · Report PDF with all plots · Document `.docx` · Workbook `.xlsx` · Results CSV · Plot PNG · Data and results XML · Copy results · the DFIT items of `ext.exportItems` |
| Nodal Analysis | – | Lift-curve tables · PVT table · All wells CSV · CSV bundle |
| Well Dynamics | Open a replay file… · Save the run as a replay file | CSV of the run… |
| Build-up | – | Copy for your AI assistant · Download for your AI assistant |
| 6.4: Historian · Client & Well | – · Session file: open, save | its CSV and workbook, backup · – |

**A page column of 600 to 999 px** (a tablet, or a 1280 laptop with help open). Bars go on two lines by themselves (3.5). Besides:

| Module | Form |
|---|---|
| Simulator | strip in two rows of five; the equipment card lies over the picture |
| Schematic | the string tabs fold into one button *Test string ▾*; library and row panel lie over the drawing, one at a time, closed at the start; the facts line keeps Bottom, Checks, Packers, the rest is under *More ▾* |
| PRiSM | strip in two rows; the rail is today's sheet "kh · S · model" |
| Nodal Analysis | under 790 px a switch **Inputs \| Results** |
| Well Dynamics | the charts stand under the wellbore |
| Build-up | tiles four and three |

Every lane takes pictures of every tab at 820x1180 and 1180x820 with touch. The same form is what a 1280 laptop shows with help open.

### 4.1 Well Test Simulator (`wts`) · lane A · L · audit `wts.md`

> **Record, lane A, repair after the two checks (release 6.4).** *Kit*: `WTS_ui.mark(el)` marks a number at the first press (a drag is told by the way of the pointer, not by the selection of the page) and again after a refused entry; Enter on a small button of a strip that sets together sends what waits, the space bar presses the button; `committed()` says `waits`; "Not set" names typed values only; an action of a reminder line takes `why` (grey, with the reason). *Strip*: pins and *Adj* are out of the Tab order, **Alt ↓** in GOR, Water cut and Bean does the same. *Set-up*: fields mark, give back with Esc and refuse outside the limits the calculation works between (`WTS_SETUP` in the host); it took the nearest limit without a word before. *Pictures*: Overview and *Fit* show the whole spread in every box; only a phone opens on the separator and names what lies outside. −, + and *Fit* stand on the lower right corner of the picture in a low window, *Fit* alone on the phone. The slow-device message stands in the status line only. `ui-check --layout` also measures the names of the curves, the readings and lists with a number in them.

Today 5.5 screens at 1440x900, 7.0 at 1280x720, 12.4 on the phone. No input or result is in sight when the page opens; the picture gets 446 px, 306 at 1280.

**Tabs** (`WTS_panes` key `wts`)

| Tab | id | Holds |
|---|---|---|
| **Live** | `live` | alarm line, picture (`#wts_viz` with stage), equipment card, status line |
| **Set-up** | `setup` | the rig-up card, equipment data, lines and sizes, fluid and limits, sand and shut-in |
| **Steady results** | `results` | what flows at the set values once everything is steady: five answers, `#wts_warn`, `#wts_res` |
| **Trends & log** | `trends` | six charts, the record of the test, events |

The third tab is not called *Results*, because a tester would read them as the results of the test.

**Bar**: `[Live|Set-up|Steady results|Trends & log] [❚❚] [×1|×10|×60|×600] T+00:12:33 [Start ▾] [Rig-up ▾] [Upsets ▾] [View ▾] [3D|2D] … [⤢] [ESD]`. The clock is a button that opens *Speed and time lost*. One line down to 998 px (*measured*; the speeds become a list under about 1,100 px).
- **▶ / ❚❚** orange while the test stands still. **Start ▾**: *At steady flow* (R) · *From empty* · *With a cushion…* (today's Cushion unload with its dialog). **Upsets ▾**: Slug flow, Sand flow-back first, then valves by vessel; faults of equipment that is not in the spread folded into one row "For equipment not in the spread (7)". The count of active ones stands in the button: *Upsets 1 ▾*.
- **View ▾**: views, colour by, labels, legend, quality as the picture offers them (`caps` of the door), *Design vs live* (opens Steady results at that box), the pop-ups *Pressures and temperatures*, *Rates and GOR*, *Water*, *Speed and time lost*, list of keys. View and 3D|2D are grey outside Live.
- **ESD** stands in all tabs because the test runs on; it turns into *Reset ESD*.
- Keys of today (Space, [ ], R, E, V, F, A, ?) work while the focus is in bar, picture or status line, never in a field.

**Strip** (61 px, `together:true`, keys WHP, Bean, Sep P)

| Cell | Field, step | Reading | Its pop-up |
|---|---|---|---|
| WHP · WHT | `wts_Pwh` (50) · `wts_Twh` (5) | wellhead P · T | pressures |
| Gas · Oil · Water | `wts_Qg` (0.5) · `wts_Qo` (50) · `wts_Qw` (50) | meters; while the gas meter lags more than 5 %: "10.6 → 17.7", tooltip "the meter averages 10 min" | rates with GOR1 and GOR2 · rates · water |
| GOR · Water cut | worked out, dashed, no id, `data-no-persist rp-skip`, unit tag for GOR | total GOR · BS&W | rates · water |
| Bean | `wts_bean` or `wts_beanFix`, whichever leg is in service (2) | choke in → out: "2,999→158" | pressures |
| Heater out · Sep P | `wts_Thtr` (5) · `wts_Psep` (5) | T · P, red against PAH and PSHH | pressures |

- The small arrows of today for rising and falling stay behind the readings.
- **Bean.** *Adj ▾* in the unit place opens the cell to both legs, one line each: name, bean, "in service" or *Put in service* (writes `wts_ckLeg`). Both real inputs live there. A new bean for the standby leg does not touch the running test; *Put in service* gives one event line. Test both. The row CK-101 in Set-up shows the standby bean as text with a link to the cell.
- **Enter** sets all waiting values and puts the focus on the picture. Then Space pauses, E asks for the ESD, ↑ ↓ change nothing.
- The cell of an item that is out of the spread is pale, with the reason, and can still be edited. A value out of range is refused with the range.

**Rates and ratios** (`derive`; first version in `frame-wts.js`)
- **A typed rate never moves another rate.** GOR and water cut are worked out again.
- **A typed ratio acts once.** GOR moves the older one of gas and oil; water cut moves water. The moved cell says "was 1000" until the next entry.
- **Hold.** A small pin at the right end inside the two ratio fields (`button.wts-pin`, 20 px, 24 on touch, `aria-pressed`, "Hold GOR") keeps the ratio: from then on gas and oil follow each other, or water follows oil. The cell reads "held". Off at the start, after Open and New; not stored.
- Only gas, oil and water are stored. Oil 0: GOR and water cut are locked and show "—". Water cut over 99 % is refused in words.
- One Enter gives **one** calculation, whatever it moves.

**Live** (*measured* with the kit: no page scroll)

| Page | Picture, menu shown | hidden |
|---|---|---|
| 1440x900 | 1,156 x 643 | 1,406 x 643 |
| 1366x633 | 1,082 x 416 | 1,332 x 416 |
| 1280x720 | 996 x 463 | 1,246 x 463 |
| 1180x820 · 820x1180 touch | 896 x 428 · – | – · 786 x 780 |
| 390x844 · 844x390 | 364 x 382 · – | – · 810 x 196 |

```
Well Test Simulator (?)                         [Well 1 ▾|⋯] [○ Save|▾] [Field units ▾] [PDF|▾] [Quick Report|▾] [⚲][⚙]    52
[Live|Set-up|Steady results|Trends & log] ❚❚ [×1|×10|×60|×600] T+00:12:33 Start▾ Rig-up▾ Upsets▾ View▾ [3D|2D]    ⤢ [ESD]    40
| WHP psig | WHT °F | Gas MMscfd | Oil BPD | Water BPD | GOR | Water cut | Bean Adj▾ | Heater out °F | Sep P psig |       61
● PAH-103 separator 182 psig, above 180   +2   [Ack]    Auto-divert: T-201 A to B            Alarms and events ▸       26
+----------------------------------------------------------------------------------+------------------------+
|                                                                                  | V-101 Separator     × ?|
|   picture, full width while no card is open                              − % + Fit| controls first         |
|                                                                                  | readings, two columns  |  643
|                                                                                  | small trend · Set-up → |
+----------------------------------------------------------------------------------+------------------------+
● RUNNING ×10   Surge 24.5 psig · ▸A 35 % · B 59 %   Gauge ▸A 30.4 · B 0.0 bbl   Totals: oil water gas flared             30
```

- **Alarm line**, fixed place, so the picture never jumps. From the left: the worst alarm with tag, words and value; "+2" for the others; *Ack*; the last message as text; *Alarms and events ▸*, which opens today's list over the right side of the picture (the place of the equipment card, only one of the two at a time) with *Ack* and *Ack all*. After a trip it reads "ESD CLOSED (cause)" with *Reset ESD*. The tab *Trends & log* is for reading afterwards.
- **Messages** of auto-divert, batch, tank switch, cushion go into this line and into the list, nowhere else. A box lies over the picture only as the answer to a press that was refused ("XV-201A is locked by the auto-divert"). The banner and the reset in the card go.
- **Status line** keeps the id `#wtsl_hud` and its `[data-h]` cells for tanks and totals. It begins with the running state and the speed, "×10, runs ×3" in yellow when the computer cannot keep up (`speedLagOf`), then the surge tank pressure, levels, gauge tank, totals. Under 1,100 px of page column only oil and gas of the totals; the rest is in the pop-up. `data-h` of pressures and rates moves with them to the readings. A press opens today's pop-ups.
- In a window under 700 px high the alarm text joins the status line; the alarm line shows only while an alarm is active.
- **Equipment card** docked at the right, 320 px. Order: controls, readings, trend, *Set-up →* (opens the tab at that field by `reveal`), ?. On a page column under 1,000 px it lies over the picture, on the phone it is a sheet from below.
- **Zoom** −, %, +, Fit on the upper right corner of the picture; hidden when the picture has no zoom.
- Full screen puts the class on the new root `#wts_live`, so bar and strip stay.
- The box of the picture keeps its height in px (`WTS_ui.room`); when Live is closed only the pane goes to height 0. `data-rp-nosnap` stays on the picture alone: a typed value must count as work on the page.

**The pictures and their door.** The CAD model behind the 3D button and the live P&ID behind the 2D button are built by their own lane after the contract of the picture lane (scratch, not kept). Its steps 1 and 2 (rig view `WTS_simRig`, door `WTS_simView`, the changes of its chapter 1.11 in `38` and `63`) come **before** lane A, on top of the fault release, and own `38`, `63-wellos.js` and the card of `#wts_viz` until they are merged. Lane A talks only to the door and never asks which picture is on show:
- `resize()` of the handle after every change of the box: menu, help panel, open card, turned tablet, full screen. The picture takes the size of the box, not of the window.
- `setInsets({top:0, bottom:0, left:0, right, card})`: only the open card and the open alarm list take room; bar, strip and lines stand outside the picture now.
- `setPaused(true)` means "not on show": sent when Live is closed. A test that stands still is `state.running === false`.
- `onPick`, `onAction` arrive in the table that `38` has after the door; lane A moves the card and the alarm list, not the table.
- The report asks for the picture with `__h2oilSnapshot()`, also with Live closed: the door's carrier for the new pictures; for the 2D drawing of today `#wts_cv` gets that function in `38` (`host-ref.js`, *tried*; without it the picture is missing after Live was closed and the menu hidden).
- Until the new pictures are ready the present 3D view and 2D drawing stand in the box; the 2D drawing centred, with the four small trends under it, as today.

**Set-up** (left | right)
- Left, side by side with rows of 30 px at the same heights, so they read as one table: the card `#wtsl_rigup` **as it is, with its ten switch rows** (it is printed as one heading), and a card *Equipment data* with the fields of each item: DS-101 (`wts_dsRating`, `wts_dsAcc`), CK-101 (`wts_Cd`, standby bean as text), CK-102 (`wts_bean2`, `wts_ck2Pos`), H-101 (`wts_htrEff`, `wts_bypass`), V-101 (`wts_sepID`, `wts_sepL`, when it is out: `wts_sepByDest`, `wts_sepByP`), T-201 (`wts_Psurge`, `wts_surgeCap`), T-202 (`wts_surge2Cap`), T-301 (`wts_gtCap`), FS-401 with the LP line (`wts_lpNps`, `wts_lpSch`, `wts_lpLen`). Then *Restore full rig-up*, notes.
- Right: the table of the six lines (`wts_nps1…`) with velocity and share of the limit from the last calculation beside each row (cells with `rp-skip`, 3.15); *Fluid and limits* (`wts_SGg`, `wts_API`, `wts_Cfac`, `wts_eps`, `wts_lineLaw`, `wts_ckLaw`); *Sand and shut-in* (`wts_sandPptb`, `wts_sandGas`, `wts_sandD50`, `wts_SITHP`).
- An item that is out: its data dimmed but editable, "out → T-301" behind the name. **As today** the bean and place of CK-102 are not shown while it is out, and the line pressure is locked while the destination is not the line (`wtsPaint`, `tog`): the row then reads "out" and has the switch.
- The order of `wts_sepByDest` before `wts_sepByP` in the page stays, the restore needs it. Rows are `div`s, not a table. *Computed* 492 px at 1440, 504 at 1280.

**Steady results** (*measured* 699 of 711 px at 1440x900 with everything open; 654 with the menu hidden)
- Five answers: Choke · Highest velocity · Smallest hydrate margin · Heater duty · Flare line, from `WTS_lastCalc.flow`.
- One line of text: "Steady flow at the set values. What the test does now is on Live." While the ESD is shut or an upset is on the answers are pale and the line adds "The test is shut in" or "Upset on: slug flow".
- Under it a grid of six columns: Node Conditions | Pipe Segment Analysis; then Choke, Heater | warnings, LP flare line | Flare line, Gas Properties (areas in `frame-wts.js`). Numbers near a limit yellow, over it red.
- When the room is under 680 px two small tabs: **Nodes and pipes** (296 px) and **Choke, heater, flare** (502 px of 531 at 1280x720; 471 of 452 at 1366x633 with the menu shown). On a page column under 1,000 px the tables stand one above the other and the boxes flow in columns.
- **The HTML that `calcWTS` and `wtsRenderResults` write is not touched** (golden). After each calculation `_wtsPlace()` finds the boxes by their titles and gives them a class for the place and `data-wts-sub`; without elements (test harness) it does nothing. `#wts_res{display:contents}` lets `#wts_warn` stand in the same grid.

**Trends & log.** The engine keeps 4 hours of curves and 50 event lines, so after a night of testing the beginning is gone. `38` keeps **the record of the test**, from T+0 to the next Start: every event (at most 5,000 lines) and one point a minute of the chart series for 48 h (about 0.3 MB). The lines come from the engine's own messages (`_sim.on('alarm' … 'trip' … 'event')`), so none is lost when more than 50 come between two looks; the curves from `getHistory()`, whatever is new since the last look, in the drawing loop that runs anyway. No timer; `31-wts-sim.js` is not touched. The record lives with the page and is not saved.
- Left 2 x 3 charts of `drawLineChart` with alarm lines (wellhead and choke P; separator P and its set point; rates; V-101 levels; surge A and B; gauge A and B). Windows 15 min · 1 h · 4 h · *Whole test*.
- Right 340 px the list with *Ack*, *Ack all*. A warning that comes and goes is **one** line with a count: "Surge A level 80 to 86 %, 20 times, 9.8 to 11.9 h". The CSV under *PDF ▾* writes every single one. `rp-skip` as today.
- Test: after 12 h at ×600 the choke change at 4 h and the trip at 8 h are in list and charts.

**Phone** (*measured*: Live 735 of 735 px): tabs; second line ❚❚ ×10 T+ *More ▾* ESD, where *More* holds Start, Rig-up, Upsets, View, picture, full screen; strip WHP, Bean, Sep P and "All 10 values ▾"; alarm line; picture; status line. Steady results 1.3 and 2.2 screens (*measured*). Set-up one card per item.

**Gone because it was double**: HUD numbers that repeat the strip, "Reset ESD" in three places, "Edit inputs ↓", LIVE 3D badge, the *Trends* button in 3D. Every button of today's tool row and its new place: Appendix C.

**Help keys**: `live` `strip` `upsets` `setup` `rigup` `choke` `ck2` `heater` `desander` `separator` `surge` `surge2` `gauge` `lp` `results` `trends`. Cards carry the key of their item.
**Faults fixed on the way** (audit section 2): 4, 5, 6, 7, 8, 9, 11, 12, 13 and 9.8. The fault release has done typing into the running test, typed units, the unreachable buttons and the Trends button.

**Files**: host `renderWTS` (markup, listeners), `prism-build/38-wts-live.js` (`buildDom`, `hudHtml`, `updateHud`, `buildRig`, `menuItems`, `openCard`, `renderCardActions`, `editInputs`, `toggleMax`, `layout2dTrends`, `computeInsets`), Round 7 rebuilt. Not touched: `31`, `calcWTS`, `wtsRenderResults`, `wtsDrawDiag`, the door files.
**Six marks inside `renderWTS` must stay as they are**, because `wts-host-patch.js` and tests find them: `loadInputs('wts',WTS_IDS);` · `Live 3D process simulation` · `id="wts_viz"` · `id="wts_sepID"` · `sR(6,'Surge &rarr; Gauge Tank'` · `window.WTS_live.mount(`.
**Tests that move**: wts-toolbar-rigup (bar and menu order), wts-equipment-views, wts-fu-views, wts-live-lp, wts-live-t202, wts-live-review2 (`#wtsl_hud [data-h]` → `#wts_live [data-h]`), wts-rigup, wts-f48, ios-app-3d-layout, sweep-fixes-v31, v5-patches, v53-patch, v55-patch; help shots `view`, `rigup`, `tb`, `card` and the course shots take `#wts_live` instead of `#wts_viz`; the recipes `simMenu`, `simCard`, `simRigup`. **Must stay equal**: `wts-calc-golden --check`, `wts3d-test`, `wts-sim-perf`, both goldens, all identity tests.

**Acceptance**: Live, Set-up, Steady results, Trends 1.0 screen at 1440x900 and 1280x720 (menu shown and hidden) and Live also at 1366x633; picture at least 640, 415 and 460 px high; the running test goes on in every tab with the same event log as without tab changes.

| Task | Today | Then |
|---|---|---|
| WHP 2,400, gas 12, oil 1,400, bean 36 while running | 4 fields, about 20 wheel notches, 4 changes one after the other, a false alarm for 91 s | 4 cells, one Enter; one rates line, one bean line |
| WHP 2,400, 18 MMscfd, GOR 6,923, water cut 26 %, bean 48 | 5 fields, two sums by hand | 5 cells, one Enter; the test checks oil 2,600 and water 914 BPD |
| Separator 150 → 200 psig while running | up to 12 presses or a jump of 1,355 px | press, 200, Enter |
| Surge tank out | 2 presses | 2 presses |
| ESD and reset | 2 + 1 | 2 + 1 |
| Velocities and hydrate margin | 18 to 21 notches, eight subtractions | 1 press |
| WHP in bar | not possible | type `165 bar` |

### 4.2 Well Schematic Builder (`schematic`) · lane D · L · audit `schematic.md`

Today 4.8 screens (6.1 at 1280, phone 6.4); the drawing starts at y 410 of 900. What is inside the panels is good and stays. The frame changes, and depth moves to the top of the row panel.

**Tabs** (key `schematic`; an empty well shows the start panel on Drawing)

| Tab | id | Main button | Tools of the view |
|---|---|---|---|
| **Well data** | `well` | Add a string ▾ | none |
| **Drawing** | `drawing` | Add equipment | `[Simple\|True]` `[View ▾]` |
| **Tally** | `tally` | Paste a tally… | `[Copy the table]` `[Columns ▾]` |
| **Sheet** | `sheet` | Save the sheet as PDF | `[Whole page\|Full width]` `‹ 1 of 2 ›` |
| **Assemblies** | `assemblies` | New record | none |
| **Report** | `report` | none | none |

**Bar**: tabs, ↶ ↷, tools, … *Take from ▾*, *Send to ▾*, ⤢, *More ▾* (Select several, Probe, What can be typed), main button. While the start form is open its *Draw this well* takes the place of the main button. The module menus File, Well, Row and View leave the bar; their rows stand under *Save ▾* and *PDF ▾* (4.0), in the tab Well data, in the ⋯ of the row panel, in *View ▾*.
**PDF**: `WTS_pageExport.schematic.pdf` saves the sheet, the same file as the button on the tab Sheet, tooltip "Sheet as PDF"; on the tab Report it saves the page report. The first row of *PDF ▾* is "Sheet as PDF", further down "Page report as PDF". Quick Report unchanged.

**Second line** (39 px): string tabs (small tabs) with + (Drawing and Tally only), the typed line, and at its right end the switch ***Keep depths***, on every tab that has the line (Drawing, Tally, Sheet, Well data). When the string tabs need more than half of the line they fold into one button *Test string ▾*.
**Facts line** (32 px, own class `wsb-facts`): `Bottom of Tubing [7600]` · TD · Deepest shoe · Depth reference · `Checks 0` · `Packers 1 no size`. The bottom field counts on Enter or leaving, so *Land here* goes. *Checks* and *Packers* open their list. At 1280 with the menu shown the line of the longest sample is 31 px too long (*measured*): Depth reference goes into the tooltip there.
**Zoom** −, 56 %, +, Whole well on the upper right corner of the drawing (and of the sheet); a press on the number = 100 %.
**Status line** (26 px, `.wts-status`, id `wsb_msg`) under the drawing, fixed, so it never covers the foot of the string: the last message with *Undo*, cut with "…", in full on a press; without a message the depth under the pointer (`#wsb_probe`). `WTS_ui.done` writes there.
***View ▾*** (Drawing) holds labels, second line, depth scale, diameter factor, dark or paper ground, *Add a survey…*. Preview, examples and "What can be typed" open as a layer under the typed line and move nothing.

```
Well Schematic Builder (?) (Why?)                                 [Well 1 ▾|⋯] [○ Save|▾] [Field units ▾] [PDF|▾] …      52
[Well data|DRAWING|Tally|Sheet|Assemblies|Report] ↶ ↷ [Simple|True] View▾     Take from▾ Send to▾ ⤢ More▾ [Add equipment] 40
[Conductor|Surface|Production|Liner|TUBING] [+]   [ packer at 8200 ft ........................ ][Apply][?]  Keep depths ✓ 39
Bottom of Tubing [7600] ft | TD 10,400 | Shoe 10,180 | RKB 85 | Checks 0 | Packers 1 no size                              32
+- Add equipment 240 -+------------ drawing, whole well, 604 x 672 (menu hidden 854 x 672) -- − 56 % + Whole well -+- [Row][Checks] 300 -+
| At depth [     ] ft |                                                                            | Production packer  PP1  ▲▼ ⋯|
| Search [nipple…   ] |                                                                            | Top [7510] Length [6] Bottom 7,516 |
| 12 tiles            |                                                                            | OD [    ] ID [    ]  fit gauge     |
| Recently used       |                                                                            | Name [Production packer]           |
| Everything ▸        |                                                                            | ▸ Make-up  ▸ Label  ▸ Lines ▸ Joints|
+---------------------+----------------------------------------------------------------------------+------------------------------------+
Packer PP1 set at 7,510 ft; tubing below moved 6 ft down   [Undo]                                                          26
```
Drawing 672 px high at 1440 and 492 at 1280 (*computed* from the trial, which showed the whole well at both sizes).

- **Drawing**: whole well on opening and for every new model (`ST.fit = true`), until the user zooms. `_room()` becomes `WTS_ui.room(stage, {below:32})`.
- **Add equipment**: *At depth* on top. Empty: the present rule, said in the present sentence. With a depth a tile or list entry calls `dropAt(item, md)` and clears the field: one press and one number. Search above the tiles. At 1280 the panel starts closed and opens over the drawing.
- **Side panel**: two small tabs *Row* and *Checks n* (n = open checks; the checks first, then the build checklist). *Checks* is open until a row is picked, then *Row*. All inside `rp-skip`, so plain hiding is allowed. Row panel order: head; Top, Length, Bottom on one line; OD, ID; fit; Name; then folds. *Top* is the present *Move to depth* (`data-k="moveto"`), committed on Enter or Tab. The eight buttons go into one ⋯ beside the arrows (the menu of `_ctxOpen`, with all 13 entries of today's Row menu; a right press on the row opens the same). *Delete* also by key.
- **Well data**: the form of today as a tab: sections as small tabs (Depth reference, Casing & open hole, Perforations, Plugs, Formations, Reference depths, Control lines, Survey, Surface equipment, Nodal Analysis; the list slides). Casing table with one heading row, 36 px per string. Other sections: form left 640 px, live drawing right. `api.open('well', {sec, id})` answers by opening the tab at that section, so all callers work.
- **Tally**: no side panel; *Details* at the end of the picked row opens it. Table in its own box to the lower edge, heading fixed, rows 30 px: about 20 rows at 1440, 14 at 1280 (*estimate*).
- **Sheet**: 300 px of settings left (paper, drawing, six ticks, title block fold, revisions fold with *Issue revision*), one whole page right with ‹ ›; both pages stay in the page. 8.6 screens become one.
- **Assemblies**: the record editor stays; the QR picture 74 → 44 px on the line with number and state; *Pick an item…* beside the typed line. **Report**: `#wsb_res` as today, scrolls. On all other tabs it is closed by the pane rule: 3.5 screens less under every view (*measured*: 244,731 characters of the report model equal).
- **Start form** in two steps of one screen: 1 Casing (eight layouts as cards of 120 px, shoe depths), 2 String (size, weight, bottom, completion as a list), preview right, foot always in sight. 1,442 → about 560 px (*estimate*).

**Phone**: tabs in one line, tools on the second, string button with the typed line under them, drawing from about y 290 (558 today, *estimate*), library and row panel as sheets from below.
**Gone**: the menus File, Well, Row and View from the bar, *Land here*, the row of six tiles, the hint lines above the drawing, the page report under every view, the tab *To do* (its list stands under *Checks*). Appendix C has the list.
**Units**: the unit button beside *Bottom of Tubing* opens the entry box; depth fields take `2010 m` and `6700 ft` already. Depth in metres with sizes in inches is **not** in this release (section 9).
**Help keys**: `quick` `well` `drawing` `add` `typing` `keep` `views` `row` `checks` `tally` `sheet` `assemblies` `inside` `injection` `report`. Old part names stay as aliases.
**Faults fixed on the way** (audit section 6): 3 whole well too high, 4 message keeps the old unit, 5 "Saved as" twice, 2 (the tooltip of *Keep depths* says what happens at the end of a string).

**Files**: `49-calc-schem.js` (`_shell`, `_mount`, `_syncToolbar`, `_paintKpis`, `_paintFit`, `_room`, `_showMsg`, `_preview`, `_views`, CSS), `49-calc-schem-ui-lib.js`, `-ui-row.js`, `-ui-tally.js`, `-ui-well.js`, `-ui-sheet.js`, `-ui-shop.js`. Model, checks, drawing, command and sheet engines are not touched. The casing programme dialog of 6.2 stays as it is.
**Tests that move**: schem-page (toolbar, six tiles, view list, menu titles), schem-review RW18 and the packer fold, schem-p1-canvas (`land` act), schem-p1-side, schem-inner-page, schem-p2-row, schem-int-w2 IX11, schem-p3-well, schem-p4-page, schem-pdftext, schem-compare, schem-release* (view names); help shots `view, phone, true, tally, sheet, rec`. **Must stay**: ids `wsb_root, wsb_tb, wsb_cmd, wsb_msg, wsb_side, wsb_rail, wsb_res, wsb_kpis, wsb_fit, wsb_draw`, every `data-act` and `data-k`, `WTS_schem_page`, `WTS_schem_ext` (add `view:well`, `view:report`).
**Acceptance**: Drawing, Tally, Sheet, Well data (casing with up to seven strings), Assemblies 1.0 screen at 1440x900 and 1280x720; drawing at least 670 and 490 px high; report model equal from every tab.

| Task | Today | Then |
|---|---|---|
| Build a well from the casing | 4 presses, 3 fields, 2 screens of scrolling | 5 presses, 3 fields, none |
| Packer at a depth from the library | press, scroll the panel, type, Enter | type the depth, press |
| Move the packer | 1 + type in a hidden field | press the row, type in the first line |
| Correct a length in the tally | 2 + type | same, nothing cut off |
| Issue revision A and save the PDF | 6 presses, sheet out of sight | 5 presses with the sheet in sight |

### 4.3 PRiSM: pressure transient, DFIT, decline (`prism`) · lanes B1 and B2 · L each · audit `prism.md`

Today ① 5.5 screens, ③ 3.6, ④ up to 8.5, ⑤ 5.0, DFIT ① 11.3 at 1440x900. The well inputs lie 2.3 screens below the file, the plot starts in the middle of the screen, *▶ Analyse* ends on a picture list. Engines, five steps, one-press Analyse, results rail and file reader are good and stay.
**B1** builds the frame, the strip, the rail and all views of pressure tests. **B2** starts when B1 is merged and does the views of DFIT and of rate data. `frame-prism.js` is the frame on the real page with its real nodes; start from it (pictures `kit-prism-*`; ① and ④ in the old trial look: `m-prism-step1-*`, `m-prism-step4-*`).

**Bar**: `[① Data|② Flow periods|③ Diagnose|④ Model & fit|⑤ Report] [Auto: build-up ▾] ↶ ↷ … [Send to ▾ in DFIT] [More ▾] [▶ Analyse]`. One line down to 998 px (*measured*).
- The steps are the tab list: `#prism_steps` keeps its id and its button ids and registers with `WTS_panes.register` (it opens through `PRiSM_gotoStep`). Marks ✓ ⚠ in front of the names instead of the round number boxes, which cost 110 px. The test type stays a native list, at most 170 px wide. In DFIT the buttons show Data · ISIP · Pre-closure · After-closure · Report, the full names of today stand in the tooltip (`ext.steps[n].short`); with the full names the bar needs two lines at 1366.
- *More ▾* opens the drawer with its search (`#prism_tools_btn` keeps its id and gets the class `wts-more`). It is no menu, so what the bar has no room for (*Send to* and, on a phone, *Undo* and *Redo*) stands on top of the drawer: `WTS_ui.more(button)` gives these rows. *▶ Analyse* is a run button: orange only while there is no fit or the inputs changed, else outline. The second *▶ Analyse* in the rail goes.
- The line of file and period names under the header goes: strip and rail say it. The module's Export button goes: rows in 4.0. The PDF button itself makes the report PDF (`WTS_pageExport.prism.pdf` of the fault release). What these exports have to say ("No data loaded…", `_hdrStatus` in `36`) goes through `WTS_ui.done`: the grey text of the bar may be too narrow for it.

**Markup** (`markup()` in `01-foundation.js`; the ids of today stay, *new* ones are marked):

```html
<div class="prism-shell" id="prism_shell" data-mode="transient" data-help="prism">
  <div class="wts-top">
    <div class="wts-bar" id="prism_header">
      <nav class="wts-tabs" id="prism_steps" role="tablist" aria-label="Analysis steps"> five .wts-tab#prism_step_btn_n, role=tab, data-help, mark #prism_step_tick_n in front </nav>
      <select class="wts-b" id="prism_testtype">…</select> #prism_undo #prism_redo <span class="wts-sp"></span> <span class="is-soft" id="prism_status"></span>
      [Send to ▾]  <button class="wts-b wts-more" id="prism_tools_btn">More ▾</button>  <button class="wts-b" id="prism_analyse_btn">▶ Analyse</button>
    </div>
    <div class="card wts-strip rp-skip" id="prism_strip" data-no-persist data-help="strip"></div>                                                       new
  </div>
  <div id="prism_units_note"></div>                                 Metric only, one line: "Type any unit. Results stay in field units (psia, STB/d, md, ft)."
  <div class="prism-body wts-body" id="prism_body">                 grid: work area | rail 288 px
    <div class="prism-workspace" id="prism_workspace">
      <div class="wts-row2" id="prism_row2"> small tabs (put here by the kit) <span id="prism_viewtools" style="display:contents"> tools of the open view </span></div>   new
      <div id="prism_main" data-side="right"> #prism_step2 · #prism_stepview · #prism_tab_1 · #prism_tab_1_panels … as today </div>                      new
    </div>
    <div id="prism_railwrap"><aside id="prism_rail"></aside></div>
  </div>
</div>
```
`#prism_tabs` stays in the page, never shown (tests read its four labels). `#prism_crumb`, `#prism_export_btn`, `#prism_menu`, `#prism_step_compact` go. `#prism_status` is the grey text of the bar.
`isNarrow()` asks `data-w` of `.main` (`m` and `s` = the rail is today's sheet) instead of the window; without it (test harness) as today. *Tried*: with the menu shown on a tablet the window is 1,180 px wide but the page only 930, and the rail as a column leaves 266 px for a plot beside a panel.

**Strip** (52 px, nine cells): **Period ▾ · pᵢ · q · h · φ · r_w · B · μ · c_t**. `PRiSM_renderStrip()` in `37-prism-workflow.js`, ids `prism_strip_<key>`. It is a second view of the store (why: 3.5): reads `PRiSM_getWell()`, is painted again on `prism:well-changed`, `prism:period-changed` and `prism:dataset-loaded`, except the field that has the focus. The kit gives one `change` per finished entry; the listener of the strip writes `PRiSM_setWell({key: value}, {source:'user'})`.

| Cell | Quantity, unit of the store (for `data-wts-entry`, 3.9) | Step | Special |
|---|---|---|---|
| Period | list "Whole record", "#2 build-up"; tooltip rate and times | – | calls the new `PRiSM_setPeriod(i)` in `04`: what the list `#prism_plot_period` does today; ② uses it too |
| pᵢ | `pressureA`, psia | 5 | empty when nobody knows it; never a default |
| q | `liquidRate`, BPD, shown as STB/d; gas `gasRateSmall`, MSCFD, shown as Mscf/d | 10 | blue "data" = from the file. Typing also sends `qFromData:false`; then a small button "↺ data" behind the name brings the rate of the file back (`true`) |
| h · r_w | `length`, ft | 1 · 0.01 | |
| φ · B · μ · c_t | one unit only, grey text | 0.01 · 0.01 · 0.1 · 1e-6 | B in RB/Mscf for gas |

- ⚠ and "typical" at the name = still a default. While the cell has the focus the note at the field says "Typical value. Enter keeps it", and Enter without a change calls `PRiSM_acceptWellDefaults(['rw'])`.
- *Tried* on the fault release: `12.8 m` typed as h stands as 41.99 ft in the store, `300 bar` as 4,351 psia. The fields of the card *Well & test* get the same attribute and stand in one-line rows (`.fg.wts-line`).
- In rate data: Period · fluid (`fluidType`) · from and to of the fit (`prism_reg_tmin`, `prism_reg_tmax`) · economic rate (`prism_dca_qab`). A workspace mode brings its own cells as `ext.strip`, a list `[{key, short, label, entry, inc, get(), set(v)}, …]`; DFIT: Datum TVD · pumped volume · pump rate · ISIP · closure · h_f · E′ · ν, written through the functions of the DFIT cards (B2). A mode without cells has no strip.

**A fit says what it was made with.** Today a changed h leaves the old fit on the screen and in the PDF as if it were current: h typed from 42 to 84 ft, the line reads k 42.5, the model stays at 92.5 md with "confidence high"; a new Analyse gives 46.2.
- `PRiSM_setLastFit` (33:1332) writes one more field, **`made`**: the resolved well values (`h φ r_w q B μ c_t`, fluid, test type; pᵢ only when the fit did not work it out itself) and the period (index and name). It is written only when the caller brings none. Restore (33:1523), undo and the saved fits (51:354) pass the stored one on. Old saves have none: then nothing is marked and the head reads "Model".
- `PRiSM_getLastFit().stale` is true as today for other data or another model, and now also when a value in `made` differs from the present one (more than 1e-9 of it) or the period does. New: `staleWhy`, "h 42 to 84 ft, φ 0.19 to 0.12" or "made on #2 build-up, shown is #1 drawdown".
- **Screen**: the head of the model column names the period it was made with: "Model, #2 build-up". When it is old: head "Model, made with h 42 ft", no 10 % mark, the column grey (`wts-old` on its cells), chip and orange *▶ Analyse* through `WTS_ui.stale(on, {why, run})` (3.11). The two sentences about an old fit in the check list of `37` go (37:947, and the one of the fault release about a fit "made on the build-up, not on the period shown"): `staleWhy` says both.
- **Report, PDF, .docx, workbook, Quick Report line** print above the results: "Inputs changed after this fit: h 42 to 84 ft. Press Analyse." In `36` the places that print the stale note today (1634, 1910, 2255) take `staleWhy`; `PRiSM_reportKeyLine` gets the same words. This is a named exception to R2.
- Test in `prism-views`: h 42 → 84 marks column, header, PDF text and key line; ↑ ↓ back to 42 clears them; reload keeps them; an old save without `made` marks nothing (draft: `docs/ui63/draft-field-x8.js`).

**Typical values.** While B, μ, c_t, h, φ or r_w is a default nobody confirmed, one sentence stands open under the rail table: "⚠ Results use typical values for B, μ, c_t" with a press that puts the focus into the first of them. Results that need such a value and are not shown for that reason (Δp skin, FE, J: `PRiSM_skinNeeds` of the fault release) read "—". The banner "Default values in use" above the plot and the fit (58 px) and the yellow box in *Pick on plot* go: strip and rail say it.

**Rail** (288 px, right, stays in view, own scroll): one table instead of two lists, 381 px high with one check (*measured*), fits 720.

```
             Line (Horner)   Model, #2 build-up     rows 22 px: Pressure, k, kh, S, C, Δp skin, FE, J, r_inv, then x_f, L_h, distances of the model in use
Pressure     p* 4,350        pᵢ 4,350               the name of the pressure stands in the cell; no 10 % mark on this row
k md         85.0            92.5 ±1.2              yellow when the two differ by more than 10 %
Skin S       +6.00           +6.90 ±0.19            grey italic head when the line is only indicative
Homogeneous ✓ converged  R² 0.9978   ⚠ 1 check ▾   [Use as start values] [Pin to report]
⚠ Results use typical values for B, μ, c_t
```
*Accept*, *Re-run* and *Edit inputs* of a check stay in the opened list. The data block leaves the rail.
**While Analyse runs** the button reads *Cancel* and the grey text of the bar names the step ("Fitting 2 of 3"). The list of steps (`#prism_analyse_progress`) opens at the lower left of the work area, not over the rail, and goes 4 s after the end as today; on the phone it is one line above the sheet.

#### Views of a step (B1)

Small tabs under the strip. One table `PRiSM_VIEWS` in `01-foundation.js`, one row per view:

```js
{ step:3, id:'line', label:'Straight line', help:'line', tab:2, body:true, panels:['semilog'], side:'right', modes:['transient','combined'], tools:['semilog'] },
{ step:3, id:'gas', label:'Gas / deliverability', help:'gas', tab:2, panels:['prism_deliverability','prism_gas_basis','prism_rate_skin'],
  modes:['transient','combined'], why:'Needs gas data or a flow period with a rate', tools:['gas','rateskin','deliv'] },
```

| Field | Means |
|---|---|
| `tab` | the tab host of today (1 to 7) the view lives in |
| `body`, `parts` | `body:true`: the whole body of that host belongs to the view. `parts`: ids of single cards of the body, when several views share it (tab 1) |
| `panels` | ids of registered panels. One panel may stand in two views |
| `side` | panels **beside** the body: `right` 300 px (250 on form `l`), `left` 200 px, `half`. Without it, and always when the work area is under 560 px wide, under the body. The side column has the height of the body and scrolls in itself |
| `modes` | kinds of data where the view always stands in the list: `transient`, `decline`, `combined` (missing = all). In another kind it comes into the list as soon as one of its panels' own `when()` is true |
| `why` | the reason when the view is in the list but nothing in it can be used: no body, and no panel is mounted now |
| `tools` | entries of the drawer that open this view |

**Who does what**
- `PRiSM_mountTabPanels(n)` writes `data-wts-view` on each card: the ids of all views that name the panel. A panel nobody names goes into the last view of its step. `PRiSM_renderTab(n)` writes it on `#prism_tab_n` and on the `parts`, then calls `refresh()` of the list. Cards of tab 1 without an id get one: `prism_mrate_card`, `prism_stats_card`, `prism_preview_card`.
- Panels are **drawn** when they are drawn today: at the mount; one with `collapsed:true` when its view opens for the first time. The head of a card stays in the page; it is not shown when the card is alone in its view, else it is the line of a fold. In a view without a body one card is open at a time.
- `PRiSM_showView(step, id)` = `gotoStep(step)`, then open the view. `PRiSM_currentView()` = `{step, id}`. `PRiSM_gotoStep(n, {tab})`, `setTab(n)`, `PRiSM_openTools(id)`, `focusCrop()` and every link to a panel open the view that holds it.
- The list of a step: `WTS_panes(#prism_main, {key:'prism_' + step, sub:true, attr:'data-wts-view', host:#prism_row2, start, onOpen})`. `onOpen(id)` calls `setTab(view.tab)` when the view lives in another host (so `prism:tab-open`, C7 and the tests of today go on working), writes `data-side`, shows the tools of the view, fits their row again (`WTS_ui.bar(prism_row2)`) and then draws. On another step, another mode and a new file the old list is destroyed (`P.destroy()`) and a new one made. `prism:step-changed` also fires when only the tab changes and the step stays: compare `prev` and `step`, or the list destroys itself while it opens a view. A step with fewer than two views has no small tabs. The open view is remembered per step on the device.
- PRiSM is in the skip list of the page report, so `display:none` is allowed here: `showStep` keeps showing and hiding the tab hosts as today.
- `PRiSM_renderPlotsTab` prints its tools into `#prism_viewtools` instead of its card. They show in the views that hold the body of tab 2.
- **Before B2**: a mode without `ext.views` shows each step as today, all cards under each other, no small tabs. The rows for rate data are in the table from B1 on, B2 tidies their content. So every kind of data works after every merge.
- Test: every panel that mounts in a kind of data today stands in at least one view of that kind; every id of the old page exists once.

Room under bar, strip and small tabs: 686 px at 1440x900, 506 at 1280x720, 427 at 1366x633. The column "Now" is the height of today's content in the new frame (*measured*, 1440 / 1280); "Cut" says how it becomes one screen. With the folds closed every view is 1.0.

| Step | View (id) | Holds: body, panels | Now | Cut |
|---|---|---|---|---|
| ① Data | **Load & check** (`load`) | parts: file with *Example ▾* and *Clear*, `prism_sheet_card`, columns, units, summary, preview; panel `crop`, `half`: here only its chart with the trim handles and *Trim to selection*; `prism_ds_notrestored` | 1,373 / 1,466 | one row of 34 px per column with its unit in the row, *Detect again*; *Paste…* and preview are folds; counts, gaps, "no rate in the file → Enter rates", *Analyse as rate-only* under the columns. About 600 / 470 px (*computed*) |
| | **Well & fluid** (`well`) | `prism_well_test` (with the PVT tool of `16`), `prism_ct_builder` | 498 / 566 | 14 one-line fields in two columns; PVT a fold; the closed line of the c_t builder shows c_t |
| | **Rates** (`rates`) | part `prism_mrate_card` | 260 | paste two columns, Enter adds a row; step chart of rate against time at the right |
| | **Clean & trim** (`clean`) | part `prism_clean_card`; panels `crop`, `prism_tide`, `half` | 750 / 793 | the chart of `crop` belongs to `load clean`, its number fields to `clean`; tide a fold |
| | **Gauges & events** (`gauges`) | `prism_gauge_register`, `prism_events_log` | 539 / 680 | tables with *Add*, forms closed; one card open at a time; link "Gauge resolution → ③ Plot" |
| | **Stored data** (`stored`) | `prism_datasets` | 390 | – |
| ② Flow periods | one view | as today; "Show on plots" instead of Overlay, *Edit rates* beside *Crop data…*, tp and shut-in in one row | – | – |
| ③ Diagnose | **Plot** (`plot`) | body of tab 2, `prism_gauge_resolution` | fills | gauge resolution is a fold under the plot, closed |
| | **Straight line** (`line`) | body of tab 2, `semilog`, `right` | 1,377 / 1,535 beside the plot | method, from, to in one row each, the ten results as rows of 22 px, checks as one line, the rest under *Options ▾*. Opens on the plot of the method in use (Horner, MDH …) with the window as two marks to drag; *Plot* goes back to the plot that was open there |
| | **Pick on plot** (`pick`) | body of tab 2, `linetools`, `left` | 1,072 beside the plot | the list scrolls in its column; only the tools that suit the plot |
| | **Gas / deliverability** (`gas`) | `prism_deliverability`, `prism_gas_basis`, `prism_rate_skin` | one card at a time | greyed without gas data and without a flow period with a rate |
| | **Deconvolution** (`deconv`) | `prism_deconvolution` | 200 | – |
| | **Compare** (`compare`) | body of tab 2, `plottools`, `prism_fit_compare`, `regimes`, `right` | fits | `regimes` keeps the list of what was found; its second L field goes |
| | rate data: **Rate-transient** (`rta`), **Type curves** (`tc`), **Material balance** (`mb`, only `decline`) · B2 | `rta`, `rtaTC`, `prism_mb` | – | – |
| ④ Model & fit | **Fit** (`fit`), where *▶ Analyse* ends (37:1919) | body of tab 6 | 1,248 / 1,384 | parameters left, plot, residual strip 110 px (88 at 1280), other models as one line each with *Rank models* |
| | **Match by hand** (`hand`) | body of tab 5 | fills | arrows as a pad over the corner of the plot |
| | **Models** (`models`) | body of tab 3, `prism_model_browser` | 5,760 / 6,820 | compact list, 4 to 5 per row, 96 px each: picture, name, one line; the browser is its search. 1.6 screens, one after a group is picked |
| | **Skin check** (`skin`) | `prism_skincheck` | 2,047 / 2,201 | on top in two columns the verdict, line against model and S_err; sensitivity, rules, reach are folds |
| | **Saved fits** (`saved`) | `prism_fit_workspace` | 345 | – |
| | **Interpretation** (`interp`) | `prism_interp_panel`, `prism_plt_inverse` | 481 / 519 | one card open at a time |
| | rate data: **Forecast & EUR** (`forecast`) · B2 | `dcaResults` | – | – |
| ⑤ Report | one view | as today, scrolls; on top "What goes in ▾" | – | the row of five buttons goes (4.0) |

Order of the small tabs: ③ pressure: plot, line, pick, gas, deconv, compare; rate only: plot, rta, tc, mb, pick, deconv, compare; both: plot, line, pick, gas, rta, tc, deconv, compare. ④ pressure: fit, hand, models, skin, saved, interp; rate only: fit, forecast, models, hand, saved, interp; both: fit, hand, models, skin, forecast, saved, interp.
Tab 4 (dimensionless parameters and presets) has no small tab; `setTab(4)` and its host stay and open from Fit → *Options ▾*.
**Names of the drawer that open a view** (`tools`): `pvt` → well · `cleanup crop tide` → clean · `gauges datasets dsets project` → stored · `annotations gaugecheck` → plot · `semilog` → line · `keys` → pick · `gas rateskin deliv` → gas · `deconv` → deconv · `overlays diff clipboard plottools` → compare · `rta` → rta · `automatch` → fit · `browser` → models · `skincheck` → skin · `workspace` → saved · `interp pltinv` → interp · `decline` → forecast.

**③ Plot** (*measured* in the frame, one note line under the plot: 834 x 604 px at 1440x900, 1,084 with the menu hidden; 674 x 424 at 1280x720, 924 hidden; 760 x 379 at 1366x633. Beside *Straight line* 526 x 604 and 416 x 410, beside *Pick on plot* 626 and 466 px wide)

```
[✓① Data|✓② Flow periods|✓③ DIAGNOSE|✓④ Model & fit|⑤ Report] [Auto: build-up ▾] ↶ ↷                     [More ▾] [▶ Analyse]    40
| Period #2 build-up▾ | pᵢ 4350 psia | q data 1450 STB/d | h 42 ft | φ 0.19 | r_w ⚠ typical 0.354 | B 1.28 | μ 0.9 cp | c_t 1.4e-5 |   52
[Plot][Straight line][Pick on plot][Gas / deliverability][Deconvolution][Compare]                                  | rail 288   28
[Log-log|Semilog|Horner|History|√t]  L [0.15][Auto]  Model ✓  Regimes  [Reset view]  Options ▾                     | Line Model 32
+----------------------------------------------------------------------------------------------+                  | Pressure …
|  plot, fills the rest (WTS_ui.room)                                                          |                  | k …
+----------------------------------------------------------------------------------------------+                  | ⚠ 1 check
```
- `_plotH('main')` becomes `WTS_ui.room(canvas, {min:260, max:900, below})`, in tabs 2, 4 and 5; `below` = the note line under the plot (when there is one), padding and margin of the card, and 56 px where the rail is a sheet. `_plotH('small')` stays for thumbnails.
- The tools stay on one line down to 700 px (*measured*); the group of plots has `short:true`, *Reset view* `data-more`. In a low window they share one line with the small tabs. `#prism_plot_picker` stays in the page as the list behind the group; the plots that are not in the group stand under *Options ▾* with *Time function* and *Align the overlay*.
- The right margin of the axes goes from about 100 to 24 px when there is no second axis (`02`). *Regimes* calls `PRiSM_enableAutoAnnotations`.
- An ⓘ stands inside its label, never as a cell of its own: today it takes a line of its own in a narrow panel (*seen* in the frame). Lane H does that in `28-help-tooltips.js`.

**④ Fit**: columns 372 / plot / rail 288, at 1280 318 / plot / 288. Parameter table with value, fix, ±, rows 27 px; `[Fit]`, *Options ▾* (Ranges by resampling, Estimate pᵢ, window, objective, dimensionless, presets); under it "Other models: Vertical interference ΔAIC 4.0 [Try] …". The table *Results* is not repeated: ± stands in the parameter table, kh, r_inv and C_D in the rail.

#### DFIT (B2, `59-prism-dfit-ui.js`)

Views through `ext.views`: `{1:[row, …], 2:[…], …}`, rows as in `PRiSM_VIEWS` without `step` and `modes`; ids begin with `dfit-`. For the steps that draw into `#prism_stepview` (② and ④) the code of `59` writes `data-wts-view` into its own markup.

| Step | Views (id) |
|---|---|
| ① | **Tests & data** (`dfit-data`): panel `dfit-tests`, file cards of tab 1, panel `dfit-channels` · **Well & rock** (`dfit-well`): panel `dfit-well`, four blocks in two columns · **Trim** (`dfit-trim`): panel `crop` · **Triage** (`dfit-triage`): panel `dfit-triage`, verdict and re-pump on top, only ⚠ and ✗ open, "18 passed ▸" |
| ② | **ISIP** (`dfit-isip`) · **Water hammer** (`dfit-hammer`) · **Step tests** (`dfit-steps`) · **Reopening & net pressure** (`dfit-net`); without data greyed with the reason |
| ③ | **Closure** (`dfit-closure`): G-function plot left, panel `dfit-board` right, marker to drag · **Leak-off type** (`dfit-type`): `dfit-classify` · **Efficiency & size** (`dfit-size`): `dfit-frac` · **What if** (`dfit-whatif`): `dfit-whatif` · **Pick on plot** (`dfit-pick`): `linetools` |
| ④ | the four of today: **After-closure** (`dfit-aca`; one chart with five buttons instead of five charts) · **Leak-off model** (`dfit-leakoff`) · **Uncertainty** (`dfit-unc`) · **What this test can tell** (`dfit-tell`). The strip `#prism_dfit_s4_tabs` goes |
| ⑤ | report, options on top (`dfit-report-opts`) |

*Send to ▾* stands in the bar when `ext.sendTo()` gives rows (4.0). *▶ Analyse* is the one in the bar (`#prism_dfit_analyse` stays off the screen); after a run it goes to ③ Closure. "(medium, provisional)" in the rail becomes a small grey tag; its text stays as it is in the report.

③ of the DFIT at 1440x900 (*computed*: plot about 520 px wide)

```
| Datum TVD | Pumped volume | Pump rate | ISIP | Closure | h_f | E′ | ν |                                                      52
[Closure][Leak-off type][Efficiency & size][What if][Pick on plot]                                                | rail 288   28
[G-function|√t|Log-log]   Picks ✓  [Reset view]  Options ▾     | Closure, by method                               | ISIP …     32
+--------------------------------------------------------------+ one line per method: pressure, G, counts ✓       | Closure …
|  plot; the closure marker can be dragged                     | the answer: one value or a range, with its label | p_i, k …
+--------------------------------------------------------------+ [Set closure by hand…] with the reason           | ⚠ checks ▾
```

#### The rest (B1 unless marked)

**The drawer behind *More ▾***: every panel that is a view leaves its list. Nine entries stay, under the ids of today: Test programme (`design`), Material balance (`matbal`, for pressure tests), Rate from pressure (`inverse`), Layer contributions (`plt`), Own type curves (`usercurves`), Leak-off sandbox (`dfit-sandbox`); in DFIT also Pre-job design (`dfit-designer`), Replay (`dfit-replay`), Method notes (`dfit-notes`).
Its search still finds every entry of today and jumps there ("Tide correction: ① Data ▸ Clean & trim"): `listTools()` stays as it is and gives each entry that is a view its `{step, view}`. `wp13` asks that every `render*Panel` can be reached from Tools: by search it can.

**Phone**: steps on the first line, test type, undo, *More ▾*, *▶ Analyse* on the second; strip with Period, pᵢ, q and "All 9 values ▾"; views in one line that slides; panels under the plot; results as the present sheet "kh · S · model".

**Help keys**: steps and views `load` `well` `rates` `clean` `gauges` `stored` `periods` `plot` `line` `pick` `gas` `deconv` `compare` `fit` `hand` `models` `skin` `saved` `interp` `report`; decline `rta` `tc` `mb` `forecast`; DFIT `dfit-data` `dfit-well` `dfit-triage` `dfit-isip` `dfit-steps` `dfit-closure` `dfit-type` `dfit-size` `dfit-aca` `dfit-leakoff` `dfit-unc` `dfit-report`; `strip`; the tools that stay, under their ids. Views without a key of their own: 6.2.
**Gone**: the Export button, the line with file and period name, the round number boxes, the data block and the second Analyse in the rail, the banner of default values, the period list in the tool row, the second L field, *Apply mapping* (changes apply at once; `#prism_map_apply` stays off the screen for tests), the group "Step panels" of the drawer.
**Faults fixed on the way**: DFIT Analyse that left you on ① (audit 2.8), the plot that never fitted, the empty lower half beside the rail, the fit that looked current (above).

**Files.** B1: `01` (markup, CSS, `PRiSM_VIEWS`, `applyViewport`, mounting), `02` (margins, `drawPlot` height), `04` (tabs 2 to 6 bodies, `_plotH`, `PRiSM_setPeriod`), `07` (`PRiSM_renderColumnMapper`, rate table `#prism_mrate_table`, ids of three cards), `11`, `12`, `14`, `15`, `16` (card only), `18`, `19`, `33` (**only** `made`, `stale`, `staleWhy`), `34`, `36` (button row, the stale note, the key line, rows and messages of the header), `37`, `39-prism-fieldtools`, `51`, `54`. B2: `35-rta-dca`, `35-rta-tc`, `52-prism-matbal`, `52-prism-gas`, `59`. In most of them only places of cards and plot heights change. Not touched: `03`, `05`, `06`, `08` to `10`, `13`, `17`, `20`, `21`, `39-prism-design`, `53`, `55` to `58`; the table alone puts their cards in place.
**Order for B1**: (1) markup, bar, steps, strip, rail in its place, everything else as today under each other; run `--compare` and the PRiSM tests. (2) The table and the views, content unchanged. (3) `made` and the old fit. (4) The cuts, view by view, in the order plot, line, fit, load, well, skin, models, the rest.
**Tests that move**: wp8-shell (sub-tabs hidden outside step 4, "Analyse falls back to…"), wp7-ui (tab 4 and 6 layout, plot height, period list), wp13-workflow (rail rows; reach by search), dfit-hooks and dfit-ui U2, U8, U10 (lists of mounted panels per mode stay equal, their place changes), dfit-review, wp10-tools (second L field), wp16-prism-review, units-f47 and help-page (text of the Metric line), prism-skincheck, prism-design, prism-matbal, phone-polish48; help shots with the actions prismAnalyse, prismStep, prismDfit. **Must stay**: ids `prism_well_*`, `prism_mapcol_*`, `prism_unit_*`, `prism_plot_*`, `prism_rail_*`, `prism_steps`, `prism_tabs`; C7 mounting; one undo step per run; the report texts of 36 equal to the letter when nothing changed after the fit; no timers.

**Acceptance**: every view of ① to ④ 1.0 screen at 1440x900 and 1280x720 with the folds closed (Models at most 1.6), ③ Plot also at 1366x633 with the plot at least 370 px high; DFIT ② ③ ④ 1.0 at both; ⑤ scrolls. No scrolling in any of these tasks, at both sizes:

| Task (gauge file, period 2 is the build-up) | Today: clicks, screens of scrolling at 1440 / 1280 | Then: clicks |
|---|---|---|
| Load the file | 1, none | 1 |
| pᵢ, r_w, h, φ, B, μ, c_t | 7 fields, 2.3 / 4.5 | 1, then Tab from cell to cell in the strip |
| Pick the build-up | 2, 2.3 / 5.1 | 2 (Period in the strip) |
| Derivative, straight line | 3, 1.2 / 2.0 | 2 (③, *Straight line*) |
| Fit | 2, 1.2 / 1.5 | 1 (*▶ Analyse* ends on the fit) |
| Report PDF | 2, none | 1 |
| Two rates typed for a file without rates | 6, 1.8 | 2 (*Enter rates*, first cell), a rate table can be pasted |

### 4.4 Well Performance hub (`wellperf`, `gaslift`, `gasdeliv`, `oilipr`) · lanes C1 and C2 · L and M · audit `wellperf.md`

Today 6.5 to 13.5 screens by step: the result block of 3,745 px stands above every input card. One "what if" on the bean costs 5.5 screens of scrolling. **C1** = Nodal Analysis. **C2** = the three other pages.

#### Nodal Analysis (`wellperf`), C1

**Bar**: `[① Fluid|② Reservoir|③ Well|④ Lift|⑤ System|⑥ Match|⑦ Studies|⑧ Report] … Solved 0.2 s [Take from ▾] [Send to ▾] [More ▾] [Solve]`. The steps are the tab list in `#wp_steps` (registered, 3.6); `data-step` 1 to 7 stay as they are (Report keeps 7), Studies is new with 8 and stands before Report. Marks ✓ ⚠ as the dots of today.
Main button by step: ① to ⑤ **Solve**; ④ **Run the curve** while the view *Lift* is open and the curve is missing or old; ⑥ **Compare and QC**, in *Tuning* **Tune to the tests**; ⑦ **Run**; ⑧ none. Always a run button: orange only when there is something to do.
*More ▾*: under the heading *Example* the seven examples (`data-ex` buttons stay inside `#wp_steps`).
Empty model: the right side shows a start card with the seven examples, the rows of *Take from* and what is missing (p̄r, tubing, perforations), each a link to the field.

**Solve for** (target modes, on step ⑤ as today). In a target mode
- the first answer is what was solved for: "Bean for 700 STB/d  25.5/64 [Use]"; the same for THP, tubing size and lift gas. The other answers are pale with "at bean 32" until *Use* is pressed;
- the main button reads *Solve for 700 STB/d* (short form *Solve*, tooltip in full) on every step, as long as the target or an input changed since; the old answer goes pale like every old result;
- **Maximum rate**: the bean cell is closed, the first answer reads "Max rate, no choke".

**Strip** (52 px, keys p̄r, Bean, Sep P): the **real inputs**, printed by a new `_stripHtml()` with the same `_fg()` calls and `data-for` / `data-choke` / `data-heat` marks, taken out of the cards. A cell that does nothing for this well is not there or is pale and says why.

| Well | Cells |
|---|---|
| Oil, horizontal | p̄r · THT · GOR · Water cut · Bean · Sep P |
| Gas | p̄r · THT · CGR · WGR · Bean · Sep P |
| Gas lift | p̄r · THT · GOR · Water cut · Bean · Lift gas (`wp_gl_qinj`) · Sep P |
| ESP | p̄r · THT · GOR · Water cut · THP · Pump Hz (`wp_esp_freq`) · Sep P, pale: "THP is fixed" |
| Layers | **2 layer pressures ▸** (opens ② Layers) · THT · GOR · Water cut · Bean · Sep P |
| Injector | p̄r · THP · Injection temperature |

THP (`wp_thp`) stands in the place of Bean whenever the choke is off, and Sep P is then pale. With *Solve for* a target `wp_tq` comes first and the cell of what is solved for is closed, because it is the answer; never more than seven. ① ② ③ ⑤ say in one grey line "Water cut and GOR are in the line above" with a link that focuses the field.
`_syncUi()` shows and hides them as it does now (*measured*: right in the oil, gas and gas-lift examples, 1,139 STB/d at bean 40, 220 saved fields equal).
**Gate** in `wellperf-frame`: in each of the seven examples every cell in full colour changes at least one answer other than Drawdown (draft `docs/ui63/draft-field-x12.js`).

**Answers** = the present tiles `#wp_kpis`; all ten stay there. A tile leaves the row only while the same value stands in the strip (then it is closed by the pane rule), and a tile with ⚠ or ✗ never leaves it. So THT is a tile again with the relaxation or the enthalpy model. At most seven:

| Well | Answers |
|---|---|
| Oil, gas, horizontal | Rate · BHP · THP · Drawdown · Erosion · Loading · Hydrate |
| Gas lift, ESP | the same with the lift tile in place of Loading |
| Layers | Rate · BHP · THP · Crossflow · Erosion · Hydrate (no Drawdown) |
| Injector | Rate · BHP · Fracture margin · Max rate · Injectivity · Erosion |

A press opens the view that explains it. Test with seven examples and three temperature models.

**Layout** `.wts-io`, left `--wts-in:min(440px,39%)`, right the rest; ③ 56 : 44; ⑥ table over the full width. Each side has its small tabs: left `data-wts-sub`, right `data-wts-view`. Room for a pane 606 px at 1440, 426 at 1280, 395 at 1366x633 (3.10 less 34 px).

```
Well Performance (Nodal Analysis) (?) (Why?)                      [Well 1 ▾|⋯] [○ Save|▾] [Field units ▾] [PDF|▾] …        52
Nodal Analysis | Oil Well IPR | Gas Deliverability & AOF | Gas Lift Quick Design                                           32
[✓① Fluid|✓② Reservoir|✓③ Well|✓④ Lift|⚠⑤ SYSTEM|✓⑥ Match|⑦ Studies|⑧ Report]  Solved 0.2 s Take from▾ Send to▾ More▾ [Solve] 40
| p̄r [3000] psia | THT [120] °F | GOR [500] scf/STB | Water cut [30] % | Bean [32] /64 | Sep P [100] psig |                 52
| ✓ RATE 914 STB/d | BHP 2,543 | THP 320 | DRAWDOWN 457 | ✓ EROSION 0.29 | LOADING n/a | ✓ HYDRATE 72.6 °F |              42
[Surface][Correlations][Numerics and ratings]        | [System plot][Well][Profile][Checks 1][Details]                   28
+- one-line fields ---------------------------------+| +- plot with its drag handles, fills the rest ------------------+
```

| Step | Left small tabs | Right opens on |
|---|---|---|
| ① Fluid | **Fluid** · **PVT correlations** · **Lab match** (oil) · **Emulsion** (oil) or **Condensate** | **PVT** (property buttons, plot, family chips; second segment Table) |
| ② Reservoir | **Inflow** (model, its parameters) · **Layers** (multilayer) | **Inflow** (IPR plot, AOF and J in one line under it) |
| ③ Well | **Survey** · **Strings & perforations** · **Temperature** · **Annuli** (the limits card, from ①) · **Path plan** | **Well** |
| ④ Lift | segment Natural, Gas lift, ESP (`wp_lift`); then **Quick look** · **Valve design** · **Diagnosis**, or **Setting and motor** · **Pump curve** · **Frequency**; always **Screening** | **Lift** (performance curve, valve chart or pump plot), Natural: System plot |
| ⑤ System | **Surface** · **Correlations** · **Numerics and ratings** (with the fourth row of today's surface card) | **System plot**, breakdown as one bar of 40 px |
| ⑥ Match | tests table on top; **Comparison** · **Tuning** | **Match** (traverses against the gauge; Ranking) |
| ⑦ Studies | list: Lift gas rate, Pump frequency, Sensitivity, Bean schedule, Tubing size, Operating envelope, Depletion forecast, Tornado, Matrix, Cases, Worst-case discharge, All wells; then the inputs of the chosen one | plot, table under it |
| ⑧ Report | **Engineer notes** · **Lift-curve tables** · **PVT table** | Details |

- ⑦ *Lift gas rate* (gas lift) and *Pump frequency* (ESP) are on top of the list, else greyed with the reason. *Run* starts the present jobs (`glpc`, `espsweep`). Their result box belongs to both places (`data-wts-view="lift studies"`) and keeps *Use the optimum* and *Use the economic point*.
- Right views in every step: System plot · Well · **Profile** (was Traverse: P and T, Correlations, Flow map, Liquid loading, Choke) · Checks n · Details (operating point, breakdown, validity, case summary, flow segments, full results, Method and limits folded). A step opens with its own view; the one the user picks is kept per step. *Checks*: ⚠ and ✗ first and open, "n passed ▸" a fold.
- Strings table under 1400 px without the two TVD columns (they show on the Well view). ③ is split because survey and strings together need 942 px (*measured*). Tables: rows 27 px, first column fixed, scroll in their own box, *Options ▾* with add, delete, paste.
- Fit in the trial (*measured*): ⑤ left about 425 px, ② 5 px over before its plot took the free height. ① about 490 px: fits 1440, scrolls about 70 px in its own box at 1280.

**How**: `render()` writes bar, strip, answers, left, right; `_resHtml()` keeps `#wp_res` and its ids and gives each block `data-wts-view`; `_sectionsHtml()` keeps the seven sections and adds `data-wts-pane` (step) and `data-wts-sub`; `_goStep(n)` sets step, small tab and view and does **not** scroll; extensions get an optional `sub(n)` and `view()`: `integrity` moves to step 3, `studies` and `wcd` to 8. Heights: `_mountViews` and `_renderChart` give `WTS_wp_view.chart` the options `h`, `legend:'row'`, `ticks:'round'` (3.10). The banner of today becomes `WTS_ui.note` with a link to the field (`reveal`). The source marks take events with `detail.user` as well (line 4246, 3.11).
**Report**: closed steps use the pane rule, so the report holds all inputs, not only those of the open step (*measured* on the examples): 31 to 39 input rows more, 3 to 5 more result blocks (Inflow performance, Flow segments, Lift screening, two gas-lift cards), 1 to 3 more charts; 23 to 32 kB of the 60 kB limit; first build 37 to 78 ms, then 6 to 10. The report template gets a tick "Steps not opened", on (owner question 3).
**Two sentences elsewhere name step ①** for the annulus limits: `49-calc-integ-apbui.js` 201 and 309, `49-calc-wp-integ-apb.js` 336 → "MAASP (Nodal Analysis, Annuli)". Lane C1 changes them (named exception to R2); lane H changes the help task that says "worst-case discharge in step ⑤".

**Phone**: tabs slide; tools and *Solve* on the second line; strip p̄r, Bean, Sep P + all; answers two by two; left and right become a switch **Inputs | Results**. At most 3 screens per small tab, 21 today (*estimate*).
**Gone**: the result block above the inputs, the row of example buttons and *Play in time* (→ *Send to ▾*), the inner tab rows for traverses and studies (→ Profile, ⑦), the run button of every single study (→ main button), the group word before the hub tabs, *Export CSV* in the page (→ *PDF ▾*). Appendix C.
**Help keys**: `fluid` `pvt` `labmatch` `emulsion` `condensate` `inflow` `layers` `survey` `strings` `temp` `annuli` `plan` `gaslift` `gldesign` `gldiag` `esp` `espfreq` `screen` `surface` `corr` `numerics` `system` `tests` `match` `tune` `studies`, one per study (`liftgas` = alias of `gaslift`, `pumpfreq` = alias of `espfreq`, `sens` `beans` `tubing` `envelope` `forecast` `tornado` `matrix` `cases` `wcd` `allwells`), `profile` `checks` `tables` `strip`.
**Faults fixed on the way**: audit 7.4, 7.5, 7.6; Studies in four places; example buttons that stick for ever; 41 Tab presses to the first field of ⑤.
**Files**: `49-calc-wellperf.js`, `49-calc-wp-view.js` (after W0a), `-wp-studies.js`, `-wp-wcdui.js`, `-wp-integrity.js` (card place only), `-wp-planui.js`, `-wp-espui.js`, `-wp-glui.js`, `-wp-tables.js`, `-wp-wells.js`, `-wp-export.js` (labels), the three lines of the integrity files above. No other engine file.
**Tests that move**: wellperf-page WPG1 (order), WPG6 and WPG7 (inputs of all steps), WPG8 (snapshot size), WPG10, WPG11; wellperf-studies, wellperf-tune, wp-plan-page, wp-plan-identity (text of the page), wcd-page, wp-integrity (step 3), wellperf-course, integ-apbui, explain; help shots `sys, wells, ltab, env, gld, esp`, course wp1 to wp3 (they name Traverse and ⑦ Report). **Must stay**: all `wp_*`, `wpv_*`, `wpl_*`, `wpt_*`, `wpe_*`, `wp_gld_*`, `wp_esp_*` ids, `goStep(1…7)`, `#wp_trtabs [data-tab]`, `WTS_wellperf_ext`, `wellperf-validate --gate --check`.

> **Record, lane C1 after the pictures and the checkers (release 6.5).** *Take from*: PRiSM, Build-up, Separator QC and DFIT come through the box with now and new and an *Undo*; page defaults of PRiSM are not offered, a model that does not
> fit the kind of well is greyed with its reason (the box asks nothing when all values are the same). *Results stay*: comparison, tuning, design and the answers of *Solve for* are drawn again after another page; the bean taken from the design does not make
> the design old, and the mode or the target rate does not make a comparison old. One mark for every old result: the chip "Inputs changed" in the title of its box. *Solve* on an unfinished well names what is missing, each with a link to its field, and the
> system plot is that sentence instead of empty axes. *Report*: the annulus limits and the studies are part of it from the first value and the first run on (before that a card without a value and an empty plot were printed). *Plots*: names of points, bands and
> vertical lines do not lie on another; only on this page, a page without `WTS_wp_view.fit` draws as before (`wp-view-xy` VX4). *Kit*: `WTS_ui.layout.hold(fn)` works out the page once at the end of a change instead of after each step; closed panes of this page
> are left out of the layout by the browser (`content-visibility`). Opening the page, median: blank 1.05 and with the oil example 0.87 of the time of 6.4 (1.90 and 2.00 before). `ui-check --layout` has one finding more: `reach` = a block that stands out to
> the right of its box. Pump frequency on the page 30 to 90 Hz, as the engine says. Tests: `wellperf-repair65` WR1 to WR10.

#### Gas Lift Quick Design (`gaslift`), C2

No first-level tabs. Bar: `… [Take from ▾] [Send to ▾] [More ▾]`. Strip: WHP `gl_pwh` · Oil `gl_qo` · Water `gl_qw` · GOR `gl_gor` · P inj `gl_pso` · Total GLR `gl_glr`. Answers: Injection point · Lift gas · Min GLR · Valves · BHP. Left `--wts-in:min(440px,39%)`: small tabs *Well and fluids* (15 rows), *Lift system* (10 rows); right views *Chart* · *Valve schedule* · *Numbers*, verdict line above. Room 640 / 460 less small tabs: 15 rows = 450 px, less six in the strip: fits.
Chart: canvas = box x screen density, height from `WTS_ui.room`. Hub tab and title both "Gas Lift Quick Design". Results stay in `#gl_res`. Today 4.1 / 5.5 screens, then 1 / 1. **Must stay**: `gl_*` ids, `#gl_calc` (closed by the pane rule, `rp-skip`), `compute` untouched. Moves: help shots, gas-lift example check.

#### Gas Deliverability & AOF (`gasdeliv`), Oil Well IPR (`oilipr`), C2

No strip, no tabs. Bar: `[Import ▾] … [Take from ▾] [Send to ▾] [More ▾]`; the chosen test type stands as grey text. The choice itself (`gd_type`, `oi_method`) is the **first row at the left**, not in the bar: the report prints it. Left: then the test points (rows 27 px), then the values as one-line rows. Right: answers (AOF C-n · AOF LIT · n · C; or qmax · q at pwf · pwf at q · J), plot to the lower edge, results side by side, the table as second view *Table*. The pages calculate already on every change: `#gd_go`, `#oi_go` are closed by the pane rule. 2.3 / 3.0 and 1.6 / 2.2 screens → 1 / 1. **Must stay**: `gd_*`, `oi_*`, `#gd_pts`, `#oi_pts`, `gd_csv_host`, `oi_csv_host`, the hand-over from the Test Data Sheet.

**Acceptance for the hub**: every step 1.0 screen at 1440x900 and 1280x720 (long tables and ① at 1280 scroll in their own box); from the strip to a new rate no scroll in any step.

| Task | Today | Then |
|---|---|---|
| Bean 32 → 44, read the rate | 5.5 screens | 0 clicks beyond the field |
| Bean for 700 STB/d, use it | 3 presses, 5.9 screens | 4 presses, none |
| Two tubing sizes | 5.9 screens | 3 presses, none |
| Compare, tune, apply | 4 presses, 11.9 screens | 5 presses, none at 1440 |
| Blank well to operating point | 5 presses, 4.6 screens | 7 presses, none |

### 4.5 Well Dynamics (`welldyn`) · lane E1 · M · audit `welldyn-buildup.md` section 1

Today 5.1 screens at 1440x900, 7.4 at 1280x720. What you steer and what you watch are never on one screen; at 1280 no chart and no wellbore can be seen while the well plays.

**Tabs** (key `welldyn`): **Live** (`live`) · **Set-up** (`setup`) · **Results** (`results`).
**Bar**, the same frame as the simulator: `[Live|Set-up|Results] [▶] [×1|×10|×60|×300|×1000] [Step] 4:31:51 [Reset]  model line … [Take from ▾] [Send to ▾] [More ▾] [Shut in]`. One line down to 788 px (*measured*; the speeds become a list where there is no room).
- ▶ / ❚❚ orange while nothing plays. *Shut in* is the button that closes the well, at the right end; it reads *Open* when shut. One press while playing, two when paused (it waits, then ▶).
- The model line ("Gas-condensate, 9,950 ft, natural flow ✓") is grey text that takes the free room, full text as tooltip, a press opens Nodal Analysis.
- *More ▾*: Mark start / end of a window (M) · Save as case… · Open Nodal Analysis. Files: 4.0. The separate *Set* buttons, On/Off of the foamer and the export menu that opened under the sidebar go; the old Set buttons (`wd_bean_go`, `wd_psep_go`, `wd_foam_on`, `wd_lift_go`, `wd_esp_go`) stay in a closed pane for tests.

**Strip** (52 px, `together:true`, keys Bean, Sep P): `Scenario ▾` `wd_preset` · `Bean` `wd_bean` · one lift field (`wd_foam` ppm in gas, `wd_glq` Mscf/d with gas lift, `wd_hz` with a pump) · `Sep P` `wd_psep` · `Run for` `wd_dur` h.
- Cells only wait; Enter or "Set 2 values" sends them in one go: one event on the time line per kind of change, focus on ▶.
- Bean is a list with *Other…* that opens a number field; on a well without a choke the cell is locked and reads "no choke". Foamer 0 = off. A bean that is not in the list can be set.
- A new scenario with a recording, or with events changed by hand, asks once: "Apply Gas-well loading? The run of 8:00:16 is discarded." [Apply] [Keep the run].
- `_syncStrip()` takes the place of `_syncBeanSel` and of the three functions the fault release puts beside it (`_syncChoke`, `_syncRunVals`, `_syncPresetSel`): it shows what the well runs with, in every cell except waiting ones.
- The cells bean, separator, foamer and lift carry `rp-skip` as today; scenario and run time are printed under *Scenario* as before.

**One story at a time.** Today, looking back or paused, strip and tiles tell two different things.
- *While the slider is not at the end*, the cells show the values of that moment and are locked. The time line reads "Looking at 0:30:00" with *Continue from here* and *Back to 2:00:12*.
- *Paused at the end*, a change waits for ▶: the grey text in the bar reads "Shut in from 2:00:12, at Play" and ▶ gets a ring.
- *Playing*: a change applies at the present moment; the last event stands as grey text for the next one to replace ("Bean 12/64 from 1:00:16").
- Test all three in `welldyn-frame`.

**Live**: room under bar, strip and tiles 672 px at 1440, 492 at 1280; less the time line (32 + 6): 634 and 454.

```
[LIVE|Set-up|Results] ▶ [×1|×10|×60|×300|×1000] Step 4:31:51 Reset  Gas-condensate, 9,950 ft ✓   Take from▾ Send to▾ More▾ [Shut in]  40
| Scenario Gas-well loading ▾ | Bean 12 /64 ▾ | Foamer [0] ppm | Sep P [800] psig | Run for [8] h |                            52
| STATE Shut in | GAS 0 | THP 3,522 | BHP 5,000 | RATE / CRITICAL 0.53 | LIQUID IN WELL 15 bbl | TIME 4:31:51 |               42
| 4:31:51 |Start-up|Stable======|Loading up=================|Shut in======|                                  [⚑]             32
+- Wellbore [Phase▾] ---- 420 ----+- [Rates and pressures][IPR / VLP][THP vs rate][Depth log][Lift][Close-up] ------+
|  true path          | navigator |  rates                                                                           |  634
|                     |           |  pressures                                                                        |
+---------------------------------+-----------------------------------------------------------------------------------+
```
- **Tiles** `#wd_kpis`: seven in one row above the time line, one line under each, `rp-skip` (they were printed twice).
- **Time line**: `#wd_cv_strip` is the bar you drag (24 px), `#wd_scrub` lies over it as a transparent slider for keys and screen readers. Marks are drawn on it. A small flag at its right end starts a mark, the next press ends it (key M as today).
- **Charts** keep their seven keys and ids (the seven `#wd_tabs [role=tab]` in their order, registered with `WTS_panes`, made as small tabs); the tab *Rates and pressures* shows both canvases when there is room, one below 900 px of page column or 380 px of height. They are drawn by the shared chart: `h`, `legend:'row'`, `ticks:'round'` (3.10). `_mountViews` and `_renderChart` take the height from `WTS_ui.room` for `V.wellbore`, `V.navigator`, `V.trend`; `wd_cv_strip` is drawn again on `resize`.

**Set-up** (three columns at 1440, two at 1280, one screen, *estimate*): Start (start with, static well, liquid or top) and Reservoir in time (inflow, k h φ c_t μ B r_w r_e S only for the transient model, before the start) | Events (list, `[h] [what] [value] [Add]`, *Intermittent programme…* as a fold with the nine cycle fields) | Cases and Engineer notes. Fold "Model options": grid cells, pressure-drop method, temperature, liquid falling back, Belfroid, back-flow, pump ramp.
**Results**: run summary `#wd_rsum` | checks `#wd_rverd` and provisional methods | states `#wd_rstates`; under them the inputs in two columns and Method and limits folded. `#wd_rkpi` and "Wellbore and run trend" are always closed by the pane rule: they are for the PDF. When a setting of Set-up changed after the run, tiles and Results are old (3.11).

**Words**: Pressure-drop method (Closure), Grid cells along the well, Temperature stays as at the start (Frozen), Before the start / for (Prior history), Reservoir: steady (IPR), THP vs rate (WHP vs rate). Labels on the screen only, through `data-short` where the report prints them; values and keys stay.
**Phone**: tabs on the first line; ▶, speed, clock, *More ▾*, *Shut in* on the second; strip Bean, Sep P + all; tiles two by two; wellbore or chart by a switch. About 1.5 screens for Live, 9.5 today (*estimate*).
**Gone**: the *Set* buttons as something to press, *On* / *Off* of the foamer, the export list under the page, the chart list of the desktop, tiles printed twice, *Apply preset*. Appendix C.
**Help keys**: `live` (alias `run`) `strip` `states` `charts` `setup` (alias `scenario`) `events` `lift` `reservoir` `cases` `results`. ? no longer pauses a run.
**Faults fixed on the way** (audit sections 1.2 and 3): the export list that opened under the menu, legends over the curves, separator and foamer can be reached on a phone. The fault release has the wrong separator pressure, the scenario that was not running, the message that stayed, the time axis and the program keys in the text.
**Files**: `49-calc-welldyn.js` (`_toolbarHtml` → `_barHtml` + `_stripHtml`, `_bodyHtml`, CSS, `_syncToolbar`, `_kpis`, `_renderTimeline`, `_setTab`, `_mountViews`, `_renderChart`, `_renderReport`, `_modelSummary`, `_bind`), `49-calc-wd-view.js` (line 749: options of the chart). No engine.
**Tests that move**: welldyn-page (toolbar role and order, Export as a list, PG24 matches CSS text), welldyn-int, -v5, -lift, -safety (ids stay), help shots `run`, `wb`, `gl`. **Must stay**: the seven chart tabs, keys Space . arrows S M [ ], `data-act` names, `wts_page_welldyn` fields, `welldyn-validate --gate`.
**Acceptance**: three tabs 1.0 screen at both sizes; while it plays, bean, separator, *Shut in*, wellbore and two charts are in view at 1440x900 and 1280x720.

| Task (gas example) | Today | Then |
|---|---|---|
| Play the well to loading | 5 clicks, 2 long scrolls | 2 (scenario, Enter; ▶) |
| Shut it in, watch the pressures | 3 clicks, 1 scroll | 1 |
| Separator pressure | field + Set | field, Enter |
| Bean at 3 h | scroll of 3,100 px, 4 controls | tab, 3 fields, Add |
| Read the checks | scroll of 2,300 px | tab |

> **Record, lane E1 (release 6.5), help of Well Dynamics.** Built: `48-calc-help-t-welldyn.js`, the ten topics of 6.2; the old guide left `48-calc-help-production.js`, its links (`loading shutin oil lift cycles record`) and `run`, `scenario` live on as aliases. `welldyn` left `_help63-open.js`.
> Different from 6.2: the small tab *Lift* names `lift` (table: `charts`), because the lift rows and the table of valves stand under its chart. Until a chart name is pressed for the first time the small tabs name `live`, so ? on a page nobody has touched opens "Play the well" with its quick start (`_tabHelp` in `49-calc-welldyn.js`). The bar names `live`.
> The worked examples are done on the page by `flows` in `_help63-keys.js` with the example wells of Nodal Analysis. A run played at another speed can differ in the last digit from the printed one: the steps are cut at the end of a picture.
> What the page showed while the examples were made, and the help says so: foamer set on a gas well at half its critical rate changes nothing (the task *See when my gas well loads up* said it unloads, corrected); liquid grows slowly while a well loads (18 bbl at 2 h, 28 at 8 h); a scenario that stands in the strip already is not loaded a second time; an oil well full of water stops after 4 min 31 s with back-flow on.
> `help-shots.js`, action `welldynRun`: the examples of Nodal Analysis stand in a menu now, so they are pressed in the page. The three pictures are taken again.
>
> **Record, lane E1 (release 6.5), repairs after the check.** The word on *Shut in / Open* is read from the well at the moment shown (`_isOpen`), not kept beside it. The heights are taken again when the rows over the drawings change (`_fitTop`).
> The grey text stands in the bar only where it fits whole; else on the row of the time line (`#wd_say`), and with another tab open as a message at the lower edge. A sentence about a past moment or a replay goes with it (`_tell(msg, holds)`).
> ▶ and Step over a question about a new scenario keep the run and play. *Undo* after a new run lets the two runs change places. A bean of 0 on a shut well, a number on a well that is not set up and a programme without its numbers are refused in words.
> A replay file carries `modelMeta`: the engine takes the size of the stored record of the well into the mark of a snapshot, and the page writes the name of the scenario into that record, so a file could not be continued. Files of 6.4 made after a change of scenario still cannot; they stay recordings.
> The strip never rewrites a cell that stands for the value already (UTS2). The event row has the unit at its value and takes typed units. Phone: tiles three in a row, always the short name of the scenario.

### 4.6 Build-up Surveillance (`buildup`) · lane E2 · M to L · audit `welldyn-buildup.md` section 2

Today 18.5 screens after an analysis at 1440x900, 25.1 at 1280x720. The skin chart, the reason for the page, lies 7.5 screens under *Analyse*.

**Principle**: one page, six views. `#bu_res` keeps S1 to S12 in their order; every card and every box gets `data-wts-pane`. The PDF, workbook and Quick Report stay item for item: 35 inputs, 122 results, 9 charts equal in every view (*measured*).

**Tabs** (key `buildup`): **① Data** (`data`) · **② Well** (`well`) · **③ Tests** (`tests`) · **④ Trend** (`trend`) · **⑤ Review** (`review`) · **⑥ Report** (`report`). ③ to ⑥ are greyed with "Press Analyse first" until there are results. Marks: ✓ done; ⚠ typical values left in Well; ⚠ and a number for open findings in Review.
**Bar**: tabs … grey text `[Take from ▾] [Send to ▾] [More ▾] [Analyse]`. The grey text is only the state of the last run: "9 build-ups" or "Reading, 3 of 9". That inputs changed is said by the three signs of 3.11, not here. *Analyse* turns into *Cancel* while it runs. *More ▾*: Example (oil / gas), Add a missed shut-in…, Analysis settings…, 24-case check. After *Analyse*: Trend with three or more tests, else Tests; the focus stays on the S1 title.

**Typical values must not pass in silence.** With both files loaded and *Analyse* pressed nobody passes ② Well, and h, φ, μ, B, c_t, r_w that nobody typed change skin and k without a word (7.38 with baseline 1.42 instead of 7.55 with 0.91).
- The first *Analyse* of a well with defaults left opens ② Well, marks those fields ⚠ and offers "Analyse with 6 typical values". One press more, once per well. Typing in a field or *Take from ▾* takes its mark away.
- As long as any is left, S1 carries on every tab the chip "⚠ h, φ, μ, B, c_t, r_w are typical values"; a press opens ② at the first of them.
- Test: demo well with defaults: Analyse → ② with six marks → the button → Trend with the chip; h typed → five.

**Key results instead of a strip**: S1 itself, compact, in every view once there are results (about 90 px): seven tiles (Latest skin, Change, Baseline, k, Confidence, Onset, Status) and **one** line with the two alerts and the chip above; "Assessment" behind *why ▸* (closed by the pane rule, so it prints).
Evidence tags `[B11·A2]` hidden by one CSS rule; "Show evidence" in Review and Report brings them back. Reports read them as today.

| View | Holds | Height 1440 / 1280 (*measured* in the frame) |
|---|---|---|
| ① Data | two halves, gauge left, rates right, each with *Import ▾* at its head (4.0) and what was read under it; choosing a file loads it (Load = "Read again" in the fold); fold "Columns, units, time zone" opens by itself when the read is doubtful; the whole record as one chart (`bu_ch_rate`, 260 px, before the first analysis from the loaded record). An empty page shows the rows of *Import ▾* as buttons | 502 / 502 |
| ② Well | type and 9 to 14 fields in four columns, Depth and Completion folded, workover dates | 437 / 476 |
| ③ Tests | table with rows of 26 px (Test, Date, Hours, Δq, IARF, k, S, ±, Label; the other seven under *Columns ▾*), detail of the picked row, log-log and semilog side by side 250 px; events by day, models compared, rules folded | about 670 (*computed*; 1,098 with today's table) |
| ④ Trend | skin against time (55 % of the height), under it one of five charts by small buttons; right: alerts with the two limits `bu_t_delta`, `bu_t_abs` (the inputs themselves, moved from Settings; printed under their old heading through `WTS_rpOrder`), onset, rise, drop, at stake | 711 / 816; with heights from `WTS_ui.room` one screen at both |
| ⑤ Review | findings S9 left, *Ask about the analysis* as one line under them; recommendations S7, sign-off S11 with Engineer, Signed by, Role, *Sign off* and *Withdraw* right; S8 folded | 1,250; about 1.0 / 1.4 screens with this order (*estimate*) |
| ⑥ Report | S2, S6, S10, S12, report settings; may scroll | 3,656 |

④ Trend at 1440x900, with the demo well

```
Build-up Surveillance (?)                                         [Well 1 ▾|⋯] [○ Save|▾] [Field units ▾] [PDF|▾] …      52
[✓① Data|✓② Well|✓③ Tests|④ TREND|⚠⑤ Review 3|⑥ Report]    9 build-ups  Take from▾ Send to▾ More▾ [Analyse]             40
| LATEST SKIN 7.55 ± 0.2 | CHANGE +6.64 | BASELINE 0.91 | k 44.4 md | CONFIDENCE medium | ONSET 20 Feb | STATUS draft |     90
| ⚠ change confirmed at B9     ⚠ level confirmed at B10                                                     why ▸     |
+---------------- skin against time, 55 % of the height ------------------------+ | ALERTS                               |
| legend in one row                                                             | | Change     at B9    limit [2]        |
|                                                                               | | Level      at B10   limit [5]        |
+-------------------------------------------------------------------------------+ | Onset      20 Feb 2026               |
[k] [p*] [PI ratio] [Sandface pressure] [All build-ups]                           | Rise       2.68 in 30 days           |
+---------------- the chosen one of five charts, 35 % --------------------------+ | Drop across the skin 407 psi         |
|                                                                               | | At stake   530 STB/d                 |
+-------------------------------------------------------------------------------+ | k steady ✓          9 checks passed ▸|
```

- A press on a row, or ↑ ↓, sets `#bu_test_sel` and draws only `bu_ch_ll`, `bu_ch_sl` and the detail. No jump.
- A change of an alert limit runs the analysis again by itself after 600 ms (0.66 s *measured*) when a cached one exists and the result is not signed off.
- Charts: canvas = box x screen density, legend in one row above the plot, ticks 0, 20, 40 days and whole skin numbers. Phone stays 600 x 400.
- `#bu_root` is a flex column **without a gap**, `#bu_res{display:contents}`: so S1 can stand under the bar by `order` and still belong to the results. The views themselves are plain blocks (3.6).

**Phone**: tabs slide; the second line holds *More ▾* and *Analyse*; tiles two by two, one chart at a time; every view at most 3 screens, 27 today (*estimate*).
**Gone**: the three *Load* buttons as a step of their own, the Settings card (→ *Analysis settings…*), the links above the results (the tabs do it), *Cancel* as a second button, `#bu_stale`. Appendix C.
**Help keys**: `data` `well` `tests` `trend` `review` `report` `alerts`.
**Faults fixed on the way** (audit sections 2.2 and 3): blurred charts, legends over the curves, axis steps nobody can read, two time-zone boxes that look like inputs, typical values that nobody saw. The fault release has the links without a target and the refused workbook.
**Files**: `49-calc-buildup.js` (`_markup`, CSS, `_syncUi`, `_buttons`, `_renderResults`, `_canvasSize`, `_canvasHtml`, `_onChange`, `_onClick`, `_completeAsync`; new `_setView`, `_tabState`, `_selectTest`), `49-calc-buildup-plot.js` (legend row, ticks). Engines, review logic, store untouched; the input hash (`pageHash`) must not see the view, the picked test or the marks of typical values.
**Tests that move**: buildup-page PG1, PG2 (focus), PG18 (canvas size on the desktop), PG31 (CSS texts), help shots `view`, `well`, `res`. **Must stay**: ids `bu_s_S1` to `S12`, `bu_res[data-done]`, PG5 (one calculation per opening), PG6, PG8, `SERIES_EXCLUDE ^bu_ch_`, `wts_page_buildup`, `wts_buildup_state`.
**Acceptance**: ① ② ④ 1.0 screen at both sizes, ③ 1.0 at 1440 and at most 1.2 at 1280, ⑤ at most 1.4; ⑥ scrolls.

| Task | Today | Then |
|---|---|---|
| Gauge and rate files, analyse a new well | 5 clicks, 2 file windows, 2 scrolls | 2 clicks (*Analyse*, *Analyse with 6 typical values*), 2 file windows; 1 click when the well values are there |
| Read the skin trend | 7.5 screens | 0 (opens there) |
| Look at one older build-up | 6.1 screens down and back | 1 click on its row |
| Exclude a test, analyse again | 5 screens back up | row, reason, *Analyse* in view |
| Sign off | 15 screens | 1 tab |

### 4.7 The other pages in 6.3

They get the header, the menu, compact rows, the unit button and the help panel with their old text, and nothing else. Mended in Wave 0: stretched charts (3.8), the flare noise drawing. The verdict lines of 16 px stay until 6.4.
The account and admin pages (web only) get header, menu and compact rows through the host; their files 66 to 69 are not touched.
Checked by `ui-check --layout` (8.2) for all 70 pages, the account page and the admin page: no page error, no sideways overflow, no control outside its box. So nothing looks broken while a page waits for its release.

---------------------------------------------------------------------------------------------------------------------------------------------------
## 5. Release 6.4: all other modules
---------------------------------------------------------------------------------------------------------------------------------------------------

### 5.0 Shared additions (Wave 0 of 6.4)

1. **Pages calculate by themselves.** Host list `__LIVE` of the routes below; one `change` listener on `#pgBody` runs the functions of `__UNIT_RECALC[page]` (not for the `*_ps_*` PRiSM send fields). First run after the saved values are back. Enter does what Tab does. An error shows in the result column and does not move the inputs.
   A page counts as "calculated" for Quick Report and the job list only after a press or an entry, never by being opened (report-snapshots and report-v5 pin this for ESD Hi-Pilot).
   The buttons Calculate, Size PRV, Check, Estimate, Select Plate, Clear go from sight: the old button stays in a closed pane with `rp-skip`, so tests and help recipes can press it. There is no row "Recalculate" anywhere. A page of this list no longer marks old results: it has none.
   Live: `aga3 choke chokeflow mcfshr turbmeter sep seprate sephand heater vessel tank pumpsz arc aircomp flare prv flamearr gascalc fluid gensz cablesz vdrop elec analogsig oilgas solgor casing bottomsup chem pipesz esdhi esdlo liquidline`. The others are live already.
2. **Two layouts for small pages.** *One calculator* (A): `.wts-io`, inputs 348 px left in one card with small headings and folds, results in columns of 300 px right (`frame-aga3.js`). *Several small calculators* (B): one card each, inputs left and result right inside it, cards two abreast (`.wts-out--col` on the page). A small heading inside a card (`.fg-head`, 11 px, orange) does not split the report section.
   No tabs. **A bar only when the page has *Take from*, *Send to*, *Import* or a tool of its own**: column "Bar" of the tables; "–" = none. Room without a bar 826 / 646, with a bar 778 / 598; a hub page 32 less.
3. **Take from ▾** (register and box from 6.3, 3.12). Sources read `WTS_state.*`, `WTS_lastCalc` and the last Test Data Sheet period; the present `_importFromWTS`, `WTS_flowlineUseHeat`, `WTS_h2sUseAOF` become sources. Each lane registers the sources of its pages. All sources of a page stand in the list; one without a result is greyed and says why.

   | Page | Takes from |
   |---|---|
   | flowline, lineheat, hydrate, cheminj, pipelife, esdhi, esdlo, liquidline | Well Test Simulator (steady), Test Data Sheet period, and each other |
   | aga3, orifice, oilgas | each other: run, plate, gravity, pressure; shrinkage from MCF & Shrinkage |
   | choke, chokeflow, chokeperf | each other, simulator |
   | seprate, sephand | each other's vessel and conditions; rates from Oil & Gas Rate |
   | flare, flareghg, dispersion | rate from Oil & Gas Rate, heating value and weight from Flare Emissions, tip and wind from each other |
   | tank (rate, weight) | volumes of its own tank cards |
4. **Metric pressure as kPa, bar or MPa.** One row in the Units panel, only in Metric, `wtspref_metric_pressure`. It swaps factor and label of `pressure`, `pressureA`, `pressureG` the way the Sm³ basis does. Quantities that contain a pressure (gradient, compressibility, productivity) stay in kPa with their unit written.
   Every page that writes "kPa" by hand must go through `_uFmt` first: Dual Choke, PRV, Orifice, AGA-3, Sampling QC, Meter Proving, Gas Calculations, Gas PVT, Gas Deliverability, Gas Lift, Well Kill, Flowline, Chemical & Dosage, Integrity, Build-up, Chemical Injection. Each lane corrects its own pages, Wave 0 takes Gas Deliverability, Gas Lift and Build-up. The row is switched on at integration, when the sweep over all pages finds no other pressure unit; if one page is not ready, the row stays out of the release.
5. **Fields that store °C, m, m/s** (Separator Handling, Heater, Pump Sizing, Flame Arrestor, Flare, Cable, Voltage Drop): `WTS_units.tagInput(id, cat, {stored:'degC'})`. Inside a calculation the field gives the stored unit, on the screen the unit of the header. Saved values do not change (owner question 4).
6. **Paste into a table**: `WTS_ui.pasteGrid(table)`: tab, semicolon or space, from the focused cell to the right and down (model: `_pasteBlock` of the Test Data Sheet). For Meter Proving, Sampling QC.
7. **Verdict lines** ✓ ⚠ ✗ 12.5 px on all pages; ⚠ and ✗ first and open, passed ones as "8 checks passed ▸" (a fold, so in the report). Critical flow keeps the neutral colour of the fault release.
8. **Strip or answers** as named; every strip is *simple*; cells in the common order (3.5); the reservoir pressure or the shut-in pressure first. Answers directly under strip or bar, at most seven.

The heights below were measured by the audits with a header of 44 to 48 px; here the header takes 52, so check with `ui-check` where the margin is under 10 px.

### 5.1 Metering and rates · lane M · audits `metering.md`, `process-flare-utilities.md`

| Page | Layout, tabs | Bar | Answers; changes | Screens 1440 / 1280 now → then |
|---|---|---|---|---|
| **AGA-3** `aga3` | A. Readings (`a_dP a_Ps a_Tf a_oD`), Meter run (`a_pD a_tap`), Gas (`a_SG a_CO2 a_H2S a_N2`), folds *Z and gas constants* (`a_sgb a_pc a_mu a_k a_Z`; a typed Z shows yellow), *Site and base* | Take from ▾ (Plate Selection) · Send to ▾ (PRiSM) · More ▾ (Copy factors) | the page's own Export CSV and Print Report go | 2.93 / 4.51 → 1 / 1 (*measured*: 543 px) |
| **Orifice** `orifice` | A. Target and run, DP transmitter, Gas, fold | Take from ▾ (AGA-3: run) · Send to ▾ (AGA-3: this plate) | chart axes from 0; a press on a plate row offers it to AGA-3 | 2.14 / 3.02 → 1 / 1 |
| **Dual Choke** `choke` | hub; A. Pressures, Chokes, Fluid (type first), fold Site | Take from ▾ | controlling choke and rate first; "provisional" as a chip, its text stays in view | 1.53 / 2.63 → 1 / 1 |
| **Choke Flow Rates** `chokeflow` | hub; A with Gas and Oil groups; coefficient table in its own box with the bean in use marked | Take from ▾ | two results stay apart: an error in one does not empty the other | 2.16 / 3.52 → 1 / 1 |
| **Choke Performance** `chokeperf` | hub; A. Bean and pressures, Gas or GLR, Bean-up, fold | Take from ▾ | the four echoed inputs in one line | 2.22 / 3.28 → 1 / 1 |
| **Choke Conversions** `chokecnv` | hub; as today | – | a press on a table row fills the fields | 1 / 1.15 → 1 / 1 |
| **MCF & Shrinkage** `mcfshr` | A | Send to ▾ (Oil & Gas Rate: shrinkage) | – | 1 / 1.52 → 1 / 1 |
| **Turbine Meter** `turbmeter` | A | – | card "Hard stops" becomes three check lines in the result, the worst one in the title | 1.48 / 2.63 → 1 / 1 |
| **Meter Proving** `proving` | tabs **Prover runs** (`runs`) · **Ticket volume** (`ticket`) · **Oil rate chain** (`chain`) · **Uncertainty** (`unc`) | Import ▾ (Paste a table…) · `+ Run` · Take from ▾ (Oil & Gas Rate) · More ▾ (Clear runs, Example) | Meter factor, Repeatability, Change, Net std volume, Net oil. Runs 7 to 10 show when 6 is used; Enter goes down, Tab right; empty runs are not in the report, as today | 3.72 / 6.93 → 1 per tab |
| **Sampling & GOR QC** `sepqc` | tabs **Rates and GOR** (`rates`) · **Sample bottles** (`bottles`) · **Uncertainty** (`unc`) · **Multiphase meter** (`mpfm`) | Import ▾ (Paste a table…) · Take from ▾ (AGA-3, Meter Proving) · Send to ▾ (Nodal Analysis: GOR) | Gas rate corrected, GOR corrected, Recombine at, Bottles 4 of 4; `#sq_unc` split in two boxes | 3.82 / 7.69 → 1 per tab |
| **Oil & Gas Rate** `oilgas` | A. Oil reading, Gas reading, Set once per test | `Next reading` (Current → Previous, empties Current) · Take from ▾ · Send to ▾ (PRiSM) | Oil, Gas, GOR, CGR; no list of readings here: the Test Data Sheet does that; rates with one decimal | 2.07 / 3.75 → 1 / 1 |
| **Solution GOR** `solgor` | A | – | two labels no longer cut to the same text | 1.01 / 1.70 → 1 / 1 |

> **Record, M1 (release 6.6).** Built: `orifice`, `mcfshr`, `solgor`, `oilgas`, `proving`, `sepqc`; tests `metering66.test.js` (MT1 to MT6). Different from the table: the plate table of `orifice` stands under the two boxes with all columns where there is room (1440), else with five columns beside the chart (1280); *Take from* of `oilgas` also has MCF & Shrinkage, Meter Proving, the Test Data Sheet and the simulator; `proving` sends its factor to `oilgas`; the correction of the gas rate has its own tile on `sepqc`, and `#sq_unc` stays one box in the report while its lines stand on two tabs. At 1280x720 the closed line *Method and limits* slides in the column of the results on `orifice`, `proving` (ticket) and `sepqc` (rates).
> New helper `48-calc-gridpaste.js` (`WTS_gridPaste`): a pasted block or a text file into a table of fields, with its heading in any order, its units and the row number in front; what is not understood is refused or named. Use it in place of `pasteGrid` where people paste from other sheets.
> Repairs after the check (tests MT7 to MT12). A pasted line of averages, totals or limits is no row and is named; a list column that is missing gets its value from `guess` and the message says so. The same file holds what the pages share: `write` / `offer` (values with an Undo that a second press does not take away, step by step back), `closed` (the closed line of a fold says only what matters), `aside` (a line that is always there is a fold, no ⚠ on the tab), `lists`, `wrong` (✗ on the tab of a field that is not right). `_errLines` in the host: the error lines of Solution GOR, Oil & Gas Rate and MCF & Shrinkage mark their field and lead to it.

Hub order and routes stay (sidebar-nav pins them); no new names for the choke pages. Tests that move: as listed in the audits (section 9 / 8): `calc-g1`, `calc-f462-metering`, `calc-f48-metering`, `calc-orifice`, `calc-proving`, `calc-sepqc`, `uncert-page`, `v3-ux`, `calc-f481-metering`, help recipes that press a Calculate button.

### 5.2 Flowlines and safety · lane F · audit `flowlines-safety.md`

| Page | Tabs (id) | Bar | Strip; answers | Changes | Screens → |
|---|---|---|---|---|---|
| **Flowline Pressure Drop** `flowline` | **Well line** (`well`) · **Flare line** (`flare`) · **Fluid and heat** (`fluid`) | Take from ▾ · Send to ▾ (Line Heat Loss) · More ▾ | WHP `fl_pwh` · Gas `fl_qg` · Oil `fl_qo` · Water `fl_qw` · T choke `fl_t0` (after the choke) · Sep P `fl_psep` · Arrival T `fl_t1`; P after choke, Choke, Line pressure drop, Highest erosional ratio, Flare header P, Checks | segments: filled rows + *Add segment*; result table short with *Columns ▾*; chart as a switch Line only / With choke / With flare; heat loss greyed with the reason unless coupled | 7.27 / 9.6 → 1 / 1 |
| **Line Heat Loss** `lineheat` | **Line and result** (`line`) · **Fluid and surroundings** (`fluid`) | Take from ▾ · Send to ▾ (Flowline, Hydrate Management) | `lh_p0 lh_t0` Gas, Oil, Water, `lh_tair lh_wind`; Arrival T, T after last choke, Arrival P, Smallest hydrate margin | chart 250 / 150 px | 3.33 / 5.25 → 1 / 1 |
| **Hydrate** `hydrate` | none | Take from ▾ · Send to ▾ (Chemical Injection) | Gas, Free water, Gas SG, Margin, Inhibitor ▾; Governing point, Hydrate T, Recommended, Set now, State | one row per point with input and result side by side; two state columns (without, with inhibitor); `=` sets the recommended rate; upstream fields of rows 2 to 4 out of sight (ids stay) | 2.14 / 2.94 → 1 / 1 |
| **Chemical Injection** `cheminj` | **Stream and spread** (`stream`) · **Hydrate check** (`hydrate`) · **Lines** (`lines`, opens first) · **Pump** (`pump`) · **Summary** (`summary`) | Take from ▾ (Simulator, Well Schematic: injection depth) · More ▾ (Background: nine ⓘ) | SITHP `cj_sithp` · WHP `cj_fwhp` · WHT `cj_fwht` · Gas `cj_qg` · Water `cj_qw` · P choke `cj_pck` (after the choke) · Sep P `cj_psep` · Air T `cj_tamb`; one chip per line | one `.rbox#cj_rb_line_n` per line with its parts on two tabs; charts 270 / 190 px | 8.95 / 12.89 → 1 / 1 |
| **Pipe Service Life** `pipelife` | **Life** (`life`) · **Pipe data** (`pipe`) | Take from ▾ (Simulator) | Gas, Oil, Water, Sand, Gas SG, Oil SG; Limiting segment, Shortest life, Status | measured wall and life in one row; status names the check: LIFE, PRESSURE, VELOCITY, OK | 2.56 / 3.53 → 1 / 1 |
| **ESD Hi-Pilot**, **Lo-Pilot** `esdhi esdlo` | hub; A | Take from ▾ · `Reset to preset` | – | the set point first in the result; drawing 150 / 130 px under the result; echoes of inputs closed but in the report | 2.1 / 2.88, 2.12 / 3.53 → 1 / 1 |
| **Liquid Line / RO** `liquidline` | A | Take from ▾ | – | verdict sentence on top; the four fields without effect under "Recorded only, not in the calculation" | 1.65 / 2.7 → 1 / 1 |
| **H2S Safety** `h2sroe` | B, three columns | Take from ▾ (Gas Deliverability: AOF) · Send to ▾ (Dispersion) | – | – | 1.65 / 2.54 → 1 / 1 |

Rule for joint tables (hydrate, pipelife): the report must still list inputs under Inputs and results under Results; `_tableItem` counts a table with fields as input. So the result cells carry `rp-skip` (3.15) and are also written into a closed table under `*_res` as today (`#wts_hydrate_summary` stays).
Tests that move: calc-flowline, flowline-flare, calc-v3-followups (no fixed width of 400 px or more in the page's own markup), cheminj-page, -info, -review, -dh, -foundation, calc-g4, calc-p7-base, safety-f462, hydrate-v5, safety-f48, calc-v3-safety, calc-v5-minors, acct-host, calc-new4, report-snapshots, report-v5.

### 5.3 Test sheet and well pages · lane T · audit `testsheet-well.md`

| Page | Tabs (id) | Bar | Strip; answers | Changes | Screens → |
|---|---|---|---|---|---|
| **Test Data Sheet** `testlog` (on top of 6.2) | **Set-up** (`setup`) · **Readings** (`readings`) · **Checks n** (`checks`) · **Programme & cost** (`cost`). Opens on Readings when there are rows, else on Set-up | Import ▾ (From a file…, Paste a table…, Historian tags…) · Columns ▾ · Send to ▾ (PRiSM, Gas Deliverability, Nodal Analysis tests) · More ▾ · `+ Reading` (main) | period and choke, Oil, Gas, Water, GOR, Cum oil and gas in one cell, Stable; a press on a period row moves them to it | see below | 3.8 / 5.3 → 1 / 1 |
| **Well Kill** `wellkill` (on top of 6.2) | **Kill sheet** (`sheet`) · **Pump schedule** (`pump`) · **Dynamic kill** (`dynamic`) · **Gradient** (`gradient`) · **Brines** (`brines`) | Take from ▾ (Well Schematic, Nodal Analysis worst case) · More ▾ | on **all five** tabs: Reservoir pressure, Kill density, Pump speed; Kill fluid, To pump, Time, Max surface P, Pump P at end, U-tube | dynamic kill has a switch "Include the dynamic kill" (`wk_dk_on`); brine table opens on "reaches the kill fluid" | 4.7 / 6.4 → 1 / 1 (kill sheet right side scrolls in its box at 1280) |
| **Casing & Tubing** `casing`, **Integrity** `integrity` | hub; integrity: **① Well & pipe · ② Load cases · ③ Limit plot · ④ Test string · ⑤ Annulus pressure · ⑥ Summary** (six ids stay) | casing: Send to ▾ (Integrity). Integrity: Take from ▾ (Casing & Tubing, Cement & Fluids: density) · Send to ▾ (Nodal Analysis: U values) · More ▾ | Governing, Burst, Triaxial, Packer force, Annulus A; a press opens the tab | every tab shows **its own** result boxes; ③ holds the limit plot; one row per load case with "every depth"; only ticked annuli as columns; casing: results right, no Calculate | 5.9 to 6.8 / 7.9 to 9.2 → 1 / 1 (② at 1280 with the one-row view) |
| **Bottoms Up** `bottomsup` | **Quick time** (`quick`) · **Circulate** (`circ`) · **Trip** (`trip`) | Take from ▾ (Nodal Analysis, Well Schematic: strings) · More ▾ | no strip: the card with rate or trip speed, direction, fluid, density, back pressure carries `data-wts-pane="circ trip"`; Pump P, BHP, ECD, Bottoms-up | sections as two small tables, filled rows + *Add*; `circ_on` keeps the meaning "in the report" | 4.1 to 5.0 → 1 / about 1.2 (*computed*) |
| **Cement & Fluids** `complfluids` | **Cement** (`cement`) · **Brine blend** (`brine`) · **Fluid rheology** (`rheo`) | tabs only | – | `cmf_rh_on` = "Include in the report" | 1.7 / 2.9 → 1 / 1 |
| **Chemical & Dosage** `chem` | as today, two cards | Send to ▾ (Chemical Injection) | – | live; dosage can be edited in the table; formulas folded | 1 / 1.4 → 1 / 1 |
| **Client & Well** `clientinfo` | four cards in two columns | `Client logo…` · More ▾ (Clear with a question) | – | session file under *Save ▾*; the two old help cards go to the help; *Save* becomes a mark "kept" | 2.2 / 3.4 → 1 / 1 |
| **Well Comparison** `wells` | **Compare** (`compare`) · **Fields and pads** (`tree`) · **Batch run** (`batch`) | `+ Well` · `Share snapshot` | – | rows with a value first, "20 results without a value ▸" (closed, in the report) | 2.4 / 3.2 → 1 / 1 |

**Test Data Sheet, Readings** (*measured* by the audit: 17 columns fit both widths, rows 27 px, ten readings and three periods end at 546 of 854 px). Grid with fixed heading and first columns, scrolls in its box; periods docked under it (22 px a row, at most five). Columns without any value start hidden; sets for separator test, clean-up, gas well; stored in the page record.
- **`+ Reading`** is the only way to a new row. Offered time = last time + last step (30 min stays 30 min; 1 h only for the second row), picked out so it can be typed over; same choke; focus on the first empty measured cell.
- **Enter goes to the next measured cell of the same reading**; hidden and calculated columns are skipped; after the last one the focus is on `+ Reading`. ↑ ↓ go within a column. Tab goes cell by cell.
- A row with nothing but the offered time and choke is grey, not stored, not counted, not printed. Once somebody types a time or a choke, the row is his and is kept (repair of T1).
- **Clear the sheet** asks nothing: the last three cleared sheets of a well wait under *More ▾* and on the empty sheet until New or Open (session store, not in project files).
- A choke that differs from the row above sets the event "choke" and says so, as the fault release does. Metric cells rounded while not in focus, exact with focus.
- Phone: one reading as a form with ‹ ›, the same rules for Enter and new rows.

Tests that move: testlog-page TP1 to TP11, testlog-fill61, -report, -handoff, testcost-ui TCU1 and TCU8, int-v55, v5-review; calc-wellkill, wk-v53 WKV3 (report with dynamic kill closed equal to the frozen page), wk-dynamic; integ-page IP1 (six tabs, ten titles in order inside `#ig_res`), int-v52, integ-tsfui, integ-apbui, integ-ctui; hydr-circ HC2, HC3, HC8, HC9, circ-take61, v53-patch; fluids-rheo FR1 to FR6; platform-multiwell, wells-tree, calcapi-batch CB1; privacy-analytics (text on Client & Well).

> **Record, lane T2 (release 6.6): Well Kill, Casing & Tubing, Integrity, Bottoms Up, Cement & Fluids, Chemical & Dosage.** Built as the rows above say, through `WTS_pageKit` (Integrity by hand on the kit: it reads and writes the well model).
> Decided on the way: Bottoms Up has answers but no strip; the fields that Circulate and Trip share stand on top of both tabs. The answer of Trip is called "Trip EMW". `circ_on` and `cmf_rh_on` only say "in the report"; the tabs always show their numbers. The word "Open" behind the headings "Circulation hydraulics" and "Fluid Rheology" stays in the report, because it was printed there (equal fingerprint).
> Integrity: "Every depth" is a view; the report always holds the whole tables. The search box gets the fields of the closed tabs from `WTS_calcRegistry.integrity.find()`. Page check: `oldTabs` in `_ui63-cases.js` opens the same tab on the old page.
> **Repair of lane T2.** An error stands on the tab whose fields it names, that tab gets ✗ and the answers show "—" (`after` of the page sets `data-wts-pane` on `.val-error`; the line of the phone counts the errors of the open tab only). Every take of these pages has Undo (`_undoable` in `48-calc-wellkill.js`), lines that are removed come back together while their message stands (`WTS_integrity_page.removed`, `_chemGone`). Bottoms Up: `RULES` and `_hints` in `49-calc-circ.js` say which field may be empty and what empty stands for. Integrity: `_hi` holds the upper limits (densities and gradients below 30 as in the engine, packer not under the deepest string, bore not wider than the casing); a stored value outside is named on Well & pipe. Entries that count for nothing in the kind of their step are pale and said under the steps. Tests: `well-repair66.test.js` WR1 to WR10.

### 5.4 Live data · lane V · audit `livedata.md`

The line of values here is **answers**, read only: the values come from the well.

| Page | Tabs (id) | Bar at the right | Changes | Screens → |
|---|---|---|---|---|
| **Mini WellOS** `wellos` | **Live** (`live`) · **Trends** (`trends`) · **Meter** (`meter`, with a spread or orifice) · **Alarms n** (`alarms`) · **Logging** (`logging`) · **All values** (`all`) | `● Modbus · online ▾` (source, devices, pause or speed) · `⛶ Viewer` · Send to ▾ (PRiSM: this window) · More ▾ | only linked tiles, one row of 40 px, alarm colour; schematic left, alarms and meter card right, trend under it; one meter form for spread and orifice with the rate beside the fields; brand line, doubled links and "Live variables" on the page go | 5.6 / 7.9 → 1 / 1 (1440 *measured*) |
| **Modbus** `modbus` | **Devices** (`devices`) · **Tags** (`tags`) · **Alarm limits** (`alarms`) · **Logging** (`logging`) · **Test & write** (`write`) · **Demo device** (`sim`) · **Bridge help** (`bridge`) | `● online ▾` · `+ Add ▾` (template, device, tag, demo) · Import ▾ (JSON, tags CSV) · More ▾ · `Mini WellOS →` | one table `#mbc_tagtable` with three column sets by CSS, name column fixed; template as a dialog of at most 640 px; first visit: three cards (template, device, demo) | 4.6 to 6.5 / 7.0 → 1 / 1 |
| **Historian** `historian` | **Trend** (`trend`) · **Table** (`table`) · **Restore** (`restore`) · **Storage** (`storage`) | ranges (switch, short form a list) · `● Live` · `Tags 2 of 53 ▾` (search, groups by source) · More ▾; its files under *PDF ▾* | chart to the lower edge (660 px, today 340); first choice WHP, gas rate, tank P | 10.6 / 14.3 → 1 / 1 |

Viewer: `+ Add tile` puts the new tile first with an unused tag. Live values on the Modbus page still start by a press, because starting also records. Unit of a tile: gas rate as today; other display units later.
Tests that move: livedata-sgt LS9a (based on a frozen page: new base on purpose), LS9b, LS11, LS17 to LS19, livedata-v567, -wosv, -orf566, -gu568, -f48, -f481, -st6, -units564, modbus-wellos, modbus-bridge-install, historian, historian-xlsx, phone-polish48; app rules of the Viewer.

### 5.5 Process, flare, fluids, electrical · lane P · audit `process-flare-utilities.md`

| Page | Layout | Bar | Notable | Screens → |
|---|---|---|---|---|
| **Separator Handling** `sephand` | tabs **Vessel** (`vessel`) · **Outlets and valves** (`outlets`) · **± 20 %** (`sens`); strip Gas `sh_qg` · Oil `sh_qo` · BS&W `sh_bsw` · Pressure `sh_p` · Downstream `sh_pd` · Temperature `sh_t` | Take from ▾ (Oil & Gas Rate, Separator Rating) | the verdict is the **first answer**; each ✗ said once, with its cure under it | 6.21 / 11.29 → 1 / 1 to 1.1 |
| **Flare Simulation** `flare` | tabs **Radiation** (`rad`) · **Noise** (`noise`); inputs 300, drawing, table 340 | switch 3D / Side / Plan · `Site drawing…` · Take from ▾ (Oil & Gas Rate, Flare Emissions, Dispersion) · More ▾ | answers: Heat release, Flame, 500 Btu at grade, 85 dBA, Exit Mach; one drawing at a time to the free height, both drawn before a report; live with 150 ms wait; wheel zooms only after a press in the drawing | 3.94 / 5.36 → 1 / 1 |
| **PRV / Relief** `prv` | tabs **Gas / vapour** · **Steam** · **Liquid** · **Inlet line** (`gas steam liquid inlet`) | tabs only | the four panes of the fault release (its `data-pane` numbers stay, the kit's tab list is put on top of them and carries `el`); orifice letter in the title | 1.78 / 2.37 → 1 / 1 |
| **Separator Rating** `seprate` | A | Take from ▾ (Handling, Oil & Gas Rate) | title "FAIL: retention 2.41 of 3 min" | 1.82 / 3.33 → 1 / 1 |
| **Dispersion** `dispersion` | A, limits as a fold, table folded | Take from ▾ (Flare Emissions, H2S Safety, Flare) | answers: SO2 and H2S maximum, worst limit; "Screening only" as one ⚠ line in view | 2.42 / 3.36 → 1 / 1 |
| **Flare Emissions** `flareghg` | A, gas list four per row, running total in the heading | Take from ▾ (Oil & Gas Rate) · Send to ▾ (Dispersion) | – | 1.82 / 3.69 → 1 / 1 |
| **Gas PVT** `gaspvt`, **Scale** `scale` | A, long tables folded, chart open | – | Z and properties first; conditions above the ions | 3.06 / 4.10, 3.35 / 4.55 → 1 / 1 |
| **Tank** `tank` | B, five cards | – | small `start` `end` `weigh` buttons at each volume hand it to the rate and weight cards | 2.16 / 3.39 → 1 / 1 |
| **Gas Calculations** `gascalc`, **Fluid Properties** `fluid`, **Vessel** `vessel`, **Electrical & Pumps** `elec` | B; the three panes of Fluid Properties stand open beside each other | – | – | → 1 / 1 |
| **Heater, Pump Sizing, Flame Arrestor, Cable, Voltage Drop, Generator** `heater pumpsz flamearr cablesz vdrop gensz` | A | – | cable: the first size that fits ± 3 | 1.1 to 1.7 / 1.7 to 3.0 → 1 / 1 |
| **Pipe Sizing** `pipesz` (on top of 6.2) | two halves: pipe size, erosional velocity | Send to ▾ (Flowline: this size) | – | 1.81 / 3.36 → 1 / 1 |
| **Unit Conversions** `units` | as today | – | a press on a reference row copies the value | 1 / 1.16 → 1 / 1 |
| **Separator Retention, ARC, Air Compressor, Analog Signal** `sep arc aircomp analogsig` | unchanged, only live | – | | 1 / 1.24 to 1.54 → 1 / 1 |
| **Help, Privacy, Release notes** | text pages, scroll | – | header and menu only | – |

> **Record, P1 (release 6.6).** Built: `sephand`, `seprate`, `sep`, `flare`, `prv`, `dispersion`, `flareghg`, `flamearr`, `heater`, all in `48-calc-pk-process.js` (`WTS_processForms`; the last line of each render function calls it, without the file the page looks as before). Tests: `tests/process66.test.js` (PF1 to PF11). Different from the table above: the tiles of Separator Handling say Verdict, Gas velocity, Oil and Water retention, Slug volume and Outlets; the four parts of Pressure Relief keep their own `.tab-btn` for the saved page under the tabs of the kit, and a part that was only looked at is not in the report; the drawing of the flare stands beside its table; Separator Retention has fields left and result right as well.

Host functions of `casing`, `bottomsup`, `chem`, `clientinfo` are written by this lane after the tables of 5.3, because the host file has one owner at a time (7.3). Tests that move: audit section 8.

### 5.6 Guide for the lanes: a page through the frame (as built, release 6.6)

> **Record, W0 (release 6.6).** Chapter 5 is written as "release 6.4"; its pages are those of 6.6. Built: `48-calc-pagekit.js` (`WTS_pageKit`), fields with a stored unit in `22-units.js`, `pasteGrid`, the page check for such pages, and three complete models: AGA-3 (`aga3`, layout A), Tank (`tank`, layout B), Flowline (`flowline`, tabs). Tests: `tests/ui-pagekit.test.js` (PK1 to PK10).
> Different from 5.0: there is no host list `__LIVE`; a page says `live` in its own table. `pasteGrid` stands in `WTS_pageKit`, not in `WTS_ui`. bar and MPa in Metric (item 4) are not part of 6.6. The help topics of 6.3 are written by the lanes with their pages: a `data-help` key without a topic goes one level up, so nothing is empty before.

**What the frame does.** A page draws itself as it always did. Its last line gives the drawing and a table to `WTS_pageKit.mount()`. The frame *moves* the fields, labels, buttons and result boxes that stand there into the new form. It writes none of them again: ids, labels, listeners, unit tags, autosave and the rows of the report stay. Without the file the page looks as before.
It does by itself, with nothing in the table: one-line fields · unit buttons · report under the old headings (`WTS_rpOrder`) · the old Calculate buttons out of sight · Enter, Esc, first press marks the number · ✗ and ⚠ lines first and open, "✓ n checks passed" as a fold · "Notes …" as the fold *Method and limits* (one with a ⚠ in it stays open) · tables in boxes that slide sideways · an error list whose lines lead to their field · charts at the free height · a result column that slides in its own box where even the smallest charts do not fit · phone and tablet forms.

```js
// host page: the last lines of its render function (after loadInputs)          plug-in page: at the end of render, BEFORE its first calculation
if(window.WTS_pageKit) window.WTS_pageKit.mount('tank', body, { … });         if (G.WTS_pageKit && root) G.WTS_pageKit.mount('flowline', root, FORM);
```

**The table.** Every key may be left out.

| Key | What it says |
|---|---|
| `form` | `'A'` one calculator: fields left, results right (default) · `'B'` several small calculators: one card each, fields left and result right inside it, two abreast (`cols: 3` for three) |
| `live` | `[['calcAGA3','a_res'], …]`: function and result box. The page then calculates by itself: once when it opens (nothing is written, it does not count as calculated), then once per finished entry; in form B only the card of the entry. Leave it out for a page that has its own `change` listener (all plug-in pages) and give `res: ['fl_res']` instead |
| `wait` | ms to wait before a live calculation (Flare: 150) |
| `tabs` | `[{id, label, title, help}]`; `help` is the id when it is missing. `start`: tab of the first visit. `onTab(id, F)` |
| `left` | list, from top to bottom: `{head, ids:[…]}` a small heading with fields · `{fold:'Site and base', key, ids, mark:['a_Z'], open}` rarely changed fields (the closed line shows the values, yellow while a field of `mark` is filled) · `{card:'Segments: Choke'}` a whole card of the old page, by the beginning of its title. Each item may have `tab`, `help`, `btn:'#a_usez'` (a button of the old page that belongs to these fields), `cols: 2` (two columns of fields where they fit), `box: true` (begin a new card). Only for `card`: `add:'Add segment'` (blank rows out of sight behind "+ Add segment"), `paste: true` with `what:'segments'`, `note:'About these values'` (its explaining text as a fold), `side:'right'` (stands over the results), `fw`, `uw` (width of field and unit), `vh: true` (title not shown), `line: false` (keep its fields as they are) |
| `right` | order of the result boxes on the screen, by the beginning of their titles: `{well: ['Line Summary', {box:'Segments: Choke', wide:true}], flare: […]}`, or `{'*': […]}` on a page without tabs. The report keeps its order. Without `right` the boxes flow in columns of 300 px. A box that is not named stands on the first tab, last |
| `tables` | `[{box, cols:[0,6,7]}]` columns of a long result table that stand at first, "All 15 columns" beside its title · `{box, tall:true}` it slides in the height that is left |
| `hide` | `['Hard Stops']` an old card that goes from the screen and never was in the report (try `--compare`) |
| `echo` | `['Separator operating pressure', …]` result rows that only repeat an input: out of sight, in the report |
| `fold` | `[['Method and limits', 'Vapour Pressure Basis']]` an old card without fields (by title, or a selector) as a fold under the results |
| `strip` | `{keys:[three ids], cells:[[id, 'WHP', step], …], title}` the driving values; short names of at most ten characters, order of 3.5 |
| `answers` | `[['Gas rate', 'Gas Rate (MSCF/D)', {box, open:'tab', st: function (value, F) → 'ok'|'warn'|'bad'|null}], …]` the first text is the name, the second the beginning of the result row; or `function (F)` that gives the list of `WTS_ui.answers`. At most seven, names of at most about 15 characters |
| `now` | form A without `answers`: the result that stays in sight under the header on the phone while one types: the beginning of its row (`'Gas Rate (MMSCF/D)'`) or `function (F)` → `[name, value]`. Without it the first row of the results; `false` = none. The one number a tester came for |
| `short` | `{id: 'short name'}` where a label needs more than two lines or two labels are cut to the same text. The label itself stays |
| `rules` | `{id: [name, lowest, highest, unit word, {above, blank}]}` in the stored unit; `Infinity` = no limit, `above` = the lowest itself does not count, `blank` = may be empty. A value outside is refused in words and the one before comes back. Without a rule the `min` and `max` of the field count. Take the limits from the `validate()` list or the messages of the calculation, never invent one |
| `units` | `{ih_ti: ['temperature','degC']}` a field that stores °C, m or m/s and shows the unit of the header |
| `gate` | `[{card, on: function () {…}, why}]` a card whose fields count for nothing in the open case is pale and says why · `{ids:['tm_api'], on, why}` the same for single fields (the reason is their tooltip) |
| `checks` | function (F) → `[{st:'ok'|'warn'|'bad', text, tab, res}]`: check lines the page has only as numbers in its result; they stand among the verdict lines, not in the report |
| `bar` | `{take, send, imp, more, tools, say}`; leave `bar` out when the page has none of them ("–" in the tables above). `take: {sim: {field: name}, sheet: {field: name}, orifice: {label, hint, why, get, map}}`: `sim` (steady result of the simulator) and `sheet` (last period of the Test Data Sheet) are there, names `gas` MMSCFD, `gasM` Mscf/d, `oil`, `water`, `whp`, `wht`, `psep`, for `sim` also `p2 t2 tarr sg api bean`, for `sheet` also `tsep`; any other source gives `get()` → its values in Field units or null, and `map: {field here: name or function}`. `WTS_pageKit.saved('orifice')` gives the fields another page has stored. `send: [{to:'lineheat', label, hint, map: {field there: '#field here' or function (F)}}]` opens that page and asks there; `{label, hint, why, run}` does what you like. `imp` and `more`: functions that give rows of `WTS_ui.menu`. `tools: [{id, label, brief, title, main, run}]` |
| `dialogs` | `{prism: {from:'#a_prism_host', title}}` a part of the old page in a box over it, opened with `F.open('prism')` from a menu row |
| `give` | `[{row:'Fluid Volume', res, items:[{label, title, id, value: function (box id)}]}]` small buttons under a result row that write its value (stored unit) into a field |
| `card`, `cards` | only form B. `cards: ['Gas Velocity', …]` the order of the cards; `card: {'Gas Velocity': {left:[…], help}}` heads and folds inside one |
| `keep` | `['#gv_usez']` buttons of the old page that stay in sight under the fields of their card (form B; in form A use `btn`) |
| `width`, `out`, `uw`, `columns`, `chartMin`, `chartMax`, `help`, `after(F)` | width of the left side ('348px'), least width of the right side, width of the units, `false` = results in one column, limits of the chart height (170, 460), help key of the page, a function after each drawing of the results |

`F`, which the functions get (also `WTS_pageKit.get(route)`): `F.val(row, box)` text of a result row · `F.count` {bad, warn, ok} verdict lines · `F.tab(id)` · `F.open(dialog)` · `F.run()` calculate · `F.after()` dress the results again · `F.panes` the tab list · `F.lost` fields the table does not name (must be empty; they stand in a card of their own, so nothing is lost).

**Three models.** AGA-3 (`renderAGA3` in the host): 16 lines, layout A, two folds, rules, a source of its own, PRiSM in a box. Tank (`renderTank`): 5 lines, layout B, `give`. Flowline (`FORM` in `49-calc-flowline.js`): tabs, strip, answers by function, tables with rows to add, short tables, a chart with a switch.

**What a lane writes by hand**
1. *Charts.* Where the page draws: `WTS_pageKit.chart(canvas, function (c) { drawLineChart(c, series, options); })` in place of `drawLineChart(canvas, series, options)`. The canvas gets the size of its box and is drawn again when that changes. Without a frame it is drawn as before.
2. *A choice of what a chart shows* (Flowline: Line only, With choke, With flare). The report takes the canvas it always took. So the picture one looks at is a second canvas in an `rp-skip` box, and the one of the report is drawn beside it, closed (`_drawView` in `49-calc-flowline.js`).
3. *A joint table* (fields and results in one row), a drawing (SVG, 3D), a switch in the bar: `after(F)` and the page's own code; see 5.2, rule for joint tables.
4. *Values for `give` and `take`* that stand only in a text: the calculation keeps them (`_tankKeep`, `WTS_state.<route>`). A calculation is not changed for it, only what it leaves behind.
5. *Help*: topics `48-calc-help-t-<route>.js` (6.1), a block in `tests/_help63-keys.js`, the route out of `_help63-open.js`.

**A page in five commands** (`S` = the scratch folder, `O` = the old page)
```bash
bash $S/w4/rebuild.sh $PWD 9                                                                       # 9 = plug-in files; a change of the host page alone needs it too (www, user guide)
bash $S/slot.sh node prism-build/ui-check.js --compare --old $O --route turbmeter                  # report, tables, saved values, project file: equal
bash $S/slot.sh node prism-build/ui-check.js --layout --keys --access --tasks --app --route turbmeter --shots $S/v66w/<lane>/shots
bash $S/slot.sh node prism-build/accept-test.js --html --integration --file ui-pagekit.test.js     # and every test file that names the route: grep -l "'turbmeter'\|calcTurbMeter" prism-build/tests/*.test.js
node prism-build/smoke-test.js && node prism-build/rebuild-check.js
```
In `tests/_ui63-cases.js` the route gets `kit: true`; in `_ui63-allowed.js` one line for `page.` (what stands on the page is the new form) and, with a chart, one for its size; in `_ui63-limits.js` its limits become 1 and its lines under `known` go. Anything else that differs means the table or the page is wrong. A page with `live` is compared after a press of Calculate on both sides by itself.

**Traps**
- The old card that held fields *and* result stays around both (`.pgk-bare`), because the report files loose lines of a result under its heading. Do not take it apart by hand.
- No field with an id inside a `*_res` box, no result row in a card of fields (3.7).
- `order` in CSS moves a box on the screen only. Do not change the order in which a calculation writes its boxes.
- A field whose id is written wrong in the table is not lost: it stands in a card of its own and the console names it. `ui-check --layout` fails on it ("frame").
- A test that writes `element.value = …` outside a page event types what is on the *screen*. For a field of `units` use `WTS_units.applyCanonical(element, 20)`.
- `--compare` types by position (`second`, `edge`). Since fields stand in another order, `edge` empties another field: skip it and enter the case by name (`PERF(calc, {id: value})`). Fields of a strip and of `units` go into `free`.
- A test that builds its own frame out of the page, or checks the marks of the page as it draws itself, opens it with `bare()` of `tests/_ui63-frame.js`; every other test opens the page with its frame. Tests that sweep over all pages (`report-snapshots`, `host-faults-stale`, `calc-v3-logic`, `ui-dashboard`) are run for every page with `live`: such a page has its result without a press, so a test that counts presses or captured pages changes on purpose.
- With `units`, `units-typed-sweep.test.js` gets one line for the new stored unit in `independent()` (°C is there; m, m/s: the factor table knows them once the first `if` looks at the stored unit). With `live`, `units-f47.test.js` (UA10) sees the results on opening: field units that belong in a Metric result go into its list with a reason; one that does not belong is a fault of the page. At 007e003 two of its neighbours fail without 6.6: UA10 for `wellperf` and UTS2 for `welldyn wd_psep`.
- A row of a table that a script fills shows itself after the next `change`. A page that restores rows by itself calls `F.after()`.
- Answers longer than their tile are cut on a tablet, where nobody has a tooltip: short names.
- Tests of the kit itself (`ui-strip`, `ui-panes`, …) build their frame on Flowline without this one (`tests/_ui63-frame.js`, `go`).

> **Record, lane P2 (release 6.6).** Fluid Properties, Gas PVT, Scale, Vessel, Pump Sizing, ARC Valve, Air Compressor, Generator, Cable, Voltage Drop, Electrical & Pumps and Analog Signal go from the table of the frame; the tables stand in `48-calc-pk-utilities.js` (`WTS_utilityForms.<route>`), one line at the end of each render function calls them. Tests: `tests/utilities66.test.js` (UT1 to UT8).
> Different from 5.5: ARC, Air Compressor and Analog Signal have the frame too (fields left, result and guide right) and not only the live result. Fluid Properties: with the tabs gone the report would hold what nobody used, so a calculator with typical values says "typical values, not in the report"; an own value or a press on these words puts it in. Unit Conversions keeps its form: a press on a row of the reference copies the number, an emptied field gets its number back.
> Pump Sizing, Cable, Voltage Drop: heads, lengths and temperatures stand in the unit of the header and are stored in m and °C; the heads of the result read "781.7 ft (238.3 m)" in Field units on the screen and in m in the report. Fields that count for nothing in the calculation (temperature of Pump Sizing with other liquids than water, API gravity of the ARC valve) are pale and say so.
>
> **Record, lane P2, repair after the checks (release 6.6).** Tests: `tests/utilities-repair66.test.js` (UR1 to UR11).
> Pages with several calculators (Fluid Properties, Vessel, Electrical & Pumps): the report holds the used ones (`reportCards`). An own value or a finished entry counts; a press on "typical values, not in the report" too, and "take out of the report" takes it back. The press is kept with the well (`wts_report_cards`, only when there is one). Generator: the list of motors is saved after ×, + Add motor and Undo; Undo brings one motor back and leaves the others.
> Numbers the units layer wrote for a value entered in the other system stand with two decimals, small ones with four figures (`neat`); the stored value is exact, and a number typed in the shown unit stays as typed.
> Engineering corrections, in the render and calculation functions of the pages, so that report and page say the same: Voltage Drop names a current the cable cannot carry; Vessel names the allowable stress of the two usual steels, a stress above them and the limit of the head formula; Pump Sizing compares the vapour pressure with that of water and of oil from a vessel, says a negative or small NPSH and the speed, and takes the site pressure; ARC Valve gives no size when nothing flows back and names the speed of the normal flow; motor current is for kW from the supply; Air Compressor changes the type above 350 psig; Generator makes sure of the running kW at power factor 0.8, starts motors at 0.8 at most and names the rated current of the set; Cable Sizing says what to do when no cable fits; Fluid Properties opens with 200 °F and names entries outside the data of the correlation.

---------------------------------------------------------------------------------------------------------------------------------------------------
## 6. Help
---------------------------------------------------------------------------------------------------------------------------------------------------

> **Record, lane H (release 6.3).** Built: `49-calc-help-dock.js` (`WTS_help.dock` = open, close, isOpen, topic, toggle, secs, card; `WTS_help.resolve()` says which topic belongs to what is open), topics in `49-calc-help.js` (`topicOf`; `topics[]`, several rows `label~id~kind~default~text`), the start topics and ten pages: AGA-3, Oil & Gas Rate, MCF & Shrinkage, Choke Flow Rates, Dual Choke, Choke Conversions, Solution GOR, Bottoms Up Time, Separator Retention, Unit Conversions. All other pages show their present guide whole, the part that fits the open tab first.
> Different from the plan: (a) `WTS_help.open()` opens the panel, `openPage()` the Help page; (b) width `clamp(320px, 100vw - 700px, 400px)`, because three pages overflowed at 1024 with - 480; (c) the CSS of the panel stands in its own file; below 760 px page width `.main.is-helped` puts the cards in one column; (d) which part belongs to which tab stands in tables in the dock file (OVER, BYNAME, WHERE, STEP, CARD3), because the pages keep their old tabs in 6.3: a rebuilt page gives its tabs a `data-help` instead, so 6.5 tests 1 to 3 start with the first rebuilt module (`tests/_help63-keys.js` and `_help63-open.js` do not exist yet); (e) the topics use kind letters `H.TOPIC_UNITS`; three were added: w small liquid rate, D liquid density, S trip speed; (f) over a modal dialog and in full screen the panel is a second modal dialog; (g) the pages of the fault lanes (Test Data Sheet, Well Performance family, Well Dynamics, Build-up, Integrity, PRiSM) were left out of the ten.
> Caps of `help-content.test.js`, measured need: text 441.62 → 521 kB, packed 153.95 → 179.9 kB, `49-calc-help.js` 47.7 → 58 kB, dock file 37.5 (new), print 15.9, overview 11.45, topic files 15.4 / 29.3 / 6.6 / 5.25 kB.
>
> **Record, lane H, repair after the check.** (h) The values an example replaced are kept per well and page on the device (`wtspref_help_ex`). `WTS_ui.settle(true)` now says `wts:page-leave` before a page or a well is left (the unit switch calls `settle('units')` and does not): the panel puts them back first, so autosave, Quick Report, results and the parked well never keep an example. An example the user changed is their work and stays; the button still has the values of before. After a stop of the app they go back when the page opens. (i) A topic opened by hand stays until the user goes to another step, tab, field or page. (j) The panel also hears `prism:step-changed` and `prism:tab-open`. (k) The quick start is always the first section; Well Performance opens a special part only for the steps Lift, System and Match and for the card it belongs to. (l) Over a drawer or a dialog in a window under 1,000 px the panel is the sheet from the bottom. (m) On pages without topics of their own many fields have no text yet: no line is lit there.
> Caps after it: dock file 43.6, topic files 15.8 / 29.8 / 6.65 / 5.35 kB, text 528.2 kB, packed 182.3 kB.

> **Record, lane A, help of the simulator (release 6.4).** The 16 topics of 6.2 stand in `48-calc-help-t-wts.js`; the old chapter left `48-calc-help-welltest.js`, its links live on as aliases. `data-help` stands on the tabs, the menus, the card *Rig-up*, every row of *Equipment data*, the equipment cards, the alarm list and the cushion dialog. The tests of 6.5 are `help-topics.test.js` (HT1 to HT7) with `_help63-keys.js` (one block per route), `_help63-wts.js` (states, fields and the worked examples done on the page) and `_help63-open.js` (the pages that wait). A worked example that needs test time says `check: {kind: 'flow', name}`; its flow drives the page and compares the printed numbers.
> Panel: a field in a dialog is lit too; a closed tab of a module does not count as visible. Kit: a cell of a strip that was only looked at is no entry of the user, so an example counts at once; Esc in a cell with two fields gives the focus to the button in sight.
> Size 51.5 kB (over the 45 kB of 6.4, for the lead to confirm); caps of all help text 565 kB raw, 194.7 kB packed.
>
> **Record, lane D (release 6.4), help of the Well Schematic Builder.** Built: `48-calc-help-t-schematic.js`, the 15 topics of 6.2; the old guide left `48-calc-help-production.js`, its part names live on as aliases. `data-help` stands on every tab, panel, dialog and on the buttons that open one.
> The fields of this page have data marks instead of ids. `_names()` in `49-calc-schem.js` gives each an id from its place and its mark while it is used (`wsb_r_od_in`, `wsb_w_c_shoe_2`), so the panel lights the field in use and a name pressed in the help finds it.
> Different from the plan: (a) the list of checks opens beside the drawing by itself, so the two side tabs name `drawing` until the side panel is used; when a row is picked in the drawing and its panel stands beside it, the help goes on with `row`; (b) an empty well names `quick` on the tab Drawing; (c) worked examples are done on the page by a test (`check.kind: 'flow'`), there is no button that loads them: the page has its own example wells.
> Tests 1 to 5, 7 and 8 of 6.5: `tests/help-topics.test.js` with `tests/_help63-keys.js` (what to open per route, the examples) and `tests/_help63-open.js` (all other pages; it only gets shorter). A lane adds its block to the first and takes its routes out of the second.

> **Record, lane B2 (release 6.4), repair after the two checks.** Rate data: the fit window counts in hours on the page and in days in the fit (`PRiSM_rateFitWindow` in `33`); *Analyse*, *Run fit*, *Rank models* and *Fit decline* all use it, and a decline made with another window is old. The limits of a forecast have one store (`PRiSM_dcaOpts`, `PRiSM_setDcaOpts` in `35`); panel, strip, results column and the line of the phone read it, and the drawn forecast ends at the time limit. Results are not compared with 6.2 where a window is set: there it was read as days or not at all.
> DFIT: the strip has the limits of the dialog; a closure not below the ISIP is said, not refused, as in 6.2. After a quick update (a pick, a reload) no label and no grade stand on the screen but "press Analyse", and *Analyse* is orange; report and exports keep their words of 6.2 ("Bands: stale"). Text that waits in a card stays when the panel is written again (`_held`, `_giveBack` in `59`). A record that is not the one of a DFIT gets nothing of it (test type, tp, shut-in time, rate steps); an example takes the picks of the record before away and says so. New quantity `modulus` (Mpsi, psi, MPa, GPa) in `22`. Folds on touch: two lines, cut with dots; `ui-check --layout` looks for it. Test `prism-repair64b` (RB1 to RB9).

> **Record, lane B2 (release 6.4), help of rate data and DFIT.** Built: 21 topics in `48-calc-help-t-prism.js` after the 32 of lane B1: `rta tc mb forecast`, the twelve of the DFIT, its four tools, and `dfit-rail` (new, not in 6.2: the results column of a DFIT; the column of rate data names `forecast`). `data-help` of the column follows the kind of data (`01`, `ext.railHelp`).
> Every number stands on the page: `help-prism` HP9 presses the examples as written, all seven of the DFIT, and the cases "one input changed" (height, barrier, tide, B_oi, c_f, S_wi, volume of the sandbox, range of k of the designer). HP1, HP3, HP6 and HP8 are tests 1 to 3, 5 to 7 of 6.5 for these topics.
> Beside the text: *Example ▾* of rate data has a decline of one year with a closed answer (before, the button loaded a drawdown and left rate data); a closure set by hand is shown as the closure in results, answer, gradient and copy, with what the rules found under it (the report keeps its words); Efficiency & size says that a range needs an end; the title line asks the DFIT whether its result is old.
> Written as limits, because no engine is touched (R1): the leak-off model does not read Well & rock, and the count of open holes uses 0.40 in and C_d 0.62. Caps: topic file 150.9 kB, text 742.2 / 254.5 kB, 2 kB over the 740 of 6.4.

> **Record, lane C1 (release 6.5), help of Nodal Analysis.** Built: the 40 topics of 6.2 in `48-calc-help-t-wellperf.js`; the old guide left `48-calc-help-production.js`, its part names live on as aliases, its tables left the panel (`49-calc-help-dock.js`). `data-help` stands on every tab, small tab, study, view, on the strip, the answers and the lift cards; the names are in `TOPIC`, `_viewTopic` and `_helpKeys` of `49-calc-wellperf.js`.
> Tests 1 to 5, 7 and 8 of 6.5: `help-topics.test.js` with `tests/_help63-wellperf.js` (states by example, fields, 40 examples done on the page). HT1 to HT3 share one walk over the page; `WTS_HELP_ROUTE=wellperf` runs one route.
> Beside the text: an example of the page now replaces everything of the well before it (enthalpy temperature, lists of the studies, plan, limits, cases); it asks first and Undo brings all back. Before, the numbers of a quick start were wrong after an earlier use of the page.
> Caps: topic file 117 kB (over the 45 kB of 6.4, for the lead to confirm), text 872.5 / 297 kB.
> **Record, lane T1 (release 6.6), help of the Test Data Sheet, Well Comparison and Client & Well Info.** Built: `48-calc-help-t-testlog.js` (`setup readings import checks cost handoff`) and `48-calc-help-t-wellpages.js` (`compare tree batch`, `page`); the old guides left `48-calc-help-welltest.js` and `48-calc-help-overview.js`. Different from 6.3: `import` is a topic of its own, because its two boxes lie over the page and the text on typing by keys is no help there. `criteria`, `periods`, `estimate` live on as aliases.
> Panel: the menus *Import*, *Columns*, *Send to*, *More* and both boxes name their topic. A cell of the sheet and of the cost tables gets an id made of its column while it is used (`tl_r_…`, `tc_s_…`, `tc_r_…`, one at a time), so its line is lit, and a name pressed in the help finds the cell. While the panel lies over a box of this page, the box makes room (`body:has(#help_dock.is-over)` in the page's own CSS); the same rule belongs in the kit for every `.wts-take-ov`.
> Every number stands on the page: `tests/_help63-t1.js` does the ten examples as written, that of *Readings* by the keys alone. Caps: topic files 32.4 and 12.1 kB, text + 36.3 kB raw and + 13.7 kB packed for this lane. No new picture; the old view shots of `wells` and `clientinfo` wait for the run of the lead.
> **Record, lane F1 (release 6.6), help of the flowline and safety pages.** Built: `48-calc-help-t-flowline.js` (`flowline` well, flare, fluid, strip; `lineheat` line, fluid, strip; `pipesz` page), `48-calc-help-t-hydrate.js` (`hydrate` points, strip; `pipelife` life, pipe, strip), `48-calc-help-t-cheminj.js` (stream, hydrate, lines, pump, summary, strip). The six guides left `48-calc-help-welltest.js` and `48-calc-help-safety.js`.
> Tests: a block per route in `_help63-keys.js`. `at(route)(tab, field, changes)` starts every state from the first example of the guide and types only what differs; use it for a page with many fields, one state then takes a fraction of a second. HT2 also takes the name of a table cell without its row number ("1, Elevation change, out − in (ft)").
> On the pages: the tiles of Chemical Injection name the topic of the open tab; the pump chart follows the tile (its old list is out of sight); the fields of the points table have the names one reads over the columns ("Choke → heater, P out"), for the search box and a screen reader.
> Repairs after the check (all in the pages of this lane, two in the frame). *Box of taken values*: a row is named as the page names it: `data-take` of the field, in a table the name of the row and the column ("Choke manifold to heater: choke drop at inlet"); rows with nothing on either side are left out. The last period of the Test Data Sheet also gives `p2`, the pressure behind the choke. *Line Heat Loss* takes the drop over the choke together with the wellhead pressure, and from the simulator the cooling over it too (its J-T coefficient). `WTS_rowTable.titles(root)`: the whole text of a list and of a short name as title; a field whose label is not tied to it keeps its name for a screen reader. A long list stands under its name; `label` of an option is the shorter text on the screen, its text stays for the report.
> Open: the line of a field in row 2 to 6 of a segment table is not lit (the panel knows only a number at the end of an id). No new pictures: the recipes of the shots follow the new pages, so `help-shots --check` names them as old until they are taken again.
> **Record, lane M1 (release 6.6), help of the metering pages.** 14 topics in four files: `48-calc-help-t-gasmeter.js` (AGA-3, Orifice), `-t-oilmeter.js` (Oil & Gas Rate, MCF & Shrinkage, Turbine Meter, Solution GOR), `-t-proving.js` and `-t-sepqc.js` (four each, one per tab). Their old texts left `48-calc-help-metering.js` and `48-calc-help-t-metering.js`, which keep the choke pages only. States, fields and worked examples of the tests stand in `tests/_help66-m1.js`.
> For the next lanes: a page of the frame with one topic gives that topic the name of the route and the alias `page` (the root of the frame names the route); with tabs the first topic has the name of the route as alias. A closed fold is no field in sight for the tests: `after` opens the folds. A box of the frame over the page now names the topic of the page (before, *?* in it opened the first steps). `help-content` leaves out marks inside buttons and the menus of the frame (`pgk_…`).
> On the pages: AGA-3 shows what its closed notes say about the range of the method (beta, small run, dew point) as ⚠ lines, Turbine Meter says when the highest rate is above the largest meter, when the lowest is below the range of the chosen one, and that an empty vapour pressure is an assumption.
> **Record, lane V (release 6.6), help of the live data pages.** Built: `48-calc-help-t-modbus.js` (8 topics), `-t-wellos.js` (7), `-t-historian.js` (4); the group file `48-calc-help-livedata.js` had nothing left and is gone. Different from 6.3: the template box of Modbus has a topic of its own (`modbus:template`), so an old link keeps its place; the Viewer is `wellos:viewer`, shown over the full screen with F1.
> Fields of Modbus and Historian got ids (`mbc_d_…`, `mbc_t_…_3` = third tag, `mbc_s_ mbc_p_ mbc_g_`, `hist_f_…`) and names for a screen reader ("Tag 3, HI"); nothing of them is stored, the pages stay `data-no-persist`. A field name pressed in the help brings its tab and its set of columns first (`toHelp` in `62`).
> What needs an answer of a device or of the store stands in `tests/help-livedata.test.js` (LDH1 to LDH5): it presses the quick starts and examples, reads the numbers and looks for a line of help for every mark. `_help63-keys.js` has `moves: true` for a page whose readings run on by themselves: HT5 compares its report without digits.
> Caps after the repair: files 31.6, 23.1 and 14.7 kB (21.7 before), all help text 781.1 → 828.5 kB, packed 267.7 → 283.4 kB. No new picture.

> **Record, lane V (release 6.6), repair after the check** (tests `live-repair66` LR1 to LR8). Modbus: a deleted row goes back alone, to its place; Demo device, Clear and an import are taken back as a whole, so that offer ends with the next entry (`offer`, `put`, `backTo` in `62`). The unit of a tag stands beside its limits and one can be typed ("55 bar"); marks stand on the tab with the wrong field; the search box has every column once (`find`).
> Mini WellOS: one log per well (`LOGS`, kept while the page is open); Clear and a new Start ask in the button. Until somebody chooses, the lines are the linked readings in the order of the tiles (`lines`, `picked` in `wts_wellos_ui`; the four first lines of 6.5 count as not chosen). The number beside a line is the one of the tile. The spread is drawn in the pixels of its box, readings 12 px and names 11 px in every window (`plan`, `drawFit` in `63-wellos-spread`; the drawing of 1200 units stays for wide windows and without a layout). A tile for WHT while it is linked, on the page only.
> Two words for one thing where the report keeps the old one: the count of alarms (`data-t`), the transport "Demo device (built-in simulator)" (`label` of the option), the table of the tags in the Historian (`#hist_tags_seen` for the page, `#hist_tags_table` for the report).
> **Record, lane M2 (release 6.6), help of the choke pages, the pilots, Liquid Line and H2S.** 11 topics in three files: `48-calc-help-t-choke.js` (Dual Choke, Choke Flow Rates, Choke Conversions one each, Choke Performance one per tab), `-t-esd.js` (ESD Hi-Pilot, ESD Lo-Pilot, Liquid Line / RO) and `-t-h2sroe.js` (one per card). Their old texts left `48-calc-help-metering.js`, `48-calc-help-t-metering.js` and `48-calc-help-safety.js`. States, fields and worked examples of the tests stand in `tests/_help66-m2.js`; the examples also check every number the texts give for one changed value.
> Different from 6.3: `chokeperf` has two topics, because the help opens at the tab. Found while writing and corrected on the pages: an emptied *RO Size* was judged as 58/64 without a word (now the value comes back; 0 = no orifice), the cards of H2S named one topic together, and *Hi-Pilot Setting* had its hint as its name for screen readers.
> **Record, lane P1 (release 6.6), help of the separator, flare and relief pages.** Built: `48-calc-help-t-separation.js` (`sephand` vessel, outlets, sens, strip; `seprate`; `heater`), `48-calc-help-t-flare.js` (`flare` rad, noise, drawing; `prv` gas, steam, liquid, inlet; `flamearr`), `48-calc-help-t-emissions.js` (`dispersion`, `flareghg`), and `sep` written again in `48-calc-help-t-process.js`. The guides left `48-calc-help-process.js`; `48-calc-help-flare.js` is gone, because nothing is left in it.
> Different from 6.3: Flare Simulation has a third topic, `drawing`: the picture, the site drawing and its five fields belong to both tabs. A press in the picture or in the site panel opens it. A topic of a page with one topic has the name of the route; `page` lives on as an alias.
> Tests: `tests/_help66-p1.js` (states, fields, all numbers of the texts in the flows). The examples hold stored values (°C, m, m/s), so HT6 also takes the stored value of a field. A page that draws a tab only when it is opened (PRV) says `open(app, id)` in its block; in the panel *Load this example* opens that tab first.
> On the pages: the retention time is what stays in sight on the phone (`sep`), *Take from* of the flare calls SO2 / H2S Dispersion by its name, the Z-factor of Separator Rating has a name for a screen reader.
> **Record, lane P1 (release 6.6), repair.** Corrected with a wanted difference in `_ui63-allowed.js` (safety, asked by the lead): a flare height of 0 is a tip at grade (it was worked out as 30 m); the background noise has its distance, last line of the noise table; all six flare pictures share one frame (`flCam`, `flBox`, `flNames`): the first view holds stack, flame and every zone, a ring lies on the ground only where a level is met there (radius √(D² − h²) around the flame centre, its point downwind = the distance of the table), numbers in the unit of the header, and the 3D view looks from above as its compass says (it looked from under the ground).
> Relief valve: *larger than T* with ✗ on Steam and Liquid too and in every printed report; a back pressure at or above the relieving pressure is refused on the three tabs for every kind of valve; steam above the critical flow pressure (0.577 or 0.546 of the relieving pressure) is refused with the way to size it; ⚠ for a conventional valve with a back pressure above the overpressure, bellows above 50 %, steam below its boiling point (saturation line of the 1997 industrial formulation) or outside the KSH table. The check lines of a tab stand in `F.say[<tab>]`, because the pane is around the frame there.
> Also: the flare calculates at once after an entry (no `wait`), so a report made in the same second is the new case; Dispersion works the heat of the flare out from the stored fields of the open well; the site picture goes with its well; fields with a stored unit show three figures where nobody typed the long number (`tidy`); the levels of one's own are saved in kW/m² as before (a hidden text in their row); the search box finds the fields of PRV tabs that are not drawn yet (`data-find`). Tests PF6 to PF11.
>
> **Record, repair of lane M2.** A limit a page names is rounded to the safe side in the unit on the screen, so that it passes when it is typed: hi-pilot, 90 % of the MAWP, response time, recommended PSL and the bore of the orifice down, relief setting and lower end of the trip window up (`_lim` in files 23 and 24, `_bore` in 26; test MP10). *Take from* gives the pressure and temperature of the chosen section, and the row names the place (`data-take`). Choke Flow Rates takes the gas-liquid ratio, not the GOR. Choke Performance keeps its rate on the tab Rate when only the shut-in pressure of Next beans is not right; report and stored state stay as they were. A bore above the limit is called too large, no longer undersized.
> **Record, lane P2 (release 6.6), help of the fluid, sizing and electrical pages.** 15 topics, one per page, in three files: `48-calc-help-t-fluids.js` (Gas Calculations, Fluid Properties, Gas PVT, Scale), `-t-sizing.js` (Vessel, Tank, Pump Sizing, ARC Valve, Air Compressor) and `-t-electrical.js` (Generator, Cable, Voltage Drop, Electrical & Pumps, Unit Conversions, Analog Signal). A topic has the key of its page; the keys of the cards (`api`, `bp`, `motor`, …) are aliases, so ? opens the one topic from every card. The old texts left `48-calc-help-utilities.js`, `-process.js` and `-t-process.js`.
> States, fields and worked examples of the tests stand in `tests/_help66-p2.js`; each example does the quick start as written and checks every number the texts give for one changed value. An example may name the stored value of a field (m, °C): HT6 compares with what is on the screen or stored.
> Found while writing and corrected: Unit Conversions gave the number from before a swap back when the field was emptied; an example of the help that came and went left the calculators of Fluid Properties in the report (`WTS_help.dock.busy()` says that the help itself writes); *From* and *To* belong to their fields.

### 6.1 Form of a topic

Each module gets its own new file `48-calc-help-t-<route>.js` (Round 9, found by itself), owned by the module's lane, so no two lanes write in one file. `WTS_helpContent` is an object with a list `factories`:

```js
(function () {
  'use strict';
  var G = (typeof window !== 'undefined') ? window : globalThis;
  G.WTS_helpContent = G.WTS_helpContent || { factories: [] };
  G.WTS_helpContent.factories.push({ group:'t-wts', routes:['wts'], build: function (H) { return { guides: { wts: { purpose:'…', topics: [
    { id:'setup', title:'Set-up', alias:['reference'],
      quick:    ['Switch **DS-101** on when sand is expected. …', …],                       // 3 to 6 lines, at most 140 characters each
      inputs:   ['Rating~wts_dsRating~s~10,000~Pressure class of the desander. …', …],       // label~id~kind~default~what to enter
      outputs:  ['Highest velocity~…', …],
      verdicts: ['⚠~velocity … % of limit~Go one size up on that line, or cut the rate.', …], // what the mark means and what to do next
      method:   ['…'], limits: ['…'], example: { set:{wts_Pwh:3000}, result:['…'], check:{…} }, problems:['Question~Answer', …], related:['wts:results'] } ] } } }; } });
})();
```
**Loader (W0a).** Today it refuses a second guide for a route (`49-calc-help.js:64`). New rule: a guide with `topics` replaces the old guide of its route; two guides with `topics` for one route are refused. `help-content.test.js` reads the file list from the folder and checks topics; the test for duplicate guides gets the new rule. The old text of a route is taken out of its group file by the lane of that route, in the same branch. `48-calc-help-simcourse.js` belongs to lane A, `48-calc-help-wpcourse.js` to lane C1.
Markup, unit tokens and the `sel~id~text` short form stay as in the present files. `alias` keeps old links alive.

**How to write**: to the person, what to do and why it matters, one thought per sentence, at most 20 words. Say what the value is, where a tester gets it, which way it moves the result, and warn where a wrong entry is common ("The rate goes with the square of the bore: 2.000 typed as 2.125 reads 13 % high"). Never repeat the label. A mark says what to do next. Model for tone and depth: the present Schematic guide and `SP/ui/audit/_help/drafts.js` (needs an engineer's check).

### 6.2 Topics of 6.3 (key = `route:id`), and which tab shows which

**Rule: the key of a tab is its id in section 4.** The table names the topics and every tab that has none of its own. It is the source of test 1 in 6.5 (`tests/_help63-keys.js`).

| Route | Topics | Number | Tabs and views that show another key |
|---|---|---|---|
| `start` | `quick` (six lines: pick a page, type your values, change a unit, read the result, Quick Report, save), `screen` (header, menu, bar), `dashboard`, `units`, `wells`, `saving`, `reports`, `search`, `settings` | 9 | the page `home` → `start:dashboard` |
| `wts` | live strip upsets setup rigup choke ck2 heater desander separator surge surge2 gauge lp results trends | 16 | small tabs of Steady results → `results` |
| `schematic` | quick well drawing add typing keep views row checks tally sheet assemblies inside injection report | 15 | sections of Well data → `well`; empty well → `quick` |
| `prism` | strip load well rates clean gauges stored periods plot line pick gas deconv compare fit hand models skin saved interp report · rta tc mb forecast · dfit-data dfit-well dfit-triage dfit-isip dfit-steps dfit-closure dfit-type dfit-size dfit-aca dfit-leakoff dfit-unc dfit-report · design inverse plt usercurves dfit-sandbox dfit-designer dfit-replay dfit-notes | 45 | steps ① `load` ② `periods` ③ `plot` ④ `fit` ⑤ `report`. DFIT: steps ① `dfit-data` ② `dfit-isip` ③ `dfit-closure` ④ `dfit-aca` ⑤ `dfit-report`; `dfit-trim` → `clean`, `dfit-hammer` → `dfit-isip`, `dfit-net` → `dfit-steps`, `dfit-whatif` → `dfit-closure`, `dfit-pick` → `pick`, `dfit-tell` → `dfit-report`. Tool Material balance → `mb` |
| `wellperf` | strip fluid pvt labmatch emulsion condensate inflow layers survey strings temp annuli plan gaslift gldesign gldiag esp espfreq screen surface corr numerics system tests match tune studies sens beans tubing envelope forecast tornado matrix cases wcd allwells profile checks tables | 40 | steps ① `fluid` ② `inflow` ③ `survey` ④ `gaslift` or `esp` ⑤ `system` ⑥ `match` ⑦ `studies` ⑧ `tables`; right views System plot → `system`, Well → `strings`, Lift → `gaslift` or `esp`, Details and Engineer notes → `tables`; Pump curve → `esp`; studies Lift gas rate → `gaslift`, Pump frequency → `espfreq` |
| `gaslift` · `gasdeliv` · `oilipr` | strip design lift valves · one · one | 6 | Gas Lift: Chart, Numbers → `design`, Lift system → `lift`, Valve schedule → `valves` |
| `welldyn` | live strip states charts setup events lift reservoir cases results | 10 | chart tabs → `charts`, wellbore → `states` |
| `buildup` | data well tests trend review report alerts | 7 | – |

148 topics. About 60 need every section, the rest quick start, fields and marks and point to the page's method. A tab may not get another key later without an alias.

### 6.3 Topics of 6.4

One per page for `aga3 orifice choke chokeflow chokecnv chokeperf mcfshr turbmeter oilgas solgor pipesz esdhi esdlo hydrate liquidline casing chem clientinfo heater vessel tank pumpsz arc aircomp sep seprate flamearr flareghg dispersion gascalc fluid gaspvt scale gensz cablesz vdrop elec units analogsig privacy` (40).
By tab, key = id of the tab in section 5: `lineheat` 2, `proving` 4, `sepqc` 4, `flowline` 3, `cheminj` 5, `pipelife` 2, `h2sroe` 3, `testlog` 4 + `handoff`, `wellkill` 5, `integrity` 6, `bottomsup` 3, `complfluids` 3, `wells` 3, `wellos` 6 + `viewer`, `modbus` 7 (six of its parts exist), `historian` 4, `sephand` 3, `flare` 2, `prv` 4; and `strip` for each page that has one (`flowline lineheat hydrate cheminj pipelife sephand wellkill`). Together 122.

> **Record, lane T2, help (release 6.6).** Twenty topics in four files: `48-calc-help-t-wellkill.js` (`sheet` `pump` `dynamic` `gradient` `brines` `strip`), `-t-integrity.js` (`pipe` `loads` `plot` `string` `annulus` `summary`), `-t-wells.js` (`bottomsup`: `quick` `circ` `trip`) and `-t-wellfluids.js` (`complfluids`: `cement` `brine` `rheo`; `casing`; `chem`). Their guides left the group files safety, welltest and utilities; old links live on as aliases (`time` → `quick`, `rate` and `chloride` → `chem`, `packer` and `fluids` → `pipe`, `factors` → `loads`, `conductivity` and `coiled` → `string`).
> Every number in the examples is read from the page by a flow in `tests/_help66-t2.js` (HT4), which `_help63-keys.js` takes in. The six routes are out of `_help63-open.js`.
> Decided on the way: a card names no topic of its own when the tab around it does (`data-help` of the cards of `circ_*` and of Chemical & Dosage is gone). Integrity's pictures of the page stay out until the pictures are taken again. Caps: SUM_CAP 781.1 → 846 kB, GZIP_CAP 267.7 → 287.1 kB, for the owner's sign-off.
> Found by the texts and corrected: the list "Step" of the annulus temperatures did not follow the table of the steps (WP9); fields in tables of Integrity had no name for a screen reader.

### 6.4 Order, size, pictures

- A module's text is written in the same branch as its tabs, after the tabs stand. Lane H writes `start` and the panel. In 6.4: Test Data Sheet, Integrity, Well Kill first (least help today), then Chemical Injection and Hydrate, metering, flowlines, live data, the rest.
- **Text caps** (`help-content.test.js`): today 436 kB, 152 kB packed. *Estimate*: 650 / 230 after 6.3, 740 / 260 after 6.4. That makes the page 1.6 % larger. The caps are raised by the measured need, at most to these numbers (owner question 2). Lanes report their file size; over 45 kB for one module needs the lead's word.
- **Pictures**: 234 files, 8.51 MB today, all with the old header. New rule in `help-shots.js`: page views are cropped to the page column under the header, so a header change never ages them again; no phone set; one view per tab only where the result is not on the user's screen. All page views are taken again once, at the end of 6.3, by the script. Target 6.5 MB (*estimate*); the cap goes down to the measured size. In the panel the page itself is the picture: a press on a field name rings it.
- The two old help cards on Client & Well and the old list in `28-help-tooltips.js` that nobody reads go in 6.4; `define()` stays, PRiSM uses it.

### 6.5 Tests

1. Open every route and every tab: each `role=tab` under `#pgBody` has a `data-help`, each key has a topic or an alias (table 6.2), each topic key occurs in the markup. Both directions.
2. Every control with an id in a pane is listed in the topic of **that** pane; `notDocumented` takes no pattern except repeated table cells, and names the row that explains them.
3. Every input has a text that is not its label. Quick start 3 to 6 lines of at most 140 characters; each bold word can be read in that tab.
4. "Load this example" gives the printed result through the page; "Put my values back" restores every field.
5. The report model with the panel open equals the one without. No `help_` key in the autosave. No timer after closing.
6. ? in Report templates, Settings, the PRiSM drawer and the WellOS Viewer shows the panel on top; leaving PRiSM closes its drawer.
7. No help text names the step number of another module (R5).
8. Kept: labels, verdict lines, forbidden names, caps, guide sync, course tests. `reviewedSrc` counts per topic.

For modules not yet rebuilt tests 1 to 3 run on a list of exceptions that only gets shorter (`tests/_help63-open.js`).

---------------------------------------------------------------------------------------------------------------------------------------------------
## 7. Lanes, files, order
---------------------------------------------------------------------------------------------------------------------------------------------------

### 7.1 Release 6.3

**Start** only when 6.2 and all five parts of the fault release (shell and units, live data and simulator, safety pages, PRiSM, well pages) are merged into one tree and that tree passes its gates. Its commit is **B0**; its built page is the "old page" of every comparison. Branches `v63/int`, `v63/w0a`, `v63/B1` … Every browser run goes through the slot script of the machine.
**What this plan takes from the fault release.** W0a looks for each on B0 before it starts; what is missing goes to the lead:

| Name | Used in |
|---|---|
| `WTS_units.entryUnits`, `parseEntry`, `openEntry`, `displayValue`; `_entryBack`, `_ueNote`; `data-wts-entry`, `ENTRY_FIELDS`, `wtspref_entry_unit` | 3.9, 3.11 |
| `WTS_pageExport[route]` in the header buttons, `WTS_pageExport.prism` | 3.2, 4.3 |
| `.wts-stale`, `_markStaleResult`, `#pgStaleChip` | 3.11, 5.0 |
| the panes of PRV and Fluid Properties (`data-pane`, `data-pane-label`) | 3.6, 5.5 |
| `speedLagOf` and typing into the running test (`38`) | 4.1 |
| `PRiSM_skinNeeds`; the rail follows the period; Enter on a default confirms it; the values of the match box beside their names | 4.3 |
| Well Dynamics: a chosen scenario is loaded at once, the boxes show what runs, tiles once in the report | 4.5 |
| Build-up: links without a target, `.xlsx` files · Test Data Sheet: a changed choke sets the event, a button starts a period at each change · round ticks in the plots of the well pages | 4.6, 5.3, 4.4 |

The last three lines were still being built when this plan was finished. What B0 already does is not built again; the line of this plan then only says how it looks.

| Order | Lane | Size | Files it owns |
|---|---|---|---|
| 1, alone | **W0a** shared parts, first half | L | host page outside `renderWTS` and `calcWTS`; new `29-ui-kit.js`; `concat-round6.js`; `22`, `29-project-save`, `29-multiwell`, `30`, `50`; one rule in `49-calc-help.js`, three options in `49-calc-wp-view.js`; `v5-shell-host-patch.js`, `v51-xlsx-host-patch.js`; `smoke-test.js`; new `ui-check.js` (`--compare`) |
| 1, beside it | **Door** of the new pictures (steps 1 and 2 of its contract) | M | new `40-calc-simrig.js`, `49-calc-simview.js`; `38-wts-live.js`, `63-wellos.js`; the card of `#wts_viz` in `renderWTS` |
| 2 | **H** help panel | M | `49-calc-help.js`, new `49-calc-help-dock.js`, `49-calc-help-print.js`, `49-calc-explain.js`, `28-help-tooltips.js`, new `48-calc-help-t-start.js`, `48-calc-help-start.js`, `help-content.test.js`, `help-page.test.js` |
| | **B1** PRiSM: frame, strip, rail, pressure tests | L | its files in 4.3 |
| | **C1** Nodal Analysis | L | its files in 4.4 |
| | **W0b** second half, the same person as W0a, beside H, B1, C1 | M | the same shared files; `ios-styles.css`; `help-shots.js` (crop rule; its actions change only at integration); `ux-layout-check.js`, `gui-sweep.js` |
| 3, when W0b is merged and a place is free | **D** Schematic | L | `49-calc-schem.js`, `49-calc-schem-ui-*.js` |
| | **A** Simulator, after the door | L | host `renderWTS`, `38-wts-live.js` (**the only lane in the host file after W0b**), `48-calc-help-simcourse.js` |
| | **B2** DFIT and rate data, after B1 | M | its files in 4.3 |
| | **C2** Gas Lift, Gas Deliverability, Oil Well IPR, after C1 | M | `49-calc-gaslift.js`, `41-calc-gasdeliv.js`, `42-calc-oilipr.js` |
| | **E1** Well Dynamics | M | `49-calc-welldyn.js`, `49-calc-wd-view.js` |
| | **E2** Build-up | M to L | `49-calc-buildup.js`, `49-calc-buildup-plot.js` |
| last, alone | **INT** | M | merges, rebuilds, pictures, user guide, notes |

At most three module lanes run at once. Every lane also owns its help file `48-calc-help-t-<route>.js`, its own new tests and its marked block in `ios-styles.css`. H does not need the new tabs: without `data-help` it falls back to the route.
Nobody touches in 6.3: all engine files (but the three lines named in 4.4), `31`, `32`, `40-*` of today, `47`, `48-calc-wellkill`, `49-calc-testlog*`, `60` to `62`, `64`, `65`, `66` to `69` (their digest is published), goldens and frozen files. In `33` and `36` lane B1 changes only what 4.3 names.
**The new pictures themselves** (steps 3 to 5 of their contract) are work in their own new files and may be merged at any time, beside lane A or after it.

### 7.2 Wave 0, step by step

**W0a**
1. Copy this plan and into `docs/ui63/`: from `docs/ui63/` `shell-ref.js`, `kit-ref.js`, `ios-ref.css`, `host-ref.js`, the four `frame-*.js`, `lib.js`, `t30.js` to `t65.js`, `sweep2.js`; the reviewers' drafts `docs/ui63/draft-field-x8.js`, `x12.js`, `x13.js`, `docs/ui63/draft-i-nav.js`, `docs/ui63/draft-access-t2.js`, `t3.js`, `t7.js`, `t8.js`, `t9.js`, `t20.js`; the pictures `shell-*`, `kit-*`, `m-*`. (The reviewers' drafts call an older form of the kit: take the idea, not the calls.) Build the old page of B0 into the scratch folder.
2. **First commit**: the saved value and the printed value (3.11, `host-ref.js` 1), with its test. It cures a fault of today and stands alone.
3. The report table for moved fields and the `rp-skip` cells (`host-ref.js` 2, 3; 3.15); `ui-check --compare` with `--write-order`.
4. `22-units.js`: `entryNow`, `entryBack`, `entryNote`, `typeInto` public (3.9).
5. CSS block at the end of the style sheet, in the order shell, kit, print. The trial names `__uiRef`, `__kitRef`, `__help` do not go into the build.
6. `29-ui-kit.js`: `WTS_ui` (strip, committed, settle, refuse, answers, stale, menu, rows, more, closeMenus, seg, bar, text, fold, room, refit, layout, note, clear, done, say, take, slide, num), `WTS_panes`, `WTS_sidebar`, `WTS_header`, `WTS_takeFrom`. The first two come from `kit-ref.js`, `WTS_sidebar` from `shell-ref.js`; what is not in them is listed in 3.1. In the build `localStorage` is written through `WTS_lsSet`, field values through `typeInto` and `entryBack` of step 4. One listener per event on `document` for the whole kit, never one per fold, strip or menu, and nothing kept that is no longer on the page: people keep this app open all day. Works with missing `ResizeObserver`, `MutationObserver` and `document` (smoke test, test harness). Smoke checks for the five names.
7. Header (3.2): `renderProjectToolbar`, `renderSwitcher`, `renderQuickReportButton`, `renderToggle`, `_renderBaseSelect`, `_renderGasSelect`, `_renderDecimalToggle` print classes instead of inline styles; three states of *Save*; first place of *Workbook* (text of patch X1 in patch and page). Left menu (3.3). Reminder line with the three bars (3.2; two of them in the text of patch S5, the third in the host; their tests in `host-faults-shell`, `install-v5` and `shell-v5` stay as they are, in `platform-export` the bar is closed with `WTS_ui.note('wts_sw_bar')` instead of `remove()`). The calls in `nav()` and `render()` (3.1) and of `settle` (3.11).
8. The class `wts-stale` of the fault release gets the look of 3.11; the chip gets its one writer. Loader rule of the help (6.1). Three options of the shared chart (3.10). Roles and names in `50-a11y.js`.
9. Tests `ui-shell`, `ui-menu`, `ui-panes`, `ui-strip`, `ui-report-order`. Changed tests, each with its reason: phone-polish48 P1, a11y, help-page (export buttons), help-content (loader), v3-ux, platform-export, platform-multiwell, wells-tree, wells-compat, calc-p7-base and v5-w0-units (Std), livedata-f481 (Sm³), sidebar-nav, xlsx-page, acct-host (header order), v5x patch tests.

Done when: all 70 pages pass `--compare` against the old page, no page error in the sweep, the full test run is green but for the tests named. Then H, B1 and C1 branch.

**W0b**
1. Unit button and label writer (3.9). Until it is merged the lanes write no unit buttons of their own; their one-line fields simply show the unit when it comes.
2. Dashboard (3.14); commands and fields in the search box, Settings row, one-time line (3.2); width cap of stretched charts, redraw of `fl_canvas2` on `resize`.
3. `ui-check --layout`, `--keys`, `--tasks`, `--access`, `--app` (8) with the limits file `tests/_ui63-limits.js`.
4. `ios-styles.css`: `ios-ref.css`, one marked block per module; `sync-from-main` passes (no account text in the app).
5. Tests `ui-unit-button`, `ui-take`, `ui-dashboard`; changed tests: shell-v5 (commands, Settings), calc-registry.

Done when: `--layout` shows no overflow and no cut control at all sizes, `--keys`, `--access` and `--app` pass on all pages. Then the lanes of order 3 branch, and H, B1, C1 merge it into their branches.

### 7.3 Release 6.4

| Order | Lane | Size | Files it owns |
|---|---|---|---|
| alone, first | **W0-4** | M | host: `__LIVE`, `_markStaleResult`, `__UNIT_RECALC`; `22-units.js` (stored units, metric pressure); `29-ui-kit.js` (paste); `ui-check.js`; the kPa texts of `41`, `42`, `49-calc-gaslift.js`, `49-calc-buildup.js` |
| 1st three | **M** Metering and rates | L | host functions of `aga3 choke chokeflow chokecnv mcfshr turbmeter oilgas solgor`; `45`, `49-calc-chokeperf`, `49-calc-proving`, `49-calc-sepqc`, `49-calc-uncert` (page parts) |
| | **T** Test sheet and wells | XL | `49-calc-testlog.js`, `49-calc-testcost-ui.js`, `48-calc-wellkill.js` (page part), `49-calc-integrity.js`, `49-calc-integ-*ui.js`, `49-calc-circ.js`, `49-calc-fluids.js`, `29-multiwell.js` (`renderPage`), `49-calc-batch-ui.js` |
| | **V** Live data | L | `47-calc-historian.js`, `61-modbus-surge.js` (page parts), `62-modbus-page.js`, `63-*.js` |
| as places free | **F** Flowlines and safety | L | `23`, `24`, `25`, `26`, `27`, `44`, `49-calc-flowline.js`, `49-calc-lineheat.js`, `49-calc-cheminj.js`, `49-calc-cheminj-info.js` |
| after M | **P** Process, flare, fluids, electrical | L | all other host pages of 5.3 and 5.5; `43`, `46`, `49-calc-dispersion.js`, `49-calc-scale.js` |
| last, alone | **INT** | M | |

The host file has one owner at a time: W0-4, then M, then P. T, V, F do not touch it. Lane T hands P the tabs of `casing` and `bottomsup` as written in 5.3.

### 7.4 How a lane works

1. Read sections 2, 3, 4.0 and its own module here, then the audit named there, then the reference files and the frame nearest to the module. Look at the approved pictures and the trial pictures of its module.
2. First the frame (tabs, bar, strip, panes, table for moved fields) with everything else unchanged; run `ui-check --compare` on it.
3. Pictures of the empty frame, laid beside `kit-flowline-well-1440x900.png`, `kit-wts-live-1440x900.png` and `kit-prism-plot-1440x900.png`. The lead looks at them and says yes **before** content moves.
4. Then move and tidy the content of each tab.
5. Pictures at 1440x900, 1366x633, 1280x720 (menu shown and hidden, help open), 820x1180 and 1180x820 with touch, 390x844 of every tab in a filled state, looked at by the builder.
6. Hand-over: commits; the measured table; the table of moved fields; tests changed with reason; new lines for the actions of `help-shots.js`; rules added or taken out in its block of `ios-styles.css`; faults fixed; release-note lines; what was not done. Unfinished items are taken out, not left half done.
7. Five lists are shared by all lanes: `_ui63-cases.js`, `_ui63-limits.js`, `_ui63-allowed.js`, `_help63-keys.js`, `_help63-open.js`. W0 writes one marked block per route; a lane changes only the blocks of its own routes, so merges cannot clash.
8. Every test of a frame runs in Field units **and** Metric, once with 1,5 on (the trap of 3.9).
9. A review by someone who did not build it: goes through the field tasks, tries to lose a value, a report row or a running test by switching tabs, wells, units, project files, reload.

### 7.5 Integration

Merge in the order H, D, C1, C2, B1, B2, E1, E2, A (6.3) and V, T, F, M, P (6.4). No source conflict is expected; one means R11 was broken. Then: rebuild all rounds whose files changed (1+2, 3+4, 2, 3, 4, 6, 7, 8, 9, 10), LF line ends, sync to the iPhone folder, pictures, user guide, sync again.
Seam tests `int-v63.test.js`: one well through Simulator → Nodal Analysis → Well Dynamics → Build-up → PRiSM with project save, reload, well switch and unit switch; every hand-over between modules opens the right tab; Quick Report of all of them equals the one of the old page but for the named exceptions; menu hidden, help open and a tab changed while a run plays; a search over all texts of page and help for ① to ⑧ behind "Well Performance", "Nodal Analysis" or "step" outside their own module.
Release notes 6.3 and 6.4, PROJECT-NOTES, the project memory file in the root (shared parts, `ui-check`, new names), version pins for the app, this plan as `docs/UI-PLAN.md` with its record.

> **Record, the join of release 6.4 (first part): simulator, Well Schematic, PRiSM for pressure tests.** Branches in this order: `v64/A` (3d1b027), `v64/D` (90485c5), `v64/B1` (6418807), then 6.3 as it went live (b7cae70).
> *Simulator*: the page of lane A stands. From the preview of 6.3 it took: a picture is stored only when the user picks it, no stored picture means the standard of the release (`WTS_simView.DEFAULTS` = CAD model and P&ID); the line above the picture when one cannot start or stops, also in Mini WellOS; the pictures of 3D in View while 3D is off; one legend with one row; the digits of the pictures in the readings; "(steam exchanger)" of H-101 as hidden words, so the report is the one of 6.3. "Classic 3D" and "Classic 2D" stand in View, Picture; a choice made by hand in 6.3 is kept. Out: the band over the picture, the old tool rows, the trends panel over the picture.
> *Messages* follow 3.18 and 4.1: an event stands in the alarm line; only the answer to a refused press lies over the picture, for 6 seconds at the lower left.
> *Kit*: one rule shows a cut text on touch (a line of text only, never a box with a drawing, a table or controls, never the stage of the simulator). One function marks a pressed number, `WTS_ui.markOnPress(root)`: the way of the pointer and the press after a refused entry came from lane A, the press on a name and "once per box" from lane B1; `WTS_ui.mark` of lane A is gone.
> *Help*: 16 + 15 + 32 topics; the panel has no tables for the old pages of the three modules any more. Measured: 671.3 kB, packed 230.4 kB; topic files 51.9, 57.7 and 80.1 kB, all over the 45 kB of 6.4: the lead's word is asked for.
> *Page check*: compared with 6.3, only these differ: the picture of the report of the simulator and of Mini WellOS (the P&ID, 2400 x 1500) with its heading, one sentence of the PRiSM interpretation (never "high" confidence on a typical value), the state of a running test at the moment of saving. The check for numbers in lists (lane A) found the casing table of the schematic: weights in kg/m and 13-3/8" on a phone had no room; widened, and the narrowest phone has three fields in a line.
> *Left as it is*: DFIT and rate data stand in the new frame with their old cards (step 1 of a DFIT 7 screens, step 5 9 screens long); lane B2 rebuilds them.

> **Record, repairs after the check of the joined page** (17 findings; tests `int-v64.test.js` IB1 to IB13, all red on the page as it was checked).
> *Help*: "See also" names topics by their titles, also in the printed guide, and opens them; `linkHTML` reads `prism:models` like `prism#models`.
> *Messages*: the rule of 3.18 above. The status line of the simulator shows whole readings only: a part that has no room goes out of sight as a whole.
> *Phone held sideways*: head of the equipment card and of the alarm list begin below the alarm line. The strip has one line there: closed cells had kept their padding (about 70 px of 490); now each cell gets the width its name and number need, "All 9 values" becomes "All 9", and the last cells go when that is not enough. The opened results of PRiSM end inside the window and below the bar, also while the page moves (`fitSheet`).
> *PRiSM, Example and Clear*: ask first; record, trim, rates, period and well values go and come back together, with *Undo* and with the arrows. Two things that 6.3 did too are gone: after *Clear* and a reload the record was back; after a change of the well the arrow led into the steps of the other well.
> *PRiSM*: a build-up handed over opens Diagnose, Plot; the head reads "Model" over the whole record; the closed cards of gauges and events say how many they hold; an input changed after a fit greys all of it, status line, model line, details and findings, and an open Interpretation is written again at once; the workbook is named after the whole model and the day.
> *Schematic*: a typed line that was not applied is said on the next page and stands there again on the way back; the depth columns of the casing table have room for 8 characters.
> *Bar of the simulator*: the button says "Reset ESD" at every width; with an upset on and the well shut in the bar is one line down to a window of 1,258 px with the menu shown (*measured*).
> *Trends & log in a low window*: the charts had grown with the list beside them (12 lines: 186 px instead of 130 px each) and stood stretched after a press on *Alarms*; they are 160 px high now and the list scrolls in a box of at most 420 px.
> *Pictures of the simulator*: labels keep clear of what the page lays over the picture (`insets.keep`, boxes) and of the line "Outside: …".
> *Gate*: `ui-check --layout` also looks at a message on every page and size, at the names of the strip, at the phone held sideways with the help open, at the alarm line, and at the bar after a trip.
> *Left*: the flow efficiency of a gas fit in the PRiSM report (100 % in the interpretation, 0.337 in the key results; the same in 6.3) changes a report text: the lead decides in which release. DFIT: lane B2.

> **Record, the lead's part and the numbers of PRiSM (release 6.4).** Branch `v64/fin`: the join (2092ffa), rate data and DFIT (`v64/B1`, 8553e03), the repairs of the join (2e129c6, e33799d, 0abaaac), the number lane (`v64/num`). Tests: `prism-numbers64`, `prism-dfit64` PF13 to PF20, `prism-gas64`.
> *Why a number lane*: the two checks of rate data and DFIT found statements that had been wrong before 6.4 and that the new page shows at first sight. The owner's rule "no number changes" holds for everything else: 70 pages compared with 6.3, see PROJECT-NOTES 6.4.
> *Rate data*: b, n or a at a natural limit is held for the ranges of the others (`atLimit`); then these are judged by their own range, the correlation counts only where it is wider than half the value. Window, axes, headings and files in their units; one name for water (STB/d). In *Rate only* the copied table holds the samples, and no file has a straight line.
> *Gas*: one flow efficiency (through m(p)) in the interpretation and in the key results, no J for gas; differences of m(p) are called `dm_psi2_cp` in every file, the reference is a pressure, pseudo-time is `ta_hr`.
> *DFIT, whose record is it* (`_holds`, `_takeRecord` in `59`): a test that holds nothing, a quick run or an example takes the record that is loaded; the set-up of the example goes where nobody changed it. A test with work keeps its record; *Analyse* opens Tests & channels, where the button to re-bind stands. A running analysis stops when another record comes. A warning leaves the message line with its reason.
> *DFIT, a closure set by hand*: `run.closureHand` is the value the fracture outputs are worked with. Report, key line, pictures, data export and frac sheet name it first and the one of the rules beside it, and say whose ranges the uncertainty gives; `WTS_state.dfit.closureGrad` follows it.
> *DFIT, leak-off model* (`_lkBase`, `_lkPump`, `_lkWarn`, `_tellHTML` in `59`; the engines 56 to 58 are as they were): closure, p_r with its source, E′, heights, fluid, φ, c_t, storage and the rate steps come from the test, also before the first *Analyse*; a value nobody entered is called assumed; a toughness at its limit says by how much the ISIP is missed. p_r: after-closure p_i with a medium or high label, else the typed p_i, else the prior gradient, else hydrostatic. Rate steps that differ by the scatter of the meter are one, 12 at most. Match, curve and table belong to test, record and inputs; the plot of the report is always the match. With a held toughness or p_r the rows k, closure, Γ, C_w and S_p read "not tested"; a misfit over 5 % of the fall (`LK_MISFIT`, assumed) says that the model does not follow the record. Not touched: 56 calls the fracture closed in a pause of two minutes between two injections; 58 can state a narrow range for Γ beside a large misfit (the page does not show it then).
> *Example and Clear* ask in the button (3.18), also in the menus of rate data and DFIT. Undo of an example brings a DFIT's decisions back with the record; a step is recorded at the moment of the change (`recordSnapshot` in `37`).
> *Compare*: an entry of `tests/_ui63-allowed.js` may name a part that only the new file has (`added` … `until`); it is cut out before the comparison.
> *Pictures of the help*: actions `prismView` and `prismDfit` of `help-shots.js` open a small tab before the picture is taken.
> *Left*: "Falloff only" stays the preset of the match; the report of a DFIT after a quick update keeps its lower label ("Bands: stale").

> **Record, release 6.4 is live** (26 December 2026, 08:36 UTC, commit 807ed40): simulator page, Well Schematic Builder, PRiSM, 84 help topics, the CAD model and the live P&ID as the standard pictures. The last look before the release found one more thing for every module: after *Clear* the values of the deleted record still stood beside the page, with a green "converged" (as in 6.3). Now the results, the ticks, "Done", the phone bar and the strip go with the record, and *Undo* brings both back in one press; a DFIT shows what is kept with the test as old (tests PR12, PF21).
> *Order of the releases since then*: 6.5 = chapters 4.4 to 4.6 (lanes C1, C2, E1, E2); 6.6 = section 5, all other pages. Where the text above says "6.3" for a heavy module, read 6.4 or 6.5; "6.4" for the other pages is 6.6.

> **Record, the join of release 6.5: Nodal Analysis, Gas Lift, Gas Deliverability, Oil Well IPR, Well Dynamics, Build-up.** Branch `v65/w0` on 807ed40; lanes C1, C2, E1, E2, each: build, the lead's look at every tab, help, check by somebody else, repair. The old page of every comparison is that of 6.4.
> *Shared corrections found by the look at the pages* (commit 34519b5 and after): a table wider than the paper (`_tblParts`, `_tblHTML`, `WTS_reportTable`: letters smaller in two steps, then parts "Continued: columns 10 to 15 of 15"; 67 pages checked with their widest table, 8 were cut in 6.4); the picture export shortens nothing;
> round axis steps and the legend above the plot in `drawLineChart` and `WTS_wp_view` (tests `report-fit65`, `chart-axis65`). *Kit*: the first press marks the number after every finished entry, also after one refused or with a unit; "Not set: …" is said on the page one goes to; `data-entry` for rows that wait for Enter; a message with Undo goes after a
> minute with the next press beside it; `WTS_ui.layout.hold` (Nodal Analysis opened in twice the time of 6.4 because each of nine lists of tabs measured the page, now 242 against 263 ms); menus as wide as their rows; the reason of a greyed tab is a message (tests `ui-entry65`, `ui-panes`).
> *Statements that were wrong before 6.5 and are corrected by the lead*: advice for a pump outside its range (`49-calc-wp-esp.js`, ES15 against the solve); "none" for a skin alert that nobody could judge (`review.notJudged`, BV18, HB2); the storage of Undo of an example goes through `WTS_lsRemove` (LS1).
> *Page check*: `--compare` opened two different tabs when a page had renamed one; it opens the same place on both sides now, and an entry of `_ui63-allowed.js` may name the state it belongs to.
> *Files*: `48-calc-help-production.js` is gone, every guide of its group is a topic file. The size baseline is that of the release build.
> *Left for later*: one word per unit on buttons, results and help (MSCFD / Mscf/d …); "Pressures for a rate" as a mode of its own; rows for the key results of Build-up in the search box (Nodal Analysis has `find` in its registry entry, others can do the same); a question for dates that can be read both ways in the rates file.
> *Found in the last checks before the release* (a475751 to 07e797c): the title of the left axis ran into numbers of six or more signs (`WTS_wp_view`, CA4); the tick for condensed water of Build-up was read by nobody (BV19); the text comparison of printed pages leaves the drawing rules of the paper out (`ui-check-exports.js`).

> **Record, release 6.5 is live** (26 December 2026, 20:28 UTC, commit 5811daa): Nodal Analysis, Gas Lift, Gas Deliverability, Oil Well IPR, Well Dynamics and Build-up Surveillance in the new form, 63 help topics by tab. The iOS archive of the same commit was built without a fault.
> *Last findings*: charts of Build-up that still waited were lost for good when a test was picked while they were being drawn (BV20); "not judged" now stands in the rows, the answer line, the text for the assistant and the well list, with its reason (BV18); a question before an example came although nothing was entered (WR12); help sentences of more than 20 words are found only by HT7, so `help-topics` belongs to the last run of every release.
> *For the joins of 6.6*: a page of the frame (`WTS_pageKit`) has `data-entry` on its root since 6.5, so the autosave holds the value that is set until the entry is finished. Every way of leaving the page finishes it (menu, search box, help panel, jump, well), and since 6.6 closing or loading the window again too (UE6).

### 7.6 Gates (one after the other, nothing beside them)

`rebuild-check` · `node --check` of the main script · `smoke-test` · `ui-check --compare --layout --keys --tasks --access --app` on all pages · full acceptance on the built page, one process per file, `help-shots.test.js` split with 8,192 MB · `wts3d-test` · `wts-calc-golden --check` · `wts-sim-perf` · `wellperf-validate --html --gate --check` · `welldyn-validate --html --gate --check` · `help-shots --check`, `build-user-guide --check`, `publish-site --check` · www sync without account text · `acct-*`, digest of the account block equal · `perf-budget` · names scan (R5).
A red gate stops the release. 6.3 can go live without any page of 6.4: those pages have the new header, compact rows and their old form, checked in 7.2.

### 7.7 If time runs short

Drop whole pages, never half ones: each can be left out at the merge, it then stays as W0 left it. Never drop W0, H, A, B, D. Drop in this order: Build-up; Gas Deliverability and Oil Well IPR; Well Dynamics; the rest of lane C.

> **Record, the join of release 6.6: the remaining 58 pages and the engineering corrections.** Branch `v66/w0` on 0d6a8ff; lanes T1, F1, M1, V, M2, P1, T2, P2 (pages with their help) and E1 to E8 (corrections). The old page of every comparison is that of 6.5.1.
> *Joining*: the test tables `_ui63-cases.js`, `_ui63-limits.js`, `_ui63-allowed.js` and `_help63-keys.js` grow in every lane; a name that stands twice overrides the first in silence, so look for doubles after every merge. The old files of the guides are gone when their last guide has moved.
> *Shared corrections*: an entry counts as open only while something was typed since the last change (`LASTF.typed`); a style name belongs to one page file (PK16); no writes past `WTS_lsSet` (LS1).
> *Review by use*: seven people with their own work found what no comparison finds: values that Take from leaves out without a word, a tap that lands on another field on a phone, a first pasted cell that is lost. Do this before every large release.
> *Left for later*: see the hand-overs in PROJECT-NOTES 6.6 and CLAUDE.md, 6.6.

### 7.8 Risks, and what is done about them

| Risk | Answer |
|---|---|
| 6.2, the fault release, the door and 6.3 all change the host page | 6.3 starts only on the merged tree; one owner of the host file at a time |
| Many pinned tests move, most of them in lane B1 | frame first, `--compare` before any tidying, every changed test named with its reason |
| A row leaves a report without anybody noticing, or stands under another heading | headings, rows and order of all pages compared from every tab (8.1); table for moved fields |
| Code reads the stored unit where it wants the shown one (3.9) | kit functions only; every frame test runs in Metric too |
| A name of the kit is taken already | all names used here are free in 6.2 and in the fault release; `WTS_nav` and `data-pane` belong to the app and are not used. W0a runs the check again on B0 |
| A tester sets only half of what was typed, or takes a waiting value for a set one | the three looks of 3.11; `ui-strip` and `--tasks` |
| An old result is read as a new one | one rule, one look (3.11), one test per module |
| 1280x720 and a laptop with browser bars are tight | a limit per tab and size in `_ui63-limits.js`; the hidden menu gives 250 px of width |
| iPhone: safe areas, screen keyboard, old systems without `inert` | rules in 3.15, tried with numbers; tried on a device before the store build; open point in the notes until then |
| 270 help topics are much writing, and wrong advice is worse than none | written in the lane of the module, read by an engineer; the old text stays until the new one is there |
| People look for a button where it was | the search box finds every page, every command of the header and every field; the one-time line (3.2); release notes with the table of Appendix C; help topic `start:screen` |

---------------------------------------------------------------------------------------------------------------------------------------------------
## 8. Test plan
---------------------------------------------------------------------------------------------------------------------------------------------------

`node prism-build/ui-check.js <--compare|--layout|--keys|--tasks|--access|--app> [--route a,b] [--size 1440x900,…] [--shots <dir>]`. Each part ends with 0 or 1: it is a gate, not a report. The drafts are the trials named in 7.2.

### 8.1 Old page against new page: `--compare --old <old html>`

For each of the 70 pages, in the browser, same steps on both: open; defaults; the help example; two more value sets (a second case and an edge case, listed per page in `tests/_ui63-cases.js`); Field units and Metric; 1,5 on in one of them. Then with every tab opened in turn, once with the menu hidden and once with help open. Window sizes are chosen so that the page column has the same width on both.

| Compared | Must be equal |
|---|---|
| Report model (`collectPageReport`, for PRiSM and jobs their own models) | headings, rows and their order, label, value, unit, kind, text, number and size of charts |
| Fingerprint and the hashes of the run snapshot | equal; *Check report* of a file made with the old page says "Unchanged since export" |
| Page state `wts_page_<route>` | every field and extra; the list of open strips may differ only where a page had `.tabs` before |
| Project file | byte-equal payload but for time and version; a new file opened in the old page gives the same report |
| CSV, JSON export | equal |
| Order effect | the same page visited twice in the old build is the reference (two pages, `wells` and `integrity`, differ on a second visit in the old build already; *measured*) |

Allowed differences stand in `tests/_ui63-allowed.js`, one line each with the reason and the section of this plan. An entry without a reason fails. `--write-order <route>` prints the table for moved fields from the old page (3.15).

### 8.2 Layout: `--layout`

Opens every page with a filled case (same list), the account and the admin page, then every tab, in Field units and Metric.

| Size | Form |
|---|---|
| 1440x900, 1280x720 | menu shown, menu hidden, help open |
| 1366x768, 1366x633 | menu shown, hidden (a laptop without and with its browser bars) |
| 1024x768, 1920x1080 | menu as it starts |
| 820x1180, 1180x820 | touch, menu hidden and shown |
| 390x844, 844x390, 320x568 | touch |
| 960x540, 640x360 | mouse: large zoom on a laptop. Page scroll is allowed; nothing may be lost |

| Measured per tab | Fails when |
|---|---|
| screens = scroll height / visible height of `#pgBody` | above the limit of the tab at that size in `_ui63-limits.js` (below) |
| sideways overflow of the page | more than 1 px |
| controls outside their card, two controls over each other | any |
| text cut | without a tooltip; on touch also when a press does not show it in full |
| **a number that does not fit its field**, a strip cell without its unit | any, in both unit systems |
| the tab list narrower than its tabs | allowed only when it stands alone on its line, or in a window up to 520 px high |
| title cut | at 1280 and wider with help closed |
| control, width **and** height | below 24 px (mouse), 36 px (touch; units and readings 24) |
| text | results below 11 px |
| tab without `data-help`, tab list without a name | any |
| canvas drawn at another size than its box (stretched by more than 2 %) | any |
| page errors | any |

**Limits.** `_ui63-limits.js` is filled from the acceptance lines of sections 4 and 5: a number per tab for 1440x900, 1280x720 and 1366x633. For the other sizes:

| Size | Limit |
|---|---|
| 1180x820, 820x1180, menu hidden | 1.0 for the tabs with a picture or plot (Simulator Live, Schematic Drawing, PRiSM Plot, Well Dynamics Live); 1.5 for the others |
| 390x844 | 3 per tab |
| 844x390 | the picture or plot can be seen whole without scrolling |
| pages of 6.4 while they wait (6.3) | the second number of Appendix B + 0.1 |

At 1366x633 the drawing areas must be at least: simulator picture 415 px, PRiSM plot 370, Nodal Analysis panes 395. 1366x768 takes the limits of 1280x720.

### 8.3 Keys: `--keys`

- Tab from the title to the end of each page, and Shift+Tab back: every visible control is reached once, none in a closed pane, and **the focused control is the topmost thing at its own centre** (never under the bar, the strip or the help sheet). Also at 390x844 and 820x1180, with the help open too.
- Tab lists and switches: one stop, arrows, Home, End. Menus: ↓ opens and goes to the first row, ↑ ↓ move, Esc closes and gives the focus back. Left menu: hide, open over the page, Esc, page pick, keep open, Tab out of it. Help: F1, F1, Esc.
- `reveal`: for every tab of every page a field of a closed tab: it gets the focus, the ring, and lies in the free area.
- **Strip**, every page that has one, in Field units and Metric: type, Esc, type, Enter, Tab, ↑, ↓. No calculation while typing, exactly one per finished entry or per *Set*, the three looks differ in colour and words, the saved value is always the last set one, a reload in the middle of an entry brings the old value back.
- **After Enter on the Simulator** Space pauses, E asks for the ESD, two ↓ change nothing in the test. The same on Well Dynamics with Space and S.
- **Type and leave at once**: on every page with a link to another page type a value, press the link without waiting, in both unit systems; saved equals shown.
- Limits: from ? to the first field at most 14 presses on a page without tabs, at most 16 with bar and strip.

### 8.4 Tasks, access, app: `--tasks`, `--access`, `--app`

- **`--tasks`** runs the tables "Today / Then" of section 4: clicks, keys, wheel notches. The limit is the *Then* column. The first task of 4.1 also checks the event list: one rates line, one bean line.
- **`--access`**: every control has a name with letters; contrast of text at least 4.5 to 1, also on pale old results; the box of panes has the name of the open tab; nothing is written into a speaking line while a test runs for 30 s, except a trip; the page printed to PDF holds the title and every strip value.
- **`--app`** opens `ios-app/www/index.html` with the class of the app and insets as numbers (phone 47 / 34, sideways 0 / 21 with 47 at both sides, tablet 24 / 20). Fails on a field under 16 px, a control inside an inset, a last box that ends under the home bar.

Not possible on this machine and named open in the notes: the iPhone app itself (safe areas, `inert` on an older system, the screen keyboard over the strip), other browsers, a real screen reader. Someone with a computer that can build the app runs `ios-webkit-check.js` and the first ten field tasks before the store build.

### 8.5 Tests in the harness (known answers, no browser)

The harness (`tests/_dom.js`) knows events with their capture phase, focus and selectors, but no CSS and no sizes: a test that needs a width sets `style.width` in px on the elements. Leaving a field there sends no `change`; the strip sends it itself.

| File | Proves |
|---|---|
| `ui-panes` | open, start and first, refresh after new markup, two levels, `when`, taken-over buttons (`el`), registered lists, reveal, marks, badge, preference, event, `destroy` and a second list in its place, a page without `inert`; a press on a kit tab leaves the page's own small tabs as they were |
| `ui-strip` | both kinds; waiting, set, moved cells; `input` held back; Esc; steps; `committed`; `settle` and its sentence after a page, well and unit change; a cell with two fields; refused entry; three keys on a narrow page; after Esc and after a page change the saved value is the old one to the last digit; all in both unit systems |
| `ui-menu`, `ui-shell` | one menu open; rows built new, `stay`, `view` and `why` rows, focus back; switch; order in which a bar and the row over a view give way, also after marks, a changed button text and answers that come later; reminder line one at a time, notes with and without `keep`, one written while the page draws; the Units panel stays open while the page is drawn again; ten rounds over four pages leave the lists of the kit as long as after two; the chip and its one writer; header order; states of *Save* (open all 70 pages: stays green); units panel; `data-w`, `data-h`; left menu without a choice; patch texts still found once |
| `ui-report-order` | moved fields under the old heading, empty `ids`, `rp-skip` cells, blank rows |
| `ui-unit-button` | on the right fields, label text unchanged, both systems, typed unit through the button |
| `ui-take` | register, greyed sources with reason, rows, ticks, null values, undo |
| `ui-dashboard`, `help-dock` | rows and chips · `resolve` order, follow, example and back |
| one per module: `wts-frame`, `schem-frame`, `prism-views`, `wellperf-frame`, `welldyn-frame`, `buildup-views` | every id of the old page exists once; each belongs to one tab; report model equal from every tab; **old results: change one input, look for the three signs of 3.11, change it back**; the named behaviour of section 4 |

---------------------------------------------------------------------------------------------------------------------------------------------------
## 9. Left for later, and why
---------------------------------------------------------------------------------------------------------------------------------------------------

- **Another display unit per quantity** ("all pressures in bar while the rest stays in field units"). 46 files ask "metric or not" as one question; a half answer would put psig beside bar on one screen. The unit button covers typing, 6.4 brings bar and MPa for Metric.
- **Schematic: depths in metres with sizes in inches.** Wanted in much of the world. About 95 places in seven files decide on one unit system and each needs its own look. Own work item after 6.4.
- **PRiSM results in metric.** 477 unit texts in the pressure and decline files, 384 in the DFIT files are written by hand. Entry in any unit comes now.
- **Drag to change the width of the two sides, own layouts per user.** Not asked; more settings to explain.
- **New hand-overs between modules** beyond the four marked *new* in 4.0. First everything that exists gets one place.
- **Engine work** left over by 6.2 (kill rate over the drawn path, circulation down an inner string, rates from tank levels, bore of the schedule, site pressure on more pages): not part of a layout release.
- **Rates and conditions carried over by themselves** between modules: values are only taken by a press (3.12).
- **Order of tabs or pages by the user**: the owner wants the menu as it is.

---------------------------------------------------------------------------------------------------------------------------------------------------
## 10. Questions for the owner
---------------------------------------------------------------------------------------------------------------------------------------------------

The work does not wait for the answers; it goes on with the default.

1. **Left menu.** Hidden, the ☰ button opens it *over* the page, and it goes away again after you pick a page; "Keep open" docks it. Default: yes. The other way (☰ docks it at once) is one line of code, but costs a click more per page change and redraws the page twice.
2. **Help size.** In-depth help for about 270 tabs and pages makes the text in the app grow from 436 to about 740 kB (1.6 % of the page), while the help pictures shrink from 8.5 to about 6.5 MB. Default: yes.
3. **Nodal Analysis PDF.** Today it prints the inputs of the step that happens to be open. New: all inputs of the well: 31 to 39 rows, 3 to 5 result blocks and 1 to 3 charts more. A tick "Steps not opened" in the report template leaves them out. Default: yes, all inputs.
4. **Field units on seven pages that show °C or metres today** (Separator Handling, Heater, Pump Sizing, Flame Arrestor, Flare, Cable Sizing, Voltage Drop; release 6.4). With "Field units" chosen they would show °F, ft and ft/s like every other page; stored values and results do not change. Default: yes.

Decided without asking, can be turned at any time: the names *Upsets* for Scenarios, *Profile* for Traverse and *Steady results*; Save and PDF stay one press; while a test runs, new values wait for one Enter; live values on the Modbus page still start by a press, because starting also records.

---------------------------------------------------------------------------------------------------------------------------------------------------
## Appendix A. What was tried
---------------------------------------------------------------------------------------------------------------------------------------------------

In the test browser with the final reference files, on the 6.1.1 page; the lines marked ● also on the tree of the fault release. Scripts in `docs/ui63/`.

| Check | Result |
|---|---|
| Header with the real controls, ten sizes (`t30`) ● | 52 px, 44 in low windows; controls 595 / 564 / 246 to 268 / 111 px; no overflow |
| Titles of 70 pages (`t50`) | none cut at 1440, 1366, 1280 with help closed; 2 at 1440 with help, 5 at 1024, 17 at 820 with the menu shown: there the short name is used |
| 70 pages with header and compact rows, results on screen (`sweep2`) | fit one screen: 12 → 25 (1440x900), 0 → 18 (1280x720); mean 2.69 → 1.97, 4.02 → 2.48; no control outside, no page error |
| Every card but one closed by the pane rule | 66 of 66 report models equal, chart sizes equal, nothing inside can be focused |
| Tool rows of the six modules, PRiSM also in DFIT, at nine widths (`t36`) | table in 3.5 |
| Free height for six forms of the top at ten sizes, normal and hub page (`t37`) | table in 3.10 |
| Free height of five elements under small tabs, headings and in two columns, twelve combinations of open tabs, three sizes (`t61`) | one number each; the element ends exactly at the edge of the page |
| Old results on the simulator (`t61`) | 206 texts, lowest contrast 5.9 to 1 |
| Strips of all five modules from their real inputs, Field units and Metric, four widths (`t38`, `t33`) | nothing cut |
| Strip that sets together, on the running simulator (`t35`) ● | waiting, set, Esc, ↑ ↓, held order of rates and ratios, second choke leg; no `change` reaches the page; event list: one rates line, one bean line |
| Kit on Flowline: bar, strip, answers, three tabs, seven sizes (`t31`) ● | 84 of 84 report rows equal from each tab |
| Kit on AGA-3 (`t41`) ● | one screen at 1440x900, 1280x720 and 820x1180; 34 of 34 rows equal, 37 of 37 in Metric |
| Kit on the simulator, Live and Steady results, seven sizes, menu hidden, help open (`t33`) ● | tables in 4.1 |
| PRiSM with bar, strip, small tabs from the table and panels beside the plot, 18 views, at 1440x900, 1280x720, 1366x633 and ③ also on tablet and phone (`t62`) ● | plot and side panels fit one screen in every view of ③; heights of today's cards in 4.3; no page error |
| Typed units in PRiSM: `12.8 m`, `300 bar`, `230 m3/d` (`t63`) ● | converted into the store |
| The calls of 3.1 written into `nav()` and `render()` (`t64`) ● | open entry and waiting cells at a page change, notes, open panel during a redraw, free height of a plain page: right in both unit systems; no listener and no list grows over ten rounds |
| What changes while a page stands: answers that come later, marks, another text on the run button (`t65`) ● | free height right at once; the bar never overflows between 330 and 900 px; no old text comes back |
| Host changes: saved value, moved fields, `rp-skip` cells, picture with Live closed (`t47`) ● | fingerprint and three run hashes equal; the four changes fit the pages of 6.1.1, 6.2 and the fault release |
| Keys, `reveal`, menus, left menu, help sheet at six sizes (`t45`) ● | all in sight, both ways |
| Page of the app with insets as numbers, four devices (`t44`) ● | nothing in an inset, no field under 16 px |
| Print to PDF (`t42`) | title and all strip values in the text, one to two pages |
| Dashboard as rows (`t46`) | 1.0 / 1.5 / 1.4 / 4.2 screens |
| Real inputs of Nodal Analysis in a strip | same 1,139 STB/d at bean 40, 220 saved fields equal, right fields for oil, gas, gas lift |
| Unit button in today's fields | 455 of 593 fields, none outside, no page higher; 8 cut (Hydrate, 1280, Metric) |
| Names of the kit against the trees of 6.2 and the fault release | all free but `WTS_nav` and `data-pane`, which are not used here |

Not tried: other browsers, an iPhone, a screen reader, printing on paper. Of the heavy modules the simulator and PRiSM stand in the final frame, PRiSM with the content of today's cards; the others were tried in the frame of the pictures `m-*`, their bars and strips with the final kit. What section 4 calls *computed* or *estimate* is that.

## Appendix B. Screens per page: today → with header and compact rows only (1440x900 / 1280x720)

This is what the pages of 6.4 look like in 6.3, and the limit file starts from it. `home` with its new rows.

| | | | |
|---|---|---|---|
| home 8.3 → 1.0 / 11.5 → 1.5 | help 7.1 → 6.0 / 10.4 → 8.3 | clientinfo 2.2 → 1.6 / 3.4 → 2.1 | wells 2.2 → 1.5 / 3.0 → 1.9 |
| privacy 2.4 → 1.7 / 3.2 → 2.2 | aga3 2.9 → 1.9 / 4.5 → 2.5 | orifice 2.1 → 1.5 / 3.0 → 1.9 | choke 1.5 → 1.0 / 2.6 → 1.3 |
| chokeflow 2.2 → 1.4 / 3.5 → 1.8 | chokecnv 1.0 → 1.0 / 1.1 → 1.0 | chokeperf 2.2 → 1.5 / 3.3 → 1.9 | mcfshr 1.0 → 1.0 / 1.5 → 1.0 |
| turbmeter 1.5 → 1.0 / 2.6 → 1.3 | proving 3.7 → 2.4 / 6.9 → 3.2 | sepqc 3.8 → 2.6 / 7.7 → 3.3 | wts 5.5 → 3.8 / 7.0 → 4.7 |
| testlog 2.6 → 1.7 / 3.6 → 2.2 | bottomsup 1.0 → 1.0 / 1.2 → 1.0 | casing 1.3 → 1.0 / 2.0 → 1.0 | integrity 1.5 → 1.0 / 2.1 → 1.2 |
| flowline 7.3 → 5.1 / 9.6 → 6.4 | lineheat 3.3 → 2.4 / 5.2 → 3.0 | pipesz 1.8 → 1.2 / 3.4 → 1.5 | prism 6.2 → 4.9 / 9.3 → 6.7 |
| oilgas 2.1 → 1.3 / 3.7 → 1.7 | solgor 1.0 → 1.0 / 1.7 → 1.0 | wellperf 9.5 → 7.4 / 13.3 → 9.4 | oilipr 1.6 → 1.1 / 2.2 → 1.3 |
| gasdeliv 2.3 → 1.5 / 3.0 → 1.9 | gaslift 4.1 → 2.8 / 5.5 → 3.5 | welldyn 4.7 → 3.4 / 6.9 → 5.0 | buildup 2.8 → 1.9 / 4.7 → 2.5 |
| schematic 1.4 → 1.1 / 1.7 → 1.2 | wellos 3.7 → 3.0 / 5.0 → 4.0 | modbus 3.4 → 2.5 / 4.8 → 3.3 | historian 5.3 → 3.8 / 7.2 → 4.8 |
| esdhi 1.5 → 1.0 / 2.5 → 1.2 | esdlo 2.1 → 1.4 / 3.5 → 1.9 | hydrate 2.1 → 1.5 / 2.9 → 2.0 | cheminj 8.9 → 6.7 / 12.9 → 8.7 |
| liquidline 1.6 → 1.2 / 2.7 → 1.5 | pipelife 2.6 → 1.8 / 3.5 → 2.4 | h2sroe 1.7 → 1.1 / 2.5 → 1.4 | wellkill 4.7 → 3.2 / 6.4 → 4.4 |
| complfluids 1.7 → 1.1 / 2.9 → 1.5 | sep 1.0 → 1.0 / 1.4 → 1.0 | seprate 1.8 → 1.1 / 3.3 → 1.5 | sephand 6.2 → 4.0 / 11.3 → 5.2 |
| heater 1.3 → 1.0 / 2.3 → 1.0 | vessel 1.0 → 1.0 / 1.4 → 1.0 | tank 2.2 → 1.4 / 3.4 → 1.7 | pumpsz 1.7 → 1.1 / 3.0 → 1.4 |
| arc 1.0 → 1.0 / 1.5 → 1.0 | aircomp 1.0 → 1.0 / 1.4 → 1.0 | flare 3.9 → 2.6 / 5.4 → 3.5 | flareghg 1.8 → 1.2 / 3.7 → 1.5 |
| dispersion 2.4 → 1.7 / 3.4 → 2.1 | prv 1.2 → 1.0 / 2.1 → 1.0 | flamearr 1.3 → 1.0 / 2.3 → 1.1 | gascalc 1.4 → 1.0 / 2.4 → 1.2 |
| fluid 1.0 → 1.0 / 1.2 → 1.0 | gaspvt 3.1 → 2.1 / 4.1 → 2.7 | chem 1.0 → 1.0 / 1.4 → 1.0 | scale 3.4 → 2.3 / 4.5 → 3.0 |
| gensz 1.3 → 1.0 / 1.7 → 1.0 | cablesz 1.6 → 1.0 / 2.6 → 1.3 | vdrop 1.1 → 1.0 / 2.1 → 1.0 | elec 1.0 → 1.0 / 1.6 → 1.0 |
| units 1.0 → 1.0 / 1.2 → 1.0 | analogsig 1.0 → 1.0 / 1.2 → 1.0 |  |  |

## Appendix C. Where every control of today's tool rows goes

Taken from the running page. PRiSM has its own table in 4.3, the header in 3.2, hand-overs and files in 4.0. What is not listed stays in its card.

**Simulator**

| Today | New |
|---|---|
| 3D, 2D · Pause · speed · ESD | bar, on every tab |
| Reset to steady, Start from empty · Cushion unload | *Start ▾*: At steady flow, From empty, With a cushion… |
| Max | ⤢ in the bar |
| Scenarios: 16 faults, slug flow, sand flow-back | *Upsets ▾* |
| Rig-up: eleven items, Restore full rig-up | *Rig-up ▾*, and the switches in Set-up |
| Alarms | alarm line above the picture, its list *Alarms and events ▸*; afterwards Trends & log |
| View: cameras, Auto-rotate · Colour · Labels · Legend · Quality · keyboard list | *View ▾*, as the picture offers them |
| Design vs live | Steady results; also a row in *View ▾* |
| Trends | tab Trends & log; under the present 2D drawing as today |
| HUD: clock | the clock in the bar → speed and time lost |
| HUD: pressures, temperatures | readings of WHP, WHT, Bean, Heater out, Sep P → pop-up; also *View ▾* |
| HUD: rates, GOR1, GOR2, total | readings of Gas, Oil, GOR → pop-up; also *View ▾* |
| HUD: water, BS&W | readings of Water, Water cut → pop-up |
| HUD: tanks, surge pressure, totals | status line → pop-up |

**Schematic**

| Today | New |
|---|---|
| Drawing, Tally, Sheet, Assemblies | tabs; Well data and Report are new tabs |
| ⊕ Equipment | main button *Add equipment* |
| Simple view, True view | switch in the bar on Drawing |
| View: labels, second line, depth scale, diameter factor, Dark, Paper, Add a survey… | *View ▾* |
| Undo, Redo · ⛶ | bar |
| −, 100 %, +, Whole well | upper right corner of the drawing |
| Select, Probe | *More ▾* |
| Keep depths | right end of the typed line |
| File: New, Open, Save as a schematic file, six ways to start, nine examples | *Save ▾*, group "This schematic" (the examples inside *Start…*) |
| File: sheet as PDF or PNG, print, drawing as PNG, copy the drawing, tally as workbook or CSV | *PDF ▾*; the PDF button saves the sheet; on the tab Sheet also *Save the sheet as PDF* |
| Well: ten sections | tab Well data |
| Row: 13 entries | ⋯ in the row panel, and a right press on the row |
| String tabs; + with eight kinds of string, Change, Remove | second line, as today |
| Open checks · Land here · Production packer | facts line: *Checks*, the bottom field with Enter, *Packers* |

**Nodal Analysis**

| Today | New |
|---|---|
| Steps ① to ⑦ | bar; ⑦ Studies is new, Report is ⑧ |
| Seven examples | *More ▾*; also on the start card of an empty well |
| Play in time · Import from PRiSM, Build-up, DFIT · Use the Separator QC GOR | *Send to ▾* · *Take from ▾* |
| Pressure & temperature, Correlations, Flow-regime map, Liquid loading, Choke; TVD, MD | view *Profile*, as its small buttons |
| Sensitivity, Bean schedule, Operating envelope, Depletion forecast, Tornado, Matrix, Cases, gas-lift curve, ESP sweep and their run buttons | step ⑦, one main button *Run*; the gas-lift curve also on ④ |
| Design, Diagnosis of the gas lift | step ④ |
| Compare, tune | main button of ⑥ |
| Export CSV, CSV bundle, lift-curve and PVT tables as files | *PDF ▾* |
| Annulus limits (a card on ①) | ③ *Annuli* |
| Worst-case discharge (a card on ⑤), Run all wells | step ⑦ |
| Lift-curve and PVT tables | step ⑧ |

**Well Dynamics**

| Today | New |
|---|---|
| Play, Step, Speed, Reset, Shut in | bar; Shut in at its right end |
| Bean, separator, foamer, lift gas, pump speed, each with *Set* or *On* / *Off* | strip; Enter or "Set 2 values" |
| Back to nodal analysis, Open Well Performance | model line in the bar, and *More ▾* |
| Mark | flag at the time line, *More ▾*, key M |
| CSV · Save and Open replay file | *PDF ▾* · *Save ▾* |
| Build-up to PRiSM · Import from PRiSM | *Send to ▾* · *Take from ▾* |
| Time slider, Continue from here, layer list, seven chart tabs | tab Live |
| Scenario with *Apply preset* | first cell of the strip |
| Start, static well, liquid, reservoir, prior history, events, cycle, cases, methods | tab Set-up |

**Build-up**

| Today | New |
|---|---|
| Load gauge data, Load allocation, Load from historian, Use the current PRiSM dataset, Load demo | tab Data: *Import ▾* at the head of each half; a chosen file loads by itself. The example also in *More ▾* |
| Lists for columns, units, times and zones | fold in Data, opens by itself when the read is doubtful |
| Copy from PRiSM well inputs · Open this build-up in PRiSM | *Take from ▾* · *Send to ▾* |
| Settings (filters, models, limits) | *More ▾* → Analysis settings…; the two alert limits in Trend |
| Analyse, Cancel | one button in the bar |
| Add a missed shut-in…, 24-case check | *More ▾* |
| Copy for your AI assistant, Download | *PDF ▾* |
| List of tests, actions of a test (exclude, window, model) | tab Tests |
| Ask, Sign off, Withdraw sign-off | tab Review |
| Links Tests, Trend, Review, Report above the results | the tabs |

---------------------------------------------------------------------------------------------------------------------------------------------------
## Findings not taken
---------------------------------------------------------------------------------------------------------------------------------------------------

All 95 findings of the four reviewers are worked in. These parts of them are built differently:

- **Waiting value with a dashed border** (engineer): solid yellow instead. Dashed already means "worked out from others" in the approved picture.
- **Tab "Steady check"** (engineer): it is called *Steady results*, nearer to the word in the picture the owner approved. Everything else of the finding is in 4.1.
- **"×10 (runs ×3)" in the bar** (engineer): it stands at the start of the status line, because the bar has no free place at 1,084 px. The clock in the bar opens the details.
- **Nodal panes 440 px high at 1366x633** (engineer): 395. The small tabs take 34 px, and the flat strip that would have saved 13 px cuts numbers.
- **`WTS_nav` as name of the left menu** (one design): taken by the app's page opener, nine places call it. It is `WTS_sidebar`.
- **WHP and WHT also in Nodal Analysis and Well Dynamics** (one design): these two pages keep THP and THT. The words stand in engine messages, plots and tiles of the report and in 37 test files that this release does not touch; half a change would put both names on one page. The chart tab that said WHP is changed.
- **Order of the boxes on Steady results** (one design): another order. With the proposed one the tab needs 724 of 711 px as soon as a warning stands; with this one 699.
- **Second line of a bar as the first step when it is narrow** (reach): two steps come before it (short forms; *Take from* and *Send to* into *More*), because a second line costs 36 px of every plot.
