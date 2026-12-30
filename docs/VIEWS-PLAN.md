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
