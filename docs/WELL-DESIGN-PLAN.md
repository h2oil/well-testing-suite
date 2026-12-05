# Well design, integrity and reporting — plan (5.1 – 5.5)

Status: draft for the owner, 2026-12-04; the detailed implementation plan is docs/V5X-PLAN.md. Sits after the 5.0 release (docs/V5-PLAN.md); nothing here changes the 5.0 lanes except the
two small hooks in §4 that 5.0 L5 / L7 can take if they have room.

Source: a feature review of a commercial cloud well-engineering platform (owner request, 2026-12-04). Per the project rule no company,
product or partner is named here; features are described generically. Their claims are marketing copy, not verified capability.

---

## 1. What the reviewed platform offers (generic inventory)

| Area | Advertised capability |
|---|---|
| Trajectory | targets / formation layers, build-to-target and automatic design, survey register (plans, definitive surveys, QA plots), sidetrack intersection, plan / section / ladder / travelling-cylinder plots, 3D viewer, uncertainty ellipsoids and anti-collision to the industry error-model standard, geodetic CRS conversion, JSON API |
| Casing design | triaxial (von Mises) design, API 5C3 ratings and custom envelopes, load-case templates per section, one-click whole-well load picture, rule-based load generation, thermal loads, packers / cement configurations, catalogues, limit plots, result dashboards |
| Tubing design | transient multi-string thermal simulator (production, injection, circulation, shut-in), EoS + black-oil fluids, packer loads on tubing and casing, nested operations |
| Annular fluid expansion | annulus pressure build-up from volume / temperature change, chained runs, bleed / top-up, formation ballooning on / off, transparent method notes |
| Drilling mechanics | torque & drag, buckling, BHA editor, hydraulics (Newtonian / Bingham / power law / Herschel-Bulkley, Fann conversion, ECD, hole cleaning, nozzle optimisation), surge & swab (incl. heave), casing wear, fluid train / displacement tracking |
| Blowout & kill | steady blowout rates (Monte Carlo on inputs, weighted rates), dynamic kill (25 runs at once, pump curves, relief well), reservoir IPR / PI / AOF |
| Time & cost | automated time and cost estimates from design parameters with rule sets, offset data, concept ranking |
| Data platform | versioned well repository, well hierarchy, legacy-database migration, role-based access, audit trail on every data event, REST APIs, AI tool layer |
| AI assistant | intent → simulate → validate → deliver, on the validated physics engine, human approval, change log |
| Reporting | report built the moment a run completes; spreadsheet workbook with native editable charts; schema-driven report definitions (reusable layouts); print-ready layout (orientation, repeated headers); each report a time-stamped snapshot of inputs, assumptions, outputs and figures for audit / hand-off |
| Trust | ISO 27001 / 9001 / 14001 / 45001, tenant isolation, customer data not used for training |

## 2. What we already have

| Their area | Ours today | Gap |
|---|---|---|
| Trajectory | `WTS_wellbore` survey + minimum curvature, `WTS_wp_well` (TVD / MD segments, schematic), DFIT survey import, three.js in the simulator | no planner, targets, plan / section views, uncertainty, anti-collision, CRS |
| Casing design | `casing` page = dimensions and capacities, `WTS_tubulars` data, 5.0 L5 Barlow / MAASP (`wp-integrity`) | no load cases, collapse / axial / triaxial, design factors, limit plot |
| Tubing / thermal | relaxation and enthalpy flowing temperature, layered U, Well Dynamics transient well | no annulus temperatures, no tubing movement / packer force |
| AFE / APB | — | all |
| Hydraulics, T&D, surge / swab, wear | `bottomsup`, `wellkill` (bullhead), completion fluids | no rheology models, ECD, string forces |
| Blowout & kill | `wellkill` bullhead, nodal IPR / VLP solve, AOF (Gas Deliverability) | no worst-case discharge, no dynamic kill |
| Time & cost | — | all |
| Data platform | accounts + cloud save / history, multi-well `WTS_wells`, project files, audit (Build-up), 5.0 L6 store / L7 audit | no well hierarchy (field / pad), no per-event audit, no public calc API |
| Reporting | universal PDF / PNG, Quick Report, per-page snapshots, 5.0 L7 Reports 2.0 (.docx, audit), 5.0 L5 method register | no spreadsheet workbook with native charts, no report templates, no run snapshot with hashes |
| AI assistant | rule-based PRiSM interpretation and Build-up review, AI export (Build-up) | no assistant |

The overlap with well testing is strongest in **reporting**, **test-string and well-integrity loads**, **annulus pressure during a
test**, **blowout / kill** and **test time & cost**. Pure drilling modules (T&D with BHA, casing wear, nozzle optimisation) are far
from the app's users and are listed last.

## 3. Proposed releases

Every new method follows D17 (provisional, never a default, until checked against a published worked example); every page is one
Round-9 plug-in file; no new runtime dependency; field units inside, `WTS_units` tags outside; reports through the generic classes.

### 5.1 — Reporting workbook and run snapshots (highest value, no new engineering)
- **R1 Workbook export** (`49-calc-xlsx.js`, `WTS_xlsx`): own minimal XLSX writer (SpreadsheetML + DrawingML line / scatter charts) on the
  stored-ZIP writer already in 65 (move it to a shared helper). One sheet per report block, native editable charts whose series point at
  the sheet cells, number formats per unit, repeated print headers, landscape for wide tables. Every page gets it through
  `collectPageReport` → "Export ▾ .xlsx workbook" (no per-page code). The lazy spreadsheet library stays for import only.
- **R2 Report templates**: a JSON schema (sections, blocks picked by card / rbox title, charts, cover, sign-off) per page and for the
  Quick Report; built-in templates (Daily test report, End-of-test report, Integrity check); user templates as device prefs and in project
  files.
- **R3 Run snapshot**: every export carries inputs, method register entries (5.0 L5, provisional labels), warnings, app version, time and
  a SHA-256 of the canonical inputs and outputs; "Verify a report" re-hashes an exported workbook / JSON; snapshots kept in the 5.0 L6
  store and the cloud history (accounts, web only).
- **R4 Auto-report on completion**: optional "build the report when the run finishes" for long jobs (Well Dynamics, studies, DFIT, Build-up),
  using the Job hooks — no timers.
- Gates: workbook opens in the common spreadsheet programs (manual check by the owner, plus a structural XML validation test), byte-stable
  output for a fixed time, report test per page ≤ the snapshot budget.

### 5.2 — Test string and well integrity (well-testing core)
- **I1 Casing / tubing load cases** (`49-calc-integrity.js`, route `integrity`): burst, collapse and axial per section from load
  cases (test pressure, evacuation, gas to surface during the test, tubing leak, injection, shut-in at SITHP), design factors, limit plot
  (axial vs differential pressure) with the API ellipse and a von Mises triaxial check. Ratings from `WTS_tubulars`; the collapse
  regime equations need API TR 5C3 (owner item already open) — until then collapse is provisional.
- **I2 Test-string forces** (packer / tubing movement): piston, ballooning, buckling (helical / sinusoidal) and temperature effects
  between steps (run-in, test pressure, flowing, shut-in, stimulation) — the classic test-string analysis; temperatures from Well
  Performance / Well Dynamics (`WTS_wp_well` relaxation / enthalpy); free / anchored / latched packers; slack-off and space-out answer.
- **I3 Annulus pressure build-up**: annulus volumes from the strings, fluid PVT (water / brine / base oil tables, the gas cap),
  temperature change from the same profiles, bleed / top-up, chained steps, with and without casing ballooning; checks against MAASP
  (5.0 L5) and the burst / collapse of I1. Method notes on the page.
- **I4 Temperature of the annuli**: extend the relaxation model to concentric annuli (steady, provisional), so I2 / I3 read one profile.
- Help: one guide shared by I1–I4 (cap decision, §5).

### 5.3 — Blowout, kill and well control for test operations
- **K1 Worst-case discharge**: open-hole / open-tubing / annulus flow paths using the nodal solve (IPR + VLP, choke removed), oil and gas,
  Monte Carlo on uncertain inputs (seeded `PRiSM_rng`), P10 / P50 / P90 rates, weighted rate; reuses `WTS_wp_system`.
- **K2 Dynamic kill** (provisional): kill rate and density to stop the flow from the K1 well, pump curve, through the test string or an
  injection line, sensitivity grid; extend `wellkill` (bullhead stays the default page).
- **K3 Hydraulics light**: rheology models (Newtonian, Bingham, power law, Herschel-Bulkley) from Fann readings, pressure loss and ECD for
  circulation / reverse circulation in the test string — feeds `bottomsup`, `wellkill` and I2 (surge / swab while tripping the test string
  as an option).

### 5.4 — Well planning view
- **P1 Trajectory planner** on `WTS_wellbore`: targets, build-hold-drop / build-to-target, plan / section views, 3D view (the simulator's
  three.js loader), dogleg checks; feeds Well Performance, DFIT and Well Dynamics.
- **P2 Uncertainty** (provisional): position uncertainty ellipses from a simple published error model; separation factor to offset wells in
  the project. Full industry error-model codes and geodetic CRS are out of scope unless the owner provides the model documents.

### 5.5 — Test programme time & cost and data
- **C1 Time & cost estimator** (`49-calc-testcost.js`): test programme built from steps (rig-up, clean-up, flow / build-up periods from the
  test design, sampling, rig-down) with rule sets (duration and cost per step, equipment day rates, crew), P10 / P50 / P90 with uncertain
  durations, concept comparison; links to the 5.0 test design (L3) and Test Data Sheet (L1).
- **C2 Field / pad / well hierarchy** in `WTS_wells` with per-event audit (5.0 L7 audit) and cloud history.
- **C3 Calculation API**: a documented JSON case format — run any registered engine from a file ("Batch run" page) and from the accounts
  server later (web only, owner decision); no third-party connectors named.
- **C4 Assistant (owner decision)**: an "Explain this result" panel built on the existing rule-based narratives and the method register is
  in scope; a language-model assistant needs a server, cost and privacy decisions and is not planned.

### Not planned (unless the owner asks)
BHA editor and drilling torque & drag, casing wear, nozzle optimisation, heave surge / swab, compositional EoS thermal simulator,
legacy drilling-database migration, ISO certifications (organisational, not software).

## 4. Hooks 5.0 can take now (only if a lane has room; otherwise 5.1)
- 5.0 L7: put the run snapshot fields (§3 R3) into the report model so 5.1 R1 / R3 only add writers.
- 5.0 L5: register entries for the 5.2 methods as `planned` so the method register shows the roadmap honestly.

## 5. Owner decisions (default in brackets)
1. **Help caps** are full (216 B raw free): every new page needs a guide. [Raise the caps by the measured need per release, decided per
   release; no screenshots for 5.1 R1 / R2.]
2. **Sidebar**: Test System Safety and Fluids & Utilities are full. [`integrity` and `testcost` go in Well Test & Flowlines; K1 / K2 extend
   `wellkill`; P1 becomes a tab of Well Performance's well model, not a new row.]
3. **Reference documents** (Q9 pattern): API TR 5C3 (collapse, triaxial), a published packer-force worked example, an APB worked
   example, a dynamic-kill example, an error-model paper. [Ship provisional until provided.]
4. **Scope**: drilling-side modules listed under "Not planned". [Out.]
5. **Order**: [5.1 → 5.2 → 5.3 → 5.5 → 5.4].

## 6. Size (rough, one lane each, same lane / integrator / 3 reviews / fix pattern as 4.x)
5.1 ≈ 2 lanes (writer + templates / snapshots); 5.2 ≈ 3 lanes (I1, I2 + I4, I3); 5.3 ≈ 2 lanes; 5.4 ≈ 1–2 lanes; 5.5 ≈ 2 lanes.
