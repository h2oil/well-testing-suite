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
| **L4 RTA + PRiSM large records** | #8 (+ R13, R15), C11 for 34, the 4.6.2 large-file open item, B4 prism-11 (the audit's independent-reference scripts as tests) and dfit_buildup-7 (investigate the +4 % k on noise-free data; record; a fix in 53 is 5.0.x since 53 has no 5.0 owner) | `35-rta-tc.js` (`PRiSM_rtaTC`), tests `prism-rtatc`, `prism-gaspt`, `prism-34perf` | `35-rta-dca.js`, `52-prism-gas.js`, `34-semilog-skin.js` (O(n) Bourdet derivative, bounded IARF search on large records) |
| **L5 Methods, verification, integrity** | #5, #6, #9, B5, B6 (+ async buttons of Well Dynamics / Studies) | `49-calc-methods.js` (`WTS_methods`), `49-calc-wp-integrity.js` (`WTS_wp_integrity`), tests `methods-register`, `d17-sprint`, `wp-integrity` | `49-calc-wp-vlp.js` (BENCH rows), `49-calc-wp-ipr.js`, `49-calc-wp-system.js`, `49-calc-wellperf.js` (B5 + one integrity card mount via `WTS_wellperf_ext`), `49-calc-wp-studies.js`, `49-calc-welldyn.js`, `49-calc-wd-*.js` (B6 only), `40-calc-tubulars.js` (additive rating fields), `16-pvt.js` (`PRiSM_pvt_corrInfo` only), `54-prism-skin.js` (Karakas-Tariq table metadata only), the Hydrate engine file left by 4.8 (`25-hydrate.js` today; register entries + the B2 hydrate minor), `wellperf-validate.js`, `welldyn-validate.js` (method-table export only), `49-calc-wp-model.js` (amendment A52-1: `integrity` appended to `TABLE_KEYS`, `validate()` delegate, 24 kB cap; plus the §11.2 Well Performance items), `49-calc-wp-tables.js`, `49-calc-wp-export.js` (§11.2 items; ownership confirmed at Wave 0, §10.0) |
| **L6 Platform core** | #10 (store), #11, B4 prism-08 (dataset over quota), C11 for 13, C22 (sandface channel rename) | `40-calc-store.js` (`WTS_store`), `49-calc-worker.js` (`PRiSM_runAsync`), tests `store-engine`, `store-migrate`, `store-project`, `async-identity` | `29-project-save.js`, `29-multiwell.js`, `19-data-managers.js`, `67-cloud-sync.js` (vhash over the store mirror only; inside its ACCT block), `05-regression.js`, `13-auto-match.js`, `17-deconvolution.js` (thin async wrappers; O(n) derivative in 13), `perf-baseline.json`, `perf-budget.js`, `tests/_harness.js` (after the Wave-0 hooks) |
| **L7 Reports 2.0** | #4 | `prism-build/v5-report-host-patch.js`, `49-calc-docx.js` (`WTS_docx`), `49-calc-audit.js` (`WTS_audit`), tests `report-v5`, `docx`, `audit`, `report-snapshots` | `36-report.js` (PRiSM report sections + the `PRiSM_reportSectionsExtra` renderer; the hook stub is a Wave-0 lead edit), `30-quick-report.js` (one PDF path, sign-off block in the Quick Report) |
| **L8 Workbench, installable, close-out** | #13 (+ E1 stale chips), #10 installable part, #14 leftovers: B1 host metering (metering-07; metering-06 was done in 4.6.2 — §10.0), B2 (not hydrate), B3, B4 (buildup trend, DFIT rail), B8 (focus outline, sign-up dialog height), B9 settings offer, C41, D1 docs, UX16 | `prism-build/v5-shell-host-patch.js`, `prism-build/v5-calc-host-patch.js`, `manifest.webmanifest`, `icons/` (192, 512, maskable 512 PNG), tests `shell-v5`, `calc-v5-minors`, `install-v5` | `sw.js`, `prism-build/publish-site.js` (allow-list + types; CSP already has `worker-src 'self' blob:`), `ios-app/scripts/sync-from-main.js` (strip the manifest link), `ios-app/ios-additions/ios-styles.css` (palette / settings safe-area rules), `50-a11y.js`, `23-esd-hipilot.js`, `24-esd-lopilot.js`, `26-liquidline.js`, `27-pipelife.js` (B2 minors not done by 4.8), `49-calc-buildup-trend.js`, `59-prism-dfit-ui.js` (B4 rail), `66-account.js` (B8 dialog height only, ACCT), `docs/ROADMAP.md`, `wiki/` (reconcile or retire) |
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
  result `verified:false` with the provisional label. Reuses 16-pvt Bo / Bg / Rs / z and the forward tank terms of `WTS_wp_cases` (its forecast `tank` spec)
  (read only; no duplicate formula).
- Registration: Tools entries through `PRiSM_toolCatalogueExtra` (`{id, fn, group, title, sub, modes}`: `design` → `PRiSM_renderDesignTool`, `matbal` → `PRiSM_renderMatbalTool`), a Tab-2 panel through `PRiSM_registerTabPanel`,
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
  equal; the project payload (new public `WTS_project.payload()`, a synchronous wrapper of 29's internal `_buildPayload`, added by L6) reads the mirror so a project file is byte-equal at the `wts_*` key level before and after.
  `WTS_cloudSync` vhash is computed over the same collected object (unchanged for the same content; `node server/test/run.js` in the gate).
- `PRiSM_runAsync({kind:'lm'|'automatch'|'deconv'|'wdRun'|'study', input, onProgress?, signal?}) → Promise<result>`, result deep-equal
  to the synchronous function (`PRiSM_lm` / `PRiSM_fitPhysical`, `PRiSM_autoMatch`, `PRiSM_deconvolve`, `WTS_wd_engine` run, Studies job
  runners of `WTS_wellperf_ext.studies`). Rules A1–A5 in the fixture.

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

### 3.9 Wave-0 deliverables of the lead (before any lane branches; branch `v5/w0` from 7e658e3 = 4.8.1 live + the plans, §10.0)

1. The eight fixtures (this commit) re-checked against the 4.8 tree (§11), then `v5-shapes.test.js` (hash pins), `v5-names.test.js`
   (banned list of `wellperf-names.test.js` over every 5.0 file incl. this plan), `v5-patches.test.js` (applies the three new host patches
   plus `help-host-patch.js` / `wts-host-patch.js` in memory in both orders; anchors disjoint; idempotent).
2. Stubs for every new file of §2.2 (single IIFE, namespace with `NOT_BUILT` functions, `__V5_STUBS`); the `testlog` registry entry with
   a stub page; `'testlog'` in `__NAV_ORDER` after `'wts'`; `sidebar-nav.test.js` row list for Well Test & Flowlines updated (7 rows).
3. `WTS_wells.meta(id, patch?)` in 29-multiwell (additive; the `tz` field for L2); `concat-round8.js` FILES + the three Round-8 names; `smoke-test.js` checks for the new namespaces (stub-aware); 33 `STATE_FIELDS` and 29
   `PRISM_KEYS` + `design`, `matbal`, `rtaMatch`; the `PRiSM_reportSectionsExtra` stub (empty array + renderer no-op) in 36.
4. Harness hooks (critic D4) in `tests/_harness.js`: `loadApp({idb:'fake'|'none'})` (reusing `tests/_idb-mock.js`),
   `loadApp({worker:'shim'})`, `loadApp({hostPatches:[…]})`. After Wave 0, `_harness.js` belongs to L6 (reviewed by the lead).
5. Report-model snapshot tests (`report-snapshots.test.js`) of the all / daily / final templates and 10 representative pages on the 4.8
   tree, so L7 starts from a pinned model.
6. A stub `testlog` guide (minimal, measured, no shot) and the help budget measurement of §7; check whether any help or dashboard text
   states a page / tile count that the new route changes (help-host-patch H8 dashboard count) and budget the bytes.
7. `RELEASE_NOTES` 5.0 placeholder entry (not shown until the release; `ver` stays 4.8 until §8).
8. Spike W0-S1 (½ day, recorded in §10): how the worker gets its source in the single-file build — (a) the PRiSM round blocks cut from the
   main script text between their sentinels at first use, or (b) the whole main script text captured once at load; criteria: worker
   start ≤ 1.5 s desktop / ≤ 4 s phone, extra memory ≤ 150 MB, results bit-identical on the L6 fixture cases. If neither meets them, A2
   (sliced main thread) is the 5.0 behaviour and the worker moves to 5.0.x.
9. Checks on the 4.8 tree, recorded in §10.0: **W0-C1** whether the Tank page exports a strapping / dip engine L1 can call (else the
   testlog tank mode is dropped); **W0-C2** the input shapes of `WTS_gasdeliv_model` test points and `WTS_wp_match.iprFromTest` (L1
   hand-offs); **W0-C3** the field names of `WTS_aga3_compute` after the 4.8 metering lane (fixture L1-GAS-ID); every §11 row.

---

## 4. Lanes

Each lane branches from the Wave-0 tip (`v5/int` after `v5/w0` merged) as `v5/<lane>`, works only on its files (§2.2), tests with
`accept-test --sources` per file (full file names), never commits the built HTML or generated files, and adds a PROJECT-NOTES "5.0 (draft)"
bullet. Gates per lane are listed below; the release gates are in §5.5. Budgets are container Node (vm harness) unless "Chromium" is said;
phone ≈ 3× for planning.

### 4.1 L1 — Operations: Test Data Sheet (#1)

**Goal / outcome.** The wellsite engineer logs the test in one table and gets per-period net rates, GOR / WGR / CGR, cumulatives, a
stability verdict, a clean-up advisory and data checks; periods feed PRiSM, Gas Deliverability, Well Performance, the report and the
dashboard.

**Page** (`49-calc-testlog.js`, route `testlog`, ids `tl_*`, plug-in contract of CLAUDE.md "Adding a calculator"): ① Set-up card (oil
mode, meter factor, shrinkage, API / temperature for CTL, gas meter run D / d / SG / CO2 / H2S / N2, tolerances: window rows, tol %, gap
h, frozen N, dual-gauge psi); ② readings grid (virtualised render of ≤ 400 visible rows, add / insert / delete row, paste a block,
"Import…" through `WTS_import`, "Fill from historian" on a button press for chosen tags and a time range — no polling); ③ period table
`#tl_res` (`.rbox` + `table.dtable`, ✓ / ⚠ verdicts, Notes box); ④ clean-up panel; ⑤ checks list; ⑥ hand-off buttons (Send to PRiSM,
Copy to Gas Deliverability, Copy to Well Performance tests). Unit inputs tagged with existing categories (`pressure` gauge, `pressureA`,
`temperature`, `liquidRate`, `gasRate`, `volumeReading`, `length`); the grid cells convert through `WTS_units` on read.

**Engine** (`49-calc-testlog-engine.js`, pure, no DOM / storage): §3.1. Rates per row: oil `meter` → `WTS_proving_compute` audit chain
(R-NET); `rate` → as typed; `tank` → dip × strapping of the Tank page engine if one is exported (Wave-0 check W0-C1), else rate mode
only. Gas `orifice` → `WTS_aga3_compute` (with the 4.8 atmospheric pressure / μ / k inputs when present — §11), `rate` → as typed. Water
and BS&W per the Oil & Gas page. Sand: `WTS_sandErosion_compute` on the reading's sand rate and the choke / flowline velocity (DNV default
as the page). Validation: TIME_GAP, FROZEN, DUAL_GAUGE, CLOCK (clock vs t drift), MASS (oil + water vs total liquid meter when both read),
CHOKE_RATE (rate vs bean through the choke page's correlation — **provisional**, inherits the correlation's D17 status, critic B4), RANGE.

**Methods (D17).** No new method: R-NET = the shipped proving chain (MPMS 11.1 Table 6A CTL, tests exist); orifice gas = the shipped
AGA-3 engine; R-CUM / R-STAB / validation = arithmetic on user tolerances (N/A; labelled "your criteria — not a standard"). Register
entries: `testlog.stability` (assumption), `testlog.cleanup` (assumption), `testlog.chokeRate` (provisional, source = the choke page's).

**Tests** (≈ +40): `testlog-engine` (every L1 case; R-CUM / R-STAB / R-NET; findings; GOR / WGR / CGR; tank mode if W0-C1 passes),
`testlog-page` (render, autosave, Metric + decimal comma round trip, 400-row paste, report snapshot ≤ 60 kB, phone 390 px), `testlog-handoff`
(PRiSM events with q; `PRiSM_rateHistory` periods equal the testlog periods; copy rows accepted by `WTS_gasdeliv_model` / `WTS_wp_match`;
identity L1-GAS-ID and L1-OILGAS-ID), `testlog-report` (sections `readings` / `periods` / `samples` / `quality` from the model).

**Gates.** smoke; the four files; `calc-g*`, `calc-proving*`, Oil & Gas and AGA-3 tests unchanged; `gui-sweep.js --route testlog` desktop
and `--mobile` (no new errors).

**Budgets.** compute 1,000 rows ≤ 50 ms; periods + validate ≤ 30 ms; first render ≤ 150 ms (Chromium); autosave ≤ 400 kB.

**Risks.** Storage size before L6 (cap + notice); the advisory must never read as a regulatory criterion; hand-off targets' input shapes
(W0-C2: the lead confirms `WTS_gasdeliv_model` test-point rows and `WTS_wp_match.iprFromTest` inputs on the 4.8 tree).

### 4.2 L2 — Metering confidence + unified import (#2, #12, B1 metering parts, B7)

**Goal / outcome.** Reported rates and the GOR carry ±U95 with a budget; a multiphase meter is reconciled per phase; every importer uses
one column mapper with units, dates, time zones, decimal comma, saved templates and LAS.

**Uncertainty.** `49-calc-uncert.js` (data module, no page). Budgets: orifice gas and liquid by `perturb` over `WTS_aga3_compute` (each
input ± its u, S by central difference) and the analytic AGA-3 form as a cross-check; liquid meter (MF, CTL, CPL, BS&W, shrinkage) by
`perturb` over `WTS_proving_compute`; GOR / WGR = RSS of the phase budgets (independent inputs; correlation not modelled — stated).
Cards: "Rate uncertainty" on Proving (liquid) and on Sep QC (gas, GOR, MPFM reconciliation, standard-conditions check against PVT, drift
between verifications). Period u95 for L1 through `WTS_uncert.budget` (L1 calls it; L2 does not edit L1).

**Import.** `49-calc-import.js`: detection (header units incl. the 4.6.2 gauge rule, day-first vs month-first by the values, spreadsheet
serial dates, ISO, decimal comma), per-well site zone (a NEW additive `tz` field in the `wts_wells` well entries, read / written through a NEW `WTS_wells.meta(id, patch?)` that the lead adds to 29-multiwell at Wave 0; default UTC with a warning), templates, drag-and-drop /
paste, LAS 2.0 read / write, LAS 3.0 test-section read, gauge-to-gauge difference and datum correction. Adapters: PRiSM file loader
(`07-data-enhancements.js` import functions), Build-up (`49-calc-buildup-data.js`), historian import (`47-calc-historian.js`); each keeps
its current output for current files (identity).

**B7 / livedata.** Re-check against 4.8 first (§11). If still open: "Log form data" becomes event-driven (record on a form change event,
no 5 s interval; the simulator start / stop limit stays as recorded at 4.7), the demo-live timer runs only while its view is open and stops on
leave (smoke no-pending-timer), the OPFS-pool `isReady` race guarded after release / dispose, `--allow-writes` hint on "Illegal function",
metric labels when empty, unit spellings normalised in one table, semicolon tag CSV. O9 (Modbus config per well or per job): unchanged.

**Methods (D17)** (all provisional in 5.0 — O10 default):

| Key | Source | Status | Pinned |
|---|---|---|---|
| `uncert.combine` (RSS, k = 2) | AGA Report No. 3 / API MPMS 14.3 Part 1 (1990) §1.12.5 Table 1-6 | provisional (badge) — the table reproduces exactly (L2-AGA-LIQ), but the 1990 text is not yet checked against the current edition | L2-AGA-LIQ |
| `uncert.orificeGas` | same, Table 1-7 | provisional; formula rows give ±0.6634 %, printed ±0.67 % with a misprinted D row (0.0110 for 0.0011) — recorded in the method note | L2-AGA-GAS |
| `uncert.liquidMeter`, `uncert.gor`, `uncert.mpfm` | NONE FOUND | provisional, display only (never an input to another calculation) | L2-PERT-1, L2-GOR-1, L2-REC-1 (arithmetic) |
| `import.*` | N/A (conformance: own LAS round trip; golden import files) | — | L2-IMP-*, L2-LAS-1 |

**Tests** (≈ +45): `uncert-engine` (L2 cases; perturb on AGA-3 vs the analytic sensitivities within 1e-3), `uncert-page` (cards on
Proving / Sep QC, reports, Metric), `import-engine` (L2-IMP-*, LAS, templates, warnings), `import-adapters` (identity on the existing
sample files of PRiSM, Build-up and historian imports), `livedata-v5` (B7 items, no pending timer after leaving the view).

**Gates.** proving / sepqc / AGA-3 / PRiSM import / Build-up data / historian / modbus / wellos tests unchanged; smoke timer check.

**Budgets.** a gas budget (≈ 20 AGA-3 evaluations) ≤ 20 ms; import 100k rows ≤ 3 s (Chromium), detection ≤ 50 ms.

**Risks.** Users reading the budget as fiscal-grade (label); parser regressions (identity tests first); the 4.8 AGA-3 factor table shape
(§11).

### 4.3 L3 — PRiSM test programme designer + material balance (#3, #7)

**Designer** (`39-prism-design.js`, Tools drawer entry "Test programme", modes `*`): schedule editor (flow / shut-in periods with rates),
objectives, sweep of h, φ, ct, μ (± %, n ≤ 64, seeded), forward runs of the chosen shipped model (each model keeps its own D17 status),
objective times per period with P10 / P50 / P90, r_inv by the existing 948 form (34), late-time Δp rate vs the gauge resolution and drift,
flaring of the plan (`WTS_flareghg_compute`), gauge advice (39 register: range, temperature rating, memory / battery vs the schedule, the
existing resolution check reused — critic A1), printable programme (report blocks via `PRiSM_reportSectionsExtra`). Shortcut formulas
(end of storage etc.) off by default, provisional. Reuse the DFIT designer's sweep / P50 structure (58) as a pattern, not its code.
Stretch (E7): "Is this build-up long enough?" on loaded data with `PRiSM_autoInterp` reach / IARF window against the objectives.

**Material balance** (`52-prism-matbal.js`, Tab-2 panel "Material balance" + Tools entry): paste a p / cumulative table; oil F vs Eo +
Ef,w (Havlena-Odeh forms), gas p/z (with the overpressured correction as an option), Campbell / Cole diagnostics, drive indices; aquifers
Fetkovich pseudo-steady state, van Everdingen-Hurst, Carter-Tracy with alternatives shown (non-uniqueness). Names: never the short commercial-looking abbreviation in ids
(critic F1): `PRiSM_matbal`, `prism_mb_*`.

**Methods (D17).**

| Key | Source | Status / evidence |
|---|---|---|
| `design.forward` | shipped models | inherits each model's status |
| `design.rinv` | existing 34 form (948 constant) | unchanged status; L3-RINV-1/2 pin the arithmetic |
| `design.shortcuts` | test-design chapters of SPE Monograph 5 / textbooks (numbers not retrieved) | provisional, off by default |
| `matbal.oilUndersat` | Havlena & Odeh (1963) form; course-notes example (field unnamed): pi 3,685 psia → 3,188 psia, N = 257 MMSTB best line | provisional (O11): F and Eo of the last step reproduce by hand (L3-MB-F), cw / cf / Swi and the regression form not yet sourced (L3-MB-N expected:null) |
| `matbal.gasPz`, `matbal.overpressured`, `matbal.gasCap`, `matbal.aquifer.*` | Fetkovich (1971), van Everdingen & Hurst (1949), Carter & Tracy (1960) (recalled) | provisional; synthetic self-consistency only (L3-MB-PZ) |

**Tests** (≈ +30): `prism-design` (L3 design cases, determinism, Job slicing, no pending timer, flaring identity), `prism-matbal`
(L3-MB cases, aquifer alternatives listed, provisional labels, report blocks).

**Gates.** smoke (PRiSM_MODELS count unchanged at 46); every `prism-*` test; `dfit-*` designer tests unchanged.

**Budgets.** homogeneous sweep n = 64 ≤ 3 s as a Job (≤ 50 ms per slice); horizontal-family sweep allowed only through `PRiSM_runAsync`
or with a "slow" notice; MB fit ≤ 20 ms.

**Risks.** r_inv read as a hard limit (label); scope creep into a full job planner (keep PRiSM + flaring + gauges); provisional N read as
booked reserves (label).

### 4.4 L4 — RTA completion + PRiSM large records (#8, C11 in 34, 4.6.2 open item)

**RTA** (`35-rta-tc.js` + edits in 35 / 52-gas): Fetkovich, Blasingame (rate, integral, integral-derivative), Agarwal-Gardner and NPI
stems; radial stems from the existing Laplace kernels with a constant-pressure inner condition (reD 4 … 10,000), depletion stems from Arps
in dimensionless form; overlay match with drag (C5 style) → k, S or xf, re, N or G; gas material-balance pseudo-time with the average-
pressure iteration (closes the two "not available yet" messages); production-data QC (rate vs pressure consistency, allocation sanity);
dynamic drainage area (R15) as a derived output. One dimensionless convention per plot, named on the plot.

**34 large records.** O(n) Bourdet derivative in 34 (bit-identical, precedent `dfit-hooks` H1); the IARF window search runs on ≤ 2,000
log-thinned points for larger records (records ≤ 2,000 points unchanged bit for bit) — closes the 4.6.2 open item (20k rows ≈ 10.5 s,
130k ≈ 412 s on dataset commit). Re-check first that 4.8 did not already change it (§11).

**Methods (D17).** Palacio & Blasingame (1993), Fetkovich (1980), Blasingame, McCray & Johnston (1991), Agarwal et al. (1999), Mattar &
Anderson (2005) — NONE FOUND with a published worked example → every stem, match and gas form `verified:false`, provisional; Arps stays
the default decline (L4-ARPS-DEFAULT). Stems are checked by definition (L4-ARPS-*, L4-BLAS-*) and self-consistency (L4-STEM-LAPLACE).

**Tests** (≈ +30): `prism-rtatc`, `prism-gaspt` (L4-TA-CONST, convergence, gas FMB now available), `prism-34perf` (L4-34-ID identity on
every existing fixture; 20k-row commit time — target set from the measurement, proposed ≤ 1 s Chromium), `prism-refs` (prism-11: the audit's
independent reference calculations as tests; dfit_buildup-7 investigation recorded).

**Gates.** existing RTA / gas / semilog / skin / Build-up tests identical; `buildup-validate.js` benchmark snapshot unchanged (34 is in its
path); file 55 untouched.

**Budgets.** stems for one family ≤ 500 ms cold, cached afterwards; match drag ≤ 16 ms per frame.

**Risks.** Author conventions differ (pin one per plot); the gas iteration may not converge on noisy data (bounded iterations, warning).

### 4.5 L5 — Methods register, verification sprint, well integrity (#5, #6, #9, B5, B6)

**Register** (`49-calc-methods.js`): §3.5. Every module's provisional / assumption items registered by the lane that owns the file
(one-line queue pushes against the frozen contract); L5 registers the Well Performance, Well Dynamics, PVT, skin, hydrate entries and
collects the tables. Files with no 5.0 owner (Chemical Injection 49-calc-cheminj*, DFIT 56–58, Build-up 49-calc-buildup-*, gas lift
49-calc-gaslift.js, 53 / 55) are registered **centrally** in `49-calc-methods.js` (a table with their keys, read against their own
exported metadata where it exists) — no edit to those files. View: a table with filters (module, status, default), "where used" and "pinned by" columns, reached from the Help
page and the dashboard. O4 default: one label, a `kind` column.

**Verification sprint** (no default change, V5-D3): BENCH rows that need no owner books — single-phase Darcy-Weisbach + Colebrook against a
pipe-flow textbook example, Hall-Yarborough Z against a published Standing-Katz tabulation, line-source Ei drawdown against a classic
textbook example, the Karakas-Tariq 0° row (a 0.250, a1 −2.091; the full table needs the paper), the ASME B16.5 class lookup behind the
CK-102 1,440 psig assumption (documentation only; the class choice stays an assumption). A row flips to verified **only** when the book
answer is reproduced in a test; excerpt or re-implementation values are never pinned. Hydrate (O12 default): register entry +
"provisional" label on the shared hydrate engine's Hammerschmidt / Nielsen-Bucklin until a worked example's outputs are pinned.
Book-dependent rows (O2) stay provisional.

**Integrity** (`49-calc-wp-integrity.js`, card on wellperf step ① via `WTS_wellperf_ext.integrity`): per annulus A / B / C the limits
(outer burst, inner collapse, shoe from the fracture gradient — the DFIT closure gradient when present, provisional — wellhead rating)
less the hydrostatic difference, with design factors; every limit and the governing one shown; operating envelope plot; sustained casing
pressure log (bleed-down / build-up). Ratings: additive `WTS_tubulars` fields; `source:'barlow'` until the API TR 5C3 table is read (O2).

**B5 / B6** (re-check against 4.8 wddfit first): wellperf p̄r / p_sep range checks and the "lost" reason list, the Vogel FE > 1 warning
passed through, the gas-well "no test" info verdict; Well Dynamics kh-implied J vs IPR J > 10 % warning (the CSV unit item was done in 4.7, `wd_csv_unit` — dropped, §10.0),
preset notices (gas lift without valves, foamer on a non-loading well), rates chart second axis / legend. Run buttons of Well Dynamics and
Studies call `PRiSM_runAsync` when present (L6), else today's path.

**Methods (D17).** Register: N/A (reports status). Integrity: Barlow burst (87.5 % wall) reproduces the formula only (L5-BURST-1:
5,024.3 → 5,020 psi); table burst / collapse expected:null until API TR 5C3 (O2); MAASP method: screening, provisional (L5-MAASP-1
arithmetic).

**Tests** (≈ +35): `methods-register` (L5-REG-*, completeness R-M2 over every collected table, R-M3 default rule, citation format = no web
address), `d17-sprint` (one test per pinned BENCH row; none unless reproduced), `wp-integrity` (L5 integrity cases, every limit listed,
labels, Metric), B5 / B6 tests in the existing wellperf / welldyn files' new siblings (`wellperf-v5`, `welldyn-v5`).

**Gates.** `wellperf-validate.js --html --gate --check --time` (D17 PASS); `welldyn-validate.js --html --gate --check --time` (G1–G7
unchanged); wellperf-identity FI1–FI9; `tests/_wp-v42/` and `_welldyn-shapes.js` untouched.

**Risks.** Safety-critical integrity output (show every limit, never a certification); register drift (generated, completeness test);
a "verified" flip without the book (forbidden by R-M3 + review).

### 4.6 L6 — Platform core: project store + compute workers (#10 store, #11)

**Store** (`40-calc-store.js` + 29 / 29-multiwell / 19 / 67): §3.6. Migration on first load after the update (no timer: on the first
`WTS_store.init()` call by 29 at app start); parked wells, report snapshots, parked PRiSM datasets and testlog rows move; the active well's
keys stay where pages read them (`WTS_wells` rule). 19: a dataset over the localStorage quota goes to the store instead of being replaced by
the demo after a reload (B4 prism-08). 67: vhash over the collected project (unchanged for the same content).

**Async** (`49-calc-worker.js` + wrappers in 05 / 13 / 17): per the Wave-0 spike W0-S1; job kinds of §3.6; the Well Dynamics and Studies
adapters call the engines unchanged; the harness shim runs the same code path synchronously. 13 also gets the O(n) Bourdet derivative
(C11, bit-identical). C22: the measured sandface-rate channel label "sandface convolution" (wording only).

**Perf budget.** Re-record `perf-baseline.json` with `perf-budget.js` on the 4.8 tree **before** any change (the file was ≈ 1.32× the
baseline against a 1.10 limit), then gate L6 against it; measure a real browser at 390 px with CPU throttling ×4 (Chromium) as the phone
proxy.

**Methods.** N/A — results bit-identical worker vs main thread.

**Tests** (≈ +35): `store-engine` (API, memory fallback, quota error, mirror), `store-migrate` (idempotent, copy-verify-remove, marker,
interrupted migration resumes), `store-project` (L6-ST-RT round trip, multi-well switch identity, cloud vhash), `async-identity` (L6-AS-*:
LM, auto-match, deconvolution, Well Dynamics G1–G7 time-means, abort, no pending timer).

**Gates.** project / multi-well / cloud-sync / acct-* tests; `node server/test/run.js` (vhash path; a free port 54000 + lane number);
welldyn G1–G7 through the adapter; perf budget.

**Budgets.** migration of 5 MB ≤ 2 s; `getSync` ≤ 0.1 ms; worker start per W0-S1; LM fit of the horizontal fixture never blocks the
main thread > 50 ms per slice.

**Risks.** Highest in the release: data loss on migration (copy-verify-remove + marker + identity tests; a "keep localStorage copy" flag
for one release), iOS web-view storage eviction (persist on the Settings button; the project file stays the backup), worker source in the
single-file build (W0-S1 with the sliced fallback).

### 4.7 L7 — Reports 2.0 (#4)

**Report** (host patch `v5-report-host-patch.js` + 36 + 30): document header (docNo, rev, company, logo), numbered sections, table of
contents, page size A4 / Letter; the final template with objectives vs achieved (L3 plan objectives vs testlog periods / PRiSM results),
operations log (testlog events + 39 sequence of events), gauges (39 register), flow-period table with ±U, samples, emissions totals,
data-quality notes (testlog findings + PRiSM data checks), Prepared / Checked / Approved block (initials, O7), fingerprint in every PDF /
.docx footer, "Check report" (paste or open an exported file → recompute → "unchanged / changed since export"). One PDF path on web and
iOS where the iOS bundled libraries allow it (`ios-additions/libs`); otherwise the iOS share path stays and is tested.

**.docx** (`49-calc-docx.js`): minimal OOXML (content types, document, styles, numbering, footer, images as PNG) from the report model;
stored ZIP through `WTS_modbusBridgeSetup.zip / crc32` looked up at call time (Round 10 loads after Round 9). **.xlsx**: result tables
through the existing lazy, hash-pinned spreadsheet library (`PRiSM_loadXLSX`) — no second writer (V5-D6).

**Journal** (`49-calc-audit.js`): project-wide chain of save / open / report / sign-off / import / note entries (Build-up recipe; travels
in project files); edit detection wording only.

**Methods.** N/A. **Privacy (O7).** Initials only; no names in the journal; the notice sentence waits for the next privacy-version bump the
owner approves.

**Tests** (≈ +35): `report-snapshots` (Wave 0, then must stay green for every page without new sections), `report-v5` (new section types
on the L1 / L2 / L3 fixtures, template order, Metric, decimal comma), `docx` (unzip + XML parse + structure), `audit` (L7-J-CHAIN, folding,
project round trip), fingerprint cases L7-FP-*.

**Gates.** Quick Report / report / export tests unchanged; `v5-patches.test.js`; iOS PDF path test; snapshot ≤ 60 kB per page.

**Budgets.** final report model ≤ 300 ms; .docx build ≤ 1 s; fingerprint ≤ 200 ms (Chromium).

**Risks.** Snapshot regressions (Wave-0 snapshot tests first); OOXML size (template strings minimal, measured); fingerprint drift across
locale / units (canonical rule R-FP + tests); any wording that suggests regulatory electronic-record compliance (forbidden).

### 4.8 L8 — Job workbench, installable web app, close-out (#13, #10 installable, #14 leftovers)

**Workbench** (`v5-shell-host-patch.js`): job dashboard on `renderHome` (active well, phase timeline from testlog periods, page status
chips with next-step links, last export + fingerprint); palette (Ctrl/Cmd+K; one index with the sidebar search); Settings overlay (§3.8);
stale chips (E1, generalising the wellperf stale chip, event-driven); phone pass at 390 px over every route (collapsible results,
consistent plot gestures) with `gui-sweep.js --mobile`. Must not reorder `__NAV_ORDER`.

**Installable** (web only): manifest + icons, "offline ready" state from `sw.js`, `persist()` on the Settings button, file handlers, backup
nudge on save / visibility change, storage meter (`WTS_store.usage()`); `publish-site.js` allow-list (the manifest name is already
allowed; icons + types added); `sync-from-main.js` strips the manifest link (acct-ios / sync tests).

**Close-out** (re-check each against 4.7 / 4.8 first, §11): B2 safety minors not done by 4.8 (Pipe Service Life derating note — the thick-wall warning
was done in 4.8, §10.0 — default layout opening red; ESD presets that look wrong; Liquid Line unused inputs if 4.8 left them), B3 process minors
(native-SI inputs on imperial pages, flare rate / HV conversion, Standing Pb range check and total γg, continuous heater oil Cp, cable
insulation selector, vessel head linked to shell ID) in `v5-calc-host-patch.js` with `calc-g*` in the gate (critic D9), B4 (Build-up trend
settings clamped silently → visible notice; DFIT rail), B8 (sidebar group focus outline, sign-up dialog height inside ACCT), B9 (offer to
switch base conditions to 15 °C / 101.325 kPa when Metric is picked; the bar / barg / MPa presets are the integrator's 22-units edit),
C41 (choke page real-gas k through `WTS_gaspvt`), B1 host metering items not done by 4.8 (Choke Flow gas optional Z / p2 with a critical verdict — metering-07; the turbine item metering-06 was done in 4.6.2 and is dropped, §10.0) in `v5-calc-host-patch.js`, B8 sign-up dialog height (`66-account.js`, inside its ACCT block), D1 (stale ROADMAP pipe-life text), UX16 (wiki reconciled or retired).

**Methods.** N/A, except C41 (real-gas k from the shipped `WTS_gaspvt` engine; the choke correlation's own status unchanged).

**Tests** (≈ +30): `shell-v5` (dashboard model, palette search / keys / ARIA, settings, stale chips, phone layout checks), `install-v5`
(manifest fields, publish allow-list, iOS strip), `calc-v5-minors` (one test per minor, each failing before).

**Gates.** `sidebar-nav.test.js`; `ux-layout-check.js --web` at 1280×800 and 390 px; `publish-site.js --check`; acct-ios / sync strip tests;
whole-app `gui-sweep.js` desktop + `--mobile` (no new errors vs the 4.8 report); a11y tests; `calc-g*`.

**Budgets.** palette open ≤ 50 ms, search ≤ 10 ms per keystroke; dashboard render ≤ 100 ms.

**Risks.** Shortcut clashes (rules in §3.8); two host patch scripts (order test); help text for the palette / settings (none — on-page
hints only, §7).

---

## 5. Integration

### 5.1 Waves and order

| Wave | Work | Branches |
|---|---|---|
| 0 | lead: §3.9 (≈ 2 days) | `v5/w0` → `v5/int` |
| 1 | all eight lanes in parallel | `v5/l1-ops`, `v5/l2-meter`, `v5/l3-design`, `v5/l4-rta`, `v5/l5-methods`, `v5/l6-core`, `v5/l7-report`, `v5/l8-shell` |
| 2 | merge into `v5/int` with `--no-ff` in the order **L6, L2, L1, L3, L4, L5, L7, L8** (store / async and the uncertainty / import contracts first; the report and shell last because they consume every other lane's models); after each merge: rebuild the touched rounds, `accept-test --sources` on the merged lanes' files + the Wave-0 tests | `v5/int` |
| 3 | integrator: help (§7), release notes, versions, full gates (§5.5), GUI sweep, review fixes | `v5/int` |

### 5.2 Generated files

Rounds rebuilt by the integrator only (CLAUDE.md names): phase 3+4 (05, 07), Round-2 (13), Round-3 (16-pvt metadata, 17), Round-4
(22-units presets), Round-5 (25 hydrate metadata; 23 / 24 / 26 / 27 minors), Round-6 (29, 29-multiwell, 30, 50), Round-8 (33
STATE_FIELDS, 34, 35, 35-rta-tc, 36, 39, 39-prism-design, 52, 52-prism-matbal, 54, 59), Round-9, Round-10 (60–63, 66, 67); phase 1+2
only if a lane touched 01–03 (none planned); **not** Round-7. LF everywhere in git; `node ios-app/scripts/sync-from-main.js`; help manifest / user guide
regenerated after any shot (none planned); file 55 and `49-calc-dfit-cal.js` untouched.

### 5.3 Host patch order

`help-host-patch.js` → `wts-host-patch.js` → `v5-report-host-patch.js` → `v5-shell-host-patch.js` → `v5-calc-host-patch.js`, each `--apply`
once by the integrator; `v5-patches.test.js` applies them in memory in this order and reversed (the three v5 patches) and checks equal
results, idempotence and that no two patches touch the same anchor.

### 5.4 Naming check

`v5-names.test.js` (Wave 0) scans every new or edited 5.0 file, the fixtures and this plan with the character-code banned list of
`tests/wellperf-names.test.js` (any-case and exact-case lists) plus a web-address pattern for `source` fields and help text; the hosting
platform / e-mail service names stay inside `server/` only.

### 5.5 Release gates (integrator, on the built HTML)

`node --check` of the extracted main script; smoke (347 + the new checks; `__V5_STUBS` empty); `accept-test --html --integration --workers 1`
(≈ 2,515 + 290 new; `NODE_OPTIONS=--max-old-space-size=6144`); `wts3d-test.js` (147 / 149 on LF); `wellperf-validate.js --html --gate --check
--time`; `welldyn-validate.js --html --gate --check --time`; `dfit-validate.js --quick`; `wts-calc-golden.js --check --time` (unchanged — no
calcWTS change); `wts-sim-perf.js` (unchanged); `perf-budget.js` against the re-recorded baseline; `node server/test/run.js`;
`help-shots.js --check`, `build-user-guide.js --check`, `publish-site.js --check`; `ux-layout-check.js --web`; whole-app `gui-sweep.js` desktop
+ `--mobile` + Metric + decimal comma (no new errors vs 4.8); forbidden-name and ACCT strip checks; CRLF check = 0 LF-only lines in the
Windows working copy only (git stays LF).

---

## 6. Owner decisions (each with the default the lanes build with)

| # | Decision | Default used in 5.0 |
|---|---|---|
| O1 | Help caps for 5.0 | **Fit inside the caps** (no raise). The `testlog` guide (≤ 1.6 kB serialised) is funded by trimming existing help text; per-file caps may be moved between files with the sum caps unchanged (§7). No new screenshots. All other 5.0 help is on-page Notes / verdict text / hints. *Owner to confirm that moving per-file caps (sums unchanged) does not count as a raise; if it does, O5 falls back.* |
| O2 | Provide the books / standards (multiphase-flow monograph, artificial-lift and gas-production textbooks, deliquification text, reservoir-engineering handbook, SPE Monograph 5, API TR 5C3, the MAASP field-case paper) | Verify only the no-book rows (§4.5); everything else stays provisional |
| O3 | Switch the plan-D5 defaults once a book example is reproduced | **No default change in 5.0** (hard rule, V5-D3) |
| O4 | Split the D17 label into "provisional — not verified" and "model assumption — engineering choice" | Keep the single label; the register shows a `kind` column |
| O5 | New sidebar row `testlog` | **Yes**, Well Test & Flowlines 6 → 7, with the funded minimal guide (O1). Fallback if the guide cannot be funded or O1 rules otherwise: no route — the Test Data Sheet opens from the PRiSM Tools drawer (`PRiSM_toolCatalogueExtra`, registered from `49-calc-testlog.js`) and from the dashboard; cards on the host `wts` page are **not** used (they would change the page that `wts-calc-golden.js --check` pins). Without a route there is no `wts_page_testlog` autosave or page snapshot: the set-up scalars go to `wts_testlog_setup` (JSON, written by the page module, a `wts_*` key so it travels in project files) and the report sections come from `WTS_testlog.reportModel` only. The default is **conditional on the Wave-0 measurement** of §7 (no minimum-shot rule was found in `help-content.test.js`; the welltest factory `routes` list gains `'testlog'` ≈ 10 B; the Help page's group lists are built from the sidebar DOM, so they need no bytes) |
| O6 | Version and title | 5.0 on web and App Store; release title "Well test job, end to end" |
| O7 | Names in the sign-off block / journal | Initials + role + time only; the privacy-notice sentence at the next approved privacy-version bump; no server countersign |
| O8 | Legal facts for public pages / sharing | No sharing in 5.0 |
| O9 | Modbus configuration per well or per job | Unchanged; stated in the Notes |
| O10 | Uncertainty wording; may the gas-orifice budget be called verified with the 0.6634 vs 0.67 note | Everything "screening estimate", provisional, until the 1990 tables are checked against the current edition; Table 1-6 / 1-7 tests pinned anyway |
| O11 | Material-balance N before cw / cf / Swi are sourced | Shown, provisional, no verified badge |
| O12 | Pre-D17 only-method features (Hydrate page Hammerschmidt / Nielsen-Bucklin, shared with Chemical Injection) | Provisional label + register entry (shipped precedent); pin a worked example as soon as one is retrieved |

---

## 7. Help budget (O1 default: fit inside the caps)

Measured on `f47/int` with the test's own rule (`help-content.test.js` `sizeIssues`: self-tests stripped, manifest included): raw 392,284 /
392,500 B, gzip 136,472 / 136,500 B; per-file headroom ≤ 12 B (welltest 6, metering 3, manifest 12); images 1,092 B. Plan:

1. Wave 0: the lead writes the minimal `testlog` guide (draft measured 1,585 B serialised; no shots; `example.check` kind `compute` on
   L1-NET-1 = 1,117.2 STB/d) and re-measures on the 4.8 tree (4.8 may have changed help text — §11).
2. Integrator, Wave 3: free ≥ 2,000 B raw and ≥ 800 B gzip by shortening existing guide text (repeated phrasing, over-long tips /
   pitfalls, duplicated cross-references), recording each trimmed guide's new `reviewedSrc`; move per-file caps between files with
   `SUM_CAP` / `GZIP_CAP` unchanged (the welltest file gains what the donors lose).
3. Release notes: the 5.0 entry must not grow the re-taken release-notes shots past the image cap (4.7 had to shorten its entry by
   1,552 B): write the entry short, re-take, measure, shorten if needed. No other shot is re-taken unless a lane changed what it shows.
4. Everything else in 5.0 explains itself on the page (Notes boxes, ✓ / ⚠ text, hints) — the register view is generated from code
   metadata, not help text (owner to confirm under O1).
5. If step 2 cannot free the bytes without losing content the owner wants: O5 fallback (no route, no guide needed).

---

## 8. Version-bump checklist (integrator, Wave 3)

- `RELEASE_NOTES` 5.0 on top of 4.8 (engineering changes only; both platforms; the installable item `platform:'web'`; accounts items
  inside ACCT markers; title "Well test job, end to end"; no company or product names; the hosting platform / e-mail service unnamed).
- `#appVersionLabel` fallback = 5.0 (the label itself comes from `RELEASE_NOTES[0].ver`).
- Both `MARKETING_VERSION` lines in `ios-app/ios/App/App.xcodeproj/project.pbxproj` = 5.0; `VERSION_BASE` = 5.0 in both identical
  `ci_post_clone.sh` copies (`tests/ios-native.test.js`); 5.0 > 4.8 for the App Store (ITMS-90062).
- CLAUDE.md: "Latest release", stats (smoke / acceptance / server counts, help usage), repo-layout rows for every new file, the Round-8
  FILES note (35-rta-tc, 39-prism-design, 52-prism-matbal), the sidebar row counts (Well Test & Flowlines 7 of 8), known limitations
  (every provisional 5.0 method, the store migration, W0-S1 outcome), shared engines (`WTS_testlog`, `WTS_uncert`, `WTS_import`,
  `WTS_store`, `PRiSM_runAsync`, `WTS_methods`, `WTS_audit`, `WTS_docx`).
- PROJECT-NOTES 5.0 entry (folded lane drafts + integration record); this plan's §10 records filled.
- iOS: `Package.resolved` unchanged (no plugin change); `ios-styles.css` safe-area rules for the palette and Settings overlays.

---

## 9. Risks (release level)

| Risk | Mitigation |
|---|---|
| Store migration loses or reorders data (L6) | copy-verify-remove, marker last, identity test at the `wts_*` key level, cloud vhash test, server tests; one-release fallback keeps localStorage copies |
| 4.8 changes a file 5.0 plans to edit (hydrate, AGA-3, historian, welldyn, lazy loading) | §11 re-audit before Wave 0; fixtures re-checked; contracts frozen only after |
| Help caps block the one new route | §7 funding; O5 fallback without a route |
| Host patch conflicts | disjoint anchors, fixed order, both-order test (§5.3) |
| Provisional numbers read as verified / fiscal / certified | register + badges + labels; R-M3; integrity and uncertainty labels; review checklist item |
| Worker source extraction fails on iOS | W0-S1 criteria; sliced main-thread fallback (A2) |
| Test-suite time grows ≈ 290 tests | `accept-test --workers` in CI shards (4.7); heavy files listed in `_accept-timings.json` |
| Naming rule slip in fixtures / commits | `v5-names.test.js` over files incl. the plan; commit messages reviewed at integration |

---

## 10. Records (filled by the lead and the lanes: date, branch, decisions at their defaults, measured numbers, deviations)

### 10.0 Wave-0 record

**2026-12-05, branch `v5/w0` from 7e658e3** (4.8.1 "Review fixes", live, + the merged 5.0 / 5.x plans and fixtures) — not from the 4.8
integration tip named in §3.9 (4.8.1 sits on it). Owner decisions O1–O12 at their §6 defaults. Round 7 is untouched: **the Round-7 decision
for 5.0 is "golden unchanged"** — welltest-48-01 (converged walk) and -05 (DAK Z) stay with the simulator workstream; `wts-calc-golden.js
--check` must pass unchanged on every 5.0 branch (plan line 82 holds).

**Deliverables of §3.9.**

| Item | Done |
|---|---|
| 1 | Fixtures re-checked against 4.8.1 (corrections below), pinned by SHA-256 in `tests/v5-shapes.test.js` (V5S1–V5S5); `tests/v5-names.test.js` reads the banned lists of `wellperf-names.test.js` (not copied) and adds a web-address rule (only the app's own host) over every 5.0 file, both plans and the fixtures; `tests/v5-patches.test.js` applies help → wts → the three v5 patches, the v5 three reversed, twice (idempotent), with unique markers and disjoint anchors (the v5 scripts are skeletons with `EDITS = []` and the help-host-patch API; L7 / L8 fill them). |
| 2 | Stubs (single IIFE, `NOT_BUILT`, `window.__V5_STUBS`) for every new file of §2.2: Round 9 `49-calc-testlog.js` (registry entry final: key, title "Test Data Sheet", group, icon; stub page), `49-calc-testlog-engine.js`, `49-calc-uncert.js`, `49-calc-import.js`, `49-calc-methods.js` (keeps the queue pattern, no `register` that could drop entries), `49-calc-wp-integrity.js`, `40-calc-store.js` (`getSync` → undefined), `49-calc-worker.js` (`PRiSM_runAsync`), `49-calc-docx.js`, `49-calc-audit.js`; Round 8 `35-rta-tc.js`, `39-prism-design.js`, `52-prism-matbal.js`. `'testlog'` after `'wts'` in the host `__NAV_ORDER`; `sidebar-nav.test.js` pins the 7 rows of Well Test & Flowlines. A lane replaces its stub file wholesale; a stub never answers a real number. |
| 3 | `WTS_wells.meta(id?, patch?)` (29-multiwell; job key `wts_wells_meta`; `tz` validated `±hh:mm`; dropped with its well); Round-8 FILES + the three names in place; smoke +4 checks (351: namespaces built-or-stub, stubs answer NOT_BUILT and are listed — a `[warn]` line names them, the testlog entry, the patm / unitTable / meta APIs); `design`, `matbal`, `rtaMatch` in 33 `STATE_FIELDS` (+ restore of plain objects) and 29 `PRISM_KEYS`; `PRiSM_reportSectionsExtra` (array) read by 36 `_extraSections` (`when()` / `blocks()` → `_normBlocks`; a throwing entry is skipped) — empty = the 4.8.1 model. |
| 4 | `tests/_harness.js`: `loadApp({hostPatches:[…]})` (fixed §5.3 order whatever the given order; `app.hostPatches`; `applyHostPatch(es)` exported), `loadApp({idb:'fake'|'none'|mock})` (fake on the global before load, `app.idb`, shared by `reload()`), `loadApp({worker:'shim'})` (no `Worker`, `window.__V5_WORKER = 'shim'` — L6's `PRiSM_runAsync` runs jobs synchronously when it sees it). From here `_harness.js` belongs to L6. |
| 5 | `tests/report-snapshots.test.js`: ten page models (aga3, oilgas, choke, gascalc, seprate, flareghg, esdhi, hydrate, gasdeliv, oilipr — each with results) and the Quick Report bodies of the all / daily / final templates, pinned by SHA-256; `--sources` and `--html` give the same values. |
| 6 | Testlog guide: a draft in the welltest format (purpose, what, when, 5 steps, the L1-NET-1 example, a tip, a pitfall, 4 related routes) measures **+1,491 B raw and +538 B gzip**; free today 274 B raw / 58 B gzip (sum caps 392,500 / 136,500; welltest file 54 B), so §7 step 2 must free ≥ 1,217 B raw and ≥ 480 B gzip and move ≈ 1.45 kB of per-file cap to welltest (sums unchanged). Wave 0 delivers this measured draft, not a shipped guide: `help-content.test.js` lists `testlog` in `GUIDE_PENDING` (not tied to the stub flag, so L1's merge at Wave 2 stays green; L1 owns no help file); the integrator writes the guide at Wave 3 and the release gate needs the list empty. No help or dashboard text states a page count (the dashboard counts its tiles). The prism guide was restamped `reviewedSrc` fb463d16 → d14c4e62 (Round-8 state fields and the report hook only, no visible change); the home / start shots re-shot byte-identical (fingerprints only). |
| 7 | `RELEASE_NOTES` 5.0 placeholder as a comment ABOVE the array (index 0 drives the version label, App Store version, user-guide date and the release-notes shots; `ver` stays 4.8.1). |
| 8 | **W0-S1 (spike, Chromium of the container, desktop; scratch script, not committed): option (a) is the 5.0 path.** (a) the Phase 1+2 and Phase 3+4 blocks cut from the main script text between their `PRiSM … injection START / END` sentinels (754 kB) plus a two-line `window = self` shim: worker ready in 23–26 ms, +7 MB RSS with the worker alive, and an LM fit (`PRiSM_lm` on `PRiSM_MODELS.homogeneous.pd`, 40 points with ±1 % deterministic noise, 5 iterations) **bit-identical** to the main thread (params, ssr, iterations, ci95). (b) the whole main script (13.2 MB): ready in ≈ 455 ms and +63 MB, but the host code throws without a DOM before the PRiSM namespaces exist — not usable without a DOM shim, rejected. Phone: not measurable here (no device); the 4 s phone budget has ≈ 150× headroom over the desktop start. For L6: automatch (13) and deconvolution (17) need the Round-2 / Round-3 blocks too (same sentinel cut); `wdRun` and the Studies runners live in the Round-9 block, which loads page code — L6 cuts those files by their concat file markers (`// ─── BEGIN <file> ───` … END) or runs them through A2 (sliced main thread); the sentinels must survive any publish-time minify (health-12). |
| 9 | W0-C1: the Tank page exports no strapping / dip engine and MCF has no level input → testlog `tank` mode and `tank_dip_in` dropped (L1 fixture). W0-C2: `WTS_gasdeliv_compute` points `{kind:'stab'|'trans', q Mscf/d, pwf psia, pws psia, row}`; `wts_wellperf_model.tests` rows `{id, date, use, note, q_o, q_w, q_g, thp_psig, tht_F, bean64, gaugeMd, gauge_psia, chp_psig, qinj_Mscfd}` (≤ 50; `validate` keeps only these) → `HANDOFF_SHAPES` in the L1 fixture. W0-C3: `WTS_aga3_compute` inputs `D, d, hw, Ps, TfF, SG, sgBasis, co2, h2s, n2, TbF, Pb, tap, mu, Patm, k, pc, Z`; outputs add `Fn, FcFsl, sqrtHwPf1, warnings, Patm, k, pc` → `AGA3_MAP` in the L1 fixture. |

**Fixture corrections (each a VERSION bump; pins in `v5-shapes.test.js`, SHA-256 of the LF text).**

| Fixture | Version | Correction and why | SHA-256 |
|---|---|---|---|
| `_v5-l1-shapes.js` | v5-l1-2 | tank mode / `tank_dip_in` removed (W0-C1); gas row gains `mu_cp, k, pc, z` and `AGA3_MAP` with the real engine names (W0-C3); `patm_psia` default = the new site setting; `HANDOFF_SHAPES` (W0-C2); CHOKE_RATE source = Choke Performance (`WTS_chokeperf_compute`), never the host Choke Flow / Dual Choke pages (±21 %); `FLOW_KEYS_48` (option-only keys; `designVsLive` / `meterFactor` read-only, shape NOT frozen — §11.1 overrides the §11.3 wish to freeze them, as the Round-7 fixes will change them) and rule R-SIM (no stability from instantaneous simulator meters); grid-test and CSV-cell rules; Live Data totals not read in 5.0 | ee2cec4d522379bfcd281df4d2e499ed490ea22e7d04ea90e5496dae5aed8b25 |
| `_v5-l2-shapes.js` | v5-l2-3 | perturbation rules P1 (Re_D 4,000 floor / Cd clamp → `S = null`, `PERTURB_CLAMP`), P2 (Orifice Plate Selection must re-probe Z), P3 (one-entry base cache); unit rules U1 one spelling table (`WTS_units.unitTable` classifies; missing spellings bar / barg / bara / MPa / Sm3/d go into 22-units through the lead; 'm3/d' resolved by the target category) with EXACT definition factors (measured: `convertCategory` gives 628.98224 bbl/d for 100 m³/d against the exact 628.98108, outside L2-IMP-1's 1e-4), U2 gauge rule (bare psi / kPa / bar / MPa = gauge, + site atmosphere), U3 gas base (`gasBasis` template field), U4 export → import identity 5e-6 while 22-units keeps 6-digit factors, 1e-9 after units-48-08; `EXACT`; cases L2-IMP-GAUGE, L2-IMP-SM3, L2-IMP-RT | ee46f11444100c4e98d2e9c81947fb10c0d31d7a8960873c505f9d728a0d9c22 |
| `_v5-l3-shapes.js` | v5-l3-1 | unchanged (no §11 item touches it) | a4de294bb542d855539b2781b053d76ff16e507c881d9ecc921428debc92c8e4 |
| `_v5-l4-shapes.js` | v5-l4-2 | case L4-REF: independent references at 5e-4 relative with r_wa for negative skin (prism-20, §11.3 L4), straight-line warnings / `cross.pass` (prism-17) | 74c7abeddf8babb7134d9f43b0667435109a9ef92a6c954d6b73acd2b5d26933 |
| `_v5-l5-shapes.js` | v5-l5-2 | amendment A52-1 (`A52_1`: `integrity` appended after `dyn`, `validateRec` delegate when present else a plain object, 24 kB, `INTEGRITY_TOO_BIG`, ROWS_DROPPED first, identity + round-trip cases); `WTS_wp_integrity.validateRec` in the API; the hydrate register entries name both files (49-calc-cheminj engine — register only — and 25-hydrate kernels with the silent SG clamp); `WD_CHANNEL_RETAG` (welldyn-view pin updated by L5) | 902f768aab974d6d50326d8154c03c0feff8edee4919ece488b85341d7ec8f20 |
| `_v5-l6-shapes.js` | v5-l6-2 | rule A6 (no wall-clock budget in identity cases: `timeBudgetMs` / race 4,000 ms in 05, `REFINE_BUDGET_MS` 15,000 in 37 — use count budgets, §11.3 L6), `BUDGET_KNOBS`; `OPEN_WRITES` in L6-ST-RT (keys an Open writes that are not in the file) and the Well Dynamics event schedule; L6-ST-PRISM (dataset + meta, prism-08 / dfit_buildup-15); L6-AS-WDFAIL (4.8 failure path) | 81a89c06fbf2b2c476169a3528a83ceb0d4d1707c902e5179e8138686d3e53bb |
| `_v5-l7-shapes.js` | v5-l7-3 | R-FP corrected: measured on 7e658e3 the AGA-3 page model is 4,469 characters in Imperial and 4,751 in Metric ("(in)" vs "(mm)", 4.026 vs 102.3) and differs again with 1,5, and `runCanonical` does not change result text — the fingerprint is taken on a model re-collected in the canonical display context (`WTS_report.canonicalModel`, no persisted switch, inputs unchanged) and foreign-context snapshots carry `ctx` (crosscut-48-03); `SNAPSHOT_CTX`. Verified: the Imperial model after a Metric round trip, after a 1,5 round trip and collected canonically from a Metric session equals the Imperial session's model, and the Metric model is restored (date excluded); the switches go through `setSystem` / `WTS_a11y.decimalComma`, which write their device preference — restored, there is no non-persisting switch | 440402e606da5d95d6ac71c373dce7f6baa79ed795bcc5c7a46d8e760c0a8018 |
| `_v5-l8-shapes.js` | v5-l8-2 | settings-key classes pinned (`KEY_CLASS`: device / job / well; `wts_metric_gas_basis` job since Wave 0; `wts_base_auto` per well); Settings shows the Std basis, the Sm³ basis and the site atmospheric pressure | acec021dadad7c4b6f94c8c526a9c85fe2197a4c1aa53b6958f089133ad09d1a |

**§11.2 "Lead (Wave 0)" items.** units-48-01 / crosscut-48-02 (Std select follows New — 22-units `wts:project-new`; 4.8.1 had fixed only the gas
half, crosscut-48-01), units-48-02 (seprate / sephand / heater in `BASE_RECALC`), units-48-03 (`gasPI` in `GAS_STD`), units-48-10 (completeness
tests `tests/v5-w0-units.test.js` W0U1–W0U6: every `_baseCond` page registered, every Sm³ category signed, selects after New), crosscut-48-04
(`wts_metric_gas_basis` → 29-multiwell `JOB_KEYS`; a parked well's old copy is ignored on switch, a new well keeps the job value),
metering-i05 (one site atmospheric pressure: `WTS_baseConditions.patm.get / set / resolve`, job key `wts_site_patm`, 4–16 psia, event
`wts:site-patm-changed`; **no key = each page keeps its legacy default**, so no result changes; page adoption is L8's host patch (AGA-3, Choke,
Choke Flow, Turbine, Orifice — with units-48-07's blank rule / 3 dp / Turbine 14.696) and L2's for its files), units-48-11 (one spelling table
`WTS_units.unitTable()`; Live Data / import move to it in L2 — livedata-25 with them). **Deferred:** units-48-08 (exact constants) — it moves
metric display strings pinned by existing tests and help examples by up to 4e-7 relative; L2's import pins exact constants on its own (U4),
the 22-units switch is an integrator Wave-3 item with a re-pin. CI (health-10 / -13 / -14 / -15): `smoke-test.js` extracts the main script
itself; `prism-build/rebuild-check.js` (in-memory rebuild of every round vs the committed HTML) is the first web-ci step; `perf-budget.js`
(bytes) runs in web-ci; `perf-baseline.json` re-recorded on this tree (html 13,569,056 B, www 13,233,130, main 13,485,866, gzip 3,835,439,
startup ratio 7.43); one run per SHA; `ios-sync.yml` runs after "Web app checks" succeeded on master (no 'dev' trigger, Node 22); CLAUDE.md /
README anchors. **Deferred:** wts3d in CI (needs an LF-aware CRLF check in a Round-7 tool) and server tests on `server/` changes (needs a
database cluster in CI) — integrator. `tests/_accept-timings.json` regenerated from the full run (238 files).

**Gates on `v5/w0`.** `node --check` of the extract; smoke 351 / 351 (the `[warn]` line lists the 13 Wave-0 stubs); `rebuild-check.js` ok;
`wts-calc-golden.js --check` unchanged (v3.3.1 and 4.6.2 goldens); `publish-site.js --check`, `help-shots.js --check`, `build-user-guide.js --check`
ok; `accept-test --html --integration --workers 1`: 2,601 tests in 238 files (4.8.1's 2,584 + 17 Wave-0), 2 failures fixed
and re-run (the stub page lacked a Notes box; the iOS-sync check expected the old path trigger) — 2,601 / 2,601. New Wave-0 tests:
`v5-shapes` (5), `v5-names` (1), `v5-patches` (3), `v5-w0-units` (6), `report-snapshots` (2). `v5-names` scans the files 5.0 creates, the fixtures and
both plans; existing files edited in 5.0 are not scanned there. Open: the web-ci `perf-budget.js` step can still fail on the startup ratio on a
busy runner (bytes are the point; the ratio limit is 1.35× the baseline), and `ux-layout-check.js --web --quick` passed (58 checks; the tallest open group is still Test System Safety, 713 px content at
1280×800) — the full `--web` / `--ios` runs are the integrator's. The Wave-0 commits are checkpoints: some fixture corrections and their §10.0 rows landed in separate commits
of this branch (the final head holds both).

**§11.3 contract re-checks (lead).** Settings-key classes, the AGA-3 names, the 4.8 flow keys, the async budgets and the fingerprint rule are
settled in the fixtures above. B9 bar / barg / MPa presets stay an integrator item (≈ 41 hand-written factors to route through `_uFmt` first).
Unowned files confirmed: L5 owns `49-calc-wp-model.js` (A52-1 — §3.9 does not give it to the lead, so the lead did not edit it), `49-calc-wp-tables.js`,
`49-calc-wp-export.js`; L8 owns `49-calc-chokeperf.js`, `45-calc-orifice.js`, `40-calc-separator.js`, `49-calc-fluids.js` (5.3 re-anchors after
it), `37-prism-workflow.js`, `57-prism-dfit-aca.js`, `49-calc-buildup*.js`. Scope corrections: metering-06 (turbine) dropped from L8 (done
in 4.6.2); the Well Dynamics "CSV units follow a unit switch" dropped from B6 (done in 4.7); the Pipe Service Life thick-wall warning dropped
from B2 (done in 4.8). Ids fixed in 4.8.1 (welltest-48-06, metering-r01 / -r02, health-11, welldyn48-02, dfit_buildup-11, livedata-18 / -19,
wellperf-10, crosscut-48-01) are re-check items of their owning lanes only.

### 10.1–10.8 Lane records (L1 … L8)

**10.6 L6 — platform core (2026-12-05, branch `v5/L6` from `v5/w0` 04b3946).** Owner decisions at their §6 defaults; fixture `_v5-l6-shapes.js`
v5-l6-2 unchanged (no contract change).

*Store (V5-D8).* `40-calc-store.js` = the fixture's `STORE_API` + additive `ready()`, `engine()`, `clear(areas)`, `isMigrated()`. IndexedDB `wts_store` /
`kv` → memory; values are detached copies; `getSync` returns the shared mirror value (read-only by convention, measured ≪ 0.1 ms on a 20k-row
value); all IndexedDB writes are serialised (an Open does remove-then-put on one key); a remove / clear before the mirror loaded is not brought
back by the load. Areas are not whitelisted (5.1 `run`, R0-C9: accepted, counted in `usage().byArea`, never in `payload()`). Quota / IndexedDB
failure → `{ok:false, code:'QUOTA'|'IDB'}`, one visible notice, the mirror keeps the value for the session; 29-multiwell then writes the parked
well back to localStorage, so nothing is lost. Migration: copy → re-read from IndexedDB (not the mirror) → string compare → remove; a source that
changed during the copy is kept; marker `wts_store_m1` written last and only when nothing failed (an interrupted migration resumes at the next
start); single flight; keep flag `wtspref_store_keep_ls` = '1' keeps the localStorage copies (one release, risk row). The memory engine never
migrates. Measured: 5.4 MB of parked wells migrate in ≈ 0.3 s on the IndexedDB fake (budget 2 s).

*Deviations from §4.6 / the AREAS table (recorded, closest honest form).* (1) `snap/<route>` and `testlog/<wellId>` are **copies**: the host reads
`wts_report_snapshots` from localStorage synchronously at load and on every project event, and the Test Data Sheet (L1) reads `wts_testlog_rows`;
L6 owns no host patch, so removing them would lose data (the active well's keys stay where pages read them). `snap/<route>` is refreshed per route
on each host write of the cache (an evicted route stays in the store — the fallback 5.1 reads through `WTS_store.getSync('snap/'+route)`) and
rebuilt on project / well changes. L1 should write `testlog/<wellId>` through `WTS_store.put` once both lanes are merged. (2) A parked well's PRiSM
dataset stays inside its `well/<id>` blob (one atomic blob per switch); `prism/<wellId>` holds the ACTIVE well's last committed base dataset (the
prism-08 fix). Space is freed because the parked wells (with their snapshots and datasets) leave localStorage. (3) The L6-ST-PRISM case is tested
with 2,000 rows: committing 20k rows takes ≈ 126 s in the vm harness (file 34's O(n²) semilog, L4's item); the store path itself is size-independent
(SE6 round-trips a 20k-row value).

*Persistence fixes.* prism-08 / dfit_buildup-15: 19 stores every non-derived commit (crop / tide / deconvolution / filter / period excluded, the
start-up promotion of the paste text excluded) with its meta; at start-up a record whose hash differs from what PRiSM shows is committed again
(source `restored`) and the crop re-applied, unless the user committed new data first; with a durable store the device hint `wtspref_prism_ds_hint`
lets a record that cannot be read back show the Tab-1 card "Previous dataset not restored". Mini WellOS "Send to PRiSM" commits through
`PRiSM_commitDataset`, so it is covered (§11.3 L4 row). Project: `WTS_project.payload()` (sync wrapper of `_buildPayload`), which throws
`STORE_LOADING` while parked wells sit in IndexedDB and the mirror is not loaded (never a project without them; `info()` tolerates it); switch /
copy / delete / create are refused meanwhile. `wts_store_m1` is a preference key in 29 and a device key in 67. New / Open clear `well/`, `prism/`,
`snap/`, `testlog/`; the sign-out / public-expiry wipe clears those and `run/` and removes the marker (the next start re-runs the empty migration).
The store and the hint write localStorage only through the host helpers `WTS_lsSet` / `WTS_lsRemove` (no raw fallback, so the H1/H2 scan table
of `acct-lswrite-scan` is unchanged; without the host nothing is removed and no marker is written). A first read of the database that fails
(an engine without `getAll` falls back to a cursor, then to keys + get) leaves the store on the memory engine, never half-loaded. Cloud: the snapshot waits for the store; the vhash is unchanged by the migration
(SP5). L6-ST-RT: the payload is deep-equal before / after the migration (both sides booted alike) and after Save → Open on a fresh device, apart
from the time stamps the vhash view also drops and the `OPEN_WRITES` keys; the Well Dynamics event schedule survives byte-equal.

*Async (V5-D9, W0-S1 option (a)).* `PRiSM_runAsync`: lm / automatch / deconv in a Worker whose source is the Phase 1+2, Phase 3+4, Round-2 and
Round-3 blocks cut from the page's own main script + file 33 (C1–C3; without it the worker resolved the well differently) + the one job runner
`_runSync` used by both sides; `PRiSM_dataset`, `PRiSM_pvt`, `PRiSM_state` (minus `autoMatch`) and `PRiSM` travel with the job; the markers are
assembled at run time so the worker file never "finds" itself. `lm` means `PRiSM_fitPhysical` by model key (a function cannot be cloned). The race's
main-thread side effects moved to `PRiSM_autoMatchSettle` (13), called by the worker job on the main thread. `wdRun` slices ONE engine with
`run(remaining, {maxSteps})` on the main thread (bit-identical to `run(seconds)`, the instance returned non-enumerably so refuse / snapshot /
Continue act on it); `study` drives any `{step, result, cancel}` Job (W53-C8: yes). Fallback A2: the race through `PRiSM_autoMatch` (yields between
candidates), lm / deconv as one slice; harness shim synchronous. Clock fields excluded from identity: `elapsedMs`, `elapsed`, `wallMs`, `timestamp`.
13 passes `race` / `timeBudgetMs` through (absent = 4.8). Identity measured on the worker source in a fresh vm context with only worker globals
(`tests/_worker-emu.js`), installed as the app's Worker: lm (homogeneous + seeded bootstrap, horizontal), automatch, deconvolution bit-identical;
worker start 22–26 ms in that context (budget 1.5 s); G1–G7 through the adapter identical to the direct engine (result, 600 s time-means,
snapshot); the 4.8 failure path (oil example, bean 1/64: STEP_FAIL at ≈ 0:21:43, same cause, snapshot, refuse + continue) identical.
`perf-budget.js --worker` repeats the identity in real Chromium (desktop and 390 px with CPU ×4) — numbers below.

*13 (C11, prism-14).* `_bourdet` is O(n) when every ln x is finite and non-decreasing (else the 4.8 loop), bit-identical (AM1; ≥ 5× at 50k points).
prism-14 reproduced on `v5/w0` with an independent synthetic (WTS_buildup.synth.pwd; k 1 md, S 5, C_D 4,137, storage over the whole test): clean S 5
→ linearBoundary k 2.00 md, S 9.98 adopted; clean S 0 → unconverged radial composite k 0.906 md. Fix: a homogeneous fit that does not converge
restarts from data-derived values (k from the lowest late derivative ×1 / ×0.5 / ×2, C from the early unit slope, S from the last point, the
unconverged result) with twice the iterations and keeps the best (converged first, then AIC); the structural / evidence collapse also applies with
an unconverged parent (the fit comparison and the BIC tie still need a converged one). Now: clean S 5 → homogeneous k 0.982 / S 4.83; clean S 0 →
0.992 / −0.05; ±0.005 psi S 5 seeds 1 / 2 → 0.892 / 1.009; S 0 → 0.996. prism-ranking47 / -confidence47, wp2 / wp3 / wp13, prism-closedcircle
unchanged. The audit's own pwA.js cases were not available; the measured cases above stand in for them.

*C22.* The visible label is in 04 / 11 (not L6 files) and already reads "Material-balance time"; 05's description and self-test wording now say
"multi-rate superposition (equivalent time)"; the public name `PRiSM_sandface_convolution` is kept. The measured sandface-rate channel itself is not
in 5.0.

*Chromium (`perf-budget.js --worker`, the container's engine, rebuilt HTML served over http).* lm / automatch / deconv worker results identical to
the main thread on the demo build-up, desktop and 390 px with CPU ×4. Worker start 31–34 ms desktop, 38–47 ms at ×4 (W0-S1 budget 1.5 s / 4 s).
Main-thread blocking, synchronous → worker: desktop lm 21 → 0 ms, automatch 117 → 0 ms, deconvolution 315 → 0 ms; ×4: 71 → 58 ms, 418 → 54 ms,
1,320 → 0 ms (longest main-thread task while the worker ran). The ≈ 55 ms at ×4 is the job start (first cut of the worker source from the
13 MB script, structured clone of the job) — just over the 50 ms slice budget on the phone proxy; desktop is inside it. No job left running,
every worker terminated.

*Gates (on the branch head, rounds phase 3+4 / 2 / 3 / 6 / 9 / 10 rebuilt locally, not committed).* `node --check` of the extracted main script ok;
`rebuild-check.js` ok; smoke 351 / 351 (the stub warning no longer lists `WTS_store` / `PRiSM_runAsync`); new files store-engine 6, store-migrate 6,
store-project 5, async-identity 9, automatch-l6 5 (31 tests) pass with `--html` and `--sources`; gate files acct-cloud 27, acct-migrate 14,
acct-lswrite-scan 2, platform-multiwell 12, prism-ranking47 7, prism-confidence47 5, wp2 / wp3 / wp13, prism-closedcircle pass; full
`accept-test --html --integration --workers 2`: 2,632 tests in 243 files, 6 failures on the first pass, all fixed (acct-lswrite-scan table:
raw fallbacks removed; acct-migrate: an engine without `getAll` and the marker after a public-expiry wipe; wts-equipment: a stale local HTML)
and re-run; `perf-budget.js` ok (startup ratio 7.51 ≤ 10.03, bundles within +10 %); `node server/test/run.js` 286 / 286 (port 54006).

*Base check and open items (2026-12-05, re-verification).* The five new test files run against `v5/w0` (detached worktree, `--sources --integration`):
store-engine 6 / 6, store-migrate 6 / 6, store-project 5 / 5, async-identity 9 / 9 and automatch-l6 AM1–AM3 fail on the base; AM4 / AM5 (±0.005 psi
noise, S 5 / S 0 → homogeneous) already pass on the base and stay as regression guards for the multi-start (prism-14's failing cases are the clean
ones). Re-run on the head after rebuilding the touched rounds: `node --check` ok, smoke 351 / 351, the five files plus acct-cloud / platform-multiwell
pass with `--html`. Open (not L6 files): the page's Analyse refine fits pass `REFINE_BUDGET_MS` 15000 (file 37) and the race may get `timeBudgetMs`;
`PRiSM_runAsync` carries the caller's options unchanged (A6), so the identity tests pin race:false / no budget, and a budgeted Analyse stays
machine-speed dependent in the worker exactly as on the main thread (the harness / page difference of §11.2 is not removed by L6; owner of 37 to
decide whether to drop the wall-clock cap in favour of an iteration cap). Partly met: the 50 ms slice budget at CPU ×4 (55–58 ms job start, measured
on the demo build-up, not the horizontal fixture); the A2 fallback runs lm / deconvolution as one slice; 31 new tests against ≈ 35 planned.

#### 10.2 L2 record — metering confidence + unified import (2026-12-05, branch `v5/L2` from `v5/w0`)

Owner decisions at their §6 defaults (O10: every budget provisional). Files: new `49-calc-uncert.js`, `49-calc-import.js` (stubs replaced
wholesale), edited `49-calc-proving.js`, `49-calc-sepqc.js`, `07-data-enhancements.js` (import functions: LAS only), `49-calc-buildup-data.js`,
`47-calc-historian.js`, `61-modbus-station.js`, `63-wellos.js`; tests `uncert-engine` (9), `uncert-page` (4), `import-engine` (9),
`import-adapters` (3), `livedata-v5` (7) — all 32 fail on `v5/w0` — plus `_v5-l2-adapter-samples.js` (own sample texts); `livedata-f48` LE5
updated for the appended alarm-CSV unit column (two assertions: header, event-row regex). `60-modbus-core.js` and `62-modbus-page.js` unchanged.

| Item | Result (fixture value → measured) |
|---|---|
| L2-AGA-LIQ / -GAS | 0.5728 % / 0.6634 % reproduced (tol 1e-4); D row 0.0011 vs printed 0.0110 stated in the method note |
| L2-PERT-1 / GOR-1 / REC-1 | S ½ / −½, U95 1.118034 %; GOR 1.2000 %; En 0.8900 consistent |
| Orifice gas over WTS_aga3_compute | Table 1-7 conditions (4.026 in, β 0.5, 250 psia, 50 inH2O, SG 0.6): U95 0.662 %; chain-rule cross-check against the analytic factor form (Cd, Zb, Z terms read from the engine) residual ≤ 3e-8 for d, D, ΔP, P, T, G, Z. With Z re-solved, S(P) 0.523 and S(T) −0.570 (the Z(P, T) term); with Z held −0.499. S(d) 2.157 vs the table's 2.133 (Cd(β) term +0.024). P1: at the Re_D 4,000 floor every perturbed row is S = null + PERTURB_CLAMP. P2: a probe Z (`zProbe:true`) is dropped for P / T steps. Budget 4.6–5.3 ms (vm; ≤ 20 ms) |
| Liquid meter | over the net-oil chain, `round:false`; S(IV) = S(MF) = S(shr) = 1, S(BS&W) −b/(1 − b), S(T_line) −0.2814 per % of absolute °R (hand −T_R·α(1 + 1.6αΔt)); defaults 0.552 % |
| L2-IMP-1…4, GAUGE, SM3 | all pass at the fixture tolerances with the EXACT factors; L2-IMP-4 gives DATE_AMBIGUOUS **and** TZ_DEFAULT (no zone in the case) — the test checks inclusion |
| L2-LAS-1 | own 3-curve sample: write → read equal to 6 significant digits (values written with 12), null −999.25, WRAP YES read; LAS 3.0 `~Test_*` sections read (DLM COMMA) |
| L2-IMP-RT (U4) | historian wide CSV in app units (Metric, 1,5 on) → WTS_import: WHP, QG, QO, WHT back within 1e-9 relative (livedata-25: `displayValue` scales the 6-digit WTS_units result by exact / 6-digit; ratio 1 once 22-units is exact) |
| L2-ID-PRISM (+ Build-up, historian) | SHA-256 of the 4.8.1 output on 11 own sample texts captured on `v5/w0` before any edit; unchanged after |
| Import budget | 100,000 rows: text → table 79 ms, map 216 ms (Node vm; Chromium not measured); detection on 1,000 rows < 1 ms |

**Deviations and hand-offs.** (1) U1: `WTS_units.unitTable()` lists only CATEGORIES units / labels — bar, barg, bara, MPa, Sm3/d, kg/cm2, inH2O
are missing and the Wave-0 lead edit did not add them; the one field-unit spelling table (exact factors) is `WTS_import.unitTable()` in
`49-calc-import.js` (unitTable is consulted only for spellings it lacks). `61-modbus-station.js` keeps its own UNITS list (extended for
livedata-22 / -27); `livedata-v5` LV7 pins that every Live Data spelling converts exactly as WTS_import does. Moving the table into 22-units is
an integrator item (one place either way). (2) U2 vs Build-up: the Build-up reader keeps reading a BARE header unit as absolute (4.6.2 rule,
self-test pinned); the fix for dfit_buildup-16 is on the writer side (historian wide CSV writes `kPa(g)` / `psig` explicitly) plus
`WTS_buildup.data.headerPUnitBare(h)` / `BARE_NOTE` for a warn-level note — showing it is in `49-calc-buildup.js` (L8), as is `.las` in that
page's file-input accept list. (3) livedata-14 / -20 "Log form data": recorded on `wts:calc`; the simulator summary interval exists only while
the simulator runs and stops itself; there is still no simulator start event outside Round-7 file 38 (re-armed on the next form calculation or
toggle). (4) The OPFS-pool `isReady` guard (worker ops wait for the pending open; late library rejections kept inside the worker) is not
reproducible in the vm harness — unverified in Chromium. (5) livedata-28: resolution (≥ 3 significant figures) and pagehide / hidden save done;
per-well totals not done (would change the device-pref shape; owner / O9 territory). (6) livedata-23 chips / tag table show the display unit
with the recorded one in a tooltip; livedata-22: `psid` / `pressureD` category, the form choke ΔP shown as a difference (its recorded unit
stays `psi`, so history is not split). (7) Uncertainty cards render beside the results (`#pv_unc`, `#sq_unc`) so `calc-proving` /
`calc-sepqc` pass unedited. (8) Help: the wellos, historian and proving guides' `reviewedSrc` no longer match their page sources
(help-content fails until the integrator re-reviews / restamps; no help text was edited by the lane). Full `help-content` list (50 items):
stale `reviewedSrc` for wellos, historian, proving, sepqc, prism (07 LAS path) and buildup (buildup-data); 7 new Meter Proving controls
(`pv_u_iv`, `pv_u_mf`, `pv_u_tl`, `pv_u_api`, `pv_u_bsw`, `pv_u_shr`, `pv_u_pl`) and 24 Sep QC controls (`sq_ugas`, `sq_uoil`, `sq_mpo`, `sq_mpw`,
`sq_mpg`, `sq_mpu`, `sq_sqw`, `sq_uw`, `sq_mpprev`, `sq_mpdays`, `sq_btm`, `sq_bpm`, `sq_btl`, `sq_bpl`, `sq_ua_cd`, `sq_ua_y`, `sq_ua_d`, `sq_ua_dd`,
`sq_ua_dp`, `sq_ua_p`, `sq_ua_t`, `sq_ua_g`, `sq_ua_z`, buttons `sq_uaga`, `sq_upv`) need `inputs[]` or `notDocumented` entries, and one ⚠ verdict
per page ("Screening estimate — input …") needs a `verdicts[]` entry — a help-byte cost for §7 (a `notDocumented` list alone ≈ 350 B raw).
`help-shots.js --check`: `proving/view` and `sepqc/view` stale (structural fingerprint) — re-take at integration (image headroom 102,976 B).
(9) The unified import is **partly** adopted: the three importers keep their own CSV parsers and unit tables for their current files
(identity); only LAS files (PRiSM, Build-up) and the decimal comma of ';' restores (historian) go through WTS_import, and the column mapper
and templates have no UI in L2's files (L1's Test Data Sheet "Import…" is the first caller). (10) "Log form data": with the simulator started
later and no form calculation, the summary resumes on the next Historian page refresh, form calculation or toggle (re-armed from
`refreshAll`), not on the simulator start itself. `WTS_historian.demo.start()` called with the page not mounted stops within a second.
(11) Not done: dfit_buildup-16 "accept kg/cm2" in Build-up headers (`49-calc-buildup-data.js` header reader unchanged for identity),
B7 "metric labels when empty" (not identified on the current pages), per-well totals (5).

**§11.3 re-checks.** livedata-18 (time-weighted envelope on rollups) and livedata-19 (1,5 toggle keeps the monitor) — fixed in 4.8.1,
`livedata-f481` passes on this branch. metering-r03: the budget guards the clamp (P1); the AGA-3 page warnings are L8's host patch.
metering-i05: Sep QC uses the site atmospheric pressure when set (no key = the 4.8 constants 14.696 / 14.7); Meter Proving has no gauge →
absolute conversion. WTS_import adds `WTS_baseConditions.patm.resolve(14.696)` for gauge → absolute (rule U2).

**10.1 L1 — Test Data Sheet (2026-12-05, branch `v5/L1` from `v5/w0`).** Owner decisions at their §6 defaults (O5: the `testlog` route).
Files: `49-calc-testlog-engine.js` (`WTS_testlog`, replaces the Wave-0 stub), `49-calc-testlog.js` (page, route `testlog`, ids `tl_*`), tests
`testlog-engine` (TE1–TE10), `testlog-page` (TP1–TP11), `testlog-handoff` (TH1–TH5), `testlog-report` (TR1–TR3) — 29 tests, every one fails
on `v5/w0` (29 / 29 checked with the two source files checked out from `v5/w0`) and passes on `v5/L1`
(`--sources`, `--html` after a Round-9 rebuild, and with TZ=Asia/Dubai / America/New_York). Fixture `_v5-l1-shapes.js` (v5-l1-2) unchanged.
- Numbers vs the fixture: L1-NET-1 1,117.2 STB/d (exact); L1-GOR-1 1,342.642; L1-CUM-1 200 STB / 1,200 STB/d / stable; L1-STAB-1 1.5299 %
  stable, -2 8.3333 % not stable; L1-VAL-TIMEGAP / FROZEN / DUAL rows as pinned; L1-GAS-ID and L1-OILGAS-ID are exact identities
  (`===`) with `WTS_aga3_compute` and the Oil & Gas page (CTL ≠ 1: 75 / 90 °F), also with Patm / μ / k / pc / CO2 / N2 set. R-NET with
  CTL ≠ 1 matches an independent Table 5A / 6A evaluation written in the test (1e-9 relative).
- Budgets (container Node, vm harness, 1,000 rows of oil meter + orifice gas with a full AGA-3 solve per row): compute ≈ 22 ms (≤ 50),
  periods + validate ≈ 9–15 ms (≤ 30; also ≤ 30 with a budget engine attached once its memo is warm, TE7). Chromium first render of the
  page with a 400-row sheet (nav click → periods table, headless, container): 180 ms cold, 136–146 ms warm — **the cold render misses the
  150 ms budget by ≈ 30 ms** (it includes the host navigation and autosave restore).
- §11.3 re-checks: CHOKE_RATE runs through the Choke Performance engine `WTS_chokeperf_compute` at its default method (Gilbert liquids,
  isentropic nozzle gas, Cd 0.85), never the host Choke Flow / Dual Choke pages; flagged rows carry `provisional:true` and the D17 label;
  register entry `testlog.chokeRate` provisional, not a default. AGA-3 real names through `AGA3_MAP` (= the fixture's). No strapping
  source: oil `tank` mode refused with an error / warning (rate or meter only). R-SIM: the engine reads no simulator key (source grep in
  TE6). Live Data totals are not read.
- Period ±U95 (plan §4.2 "L1 calls `WTS_uncert.budget`"): wired behind a not-stub check — orifice gas `{basis:'orifice-gas', inputs: the
  row's AGA-3 input (engine names), u_pct: setup.u_pct.gas}`, oil meter `{basis:'liquid-meter', inputs: the R-NET parameter set {m0, m1,
  interval_min, mf, shrink, api_obs, t_hyd_F, t_line_F, bsw_pct, group}, u_pct: setup.u_pct.oil}`, GOR `{basis:'gor', inputs:{gas_pct,
  oil_pct}}`, on the last row of the R-MEAN window; typed rates carry none; `verified:false` always (O10); budgets memoised by spec (a keystroke re-runs
  periods()). `u95` = `{oil_pct, gas_pct, gor_pct, basis}` as the fixture, `basis` a text ('gas: orifice-gas; oil: liquid-meter; GOR: gor
  (RSS)'), plus the extensions `verified`, `label`, `row`. Tested with a fake engine only
  (TE9): **the integrator must confirm the `inputs` shapes against L2's built `budget`** (the L2 fixture does not freeze them) — until then
  a mismatch gives `u95:null`, never a wrong number. No set-up inputs for u_pct on the page yet (the engine defaults apply).
- Sand (V5-D2 names `WTS_sandErosion_compute`): the testlog calls the Erosional Velocity page engine `WTS_pipeErosion_compute` (which
  calls `WTS_sandErosion_compute`, DNV bend) so the mixture velocity, density and viscosity come from the same page rules; only with a
  flowline ID in the set-up, at the downstream-of-choke (else separator) P / T, with that page's defaults (liquid SG 0.85, Z 0.9, 250 µm,
  R/D 1.5, continuous) stated in the Notes; a row without a gas rate gets no check (the page takes sand in lb/MMscf). TE8 pins the identity
  and the DNV kernel value.
- Lane extensions beyond the frozen field lists (additive, optional): row `whp2_psig` (the second WHP gauge for DUAL_GAUGE — the fixture's
  `gauge{whp}` holds gauge ids, not values); set-up `oil.gross` (two-phase separator), `sand {id_in}`, `periodKinds {id: kind}`, `u_pct`,
  `u95:false`, `tol`, `criteria`; computed row fields `vcf`, `src`, `aga3`, `aga3_in`, `net_in`, `erosion`, `sand_lbd_c`; period `u95.row`
  / `u95.basis` / `u95.verified`. Registry `status()` (L8 STATUS fields). Hand-offs return `{ok, rows}` (plus `points` for Gas
  Deliverability) and `sendToPrism` (writes events with stable ids `tl_<period>_…`, then `PRiSM_seedPeriodsFromEvents`).
- Deviation: MASS is the two-phase water balance (water from the liquid meter's BS&W vs a water meter, `setup.oil.gross`), not "oil + water
  vs a total liquid meter" — the row has no total-liquid-meter field in the frozen contract. Period segmentation (no `opts.periods`): a
  changed `period` id or an open / choke / close event opens a period; ids P1, P2 … when none is typed; a period with only zero rates and no
  opening event is a shut-in.
- Clock text, one wall-time rule: rows made from absolute times (import `t_ms`, historian buckets) get the wall time in the well's site zone
  (`WTS_wells.meta().tz`), else the importer's zone, else the browser zone, and t continues from the last row's clock — so typed clocks and
  filled rows never raise a false CLOCK finding (TP10). The engine keeps two clock kinds (date-time, time of day; a time of day after a
  dated row takes its date and rolls over midnight) and never mixes them in t or in CLOCK (TE10).
- Import: `WTS_import.map` result rows are taken by grid key; time from `t_ms` through that rule (TP6, fake engine);
  the file picker accepts `.csv` / `.txt` only (`.las` / `.xlsx` go through L2's own entry points when built). The page CSV export uses the
  host cell rule (`WTS_csvCell` when L7 exposes it, else the same rule inline).
- Partly done: period U95 and Import are tested against fake engines only (L2 builds the real ones); the page has no inputs for the
  per-input uncertainties (`setup.u_pct`; the budget engine's defaults apply); Fill from historian takes four tags (WHP, WHT, casing,
  separator pressure); MASS as above.
- Gates: smoke 351/351 (the L1 stubs gone from the `[warn]` list); `node --check` ok; the four testlog files `--html` 29/29;
  `wts-calc-golden.js --check` both goldens strictly equal; v5-shapes,
  v5-names, v5-patches, v5-w0-units, sidebar-nav, calc-registry, report-snapshots, help-content (6144 MB), calc-g1…g5, calc-proving,
  calc-new2, calc-f462 / f48 / f481-metering, wp14-fieldtools all pass. `gui-sweep --route testlog` desktop and `--mobile` on the final build: 0 findings (an earlier
  build had one warning, the empty "Append pasted rows" button; an empty paste now says so).
  `v5-names.test.js` (lead file) does not list the four new test files; an ad-hoc scan with its banned list over them and both source files
  finds nothing — the integrator should append them.

#### 10.3 L3 record — PRiSM test programme designer + material balance (2026-12-05, branch `v5/L3` from `v5/w0`)

- **Built.** `39-prism-design.js` (`PRiSM_design`: `plan` synchronous = the frozen PLAN, `planJob` for `PRiSM_autoInterp.drive`, `run`,
  pure helpers `rinv` / `tRinv` / `dpResolve` / `flaring` / `shortcuts`), `52-prism-matbal.js` (`PRiSM_matbal`: `oil`, `gas`, `aquifer`,
  `parse`, `kernels`), `39-prism-fieldtools.js` (optional gauge fields `tempRating` °F, `memory` readings, `battery` h, `sample` s — set
  only when given, so a 4.8 record keeps its shape — and `PRiSM_gaugeAdvice` with codes RANGE / TEMP / MEMORY / BATTERY / RESOLUTION;
  RESOLUTION reuses `PRiSM_gaugeSamplingLimit`). Registration exactly as REGISTRATION of the fixture (Tools `design` group Plan, `matbal`
  group Analysis, Tab-2 panel `prism_mb` order 60, report sections `design` order 80 / `matbal` order 82; state `PRiSM_state.design` /
  `.matbal` written only by "Keep for the report"). Method entries queued for the register (`prism.design.*`, `prism.matbal.*`; none
  verified, every `isDefault:false`). 5.5 hand-off ids (R55-C4): result container `#prism_dz_res`, footer row `#prism_dz_foot` (buttons
  `#prism_dz_keep`, `#prism_dz_clear`; a "Cost this programme" button goes there); root `#prism_dz_root`. Stehfest weights (N = 12) are
  computed in 52 when `PRiSM_STEHFEST_W` is not on window (no eval); Bessel functions come from `PRiSM_autoInterp.kernels.bessel`.
  A table led by the initial row (t = 0, p = p_i) keeps every aquifer We aligned to its row (We = 0 there). Tests `prism-design.test.js` PD1–PD10 and `prism-matbal.test.js` MB1–MB10 (20; the plan's ≈ 30 was an estimate) — every one
  fails on `v5/w0`.
- **Designer method (ASSUMED thresholds, `PRiSM_design.ASSUMED`).** Forward runs through `PRiSM_physicalModel` (isolated, physical) with
  the schedule as the rate history; each period's Δp from its start and its derivative on the superposition time, plateau
  70.6·|Δq|·B·μ/(k·h) (`PRiSM_convert`). wbsEnd = the derivative stays within 10 % of a run with C × 1e-4; radial = within 10 % of the
  plateau for 0.5 log cycle (time = end of that window); boundary = departs > 10 % after radial (with no distance key and a target, the
  shipped `linearBoundary` model with a sealing fault at the target); dpResolve = (m/ln10)·dX/dΔt ≥ 10 × (resolution per 1 h + drift / 24),
  the 10 × of the existing gauge check; horizon 10 × the last period; grid 20 points per cycle from 1e-4 h, crossings interpolated in
  ln t. Sweep uniform ±%, P10/P50/P90 type-7 percentiles. Gas wells: liquid-equivalent Δp with B = Bg (warning). Flaring: oil wells need
  `flare.gor_scf_stb` (warning NO_GOR otherwise); composition from the spec, else the Flare page autosave, else the Flare page defaults
  (warning FLARE_COMP_DEFAULT).
- **Measured.** L3-RINV-1 229.658 ft, L3-RINV-2 47.4 h, L3-DPRES-1 m 390.24 / dp/dt 3.5755 / resolvable, L3-FLARE-1 2,500 Mscf (CO2e =
  the flare engine exactly), L3-SWEEP-1 bit-identical; homogeneous n = 64 sweep ≈ 0.27 s in the test harness (budget 3 s), largest slice
  31 ms (the base step), median 3.5 ms (budget 50 ms); a horizontal-family sample ≈ 1 s (SLOW_MODEL notice, no `PRiSM_runAsync` kind
  exists for it). L3-MB-F 3,399.7096 / 0.0068, L3-MB-EFW lumped 7.657e-6 → N 288.453 MMSTB, L3-MB-PZ G 10 Bscf; a hand saturated row with
  a gas cap (F 1,960.2 Mrb, N 15.6415 MMSTB); W_D within 0.1 % of the Edwardson et al. (1962) polynomial (recalled) at t_D 0.1–100 and the
  bounded limit (reD² − 1)/2; MB fit 0.08 ms volumetric, 2.6 ms with three aquifer models on 13 rows (budget 20 ms).
- **Deviations.** (1) L3-MB-PZ prints `intercept_psia: 3529.4118` with `tol: 1e-6`, but p_i/z_i = 3000/0.85 = 3529.411765 (3.5e-5 apart):
  the engine is not rounded; MB3 asserts the exact p_i/z_i at 1e-6 and the printed value at its printed precision (5e-5). Lead: a fixture
  bump (v5-l3-2) could print 3529.411765. (2) The aquifer models need a time column: rows take an optional additive `t_days`; without it
  `aquifer()` answers `code:'NO_TIME'`. (3) "Reuse the forward tank terms of `WTS_wp_cases`": those terms are closures on a Well Performance
  model, so they cannot be called on a pasted table; the F / Et formulas are written once in 52 and MB8 pins the identity with
  `WTS_wp_forecast.tank(FIX.oilWell).at()` below the bubble point (same F and Et to 1e-10, N recovered). (4) Bg is rb/Mscf (the 16-pvt unit).
  (5) The Tab-2 panel shows in decline mode or once a result is kept (the Tools entry is always there), so the transient Diagnose tab does
  not grow a card for every user. (6) Stretch E7 ("Is this build-up long enough?") not built (5.0.x). (7) The new gauge fields are in the
  register's add form, not yet as columns of its table; the SLOW_MODEL notice shows with the result, not before the run.
- **Gates.** smoke 351/351 after a Round-8 rebuild (PRiSM_MODELS 46; PRiSM_design / PRiSM_matbal no longer stubs); `node --check` of the
  extracted main script ok; each of these passes with `--sources` and again with `--html` on the Round-8 rebuild: prism-design 10/10, prism-matbal 10/10, v5-shapes 5/5, v5-names 1/1,
  wp14-fieldtools 11/11, dfit-designer 6/6, dfit-hooks 14/14, dfit-review 13/13, dfit-ui 20/20, wp13-workflow 16/16, wp15-gas 9/9,
  wp15-workspace 7/7, wp16-prism-review 9/9, prism-skincheck 16/16, prism-closedcircle 6/6, prism-confidence47 5/5, prism-ranking47 7/7,
  accept-runner 5/5.
  Generated files (HTML, combined-round8.js) were restored before committing.

#### 10.4 L4 record (2026-12-05, branch `v5/L4` from `v5/w0` 04b3946)

Files: `35-rta-tc.js` (replaces the stub), `35-rta-dca.js`, `52-prism-gas.js`, `34-semilog-skin.js`, tests `prism-rtatc` (RT1–RT8),
`prism-gaspt` (GP1–GP4), `prism-34perf` (P1–P5), `prism-refs` (REF1–REF7). No other file edited; 55 and the Build-up benchmark untouched.

| Item | Result |
|---|---|
| Stems | four families, 9 radial stems reD 4 … 10,000 (+ 11 Arps stems for Fetkovich / Blasingame); NPI stems carry pDd / pDdi / pDdid in the qDd fields (`quantity:'pressure'`). Radial stems = an independent generator (own Bessel, Stehfest) within 1e-4; Blasingame late time = the exact van Everdingen-Hurst PSS within 1e-6. Fetkovich transient stems end at tDd 1 (Stehfest N 16 there ≤ 1e-4; at tDd 3 0.2 %, at 5 4 %). |
| L4-STEM-LAPLACE target (measured) | departure of the Fetkovich stems from e^−tDd on tDd 0.3 … 1: 4.5 % at reD 10, 2.7 % at 100, 2.1 % at 1,000, 1.7 % at 10,000 → target ≤ 5 % / 3 % / 2.5 % (reD ≤ 10 / ≤ 100 / ≥ 1,000). The cause is Fetkovich's (ln reD − ½) normalisation against the exact pseudo-steady ¾, not numerics (the proposed 2 % is not met for reD < 1,000). |
| Match | automatic over the drawn stems, then golden refinement of reD (2 … 1e5) and, for Fetkovich, b; matched on q/Δp (integral optional; NPI on RNPi with a power-law first panel). Round trips on independent closed-circle data (k 5 md, re 1,000 ft, S 0 / 2 / −2): Blasingame / AG k within 0.2 %, S within 0.02, N within 0.1 %; NPI k within 3 %; Fetkovich on constant pwf N −2.2 … −3.3 %, k +3 … +5 %, S +0.13 … +0.31; constant-pwf data on Blasingame N +0.2 %. Deviation: fracture (xf) stems are not built (radial only). |
| Gas | `PRiSM_gas_pseudoTime` uses μ·cg (the p/z balance has no rock / water term; Sg only converts G to Vp). p/z tank (G 5 Bcf): G within 0.0075 % (b_pss 1) / 0.003 % (b_pss 3), 8–11 iterations; gas FMB G within 0.004 %. Old gas `rtaData` fields unchanged (additive `tca`, `dpn`, `gasPT`); one warning text changed. p/Z and μ·cg are tabulated (2,000 steps) once per call: 5,000 gas rows 2.1 s → 0.10 s in the vm harness (≈ 0.02 s without pseudo-time). |
| Budgets | Chromium (container): stems cold 3–9 ms per family; match 285 ms; drag step median 1.7 ms, max 3.1 ms (≤ 16 ms). |
| 34 large records | O(n) Bourdet bit-identical (P1, incl. NaN / repeated / unsorted fallback); the semilog results of 8 fixtures × 3 options equal the w0 values bit for bit (P2); N_THIN = 2,000. 20k rows (audit file): Chromium commit 6,951 → 157 ms, semilog 2,815 → 30 ms; k 52.805362 → 52.805745 (+7e-6), window start 0.199 → 0.19 h (1,130 thinned points searched). vm harness: 129 s → 0.2 s. Target ≤ 1 s met. The commit cost was the semilog run itself (no other file involved). 20k-row build-ups (P6): Horner and two-rate superposition are both monotone and thinned (vm semilog 0.17 s, k 25.006 for 25, S 4.000). |
| prism-17 | `crossCheck.pass` null with `compared:false` when nothing is compared (no "disagree" warning); entered non-positive h / B / μ named. Decision: `ok` stays true for slope-only results (52 deliverability uses p* with k missing; μ < 0 resolves to "missing" in C1), so `ok:false` was not introduced. `res.indicative` added for L7 / L8 (prism-15). |
| prism-20 / prism-11 | REF1–REF6 pass at the audit tolerances (type curves 5e-4, regression 0.5 %, Horner 0.1 %, m(p) 1e-4, EUR 1e-4). **Finding F1** (01 / 53, not L4 files): pd′ from Stehfest N 12 is 6.7e-4 off the converged N 14–18 value at the storage hump (tD 3,000, Cd 100, S 0) and 5.1–5.6e-4 at the closed-circle transition (tD 1e6); those 6 points are held to 1e-3 and listed in the test; a fix (N 14/16) moves every pinned number — 5.0.x decision. |
| dfit_buildup-7 | engine-level noise-free case (k 20, S 3, no storage, 5-min samples): final match k 19.9999, S 2.99993; line k 20.0048, S 2.99996, p* 5,000. The +4 % is not in 53; it comes from the page import path (allocation-file rate history) — not reproduced here; no change. |
| R13 / R15 | dynamic drainage area (π·min(r_inv, re)²) per point and at the end; the R15 ct builder feeds C1 ct already; R13 events are not drawn on the type-curve plot (not needed by the match). |
| Gates | `buildup-validate.js --quick` (60 cases): every case identical to w0 (timings excluded); `wts-calc-golden.js --check` unchanged; smoke 351 / 351 and `node --check` on a Round-8 rebuild (not committed); 70 PRiSM / Build-up / DFIT / v5 test files pass `--sources`. P1, P2 and REF1–REF7 are identity / reference tests and pass on w0 too; the other new tests fail on w0. |

**10.5 L5 — 2026-12-05, branch `v5/L5` from `v5/w0` (04b3946).** Owner decisions at their §6 defaults (O2 no books, O3 no default change, O4
one label + `kind`, O12 hydrate provisional).

- *Register.* `WTS_methods` keeps the Wave-0 queue object; `register()` only queues, `list()` drains and collects. Keys are qualified and lower
  case (`wellperf.<kind>.<key>`, `welldyn.<key>`, `pvt.corr.<key>`, `dfit.cal.<mode>.<label>`) because turner / coleman and several BENCH keys
  repeat. The central rows use `from: 'register'` (the frozen `from` list has no 'central') with the note "central table …", and cite only
  what their module headers name (Nolte G-function / after-closure lines, API RP 11V6, the Chemical Injection decided defaults). Status mapping: Well Performance pinned / verified → verified (each pinned row now names its test), pinned without a test (the user
  emulsion table) → assumption, pending → provisional, format (lift / PVT table exports) → assumption; Well Dynamics true / 'identity' /
  'as …' → verified with the test that pins the identity (the underlying correlation keeps its own row), false → provisional; DFIT cal cells
  met → verified (calibration on the own benchmark, the label the DFIT page shows calibrated), else provisional. `isDefault` is derived
  (defaultCorr per fluid, DEFAULTS.system.corr.line / res.model, minimum curvature; Well Dynamics = not `never`). R-M1 "tables exported by the
  engines": the Well Performance BENCH moved into 49-calc-wp-vlp.js and the §4.14 table into 49-calc-wd-engine.js (deviation from "wd-* B6
  only": §3.5 needs the export there); both validate scripts evaluate the literal between `D17 METHOD TABLE START / END` in a vm, so tests that
  `require` them need no app. Shipped register: 0 warnings; the 5.4 append rule is checked (an appended pinned row reads like minCurvature).
  The Help-page / dashboard links to `WTS_methods.render` are integrator / L8 lines (not in L5 files).
- *Sprint.* No flip: none of the BENCH_STATUS rows has a published worked example in the repo, and recalled or excerpted numbers are not
  pinned. d17-sprint pins the 4.8.1 verified sets (Well Performance 11 rows, Well Dynamics 8) so a later flip must come with its test; the
  Karakas-Tariq 0° row is recorded as `KT.partial` (a 0.250, a1 −2.091, corroboration only); the ASME B16.5 class behind the CK-102 1,440 psig
  assumption was not checked (standard not in the repo; Round-7 file, not edited) — it stays an ASSUMPTION.
- *Integrity.* L5-BURST-1: 0.875·2·80,000·0.480 / 13.375 = 5,024.30 psi (5,020 to 10 psi) = engine; L5-MAASP-1: shoe (0.75 − 0.468)·5,000 =
  1,410, burst 5,020 / 1.1 = 4,563.64, wellhead 5,000 → shoe governs, MAASP 1,410 = engine. Burst at depth only with a back-up gradient and
  annulus bottom TVD (else at the surface, warned NO_BACKUP); collapse from entered ratings only (G_in default 0 = evacuated); shoe FG entered or
  the DFIT closure gradient (`WTS_state.dfit.closureGrad`, a lower bound, provisional); design factors 1.1 / 1.0 ASSUMED. Deviation: the rating
  fields are returned by `WTS_wp_integrity.rating(spec)` (and `barlow`), not added to `WTS_tubulars` — wellperf-identity FI6 compares the whole
  tubulars namespace with the frozen v4.2 copy, so an entry field or a new member fails it; 40-calc-tubulars.js is unchanged. The card
  (`data-no-persist`: the model key is its one store) writes only the edited field and refills its inputs from the record on every page render
  (unit switch, well switch, project open); gradients show in kPa/m in Metric with a card-local factor 22.62059 (no gradient category in
  22-units), the SCP log in the display gauge-pressure unit; the basis text stays in field units (column "Basis (field units)"). Operating
  envelope plot: not done (the card lists every limit and the SCP table).
- *A52-1.* `integrity` appended after `dyn`; `validate()` hands it to `validateRec` when built (else a plain clone), drops it over 24 kB with
  INTEGRITY_TOO_BIG; a record without it reads byte-identically (WI5); unknown sub-keys (v52) pass through a project round trip.
- *Well Performance (§11.2).* wellperf-11/-17: invalid strings / flowline rows go to an additive record key `invalid` ([{table, at, why, row}],
  absent on a valid record), `M.meta.invalid` after read, ROW_INVALID in WTS_wp_check and a solve refusal (`_ctx`), marked rows and ⚠ lines
  under the table (also the write's ROWS_DROPPED / survey warnings); -13 unedited cells keep their canonical value (data-v0 / d0 / c0); -12
  rating write per field, 6 significant figures, captions relabelled; -01/-02/-14 PR_RANGE (0 < p̄r ≤ 30,000 psia) in check and the inflow,
  TRES_RANGE 32–500 °F (ASSUMED bounds), generic CANNOT_LIFT reason; -07 VOGEL_FE passed through; -08 gas no-test info verdict; -16
  injectivity 3 significant figures; -04 CSV 10 significant figures + units on the breakdown / system-curve headers, PVT CSV kPa(a); -18 a
  Metric note only (the lift-curve format stays field units; no export unit selector); wellperf-10 re-checked (4.8.1 fix, tests pass);
  units-48-06 wpl_bobF caption.
- *Well Dynamics (§11.2).* welldyn48-01 **not fixed**: the water-killed oil start with back-flow stops (DP_LIMIT at 149 s on oilVert; with a
  relaxed pressure limit or a lagged back-flow it fails on NEWTON at ≈ 40 s — the drained tubing top falls towards a vacuum the engine cannot
  carry); the page now warns at such a start and the failure note names the heavy column instead of the preceding event; back-flow off runs
  (the killed-well start case lives in welldyn-v5 WV1 — `_welldyn-shapes.js` is frozen, so it is not added to G1–G7). -02 re-checked (4.8.1).
  -03 lift presets refused through `_evCheck` (welldyn-page PG11 now asserts the refusal instead of the old scheduling — the audited
  behaviour); -04 bean select sync; -05 load clears the note; -06 pwf / pr / pint pressureA in CHANNELS and the recorder META (welldyn-view
  mock updated), event refusal in display units, lift gas in the tubing stays Mscf (no Mscf gas-volume category); -07 k·h vs IPR J ⚠ (> 10 %;
  hand J 1.537 vs 2 on the oil example → −23 %) and "k implied (IPR-sized)"; -08 rate drift floor 1 unit, THP drift shown; -09 / -10 preset
  notes; -11 axis title by units only (no second y axis in the shared chart); -12 40 px / 20 px / 24 px phone targets; -13 start check only
  (no reopen preset while -01 stands); -14 IARF window (derivative ±10 %, ≥ 5 log-spaced points), k / S / p* provisional (p* only without a
  prior history); -15 "end of run". Run buttons through `PRiSM_runAsync`: not done — L6's adapter shapes are not on this branch (integration).
- *Hydrate.* no-water status and message (`no_water`), negative water / gas rates and sub-0 psig nodes in `errors` (✗ lines; the numbers keep
  the old clamps), the pressure-range note above 4,000 psia (ASSUMED screening limit; `WTS_hydrate_temp` unchanged — Chemical Injection's
  kernel), the largest single recommendation next to the sum. report-snapshots unchanged.
- *Gates.* smoke 351/351 (rounds 5, 8, 9 rebuilt locally, not committed; stubs left: the other lanes'); `node --check` of the extract ok;
  wellperf-validate --gate --check --time: D17 PASS, 62/62, every E budget ok; welldyn-validate --gate --check --time: D17 PASS, G1–G7 pass
  (X1 rows not diffed against v5/w0; the steady-check floor changes nothing above 1 rate unit), 24/24 (1 skipped), timing rows ok; units-f47
  (UA10 metric sweep, no new token), units-sweep, fmt-f47, v5-w0-units, sidebar-nav, calc-registry, v3-ux, a11y, cheminj-*, safety-f481,
  int-f481, calc-v31-sweep pass; every wellperf-* / welldyn-* file, report-snapshots, safety-f48 / -f462, prism-skincheck, v5-shapes /
  -names, wellperf-names / -identity (FI1–FI9) pass; the six new files fail on `v5/w0` (33 / 33) and pass here. help-content fails only on
  reviewedSrc of the prism, wellperf, welldyn and hydrate guides (integrator restamp after reading the diff).

#### 10.7 L7 record — Reports 2.0 (2026-12-05, branch `v5/L7` from `v5/w0`)

Owner decisions at their defaults (O7 initials + role, no names; O8 no sharing). Files: `49-calc-audit.js`, `49-calc-docx.js` (stubs replaced),
`v5-report-host-patch.js` (R1–R9), `36-report.js`, `30-quick-report.js`; tests `audit` (AJ1–AJ6), `docx` (DX1–DX3), `report-v5` (RV1–RV12);
`v5-names` FILES += the three test files.

**Built.** R1 eight `RT_TYPES` (fixture labels and order); R2 `final` + periods, uncert, objectives, samples, quality (after Rates) and signoff
(before Safety checks), `daily` + periods (after Rates); R3 the sections render through `_itemHTML` and emit nothing on a Wave-0 stub / empty source;
R4 snapshot `ctx` (only for a Metric or 1,5 capture — an Imperial / point snapshot is stored byte-identical to 4.8), capture on leave (the pending
900 ms snapshot is taken in `nav()` before the page changes); R5 job / page PDF wrapping (document header only with settings, contents only with
`toc`, fingerprint line on every PDF incl. the iOS `__reportOverride` path, a `report` journal entry); R6 picker buttons (.docx, .xlsx tables,
Document…, Sign-off…, Check report…, Journal) and the opened-but-not-captured list; R7 quoted host `exportCSV` (metering-r04), more label units,
the Number / Unit rule (`__v5ResClean`: evidence tags dropped, parenthesised companions / percentages and text after " | " are not unit, a
second number after a space = composite → Number / Unit empty); R8 `@page` size from `wtspref_report_doc` (A4 default); R9 the block:
`WTS_report` {canon, sha256, fingerprint (Promise, crypto.subtle), fingerprintSync, canonicalModel, pageModel, jobModel, sections, runFields, doc,
job, sign, check, checkFile, readZipText, exportDocx, exportXLSX, tables, viewedNotCaptured, openDialog, closeDialog}, `window.exportPageDOCX`.
36: CSV `dt_hr` (analysis Δt) first, `q_stb_d | q_mscf_d`, test time `t_hr` appended (positions 1–8 unchanged; prism-10), PRiSM PDF fingerprint
(`PRiSM_reportFingerprintModel`, field units) + journal. 30: sign-off block (nothing without sign-offs), legacy fallback goes to the iOS override.
Run-snapshot fields (WELL-DESIGN-PLAN §4): `model.run` {app.ver, at, scope, unitSystem, decimalComma, methods (WTS_methods.list({usedBy}) when
built), warnings}; outside the fingerprint; `runFields(model)` adds the fingerprint.

**Numbers vs fixtures.** L1-NET-1 1,117.2 STB/d in the period table; Metric 1,117.2 × 0.158987294928 = 177.62 m³/d; budget share 0.892 →
89.2 %; objectives with the longest shut-in 24 h: radial P10 / P50 / P90 8 / 12 / 20 h → met (P90), r_inv 18 / 30 / 48 h → partly (P10);
L7-J-CHAIN brokenAt 3 (a re-hashed edit breaks the next link, 4); SHA-256 FIPS 180-4 vectors "" and "abc", multi-block UTF-8 vs node crypto;
L7-FP-UNITS / -COMMA equal (AGA-3 defaults; the as-shown Metric model differs), L7-FP-EDIT differs; fingerprint() = fingerprintSync() = node SHA-256
of `canon(model)`. Harness timings (vm, small job): final model 2 ms, .docx 2 ms, fingerprint 1 ms — not measured in Chromium in this lane.

**Deviations / decisions (closest honest thing).**
- *Check report* compares a fingerprint printed on an exported file (pasted, or read from a .docx footer — stored, or deflated through
  `DecompressionStream`) with the fingerprints the app gives now (the active page re-collected canonically + every template); "unchanged / changed
  since export", plus the journal's export entry when known. It cannot read edits made inside a PDF (compressed text) and says so.
- *Canonical scope.* A page is re-collected canonically only when a context switch re-runs its shown results synchronously (plug-in
  calculators, host pages in `__UNIT_RECALC`, the Round-5 pages); the job model is built inside ONE canonical switch (live sections, rates,
  the active page's re-collection), restored in `finally`.
- *Synchronous SHA-256* for the export paths (a popup must open in the click; the iOS bridge calls `buildReportHTML(title, body)` itself, so the line
  is part of the body). It equals crypto.subtle (tested); `fingerprint()` keeps the contract (Promise, crypto.subtle; hash16 labelled without it).
  5.1 `WTS_runSnap` can reuse `WTS_report.sha256` (one hash definition, X-D5).
- The fingerprint covers the report content only: no dates or capture times (the summary's Captured column is `volatileCols`), no sign-off
  section (a sign-off records the fingerprint), no pictures, no run fields. A Quick Report section from a foreign-context snapshot carries its
  `ctx` key; the active page is re-collected canonically. Pages that recompute asynchronously (wellperf, welldyn, buildup, historian, modbus,
  wellos, wts) are not switched: as shown + ctx.
- No .docx button in the page header (it would change every page header and the help shots / layout check): page .docx / .xlsx are in the Report
  dialog (Document tab), template .docx / .xlsx in the picker.
- Journal: no automatic `save` / `open` entries (L6 OPEN_WRITES is exact, and a save entry would change the cloud vhash on every save) — the API
  is there for 29 (L6) / 5.5; `report` on every export, `signoff` on sign-off. **R55-C1 request (L6, 29-multiwell):** `wts_audit_journal` is not in
  `JOB_KEYS`, so it is parked per well today; add it (and `wts_report_job` if the document number should be job-wide).
- Operations log (PRiSM sequence of events — test data sheet events reach it through `PRiSM_addEvent`) and the gauge register are sub-sections of
  `periods`; emissions totals stay the Flare GHG page in `final`. No fingerprint on PNG export (separate canvas renderer).
- metering-r04: quoting only; the extra AGA-3 CSV rows (base conditions, tap, composition, Re_D, notes) are AGA-3 page code (L8 calc patch).
  crosscut-48-09: pending edits are captured on leave; untouched pages are listed (picker, empty alert), not captured automatically.
- Tests outside the lane list, updated because the plan changes what they pin: `wp9-report` (two CSV headers, prism-10), `buildup-page` PG9 and
  `platform-reports` picker test (daily gains periods; both pass with and without the patch). AJ6 is a static wording guard.
- Anchors (for L8): R4 inserts one line at the top of `nav()` and one in `_snapshotPage`, R5 replaces the `exportReport` call of
  `WTS_exportJobReport` / `exportPagePDF`, R6 the picker list / click handler, R9 sits before "Export results as CSV / JSON (P9)".
- For 5.1: R0-C1 `WTS_report.jobModel(opts)` → {format 'wts-report-model', v 1, kind 'job', template {id, name}, title, subtitle, client, date,
  ctx, empty, sections [{type, part, title, items, page?, kind?, ctx?}], run}; R0-C2 `WTS_report.openDialog('check')` / picker `data-rt="v5check"`;
  R0-C3 `WTS_report.exportXLSX(scope)` and `WTS_docx.build(model, {date})` (the export passes no date → now); R0-C4 `WTS_report.canon(model)` = the
  exact text hashed (`PRiSM_autoInterp.canon(projection, 'inputs')`).

**Gates.** `node --check` of the main script built from sources with and without the patch; smoke 351 / 351 on both (`--main`; WTS_docx /
WTS_audit no longer stubs); `v5-patches`, `v5-names`, `v5-shapes` pass; RS1 / RS2 pins unchanged with the patch (RV1); snapshot ≤ 60 kB per page
(RV1); every non-help test file (237 files, incl. help-page) passes with the patch applied in memory (scratch wrapper around `loadApp`, one process
at a time) on the final code, except `wts-equipment` WTSEQ "--sources = --html" — expected on a lane branch: rounds 6, 8 and 9 and the www sync were
NOT rebuilt / committed here, so `--html`, `rebuild-check.js` and that self-check pass only after the integrator rebuilds. Without the patch the
files touching 36 / 30 / the template pins were re-run (wp9-report, dfit-hooks, dfit-ui, wts-ck101-host, wts-host-lp, wp7-ui, wp10-tools,
prism-skincheck, platform-reports, buildup-page): pass. audit / docx / report-v5 fail on `v5/w0` (except the static AJ6) and pass here. RV13: the
ten RS1 pages give the same fingerprint in Imperial, Metric, 1,5 and Metric + 1,5 and are restored as shown; a host page outside `__UNIT_RECALC`
(chokecnv) is taken as shown with its context; the final-template job fingerprint is invariant over the four contexts, also with the active page
captured in Metric.

#### 10.8 L8 record (branch `v5/L8` from `v5/w0`, 2026-12-05)

Owner decisions at their §6 defaults. Safety / wrong-number items first; everything new and numerical is provisional (D17) and no default method
changed. **Deviations and decisions:**
- *ESD (B2, safety-esd-ideal-default-nonconservative-hp).* Hi-Pilot: no `gasModel` key = `'governing'` = the shorter of the ideal and real-gas
  fill times (identical to the old answer wherever ideal was the shorter one, e.g. every pinned low-pressure case; 4,500 / 5,000 psig → 4.745 s
  against 8.405 s; 9,000 / 10,000 → 3.54 s against 16.81 s — the audit's own numbers). Lo-Pilot: a real-gas default broke five pinned tests
  (v3.0–4.8 hand formulas, `warnings.length === 0`), so the ideal default stays and `realGasTimeToTrip_s` / `realGasPressureDrop_psi` /
  `realGasNote` say when real gas drains more slowly (662 psig: 1.12 s against 0.78 s). The page passes `'real'` as before.
- *DFIT (B4).* -14: bounds keep null for a missing edge (the frozen shape allows null), the reversed-trend bound is dropped with `TREND_REVERSED`;
  -12: `alpha.unchecked` caps at low when the α = 1 row gives no closure and the α = ½ pre-closure span is < 1.2 G-decades; -21: extra α rows
  must be straight over ≥ 1.5 decades to be suggested; -17: `atDatum` from the prepare flags; -8: rail point k + bounds. `dfit-validate.js --quick`
  unchanged (12 / 12, replay / spread / multi-start ok; the small-count target note is pre-existing). Full benchmark without `--write`
  (900 cases, 2 workers): single high 97.0 % of 101 (unchanged), single medium 88.8 % of 143 (v5/w0: 88.2 % of 144 — one wrong medium moved to
  low), single low 26.6 % of 244, range unchanged (medium 92.3 % of 26, low 73.8 % of 84): the new caps only tighten. The cross-check compares a
  one-sided DFIT k one-sided (`k.oneSided`); `PRiSM_dfit_kConstraint` gives no point k from one bound. **Not fixed: -13** (leak verdict on the
  conventional-radial / tight-linear demos: q_k 1.83 / 0.25 bbl/d over a floor of 0.28 / 0.0092 with no leak — a form / window bias of the leak
  regression, not the floor rule; the verdict ignores q_k,max; needs its own investigation, 5.0.x). Not done: -23 (Build-up Trend DFIT row), -20
  (restore rounding, host autosave).
- *Build-up -22:* a confirmed skin alert is not a review finding (`RULE_ORDER` V1–V27 is pinned), so the page requires a new acknowledgement box
  (`bu_so_ack`); `tests/buildup-page.test.js` ticks it in its four sign-offs (adapted, not loosened). -18: absolute values carry `pressureA`.
- *Host patches.* `v5-calc-host-patch.js` C1–C5; `v5-shell-host-patch.js` S1–S3, S5 (anchors: `<head>`, the phone-table CSS comment, the Quick
  Report host div, the blob-saver comment, `window.calcHeater`, Separator Handling / Rating lines, the AGA-3 RG loop, `// ── Pipe Sizing ──`;
  disjoint from L7, help and wts; v5-patches green in sources mode). Heater mixture target 21.0 °C against the gas-only 32.4 °C (audit case, hand
  energy balance in M14), provisional row, the verdict stays gas-only. MCF "level" → "volume" (metering-r07) dropped: `calc-g1` pins the old
  wording — integrator's call. Turbine keeps its 14.7 default (pinned results). C5 remembers the site values it adopted during the visit, so a
  change made while away is followed on the next visit; after a reload a field still holding an older site value counts as typed (no new key).
- *Workbench.* Palette / Settings / dashboard / stale chips / B9 offer / backup nudge as specified; PRiSM events are on `window`; stale clears on a
  newer snapshot or a new fit. Measured (vm harness): palette open 7.3 ms, search median 0.09 ms (max 0.26 ms over 20 queries), dashboard
  render 0.3 ms (budgets 50 / 10 / 100 ms; SH6 / SH8 assert the budgets). Settings "delete all data" (two-step) was not built (New project covers
  clearing; recorded). The cloud switch writes through `WTS_lsSet` / `WTS_lsRemove` (acct-lswrite-scan pins the host's raw writes).
  `wtspref_analytics_consent` never appears literally in the host (CB7 greps it): the key comes from `WTS_consent.key` inside a `WEB` block that
  `sync-from-main.js` strips; the cloud row is in ACCT blocks.
- *Installable.* sw: `api/…` bypass keeps the `why: 'not-app-asset'` string (pinned by sw-offline) with `api: true`; redirected / JSON (not
  manifest+json) responses are never cached; `WTS_SW_STATUS` message. `_headers` serves the manifest as `application/manifest+json`. The live
  bundle takes manifest and icons through publish-site (no server change).
- **Not done (recorded):** C41 real-gas k on Dual Choke (any new input changes the pinned `choke` report snapshot; k = 1.28 is unchanged and
  stated), metering-i01 / -i02 / -i03 / -i04, units-48-04, metering-r08, process-48-03 / -06 / -07 / -I1 / -I3, welltest-48-09, units-48-06,
  crosscut-48-08 (chart ticks), health-16 (dead helpers in files of other lanes), Pipe Service Life red defaults and Liquid Line unused inputs (help
  shots), ESD presets review, accounts-8 … -11 (server / file 69 / help — outside L8's files), phone pass with `gui-sweep --mobile` over every route.
  README still names `wiki/` (lead's file). Pipe Service Life's default layout now also shows HIGH VELOCITY on Separator → Flare Tip (321 ft/s)
  and advisories on two more segments (the new screen working on the existing defaults). `v5-patches.test.js` in `--html` mode fails once the
  patches are applied to the HTML (the anchors are consumed) — an integrator item for that Wave-0 test. No `ux-layout-check --ios` run (WebKit).
- **Gates.** smoke 351 / 351 on a temp build of rounds 5 / 8 / 9 / 10 + both patches; `node --check` of the extract; `ux-layout-check.js --web`
  136 checks ok (Well Test & Flowlines unchanged here — `testlog` is L1); `publish-site.js --check` ok; `wts-calc-golden.js --check` unchanged;
  acct-ios, analytics-consent, sw-offline, sidebar-nav, report-snapshots, calc-g1…g5 green with the patches applied; the lane's three test files
  fail on `v5/w0` (23 + 9 + 5 of 37). GUI sweep (`--quick`, 2 workers) on _header, home, heater, sephand, aga3, chokeperf, orifice, pipelife,
  liquidline, complfluids, buildup: 0 findings (200 clicks); `--mobile` on _header, home, buildup: 0 findings. **Help (integrator, Wave 3):**
  `help-content.test.js` flags reviewedSrc restamps for orifice, chokeperf, prism and buildup, `#op_patm` now `pressureBase` in the orifice guide,
  `#ck_patm` (chokeperf) and `#bu_so_ack` (buildup) to add to `inputs[]` or `notDocumented` — no byte growth needed beyond those entries.

### 10.9 Integration and release record
**2026-12-05, branch `v5/int` from 7e658e3.** Merged v5/w0, then L6, L2, L1, L3, L4, L5, L7, L8 (`--no-ff`, none skipped); conflicts only
in PROJECT-NOTES and this plan's records. Every line added by each lane (diff against v5/w0) is in the result. §5.3 host patches applied in
order (help / wts already present; v5-report R1–R9, v5-shell S1–S5, v5-calc C1–C5); re-applying them with the round rebuilds to the
pre-patch HTML reproduces the committed HTML byte for byte. Rounds rebuilt: phase 3+4, 2, 3, 4, 5, 6, 8, 9, 10 (not 7). Owner decisions at
their §6 defaults; O5 = the `testlog` route with its guide, funded inside the caps (§7: help-file comment lines removed, −3.8 kB raw /
−1.8 kB gzip; per-file caps moved with the sums unchanged; text 391,833 / 135,885 B; no new shot; 30 stale shot files re-taken, images
8,165,222 B). Integration fixes (tests/int-v5.test.js): Test Data Sheet liquid-meter U95 shape, Import… key aliases, Build-up bare-unit
note and `.las`, `wts_audit_journal` job-wide, Settings → Methods register, iOS offline-status WEB block, testlog unit labels, ESD Hi-Pilot
Z-range fallback. Deferred: Well Dynamics Run through `PRiSM_runAsync` (main-thread adapter, no gain), units-48-08 exact constants and the
22-units spelling table (pinned metric strings), the L3-MB-PZ fixture print (frozen), welldyn48-01 (start warning only), the file-37
refine wall-clock cap (§10.6). Gates: see PROJECT-NOTES 5.0 (smoke 351/351, `__V5_STUBS` empty, full acceptance, both validators, DFIT
quick, golden, sim perf, wts3d 147/149, perf-budget, help / guide / publish checks, ux-layout --web, server 286/286, live bundle check,
GUI sweep). No DB migration. Not pushed, not deployed.

**Second review (2026-12-05).** Fixed: Test Data Sheet CHOKE_RATE atmosphere, hw on the 60 °F basis, own-CSV re-import (and an all-blank date
column in WTS_import), proving U95 format, semilog-start citations, self-tests in 49-calc-testlog-engine / -testlog / -worker, help module
headers (per-file caps moved, sums unchanged), CLAUDE.md limitations, perf baseline re-recorded (startup 110.5 → 131.1 ms median, intended)
with the CI step renamed (tests/v5-review.test.js RV1–RV6). Open: dfit_buildup-13 — the leak fit reads the linear → radial passage of the
leak-free demos as a leak (root cause found, fix 5.0.x); the verdict is shown as a provisional possible leak, never ✗. Owner sign-off pending:
funding the testlog guide by help-code comments (O1 reading). §5.5 whole-app GUI sweep run (desktop and --mobile, 68 routes, Metric /
decimal comma / phone): 0 errors; warnings benign or pre-5.0 (PROJECT-NOTES 5.0). Gates: PROJECT-NOTES 5.0.

---

## 11. Re-audit intake (4.8 re-audit, 2026-12-04, of f1b386d)

Source: the verified re-audit of 4.8 (157 findings, 147 confirmed, 21 major; report kept outside the repo). Release **4.8.1 "Review fixes"** ships before 5.0 and fixes: welltest-48-06 (Dispersion calm wind), metering-r01 / metering-r02 / health-11 (Dual Choke, Choke Flow Rates), welldyn48-02, dfit_buildup-11, livedata-18 / -19, wellperf-10 and crosscut-48-01 — Wave 0 starts from the 4.8.1 head and drops those ids from the lane lists below (the lane re-checks the fix rather than redoing it). Everything else below is in 5.0 scope by owning lane; "Round-7" items stay with the separate simulator workstream (not a 5.0 lane) and the golden decision for welltest-48-01 / -05 is taken there.

### 11.1 Results for the §11 re-check rows

| Re-check | Result |
|---|---|
| 4.8 safety: shared hydrate engine and method keys | The engine is in `49-calc-cheminj.js` (unowned in 5.0): `WTS_cheminj.nodeDose`, `nodeWater`, `requiredWt(key, dT, 'auto'\|'ham'\|'nb')`, `depression`, `methanolLoss`, `waterContent`. Its kernels are in `25-hydrate.js` (`WTS_hydrate_temp`, `WTS_hammerschmidt_depression` / `_invert`). Page methods: default, `'v462'`, `'legacy'`. L5 register entries (O12) must name both files and must not edit cheminj. `WTS_hydrate_temp` clamps SG to 0.55–1.0 silently, and there is no pressure-range note (process-48-02, safety-improve-hydrate-pressure-range). |
| 4.8 safety: shared separator engine API | `WTS_separator.capacity(i)` (40-calc-separator, Round 9, no page). Inputs are in field units: orient, ID_in, Len_ft, NLL / HHLL, P_psig, T_F, gasSG, Qg, Qo, Qw, API, foam / emul / mist, zManual, service, oilFrac, base, droplet_um, mu_cp. Returns ok, V_allow, V_gas, retOil / retWat, governing, plus lengthCorr and settling (verified:false) and warnings. Gauge to absolute uses +14.7. There is no L/D check (process-48-I2). Sep QC has no gas-capacity code, so an L2 card must call this engine. |
| 4.8 metering: `WTS_aga3_compute` inputs / factor table | Pin the real names: inputs `Patm`, `mu`, `k`, `pc` ('standing' \| 'sutton'), `Z`, `sgBasis`, `tap`, `TbF`, `Pb`; outputs add `Fn`, `FcFsl`, `sqrtHwPf1`, `warnings[]`, `Patm`, `k`, `pc`. The L1 gas-row field list (plan line 180) lacks them. L2 central differences hit the Re_D floor of 4,000 and the Cd clamp (metering-r03). The plan's single atmospheric pressure does not exist: there are four per-page inputs (metering-i05). |
| 4.8 metering: MCF strapping / CTL, turbine CTL | CTL (Table 6A) and the Volume labels are done; there is no strapping or level input, so L1 `tank_dip_in` has no source (metering-i03). Turbine metering-06 was done in 4.6.2: remove it from L8's B1 list (plan lines 566, 716). |
| 4.8 livedata | "Log form data" 5 s interval still open; demo-live timer runs for up to 1 h after leaving (livedata-20). Cumulative volumes are per device and keyed by tag (livedata-28). FLAT alarm works. Unit table: 4.8 spellings OK, but common forms are missing (livedata-27) and the 6-digit export factors break the round trip (livedata-25). "Fill from historian" must wait for livedata-18 and livedata-24. The decimal-comma toggle must not stop the monitor (livedata-19). Drop the four items 4.8 fixed from B7. |
| 4.8 wddfit | The Well Dynamics recovery path (`refuse()`, `run()` last cause, ST.fail, the Continue rule) must be carried by the L6 adapter. Failure path defects: welldyn48-01 / -02 / -05. Add a killed-well start fixture to G1–G7. The DFIT ↔ Build-up cross-check reads the wrong depth path (dfit_buildup-11) and treats one-sided k as closed (dfit_buildup-14). Fix both before freezing the shape. |
| 4.8 polish | Lazy loading was skipped, so W0-S1 sees the whole 13.4 MB script; the sentinel comments must survive any minify (health-12). combined.js was removed; the other bundles are tracked. 15 dead helpers remain (health-16). The phone header Tools panel needs Escape, aria-controls and 32 px targets (crosscut-48-06). CLAUDE.md line anchors are stale (health-14). |
| 4.8 sim: host regions the v5 patches anchor on | The calcWTS region changed (rig-aware block and wtsDesign, about html:192146-192290; wts_lineLaw / wts_ckLaw in WTS_IDS about :191311); the separator and heater host anchors moved (renderSepRate about 10123, Separator Handling about 10224, renderHeater about 10779). v5-calc-host-patch must re-anchor. The new snapshot shapes `WTS_state.sim.designVsLive` and `meterFactor` will change when the simulator majors are fixed, so do not freeze them yet. |
| Help text / image usage | Unchanged by this audit: images 8,173,514 B, text 392,186 / 136,444 B. Search keywords for Sm³ / gas basis / Tools are a few bytes (crosscut-48-07). |
| 34 large-record load time | Unchanged by 4.8. Test browser: 20k uniform rows take 7.0 s to commit and 2.5 s for the semilog (the vm harness is about 15× slower; do not use it for timing). The L4 bounded-window plan stands. |
| Test counts | Smoke 347; acceptance 2565 in 229 files; wts3d 147/149 on LF; server 286/286. Re-record perf-baseline.json before the lanes (health-13). Regenerate tests/_accept-timings.json (214 of 229 files). wts-sim-perf is marginal (1.053–1.056 against 1.05): decide the gate statistic (simulator-improve-perf-gate). |
| Other audit findings | Itemised below. |

### 11.2 Items 5.0 must fix or re-check, by owning lane

"Lead" means the integrator's files (host via patches, 22-units, smoke-test, help, CLAUDE.md). "Round-7" means the separate simulator workstream (31 / 32 / 38 and host calcWTS, which no 5.0 lane owns). "Unowned → L8" follows the §11 default for files with no 5.0 owner; the lead should confirm.

| Lane | Item | Ids |
|---|---|---|
| **HOTFIX** (4.8.x, before 5.0) | Dispersion: calm-wind ✓ for H2S / SO2 with about 1 km plume rise. Add a calm-wind ⚠ and downgrade the ✓ (49-calc-dispersion, unowned). | welltest-48-06 |
| HOTFIX candidate (owner call) | Choke Flow Rates +21 % and Dual Choke −12 % / +7.4 %. Not safety numbers, but field rates that are wrong live; both are S-size host fixes. | metering-r02, metering-r01, health-11 |
| Lead (Wave 0) | Add a `wts:project-new` listener for Std and gas basis; register seprate / sephand / heater in BASE_RECALC; give gasPI gasStd; add completeness tests. | units-48-01, -02, -03, -10, crosscut-48-01, -02 |
| Lead (Wave 0) | Decide the scope of `wts_metric_gas_basis` (JOB_KEYS or device preference) before the §3.8 settings contract. | crosscut-48-04 |
| Lead (Wave 0) | One shared local atmospheric pressure setting before L1 / L2 freeze; one unit table; exact factors. | metering-i05, units-48-07, -08, -11, livedata-25 |
| Lead (Wave 0) | CI: rebuild-and-diff, LF-aware wts3d, perf-budget, ios-sync gated on CI, dedupe SHA; smoke-test extracts by itself; regenerate the shard timing table; fix ios-sync 'Dev' and Node 22; update CLAUDE.md anchors. | health-10, -13, -15, -14 |
| Lead | Metric sweep gate on result values (respairs / sweep ports); help keywords; per-category input decimals. | units-48-09, crosscut-48-07, safety-metric-input-decimals-partial |
| L2 | Historian: time-weighted envelope on rollups; heartbeat / held time in integrate(); demo timer on dispose; decimal-comma restore; app-units chips; explicit units in the wide CSV header. | livedata-18, -24, -20, -21, -23, dfit_buildup-16 |
| L2 | Modbus / Mini WellOS: monitor survives the 1,5 toggle; psid category; alarm CSV unit and tag columns; more unit spellings; totals resolution and save on pagehide. | livedata-19, -22, -26, -27, -28 |
| L2 | Build-up importer: bare header unit warning (shared reader with the historian rule). | dfit_buildup-16 |
| L4 | Independent reference tests (prism-refs, 0.05 % tolerance); straight-line warning plumbing in 34; `cross.pass` null / ok:false. | prism-20, prism-17 |
| L5 (49-calc-wp-model / wp-tables / wp-export — owned by L5, confirmed at Wave 0) | Well Performance: convert list inputs on a unit switch; keep and show invalid rows; ratings labels and single-field write; table cell round trip; CSV rounding and units; p̄r / T_res ranges; Vogel FE warning; correlation prompt; injectivity sig-figs; lift-table units. | wellperf-10, -11, -17, -12, -13, -04, -01, -02, -14, -07, -08, -16, -18 |
| L5 | Well Dynamics: killed-well open; ✗ line for failed runs; preset `_evCheck`; bean select sync; load note; pressureA / liftgas categories; k·h vs IPR warning; drift floor; no-valve and foamer notes; chart legend; phone targets; reopen preset; IARF summary; "end of run". | welldyn48-01, -02, -03, -04, -05, -06, -07, -08, -09, -10, -11, -12, -13, -14, -15 |
| L5 | Hydrate (25-hydrate): no-water message; negative / sub-atmospheric refusals; pressure-range note (register provisional); single-point summary. | safety-hydrate-nowater-contradiction, safety-hydrate-negative-inputs-silent, safety-improve-hydrate-pressure-range, safety-improve-hydrate-single-point-summary |
| L5 | Units: refresh the wpl_bobF label on a switch. | units-48-06 (part) |
| L6 | PRiSM auto-match: multi-start the homogeneous fit; bound-collapse rules when the parent did not converge (13 / 05). Settle `_parentOk` before freezing 13's contract. | prism-14 |
| L6 | Persistence: the committed PRiSM dataset and its meta (demo, tpMin, hfWindows, psigConverted) through WTS_store; a "not restored" banner; reload identity tests. | prism-08, dfit_buildup-15 |
| L6 | WTS_store round-trip test must expect the migration markers and PRiSM default keys written on Open. perf-baseline re-record. | (crosscut summary), health-13 |
| L7 | Quick Report: store the unit system and decimal mark per snapshot, re-capture or mark foreign sections, capture on leave; the report model keeps canonical numbers (V5-D7 fingerprint). | crosscut-48-03, crosscut-48-09 |
| L7 | CSV Number / Unit split (host exporter): quote cells, strip companions and evidence tags, leave composites blank, take the unit from the label; PRiSM CSV q / dt columns. | metering-r04, metering-r05, units-48-05, crosscut-48-05, welltest-48-08, dfit_buildup-19, prism-10 |
| L8 (host via v5-calc-host-patch) | Metering host: Choke Flow Rates via WTS_chokeperf_compute; Dual Choke rate basis, DAK Z and metric-first; AGA-3 Re_D / Cd-clamp / μ warnings; "level" wording; API "at 60 °F" label, turbine notes; one choke engine; AGA-3 edition; MCF strapping and CPL. | metering-r02, -r01, health-11, metering-r03, -r07, -r08, -i01, -i02, -i03, -i04, units-48-04 |
| L8 (49-calc-chokeperf, 45-calc-orifice — owned by L8, confirmed at Wave 0) | Atmospheric input on Choke Performance; Orifice blank rule. | metering-r06, units-48-07 |
| L8 (host B3) | Separator pages and Heater: J-T mixture target, J-T rows at zero gas and SG range, mixed velocity units, retention rounding, downstream pressure validation, K table units, ∞ s / Z wording; Pipe Sizing velocity units and hidden μ / T / Z; flare companions. | process-48-01, -02, -03, -04, -05, -06, -07, welltest-48-09, units-48-06 (part) |
| L8 (40-calc-separator — owned by L8, confirmed at Wave 0) | L/D warning; three-phase interface level; sizing mode. | process-48-I2, -I1, -I3 |
| L8 (B2: 23 / 24 / 26 / 27; 49-calc-fluids — owned by L8 in 5.0, confirmed at Wave 0; 5.3 re-anchors after it) | ESD engines default to real gas (or report min) and correct the "conservative" comments; Liquid Line schematic label; Pipe Service Life velocity screen; Completion Fluids option labels. | safety-esd-ideal-default-nonconservative-hp, safety-liquidline-schematic-0p5, safety-improve-pipelife-velocity-check, safety-complfluids-metric-ppg |
| L8 (37-prism-workflow — owned by L8, confirmed at Wave 0) | Rail: semilog warnings, held-parameter labels, k inner / outer, no "Defaulted p_i" on build-ups. | prism-15, -16, -18, -19 |
| L8 (B4: 59-prism-dfit-ui; 57 / 49-calc-buildup* — owned by L8, confirmed at Wave 0) | DFIT: cross-check depth path, α guard, leak verdict, one-sided k, pi.datum double shift, α suggestion, rail point k. Build-up: pressureA labels, range errors, restore rounding, sign-off with alerts, DFIT row on the Trend tab. Pin the 57 shapes before 5.0 freezes the DFIT contracts. | dfit_buildup-11, -12, -13, -14, -17, -21, -8, -18, -6, -20, -22, -23 |
| L8 (shell) | Phone Tools panel (Escape, aria, 32 px targets); chart nice ticks and zero clamp; dead helpers. | crosscut-48-06, crosscut-48-08, health-16 |
| L8 (66, ACCT) / server release (outside lanes) | Admin-view audit row on the user's log (or privacy wording at the O7 bump); in-flight code under the range lock and the help line; masked CSV marker; admin step-up e2e test. | accounts-8, -9, -10, -11 |
| L8 (installable, from the accounts audit) | Service worker must not cache /api/v1/* or the provider callback; keep frame-ancestors 'none'; strip the manifest link for iOS. | (accounts summary) |
| Round-7 (not a 5.0 lane) | calcWTS: converge the walk; reverse-march Beggs & Brill; Sachdeva labels; liquid-only regime; DAK Z (golden change); B&B default decision; segment hand-off; sand erosion. | welltest-48-01, -02, -03, -04, -05, -10, -11, -12 |
| Round-7 (not a 5.0 lane) | Simulator: totaliser rates for Design-vs-live / HUD; inventory-corrected meter factor; input ranges; slow-frame lag; shut-in state; toasts; HUD labels; settled-rates panel; perf gate statistic. | simulator-dvl-meter-swing, simulator-mf-inventory-bias, welltest-48-07, simulator-input-validation, simulator-slow-frame-silent-pause, simulator-dvl-shut-in-unflagged, simulator-toasts-overlap-popups, simulator-hud-labels-truncated, simulator-improve-steady-indicator, simulator-improve-perf-gate |
| Owner decision | accounts-7: the /48 arithmetic (≈ 1.3 % per day per /32) for the recorded no-hard-cap decision. Publish-time minify (−27 % transfer). | accounts-7, health-12 |

### 11.3 Contract re-checks that are not findings (from the area auditors)

These items need no fix today. 5.0 must settle them before Wave 0 freezes the contracts.

| Lane | Re-check |
|---|---|
| L6 | PRiSM async identity (V5-D9): the vm harness and the page gave different Analyse outcomes on the same built file and data. On clean lowk5 the harness found "no acceptable fit" and the page adopted a radial composite; at ±0.02 psi they gave linearBoundary and homogeneous respectively. The wall-clock budgets (`REFINE_BUDGET_MS` 15000, `timeBudgetMs`) are the suspected cause. Pin them in the PRiSM_runAsync identity tests, or the result depends on machine speed. |
| L6 | `67-cloud-sync` vhash over the store mirror must give the same hash for the same content, and projects saved by 4.x must still open (server tests + acct-cloud). The stored Well Dynamics event schedule (`x.events` in `wts_page_welldyn`) must survive the store migration and project round trips. Opening a project writes keys that are not in the file (`wts_buildup_punit_m1`, `wts_sepByDest_m1`, default `wts_prism_pvt` / `wts_prism_state`); the byte-equal round-trip test must expect them. |
| L6 | The Well Dynamics adapter must carry the 4.8 failure path: `refuse()`, `run()` returning the last cause, ST.fail and the Continue snapshot rule. |
| L1 | CHOKE_RATE (plan line 323) says "the choke page's correlation", but the hub pages disagree by up to 21 %; name the page, preferably Choke Performance. The frozen flow contract must include the 4.8 option-only keys `flow.laws.line` / `ck1`, `segs[].law` / `hl` / `pattern`, `choke.law` / `QLcapBpd`, `window.wtsDesignView` and `WTS_state.sim.designVsLive`. A stabilisation rule must not read instantaneous simulator meters (they swing ±20–60 %); use cumulative or windowed rates. Test-log grid tests must type through the keyboard or paste, because a programmatic `value = "44,81"` on a type=number field gives "". Totals are per device and keyed by tag name: decide before L1 reads them. |
| L1 | The L1 gas-row field list must take the real `WTS_aga3_compute` names (see 5.1). MCF has no level / strapping source for `tank_dip_in`. Any L1 / L7 export must use `_csvCell`, not the host `exportCSV`. |
| L2 | Orifice Plate Selection reuses the probe Z as a Z override for every bore, so a P or T perturbation must re-probe. `_agaBaseCache` holds one entry, so SG / base perturbations recompute it on every call. Central-difference budgets must guard the Re_D 4,000 floor and the Cd clamp. Import engine (US6): one unit table; pin the gauge rule ('psi' = gauge) and the gas-base factor in the fixture; pin an app-units export → import identity. |
| Lead | B9 bar / barg / MPa presets: about 41 hand-written ×6.89476 / 6.894757 conversions in the host and about 35 "kPa" literals in 16 module files (buildup-data 8, buildup 6, proving 3 …) must go through `_uFmt` first. Any new `_baseCond` page must be in BASE_RECALC, and any new Sm³ category must carry gasStd. Settings keys: `wts_base_conditions`, `wts_base_auto`, `wts_metric_gas_basis` are project keys today (they overwrite the device choice on Open); `wts_unit_system` and `wtspref_decimal_comma` are preferences. Pin the class of each. Well Test & Flowlines goes from 6 to 7 rows with testlog: re-run sidebar-nav and ux-layout. |
| Lead | wts-calc-golden must stay unchanged in 5.0 (plan line 82), but fixing welltest-48-01 (converged walk; inletDP moves in the last bits on the SETS) and -05 (DAK Z) changes the strict golden. Take the Round-7 decision before the lanes branch. Several CLAUDE.md layout lines are stale (health-14); the v5 host patches anchor on those regions. |
| L5 | Re-tagging Well Dynamics channels pwf / pr / pint as pressureA changes CHANNELS metadata only (key order unchanged), but tests/welldyn-view.test.js:106 pins cat:'pressure'. Drop "CSV units follow a unit switch" from B6 (done in 4.7, `wd_csv_unit`). Add a killed-well start case to the G1–G7 fixtures (they all start from steady flow). Every free-text list input of Well Performance needs a canonical store. The model write must surface ROWS_DROPPED before the integrity card adds its key. |
| L5 / L8 | The B2 list is stale: the thick-wall warning is done in 4.8. Still open: the derating note, the red default layout, the ESD presets and the Liquid Line unused inputs. B3 host anchors moved in 4.8 (see 5.1). Drop metering-06 (turbine) from L8's B1 list (plan lines 566, 716). The ESD ideal-gas default must be fixed before any contract pins it. |
| L7 | The PRiSM report sections must carry the straight-line warnings (prism-15). Report fingerprint (V5-D7): `collectPageReport` walks the display DOM (Metric text, companions, 1,5), so either render canonically for the fingerprint or build the model from engine outputs. Compare `wts_report_snapshots` for one page in Imperial and in Metric first. |
| L8 | B8 sign-up dialog height (accounts-6) is still open, inside the ACCT block. The settings overlay reuses `wtspref_cloud_off`, and the `?cloud=0` / `?cloud=1` kill switch must keep working. The installable app: manifest and icons in the publish-site allow-list and the live bundle; the service worker must not cache /api/v1/*, the provider callback, 303 or JSON answers; frame-ancestors 'none' / DENY stay; strip the manifest link for iOS. The phone header Tools panel is new chrome: the palette and settings overlay should reuse its open / close and Escape handling. |
| L4 | The independent-reference generator (gen.js style) needs the r_wa form for negative skin; a naive Laplace kernel with S < 0 is unstable. Mini WellOS "Send to PRiSM" must be covered by the prism-08 fix (L6). |
