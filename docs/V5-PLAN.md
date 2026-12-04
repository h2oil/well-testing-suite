# Release 5.0 — "From test programme to signed report: the whole well-test job in one app" — implementation plan

> **Status: draft for owner review, revision 1** (2026-12-04, branch `v5/plan` on `f47/int` = a7de5ba, v4.7). Nothing is built yet.
> 5.0 starts from the tree **after 4.8** (branches `f48/*`, being built in parallel; both were still empty when this plan was written,
> so 4.8 is known only from its lane briefs). Everything that depends on a 4.8 outcome is listed in §11 "Re-audit intake" as a named
> re-check, never assumed.
> Test counts are relative to the 4.7 gates: smoke 347, acceptance 2,515 (unique), server 286. Help usage measured on `f47/int`:
> text 392,284 of 392,500 B raw (216 B free), 136,472 of 136,500 B gzip (28 B free); `48-calc-help-welltest.js` 35,374 of 35,380 B;
> images 8,268,908 of 8,270,000 B (1,092 B free, PROJECT-NOTES 4.7).
> Published methods are cited by author, title and year only. A method without a verified published example in the repo is
> `verified:false`, labelled "provisional — not verified against a published example" and is never a default (D17). 5.0 changes **no
> default method** (hard rule, §6 O3).
> Input: the ranked 5.0 scope and its critic review (14 items, owner questions O1–O12). This plan keeps the item numbers #1–#14.

| | |
|---|---|
| Release | 5.0, both platforms (web + iOS); web-only parts named (installable app; accounts items inside ACCT markers) |
| Theme | the job backbone (test data sheet → periods → rates with ± → interpretation → signed report), test planning, RTA / material balance, honest method status, field-ready storage and speed |
| New sidebar rows | one: `testlog` (Test Data Sheet) in Well Test & Flowlines, after `wts` (6 → 7 of 8 rows) — §6 O5 |
| New files | Round 9: `49-calc-testlog.js`, `49-calc-testlog-engine.js`, `49-calc-uncert.js`, `49-calc-import.js`, `49-calc-methods.js`, `49-calc-wp-integrity.js`, `40-calc-store.js`, `49-calc-worker.js`, `49-calc-docx.js`, `49-calc-audit.js`. Round 8 (FILES list, lead): `35-rta-tc.js`, `39-prism-design.js`, `52-prism-matbal.js`. Host patch scripts: `prism-build/v5-report-host-patch.js`, `prism-build/v5-shell-host-patch.js`, `prism-build/v5-calc-host-patch.js`. Web: `manifest.webmanifest`, `icons/` (3 PNG). Fixtures: `prism-build/tests/_v5-l1-shapes.js` … `_v5-l8-shapes.js` (written with this plan) |
| Host edits | integrator only: `__NAV_ORDER` (`'testlog'` after `'wts'`), `RELEASE_NOTES` 5.0, applying the three host patch scripts (§5.3) |
| Lanes | L1 Operations · L2 Metering confidence + import · L3 PRiSM design + material balance · L4 RTA + PRiSM large records · L5 Methods, verification, integrity · L6 Platform core · L7 Reports 2.0 · L8 Workbench, installable, close-out (§2.2) |

---

## 0. Decisions at a glance

| # | Decision | Section |
|---|---|---|
| V5-D1 | **One backbone page.** The test data sheet `testlog` holds the readings; every period-based number in 5.0 (stabilised rates, cumulatives, ±U95, report periods, dashboard phases, PRiSM rate history seed) is derived from `WTS_testlog.periods()` — no second readings store. | §3.1, §4.1 |
| V5-D2 | **Reuse the rate engines, never re-derive.** Net oil = the Oil & Gas / Proving chain (`WTS_proving_compute`); orifice gas = `WTS_aga3_compute`; sand = `WTS_sandErosion_compute`; flaring = `WTS_flareghg_compute`. Identity tests pin "one testlog row = the page result for the same inputs". | §4.1 |
| V5-D3 | **No default method changes in 5.0.** The verification sprint (#5) pins what it can reproduce and prepares the plan-D5 switch; it switches nothing (fixtures `_wellperf-shapes.js` / `_welldyn-shapes.js` resolve defaults by key, so any switch would break hash-pinned gates). | §4.5, §6 O3 |
| V5-D4 | **Everything new and numerical is provisional** unless a published worked example is pinned in a test: uncertainty budgets (even the AGA-3 table reproduction, §6 O10), material balance, RTA stems, MAASP, test-design shortcuts. The register (#6) shows it. | §4, §6 |
| V5-D5 | **Methods register is collected, not restated.** It drains a load-order-free queue at read time and reads the existing D17 tables (wellperf / welldyn gates, `PRiSM_pvt_corrInfo`, `PRiSM_dfit_cal`). A completeness test fails when a `verified:false` key has no entry. | §3.5 |
| V5-D6 | **One writer per file type.** `.docx` = our own OOXML writer on the stored-ZIP helpers of `WTS_modbusBridgeSetup` (looked up at call time); `.xlsx` = the existing lazy, hash-pinned spreadsheet library path used by the historian (`PRiSM_loadXLSX`), no second `.xlsx` writer. | §4.7 |
| V5-D7 | **Fingerprint = edit detection.** SHA-256 (`crypto.subtle`) over the canonical report model (imperial values, point-decimal text) — unit system and decimal comma never change it; "Check report" says "unchanged / changed since export". Never called tamper-proof or an electronic-record feature. The journal keeps the Build-up recipe (`hash16` chain) and the same wording. | §3.7 |
| V5-D8 | **Store beyond localStorage, without losing a byte.** `WTS_store` (IndexedDB → memory) for parked wells, report snapshots, parked PRiSM datasets and testlog rows; a synchronous mirror keeps Save / reports synchronous; the migration copies, re-reads, compares, then removes, and is pinned by a project round-trip identity test at the `wts_*` key level. | §3.6, §4.6 |
| V5-D9 | **Async compute with one code path.** `PRiSM_runAsync(job)` returns the same object as the synchronous call (bit-identical); a Wave-0 spike decides how the worker gets the source; when a worker is not possible the job runs sliced on the main thread (`PRiSM_autoInterp.drive`). No timers, no polling. | §3.6, §4.6 |
| V5-D10 | **Host stays patch-only.** Lanes never edit `well-testing-app.html`; L7 / L8 deliver idempotent host patch scripts with disjoint anchors, applied by the integrator in a fixed order and tested in memory in both orders. | §5.3 |
| V5-D11 | **Help fits inside the caps** (O1 default). The one new route gets a minimal guide (measured draft 1,585 B serialised) funded by trimming existing help text; per-file caps may move between files only with the sums unchanged; no new screenshots. If that cannot be done, `testlog` ships without a route (§6 O5 fallback). | §7 |
| V5-D12 | **Naming rule** (CLAUDE.md): no company, product, vendor, site or domain in code, comments, labels, help, tests, fixtures, commits or this plan; methods by their authors; file types as ".docx" / ".xlsx"; "on supported desktop browsers" for file handlers. A `v5-names.test.js` greps every 5.0 file with the banned list of `tests/wellperf-names.test.js`. | §5.4 |
| V5-D13 | **Frozen fixtures stay frozen.** No lane edits `tests/_wts-*`, `tests/_wp-v42/`, `tests/_welldyn-shapes.js`, `tests/_wellperf-shapes.js`, `tests/_buildup-shapes.js`, `tests/_dfit-shapes.js`, `tests/_acct-shapes.js`, `tests/_pvt16-v43.js`; the eight `_v5-l*-shapes.js` are frozen from Wave 0 and hash-pinned by `v5-shapes.test.js`. | §3.0 |

---

## 1. Scope

### 1.1 What 5.0 does (user stories; each is an acceptance item in the named test file)

| # | Story | Item | Test file |
|---|---|---|---|
| US1 | I log hourly readings (choke, WHP / WHT, casing, separator P / T, meter readings or rates, gas orifice readings, BS&W, sand, H2S / CO2, chlorides, remarks) and see net rates, GOR / WGR / CGR and cumulatives per flow period. | #1 | testlog-engine, testlog-page |
| US2 | A period shows "stable" against my tolerance; the clean-up panel tracks BS&W, solids, chlorides, load fluid recovered and the WHP trend against my criteria (advice, not a standard). | #1 | testlog-engine |
| US3 | Data checks flag gaps, frozen values, dual-gauge disagreement, clock offset, phase mass balance and rate vs choke consistency. | #1 | testlog-engine |
| US4 | I send the periods to PRiSM (events / rate history), to Gas Deliverability and to Well Performance test points; a sampling row records the bottle and the separator conditions. | #1 | testlog-handoff |
| US5 | Each reported rate and the GOR carry ±U95 with a budget table (share per input); a multiphase meter is reconciled against the separator. | #2 | uncert-engine, uncert-page |
| US6 | I import a contractor spreadsheet / gauge ASCII / LAS file with a column mapper that detects units, day-first or serial dates and the site time zone, and I save the mapping. | #12 | import-engine, import-adapters |
| US7 | Before the job I plan flow and shut-in durations from objectives (end of storage, radial flow, r_inv to a boundary, late-time Δp vs gauge resolution), see P10 / P50 / P90 times, the flared volume, and a gauge check. | #3 | prism-design |
| US8 | I check in-place volume with a material balance (oil F vs Eo + Ef,w, gas p/z, drive indices, aquifer models). | #7 | prism-matbal |
| US9 | I match production data on decline type curves and get k, skin / xf, drainage radius and in-place; gas uses pseudo-time. | #8 | prism-rtatc, prism-gaspt |
| US10 | I export the final report as PDF or .docx with a document number, revision, logo, numbered sections, objectives vs achieved, flow-period table with ±U, samples, data quality, a Prepared / Checked / Approved block and a fingerprint; "Check report" tells me whether a file changed since export. | #4 | report-v5, docx, audit |
| US11 | I see which methods are verified, provisional or model assumptions, where each is used and which test pins it. | #6 | methods-register |
| US12 | I screen annulus pressure limits per annulus with every limit shown and the governing one named. | #9 | wp-integrity |
| US13 | Large projects no longer evict snapshots; I install the web app and it works offline; I see the storage use. | #10 | store-*, shell-v5 |
| US14 | Long fits and runs no longer freeze the page. | #11 | async-* |
| US15 | A job dashboard, a command palette (Ctrl/Cmd+K), one Settings view, stale-result chips and a phone pass. | #13 | shell-v5 |
| US16 | The audit minors that no 4.x batch fixed are closed. | #14 | per owning lane |

### 1.2 Baseline: done before 5.0 (not re-planned)

| Done in | What | 5.0 relies on it for |
|---|---|---|
| 4.6.2 | regenerated simulator golden / identity pins; build-up header units; large gauge files without overflow | stable pins before lanes branch; the import lane builds on the header-unit reader |
| 4.7 | one number formatter `WTS_numFormat` (decimal comma), locale-safe CSV / JSON + Unit column; units batch (`pressureA`, Sm³ basis); PRiSM undetermined-parameter flags; DFIT band re-centring; CI workflow `web-ci.yml` and `accept-test --workers`; accounts notice (accounts-5), duplicate `sandLoading` key (crosscut-11) | every number L1 / L2 / L7 write or read; CI per lane |
| 4.8 (planned, lane briefs) | **safety**: one shared hydrate engine (Hydrate page = view over Chemical Injection), one shared separator engine with an L/D / settling check, line-heater gas duty and J-T target, real-gas ESD pilots, Liquid Line Cd / flammability basis. **metering**: local atmospheric pressure, AGA-3 μ / k inputs and factor table, AGA-3 Z on the shared gas PVT engine, MCF strapping + CTL, GOR-QC meter type. **sim**: Beggs & Brill burner-line option, multiphase choke option, design-vs-live table, batch meter factor, rig-up-aware steady block, speed-lag report. **livedata**: time-weighted averages, more units incl. standard gas volume, one metric display path, cumulative volumes per tag, alarm CSV, flat-line alarms. **wddfit**: Well Dynamics failed-step recovery, Well Dynamics → PRiSM shut-in hand-off, DFIT ↔ Build-up cross-check. **polish**: phone header, levels canvas on a phone, lazy loading (only if ≥ 10 % gain), README, removal of unused generated bundles and the dead `renderDCA` / `renderPTA`, the 3-D dispose race | 5.0 does **none** of these again. L1 uses the 4.8 metering inputs (atmospheric pressure, μ / k) through `WTS_aga3_compute`; L2 budgets the 4.8 factor table; L5 registers the 4.8 shared hydrate engine's methods; L6 builds on the 4.8 lazy-init structure. Each dependency is a §11 re-check. |

### 1.3 What 5.0 does NOT include

| Not in 5.0 | Why / where it goes |
|---|---|
| Live wellsite supervision, live shut-in advice, DFIT live co-pilot | needs #3 objectives and #11 workers first; 5.1 on the historian event feed (no polling). An **offline** "is this build-up long enough?" check is a #3 stretch (§4.3). |
| Any simulator change (31 / 32 / 38, host `calcWTS`) | Round-7 workstream; the scope's B1 simulator bullets ("Sep → Flare" segment, silently replaced inputs) move there (critic D1). `wts-calc-golden.js --check --time` must be unchanged. |
| A default-method switch (H&B oil, Gray gas, average T-Z dry gas) | O3: only with a reproduced book example + owner approval + a "previous defaults" identity pin — a later release |
| CO2 injection wells, rod pump / plunger / PCP / jet pump, wax / asphaltene / corrosion / slugging / pigging | provisional screening or XL; 5.x |
| New PRiSM models (multi-frac horizontal trilinear, changing storage), multi-well deconvolution, numerical PTA | NONE FOUND verified; slow fits until #11 lands |
| Plausible-alternatives card (R10) | lives in `13-auto-match.js`, owned by L6 in 5.0; 5.0.x |
| DFIT 3.4b, Build-up calibration follow-ups | large, provisional |
| Accounts Phase 2 / 3, sharing, read-only links, server countersign of the journal | web only, server capacity, legal facts pending (O8) |
| Industry data-exchange export, MQTT / REST pull in the bridge, OPC UA | need a bridge release / schema pin; 5.1 |
| Photo capture in the log, translations, light theme, app-wide undo, PRiSM metric display | project size / help caps / large surface |
| Closed-chamber / DST rate page (C21) | no page today; NONE recorded for D17; 5.x |
| Flaring event log, sour / CO2 per node, sampling QC card | regulation text to re-verify; testlog captures separator conditions at sampling so a later card has the data |
| Strict CSP / security pass, host calculator refactor | after CI; quota on the live site |
| Real-device iOS checks | need a Mac / device; before the App Store upload if one is available (§8) |

---

## 2. Architecture

### 2.1 Numbering and placement (checked on `f47/int`)

- **Round 9** discovers `^4[0-9]-calc-[\w.-]+\.js$` (no FILES list; ties sort by name). All new plug-ins and data modules are Round 9.
  `40-calc-store.js` sorts before the calculators that may read it at call time (nothing reads it at load).
- **Round 8** uses an explicit FILES list (`concat-round8.js`, only the lead edits it); no other concat script globs `3N` / `5N` names
  (rounds 2 / 3 / phase 3+4 have explicit lists; round 10 matches `^6[0-9]-`), and `tests/_harness.js` builds Round 8 from that list.
  New names: `35-rta-tc.js` (after `35-rta-dca.js`), `39-prism-design.js` (after `39-prism-fieldtools.js`), `52-prism-matbal.js`
  (after `52-prism-gas.js`) — the lead adds all three at Wave 0 (missing files are skipped with a warning until the lane lands).
- **Round 10** (`6N-*`) has no free number (60–69 used); 5.0 adds no Round-10 file.
- **Sidebar** (≤ 8 rows per group, `tests/sidebar-nav.test.js`): Well Test & Flowlines 6 → 7 (`testlog`). Every other 5.0 feature is a card,
  a PRiSM tool / panel, a header overlay or a Help-page section: Test System Safety and Fluids & Utilities stay full at 8, Metering &
  Chokes 7, Production & Reservoir 6. No hub change (`__NAV_HUBS` untouched).
- The scope's per-contract fixture names (`_testlog-shapes.js`, `_report-shapes.js`, …) are replaced by one fixture per lane; a
  cross-lane contract lives in its owner's file: readings / periods → L1; uncertainty and import → L2; design / material balance → L3;
  RTA → L4; methods register and integrity → L5; store and async → L6; report sections, journal, fingerprint → L7; page status,
  palette, settings → L8.

### 2.2 Lanes and file sets (disjoint)

| Lane | Items | Creates | Edits (owned in 5.0; nobody else touches them) |
|---|---|---|---|
| **L1 Operations** | #1 (+ critic E5, E6, E8, C46) | `49-calc-testlog.js` (page, route `testlog`, ids `tl_*`), `49-calc-testlog-engine.js` (`WTS_testlog`), tests `testlog-engine`, `testlog-page`, `testlog-handoff`, `testlog-report` | — (reads `WTS_proving_compute`, `WTS_aga3_compute`, `WTS_sandErosion_compute`, `PRiSM_addEvent`, `WTS_gasdeliv_model`, `WTS_wp_match`, `WTS_import`, `WTS_uncert` at call time) |
| **L2 Metering confidence + import** | #2, #12 (+ E2 gauge-to-gauge / datum correction), B1 metering parts in its files, B7 | `49-calc-uncert.js` (`WTS_uncert`), `49-calc-import.js` (`WTS_import`), tests `uncert-engine`, `uncert-page`, `import-engine`, `import-adapters`, `livedata-v5` | `49-calc-proving.js`, `49-calc-sepqc.js` (uncertainty / reconciliation cards), `07-data-enhancements.js` (import functions only), `49-calc-buildup-data.js` (import adapter), `47-calc-historian.js` (importer, B7 timers, the OPFS-pool `isReady` guard noted in PROJECT-NOTES 4.7), `60-modbus-core.js`, `61-modbus-station.js`, `62-modbus-page.js`, `63-wellos.js` (B7 minors) |
| **L3 PRiSM design + material balance** | #3 (+ E7 stretch), #7 | `39-prism-design.js` (`PRiSM_design`), `52-prism-matbal.js` (`PRiSM_matbal`), tests `prism-design`, `prism-matbal` | `39-prism-fieldtools.js` (gauge advisor: range, temperature rating, memory / battery vs schedule; reuses the existing resolution check) |
| **L4 RTA + PRiSM large records** | #8 (+ R13, R15), C11 for 34, the 4.6.2 large-file open item | `35-rta-tc.js` (`PRiSM_rtaTC`), tests `prism-rtatc`, `prism-gaspt`, `prism-34perf` | `35-rta-dca.js`, `52-prism-gas.js`, `34-semilog-skin.js` (O(n) Bourdet derivative, bounded IARF search on large records) |
| **L5 Methods, verification, integrity** | #5, #6, #9, B5, B6 (+ async buttons of Well Dynamics / Studies) | `49-calc-methods.js` (`WTS_methods`), `49-calc-wp-integrity.js` (`WTS_wp_integrity`), tests `methods-register`, `d17-sprint`, `wp-integrity` | `49-calc-wp-vlp.js` (BENCH rows), `49-calc-wp-ipr.js`, `49-calc-wp-system.js`, `49-calc-wellperf.js` (B5 + one integrity card mount via `WTS_wellperf_ext`), `49-calc-wp-studies.js`, `49-calc-welldyn.js`, `49-calc-wd-*.js` (B6 only), `40-calc-tubulars.js` (additive rating fields), `16-pvt.js` (`PRiSM_pvt_corrInfo` only), `54-prism-skin.js` (Karakas-Tariq table metadata only), the Hydrate engine file left by 4.8 (`25-hydrate.js` today; register entries + the B2 hydrate minor), `wellperf-validate.js`, `welldyn-validate.js` (method-table export only) |
| **L6 Platform core** | #10 (store), #11, B4 prism-08 (dataset over quota), C11 for 13, C22 (sandface channel rename) | `40-calc-store.js` (`WTS_store`), `49-calc-worker.js` (`PRiSM_runAsync`), tests `store-engine`, `store-migrate`, `store-project`, `async-identity` | `29-project-save.js`, `29-multiwell.js`, `19-data-managers.js`, `67-cloud-sync.js` (vhash over the store mirror only; inside its ACCT block), `05-regression.js`, `13-auto-match.js`, `17-deconvolution.js` (thin async wrappers; O(n) derivative in 13), `perf-baseline.json`, `perf-budget.js`, `tests/_harness.js` (after the Wave-0 hooks) |
| **L7 Reports 2.0** | #4 | `prism-build/v5-report-host-patch.js`, `49-calc-docx.js` (`WTS_docx`), `49-calc-audit.js` (`WTS_audit`), tests `report-v5`, `docx`, `audit`, `report-snapshots` | `36-report.js` (PRiSM report sections + the `PRiSM_reportSectionsExtra` renderer; the hook stub is a Wave-0 lead edit), `30-quick-report.js` (one PDF path, sign-off block in the Quick Report) |
| **L8 Workbench, installable, close-out** | #13 (+ E1 stale chips), #10 installable part, #14 leftovers: B2 (not hydrate), B3, B4 (buildup trend, DFIT rail), B8 (focus outline), B9 settings offer, C41, D1 docs, UX16 | `prism-build/v5-shell-host-patch.js`, `prism-build/v5-calc-host-patch.js`, `manifest.webmanifest`, `icons/` (192, 512, maskable 512 PNG), tests `shell-v5`, `calc-v5-minors`, `install-v5` | `sw.js`, `prism-build/publish-site.js` (allow-list + types; CSP already has `worker-src 'self' blob:`), `ios-app/scripts/sync-from-main.js` (strip the manifest link), `ios-app/ios-additions/ios-styles.css` (palette / settings safe-area rules), `50-a11y.js`, `23-esd-hipilot.js`, `24-esd-lopilot.js`, `26-liquidline.js`, `27-pipelife.js` (B2 minors not done by 4.8), `49-calc-buildup-trend.js`, `59-prism-dfit-ui.js` (B4 rail), `docs/ROADMAP.md`, `wiki/` (reconcile or retire) |
| **Integrator / lead** | Wave 0, help, release | `prism-build/tests/v5-shapes.test.js`, `v5-names.test.js`, `v5-patches.test.js` | host (`__NAV_ORDER`, `RELEASE_NOTES`, version label fallback, applying patches), `concat-round8.js` FILES, `smoke-test.js`, `33-pta-core.js` + `29-project-save.js` STATE_FIELDS / PRISM_KEYS (Wave 0 only: `design`, `matbal`, `rtaMatch`), the `PRiSM_reportSectionsExtra` stub in `36-report.js` (Wave 0 only), `22-units.js` (categories requested by lanes, B9 bar / barg / MPa), `tests/_harness.js` hooks (Wave 0), `tests/sidebar-nav.test.js`, every help module + `help-content.test.js` CAPS, `help-shots.js` recipes, generated files, CLAUDE.md, PROJECT-NOTES.md, `ios-app` version files |

Load: L5, L6 and L7 carry the riskiest work; L1–L4 are M–L. If capacity is short: palette + job dashboard (L8) → 5.0.x first, then
#8 RTA stems (L4) → 5.1. The headline (#1–#4) survives either cut.

### 2.3 Data flow

```
 readings (typed / pasted / WTS_import / "fill from historian" on a button press)
     │                                      WTS_uncert.budget ──► period.u95
     ▼                                              ▲
 WTS_testlog.compute(rows, setup) ──► rows with net rates ──► WTS_testlog.periods() ──► PERIOD[]
     │  (WTS_proving_compute, WTS_aga3_compute,            │        │          │           │
     │   WTS_sandErosion_compute)                          │        │          │           └► L8 dashboard phases
     ▼                                                     │        │          └► L7 report: readings / periods / samples / quality
 WTS_testlog.validate() ──► FINDING[]                      │        └► Gas Deliverability points, WTS_wp_match test points (copy, user action)
                                                           └► PRiSM_addEvent (open / close / choke / rate / sampling) → PRiSM rate history (C2)
 PRiSM_design.plan(spec) ──► objectives ──► L7 "objectives vs achieved"
 PRiSM_matbal / PRiSM_rtaTC ──► PRiSM_reportSectionsExtra ──► 36 report + Quick Report
 WTS_methods.list() ◄── queue + wellperf / welldyn method tables + PRiSM_pvt_corrInfo + PRiSM_dfit_cal
 WTS_store ◄── 29 project save / multi-well, report snapshots, testlog rows (mirror = synchronous reads)
```

---

## 3. Frozen contracts (Wave 0)

### 3.0 Common rules

- Each lane's contract is its fixture `prism-build/tests/_v5-<lane>-shapes.js` (plain data: field lists with units, storage keys, events,
  APIs, cases with hand-computed expected values; `expected:null` + a note where no hand or published value exists). `v5-shapes.test.js`
  (lead, Wave 0) pins each file by SHA-256 and checks that every API named in a fixture exists on `window` once its lane has merged
  (before that, the Wave-0 stub returns `{ok:false, code:'NOT_BUILT'}` and pushes its name to `window.__V5_STUBS`; the smoke test lists the
  stubs as a warning, not a failure, until the release gate, where the list must be empty).
- Engines are field units (psia / psig named, °F, STB/d, Mscf/d, bbl, ft, in, md, cp, h; time in h unless a field says s or ms);
  display goes through the units layer (`_uFmt`, tagged inputs, `WTS_numFormat`). New unit categories are requested from the integrator
  at Wave 0 (`22-units.js`, Round 4) — none is expected beyond B9's bar / barg / MPa presets.
- Results `{ok, errors[], warnings[{code, msg}]}`; nothing throws on user data. No timers (one-shot `setTimeout(0)` mounts excepted, as
  today), no polling, no function wrapping. Cross-file calls are resolved at call time (`typeof G.X === 'function'`, else
  `{ok:false, code:'MISSING_ENGINE'}`), so load order never matters.
- A contract change goes through the lead: a §10 record, a fixture version bump (`VERSION` string) and a new hash in `v5-shapes.test.js`.

### 3.1 L1 — readings, periods, findings (`_v5-l1-shapes.js`)

- `WTS_testlog.compute(rows, setup) → {ok, errors, warnings, rows:[row + {oil_stbd, gas_mscfd, water_bwpd, gor_scf_stb, …}]}`;
  `WTS_testlog.periods(rows?, opts) → PERIOD[]`; `WTS_testlog.validate(rows?, tol) → FINDING[]`; `WTS_testlog.cleanup(rows?, criteria) →
  {ok, advisory:'complete'|'not yet'|null, items[]}` (labelled "your criteria — not a standard"); `WTS_testlog.reportModel(opts)`;
  `WTS_testlog.toPrism(periodIds)`; `WTS_testlog.toGasdeliv(periodIds)` / `toWpTests(periodIds)` (return rows in the target's own
  input shape; the page offers "Copy to …", never writes another page's storage silently).
- Row fields (all of E5 included): `t, clock, period, kind, event, choke_64, ck_leg, whp_psig, wht_F, csg_psig, dsc_psig, dsc_F,
  sep_psig, sep_F, oil{mode:'meter'|'rate'|'tank', m0_bbl, m1_bbl, interval_min, rate_stbd, tank_dip_in, mf, api_obs, t_obs_F, shrink},
  gas{mode:'orifice'|'rate', D_in, d_in, hw_inH2O, ps_psig, tf_F, sg, co2_pct, h2s_pct, n2_pct, rate_mscfd}, water{…}, bsw_pct,
  sand_pptb | sand_lbd, h2s_ppm, co2_pct, cl_ppm, gauge{whp, csg, bh}, sample{id, kind}, remark`.
- Frozen rules: **R-CUM** (a rate on row i applies to (t_{i−1}, t_i]; the first row of a period adds no volume), **R-STAB** (the last
  `window_rows` rated rows within ±tol % of their mean, per channel), **R-NET** (= the Oil & Gas / Proving chain, CTL Table 6A).
- Storage: `wts_page_testlog` (scalars, autosave); rows in `wts_testlog_rows` (≤ 400 kB through `WTS_lsSet`) until L6 lands, then
  `WTS_store` key `testlog/<wellId>` with the mirror; per-well through `WTS_wells` like other well-scoped keys; travels in project files.
- Event: `document` `wts:testlog-changed` `{wellId, rows, periods}`. Registry entry `testlog` (group Well Test & Flowlines, icon a
  numeric entity, title "Test Data Sheet", optional `status()` per §3.8). `WTS_state.testlog = {ok, periods, findings, ts}`.

### 3.2 L2 — uncertainty and import (`_v5-l2-shapes.js`)

- `WTS_uncert.combine(rows)`, `.budget({basis, inputs, u_pct})`, `.perturb(fn, x0, u_pct, opts)` (central differences, h = 1e-4
  relative), `.reconcile({mpfm, sep})` (normalised error En, |En| ≤ 1 consistent). BUDGET =
  `{ok, errors, warnings, U95_pct, k:2, rows:[{name, u_pct, S, contrib, share}], verified:false, basis, label}`; `label` is always
  "screening estimate — input uncertainties are your judgement". `WTS_state.uncert` holds the last budget per page.
- `WTS_import.map(table, template) → {ok, errors, warnings, columns[{src, key, unit, cat, factor, offset}], t_ms, rows, tz, template}`,
  `.detect(table)`, `.las.read(text)` / `.las.write(obj)` (LAS 2.0; LAS 3.0 test-section read only). Templates
  `{id:'u…', name, dayFirst, decimalComma, tz:'+hh:mm'|null, columns[{match, key, unit}], skipRows, sheet}` in the device pref
  `wtspref_import_templates` (≤ 30). Gauge headers keep the 4.6.2 rule (gauge + atmosphere where the target is absolute; 4.8 local
  atmospheric pressure when set — §11 re-check). Gauge-to-gauge difference and datum (gradient) correction (E2) are `WTS_import.datum(ds,
  {from_ft, to_ft, grad_psi_ft})` and `.gaugeDiff(a, b)` — arithmetic, D17 N/A.

### 3.3 L3 — test programme and material balance (`_v5-l3-shapes.js`)

- `PRiSM_design.plan(spec) → PLAN` (forward runs of shipped `PRiSM_MODELS` only; sweeps seeded by `PRiSM_rng`; runs as a Job through
  `PRiSM_autoInterp.drive`, and through `PRiSM_runAsync` once L6 lands). Objectives `wbsEnd | radial | rinv | dpResolve | boundary`;
  outputs P10 / P50 / P90 times, flaring totals (`WTS_flareghg_compute`), gauge advice, `shortcuts` off by default (each `verified:false`).
- `PRiSM_matbal.oil(input) / .gas(input) / .aquifer(input)`; fit forms `F_vs_Et_origin`, `F_over_Et_vs_We_over_Et`, `p_over_z`; every
  result `verified:false` with the provisional label. Reuses 16-pvt Bo / Bg / Rs / z and the forward tank terms of `WTS_wp_cases.tank`
  (read only; no duplicate formula).
- Registration: Tools entries through `PRiSM_toolCatalogueExtra` (`design`, `matbal`), a Tab-2 panel through `PRiSM_registerTabPanel`,
  report blocks through `PRiSM_reportSectionsExtra` (§3.7). State in `wts_prism_state` under the new STATE_FIELDS `design`, `matbal`
  (lead adds them to 33 `STATE_FIELDS` and 29 `PRISM_KEYS` at Wave 0).

### 3.4 L4 — RTA (`_v5-l4-shapes.js`)

- `PRiSM_rtaTC.stems(family, opts) → STEM[]` (families `fetkovich | blasingame | agarwalGardner | npi`; radial stems from the existing
  Laplace kernels with a constant-pressure inner condition; one named dimensionless convention per plot), `.match(rtaData, opts) → MATCH`
  (C5-style overlay match; `st.rtaMatch`, STATE_FIELD added at Wave 0), `.qc(ds)` (production-data QC). `PRiSM_gas_pseudoTime(ds, well)`
  in 52 replaces the two "not available yet" branches of 35 (material-balance pseudo-time with the average-pressure iteration).
  Arps stays the default decline.

### 3.5 L5 — methods register, integrity (`_v5-l5-shapes.js`)

- Queue pattern (works from any round, before or after `49-calc-methods.js` loads):
  `G.WTS_methods = G.WTS_methods || {queue: []}; (G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); })(entry)`.
  Entry `{key, module, title, status:'verified'|'provisional'|'assumption', kind:'method'|'assumption', source, test, usedBy[], isDefault}`.
  `WTS_methods.list(filter)` drains the queue **at read time** and collects (rules R-M1…R-M4) the wellperf / welldyn method tables (exported
  by their engines; the validate tools read the same export), `PRiSM_pvt_corrInfo` and `PRiSM_dfit_cal`. `source` holds a publication
  citation only. `WTS_methods.badge(key)` gives the one badge text every module uses; `WTS_methods.render(el)` draws the register view,
  reached from a link on the Help page (one line in `49-calc-help.js`, integrator) and from the dashboard.
- `WTS_wp_integrity.compute(model, opts)` (per annulus: limits `[{kind:'burst'|'collapse'|'shoe'|'wellhead', psi, basis}]`, governing,
  `maasp_psi`, `verified:false`, label "screening — not a design certification"); `.sustained(log)` for the bleed-down / build-up log.
  Tubular ratings are **additive** fields on `WTS_tubulars` entries (`grade, Yp_psi, burst_psi, collapse_psi, source:'table'|'barlow'`);
  `tests/_wp-v42/` is untouched and FI1–FI9 still pass. Integrity inputs live in the additive `integrity` key of `wts_wellperf_model`.

### 3.6 L6 — store and async (`_v5-l6-shapes.js`)

- `WTS_store.init / get / put / list / remove / usage / getSync / migrate` (§ fixture). Keys `'<area>/<id>'`; areas `well`, `snap`,
  `prism`, `testlog`. The migration writes the marker `wts_store_m1` last and never removes a localStorage key before the copy re-reads
  equal; `WTS_project.collect()` reads the mirror so a project file is byte-equal at the `wts_*` key level before and after.
  `WTS_cloudSync` vhash is computed over the same collected object (unchanged for the same content; `node server/test/run.js` in the gate).
- `PRiSM_runAsync({kind:'lm'|'automatch'|'deconv'|'wdRun'|'study', input, onProgress?, signal?}) → Promise<result>`, result deep-equal
  to the synchronous function (`PRiSM_lm` / `PRiSM_fitPhysical`, `PRiSM_autoMatch`, `PRiSM_deconvolve`, `WTS_wd_engine` run, Studies job
  runners). Rules A1–A5 in the fixture.

### 3.7 L7 — report model additions, journal, fingerprint (`_v5-l7-shapes.js`)

- New `RT_TYPES` (host patch): `readings`, `periods`, `uncert`, `objectives`, `samples`, `quality`, `signoff`, `prismExtra`; the
  built-in `final` template gains `objectives`, `periods`, `uncert`, `samples`, `quality`, `signoff` (order frozen in the fixture's
  `SECTION_TYPES` keys); `daily` gains `periods`. Each renders into the existing report model (`sections[{title, items[{type:'kv'|'note'|
  'table'|'img', …, kind}]}]`), so PDF, PNG, Quick Report and the new `.docx` share one model.
- `PRiSM_reportSectionsExtra` (array; stub added to 36 by the lead at Wave 0): `{id, title, order, when(), blocks()}` — L3 / L4 register
  here and never edit 36.
- Document settings `wtspref_report_doc` (device: company, logo ≤ 200 kB through `_safeImgSrc`, page size) and `wts_report_job` (docNo,
  rev, objectives — project files). Sign-off `{role, initials ≤ 8, at, fingerprint, note}` (O7: initials only).
- `WTS_audit.append / list / verify / chainHash` on `wts_audit_journal` (≤ 500 entries / 200 kB, oldest folded, Build-up recipe).
- `WTS_report.fingerprint(model) → Promise<{hex16, full, algo}>` — rule R-FP in the fixture (§0 V5-D7).

### 3.8 L8 — page status, dashboard, palette, settings, install (`_v5-l8-shapes.js`)

- Optional registry flag `WTS_calcRegistry.<key>.status() → {state:'empty'|'inputs'|'result'|'stale'|'warn', at, text, next}`; host
  routes get a generic status from `wts_report_snapshots` times (shell patch). Stale = an input the result depends on changed (Client &
  Well Info, C1 well via `prism:well-changed`, base conditions, `wts_wellperf_model`) — event-driven, never changes an input (E1).
- Palette: one index shared with the sidebar search (`sb-searching`), items `{id, kind:'page'|'action'|'well', label, keywords, run}`;
  Ctrl/Cmd+K, header button on touch, combobox ARIA; never takes Ctrl+Z / Ctrl+Y / Ctrl+S.
- Settings overlay keys: reused `wts_unit_system`, `wtspref_decimal_comma`, `wtspref_analytics_consent`, `wtspref_cloud_off` (ACCT);
  new `wtspref_backup_nudge_at` (a nudge only on save / visibility change). `navigator.storage.persist()` only on a button press.
- Install (web only): `manifest.webmanifest` (start_url `./well-testing-app.html`, display standalone, icons 192 / 512 / maskable 512,
  file handlers for `.h2oilproj` and `.wdrun` "on supported desktop browsers"); the link tag is stripped from the iOS bundle.

### 3.9 Wave-0 deliverables of the lead (before any lane branches; branch `v5/w0` from the 4.8 integration tip)

1. The eight fixtures (this commit) re-checked against the 4.8 tree (§11), then `v5-shapes.test.js` (hash pins), `v5-names.test.js`
   (banned list of `wellperf-names.test.js` over every 5.0 file incl. this plan), `v5-patches.test.js` (applies the three new host patches
   plus `help-host-patch.js` / `wts-host-patch.js` in memory in both orders; anchors disjoint; idempotent).
2. Stubs for every new file of §2.2 (single IIFE, namespace with `NOT_BUILT` functions, `__V5_STUBS`); the `testlog` registry entry with
   a stub page; `'testlog'` in `__NAV_ORDER` after `'wts'`; `sidebar-nav.test.js` row list for Well Test & Flowlines updated (7 rows).
3. `concat-round8.js` FILES + the three Round-8 names; `smoke-test.js` checks for the new namespaces (stub-aware); 33 `STATE_FIELDS` and 29
   `PRISM_KEYS` + `design`, `matbal`, `rtaMatch`; the `PRiSM_reportSectionsExtra` stub (empty array + renderer no-op) in 36.
4. Harness hooks (critic D4) in `tests/_harness.js`: `loadApp({idb:'fake'|'none'})` (reusing `tests/_idb-mock.js`),
   `loadApp({worker:'shim'})`, `loadApp({hostPatches:[…]})`. After Wave 0, `_harness.js` belongs to L6 (reviewed by the lead).
5. Report-model snapshot tests (`report-snapshots.test.js`) of the all / daily / final templates and 10 representative pages on the 4.8
   tree, so L7 starts from a pinned model.
6. A stub `testlog` guide (minimal, measured) and the help budget measurement of §7.
7. `RELEASE_NOTES` 5.0 placeholder entry (not shown until the release; `ver` stays 4.8 until §8).
8. Spike W0-S1 (½ day, recorded in §10): how the worker gets its source in the single-file build — (a) the PRiSM round blocks cut from the
   main script text between their sentinels at first use, or (b) the whole main script text captured once at load; criteria: worker
   start ≤ 1.5 s desktop / ≤ 4 s phone, extra memory ≤ 150 MB, results bit-identical on the L6 fixture cases. If neither meets them, A2
   (sliced main thread) is the 5.0 behaviour and the worker moves to 5.0.x.
