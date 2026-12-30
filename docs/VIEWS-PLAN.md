# Views of the surface well test package (release 6.7)

The owner picked six of ten drawn ways to look at the package and wants to change between them: **See inside, Process train, Valve line-up, Pressure ratings,
Four cameras, Walk the line**. The CAD model (3D) and the live P&ID (2D) stay the standard; Classic 3D / 2D stay as they are.

## 1 What the user gets

- One control at the picture, always in sight on the tab Live of the simulator and in Mini WellOS (Form data and Modbus data): it shows the name of the view on show and opens a
  list with a small drawing, the name and one line for each view. One press changes the view. The choice is kept on the device (the present `picture` preference); the running test goes on.
  View > Picture lists the same names. 3D|2D goes on working: every view belongs to one of the two kinds.
- Each view has its own few switches (max. three groups) in a slim row on the picture's own area and, where it needs one, a panel under or beside the picture.
- Every view opens on a desktop, a tablet and a phone (390 px, touch), in metric and imperial, with 1,5 decimals, and in full screen, without a page scroll on 1440x900, 1280x720 and 1366x633.
- Every view gives a picture for the report through the carrier (2400 x 1500), says in words what it cannot show, and has names for screen readers and keys for all its controls.
- An item that is out of the spread, optional items (DS-101, CK-102, T-202), V-101 out, a tripped ESD, no data yet, and Modbus data with few links all show correctly.

## 2 Rules for all views

1. Facts come from `WTS_simRig.view(state, {live})`: no view works out flow, valve or alarm by itself. What the engine does not know is said ("by the line-up, not simulated", "example", "—"); nothing is invented.
2. Numbers only through `fmt` / `fmtParts` / `units.conv` of the host. No fixed unit text. Actions only through `onAction` / `onPick`; in Mini WellOS (none given) nothing looks operable.
3. A view is a picture of the door (`WTS_simView.register`), complete per METHODS and CAPS, with `dispose()` that leaves nothing. Draw only when something changed. No timers; `frame()` drives. Values read from storage are validated and escaped.
4. The picture `cad` and `pid` of 6.6 stay pixel-equal with a view not chosen; no engine result changes; reports of a user who never picked a view stay the same.
5. The look: light ground, dark outlines, the line colours of the P&ID / CAD model (`WTS_simRig.COLOURS`), letters >= 11 px, touch targets >= 40 px on touch. The frame round it is that of the app.
6. New engineering content (valves by the line-up, ratings, job steps) is a screening aid / example and says so; it is entered or confirmed by the user, stored per well, and travels with the project.
7. No other company, product or domain is named anywhere. Plain English.
8. Loading a file touches nothing. No regex lookbehind, no `:has()`; must run on iOS 15. Single IIFE per file, self-test at the end.

## 3 The views

| id | name | kind | file |
|---|---|---|---|
| `inside` | See inside | 3d | `49-calc-simview-inside.js` |
| `train` | Process train | 2d | `49-calc-simview-train.js` |
| `lineup` | Valve line-up | 3d | `49-calc-simview-lineup.js` |
| `ratings` | Pressure ratings | 3d | `49-calc-simview-ratings.js` |
| `cams` | Four cameras | 3d | `49-calc-simview-cams.js` |
| `walk` | Walk the line | 3d | `49-calc-simview-walk.js` |

**See inside**: Closed | Cut open | Glass; parts Vessels, Pipes, Heater, Choke; content Levels | Speed | Sand. Vessels cut open with oil, water, gas, the weir and bucket, the heater bath with its coil, both halves of the surge
tanks, the gauge tank; pipes of glass with what runs in them (before the separator all three together). Panel: the choke cut through the bean in true proportions of bean and pipe with pressures, temperatures and "sonic" only when the engine says so; V-101 from bottom to top
with weir and trip marks; what the colours mean. Levels move with the test. Sand only with sand in the state.

**Process train**: every item in one row in the order of flow at one scale, front elevation; under it on the same places pressure and temperature (switches: Pressure, Temperature, Speed, Gas share), three branches after V-101 (gas, liquid), a pressure scale that shows 3,000 and 5 psi together,
the hydrate line, the loss in the choke; Now | Now and 1 h ago (greyed with the reason while no such history is there). In one row | As it stands (true distances of the model). Works without WebGL.

**Valve line-up**: green open, red shut signs at every valve (also with a shape, for colour-blind users); the way of the flow in colour; dead legs grey; a part shut at both ends orange. Now | As planned | Difference; Valves, Flow path, Dead legs, Tags; a job: Bypass the heater, Change the choke leg, Shut in.
Valves of the engine show their state. Hand valves (tree, manifold, heater, drains) stand by the line-up of the rig-up and are marked "by the line-up, not simulated". The user can set each hand valve as found (check list, with who and when), which gives *Difference* and the check sheet to print. A job numbers its valves and plays
the steps one after the other in the picture; it works nothing in the simulator unless the user presses the simulator's own action. The plan of a job always keeps a way for the flow (open first, shut after) and names what is left holding pressure. Says "Follow the procedure of your site".

**Pressure ratings**: Rating | Share in use | Test pressure; Weak points, Alarms, Relief valves; Now | Well shut in | Worst case. Every part in the colour of its rating class, a flag where one rating ends. Bars per zone: now, worst case with its cause. What protects the weak side, from the trips and relief settings of the engine.
The table of ratings is editable per zone (rating, test pressure, source note), stored per well; until the user has confirmed them they read "example". Over 100 % or a relief setting above the rating of what it protects is a red line. Never a green tick on an example rating.

**Four cameras**: 1 | 2 | 4 pictures (tree and choke, heater and separator, tanks, flare), each with its numbers and their curves (last hour, last 10 min) from the trends that the host keeps; an alarm can turn the camera to the item, or Stay. One WebGL context for all. A phone shows one at a time with a way to the next.

**Walk the line**: eye height, stops from wellhead to flare with only the items of the spread, Back / next stop, look round with finger or mouse, walk along the path, a small map (press = go there), readings on the item itself, what to look for at each stop, Names, Quiz (asks for a valve or gauge, takes the press as the answer, keeps the count, says the answer).
Reduced motion: jump instead of walk.

## 4 How to build a view

The common base stands. A view is **one file**, `49-calc-simview-<id>.js`: the six files are there with `ready: false`, name, one line and icon. Write the view in it, set `ready: true`,
and both pages offer it (nothing else has to be told). `tests/_simview-demo.js` has three small complete views (`demolook`, `demoworld`, `demoflat`) that use every piece; read them first.

### 4.1 What a builder may touch

| may | may not |
|---|---|
| his own `49-calc-simview-<id>.js` | `38-wts-live.js`, `63-wellos.js`, `49-calc-simview.js` (door), `40-calc-simrig.js`, `31-*` |
| his own tests `tests/simview-<id>*.test.js` | `simview-views.test.js`, `simview-kit.test.js`, frozen fixtures, the demo views |
| `49-calc-simview-kit.js`, `49-calc-simview-cad.js`: only additive (a new function, a new optional field), in a commit of its own, `simview-*` green, the CAD model without a look still pixel-equal | anything there that changes what is |

Not in a view: timers, `setInterval`, a listener on the document without its end in `dispose()`, `:has()`, regex lookbehind, storage of its own, a number that is not from the state or from an entry of the user, a unit as fixed text.

### 4.2 The frame: `WTS_simView.kit.mount(el, o, def)` → Promise of the whole handle

```js
var K = DOOR.kit;                                    // take it inside mount(), not while the file loads
DOOR.register({ id: 'inside', kind: '3d', label: 'See inside', ready: true, needs: ['webgl2'], desc: '…', icon: '<path …/>', mount: function (el, o) {
  return K.mount(el, o, {
    id: 'inside', name: 'See inside',                // id = first part of all kept names
    groups: [ { key: 'cut', label: 'Vessels', values: [['shut', 'Closed'], ['open', 'Cut open', 'tool tip'], ['glass', 'Glass']], def: 'open' },
              { key: 'parts', label: 'Parts', multi: true, values: [['vessels', 'Vessels'], ['pipes', 'Pipes']], def: ['vessels'] },
              { key: 'show', label: 'Content', values: […], def: 'levels', why: function (v) { return v === 'sand' && !sand ? 'No sand in the well stream' : ''; } } ],
    foot: { title: 'Choke and separator', cols: [ { name: 'CK-101', w: 1.2, min: 260, draw: function (w, c, view, cx) { return { D: shapes, h: height }; } } ] },
    say: function (view, cx) { return ''; },         // right end of the row of switches; left out where it has no room
    change: function (key, value, cx) {},            // a switch was pressed; the picture and the panel are drawn again by themselves
    press: function (id, via, cx) {},                // a button ['b', …] of the panel
    seen: function (view, diff, cx) {},              // new state (at most every 120 ms); diff.first the first time
    options: { acts: false },                        // false = nothing of the simulator can be worked in this picture
    look: function (cx) { return {…4.3…}; }          // EITHER a look of the CAD model
    // own: function (cx) { return {…4.5…}; }        // OR it draws by itself
    , over: function (base, cx) { return { dispose: function () {} }; }      // methods that replace those of the handle; dispose runs before the picture ends
  }); } });
```

`cx`: `o` (options of the host), `val` (`val.cut === 'open'`, `val.parts.pipes`), `F` (frame), `view()` (the last rig view or null), `api` (look only), `h`, `own`. Keep own things on it (`cx.rec = …`).

- **Switches.** At most three groups. Kept on the device as `<id><Key>` (`insideCut`), several as words (`'vessels pipes'`, `'none'`); a kept value that is not in the list is the start value. The kit does names, arrow keys, 40 px for
  fingers, and turns groups into lists from the last one on when the row is too narrow. `F.set(key, value)` as if pressed; `F.show()` asks `why` again (call it in `seen` when the reason hangs on the state). `why` keeps a switch from being pressed, but a kept value may have a reason against it today (sand was chosen, this stream has none): the view then shows its start value and says why.
  `there(v)` → false leaves a value out of the row and the list (a stop at an item that is not in the spread); `F.show()` asks it again..
- **What ends with the view.** `cx.atEnd(fn)` runs once when the view goes, also when it was given up while it was still being built (a page may change in that moment). `cx.onWell(rec, fn)` = `rec.on(fn)` that waits until the view stands and ends by itself.
- **Panel.** Under the picture; beside it in a low wide box; a sheet behind a bar in a small one (then `cx.F.stageSize().open` is false until asked). Its height never shrinks while numbers change. `draw(w, c, view, cx)` gives shapes for the width `w`; `c = {measure(text, size, weight), touch, report, button: height of a button}`.
  It is drawn with every new state, so it must be cheap (< 3 ms). In the report all columns stand side by side; leave buttons out when `c.report`.
- **`F.box({title, wide, make(body, done), onClose})`**: a box with fields of its own (check list, ratings table). Plain elements; classes `svk-b`, `svk-b is-main` for buttons. Keys and entries in it do not reach the page. Esc and × close it. For a failure say why (`cx.api.tell(text)`, or a line in the box).
- `F.openFoot(true)`, `F.refresh()` (panel again), `F.corner()` (the pages put the control "which view" and Fit there: **lower right corner of the picture stays free**, 260 x 40 px, on a phone and in low windows; it comes as `insets.keep`).

Shapes for panel, flags and signs (one list for page and report): `['r', x, y, w, h, fill, line, width]`, `['t', x, y (base line), text, size, weight, colour, 'start'|'middle'|'end']`, `['p', path, fill, line, width]`,
`['b', x, y, w, h, colour, label, size, id]` a button. Every colour is a full colour, no CSS variables. Helpers `K.T`: `text, head, para(x, y, text, w, measure, {most})`, `bar({x, y, w, h, lo, hi, parts, marks}, measure)`,
`curve({x, y, w, h, pts, t0, t1, lo, hi, col})`, `table({x, y, w, cols, head, rows}, measure)`, `swatches(x, y, w, list, measure)`, `move(D, dx, dy)`; each gives `{D, h}` (text and head give one shape, move a list).

### 4.3 A look of the CAD model (See inside, Valve line-up, Pressure ratings)

All fields are optional. `view` = `WTS_simRig.view`; `part` = `{role, eq (item), line, name, at, …}`; `api` = 4.4.

| field | what |
|---|---|
| `start: {az, el}`, `fit(view)` → item ids, `views: {name: {of, az, el}}` | first camera, what Fit shows, cameras of its own. The left mouse button, a finger and the keys turn it as before |
| `room(area, insets)` | takes something off the area `{x0, y0, x1, y1}` the start view is fitted into (change the object), for names of its own or for the buttons of the page (`insets.keep`). Only with `start` |
| `legend: false`, `cube: false`, `list: false` | leaves out the pipe service list, the cube, the list under the pointer |
| `section(id, view)` → true or `'glass'` | this item stands cut open: `separator, surge, surge2, gauge, heater`. `'glass'` = open as well, and its front half stands there in glass (role `front`), so that levels, coil and weir show through. A shell that is only painted with `a` below 1 is empty |
| `arrows`: `false` or `(ids, view, flows)` → true, false or undefined | the arrows of the flow: none, or for each one there, not there, or as it flows (undefined). `ids` = the lines it stands at. For a plan or a job that differs from the running test. Asked again with `api.repaint()` |
| `key(view)` → text | what else the shapes of `add` / `drop` depend on: another text = built again (about 0.3 s, beside the old one). Not for things that move |
| `add(m, view, api)` | parts of its own: `m.part({role, col, press, …own fields})` then `m.box(c, size, ex, ey)`, `cyl(a, b, r, seg, r2)`, `tube`, `rod`, `sweep(points, r, seg, bend, caps)`, `lathe`, `torus`, `beam`, `strip`, `poly(points)`. Metres; x to the flare, y up, z to the viewer. `press: 'id'` makes it pressable |
| `drop(part, view)` → true | takes a part of the model out. When every part of an item is out, its plate with letters goes as well |
| `never(id, view)` → true | this item is never in the picture: the line "Outside: …" of a phone does not name it |
| `live(list, view, api)`, `draw(m, entry, view)` | parts that move: push `['x:name', eq, …numbers]` (rounded, so that an equal entry is not drawn again); `draw` builds each one |
| `paint(part, view, base, api)` → `{c, a, lc, lw}` or null | colour, alpha (below 1 = glass, 0 = not there and not pressable), colour and width of its lines. Called for every part with each new state: no work in it, only a look into a table made in `seen`. `api.repaint()` when something of its own has changed |
| `flags(list, view, {tier, report, set}, api)` → list | filters, changes or replaces the flags. One of its own: `{id, at: [x, y, z], tag, cells: [{pre, v, u}], words: [], status, say, item, rank}`, or `shape(f, {tier, measure, report, touch})` that writes `f.w, f.h, f.draw`. They look for a free place by themselves |
| `marks(view, {tier, report, set, touch}, api)` → list | many small signs: `{id, at, w, h, draw: shapes, col, round, on: may stand on its point, prio: low = first, up, clear, say, press: true, pressed, item, valve}`. `up` = so many px above its point it would like to stand (with `on`); `clear: true` = the lines of the flags keep off it, and it keeps off them. No two lie on each other or under a flag; with a line to the point when they had to move. For fingers the kit takes the nearest one within reach; `K.cad().bow(r, 'open'|'shut'|'part'|'')` = the valve sign |
| `press(w, via, api)` → true = done | `w` has `mark`, `flag`, `press` (own part), or `item`, `valve`, `line`. Without true the CAD model does what it always did (opens the card of the item) |
| `seen(view, diff, api)`, `tick(seconds, view, api)`, `end()` | new state; every frame while it stands (for a tour or a step after step, no timer needed); the end |

**Parts of the model.** Fields: `filler` (true: the filler of the heater bath, no pressure part), `role`, `eq` (item; none on pipes, tees, their flanges and supports), `line` (one or more line ids with a space between), `valve` (id of `view.valves`), `inst` (dial, gauge glass, meter), `name`, `small`. Roles: vessels `shell head wall roof front inside rim plate nozzle coil fireTube bath bathTop`,
pipework `pipe flange support`, valves `valveBody valveFlange bonnet handwheel actuator stem`, readings `instrument face needle glass meter meterHead board marks`, content `oil oilTop water waterTop sand limit`, the rest `skid platform ladder handrail stack band flame guy anchor cable concrete panel button fuel grid`.
An item that is taken out keeps its pale ghost (`view.items[id].draw === 'out'`): give null for its parts, or it looks as if it were there. A pipe without flow is pale in `base.c`; whoever paints pipes tells it by `view.lines`. Own parts with `shadow: false` throw none (a line on the ground).

`report`, `host`, `name` come from the kit. Cost: the model has about 55,000 triangles; a look may add as many again. `K.cad().routes(view)` = the pipes `[line ids, points]`; `lay(view)` = `{place, valves: [[id, kind, line ids, point, axis, up]], dials: {id: [item, point, foot, reading]}, glasses: {id: [item, level, x, z, y0, y1, …]}, heads: [[id, item, point, foot]], …}`;
`corners(id, view)` = the box of an item; `middle(view, line)`; `wideOf(view, ids)`, `pipeR(inches)`; `cell(view, ref, set)`, `wordsOf(view, id, set)`, `listOf(view, id, set)` = the words of the flags.

### 4.4 `api`

`lib, view(), cam(), size() → {w, h}, tier(), set, touch(), measure, tell(text), parts(), project([x, y, z]) → {x, y}, onTop(x, y), sees(point, slack), repaint()` (colours), `live()` (moving parts), `refresh()` (texts of flags), `relabel()` (flags and signs, new places),
`rebuild()` (shapes), `go({az, el, s, c}, quick), show(ids, az, el)` (so that these items fill the picture). The handle carries it as `.api`; `peek()` gives flags, marks, parts and camera for tests.

### 4.5 A view that draws by itself (Process train, Four cameras, Walk the line)

`own(cx)` → object or Promise, drawing in `cx.F.stage` (`position: absolute`, sized by the kit):
`size({x, y, w, h, mode, open})`, `frame(view, seconds, d, state, live)` (every frame; `d` is only there when the state has changed: **draw only then**, or while something of its own moves), `refreshUnits()`, `setInsets(i)` (`i.keep` = boxes of the page over it), `report(x, {w: 1600, h: 956}, view, cx)` on a 2D canvas below the common head,
`setPaused(yes)`, `dispose()`, and any other method of the door it can do (`fit`, `zoomBy`, `focus(id)`, `view(name)`, `setReducedMotion`), `caps` for what it offers. Give the picture `role`, a name and keys. `K.cad().svgPaint(g, shapes)` draws shapes into an SVG group (own `NS`), `inkPaint(x, shapes, dx, dy)` on a canvas.

The spread in perspective, in one or more windows of one canvas (class `wts3d-canvas`; never a second WebGL context):

```js
K.cad().world(canvas, { getState: o.getState, getLive: o.getLive, fmt: o.fmt, fmtParts: o.fmtParts, units: o.units, onError: o.onError, section: fn, key, drop, add, live, draw, paint, own: true, gone: o.gone })   // as in 4.3; gone: 4.5; plate: (item, view) → false leaves its plate out; own: paint(part, view, base, null, window id)
  .then(function (w) {
    w.onBuilt = again;                               // another spread has been built
    w.size(cssW, cssH, ratio);                       // ratio at most 1.5
    if (d) w.take(state, live, view);                // in frame(), only with d → null = nothing new
    if (w.busy) return;                              // it is building; the old picture stays
    w.draw([{ id: 'tree', x: 0, y: 0, w: 400, h: 300, cam: cam, sky: true, arrows: true }]);       // always all windows
  });
```

Camera = `{eye: [x, y, z], az, el, fov}`: `w.toward(eye, point, fov)`, `w.around(points, az, el, fov, w, h, rect)` (these points fill the window). `w.project(cam, w, h, point)` → `{x, y, behind}`, `w.hit(cam, w, h, x, y)` → `{part, d, at}` or null, `w.sees(cam, point, slack)`, `w.placeOf(id)`, `w.still(list, w, h, ratio)` → canvas for the report, `w.repaint()`, `w.rebuild()`, `w.end()`.
A light that stands still throws the shadow of the spread on the ground (`sun: [az, el]`, `shadow: false` = none). `w.hit().part` has the fields of 4.3: `part.valve` or `part.inst` for the quiz, `eq`, `line`.
**Given up while it is built.** The host gives every picture `o.gone()`: true when another one was chosen meanwhile. The CAD model, `world` (hand on `gone: o.gone`) and the P&ID ask it between their steps, stop, take away what stands and reject; the kit then ends the frame. A view with long steps of its own passes `{gone: o.gone}` to `DOOR.steps`.
**Signs and readings over a scene**: `w.project` gives the point, `w.sees(cam, point)` whether something stands before it, `K.cad().spots(list, {x0, y0, x1, y1}, {keep, mind})` a free place for each: list `{px, py, w, h, on, prio}` → `x, y, ok, lead` (line from the point `px, py` to the sign, `[dx, dy]` or null). Draw them with `svgPaint` in an SVG over the canvas (`pointer-events: none`; what can be pressed is a button of its own).
A window may have its own arrows and plates: `arrows: function (ids, view)` → true = these lines have their arrows here, `signs: function (item, view)` → true = its plate with letters is here (for a window that leaves out items with `paint` → `{a: 0}`).
Four windows cost 3 to 6 ms of script a picture. While the eye walks draw every frame, else not.

**Items without the graphics card** (Process train): `K.cad().flat(view, {cam: {az, el, c, s}, w, h, ratio: 2, keep, move, section, paint})` → a canvas with a clear ground, in the look of the CAD model (light, outlines, levels, needles, flame; no plates, no arrows). `c` = the middle in metres, `s` = px per metre, both after the move;
`keep(part)` → true takes a part, `move(part)` → `[dx, dy, dz]` in metres puts its item elsewhere, so a row is `x` of `corners(id, view)` minus where it shall stand. `el: 0` is a true elevation; a small angle shows the tops. Leave out `line` parts (the pipes between the items are the view's own) and, by `valve` and `inst`, what then hangs in the air.
About 30 ms for 1160 x 250 px, the first time 100: draw it at the start, with another size, and when `d.key || d.sizes || d.levels.length || d.items.length` at most once a second, not with every state; text and curves stand in an SVG over it.

### 4.6 What a view keeps

- **On the device**: its switches, by the kit. Anything else small: `cx.o.store('<id>Name', text)`, read from `cx.o.options` (validate it). Only after a press.
- **For the well**: `var rec = K.record('<id>', clean)`. `clean(raw)` gets whatever stood in the storage (null, a text, another release, a hostile file) and returns a complete record: every field checked, texts through `K.words(text, most)`, unknown fields dropped. `rec.get()` a copy, `rec.set({changes})` → `{ok}` or `{ok: false, error: a sentence for the user}`,
  `rec.clear()`, `rec.any()`, `cx.onWell(rec, fn)` (another well or project). All views share the key `wts_simviews`, 24,000 characters per well; it changes with the well and travels in project files by itself. Show texts of a user with `textContent` or shapes, never with innerHTML.

### 4.7 The past

`K.past(cx.o, 'sep.p', 3600)` → `[{t: seconds before now (≤ 0), v: field units or null}]`, oldest first, or **null** = nothing is kept of it: say so ("Nothing is kept of this reading yet"), draw nothing. Names are those of `WTS_simRig.TABLE.reads`. The simulator has 50 of them: every 5 s of test time for up to 4 h
(pressures and levels of the main items, choke outlet, LP gas), the meters `FE-101, FT-101, FT-102`, and temperatures, flare, `FT-201`, volumes and the rest since the page was opened, for 2 h; an item that is out has none. Mini WellOS has what is linked, from its own record, in time of the clock. `K.thin(points, n)` before drawing, `K.span(points, least)` for the scale.
The last point may be 5 s old (test time): end a curve with the present reading. Ask with a new state, not with every frame.
In Mini WellOS the readings that have no variable of their own (`ck.pin, ck.t, htr.tin, esd.p` …) have a present value in Form data but no past; the bench gives only what the engine keeps.

### 4.8 Facts

`view.valves[id]` = `{x: 0…1 | null, st, why, status, act}`; `view.lines[id].st` = `flow | still | unknown`, `.blind`; `view.items[id].draw` = `in | out | absent`; `view.levels`, `view.reads`, `view.trips` (limits), `view.alarms`; header of `40-calc-simrig.js`. Text of a reading `WTS_simRig.readText(read, fmt)`, of a valve `valveText(valve, fmt)`. The colours are `WTS_simRig.COLOURS`.
A user's own pressure (rating) is kept in psig and shown through `cx.o.fmt(v, 'pressureG')`; entries in display units go back through `cx.o.units.conv`.

### 4.9 Checks

1. `node prism-build/simview-bench.js --pic <id> --case R01,R05,R30,S09,W04 --size 1156x637,1084x415,788x560,364x480 --report --text --out DIR` (through `slot.sh`): pictures, the report picture, small or touching letters. `--opt insideCut=glass` sets a switch, `--metric`, `--time`, `--life`, `--sheet --case all`. **Look at every picture.** 1084x415 is the picture in a 1366x633 window.
2. `node prism-build/simview-check.js --pic <id> --out DIR`: works every switch by mouse, finger and key in four boxes.
3. `node prism-build/accept-test.js --html --file simview-views.test.js --grep "<id>:"` after a rebuild: the promises every view keeps (whole handle, in and out five times, 70 cases, every switch, metric and 1,5, Modbus data, hostile records, sizes). They hold from the moment `ready` is true.
4. His own `simview-<id>*.test.js` with `_simview-cad-box.js`: `start(app, 'R01', {}, {pic: '<id>'})` → `{h, el, run(n), text(), part(name), send(element, type, {…}), press(point), sim, use(sim), log}`. What the view says of the plant is checked against numbers worked out by hand, not against its own output.
5. In the page: Live of the simulator and Mini WellOS at 1440x900, 1366x633, 820x1180, 390x844: no scroll of the page, the corner free.

Limits: letters 11 px, targets 40 px for fingers, at rest no drawing, `_simview-limits.js` (`view`) for time and shapes, 5 MB after 25 times in and out.

### 4.10 Help (record)

- Topics `views`, `inside`, `train`, `lineup`, `ratings`, `cams`, `walk` stand in `48-calc-help-t-wts.js`. Mini WellOS has one topic of its own, `wellos:views` (what differs there), and links to these. A changed switch, button or
  panel word of a view belongs into its topic in the same branch: `tests/help-views.test.js` (HV3) reads the mounted view and looks for every switch and button in the topic, HV4 does the worked examples.
- `?` and F1 open the topic of the view on show: `viewTopic(id)` in `38-wts-live.js` and `63-wellos.js` sets `data-help` on the picture, on the tab Live and on the button that chooses the view (`views` for the CAD model, the P&ID and the
  classic pictures, whose tab keeps the topic `live`). A new view needs its id in both.
- Pictures `viewlist-d` and `v-<id>-d` in `help/img/wts/`: action `simPicture` in `help-shots.js`.
- The view files count for the review stamp of the guide `wts` (`SRC_OVERRIDE` in `help-content.test.js`): after a change of a view read its topic again and stamp.

## 5 Record of 6.7

**Built.** The base (kit, picker on both pages, looks and windows of the CAD model, record per well, bench and check tool), then the six views, each built in its own branch, checked by a second engineer against the raw state of
the engine in all 70 cases, and joined. All six are `ready`. CAD model and P&ID stay the standard; who never picked a view sees what 6.6 showed.

**Added to kit and CAD model by the builders**, all optional, nothing changes without them: `there` (4.2), `room`, `never`, `up`, `clear`, `filler`, the plate that goes with its item (4.3), `plate`, `arrows` and `signs` of one window, `gone` (4.5).

**Corrected when the views were joined**
- A picture that was given up while it was still being built was built to its end: after fast switching up to three lay on each other for some seconds, each with its own graphics context, and one that failed left its sheet in the page.
  Now it stops at its next step and leaves nothing (`gone`; `simview-giveup.test.js`). The picture of the other kind (the P&ID behind 2D while a 3D view is on show) stays, paused and hidden, on purpose: 3D|2D changes at once.
- Mini WellOS, Form data: a well without entries showed 69 °F behind the choke against 126 °F on the simulator page (the sample flow of the engine holds the numbers of the old laws, for the frozen engines). It now has the numbers of the
  simulator page, and a well with entries runs on them although that page was not opened since the start of the app (`livedata-form67.test.js`). The simulator page itself always starts from its own calculation and never had the fault.
- Tests that list the pictures of the View menu word for word: `simview-host` SVH1, SVH1b, SVH3, SVH5, `simview-wellos` SVW4, SVW8, SVW9, `wts-content64` CT7.
- `simview-bench --text`: a line under a layer with a `z-index` counted as running through the text over it (titles of the curves of Process train).
- Search box ("Zero skin", worst-case discharge of Nodal Analysis): in a low window the field stood under the lower edge, because only the page was slid and not the box inside it; the jump looks at the place once more when the heights of the opened tab stand (`ui-kit64` UX7b).

**Measured** (Chromium, software graphics): 57 changes that pass every ordered pair of the six views, CAD model and P&ID, at x10, with ESD, reset, items in and out, V-101 out, metric, 1,5, full screen; on the simulator page (1440x900 and 390x844), in Mini WellOS with
Form data and with Modbus data, then four changes of well: no page error, one graphics context, no second picture, no scroll of the page. Memory after 8, 32 and 64 changes: 32.1, 34.2 and 35.2 MB on the simulator page, 30.3, 32.1 and 32.9 MB in Mini WellOS (it keeps the past of the readings meanwhile); listeners and page nodes stay level.
Frames a second at x10 at 1440x900: CAD model 38 to 60, the views 43 to 61. CAD model and P&ID are the same as in 6.6 to the pixel in R01, R05, R30, S09, F06 and W04, on the screen and in the report picture (but for the date and time of day printed on it).

**Known limits.** Checked in Chromium only, not on a device. Hand valves stand by the line-up, ratings are examples until the user confirms them, the advice at the stops of Walk the line is ours: all three say so. With software graphics the 3D views
draw fewer pictures. Quick Report keeps no pictures of pages (as before); the report of the page has the view on show.
