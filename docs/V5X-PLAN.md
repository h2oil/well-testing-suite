# Releases 5.1 – 5.5 — well design, integrity and reporting merged into the existing modules — implementation plan

Status: draft for owner review, 2026-12-04, branch `v5/plan`. Nothing here is built. Builds on the shipped 5.0 (docs/V5-PLAN.md, whose §3
contracts are taken as given) and details the outline in docs/WELL-DESIGN-PLAN.md. Assembled from the five revised release sections (each
after one critic pass); this document adds the cross-release overlap map, file ownership, the consistency resolutions XR-1 … XR-11, the merged
owner decisions, the build / release process and the risks. No release section is missing.

Governing owner instruction (2026-12-04): "do all 5.x versions; merge into other modules we already have where the overlaps are". Every new
capability goes into an existing page, engine, hub, tab or card; a new sidebar row is created only when no existing module fits. Result: **no new
sidebar row in any 5.x release.** One new route (`integrity`, 5.2) is a hidden member of a new hub that takes the existing `casing` row.

House rules that hold for every release below: no company, product, partner or domain name anywhere (code, help, tests, fixtures, commits, this
plan); never the word written in capitals that names a competitor product; methods cited by author, title and year only; D17 — a method without a
verified published example in the repo is `verified:false`, labelled "provisional — not verified against a published example" and never a
default; no new runtime dependency; no timers, polling or function wrapping; field units inside engines, `WTS_units` tags outside; plug-in
contract of CLAUDE.md "Adding a calculator"; host stays patch-only (V5-D10); sidebar groups ≤ 8 rows; frozen fixtures and frozen engines are never
edited (new contracts get `prism-build/tests/_v5x-5N-shapes.js`); legacy behaviour unchanged by default, proven by identity tests.

## Decisions at a glance

| # | Decision |
|---|---|
| X-D1 | **No new sidebar row in 5.1 – 5.5.** Reporting items are export-bar buttons, template options, Check-report extensions and banners (5.1); well integrity is a new route `integrity` inside a new hub "Casing & Integrity" that takes the existing `casing` row (5.2); blowout / kill / hydraulics are cards on `wellperf`, `wellkill`, `complfluids` and `bottomsup` (5.3); the well path planner is a card on Well Performance step ③ (5.4); time & cost is step ⑦ of the 5.0 Test Data Sheet, the hierarchy and Batch run are cards on `wells`, Explain is a header button (5.5). Group counts are unchanged except as stated in §1. |
| X-D2 | **Release order 5.1 → 5.2 → 5.3 → 5.5 → 5.4** (docs/WELL-DESIGN-PLAN.md §5 item 5). §3 keeps numeric order for reading; each release branches from the integration tip of the release before it in *shipping* order. |
| X-D3 | **Lane ids are `<release>/L<n>`** (old draft ids in §3.0). Every lane owns a disjoint file set inside its release; files touched by more than one release are listed with their order in §2. |
| X-D4 | **One fixture per release**, `prism-build/tests/_v5x-51-shapes.js` … `_v5x-55-shapes.js`, VERSION `v5x-5N-k`, written at that release's Wave 0, then frozen and hash-pinned. A later release never edits an earlier fixture; it adds its own. |
| X-D5 | **One engine per concern, extended by merge, never duplicated:** integrity = 5.0 `WTS_wp_integrity` (+ 5.2 files merging into the namespace); hydraulics = `WTS_hydraulics` (5.3); trajectory = `WTS_wellbore` minimum curvature (+ `WTS_wp_plan` on top, 5.4); one well model = `wts_wellperf_model` (`TABLE_KEYS` appended in order `integrity` → `wcd` → `plan`); reports = 5.0 report model + `WTS_zip` / `WTS_xlsx` / `WTS_runSnap` (5.1); audit = 5.0 `WTS_audit` (kinds added in 5.1 call / 5.5); random numbers = `PRiSM_rng`; well registry = `WTS_wells`. |
| X-D6 | **D17 throughout.** Every new engineering method of 5.2 – 5.5 ships `provisional` or `assumption`; the only `pinned` addition is 5.4 plan geometry (closed-form minimum curvature, the same status as the existing `minCurvature`). 5.1 adds no engineering method. Nothing new becomes a default over a verified method. |
| X-D7 | **Legacy unchanged by default.** Every new card starts closed and `rp-skip` until opened, every new storage key is absent until the user saves, every new export path is opt-in except the one named in OD51-1; identity tests pin each claim (per release). |
| X-D8 | **Host patch order** (in memory in tests, `--apply` by the integrator): `help-host-patch` → `wts-host-patch` → `v5-report` → `v5-shell` → `v5-calc` (5.0) → `v51-xlsx` / `v51-tpl` (either order) → `v53` → `v55`. 5.2 and 5.4 add no patch script (XR-10 for the 5.2 nav tables). |
| X-D9 | **Help: no screenshots in any 5.x release.** Text caps are raised per release by the measured need, decided in shipping order (§4.2). |
| X-D10 | **Cross-release consistency** is settled by XR-1 … XR-11 (§3.0); where a release section below still reads otherwise, the XR entry wins and the section carries an assembler note saying so. |

---

## 1. Overlap map

Every capability of 5.1 – 5.5, the existing module it merges into and the decision. "Row?" = new sidebar row (always **no**). Rows marked
*(rejected)* or *(deferred)* record overlaps that were considered and not merged, with the reason.

| # | Release | Feature | Goes into (existing module / hook) | Why | Row? |
|---|---|---|---|---|---|
| 1 | 5.1 | Shared stored-ZIP writer + CRC-32 (from 65-modbus-bridge-setup.js) | New Round-9 data module 40-calc-zip.js (WTS_zip). 65 keeps WTS_modbusBridgeSetup.zip/crc32 as byte-identical delegates (date \|\| new Date()). The 5.0 49-calc-docx.js calls it first | Confirmed. 65 has crc32 at l. 350 and zip at l. 357-387. One helper for .xlsx, .docx and the bridge package, pinned against the frozen copy tests/_zip65-v50.js | no |
| 2 | 5.1 | Account-export zip in 68-account-page.js (inside an ACCT block) | Not merged in 5.1; moves to WTS_zip with the next accounts release (OD51-5) | Considered, rejected for 5.1: any edit changes the published account-block SHA-384 (acct-hash.js) and forces an accounts release. 'acct-hash value unchanged' is a 5.1 gate | no |
| 3 | 5.1 | .xlsx workbook writer with native charts | New 49-calc-xlsx.js (WTS_xlsx), fed by host collectPageReport + _resultsData through v51-xlsx-host-patch.js (Workbook button in #exportBtns, exportPageXLSX, WTS_reportModel.page/job/stored) | Confirmed. It reads the 5.0 L7 report model, so every page gets the export with no per-page code. It supersedes V5-D6 / L7-XLSX only under the blocking owner decision OD51-1 (recorded in the fixture SUPERSEDES); if declined, the 5.0 path stays | no |
| 4 | 5.1 | Historian .xlsx export (47 exportXLSX) | Opt-in native path (o.writer:'native' or the device pref wtspref_hist_xlsx_native) up to 2,000,000 cells; the 4.7 library path stays the default | Partly merged. The critic was right that switching the default broke 51-D9, so the default is unchanged, historian.test.js is not edited, and flipping the default is OD51-8 | no |
| 5 | 5.1 | Native chart data source | Host drawLineChart stashes canvas.__wtsSeries next to its existing aria summary (l. 2318); _chartItem copies it under the opt-in series:true. PRiSM uses PRiSM_buildPlotData + PRiSM_PLOT_REGISTRY (kind 'loglog') + PRiSM_getAnalysisData (C2) | Confirmed. It shares the capture point with the a11y data summary. 21-plot-utilities' clipboard/XML exporter uses the same C2 source, but its table formatter is internal and clipboard-coupled. Considered calling it and rejected: it would need an edit to 21 and gives no shared code beyond C2. The view/3D canvases have no series, so they become PNG pictures; SVG diagrams are listed as not included | no |
| 6 | 5.1 | PRiSM / DFIT report model for workbooks and auto-report | New PRiSM_reportModel() in 36-report.js, beside the existing PRiSM_reportData / PRiSM_reportResults exports (l. 2159-2160), including the active PRiSM_modeExt report blocks | Confirmed (critic major). prism is in the host _REPORT_SKIP (l. 3589), so collectPageReport and wts_report_snapshots never hold a PRiSM page. The PRiSM report code in 36 is the existing owner of that model | no |
| 7 | 5.1 | Report templates (Daily / End-of-test / Well Integrity) | The existing host Report templates (RT_TYPES / RT_BUILTIN / wts_report_templates / WTS_reportTemplates picker), extended through 49-calc-reptpl.js and v51-tpl-host-patch.js. The 'wellintegrity' built-in is pushed into RT_BUILTIN via window.WTS_rtBuiltin, and _rtLoad/_rtSave keep pageDefault | Confirmed. Daily = 'daily' and End-of-test = 'final', unchanged. Putting the new built-in into RT_BUILTIN makes every existing check (_rtLoad defaultId l. 3724, _jobReportParts l. 3961, picker) treat it as built-in. Renamed from 'integrity' to avoid a clash with the 5.2 route | no |
| 8 | 5.1 | Quick Report button / layer 30 | No edit to 30-quick-report.js | Confirmed. generate(opts) delegates to WTS_exportJobReport(opts) (l. 637) and its picker opens WTS_reportTemplates | no |
| 9 | 5.1 | Run snapshot hashes and the 5.0 report fingerprint | 49-calc-runsnap.js (WTS_runSnap): one pure-JS SHA-256 computes the snapshot hashes and the R-FP fingerprint (first 16 hex), asserted equal to WTS_report.fingerprint().hex16; canon from PRiSM_autoInterp.canon (53); methods from WTS_methods | Confirmed (missed overlap accepted): one hash definition and one canonicaliser. Considered, rejected: replacing 5.0's no-crypto hash16 fallback with this SHA-256, because it would change 5.0 fingerprints in the harness and break frozen 5.0 tests | no |
| 10 | 5.1 | Build-up per-run records (WTS_buildup.store / PRiSM_autoInterp inputHash) | The run snapshot carries refs [{id, inputHash}] from the analysed results (in the wts:job-done detail) and hashes them into hashes.run | Confirmed (missed overlap accepted): links to the existing records and audit instead of building a parallel record | no |
| 11 | 5.1 | Snapshot storage and travel (project / cloud history) | WTS_store area 'run' (L6 API, re-check R0-C9) + WTS_project.registerModule('runs') (29's existing API; last 5 per well, ≤ 150 kB) + WTS_audit.append kind 'report' (call only) | Confirmed with fixes. Cleared on project-new and well delete. Capped for the 512 kB cloud body. null when empty, so projects stay byte-equal to 5.0 | no |
| 12 | 5.1 | Verify a report | The 5.0 L7 'Check report' dialog, extended to .xlsx / JSON. Re-saved workbooks are read by DecompressionStream or the existing hash-pinned spreadsheet library reader (PRiSM_loadXLSX, bundled on iOS) | Confirmed (missed overlap accepted): there is no second verify UI, and the reader reuses the library already shipped for import | no |
| 13 | 5.1 | Auto-report on job completion | wts:job-done emitted from wellperf _drive (new optional 5th argument kind, set at the wp-studies / wp-wells call sites), buildup .then, DFIT done, welldyn _pause('end'); the listener lives in 49-calc-runsnap.js | Confirmed with fixes. There is no common completion event and wrapping drive is forbidden. The kind is explicit (the envelope bean job passes null, the table export does not emit), and nothing is emitted on cancel | no |
| 14 | 5.1 | Report-based .docx (5.0 WTS_docx) carrying the snapshot | 49-calc-docx.js: prefer WTS_zip with the same date; Run-snapshot appendix only when the template has a runsnap section | Confirmed. Opt-in keeps .docx bytes unchanged by default (51-D9) | no |
| 15 | 5.2 | Casing / tubing load cases, ratings, triaxial limit plot (I1) vs the host casing page (renderCasing / calcCasing) | New hub __NAV_HUBS.tubulars 'Casing & Integrity' with members ['casing' (host page, unchanged), 'integrity' (new plug-in route)]; the hub row takes the casing slot (7 visible rows in Well Test & Flowlines) | Tabs inside the host calculator would need a host patch (5.0 V5-D10) and would change its report snapshot. A hub merges the two at zero added rows (the chokes hub is the precedent). The page imports the casing-page selection through WTS_tubulars.hostCasingKeys. Wave-0 grep lists the tests and help references hit by the relabel. | no |
| 16 | 5.2 | Burst / collapse / axial / VME engine and APB vs MAASP | The 5.0 WTS_wp_integrity namespace, extended by merge from 49-calc-wp-integ-loads.js / -tsf.js / -apb.js | 5.0 already owns the Barlow ratings, per-annulus limits and MAASP. One engine family; 5.0 compute() / sustained() and the L5 cases stay identical. | no |
| 17 | 5.2 | Storage of the integrity inputs | The 5.0 'integrity' key of wts_wellperf_model. Amendment A52-1 makes 5.0 L5 add it to WTS_wp_model TABLE_KEYS / validate (missing today, l.42); 5.2 only asserts it | Without A52-1, 5.0's own annulus inputs are silently dropped by write(). The fix belongs to 5.0, not to a 5.2 lane. | no |
| 18 | 5.2 | SITHP for the tubing-leak / gas-to-surface / shut-in load cases | WTS_wp_system.shutIn(M) (wp-system l.1464), else res.pr minus a gas column; user override; the testlog shut-in period's final whp_psig is offered | Reuses the shipped shut-in solve; no new reservoir input; the result names its source. The simulator's wts_SITHP was considered and rejected because it is a scenario value, not well data. | no |
| 19 | 5.2 | Integrity summary on Well Performance | The 5.0 integrity card on wellperf step 1 (WTS_wellperf_ext.integrity) gains a link and one verdict row from WTS_state.integrity | Keeps one summary card; no edit to 49-calc-wellperf.js STEPS | no |
| 20 | 5.2 | Flowing / injection / static temperatures and heat inputs for test-string forces and annulus temperatures | WTS_wp_well.relax / enthalpy (incl. the returned r_ti, rwb, U_to), well.heat (ke, alpha, tProd_d, dwb_in), WTS_wellbore.flowingTemp (direction inject), geotherm teAt; a future c_p from WTS_wp_well.heatFlow | Shipped models and inputs; no duplicate radii or earth inputs, no second marcher or c_p model | no |
| 21 | 5.2 | 'U from the completion' (I4 result) | The shipped layered-U table (record geo.layers → M.well.heat.layers, used by relax / enthalpy through WTS_wellbore.flowingTemp opts.layers), written by an explicit button | Well Performance already consumes per-depth U layers; writing the single U_to would lose the depth profile | no |
| 22 | 5.2 | Thermal conductivity and overall U units | Categories thermalConductivity / heatTransferCoef, registered add-if-absent by 49-calc-wellperf.js _cats(); the integrity page repeats the same block | 22-units 'heatTransfer' is a conductance (Btu/hr/°F) and would convert k / U wrongly. The existing runtime categories avoid a new 22-units category. | no |
| 23 | 5.2 | APB fluid properties and casing ballooning | WTS_wellbore.rhoAt / _Bw (B_w correlation, range 260 °F / 5,000 psia with PROPS_EXTRAPOLATED) for water α / c; the csys thin-wall convention for compliance; WTS_gaspvt_z for gas caps | Reuses the shipped correlations and the repo's ballooning convention | no |
| 24 | 5.2 | Operating steps for test-string forces / APB | 5.0 WTS_testlog.periods() via a 'Steps from the Test Data Sheet' copy button | The test data sheet is the 5.0 backbone for period data | no |
| 25 | 5.2 | Method status of the new methods | 5.0 WTS_methods queue pushes (integrity.* keys incl. apb.vacuum and tsf.seal assumptions) | One register; the completeness test covers it | no |
| 26 | 5.2 | Report, workbook, templates, sign-off | Generic report classes + the 5.0 L7 report model / sign-off + the 5.1 built-in `wellintegrity` ("Well Integrity Check") template (block list = the frozen rbox titles) | Free PDF / Quick Report / .docx / workbook | no |
| 27 | 5.2 | Packer-fluid density from completion fluids | Read-only 'Use the brine-blend density' button reading WTS_state.complfluids.blendPpg (49-calc-fluids.js l.309) | Avoids re-entering a computed density; the blend may not be the packer fluid, so the user chooses | no |
| 28 | 5.2 | API grade minimum-yield table | GRADES data in 49-calc-wp-integ-loads.js (WTS_tubulars not edited) | Definitional data; keeps 40-calc-tubulars.js and the frozen tests/_wp-v42 path untouched | no |
| 29 | 5.2 | Packer depth vs the well kill page | Not merged in 5.2 (well model lift.gl.packerMd or the integrity packer) | Dynamic kill belongs to 5.3 | no |
| 30 | 5.2 | Transient temperatures from Well Dynamics | Not merged in 5.2 (steady profiles only, stated limitation) | Scope; a time-slice step source is a later option | no |
| 31 | 5.2 | 3D trajectory / strings view | Not in 5.2 (5.4, with the simulator WTS_3d loader) | Release order | no |
| 32 | 5.3 | Worst-case discharge engine (open tubing / annulus / open hole, choke and flowline removed) | Well Performance: new engine 49-calc-wp-wcd.js (WTS_wp_wcd) driving WTS_wp_system.solve on a cloned well model | wp-system already solves IPR + deviated well + lift with the choke out and a fixed thp_psig; wp-well already supports path 'annulus'; open hole = tubing removed + a pseudo-casing string (od = hole size) only when a hole size and shoe above TD are given, else labelled 'casing, string out' (no wp-well edit) | no |
| 33 | 5.3 | WCD model patching and Monte Carlo sample application | WTS_wp_sens.VARS setters (thp, pr, gor, cgr, wc, skin, kh) from 49-calc-wp-sens.js | accepted missed overlap: the Studies tab's setters already patch a cloned model; VARS.thp.apply(M,0) takes the choke out and fixes the THP; kmult = kh base × kmult and skin are Darcy-only (VARS message otherwise) | no |
| 34 | 5.3 | Building WCD on WTS_wp_system.maxRate (rejected) | not done | maxRate solves mode 'max' against the separator pressure plus the flowline; WCD removes the flowline and fixes the exit at 0 psig, so the boundary differs | no |
| 35 | 5.3 | WCD user interface | wellperf page via WTS_wellperf_ext.wcd in 49-calc-wp-wcdui.js: inputs in stepHtml(5) (step ⑤ System), result rbox in resHtml only after a run | follows the shipped ESP / gas-lift pattern (inputs in a step, #wp_res is the always-captured report block); no edit to 49-calc-wellperf.js or 49-calc-wp-studies.js (5.0 L5 files); the wellperf report before a run is unchanged | no |
| 36 | 5.3 | WCD inputs storage | additive key 'wcd' in wts_wellperf_model (49-calc-wp-model.js TABLE_KEYS, _wcdClean, read), authoritative over any wpw_* autosave copy | validate() rebuilds the record from known keys; 'dyn' (Well Dynamics) is the precedent; a record without wcd reads identically | no |
| 37 | 5.3 | Monte Carlo sampling and P10/P50/P90 | PRiSM_rng (05) at call time; a whole copy of 35's _pct (both branches), tested against its source text | reuse the one seeded generator and the existing percentile convention; _pct is file-local, so the test extracts it from 35-rta-dca.js | no |
| 38 | 5.3 | Sandface AOF upper bound | read-only from WTS_wp_ipr of the same model in the WCD result | Gas Deliverability computes AOF already; no edit to 49-calc-gasdeliv.js | no |
| 39 | 5.3 | Async Monte Carlo run | 5.0 PRiSM_runAsync kind 'study' if its adapter accepts the WCD Job (W53-C8), else the page's sliced Job | 5.0 frozen async kinds; no new kind | no |
| 40 | 5.3 | Dynamic kill (kill rate / density, pump curve, sensitivity grid) | wellkill page: new collapsed 'Dynamic kill' card in 48-calc-wellkill.js + engine 48-calc-wk-dynamic.js (WTS_wk_dynamic) | wellkill already has the kill weight, fracture limits at perfs and shoe, pump data and tubular selects; bullhead stays the default view; card .rp-skip until opened keeps report identity | no |
| 41 | 5.3 | Dynamic kill path geometry from the well model | WTS_wk_dynamic per-segment march over WTS_wp_well.segmentsFor when the path is pulled from WCD / the stored well model | accepted missed overlap: kill and WCD use one deviated geometry (friction on MD, gravity on TVD); manual single conduit stays the default and the fixtures | no |
| 42 | 5.3 | Non-Newtonian bullhead friction | optional wk_rheo select in the wellkill Completion & Pumping card | the existing Newtonian friction block (Bourgoyne 1986, _pipe/_fanning) is kept untouched as the default; missing key = old path | no |
| 43 | 5.3 | Wellkill Newtonian path calling WTS_hydraulics.pipe (considered, rejected) | not done: 49-calc-hydraulics.js keeps a copy of _pipe/_fanning, recorded in CLAUDE.md as an accepted duplicate | wellkill's default path must run with WTS_hydraulics absent and keep its frozen identity; the copy is pinned bit-identical by HYD-NEWT-ID | no |
| 44 | 5.3 | Rheology models from rotational-viscometer dial readings (Newtonian, Bingham, power law, Herschel-Bulkley) | complfluids page: new collapsed 'Fluid rheology' card in 49-calc-fluids.js + fluid list wts_rheo_fluids | complfluids is the fluids page (cement, brines) and already shares the brine list with wellkill; no rheology exists anywhere in the repo | no |
| 45 | 5.3 | Fluid list scope (project-wide) | 29-multiwell.js JOB_KEYS gains wts_rheo_fluids (lead edit, Round 6 rebuild, v53-scope test) | _isWellKey would otherwise make a new wts_* key per well; JOB_KEYS is the project-wide precedent (report templates, base conditions); a library key was rejected because project open keeps the local copy | no |
| 46 | 5.3 | Shared hydraulics engine (pipe/annulus loss, ECD, surge/swab) | new Round-9 data module 49-calc-hydraulics.js (WTS_hydraulics), no page | called by complfluids, the bottomsup card, wellkill and the dynamic kill; one engine, never duplicated | no |
| 47 | 5.3 | Circulation / reverse circulation pressure loss, ECD, bottoms-up both ways, surge/swab while tripping | host bottomsup page: 'Circulation hydraulics' card (49-calc-circ.js, WTS_circUi.mount, ids circ_*) via a one-line idempotent host patch v53-host-patch.js | bottomsup is the circulation page in Well Test & Flowlines; legacy calcBottomsUp and its help example unchanged; the ci_ prefix belongs to Client & Well Info, so circ_ is used; host stays patch-only (V5-D10); fallback = complfluids if the owner refuses a host patch | no |
| 48 | 5.3 | Circulation card geometry from the well model | button 'Take the strings and survey from the Well Performance well model' (read-only WTS_wp_model / WTS_wp_well at call time) | accepted missed overlap: the stored well model already holds the strings and survey; manual sections and the linear MD to TVD rule stay the default | no |
| 49 | 5.3 | Pump pressure vs MAASP | dynamic kill card reads 5.0 WTS_wp_integrity at call time when a result exists | 5.0 L5 owns MAASP; 5.3 only displays the comparison | no |
| 50 | 5.3 | Surge/swab for 5.2 test-string forces | public WTS_hydraulics.surgeSwab; the 5.2 engine may look it up at call time later | 5.2 ships before 5.3; 5.3 edits no 5.2 file | no |
| 51 | 5.3 | Reports, workbook, audit for the new cards | existing collectPageReport / Quick Report / 5.0 docx / 5.1 workbook via standard classes and wellperf ext studies()/csv(); WCD run spec echoed in its result rbox | generic report contract; no new RT_TYPES | no |
| 52 | 5.3 | Methods register entries | 5.0 WTS_methods queue one-liner in each new file | 5.0 L5 frozen contract | no |
| 53 | 5.3 | Transient dynamic kill in Well Dynamics (rejected) | not done | different transient problem; frozen _welldyn-shapes.js; steady kill only in 5.3 | no |
| 54 | 5.3 | Temperature-dependent rheology / p,T kill-fluid density from WTS_wellbore (rejected) | not done | no verified viscosity-temperature or brine compressibility model; listed as a limitation | no |
| 55 | 5.3 | WCD as a Studies tab (rejected) | not done (extension step card + result rbox instead) | would edit 49-calc-wp-studies.js owned by 5.0 L5; the extension gives the same report capture | no |
| 56 | 5.4 | Trajectory planner (targets, build-hold, S-well, 3D build-to-target) | Well Performance step ③ Well as the page extension WTS_wellperf_ext.plan (49-calc-wp-planui.js) + engine WTS_wp_plan (49-calc-wp-plan.js) | The survey, strings, datum and schematic it designs for are on step ③. STEPS is clamped to 1-7, so the planner is a card, not a step. | no |
| 57 | 5.4 | Minimum-curvature maths | WTS_wellbore (48-calc-wellbore.js): additive WTS_wellbore.mc export; every position comes from surveyMC | Reuses the pinned closed-form core; DFIT results stay bit-identical | no |
| 58 | 5.4 | Survey tie-in of a plan | Rule T1 in WTS_wp_plan.design: the survey rows above the tie + the station interpolated with at(md) + the plan rows | surveyMC prepends a vertical surface tie-in when the first row is below 0 ft, so plan rows alone would lose the survey's departure (PL-F6: 255.87 ft) | no |
| 59 | 5.4 | Plan and section views with target dragging | WTS_wp_view.chart: additive handle kind 'pointXY' and spec.equalScale; WTS_wp_view.schematic: additive o.targets | The existing chart has only 1-D handles and independent x/y zoom; extend the shared chart rather than add per-card plotting code | no |
| 60 | 5.4 | Planned-path marks on the schematic | Existing o.marks kind 'tick' (EOB / SOD / EOD); KOP left to o.deviation | No new mark kind needed; avoids a duplicate KOP | no |
| 61 | 5.4 | 3D trajectory view | WTS_3d.isSupported()/loadThree() (32-wts-3d.js, read only) + scene module 49-calc-wp-plan3d.js with a 2D fallback | The simulator loader already handles the hash pin, the cache and the iOS route | no |
| 62 | 5.4 | Plan storage | wts_wellperf_model additive key 'plan' + wp_pl_* SCALARS on planOpts.* (49-calc-wp-model.js) | Well-scoped; travels in project files, cases and parking. The card renders no id'd control without a plan, so the report and the autosave are unchanged. | no |
| 63 | 5.4 | Vertical reference between wells | The existing depth datum wp_datum / well.datum (Z_d = 0 for MSL, else plan.slot.datumElev_ft), plus the targets' datumAt snapshot and DATUM_MISMATCH / DATUM_CHANGED | One reference instead of a parallel one. wp_datumOff has no defined meaning in 4.7, so it is not reinterpreted. | no |
| 64 | 5.4 | Feed to Well Performance and Well Dynamics | 'Use the plan as the survey' writes the survey table through WTS_wp_model.write | Both modules already read the one well model and listen to wts:wellperf-model-changed | no |
| 65 | 5.4 | Audit of the adopt / undo | 5.0 L7 `WTS_audit.append`, kind `well` added by 5.5 (XR-11), looked up at call time | Model-changing actions are journalled in one place | no |
| 66 | 5.4 | Feed to DFIT | A 'From the well model' button in the DFIT survey card (59-prism-dfit-ui.js) using WTS_wp_model.toDfitSurvey() (≤ 2,000 rows, same datum both ways) | Reuses DFIT's own survey action (_clampInputs, logEntry); round-trip test with fromDfit | no |
| 67 | 5.4 | Dogleg bending in casing / tubing checks | 5.2 `WTS_wp_integrity.bendingStress` in `49-calc-wp-integ-loads.js`, on by default from the survey DLS (O52-7); the adopted plan becomes the survey; `WTS_wp_plan.bendingAt` delegates (XR-2) | One formula and one switch; 5.4 makes no 5.2 edit (assembler resolution of the 5.2 / 5.4 overlap) | no |
| 68 | 5.4 | Separation factor to other wells of the project | WTS_wp_plan.offsets/separation over WTS_wp_batch.sources()/readWell(); vertical offsets as lines; UNC_FROM_REF; 5.5 pads read at call time | Read-only multi-well access already exists | no |
| 69 | 5.4 | Position uncertainty ellipses | WTS_wp_plan.uncertainty (pending / provisional, off by default, user coefficients) | No existing engine; the reference paper is not in the repo (D17) | no |
| 70 | 5.4 | Methods register / D17 | Three rows (planGeometry, posUncertainty, separationFactor) in the wellperf D17 table (collected by 5.0 R-M1) + one queue entry wp.dlsLimits | No double entries; the statuses are frozen in the fixture | no |
| 71 | 5.4 | Reports, workbook, run snapshot | Generic collectPageReport / Quick Report / 5.1 workbook via .card/.rbox/dtable/canvas markup | No per-page report code | no |
| 72 | 5.4 | Plan alternatives (several KOP / BUR options) | Deferred to 5.4.x on the existing Well Performance 'cases' key | One plan per well keeps the case format unchanged in 5.4 | no |
| 73 | 5.4 | Host casing page (renderCasing) | Rejected: no edit | Dimensions and capacities only; no trajectory overlap | no |
| 74 | 5.4 | Async compute (PRiSM_runAsync) | Rejected: sliced Job via PRiSM_autoInterp.drive above 20 wells | The scan cost is small; the WTS_wp_batch Job pattern exists | no |
| 75 | 5.4 | Anti-collision page, geodetic CRS, industry error-model codes | Out of scope (5.4.x / owner) | No reference documents; the owner rule forbids a new row without need | no |
| 76 | 5.5 | Time & cost estimator: engine | New data module prism-build/49-calc-testcost.js (WTS_testcost). Seeded sampling uses the existing PRiSM_rng (05-regression, mulberry32). Percentiles use 05-regression's existing type-7 _percentile, exposed once as G.PRiSM_percentile. | A pure engine reused by the card, the PRiSM design tool and the calculation API. No cost engine exists yet. It reuses the shared seeded generator and the shared percentile instead of adding second copies. | no |
| 77 | 5.5 | Percentile helper (critic missed overlap) | 05-regression.js _percentile (l. 881, LM bootstrap P10/P50/P90), exposed as G.PRiSM_percentile next to G.PRiSM_rng (l. 2497). One line, 5.5/L1 lane; phase 3+4 rebuild. | Confirmed in the code: it is the same type-7 quantile WTS_testcost would otherwise duplicate. Bootstrap results are unchanged (identity test). | no |
| 78 | 5.5 | Time & cost card (planned vs actual, cost to date, EAC, concept comparison) | 5.0 Test Data Sheet page 49-calc-testlog.js, as step ⑦, through a small G.WTS_testlog_ext mount loop. Actuals come from WTS_testlog.periods(). | testlog is the job backbone and already holds the periods whose durations become actuals. The owner rule forbids a new row when a module fits. | no |
| 79 | 5.5 | Plan → cost hand-off | 5.0 PRiSM test design tool 39-prism-design.js: a 'Cost this programme' button and a PRiSM_reportSectionsExtra block 'testcost'. It is also the fallback home of the card if testlog shipped without a route (V5-PLAN O5). | Durations and P10/P50/P90 objective times come from PRiSM_design.plan(), so there is no second planner. | no |
| 80 | 5.5 | Rejected: separate 'testcost' page in Well Test & Flowlines (WELL-DESIGN-PLAN §5 decision 2) | Not built; superseded by the owner's merge rule. | The card has a natural home in testlog / the design tool, and the group would go to 8/8. | no |
| 81 | 5.5 | Field / pad / well hierarchy | 29-multiwell.js WTS_wells registry wts_wells: an additive tree with a monotonic 'next' counter and a parent field per well, written via the 5.0 Wave-0 WTS_wells.meta. Shown as a 'Fields and pads' card on the wells page renderPage and as header switcher optgroups. | One well registry already exists, and a parallel store would split the source of truth. Old files open flat (H1). Older builds keep wells and data and lose only the grouping when they write the registry (H6). | no |
| 82 | 5.5 | Rejected: hierarchy in Client & Well Info (h2oil_client_info.field) | Kept as report text only. It is synced on move with the existing rename() rule, and 'Group by Client & Well Info field' builds field nodes from it. | Per-well text inherited by new wells is not a grouping structure. | no |
| 83 | 5.5 | Per-event audit | 5.0 49-calc-audit.js WTS_audit: new kinds well/batch/estimate and an opts.journal option. It is called at call time from 29-multiwell.js, the batch card and the cost card; entries name the node kind and name. | 5.0 already provides the chain-hashed journal (Build-up recipe). wts:well-changed carries no action, so 29 must append directly. The journal must be job-level (R55-C1). | no |
| 84 | 5.5 | Calculation API: case format and engine registry | New data module 49-calc-api.js: WTS_calcApi, an allow-list over the existing WTS_*_compute engines gradient, wellkill, flareghg (nested composition y as an object field) and h2sroe, plus testcost (prog as an engine-validated object). Format documented in docs/CASE-FORMAT.md. | No engine registry exists. A central allow-list with schemas read from the engines avoids reflection, and the existing pure engines are reused unchanged. | no |
| 85 | 5.5 | Batch run UI | The existing 'wells' page (Overview, route wells, 29-multiwell renderPage), via the Wave-0 hook G.WTS_wellsPageExt. | The project page is where multi-case work lives, and the Overview row count stays unchanged. | no |
| 86 | 5.5 | Rejected: Batch run in the File menu (29-project-save.js) or over WTS_wp_batch | Not used. WTS_wp_batch stays the Well Performance 'Run all wells' and is cross-referenced from the Format view. | A case file is not a project and must not touch the byte-stable project path. WTS_wp_batch is model-based and Well Performance only. | no |
| 87 | 5.5 | Results workbook / zip / hashes for batch results | 5.1 WTS_xlsx / WTS_zip / WTS_runSnap.sha256, looked up at call time; canon from PRiSM_autoInterp (6 significant figures, documented). Fallback: WTS_buildup.review.sha256. | 5.1 already merged the historian exportXLSX and the 65 stored-ZIP writer into one writer, so no new writer is needed. | no |
| 88 | 5.5 | Explain this result panel | New 49-calc-explain.js collecting existing outputs: 14-interpretation (PRiSM_interpretCurrentFit / st.interp), WTS_wp_check, WTS_state.dfit.labelNote, WTS_methods badges, collectPageReport verdicts/Notes, L8 stale status. Build-up findings go through WTS_buildup.review.run plus review.check, using review.ask's withheld text verbatim. | It reuses the existing rule-based narratives and the Build-up evidence check (not re-implemented). There is no language model, and it adds no numbers of its own (X-NUM). | no |
| 89 | 5.5 | Explain entry point and visibility (critic missed overlap) | Page header next to #pgHelpBtn via prism-build/v55-host-patch.js. Visibility is driven by WTS_explain.syncHeader(page), called from the same host line as the help-host-patch H3 WTS_help.syncHeader(page); no new listeners (R55-C11 fallback: one wts:autosaved listener). Optional 5.0 L8 palette action only if a registration API exists. | The host stays patch-only, the existing per-page header sync is reused, and F1 stays Help. | no |
| 90 | 5.5 | Monte Carlo overlap with 5.3 worst-case discharge | Not merged. Only the seeded generator PRiSM_rng and the shared PRiSM_percentile are shared. | Different engines and outputs; 5.3 owns K1. | no |

### 1.1 New sidebar rows, routes and hub members

| Release | New sidebar row | New route | New hub / member | Justification |
|---|---|---|---|---|
| 5.1 | none | none | none | all items live in the export bar, the template picker, the 5.0 Check-report dialog or an inline banner |
| 5.2 | none | `integrity` (plug-in, `49-calc-integrity.js`) | new hub `tubulars` "Casing & Integrity" = `casing` (host page, unchanged) + `integrity`; the hub row takes the `casing` slot | the load-case / test-string / APB page is too large for a card on the host casing calculator, and tabs inside a host calculator would need a host patch and change its report snapshot; a hub adds the page at zero rows (the `chokes` hub already mixes host routes and a plug-in). Well Test & Flowlines keeps 7 visible rows after 5.0 `testlog`: wts, testlog, bottomsup, hub:tubulars, flowline, lineheat, pipesz |
| 5.3 | none | none | none | cards on `wellperf` (step ⑤ + result block), `wellkill`, `complfluids`, `bottomsup` |
| 5.4 | none | none | none | card on Well Performance step ③ |
| 5.5 | none | none | none | step ⑦ of the 5.0 `testlog` page (fallback: the 5.0 PRiSM test design tool), cards on `wells`, a header button; supersedes the `testcost` row of WELL-DESIGN-PLAN §5 decision 2 |

Group counts after 5.5 (4.7 counts + 5.0): Test System Safety 8 / 8 and Fluids & Utilities 8 / 8 (unchanged, nothing added); Well Test &
Flowlines 7 / 8; Production & Reservoir 6 / 8; Overview 5 rows; the others unchanged. `tests/sidebar-nav.test.js` asserts the visible rows (5.2).

---

## 2. Cross-release file ownership

### 2.1 Files edited by more than one release (in shipping order 5.0 → 5.1 → 5.2 → 5.3 → 5.5 → 5.4)

Each later release re-anchors its edit by function name on the merged tree (never by line number), appends rather than reorders, and runs the
earlier releases' identity tests as gates.

| File | 5.0 | 5.1 | 5.2 | 5.3 | 5.5 | 5.4 | Order / rule |
|---|---|---|---|---|---|---|---|
| `prism-build/49-calc-wp-model.js` | L5: `integrity` key (amendment A52-1) | — | reads only (asserts A52-1) | 5.3/L2: `wcd` key | — | 5.4/L1: `plan` key, `wp_pl_*`, `toDfitSurvey` | `TABLE_KEYS` appended `…dyn, integrity, wcd, plan`; never reordered (XR-7) |
| `prism-build/49-calc-wellperf.js` | L5 (step ① `_ext`) | 5.1/L2: `_drive` 5th argument `kind` + `wts:job-done` emit | — | — (5.3 uses the ext hooks only) | — | 5.4/L2: `_ext('stepHtml', 3)`; `survey` in the model-changed re-render rule | additive one-liners; wellperf-identity FI1–FI9 gate every time |
| `prism-build/49-calc-wp-integrity.js` | L5 creates | — | 5.2/L1: rating source, card link + verdict row, `validateRec`, merge-not-replace namespace | read at call time (MAASP display) | — | — | 5.0 L5 cases (L5-BURST-1, L5-MAASP-1) stay identical |
| `prism-build/49-calc-reptpl.js` | — | 5.1/L2 creates (`wellintegrity` built-in) | 5.2/L1: `integrity` page section + block list in `BUILTINS` (XR-1) | — | — | — | 5.1 F7 order kept; 5.2 inserts its section after "Annulus pressure limits" |
| `prism-build/59-prism-dfit-ui.js` | L8 (B4 rail) | 5.1/L2: one `wts:job-done` emit | — | — | — | 5.4/L2: "From the well model" button | Round 8 rebuild each time; `dfit-*` gates |
| `prism-build/29-multiwell.js` (Round 6) | L6 + Wave 0 `meta` | — | — | 5.3 lead: `JOB_KEYS.wts_rheo_fluids` | 5.5 lead Wave 0 `WTS_wellsPageExt` hook, then 5.5/L2 (tree, audit calls) | reads `WTS_wells.siblings` only | XR-4; frozen copy `_v55-frozen/29-multiwell-v53.js` taken after the 5.3 line |
| `prism-build/49-calc-audit.js` | L7 creates | call only (`kind:'report'`) | — | — | 5.5/L2: kinds `well` / `batch` / `estimate`, `opts.journal` | call only (kind `well`, XR-11) | 5.0 JOURNAL_FIELDS kinds unchanged |
| `prism-build/49-calc-docx.js` | L7 creates | 5.1/L1: prefer `WTS_zip`; snapshot appendix opt-in | — | — | — | — | bytes = 5.0 for a fixed date (zip-shared) |
| `prism-build/wellperf-validate.js` | L5 (method export) | — | — | — (WCD adds no row) | — | 5.4/L1: three D17 rows + X-PL1 | D17 PASS gate every release |
| `prism-build/48-calc-wellbore.js` | — | — | reads only | reads only | — | 5.4/L1: additive `WTS_wellbore.mc` export | `surveyMC` / DFIT `column` bit-identical |
| `prism-build/05-regression.js` (phase 3+4) | — | — | — | reads `PRiSM_rng` | 5.5/L1: `PRiSM_percentile` alias | — | XR-6; LM bootstrap identity |
| `prism-build/22-units.js` (Round 4) | — | — | none (uses wellperf's runtime categories) | 5.3 lead: `shearStress`, `consistency`, `tripSpeed` | reads `gasBasis.CATEGORIES` | — | — |
| `well-testing-app.html` | 5.0 patches | v51 patches, RELEASE_NOTES | nav tables (XR-10), RELEASE_NOTES | v53 patch, RELEASE_NOTES | v55 patch, RELEASE_NOTES | RELEASE_NOTES | integrator only; patch order X-D8 |
| `ios-app/ios-additions/ios-styles.css` | 5.0 rules | — | — | — | 5.5/L3: `#wts_explain_dlg` safe-area rule | 5.4/L2 only if needed (expected none) | appended sections |
| `prism-build/48-calc-help-start.js` | 5.0 | integrator | integrator | integrator | integrator | integrator | caps decided per release in shipping order (§4.2) |
| `prism-build/48-calc-help-welltest.js` | 5.0 | — | integrator (`integrity` guide, routes) | integrator (bottomsup) | integrator (testlog ⑦) | — | per-file cap raised three times |
| `prism-build/48-calc-help-overview.js` | — | integrator | — | — | integrator (`wells`) | — | — |
| `prism-build/48-calc-help-production.js` | — | — | — | integrator (wellperf WCD) | — | integrator (planner) | — |
| `prism-build/48-calc-help-safety.js` | — | — | — | integrator (wellkill, complfluids) | — | — | — |
| `prism-build/tests/help-content.test.js` (CAPS) | 5.0 | lead | lead | lead | lead | lead | one raise per release, measured |
| `prism-build/smoke-test.js` | 5.0 | +4 | + namespaces | +3 | +4 | +3 | stub-aware checks added at each Wave 0 |
| `prism-build/tests/v5-names.test.js` | 5.0 | lead | lead | (5.3 also adds `v53-names.test.js`) | lead | lead | file list grows; banned list unchanged |
| `prism-build/tests/v5-shapes.test.js` | 5.0 | lead (51 hash) | lead (52 hash; also `v5x-52-shapes.test.js`) | lead (53 hash; also `v53-shapes.test.js`) | lead (55 hash) | lead (54 hash; also `wp-plan-shapes.test.js`) | each fixture pinned twice: its release test and the shared list |
| `prism-build/tests/v5-patches.test.js` | 5.0 | lead (+2 both orders) | — | (5.3 own `v53-patch.test.js`, XR-5) | lead (+`v55`) | — | X-D8 order |
| `prism-build/tests/sidebar-nav.test.js` | — | — | lead (hub `tubulars`, visible rows) | — | — | — | — |
| CLAUDE.md, PROJECT-NOTES.md, iOS version files, `RELEASE_NOTES` | every integrator | | | | | | §5 |

Files edited by exactly one 5.x release (owner lane in brackets): `36-report.js`, `47-calc-historian.js`, `65-modbus-bridge-setup.js`,
`49-calc-wp-studies.js`, `49-calc-wp-wells.js`, `49-calc-buildup.js`, `49-calc-welldyn.js`, `tests/report-v5.test.js` (5.1);
`48-calc-wellkill.js`, `49-calc-fluids.js` (5.3); `49-calc-testlog.js`, `39-prism-design.js` (5.5); `49-calc-wp-view.js` (5.4).

### 2.2 New files per release

**5.1:** `prism-build/40-calc-zip.js`, `prism-build/49-calc-xlsx.js`, `prism-build/49-calc-reptpl.js`, `prism-build/49-calc-runsnap.js`, `prism-build/v51-xlsx-host-patch.js`, `prism-build/v51-tpl-host-patch.js`, `prism-build/tests/_v5x-51-shapes.js`, `prism-build/tests/_zip65-v50.js`, `prism-build/tests/zip-shared.test.js`, `prism-build/tests/xlsx-writer.test.js`, `prism-build/tests/xlsx-charts.test.js`, `prism-build/tests/xlsx-page.test.js`, `prism-build/tests/historian-xlsx.test.js`, `prism-build/tests/reptpl.test.js`, `prism-build/tests/runsnap.test.js`, `prism-build/tests/verify.test.js`, `prism-build/tests/autoreport.test.js`.

**5.2:** `prism-build/49-calc-wp-integ-loads.js`, `prism-build/49-calc-integrity.js`, `prism-build/49-calc-wp-integ-tsf.js`, `prism-build/49-calc-integ-tsfui.js`, `prism-build/49-calc-wp-integ-apb.js`, `prism-build/49-calc-integ-apbui.js`, `prism-build/tests/_v5x-52-shapes.js`, `prism-build/tests/v5x-52-shapes.test.js`, `prism-build/tests/integ-ratings.test.js`, `prism-build/tests/integ-loads.test.js`, `prism-build/tests/integ-triaxial.test.js`, `prism-build/tests/integ-page.test.js`, `prism-build/tests/integ-identity.test.js`, `prism-build/tests/integ-tsf.test.js`, `prism-build/tests/integ-annt.test.js`, `prism-build/tests/integ-tsfui.test.js`, `prism-build/tests/integ-apb.test.js`, `prism-build/tests/integ-apbui.test.js`.

**5.3:** `prism-build/49-calc-hydraulics.js`, `prism-build/49-calc-circ.js`, `prism-build/v53-host-patch.js`, `prism-build/48-calc-wk-dynamic.js`, `prism-build/49-calc-wp-wcd.js`, `prism-build/49-calc-wp-wcdui.js`, `prism-build/tests/_v5x-53-shapes.js`, `prism-build/tests/_v53-frozen/48-calc-wellkill.js`, `prism-build/tests/_v53-frozen/49-calc-fluids.js`, `prism-build/tests/v53-shapes.test.js`, `prism-build/tests/v53-patch.test.js`, `prism-build/tests/v53-names.test.js`, `prism-build/tests/v53-scope.test.js`, `prism-build/tests/hydr-rheology.test.js`, `prism-build/tests/hydr-flow.test.js`, `prism-build/tests/hydr-circ.test.js`, `prism-build/tests/hydr-surge.test.js`, `prism-build/tests/fluids-rheo.test.js`, `prism-build/tests/wcd-engine.test.js`, `prism-build/tests/wcd-page.test.js`, `prism-build/tests/wk-dynamic.test.js`, `prism-build/tests/wk-v53.test.js`.

**5.4:** `prism-build/49-calc-wp-plan.js`, `prism-build/49-calc-wp-planui.js`, `prism-build/49-calc-wp-plan3d.js`, `prism-build/tests/_v5x-54-shapes.js`, `prism-build/tests/wp-plan-shapes.test.js`, `prism-build/tests/wp-plan-engine.test.js`, `prism-build/tests/wp-plan-unc.test.js`, `prism-build/tests/wp-plan-model.test.js`, `prism-build/tests/wp-plan-integrity.test.js`, `prism-build/tests/wp-view-xy.test.js`, `prism-build/tests/wp-plan-page.test.js`, `prism-build/tests/wp-plan-3d.test.js`, `prism-build/tests/wp-plan-feed.test.js`, `prism-build/tests/wp-plan-identity.test.js`.

**5.5:** `prism-build/49-calc-testcost.js`, `prism-build/49-calc-testcost-ui.js`, `prism-build/49-calc-api.js`, `prism-build/49-calc-batch-ui.js`, `prism-build/49-calc-explain.js`, `prism-build/v55-host-patch.js`, `docs/CASE-FORMAT.md`, `prism-build/tests/_v5x-55-shapes.js`, `prism-build/tests/_v55-frozen/29-multiwell-v53.js`, `prism-build/tests/testcost-engine.test.js`, `prism-build/tests/testcost-plan.test.js`, `prism-build/tests/testcost-ui.test.js`, `prism-build/tests/wells-tree.test.js`, `prism-build/tests/wells-audit.test.js`, `prism-build/tests/wells-compat.test.js`, `prism-build/tests/calcapi-engine.test.js`, `prism-build/tests/calcapi-batch.test.js`, `prism-build/tests/explain.test.js`.

---

## 3. Releases

### 3.0 Lane ids and cross-release resolutions

**Lane ids** (X-D3). The release sections below use the new ids; the draft ids are kept here only for tracing review notes.

| Release | New id | Draft id | Lane |
|---|---|---|---|
| 5.1 | 5.1/L1 | 51-W | Workbook writer (`WTS_zip`, `WTS_xlsx`, historian opt-in, PRiSM report model) |
| 5.1 | 5.1/L2 | 51-T | Templates, run snapshots, verify, auto-report |
| 5.2 | 5.2/L1 | L52-A | Ratings, load cases, page shell |
| 5.2 | 5.2/L2 | L52-B | String forces + annulus temperatures |
| 5.2 | 5.2/L3 | L52-C | Annulus pressure build-up |
| 5.3 | 5.3/L1 | L-H | Hydraulics (rheology, circulation, surge / swab) |
| 5.3 | 5.3/L2 | L-K | Blowout & kill (worst-case discharge, dynamic kill, non-Newtonian bullhead) |
| 5.4 | 5.4/L1 | P-A | Engine, model |
| 5.4 | 5.4/L2 | P-B | Page, view, 3D, feeds |
| 5.5 | 5.5/L1 | 55-C | Time & cost |
| 5.5 | 5.5/L2 | 55-H | Hierarchy + per-event audit |
| 5.5 | 5.5/L3 | 55-A | Calculation API + Explain |

Case ids (`L52-TLEAK`, `HYD-FIT-1`, `PL-F1`, `TC-ML-A` …), owner ids (`OD51-n`, `O52-n`, `O53-n`, `P-On`, `OD55-n`) and 5.0 lane ids (`L1` … `L8`)
are unchanged.

**Cross-release resolutions** (X-D10). Each resolves a point where two revised sections disagreed; the text below has been edited to match,
and an assembler note at the head of each affected section repeats the rule.

| # | Topic | Resolution |
|---|---|---|
| XR-1 | Integrity report template | One built-in: id `wellintegrity`, title "Well Integrity Check", owned by 5.1 in `49-calc-reptpl.js` (`BUILTINS`, pushed into host `RT_BUILTIN`). 5.2/L1 adds the `integrity` page section with the frozen 5.2 `.rbox-title` block list to that built-in; there is no second "Integrity check" template. |
| XR-2 | Dogleg bending stress | One formula, in 5.2: `WTS_wp_integrity.bendingStress(od_in, dls)` = 218.166·OD·DLS psi (T52-BEND), added on the tension side of the 5.2 von Mises check from the survey DLS, **on by default** (O52-7), in `49-calc-wp-integ-loads.js`. 5.4 makes **no** 5.2 edit: an adopted plan becomes the survey, so its doglegs reach the 5.2 check automatically; `WTS_wp_plan.bendingAt` delegates to `bendingStress`. The 5.4 D17 row `bendingStress` is dropped (register key `integrity.bending` only); P-O7 is merged into O52-7. |
| XR-3 | 5.3 and the 5.2 test-string engine | 5.3 edits no 5.2 file. A `trip` step kind (surge / swab loads on the test string) is a later item (5.3.x) that reads `WTS_hydraulics.surgeSwab` at call time from `49-calc-wp-integ-tsf.js`. 5.3 K2 reads `WTS_wp_integrity` (MAASP) at call time only. |
| XR-4 | `29-multiwell.js` order | 5.0 (L6, Wave-0 `meta`) → 5.3 lead (`JOB_KEYS.wts_rheo_fluids`, one line) → 5.5 lead Wave-0 `WTS_wellsPageExt` hook → 5.5/L2. 5.5's frozen copy `_v55-frozen/29-multiwell-v53.js` is taken on the 5.3 tag (it contains the 5.3 line). 5.4 only reads `WTS_wells.siblings` / `list().pad`. |
| XR-5 | Host patch order in tests | `v53-patch.test.js` applies the two existing host patches (help, wts) and the three 5.0 scripts in their fixed order (X-D8), then the v51 pair (either order), then `v53`; `v5-patches.test.js` (5.5) appends `v55` last and tests the reverse order of the 5.x patches against each other. Anchors stay disjoint (re-checked at each Wave 0). |
| XR-6 | Percentiles | 5.3 ships first and copies 35's `_pct` into `49-calc-wp-wcd.js` (source-text test WCD-PCT). 5.5 exposes 05's `_percentile` once as `PRiSM_percentile`. Both are type 7 on finite arrays; 5.3.x may switch wp-wcd to `PRiSM_percentile` only if WCD-PCT stays green. No other copy is allowed. |
| XR-7 | Well-model keys | `TABLE_KEYS` grows by append only: 5.0 `integrity` (A52-1) → 5.3 `wcd` → 5.4 `plan`. A record without any of them validates and reads byte-identically (each release's identity test). |
| XR-8 | Amendment A52-1 to 5.0 | 5.0 L5 also owns `49-calc-wp-model.js` for the `integrity` key (`TABLE_KEYS`, `validate()` delegate to `WTS_wp_integrity.validateRec`, 24 kB cap, round-trip test). Needed by 5.0 §3.5 itself; 5.2 asserts it at Wave 0 and blocks if missing (O52-9). |
| XR-9 | Fixture names and versions | `_v5x-51-shapes.js` `v5x-51-3` (drafted as `v5x-51-2`; Wave-0 corrections in §5.1-12), `_v5x-52-shapes.js` `v5x-52-4` (drafted as `v5x-52-2`; Wave-0 corrections W0-C1 … C8 in §5.2.14), `_v5x-53-shapes.js` `v5x-53-3` (drafted as `v5x-53-1`; `v5x-53-2` was an intermediate Wave-0 pin, never branched from; Wave-0 corrections W0-C1 … C4 in §5.3.15), `_v5x-54-shapes.js` `v5x-54-1` (draft file `_v5x-5.4-shapes.js`, '5.4-w0'), `_v5x-55-shapes.js` `v5x-55-2` (drafted as `v5x-55-1`; Wave-0 corrections W0-C1 … C4 in §5.5-12). |
| XR-11 | Audit kinds used by 5.4 | 5.4 adds no audit kind (and does not edit `49-calc-audit.js`): plan adopt / undo append kind `well` (added by 5.5) with the text "survey replaced by plan <hash8>" / "survey restored <hash8>" to the job journal. |
| XR-10 | 5.2 nav tables | The 5.2 integrator adds `__NAV_HUBS.tubulars` and `'integrity'` in `__NAV_ORDER` as a data edit of the host, the same class as `RELEASE_NOTES`. If the owner holds V5-D10 strictly, the same two lines go into a 3-line idempotent `v52-nav-host-patch.js` applied after the v51 pair (XO-1). |

### 5.1 — "Reporting workbook, templates and run snapshots" — implementation plan (revised)

> **Assembler note (cross-release consistency, §3.0):** XR-1: the `wellintegrity` built-in defined here also receives the 5.2 `integrity` page section (5.2/L1 edits `BUILTINS`). XR-5: the v53 (5.3) and v55 (5.5) host patches apply after the v51 pair.

> Status: revised draft for owner review (2026-12-04, branch `v5/plan`), after the critic pass. It builds on the **shipped 5.0** tree: L5 `WTS_methods`, L6 `WTS_store` / `PRiSM_runAsync`, and L7 Reports 2.0 (report-model section types, `WTS_report.fingerprint` (R-FP), "Check report", `WTS_docx`, `WTS_audit`, `v5-report-host-patch.js`). The 5.0 §3 contracts are taken as given. Where 5.1 needs something 5.0 did not freeze, it is a named Wave-0 re-check (§5.1-5) with a fallback, never an assumption.
>
> General rules:
> - 5.1 adds no engineering method, so D17 does not apply to any 5.1 item.
> - The hashes and file formats follow published standards, and their known test vectors are pinned in tests.
> - No new runtime dependency, no timers, no polling, no function wrapping.
> - Naming: file types are written ".xlsx workbook" / ".docx"; the file-format standard is "ISO/IEC 29500 (open XML file formats)"; the third-party spreadsheet library already used for import is "the spreadsheet library". No company or product names anywhere.

| | |
|---|---|
| Release | 5.1, both platforms (web + iOS). Auto-download is web only: iOS keeps the report and opens the share sheet on a tap |
| Theme | Every page and the Quick Report export an editable .xlsx workbook with native charts. Report templates pick blocks per page. Every workbook carries a run snapshot (hashes of the canonical inputs / outputs, method-register entries, warnings) that "Check report" verifies. A report can be built when a job completes (optional) |
| New sidebar rows | **none**. Every item is an export-bar button, a template-picker option, a Check-report extension or a page banner |
| New files | Round 9: `40-calc-zip.js` (`WTS_zip`), `49-calc-xlsx.js` (`WTS_xlsx`), `49-calc-reptpl.js` (`WTS_reportTpl`), `49-calc-runsnap.js` (`WTS_runSnap`). Host patch scripts: `prism-build/v51-xlsx-host-patch.js`, `prism-build/v51-tpl-host-patch.js`. Fixture: `prism-build/tests/_v5x-51-shapes.js` (lead, Wave 0, frozen). Frozen identity copy: `prism-build/tests/_zip65-v50.js` (65's `zip` / `crc32` as shipped in 5.0, never edited) |
| Host edits | Patch only (V5-D10): the two 5.1 patch scripts, applied after the **three** 5.0 patches. Integrator: `RELEASE_NOTES` 5.1, version files |
| Lanes | **5.1/L1** Workbook writer · **5.1/L2** Templates, run snapshots, verify, auto-report (§5.1-4) |

##### Revision record (critic pass → resolution)

| Critic item | Resolution |
|---|---|
| 51-D9 contradicted by the historian / L7-XLSX / .docx defaults | The historian default stays on the 4.7 library path. The native writer is opt-in there (`o.writer:'native'`, device pref), so `historian.test.js` is no longer edited. The .docx snapshot appendix is opt-in through the template `runsnap` section, the same rule as the PDF. L7-XLSX is the **only** named exception to 51-D9. It needs owner sign-off before Wave 0 (OD51-1, blocking), and the fallback keeps 5.0's path. The retargeted test reads `SUPERSEDES['L7-XLSX']` from the fixture |
| DFIT auto-report empty (`_REPORT_SKIP.prism`, host l. 3589) | Route `prism` builds from the new `PRiSM_reportModel()` in 36 (`reportData` + `reportResults` + the active mode-ext report blocks), never from `collectPageReport`. Test on the DFIT fixture |
| Off-page path read `wts_report_snapshots` directly | It reads through `WTS_reportModel.stored(route)`, a getter on the host's in-memory `_reportSnaps`, with `WTS_store.getSync('snap/'+route)` as fallback. Tested after `migrate()` |
| `_rtLoad` / `_rtSave` drop `pageDefault`; `defaultId` / `_jobReportParts` see only `RT_BUILTIN` | The built-in moves into `RT_BUILTIN` itself, renamed **`wellintegrity`**. The patch exposes `window.WTS_rtBuiltin = RT_BUILTIN`, and 5.1/L2 pushes into it idempotently. `_rtLoad` / `_rtSave` are patched to keep a sanitised `pageDefault`. Three tests added |
| `hashes.shown` blind under 6 significant figures | `hashes.shown` = SHA-256 of the exact `JSON.stringify(shown)` text, the same bytes that are embedded. Canon is used only for the unit-independent hashes |
| Display-text warnings break the Imperial = Metric hash | Warnings come from the canonical capture (decimal comma off). Only the `code` is hashed when there is one |
| Verify grid depends on layout version | The snapshot stores `grid:{v, charts, blocks}`. Grid builders are frozen per `gridV`. Test: a v1 workbook verifies after a v2 builder is added |
| wellperf kind map / envelope / table export / cancel | Explicit optional 5th argument `kind` on `_drive` / `p.drive` (undefined → `'job'`, `null` → no emit). The envelope "Bean for …" call passes `null`. The table export does not emit (stated). Emit only when `!cancelled && res && res.ok !== false` |
| SVG items cannot become PNG inside a synchronous `build()` | SVG diagrams are left out of workbooks. The Summary sheet lists each one as "diagram not included — see the PDF" |
| 'run' area not covered by the L6 tests; no clearing; cloud body cap 512 kB | New re-check R0-C9 (`WTS_store` accepts area `run`, `payload()` does not mirror it). `run/*` is cleared on `wts:project-new`, on `runs.write(null)` and on well delete. The project copy is capped at the last 5 per well and ≤ 150 kB in total; the rest stays on the device. Cloud-save test added |
| "five + two" patches | Corrected to 3 + 2. The order test applies the 5.0 three first, in their fixed order, then the two v51 patches in both orders against each other. The 5.0-dependent anchors are listed (§5.1-4) |
| Decimation gave 5,001 points at n = 10,000 | Stride = max(1, ⌈(n − 1) / (cap − 1)⌉). Brute force over n ≤ 60,000 gives a worst case of exactly 5,000. n = 12,000 → 4,001 (unchanged); n = 10,000 → 3,334 |
| fingerprint inside a synchronous `build()` | Computed synchronously as `WTS_runSnap.sha256` over the R-FP canonical bytes, first 16 hex characters. A test asserts it equals `WTS_report.fingerprint(model).hex16` where `crypto.subtle` exists, so there is one hash definition (missed overlap 2) |
| Grouped formats only | Ungrouped formats added (xf 10–16), picked when the shown text has no group mark |
| `_xHHHH_` escapes; footer / core.xml / gaps | Decoded in `read()`. `oddFooter` with `&amp;`, `xsi:type="dcterms:W3CDTF"`, and empty cells for null points, each asserted |
| Stale `__wtsSeries` | The series is stored with `{w, h}` and accepted only while the canvas size matches. R0-C11 lists canvases shared with another renderer. Fallback: an exclusion list in `49-calc-xlsx.js` (picture instead). Test |
| R0-C7 is not a 5.0 unknown | Replaced by the design rule `PRISM_AXES`, read from `PRiSM_PLOT_REGISTRY` (04 l. 1181–1199, `kind:'loglog'`), with the array → column mapping stated |
| Counts / lines | 14 plug-in files call `drawLineChart` (the 50-a11y match is a comment). 65: `crc32` l. 350, `zip` l. 357–387, `packageZip` l. 389. Tests recounted (§5.1-8) |
| Vendor terms | "ISO/IEC 29500 (open XML file formats)", "chart parts", "macros" |
| Missed overlaps | Library reader fallback in Verify (accepted). One SHA-256 path for fingerprint and snapshot (accepted). Build-up record hashes as `refs` (accepted). `RT_BUILTIN` (accepted). 21-plot-utilities exporter (partly accepted, see 51-D7). 50-a11y / `drawLineChart` summary (accepted: the stash sits beside the aria summary at host l. 2318) |

---

#### 5.1-0 Decisions at a glance

| # | Decision |
|---|---|
| 51-D1 | **One .xlsx writer, ours. This supersedes V5-D6 for result-table writing, subject to owner decision OD51-1 (blocking, before Wave 0).** Native editable charts need chart parts, and the lazy spreadsheet-library path (`PRiSM_loadXLSX`, 07 l. 470) does not write them. `WTS_xlsx` becomes the writer for the new Workbook / Tab-7 / Quick Report exports and for the 5.0 L7 result-table .xlsx. The spreadsheet library stays for **import** (07, historian `importFile`), for the historian's default export (51-D6), and as Verify's reader for re-saved workbooks (51-D4). The frozen 5.0 case `L7-XLSX` (`_v5-l7-shapes.js`, never edited) is superseded by `SUPERSEDES['L7-XLSX']` in the 5.1 fixture. The one retargeted test in `report-v5.test.js` reads that entry and asserts that the result-table .xlsx comes from `WTS_xlsx`. **If OD51-1 is declined:** the 5.0 call site stays on the library, L7-XLSX is untouched, and `WTS_xlsx` serves only the new buttons. |
| 51-D2 | **One stored-ZIP helper.** `WTS_zip` (Round 9; the `40-` prefix makes it load before its users) takes 65's writer and CRC-32 byte for byte (65 l. 350 `crc32`, l. 357–387 `zip`), adding explicit DOS fields and a made-by profile. 65 keeps `WTS_modbusBridgeSetup.zip / crc32` as thin delegates with the same names and bytes, pinned against the frozen copy `_zip65-v50.js`. `WTS_docx` (5.0) calls `WTS_zip` first. **68's account-export zip is NOT merged in 5.1**: 68 sits inside an ACCT block whose SHA-384 (`acct-hash.js`) is published, so any edit forces an accounts release (OD51-5). |
| 51-D3 | **Report templates are the existing host templates, extended.** `RT_TYPES`, `RT_BUILTIN` (`all`, `daily`, `final`), `wts_report_templates`, `WTS_reportTemplates` and the picker already exist (host "Report templates (P4)", l. 3655–4170). "Daily test report" is built-in `daily` and "End-of-test report" is built-in `final`, both as 5.0 L7 left them. 5.1 adds the schema v2 fields, one new built-in **`wellintegrity`** (pushed into `RT_BUILTIN`, so every existing `RT_BUILTIN` check sees it) and a device template library. There is no second template store. |
| 51-D4 | **"Verify a report" is 5.0's "Check report", extended** to .xlsx workbooks and to JSON exports that carry a snapshot. The wording stays V5-D7: edit detection only ("values unchanged since export" / "changed since export"), never "authentic", "tamper-proof" or an electronic-record claim. Re-saved (deflated) workbooks are read by `DecompressionStream` when available, else by the existing hash-pinned spreadsheet library reader (`PRiSM_loadXLSX`; bundled on iOS). |
| 51-D5 | **Run snapshot = 5.0's canonical model + one canonicaliser + one SHA-256.** `canon.inputs / outputs` come from the 5.0 R-FP canonical model, captured under `WTS_units.runCanonical` with decimal comma off, and serialised by the **existing** `PRiSM_autoInterp.canon(x, 'inputs')` (53). There is no third canonicaliser. `hashes.shown` is over the exact embedded JSON text, not canon. The SHA-256 is a pure-JS implementation in `WTS_runSnap`, identical in the harness, on iOS and on file://, cross-checked against `crypto.subtle`. The snapshot's `fingerprint` is the same function over the R-FP bytes (first 16 hex characters) and equals `WTS_report.fingerprint().hex16`. App version and time stay in the envelope, outside every hash. |
| 51-D6 | **Historian default unchanged.** `exportXLSX(o)` keeps the 4.7 library path by default. `o.writer:'native'`, or the device pref `wtspref_hist_xlsx_native` (a "Write without the library download" tick in the export dialog), uses `WTS_xlsx` up to 2,000,000 cells per sheet. Native cell values equal the 4.7 `aoa` arrays (test). Flipping the default is OD51-8 (proposed for 5.1.x). |
| 51-D7 | **Native charts only where the numbers are known.** Sources: host `drawLineChart` (host pages + 14 plug-in files) stashes its series beside the aria summary it already computes (l. 2318). PRiSM Tab-7 plots come from `PRiSM_buildPlotData(key)` (C6); the measured analysis data come from `PRiSM_getAnalysisData` (C2), the same source 21's clipboard exporter uses. 21's own table formatter is internal and clipboard-coupled, so it is not called. Other canvases (`WTS_wp_view`, `WTS_wd_view`, the Build-up log-log renderer, 3D, DFIT extension plots) go in as PNG pictures. SVG diagrams are not included in workbooks. Series are read only under a new opt-in `collectPageReport` option `series:true`, so stored snapshots, the 5.0 fingerprint and `report-snapshots.test.js` are unchanged. |
| 51-D8 | **Auto-report has no user gesture, so its default is "keep".** It builds the report model and run snapshot, stores them, and shows an inline "Report ready" banner with Download buttons. "Download at once" is opt-in and web only. Auto-report is off by default for every route. One completion event, `wts:job-done`, is emitted at existing completion points (no wrapping of `drive`). |
| 51-D9 | **Legacy unchanged by default.** No existing export changes bytes. PDF, PNG, CSV, JSON, the Quick Report, the 5.0 .docx and the historian .xlsx stay identical unless the user picks a v2 template, the new Workbook button, a `runsnap` section, the native historian option or the JSON-snapshot option. The single exception is the 5.0 result-table .xlsx under OD51-1. Built-ins `all` / `daily` / `final` are untouched. A template without `v` is a v1 template. A stored template object without `pageDefault` saves to the same bytes. Identity tests pin each of these. |

---

#### 5.1-1 Scope (user stories → test file)

| # | Story | Test file |
|---|---|---|
| U1 | On any page I press **Workbook** in the export bar and get an .xlsx workbook: Summary, Inputs and Results sheets, one sheet per table, and one sheet per chart holding the data and a native, editable chart whose series point at those cells. Numbers are stored as numbers, formatted to their shown decimals (grouped or not, as shown), with a Unit column. Wide tables print landscape with the header row repeated. | xlsx-page, xlsx-writer, xlsx-charts |
| U2 | From the Quick Report template picker I export the whole job (any template) as one workbook. PRiSM Tab 7 exports its report with the log-log and semilog plots as native charts. | xlsx-page |
| U3 | In the historian I can tick "Write without the library download" (≤ 2 M cells). The default stays as in 4.7. | historian-xlsx |
| U4 | I make a template that keeps only chosen blocks of a page (by card / result-box title), set a page template as the default for that page's exports, keep templates on this device as well as in the project, and use the built-in **Well Integrity Check** template. | reptpl |
| U5 | Every workbook carries a **run snapshot**: app version, time, route, well, unit system, template, inputs, outputs, method-register entries (with provisional labels), warnings and SHA-256 hashes. A .docx or PDF carries it when the template has a Run-snapshot section. Recent snapshots are kept on the device, and the last few per well travel in the project (and so in the cloud history on the web). | runsnap |
| U6 | **Check report** tells me whether an exported workbook's values or its snapshot changed since export, and names the first changed cells. This also works after the file was saved again by a spreadsheet program. | verify |
| U7 | I tick "Build the report when the run finishes" for Well Dynamics, Well Performance studies / screening / all wells, DFIT or Build-up, and get a ready report when the job completes. | autoreport |

Not in 5.1:
- PDF layout changes beyond the optional "Run snapshot" section;
- .ods or .csv-in-zip;
- pivot tables, formulas, conditional formats;
- bar / area / pie charts;
- SVG diagrams in workbooks;
- editing a workbook back into the app (import stays the 5.0 `WTS_import` path);
- merging 68's zip (OD51-5);
- flipping the historian default (OD51-8);
- signing / countersigning (O7, O8).

---

#### 5.1-2 Merge decisions (what goes where)

| Capability | Goes into (real hook) | New row? |
|---|---|---|
| Stored-ZIP writer + CRC | `WTS_zip`, extracted from `65-modbus-bridge-setup.js` (`crc32` l. 350, `zip(entries, date)` l. 357–387; `packageZip` l. 389 unchanged). 65 delegates; `49-calc-docx.js` (5.0) prefers it | no |
| .xlsx writer | New data module `49-calc-xlsx.js`. The page export goes through host `collectPageReport(root, {charts, units, series})` + `_resultsData` (l. ≈ 4193; number / unit split `_resNumUnit` l. ≈ 4185). The export bar `#exportBtns` (l. 915) gets one button | no |
| Job workbook | `WTS_exportJobReport` / `_jobReportParts` / `WTS_reportParts` (host l. 3957–3995), through the 5.0 L7 job-level report model (R0-C1) | no |
| PRiSM workbook + PRiSM report model | `36-report.js`: Tab-7 button next to `#prism_report_csv`, and a new `PRiSM_reportModel(opts)` beside the existing exports `PRiSM_reportData` / `PRiSM_reportResults` (l. 2159–2160), which includes the active `PRiSM_modeExt` report blocks (DFIT). Plots via `PRiSM_buildPlotData` + `PRiSM_PLOT_REGISTRY` | no |
| Historian .xlsx | `47-calc-historian.js` `exportXLSX(o)` (l. 1969): native path opt-in only | no |
| Templates v2 + Well Integrity built-in | Host `_rtSanitize` / `_rtLoad` / `_rtSave` / `_rtAll` / `_rtGet` / `_rtBuild` / picker `_rtListHTML` / `_rtEditHTML`, via the v51-tpl patch that delegates to `WTS_reportTpl`. The built-in is pushed into `RT_BUILTIN` (l. 3673) | no |
| Run snapshot | `WTS_runSnap` + project module `runs` through `WTS_project.registerModule` (29's existing API, no edit to 29) + `WTS_store` key area `run` (L6 API, R0-C9) + `WTS_audit.append({kind:'report'})` (L7 API). Build-up runs reference the existing `PRiSM_autoInterp` result `id` / `inputHash` as `refs` instead of building a parallel record | no |
| Verify | The 5.0 L7 "Check report" dialog (R0-C2). The re-saved-file reader falls back to `PRiSM_loadXLSX` | no |
| Auto-report | `wts:job-done` emits in `49-calc-wellperf.js` `_drive` (l. 2820), `49-calc-buildup.js` analysis `.then` (l. 1725), `59-prism-dfit-ui.js` `done` (l. 638), `49-calc-welldyn.js` `_pause('end')` (l. 309). Kind arguments at `49-calc-wp-studies.js` l. 695 / 708 / 746 and `49-calc-wp-wells.js` l. 249 | no |
| Quick Report button (`30-quick-report.js`) | Unchanged. `generate(opts)` already delegates to `WTS_exportJobReport(opts)` (l. 637), and its picker opens `WTS_reportTemplates` | no |
| Native chart data | Host `drawLineChart` (l. 2321; beside the aria summary, l. 2318) stashes `canvas.__wtsSeries`; host `_chartItem` (l. 2904) copies it only under `series:true` | no |

---

#### 5.1-3 Frozen contracts (`prism-build/tests/_v5x-51-shapes.js`, Wave 0, hash-pinned by `v5-shapes.test.js`)

**C51-1 `WTS_zip` (40-calc-zip.js, data module, no page).**
- `crc32(bytes) → uint32`; `utf8(str) → Uint8Array`.
- `write(entries, opts) → Uint8Array`, with entries `[{name, data: string | Uint8Array | number[], mode?}]` and opts `{dos:{date, time}|null, date: Date|null, unix: boolean}`.
  - DOS stamp: `dos` given → those raw fields. Else `date` → **local** getters, exactly as 65. Neither → 1980-01-01 00:00 (date 33, time 0).
  - `unix:true` → made-by `(3<<8)|20` and external attributes `(0x8000|mode)<<16`. `unix:false` → made-by 20, attributes 0.
  - Always: flag 0x0800 (UTF-8 names), method 0 (stored), no data descriptor, no ZIP64. A part or archive ≥ 4 GiB throws, and the caller reports it as `ZIP_TOO_LARGE`.
- `read(bytes) → Promise<{ok, errors, entries:[{name, method, crc, size, data:Uint8Array|null, code?}]}>`.
  - Method 0 is always read.
  - Method 8 is read through `DecompressionStream('deflate-raw')` when available; otherwise `data:null, code:'DEFLATE_UNAVAILABLE'`.
  - The CRC is checked.
- `WTS_modbusBridgeSetup.zip(entries, date)` ≡ `WTS_zip.write(entries, {date: date || new Date(), unix:true})`; `.crc32` ≡ `WTS_zip.crc32`.

**C51-2 `WTS_xlsx` (49-calc-xlsx.js, data module, no page).**
- `build(book, opts) → {ok, errors, warnings, bytes, parts}`.
  - `book = {title, sheets:[SHEET], props:{creator:'Well Testing Suite', title}, omitted:[{kind:'svg', title}]}`.
  - `opts = {now: ISO, snapshot: RUNSNAP|null}`.
  - Synchronous. It accepts only PNG pictures.
- `SHEET = {name, rows:[[CELL]], cols?, freeze?:{rows:1}, print?:{landscape:boolean|'auto', titleRows:1}, charts?:[CHART], pictures?:[{png, w, h, at:{col,row}}]}`.
- `CELL = null | string | number | {v, s?:'header'|'title'|'dp0'…'dp6'|'dp0u'…'dp6u'}`, where `u` = ungrouped.
- `CHART = {title, x:{title, log}, y:{title, log}, series:[{name, xRef:{sheet, col, r0, r1}, yRef, nameRef:{sheet, col, row}}], at:{col, row, cols:10, rows:20}}`.
- `fromReportModel(model, opts) → book`, for a page model (`collectPageReport` + `_resultsData`), the 5.0 job model, or `PRiSM_reportModel()`.
- `grid(book, {gridV}) → {sheet: [[value]]}`. Builders are frozen per `gridV`: `GRID[1]` is never edited, and a layout change adds `GRID[2]`.
- `read(bytes) → Promise<{ok, sheets:{name: [[value]]}, code?}>`.
  - Reads inline strings, shared strings (decoding `_xHHHH_` and `_x005F_`), numbers and booleans. Styles are ignored.
  - For deflated parts without `DecompressionStream`, it loads `PRiSM_loadXLSX` and reads raw cell values (`code:'VIA_LIBRARY'`).
- Also `exportPage(opts)`, `exportJob(opts)`, `PRISM_AXES`, and `LIMITS = {cellsPerSheet: 2000000, textCell: 32767, seriesPoints: 5000, sheetName: 31}`.
- Results are `{ok, errors[], warnings[{code, msg}]}`. Nothing throws on user data.

**C51-3 Chart series hook (host patch v51-xlsx).**
- `drawLineChart(canvas, datasets, opts)` sets, inside a `try` next to its aria summary: `canvas.__wtsSeries = {v:1, w: canvas.width, h: canvas.height, datasets:[{label, color, data}], xLabel, yLabel, xLog:false, yLog:false}`.
  - The datasets are references, not copies; they are released with the canvas.
  - It is a JS property, never an attribute, so there is no DOM, a11y or GUI-sweep change.
- `collectPageReport(root, {series:true})` adds `series` to a chart item only when `w` / `h` still equal the canvas size and the canvas id is not in `XLSX_SERIES_EXCLUDE` (R0-C11). Otherwise the item is a picture.
  - The points are copied and decimated with stride `max(1, ⌈(n−1)/(5000−1)⌉)`, keeping the last point.
  - Null points stay null and become empty cells.
  - Without the option, the model is byte-identical to 5.0.

**C51-4 Templates v2 (WTS_reportTpl + host patch v51-tpl).** A v1 template (no `v`) behaves exactly as today. v2 adds these fields, all optional:
- `v:2`;
- `scope:'job'|'page'` (default job), and `route` for page scope (`/^[a-z][a-z0-9_]{1,31}$/`);
- on `pages` / `allPages` sections, `blocks:{include:[title], exclude:[title]}`: ≤ 40 titles of ≤ 120 characters each, matched case-insensitively and exactly against the model's section titles;
- `layout:{orientation:'auto'|'portrait'|'landscape', repeatHeader:true}`;
- `charts:'native'|'image'|'none'` (workbook only);
- section types `runsnap` (new) and `signoff` (5.0).

Storage:
- `wts_report_templates` (in project files) gains an additive `pageDefault:{route: id}`. `_rtLoad` sanitises it (valid routes, ids that exist). `_rtSave` writes it only when it is non-empty, so a store without page defaults saves the same bytes as 5.0.
- Device library `wtspref_report_tpl_lib`: ≤ 30 templates, not in project files.
- Built-in **`wellintegrity`** (title "Well Integrity Check") lives in `RT_BUILTIN`. The patch adds `window.WTS_rtBuiltin = RT_BUILTIN`, and `49-calc-reptpl.js` pushes `BUILTINS` into it at load, idempotently by id. `defaultId`, `_jobReportParts` (l. 3961) and the picker therefore treat it as built-in. Its sections are in the fixture order (F7).

**C51-5 Run snapshot (WTS_runSnap).**

`RUNSNAP = {format:'wts-run-snapshot', v:1, app:{ver}, at, route, title, well:{id, name}|null, unitSystem, decimalComma, template:{id, v}|null, grid:{v, charts, blocks:{include, exclude}|null}, canon:{inputs, outputs}, shown:{inputs, outputs}, methods:[{key, status, label, source}], warnings:[{code|null, text}], refs:[{id, inputHash}]?, hashes:{algo:'sha256', inputs, outputs, methods, shown, run}, fingerprint: hex16, note}`

Fields:
- `canon.*` = the 5.0 R-FP canonical model sections (`WTS_report.canon`, R0-C4).
- `shown.*` = the model as exported (display units, full precision, chart items with their decimated `series`).
- `methods` = `WTS_methods.list({usedBy: route})` (R0-C5) mapped to `{key, status, label: WTS_methods.badge(key).label, source}`.
- `warnings` come from the **canonical** capture: notes with `sem` amber / red, plus `WTS_state[route].warnings` `{code, msg}`. `text` is the canonical-capture text.
- `refs` (Build-up only) = `{id, inputHash}` of the analysed tests (from the `PRiSM_autoInterp` results in the event detail).

Hashes, with `canon(x) = PRiSM_autoInterp.canon(x,'inputs')`:
- `inputs = sha256(canon(canon.inputs))`, `outputs = sha256(canon(canon.outputs))`, `methods = sha256(canon(methods sorted by key))`.
- `shown = sha256(JSON.stringify(shown))`, over the exact text that is embedded.
- `run = sha256(canon({hashes:{inputs, methods, outputs}, route, warnings: warnings.map(w => w.code || w.text), refs?}))`. `refs` is present only when non-empty, so F8 is unchanged.
- `fingerprint = sha256(<R-FP canonical bytes of the whole model>).slice(0,16)`. A test asserts it equals `WTS_report.fingerprint(model).hex16` where `crypto.subtle` exists.
- `app`, `at`, `well`, `unitSystem`, `decimalComma`, `template`, `grid` and `note` are not hashed.

API:
- `sha256(str|bytes) → hex`; `build(model, ctx) → RUNSNAP` (synchronous); `check(snap) → {ok, bad:[field]}`.
- `keep(snap) → Promise<{ok, key}>`; `list(wellId?)`; `clear({wellId?})`.
- `verifyWorkbook(bytes) → Promise<VERIFY>`; `verifyJson(obj) → VERIFY`.
- `VERIFY = {ok, state:'unchanged'|'changed'|'no-snapshot'|'unreadable', changes:[{sheet, cell, was, now}] (≤ 20), hashMismatch:[field], code?, text}`.

Storage:
- `WTS_store` keys `run/<wellId>.<yyyymmddThhmmssZ>.<route>` plus `run/index.<wellId>`, on the device: ≤ 20 per well, ≤ 400 kB per well, oldest dropped first. Each stored copy is ≤ 60 kB; a larger one keeps `canon` + `hashes` and drops `shown`, with a warning. The exported copy is always complete.
- Project module `runs` (`WTS_project.registerModule('runs', {read, write})`):
  - `read` returns the **last 5 per well, ≤ 150 kB in total** (cloud body cap 512 kB, server/core/http.js l. 17), or `null` when there are none. 29 l. 787 skips null, so a project without snapshots is byte-equal to 5.0.
  - `write(v)` replaces `run/*` from the file (`write(null)` clears it).
- `run/*` is cleared on `wts:project-new`, and on well delete for that well.
- The `snap` area is untouched.

**C51-6 Job completion event.**
- `document` CustomEvent `wts:job-done`, detail `{route, kind, ok, label, wellId|null, at, refs?}`.
- It is emitted once per completed job: only when `!cancelled && res && res.ok !== false`, and never on cancel, including the synchronous fallback (wellperf l. 2831).
- Emitters:
  - **wellperf** `_drive(job, onDone, label, boxId, kind)`. `kind` undefined → `'job'`; `null` → no emit. `w.drive` (l. 4158) passes it through. Call sites: `wp-studies` `_run` (l. 695) → `'study'`; the envelope "Bean for …" (l. 708) → `null`; screening (l. 746) → `'screen'`; `wp-wells` (l. 249) → `'wells'`. The table export (`wp-tables` l. 188, direct `AI.drive`) does not emit.
  - **buildup** analysis `.then` → `kind:'analyse'`, with `refs`.
  - **DFIT** `done` after `_nAnalyse++` → `route:'prism'`, `kind:'dfit'`.
  - **welldyn** `_pause('end')` → `kind:'wdRun'`.
- Pref `wtspref_autoreport = {v:1, on:{welldyn, wellperf, buildup, prism}, kinds:{wellperf:['study','screen','wells']}, mode:'keep'|'download', format:'xlsx'|'pdf', template:id|null}`. A missing key means off. `'job'` is not in the default kinds.

---

#### 5.1-4 Lanes (disjoint file sets)

| Lane | Creates | Edits (owned in 5.1) |
|---|---|---|
| **5.1/L1 Workbook writer** | `40-calc-zip.js`, `49-calc-xlsx.js`, `prism-build/v51-xlsx-host-patch.js`, `tests/_zip65-v50.js` (frozen copy); tests `zip-shared`, `xlsx-writer`, `xlsx-charts`, `xlsx-page`, `historian-xlsx` | `65-modbus-bridge-setup.js` (delegates); `47-calc-historian.js` (`exportXLSX` opt-in native path + the dialog tick); `49-calc-docx.js` (prefer `WTS_zip`; Run-snapshot appendix only with `docOpts.snapshot`, which is passed only for a template with a `runsnap` section); `36-report.js` (Tab-7 ".xlsx workbook" button, `PRiSM_reportModel`, plot series); the 5.0 L7 result-table .xlsx call site (R0-C3, only under OD51-1); `tests/report-v5.test.js` (the L7-XLSX test only, reading `SUPERSEDES`) |
| **5.1/L2 Templates, snapshots, verify, auto-report** | `49-calc-reptpl.js`, `49-calc-runsnap.js`, `prism-build/v51-tpl-host-patch.js`; tests `reptpl`, `runsnap`, `verify`, `autoreport` | Emit / kind lines: `49-calc-wellperf.js` (`_drive` 5th argument + emit; `w.drive` passthrough), `49-calc-wp-studies.js` (l. 695 / 708 / 746 arguments), `49-calc-wp-wells.js` (l. 249 argument), `49-calc-buildup.js`, `59-prism-dfit-ui.js`, `49-calc-welldyn.js` |
| **Lead / integrator** | `tests/_v5x-51-shapes.js` | `tests/v5-shapes.test.js` (hash pin); `tests/v5-patches.test.js` (3 fixed + 2 both orders); `tests/v5-names.test.js`; `smoke-test.js` (4 namespaces); help modules + `help-content.test.js` CAPS (OD51-2); `RELEASE_NOTES`; version files; CLAUDE.md; PROJECT-NOTES.md |

The lanes meet only through C51-2 / C51-5, looked up at call time, so either lane can merge first:
- 5.1/L1 calls `G.WTS_runSnap.build`; if it is absent, there is no snapshot sheet.
- 5.1/L2 calls `G.WTS_xlsx.*`; if it is absent, Verify answers `unreadable` / `MISSING_ENGINE`.

**Patch order and anchors.** The integrator applies `help-host-patch.js` → `wts-host-patch.js` → `v5-report-host-patch.js` → `v5-shell-host-patch.js` → `v5-calc-host-patch.js` (5.0, fixed), then the two v51 patches in either order. The two v51 patches have disjoint anchors.

Anchors that depend on 5.0-inserted text (re-checked at Wave 0, R0-C2 / R0-C10):
- v51-tpl: the Check-report file handler (v5-report).
- v51-tpl: the `RT_TYPES` entries 5.0 added (it anchors after `signoff`).
- v51-xlsx: the 5.0 job-model function, for `WTS_reportModel.job` (R0-C1).

Every other v51 anchor is shipped 4.7 host text that 5.0 does not touch: `#exportBtns` JSON button, `drawLineChart` aria line, `_chartItem`, `_rtLoad`, `_rtSave`, `_rtSanitize` return, `_rtAll`, `_rtGet`, `_rtBuild` pages branch, `const RT_BUILTIN` end.

Later releases:
- 5.2 adds its route to `wellintegrity` (edits `BUILTINS` in `49-calc-reptpl.js`; the id no longer clashes with 5.2's `integrity` route) and may opt its limit plot into `__wtsSeries`.
- 5.5 edits `49-calc-audit.js` (5.1 only calls it).
- 5.3 / 5.4 edit no 5.1 file.

##### 5.1/L1 — Workbook writer

**WTS_zip.**
- Move 65's CRC table and writer into `40-calc-zip.js`; add `dos` / `unix` and the reader.
- 65's bodies become `return G.WTS_zip.write(entries, {date: date || new Date(), unix: true});` and `return G.WTS_zip.crc32(b);`. 65 keeps a local fallback for the smoke stub.
- `WTS_docx` looks up `WTS_zip.write(entries, {date: <5.0's date argument>, unix: true})` first. Its bytes equal 5.0's for a fixed date (test).

**XLSX parts** (exactly these, in this ZIP order):

| # | Part | Content type |
|---|---|---|
| 1 | `[Content_Types].xml` | Defaults: `rels` → `application/vnd.openxmlformats-package.relationships+xml`, `xml` → `application/xml`, `png` → `image/png` |
| 2 | `_rels/.rels` | officeDocument → `xl/workbook.xml`, core, extended properties |
| 3 | `docProps/core.xml` | `application/vnd.openxmlformats-package.core-properties+xml`: `dc:title`, `dc:creator` "Well Testing Suite", `dcterms:created` / `dcterms:modified` with `xsi:type="dcterms:W3CDTF"` (xsi namespace declared), value = `opts.now`, seconds, `Z` |
| 4 | `docProps/app.xml` | `…extended-properties+xml`: Application "Well Testing Suite" only (constant bytes) |
| 5 | `xl/workbook.xml` | `…spreadsheetml.sheet.main+xml`; `definedNames` with one `_xlnm.Print_Titles` (`localSheetId`) per sheet that has `titleRows` |
| 6 | `xl/_rels/workbook.xml.rels` | worksheets rId1…n, styles rId(n+1) |
| 7 | `xl/styles.xml` | `…spreadsheetml.styles+xml`, constant bytes (F5): numFmts 164–173, 3 fonts, 3 fills, 1 border, cellXfs 0–16 |
| 8… | `xl/worksheets/sheetN.xml` | `…spreadsheetml.worksheet+xml` |
| | `xl/worksheets/_rels/sheetN.xml.rels` | only for a sheet with charts / pictures |
| | `xl/drawings/drawingN.xml` | `application/vnd.openxmlformats-officedocument.drawing+xml`: `xdr:wsDr`, one `xdr:twoCellAnchor` per chart (`xdr:graphicFrame`) or picture (`xdr:pic`), `xdr:clientData` |
| | `xl/drawings/_rels/drawingN.xml.rels` | |
| | `xl/charts/chartK.xml` | `application/vnd.openxmlformats-officedocument.drawingml.chart+xml` |
| | `xl/media/imageK.png` | Default png |

Not written: shared strings (text cells are `inlineStr`), calcChain, theme, macros, external links, custom XML.

Sheet order:
1. `Summary` (including "Diagrams not included" rows for SVG items), `Inputs`, `Results`;
2. `T1 <title>` … (one per table);
3. `C1 <title>` … (one per chart);
4. `Run snapshot`.

Key/value blocks stay on Inputs / Results, with the section title in column A.

**Worksheet XML.** The element order is frozen:
`sheetPr` → `dimension` → `sheetViews` → `sheetFormatPr` → `cols` → `sheetData` → `printOptions` → `pageMargins` → `pageSetup` → `headerFooter` → `drawing`.
- `sheetPr` has `pageSetUpPr fitToPage="1"` when landscape.
- Frozen pane below row 1 on Inputs / Results / T sheets.
- `defaultRowHeight="15"`.
- Margins 0.5 / 0.5 / 0.6 / 0.6 / 0.3 / 0.3 in.
- `pageSetup`: orientation, `fitToWidth="1" fitToHeight="0"`, paperSize 9 (A4) or 1 (Letter) from `wtspref_report_doc.pageSize`.
- `headerFooter`: `<headerFooter><oddFooter>&amp;L&amp;"-,Bold"&amp;A&amp;R&amp;P / &amp;N</oddFooter></headerFooter>`.

Columns:
- Inputs / Results: `Section | Item | Value (as shown) | Number | Unit`.
- T sheets: the table head and rows via `_resNumUnit`. A column becomes numbers, with the unit in the head, when its units agree.
- C sheets: two columns per series (`x: <xLabel>`, `<series label>`). A null point is an empty cell (no `<c>` element), so `dispBlanksAs gap` shows a gap.

Cells:
- Number → `<c r="D2" s="3"><v>1117.2</v></c>`, with `v = String(n)`. Non-finite → empty.
- Text → `inlineStr` with `xml:space="preserve"`.
  - `& < > "` are escaped.
  - XML 1.0-invalid code points are removed: U+0000–U+0008, U+000B, U+000C, U+000E–U+001F, U+FFFE, U+FFFF, lone surrogates.
  - Text is truncated at 32,767 characters, with a `TEXT_TRUNCATED` warning.
- Style:
  - decimals = the digits after the decimal mark of the shown text, read by the `WTS_numFormat.parse` rules, clamped 0–6;
  - **grouped** (xf 2–8) when the shown text has a group mark, else **ungrouped** (xf 10–16).
- Column width = min(60, max(8, longest text + 2)).

Sheet names:
- Strip `[ ] : * ? / \`, trim, and keep `'` off the ends; ≤ 31 characters.
- Unique case-insensitively, with a ` (2)` … suffix.
- `History` → `History (1)`.
- References always quote the name, with `'` doubled.

**Chart parts subset.** A test checks every element name against this whitelist:
`c:chartSpace`, `c:date1904 val=0`, `c:roundedCorners val=0`, `c:chart`, `c:title`, `c:tx`, `c:rich`, `a:bodyPr`, `a:lstStyle`, `a:p`, `a:r`, `a:t`, `c:autoTitleDeleted`, `c:plotArea`, `c:layout`, `c:scatterChart`, `c:scatterStyle val="lineMarker"`, `c:varyColors val=0`, `c:ser`, `c:idx`, `c:order`, `c:strRef`, `c:f`, `c:spPr`, `a:ln`, `a:solidFill`, `a:srgbClr`, `a:prstDash`, `c:marker`, `c:symbol val="none"`, `c:xVal`, `c:yVal`, `c:numRef`, `c:smooth val=0`, `c:axId`, `c:valAx`, `c:scaling`, `c:logBase val=10`, `c:orientation val="minMax"`, `c:delete val=0`, `c:axPos`, `c:majorGridlines`, `c:numFmt formatCode="General" sourceLinked=1`, `c:majorTickMark`, `c:minorTickMark`, `c:tickLblPos val="nextTo"`, `c:crossAx`, `c:crosses val="autoZero"` | `c:crossesAt` (axis minimum on a log axis), `c:crossBetween val="midCat"`, `c:legend`, `c:legendPos val="b"`, `c:overlay val=0`, `c:plotVisOnly val=1`, `c:dispBlanksAs val="gap"`.

Child order (schema):
- `c:ser` = idx, order, tx, spPr, marker, xVal, yVal, smooth.
- `c:scatterChart` = scatterStyle, varyColors, ser+, axId, axId.
- `c:valAx` = axId, scaling, delete, axPos, majorGridlines, title, numFmt, majorTickMark, minorTickMark, tickLblPos, crossAx, crosses|crossesAt, crossBetween.
- `c:scaling` = logBase?, orientation.

Other rules:
- No `c:numCache` / `c:strCache`.
- Colours: the series' `#rrggbb`, else a fixed 8-colour cycle.

**Sources of series.**
- (a) Pages: `collectPageReport(body, {charts:true, units:true, series:true})`.
- (b) PRiSM Tab 7 / route `prism`: `PRiSM_reportModel()` lists the report plot keys. For each key, `PRiSM_buildPlotData(key)` → `{data, opts}`.
  - The parallel arrays map to column pairs: `t` → x; `dp` → "Δp"; the derivative array → "Derivative"; a model curve's own `t` / `dp` / derivative → further pairs; `p` / `q` for history plots.
  - Axes come from `PRISM_AXES` (F11), keyed by the `PRiSM_PLOT_REGISTRY` key. A registry entry not in the table with `kind:'loglog'` → log / log; else linear.
  - Mode-extension plots (DFIT, `spec.ext`) → picture.
- (c) Other canvases → the existing PNG from `_chartItem` → `xl/media`, with extent = half the canvas pixels × 9,525 EMU.
- (d) SVG items → not included; listed on Summary.

**Exports** (v51-xlsx patch):
1. Button after the JSON button: `<button class="btn-export" onclick="exportPageXLSX()" title="Export inputs, results and charts as an .xlsx workbook">&#128202; Workbook</button>`.
2. `window.exportPageXLSX`: the guards of `exportPageCSV`, `saveBlobWithDialog`, file name `_resultsFile(model,'xlsx')`; it applies `G.WTS_reportTpl.pageTemplate(route)` at call time.
3. `window.WTS_reportModel = {page(opts), job(opts), stored(route)}`:
   - `page` = `collectPageReport` + `_resultsData`, or `PRiSM_reportModel()` for route `prism` (because of `_REPORT_SKIP`);
   - `job` = the 5.0 job model (R0-C1);
   - `stored` = `_reportSnaps[route]`, else `WTS_store.getSync('snap/'+route)`.
4. The C51-3 lines in `drawLineChart` / `_chartItem`.

Quick Report: 5.1/L2's picker button calls `WTS_xlsx.exportJob({template})`.

Historian:
- The native path runs only with `o.writer === 'native'` or the pref, when cells ≤ 2,000,000.
- It writes the three sheets (`Samples|Data`, `Tags`, `Info`) from the same arrays the 4.7 code gives `aoa_to_sheet`.
- The default path and `historian.test.js` are unchanged.

**Tests (≈ 37).**

`zip-shared` (8):
- CRC vectors; the 113-byte size;
- 65 `packageZip(new Date(2026,8,30,12,34,56))` SHA-256 = the frozen `_zip65-v50.js` output;
- default stamp; UTF-8 flag;
- read stored; read deflated (node `zlib`) with and without `DecompressionStream`;
- `WTS_docx` bytes = 5.0 for a fixed date and no snapshot.

`xlsx-writer` (12):
- part list / order (F9); content types; relationship closure;
- well-formed XML (test tokenizer);
- worksheet element order; sheet names; column letters (F3);
- grouped and ungrouped number styles (F5); escaping and invalid characters; truncation;
- `core.xml` W3CDTF `xsi:type`; `oddFooter` with `&amp;`;
- byte stability with a fixed `now`, also after changing `process.env.TZ`.

`xlsx-charts` (9):
- series ranges (F6); whitelist and child orders;
- `PRISM_AXES` log axes on `bourdet`, semilog x on `mdh`;
- decimation 12,000 → 4,001 and 10,000 → 3,334 (≤ 5,000 always);
- axis titles; null points → empty cells;
- picture for a `WTS_wp_view` canvas; a stale series (canvas resized) → picture;
- an SVG diagram → Summary row, no part.

`xlsx-page` (6):
- the button is on every page with `#exportBtns`;
- aga3 / oilgas / gasdeliv / casing / wellperf: Inputs / Results = `WTS_pageResults()`;
- `collectPageReport` without `series` deep-equal to 5.0, with `report-snapshots` green;
- PRiSM Tab-7 workbook; Metric + decimal comma keep numbers numeric;
- `daily` / `final` job workbooks.

`historian-xlsx` (2): the native grid = the 4.7 arrays; the default still calls the library path, and over the cap the native option falls back to it.

**Gates.**
- `modbus-bridge-install.test.js` and the 65 sync / pack tests unchanged.
- Green: `report-snapshots`, `report-v5` (L7-XLSX retargeted only under OD51-1), `docx`, `historian.test.js` (unedited), `platform-export`, `calc-report-tables`, `wellperf-export`.
- Owner manual check (OD51-6): three workbooks in two common spreadsheet programs open without a repair prompt, have editable charts, and print landscape with repeated headers.

**Budgets** (targets, not yet measured; vm harness unless Chromium is named):
- page workbook ≤ 150 ms;
- PRiSM workbook (6 plots × 2,000 points) ≤ 600 ms;
- historian 1,000,000 cells ≤ 4 s / ≤ 300 MB peak (Chromium);
- the `xlsx-*` test files ≤ 20 s together.

**Risks.**
- A strict reader rejects a file. Mitigation: frozen orders, the whitelist test, the manual check.
- Very large historian exports. Mitigation: the default path is unchanged and the cap applies.

##### 5.1/L2 — Templates, run snapshots, verify, auto-report

**Templates.** `49-calc-reptpl.js` provides:
- `sanitizeExtra(src, out)`; `BUILTINS` (`wellintegrity`), pushed into `window.WTS_rtBuiltin` at load, idempotently;
- `sanitizePageDefault(obj, ids)`; `applyBlocks(sections, blocks)`; `pageTemplate(route)`;
- `library` (≤ 30, `WTS_lsSet`);
- picker fragments: block chooser listing a page's captured section titles, scope / page, orientation, chart mode, "Keep on this device".

The v51-tpl patch:
- `_rtSanitize` → `sanitizeExtra` before its return.
- `_rtLoad` keeps the sanitised `pageDefault`; `_rtSave` writes it when non-empty.
- `const RT_BUILTIN` end → `window.WTS_rtBuiltin = RT_BUILTIN;`.
- `RT_TYPES.runsnap = 'Run snapshot'`.
- `_rtBuild` → `applyBlocks` when `s.blocks` is set.
- Host PDF / PNG / .docx page exports apply `pageDefault[route]`. The Workbook export applies it itself, so neither patch depends on the other.
- Picker rows: ".xlsx workbook", "Build the report when the run finishes", "Keep on this device".
- The Check-report ".xlsx" branch (R0-C2).

`all` / `daily` / `final` and every v1 template give byte-identical HTML.

**Run snapshot.** `49-calc-runsnap.js` holds:
- the pure-JS SHA-256 (FIPS 180-4);
- `build` per C51-5, synchronous, including the fingerprint;
- `keep` / `list` / `clear` on `WTS_store`, with the caps and the clearing listeners (`wts:project-new`, the well-delete event of 29-multiwell);
- the project module `runs` (last 5 per well, ≤ 150 kB);
- `WTS_audit.append({kind:'report', route, text:'<format> exported, run <hash8>'})` (no names, O7).

For Build-up, `refs` link to the existing `PRiSM_autoInterp` result records, so no parallel record is made.

Exports that carry the snapshot:
- The workbook `Run snapshot` sheet, always:
  - rows `format`, `version`, `app`, `exported`, `route`, `well`, `unit system`, `template`, `grid version`, `hash inputs`, `hash outputs`, `hash methods`, `hash shown`, `hash run`, `fingerprint`, `note`;
  - a methods table `Key | Status | Label | Source`;
  - then the full RUNSNAP as exact `JSON.stringify` text in column B, rows `json 1/n` …, in chunks of ≤ 32,000 characters.
- The .docx appendix and the PDF section, only with a template `runsnap` section.
- JSON, only with `wtspref_report_runsnap_json`.

`note` = "Edit detection only: shows whether the values changed since export. Not a signature."

**Verify** (extends the 5.0 Check-report dialog). An .xlsx file goes to `verifyWorkbook(bytes)`:
1. `WTS_xlsx.read`: stored → native. Deflated → `DecompressionStream`, else the library reader (`VIA_LIBRARY`). The answer is `unreadable` only when the library cannot load (web offline): "Open the original export, or try again online."
2. No `Run snapshot` sheet or no JSON rows → `no-snapshot`.
3. Reassemble and parse the JSON. Recompute `inputs` / `outputs` / `methods` / `run` with canon, and `shown` over `JSON.stringify(parsed.shown)` (insertion order and number text round-trip exactly). Any difference → `changed` with `hashMismatch`.
4. Regenerate the value grid with `WTS_xlsx.grid(fromReportModel(snap.shown, {charts: snap.grid.charts, blocks: snap.grid.blocks}), {gridV: snap.grid.v})` and compare it with the read grid over Summary / Inputs / Results / T* / C*. Text must match after trimming; numbers within 1e-12 relative. Styles, widths, charts and extra sheets are ignored. The first 20 differences are named (`Results!D7 was 1117.2, now 1118`).
5. Otherwise `unchanged`: "Values unchanged since export (run <hash8>)."

Not detected: a cell edited **and** the JSON edited the same way **and** every hash recomputed. The dialog note and the known limitations say so.

**Auto-report.** A listener on `wts:job-done`, registered at load (idempotent):
1. Pref off for the route or kind → nothing.
2. On the route's page with its root mounted: `WTS_snapshotNow()` (not for `prism`), then `WTS_reportModel.page({route, charts:true, units:true, series:true})`. For `prism` this is `PRiSM_reportModel()`, including the DFIT blocks. Then apply the template, `build` and `keep`. Off the page: `WTS_reportModel.stored(route)` (no charts); for `prism`, `PRiSM_reportModel()` (PRiSM state is global).
3. It shows an inline banner `<div class="rp-skip" data-rp-nosnap id="wts_autorep">✓ Report ready — <Download workbook> <Download PDF> <Dismiss></div>` at the top of the page root. It is not a fixed overlay, so no iOS safe-area rule is needed.
4. Mode `download` (web only) uses the anchor fallback of `saveBlobWithDialog`. If the browser blocks it, the banner stays.
5. A new event replaces the banner. No timer is created.

**Tests (≈ 42).**

`reptpl` (12):
- v1 byte identity; v2 round trip / unknown fields dropped;
- blocks include / exclude; page template applied;
- `wellintegrity` order (F7);
- `all` / `daily` / `final` = 5.0;
- `pageDefault` in the project file and surviving `_rtSave`; no `pageDefault` → the same stored bytes;
- `wellintegrity` can be the Quick Report default; `_jobReportParts` does not turn it into `utmp`;
- the library is ≤ 30 and not in the project; the sanitiser rejects bad routes / titles.

`runsnap` (12):
- SHA-256 vectors (F1), equal to `crypto.subtle`;
- canon through 53; toy hashes (F8);
- Imperial ↔ Metric and comma on / off → equal `inputs` / `outputs` / `run`, including a page with an amber verdict;
- envelope not hashed;
- `fingerprint` = `WTS_report.fingerprint().hex16`;
- caps (a 21st snapshot drops the oldest; > 60 kB drops `shown`);
- project copy = last 5 / ≤ 150 kB; module absent when empty + L6 round trip;
- cleared on `wts:project-new` and well delete;
- a cloud save of a project with full snapshots stays under the body cap (server fake);
- Build-up `refs` in `run`.

`verify` (10):
- unchanged; one edited cell → `changed` + the cell; edited JSON → `hashMismatch`;
- a consistent 6-s.f.-invisible edit (cell + JSON 116189.4567 → 116189.4) → `changed` via `hashes.shown`;
- `no-snapshot`;
- deflated re-save via `DecompressionStream`; via the library stub when absent;
- a `_x000D_`-escaped shared string decoded;
- a v1 grid still verifies after a fake `GRID[2]` is registered;
- JSON export; V-PREC (`116,189.4567 Mscf/d` → `unchanged`).

`autoreport` (8):
- each emitter fires once with the C51-6 detail;
- never on cancel, including the synchronous fallback;
- the envelope bean job → no emit; the table export → no emit;
- pref off → nothing;
- keep mode → banner (rp-skip);
- DFIT fixture → a non-empty model from `PRiSM_reportModel`;
- off the page after L6 `migrate()` → stored model through `WTS_reportModel.stored`;
- no pending timer.

**Gates.**
- `wellperf-*`, `welldyn-*`, `buildup-*`, `dfit-*` unchanged; welldyn G1–G7 unchanged.
- `report-snapshots`, `report-v5`, `audit`, and the project / multi-well / cloud tests green.
- `v5-patches` (3 fixed + 2 both orders); `node server/test/run.js` (no server change).

**Budgets** (targets, not yet measured):
- snapshot ≤ 50 ms per page;
- SHA-256 ≥ 20 MB/s (Chromium);
- verify of 1 MB ≤ 300 ms;
- auto-report at a Well Dynamics run end ≤ 400 ms.

**Risks.**
- Wording read as certification. Mitigation: the D4 text and a review item.
- An older app drops the v2 fields. Acceptable; the picker says so.
- Store growth. Mitigation: the caps and the clearing.
- A 5.0 job path that bypasses `_drive`. Mitigation: R0-C6.

---

#### 5.1-5 Wave 0 (lead) and re-checks on the shipped 5.0 tree

Wave 0:
- OD51-1 answered;
- write and hash-pin `_v5x-51-shapes.js`;
- stubs for the four files (`NOT_BUILT`, `__V5_STUBS`);
- `v5-patches` / `v5-names` entries;
- 4 stub-aware smoke checks;
- copy 65's `zip` / `crc32` into `tests/_zip65-v50.js` (frozen).

| Re-check | What | Fallback |
|---|---|---|
| R0-C1 | Name / shape of the 5.0 L7 job-level report model | `WTS_reportModel.job` from `_jobReportParts` + snapshot models |
| R0-C2 | Anchor / API of the 5.0 "Check report" dialog | A "Check a workbook" button beside it |
| R0-C3 | The 5.0 result-table .xlsx call site, and the date `WTS_docx` passes | Redirect there (OD51-1 only); the delegate passes the same date |
| R0-C4 | `WTS_report.canon(model)` and the R-FP byte rule exported by L7 | The patch exposes L7's internal builder (one line) |
| R0-C5 | `WTS_methods.list({usedBy})` | Filter the full list |
| R0-C6 | Whether L5 moved Studies / Well Dynamics runs to `PRiSM_runAsync` outside `_drive` | The emit moves to that callback (same file, one line) |
| R0-C8 | Title of the 5.0 L5 integrity card | The test reads it from 5.0 at run time; fallback = the whole `wellperf` results |
| R0-C9 | `WTS_store` accepts area `run`; `usage().byArea` counts it; `payload()` does not mirror it | `runSnap` stores under the area `snap` with prefix `run.` (kept out of the mirror by the module) |
| R0-C10 | 5.0-inserted `RT_TYPES` text / Check-report markup used as v51-tpl anchors | Anchor on the 4.7 text before the 5.0 insertions |
| R0-C11 | Canvases drawn by both `drawLineChart` and another renderer (grep at Wave 0) | Ids go into `XLSX_SERIES_EXCLUDE` (picture) |

(R0-C7 of the draft is dropped: `PRISM_AXES` is now design, F11.)

#### 5.1-6 D17 / method table

| Item | Method | Status | Pinned by |
|---|---|---|---|
| SHA-256 | Secure Hash Standard, FIPS 180-4 (2015) | Standard test vectors; not an engineering method, no register entry | runsnap (F1) |
| CRC-32 | ISO-HDLC CRC-32 (reflected 0xEDB88320) | Check value "123456789" → 0xCBF43926 | zip-shared |
| .xlsx / chart parts | ISO/IEC 29500 (open XML file formats) | File format; structural tests + manual check | xlsx-* |
| Number / unit split | 4.7 `_resNumUnit` + `WTS_numFormat.parse` | Unchanged | xlsx-page |
| Engineering numbers | The page's own engine; its register status is copied | Unchanged | runsnap |

No engineering default is added or changed, and nothing is registered in `WTS_methods`.

#### 5.1-7 Fixture worked numbers (`_v5x-51-shapes.js`)

All digests were computed with node (and re-checked by the critic).

**F1 SHA-256:**
- `""` → `e3b0c442…7852b855`
- `"abc"` → `ba7816bf…f20015ad`
- 1,000,000 × `"a"` → `cdc76e5c…c7112cd0`
- Full values are in the fixture.

**F2 CRC-32:** `"123456789"` → `0xCBF43926`; `"hello"` → `0x3610A686`.

**F2b stored ZIP**, `a.txt` = `hello`:
- Size 22 + (30+5+5) + (46+5) = **113**.
- Default profile SHA `70c7e2fa…21020cc6`.
- 65 profile with `new Date(2026,8,30,12,34,56)`:
  - dosTime 12·2048 + 34·32 + 28 = **25,692**;
  - dosDate 46·512 + 9·32 + 30 = **23,870**;
  - attributes 0o644 → `0x81A40000`, 0o755 → `0x81ED0000`;
  - SHA `3806c0aa…d551603a`.
- 1980 stamp: date **33**, time **0**.

**F3 column letters:** 1 A; 26 Z; 27 AA; 52 AZ; 53 BA; 702 ZZ; 703 AAA; 16,384 XFD.

**F4 limits:**
- ⌊2,000,000/11⌋ = **181,818** native historian rows.
- ⌈70,001/32,000⌉ = **3** JSON chunks.
- Decimation, stride = max(1, ⌈(n−1)/4,999⌉), last point kept:
  - n = 12,000: ⌈11,999/4,999⌉ = 3 → 4,000 + last = **4,001**;
  - n = 10,000: ⌈9,999/4,999⌉ = 3 → indices 0…9,999 step 3 = **3,334** (the last point is index 9,999 itself);
  - n = 5,000 → stride 1 → **5,000**;
  - n = 5,001 → stride 2 → **2,501**;
  - worst case over n ≤ 60,000 = **5,000** (brute force).
- Picture 1,200 × 600 → 600 × 300 px → **5,715,000 × 2,857,500 EMU**.

**F5 styles (cellXfs → numFmt):**

| xf | Use | numFmt |
|---|---|---|
| 0 | General | — |
| 1 | header | — |
| 2 | dp0 | 3 `#,##0` |
| 3 | dp1 | 164 `#,##0.0` |
| 4 | dp2 | 4 `#,##0.00` |
| 5 | dp3 | 165 `#,##0.000` |
| 6 | dp4 | 166 `#,##0.0000` |
| 7 | dp5 | 167 `#,##0.00000` |
| 8 | dp6 | 168 `#,##0.000000` |
| 9 | title | — |
| 10 | dp0 ungrouped | 1 `0` |
| 11 | dp1 ungrouped | 169 `0.0` |
| 12 | dp2 ungrouped | 2 `0.00` |
| 13 | dp3 ungrouped | 170 `0.000` |
| 14 | dp4 ungrouped | 171 `0.0000` |
| 15 | dp5 ungrouped | 172 `0.00000` |
| 16 | dp6 ungrouped | 173 `0.000000` |

Worked:
- `1,117.2 STB/d` → grouped, 1 dp → `s="3"`, `E2` = `STB/d`.
- `1.0025` → no group mark, 4 dp → `s="14"`. Grouping does not matter below 1,000, but the rule is applied literally: the draft's `s="6"` becomes `s="14"`.
- `2026` → `s="10"`.
- Column B width max(8, 16+2) = **18**.

**F6 chart refs.** IPR and VLP, 25 points each, on `C1 System plot`, rows 2–26:
- IPR: x `'C1 System plot'!$A$2:$A$26`, y `$B$2:$B$26`, name `$B$1`.
- VLP: x `$C$2:$C$26`, y `$D$2:$D$26`, name `$D$1`.
- Anchor from column 2·2+1 = 5 (F), row 0, to column 15, row 20.

**F7 `wellintegrity`** ("Well Integrity Check", order frozen):
1. client
2. pages `casing` "Casing and tubing"
3. pages `wellperf` "Annulus pressure limits" (`blocks.include` = the L5 card title, read at run time, R0-C8)
4. pages `pipelife` "Pipe service life"
5. pages `liquidline` "Liquid line / relief"
6. pages `esdhi`, `esdlo` "ESD pilots"
7. signoff
8. runsnap

**F8 toy run snapshot** (canon = the shipped 53):
- inputs → `e1b3cffa…d2ba8771`
- outputs → `288776a5…899e29a4`
- methods → `3929fea0…c06a74`
- run → `9eac01e4…fdff1ea7`. The run object has `warnings:[]` and no `refs`, so the value is unchanged by the code-only warnings rule.
- Canon cases:
  - `{route:'aga3', b:[1.5,'x'], a:-0, z:NaN}` → `{"a":0,"b":[1.5,"x"],"route":"aga3","z":null}` → `2d7dc8fa…d3734484e5`;
  - `{x:1.23456789}` → `{"x":1.23457}`;
  - `{number:116189.4567}` → `{"number":116189}`. This is why `hashes.shown` uses the exact JSON.

**F9 part list** for one table + one chart + snapshot = **17 parts**:
- 7 fixed;
- `sheet1`–`sheet6` (Summary, Inputs, Results, T1, C1, Run snapshot);
- `xl/worksheets/_rels/sheet5.xml.rels`;
- `drawing1` + its rels;
- `chart1`.

**F10 store key:** `run/w1.20261204T101500Z.oilgas` (id 26 characters ≤ 64; L6 regex).

**F11 `PRISM_AXES`** (registry keys, 04 l. 1184–1199): `bourdet` log/log; `mdh` log/lin; `horner` log/lin; `rateSemi` lin/log; `rateLog` log/log; `typeCurve` log/log; `cartesian`, `sqrt`, `quarter`, `spherical`, `sandface`, `superposition`, `rateCart`, `rateCum`, `lossRatio` lin/lin; other `kind:'loglog'` → log/log.

#### 5.1-8 Tests and gates (release)

≈ **+79** acceptance tests (5.1/L1 ≈ 37: 8 + 12 + 9 + 6 + 2; 5.1/L2 ≈ 42: 12 + 12 + 10 + 8) and 4 smoke checks. The release gates are the 5.0 §5.5 gates, plus:
- `v5-patches` (3 + 2);
- `help-shots --check` / `build-user-guide --check`;
- the owner workbook check (OD51-6);
- `wts-calc-golden --check --time` and `wts-sim-perf` unchanged;
- `node server/test/run.js`;
- the `acct-hash.js` value unchanged (no ACCT edit).

#### 5.1-9 Help need (owner cap decision OD51-2)

No screenshots. Text:
- one "How do I… export a workbook, choose blocks in a template and check a report" task in `48-calc-help-start.js`: ≈ 650 B raw / ≈ 290 B gzip;
- three sentences in the overview guide's export section: ≈ 420 B raw / ≈ 190 B gzip.

Total **≈ 1,070 B raw / ≈ 480 B gzip (estimate)**, to be measured at Wave 0 against the caps left by 5.0. The release-notes entry stays ≤ 400 B, so the re-taken release-notes shots fit the image cap. If the raise is declined: fund the text by trimming (5.0 §7 method), or ship on-page hints only.

#### 5.1-10 Owner decisions (default the lanes build with)

| # | Decision | Default |
|---|---|---|
| OD51-1 | Our .xlsx writer replaces the library for the 5.0 result-table export (supersedes V5-D6 / L7-XLSX). **Blocking, before Wave 0** | **Yes**. If no: 5.0 path kept, `WTS_xlsx` only for the new buttons |
| OD51-2 | Help caps for 5.1 | Raise by the measured need (≈ 1.1 kB raw / 0.5 kB gzip), no shots |
| OD51-3 | Auto-report default | Off per route; "keep"; download opt-in, web only; wellperf kinds study / screen / wells |
| OD51-4 | Snapshot in .docx / PDF / JSON | Template `runsnap` section for .docx / PDF; device option for JSON; always in .xlsx |
| OD51-5 | 68's account-export zip onto `WTS_zip` | Not in 5.1 (published account-code hash); next accounts release |
| OD51-6 | Manual check of workbooks in two common spreadsheet programs | Owner, three sample files |
| OD51-7 | Snapshot retention | Device: 20 per well / 400 kB; project: last 5 per well, ≤ 150 kB |
| OD51-8 | Historian native writer as the default | No in 5.1 (opt-in); revisit in 5.1.x |

#### 5.1-11 Version checklist

- `RELEASE_NOTES` 5.1: both platforms; auto-download item `platform:'web'`; no product names.
- MARKETING_VERSION / VERSION_BASE 5.1.
- CLAUDE.md:
  - rows for the four files and the two patches;
  - shared engines `WTS_zip`, `WTS_xlsx`, `WTS_reportTpl`, `WTS_runSnap`, `PRiSM_reportModel`;
  - V5-D6 superseded (OD51-1);
  - known limitations:
    - no number caches in chart parts;
    - SVG diagrams not in workbooks;
    - Verify on a re-saved file needs `DecompressionStream` or the library (online on the web);
    - a consistent edit of cell + JSON + all hashes is not detected;
    - 68's zip not merged;
    - native charts only for `drawLineChart` and PRiSM registry plots;
    - historian native writer opt-in;
  - test counts.
- PROJECT-NOTES 5.1.

#### 5.1-12 Records

##### Wave 0 (lead, 2026-12-05, branch `v51/w0` from `43a11ca` = 5.0 as merged)

Owner decisions: OD51-1 … OD51-8 are taken at their defaults (§5.1-10). OD51-1 = yes, so 5.1/L1 redirects the 5.0 result-table .xlsx
(host `__v5ExportXLSX`, exposed as `WTS_report.exportXLSX`) to `WTS_xlsx` through the v51-xlsx patch, and `SUPERSEDES['L7-XLSX']` applies.

Delivered:
- Stubs `40-calc-zip.js` (`WTS_zip`), `49-calc-xlsx.js` (`WTS_xlsx`), `49-calc-reptpl.js` (`WTS_reportTpl`) and `49-calc-runsnap.js` (`WTS_runSnap`), in
  the 5.0 pattern: every function answers `{ok:false, code:'NOT_BUILT'}` (a Promise of it for `read`, `keep` and `verifyWorkbook`), each name is in
  `window.__V5_STUBS`. The reptpl stub pushes nothing into `RT_BUILTIN`; the runsnap stub registers no project module and no listener.
- Patch skeletons `v51-xlsx-host-patch.js` (markers `/* v51-xlsx-host-patch:Xn */`) and `v51-tpl-host-patch.js` (`/* v51-tpl-host-patch:Tn */`), with
  empty `EDITS` and the help-host-patch API. The harness `HOST_PATCH_ORDER` gains `'v51-xlsx', 'v51-tpl'` after `'v5-calc'`. Every existing
  caller names its patches explicitly; none applies the whole list, so the addition is a no-op for them.
- Harness hooks for the workbook lanes (probed first). The vm window has `crypto.subtle`, `TextEncoder` / `TextDecoder` and `Blob`. It has no
  `DecompressionStream`, `Response` or `Blob.stream()`, and its `Blob` decodes every part as UTF-8, so a ZIP did not survive a Blob round trip
  (6 binary bytes became size 12). New options:
  - `loadApp({blob:'binary'})`: a byte-exact `Blob` / `File` (`arrayBuffer`, `size`, `slice` by byte, `stream()`), plus `app.downloads[i].bytes`.
  - `loadApp({streams:'node'})`: Node's `DecompressionStream`, `CompressionStream`, `Response` and `ReadableStream`; implies `blob:'binary'`.
    `globals:{DecompressionStream: undefined}` takes one away again.
  Both are opt-in, and the default app is unchanged. The recording canvas's `toDataURL` returns an empty PNG data URL; picture tests set
  `canvas.toDataURL` or `__h2oilSnapshot` to a fixed PNG, so no hook is needed for that.
- Frozen identity copy `tests/_zip65-v50.js`: 65's `utf8` (l. 165–171), `crc32` and `zip` (l. 348–388), byte for byte as shipped in 5.0.
- Tests: `v5-shapes` V5S6 (pins) and V5S7 (namespaces; frozen zip = shipped 65 zip = F2 / F2b digests), `v5-patches` V5P4 (the v51 pair in
  both orders after the five fixed patches, idempotent, unique markers, anchors once and disjoint, API, dry run, harness hook), and
  `v5-names` FILES (every new 5.1 file in §2.2), and `v5-patches` V5P5 (the two harness hooks). Smoke: four stub-aware checks, one per namespace (351 → 355). Round 9 rebuilt, www synced.
- `tests/int-v5.test.js` IV1 ("no Wave-0 stub left") is red on the Wave-0 branch **by design**. It goes green when both lanes have replaced
  their stubs; it is part of the 5.1 release gate and is not exempted. No other test reads the stub list beyond its own namespace.

Fixture `_v5x-51-shapes.js`: **`v5x-51-2` → `v5x-51-3`**, SHA-256 (LF) `84717730c64f31c1386aa5cecfc793e9eb7c438cb6feae8978b0ab5bf8203842`. The
frozen copy `_zip65-v50.js` has SHA-256 `3005eb14b0db4ef4e684220981dfe9752b0316dc1704d1bb31409314bba68375`. Both are pinned in `v5-shapes.test.js`.
XR-9 now names `v5x-51-3`.

Every numeric value of the fixture was recomputed on the shipped tree and holds:
- F1 and F2: node crypto.
- F2b: 113 bytes; both profiles' SHA-256 values; dosTime 25,692 and dosDate 23,870; attributes `0x81A40000` / `0x81ED0000`. The 65 profile
  equals the bytes of the shipped `WTS_modbusBridgeSetup.zip`.
- F3 and F4: decimation 4,001 / 3,334 / 5,000 / 2,501; worst case 5,000 by brute force; 181,818 rows; 3 chunks; 5,715,000 × 2,857,500 EMU.
- F8: all four hashes and the canon cases, run with the shipped 53 `PRiSM_autoInterp.canon`.
- F10: well ids are `w<1–6 digits>` (29 `ID_RE`), so the longest key id is ≤ 57 characters.
- The historian long layout has 11 columns.
- The cloud body cap is 512 kB (server/core/http.js l. 17).

Corrections (each proven on the shipped tree):

| # | Fixture key | Was | Now | Why |
|---|---|---|---|---|
| C1 | `ZIP.lines65.zip` | `'357-387'` | `'357-388'` | 65's `zip` closes at l. 388 (`packageZip` starts at l. 389) |
| C2 | `INTEGRITY` | `{id, title, sections}` | `+ name: 'Well Integrity Check', builtin: true` | Every `RT_BUILTIN` reader uses `tpl.name`: the picker, the `_jobReportParts` / `__v5JobModel` subtitles and the "Nothing captured yet" alert. `builtin:true` is set on every shipped built-in. Without them, a pushed built-in reads "undefined" |
| C3 | `INTEGRITY.sections[2].blocks.include` | a placeholder ("read at run time, R0-C8") | `['Annulus pressure limits (screening)', 'Annulus limits at surface — screening — not a design certification']`, plus `includeFrom` | R0-C8 run in the harness on the shipped wellperf page (below); the tests still read `WTS_wp_integrity.LABEL` at run time |
| C4 | `XLSX_SERIES_EXCLUDE` (new) | — | `{patterns:['^bu_ch_'], flags:'i'}` | R0-C11 (below) |

Re-checks R0-C1 … R0-C11 on the shipped 5.0 tree:

| Re-check | Result | Consequence for the lanes |
|---|---|---|
| R0-C1 | **Pass, with a different shape.** The 5.0 job-level model is host `__v5JobModel(opts)`, exposed as `WTS_report.jobModel({template, canonical})`. It returns `{format:'wts-report-model', v:1, kind:'job', template:{id, name}, title, subtitle, client, date, ctx, empty, sections:[{type, page?, part, title, items, kind?, ctx?}], run}`, with flat sections rather than per-page models. Page models: `WTS_report.pageModel()` (as shown, with `ctx` and `run`) and `WTS_report.canonicalModel(route?)` (active page only) | `WTS_reportModel.job` = `WTS_report.jobModel`; no host anchor needed. `fromReportModel` handles `sections` (job), `inputs` / `results` (page) and `format:'prism'` |
| R0-C2 | **Pass.** Dialog: `WTS_report.openDialog('check', tpl)`; text: `WTS_report.check(text)`; file: `WTS_report.checkFile(file)` → host `__v5CheckFile`. That function reads a ZIP's `word/footer*.xml` through `WTS_report.readZipText`, which handles stored and deflated entries (`DecompressionStream`). The file input is `accept=".docx,.html,.htm,.txt,.pdf"` | v51-tpl anchors on `__v5CheckFile` (the `0x50 0x4b` line) and on the accept list; both are 5.0-inserted text, already applied in the host. `readZipText` overlaps `WTS_zip.read`; the host reader is left as it is (no 5.0 edit), and the .xlsx branch goes to `WTS_runSnap.verifyWorkbook` |
| R0-C3 | **Pass.** The result-table .xlsx is `__v5ExportXLSX(scope)`: `PRiSM_loadXLSX`, `__v5Tables(m)`, an `Info` sheet with the fingerprint, and the journal line `.xlsx exported, fingerprint …`. It is reached from the dialog (`pagexlsx`) and the template picker (`v5xlsx`). `WTS_docx` gets no `date` from `__v5ExportDocx`, so `buildParts` takes `new Date()`, and the bytes come from `WTS_modbusBridgeSetup.zip(entries, date)` with `mode 420` | The OD51-1 redirect is a v51-xlsx edit inside `__v5ExportXLSX`. The docx delegate `WTS_zip.write(entries, {date: p.date, unix:true})` gives the same bytes (zip-shared) |
| R0-C4 | **Pass, with a different shape.** `WTS_report.canon(m)` returns the canonical **string** `PRiSM_autoInterp.canon(__v5Proj(m), 'inputs')`, not model sections. `__v5Proj` drops charts and pictures, volatile columns and sign-off sections. 5.0 also exports `WTS_report.sha256` (a synchronous pure-JS SHA-256 over UTF-8), `fingerprint(m)` (async) and `fingerprintSync(m)`. With `crypto.subtle`: `{hex16, full, algo:'sha256'}`. Without: the labelled `hash16` fallback. The vm harness has `crypto.subtle` | `canon.inputs` / `canon.outputs` = `JSON.parse(WTS_report.canon(model))` `.inputs` / `.results` (page) or `.sections` (job). Re-canonicalising that parse gives the same string. `fingerprint` = `WTS_report.fingerprintSync(model).hex16`. Run in the harness on `oilgas`: the parsed keys are client, ctx, inputs, kind, notes, results, subtitle and title, and re-canonicalising the parse gives the same string. `WTS_runSnap.sha256` must equal `WTS_report.sha256` on strings (test); it also takes bytes, and may delegate strings to the host when that is present. One definition, no second canonicaliser. The fallback (a patch exposing the builder) is not needed |
| R0-C5 | **Fails.** `WTS_methods.list(filter)` ignores `usedBy`: it filters only module, status, kind, from and isDefault, so the harness returns 157 entries with or without `{usedBy:'aga3'}`. `badge(key).label` is "verified against a published example" for `verified` and the provisional label otherwise (including `assumption`). `source` is on the list entries, not on the badge | **Fallback:** `methods` = `WTS_methods.list().filter(e => e.usedBy.indexOf(route) !== -1)`, mapped to `{key, status, label: badge(key).label, source: e.source}`. The host `__v5Run` (5.0) passes `usedBy` too and therefore lists every entry. That is a 5.0 behaviour, recorded here; 5.1 does not change it, and the snapshot does not use `model.run.methods` |
| R0-C6 | **Pass.** No Studies, screening, all-wells or Well Dynamics run moved to `PRiSM_runAsync` (its callers are 05 `lm`, 13 `automatch` and 17 `deconv`). wellperf hands `_drive` out twice: as `p.drive: _drive` (l. 4248, ext context) and as the four-argument wrapper `w.drive` (l. 4255) | The `kind` argument must pass through **both**. Emit points stay in `_drive`, buildup `.then`, DFIT `done` and welldyn `_pause('end')` |
| R0-C8 | **Pass (run, not grepped).** Run in the harness on wellperf step ① with an annulus entered. The collected page model and the stored `wts_report_snapshots.wellperf` both carry the input section "Annulus pressure limits (screening)" and the result section "Annulus limits at surface — screening — not a design certification". The card's `data-no-persist` does not keep it out of the report | Fixture C3 |
| R0-C9 | **Pass (run with `idb:'fake'`).** `put('run/w1.20261204T101500Z.oilgas')` → `{ok, engine:'idb'}`; `usage().byArea.run` counts it; `getSync` reads it; `WTS_project.payload()` does not carry it (modules `wts, pvt, prism, storage`). The store's header comment already names area `run` (areas are not whitelisted) | No fallback |
| R0-C10 | **Pass, with a different anchor.** The last 5.0 entry in `RT_TYPES` is `prismExtra: 'PRiSM additions'`; `signoff` is not last. `RT_BUILTIN` is `const` (l. 3757–3788); template sections render through `_rtBuild` / `__v5JobModel` via the host `__V5_RT` table (`readings`, `periods`, `uncert`, `objectives`, `samples`, `quality`, `signoff`, `prismExtra`). `_rtSanitize` accepts page keys `/^[a-z][a-z0-9_]{0,31}$/` | v51-tpl anchors `RT_TYPES.runsnap` after `prismExtra: 'PRiSM additions'`. A `runsnap` section needs an `__V5_RT.runsnap` entry (host table, so a v51-tpl edit), or it is skipped |
| R0-C11 | **One family qualifies.** No host page calls `drawLineChart`; its callers are 11 plug-in files: 41, 42, 45, 46, buildup-plot, cheminj, chokeperf, dispersion, flowline, lineheat and scale. flareghg, buildup and gaslift only name it in comments, against the "14 plug-in files" of §5.1-1. The Build-up `trend()` (49-calc-buildup-plot.js), used by every `bu_ch_*` canvas except the log-log `bu_ch_ll*` (own renderer, no series), calls `drawLineChart` with blank labels, then draws its own legend, open circles (excluded tests) and p* range bars on top. The other ten callers draw nothing on the canvas after their call. Every Build-up review-model chart id is `bu_ch_*` (`_chart('bu_ch_j' | 'k' | 'll' | 'ov' | 'pi' | 'pwf' | 'rate' | 'skin' | 'sl')` in 49-calc-buildup-review.js, plus per-test `_B<n>` suffixes) | Fixture C4: `^bu_ch_` → picture. The `__wtsSeries` stash anchors on the `__chartSummary(canvas, datasets, opts);` call inside `drawLineChart` (l. 2468), not inside `__chartSummary`, which returns early when the author set a label |

Other differences between the plan and the shipped tree:
- **Unit independence of the snapshot hashes (C51-5, runsnap test).** 5.0 re-collects canonically (Imperial, point decimal) only the active
  page, and only where a context switch re-runs its results at once. `__V5_CANON_ASIS` (wellperf, welldyn, buildup, historian, modbus, wellos,
  wts, prism, dca, pta), `_REPORT_SKIP` pages and host pages outside `__UNIT_RECALC` are taken as shown, tagged with `ctx`. Their collected
  text is in display units, so their `inputs` / `outputs` / `run` hashes differ between Imperial and Metric. In the page projection `ctx` is a
  top-level key, outside `inputs` / `results`. This was run in the harness: on wellperf both sections differ, while `oilgas` (a
  `__UNIT_RECALC` page, like `aga3`) gives the same `inputs`, `outputs` and whole string in Imperial and Metric. The "Imperial ↔ Metric and comma
  on / off → equal hashes" claim is therefore scoped to canonically re-collected routes (registry calculators, `__UNIT_RECALC` host pages,
  the Round-5 pages); the test uses such a route (for example `oilgas` or `aga3`). The four auto-report routes (welldyn, wellperf, buildup,
  prism) are hashed as shown, with `ctx` recorded. This is stated, not chased, in 5.1/L2.
- **`model.run` exists in 5.0** (`__v5Run`: app, at, scope, unitSystem, decimalComma, methods, warnings; `WTS_report.runFields(m)` adds the
  fingerprint). Its warnings are display text from ⚠ / ✗ notes, and its methods are unfiltered (R0-C5). The snapshot takes `app`, `at` and the
  context from it, and builds `methods` / `warnings` per C51-5.
- **There is no well-delete event.** `WTS_wells.remove(id)` emits only `wts:well-changed` `{id: <active>, list}`. `WTS_runSnap` clears
  `run/<id>.*` for every well id that is no longer in `detail.list`; there is no edit to 29.
- **F11 `PRISM_AXES` is unchanged.** The 35 registry entries `rnp`, `blasingame`, `ag`, `declineD` (log / log) and `declineB` (log / lin) carry
  no `kind`, but 36 `_plotSpecs` never emits them: the report plots are `bourdet`, `mdh` | `horner` | `superposition` and `cartesian` (rate:
  `rateSemi`, `rateCum`), and mode-extension plots are pictures. A later release that reports them adds the axes in its own fixture.
- **Line drift** (anchor by function name; informational): wellperf `_drive` l. 2906 (plan 2820) with the synchronous fallback at l. 2917;
  buildup analysis `.then` l. 1730; DFIT `done` / `_nAnalyse++` l. 637; welldyn `_pause` l. 314 (`'end'` at l. 345); 36 `PRiSM_reportData` /
  `PRiSM_reportResults` l. 2195–2196; historian `exportXLSX` l. 2169; host `#exportBtns` l. 977, `drawLineChart` l. 2399, `_chartItem` l. 2982,
  `collectPageReport` l. 3038, `_REPORT_SKIP` l. 3667, `RT_TYPES` l. 3743, `_jobReportParts` l. 4052, `_resNumUnit` l. 4938 / `_resultsData` l. 4947.
- **Help need, measured at Wave 0** (no cap change at Wave 0). The help files hold 392,300 B raw of the 392,500 cap (200 B left) and 136,095 B
  gzip of the 136,500 cap (405 B left). `48-calc-help-start.js` is at 22,199 / 22,200 and `48-calc-help-overview.js` at 9,997 / 10,000. The 5.1
  text (estimate ≈ 1,070 B raw / ≈ 480 B gzip, §5.1-9) does not fit in the headroom. Under OD51-2 (default: raise by the measured need), the
  integrator measures the written text and raises `SUM_CAP` / `GZIP_CAP` and the two per-file caps by exactly that amount, recorded in
  `help-content.test.js` and here.

Gates at Wave 0:
- `node --check` of the extracted main script; smoke 355 / 355.
- `accept-test --sources` for `v5-shapes.test.js` (7), `v5-patches.test.js` (5) and `v5-names.test.js` (1): all pass. `report-v5.test.js`,
  `docx.test.js` and `calc-registry.test.js` also pass.
- `int-v5.test.js`: 4 of 5 pass; IV1 is red by design (above).
- The hash pins of the 5.0 fixtures (V5S1) are unchanged.

##### 5.1/L1 — Workbook writer (lane, 2026-12-05, branch `v51/L1` from `v51/w0`)

Delivered (files owned by 5.1/L1 only):
- `40-calc-zip.js` `WTS_zip` (C51-1): 65's CRC-32 and stored writer byte for byte, plus `dos` / `unix` profiles, a central-directory
  reader with CRC check, `DecompressionStream('deflate-raw')` for method 8 (else `DEFLATE_UNAVAILABLE`), `ZIP_TOO_LARGE` (an Error with that
  code) for a part / archive ≥ 4 GiB or > 65,535 parts. 65 `zip` / `crc32` delegate (`WTS_zip.write(entries, {date: date || new Date(),
  unix:true})`) with the 5.0 bodies kept as the fallback; `49-calc-docx.js` prefers `WTS_zip` (same bytes, ZS8) and adds a "Run snapshot"
  appendix only with `docOpts.snapshot`.
- `49-calc-xlsx.js` `WTS_xlsx` (C51-2): the part list / order, styles (F5), worksheet order, chart-part whitelist and child orders of
  §5.1-4; `fromReportModel` for page models (with `model.data` = the host `_resultsData`), the 5.0 job model and `format:'prism'`; `GRID[1]`;
  `read` (inline / shared strings, `_xHHHH_` decoded, numbers, booleans; `VIA_LIBRARY` through `PRiSM_loadXLSX` when a part is deflated and
  the platform has no `DecompressionStream`); `exportPage` / `exportJob`; `snapshotRows` / `readSnapshot` (the Run snapshot sheet of the L2
  section: 16 rows, the methods table, `json i/n` chunks of 32,000 characters in column B); `PRISM_AXES` (F11), `LIMITS`, `SERIES_EXCLUDE`
  (fixture C4), `decimate`, `colName`, `sheetName`.
- `v51-xlsx-host-patch.js` (X1 – X6, never applied with `--apply` by the lane): X1 the Workbook button after JSON; X2 `WTS_resNumUnit`,
  `WTS_reportModel {page, job, stored, save}`, `exportPageXLSX`, `__v51Series` and the OD51-1 writer `__v51ResultTablesXLSX`; X3 the
  `canvas.__wtsSeries` stash beside the `__chartSummary` call; X4 `collectPageReport(root, {series:true})`; X5 `_resNumUnit(v, dc)`; X6 the
  OD51-1 redirect inside `__v5ExportXLSX` (the library path stays when `WTS_xlsx` is not built). Anchors are 4.7 host text except X6
  (5.0 v5-report text); all disjoint from v51-tpl's (V5P4 green in both orders).
- `36-report.js`: `PRiSM_reportModel(opts)` (sections of kv / table / note items + plots; built-in plots carry their series from
  `_plotPayload`, so the straight line and the model overlay are the drawn ones; mode-extension plots are PNG pictures through
  `_blockPlotURL`), `PRiSM_exportWorkbook(opts)` and the Tab-7 ".xlsx workbook" button (`#prism_report_xlsx`).
- `47-calc-historian.js`: `exportXLSX(o)` native path only with `o.writer === 'native'` or `wtspref_hist_xlsx_native === '1'` and ≤ 2,000,000
  cells (test override `_test.nativeCells`); the tick "Write without the library download" sits in the export card's rp-skip row.
- Tests (39 new: the planned 8 + 12 + 9 + 6 + 2, plus XW13 Verify path and XP7 DFIT model): `zip-shared`, `xlsx-writer`, `xlsx-charts`,
  `xlsx-page`, `historian-xlsx`. Every one fails
  on `v51/w0` (run in a detached worktree with only the test files copied) and passes on the lane. `report-v5` RV10 retargeted (reads
  `SUPERSEDES['L7-XLSX']`; library not called; same sheets and cells read back).

Numbers against the fixture (all asserted in the tests):
- F2 / F2b: CRC 0xCBF43926 / 0x3610A686; 113 bytes; default-profile and 65-profile SHA-256; dosTime 25,692, dosDate 23,870; 0x81A40000 /
  0x81ED0000; 1980 stamp date 33 / time 0. 65 `packageZip(new Date(2026,8,30,12,34,56))` = the frozen `_zip65-v50.js` writer over the same
  entries, and = 65 built without `WTS_zip`.
- F3 column letters; F4 decimation 4,001 / 3,334 / 5,000 / 2,501, worst case 5,000 (n ≤ 60,000); 181,818 rows; picture 1,200 × 600 →
  5,715,000 × 2,857,500 EMU. F5: `1,117.2 STB/d` → `<c r="D2" s="3"><v>1117.2</v></c>` and E2 `STB/d`; `1.0025` → s 14; `2026` → s 10;
  column B width 18. F6 refs and anchor F1 → col 15 / row 20. F9: the 17 parts in order. F11 axes.
- Byte stability: a fixed `now` gives the same bytes under TZ UTC, Asia/Tokyo and America/Los_Angeles (the DOS stamp is built from the UTC
  parts of `now`; `WTS_xlsx` never passes `date` to `WTS_zip`).
- Independent reader: the bundled spreadsheet library (ios-additions/libs) reads our workbooks to the same values as `grid(book)`; its
  compressed re-save reads back through `DecompressionStream` and through `VIA_LIBRARY` to the same values, and `readSnapshot` reassembles the
  exact snapshot JSON from the re-saved file.
- Budgets (measured, vm harness / node): page workbook 5 – 19 ms (aga3, gasdeliv, oilgas, wellperf; target ≤ 150 ms); PRiSM workbook 6 plots ×
  2 series × 2,000 points 35 ms (≤ 600 ms); 1,000,000 historian cells 1.1 s and ≈ 37 MB heap in node (the Chromium budget ≤ 4 s / ≤ 300 MB is
  not measured here); the five `xlsx-*` / zip / historian test files ≈ 15 s together (≤ 20 s).

Deviations and decisions (closest honest reading of the plan):
- **docx.test.js DX3** (5.0 L7, not in the lane's file list) removed only `WTS_modbusBridgeSetup` to provoke `MISSING_ENGINE`. With the
  plan's "WTS_docx calls WTS_zip first" the writer no longer misses it, so DX3 now removes both helpers (two lines, test intent unchanged).
- **Run snapshot sheet** is written by `WTS_xlsx.build` when `opts.snapshot` is given; the exports call `WTS_runSnap.build(model, {route,
  template, grid:{v:1, charts, blocks}})` at call time and write no snapshot while 5.1/L2's file is still the Wave-0 stub. `readSnapshot`
  is an extra helper for L2's Verify (not in C51-2).
- **Number / unit split** uses the host `_resNumUnit` (exposed as `WTS_resNumUnit`, X5 adds an explicit decimal-comma argument, absent = the
  current setting, so every existing caller is unchanged). `fromReportModel` passes the model's `ctx.decimalComma`, so a workbook rebuilt
  from a snapshot in another context gives the same grid. A composite cell ("15,56 °C / 101,56 kPa(a)") keeps Number empty (the host rule).
- **Page models** carry `data = _resultsData(model, page)`; Inputs / Results take number / unit from it, so the sheets equal
  `WTS_pageResults()` exactly (XP2). Job and PRiSM sections split kv items by `kind` ('input' → Inputs); a section is named
  "part — title".
- **Chart sheets** C sheets are one per chart item with a series or one per picture (picture sheets hold the title in A1 and the PNG at A2).
  On a log axis a non-positive x blanks the point and a non-positive y blanks the y cell; `c:crossesAt` = the decade below the other log
  axis' smallest positive value (1 when unknown). Series without a colour take the first unused colour of the 8-colour cycle.
- **Verify path (for 5.1/L2):** an empty text is an empty cell everywhere (writer, `GRID[1]`, reader), because spreadsheet programs drop empty
  cells on a re-save. A picture item always gets its C sheet (title in A1) and the PNG only when the item still has its data URL, so the
  snapshot's `shown` copy may drop `src` and the value grid does not change (XW13: grid of the JSON copy without `src` = `read()` of the bytes,
  native and after a compressed re-save). The v1 layout lives in `fromReportModel` as well as in `GRID[1]`: a later layout change must branch
  on `gridV` in both.
- **`_resNumUnit(v, dc)` callers:** the host's two existing calls (`_resultsData`, `_resultsCSV`) pass one argument; there is no callback use
  (`.map(_resNumUnit)`), so `dc` is undefined for them and nothing changes.
- **Font names** are left out of `styles.xml` (size and bold only), so no product name appears; readers use their default font.
- **OD51-1 result-table workbook** keeps 5.0's sheets and cell text (strings, as the 5.0 `aoa_to_sheet` wrote them), its `Info` sheet,
  return shape (+ `writer:'WTS_xlsx'`, `bytes`) and journal line. Its sheet names follow `WTS_xlsx`'s rule (strip, not the 5.0 space
  replacement).
- **Picture items in the harness**: `_chartItem` drops a blank canvas, and the recording canvas reads as blank, so the page tests give the
  canvases a `__h2oilSnapshot` PNG; nothing in the app changes for that.
- **Not done in the lane:** the owner check OD51-6 (three workbooks in two spreadsheet programs; please look at the font-less `styles.xml` too)
  is the owner's; the Quick Report picker button
  is 5.1/L2's (it calls `WTS_xlsx.exportJob({template})`, which saves through `WTS_reportModel.save`). `int-v5` IV1 stays red until L2
  replaces its two stubs (`WTS_reportTpl`, `WTS_runSnap`).

Gates (lane): `node --check` of the extracted main script; smoke 355 / 355; `accept-test --html` per file: the five new files, `report-v5`,
`docx`, `v5-shapes`, `v5-patches`, `v5-names`, `report-snapshots`, `platform-export`, `platform-csv`, `platform-reports`, `calc-report-tables`,
`wellperf-export`, `historian` (unedited), `modbus-bridge`, `modbus-bridge-install`, `modbus-bridge-exe`, `calc-registry`, `audit`,
`dfit-report`, `dfit-ui`, `dfit-hooks`, `wp7-ui`, `wp8-shell`, `wp9-report`, `prism-skincheck`, `acct-host`, `acct-lswrite-scan`,
`acct-thirdparty`, `privacy-analytics` all green; `int-v5` 4 / 5 (IV1, above); `publish-site --check` ok; `acct-hash.js` value unchanged
(sha384-bje9GPPG…Ljp8, as on `v51/w0`). Rounds 8, 9 and 10 rebuilt, www synced; no host patch applied to the HTML.

Full sweep (`accept-test --html --integration --workers 1`, 277 files, 2,884 tests, 1,626 s): 11 failures, none in a lane test, all for
the lead / integrator:
- `int-v5` IV1: the two 5.1/L2 stubs (by design until L2 merges).
- `help-content`: guides `historian` and `prism` "not re-reviewed since its page changed" (the reviewedSrc stamps of 47 and 36 moved). The
  lane does not restamp (help modules are the lead's); the help text is unaffected apart from the new export tick / Tab-7 button.
- `help-shots` (9 tests): the worker ran out of a 6,144 MB heap in the sweep; alone with 7,168 MB 8 of 9 pass and `--check` reports the shots
  historian/view and historian/export stale (the export card gained the tick row). They need `help-shots --changed` in the Linux container
  (image cap headroom to check) at integration.

##### Lane 5.1/L2 (2026-12-05, branch `v51/L2` from `v51/w0`)

Owner decisions at their defaults (OD51-3 auto-report off per route, "keep", download opt-in web only, wellperf kinds study / screen / wells;
OD51-4 snapshot section in .docx / PDF templates, JSON by the device option; OD51-7 20 per well / 400 kB device, last 5 per well ≤ 150 kB project).

Delivered (files of the lane table only):
- `49-calc-reptpl.js` (WTS_reportTpl 1.0.0): `sanitizeExtra`, `sanitizeSection`, `sanitizeBlocks`, `sanitizePageDefault`, `applyBlocks`,
  `applyToModel`, `blocksFor`, `pageTemplate`, `pageDefaults`, `setPageDefault`, `resolve`, `library {list, keep, remove, templates}`,
  `BUILTINS` (`wellintegrity`, F7) pushed into `WTS_rtBuiltin` at load (idempotent), picker / editor fragments (`.xlsx workbook`, "Keep on this
  device", "Use for this page's exports", "Build the report when the run finishes" with the four routes, "Download at once (web only)", the
  template for these reports; scope / orientation / chart mode and the per-page block chooser of the editor).
- `49-calc-runsnap.js` (WTS_runSnap 1.0.0): C51-5 `sha256`, `build`, `check`, `keep`, `list`, `clear`, `verifyWorkbook`, `verifyJson`; additive
  `canon`, `get`, `fromPage`, `fromJob`, `section` (the template "Run snapshot" section), `sheetRows` / `jsonChunks` (the workbook sheet rows for
  lane 5.1/L1), `journal`, `modelOf`, `withJson`, `verifyText`, `project {read, write}`, `autoreport {pref, setPref, handle, download, last}`.
  Project module `runs` registered at load; clearing on `wts:project-new`, `runs.write(null)` and for wells that left the `wts:well-changed` list.
- `v51-tpl-host-patch.js` T1–T13: T1 `window.WTS_rtBuiltin = RT_BUILTIN` + the delegating helpers; T2 `RT_TYPES.runsnap`; T3 `_rtSanitize`
  (section blocks, v2 fields); T4 / T5 `_rtLoad` / `_rtSave` pageDefault (sanitised against the existing ids, written only when non-empty);
  T6 `_rtAll` + library; T7 `_rtBuild` blocks + runsnap; T8 `__v5JobModelIn` blocks + runsnap (both renderers agree); T9 page PDF / PNG / .docx
  page model apply the page default; T10 picker rows and actions; T11 editor; T12 Check-report `.xlsx` / JSON branch + accept list; T13 JSON
  export `runSnapshot` with `wtspref_report_runsnap_json`. Anchors occur once in the 5.0 host and are disjoint from v51-xlsx (empty at the
  time of the lane, V5P4). Idempotent; not applied in the lane (integrator `--apply`).
- Emitters (C51-6): `49-calc-wellperf.js` `_drive(job, onDone, label, boxId, kind)` + `_jobDone` after `onDone` when `!cancelled && res &&
  res.ok !== false` (async and the synchronous fallback), the `w.drive` wrapper passes `kind`; `49-calc-wp-studies.js` `_run` → `'study'`,
  envelope bean → `null`, screening → `'screen'`; `49-calc-wp-wells.js` → `'wells'`; `49-calc-buildup.js` `.then` of the completion drive →
  `'analyse'` with `refs [{id, inputHash}]` of the analysed tests; `59-prism-dfit-ui.js` `done` after `_nAnalyse++` → `route:'prism', kind:'dfit'`;
  `49-calc-welldyn.js` `_pause('end')` → `'wdRun'` (`_onFail` pauses with `'error'`, never emits).
- Rounds 8 and 9 rebuilt (LF), www synced; the host patch is not in the committed HTML.

Deviations from the plan text (shipped code wins):
- **`RT_TYPES.runsnap` position.** Placed after `prism:` (before the 5.0 block), the R0-C10 fallback, not after `prismExtra`: report-v5 RV2
  asserts that the last eight keys are the 5.0 types and would fail after `--apply`. `runsnap` is NOT added to `__V5_RT`, so
  `WTS_report.SECTION_TYPES` is unchanged; `_rtBuild` and `__v5JobModelIn` render it in their own branch.
- **Run snapshot section in PDF / job model.** Built from the canonical job model of the same template without its `runsnap` (and `signoff`)
  sections, so there is no recursion; it shows the hashes, the fingerprint of the report without the section, methods, warnings and the note,
  but not the export time or the unit system, so the 5.0 job fingerprint that covers the section stays deterministic (RT12).
- **Model kinds** (C51-5 defines only the page split): page → `canon.inputs = {sections: R-FP inputs}`, `canon.outputs = {sections: R-FP results}`
  (the F8 wrapper); job → inputs `{sections:[{title:'Client & well information', items: client}]}`, outputs `{sections: R-FP sections}`; PRiSM
  (`format:'prism'`) → inputs = `data.inputs` or null, outputs = the rest. `shown` carries an additive `head {kind, title, subtitle, client}` so
  Verify can rebuild the exported model; picture bytes (`src` / data URLs) are left out of `shown`, chart series kept.
- **Stored copy over 60 kB.** When the canonical values alone exceed 60 kB after `shown` is dropped, `canon` is dropped too (warning
  `CANON_DROPPED`, hashes kept). The plan named only the `shown` step.
- **Methods (R0-C5).** `WTS_methods.list()` filtered by `e.usedBy` in the lane, as the Wave-0 fallback says; label from `badge(key).label`.
- **Off-page model.** `WTS_reportModel.stored(route)` (lane 5.1/L1) when present, else `WTS_store.getSync('snap/<route>')`, else the
  localStorage copy (AR7 runs the store path after `migrate()`).
- **PRiSM model.** `PRiSM_reportModel()` (lane 5.1/L1) when present; until then a fallback `{format:'prism', data: PRiSM_reportData(),
  results: PRiSM_reportResults(), extra: prismExtra sections, dfit: PRiSM_state._dfitRun.report}` (the DFIT report model of the last run).
- **Well delete.** No well-delete event exists (Wave-0 note): run/<id>.* is cleared for ids that left `detail.list`; a missing list clears nothing.
- **Unit independence (Wave-0 note).** RS3 uses `oilgas` and `h2sroe` (registry page with ⚠ notes at its defaults), canonically re-collected
  routes; the four auto-report routes are hashed as shown.
- **Job snapshots: methods.** A job model's `methods` are the register entries of every page it reports (the union of its sections' routes,
  PRiSM sections → `prism`); the plan's `list({usedBy: route})` would give none for route `job` (RS5 on the real register: `hydrate`).
- **Opening a project without `runs`.** 29 calls a module's `write` only when the file has the module, so `run/*` is also cleared on
  `wts:project-loaded` unless `runs` was loaded or kept (H3), and never for a well switch (`source:'well'`); otherwise a device's snapshots of
  well `w1` would travel into another project's file (RS7).
- **Verify number format.** JSON values are read with `WTS_numFormat.parse(text, snap.decimalComma)` (the export's format, not the current
  setting); `fromReportModel` gets `{unitSystem, decimalComma}` of the snapshot (a seam for lane 5.1/L1's grid builder).
- **Templates.** A device-library template can be the Quick Report default (`_rtLoad` accepts library ids, T4). The Check-report note says
  what is not detected (cell and snapshot edited alike with every hash recomputed, T12). The block chooser shows an exclude list as the
  include set it gives. `format:'pdf'` in "Download at once" mode exports the page PDF instead of the workbook.
- **Page footer fingerprint.** With a page default template the PDF / .docx body shows only the chosen blocks, while the 5.0 footer
  fingerprint still covers the whole canonical page (Check report recomputes the whole page). Not changed in 5.1 (5.0 behaviour).

Measured (vm harness): SHA-256 ≈ 42 MB/s (1 MB in 24 ms; target ≥ 20 MB/s in Chromium); snapshot of `oilgas` 7–16 ms, of the Well Performance
oil example 48–62 ms (target 50 ms: two page collections, the shown model and the canonical one — over the target in two of three runs);
auto-report `handle` on wellperf 65–76 ms (target 400 ms at a Well Dynamics run end). Verify of 1 MB not measured on a real reader (WTS_xlsx is a
stub in this lane).

Not proven in the lane (need lane 5.1/L1's WTS_xlsx; the tests use a C51-2-shaped double while it is a stub and run on the real engine once
merged): the grid builders / reader themselves, the deflated re-save (VF6) and the `_x000D_` decoding (VF7 checks only the CR / LF comparison
on the double); the auto-report workbook download returns false without the writer. `int-v5` IV1 stays red until L1 replaces its stubs.

Tests: reptpl 13, runsnap 12, verify 10, autoreport 8 (43; every test fails on `v51/w0`). Gates run: node --check, smoke 355 / 355, the four
files `--sources` and `--html`; with the patch applied to the built HTML (`--html --integration --workers 1`): `store-*` 17, `report-*` 20,
docx 3, audit 6, `v5-*` 48, platform-multiwell 12, acct-cloud 27, `testlog-*` 29, sidebar-nav 9 green; on the built HTML: `dfit-*` 263,
`buildup-*` 195, `welldyn-*` 178, `wellperf-*` 345 (two shards) green; welldyn-validate --gate ok. `int-v5` IV1 red until lane 5.1/L1 merges
(by design). Server tests not run (no server change).


##### Integration and release record (2026-12-05, branch `v51/int` from `43a11ca`)

- Merges (--no-ff): `v51/w0` → `v51/L1` → `v51/L2`. Conflicts only in PROJECT-NOTES.md and these records (union). Every lane source file
  equals its lane copy (per-file diff against `v51/w0`; generated files rebuilt, not merged). Host patches `--apply` in the X-D8 order:
  help / wts / v5-report / v5-shell / v5-calc already present, then v51-xlsx X1–X6, v51-tpl T1–T13; a second run reports "already" for all.
- Owner decisions OD51-1 … OD51-8 at their defaults; OD51-6 (manual check of three workbooks in two spreadsheet programs, font-less
  styles.xml included) stays with the owner.
- Deviations / fixes at integration:
  - I1 (seam bug, new test `int-v51` I51-1 … I51-4): a fresh workbook verified as "changed" — `shown` lacked the Summary-sheet fields and the
    page `data` that `fromReportModel` reads; `49-calc-runsnap.js` `_shown` adds `head.date / units / template / notes` and `data`, `modelOf`
    restores them. F8 and the CANON cases unchanged (`shown` is not in the run hash).
  - I1b (I51-5): PRiSM mode-extension plot PNG data URLs left out of `canon.outputs` (`_noPics`) and `shown` (plots stripped like items); the
    prism hashes no longer depend on the renderer. I51-6 / I51-7 cover the auto-report download and page-default blocks (both unchanged).
  - Story U5 for .docx: the template `runsnap` section reaches the .docx through the job model's Run snapshot section (T8); the 49-calc-docx
    `docOpts.snapshot` appendix is not called by any host path (kept for a later caller).
  - I2 `tests/_harness.js` `unpatchedHtml(names, mode)`: the 5.0 baseline of XC9 / XP3 / RT1 / RT8 is the built host with the named v51
    patches reversed (the default app is patched since this integration).
  - I3 verify VF4: on lane L1's writer the Number cell holds the shown-precision value (116189), so the edit callback leaves it; the JSON edit
    is still caught by `hashes.shown` alone.
  - I4 autoreport AR8: flushes the host saveBlobWithDialog one-shot 1 s revoke timer before counting pending timers.
  - I5 acct-lswrite-scan LS1: the `_lsSet` raw fallbacks of 49-calc-reptpl / 49-calc-runsnap are marked `ls-raw:` (1 each in MARKED).
  - I6 help (§5.1-9, OD51-2): the text went into start (task `workbook` + two Reports lines), not the overview file — start's Reports section is
    the export section. Measured +891 B raw / +317 B gzip; start cap 22.2 → 23.1 kB, SUM_CAP 392.5 → 393.2 kB, GZIP_CAP unchanged; task limit
    10–17 → 10–18. No new shot; help / historian / releasenotes shots re-taken (images 8,166,972 B). Restamped: historian, prism, wellperf,
    welldyn, buildup (diffs read; no visible text change needed).
- Gates: see PROJECT-NOTES 5.1.

##### Integration review round 2 (2026-12-05, branch `v51/int`)

Eleven review findings fixed (PROJECT-NOTES 5.1 "Review fixes"; tests int-v51r R51-1 … R51-9): Verify fails closed with the grid record and decimal
mark hashed in `shown.head` (top-level `grid` / `decimalComma` stay unhashed as F8 lists them; run / canon hashes unchanged), job workbooks no longer
re-apply template blocks, per-section number format in job workbooks, surrogate-safe snapshot chunks and cell cuts, exponent values in General
format, no Report date row in `PRiSM_reportModel`, history Rate series, release version in run snapshots, `name<br>unit` headers, help wording.

---

### 5.2 — Test string and well integrity — implementation plan (revised after review)

> **Assembler note (cross-release consistency, §3.0):** XR-1: the report template is the 5.1 built-in `wellintegrity` in `49-calc-reptpl.js`. XR-2: `WTS_wp_integrity.bendingStress(od_in, dls)` (T52-BEND) is the only bending formula; 5.4 reads it and makes no 5.2 edit. XR-3: 5.3 edits no 5.2 file; the `trip` step kind is a 5.3.x item. XR-8: amendment A52-1 is owned by 5.0 L5. XR-10: the nav-table edit is a host data edit (XO-1).

> Status: draft for owner review (2026-12-04, branch `v5/plan`). Builds on the shipped 5.0 and 5.1; nothing here is built yet.
> Governing rule (owner, 2026-12-04): every capability goes into an existing page, engine or hub where one overlaps. A new sidebar
> row is added only when nothing fits. 5.2 adds **no sidebar row**: the host `casing` row becomes the hub "Casing & Integrity".
> Revision 2 changes: 5.0 storage gap moved to a 5.0 plan amendment (A52-1); unit categories for k / U fixed; fixture well written out in full (shoe 10,300 ft, packer
> 10,000 ft; axial by the pressure-area method; VME at the packer, not the shoe); seal travel is now the envelope over all steps; slack-off only with a locator;
> water property range 260 °F / 5,000 psia; the Lamé value no longer appears beside collapse; citations; vacuum floor labelled as an assumption; SITHP from `shutIn`;
> heat inputs from the well model; sidebar assertion; hub side effects.

#### 5.2.0 Goal and outcome

The wellsite or completion engineer uses the well already described in the shared well model (`wts_wellperf_model`: survey,
strings, temperatures) to check that the casing and the test string survive the test:

- **I1**: burst, collapse, axial and triaxial checks for each load case, with design factors and a limit plot.
- **I2**: tubing movement and packer forces between the operating steps of the test, with space-out and slack-off.
- **I3**: annulus pressure build-up from heating, with ballooning, gas cap, bleed / top-up and chained steps, checked against the 5.0 MAASP and the I1 ratings.
- **I4**: the annulus temperatures that I2 and I3 need.

Everything is a screening calculation. It carries the provisional label (D17) and the text "screening — not a design certification" (the 5.0 L5 wording). It is never a sign-off of the design.

#### 5.2.1 Decisions at a glance

| # | Decision |
|---|---|
| V52-D1 | **Home = a hub, not a new row.** `__NAV_HUBS.tubulars = {title:'Casing & Integrity', members:['casing','integrity']}`; `'integrity'` goes after `'casing'` in `__NAV_ORDER`. The hub button takes the `casing` slot, so Well Test & Flowlines keeps **7 visible rows** after 5.0 `testlog`: wts, testlog, bottomsup, hub:tubulars, flowline, lineheat, pipesz. `casing` and `integrity` become hidden `.nav-hub-member` buttons. Precedent: the `chokes` hub already mixes host routes (`choke`, `chokeflow`, `chokecnv`) with a plug-in (`chokeperf`). Side effect: the visible label changes from "Casing & Tubing Size" to "Casing & Integrity" (see the Wave-0 list in §5.2.9). |
| V52-D2 | **The host casing page is not edited.** `renderCasing` / `calcCasing` (ids `ct_cas`, `ct_tub`, `ct_cl`, `ct_tl`, result `#ct_res`, autosave `wts_page_casing`) produce byte-identical output (identity test against `calc-g2`). The hub only adds `#hubTabs`. The integrity page reads `wts_page_casing` to offer "Use the Casing & Tubing selection" (index → `WTS_tubulars.hostCasingKeys[i]` / `hostTubingKeys[i]`, the mapping `_ctList` already uses). No host patch script. |
| V52-D3 | **One integrity engine family = the 5.0 `WTS_wp_integrity` namespace.** New engine files merge into it (the `48-calc-wellbore-field.js` pattern: `G.WTS_wp_integrity = G.WTS_wp_integrity || {}`, then add functions; never replace). 5.0's `compute()` / `sustained()` and the L5 cases (L5-BURST-1, L5-MAASP-1) stay identical. `compute()` takes the I1 rating only when the 5.2 `ratings` sub-key is present. |
| V52-D4 | **One well model.** Strings, survey, perforations, packer depth (`lift.gl.packerMd` when set), geotherm and heat settings come from `WTS_wp_model.read()`; there is no second strings table. 5.2 data (grades, design factors, packer, load inputs, steps, APB chain, annulus conductivities) are additive sub-keys of the 5.0 `integrity` key of `wts_wellperf_model` (≤ 24 kB, per well through `WTS_wells`, in project files). This key **must be shipped by 5.0** (amendment A52-1 below). 5.2 asserts it is there and does not edit `49-calc-wp-model.js`. Wells defined only in DFIT reach the model through the existing `WTS_wp_model.fromDfit` button on Well Performance ③. |
| V52-D5 | **Temperatures come from the shipped models.** Flowing: `WTS_wp_well.relax(W, F, q, o)` (Ramey / Hasan-Kabir, `WTS_wellbore.flowingTemp`), or `enthalpy()` when the model's heat mode is `enthalpy`. Injection: `WTS_wellbore.flowingTemp(W.column, {direction:'inject', Tin})`. Static: the geotherm `teAt(md)`. The radii and earth terms come from the relax result and `well.heat` (`r_to`, `r_ti`, `rwb` / `heat.dwb_in`, `heat.ke`, `heat.alpha`, `heat.tProd_d`); I4 adds no duplicate inputs. A tubing film or convection term added later must take the mass rate and c_p from `WTS_wp_well.heatFlow(F, q)`, not from a second c_p model. I4 adds only the concentric radial network outside the tubing (no new marcher). |
| V52-D6 | **Water / brine properties for APB reuse the shipped B_w correlation** (`_Bw` in 48-calc-wellbore; 16-pvt `Bw_meehan` when loaded) through `WTS_wellbore.rhoAt(p, T, fluid)` by central differences. Range: outside T ≤ 260 °F and p ≤ 5,000 psia the engine raises warning `PROPS_EXTRAPOLATED` (owner to confirm the limits from the source, O52-6; recorded in the register source note). Constant mode is the fallback, not the default. Base oil and custom fluids take user α and c. Gas caps use `WTS_gaspvt_z` (z = 1 fallback with a warning). |
| V52-D7 | **Ballooning compliance follows the repo's convention** (`WTS_wellbore.csys`: ψ·D/(E·t), ψ = 1, thin wall) per annulus wall. The Lamé thick-wall form is an option (`ballooning:'lame'`), provisional like the default. |
| V52-D8 | **Collapse rating stays user-entered** (`source:'user'`), or becomes the 5.0 `WTS_tubulars.collapse_psi` table value once the owner provides the collapse standard (O52-2). The engine never derives a collapse rating. When `collapse_psi` is null, every collapse check returns `sf:null` and the verdict "⚠ collapse rating needed", never ✓. The Lamé inner-wall yield value (`lameYield_psi`) is the yield-regime formula only. It overestimates collapse outside the yield regime, so it is an engine field only: it is not in the ratings table, not in reports, and not next to the collapse rating. The Holmquist-Nadai reduced yield Yp_a appears only as a curve on the limit plot, labelled "information". |
| V52-D9 | **Frozen sign rule**: axial force > 0 = tension; ΔL > 0 = elongation; the restraint force of an effect is F_i = −E·A_s·ΔL_i / L; packer force F_pk > 0 = the packer pulls the tubing down; the fictitious force is F_f = A_p·(p_i − p_o) from the ACTUAL pressures at the packer. Every engine, table and plot follows it (fixture header). |
| V52-D10 | **No timers, no polling, no new runtime dependency, no new unit category in `22-units.js`.** Used as they exist: `force`, `pressure`, `pressureG`, `temperature`, `tempDelta`, `length`, `lengthSmall`, `volume`, `compressibility`, `density` (`22-units.js`), plus `pressureGradient`, `tempDiff`, `thermalConductivity` (Btu/hr·ft·°F ↔ W/m·K, 1.730735) and `heatTransferCoef` (Btu/hr·ft²·°F ↔ W/m²·K, 5.678263), which `49-calc-wellperf.js` `_cats()` registers add-if-absent. `49-calc-integrity.js` repeats the identical add-if-absent block, so it works without wellperf loaded and either file may register first. **`heatTransfer` (Btu/hr/°F, a conductance) is never used for k or U.** Stresses use `pressure`, as the `22-units.js` comment says. lb/ft stays an untagged pipe-name field, as on the casing page. |
| V52-D11 | **Well Performance keeps a summary, not a step.** The 5.0 integrity card on Well Performance step ① (`WTS_wellperf_ext.integrity`, registered by `49-calc-wp-integrity.js`) gains a link "Open Casing & Integrity" and one verdict row read from `WTS_state.integrity` (no recompute). `49-calc-wellperf.js` and its `STEPS` table are not edited. |
| V52-D12 | **SITHP has one named source**, in this order: the user override `loads.sithp_psig`; else `WTS_wp_system.shutIn(M)` (49-calc-wp-system.js, `NS.shutIn`) when the model solves; else `res.pr` minus a gas column of `fluids.gas_psift` up to the surface. The result carries `sithpSource: 'user'|'shutIn'|'prColumn'|'testlog:<periodId>'`. The step importer also offers the final `whp_psig` of a 5.0 testlog shut-in period. |
| V52-D13 | **Axial load is the true (pressure-area) axial force**: F(z) = w_air·(L_shoe − z) − p_ext,shoe·A_s for the as-landed string (open end, cement and post-landing changes ignored, warning `AXIAL_AS_LANDED`). The buoyancy factor 1 − ρ_f/65.5 gives the effective tension at the top, reported as information only. |

**Amendment A52-1 to docs/V5-PLAN.md (needed by 5.0, not 5.2).** `'integrity'` is not in `TABLE_KEYS` today (`49-calc-wp-model.js` l. 42 ends at `'dyn'`), `write()` drops keys that are not table keys, and V5-PLAN §2.2 does not list `49-calc-wp-model.js` among L5's edits. 5.0 §3.5 ("integrity inputs live in the additive integrity key") therefore cannot be met as planned. The fix belongs in 5.0, owned by L5:
- add `'integrity'` to `TABLE_KEYS`;
- `validate()` hands the key to `WTS_wp_integrity.validateRec(rec.integrity)`; over 24 kB it is dropped with `INTEGRITY_TOO_BIG` (the `dyn` precedent);
- add a 5.0 round-trip test (write → read → project file → read).

In 5.2, `v5x-52-shapes.test.js` asserts `WTS_wp_model.TABLE_KEYS.indexOf('integrity') >= 0` and that a round trip keeps `integrity.v52`. If this fails at Wave 0, the release is blocked and the lead fixes it in 5.0, not inside a 5.2 lane.

#### 5.2.2 Overlaps checked against the code (merge decisions)

| Existing module (code read) | 5.2 capability | Decision |
|---|---|---|
| Host `casing` page: `renderCasing(body)` (well-testing-app.html ≈ l. 9751), `window.calcCasing`, `_ctList` / `_ctCap` / `_ctAnn` over `WTS_tubulars`, PAGE_HOOKS `casing: [['calcCasing','ct_res']]` | casing / tubing load cases, ratings, triaxial | **Hub** `tubulars` with the new plug-in route `integrity`; the casing page is unchanged (V52-D1, D2). Tabs inside the host page would need a host patch on a host calculator (5.0 rule V5-D10: host stays patch-only) and would change the casing report snapshot. |
| 5.0 `WTS_wp_integrity` (`49-calc-wp-integrity.js`: `compute(model, opts)` per-annulus limits, `sustained(log)`, the card on wellperf ①; additive `WTS_tubulars` fields `grade, Yp_psi, burst_psi, collapse_psi, source`) | burst / collapse / axial / VME engine; APB vs MAASP | **Extend the namespace** (V52-D3): `ratings`, `loads`, `triaxial` (5.2/L1), `stringForces`, `annulusTemps` (5.2/L2), `apb` (5.2/L3). 5.2/L1 edits `49-calc-wp-integrity.js` only to (a) take the rating from `integrity.ratings` when present, (b) add the link and verdict row on the card, (c) provide `validateRec` (the delegate A52-1 calls), (d) make the namespace a merge if 5.0 assigns it (W52-C2). |
| `WTS_wp_model` (`49-calc-wp-model.js`: `TABLE_KEYS`, `write()`, `validate()`, `STRING_KINDS`, strings `{kind, tubKey, id, od, wall, rough, topMd, botMd}`, `geo.layers` → `M.well.heat.layers`, `well.heat {U_to, ke, alpha, tProd_d, dwb_in, Ubasis}`) | storage of the integrity inputs; heat inputs | **Reuse the 5.0 `integrity` key** (A52-1, owned by 5.0). Strings, survey, perforations and heat settings are read, never copied. Not edited in 5.2. |
| `WTS_wp_well` (`49-calc-wp-well.js`: `build`, `segmentsFor`, `relax` (returns `U_to`, `U_in`, `Ubasis`, `r_ti`, `rwb`), `enthalpy`, `heatFlow`, `fitU`, `schematic`, `tvdAt`, `at(md)`) | TVD per string, doglegs for bending, flowing temperatures, schematic | **Reuse, no edit.** Loads walk `W.stations` / `W.tvdAt`; bending uses `dls`; flowing profiles and radii come from `relax` / `enthalpy`; the page draws the strings from `schematic(W, null)` and marks each load case's governing depth. |
| Layered U (`well.heat.layers`, used by `relax` / `enthalpy` through `WTS_wellbore.flowingTemp opts.layers`) | "U from the completion" (I4) | **Merge**: the button "Use these U values on Well Performance" writes a per-depth layer table (`geo.layers` rows `[topMd, botMd, U, ke]`, one row per completion section) through `WTS_wp_model.write`. Explicit action only, never automatic (O52-8). The single `U_to` is not overwritten. |
| `WTS_wp_system.shutIn(M)` (49-calc-wp-system.js l. 1464) | SITHP for L-TLEAK / L-GTS / L-SHUT | **Merge** (V52-D12); no new reservoir input. |
| `WTS_wellbore` (`48-calc-wellbore.js`: `column`, `surveyMC`, `csys`, `flowingTemp` + `flowingTempF`, `tempProfile`, `rhoAt`, `hydrostatic`) | annulus temperatures, APB compliance, brine properties, hydrostatics | **Reuse, no edit in 5.2** (V52-D5–D7). 5.4 (planner P1) owns the file later. |
| `WTS_tubulars` (`40-calc-tubulars.js`: rows `[od, wt, id]`, `wall`, `drift`, `find(key)`, `annularCapacity`; 5.0 rating fields) | pipe geometry, grades, ratings | **Reuse, no edit.** The grade → minimum yield map (H40 40 ksi … Q125 125 ksi; the grade number is the minimum yield by definition) is data in the 5.2/L1 engine, not in file 40. |
| `48-calc-wellkill.js` (bullhead, packer `pmd` / `ptvd`) | packer depth | **Not merged in 5.2** (dynamic kill is 5.3). The packer depth comes from the well model (`lift.gl.packerMd`) or the integrity packer. |
| 5.0 L1 `WTS_testlog.periods()` (PERIOD `{id, kind, t0, t1, rows, rates}`; rows `whp_psig, wht_F, csg_psig`) | operating steps for I2 / I3; SITHP | **Merge as a source**: "Steps from the Test Data Sheet" copies each period's last row into a step (user action, never silent). A shut-in period's final `whp_psig` is offered as the SITHP source. |
| Host simulator input `wts_SITHP` | SITHP | **Considered, rejected**: it is the simulator's scenario value, not a measurement of this well. The testlog shut-in period and `shutIn(M)` are the sources. |
| 5.0 L5 `WTS_methods` (queue) | register the methods | **Queue pushes** from each 5.2 engine file (keys `integrity.*`, all `provisional` or `assumption`). |
| 5.0 L7 report model / `WTS_audit` / Quick Report; 5.1 workbook + built-in `wellintegrity` ("Well Integrity Check") template | report, workbook, sign-off | **Generic classes only.** 5.2/L1 sets the block list of the 5.1 `wellintegrity` ("Well Integrity Check") template to the frozen `.rbox-title`s of §5.2.5. Sign-off = the 5.0 L7 block. |
| Well Dynamics (`WTS_wd_engine`) | transient temperatures | **Not merged in 5.2**: steady profiles only (stated limitation). |
| Simulator 3D (`WTS_3d`), DFIT survey import | 3D view, survey | 3D is 5.4; the DFIT survey reaches the model through `fromDfit`. |
| Completion fluids (`49-calc-fluids.js`, `WTS_state.complfluids.blendPpg`, l. 309) | packer-fluid density | **Read-only button "Use the brine-blend density"** (fills `fluids.packer_ppg` from `blendPpg` when it is not null). The blend is not necessarily the packer fluid, so the user chooses. Rheology is 5.3. |

#### 5.2.3 Files and lanes (disjoint file sets)

| Lane | Items | Creates | Edits (owned in 5.2; nobody else in 5.2 touches them) |
|---|---|---|---|
| **5.2/L1 Ratings, load cases, page shell** | I1 + the page | `prism-build/49-calc-wp-integ-loads.js` (`WTS_wp_integrity.ratings / loads / triaxial / validateRec / sithp / GRADES`), `prism-build/49-calc-integrity.js` (registry entry `integrity`, ids `ig_*`, `WTS_integrity_ext` host, `WTS_state.integrity`, unit-category add-if-absent), tests `integ-ratings`, `integ-loads`, `integ-triaxial`, `integ-page`, `integ-identity` | `49-calc-wp-integrity.js` (5.0 L5 file: rating source, card link + verdict row, `validateRec` hook, merge-not-replace namespace), the 5.1 report-template module `49-calc-reptpl.js` (block list of `wellintegrity` ("Well Integrity Check") only) |
| **5.2/L2 String forces + annulus temperatures** | I2 + I4 | `prism-build/49-calc-wp-integ-tsf.js` (`WTS_wp_integrity.stringForces / steps / annulusTemps`), `prism-build/49-calc-integ-tsfui.js` (`WTS_integrity_ext.tsf`), tests `integ-tsf`, `integ-annt`, `integ-tsfui` | none (reads `WTS_wp_well`, `WTS_wellbore`, `WTS_testlog`, the 5.2/L1 ratings at call time) |
| **5.2/L3 Annulus pressure build-up** | I3 | `prism-build/49-calc-wp-integ-apb.js` (`WTS_wp_integrity.apb`), `prism-build/49-calc-integ-apbui.js` (`WTS_integrity_ext.apb`), tests `integ-apb`, `integ-apbui` | none (reads ratings / MAASP (A, 5.0) and `annulusTemps` (B) at call time) |
| **Integrator / lead** | Wave 0, help, release | `prism-build/tests/_v5x-52-shapes.js` (frozen fixture), `prism-build/tests/v5x-52-shapes.test.js` (SHA-256 pin, API presence, A52-1 assertion), Wave-0 stubs for the six new files (`NOT_BUILT`, `__V5_STUBS`) | host `__NAV_HUBS` (+`tubulars`), `__NAV_ORDER` (+`'integrity'`), `RELEASE_NOTES` 5.2; `tests/sidebar-nav.test.js`; `48-calc-help-welltest.js` (routes + `integrity` guide); `48-calc-help-start.js` (tasks, glossary); `help-content.test.js` CAPS; the tests found by the Wave-0 grep (§5.2.9 item 4); `smoke-test.js`; `v5-names.test.js`; CLAUDE.md, PROJECT-NOTES.md |

**File numbering.** Round 9 loads files in name order. `integ-` sorts before `integrity` (`-` 0x2D < `r` 0x72), so the new `49-calc-wp-integ-*.js` files load **before** 5.0's `49-calc-wp-integrity.js`. Every one of these files therefore merges with `G.WTS_wp_integrity = G.WTS_wp_integrity || {}`. If the 5.0 file assigns the namespace instead (W52-C2), 5.2/L1 changes it to a merge. Cross-file calls resolve at call time (`typeof G.WTS_wp_integrity.ratings === 'function'`, else `{ok:false, code:'MISSING_ENGINE'}`).

**Later releases** (sequential, additive):
- 5.3 edits no 5.2 file (XR-3). A `trip` step kind for surge / swab loads is a 5.3.x item that reads `WTS_hydraulics.surgeSwab` at call time; 5.3 K2 reads `WTS_wp_integrity` (MAASP) at call time only.
- 5.4 P1 edits `48-calc-wellbore.js` and may add a 3D strings view.
- 5.5 C1 may read the I2 step list.

None of them may change a 5.2 fixture value (new fixtures `_v5x-53-shapes.js` …).

#### 5.2.4 Frozen contracts (`prism-build/tests/_v5x-52-shapes.js`, VERSION `v5x-52-4` since the Wave 0; the corrections W0-C1 … C8 of §5.2.14 win over the text below)

**Common rules:**
- Units inside the engines: psi / psig named, °F, ft, in, lbf, bbl, 1/psi, 1/°F, Btu/hr·ft·°F, Btu/hr·ft²·°F.
- Every result is `{ok, errors[], warnings[{code, msg}], verified:false, label}`, with the label "provisional — not verified against a published example".
- Nothing throws on user data.
- Everything is pure (no DOM / storage / timers) except the two UI files and the page.
- Fluid convention: gradient [psi/ft] = 0.052·ppg; fluid weight per in³ = gradient / 12.

**Fixture well** (in the fixture as a full `wts_wellperf_model` record, `FIXTURE_MODEL`, so every lane builds the same well):
- Survey: vertical, stations md 0 / 10,300 ft, inc 0.
- Strings: tubing 3-1/2" 9.3 (id 2.992, od 3.5, wall 0.254) MD 0–10,000; casing 7" 26 (id 6.276, od 7, wall 0.362) MD 0–10,300 (shoe 10,300 ft).
- Perforations: 10,100–10,200 ft.
- `res.pr` 5,000 psig. The fixture treats this as the pressure at the packer datum, 10,000 ft TVD; the gradient below the packer is ignored for the hand numbers.
- `integrity.packer.md` 10,000, `bore_in` 4.00.
- `integrity.loads.sithp_psig` 4,000 (override, `sithpSource:'user'`, so the hand numbers do not depend on the solve; the `shutIn` source is tested separately for tagging only).
- Both strings L-80.
- Fluids: packer fluid 8.6 ppg (0.4472 psi/ft); burst back-up 0.465 psi/ft; mud at landing 9.0 ppg (0.468 psi/ft); gas 0.10 psi/ft; oil 0.35 psi/ft.
- Steel: E 30e6 psi, ν 0.30, β 6.9e-6 1/°F.

**Storage** (`wts_wellperf_model.integrity`, additive sub-keys; the 5.0 annulus inputs are untouched):
```
integrity: {                                     // 5.0 keys (annuli A/B/C, G_ann, FG, wellhead …) stay as 5.0 wrote them
  v52: 1,
  df: { burst: 1.10, collapse: 1.00, tension: 1.30, triaxial: 1.25 },          // ASSUMED defaults, editable (O52-3)
  ratings: [{ str: <index into strings>, grade: 'L80', Yp_psi: 80000, burst_psi: null|n, collapse_psi: null|n, tension_lbf: null|n,
              source: 'barlow'|'user'|'table' }],
  fluids: { packer_ppg: 8.6, mudBehind_ppg: 9.0, backup: 'pore'|'fluid', backup_psift: 0.465, gas_psift: 0.10, oil_psift: 0.35 },
  packer: { md: null|ft (null → lift.gl.packerMd), bore_in: 4.00, type: 'free'|'anchored'|'landed', slackoff_lbf: 0 /* > 0 only with 'landed' */,
            margin_ft: 2 },
  loads: { use: ['tleak','test','gts','inj','shut','evac','tubEvac'], pTest_psig: 3000, pInj_psig: null, sithp_psig: null /* override; V52-D12 */,
           evacTo_ft: null },
  steps: [{ id, kind: 'set'|'test'|'flow'|'shutin'|'inject'|'stim'|'custom', thp_psig, csg_psig, q, tInj_F, tht_F, tubGrad, annGrad,
            source: 'user'|'testlog:<periodId>' }],                        // ≤ 20
  apb: { annuli: [{ name:'A'|'B'|'C', V_bbl: null, fluid: 'water'|'brine'|'oil'|'custom', alpha: null, c: null,
                    gasV_bbl: 0, ballooning: 'thin'|'lame'|'off', open: false }],
         chain: [{ kind: 'heat'|'bleed'|'topup'|'step', dT: null, to_psig: null, stepId: null }] },   // ≤ 20 per annulus
  annT: { k_steel: 26, k_ann: { A: 0.36, B: 0.36, C: 0.36 }, k_cem: 0.5, convection: false } }   // radii, ke, alpha, t from well.heat (V52-D5)
```
Page scalars `ig_*` autosave to `wts_page_integrity`. Writing through `WTS_wp_model.write({integrity})` fires `document 'wts:integrity-changed' {keys}`; the existing `wts:wellperf-model-changed` also fires.

**API**:
- `WTS_wp_integrity.GRADES`: `{H40:40000, J55:55000, K55:55000, N80:80000, L80:80000, C90:90000, T95:95000, C110:110000, P110:110000, Q125:125000}`.
- `WTS_wp_integrity.ratings(pipe {od_in, id_in|wall_in, Yp_psi, collapse_psi?, tension_lbf?}, opts) → {ok, burst_psi (0.875·2·Yp·t/D unless a table / user value), burstSource, collapse_psi (user / table or null), collapseSource, tension_lbf (Yp·A_s unless given), As_in2, Dt, lameYield_psi (engine field only, V52-D8), verified:false}`.
- `WTS_wp_integrity.bendingStress(od_in, dls) → psi` = 218.166·OD·DLS (T52-BEND): the one bending formula, used by `loads` and by 5.4 `WTS_wp_plan.bendingAt` (XR-2).
- `WTS_wp_integrity.sithp(M, opts) → {ok, psig, source}` (V52-D12).
- `WTS_wp_integrity.loads(M, opts) → {ok, cases:[{id, string:'casing:<i>'|'tubing'|'casingBelowPacker', pts:[{md, tvd, pi, po, dp, Fa, sa, vme, sf:{burst?, collapse? (null when no rating), axial, tri}, ok, verdict}], governing:{md, kind, sf}, ok}], df, sithpSource, warnings}`.
  - Points at the surface, every string top and shoe, the packer, the TOC if given, and every 500 ft TVD (≤ 200 points per case).
  - Load definitions L-TLEAK, L-TEST, L-GTS, L-INJ, L-SHUT, L-EVAC, L-TUBEVAC exactly as the fixture notes.
  - Axial per V52-D13.
  - Bending in doglegs adds σ_b = 218.166·OD·DLS (psi) to the tension side of the VME check (default on where DLS > 0, O52-7).
- `WTS_wp_integrity.triaxial(pipe, pts, df) → {envelope:{x:[F_a lbf], yBurst:[psi], yColl:[psi]} at 181 points, points:[{x = F_a + p_o·A_s, y = p_i − p_o, ratio = σ_vme / (Yp/DF_tri)}], ellipse:{info:true}}`. The shift identity VME(σa, p_i, p_o) = VME(σa + p_o, p_i − p_o, 0) makes the p_o = 0 envelope exact for every point. The uniaxial rating box is drawn too; the collapse side is drawn only with a rating.
- `WTS_wp_integrity.stringForces(M, steps, opts) → {ok, packer, geom:{Ao, Ai, Ap, As, I, rc, w}, steps:[{id, dT̄, dL:{piston, balloon, buckle, temp, total}, F:{piston, balloon, temp}, Ff, nFt, Fpk, mode, buckling:{state, Fsin, Fhel}, bottom:{Fb, sa, vme, sf}, top:{Fa, vme, sf}, packerToCasing}], seal:{upMax_in, downMax_in, travel_in, need_ft, governingSteps:[id,id]}, verified:false}`.
  - Each step is computed relative to the `set` step (Hammerlindl).
  - A landed packer is free upward and anchored downward.
  - `slackoff_lbf > 0` with a packer type other than `'landed'` → error `SLACKOFF_NEEDS_LOCATOR`.
  - **Seal travel = envelope over all steps**: need_ft = (max upward + max downward movement relative to the set state) / 12 + margin. A landed packer has no downward travel.
- `WTS_wp_integrity.annulusTemps(M, step, opts) → {ok, annuli:[{name, tAt(md), tMean}], tubing:{tAt}, R:[…], Uto, Rtot, layers:[[topMd, botMd, U, ke]], verified:false}`. The `layers` table feeds the explicit "Use these U values on Well Performance" write.
- `WTS_wp_integrity.apb(M, chain, opts) → {ok, annuli:[{name, V_bbl, c_ann, props:{alpha, c, source, extrapolated}, steps:[{kind, p_psig, dp, bleed_bbl, topUp_bbl, vacuum}], limit:{maasp, governing (5.0 compute), burstOuter, collapseInner|null}, verdict:'ok'|'warn'|'fail'|'needsRating'}], verified:false}`. Pressure-stepped march (sub-steps of ≤ 100 psi or 2 °F) when the properties come from the correlation; the exact linear form when `props:'constant'`. Vacuum floor at 0 psig (assumption, labelled in the chain table).
- `WTS_integrity_ext[name] = {tabHtml(n), render(ctx), act(a, btn) → true, change(el) → true, notes() → [text], csv() → [lines], reset()}`. Extensions are called in name order at call time; their errors are logged and never break the page.

#### 5.2.5 Page (`49-calc-integrity.js`, route `integrity`, title "Well Integrity", navTitle "Integrity", group Well Test & Flowlines, icon `&#9636;`)

Follows the plug-in contract. Tabs (frozen order; `#ig_tab_N`):
- **① Well & pipe**: strings from the well model with a grade / rating overlay; packer; fluids; "Use the Casing & Tubing selection"; "Use the brine-blend density"; "Edit strings on Well Performance ③"; empty-model notice.
- **② Load cases**: case table plus the governing verdict per string; the SITHP source is shown.
- **③ Limit plot**: canvas in `.chart-wrap`, per string.
- **④ Test string**: the 5.2/L2 extension.
- **⑤ Annulus pressure**: the 5.2/L3 extension.
- **⑥ Summary**: all verdicts and every limit, with the governing one named; Notes with the provisional labels and "screening — not a design certification".

Results go in `#ig_res`. Frozen `.rbox-title`s: "Pipe ratings", "Load cases — casing", "Load cases — tubing", "Triaxial check", "Test-string movement", "Packer forces", "Space-out", "Annulus temperatures", "Annulus pressure build-up", "Integrity summary".

Units:
- Tagged categories per V52-D10.
- k inputs use `thermalConductivity`; U outputs use `heatTransferCoef`.
- Gradients use `pressureGradient`.
- Tables convert through `_uFmt`.

`window.calcIntegrity()` publishes `WTS_state.integrity = {ok, governing:[…], apb:{worst}, ts}`. It recalculates on `wts:unit-system-changed` and `wts:wellperf-model-changed`, event-driven with no timer.

#### 5.2.6 Methods (D17 table: every row is provisional or an assumption; none is verified, so none is a default over a verified alternative)

| Register key | Method | Source (author, title, year) | Status | Test |
|---|---|---|---|---|
| `integrity.rating.barlow` | burst, 87.5 % minimum wall | thin-wall hoop stress (engineering formula); the standard document is pending (O52-2) | assumption | R52-BARLOW-C/T |
| `integrity.rating.lame` | thick-wall stresses at the inner wall (used in VME) | Lamé, Leçons sur la théorie mathématique de l'élasticité des corps solides, 1852 | provisional | L52-VME-TOP / PACKER |
| `integrity.collapse` | collapse rating | user-entered / table (pending, O52-2); null → "collapse rating needed" | assumption | R52-COLLAPSE-NULL |
| `integrity.vme` | von Mises equivalent stress, triaxial check | von Mises, Mechanik der festen Körper im plastisch-deformablen Zustand, 1913 | provisional | L52-VME-* |
| `integrity.ellipse` | reduced yield in tension (information curve) | Holmquist & Nadai, A theoretical and experimental approach to the problem of collapse of deep-well casing, 1939 | provisional | R52-ELLIPSE |
| `integrity.loads` | load-case definitions, back-up rule, pressure-area axial | engineering practice | assumption | L52-* |
| `integrity.df` | default design factors 1.10 / 1.00 / 1.30 / 1.25 | none | assumption | integ-loads |
| `integrity.bending` | σ_b = E·r·κ = 218.166·OD·DLS | beam theory | assumption | T52-BEND |
| `integrity.tsf.lubinski` | piston, ballooning, helical buckling (F_f, n, ΔL2) | Lubinski, Althouse & Logan, Helical buckling of tubing sealed in packers, 1962 | provisional | T52-STEP1 |
| `integrity.tsf.hammerlindl` | anchored / landed / combination strings, packer-to-casing load | Hammerlindl, Movement, forces and stresses associated with combination tubing strings sealed in packers, 1977; Hammerlindl, Packer-to-tubing forces for intermediate packers, 1980 | provisional | T52-STEP1, T52-HEAT-LANDED, T52-SPACEOUT |
| `integrity.tsf.seal` | seal length = up + down envelope + margin (2 ft ASSUMED) | engineering practice | assumption | T52-SPACEOUT |
| `integrity.buckle.sin` | sinusoidal onset, inclined | Dawson & Paslay, Drill pipe buckling in inclined holes, 1984 | provisional | T52-BUCKLE-CRIT |
| `integrity.buckle.hel` | helical onset (2√2 factor; depends on the author) | Chen, Lin & Cheatham, Tubing and casing buckling in horizontal wells, 1990 | provisional | T52-BUCKLE-CRIT |
| `integrity.annT.network` | concentric radial resistances; annulus by conduction only (convection off = assumption) | Willhite, Over-all heat transfer coefficients in steam and hot water injection wells, 1967; Hasan & Kabir, Aspects of wellbore heat transfer during two-phase flow, 1994 (f(t_D), already registered) | provisional | A52-NET |
| `integrity.apb` | trapped-annulus pressure from α, c and compliance; bleed / top-up | Halal & Mitchell, Casing design for trapped annular pressure buildup, 1994; Oudeman & Bacarreza, Field trial results of annular pressure behavior in a high-pressure / high-temperature well, 1995 | provisional | P52-* |
| `integrity.apb.vacuum` | cool-down floored at 0 psig; void volume = top-up | none | assumption | P52-CHAIN |
| `integrity.apb.water` | α, c from the B_w correlation; range T ≤ 260 °F, p ≤ 5,000 psia (owner to confirm) | the B_w correlation already in 16-pvt / 48-calc-wellbore | provisional | P52-WPROPS, P52-EXTRAP |
| `integrity.apb.gascap` | real-gas cap (z from `WTS_gaspvt_z`) | arithmetic on the shipped z | provisional | P52-GASCAP |

#### 5.2.7 Worked fixture numbers (hand arithmetic, rechecked with one node script; the full list with tolerances is in the fixture)

Fixture well: see §5.2.4. 7" 26 L-80 (ID 6.276, wall 0.362) and 3-1/2" 9.3 L-80 (ID 2.992, wall 0.254); Yp 80,000 psi.

**I1 ratings**
- **Barlow burst**: 7" casing 0.875·2·80,000·0.362 / 7 = **7,240.0 psi**; tubing 0.875·2·80,000·0.254 / 3.5 = **10,160.0 psi**.
- **Body yield**: A_s = π/4·(49 − 39.388176) = 7.54911 in² → **603,929 lbf**.
- **Collapse**: null in the catalogue → `sf:null`, "⚠ collapse rating needed" (R52-COLLAPSE-NULL). The Lamé yield-regime value 7,846.39 psi is pinned as an engine field only (`R52-LAME-FIELD`) and is never displayed.

**I1 axial load (pressure-area, V52-D13)**
- Top: 26·10,300 − 0.468·10,300·7.54911 = 267,800 − 36,389.72 = **231,410.28 lbf**, σ_a 30,653.99 psi, SF 2.6098.
- At the packer (10,000 ft): 26·300 − 36,389.72 = **−28,589.72 lbf** (σ_a −3,787.17).
- Information only: buoyancy factor 0.862595, effective top tension 231,003.1 lbf.

**I1 load cases**
- **Tubing leak (burst)**: Δp 4,000 (surface) / 3,822 (packer); SF 7,240/4,000 = **1.81**.
- **Annulus test 3,000**: Δp 3,000 / 2,822; SF 2.413.
- **Gas to surface**: Δp 4,000 / 528; SF 2.54.
- **Injection 5,000**: tubing SF 2.032. Casing below the packer: 4,822 at 10,000 ft and 9,606.16 − 4,789.5 = 4,816.66 at the shoe, so it governs at 10,000 ft, SF **1.50145**.
- **Shut-in on oil**: SITHP 1,500; Δp 1,500 / 528.
- **Full evacuation**: collapse load 0.468·10,300 = **4,820.4 psi** at the shoe. With the user-entered example rating of 5,000 the SF is **1.03726**; with no rating the result is null / ⚠.

**I1 triaxial**
- **VME at the top (tubing leak)**: σ_r −4,000, σ_θ 36,783.10, σ_a 30,653.99 → VME **38,090.20 psi**, SF 2.1003.
- **VME at the packer** (σ_a −3,787.17, p_i 8,472, p_o 4,650): σ_θ 30,496.25, VME **36,849.87** = VME(862.83, 3,822, 0) (shift identity), SF 2.1710.
- **Ellipse** (information): σ_a/Yp 0.383175 → Yp_a **60,139.89 psi**.

**5.0 MAASP, annulus A** (wellhead rating 10,000; collapse 10,000 is a user input)
- Outer burst at the surface: 6,581.82.
- Outer burst at the packer: 6,759.82.
- Tubing collapse: **6,528.0 → governing; MAASP 6,528.0 psi**.

**I2 test-string areas**
- A_o 9.62113, A_i 7.03093, A_p 12.56637, A_s 2.59019 in².
- I 3.43234 in⁴, r_c 1.388 in.
- w = 0.775 + 0.26202 − 0.35855 = 0.67847 lb/in (fluid weight = gradient/12).

**I2 step 1** (tubing +5,000 psi, ΔT̄ −30 °F)
- Effects: ΔL1 **−42.7415**, ΔL3 **−32.5733**, ΔL4 **−24.84**.
- Buckling: F_f 62,831.85, n 7,717.32 ft, ΔL2 **−13.6083**.
- Free total **−113.7632 in**.
- Anchored: F_pk **64,855.08 lbf**.
- Tubing bottom: F_b 25,594.56, VME 32,177.51, SF 2.486.
- Packer-to-casing load: **156,700.23 lbf**.

**I2 heating +60 °F**
- Free packer: **+49.68 in** (F_f = 0, no buckling).
- Landed packer: F_pk **−30,142.20 lbf**, ΔL2 −3.1318 in, n 3,702.22 ft.

**I2 space-out**
- **Free packer, envelope over step 1 + heating**: up 113.7632 + down 49.68 = **163.4432 in = 13.6203 ft**, seal length **15.6203 ft** (margin 2 ft ASSUMED). The single-step value of the first draft (11.48 ft) would have bottomed out the seals on heating.
- **Landed packer with locator, slack-off 20,000 lbf**: ΔL_so = −30.8857 − 1.3788. Step 1 relative = **−81.4986 in**, downward 0 (locator) → seal **8.7916 ft**. Heating with the slack-off: F_pk **−47,934.31 lbf**.
- Slack-off on a free packer → `SLACKOFF_NEEDS_LOCATOR`.

**I2 buckling onset and bending**
- At 30°: sinusoidal **10,033.26 lbf**, helical **14,189.17 lbf**.
- Bending, 3°/100 ft on 7": **4,581.49 psi**.

**I4 annulus temperature** (one depth, T_f 250, T_ei 200; t 720 h = `heat.tProd_d` 30, ke 1.4, alpha 0.04, dwb 8.5 in, the well-model defaults)
- t_D 229.603, f(t_D) 3.13264.
- R = [0.00096, 0.25817, 0.00067, 0.06180, 0.35613], ΣR 0.67773.
- q′ **73.776 Btu/hr·ft**; T_A **240.41 °F** (mean of the two walls, an assumption); U_to **3.3935 Btu/hr·ft²·°F** (19.269 W/m²·K in Metric).

**I3 APB** (annulus A, 200 bbl, ΔT̄ +100, α 2.5e-4, c_f 3.125e-6)
- Rigid: **8,000 psi** (✗ vs 6,528).
- Thin-wall ballooning: c_ann 1.04609e-6 → **5,993.63 psi** (✓, margin 534.37).
- Chain: bleed to 1,000 → **4.16578 bbl**; cool −100 → vacuum, floored at 0 psig (assumption), top-up **4.16578 bbl**.
- Gas cap: **33.003 psia** ideal, 32.911 with c_f and ballooning.
- Water at 5,000 psia / 150 °F: α 2.7782e-4, c 3.1950e-6. This is the edge of the range, so no warning. At 5,001 psia or 261 °F the result carries `PROPS_EXTRAPOLATED`.

#### 5.2.8 Lane details

**5.2/L1 — Ratings, load cases, page shell.**

Engine `49-calc-wp-integ-loads.js`:
- GRADES, `ratings`, `sithp` (V52-D12).
- The seven load definitions over the well model, with pressure-area axial loads (V52-D13).
- Lamé stresses at the inner wall, VME, SF per kind (collapse null-safe), governing point.
- `triaxial` envelope (bisection on ΔP for 181 axial values between −tension and +tension rating, at p_o = 0), `validateRec`.

Edits:
- `49-calc-wp-integrity.js`: rating source, card link and verdict row, the `validateRec` delegate used by A52-1, merge-not-replace namespace.
- The 5.1 `wellintegrity` ("Well Integrity Check") template block list.

Page:
- Tabs ①–③ and ⑥, and the extension host for ④ / ⑤.
- Schematic marks, the two import buttons, "Steps from the Test Data Sheet" wiring (calls B's `steps.fromTestlog`).
- CSV, Notes, the unit-category add-if-absent block.

Register entries: `integrity.rating.*`, `integrity.collapse`, `integrity.vme`, `integrity.ellipse`, `integrity.loads`, `integrity.df`, `integrity.bending`.

Tests ≈ 42:
- `integ-ratings`: R52-*; null collapse → sf null + ⚠; `lameYield_psi` absent from the page and the report model.
- `integ-loads`: L52-*, M52-MAASP-A; every case lists every point; SITHP source order (user / shutIn / prColumn); DF edits; empty model → notice.
- `integ-triaxial`: envelope symmetry, shift identity, ratio of every point.
- `integ-page`:
  - render, autosave, hub tabs;
  - Metric + decimal-comma round trip including the k / U fields (`thermalConductivity` / `heatTransferCoef`, never `heatTransfer`);
  - report snapshot ≤ 60 kB, phone 390 px;
  - no pending timer; recalculation on `wts:wellperf-model-changed`.
- `integ-identity`:
  - casing page `#ct_res` byte-identical vs the 5.1 tree for 3 inputs;
  - 5.0 `wp-integrity` L5 cases identical;
  - wellperf FI1–FI9;
  - a model without `integrity.v52` reads exactly as 5.0.

**5.2/L2 — String forces + annulus temperatures.**

Engine `49-calc-wp-integ-tsf.js`:
- **Geometry**: `rc` = (casing ID − tubing OD)/2 at each depth; tapered / combination strings per Hammerlindl 1977, one section per string row.
- **Step temperatures** (V52-D5): ΔT̄ is the length-weighted mean of T_step − T_set.
- **Step pressures**: THP or casing pressure plus hydrostatics. The flowing profile comes from the `WTS_wp_system` traverse rows when a solve exists; otherwise warning `NO_TRAVERSE`.
- **Effects**: the four effects with the full Lubinski ballooning term; the neutral-point correction.
- **Solve**: free / anchored / landed by bracketed bisection (≤ 200 iterations, `NO_CONVERGE`).
- **Slack-off**: only with a landed packer (`SLACKOFF_NEEDS_LOCATOR`).
- **Space-out**: the seal envelope over all steps (names the two governing steps).
- **Also**: onset loads per inclination; buckling bending stress D·r_c·F_f / (4I) added to the tubing VME; the packer-to-casing load.
- **Importer**: `steps.fromTestlog(periodIds)`.

`annulusTemps`:
- The network per depth on the tubing profile; radii and earth terms from `relax` and `well.heat`.
- Conduction-only annulus; `annT.convection` gives warning `CONVECTION_NOT_MODELLED`.
- The `layers` table for the explicit "Use these U values on Well Performance" write (into `geo.layers` through `WTS_wp_model.write`, O52-8).

UI `49-calc-integ-tsfui.js`: tab ④.

Register: `integrity.tsf.*`, `integrity.buckle.*`, `integrity.annT.network`.

Tests ≈ 32:
- `integ-tsf`: T52-*, sign rule, set-relative chaining, envelope over steps, `SLACKOFF_NEEDS_LOCATOR`, combination string = sum of sections, deviated well (TVD for weight, MD for length).
- `integ-annt`: A52-NET; as the annulus R → 0 the network U tends to the relax U; profile monotone; injection direction; the layers write only on click.
- `integ-tsfui`.

**5.2/L3 — Annulus pressure build-up.**

Engine `49-calc-wp-integ-apb.js`:
- **Annulus volumes**: `WTS_tubulars.annularCapacity` over each annulus' MD range; a user V overrides.
- **Fluid properties** (V52-D6): `PROPS_EXTRAPOLATED` outside 260 °F / 5,000 psia.
- **Compliance** (V52-D7).
- **Gas cap**: real-gas bisection.
- **Chain march**: heat, bleed, top-up, vacuum floor at 0 psig (labelled as an assumption).
- **Open annulus**: no build-up.
- **Limits**: the 5.0 `compute()` and the I1 ratings of the bounding strings. With no inner collapse rating the verdict is `needsRating`, never ok.
- **Verdict**: ok / warn (> 90 % of the limit) / fail / needsRating.

UI `49-calc-integ-apbui.js`: tab ⑤.

Register: `integrity.apb`, `.apb.vacuum`, `.apb.water`, `.apb.gascap`.

Tests ≈ 25:
- `integ-apb`: P52-*, chain order, constant vs correlation, vacuum label, P52-EXTRAP, open annulus, 5.0 limits reused (not recomputed), needsRating.
- `integ-apbui`.

#### 5.2.9 Wave 0 (lead) and checks on the 5.1 tree

1. **Fixture and stubs**: fixture `_v5x-52-shapes.js` (values below, `FIXTURE_MODEL`); `v5x-52-shapes.test.js` (hash pin, API presence, **A52-1 assertion**: `'integrity'` in `WTS_wp_model.TABLE_KEYS` and kept by a round trip); stubs for the six new files.
2. **W52-C2**: the 5.0 `49-calc-wp-integrity.js` merges into `G.WTS_wp_integrity` (else 5.2/L1 changes it).
3. **Other checks**:
   - **W52-C4**: the 5.0 `WTS_tubulars` rating fields as shipped.
   - **W52-C5**: the 5.1 template module name and its block-selection rule.
   - **W52-C6**: `WTS_testlog.periods()` row fields `whp_psig`, `wht_F`, `csg_psig`.
   - **W52-C7**: `thermalConductivity` / `heatTransferCoef` are still registered add-if-absent by `49-calc-wellperf.js` `_cats()` (if renamed, follow the shipped names).
   - (W52-C1 became the A52-1 assertion; W52-C3 settled: `blendPpg`.)
4. **Hub side effects**: grep over help modules, `help-shots.js` recipes, `gui-sweep.js` and `tests/*.test.js` for `data-p="casing"`, `nav('casing')` and the label "Casing & Tubing Size". Found on the 4.7 tree:
   - `48-calc-help-welltest.js` routes array (l. 10; add `'integrity'`; the `casing` guide stays);
   - `tests/calc-g2.test.js` (`app.hook.nav('casing')`, l. 165 / 197 / 235 / 720; navigation to a hub member works, re-run only);
   - `tests/review-units-reports.test.js` l. 108 (re-run);
   - `tests/units-f47.test.js` l. 321 (unchanged);
   - no `help-shots.js` recipe names the casing row.
   Re-run the grep on the 5.1 tree and list any new hits.
5. **Host and sidebar**: `__NAV_HUBS.tubulars`, `__NAV_ORDER` + `'integrity'`. In `sidebar-nav.test.js`:
   - HUBS gains `tubulars: ['casing','integrity']`;
   - the **visible** Well Test & Flowlines rows are asserted exactly as `['wts','testlog','bottomsup','hub:tubulars','flowline','lineheat','pipesz']` (7);
   - separately, `casing` and `integrity` are `.nav-hub-member` buttons and `#hubTabs` lists both.
6. **Help**: stub guide `integrity` in `48-calc-help-welltest.js` and the byte measurement of §5.2.11 against the per-file cap (35.38 kB today in `help-content.test.js`).

#### 5.2.10 Tests (≈ +100) and gates

New test files:
- 5.2/L1: `integ-ratings`, `integ-loads`, `integ-triaxial`, `integ-page`, `integ-identity`.
- 5.2/L2: `integ-tsf`, `integ-annt`, `integ-tsfui`.
- 5.2/L3: `integ-apb`, `integ-apbui`.
- Lead: `v5x-52-shapes`.

Gates (integrator, on the built HTML):
- **Smoke**: namespaces `WTS_wp_integrity.ratings / loads / triaxial / sithp / stringForces / annulusTemps / apb`, registry entry `integrity`, no stubs left.
- **Acceptance**: `accept-test --html --integration --workers 1` all green.
- **Regression**:
  - `calc-g2` unchanged;
  - `sidebar-nav` updated;
  - 5.0 `wp-integrity` and its A52-1 round-trip test;
  - `methods-register` (every `integrity.*` key listed);
  - `report-snapshots`;
  - `wellperf-validate.js --html --gate --check --time` and wellperf-identity FI1–FI9.
- **Names, help, GUI**: `v5-names`; help caps; `gui-sweep.js --route integrity,casing` desktop and `--mobile`.

Budgets (container Node):

| Item | Budget |
|---|---|
| loads, 3 strings × 7 cases | ≤ 20 ms |
| triaxial envelope | ≤ 5 ms |
| string forces per step, incl. the relaxation profile | ≤ 15 ms |
| APB, 3 annuli × 20 chain steps | ≤ 20 ms |
| page first render (Chromium) | ≤ 150 ms |
| `integrity` sub-object | ≤ 24 kB |

#### 5.2.11 Help need (owner cap decision O52-1)

| Item | Text raw | Text gzip |
|---|---|---|
| Guide `integrity` (purpose, inputs, the seven load cases, the SITHP source, sign rule, limit plot reading incl. "collapse rating needed", space-out envelope, APB chain, provisional labels, what is not modelled) | ≈ 7.8 kB | ≈ 2.9 kB |
| Two "How do I…" tasks | ≈ 1.1 kB | ≈ 0.4 kB |
| Glossary terms (ballooning, fictitious force, slack-off, seal travel) | ≈ 0.45 kB | ≈ 0.17 kB |
| **Total** | **≈ 9.35 kB** | **≈ 3.47 kB** |

No images. Per-file caps: `48-calc-help-welltest.js` +8.9 kB (cap 35.38 → ≈ 44.3 kB); `48-calc-help-start.js` +0.45 kB. Measured at Wave 0 and again at integration; the cap moves by the measured need.

#### 5.2.12 Risks

- **Output read as a design approval.** Mitigations: "screening — not a design certification" on every block; every limit listed; the governing limit named; null collapse shows ⚠, never ✓; the Lamé yield-regime value is never shown.
- **Sign errors between lanes.** Mitigations: frozen V52-D9 and V52-D13; fixture cases in both signs; cross-lane tests (B's restraint forces = A's axial input; C's limits = A's ratings).
- **Space-out under-sized.** Mitigation: the envelope over all steps, with the governing pair named.
- **Buckling non-convergence.** Mitigations: bracketed bisection, iteration cap, warning.
- **5.0 storage gap.** Mitigation: amendment A52-1 to 5.0; the Wave-0 assertion blocks 5.2 if it is missing.
- **Load order.** Mitigation: W52-C2.
- **APB properties extrapolated** (above 260 °F or 5,000 psia, exactly the high-pressure cases). Mitigations: `PROPS_EXTRAPOLATED`; constant mode offered; owner to confirm the range (O52-6).
- **Steady temperatures under-predict early-time heat-up.** Stated limitation.
- **Hub relabel breaks a test or help reference.** Mitigation: Wave-0 grep list (§5.2.9 item 4).
- **Help caps.** O52-1; no screenshots.

#### 5.2.13 Owner decisions (defaults the lanes build with)

| # | Question | Default |
|---|---|---|
| O52-1 | Help caps +9.35 kB raw / +3.47 kB gzip, no images | approve |
| O52-2 | Collapse standard (collapse regimes, table ratings) | ship provisional; collapse user-entered; null → "collapse rating needed"; Barlow burst labelled as an assumption |
| O52-3 | Default design factors (burst 1.10, collapse 1.00, tension 1.30 on body yield, triaxial 1.25) | as listed, ASSUMED, editable per well |
| O52-4 | Hub name "Casing & Integrity" (casing page unchanged) | yes |
| O52-5 | Published worked examples (packer forces, APB) to make rows verified | ship provisional until provided |
| O52-6 | APB water properties: B_w correlation default, validity range 260 °F / 5,000 psia | B_w correlation, warning outside the range, constant mode as option; owner confirms the range from the source |
| O52-7 | Bending in doglegs on by default in the VME check | on (conservative) |
| O52-8 | "Use these U values on Well Performance" (writes the heat-layer table) | explicit button; never automatic |
| O52-9 | Approve amendment A52-1 (5.0 L5 also owns `49-calc-wp-model.js` for the `integrity` key) | yes; required for 5.0's own §3.5 |

#### 5.2.14 Records

##### Wave 0 (lead, 2026-12-05, branch `v52/w0` from `70725a1` = 5.1 as merged)

Owner decisions: O52-1 … O52-9 are taken at their defaults (§5.2.13); XO-1 default (host data edit, no `v52-nav-host-patch.js`). **O52-9 / A52-1 holds
on the shipped tree** (no 5.0 fix needed): `'integrity'` is the last of `WTS_wp_model.TABLE_KEYS` (after `dyn`), `validate()` hands it to
`WTS_wp_integrity.validateRec` (24 kB cap, `INTEGRITY_TOO_BIG`) and `read()` copies it to `M.integrity`; 5.0 `wp-integrity` WI5 covers the round
trip. `v5x-52-shapes` X52-2 asserts it again with the full 5.2 record (write → read → project payload → open → read), with the 5.0 step-① card save
(it clones the whole stored record, so every 5.2 sub-key and `v52` stay) and with the new sub-key writer.

Delivered:
- **Stubs** (5.0 / 5.1 pattern, adapted to a shared namespace). `49-calc-wp-integ-loads.js` (`ratings`, `sithp`, `bendingStress`, `loads`, `triaxial`),
  `49-calc-wp-integ-tsf.js` (`stringForces`, `annulusTemps`, `steps.fromTestlog`) and `49-calc-wp-integ-apb.js` (`apb`) MERGE into
  `G.WTS_wp_integrity`; each function answers `{ok:false, code:'NOT_BUILT'}` and carries `fn.NOT_BUILT = true`, and the names
  `'WTS_wp_integrity:loads'` / `':tsf'` / `':apb'` are in `window.__V5_STUBS`. The namespace object never carries `NOT_BUILT` (W52-C2 below).
  `49-calc-integ-tsfui.js` / `49-calc-integ-apbui.js` merge-create `WTS_integrity_ext` and register `tsf` / `apb` stubs (tab ④ / ⑤ notice;
  `'WTS_integrity_ext.tsf'` / `'.apb'` listed). `49-calc-integrity.js` registers the final registry entry (`integrity`, "Well Integrity", navTitle
  "Integrity", group Well Test & Flowlines, icon `&#9636;`, `NOT_BUILT:true`, listed as `'integrity page'`), a not-built page with a Notes box
  (v3-ux requires one on every plug-in page) and `calcIntegrity()` publishing `WTS_state.integrity {ok:false, code:'NOT_BUILT', governing:[], apb:{worst:null}, ts:null}`.
  It also carries the **final** sub-key writer `WTS_integrity_page.read() / write(patch)` (W0-C4, W0-C8: refuses above 24 kB), which 5.2/L1 keeps unchanged.
- **Host** (XR-10 / XO-1, a data edit of the host, plus the markup the two table lines need): `__NAV_HUBS.tubulars = {title:'Casing & Integrity',
  members:['casing','integrity']}`, `'integrity'` after `'casing'` in `__NAV_ORDER`, and — not in XR-10's two lines but required because the casing
  button is static markup (the `chokes` precedent) — a static `.nav-hub` button `data-hub="tubulars"` (icon `&#9674;`, label "Casing & Integrity")
  before the casing button, which becomes `.nav-hub-member`. The plug-in button for `integrity` gets `.nav-hub-member` from `__hubOf`. Well Test &
  Flowlines shows 7 rows: wts, testlog, bottomsup, hub:tubulars, flowline, lineheat, pipesz; `#hubTabs` lists casing, integrity. The casing page itself
  is not edited (calc-g2 25 / 25, review-units-reports, report-snapshots, int-v51r unchanged and green).
- **Tests**: `tests/v5x-52-shapes.test.js` X52-1 … X52-6 (pin; A52-1 + storage / events; fixture well through the shipped reader; shipped shapes; stubs /
  route / hub tabs; every CASES value re-computed by hand arithmetic, independent of any engine, incl. the `_BwLocal` water properties read from the
  48-calc-wellbore source); `v5-shapes` V5S8 (the shared pin); `v5-names` FILES (every 5.2 file of §2.2); `sidebar-nav` (HUBS `tubulars`, visible rows
  with `hub:tubulars`, the member order, the hub label); `help-content` `GUIDE_PENDING = ['integrity']` (W0-8). Smoke: two stub-aware 5.2 checks
  (355 → 357). Round 9 rebuilt, www synced.
- **Harness hooks**: none needed. Probed: a lane test seeds `wts_wellperf_model` (FIXTURE_RECORD) and `wts_page_wellperf` (`{f: FIXTURE_SCALARS}`)
  through `app.storage` after load and `WTS_wp_model.read()` returns FIXTURE_MODEL (X52-3); events are observed with `app.document.addEventListener`.
- `tests/int-v5.test.js` IV1 ("no Wave-0 stub left") is **red on the Wave-0 branch by design** (six names); it goes green when the three lanes have
  replaced their stubs and is part of the 5.2 release gate.

Fixture `_v5x-52-shapes.js`: **`v5x-52-2` → `v5x-52-4`** (`v5x-52-3` was an intermediate Wave-0 pin, never branched from), SHA-256 (LF)
`2e757342cf5ed254cb0d9ab3eb5941f0b122856d3baf4a90e7462626b172a54f` (was
`69aae4f775f82672ce0e8244cd8aff35a6c01eb2b62154476b5ec775752767d6`), pinned in `v5x-52-shapes.test.js` X52-1 and `v5-shapes.test.js` V5S8. Every
numeric value of CASES was recomputed (108 hand checks in a scratch script, then X52-6 in the repo): **all hold**; the water α / c (2.7782e-4 / 3.1950e-6
at 5,000 psia / 150 °F) are central differences of the shipped `_BwLocal` (16-pvt `Bw_meehan` has the same coefficients).

Corrections (each proven on the shipped tree):

| # | Fixture key | Was | Now | Why |
|---|---|---|---|---|
| W0-C1 | `FIXTURE_MODEL` (+ new `FIXTURE_RECORD`, `FIXTURE_SCALARS`, `PATM`) | survey rows `{md, inc, azi}`, `well.perfs: [{topMd, botMd}]`, `res.pr: 5000` "psig", integrity without `v` | survey `[[0,0,0],[10300,0,0]]`, `well.perfTopMd 10100 / perfBotMd 10200`, `res.pr 5014.696` (psia = 5,000 psig with PATM 14.696), `integrity.v: 1`; the stored record + page scalars that `read()` turns into it | `validate()` keeps only array rows (`[[md, inc, azi]]` or `[[md, tvd]]`): the object rows were all dropped (`ROWS_DROPPED`). Perforations, p̄r and the heat settings are page scalars (`wp_perfTop`, `wp_perfBot`, `wp_pr`, `wp_heat`, `wp_Uto`, `wp_tprod`, `wp_ke`, `wp_alpha`, `wp_Ubasis`, `wp_dwb`), not record keys. `wp_pr` is tagged `pressureA` and `49-calc-wp-system.js` subtracts `PATM = 14.696`. The 5.0 `validateRec` sets `v: 1` |
| W0-C2 | `M52-MAASP-A` | `expected {burstSurface 6,581.82, burstPacker 6,759.82, collapsePacker 6,528.0, …}` | `computeSpec` (the shipped input names) and `expected {limits:{burst 6,581.82, collapse 6,528.0, wellhead 10,000}, governing 'collapse', maasp 6,528.0}` | The shipped 5.0 `compute()` (which 5.2 reuses, never recomputes) returns one limit per kind and clamps the hydrostatic term: `burst/DF − max(0, (G_ann − G_back)·TVD)`; (0.4472 − 0.465)·10,000 = −178 → 0, so there is no 6,759.82 limit. MAASP and the governing kind are unchanged |
| W0-C3 | `API` | `validateRec` owned by 5.2/L1 in `49-calc-wp-integ-loads.js`; `GRADES` in the same file (§5.2.3, §5.2.8) | `validateRec` and `GRADES` are 5.0 names; 5.2/L1 extends `validateRec` **inside `49-calc-wp-integrity.js`** for the 5.2 sub-keys; `steps.fromTestlog` (5.2/L2) and `WTS_integrity_page.read / write` added | Round 9 loads `49-calc-wp-integ-*.js` before the 5.0 file, which assigns `NS.validateRec`, `NS.GRADES` (frozen, the same values) last: a definition in the loads file would be overwritten. The 5.2 cleaner must leave `v52` and unknown keys unchanged (5.0 WI5 writes `v52: {loads:[1,2,3]}` and `v52: 1`) |
| W0-C4 | `STORAGE.write`, `STORAGE.subKeys`, `EVENTS`, `RATING_SOURCE` (new) | "writing through `WTS_wp_model.write({integrity})` fires `wts:integrity-changed`" | one writer `WTS_integrity_page.write(patch)` (read → replace only the named 5.2 sub-keys, `null` removes one → `v52: 1` → write → dispatch); the event follows `wts:wellperf-model-changed`; 5.0 `rating()` source `'table'` (an entered value) maps to 5.2 `'user'` | `write()` replaces the whole `integrity` key and fires only `wts:wellperf-model-changed`; no 5.2 lane owns `49-calc-wp-model.js`, so three lanes plus the 5.0 card would clobber each other without one read-merge-write writer. 5.0 `rating()` calls an entered value `'table'`, while 5.2 reserves `'table'` for a standard table (O52-2) |
| W0-C5 | `TEMPLATE`, `RBOX_TITLES` (new) | XR-1 in prose only | the `wellintegrity` built-in gains `{type:'pages', heading:'Well integrity', pages:['integrity'], blocks:{include: RBOX_TITLES}}` right after the section headed "Annulus pressure limits"; section types `client,pages×6,signoff,runsnap` | `reptpl.test.js` RT5 deep-compares the built-in with the frozen 5.1 F7; 5.2/L1 updates RT5 to F7 + this section (reptpl.test.js is a test, the 5.1 fixture stays frozen) |
| W0-C6 | `SOURCES` (new) | §5.2.2 / W52-C6 assumed `PERIOD.rows` are rows | `PERIOD.rows` are **indices** into `WTS_testlog.compute(rows, setup).rows`; `shutIn(M)` returns `sithp` (psig); `WTS_tubulars` has no rating fields | Run in the harness (X52-4) |
| W0-C7 | `ROUTE.hubButton` (new) | — | label "Casing & Integrity", icon `&#9674;` (the casing row's), member labels | The hub button is static host markup (W0 host item above) |
| W0-C8 | `STORAGE.write`, `SOURCES.casingPage`, `L52-SHUT` | writer without a size rule; casing page "`{f: {ct_cas, ct_tub, …}}`" unprobed; `L52-SHUT input {pr: 5000}` | the writer refuses above the 24 kB cap (`INTEGRITY_TOO_BIG`, nothing written, no event); `wts_page_casing = {v:1, t, f:{ct_cas, ct_tub, ct_cl, ct_tl} (strings; ct_cas / ct_tub = option indices)}` + the flat legacy copy `wts_casing`; `L52-SHUT input {pr_psig: 5000, prDatumTvd: 10000}`, expected adds `sithpAtMidPerfDatum: 1447.5` | Over the cap `WTS_wp_model.write` answers `ok:true` with `INTEGRITY_TOO_BIG` and drops the whole key — the 5.0 annuli and SCP log with it (5.0 WI5) — so the writer must refuse first (X52-2). The casing page was opened in the harness: index 5 = `casing-5-18` = the 6th option (X52-4). `M.res.pr` is psia (W0-C1); the hand numbers put p̄r at the packer (10,000 ft TVD) while the well builder's reference is the mid-perforation (10,150 ft, X52-3): `sithp(M, opts)` takes the column from `opts.prDatumTvd` when given, else from `W.nodes.midPerfTvd` |

Re-checks W52-C2 … C7 and the other assumed shapes on the 5.1 tree:

| Re-check | Result | Consequence for the lanes |
|---|---|---|
| A52-1 (W52-C1) | **Pass** (above) | none — no 5.0 fix |
| W52-C2 | **Pass, with a condition.** The 5.0 file merges (`NS = existing && !existing.NOT_BUILT ? existing : {}`), loads after every `49-calc-wp-integ-*.js` (order read from the `// ─── BEGIN …` markers of the rebuilt `combined-round9.js`: integ-apbui, integ-tsfui, integrity, …, wp-integ-apb, wp-integ-loads, wp-integ-tsf, wp-integrity) and removes only the exact name `'WTS_wp_integrity'` from `__V5_STUBS`. `WTS_wp_model.validate` also skips `validateRec` when the namespace is `NOT_BUILT` | **Never set `NOT_BUILT` on `WTS_wp_integrity`** (stubs flag functions); the 5.0 file needs no edit for the merge. W0-C3 for `validateRec` / `GRADES` |
| W52-C4 | **Fails.** `WTS_tubulars` rows (`40-calc-tubulars.js`) carry no `grade / Yp_psi / burst_psi / collapse_psi / source`; the 5.0 ratings live in `WTS_wp_integrity.rating({key, grade})` (wellperf-identity FI6 pins the catalogue). `rating()` of `casing-7-26` L80 = Barlow 7,240, collapse null | 5.2/L1 takes catalogue ratings from `rating()` (Barlow) and never from `WTS_tubulars`; collapse stays user-entered (V52-D8, O52-2) |
| W52-C5 | **Pass.** Module `49-calc-reptpl.js` (`WTS_reportTpl.BUILTINS`, pushed into `RT_BUILTIN` by `ensureBuiltins`); block rule: `blocksFor(tpl, route)` takes the first section with `blocks` whose `pages` contain the route; `applyBlocks` keeps the input / result sections whose title equals an `include` entry (normalised), minus `exclude` | W0-C5. With `include` = the ten rbox titles only, the input cards of the integrity page are not in that template (the plan's choice; the page report itself is unaffected) |
| W52-C6 | **Pass, with a different shape** (W0-C6). Fields `whp_psig`, `wht_F`, `csg_psig` (and `t` in h) on the computed rows; a shut-in period has `kind 'shutin'` | `steps.fromTestlog` reads `compute(...).rows[P.rows[last]]` (or the stored rows when called without rows) |
| W52-C7 | **Pass.** `49-calc-wellperf.js` `_cats()` registers `pressureGradient`, `heatTransferCoef` (×5.678263), `thermalConductivity` (×1.730735), `tempDiff` add-if-absent in `WTS_units.CATEGORIES` | `49-calc-integrity.js` repeats the same block (V52-D10) |
| V52-D2 | **Pass** (probed, W0-C8). `wts_page_casing` holds the option indices; `WTS_tubulars.hostCasingKeys` / `hostTubingKeys` map them | — |
| V52-D5 | **Pass.** `WTS_wp_well.relax` returns `U_to, U_in, Ubasis, r_to, r_ti, rwb, rwbSource, ke, alpha, t_hr, tProd_d`; `NS.enthalpy`, `NS.heatFlow`, `NS.schematic` exported | — |
| V52-D6 | **Pass.** `_BwLocal` / `_Bw` (16-pvt `Bw_meehan` first) and `WTS_wellbore.rhoAt(p, T, fluid)` exported; `_BwLocal` itself is not exported, so the lane differentiates `rhoAt` (or `Bw_meehan`) | — |
| V52-D12 | **Pass, field named** (W0-C6): `WTS_wp_system.shutIn(M).sithp` psig; on the fixture well (oil defaults) 3,989.3 psig (gas-filled worst case) | source tag `'shutIn'` reads `.sithp` |
| §5.2.2 complfluids | **Pass.** `WTS_state.complfluids.blendPpg` (null until the page has computed a blend) | — |

Other differences between the plan and the shipped tree:
- **W0-8 Help (no cap change at Wave 0).** Measured: help files 393,197 B raw of the 393.2 kB `SUM_CAP` (3 B left) and 136,413 B gzip of 136.5 kB (87 B
  left); `48-calc-help-welltest.js` 37,232 B of its **37.26 kB** cap (the plan's "35.38 kB" is stale: 5.0 moved headroom to welltest), `48-calc-help-start.js`
  23,097 of 23.1 kB. A stub guide does not fit, so `integrity` waits in `GUIDE_PENDING` (the 5.0 precedent) and is **not** in the welltest factory `routes`
  (the routes-equal-guides check). Under O52-1 (default: raise by the measured need, estimate ≈ 9.35 kB raw / ≈ 3.47 kB gzip) the integrator writes the
  guide, measures it and raises `SUM_CAP` / `GZIP_CAP` and the welltest / start per-file caps by exactly that amount; `GUIDE_PENDING` is empty again at the
  5.2 gate.
- **Hub grep on the 5.1 tree** (§5.2.9 item 4): `tests/calc-g2.test.js` (nav('casing'), 4 places) and `tests/review-units-reports.test.js` (l. 108) — green
  unchanged; `tests/int-v51r.test.js` l. 110 (`show(app, 'casing', …)`, new since 5.1) — green unchanged; `tests/units-f47.test.js` (exemption list) —
  unchanged; `48-calc-help-welltest.js` routes (`integrity` added by the integrator with the guide) and **the casing guide's step "Select **Casing &
  Tubing** in **Well Test & Flowlines**"** (l. 181), which after the hub reads through "Casing & Integrity" — the integrator rewrites it with the guide
  (help cap); `48-calc-help-safety.js` `related: ['casing']` (still a live route). No `help-shots.js`, `gui-sweep.js` or `ux-layout-check.js` reference.
  Also green with the hub and the new page: sidebar-nav 9, a11y 11, help-page 11, help-content 8, v3-ux 16, calc-registry 6, units-f47 12, units-sweep 8,
  fmt-f47 8, reptpl 13, report-snapshots 2, platform-reports 6, wp-integrity 7, buildup-review 19, dfit-ui 20, shell-v5 9 (the palette lists the hub
  members), wellperf-page 14, wellperf-course 5, welldyn-page 24, cheminj-page 9, buildup-page 32; `build-user-guide.js --check` ok.
- **`tests/int-v51.test.js` I51-1** asserted the whole `__V5_STUBS` list empty, a second release-wide gate. It is scoped to the four 5.1 names (the
  release-wide gate stays int-v5 IV1), so 5.1's own integration test stays green while 5.2 stubs exist: 7 / 7.
- **Load order (§5.2.3 "File numbering")** confirmed, and it also covers the UI files: `49-calc-integ-*ui.js` load before the page `49-calc-integrity.js`,
  so `WTS_integrity_ext` is merge-created by whichever loads first.

Gates at Wave 0:
- `node --check` of the extracted main script; smoke 357 / 357; `rebuild-check.js` ok.
- `accept-test --sources`: `v5x-52-shapes` 6 / 6 (also `--html`), `v5-shapes` 8 / 8, `v5-names` 1 / 1, `sidebar-nav` 9 / 9, `help-content` 8 / 8
  (6144 MB), `int-v51` 7 / 7 and the regressions listed above. `int-v5` 4 / 5 (IV1 red by design).
- Not run at Wave 0 (integrator gates): the full `accept-test --html --integration`, `wellperf-validate`, `welldyn-validate`, `help-shots --check`,
  `gui-sweep`, `ux-layout-check`, `wts3d-test`, server tests (no server change).
- The hash pins of the frozen fixtures (V5S1 5.0, V5S6 5.1) are unchanged; no frozen fixture or engine was edited.

##### 5.2/L1 — Ratings, load cases, page shell (lane, 2026-12-05, branch `v52/L1` from `v52/w0`)

Owner decisions at their defaults (O52-2 collapse entered only, O52-3 design factors 1.10 / 1.00 / 1.30 / 1.25 assumed and editable, O52-7 bending on).
Files: new engine `49-calc-wp-integ-loads.js` (replaces the Wave-0 stub: `ratings`, `sithp`, `bendingStress`, `loads`, `triaxial`, plus `reducedYield`,
`vme`, `pipeFor`, `LOAD_CASES`, `DF_52`, `FLUIDS_52`); the page part of `49-calc-integrity.js` (the Wave-0 writer block kept byte-identical, checked
against `v52/w0`); edits to `49-calc-wp-integrity.js` (5.0) and `49-calc-reptpl.js` (5.1); tests `integ-ratings` (6), `integ-loads` (5), `integ-triaxial` (3),
`integ-page` (4), `integ-identity` (3) and `reptpl` RT5 updated (W0-C5). Round 9 rebuilt, www synced.

Numbers against the fixture (engine value = fixture within its tolerance AND an independent hand line in the test): Barlow 7,240.000 / 10,160.000 psi;
A_s 7.549109 in², body yield 603,928.71 lbf; D/t 19.33702, `lameYield_psi` 7,846.387 (engine field, absent from the page, the CSV and the report model);
L52-TLEAK ΔP 4,000 / 3,822, SF 1.81; L52-TEST 3,000 / 2,822, SF 2.41333; L52-GTS 4,000 / 528, SF 2.54; L52-INJ tubing ΔP 5,000, SF 2.032, casing below
the packer 4,822 / 4,816.66, burst SF 1.50145 at 10,000 ft; L52-SHUT 1,500 → 5,000 (ΔP 1,500 / 528), SITHP 1,447.5 with the mid-perforation datum;
L52-EVAC 4,820.4 psi at the shoe, SF 1.03726 with the entered 5,000 (null / needsRating without a rating); L52-AXIAL top 231,410.28 lbf, σ_a 30,653.99,
SF 2.60977, at the packer −28,589.72 lbf (σ_a −3,787.17), BF 0.86260, effective 231,003.05 lbf; L52-VME-TOP σ_θ 36,783.10, VME 38,090.20, SF 2.10028;
L52-VME-PACKER σ_θ 30,496.25, VME 36,849.87 = VME(862.83, 3,822, 0); R52-ELLIPSE 60,139.88; T52-BEND 4,581.49 psi (k 218.1662); M52-MAASP-A through the
5.0 `compute(model)` fed by the 5.2 ratings: burst 6,581.82, collapse 6,528.0 (governing), wellhead 10,000. A deviated case (kick-off 2,000 ft, 3°/100 ft
to 30° at 3,000 ft) checks the weight term on TVD and σ_b only in the build against hand minimum-curvature arithmetic.

Deviations and decisions (the shipped tree wins; each is in the code header and a test):
- **Governing check of L52-INJ below the packer.** The fixture's "governs at 10,000 ft, SF 1.50145" is the **burst** check. Over every check the
  von Mises point at the shoe is a hair worse (Yp/VME 1.70575 / DF 1.25 = ratio 1.36460 against 1.50145 / 1.10 = 1.36495), so each case returns
  `governing` (smallest SF / DF of all checks — here triaxial at 10,300 ft) and `byKind {burst, collapse, axial, tri}`; the test pins the fixture
  value on `byKind.burst` and the triaxial value by hand.
- **Nominal weight** (L52-AXIAL needs 26 lb/ft; the fixture strings carry `tubKey: null`): the rating row's optional `lbft`, else the catalogue row
  of `tubKey`, else the `WTS_tubulars` row with the same OD and ID (casing-7-26 → 26, tubing-3.5-9.3 → 9.3), else plain-end steel 490/144·A_s with
  `WEIGHT_FROM_AREA`. `lbft` is an additive optional field of a `ratings` row.
- **SITHP per case** (V52-D12 order user → Test Data Sheet → `shutIn(M)` → p̄r column): tubing leak / gas to surface use the gas column (0.10 psi/ft) or
  the shut-in solve's gas-filled `sithp`; the shut-in-on-oil case uses the oil gradient for the p̄r column and, from the solve, `actualFluid` (a
  gas-filled SITHP under an oil column would exceed p̄r at depth). `opts.solve:false` skips the solve (the L52-SHUT test); `opts.prDatumTvd` moves the
  datum (W0-C8); `opts.testlog {id, psig}` = source `testlog:<id>` (page select `ig_ld_sisrc`, data-no-persist).
- **Strings loaded**: the production casing (innermost casing / liner covering the packer) and every tubing section; outer casings are rated, not loaded
  (`OUTER_STRINGS_RATINGS_ONLY`). Injection inside = the packer-fluid gradient (as the fixture). Points also at every survey station (dogleg changes).
- **Load verdicts** use raw SF ratios against the design factors; a point with a load and no rating is `needsRating`, never ok.
- **5.0 file** (`49-calc-wp-integrity.js`): `compute(model)` and the step-① card take the I1 ratings only when `integrity.ratings` exists (annulus j:
  inner / outer = the strings starting at the surface ordered by ID; an entered annulus value wins); `validateRec` cleans the 5.2 sub-keys in place
  (numbers coerced, bad enums dropped, wrong shapes removed with `INTEGRITY_52_SHAPE`; `v52`, unknown keys and the steps / apb / annT shapes of L2 / L3
  kept; the size rule counts the larger of the incoming and cleaned record); the card gains an `.rp-skip` box with "Open Casing & Integrity"
  (through the wellperf `data-act` route, `act('gointegrity')`) and, once the page has run, one verdict row from `WTS_state.integrity`; the
  `integrity.df` register entry is edited there (title 1.10 / 1.00 / 1.30 / 1.25) instead of a second registration (R-M4 first wins).
- **Units**: ppg inputs use `densityLiquid` (the plan's `density` is lb/ft³ in 22-units). The k / U inputs belong to the annulus temperatures (L2, tab
  ④); L1 registers `pressureGradient` / `heatTransferCoef` / `thermalConductivity` / `tempDiff` add-if-absent with lines identical to wellperf `_cats()`
  (tested) and never uses `heatTransfer`.
- **Page**: the tabs switch input panes only; every result box sits in `#ig_res`, always shown, because `collectPageReport` drops hidden elements (a
  tabbed result would leave the report and the template). Model-backed controls are in `data-no-persist` panes and written through
  `WTS_integrity_page.write`; `ig_plotStr` autosaves. Extension contract as built: `ctx = {model, loads, triaxial, state, box(name) → #ig_res_<name>,
  units}`; an extension may fill `ctx.state.apb.worst` before `WTS_state.integrity` is published; "Steps from the Test Data Sheet" calls
  `WTS_wp_integrity.steps.fromTestlog(periodIds, {})` and writes `steps` when it answers `{ok, steps:[…]}` (L2).
- **Extension contract as built (for L2 / L3)**: `WTS_integrity_ext[name]` in name order; `tabHtml(n)` fills pane ④ / ⑤ at render; `render(ctx)` after
  every calc with `ctx = {model, loads, triaxial, state, box(name) → #ig_res_<name> (the extension's slot in #ig_res, before the summary), units {dv,
  lab, fmt}}`; `act(a, btn)` / `change(el)` first refusal on every click with `data-act` / every change in `#ig_root` (return true to consume);
  `notes()` lines join the page Notes (cut at 590 characters); `csv()` lines follow the load-case CSV after a blank line; `reset()` is called when
  the well model changes from another writer (well switch, project open, Well Performance edit), before the panes are repainted. Panes ④ / ⑤ are NOT
  `data-no-persist`: an extension marks its own model-backed controls. `WTS_integrity_page.ui()` gives `{dv, lab, fmt, esc, parse, write, tab,
  setTab, metric}`.
- **Other stored fields**: `loads.tocMd` (a check point; not in the frozen storage sketch) and `ratings[].lbft` are additive optional fields; an
  out-of-range stored fluid input falls back to its default with `FLUID_DEFAULTED`.
- **Open checks name what is missing**: `loads().needs` (grade / burst rating / collapse rating per string) feeds the summary line, the governing
  row, `WTS_state.integrity.needText` and the Well Performance card row ("⚠ grade needed (string 1, 2); collapse rating needed (string 1, 2)" on a
  well that has strings but no 5.2 sub-keys yet), never "collapse" alone when the grade is the gap.
- **Schematic**: pane ③ shows `WTS_wp_view.schematic(WTS_wp_well.schematic(W, null), {marks})` with the packer and a tick at each case's governing
  depth, in an `.rp-skip` box (not in the report or the snapshot).
- **Known behaviour kept**: with a SITHP override the shut-in-on-oil case stacks the oil column on it (7,500 psi at the packer on the fixture against
  p̄r 5,000 — the override is taken as measured); the tubing's landing fluid for its as-landed axial load is the packer fluid.
- **Methods register**: seven `integrity.*` entries (rating.barlow, rating.lame, collapse, vme, ellipse, loads, bending), all provisional / assumption,
  `test: null` (the checking test is named in the note; R-M3 keeps `test` for verified rows).

Gates (container, one node process at a time, ≤ 4096 MB): smoke 357 / 357; `node --check` of the extracted main script; `rebuild-check` ok;
`accept-test --sources` and `--html` per file: integ-ratings 6 / 6, integ-loads 5 / 5, integ-triaxial 3 / 3, integ-page 4 / 4, integ-identity 3 / 3,
reptpl 13 / 13, v5x-52-shapes 6 / 6, wp-integrity 7 / 7; `--sources`: methods-register 6, calc-registry 6, v3-ux 16, sidebar-nav 9, v5-names 1,
report-snapshots 2, platform-reports 6, int-v51 7, int-v51r 9, shell-v5 9, units-sweep 8, units-f47 12, fmt-f47 8, a11y 11, calc-g2 25,
wellperf-identity 10, wellperf-page 14, review-units-reports 5; int-v5 4 / 5 (IV1 lists only the L2 / L3 stubs now — red until those lanes land);
`wellperf-validate --html --gate --check` 62 / 62. The five new files and RT5 fail on `v52/w0` (checked in a scratch base worktree). Budgets
(container Node, best of 10): loads 3 strings × 7 cases ≈ 1.0 ms (20), triaxial envelope ≈ 0.1 ms (5); page render in the harness ≈ 46 ms (the
Chromium 150 ms budget is for the integrator's sweep); the fixture's integrity record 651 B (24 kB); Quick Report snapshot of the page ≈ 16.5 kB (60).
`gui-sweep --route integrity --quick` and `--route integrity --mobile` (phone, Metric, decimal comma): 0 findings each (the sweep runs on an empty
model). A Chromium check of the built page with the fixture well seeded: first render (WTS_nav('integrity')) 51 ms at 1280 px and 44 ms at 390 px
(budget 150), no page error, no horizontal page scroll at 390 px (scrollWidth = clientWidth), no result box wider than itself.
Not run here (integrator): the full `accept-test --html --integration`, `gui-sweep --route casing`, help (no help text in this lane).

##### Lane 5.2/L2 — String forces + annulus temperatures (2026-12-05, branch `v52/L2` from `v52/w0`)

Delivered (files owned by the lane only; no shared file edited except the rebuilt Round 9 bundle, the built HTML and www, which the integrator regenerates):
- `prism-build/49-calc-wp-integ-tsf.js` (replaces the Wave-0 stub; merges into `G.WTS_wp_integrity`, never `NOT_BUILT` on the namespace; removes
  `'WTS_wp_integrity:tsf'` from `__V5_STUBS`): `stringForces(M, steps, opts)` with the pure `stringForces.kernel(spec)` and `stringForces.buckleOnset`,
  `annulusTemps(M, step, opts)` with the pure one-depth `annulusTemps.network(spec)`, `steps.fromTestlog(periodIds, opts)` (+ `steps.KINDS`, `steps.MAX` 20),
  `TSF_CONST`. Methods queued: `integrity.tsf.lubinski`, `.tsf.hammerlindl` (provisional), `.tsf.seal` (assumption), `integrity.buckle.sin`, `.buckle.hel`
  (provisional) and `integrity.annt.network` (provisional; the register lower-cases keys, so the plan's `integrity.annT.network` is listed as
  `integrity.annt.network`). No register warning.
- `prism-build/49-calc-integ-tsfui.js` (replaces the stub; removes `'WTS_integrity_ext.tsf'`): tab ④ as `WTS_integrity_ext.tsf` = {tabHtml(4), render(ctx),
  act, change, notes, csv, reset} (+ `resHtml(M)`), the four frozen result boxes "Test-string movement", "Packer forces", "Space-out", "Annulus
  temperatures", the unit-category add-if-absent block (identical to wellperf `_cats()`).
- Tests (21, every one red on `v52/w0` and green here, `--sources` and `--html`): `integ-tsf` TSF1–TSF10, `integ-annt` ANT1–ANT5, `integ-tsfui` TUI1–TUI6.

Numbers against the fixture (each through the shipped well model `FIXTURE_RECORD` + `FIXTURE_SCALARS` → `WTS_wp_model.read()`, with the fixture's own
tolerances): T52-AREAS (A_o 9.62113, A_i 7.03093, A_p 12.56637, A_s 2.59019, I 3.43234, r_c 1.388, w 0.67847 — the 9.3 lb/ft nominal weight is found in
`WTS_tubulars` by OD / ID because the fixture strings have `tubKey: null`); T52-STEP1 ΔL1 −42.7415, ΔL3 −32.5733, ΔL4 −24.84, F_f 62,831.85, n 7,717.32 ft,
ΔL2 −13.6083, free −113.7632, F1 / F3 / F4 27,677.18 / 21,092.80 / 16,085.10, anchored F_pk 64,855.08 with ΔL2 0; T52-STEP1-BOTTOM F_b −39,260.52 /
25,594.56, σ_a 9,881.33, σ_θ 27,672.44, VME 32,177.51, SF 2.48621, packer-to-casing 156,700.23; T52-HEAT-FREE +49.68; T52-HEAT-LANDED F_pk −30,142.20,
ΔL2 −3.1318, n 3,702.22 ft, F4 −32,170.20; T52-SPACEOUT free 113.7632 + 49.68 → 15.6203 ft (governing step1 / heat+60), landed + 20,000 lbf 81.4986 in up,
0 down → 8.7916 ft, heating F_pk −47,934.31, slack-off Hooke −30.8857 / buckling −1.3788, `SLACKOFF_NEEDS_LOCATOR` on free and anchored; T52-BUCKLE-CRIT
10,033.26 / 14,189.17; A52-NET t_D 229.603, f(t_D) 3.13264, R [0.00096, 0.25817, 0.00067, 0.06180, 0.35613], ΣR 0.67773, q′ 73.776, T [250, 249.929, 230.882,
230.833, 226.274, 200], T_A 240.406, U_to 3.3935 (19.269 W/m²·K) — also through `annulusTemps` on the fixture well (radii from the strings, k_e / α / t /
d_wb from `M.well.heat`). Independent hand checks in the tests: a 2-7/8" × 3-1/2" combination string (cross-over piston, ballooning per section,
bottom-section buckling, pressure-area top force), a 40° deviated well (TVD hydrostatics and weight, MD lengths), two-casing U per section.

Decisions where the plan leaves the method open (all provisional / recorded here):
- **Buckling in inclined holes**: ΔL2 uses Lubinski's helical strain r_c²F/(4EI) from zero compressive force at every inclination (exact per grid interval
  for a linearly falling force; one vertical section = −r_c²F²/(8EIw) with the neutral-point correction); the axial weight per inch is
  (w_air·ΔTVD + Δp_i·A_i − Δp_o·A_o)/ΔMD. The state none / sinusoidal / helical is reported against F_sin / F_hel at the packer inclination; no shortening
  is withheld below the onset load (conservative for the seal travel).
- **Combination strings** (Hammerlindl 1977): a piston force at every cross-over ΔF = Δp_o(A_o,below − A_o,above) − Δp_i(A_i,below − A_i,above) stretching
  the string above it (the seal bore is "below" at the packer); ballooning ∫(Δp_i A_i − Δp_o A_o)/A_s per section; the effective force is continuous across
  cross-overs. Two identical rows = one string within 1e-9.
- **Landed packer**: free upward, anchored downward; slack-off S sets F_pk,set = −S and every step is relative to that state (fixture rule).
- **Stresses**: the buckling bending stress D·r_c·F/(4I) on both sides of σ_a (larger VME); top VME from the pressure-area top force with Lamé at the THP /
  casing pressure; SF = Yp / max(VME, 1 psi) (an unloaded set state shows "> 99"); Yp from `integrity.ratings` of the tubing string (Yp_psi or the grade),
  none → `NO_RATING`, sf null.
- **Step inputs** (stored shape unchanged; L1's `validateRec` passes `steps` / `annT` through): `q` is a number on the fluid's rate basis or an object
  `{qo, qw, qg_Mscfd}` (the Test Data Sheet import); a uniform ΔT̄ override exists only as the engine option `opts.dTbar {stepId: °F}` (not stored).
  `annT.stepId` (the step shown on tab ④) is added to the `annT` object. Default gradients: annulus = the packer fluid; tubing = the packer fluid for set /
  test / inject / stim / custom, the reservoir fluid column (gas_psift for a gas or condensate well, else oil_psift) for shut-in; a flow step takes the shape
  p(md) − p(0) of a traverse (`opts.traverse`, else `WTS_state.wellperf.traverse` when the well is solved) anchored at the step's THP, none → `NO_TRAVERSE`
  and the fluid column; a traverse taken from the solved Well Performance result (its own operating rate) adds the info warning `TRAVERSE_SHAPE`.
  The engine never runs a solve (budget).
- **Temperatures**: set / test / shut-in / custom = the static geotherm (custom with THT: linear THT → geotherm at the packer); flow = `WTS_wp_well.relax`
  at q (fallback linear or static, `NO_FLOW_TEMP`). **Partly V52-D5**: a model in heat mode `enthalpy` also gets the relaxation profile per step
  (`enthalpy()` needs a traverse at the step's rate, which the engine does not solve) with the warning `ENTHALPY_AS_RELAX`; inject / stim = `WTS_wellbore.flowingTemp` direction 'inject' from tInj_F with w = q × 350.17 × SG
  (packer fluid) / 24 and c_p 1.0 (water, ASSUMED). ΔT̄ is the length-weighted mean of T_step − T_set (100 ft grid + string / survey breaks).
- **Annulus temperatures**: the plan's test "as the annulus R → 0 the network U tends to the relax U" is read as (a) with a k_ann that makes the network
  wellbore resistance 1/(2π r_to U) of `relax` (its own r_to and U), the network heat loss per ft equals relax's w·c_p·(T_f − T_ei)/A to 1e-9, and (b)
  k_ann → ∞ gives U = 1/(2π r_to (R_tubing + R_casing + R_cement)) (ANT3). The relax r_to is the length-weighted OD of the flow path, slightly above the
  tubing OD on the fixture well (the casing below the tubing), so the two U values are not identical by construction. Annuli B / C appear where a further
  casing covers the depth (fluid-filled, k_ann.B / .C); cement from the outermost string to the hole (d_wb = `heat.dwb_in`, else the largest OD). The
  layers table = one row per completion section (an interval's midpoint decides its section), U on the model's `Ubasis` (U_ti = U_to·r_to/r_ti), k_e
  from `heat.ke`, at most 20 rows; written to `geo.layers` (other `geo` keys kept, the single U unchanged) only by the button.
- **UI contract** (read on the 5.2/L1 WIP page, `49-calc-integrity.js`: tabs switch input panes, results in `#ig_res`, ctx = {model, loads, triaxial,
  state, box(name), units}, `data-act` dispatched to every extension first): `render(ctx)` takes `ctx.model` (else `WTS_wp_model.read()`) and fills
  `ctx.box('tsf')` (`#ig_res_tsf`, so the four result boxes reach the report); without a host box it fills `#ig_tsf_res`, the fallback container of
  tabHtml(4), which stays empty otherwise; it returns `{html}`. Actions `tsf-add`, `tsf-del` (+ `data-tsf-i`), `tsf-defaults`, `tsf-layers`; `act` returns
  false for every other action and `change(el)` for every control outside `ig_tsf_*`. The input cards carry `data-no-persist` (the host autosave skips them,
  `__isPersistableCtrl`); they are refilled from the stored record in display units on every render. "Steps from the Test Data Sheet" is the page's
  button (`data-act="steps"`, tab ①, §5.2.8); tab ④ has none. Note for 5.2/L1: that action writes `r.steps` alone, so the set step is replaced; the
  engine then adds a balanced default set step (0 psig both sides, the static geotherm) — keeping the user's set step would match the tab ④ table better.
  The rate column is shown in the units of its basis (`liquidRate` m³/d for liquid wells and injection, `gasRateSmall` Sm³/d for gas wells) and stored
  canonical; the heat loss per length is converted by hand (1 Btu/hr·ft = 0.961519 W/m, no 22-units category). `.wp-v` / `.wp-tw` / `.btn-sm` are the
  Well Performance / host classes; the integrator checks their styling on this page in the GUI sweep.

Gates run by the lane: `node --check` of the extracted main script; smoke 357 / 357; `rebuild-check.js` ok (Round 9 rebuilt, LF, www synced);
`accept-test --sources` and `--html`: `integ-tsf` 10 / 10, `integ-annt` 5 / 5, `integ-tsfui` 5 / 5, `v5x-52-shapes` 6 / 6, `v5-shapes` 8 / 8, `v5-names` 1 / 1,
`methods-register` 6 / 6, `wp-integrity` 7 / 7, `calc-registry` 6 / 6, `units-f47` 12 / 12, `units-sweep` 8 / 8, `fmt-f47` 8 / 8, `a11y` 11 / 11, `v3-ux` 16 / 16 (these
scan the routed page, which is still L1's; run again at integration); `int-v5` 4 / 5 (IV1 red by design: the L1 / L3 stubs `WTS_integrity_ext.apb`, `integrity page`,
`WTS_wp_integrity:apb`, `WTS_wp_integrity:loads` remain; the two L2 names are gone). Budget: string forces ≈ 0.7 ms per step with the relaxation
profile (budget 15 ms). Not run (integrator gates): the full `--integration` run, `wellperf-validate`, help, `gui-sweep`. The committed generated files (`well-testing-app.html`,
`combined-round9.js`, `ios-app/www/index.html`) will conflict with L1 / L3: the integrator regenerates them; the plan records and PROJECT-NOTES merge by union.

##### Lane 5.2/L3 — Annulus pressure build-up (2026-12-05, branch `v52/L3` from `v52/w0`)

Owner decisions at their defaults (O52-5 no worked example → every row provisional; O52-6 B_w range 260 °F / 5,000 psia with `PROPS_EXTRAPOLATED`,
constant mode as the option). Files: `49-calc-wp-integ-apb.js` (engine, replaces the stub), `49-calc-integ-apbui.js` (tab ⑤, replaces the stub),
tests `integ-apb` (AP1–AP10) and `integ-apbui` (AU1–AU6, AU3b). No other source file edited; Round 9 rebuilt, www synced.

Built: `WTS_wp_integrity.apb(model, chain, opts)` merged into the 5.0 namespace (helpers on the function: `apb.props`, `apb.compliance`,
`apb.geometry`, `RANGE`, `LIMITS`); annulus A / B / C volumes from the strings (tapered strings by depth segment, A to the packer — integrity packer,
else `lift.gl.packerMd`, else the tubing bottom with `NO_PACKER`; B / C between surface casings to the shallower shoe, `VOLUME_TO_SHOE`), a user
volume overrides; thin-wall compliance (the csys convention, volume-weighted), Lamé (plane stress, ν 0.30) and off; water / brine α and c by central
differences of `WTS_wellbore.rhoAt` (B_w ∝ 1/ρ) at the annulus mean pressure, pressure-stepped midpoint march (≤ 2 °F, ≤ 100 psi); entered α / c =
the exact linear form; base oil / custom without α / c → `NEEDS_PROPS` (no invented defaults); chain heat / step / bleed / top-up with the state
carried (a vacuum void is filled by the next heating before the pressure rises); the 0 psig floor (assumption); gas cap by bisection (real gas via
`WTS_gaspvt_z`, `opts.gas.z:'ideal'`, z = 1 + `Z_IDEAL` when unavailable; a sealed gas cap may go sub-atmospheric, no floor); open annulus; limits = the
5.0 `compute()` MAASP of the same annulus (reused — a spy test proves it), the outer burst and inner collapse from 5.2/L1 `ratings()` when built,
else the stored `integrity.ratings` rows through the 5.0 `rating()`; allowable = min(MAASP, burst / DF_b, collapse / DF_c); four register entries
(`integrity.apb`, `.apb.water`, `.apb.gascap` provisional, `.apb.vacuum` assumption). Tab ⑤ extension `WTS_integrity_ext.apb` (+ `worst()`, `last()`
for the page summary): set-up scalars `ig_apb_p0` / `ig_apb_t0` / `ig_apb_gasz` / `ig_apb_gassg` (page values, autosaved), the model-backed annuli /
chain card (`data-no-persist`, written only through `WTS_integrity_page.write({apb})`), rbox "Annulus pressure build-up" with ✓ / ⚠ / ✗ lines,
Metric / decimal-comma conversions (α 1/°F ↔ 1/°C here), CSV, Notes.

Numbers against the fixture (all inside its tolerances): P52-RIGID 8,000.000; P52-BALLOON c_ann 1.04609422e-6, 5,993.631; P52-CHAIN 5,993.631 →
1,000 (bleed 4.165781 bbl) → 0 (unfloored −4,993.631, vacuum, top-up 4.165781); P52-GASCAP 33.00295 ideal / 32.91128 with c_f + ballooning (real gas
32.8918, equal to an independent bisection on `WTS_gaspvt_z`); P52-WPROPS α 2.77825e-4, c 3.19502e-6, no warning; P52-EXTRAP warned at 5,001 psia and
261 °F; P52-MAASP-CHECK rigid fail, ballooned ok, margin 534.37. Hand checks: A volume 263.631 bbl; B volume and compliance; tapered compliance;
Lamé hand value and its thin-wall limit; correlation march 60 °F from 120 °F = 4,264.89 psi against a converged 4,265.01 (RK2 0.05 °F reference within
0.5 psi). Budget: 3 annuli × 20 steps on the correlation ≈ 9 ms (≤ 20 ms).

Deviations from the plan text:
- **Verdict near the limit (L3-1).** §5.2.8 says `warn` above 90 % of the limit, but the frozen fixture P52-MAASP-CHECK pins 5,993.63 against 6,528
  (91.8 %) as `ok`. The fixture wins: the verdict stays `ok` and the closeness is a `NEAR_LIMIT` warning (⚠ line). `warn` is used when the 5.0 MAASP
  of the annulus is not entered (ratings only), when the properties were extrapolated, or when a defaulted initial temperature matters.
- **Chain shared by the annuli (L3-2).** The frozen storage has one `apb.chain` and no per-annulus field, so every chain item applies to every annulus
  (a bleed bleeds each to `to_psig`); the engine also takes `dT` as `{A, B, C}`. No field was added to the stored rows.
- **Initial state (L3-3).** The stored schema has no initial pressure / temperature; they are page scalars (`ig_apb_p0`, `ig_apb_t0`) passed as
  `opts.p0_psig` / `opts.T0_F`; without T0 the engine takes the 5.2/L2 `annulusTemps` of the `set` step, else the static geotherm mean over the annulus,
  else 100 °F with `T0_DEFAULT` (only when it matters: correlation props or a gas cap). The gas-cap atmosphere is `opts.patm_psia` (default 14.696;
  P52-GASCAP uses 14.7).
- **Linear increments on a fixed reference volume (L3-4).** The fixture's chain (bleed and void = V·(c_f + c_ann)·Δp with V = 200) is the incremental
  linear model on the reference volume; a gas cap is solved on the current volumes (P52-GASCAP); a sealed gas cap is not floored.
- **5.2/L1 and 5.2/L2 are stubs on this branch.** `ratings()` / `annulusTemps()` are looked up at call time (a `NOT_BUILT` stub = absent); a `step`
  item says `MISSING_ENGINE` until 5.2/L2 lands (tested with a fake of the §5.2.4 shape); the integrator's cross-lane test should run AP7 / AP9
  again with the real L1 / L2.
- Not modelled (Notes): annuli uncoupled, steady temperatures, rigid cement / formation, no leak-off at an open shoe, no steel thermal expansion;
  salinity does not change α / c in the B_w correlation.
- **MAASP input mapping (L3-5).** The engine computes the 5.0 limits exactly as the Well Performance ① card does (its `_annSpec`: a catalogue
  `outer_key` / `outer_grade` becomes the outer string, the record's `fgSource: 'dfit'` the shoe gradient source, rows without `G_ann_psi_ft`
  skipped), then `compute(null, {annuli})`; calling `compute(M)` on the raw rows would drop a catalogue-key burst limit (non-conservative).
- **Low-pressure water compressibility (L3-6, for the owner with O52-6).** The B_w correlation gives c = 9.0e-7 1/psi at 500 psia / 150 °F
  (7.0e-7 at 100, 1.16e-6 at 1,000, 1.79e-6 at 2,250, 3.20e-6 at 5,000 psia) — about a third of the usual ≈ 3e-6 at shallow annulus pressures,
  so the correlation build-up per °F is higher there than with typical constant values (conservative for the pressure, but a reason to confirm the
  correlation's validity before relying on it; constant mode is the alternative).

Cross-lane notes for the integrator: the extension is self-contained — `tabHtml(5)` builds the set-up card with the default p0 / T0 text, so the
page host must mount it once per page render and let the host autosave restore `ig_apb_*` (re-calling `tabHtml` later resets the two scalars
to their defaults until the restore); `X.apb.worst()` is the value for `WTS_state.integrity.apb.worst`; `ratings()` is called with
`{od_in, id_in, wall_in, Yp_psi, burst_psi, collapse_psi, tension_lbf}` from the stored row; `annulusTemps(M, step)` is called with the stored
`set` step or a synthetic `{id:'set', kind:'set'}` for the initial temperature, and the annulus mean is taken from its `tAt(md)` over the annulus
depth range (`tMean` as the fallback).

Tests: 17 (plan "≈ 25"), by plan item — P52-RIGID / BALLOON AP2; P52-CHAIN AP3; chain order AP4; P52-GASCAP + real gas AP5; P52-WPROPS /
EXTRAP, constant vs correlation, brine, NEEDS_PROPS, PROPS_PARTIAL AP6; P52-MAASP-CHECK, 5.0 limits reused (spy) and the card mapping,
needsRating, NEAR_LIMIT, L1 ratings AP7; volumes / compliance / Lamé AP8; step items, open annulus, bad input AP9; budget AP10; contract and
register AP1; UI AU1–AU6 + AU3b (each test holds several plan checks).

Gates: `integ-apb` 10 / 10 and `integ-apbui` 7 / 7 (`--sources` and `--html`; all red on the base sources); smoke 357 / 357; `node --check` ok;
`rebuild-check` ok; `v5x-52-shapes` 6 / 6, `v5-shapes` 8 / 8, `methods-register` 6 / 6, `v5-names` 1 / 1, `wp-integrity` 7 / 7, `fmt-f47` 8 / 8,
`units-f47` 12 / 12, `units-sweep` 8 / 8, `a11y` 11 / 11, `v3-ux` 16 / 16, `calc-registry` 6 / 6, `int-v51` 7 / 7; `perf-budget` ok (+71,372 B html
and www vs `v52/w0`, within +10 %); `int-v5` IV1 still red by design (now lists only the L1 / L2 names).



##### Integration and release record (2026-12-05, branch `v52/int` from `70725a1`)

Merged with --no-ff in the plan order: `v52/w0`, `v52/L1`, `v52/L2`, `v52/L3`. Conflicts only in PROJECT-NOTES.md and these records (union);
the lanes' source file sets were disjoint and every lane source / test file equals its lane copy (checked per file against `v52/w0`), every
added line of each lane's plan record and notes is in the result. No host patch script in 5.2 (X-D8); the seven existing patches re-applied with
`--apply` are no-ops ("already"). Round 9 rebuilt (LF), www synced. Owner decisions O52-1 … O52-9 and XO-1 at their defaults.

Seams found by `int-v52` (new, 5 tests) on the fixture well with steps and an APB chain — each lane had tested against stubs:
- **I-1** the APB result box sat in the hidden tab-⑤ input pane: not in `#ig_res`, not in the report or the Well Integrity Check template, and
  `WTS_state.integrity.apb.worst` stayed null. `WTS_integrity_ext.apb.render(ctx)` now moves `#ig_apb_res` into `ctx.box('apb')` and sets
  `ctx.state.apb.worst`; the Integrity summary lists the worst annulus.
- **I-2** an extension's write through `WTS_integrity_page.write` looked like "another writer" to the page, which then ran every `reset()`;
  L3's `reset()` wrote empty APB rows, so the first edit on tab ⑤ wiped the chain (and a project open would have wiped the opened rows). The writer
  marks its own writes (`WTS_integrity_page.busy`), the page skips reset / repaint for them, and `apb.reset()` drops its cache only (AU6 updated).
- **I-3** one Notes box cut at 590 characters dropped the test-string and APB lines mid-sentence, and the APB box's own Notes (≈ 700) exceeded the
  report's 600-character note limit. Notes are packed whole into boxes of ≤ 580; an extension with `ownNotes:true` (apb) is not repeated.
- **I-4** the extension slots followed name order (apb before tsf), breaking the frozen box order; slots now follow `ext.tab` (tsf 4, apb 5).
- **I-5** the extension tables were not scroll-wrapped / `.wp-tw` was scoped to `#wp_root`: tables wrapped, `#ig_root .wp-tw` / `.wp-v` styles added;
  tsf verdict lines carry their colour (v3-ux); the tsf note "seal margin 2 ft" is converted in Metric (units-f47 UA10).
- **I-6** "Steps from the Test Data Sheet" replaced the user's set step: the copied periods now replace the other steps and the set step is kept.
- **I-7** a tab-⑤ set-up scalar (ig_apb_p0 / t0 / gasz / gassg) refreshed only the APB box, so the summary row and `apb.worst` went stale (also after
  the autosave restore); on the page it now recalculates through `calcIntegrity()` (int-v52 I52-2).
Lane tests adjusted to the integrated page: integ-page IP1 / IP2 (all ten boxes in frozen order, Notes per box), integ-tsfui TUI1 / TUI6 (inline
colour styles), integ-apbui AU6 (reset semantics).

Review fixes (5.2 review, new test `integ-review52` IR1–IR5; integ-tsfui TUI4 adjusted to the rate unit):
- **R-1** tapered tubing: the load cases hung each section from its own bottom. `loads()` now gives each tubing section the connected sections
  below it (`P.below`, top of the next within 1 ft): F(z) = own weight + the weight below + the cross-over terms p·ΔA_o − p·ΔA_i at the landing
  gradient − p·A_s of the deepest section — the set-step arithmetic of tsf `trueTop`. 3-1/2" 9.3 over 2-7/8" 6.5, L80, packer 10,000 ft:
  69,156.6 lbf at the surface (was 40,708.3), equal to `stringForces` set-step top.Fa; a single section is unchanged (IL2). FeffTop sums the chain.
- **R-2** buckling onset: F_sin = 2√(E·I·w_b·sinθ / r_c) now takes the full buoyed weight w_b (iv.w / cosθ; at θ > 89.4° from the fluid gradients
  of the nearest interval above), not its axial component; `geom.wb` added, iv.w stays in the ΔL2 integral; vertical wells unchanged.
- **R-3** a live unit switch rebuilds the tab-④ pane from `tabHtml(4)` (headers, rate units, k labels).
- **R-4** the SITHP Test Data Sheet choice is stored in the well model (`integrity.loads.sithpFrom`, 'testlog:<id>', cleaned in `_clean52`); a lost
  period stays listed "not found" and the summary warns SITHP_PERIOD_MISSING. Found on the way: the page read the shut-ins with
  `WTS_testlog.compute()` (no rows → "rows must be an array"), so with the shipped engine no period was offered; it now computes the stored
  rows (IR4 uses a stubbed WTS_testlog_store with the same load() shape as the page's store).
- **R-5 … R-12** display: the Well Performance integrity row built at display time in the display units / number format; Test Data Sheet rates with
  their units (converted); movement headers with the length unit and "Packer-force stretch"; Notes design factors as edited; Inputs-used rows in the
  Integrity summary (load cases, design factors, packer, fluids, steps, APB annuli) so the report has the inputs whatever tab is open (no new
  result box: the frozen RBOX_TITLES stay); triaxial plot tick labels, backing store = CSS width × devicePixelRatio, font kept at its CSS size;
  ratings box force unit and OD / ID in the number format; the "Steps from the Test Data Sheet" texts point to tab ② (tsf empty state, welltest guide,
  start task; +12 B help text, 398,920 of the 398.92 kB cap); the integrity reviewedSrc restamped.
- **R-13** casing shots re-taken for the hub (view d + p): images 8,180,962 of 8,270,000 B. **R-14** the Notes box limit is 580 in the records.


Help (O52-1 default, measured need, no new shots): the `integrity` guide (welltest routes, GUIDE_PENDING empty), the casing step through the hub,
two tasks (integ, apb; the task limit 10–18 → 10–20) and four glossary terms (ballooning, fictitious force, slack-off, seal travel). Measured +4,475 B
welltest (cap 37.26 → 41.74 kB), +1,236 B start (23.1 → 24.34 kB), SUM_CAP 393.2 → 398.92 kB (398,908), GZIP_CAP 136.5 → 138.45 kB (138,361) —
below the plan estimate. Shots re-taken because the pages changed (home phone view: the hub; release notes d + p): images 8,173,876 of 8,270,000 B.

Release: RELEASE_NOTES v5.2 (2026-12-05, "Test string and well integrity", both platforms, 8 items), #appVersionLabel fallback, MARKETING_VERSION
(both lines) and VERSION_BASE (both ci_post_clone.sh copies) 5.2. Gates on the built HTML: see PROJECT-NOTES 5.2 (accept-test 3,015 unique / 295
files, 3,006 pass at 6144 MB, help-shots.test.js 8 / 9 alone at 8192 MB (NOT green: the known in-test spawn OOM, as at 5.1), help-shots --check ok; validators, goldens, layout,
publish, perf-budget, sweeps ok; wts-sim-perf NOT green: 1.055 / 1.057 / 1.066 against 1.05, the unchanged 5.1 tree 1.069 at the same time — machine noise). No new DB migration; build-live ok.

---

### 5.3 — Blowout, kill and test-string hydraulics

> **Assembler note (cross-release consistency, §3.0):** XR-3: no 5.2 file is edited. XR-4: the `JOB_KEYS` line in `29-multiwell.js` precedes the 5.5 edits of that file. XR-5: `v53-patch.test.js` applies the 5.0 scripts, then the v51 pair, then v53. XR-6: the `_pct` copy is the only percentile copy until 5.5. XR-7: `wcd` is appended to `TABLE_KEYS` after the 5.0 `integrity` key. XR-9: fixture VERSION `v5x-53-3` (drafted `v5x-53-1`; §5.3.15).

> Status: revised plan section, 2026-12-04 (critic round 1 applied). Builds on the tree **after 5.2** (order 5.1 → 5.2 → 5.3,
> WELL-DESIGN-PLAN §5 item 5). The 5.0 contracts (V5-PLAN §3) are taken as given: the `WTS_methods` queue (§3.5), `PRiSM_runAsync`
> (§3.6, frozen kinds), the report model, `WTS_docx` / `WTS_audit` (§3.7) and the host patch-only rule (V5-D10). Everything numeric that
> is new here is `verified:false`, labelled "provisional — not verified against a published example" and never a default (D17). Methods
> are cited by author, title and year only; a title we could not check is written "(title to confirm, O53-4)" and is checked before the
> fixture is frozen. Every pinned number below is **our own arithmetic** on recalled formulas. It pins the code and does not claim to
> reproduce a publication (no book example is in the repo). Numbers were recomputed by the reviser in one node script (§5.3.8).
> Naming: the instrument is written "rotational viscometer" and its inputs "dial readings θ600 … θ3" in ids, labels, fixtures, help,
> commits and this plan (never a maker's name).

| | |
|---|---|
| Release | 5.3, both platforms (web + iOS); nothing web-only; no accounts change |
| Theme | worst-case discharge from the well model, dynamic kill next to the bullhead kill, drilling-fluid rheology, circulation pressure loss / ECD and surge / swab for the test string |
| New sidebar rows | **none** (Test System Safety stays 8 / 8; Well Test & Flowlines and Production & Reservoir unchanged) |
| New files | Round 9: `49-calc-hydraulics.js` (`WTS_hydraulics`, data module), `49-calc-circ.js` (`WTS_circUi`, the circulation card mounted on the host `bottomsup` page), `48-calc-wk-dynamic.js` (`WTS_wk_dynamic`, engine), `49-calc-wp-wcd.js` (`WTS_wp_wcd`, engine), `49-calc-wp-wcdui.js` (`WTS_wellperf_ext.wcd`, page part). Host patch: `prism-build/v53-host-patch.js`. Fixtures: `prism-build/tests/_v5x-53-shapes.js`; frozen copies `prism-build/tests/_v53-frozen/48-calc-wellkill.js` and `…/49-calc-fluids.js` (never edit) |
| Edited files | `48-calc-wellkill.js` (5.3/L2), `49-calc-fluids.js` (5.3/L1), `49-calc-wp-model.js` (5.3/L2: additive `wcd` key), `29-multiwell.js` (lead: `wts_rheo_fluids` in `JOB_KEYS`, Round 6), `22-units.js` (lead: 3 categories, Round 4), host (integrator: apply `v53-host-patch.js`, `RELEASE_NOTES` 5.3), help modules + caps (integrator) |
| Lanes | **5.3/L1 Hydraulics** (K3 + surge / swab) · **5.3/L2 Blowout & kill** (K1 + K2 + K3d), with disjoint file sets (§5.3.4) |
| Tests | ≈ +80 acceptance (5.3/L1 ≈ 35, 5.3/L2 ≈ 38, lead ≈ 7); smoke +3 namespace checks |

---

#### 5.3.1 Goal and user stories

The well-test engineer answers three well-control questions in modules they already use:

| # | Story | Where (existing module) | Test file |
|---|---|---|---|
| K1 | "If the well flows uncontrolled through the open tubing, the annulus or an open hole, how much does it make?" One rate per path with the choke and flowline removed, P90 / P50 / P10 from Monte Carlo on the uncertain inputs, a probability-weighted rate, and the sandface AOF as an upper bound | Well Performance (`wellperf`): inputs on step ⑤ System, result in the report block, same well model | wcd-engine, wcd-page |
| K2 | "What kill-fluid density, or what pump rate of a lighter fluid, stops that flow? Can my pump deliver it without fracturing at the perforations or the shoe?" | Well Kill & Bullhead (`wellkill`): a new "Dynamic kill" card. Bullhead stays the page's default | wk-dynamic, wk-v53 |
| K3a | "Fit my rotational-viscometer dial readings to Newtonian, Bingham, power-law and Herschel-Bulkley, and save the fluid" | Cement & Completion Fluids (`complfluids`): a new "Fluid rheology" card and a project fluid list | hydr-rheology, fluids-rheo |
| K3b | "Pump pressure, BHP and ECD while I circulate or reverse circulate the test string; bottoms-up both ways" | Bottoms Up Time (host `bottomsup`): a new "Circulation hydraulics" card below the legacy calculator | hydr-flow, hydr-circ |
| K3c | "Surge / swab while I trip the test string; the trip speed that keeps the swab EMW above pore pressure" (option) | same card, "Trip (surge / swab)" tab | hydr-surge |
| K3d | Bullhead friction with a non-Newtonian kill fluid (option; Newtonian stays the default) | `wellkill` Completion & Pumping card | wk-v53 |

#### 5.3.2 Overlap decisions (each read in the code on `v5/plan`)

| Feature | Goes into | Why (code read) | New row? |
|---|---|---|---|
| Worst-case discharge engine (K1) | new engine `49-calc-wp-wcd.js` driving `WTS_wp_system.solve` on a **cloned** model | `49-calc-wp-system.js` already solves IPR + well path + lift with `surface.choke.present:false` and a fixed `system.thp_psig` (header l.10–17, 76–104; `thpFix` l.295; no-choke THP = thpFix + PATM l.657). `WTS_wp_well.build` already has `path:'annulus'` (`_boreAt`, l.231–247). No flow numerics of its own except the exit-velocity fallback of R-EXIT (W53-C9) | no |
| WCD model transform reuses the sensitivity setters | `WTS_wp_sens.VARS[k].apply` for `thp`, `pr`, `gor`, `cgr`, `wc`, `skin`, `kh` (49-calc-wp-sens.js l.79–122) | the same setters as the Studies tab; `VARS.thp.apply(M, 0)` (lo 0) already takes the choke out of line and fixes the THP; `skin` / `kh` are Darcy-only and refuse other inflow models with their own message (WCD shows it and the row is off) | no |
| Rejected: building WCD on `WTS_wp_system.maxRate` | — | `maxRate` (l.1537) solves mode `'max'` against the separator pressure plus the flowline with the choke out. WCD removes the flowline and fixes the exit at 0 psig, so the boundary differs; R-W1 uses `VARS.thp` + `flowline = []` instead | — |
| WCD user interface | page part `WTS_wellperf_ext.wcd` in `49-calc-wp-wcdui.js`: inputs in `stepHtml(5)` (step ⑤ System, "node, surface boundary, correlations, ratings and studies"), result rbox in `resHtml` only once a result exists | `49-calc-wellperf.js` l.2976–2985 extension hooks; the shipped pattern is inputs in a step (`49-calc-wp-espui.js` `stepHtml(n)` returns null unless `n === 4`) and results in `resHtml`, because `#wp_res` is the always-rendered report block. **No edit to `49-calc-wellperf.js` or `49-calc-wp-studies.js`** (5.0 L5 files) | no |
| WCD inputs storage | additive key `wcd` in `wts_wellperf_model` (authoritative); the `wpw_*` controls are re-filled from `M.wcd` on every render | `49-calc-wp-model.js` `validate()` rebuilds the record from known keys (l.245–328; `dyn` is the precedent, l.317). So `wcd` needs `TABLE_KEYS`, `_wcdClean` and the `read()` line, and 5.3/L2 edits that file. The `wpw_*` ids are not wp-model SCALARS (unlike `wp_esp_*`, l.175); a copy may also land in `wts_page_wellperf` through the generic autosave, but `M.wcd` wins on render (W53-C10) | no |
| Monte Carlo | `PRiSM_rng(seed)` (05, mulberry32, l.2497) resolved at call time. Percentile rule = 35's `_pct` (l.127–134), copied whole into wp-wcd, both branches (n = 1, non-finite neighbour) | 35's `_pct` is file-local (not on window), so the test extracts its `function _pct` text from `prism-build/35-rta-dca.js`, evaluates it and compares on the same arrays (WCD-PCT). No second generator | no |
| Sandface AOF as an upper bound | read `WTS_wp_ipr` AOF of the same model | Gas Deliverability (`gasdeliv`) already computes AOF. WCD shows the IPR's own AOF read-only, with no edit to `49-calc-gasdeliv.js` | no |
| Async MC | 5.0 `PRiSM_runAsync({kind:'study'})` when its adapter accepts a WCD Job (W53-C8), else the page's sliced Job (`ui().drive`) | the §3.6 kinds are frozen, so there is **no new kind** | no |
| Dynamic kill (K2) | engine `48-calc-wk-dynamic.js` (`WTS_wk_dynamic`) + a "Dynamic kill" card on `wellkill` | `48-calc-wellkill.js` already holds the kill weight (`kill.kwf/used`), the fracture limits at perfs and shoe (`limits.pFrac`, `shoe.pFrac`) and the pump output and speed. The card reuses `wk_pres`, `wk_tvd`, `wk_fg`, `wk_stvd`, `wk_sfg`, `wk_tub`, `wk_cas` as defaults. Bullhead stays the default page view (the card is collapsed and `.rp-skip` until opened) | no |
| Dynamic kill geometry from the well model | when the path is pulled from WCD or the stored well model, Δp_path marches `WTS_wp_well.segmentsFor` (friction on MD, gravity on TVD) with `WTS_hydraulics` per segment, so the kill and the WCD use one geometry; the manual single conduit stays the default | wp-well already gives deviated multi-string segments; a manual entry keeps the fixtures single-conduit and vertical | no |
| Bullhead friction with a rheology model | optional select `wk_rheo` in the Completion & Pumping card | the existing friction block (l.200–231: Newtonian, `_fanning`, `_pipe`, Bourgoyne et al. 1986) is kept untouched as the `newtonian` path; a missing key = today's code path | no |
| Considered, rejected: wellkill's Newtonian path calling `WTS_hydraulics.pipe` | — | wellkill's default path must run with `WTS_hydraulics` absent and its frozen identity must hold, so `49-calc-hydraulics.js` carries a copy of `_pipe` / `_fanning`, pinned bit-identical by HYD-NEWT-ID and recorded in CLAUDE.md "shared engines" as an accepted duplicate | — |
| Rheology models (K3a) | "Fluid rheology" card in `49-calc-fluids.js` (`complfluids`, ids `cmf_rh_*`) + project fluid list `wts_rheo_fluids` | complfluids is the fluids page (cement + brine) and already reads `WTS_wellkill_brines`. No rheology exists anywhere in the repo (grep: no Bingham / power law / Herschel-Bulkley / viscometer) | no |
| Fluid list scope | `wts_rheo_fluids` added to `JOB_KEYS` in `29-multiwell.js` (project-level, travels in project files, does not move on a well switch) | `_isWellKey(k)` = isProjectKey && !isLibraryKey && !isWellsKey && !JOB_KEYS (l.123–126), so a new `wts_*` key would otherwise be per well. `JOB_KEYS` (l.71: `wts_report_templates`, `wts_base_conditions`) is the project-wide precedent. A library key (`29-project-save.js` `LIBRARY_RE`) was rejected because project open keeps the *local* copy (l.748), and a project's fluids must travel with it | no |
| Hydraulics engine | new data module `49-calc-hydraulics.js` (`WTS_hydraulics`, no page) | one engine for complfluids, bottomsup, wellkill and the dynamic kill. A page cannot own it because three pages call it | no |
| Circulation pressure loss / ECD / reverse circulation / bottoms-up both ways (K3b) and surge / swab (K3c) | "Circulation hydraulics" card on the host `bottomsup` page (Well Test & Flowlines), mounted by `WTS_circUi.mount(body)` from a one-line host patch; ids `circ_*` | `renderBottomsUp` (host ≈ l.9465–9480) gives circulation time from rate and tubing volume. The card computes the volumes from the string and adds friction / ECD, so it belongs here. The prefix `ci_` is taken by Client & Well Info (51 host ids; its project hook maps every `ci_*` id), so the card uses `circ_` (grep: 0 hits in the host and prism-build). Legacy `#bu_res` and the help example (2,400 BPD, 58 bbl → "34.8 minutes", "0:34:48") unchanged. Fallback if the owner refuses a host patch: the card goes on `complfluids` (O53-6) | no |
| Circulation geometry from the well model | button "Take the strings and survey from the Well Performance well model" (read-only at call time: `WTS_wp_model.read()` strings + survey; MD → TVD by the survey's minimum curvature through `WTS_wp_well`) | the stored well model already holds the strings and trajectory. Manual sections + the linear MD → TVD rule stay the default | no |
| Pump pressure vs MAASP | dynamic kill reads 5.0 `WTS_wp_integrity` (read-only, at call time) when a result for the same well exists | 5.0 L5 owns MAASP; 5.3 only displays the comparison | no |
| 5.2 test-string forces ← surge / swab | `WTS_hydraulics.surgeSwab` is public; 5.2's engine may look it up **at call time** in a later release | 5.2 ships first, so it cannot depend on 5.3 at build time. **5.3 edits no 5.2 file** | no |
| Reports / workbook / audit | nothing new: the new cards use `.card` / `.rbox` / `.rrow` / `table.dtable` / canvas, so `collectPageReport`, PDF, PNG, Quick Report, the 5.0 `.docx` and the 5.1 workbook capture them for free. WCD adds `studies()` rows and `csv()` lines through the extension hooks and echoes its run spec inside its result rbox | 5.0 L7 / 5.1 R1 contracts; no new `RT_TYPES` | no |
| Methods register | each new file pushes its entries with the §3.5 queue one-liner | 5.0 L5 contract | no |
| Rejected: transient dynamic kill in Well Dynamics | — | `WTS_wd_engine` solves a different (transient) problem, and `tests/_welldyn-shapes.js` is frozen; 5.3 has a steady kill only | — |
| Rejected: temperature-dependent rheology from `WTS_wellbore` / `flowingTemp` | — | there is no verified viscosity-temperature model; readings are used at their test temperature (limitation) | — |
| Rejected: a Studies tab for WCD | — | it would edit `49-calc-wp-studies.js` (5.0 L5); the extension gives the same capture | — |
| Rejected: kill-fluid density with p, T (`WTS_wellbore` column) | — | brine compressibility is not verified, so the surface density is used (a limitation, as on the bullhead page) | — |

#### 5.3.3 Architecture and data flow

```
 wts_wellperf_model (WTS_wp_model.read)            wts_rheo_fluids (project, JOB_KEYS; ≤ 8 fluids from complfluids)
        │  + M.wcd spec                                    │
        ▼                                                  ▼
 WTS_wp_wcd.model(M, path) ── clone: VARS.thp(0),   WTS_hydraulics.fitReadings / .rheo ──► RHEO
        │   flowline [], restrictions dropped,           │
        │   path / open-hole pseudo-string                ├──► .pipe / .annulus ──► WTS_circUi (bottomsup card): circulate, surgeSwab
        │   samples applied with WTS_wp_sens.VARS         ├──► 48-calc-wellkill bullhead friction (wk_rheo ≠ newtonian only)
        ▼                                                 └──► WTS_wk_dynamic (kill-fluid friction; segmentsFor when pulled)
 WTS_wp_system.solve(M') per path, per sample
 (PRiSM_rng samples, Job) ──► WCD result ──► WTS_state.wcd ──(pull: "Take the Well Performance worst case")──► WTS_wk_dynamic.fromWcd
                                   │                                                                              │
                                   └─► resHtml rbox, studies() rows, csv()                     Dynamic kill card (wellkill), WTS_state.wkdyn
```

Cross-file calls resolve at call time (`typeof G.X === 'function'`, else `{ok:false, code:'MISSING_ENGINE'}`). No file writes another
page's storage. The dynamic-kill card **pulls** from `WTS_state.wcd` (same session) or rebuilds the geometry from the stored well model.
The only cross-input write is the bottomsup card's "Use the string volume above", which runs on the same page through `WTS_units.applyCanonical`.

#### 5.3.4 Lanes (disjoint file sets)

| Lane | Items | Creates | Edits (5.3 owner; nobody else) |
|---|---|---|---|
| **5.3/L1 Hydraulics** | K3a, K3b, K3c | `49-calc-hydraulics.js`, `49-calc-circ.js`, `prism-build/v53-host-patch.js`, tests `hydr-rheology`, `hydr-flow`, `hydr-circ`, `hydr-surge`, `fluids-rheo` | `49-calc-fluids.js` (Fluid rheology card, `wts_rheo_fluids` list, register entries) |
| **5.3/L2 Blowout & kill** | K1, K2, K3d | `49-calc-wp-wcd.js`, `49-calc-wp-wcdui.js`, `48-calc-wk-dynamic.js`, tests `wcd-engine`, `wcd-page`, `wk-dynamic`, `wk-v53` | `48-calc-wellkill.js` (Dynamic kill card, `wk_rheo` select, `WTS_state.wkdyn`), `49-calc-wp-model.js` (`wcd` key only) |
| **Lead / integrator** | Wave 0, help, release | `tests/_v5x-53-shapes.js`, `tests/_v53-frozen/*` (copied from the 5.2 tip), `tests/v53-shapes.test.js`, `tests/v53-patch.test.js`, `tests/v53-names.test.js` (the banned list of `wellperf-names.test.js`, word-bounded so "Fanning" in the friction-factor name stays legal), `tests/v53-scope.test.js` (`wts_rheo_fluids` across a well switch and a project round trip), stubs of the five new files (`NOT_BUILT` + `__V5_STUBS`) | `22-units.js` (categories `shearStress` lbf/100 ft² ↔ Pa ×0.4788026, `consistency` lbf·sⁿ/100 ft² ↔ Pa·sⁿ ×0.4788026, `tripSpeed` ft/min ↔ m/min ×0.3048), `29-multiwell.js` (`JOB_KEYS.wts_rheo_fluids = 1`), `smoke-test.js` (3 namespaces, stub-aware), host (apply `v53-host-patch.js`; `RELEASE_NOTES` 5.3), help modules + `help-content.test.js` CAPS, CLAUDE.md, PROJECT-NOTES.md, iOS version files |

5.3/L2 reads `WTS_hydraulics` only through the frozen §5.3.5 contract (a Wave-0 stub until 5.3/L1 merges). Merge order: **5.3/L1, then 5.3/L2**.
Cross-release: 5.2 may have edited `48-calc-wellkill.js`, `49-calc-fluids.js`, `49-calc-wp-model.js` and `29-multiwell.js`. The lanes
branch from the 5.2 integration tip and the frozen copies are taken there (W53-C4). A later release (5.4 planner, 5.5) may edit
`49-calc-wp-model.js` again (adding its keys after `wcd`) and may call `WTS_hydraulics` / `WTS_wp_wcd`. 5.3 edits no 5.1 / 5.2 file except the
four named above.

#### 5.3.5 Frozen contracts (`_v5x-53-shapes.js`, hash-pinned by `v53-shapes.test.js`; VERSION `v5x-53-3` since the Wave 0 — the corrections W0-C1 … C4 of §5.3.15 win over the text below)

**Units.** Engines use field units: ppg, psi (gauge unless named `_psia`), ft, in, gal/min (gpm), cp, lbf/100 ft², lbf·sⁿ/100 ft², ft/min,
bbl. Display goes through `WTS_units` (`_u` / tagged inputs). Dial readings are dimensionless and untagged.

**Rules.**
- **R-DIAL** shear stress τ = 1.0678·θ lbf/100 ft² (the constant as recalled; 5.11 dyn/cm² per dial unit would give 1.0672, 0.05 % lower;
  1.0678 is kept because it pins the fixtures, and the choice is recorded in the D17 rows `hydr.fit.*`). The field values stay as read:
  PV = θ600 − θ300 cp, YP = θ300 − PV (dial units, shown as lbf/100 ft²). The Bingham calculation uses μp = PV cp and τy = 1.0678·YP. A YP
  typed by the user (inline PV / YP, `rheo({yp})`) is in the same dial units and gets the same ×1.0678. In Metric the page shows YP as 0.51126 Pa
  per dial unit (= 1.0678 × 0.4788026), never through the plain `shearStress` factor; τy / τw (physical lbf/100 ft²) go through `shearStress`.
  Power law, two-region fit (pipe from θ600 / θ300, annulus from θ100 / θ3): n_p = 3.32·log10(θ600/θ300), K_p = 1.0678·θ600 / 1022^n_p;
  n_a = 0.657·log10(θ100/θ3), K_a = 1.0678·θ100 / 170.2^n_a. K is in lbf·sⁿ/100 ft² everywhere in the API (the dyn·sⁿ/cm² form = 4.788 × K is
  never used). Herschel-Bulkley three-point fit: τ_y = 1.0678·(2θ3 − θ6), n = 3.32·log10((θ600 − θ_y)/(θ300 − θ_y)) with θ_y = 2θ3 − θ6,
  K = 1.0678·(θ300 − θ_y)/511^n. `fitReadings` also returns the residual sum of squares per model on the readings given and names the best
  (information only, never a default switch). Newtonian from readings = the least-squares slope through the origin of τ against γ = 1.7033·N s⁻¹.
- **R-VEL** mean velocity V = q / (2.448·A) ft/s, with A = d² (pipe) or d2² − d1² (annulus), q in gpm and d in inches: the wellkill constant (no 0.408).
- **R-LAM** laminar flow is exact for every model through the Herschel-Bulkley law τ = τy + K·γⁿ (Newtonian: τy = 0, n = 1, K = 0.0020885·μ;
  Bingham: n = 1, K = 0.0020885·PV; power law: τy = 0).
  - Pipe (Rabinowitsch-Mooney): 8V/D = (4/τw³)∫_{τy}^{τw} τ²γ(τ)dτ, with 8V/D = 96·V/D s⁻¹ and dp/dL = τw / (300·D) psi/ft.
  - Annulus, as a narrow slot with gap h = (d2 − d1)/2: 6V/h = (3/τw²)∫_{τy}^{τw} τγ(τ)dτ, with 6V/h = 144·V/(d2 − d1) and dp/dL = τw / (300·(d2 − d1)).
  - Closed forms are used where they exist: Newtonian; power law in pipe and slot; Buckingham-Reiner for Bingham in a pipe, τw(1 − 4x/3 + x⁴/3) = μp·96V/D; slot τw(1 − 3x/2 + x³/2) = μp·144V/(d2 − d1); with x = τy/τw.
  - Otherwise Simpson (128 intervals) + bisection (≤ 60 iterations, |Δτw| < 1e-9·τw). Simpson-128 agrees with the closed forms to ≤ 1e-9 relative on the fixtures; the test tolerance is 1e-8.
- **R-NEWT** takes precedence over R-LAM. The model `newtonian` uses R-NEWT only, laminar and turbulent. The R-LAM Newtonian special case
  exists only as a test identity; it differs by ≈ 7e-5 in a pipe (constant 1496.3 against 1496.4) and 0.25 % in an annulus.
  - **Pipe:** the `newtonian` model is the wellkill formula bit for bit. NRe = 928·ρ·V·d/μ; laminar f = 16/NRe below 2,100; turbulent Colebrook (1939) in Fanning form with the Swamee-Jain start and ≤ 60 iterations; dp/dL = f·ρ·V² / (25.8·d).
  - **Annulus (new):** NRe = 757·ρ·V·(d2 − d1)/μ; laminar dp/dL = μ·V / (1000·(d2 − d1)²); turbulent dp/dL = f·ρ·V² / (21.1·(d2 − d1)), with Colebrook on 0.816·(d2 − d1) (Bourgoyne et al. 1986, as recalled).
- **R-TURB** non-Newtonian turbulence (Dodge & Metzner 1959, as fitted in API RP 13D 2010):
  - Generalised Reynolds number Re_g = 928·ρ·V·D_e/μ_eff, with μ_eff = τw / (0.0020885·γ_N) cp from the laminar τw at the same V (D_e = d, or d2 − d1 with no 0.816 factor).
  - Local index n′ = d ln τw / d ln γ_N (central difference ±1 %).
  - Regimes: laminar below 3470 − 1370·n′, turbulent above 4270 − 1370·n′, a linear blend of the two friction factors in between.
  - Turbulent Fanning f = a / Re_g^b with a = (log10 n′ + 3.93)/50 and b = (1.75 − log10 n′)/7. The fit is for smooth walls; wall roughness is ignored (stated on the cards). Annulus laminar f = 24/Re_g; dp/dL = f·ρ·V² / (25.8·D_e).
  - **Stated discontinuity:** a Bingham / HB / power-law fluid with τy → 0, n → 1 does **not** converge to the `newtonian` result in turbulent annulus flow, because the two use different correlations (R-NEWT: Bourgoyne 0.816 rule with roughness; R-TURB: smooth Dodge-Metzner on d2 − d1). At the DK-2 conditions R-TURB gives 0.640 × the R-NEWT gradient (HYD-TURB-2). The cards show the note "switching between Newtonian and a rheology model changes the turbulent annulus correlation". In pipe flow both use 928 / 25.8 on d, and the difference is only the roughness.
- **R-ECD** pressures and EMWs:
  - Forward circulation: BHP = p_back + 0.052·ρ·TVD + Δp_annulus. Reverse: BHP = p_back + 0.052·ρ·TVD + Δp_string.
  - ECD = (BHP − p_back) / (0.052·TVD) (ppg, without back pressure). **EMW at bottom incl. back pressure** = BHP / (0.052·TVD) is shown too, and it is the value used for every fracture verdict (circulation, surge).
  - Pump pressure = Δp_string + Δp_annulus + Δp_surface + Δp_tools + p_back (inputs).
  - MD → TVD is linear between the surface and the string bottom MD / TVD (the wellkill `tvdAt` rule), or by the survey when the geometry was taken from the well model.
- **R-SURGE** annular velocity during a trip:
  - Closed-end string: v_ae = (v_p/60)·(d1² / (d2² − d1²) + K_c). Open-end: v_ae = (v_p/60)·((d1² − d_i²) / (d2² − d1²) + K_c); inner flow is ignored (ASSUMED).
  - K_c default 0.45 (ASSUMED; Burkhardt 1961). Δp from `annulus` at v_ae with the same rheology.
  - Surge EMW = ρ + (Δp + p_back)/(0.052·TVD); swab EMW = ρ − Δp/(0.052·TVD) (p_back counts only against the fracture side).
  - Maximum trip speeds by bisection on v_p, for swab EMW ≥ pore EMW and surge EMW ≤ fracture EMW (when given).
- **R-DK1** kill-fluid-only steady criterion (Blount & Soeiinah 1981, title to confirm, O53-4). With the blowout path full of kill fluid flowing up at q,
  BHP(q) = p_exit + 0.052·ρ_k·TVD + Δp_path(q). The well is dead when BHP(q) ≥ p_res·(1 − 1e-9) (relative tolerance; `dead0` at q = 0).
  - Static kill density ρ_s = (p_res − p_exit)/(0.052·TVD); `ppgUp` uses the wellkill rounding rule ceil(ρ_s·10 − 1e-9)/10.
  - For ρ_k < ρ_s the minimum rate q_min solves Δp_path(q) = p_res − p_exit − 0.052·ρ_k·TVD (bisection 1 … 20,000 gpm, ≤ 200 halvings, |Δq| < 0.01 gpm).
  - Δp_path is one conduit (manual entry), or the sum over `WTS_wp_well.segmentsFor` segments when the path was pulled from WCD / the well model (friction on MD, gravity on TVD).
- **R-DK2** pump pressure through an injection path (the test string out of its bottom, or a separate line):
  - p_pump = BHP(q) − 0.052·ρ_k·TVD + Δp_inj(q) − Δp_path(q, below TVD_inj) (a balance at the injection depth; corrected in the 5.3 review, §5.3.15
    R5-1 — the draft's BHP − 0.052·ρ_k·TVD_inj + Δp_inj holds only when the injection point is at the path bottom); hydraulic power HHP = p_pump·q / 1714.
  - Pump curve = points (q gpm, p_max psi), linear between them; outside the points it reads "no data". The largest rate the pump delivers solves p_pump(q) = p_max(q) (bisection).
  - Fracture checks: BHP(q) ≤ 0.052·fg·TVD at the perforations; at the shoe, p_shoe = BHP − 0.052·ρ_k·(TVD − TVD_shoe) − Δp_path(below shoe) ≤ 0.052·sfg·TVD_shoe.
- **R-DK3** pressures are gauge, as on the bullhead page (`wk_pres` is psi with hydrostatics only). The hand-off from WCD converts
  p̄r psia → psig by − 14.696 and always takes p_exit = 0 psig. With the path full of kill liquid the exit is not sonic, and a higher exit
  pressure would lower the required rate (non-conservative).
- **R-W1…R-W6** the WCD model transform (`WTS_wp_wcd.model`, pure, on a deep clone; the stored model is never written):
  - **W1** `WTS_wp_sens.VARS.thp.apply(M', 0)` (choke out of line, `system.thp_psig = 0`, mode `'rate'`), `surface.flowline = []`, node `bottom`.
  - **W2** `tubing` path: strings as stored, `well.path = 'tubing'`.
  - **W3** `annulus` path: `well.path = 'annulus'`.
  - **W4** `openhole` path: every `kind:'tubing'` string is removed, plus a pseudo-string `{kind:'casing', id: holeId_in, od: holeId_in (ASSUMED, for the heat outside radius), rough: rough_in (default 0.06 in, ASSUMED), topMd: shoeMd, botMd: TD}`. The pseudo-string is added only when a hole size and a shoe MD above TD are given, and only then is the path labelled "open hole". Without them the path is labelled "casing, string out" (no pseudo-string). There is no edit to `49-calc-wp-well.js`, whose `STRING_KINDS` (l.84) has no open-hole kind.
  - **W5** restrictions are dropped unless `keepRestrictions`.
  - **W6** skin = 0 when `zeroSkin`, via `VARS.skin.apply` (Darcy inflow models only; otherwise the option is off with the VARS message).
  - Gas lift / ESP are switched off (`lift.type = 'none'`) with the note `WCD_LIFT_OFF`.
- **R-EXIT** sonic exit (gas and condensate wells; provisional).
  - After the solve at 0 psig, the exit velocity at the top traverse row is compared with the gas speed of sound from `WTS_gaspvt_state(gg, p, T, co2, h2s, n2)` at the wellhead p, T. The velocity is the row's `vm` / `vsg` (W53-C9); if the solve does not expose it, wp-wcd computes v = q·B_g / A_top from the PVT and the top bore area. That fallback is the engine's only own numerics and is labelled so.
  - When v_exit > c, the THP is raised by bisection (≤ 30 steps, |Δ| < 0.5 psi) until v_exit = c; the path is flagged `sonic` and its exit pressure reported. Oil wells get a warning only.
  - The bisection runs in `base` only (≤ 30 extra solves per gas path). Every Monte Carlo sample of that path reuses the base exit pressure as its fixed THP (one solve per sample) and is flagged `exitCheck` when its own exit Mach exceeds 1.05 there (the count is shown; no re-solve).
- **R-MC** Monte Carlo sampling:
  - For sample i, one input vector is drawn **once** and used for every path (common random numbers).
  - Keys come in the fixed order `pr, kmult, skin, gor, cgr, wc`. Each key whose distribution is not `none` consumes one uniform from `PRiSM_rng(seed)` (`none` consumes none; lognormal consumes two: Box-Muller z = √(−2 ln u1)·cos(2π u2)).
  - Distributions: `uniform(lo, hi)`, `tri(lo, mode, hi)` (inverse CDF), `logn(p90, p10)` (μ = (ln p90 + ln p10)/2, σ = (ln p10 − ln p90)/(2·1.2815516)), `none`.
  - Values are applied with `WTS_wp_sens.VARS[k].apply` (pr psia, gor, cgr, wc in %, skin). `kmult` = `VARS.kh.apply(M', VARS.kh.base(M)·kmult)`, Darcy inflow models only; for other inflow models the `kmult` and `skin` rows are disabled with the VARS message (`WCD_VAR_UNSUPPORTED`).
  - Inputs are independent (stated). A sample that does not flow, or whose march is lost, counts as rate 0 and is listed (`failed`).
  - Percentiles by R-PCT; P90 = 10th percentile (low), P10 = 90th (high).
- **R-PCT** a copy of 35 `_pct`, both branches: sorted ascending, position = p·(n − 1), linear between neighbours; n = 1 returns the value; a non-finite neighbour returns the finite one.
- **R-WT** weighted rate = Σ w_path · mean_path over the paths that are on. Weights are entered and must sum to 1 ± 0.001, else ✗ and no
  weighted rate. Also shown: the largest P10 of any path ("highest credible rate").

**APIs** (every result is `{ok, errors[], warnings[{code, msg}]}`; nothing throws on user data):

```
WTS_hydraulics (49-calc-hydraulics.js, 5.3/L1)
  .VERSION '1.0.0'
  .fitReadings({r600, r300, r200?, r100?, r6?, r3?}) → {ok, errors, warnings, readings, newtonian:{mu_cp, av_cp}, bingham:{pv_cp, yp, ty},
                powerLaw:{pipe:{n, K}, ann:{n, K}}, hb:{ty, n, K}, rss:{newtonian, bingham, powerLaw, hb}, best, verified:false, label}
  .rheo(spec)  spec = {model:'newtonian'|'bingham'|'powerLaw'|'hb', mu_cp?, pv_cp?, yp?, n?, K?, ty?, nAnn?, KAnn?, readings?} → RHEO
                = {ok, model, ty, K, n, KAnn, nAnn, src:'input'|'readings', verified:(model === 'newtonian' ? null : false)}
  .pipe({q_gpm, d_in, L_ft, rho_ppg, rough_in, rheo}) → FLOW = {ok, v, gN, tw, nre, nPrime, regime:'laminar'|'transition'|'turbulent',
                f, grad, dp, method, verified}   (verified: false for every annulus and every non-Newtonian result; null only for the
                Newtonian pipe = the shipped method)
  .annulus({q_gpm, d2_in, d1_in, L_ft, rho_ppg, rough_in, rheo}) → FLOW
  .circulate({mode:'forward'|'reverse', q_gpm, rho_ppg, md_ft, tvd_ft, survey?:[{md, tvd}], string:[{md0, md1, d_in, od_in, rough_in}],
              hole:[{md0, md1, d_in, rough_in}], surface_psi, tools_psi, back_psi, frac_ppg?, rheo})
            → {ok, pump_psi, bhp_psi, ecd_ppg, emwBottom_ppg, fracOk | null, dpString, dpAnnulus, sections:[{kind, md0, md1, …FLOW}],
              bottomsUp:{string_bbl, annulus_bbl, fwd_min, rev_min}, profile:[{md, tvd, ecd}], verified}
  .surgeSwab({vp_ftmin, end:'closed'|'open', kc?, d2_in, d1_in, di_in?, L_ft, tvd_ft, rho_ppg, back_psi?, rheo, pore_ppg?, frac_ppg?})
            → {ok, vae, dp, surgeEmw, swabEmw, vMaxSwab, vMaxSurge, table:[{vp, surgeEmw, swabEmw}], verified:false, label}
  .METHODS  [{key, title, status, source, test}]   (also pushed to the 5.0 WTS_methods queue)
WTS_wk_dynamic (48-calc-wk-dynamic.js, 5.3/L2)
  .compute({path:{kind:'pipe'|'annulus', d_in | d2_in + d1_in, rough_in, md_ft, tvd_ft, segments?:[{md0, md1, tvd0, tvd1, kind, d_in|d2_in+d1_in, rough_in}]},
            p_res_psig, p_exit_psig (0), kill_ppg, rheo,
            inj:{kind:'none'|'pipe'|'annulus', d_in | d2_in + d1_in, rough_in, md_ft, tvd_ft}, pump:{curve:[[q, p]] ≤ 12, hhpMax?},
            frac:{fg_ppg, tvd_ft, shoe:{tvd_ft, sfg_ppg}?}, grid:{ppg:[] ≤ 10, gpm:[] ≤ 12}})
     → {ok, staticKill:{ppg, ppgUp}, dead0, minRate:{gpm, bpm, regime, nre, grad} | null, atMin:{bhp, pPump, hhp, pumpOk, pMaxPump},
        qMaxPump, frac:{perfs:{p, limit, ok}, shoe}, grid:[{ppg, rows:[{gpm, bhp, margin, dead, pPump, fracOk}]}], verified:false, label}
  .fromWcd(wcdResult, M, pathKey) → input for compute (R-DK3; segments from WTS_wp_well.segmentsFor), or {ok:false, code}
WTS_wp_wcd (49-calc-wp-wcd.js, 5.3/L2)
  .model(M, pathKey, spec) → {ok, M, label:'tubing'|'annulus'|'open hole'|'casing, string out', notes[]}   (R-W1…W6)
  .base(M, spec) → {ok, paths:[{key, label, q, pwf, thp_psig, exit:{v, c, mach, sonic, p_psig, vSrc:'traverse'|'computed'}, R}], aof}
  .job(M, spec) → Job (step / done / result / cancel / progress); result → WCD = {ok, seed, n, spec, paths:[{key, label, on, w, base, mc:{n, failed,
                exitCheck, P90, P50, P10, mean, min, max, hist:[{lo, hi, n}] (20 bins)}, rows:[{i, inputs, q}] (≤ 1000)}], weighted:{q, basis:'mean'} | null,
                maxP10, aof, rateUnit:'STB/d'|'Mscf/d', verified:false, label, ms}
  .sample(spec, n, seed) → [{pr, kmult, skin, gor, cgr, wc}]                                 (R-MC; pure, used by the tests)
  .pct(sorted, p)                                                                            (R-PCT)
WTS_wellperf_ext.wcd (49-calc-wp-wcdui.js, 5.3/L2): stepHtml(5), resHtml, act, change, studies, csv, notes, reset (ids wpw_*)
```

**Storage.**
- `wts_wellperf_model.wcd` = `{v:1, paths:{tubing:{on, w}, annulus:{on, w}, openhole:{on, w, holeId_in, shoeMd, rough_in}}, unc:[{key, dist, lo, mode, hi, p90, p10}] ≤ 6, n (20–1000, default 200), seed (default 1), keepRestrictions:false, zeroSkin:false}`, ≤ 4 kB. It is the authoritative store, written in `change()` through `WTS_wp_model.write`. Results are never stored: `WTS_state.wcd` holds the last one in memory and is cleared on a well switch.
- Wellkill: new ids `wk_rheo` (`'newtonian'` default; missing = newtonian), `wk_rh_fluid`, and `wk_dk_*` (open flag `wk_dk_on`, path, conduit, injection, kill ppg, pump curve rows as a text list, grid lists) autosave to `wts_page_wellkill`.
- Complfluids: ids `cmf_rh_*` autosave to `wts_page_complfluids`. The fluid list `wts_rheo_fluids` = `[{id:'f…', name ≤ 24, model, readings{r600…r3}, ppg, t_F, at}]`, ≤ 8 entries. It is a `wts_*` key in `JOB_KEYS`, so it travels in project files and stays put on a well switch.
- Bottomsup card: ids `circ_*` autosave to `wts_page_bottomsup` (generic autosave; W53-C6).
- State: `WTS_state.hydraulics` (last circulate / surge), `WTS_state.wkdyn`, `WTS_state.wcd`. No new events; the WCD part listens to `wts:wellperf-model-changed` to mark its result stale.

#### 5.3.6 Lane 5.3/L1 — Hydraulics (K3a, K3b, K3c)

**Engine** `49-calc-hydraulics.js` (Round-9 data module, single IIFE, no DOM / storage / timers; self-test stripped by concat) implements R-DIAL,
R-VEL, R-LAM, R-NEWT, R-TURB, R-ECD and R-SURGE. Results carry `method` and `verified`. The `newtonian` pipe path is a copy of the
wellkill `_pipe` / `_fanning` (private closures; an accepted duplicate, see §5.3.2), pinned bit-identical by HYD-NEWT-ID.

**Complfluids card** (`49-calc-fluids.js`), "Fluid rheology":
- Inputs: readings θ600, θ300, θ200, θ100, θ6, θ3 (θ600 / θ300 required), density, test temperature (information).
- Result `#cmf_rh_res`: Bingham PV / YP, power-law n / K (pipe and annulus), Herschel-Bulkley τy / n / K, AV, RSS per model with the "best fit" line (information only), a rheogram canvas (`.chart-wrap`, readings + the four model curves) and the provisional label.
- "Save as fluid" / "Delete" for the `wts_rheo_fluids` list (≤ 8). Names are escaped with the page's `_esc` before any `innerHTML`.
- The card sits **after** the brine card and starts collapsed (a header row + "Open"). It is `.rp-skip` until opened (`cmf_rh_on`), so the default report snapshot and the `complfluids` view shots are unchanged.
- `WTS_complfluids_compute` / `WTS_cement_slurry` / `WTS_brine_blend` are not touched (identity vs the frozen copy).

**Bottomsup card** (`49-calc-circ.js`, `WTS_circUi.mount(body)` + `window.calcCirc()`; the host route keeps `renderBottomsUp`):
- **Mount contract.** `mount(body)` appends **one** `<div id="circ_root">` after the legacy cols-2 grid and never resets `body.innerHTML`. If `#circ_root` already exists it is replaced in place, so two renders give one root. If the generic restore ran before the mount, the card restores its own `circ_*` ids from `wts_page_bottomsup` (W53-C6).
- "Circulation hydraulics", with two tabs. ① **Circulate**:
  - Inputs: mode forward / reverse; rate (gpm, tag `liquidRateSmall`); fluid (Newtonian μ, a fluid from `wts_rheo_fluids`, or inline PV / YP); density; string sections (MD from / to, ID, OD, roughness; the tubing / casing selects reuse `WTS_tubulars` like wellkill); hole / casing below; string bottom MD / TVD; surface-line and tool Δp; back pressure; optional fracture EMW.
  - Button "Take the strings and survey from the Well Performance well model" (read-only, at call time; manual entry stays the default).
  - Results `#circ_res`: a per-section table (V, Re, regime, Δp), pump pressure, BHP, ECD, EMW at bottom incl. back pressure (fracture verdict when a fracture EMW is given), an ECD profile canvas, and string / annulus volumes with bottoms-up time both ways.
  - Button "Use the string volume above": writes `bu_vol` (tagged `volume`) through `WTS_units.applyCanonical(el, bbl)` (the display value in Metric, plain bbl in Imperial), then calls `window.calcBottomsUp()` (same page, user action).
- ② **Trip (surge / swab, option)**: trip speed, closed / open end, K_c, pore and fracture EMW (no defaults; the user enters them), a table of speeds and the maximum trip speeds.
- The card starts collapsed and is `.rp-skip` until opened (`circ_on`). Listeners sit on `#circ_root` only. It recalculates on `wts:unit-system-changed` once results exist.
- `v53-host-patch.js` (idempotent; anchor = the `loadInputs('bottomsup',['bu_q','bu_vol']);` line inside `renderBottomsUp`; sentinel `/* v53-host-patch:B1 */`) appends `if (window.WTS_circUi && window.WTS_circUi.mount) window.WTS_circUi.mount(body);`.
- Nothing else in the host changes: `__UNIT_RECALC.bottomsup` keeps `calcBottomsUp` only, and the card handles its own unit switch.

**D17 (5.3/L1)**

| Key | Source (author, title, year) | Status | Pinned by |
|---|---|---|---|
| `hydr.newtonian.pipe` | Bourgoyne, Millheim, Chenevert & Young, *Applied Drilling Engineering* (1986) §4.6; Colebrook (1939) | unchanged: the shipped wellkill method (5.0 register status) | HYD-NEWT-ID (identity with `WTS_wellkill_compute`) |
| `hydr.newtonian.annulus` | Bourgoyne et al. (1986) | provisional | HYD-NA-1 (own arithmetic) |
| `hydr.fit.bingham`, `hydr.fit.powerLaw`, `hydr.fit.hb` | Bingham, *Fluidity and Plasticity* (1922); API RP 13D, *Rheology and Hydraulics of Oil-well Drilling Fluids* (2010); Herschel & Bulkley (1926, title to confirm, O53-4) | provisional (constants recalled; dial factor 1.0678 kept, 5.11 dyn/cm² would give 1.0672; RP 13D text not in the repo) | HYD-FIT-1 (own arithmetic) |
| `hydr.laminar.exact` | Buckingham (1921); Rabinowitsch (1929); Mooney (1931) (titles to confirm, O53-4) | provisional (exactness pinned only by self-consistency: HB → Newtonian / Bingham / power law) | HYD-LAM-* |
| `hydr.turbulent` | Dodge & Metzner (1959, title to confirm, O53-4), as fitted in API RP 13D (2010) (friction fit and regime limits); smooth wall | provisional; differs from the Newtonian annulus rule (HYD-TURB-2) | HYD-TURB-1 (expected:null until a published example), HYD-TURB-2 |
| `hydr.ecd`, `hydr.bottomsUp` | definition / volume arithmetic | N/A (kind `assumption`) | HYD-ECD-1, HYD-BU-1 |
| `hydr.surgeSwab` (K_c 0.45) | Burkhardt (1961, title to confirm, O53-4) | provisional; K_c ASSUMED | HYD-SURGE-1 |

**Tests (≈ 35)**
- `hydr-rheology`: HYD-FIT-1 every value; missing readings → warnings; θ600 < θ300 → error; θ6 / θ3 absent → no HB; R-DIAL factor; RSS / best.
- `hydr-flow`:
  - HYD-NEWT-ID bit-identical at 84 gpm and 31.5 gpm; `pipe` is fed the q and the `used` density that wellkill actually used (`friction.rate × 42`, `kill.used`).
  - HYD-LAM-1…5; HB → special cases (tolerance 1e-8); closed forms vs Buckingham exact.
  - R-TURB regime boundaries and continuity of the blend; HYD-TURB-2 ratio; HYD-NA-1; no NaN on 0 / blank.
- `hydr-circ`:
  - HYD-ECD-1 forward / reverse with the back-pressure EMW row; HYD-BU-1.
  - Card mount: two renders give one `#circ_root`, and the legacy grid is untouched.
  - `calcBottomsUp` result text unchanged with and without the card (2,400 / 58 → "34.8 minutes", "0:34:48").
  - Autosave / restore of `circ_*`, including restore-before-mount.
  - The `bu_vol` hand-off in Metric gives the same bottoms-up minutes as in Imperial.
  - Metric round trip; report snapshot of `bottomsup` unchanged with the card closed; "take from the well model" on `FIX.oilWell`; phone 390 px; no `ci_` id created.
- `hydr-surge`: HYD-SURGE-1, trip-speed limit, open end.
- `fluids-rheo`: card; list save / delete / escape; cement / blend deep-equal vs `_v53-frozen/49-calc-fluids.js`; report unchanged with the card closed.

**Gates** smoke; the five files; `calc-wellkill`, `calc-review-pvt-wellkill`, `calc-g*`, `calc-disp-scale`, `calc-v31-sweep`,
`cheminj-page`, `units-f47`, `help-*` (help example check of bottomsup); `v53-patch.test.js`; `gui-sweep.js --route bottomsup,complfluids`
desktop + `--mobile` (no new errors; ids map unambiguously to `49-calc-circ.js` through the `circ_` prefix).

**Budgets** (container Node): `pipe` / `annulus` laminar exact ≤ 1 ms, turbulent ≤ 2 ms; `circulate` with 20 sections ≤ 40 ms; surge table (12
speeds + 2 limits) ≤ 60 ms; card first render ≤ 100 ms (Chromium).

#### 5.3.7 Lane 5.3/L2 — Blowout & kill (K1, K2, K3d)

**WCD engine** `49-calc-wp-wcd.js` implements R-W1…W6, R-EXIT, R-MC, R-PCT and R-WT.
- **base** runs one `WTS_wp_system.solve` per path that is on (≤ 3, + the R-EXIT bisection for sonic gas paths).
- **job** runs `n` samples × paths, one solve per step (≈ 25–60 ms; W53-C3 measures it on the 5.2 tree). It is cancellable and reports progress = done / total. It runs through 5.0 `PRiSM_runAsync({kind:'study'})` when W53-C8 says the adapter takes this Job, else through `ui().drive` on the main thread.
- The sandface AOF of the model's IPR is reported as the upper bound (no wellbore).
- Fluid types: oil, gas, condensate; injectors → `{ok:false, code:'WCD_INJECTOR'}`.
- Sample values are applied with `WTS_wp_sens.VARS` (§5.3.2). `WTS_wp_check` warnings of the clone are passed through.

**WCD page part** `49-calc-wp-wcdui.js` (`WTS_wellperf_ext.wcd`; draws with `WTS_wellperf_page.ui()`):
- **Inputs** in `stepHtml(5)`, step ⑤ System, card "Worst-case discharge — inputs" (returns null for every other step):
  - path rows (on / weight; open-hole size and shoe MD);
  - uncertain-input rows (key, distribution, values; tagged `pressureA`, `gor`, `cgr`, `percent`; the `kmult` / `skin` rows are disabled for non-Darcy inflow with the VARS message);
  - n, seed, "keep restrictions", "zero skin", Run (Job) / Cancel.
- The inputs card and the `wpw_*` controls are `.rp-skip`. The authoritative store is `M.wcd`; the controls are re-filled from it on render.
- **Result** `resHtml` returns `''` until a WCD result exists in memory. After a run it returns one rbox "Worst-case discharge":
  - the run spec echoed as rows: paths with labels and weights, the distributions, n, seed, the options;
  - a table per path: base, P90 / P50 / P10, mean, failed, exitCheck, exit sonic / p;
  - the weighted rate, the highest P10, the AOF bound and a histogram canvas;
  - the provisional label and the line "engineering screening — not a regulatory submission";
  - a "stale" chip on `wts:wellperf-model-changed`.
- `studies()` rows and `csv()` lines give report and Quick Report capture; `notes()` lists the provisional methods.
- The part writes only `M.wcd`, through `WTS_wp_model.write`.

**Dynamic kill engine** `48-calc-wk-dynamic.js` implements R-DK1…R-DK3 on `WTS_hydraulics.pipe` / `.annulus` (the `newtonian` pipe = the wellkill formula), per segment
when `path.segments` is given. With `WTS_hydraulics` missing it returns `{ok:false, code:'MISSING_ENGINE'}`.

**Wellkill edits** (`48-calc-wellkill.js`):
- **(a)** Completion & Pumping card: select `wk_rheo` (Newtonian, viscosity below | a fluid from `wts_rheo_fluids`).
  - With `newtonian` or a missing key, the friction block runs the **existing** code (no call to `WTS_hydraulics`).
  - Otherwise the tubing / casing friction rows come from `WTS_hydraulics.pipe` and carry the provisional label.
  - A missing fluid id falls back to Newtonian with a ⚠.
- **(b)** New card "Dynamic kill" after the gradient card, collapsed and `.rp-skip` until opened (`wk_dk_on`). Inputs:
  - blowout path (pipe / annulus, conduit from `WTS_tubulars` selects or an ID, MD / TVD, roughness);
  - reservoir pressure and exit pressure (defaults from `wk_pres` and 0 psig);
  - kill fluid density (default = `kill.used`) and rheology; injection path; pump curve rows; grid lists.
- Buttons:
  - "Take the Well Performance worst case" (pull: `WTS_wk_dynamic.fromWcd(WTS_state.wcd, WTS_wp_model.read().M, path)` with the segments; else the geometry and p̄r from the stored well model, with a note that no WCD run is in memory);
  - Calculate.
- Results `#wk_dkres`:
  - static kill density; minimum rate (gpm and bbl/min); BHP / pump pressure / HHP at it;
  - the pump-curve verdict and the largest pump rate;
  - fracture verdicts at the perforations and the shoe (from `wk_fg`, `wk_stvd`, `wk_sfg`);
  - the MAASP comparison when a 5.0 `WTS_wp_integrity` result exists;
  - a sensitivity grid table (density × rate: margin, dead ✓ / ✗, pump ✓ / ✗), a margin canvas, and the R-TURB discontinuity note when a rheology model is chosen.
  - State: `WTS_state.wkdyn`.
- `WTS_wellkill_compute` / `WTS_gradient_compute` signatures and outputs are unchanged (identity vs the frozen copy with `wk_rheo` absent).

**Model edit** (`49-calc-wp-model.js`): `'wcd'` appended to `TABLE_KEYS`; `_wcdClean(r.wcd)` in `validate()`, kept only when present; one line in
`read()` (`if (rec.wcd) M.wcd = rec.wcd;`). A record without `wcd` validates and reads byte-identically (WCD-ID-1). The `TABLE_KEYS` tests only check
`indexOf`, so appending breaks no frozen file.

**D17 (5.3/L2)**

| Key | Source | Status | Pinned by |
|---|---|---|---|
| `wcd.paths` (choke removed, exit 0 psig, open-hole pseudo-string with od = hole size, restrictions dropped) | engineering assumptions on the shipped nodal solve | provisional (kind `assumption`); the lift / inflow correlations keep their own status (Beggs & Brill stays the default) | WCD-W* |
| `wcd.sonicExit` | speed of sound from the shipped `WTS_gaspvt_state`; exit velocity from the traverse row (or computed, W53-C9) | provisional | WCD-EXIT-1 (expected:null, measured at build) |
| `wcd.mc` sampling / percentiles | arithmetic (inverse CDF, Box-Muller, 35 percentile rule) | N/A | WCD-MC-1…3, WCD-PCT |
| `wcd.weighted` | arithmetic; the weights are the user's judgement | N/A (kind `assumption`) | WCD-WT-1 |
| `wk.dynamic.killFluidOnly` | Blount & Soeiinah (1981, title to confirm, O53-4) | provisional | DK-1…DK-4 (own arithmetic) |
| `wk.dynamic.commingled` | Kouba, MacDougall & Schumacher (1993, title to confirm, O53-4) | **not in 5.3** (O53-2) | — |
| `wk.bullhead.rheology` (non-Newtonian bullhead friction) | via `hydr.*` | provisional | WK-RH-1 |

**Tests (≈ 38)**
- `wcd-engine`:
  - WCD-W1…W6 on clones of `FIX.oilWell` / `FIX.gasWell` from the frozen `_wellperf-shapes.js`; the stored model is never mutated.
  - Open-hole pseudo-string: od present; relaxation and enthalpy temperature run on it; the label is "casing, string out" without a hole size / shoe.
  - WCD-MC-1…3 exact; WCD-PCT vs the `_pct` text extracted from `35-rta-dca.js` (including n = 1 and an Infinity neighbour); `VARS` setters used (a spy); `kmult` refused on a non-Darcy IPR.
  - WCD-WT-1; determinism (same seed → identical result); Job cancel; failed samples counted 0; injector refusal; W53-C9 exit-velocity source.
  - Nodal base rates and P-values are expected:null, measured at build and pinned as regression only.
- `wcd-page`:
  - Before a run, the wellperf report snapshot equals the frozen pre-5.3 report, and no `wpw_*` id or input label appears in it.
  - After a run (n = 8) the result rbox carries the run spec.
  - Stale chip; storage `wcd` round trip; project file; a well switch clears the result and takes `wcd` from the new well's model; Metric; WCD-ID-1.
- `wk-dynamic`: DK-1…DK-4; DK-1b with a non-round TVD (ppgUp rounding, dead0 tolerance); grid; pump curve outside its points; shoe check; segment march (a vertical one-segment path equals the single conduit); `fromWcd` psia → psig and p_exit 0.
- `wk-v53`:
  - Wellkill deep-equal vs `_v53-frozen/48-calc-wellkill.js`, with `wk_rheo` absent and with `'newtonian'`, including with `WTS_hydraulics` removed.
  - WK-RH-1; missing fluid id → Newtonian ⚠.
  - With the dynamic card closed the report snapshot is unchanged; autosave / restore of `wk_dk_*`; Metric; phone 375 px.

**Gates** smoke; the four files; `wellperf-validate.js --html --gate --check --time` (D17 PASS, 62 / 62 cross-checks, unchanged; WCD adds no row
to its tables); wellperf-identity FI1–FI9; `tests/_wp-v42/` and `_wellperf-shapes.js` untouched; `calc-wellkill`, `calc-review-pvt-wellkill`;
5.0 `report-snapshots`; `gui-sweep.js --route wellperf,wellkill` desktop + `--mobile`.

**Budgets** `model` ≤ 2 ms; `base` (3 paths) ≤ 3 solves + ≤ 30 per sonic gas path. The default run, n = 200 × 3 paths = 600 solves, takes ≤ 40 s in Chromium as a Job
(one solve per slice, no slice > 100 ms on `FIX.gasWell`). Tests run n = 8. Dynamic kill `compute` with a 10 × 12 grid ≤ 30 ms (single conduit), ≤ 150 ms with
40 segments.

#### 5.3.8 Fixture worked values (`_v5x-53-shapes.js`; own arithmetic, every value `verified:false`; generated by one script implementing R-DIAL, R-VEL, R-LAM (Simpson-128), R-NEWT, R-TURB, R-DK, R-MC, R-PCT; recomputed by the critic and the reviser)

**HYD-FIT-1** readings θ600 56, θ300 34, θ200 26, θ100 17, θ6 4, θ3 3:
- Bingham: PV = 56 − 34 = **22 cp**; YP = 34 − 22 = **12** (lbf/100 ft², dial); τy for the calculation = 1.0678 × 12 = **12.8136** lbf/100 ft².
- Power law, pipe: n_p = 3.32·log10(56/34) = 3.32 × 0.216709 = **0.71947**; K_p = 1.0678 × 56 / 1022^0.71947 = 59.7968 / 146.29 = **0.40875** lbf·sⁿ/100 ft².
- Power law, annulus: n_a = 0.657·log10(17/3) = 0.657 × 0.753328 = **0.49494**; K_a = 1.0678 × 17 / 170.2^0.49494 = 18.1526 / 12.711 = **1.42809**.
- Herschel-Bulkley: θ_y = 2·3 − 4 = 2; τy = 1.0678 × 2 = **2.1356**; n = 3.32·log10(54/32) = 3.32 × 0.227244 = **0.75445**;
  K = 1.0678 × 32 / 511^0.75445 = 34.1696 / 110.50 = **0.30922**. Check: τ(511) = 2.1356 + 0.30922 × 511^0.75445 = **36.3052** = 1.0678 × 34 ✓;
  τ(1022) = **59.7793** against 1.0678 × 56 = 59.7968 (0.03 %: the 3.32 constant rounds 1/log10 2 = 3.3219).

**Pipe example**: test string, 3½" tubing ID d = 2.992 in, q = 84 gpm (2 bbl/min), ρ = 10.0 ppg, L = 10,000 ft.
V = 84 / (2.448 × 2.992²) = 84 / 21.9146 = **3.83305 ft/s**; γ_N = 96 V / d = **122.986 s⁻¹**.
- **HYD-NEWT-ID** (wellkill formula, μ = 22 cp, roughness 0.0018 in).
  - At 84 gpm (pump 0.1 bbl/stk × 20 spm): NRe = 928 × 10 × 3.83305 × 2.992 / 22 = **4,837.6** (turbulent), f = **0.009602**, dp/dL = 0.009602 × 10 × 3.83305² / (25.8 × 2.992) = **0.0182756 psi/ft** → **182.8 psi**.
  - Laminar companion at **31.5 gpm** (0.75 bbl/min): V = **1.43739** ft/s, NRe = **1,814.1**, f = 16/1814.1 = **0.0088198**, dp/dL = **0.00236063** psi/ft → **23.61 psi**.
  - `WTS_hydraulics.pipe`, fed the q and `kill.used` density wellkill actually used, must equal `WTS_wellkill_compute(...).bullhead.friction.tubing` (v, nre, f, grad) bit for bit at both rates; ρ = 10.0 is forced through the kill-weight override.
- **HYD-LAM-1** Bingham (μp 22 cp, τy 12.8136), Buckingham-Reiner exact.
  - μp·γ_N = 0.0020885 × 22 × 122.986 = 5.6508. τw solves τw(1 − 4x/3 + x⁴/3) = 5.6508 → τw = **21.8775** lbf/100 ft²; dp/dL = 21.8775 / (300 × 2.992) = **0.024373 psi/ft** → **243.7 psi**.
  - Laminar check: μ_eff = 21.8775 / (0.0020885 × 122.986) = 85.17 cp, Re_g = 928 × 10 × 3.833 × 2.992 / 85.17 = 1,250 < 2,100 (= 3470 − 1370·n′ at n′ = 1; n′ < 1 raises the boundary) ✓.
  - Cross-check, high-shear closed form: τw ≈ 4/3·τy + μp·γ_N = 22.7356 → 253.3 psi. The printed μpV/(1500d²) + τy/(225d) form gives **253.1 psi with the physical τy = 12.8136** (used by the test). The closed form must be ≥ the exact value and within 5 % here (+3.9 %).
  - Fed the dial YP = 12, the printed form gives **241.05 psi**, below the exact value: information only, never asserted with "≥".
- **HYD-LAM-2** power law exact: τw = K_p·((3n+1)/(4n)·γ_N)ⁿ = 0.40875 × (1.09748 × 122.986)^0.71947 = **13.9353** → dp/dL = **0.015525 psi/ft** → **155.25 psi**.
  (The RP 13D printed-constant form with 0.408 / 25.81 / 5.11 gives 0.015496 psi/ft, −0.2 %; with 2.448 instead of 0.408 it gives 0.015509. Test tolerance 0.3 %.)
- **HYD-LAM-3** Herschel-Bulkley exact (Simpson + bisection): τw = **15.1427** → dp/dL = **0.016870 psi/ft** → **168.7 psi**. Re_g: μ_eff = 58.95 cp,
  Re_g = **1,805** (laminar).
- **HYD-LAM-4** special cases of the laminar function (called directly, no regime logic):
  - At 30 gpm, HB(τy 0, n 1, K = 0.0020885 × 22) gives τw = **2.01815** = μ·γ_N (dp/dL 0.00224838 psi/ft against the R-NEWT 0.00224822, 7e-5).
  - At 84 gpm, HB(τy 12.8136, n 1) = Buckingham 21.8775, and HB(τy 0) = power law 13.9353.
  - Simpson-128 is within 1e-9 relative (measured ≤ 7e-10; tolerance 1e-8).

**Annulus example**: 7" 26 lb/ft casing ID 6.276 in × 3½" OD, same q / ρ / L. V = 84 / (2.448 × (6.276² − 3.5²)) = 84 / 66.4343 = **1.26441 ft/s**;
γ_N = 144 V / 2.776 = **65.589 s⁻¹**.
- **HYD-LAM-5** power law (n_a, K_a), slot: τw = 1.42809 × ((2n+1)/(3n)·65.589)^0.49494 = **13.0889** → dp/dL = 13.0889 / (300 × 2.776) = **0.0157168 psi/ft** → **157.17 psi**.
  - Bingham slot exact: μp·γ_N = 3.0136; τw(1 − 3x/2 + x³/2) = 3.0136 → τw = **19.4547** → **233.61 psi**. The closed form 1.5 τy + μp γ_N = 22.234 → 266.98 psi (+14 %); the annulus cross-check is "closed form ≥ exact", with no percentage.
  - HB slot: τw = **10.8443** → **130.21 psi**.
- **HYD-NA-1** Newtonian 22 cp annulus (R-NEWT): NRe = 757 × 10 × 1.26441 × 2.776 / 22 = **1,207.8** (laminar), dp/dL = 22 × 1.26441 / (1000 × 2.776²) =
  **0.0036097 psi/ft** (expected value). The R-LAM slot identity gives 0.0036187 (+0.25 %, cross-check only).
- **HYD-TURB-2** (discontinuity pin) at the DK-2 conditions: annulus 6.276 × 3.5 in, ρ 9.0 ppg, μ 1.5 cp, q 527.706 gpm, V = **7.94328 ft/s**.
  - R-NEWT: NRe 100,154, f 0.0053637 → dp/dL = **0.0520000 psi/ft**.
  - R-TURB with HB(0, 1, K = 0.0020885 × 1.5): μ_eff = 1.5 cp, n′ = 1, Re_g = 928 × 9 × 7.94328 × 2.776 / 1.5 = **122,777**, f = 0.0786 / Re_g^0.25 = **0.0041990** → dp/dL = **0.0332925 psi/ft**.
  - Ratio R-TURB / R-NEWT = **0.6402** (the test pins it to 1e-4).
  - Direction: with a rheology model the turbulent annulus loss is lower. q_min is then higher, but the ECD, pump pressure and fracture checks read lower (non-conservative), as stated in §5.3.12.
- **HYD-ECD-1** forward circulation, power-law fluid, TVD = MD = 10,000 ft, back pressure 0:
  - ECD = 10.0 + 157.17 / (0.052 × 10,000) = **10.3022 ppg**. Reverse: ECD = 10.0 + 155.25 / 520 = **10.2986 ppg** (string loss on the BHP).
  - Pump pressure (surface, tools and back pressure 0) = 155.25 + 157.17 = **312.4 psi**.
  - With back pressure 200 psi, forward: ECD stays **10.3022 ppg**; EMW at bottom incl. back pressure = 10.3022 + 200/520 = **10.6868 ppg**; pump pressure **512.4 psi**.
- **HYD-BU-1** string volume = 2.992² / 1029.4 = 0.008696 bbl/ft × 10,000 = **86.96 bbl**; annulus (6.276² − 3.5²)/1029.4 = 0.026363 bbl/ft →
  **263.63 bbl**. At 2 bbl/min: bottoms-up forward (annulus) **131.8 min**, reverse (string) **43.5 min**.
- **HYD-SURGE-1** closed end, v_p = 90 ft/min, K_c 0.45, back pressure 0.
  - v_ae = 1.5 × (12.25 / 27.1384 + 0.45) = 1.5 × 0.90139 = **1.35209 ft/s**. Power-law slot τw = **13.5306** → Δp = **162.47 psi**.
  - Surge EMW = 10 + 162.47/520 = **10.3124 ppg**; swab EMW = **9.6876 ppg**. Maximum trip speed for swab EMW ≥ 9.8 ppg = **36.54 ft/min**.
  - HB: Δp 135.14 psi, surge EMW 10.2599 ppg.

**Dynamic kill** (gauge, R-DK3): blowout up the 6.276 × 3.5 in annulus, TVD = MD = 10,000 ft, p_res = 5,200 psig, p_exit = 0, kill fluid
Newtonian μ = 1.5 cp, roughness 0.0018 in; injection down the 2.992 in tubing. Single conduit (no segments).
- **DK-1** static kill: ρ_s = 5,200 / (0.052 × 10,000) = **10.0 ppg** (ppgUp 10.0); at 10.0 ppg the well is dead at q = 0 (`dead0`).
- **DK-1b** non-round TVD 9,850 ft, p_res 5,200: ρ_s = **10.15228 ppg**, ppgUp = ceil(101.5228 − 1e-9)/10 = **10.2**. At 10.15228 ppg `dead0` is true (tolerance 1e-9 relative).
- **DK-2** ρ_k = 9.0 ppg: hydrostatic 0.052 × 9 × 10,000 = 4,680 psi; deficit 520 psi = 0.052 psi/ft. Annulus turbulent (Bourgoyne, Colebrook on
  0.816 × 2.776 in): q_min = **527.71 gpm = 12.564 bbl/min** (V = 7.9433 ft/s, NRe = 100,154, f = 0.0053637).
- **DK-3** pump pressure at q_min.
  - Tubing friction: V = 24.080 ft/s, NRe = 401,161, f = 0.0046137, dp/dL = 0.311907 → 3,119.1 psi.
  - p_pump = 5,200 − 4,680 + 3,119.1 = **3,639.1 psi**; HHP = 3,639.1 × 527.71 / 1714 = **1,120** hp.
  - Pump curve (200, 5,000), (400, 4,500), (600, 3,500), (800, 2,500): p_max(527.71) = 4,500 − (127.71/200) × 1,000 = **3,861.5 psi** ≥ 3,639.1 ✓. Largest pump rate = **539.71 gpm** at 3,801.5 psi.
- **DK-4** grid margins BHP − p_res (psi): 9.0 ppg at 300 / 600 / 900 gpm = **−339.8 / +143.4 / +920.3**; 9.5 ppg = **−71.2 / +436.6 / +1,254.1**.
  Fracture check with fg 14.0 ppg at the perforations: limit 0.052 × 14 × 10,000 = 7,280 psi; BHP at q_min 5,200 ✓.

**WCD Monte Carlo** (stub solver; pins the sampling, not the nodal rates). `PRiSM_rng(1)` first five uniforms: 0.62707394, 0.00273572, 0.52744704,
0.98105097, 0.96837790.
- **WCD-MC-1** tri(4,800, 5,200, 5,600) psia, F_c = 0.5: u = 0.62707 > 0.5 → 5,600 − √(0.37293 × 800 × 400) = **5,254.549**; then **4,829.588**, **5,211.134**,
  **5,522.130**, **5,499.406**.
- **WCD-MC-2** stub q = 2 × (p̄r − 1,500) STB/d (J = 2, pwf fixed): 7,509.098, 6,659.175, 7,422.268, 8,044.261, 7,998.813.
  - Sorted → P90 (10th percentile, position 0.4) = 6,659.175 + 0.4 × (7,422.268 − 6,659.175) = **6,964.412**.
  - P50 = **7,509.098**; P10 (position 3.6) = **8,026.081**; mean **7,526.723**.
- **WCD-MC-3** logn(p90 0.5, p10 2.0): μ = 0, σ = ln 4 / (2 × 1.2815516) = **0.540866**. First draw z = √(−2 ln 0.62707394)·cos(2π × 0.00273572) = **0.965974**,
  x = e^(0.540866 × 0.965974) = **1.68617**.
- **WCD-WT-1** weights open hole 0.2 / tubing 0.5 / annulus 0.3, means 41,000 / 18,500 / 27,300 STB/d: 8,200 + 9,250 + 8,190 = **25,640 STB/d**. Weights
  summing to 0.9 → ✗, no weighted rate.
- Nodal WCD rates on `FIX.oilWell` / `FIX.gasWell`: `expected:null` (measured at build, pinned as regression only; D17 evidence none).

#### 5.3.9 Wave-0 (lead, on the 5.2 integration tip)

1. Fixture `_v5x-53-shapes.js` (VERSION 'v5x-53-1') + `v53-shapes.test.js` (SHA-256 pin; API presence after merge). Frozen copies
   `_v53-frozen/48-calc-wellkill.js` and `_v53-frozen/49-calc-fluids.js` (self-tests kept; loaded by the identity tests through `sourceOverrides`).
   Before freezing, confirm or replace the "(title to confirm)" citations (O53-4); a title that cannot be confirmed stays author + year in METHODS.
2. Stubs for the five new files (`NOT_BUILT`, `__V5_STUBS`); smoke checks for `WTS_hydraulics`, `WTS_wk_dynamic`, `WTS_wp_wcd`.
3. `22-units.js` categories (`shearStress`, `consistency`, `tripSpeed`). `29-multiwell.js` `JOB_KEYS.wts_rheo_fluids = 1`, plus `v53-scope.test.js`
   (switch well A → B: the list stays; project save / open: the list travels; a pre-5.3 project without the key opens unchanged).
4. `v53-host-patch.js` skeleton + `v53-patch.test.js`. It is applied in memory after the two existing host patches and the three 5.0 scripts (fixed order, X-D8) and the v51 pair (either order), and is idempotent (XR-5). Its anchor is disjoint from
   `help-host-patch` / `wts-host-patch` / the three `v5-*` patches. Also `v53-names.test.js`.
5. Checks recorded in the 5.3 record:
   - **W53-C1** `solve` / `WTS_wp_check` accept a clone made with `VARS.thp.apply(M, 0)` and an empty flowline. If the marcher or a check refuses 0 psig, the floor becomes the lowest accepted value + the sonic rule (recorded).
   - **W53-C2** `WTS_gaspvt_state(gg, p, T, co2, h2s, n2)` returns the speed of sound.
   - **W53-C3** solve wall time on the 5.2 tree (vm and Chromium) for `FIX.oilWell` / `FIX.gasWell` → the default n and the budget.
   - **W53-C4** what 5.2 changed in `48-calc-wellkill.js`, `49-calc-fluids.js`, `49-calc-wp-model.js`, `29-multiwell.js`, `40-calc-tubulars.js` (frozen copies taken after).
   - **W53-C5** `wcd` round trip through `WTS_wp_model`, a `WTS_wells` switch and project files; how 5.0 stored its `integrity` key (5.0 L5 does not list `49-calc-wp-model.js`; follow the same route).
   - **W53-C6** the generic autosave captures the dynamically mounted `circ_*` controls, and the restore reaches them whether it runs before or after `mount`.
   - **W53-C7** report snapshots of `wellkill`, `complfluids`, `bottomsup` and `wellperf` are unchanged with the closed cards and with no WCD run.
   - **W53-C8** whether the 5.0 `PRiSM_runAsync` kind `'study'` adapter runs a WCD Job (else main-thread slices; no new kind).
   - **W53-C9** the solve's traverse rows expose `vm` / `vsg`, p and T at the top cell. Expected to pass: `49-calc-flowline.js` profile rows carry `vm, vsl, vsg` with `opt.detail` (l.827), and wp-system's loading rows read `row.vsg` (l.1271). Otherwise the R-EXIT computed fallback is used.
   - **W53-C10** the `wpw_*` controls and `M.wcd`: whether the generic autosave also writes them to `wts_page_wellperf`, and that the render re-fill from `M.wcd` wins after a restore and after a well switch.
6. Help budget measurement (§5.3.11).

#### 5.3.10 Integration and gates

Merge `v53/lh-hyd`, then `v53/lk-kill`, into `v53/int` (`--no-ff`). Rebuild:
- Round 9: all five new files, `48-calc-wellkill`, `49-calc-fluids`, `49-calc-wp-model`.
- Round 6: `29-multiwell`.
- Round 4: `22-units`.

Then apply `v53-host-patch.js --apply`, re-normalise CRLF and sync www.

Release gates (on the built HTML):
- `node --check`; smoke (5.2 count + 3, `__V5_STUBS` empty); `accept-test --html --integration --workers 1` (5.2 count + ≈ 80).
- `wellperf-validate.js --html --gate --check --time` (unchanged); `welldyn-validate.js --html --gate --check --time` (unchanged; no Well Dynamics file touched).
- `wts-calc-golden.js --check --time` and `wts-sim-perf.js` (unchanged).
- `help-shots.js --check`, `build-user-guide.js --check`, `publish-site.js --check`; `ux-layout-check.js --web`.
- `gui-sweep.js` desktop + `--mobile` + Metric + decimal comma on `bottomsup`, `complfluids`, `wellkill`, `wellperf` (no new errors vs the 5.2 report).
- Names check (`v53-names.test.js` over the 5.3 files, including the "rotational viscometer" wording).

Release: notes 5.3 (both platforms; title "Blowout, kill and test-string hydraulics"); `MARKETING_VERSION` / `VERSION_BASE` 5.3; CLAUDE.md (layout
rows; shared engines `WTS_hydraulics`, `WTS_wk_dynamic`, `WTS_wp_wcd`; the accepted Newtonian copy; known limitations including the R-TURB discontinuity); PROJECT-NOTES 5.3.

#### 5.3.11 Help need (owner cap decision; caps are full)

No screenshots. The four new cards sit **below** the existing cards and start closed (the WCD part shows nothing in `#wp_res` before a run; its
inputs are on step ⑤), so the 1280 × 800 `view-d` shots of `bottomsup`, `complfluids` and `wellkill` and every `wellperf` shot are unchanged.
The 780 × 1688 phone `view-p` shots of those three pages may show one closed card header at the bottom; by default they are accepted stale (a re-take costs ≈ ±6 kB of
images if the owner wants it). The wellperf step ⑤ shot, if one exists, gains a closed inputs card (Wave 0 checks the shot list). Text needs are estimated
from the guides' current sizes and the 5.0 testlog draft rate:

| File | Guide | Need (raw) |
|---|---|---|
| `48-calc-help-welltest.js` | bottomsup: circulation card, reverse circulation, ECD vs EMW with back pressure, surge / swab option, take from the well model (guide today 1,841 B) | ≈ 950 B |
| `48-calc-help-safety.js` | wellkill: dynamic kill card, rheology select, the turbulent-annulus note; complfluids: rheology card, fluid list (project-wide) | ≈ 1,450 B |
| `48-calc-help-production.js` | wellperf: worst-case discharge on step ⑤, paths, uncertain inputs, weighted rate | ≈ 900 B |
| `48-calc-help-start.js` | glossary: ECD, yield point, worst-case discharge, dynamic kill; one "How do I…" task (kill rate) | ≈ 400 B |
| Release notes | the 5.3 entry re-takes the release-notes shots against the full image cap (as 4.7 / 5.0): write it short, re-take, measure | images: measured at Wave 3 |
| **Total** | | **≈ 3.7 kB raw, ≈ 1.45 kB gzip (estimates)**. Only the `bottomsup` guide was measured; Wave 0 re-measures. `help-content.test.js` `SUM_CAP` / `GZIP_CAP` and the four per-file caps are raised by the measured amount (O53-1) |

#### 5.3.12 Risks

| Risk | Mitigation |
|---|---|
| A worst-case number read as a regulatory WCD figure | provisional label on every number; the line "engineering screening — not a regulatory submission"; run spec echoed with the result; methods in Notes and the register |
| Gas WCD at 0 psig is sonic, or the marcher fails at low pressure | R-EXIT + W53-C1 / C9; a lost march counts as "no flow" with the reason, never a silent rate |
| MC run time (600 solves) freezes a phone | Job with one solve per slice, cancel, default n from W53-C3, async kind 'study' when accepted; R-EXIT bisection in `base` only |
| Kill-fluid-only rate under-predicts the rate needed while reservoir fluid is still in the path | stated on the card; the commingled check is O53-2 (not in 5.3) |
| Model switch Newtonian ↔ rheology model jumps in turbulent annulus flow (R-TURB 0.64 × R-NEWT at DK-2; smooth-wall fit) | stated in R-TURB, on the cards and in the help; pinned by HYD-TURB-2. With a rheology model the turbulent annulus ECD, pump pressure and fracture margins read **lower**, so those verdicts are non-conservative relative to the Newtonian rule; the card shows both values when a fluid has a Newtonian viscosity too |
| Wellkill / complfluids / wellperf regressions | frozen copies and identity tests; all new cards closed and `.rp-skip` by default; WCD `resHtml` empty before a run; the Newtonian bullhead path is the old code and runs without `WTS_hydraulics` |
| The two rheology constants (dial 1.0678 vs 5.11 → 1.0672; RP 13D 25.81) disagree in tests | one rule (R-DIAL, R-NEWT 25.8, R-VEL 2.448); printed-constant forms only as tolerance cross-checks; HYD-LAM-1's printed form uses the physical τy |
| Host patch conflicts with the 5.0 patches | disjoint anchor; both-order test (`v53-patch.test.js`) |
| Id clash with Client & Well Info | `circ_` prefix (`ci_` is Client & Well Info's project hook); `hydr-circ` asserts no `ci_` id is created |
| Metric hand-off of a volume into the legacy field | `WTS_units.applyCanonical`; Metric test |
| Cross-page confusion (a complfluids fluid list used on two other pages) | each page also accepts a Newtonian viscosity or inline PV / YP; a missing fluid id falls back to Newtonian with a ⚠; the list is project-wide (`JOB_KEYS`) |

#### 5.3.13 Owner decisions (defaults the lanes build with)

| # | Decision | Default |
|---|---|---|
| O53-1 | Help caps for 5.3 | Raise by the measured need (≈ 3.7 kB raw / 1.45 kB gzip); no screenshots; phone view shots left as they are |
| O53-2 | Commingled (two-phase) dynamic-kill check: kill liquid added to the reservoir stream through `WTS_wp_system.evalAt` with `outflowOnly` per rate | **Not in 5.3** (needs a second liquid of another density in the marcher's stream); listed as a limitation; a 5.3.x candidate with `expected:null` |
| O53-3 | WCD conventions | exit at 0 psig with the sonic rule; restrictions dropped; skin as entered (zero-skin option, Darcy only); failed samples = 0; weighted on the means; P90 = low (as 35) |
| O53-4 | Reference documents (Q9 pattern): API RP 13D (2010), a surge / swab worked example, a dynamic-kill worked example, a WCD worked example; confirmation of the titles marked "title to confirm" | Ship provisional until provided; a row flips only when the book answer is reproduced in a test; unconfirmed titles stay out of METHODS (author + year only) |
| O53-5 | K_c (clinging constant) and open-end rule | 0.45, inner flow ignored; both ASSUMED and shown |
| O53-6 | Circulation card on the host `bottomsup` page (needs the one-line host patch) | **Yes**; fallback without a host patch: the card mounts on `complfluids` |
| O53-7 | Pump-pressure comparison with MAASP | shown only when a 5.0 `WTS_wp_integrity` result for the same well exists; never a verdict without it |
| O53-8 | Non-Newtonian turbulent annulus rule | Dodge-Metzner as fitted in RP 13D on d2 − d1 (smooth); the Newtonian model keeps the Bourgoyne 0.816 rule; the discontinuity is shown, not hidden. Alternative (one convention for both) needs an owner decision because it would change no shipped number but would make the new Newtonian annulus differ from the textbook rule |

#### 5.3.14 Not in 5.3

- Commingled / transient dynamic kill.
- Relief-well geometry, and a kill through a relief well's own trajectory (the 5.4 planner could add it).
- Temperature- and pressure-dependent rheology and brine density.
- Hole cleaning; nozzle / bit hydraulics; heave surge / swab.
- Eccentric annulus correction; roughness in the non-Newtonian turbulent fit.
- Tool-joint losses (enter them as tool Δp).
- A WCD regulatory report format.

#### 5.3.15 Records

##### Wave 0 (lead, 2026-12-05, branch `v53/w0` from `c77ca82` = 5.2 as merged)

Owner decisions: O53-1 … O53-8 are taken at their defaults (§5.3.13). O53-4: no reference document is in the repo, so no "(title to confirm)" citation
was confirmed; those titles stay author + year in METHODS (the lanes write none from memory). Owner decision on memory (2026-12-05): `help-shots.test.js`
may be run as split runs (its `--check` run alone) when the full run is killed by the container memory limit; the 5.3 gates record which form ran.

Delivered (§5.3.9 items 1–6):
- **Fixture** `_v5x-53-shapes.js` **`v5x-53-1` → `v5x-53-3`** (`v5x-53-2` was an intermediate Wave-0 pin, never branched from), SHA-256 (LF)
  `e31f7e9cfec1d2bfa1dd5187f0ff20ad5e0a2d276ee879aaa751a3e4e62053d4` (was
  `3afe269b2170d0cd4e7b179db8f48217c1efd7048f2a2442799d920a6a72cdda`), pinned in `v53-shapes.test.js` X53-1 and `v5-shapes.test.js` V5S9. Every
  engineering value was recomputed by an independent scratch script (136 checks at half a unit of the printed precision) and again inside the repo by
  X53-2 (no engine): **all hold except EMW at bottom incl. back pressure** (W0-C2). HYD-NEWT-ID is anchored on the shipped code: `WTS_wellkill_compute`
  bullhead friction at 84 and 31.5 gpm equals the hand R-NEWT pipe bit for bit (X53-3); `PRiSM_rng(1)` = standard mulberry32 = `MC.u`.
- **Frozen copies** (5.2 tip `c77ca82`, self-tests kept; never edit): `prism-build/tests/_v53-frozen/48-calc-wellkill.js` SHA-256
  `c1a40bbcedfaec8fbdb67f923b55cbb2778e21c933bb61c579febf725ca1c1ad` and `prism-build/tests/_v53-frozen/49-calc-fluids.js`
  `9d1cd36763fd63c3564e26cb839d9bff90027e845a1e97f048f3ec19ae7e2b6f` (both identical to the shipped files; pinned in X53-1 and V5S9).
- **Stubs** (5.1 pattern, Round 9, helper-module header, nothing queued in the methods register): `49-calc-hydraulics.js` (`WTS_hydraulics`:
  `fitReadings`, `rheo`, `pipe`, `annulus`, `circulate`, `surgeSwab`, `METHODS: []`), `49-calc-circ.js` (`WTS_circUi.mount`, touches nothing; no
  `window.calc*`), `48-calc-wk-dynamic.js` (`WTS_wk_dynamic.compute / fromWcd`), `49-calc-wp-wcd.js` (`WTS_wp_wcd.model / base / job / sample / pct`),
  `49-calc-wp-wcdui.js` (`WTS_wellperf_ext.wcd`, merged into the extension host, **inert**: `stepHtml` / `resHtml` / `studies` null, `csv` / `notes` [],
  `act` / `change` false). Each answers `{ok:false, code:'NOT_BUILT'}` and its name is in `window.__V5_STUBS` (`WTS_hydraulics`, `WTS_circUi`,
  `WTS_wk_dynamic`, `WTS_wp_wcd`, `WTS_wellperf_ext.wcd`). Smoke: three stub-aware 5.3 checks (**357 → 360**).
- **`22-units.js`** (Round 4): `shearStress` lbf/100 ft² ↔ Pa, `consistency` lbf·sⁿ/100 ft² ↔ Pa·sⁿ (factor 4.4482216152605 / 9.290304 =
  0.47880259, the exact definitions; the plan's ×0.4788026 to 8 digits), `tripSpeed` ft/min ↔ m/min (×0.3048), appended at the end of `CATEGORIES`;
  `unitTable()` is first-wins, so no older spelling changes category (`psi`, `kpa` checked) and the new spellings (`pa`, `ft/min`, `m/min`, …) did
  not exist before. The two other readers of `unitTable()` are unchanged: `WTS_import.unit()` maps a 22-units hit only for its pressure / temperature /
  rate / length categories (`unit('Pa')`, `detect()` and `map()` on a table with Pa, ft/min, m/min and lbf/100ft2 headers give identical results with
  `22-units.js` at `c77ca82`), and the Test Data Sheet historian fill converts only a spelling of the target category (a Pa tag stays as recorded,
  as before). import-engine, import-units, v5-w0-units, units-f47, units-sweep green.
- **`29-multiwell.js`** (Round 6): `JOB_KEYS.wts_rheo_fluids = 1` (XR-4). `v53-scope.test.js` VS1–VS3: a new well and a switch keep the list (the 5.2
  file would park it with the first well — the check bites); the project file carries it once at `modules.storage.keys` and restores it; a pre-5.3
  project opens into byte-identical storage against the 5.2 tip.
- **Host patch** `v53-host-patch.js` skeleton (`EDITS` empty, `ANCHOR_B1` exported; the HTML is not patched at Wave 0) + `v53-patch.test.js` V53P1–P3:
  v53 after the five fixed patches and the v51 pair in either order gives the same HTML and is idempotent; the B1 anchor
  `loadInputs('bottomsup',['bu_q','bu_vol']);` occurs once in the fully patched host, inside `renderBottomsUp`, and overlaps no other patch's find /
  replace text; the planned B1 line applied in memory with the stub leaves Bottoms Up unchanged (2,400 BPD / 58 bbl → "34.8 minutes", "0:34:48",
  same report model). Harness: `'v53'` appended to `HOST_PATCH_ORDER` (after the v51 pair); `v5-patches` V5P4 now checks the v51 pair right after
  `v5-calc` instead of the last two entries.
- **Names**: `v53-names.test.js` (the wellperf-names lists read from that file + an instrument-maker list in character codes, word-bounded so the
  friction-factor name stays legal; the 5.3 files incl. the edited ones and the frozen copies; the "rotational viscometer" wording); the new 5.3
  files appended to `v5-names` FILES.
- Rounds 4, 6 and 9 rebuilt, www synced, `rebuild-check.js` ok.

Corrections (each proven on the shipped tree):

| # | Fixture key / rule | Was | Now | Why |
|---|---|---|---|---|
| W0-C1 | `STORAGE.wcdIdsPrefix` (+ new `STORAGE.wcdCardNoPersist`); §5.3.5 Storage, §5.3.7 page part, W53-C10 | ids `wpw_*`; "a copy may also land in `wts_page_wellperf` …, but `M.wcd` wins on render" | ids **`wpv_wcd_*`**; the WCD inputs card carries **`data-no-persist`** (the 5.0 `wpv_int_card` rule) | `49-calc-wellperf.js` hands a control to the extensions' `change()` / `input()` only when its id starts with `wpv_` (root listeners), and 5.3 may not edit that file: a `wpw_` control never reaches `change()` (X53-6, probed). The generic restore runs **after** the render and silently puts an autosaved value back, so without `data-no-persist` the stale page value beats the `M.wcd` re-fill after a revisit or a well switch (X53-6); with it the control is not autosaved and the re-fill wins |
| W0-C2 | `ECD1.back200.emwBottom_ppg` | 10.6868 | **10.6869** | (200 + 5,200 + 157.168) / 520 = 10.68686; 10.6868 was the rounded ECD 10.3022 + 200/520. The only value of the fixture off by more than half a unit of its printed precision |
| W0-C3 | new `EXIT_FLOOR` (R-W1, R-EXIT; budgets §5.3.7) | "exit at 0 psig" with the sonic rule on top | the exit pressure is the first value of the ladder 0, 5, 10, 15, 25, 50, 75, 100, 150, 200, 300, 500 psig whose solve **and** the next value's both have a stable operating point; above 0 the path is flagged `WCD_EXIT_FLOOR`; none in the ladder → the path does not flow (reason listed); R-EXIT may only raise it; ≤ 12 extra solves per path in `base` only. Monte Carlo samples reuse the base exit pressure; a sample with no stable root there climbs the ladder from the next value up (≤ 3 values, `sampleMaxClimb`) and is counted in `floorUp` (`WCD_FLOOR_UP`); only a sample with no stable value within the climb counts as failed (rate 0) | **W53-C1 fails**: on clones of `FIX.oilWell` / `FIX.gasWell` with the choke out (`VARS.thp.apply(M, 0)`), `flowline = []` and node `bottom`, `WTS_wp_system.solve` answers "Only statically unstable intersections" at 0 psig, and between 0 and the floor the answers alternate between that and "The outflow curve jumps across the inflow curve" (oil: 0 U, 5 D, 10 → 1,816 STB/d; gas: 0–15 U, 25 / 50 D, 75 → 15,078 Mscf/d). At the floor the exit Mach (v_sg / c from `WTS_gaspvt_state`) is only 0.10 (oil) / 0.47 (gas) while the acceleration term is 0.64–0.70 of the top gradient: the marcher's own kinetic term, not the sonic rule, sets the floor. The rate moves by ≈ 0.1 % between the floor and the next rung, so the floor costs little. `WTS_wp_check` accepts the clones (one info item). The sample rule: 16 clones per well (`PRiSM_rng(7)`; p̄r ×0.9–1.1, GOR / CGR / WC ×0.8–1.2) held at the base floor — oil 2 of 16 lose their stable root (discontinuity) and both recover at the next value (15 psig, 2,033 / 1,837 STB/d); gas 0 of 16. Counting them as rate 0 would pull P90 / P50 / the mean down (non-conservative for a worst case). X53-5 asserts a floor ≤ 100 psig on both wells and the recovery within the climb (the measured values are information) |
| W0-C4 | R-PCT prose (no fixture change) | "a non-finite neighbour returns the finite one" | the copy follows the shipped `_pct` text: a non-finite neighbour returns the **nearer neighbour by position** (`pos − lo < 0.5` → lower, else upper), which may be the non-finite one; n = 1 → the value; empty → NaN | read from `35-rta-dca.js` l.126–134 and run (X53-3: `[1, ∞]` at 0.9 → ∞). WCD-PCT compares with the extracted source text, so the lane copies it whole |

Re-checks W53-C1 … C10 on the 5.2 tree:

| Re-check | Result | Consequence for the lanes |
|---|---|---|
| W53-C1 | **Fails** (W0-C3) | R-W1 uses the exit floor ladder; `base` budget + ≤ 12 solves per path; job budget + ≤ 3 solves per sample that lost its root at the floor |
| W53-C2 | **Pass.** `WTS_gaspvt_state(sg, p, tF, yco2, yh2s, yn2)` (mole fractions) returns `{p, t, z, rho, M, Tpc, Ppc, k, kReal, cp, cpReal, c, muJT}`; c = 1,344 ft/s at 500 psia / 120 °F, γ 0.65; null below Tpr 1 or without the PVT library | R-EXIT reads `.c`; the fixture fluids carry `yCO2` / `yH2S` / `yN2` |
| W53-C3 | Measured. vm harness (mean of 5): FIX.oilWell 43 ms, FIX.gasWell 48 ms per solve. Chromium (built page, median of 7 after a warm-up): oil 27.5 ms stored model / 24.0 ms WCD clone at the floor; gas 33.9 / 29.1 ms | default n = 200 kept: 600 solves ≈ 15–20 s in Chromium (budget 40 s), one solve per slice |
| W53-C4 | **No change.** 5.2 edited none of `48-calc-wellkill.js`, `49-calc-fluids.js`, `49-calc-wp-model.js`, `29-multiwell.js`, `40-calc-tubulars.js` (`git log 70725a1..c77ca82` empty for each) | frozen copies = the 5.2 tip = the 5.0 / 4.x text |
| W53-C5 | **Route confirmed.** `TABLE_KEYS` ends `…, dyn, integrity`; a write with only `wcd` is refused ("nothing to write (table keys: …)") and `validate()` drops unknown keys, so `wcd` needs `TABLE_KEYS` + `_wcdClean` + the `read()` line exactly as 5.0 did for `integrity` (A52-1). The model key is a well key: it travels in project files and follows a well switch | 5.3/L2 as planned; WCD-ID-1 |
| W53-C6 | **Pass.** With the planned B1 line and a probe card, `mount` runs inside `renderBottomsUp` and the generic restore runs after it: `circ_*` controls are autosaved to `wts_page_bottomsup` (`{f:{circ_q, bu_q, bu_vol, circ_on}}`) and restored on a revisit; a re-render keeps one `#circ_root` when `mount` replaces it in place | restore-before-mount does not occur with B1; keep the card's own restore only as a fallback. The card must **not** carry `data-no-persist` (the generic autosave is its store) |
| W53-C7 | **Pass.** `collectPageReport` models of `wellkill`, `complfluids`, `bottomsup` and `wellperf` are identical with the five stubs and the new units / JOB key against the 5.2 tip (sources build with the stub files absent and 22 / 29 at `c77ca82`) | lanes keep the cards closed / `.rp-skip` and `resHtml` empty until a run |
| W53-C8 | **Pass.** `PRiSM_runAsync` kind `'study'` takes any Job `{step() → {done, progress?}, result(), cancel?()}` on the main thread (the file names 5.3 there). Rule A3: a new job of a kind aborts the running one of the same kind | a WCD run and a Studies-tab job abort each other; the WCD part says so or uses `ui().drive` |
| W53-C9 | **Pass.** `R.traverse.profile[]` rows carry `md, tvd, inc, p (psia), t, hl, pattern, vm, vsl, vsg, rhoS, gradEl, gradF, gradAcc, ero, tHyd, te`; the top row is `md 0` with p = THP + 14.696; `R.surface.thp_psig / tht` | R-EXIT reads the traverse row (`vSrc:'traverse'`); the computed fallback stays for safety |
| W53-C10 | **Different** (W0-C1): the generic autosave stores `wpv_*` ext controls unless the card is `data-no-persist`, and its restore wins over the render | `data-no-persist` on the WCD inputs card |

Help budget (§5.3.11, measured on the 5.2 tip; no cap changed at Wave 0):
- Text: 398,920 B raw of the 398.92 kB `SUM_CAP` (**0 B left**), 138,367 B gzip of 138.45 kB (83 B left). Per file: welltest 41,712 / 41,740 (28 left),
  safety 35,201 / 35,210 (9), production 68,997 / 69,100 (103), start 24,340 / 24,340 (0).
- **Per-guide serialised caps** (not in the §5.3.11 table): `wellkill` 6,144 B of its 6 kB cap (**0 left**), `complfluids` 4,668 of 6 kB, `bottomsup`
  1,737 of 6 kB, `wellperf` 23,991 of `GUIDE_CAP_KB.wellperf` 23.5 kB (73 left). Under O53-1 the integrator raises `SUM_CAP` / `GZIP_CAP`, the four
  per-file caps **and** `GUIDE_CAP_KB.wellkill` / `.wellperf` by exactly the measured need of the written text.
- **reviewedSrc**: the guides are stamped with their page source hash — `wellkill` `c1a40bbc` (= the frozen copy), `complfluids` `9d1cd367` (= the frozen
  copy), `bottomsup` `5beb6488` (host `renderBottomsUp` + `calcBottomsUp`, so B1 changes it), `wellperf` `246f4795` (only `49-calc-wellperf.js`; the
  WCD files register no `key:'wellperf'`). The lanes' edits make the first three stale: the integrator re-stamps them with the help text.
- Images: 8,180,962 B of 8,270,000 (no new shot, O53-1). Shots that may show a closed 5.3 card: `bottomsup` / `wellkill` / `complfluids` `view-p`
  (accepted stale by default) and `wellperf` `sys-d` (step ⑤ System, gains the closed WCD inputs card).

Gates at Wave 0:
- `node --check` of the extracted main script; smoke **360 / 360** (the 5.0 stub warning lists the five 5.3 stubs); `rebuild-check.js` ok.
- `accept-test --sources` (one process at a time, 4096 MB; help-content 6144 MB): v53-shapes 6 / 6, v53-scope 3 / 3, v53-patch 3 / 3, v53-names 1 / 1,
  v5-shapes 9 / 9, v5-names 1 / 1, v5-patches 5 / 5; regressions v5-w0-units 6, import-engine 9, import-units 6, units-f47 12, units-sweep 8,
  calc-registry 6, calc-wellkill 8, calc-review-pvt-wellkill 4, calc-g2 25, calc-disp-scale 9, calc-v31-sweep 6, calc-v5-minors 23, cheminj-page 9,
  review-units-reports 5, report-snapshots 2, wp-integrity 7, wellperf-identity 10, wellperf-page 14, wellperf-v5 7, wellperf-shapes 4, v3-ux 16,
  store-project 5, store-migrate 6, audit 6, sidebar-nav 9, int-v51 7, int-v52 5, v5x-52-shapes 6, help-content 8 — all green; v53-shapes also
  6 / 6 with `--html`. `int-v5` 4 / 5: IV1 ("no Wave-0 stub left") is
  **red by design** until both 5.3 lanes merge (release gate).
- Hash pins: V5S1 (5.0), V5S6 (5.1), V5S8 (5.2) unchanged; V5S9 (5.3) new; `_wellperf-shapes.js`, `tests/_wp-v42/` and every other frozen fixture untouched.
- Not run at Wave 0 (integrator gates): the full `accept-test --html --integration`, `wellperf-validate`, `welldyn-validate`, `help-shots --check`,
  `gui-sweep`, `ux-layout-check`, `wts3d-test`, server tests (no server change).

##### 5.3/L1 — Hydraulics (lane, 2026-12-05, branch `v53/L1` from `v53/w0`)

Built as planned (§5.3.6, K3a / K3b / K3c); owner decisions O53-1 … O53-8 at their defaults; fixture `v5x-53-3` untouched.
- **`49-calc-hydraulics.js`** (`WTS_hydraulics` 1.0.0, data module, replaces the Wave-0 stub and leaves `__V5_STUBS`): `fitReadings`, `rheo`,
  `pipe`, `annulus`, `circulate`, `surgeSwab` with the §5.3.5 shapes; R-DIAL, R-VEL, R-LAM (closed forms + Simpson-128 / bisection), R-NEWT (the
  Newtonian pipe is the wellkill `_pipe` / `_fanning` copy, bit for bit — HYD-NEWT-ID), R-TURB, R-ECD, R-SURGE. `METHODS` (10 rows) also queued in
  the 5.0 register (keys lower-cased there: `hydr.fit.powerlaw`, `hydr.bottomsup`, `hydr.surgeswab`); every row provisional or an assumption,
  author + year only for the "(title to confirm)" works (O53-4). Test hook `_lam(geom, γN, τy, K, n, {simpson})`.
- **`49-calc-circ.js`** (`WTS_circUi` 1.0.0 `mount` / `calc` / `surge` / `take` / `useVolume`, `window.calcCirc`, `window.calcCircSurge`): the
  "Circulation hydraulics" card, tabs ① Circulate / ② Trip, three string rows + three hole / casing rows (bottom MD each; `WTS_tubulars`
  selects), fluid Newtonian μ (default) / inline PV-YP (Bingham) / a saved fluid, MD → TVD linear or "Survey of the Well Performance well model",
  "Take the strings and survey from the Well Performance well model", "Use the string volume above" (`applyCanonical` on `bu_vol`, then
  `calcBottomsUp`), ECD profile chart, `WTS_state.hydraulics.{circulate, surge}`. Closed + `.rp-skip` until `circ_on`; ids `circ_*` only.
- **`v53-host-patch.js`** `EDITS` = B1 (one step, `find` = `ANCHOR_B1`, appended marker + the planned mount line). Not applied to the committed
  HTML (integrator); the page tests apply it in memory (`hostPatches:['v53']`).
- **`49-calc-fluids.js`**: "Fluid Rheology" card after the brine card (ids `cmf_rh_*`, closed + `.rp-skip` until `cmf_rh_on`), fit rows, RSS table
  with the best fit (information only), rheogram, the project list `wts_rheo_fluids` (Save as fluid / Load readings / Delete, ≤ 8, name ≤ 24,
  escaped with a new local `_esc`, written with the `_lsSet` pattern of `49-calc-reptpl.js`), `window.calcRheology`, `WTS_complfluidsRheo`,
  `WTS_state.hydraulics.fit`. The page's change listener sends `cmf_rh_*` to the card only, so a rheology edit never re-runs the cement / brine
  calculation (FR3). Cement / brine engines, result boxes and `WTS_state.complfluids` deep-equal the frozen copy.

Numbers (engine vs fixture, all within half a unit of the printed precision): HYD-FIT-1 PV 22, YP 12, τy 12.8136, n_p **0.719474**, K_p 0.408748,
n_a 0.494936, K_a 1.428091, HB 2.1356 / 0.754449 / 0.309224; LAM-1 τw 21.87745 → 243.73 psi (Re_g 1,249.5); LAM-2 13.93526 → 155.250 psi; LAM-3
15.14267 → 168.70 psi (Re_g 1,805.3); LAM-5 13.08895 → 157.168 psi, slot Bingham 19.45473 → 233.61, slot HB 10.84429 → 130.21; NA-1 NRe 1,207.76,
0.00360970 psi/ft; NEWT-ID 84 gpm NRe 4,837.62 / f 0.0096020 / 182.76 psi (bit for bit with `WTS_wellkill_compute`, also at 31.5 gpm and on the
casing below the packer); TURB-2 R-NEWT 0.0520000, R-TURB 0.0332925 (Re_g 122,777), ratio **0.64024**; ECD forward **10.302246**, reverse 10.298558,
pump 312.418 psi; back pressure 200 → ECD 10.302246, EMW at bottom **10.686861** (W0-C2 10.6869), pump 512.418; bottoms-up 86.964 / 263.631 bbl,
131.82 / 43.48 min; SURGE-1 v_ae 1.352090, τw 13.53058, Δp 162.471 psi, surge 10.312444 / swab 9.687556, v_max swab 36.5421 ft/min; HB Δp 135.140,
surge EMW 10.259884.

Deviations from the plan text (shipped code / honest closest):
- n′ (R-TURB) is the ±1 % central difference taken on τw through the inverse map γN(τw) (two Simpson integrals, no re-solve) instead of on γN with
  two more solves: the same derivative to O(δ²), and it keeps the HB laminar call at ≈ 0.24 ms (the γN form took ≈ 1.8 ms against the 1 ms budget).
  A power law (τy = 0) takes n′ = n exactly.
- The laminar end of the R-TURB blend is the friction factor of the exact laminar τw (pipe and annulus), not 16/Re_g / 24/Re_g; they agree within
  1e-4 and the exact one keeps the laminar fixtures and a continuous blend (HF8).
- Simpson bisection stops at |Δτw| < 1e-9·τw (plan), the closed-form Buckingham-Reiner bisection at 1e-12·τw (both ≤ 60 halvings).
- `surgeSwab` takes an optional additive `sections:[{d2_in, d1_in, di_in?, L_ft}]` (Δp summed, each with its own v_ae; `vae` reported for the bottom
  section) so the card can use its multi-section geometry; without it the frozen single-section form is unchanged (HS5 pins one section = single form).
- `circulate` accepts a hole section deeper than the string (only the part above the string bottom is annulus); the trip tab reuses the circulate
  geometry. `pipe` / `annulus` default roughness 0.0018 in when none is given (Newtonian only; the rheology models ignore it).
- Restore-before-mount: W53-C6 holds (B1 mounts before the generic restore), so the fallback is only used on a second mount (values carried from the
  old card, canonical) or a mount with no card on the page (the `wts_page_bottomsup` record read before tagging) — HC5.
- Every `hydr.*` method row is registered `provisional` with `isDefault: false` (D17; the 5.2 precedent), including the Newtonian pipe / annulus
  rows although Newtonian is the card's default fluid (no verified alternative exists); `hydr.ecd` / `hydr.bottomsUp` are `assumption` rows
  (`isDefault: true`, definitions). HR6 asserts no provisional default. The Newtonian pipe result keeps `verified: null` (the shipped method).
- The circulate `profile` is the annulus (formation-facing) side in both directions — reverse: ρ + (Δp_string + annulus friction below z)/(0.052·TVD(z));
  both end at the bottom ECD (HC1). The chart is labelled "Annulus ECD (without back pressure)".
- Shear stress and K are shown through the `shearStress` / `consistency` categories of 22-units; the dial-unit YP is ×1.0678 first, then
  `shearStress` (12 → 6.135 Pa, FR4).

Tests (34, each fails on `v53/w0` — checked by putting the four owned files back to the base and running the five files: 34 / 34 red):
hydr-rheology 6 (HR1–HR6), hydr-flow 10 (HF1–HF10), hydr-surge 5 (HS1–HS5), hydr-circ 8 (HC1–HC8), fluids-rheo 5 (FR1–FR5).

Gates (this branch; one process at a time, 4096 MB, help 6144 MB):
- Round 9 rebuilt (LF), www synced; `node --check` of the extracted main script ok; smoke **360 / 360**; `rebuild-check.js` ok.
- `--html`: the five lane files 34 / 34; v53-patch 3 / 3 (B1 is the planned edit), v53-names 1 / 1, v53-scope 3 / 3, methods-register 6 / 6,
  d17-sprint 4 / 4, v5-shapes 9 / 9, v5-names 1 / 1, v5-patches 5 / 5, calc-wellkill 8, calc-review-pvt-wellkill 4, calc-g1 … g5 22 / 25 / 24 / 17 / 19,
  calc-disp-scale 9, calc-v31-sweep 6, cheminj-page 9, units-f47 12, units-sweep 8, report-snapshots 2, review-units-reports 5, sidebar-nav 9,
  calc-registry 6, v3-ux 16, help-page 11, help-guide-sync 6, help-course 6 — all green.
- Expected reds (not this lane's files): **v53-shapes X53-4** "stubs queue no methods" — the assertion runs while the L2 page part is still a
  stub and now sees the `hydr.*` rows this lane must register; it clears when 5.3/L2 merges (5 / 6 otherwise green). **int-v5 IV1** (stubs
  `WTS_wk_dynamic`, `WTS_wp_wcd`, `WTS_wellperf_ext.wcd` left: L2). **help-content** 7 / 8: the `complfluids` guide is stale (reviewedSrc
  `9d1cd367` → page source now `0499b60e`) and the `cmf_rh_*` controls are undocumented — the integrator documents them (or lists them in
  `notDocumented`) and re-stamps; once B1 is applied the `bottomsup` guide goes stale the same way (`circ_*`).
- `help-shots.js --check` run alone (owner memory decision, split form): 227 / 227 files, 8,180,962 B; 2 problems — `complfluids/view` d and p are
  stale on the structural fingerprint (the closed card header); the integrator re-takes them with `--changed` or accepts them (O53-1 / §5.3.11; the
  plan expected only `view-p`). `bottomsup` view shots will be stale the same way once B1 is applied.
- `gui-sweep.js --route bottomsup,complfluids --workers 1` desktop and `--mobile` with B1 applied to the working copy (restored afterwards with
  `git checkout`): 0 errors, 0 warnings, 1 cosmetic finding (complfluids Metric dual-unit cement / brine text, pre-existing). With the cards closed the
  sweep reaches only their headers, so a Chromium script opened both cards at 1280 × 800 and 390 × 844: no page / console error, no horizontal page
  scroll at 390 px, mount 4 ms, open + first calculation 16–20 ms (budget 100 ms, Chromium; not asserted in the vm), rheology fit 3 ms.
- Budgets (container Node): HB laminar pipe / annulus ≈ 0.24 ms (≤ 1), turbulent ≤ 2 ms (HF10), circulate with 20 HB sections ≤ 40 ms (HC1), surge
  table 12 speeds + 2 limits ≤ 60 ms (HS2).

Checked against the post-integration tree (B1 applied to the working copy, then `git checkout`): hydr-circ, fluids-rheo, hydr-rheology green with
`--html` and `--sources` (HC3 builds its "without the card" baseline with the harness `unpatchedHtml(['v53'])`). **v53-patch V53P3 goes red once
B1 is on disk** ("planned line applied once in memory": it adds the planned line to `buildFromSources().html`, which then already carries it) — the
lead's file, not edited here; suggested fix: start from `H.unpatchedHtml(['v53'])` instead of `buildFromSources().html`.

For the integrator: apply `v53-host-patch.js --apply`; fix V53P3 as above; help text for the two cards (bottomsup, complfluids guides; the `cmf_rh_*` / `circ_*` ids);
the shared-engine line in CLAUDE.md (`WTS_hydraulics`, the accepted Newtonian copy) and the R-TURB discontinuity in the known limitations.


##### Lane 5.3/L2 — Blowout & kill (2026-12-05, branch `v53/L2` from `v53/w0`)

Delivered (K1, K2, K3d; every method provisional, D17 — no default changed):
- `49-calc-wp-wcd.js` **WTS_wp_wcd** `model / base / job / sample / pct` + `weighted`, `spec`, `LADDER`, `METHODS`: R-W1…W6 on a deep clone (the stored
  model is never written; a frozen `WTS_wp_model.read()` model is accepted), the W0-C3 exit floor ladder (first rung whose solve and the next one's are
  stable; `WCD_EXIT_FLOOR`; ≤ 12 solves per path), R-EXIT (traverse top row `vm`, `vSrc 'traverse'`, else q_g·B_g/A_top `'computed'`; Mach > 1 on a gas
  path → THP bisection ≤ 30 solves, |Δ| < 0.5 psi, `sonic`; oil: `WCD_SONIC_OIL` warning only), R-MC (common random numbers, fixed key order, `none`
  draws nothing, Box-Muller two uniforms), the sample rule (base exit pressure, climb ≤ 3 rungs → `floorUp`, else failed = 0), R-PCT copied whole from
  35 `_pct`, R-WT, the sandface AOF (`R.I.aof`, else `WTS_wp_ipr.curve`), 20-bin histogram, rows ≤ 1000. Four register entries (`wcd.paths`, `wcd.sonicexit`,
  `wcd.mc`, `wcd.weighted`; author / source text only, no title from memory).
- `49-calc-wp-wcdui.js` **WTS_wellperf_ext.wcd** (W0-C1): step ⑤ card `wpv_wcd_card` (`.rp-skip` + `data-no-persist`, built by hand), paths / weights /
  open-hole size, shoe, roughness, six uncertain-input rows (kmult / skin / gor / cgr / wc rows disabled with the `WTS_wp_sens.vars` reason where they do
  not apply), n, seed, options, Run (`data-act="wcdrun"`) through `WTS_wellperf_page.ui().drive` (box `wpv_wcd_job`, kind `'wcd'`); `change()` writes one
  field of `M.wcd`; `render()` re-fills from `M.wcd`; `resHtml()` = `''` until a result exists; after a run the box `#wpv_wcd_wrap` is inserted in `#wp_res`
  before `#wp_valid` (the element after the extension blocks) — run spec, per-path table, weighted rate, highest P10, AOF bound, histogram `wp_cv_wcd`,
  label lines, stale chip `wpv_wcd_stale` on `wts:wellperf-model-changed`; `studies()` two rows, `csv()` one block, `notes()` one text; `reset()` clears
  `WTS_state.wcd` (well switch / project open).
- `48-calc-wk-dynamic.js` **WTS_wk_dynamic** `compute / fromWcd` (R-DK1…R-DK3), register entry `wk.dynamic.killfluidonly`.
- `48-calc-wellkill.js`: (a) `wk_rheo` (`newtonian` | `fluid`) + `wk_rh_fluid` in Completion & Pumping — both `.fg-item.rp-skip` while Newtonian;
  `WTS_wellkill_compute` takes an optional `rheo` spec: absent / `newtonian` = the old code (no call to WTS_hydraulics), else the friction rows from
  `WTS_hydraulics.pipe` with `friction.rheo` (provisional); engine missing / bad fluid → Newtonian + `friction.rheoFallback`; a missing fluid id → ⚠ on
  the page. (b) card `wk_dkcard` "Dynamic Kill" after the gradient card, `.rp-skip` and its body hidden until `wk_dk_on`; inputs `wk_dk_*`; buttons
  "Take the Well Performance worst case" / "Use the manual conduit" / Calculate; results `#wk_dkres` (static kill density + rounded, minimum rate gpm and
  bbl/min with regime / NRe, BHP / pump pressure / HHP, pump-curve verdict, largest pump rate, fracture at the perforations (`wk_fg`) and the shoe
  (`wk_stvd`, `wk_sfg`), MAASP rows when the stored model has an integrity record with a MAASP, grid table + margin canvas `wk_dk_cv`, R-TURB note with a
  rheology model); `WTS_state.wkdyn`.
- `49-calc-wp-model.js`: `'wcd'` appended after `'integrity'`, `_wcdClean` (≤ 4 kB, ≤ 6 rows one per key, n 20–1000, seed |round|, unknown keys dropped,
  `WCD_TOO_BIG`), `read()` line.

Deviations from the plan text (the shipped code wins; each proven in a test):
1. **Open-hole pseudo-string od = hole size + 0.01 in** (wall 0.005 in, ASSUMED), not od = hole size: `WTS_wp_well` drops a string with od ≤ id
   (`STRING_DROPPED`). The od sets only the heat-transfer outside radius (WCD2 runs relax and enthalpy on it).
2. **`wp-integrity.test.js` WI5 pinned `integrity` as the LAST table key** (`i === TK.length − 1`); the plan said the TABLE_KEYS tests check `indexOf`
   only. WI5 now allows exactly the later keys in order (`wcd`, then `plan`) after `integrity` — the one edit outside the lane's files (a test, not a fixture).
3. `WTS_wp_wcd.spec` (engine) takes n ≥ 1 for a direct call (tests run n = 8, MC-2 n = 5); the stored record keeps 20–1000.
4. The run uses the page Job driver, not `PRiSM_runAsync('study')` (W53-C8: a WCD run and a Studies-tab job would abort each other).
5. The WCD card converts its inputs itself (the 5.0 integrity-card pattern: display ↔ canonical through `ui().dv / fromDisp`) instead of `tagInput`
   (the ext `change()` does not run in the canonical context). The wellkill pump curve and the two grid lists are typed in the display units; a hidden
   `wk_dk_lsys` (autosaved with them, the wellperf `wpls_sys` rule) records the system they were written in and a list in the other system is rewritten
   once (unit switch or restore), so typed text is never read in the wrong units (units-f47 UA10 sweep gate green).
6. Every uncertain key that does not apply to the model (VARS types or inflow model: `gor` on a gas well, `cgr` / `wc` per fluid type, `kmult` / `skin`
   on a non-Darcy IPR) is off and draws nothing (`WCD_VAR_UNSUPPORTED`), not only kmult / skin; a row with a bad distribution is off (`WCD_DIST_BAD`);
   sampled values outside a VARS range are clamped (`WCD_CLAMPED`). The applicability probe calls the VARS setter once on a clone.
7. `fromWcd` injection path: annulus blowout → down the tubing (its segments); tubing / open-hole blowout → `none` (a separate line, no pump pressure).
   The speed of sound uses the separator gas gravity `fluid.sgg` (ASSUMED; not the well-stream gravity) and mole fractions = model mol % / 100.
8. R-DK1 bisection stops at |Δq| < 1e-6 gpm (inside the plan's 0.01 gpm) so q_min reproduces 527.71 to half a unit of the fixture.
9. `WTS_hydraulics` is the Wave-0 stub on this branch (5.3/L1 builds it in parallel): the engines treat the stub / a `NOT_BUILT` answer as
   `MISSING_ENGINE`; the 5.3/L2 tests load the contract double `tests/_v53-hyd-double.js` (R-NEWT pipe / annulus exactly, laminar R-LAM for the others)
   **only while** `49-calc-hydraulics.js` is the stub, and assert only frozen FLOW fields and R-NEWT fixture values, so they run unchanged on the real
   engine after the merge (integrator: re-run wk-dynamic / wk-v53 after merging 5.3/L1; WK-RH-1 checks HYD-LAM-2 within 0.3 %).

Numbers (fixture §5.3.8; tolerance half a unit of the printed precision): DK-1 10.0 / ppgUp 10.0 / dead0; DK-1b 10.15228 / 10.2 / dead0 at exactly ρ_s
(1e-6 lighter → not dead, q_min < 5 gpm); DK-2 q_min 527.71 gpm, 12.564 bbl/min, V 7.9433, NRe 100,154, f 0.0053637, BHP = 5,200; DK-3 p_pump 3,639.1 psi,
HHP 1,120, p_max 3,861.5, largest pump rate 539.71 gpm at 3,801.5; DK-4 all six margins; shoe hand check 3,120 psi (TVD 6,000 ft). MC-1 five draws,
MC-2 P90 6,964.412 / P50 7,509.098 / P10 8,026.081 / mean 7,526.723 (stub solver), MC-3 x1 1.68617, WT-1 25,640 (0.9 → ✗), PCT = the 35 text (n = 1, ∞
neighbour). Nodal (expected:null, regression pins in WCD6): FIX.oilWell tubing 1,816.06 STB/d at the 10 psig floor, FIX.gasWell tubing 15,077.6 Mscf/d at the
75 psig floor (= the Wave-0 measurement), subsonic (Mach 0.11 / 0.47). Probe (information): oil with a 7" casing over the tubing — tubing 1,816 (10 psig),
annulus 2,938 (0), open hole 6.125" from 7,700 ft 370 (0); gas — 15,078 (75), 17,672 (25), 17,839 (10); AOF 6,000 STB/d / 17,913 Mscf/d.
Timing (vm harness, ≈ 40–50 ms per solve): base 3 paths oil 8 solves 0.4 s, gas 18 solves 0.9 s; job n = 20 × 3 paths 3.4 / 4.3 s. Dynamic kill
compute with a 10 × 12 grid 1.5–3 ms single conduit, ≈ 20 ms with 40 segments (budgets 30 / 150 ms; with the double). Chromium WCD timing not measured.

Tests (all fail on `v53/w0`, pass here; run per file, `--sources`, 4096 MB): wk-dynamic 8, wcd-engine 8, wcd-page 5, wk-v53 4 (25).
Gates: smoke 360 / 360; `node --check` of the extracted script; `rebuild-check` ok (Round 9 rebuilt, www synced, HTML LF); `wellperf-validate.js --html
--gate --check --time` D17 PASS, 62 / 62 cross-checks, budgets "E ok" (one row "ms over cap", the known relative-cap note); regressions green: v53-shapes 6,
v53-names 1, wp-integrity 7, methods-register 6, v5-shapes 9, v5-names 1, v5x-52-shapes 6, wellperf-identity 10, wellperf-page 14, wellperf-shapes 4,
wellperf-v5 7, report-snapshots 2, d17-sprint 4, calc-wellkill 8, calc-review-pvt-wellkill 4; `int-v5` IV1 red only for `WTS_circUi`, `WTS_hydraulics`
(5.3/L1 stubs, by design until the merge). `gui-sweep.js --route wellkill,wellperf` desktop and `--mobile`: 0 errors / 0 warnings, one cosmetic
finding that predates 5.3 (the ppg triple and the tubular labels on wellkill in Metric). Also green (one process each, 4096 MB): every other
`wellperf-*` file, `welldyn-*` (9; f48 / safety have no unit tests in sources mode), `integ-*` (10), units-f47, units-sweep, fmt-f47, calc-v31-sweep, calc-v3-followups, calc-disp-scale,
calc-registry, review-units-reports, v3-ux, sidebar-nav, a11y-focus48, phone-polish48, async-identity, autoreport, reptpl, xlsx-page / -writer,
int-v51 / -v52 / -f481, platform-multiwell, v53-scope, testlog-handoff, cheminj-page, prism-matbal, safety-f481, livedata-f481.
**Red for the integrator:** `help-content.test.js` (run alone, `--integration`, 6144 MB) "every shipped guide …": the wellkill guide's `reviewedSrc`
`c1a40bbc` ≠ the page source now `6778cc64`, and the new wellkill controls (`wk_rheo`, `wk_rh_fluid`, `wk_dk_*`) are not in the guide's inputs /
notDocumented — the help text and the restamp are the integrator's (§5.3.11, O53-1); the lane wrote no help. Not run: the full `accept-test --integration`.

Review fixes on the lane (advisor pass, same day): a pulled kill path is cleared on every wellkill render (a revisit, well switch or project open
never keeps another well's segments; WKV4); the WCD result is also marked stale when the page's model key (`ui().mkey`, the Studies rule) changes
without a table write — a p̄r / GOR / WC / inflow edit (WCP2) — and "Take the Well Performance worst case" ignores a stale run (stored model, with a
note); `wk.bullhead.rheology` is queued in the methods register (provisional, WK-RH-1; no register warning); the open card's labels end with the unit
(metric relabel), the rounded static kill density follows Metric; `render(live)` of the WCD part returns at once on a drag solve.

##### Integration and release record (2026-12-05, branch `v53/int` from `c77ca82`)

Merged `v53/w0`, then `v53/L1`, then `v53/L2` (`--no-ff`; the plan's branch names `v53/lh-hyd` / `v53/lk-kill` were not used). Conflict only in
PROJECT-NOTES (union, then folded into one 5.3 entry); every lane source / test file equals its lane copy (diff per lane against `v53/w0`).
Round 9 rebuilt (Rounds 4 / 6 as built by the Wave 0, rebuild-check ok); host patches applied in the XR-5 order, only v53 B1 new; www synced; LF.
Owner decisions O53-1 … O53-8 at their defaults; the release title follows the integration brief ("Blowout, kill and hydraulics"), not §5.3.10.
- **I-1** `v53-patch` V53P3 builds its baseline with `H.unpatchedHtml(['v53'])` (B1 is on disk; the lane's suggested fix).
- **I-2** `acct-lswrite-scan` LS1: the reviewed WTS_lsSet fallback of `49-calc-fluids.js` (wts_rheo_fluids, smoke stub only) added to MARKED (1).
- **I-3** `units-f47` UA10: the circulation card on bottomsup carries the tubular designations (lb/ft ×411) in its string / casing selects —
  allowed with that reason; the circ YP label "(dial units, lbf/100 ft²)" → "(dial units)" (no imperial gloss in Metric; the value is a dial reading).
- **Help** (O53-1): text as in PROJECT-NOTES 5.3, measured +2,607 B raw / +1,032 B gzip (plan estimate 3.7 / 1.45 kB); per-file caps, SUM / GZIP and
  two serialised guide caps (wellperf 23.9, wellkill 6.54 kB — not named in O53-1, owner sign-off asked); task limit 10–20 → 10–21. **Deviation from
  O53-1 "no screenshots":** help-shots --check flags the structural fingerprint, so the view shots of bottomsup, complfluids, wellkill, help and the
  release notes (d + p) were re-taken; images 8,180,962 → 8,208,656 of 8,270,000 B (cap unchanged).
- **Gates**: smoke 360/360 (`__V5_STUBS` empty); accept-test 3,093 unique / 309 files, all pass after I-1 … I-3 except `help-shots.test.js`, run
  split per the owner's memory decision (8 of its 9 tests by name at 6144 MB pass; help-shots.js --check alone at 8192 MB ok in place of the ninth, the in-test spawn — the full in-test spawn is
  killed by the container memory cgroup, ≈ 7 GB); wellperf-validate D17 PASS 62/62; welldyn-validate D17 PASS 24/24; dfit-validate --quick ok;
  wts-calc-golden ok; wts-sim-perf pooled median 1.064 / 1.051 (minima 1.031 / 1.033) vs the unchanged 5.2 tree 1.058 in the same minutes — noise,
  no simulator file changed; wts3d 147/149; ux-layout-check --web ok (137); perf-budget ok; frozen fixtures untouched; publish-site / build-user-guide --check ok; gui-sweep on wellkill,
  complfluids, bottomsup, wellperf, integrity, home (desktop + phone layout + Metric + decimal comma) 0 errors, 0 warnings, 2 cosmetic (the existing
  ppg / gal / ft³ companions on complfluids and wellkill), `--mobile` bottomsup 0 findings; a cross-card Chromium pass (Metric, decimal comma, 1280 and
  390 px: save a fluid, WCD n 20 on the oil example → 1,816 STB/d weighted, wellkill rheology fluid + "Take the Well Performance worst case", bottomsup
  Take the strings / Use the string volume / Trip) — no page error, NaN or horizontal scroll. Server tests not run (no server / 66-69 change; ACCT
  blocks byte-identical); build-live --out / --check ok (306 files); no new DB migration.
- Kept: `tests/_v53-hyd-double.js` (used only while WTS_hydraulics is a stub). The three merge commits carry no trailer lines.

##### Review fixes (integrator, 2026-12-10, branch `v53/int`)

- **R5-1** `48-calc-wk-dynamic.js` R-DK2: the pump pressure is a balance at the injection depth, p_pump = BHP − 0.052·ρ_k·TVD + Δp_inj −
  Δp_path(below TVD_inj) (`_dpOf(…, injTvd)`), also in the grid. With TVD_inj = TVD it is the old value (DK-3 3,639.1 psi unchanged); on the
  hand-off geometry (tail at 9,500 ft above a 10,000 ft path, 6.276 in casing bore below, 9.0 ppg, 1.5 cp) q_min 540.07 gpm → 3,616.1 psi (was
  3,853.9, 6.6 % high). wk-dynamic WKD8.
- **R5-2** `48-calc-wellkill.js`: the Metric "Sensitivity densities" label is kg/L (= the densityLiquid conversion of the list; it said kg/m³);
  the engine reports dropped grid entries (`GRID_RANGE`, count in `n`) and the page shows them in display units, so a list typed in the wrong
  unit no longer empties the grid silently. wk-v53 WKV5.
- **R5-3** `48-calc-wellkill.js` Metric results: path diameters in mm, the bbl/min companion as m³/min, the 20,000 gpm cap through the rate
  unit, "rounded up" in kg/m³ like the row above, the margin chart drawn in kPa / L/min. WKV5.
- **R5-4** `49-calc-circ.js`: the shared geometry (MD → TVD, TVD, back pressure, string / hole rows, Take …) sits above the tabs, the tabs switch
  only their own inputs, and `#circ_res` / `#circ_sres` sit in one results area after both panes (the 5.2 integrity rule), so the report /
  snapshot carries both results with either tab showing; the circulation result box has a "Circulation rate" row. hydr-circ HC9 (HC8 selector
  → `#circ_geom`).
- **R5-5** `49-calc-fluids.js`: Imperial YP "12.00 dial units" and RSS "… lbf²/10⁴ ft⁴", so the CSV / workbook Number | Unit split keeps the unit.
  fluids-rheo FR6.
- **R5-6** `49-calc-wp-wcdui.js`: open-hole roughness default in the display unit (1.524 mm), no empty "()" after Skin S, the open-hole inputs on
  their own full-width row (phone). wcd-page WCP3.
- **R5-7** bridge `BRIDGE_VERSION` 1.2.2 → **1.2.3** (no code change: 1.2.2 builds from `fe73272` refuse the hosted app origin (welltest.h2oil.co.uk); the only
  release tag on the remote is `modbus-bridge-v1.2.0`, so installers from releases/latest refuse the hosted page). Round 10 rebuilt (pack
  regenerated); Check bridge: a refusal of a built-in origin says the bridge is older and must be updated (modbus-bridge-install 4b). The tag
  `modbus-bridge-v1.2.3` is **not pushed** — owner action (release workflow). Until then: add the origin to bridge-config.json or re-run the
  installer with --origin / -Origin.
- Help: reviewedSrc restamped (wellkill, casing `83712897`; complfluids `00a0555f`; text unchanged, re-read against the pages); modbus view /
  sum / devs shots re-taken (structural fingerprint: the bundled bridge version), images 8,208,656 → 8,208,714 B (cap unchanged).
- Limitation (R5-1): the cut below TVD_inj is by TVD, so a tail inside a horizontal section drops the friction beyond it (conservative). Release
  notes: the 5.3 entry is unchanged (the fixes refine 5.3 items before release; a release-notes edit would also re-take the release-notes shots).
- **Gates** (built HTML, LF): smoke 360/360; rebuild-check ok; perf-budget ok; accept-test --html --integration --workers 1 at 8192 MB: 3,097 unique
  (+4: WKD8, WKV5, HC9, FR6), all pass except help-shots.test.js (its worker SIGKILLed by the container memory limit, as at the integration — its
  8 other tests pass by name at 6144 MB and help-shots.js --check alone at 8192 MB is ok) and V5N1 (an address followed by a comma in this record;
  reworded, passes); wellperf-validate D17 PASS 62/62; welldyn-validate D17 PASS 24/24 (1 skipped); dfit-validate --quick exit 0; wts-calc-golden
  --check --time ok; wts-sim-perf medianRatio 1.064 / 1.065 > 1.05 (no simulator file changed since the integration tip, which measured 1.064 vs
  the 5.2 tree 1.058: machine noise); help-shots / build-user-guide / publish-site --check ok; build-live --out / --check ok (306 files). A Chromium
  pass on the built page (wellkill Metric list / rewrite / ⚠ / rows, complfluids Number|Unit, bottomsup report + snapshot on tab ②, wellperf ⑤ at
  390 px Metric: Path label on one line, no horizontal scroll) found no page error.

---

### 5.4 — "Well path planning view" — implementation plan (revised)

> **Assembler note (cross-release consistency, §3.0):** XR-2: 5.4 makes no edit to a 5.2 file; dogleg bending reaches the 5.2 check through the adopted survey, and `bendingAt` delegates to `WTS_wp_integrity.bendingStress`. P-O7 is merged into O52-7. XR-11: adopt / undo use the 5.5 audit kind `well`. XR-7: `plan` is appended after `wcd`. XR-9: fixture `_v5x-54-shapes.js`, VERSION `v5x-54-1`.

> Status: revised draft for owner review, 2026-12-04, branch `v5/plan`. It builds on 5.0 and takes the docs/V5-PLAN.md §3 contracts as given.
> In the default order of docs/WELL-DESIGN-PLAN.md §5 (5.1 → 5.2 → 5.3 → 5.5 → 5.4) it ships **last** of the 5.x releases. It may therefore read
> what 5.1–5.5 published and may edit their files; each such edit is named below.
>
> Every code anchor here was read on the 4.7 tree (the `v5/plan` checkout). Anchors in files that 5.0–5.5 edit before 5.4 are named by
> function, never by line number.
>
> House rules: no company, product or domain name; methods by author, title and year; no new runtime dependency; field units inside the engines.
>
> **Revision note.** This revision applies the critic's five majors and eight minors:
> - a 2-D chart handle `pointXY`;
> - a survey tie-in that keeps the survey's position;
> - card markup that leaves the report and the autosave unchanged without a plan;
> - one vertical reference derived from the existing depth datum;
> - vertical offsets and offsets without uncertainty inputs;
> - a Round-8 rebuild with the DFIT gates;
> - the DFIT datum and row cap;
> - schematic marks on the existing `tick` kind;
> - `spec.equalScale`;
> - one frozen D17 status set;
> - the full citation;
> - the two corrected intermediate sums;
> - dogleg bending in the 5.2 integrity check (resolved by the assembler, XR-2: no 5.2 edit; the adopted survey carries the doglegs).
>
> It also folds in two missed overlaps:
> - Adopting a plan, and undoing it, is now logged in the audit journal (`WTS_audit`).
> - Plan alternatives are noted as a 5.4.x item on the existing `cases` key.

#### 0. Goal and owner rule

5.4 adds a planner for the well path of the **one well model** (`wts_wellperf_model`, `WTS_wp_model`). It covers:
- targets;
- vertical-to-KOP, build, hold and drop legs;
- build-to-target in 2D and 3D on minimum curvature;
- plan, vertical-section and ladder views;
- a 3D view on the simulator's three.js loader, with a 2D fallback;
- dogleg-severity checks;
- "Use the plan as the survey", which feeds Well Performance, Well Dynamics, DFIT and the 5.2 integrity page;
- optional position-uncertainty ellipses and a separation factor to the other wells of the project.

Owner rule (2026-12-04, "merge into other modules we already have where the overlaps are"): **no new sidebar row, no new route, no new
hub member.**
- The planner is a card on Well Performance **step ③ Well**, where the survey, strings and the schematic (with its vertical section and plan
  view) already live.
- It is mounted through the existing page-extension registry `WTS_wellperf_ext`.
- The trajectory maths reuse the minimum-curvature core of `WTS_wellbore` (48-calc-wellbore.js). Nothing is re-derived.

#### 1. What exists (read on the 4.7 tree) and what 5.4 hooks into

| Module | Hooks 5.4 uses |
|---|---|
| `48-calc-wellbore.js` `WTS_wellbore` | `surveyMC(rows [[md, inc, azi]]) → {ok, stations:[{md, inc, azi, tvd, n, e, dep, hd, dogleg, dls}], at(md), tdMd, maxInc, maxDls, warnings}`. It is exact on a circular arc. **When the first row is below 0 ft it prepends a vertical surface tie-in `[0, 0, azi]` (warning `SURVEY_TIE_IN`), even when that row is inclined.** §3.2 rule T1 deals with this. The private helpers `_mcTan`, `_mcDogleg`, `_mcArc`, `_mcAngles` (tangent, dogleg, arc displacement / slerp tangent, angles) are exported additively by 5.4 as `WTS_wellbore.mc`. `column(spec)` (DFIT) reads `[[md, tvd]]` or MC rows and interpolates MD → TVD linearly. |
| `49-calc-wp-well.js` `WTS_wp_well` | `build(well, o) → W` with `stations`, `at(md)`, `tvdAt`, `mdAt` and `survey:{kind:'mc'\|'tvd'\|'vertical', tdMd, maxInc, maxDls, aziKnown, vsAzi}`. With no survey, `kind 'vertical'` gives TVD = MD (info `NO_SURVEY`). `HIGH_DLS = 10` °/100 ft. `schematic(W, R)` gives the trajectory with `vs` and the plan data. |
| `49-calc-wp-model.js` `WTS_wp_model` | Key `wts_wellperf_model` (JSON v1). `TABLE_KEYS` ends in `dyn`, the precedent for an optional object key. `validate()`. `write(patch)` fires `wts:wellperf-model-changed {keys}`. `SCALARS`: `wp_*` → model path; the depth datum is `wp_datum` → `well.datum` (RKB / GL / MSL) and `wp_datumOff` → `well.datumOffset_ft` (a display field in 4.7; no engine reads it). `MAX_SURVEY 2000` and `decimate()`. `dfitTests()` (`datumTvd`, `datumMd`). `fromDfit(test)` (DFIT → model, no datum conversion). |
| `49-calc-wellperf.js` (page `wellperf`) | `STEPS` 1–7 (`_step()` clamps; no eighth step). The step ③ markup ends with `_card('Flow segments', '<div id="wp_segs"></div>') + '</div></section>'` and has **no** `_ext('stepHtml', 3)` call: only steps 4 and 5 call it, and 5.0 L5 adds step 1. `_exts()` / `_ext(fn, …)` cover `resHtml, stepHtml, render, act, change, input, marks, csv, notes, reset, resize`. Survey table `_renderTable('survey')`, survey forms `mdinc` / `mdtvd`, undo `ST.svUndo`. The `wts:wellperf-model-changed` listener re-solves and re-renders only `geo` / `hlayers`. Extension markup that must stay out of reports carries `rp-skip` (precedent: 49-calc-wp-espui.js `wpe_msg`, `wpe_meta`, `wpe-go`). |
| `49-calc-wp-view.js` `WTS_wp_view` | `chart(canvas, spec)`:<br>- Handle kinds `'point'\|'railY'\|'railX'\|'pointX'\|'lineX'`. `_handleValue` returns a single scalar: `fromY` for `point` / `railY`, `fromX` for `pointX` / `lineX`, and a rail fraction for `railX`. `onHandle(key, value, phase)` carries that scalar, so there is **no 2-D drag**.<br>- `aspect` is the canvas height / width ratio.<br>- Wheel zoom and pan change x and y independently.<br><br>`schematic(S, o)`: the vertical section is signed on the closure azimuth, plus a PLAN VIEW panel. Mark kinds of `o.marks`: `gl, packer, window, tick, esp, mandrel`. `o.deviation` already draws KOP and horizontal marks. |
| `49-calc-wp-batch.js` `WTS_wp_batch` | `sources(o?) → {wells:[{id, name, active, origin, get(key)}]}` (an injected `o.wells` is used by tests). `readWell(src) → {ok, M}` reads parked wells through `WTS_wells.captureWell`. Its Job pattern runs one well per step through `PRiSM_autoInterp.drive`. |
| `29-multiwell.js` `WTS_wells` | `list()`, `active()`. 5.0 Wave 0 adds `meta`. 5.5 C2 adds the field / pad / well hierarchy, which 5.4 reads at call time only. |
| `32-wts-3d.js` `WTS_3d` (Round 7, **read only**) | `isSupported()`, `loadThree() → Promise<THREE>` (pinned SHA-384, IndexedDB cache, iOS bundle route), `loadInfo()`. |
| `59-prism-dfit-ui.js` (Round 8) | Survey card: textarea `#prism_dfit_survey` ("MD TVD per line, ft") and `_btn('prism_dfit_survey_apply', 'Apply survey', 'survey')`. The action `survey` → parse → `_clampInputs` (56: `[md, tvd]`, MD ascending, ≤ 2,000 rows) → `T.inputs.survey`, `logEntry(T, 'inputs.survey', …)`, `prism:dfit-updated`. |
| `49-calc-welldyn.js` | Reads the model through `WTS_wp_model` and shows its banner on `wts:wellperf-model-changed`. No edit. |
| `wellperf-validate.js` | D17 table vocabulary `pinned` / `pending` (also `verified`, `interpreted`, `format`). Row `{kind:'well', key:'minCurvature', status:'pinned', source:'closed-form circular arc (FIX.devSurvey, wellperf-well) ±0.01 ft'}`. |
| 5.0 L5 `WTS_methods` | Queue pattern. `list()` collects the wellperf method table by rules R-M1…R-M4. Entry status is `verified\|provisional\|assumption`. |
| 5.0 L7 `WTS_audit` | `append / list / verify / chainHash` on `wts_audit_journal`. |
| 5.2 `49-calc-wp-integ-loads.js` (`WTS_wp_integrity.loads`, `bendingStress`; page route `integrity`) | Burst, collapse and axial per section with a von Mises triaxial check, already including dogleg bending from the survey DLS (O52-7). 5.4 edits no 5.2 file (§2 item 9, XR-2). |

#### 2. Merge decisions (each overlap decided)

1. **Planner → Well Performance step ③, as `WTS_wellperf_ext.plan`.**
   - New UI file `49-calc-wp-planui.js`. The page gets one `_ext('stepHtml', 3)` call.
   - Not a step, not a route, not a row: the survey, strings, datum and schematic it designs for are already on step ③.
2. **Minimum curvature → `WTS_wellbore` (reuse).**
   - Additive export `WTS_wellbore.mc = {tan, dogleg, arc, angles}` of the four existing helpers. `surveyMC` and DFIT results stay bit-identical.
   - Every station list goes through `surveyMC`, so the plan, the adopted survey and the solve share one geometry.
3. **Planner geometry → new helper `49-calc-wp-plan.js` (`WTS_wp_plan`)** in the `wp-*` family.
   - Not inside 48: 48 carries the frozen DFIT fixtures and the `dfit-validate --perf` budgets.
   - It calls 48 for every minimum-curvature operation.
4. **Plan and section views → the existing schematic and chart, extended additively.**
   - `WTS_wp_view.schematic` gets `o.targets`.
   - `WTS_wp_view.chart` gets a 2-D handle kind **`pointXY`**: `onHandle(key, {x, y}, phase)`, with the keyboard arrows on y and Shift+arrows on x.
   - `chart` also gets **`spec.equalScale`**: x and y ranges are refitted from the laid-out plot size on every draw and on every zoom or pan step, so 1 ft east = 1 ft north on screen.
   - Charts that use neither are byte-identical (identity test).
   - Targets are dragged in N–E on the plan view and in VS–TVD on the section view. The section drag keeps the target's azimuth from the slot.
5. **3D → `WTS_3d.isSupported()` / `loadThree()` (read only) + `49-calc-wp-plan3d.js`.**
   - Loaded on a button press and rendered on demand.
   - Disposed on leave.
   - 2D projected fallback.
6. **Storage → the well model.**
   - Additive table key `plan` and the `wp_pl_*` scalars on the path `planOpts.*`. They travel with the autosave, cases, project files and multi-well parking.
   - A record without `plan` reads, validates and writes as before.
7. **Feed to Well Performance and Well Dynamics → "Use the plan as the survey".**
   - The action writes the `survey` table through `WTS_wp_model.write`. Well Performance re-solves; Well Dynamics shows its existing banner.
   - Undo is available.
   - The adopt and its undo are **logged with `WTS_audit.append`** (looked up at call time; skipped when absent), like the other model-changing actions of 5.0 L7.
8. **Feed to DFIT → one "From the well model" button in the DFIT survey card.**
   - It uses the new read-only `WTS_wp_model.toDfitSurvey()`: `[[md, tvd]]` below the **well model's depth datum**, capped at **2,000 rows**, the same cap as `_clampInputs`, so a normal survey is not decimated.
   - It fills the textarea with ungrouped point-decimal numbers and runs the existing `survey` action.
   - The confirm line names the datum ("MD / TVD below RKB"). Neither direction converts the datum, because `fromDfit` does not either. A round-trip test pins this.
9. **Feed to integrity (5.2) → no 5.2 edit (XR-2).** 5.2/L1 already adds σ_b = 218.166·OD·DLS from the survey doglegs to the tension side of its von Mises check, on by default (O52-7), in `49-calc-wp-integ-loads.js`.
   - Adopting a plan as the survey carries the planned doglegs into the 5.2 check with no extra switch.
   - `WTS_wp_plan.bendingAt` calls 5.2's `WTS_wp_integrity.bendingStress(od_in, dls)` (one formula, one register key `integrity.bending`) and adds `source:'survey'|'plan'` for the planner card.
   - At Wave 0 the lead confirms the 5.2 `loads` contract reads the survey DLS (identity test `wp-plan-integrity`).
   - The pull API `doglegAt` / `bendingAt` stays public for 5.2 I2 (test-string forces).
10. **Separation factor between wells → `WTS_wp_batch.sources()` / `readWell()`** (read only).
    - The slot is in each well's `plan.slot`.
    - With 5.5 C2 present the scan defaults to the same pad.
    - No anti-collision page.
11. **Vertical reference → the existing depth datum** (`wp_datum`, `wp_datumOff`); no parallel reference (§3.1 rule V1).
12. **Methods → rows in the wellperf D17 method table** (`WTS_wp_vlp.METHOD_TABLE` in `49-calc-wp-vlp.js`, between its START / END markers — the one copy that 5.0 L5's R-M1 collects and `wellperf-validate.js` evaluates; **Wave-0 correction W0-C1, §15**).
    - One queue push only, for the DLS-limit assumption.
    - No double entries.
13. **Reports, workbook, run snapshot (5.0 L7, 5.1) → generic markup.** The planner card uses `.card` / `.rbox` / `table.dtable` / `canvas` in `.chart-wrap`; inert parts carry `rp-skip`.
14. **Rejected or deferred:**
    - Host `casing` page (`renderCasing`: dimensions and capacities only): no edit.
    - The simulator 3D scene (Round 7): its loader only.
    - `PRiSM_runAsync`: a sliced Job is enough.
    - Geodetic CRS, industry error-model codes, travelling cylinder, sidetrack intersection: §11.
    - Plan alternatives (several KOP / BUR options): considered; deferred to 5.4.x on the existing `cases` table key, which would store a `plan` snapshot per case. In 5.4 one plan per well keeps the case format unchanged.
    - Reinterpreting `wp_datumOff`: considered, rejected. It has no defined meaning in 4.7 (display only, read by no engine), so giving it one would change existing projects silently.

#### 3. Frozen contracts (fixture `prism-build/tests/_v5x-54-shapes.js`, hash-pinned by `wp-plan-shapes.test.js`)

##### 3.1 Stored data (additive `wts_wellperf_model.plan`, ≤ 16 kB, cleaned by `_planClean` in `validate()`)

```
PLAN = { v: 1,
  tie:     { md: 0, inc: 0, azi: 0 } | { fromSurveyMd: ft },      // surface (default) or a station / MD on the current survey (rule T1)
  legs:    [LEG] (≤ 20),
  targets: [{ id: 'T1'…, label, n_ft, e_ft, tvd_ft, r_ft }] (≤ 10; N / E from the slot, TVD below the well's depth datum),
  datumAt: { datum: 'RKB'|'GL'|'MSL', datumOffset_ft } ,          // the datum the targets were entered on (rule V1)
  slot:    { n_ft, e_ft, datumElev_ft | null } | null,           // slot in the project grid; elevation of the well's depth datum above MSL
  unc:     { sigSurf_ft, misalign_deg, azi_deg, depthScale, k } | null,
  adopted: { at, hash16, n, prevHash16 } | null }
LEG = { type:'hold', len | toMd | toTvd }
    | { type:'curve', dls, tf, len }           // toolface from high side; start inc < 0.5°: tf = azimuth of the build
    | { type:'curve', dls, toInc, toAzi }
    | { type:'toTarget', target, dls }         // curve then hold in the plane of the start tangent and the target
    | { type:'sTarget', target, dls, dropDls, incEnd }
```

**Rule V1, vertical reference.** Project vertical coordinate z = TVD − Z_d, with Z_d = 0 when `wp_datum` = MSL, else `slot.datumElev_ft`
(the elevation of the RKB or GL datum above MSL). Checks:
- `slot.datumElev_ft` ≠ 0 with an MSL datum → `DATUM_MISMATCH` ✗.
- A missing elevation on an RKB / GL well → the scan excludes it with `NO_DATUM`.

When `wp_datum` or `wp_datumOff` differs from `plan.datumAt`:
- The card shows `DATUM_CHANGED` ⚠ ("targets were entered below <old datum>").
- Targets are **not** shifted silently. The button "Keep targets in place" shifts each target TVD by the entered elevation difference and rewrites `datumAt`.
- The scan excludes the well with `DATUM_CHANGED` until then.

**Scalars** (`SCALARS`, page ids, path `planOpts.*`, defaults in `DEFAULTS.planOpts`):

| Scalar | Meaning | Default |
|---|---|---|
| `wp_pl_step` | station spacing of the adopted survey | 100 ft |
| `wp_pl_dlsMax` | DLS limit | 10 °/100 ft (`HIGH_DLS`) |
| `wp_pl_dlsEquip` | DLS limit at equipment depths | blank = off |
| `wp_pl_vsAzi` | vertical-section azimuth | blank = last target |
| `wp_pl_unc` | position uncertainty | off |
| `wp_pl_allWells` | scan all wells, not only the pad | off |
| `wp_pl_sfWarn` | separation-factor warning band | 1.5 |
| `wp_pl_od` | pipe OD for the bending stress, in | blank = deepest tubing OD |

**Card markup rule (identity).**
- While `M.plan` is null the card renders only a summary line and two template buttons (`data-act`, no id'd input), all inside `rp-skip`.
- The `wp_pl_*` controls are rendered only once `M.plan` exists.
- So without a plan, `collectPageReport` blocks and the `wts_page_wellperf` autosave keys are unchanged (pinned in wp-plan-identity).
- UI ids (and action names) use the prefix `wpv_pl_` (**Wave-0 correction W0-C2, §15**: `wpl_` is the lab-match prefix, and the page hands only `wpv_*` controls to an extension); the model scalars stay `wp_pl_*`.

##### 3.2 Engine `WTS_wp_plan` (49-calc-wp-plan.js; pure, `{ok, errors[], warnings[{code, msg, sev}]}`, nothing throws)

| Function | Signature / result |
|---|---|
| `design(plan, o?)` | `o = {survey, step, dlsMax, dlsEquip, equip:[{md, label}], vsAzi, datum}` → `{ok, legs:[{i, type, md0, md1, len, inc0, azi0, inc1, azi1, dogleg, dls, tf, tvd1, n1, e1, vs1, target?}], keyRows, rows /*full list incl. the survey part above the tie (T1)*/, planFromIdx /*first row index that belongs to the plan*/, mc, targets:[{id, hitMd, miss_ft, inside}], checks:[{code:'DLS_OVER'\|'DLS_EQUIP'\|'TARGET_MISSED'\|'TARGET_INSIDE_TURN'\|'NOT_IN_PLANE'\|'TVD_UNREACHED'\|'TIE_BELOW_SURVEY', md0, md1, value, limit, sev}], tdMd, tdTvd, maxDls, vsAzi, warnings, errors}` |
| `templates.buildHold({kopMd, bur, target})` | `[{type:'hold', toMd:kopMd}, {type:'toTarget', target, dls:bur}]` |
| `templates.sWell({kopMd, bur, dropRate, incEnd, target})` | `[{type:'hold', toMd:kopMd}, {type:'sTarget', target, dls:bur, dropDls:dropRate, incEnd}]` |
| `solveTangent(a, b, R)` | `L² = (b − R)² + a² − R²`, `γ = atan2(b − R, a)`, `θ = γ + atan2(R, L)`. `L² < 0` → `{ok:false, code:'TARGET_INSIDE_TURN', dlsMin = 18000·2b/(π(a²+b²))}` |
| `solveTangent2(v, R1, R2)` | internal tangent between two circles (S-well): `L² = \|v\|² − (R1 + R2)²`, `θ = atan2(v_H, v_V) + atan2(R1 + R2, L)` (sign per drop side) |
| `toolfaceStep(inc, azi, tf, dogleg)` | `t1 = cos β·t0 + sin β·(cos τ·h + sin τ·l)` → `{inc, azi}` |
| `uncertainty(rows, unc)` | per station `{md, cov:[nn, ne, nv, ee, ev, vv], sigma:{n, e, v}, horiz:{a, b, angDeg}, provisional:true}` (§5) |
| `separation(ref, offsets, o)` | `{rows:[{id, name, ccMin_ft, sfMin, atMd, offMd, ladder:[[refMd, cc_ft, sf]], uncFrom:'own'\|'ref', excluded?}], warnings}` |
| `offsets(o?)` | Offset list. Wells with a survey use it. A **vertical well (survey kind 'vertical') is a vertical line from its slot** to its depth (the deepest of the plan TD, string bottoms and mid-perforations). Excluded with a reason: `NO_SLOT`, `NO_DATUM`, `DATUM_CHANGED`, `TVD_SURVEY` (MD·TVD survey, no azimuth), `NO_DEPTH` (vertical with no depth at all), `SAME_WELL`, `OTHER_PAD`. Not excluded: an offset with no `unc` while uncertainty is on uses the reference well's coefficients, `uncFrom:'ref'`, warning `UNC_FROM_REF` and the label "offset uncertainty taken from this well's inputs". |
| `job(o)` | Job (one offset well per step) above 20 wells |
| `adoptRows(D, o?)` | `D.rows` (survey part above the tie kept verbatim, then the plan rows) capped at `MAX_SURVEY` by `WTS_wp_model.decimate`; rows above the tie are never decimated |
| `doglegAt(M, md)` / `bendingAt(M, md, od_in)` | `{ok, dls, inc, azi, source:'survey'\|'plan'}` / `{ok, sigma_psi, dls, od_in, provisional:true}`; **σ_b = 218.166·OD·DLS** psi (pipe follows the hole: assumption) |
| `METHODS` | D17 rows (wellperf table vocabulary, frozen in the fixture): `planGeometry` **pinned**, `posUncertainty` **pending**, `separationFactor` **pending**. Bending has no own row: it is 5.2's `integrity.bending` (XR-2). They are appended to the wellperf method table, so the register shows them through R-M1 with the same mapping as `minCurvature` (pinned) and the other pending rows. Test: the register status of `planGeometry` equals that of `minCurvature`, a relative assertion that stays valid whatever R-M1 freezes. One queue push: `{key:'wp.dlsLimits', module:'wellperf', status:'assumption', kind:'assumption', source:'user limits; 10 °/100 ft = HIGH_DLS', test:'wp-plan-engine', usedBy:['wellperf'], isDefault:true}`. |

**Rule T1, tie-in.**
- With `tie.fromSurveyMd = m` the row list is the current survey rows with md < m, then the station at m, then the plan rows.
- The station at m comes from the survey's `surveyMC(...).at(m)`, the same arc.
- So `surveyMC(rows)` continues the survey position exactly. It is never re-tied to a vertical line from the surface.
- m beyond the survey TD → `TIE_BELOW_SURVEY` ✗.
- With a surface tie (md 0), the rows start at `[0, inc, azi]`, so `surveyMC` adds no tie-in.

**Leg rules.**
- `toTarget`: `a = d·t0`, `b = |d − a·t0|`, `n = (d − a·t0)/b` (b = 0 → hold), `R = 18,000/(π·dls)`; turn θ toward n, then hold L.
- `sTarget`: `C1 = P0 + R1·n1`, `C2 = T − R2·n2(θf)`, `v = C2 − C1`, `solveTangent2`. A start out of the target's vertical plane → `NOT_IN_PLANE`.
- A target is hit when the 3D miss ≤ max(r_ft, 0.5 ft).

##### 3.3 Page extension `WTS_wellperf_ext.plan` (49-calc-wp-planui.js)

**Interface.** `{stepHtml(3), resHtml(), render(live), act, change, input, marks(), csv(), notes(), reset(), resize()}` (the B / WP27 contract).
- `resHtml()` returns `''` when `M.plan` is null.
- Actions (W0-C2 prefix): `wpv_pl_tpl_bh`, `wpv_pl_tpl_s`, `wpv_pl_design`, `wpv_pl_adopt`, `wpv_pl_undo`, `wpv_pl_cmp`, `wpv_pl_scan`, `wpv_pl_3d`, `wpv_pl_csv`, `wpv_pl_datum_keep`.

**Marks.** `marks()` returns existing kind **`tick`** marks labelled EOB, SOD and EOD at the planned MDs. KOP is not marked, because `o.deviation` already draws it. No new mark kind. Targets go through `o.targets`.

##### 3.4 3D module `WTS_wp_plan3d` (49-calc-wp-plan3d.js)

`mount(host, data, o) → {ok, mode:'webgl'|'fallback', dispose(), snapshot()}`.
- `data = {ref:{plan, survey}, offsets:[{name, pts, sfMin}], targets, ellipses}`. World = N, E, −z (rule V1).
- WebGL only when `WTS_3d.isSupported()` and `loadThree()` resolves. Otherwise an orthographic fallback with the same orbit, zoom and reset.
- One `requestAnimationFrame` per input burst, none when idle.
- `dispose()` on `reset()`, a step change and a route change (renderer, context, geometries, materials).
- `canvas.__h2oilSnapshot()`.

##### 3.5 Other additive contracts

- `WTS_wellbore.mc = {tan(inc, azi), dogleg(i1, a1, i2, a2) rad, arc(t1, t2, b, L, f) → {d, t}, angles(t) → {inc, azi}}`.
- `WTS_wp_model`:
  - `TABLE_KEYS` + `'plan'` (appended), `_planClean`, `M.plan` (present only when the record has `plan` — **W0-C4, §15**: the `dyn` / `integrity` / `wcd` precedent; readers test `M.plan`);
  - `SCALARS` + `wp_pl_*`;
  - `toDfitSurvey(o?) → {ok, rows:[[md, tvd]], n, decimated, datum:{datum, datumOffset_ft}}`, ≤ 2,000 rows; `{ok:false, code:'NO_SURVEY'}` for a vertical well.
- `WTS_wp_view.chart`:
  - handle kind `'pointXY'` (`h.x`, `h.value` = y; `onHandle(key, {x, y}, phase)`; min / max / step as `{x, y}` pairs);
  - `spec.equalScale` (boolean).
  - Absent → byte-identical drawing and identical handle values.
- `WTS_wp_view.schematic(S, o)`: `o.targets = [{n, e, tvd, r, label, hit}]`; absent → identical SVG.
- Bending: no 5.2 edit (§2 item 9); `bendingAt` delegates to `WTS_wp_integrity.bendingStress`.

#### 4. D17 method table (frozen in the fixture)

| Method key | D17 status | Basis / pinned by | Default? |
|---|---|---|---|
| `minCurvature` (existing) | pinned | FIX.devSurvey (wellperf-well WW1) | yes (unchanged) |
| `planGeometry` | pinned (precedent `minCurvature`) | closed-form geometry; PL-F1…F4 and F6 reproduced by `WTS_wellbore.surveyMC` to ±0.01 ft | yes (geometry, no alternative) |
| `posUncertainty` | **pending** → verified:false, label "provisional — not verified against a published example" | intended reference: Wolff, C.J.M. and de Wardt, J.P., "Borehole Position Uncertainty – Analysis of Measuring Methods and Derivation of Systematic Error Model", 1981. The paper is not in the repo, so the source reads 'reference pending (owner item)'. Reduced systematic model with user-entered coefficients; `expected:null` for any published table value | **no**: off by default, no coefficient defaults |
| `separationFactor` | **pending**, provisional | arithmetic pinned (PL-SF1, SF2); bands 1.0 / 1.5 are an assumption (P-O8) | no |
| bending σ_b = 218.166·OD·DLS (no own row) | 5.2's `integrity.bending` (assumption) | beam theory; PL-B1 pins the same arithmetic as 5.2 T52-BEND | as in 5.2: on in the 5.2 check from the survey DLS (O52-7) |
| DLS limits | register `assumption` (queue entry `wp.dlsLimits`) | user limits | — |

#### 5. Uncertainty and separation (provisional, off by default)

**Per-station covariance.** At station k, with interval lengths ΔL_j:
- Direction vectors: h = (cos I cos A, cos I sin A, −sin I) and l = (−sin A, cos A, 0) (N, E, TVD down). At I = 0, h = (cos A, sin A, 0) with A = the tie azimuth.
- Error terms:
  - misalignment δm: `e_h = Σ ΔL_j·δm·h_j` and `e_l = Σ ΔL_j·δm·l_j`;
  - azimuth δA: `e_A = Σ ΔL_j·δA·sin I_j·l_j`;
  - depth scale: `e_D = ε·(P_k − P_0)` (exact under minimum curvature);
  - σ_s on N and E at the slot.
- Covariance `C = σ_s²(nnᵀ + eeᵀ) + Σ eeᵀ`. The horizontal ellipse comes from the N–E block, semi-axes k·√λ.

**Separation.**
- Closest point Q on the offset: golden-section search on its MC `at(md)` (a vertical offset is a line).
- `D = |P − Q|`, `u = (Q − P)/D`, `r = k·√(uᵀ C u)`, **SF = D / (r_ref + r_off)**.
- An offset without `unc` uses the reference's coefficients (`UNC_FROM_REF`).
- SF < 1.0 ✗ "ellipses overlap", 1.0 ≤ SF < `wp_pl_sfWarn` ⚠. Every row reads "screening, not an anti-collision approval".
- Positions use N, E from the slot and z of rule V1.

#### 6. Fixtures with the arithmetic (all checked against the real `surveyMC` of 48 with one node run)

R = 18,000 / (π·BUR) ft.

**PL-F1 build-hold to a target.** KOP 2,000 ft, BUR 3, target TVD 9,000, displacement 3,000 at 45° (N = E = 2,121.320), r 50; a = 7,000, b = 3,000.
- R = **1,909.859**.
- L² = 1,090.141² + 7,000² − 1,909.859² = 1,188,407 + 49,000,000 − 3,647,563 = **46,540,844** (46,540,844.10) → **L = 6,822.085**.
- γ = atan2(1,090.141, 7,000) = 8.8518°.
- atan2(R, L) = 15.6397° → **θ = 24.4915°**.
- Build = 24.4915/3 × 100 = **816.385** → **EOB MD 2,816.385**.
- EOB TVD = 2,000 + R sin θ = 2,000 + 791.749 = **2,791.749**.
- EOB displacement = R(1 − cos θ) = **171.844** (N = E = 121.512).
- **TD MD = 9,638.470**.
- Checks: 171.844 + 6,822.085 sin θ = 3,000.000; 2,791.749 + 6,822.085 cos θ = 9,000.000.
- surveyMC at full precision: exact. With rows rounded to 0.001 ft / 0.0001°: EOB TVD 2,791.750, TD TVD 9,000.002, N = E 2,121.317, dep 2,999.996, DLS 3.0000.
- `wp_pl_dlsMax = 2.5` → `DLS_OVER` on 2,000–2,816.385.

**PL-F2 minimum-curvature pair.** S1 (3,000, 10°, 45°), S2 (3,100, 14°, 50°).
- cos β = 0.997564 − 0.042009 × 0.003805 = **0.997404192** → **β = DLS = 4.12922**.
- RF = **1.0004330**.
- ΔTVD **97.7975**, ΔN **13.9206**, ΔE **15.4122** (surveyMC station deltas identical).

**PL-F3 S-well.** KOP 1,500, BUR 2.5, drop 2.0, TVD 8,000, displacement 2,500, azimuth 120°, end inclination 0°.
- R1 = 2,291.831, R2 = 2,864.789.
- v = (2,500 − R2 − R1, 6,500) = (−2,656.620, 6,500.000).
- |v|² = **49,307,631** (49,307,630.65), |v| = 7,021.939.
- L² = |v|² − 5,156.620² → **L = 4,766.225**.
- γ = −22.2304°, atan2(5,156.620, L) = 47.2530° → **θ = 25.0227°**.
- EOB 2,500.907 / 2,469.391 / 215.110.
- SOD 7,267.131 / 6,788.261 / 2,231.112.
- **TD MD 8,518.265**, TVD 8,000.000, H 2,500.000.
- surveyMC: DLS 2.5 / 0 / 2.0.

**PL-F4 3D curve-hold.** Start 30° / 45° at the origin, target (800, 1,500, 2,000), DLS 4.
- a = **2,545.224**, b = **641.745**, n = (−0.155626, 0.935149, −0.318239), R = 1,432.394.
- **L = 2,247.562**, γ = −17.2569°, atan2 = 32.5098° → **θ = 15.2529°**.
- Curve **381.322 ft**, toolface **50.470°**.
- EOC 41.2537° / 62.9222° at (125.378, 180.416, 310.290). The hold reaches (800.000, 1,500.000, 2,000.000).

**PL-F5 inside the turn.** (500 − 1,909.859)² + 300² = 2,077,703 < 3,647,563 → `TARGET_INSIDE_TURN`.
- dlsMin = **16.852**; R_max = **340.000**.

**PL-F6 tie-in at a deviated survey station (rule T1; new).**
- Survey [[0,0,90],[1,000,0,90],[2,000,30,90]] (build 3°/100 ft east); plan tied at 2,000 ft with one `hold` of 1,000 ft.
- Combined rows give the tie station TVD **1,954.930**, E **255.873** (= 1,000 + R sin 30°, R(1 − cos 30°), R = 1,909.859).
- Plan end at 3,000 ft: TVD **2,820.955** (+1,000 cos 30° = 866.025), E **755.873** (+500), N 0, DLS 3.0000 then 0.
- The naive plan-rows-only list `[[2,000,30,90],[3,000,30,90]]` would give TVD 2,775.885 and E 1,011.745, wrong by −45.070 / +255.872 ft. The test asserts the combined result ±0.01 ft and that the naive list differs.

**PL-U1 horizontal hold** ([[0,90,0],[1,000,90,0]], δm 0.2°, δA 0.5°, ε 0.001, σ_s 0, k 2):
- σ_v = **3.4907**, σ_n = **1.0000**.
- σ_e = √(12.185 + 76.154) = **9.3989**; 2σ east semi-axis **18.7978**.

**PL-SF1 / SF2** (two vertical wells, slots 100 ft apart east, δm 0.2°, ε 0.001, k 2):
- At 5,000 ft: r = **34.9066**, **SF 1.4324** ⚠.
- At 3,000 ft: r = **20.9440**, **SF 2.3873**.

**PL-SF3** (new): the offset is a vertical well with no survey and no `unc`. It is a line from its slot and uses the reference's coefficients (`UNC_FROM_REF`), so it reproduces SF 1.4324 / 2.3873.

**PL-B1 bending.** 30·10⁶ × π/(2·180·1,200) = **218.166** psi per (in·°/100 ft).
- 7" at 3 → **4,581.49 psi**.
- 2-7/8" at 10 → **6,272.28 psi**.

#### 7. Lanes (disjoint file sets; branch `v54/<lane>` from the 5.3 / 5.5 integration tip)

| Lane | Creates | Edits |
|---|---|---|
| **5.4/L1 Engine, model** | `prism-build/49-calc-wp-plan.js`, `prism-build/tests/_v5x-54-shapes.js` (Wave 0 with the lead), tests `wp-plan-engine`, `wp-plan-unc`, `wp-plan-shapes`, `wp-plan-model`, `wp-plan-integrity` | `48-calc-wellbore.js` (additive `mc` export); `49-calc-wp-model.js` (`'plan'` in `TABLE_KEYS`, `_planClean` incl. rule V1 checks, `M.plan`, `wp_pl_*`, `toDfitSurvey`); `49-calc-wp-vlp.js` (three D17 rows appended to `METHOD_TABLE`, W0-C1); `wellperf-validate.js` (check X-PL1: PL-F1…F4 and F6 round trip ±0.01 ft); `tests/d17-sprint.test.js` DS1 (`well:planGeometry` in the verified set, W0-C1) |
| **5.4/L2 Page, view, 3D, feeds** | `prism-build/49-calc-wp-planui.js`, `prism-build/49-calc-wp-plan3d.js`, tests `wp-plan-page`, `wp-plan-3d`, `wp-plan-feed`, `wp-plan-identity`, `wp-view-xy` | `49-calc-wellperf.js` (one `_ext('stepHtml', 3).join('')` before the step ③ `</section>`, after the "Flow segments" card; `'survey'` added to the re-render rule of the `wts:wellperf-model-changed` listener; one `_ext('targets')` line beside the `_ext('marks')` line of the schematic options, **W0-C5, §15**); `49-calc-wp-view.js` (`pointXY` handle kind, `spec.equalScale`, `o.targets` in `schematic`); `59-prism-dfit-ui.js` (one button placed beside `_btn('prism_dfit_survey_apply', 'Apply survey', 'survey')`, re-anchored by that call on the merged tree); `ios-app/ios-additions/ios-styles.css` only if needed (expected none: the canvas is not `position:fixed`) |
| **Integrator / lead** | — | `smoke-test.js` (+3: `WTS_wp_plan` + `METHODS`, `WTS_wellperf_ext.plan` well-formed, `WTS_wp_plan3d.mount` and no pending timer); `48-calc-help-production.js`; `48-calc-help-start.js`; `help-content.test.js` CAPS (P-O1); `RELEASE_NOTES` 5.4; CLAUDE.md; PROJECT-NOTES.md; generated files. **Build:** Round 9 (49-calc-*, 48-calc-*) **and Round 8 (`concat-round8.js` + `inject-round8.js`, for 59)**, CRLF re-normalise, sync. |

**Earlier-release files edited by 5.4** (assuming 5.0–5.5 merged). Each edit is additive and re-anchored by function name.
- `49-calc-wellperf.js`: 5.0 L5 step 1 `_ext`.
- `49-calc-wp-model.js`: the 5.0 L5 `integrity` key; `TABLE_KEYS` is appended to, never reordered.
- `49-calc-wp-view.js`: 5.x edits, if any.
- `59-prism-dfit-ui.js`: the 5.0 L8 B4 rail.
- `wellperf-validate.js`: the 5.0 L5 method export.
- `48-calc-wellbore.js`: no known 5.x edit.

No later release edits 5.4 files. 5.4 edits no 5.2 or 5.3 file.

**Lane rules.**
- 5.4/L1 never touches the page, the view or 59.
- 5.4/L2 never touches wp-model, the engine or integrity. It calls only the frozen §3.2 / §3.5 API, which the lead stubs at Wave 0 (`NOT_BUILT`, `__V5_STUBS`).
- Both lanes test with `accept-test --sources --file <full name>.test.js`.

#### 8. Page behaviour (5.4/L2)

- **Card "Well path plan"** on step ③, after "Flow segments".
  - Without a plan: the rp-skip summary "No plan — start from Build-hold or S-well" and the two template buttons.
  - With a plan:
    - tabs Plan view · Vertical section · DLS · Ladder (after a scan) · 3D;
    - tables of legs and targets;
    - the `wp_pl_*` controls.
  - The plan and section views use `chart` with `equalScale:true` and `pointXY` target handles. Dragging re-designs live (`onHandle` move / end).
  - Lengths are tagged `length`. DLS stays untagged in °/100 ft; °/30 m is shown in Metric mode in the card only (P-O9).
- **Use the plan as the survey** (`wpl_adopt`):
  - `PLAN_SHORT` check against string bottoms, perforations, gas-lift valves, the pump and the packer.
  - Confirm when the survey is not empty.
  - Write `adoptRows` (rule T1 keeps the survey above the tie) and switch the form to MD·Inc·Azi.
  - `WTS_audit.append({kind:'well', route:'wellperf', text:"Well '<name>' (<id>): survey replaced by plan <hash8> (<n> stations)"})` (kind added by 5.5, XR-11; **W0-C3, §15**: the journal keeps only kind / route / text ≤ 200 characters, so the well, n and hash travel in the text); Undo writes the previous rows and appends a `well` entry "… survey restored <hash8>".
  - Chip "survey = plan" / "survey edited since the plan was used".
  - **Compare survey to plan**: distance of each station to the plan, and the maximum.
- **Datum**: `DATUM_MISMATCH` ✗, or `DATUM_CHANGED` ⚠ with "Keep targets in place" (rule V1).
- **Scan offset wells** (`wpl_scan`):
  - `offsets()` → `separation()`, as a Job above 20 wells.
  - Excluded wells listed with the reason; `UNC_FROM_REF` rows labelled.
  - Without uncertainty: centre-to-centre distance only.
- **3D**: "Show 3D" loads three.js. The fallback draws at once.
- **Checks**: `DLS_OVER` ⚠, `DLS_EQUIP` ⚠ (valves, pump, restrictions, packer), `TARGET_MISSED` ✗, `TARGET_INSIDE_TURN` ✗ with dlsMin, `NOT_IN_PLANE` ✗, `TIE_BELOW_SURVEY` ✗. `HIGH_DLS` is unchanged.
- **Formatting**: all numbers through `_uFmt` / `WTS_numFormat`; CSV with a Unit column.
- **DFIT button**: "From the well model (MD / TVD below <datum>)" fills the textarea and runs `survey`.

#### 9. Tests (≈ +70)

- `wp-plan-shapes` (2): hash pin; API names.
- `wp-plan-engine` (≈ 20):
  - PL-F1…F6 (closed form ±0.001 ft / 0.0001°; round trip ±0.01 ft); PL-F6 also asserts that the naive list differs;
  - hold to TVD / MD; `curve` by toolface and by end angles; vertical-start toolface;
  - `DLS_OVER` / `DLS_EQUIP`, `NOT_IN_PLANE`, `TIE_BELOW_SURVEY`;
  - bad inputs never throw; 20 legs ≤ 5 ms;
  - `METHODS` statuses equal the fixture; the register status of `planGeometry` equals that of `minCurvature`.
- `wp-plan-unc` (≈ 10):
  - PL-U1, PL-SF1, SF2, SF3 (vertical no-survey offset, `UNC_FROM_REF`);
  - closest approach against a 0.1 ft brute-force scan;
  - exclusions `NO_SLOT`, `NO_DATUM`, `DATUM_CHANGED`, `TVD_SURVEY`, `NO_DEPTH`;
  - provisional labels; off by default.
- `wp-plan-model` (≈ 6):
  - `_planClean` caps; `ROWS_DROPPED`; `DATUM_MISMATCH`;
  - `toDfitSurvey` ≤ 2,000 rows, its datum and `NO_SURVEY`;
  - **round trip `fromDfit(toDfitSurvey)` on a deviated well: TVD at every station ±0.01 ft**;
  - project round trip.
- `wp-plan-integrity` (≈ 3): 5.2 results deep-equal on a well with no plan; after adopting a plan with a 3 °/100 ft build, 5.2 `loads` shows σ_b = 4,581.49 psi on a 7" section (PL-B1 = T52-BEND); `bendingAt` equals `WTS_wp_integrity.bendingStress`.
- `wp-view-xy` (≈ 4):
  - `pointXY` emits `{x, y}`; arrow / Shift+arrow;
  - `equalScale` keeps px/ft equal after a wheel zoom and a pan;
  - a chart without either is byte-identical (recorded canvas ops).
- `wp-plan-page` (≈ 12):
  - mount on step ③ only; templates;
  - live re-design on a `pointXY` drag;
  - adopt + undo with **audit entries** (stubbed `WTS_audit`); `PLAN_SHORT`; chip; compare;
  - scan with injected wells; `DATUM_CHANGED` flow;
  - Metric / decimal comma; `resHtml` / `collectPageReport`; autosave of `wp_pl_*`.
- `wp-plan-3d` (≈ 5): fallback without WebGL; webgl with a stubbed `WTS_3d`; `dispose`; no pending timer; snapshot.
- `wp-plan-feed` (≈ 6):
  - adopt → solve TVD; Well Dynamics banner;
  - the DFIT button (`logEntry`, `prism:dfit-updated`); `doglegAt` / `bendingAt`;
  - the multi-well switch keeps each plan.
- `wp-plan-identity` (≈ 5) on a page / model without `plan`:
  - `read()` deep-equal on old paths (only `M.planOpts` added, `M.plan` null);
  - `write()` byte-equal;
  - schematic SVG byte-equal without `o.targets`;
  - **`collectPageReport` blocks and `wts_page_wellperf` keys equal**;
  - `surveyMC` / DFIT `column` bit-identical after the `mc` export.

#### 10. Gates

- `node --check`; `smoke-test.js` (+3).
- `accept-test --html --integration --workers 1`: all files, incl. every `wellperf-*`, `welldyn-*`, `dfit-*`, explicitly **`dfit-ui.test.js` and `dfit-integration.test.js`** (survey card), and the 5.2 integrity tests.
- `wellperf-validate.js --html --gate --check --time`: D17 PASS with the new rows pending; X-PL1 passes.
- `welldyn-validate.js --html --gate`: G1–G7 unchanged.
- `dfit-validate.js --quick` and `--perf` unchanged.
- wellperf-identity FI1–FI9.
- Untouched: `tests/_wp-v42/`, `_wellperf-shapes.js`, `_welldyn-shapes.js`, `_dfit-shapes.js`, the 5.0 `_v5-l*-shapes.js` and the earlier `_v5x-*-shapes.js`.
- Help `--check` (both tools); Round 8 and Round 9 rebuilt; `sync-from-main.js` + www diff; `publish-site.js --check`.
- Budgets:

| Budget | Limit |
|---|---|
| design, 20 legs | ≤ 5 ms |
| separation, 20 wells of 150 stations | ≤ 50 ms |
| 3D first frame (cached) | ≤ 1.5 s |
| fallback first frame | ≤ 100 ms |

#### 11. Out of scope (5.4)

- Industry error-model codes and tool-code tables.
- Geodetic CRS, grid convergence and declination models.
- Travelling-cylinder and spider plots.
- Sidetrack intersection; a definitive-survey register with QA plots.
- Anti-collision rules beyond the separation factor.
- Torque & drag.
- KOP / BUR optimisation.
- Plan alternatives in `cases` (5.4.x).
- Several surveys per well (5.4.x).

#### 12. Help need (owner cap decision P-O1)

Text only, **no screenshots**:
- A "Well path plan" part in the wellperf guide (`48-calc-help-production.js`), ≈ 1,900 B raw, covering the card, templates, adopt / undo, the datum rule, checks, separation (provisional), 3D and how adopted doglegs reach the 5.2 bending term.
- One task, "How do I plan a deviated well?" (`48-calc-help-start.js`), ≈ 500 B raw.

Total **≈ 2,400 B raw / ≈ 1,000 B gzip**, measured at Wave 0. Images: 0 B. Default: raise the text caps by the measured need.

#### 13. Owner decisions (default in brackets)

- **P-O1** Help caps: [raise by the measured need, ≈ 2.4 kB raw / 1.0 kB gzip, no shots].
- **P-O2** Error-model reference (Wolff and de Wardt, 1981): [provisional with user-entered coefficients until the paper is provided; no values from memory].
- **P-O3** DLS limits: [10 °/100 ft; equipment limit off].
- **P-O4** Slot and datum elevation in `plan.slot`, vertical reference derived from `wp_datum` (rule V1): [yes].
- **P-O5** Scan scope: [same pad with an "all wells" box; all wells without pads].
- **P-O6** 3D on both platforms: [yes].
- **P-O7** Bending term: [merged into O52-7 (XO-4): on in the 5.2 check from the survey DLS; no 5.4 switch].
- **P-O8** SF bands 1.0 / 1.5: [assumption; `wp_pl_sfWarn` editable].
- **P-O9** Metric DLS: [card display only].
- **P-O10** Offset without uncertainty inputs: [use this well's coefficients, labelled `UNC_FROM_REF`; the alternative is to exclude it].

#### 14. Risks

| Risk | Mitigation |
|---|---|
| A plan silently replacing the survey | confirm, `PLAN_SHORT`, Undo, chip, hash, audit entry |
| The SF read as an anti-collision approval | off by default, provisional, "screening" text |
| Wrong vertical reference | derived from the depth datum, `DATUM_MISMATCH` / `DATUM_CHANGED`, no silent shift |
| A tie-in placed wrongly | rule T1 + PL-F6 |
| 3D leaks or an idle frame loop | render on input, dispose, stubbed tests |
| Merge conflicts after five releases | small, appended, re-anchored edits |
| The 5.2 integrity contract differs from the expected one | Wave-0 read and an identity test |
| Parked-well access after the 5.0 store migration | `captureWell` re-check at Wave 0 |

Size: ≈ 950 (engine) + ≈ 750 (UI) + ≈ 350 (3D) + ≈ 120 (view) lines; the HTML grows by ≈ 95 kB.

#### 15. Records (filled by the lanes)

Date, branch, decisions at their defaults, measured help bytes, budgets, deviations.

##### Wave 0 (lead, 2026-12-11, branch `v54/w0` from `e079fc7` = 5.5 as merged and live)

Owner decisions: P-O1 … P-O10 are taken at their defaults (§13; P-O7 merged into O52-7, XO-4). Shipping order 5.1 → 5.2 → 5.3 → 5.5 → **5.4**:
5.4 branches from the 5.5 tip. Every anchor of §1 was read on the 4.7 tree; each was re-checked here on the merged 5.5 tree, and where the shipped
code differs from what the plan assumed, the shipped code wins and the deviation is recorded below (W0-C1 … C7; the plan text above carries a
pointer at each corrected place). Owner decision on memory (as at 5.3 / 5.5): `help-shots.test.js` may be run split (its `--check` alone at
8192 MB) when the full run is killed by the container memory limit; the 5.4 gates record which form ran. `wts-sim-perf` pooled median 1.05–1.06 on
this machine with no simulator change (5.2 / 5.3 / 5.5): recorded, not a blocker unless a simulator file changes (5.4 changes none).

Delivered (§7 lead row):
- **Fixture** `_v5x-54-shapes.js` **`v5x-54-1` confirmed, unchanged**, SHA-256 (LF) `8513185eee742b050a0083194c9381ffd60436d7d5d53d99dad27d38ddf9e51d`, pinned
  in `wp-plan-shapes.test.js` PS1 and `v5-shapes.test.js` V5S11. Every number was recomputed twice — by a scratch node script against the real
  `surveyMC` and inside the repo by PS3 (the plan's closed forms written out once, no engine, then reproduced by the shipped `WTS_wellbore.surveyMC`)
  — and **all hold**: PL-F1 (R 1,909.859, L² 46,540,844.10, L 6,822.085, θ 24.4915°, EOB 2,816.385 / 2,791.749 / 171.844, TD 9,638.470; rounded
  rows 2,791.750 / 9,000.002 / 2,121.317 / 2,999.996 / DLS 3.0000), PL-F2 (cos β 0.997404192, DLS 4.12922, RF 1.0004330, deltas 97.7975 / 13.9206 /
  15.4122), PL-F3 (|v|² 49,307,630.65, L 4,766.225, θ 25.0227°, TD 8,518.265), PL-F4 (a 2,545.224, b 641.745, θ 15.2529°, curve 381.322 ft, toolface
  50.470°, EOC 41.2537° / 62.9222°, hit exact), PL-F5 (dlsMin 16.852, R_max 340), PL-F6 (tie 1,954.930 / E 255.873, end 2,820.955 / 755.873, naive
  2,775.885 / 1,011.745 with `SURVEY_TIE_IN`), PL-U1 (σ 1.0000 / 9.3989 / 3.4907, 2σ east 18.7978), PL-SF (r 34.9066 / 20.9440, SF 1.4324 / 2.3873),
  PL-B1 (218.166, 4,581.49, 6,272.28 = the shipped 5.2 `bendingStress`). Reading note (no change): `PL_F6.dls` `[0, 3.0000, 0]` is per **interval**
  (0–1,000, 1,000–2,000, 2,000–3,000); `stations.map(dls)` reads `[0, 0, 3, 0]` (the surface station has none). The Wave-0 corrections below are
  plan-text / lane-contract corrections outside the fixture, so no VERSION bump.
- **Stubs** (5.3 / 5.5 pattern, Round 9, helper-module header, nothing queued in the methods register, nothing in `WTS_calcRegistry`):
  `49-calc-wp-plan.js` (`WTS_wp_plan`: the eleven §3.2 functions + `templates.buildHold / sWell` answer `{ok:false, code:'NOT_BUILT'}`, `METHODS: []`),
  `49-calc-wp-planui.js` (`WTS_wellperf_ext.plan`, **inert**: `stepHtml` / `resHtml` null, `marks` / `csv` / `notes` [], `act` / `change` / `input`
  false — the page, its report and autosave are unchanged; the page has no `stepHtml(3)` mount yet anyway), `49-calc-wp-plan3d.js`
  (`WTS_wp_plan3d.mount` → NOT_BUILT, touches nothing). Names in `window.__V5_STUBS`: `WTS_wp_plan`, `WTS_wellperf_ext.plan`, `WTS_wp_plan3d`.
  Smoke: three stub-aware 5.4 checks (built: `METHODS` statuses = the fixture / not listed; stub: NOT_BUILT and listed) — **364 → 367**. No stub in
  lane files (48, `wp-model`, `wp-view`, `wellperf`, 59) and no host patch (5.4 adds none, X-D8).
- **Tests**: new `wp-plan-shapes.test.js` PS1–PS7 (pin; API names, stub or built, lane-proof; fixture geometry; the four Wave-0 reads run, not
  grepped — PS4 5.2 loads, PS5 parked wells in both storage modes + the 5.5 pad, PS6 audit; PS7 the shipped anchors behind W0-C1 / C2 / C5, lane-proof:
  the step ③ end and the model-changed rule are matched loosely, so L2's mount and its `survey` re-render pass in any form); `v5-shapes` V5S11; `v5-names` lists every new 5.4 file (§2.2; lane files skipped until they exist).
- Round 9 rebuilt (LF checkout: no CRLF step), www synced, `rebuild-check.js` ok.

Corrections (W0-C1, C2, C3, C5 and C6 are **forced** by the shipped code — PS4 / PS6 / PS7 pin the behaviour they rest on; W0-C4 and C7 are **lead choices** that follow a shipped precedent):

| # | Contract | Was | Now | Why |
|---|---|---|---|---|
| W0-C1 | §2 item 12, §3.2 `METHODS`, §7 L1 row | the three D17 rows go into "the wellperf D17 method table (`wellperf-validate.js`)" | rows `{kind:'well', key:'planGeometry', status:'pinned', source, test:"wp-plan-engine.test.js …"}`, `posUncertainty` / `separationFactor` `pending` (test null) **appended at the end of `WTS_wp_vlp.METHOD_TABLE` in `49-calc-wp-vlp.js`** (before `// ── D17 METHOD TABLE END ──`); `wellperf-validate.js` gets X-PL1 only; L1 also updates `tests/d17-sprint.test.js` DS1 (`'well:planGeometry'` appended to `WP_VERIFIED_481`, which also moves its register count by one); 5.4/L1's file set gains `49-calc-wp-vlp.js` and `d17-sprint.test.js` | 5.0 moved the table: the one copy lives between the markers in wp-vlp, `wellperf-validate.js` evaluates that text (l. 40–47) and `methods-register` MR2 forbids a copy there. The register maps `pinned` **with** a test to `verified` (= `minCurvature`) but `pinned` **without** a test to `assumption`, so `planGeometry` needs its `test`. DS1 pins the Well Performance verified set exactly. The gate lists kind `well` rows passively (l. 261), so the three rows need no gate code. The register marks only `well.minCurvature` as a default (`_wpDefaults`), so `planGeometry` reads `isDefault:false` — accepted (a plan applies only when the user adopts it); no edit to 49-calc-methods.js. A runtime push from wp-plan instead would break MR2's one-row-per-table-row count |
| W0-C2 | §3.1 card markup "UI ids use the prefix `wpl_`", §3.3 actions | ids and actions `wpl_*` | non-scalar controls and action names `wpv_pl_*` (`wpv_pl_tpl_bh`, `_tpl_s`, `_design`, `_adopt`, `_undo`, `_cmp`, `_scan`, `_3d`, `_csv`, `_datum_keep`); model scalars stay `wp_pl_*` (the generic `wp_` path: a change runs `calcWellPerf()` like every `wp_*` control, and the host autosaves it to `wts_page_wellperf`); model-backed `wpv_pl_*` controls sit in a `data-no-persist` container (the other half of 5.3 W0-C1), so the page autosave stays as before; `_ext('change', t)` calls **every** extension for every `wpv_*` control, so `plan.change` / `input` must ignore ids that are not `wpv_pl_*` | `wpl_` is taken: the B lab-match card owns `wpl_T`, `wpl_pb`, `wpl_rsbF`, `wpl_bobF`, `wpl_basis`, the page's change handler sends **any** `wpl_*` input to `_labInputsWrite()` and returns before anything else, and the help `notDocumented` rule `^wpl_` would hide 5.4 ids from the guide check. The page hands only `wpv_*` controls to an extension's `change()` / `input()` (the 5.3 W0-C1 finding, `wpv_wcd_*`). The integrator documents `wp_pl_*` / `wpv_pl_*` in the guide or lists them in `notDocumented` |
| W0-C3 | §8 adopt / undo journal call, fixture `AUDIT` (text unchanged) | `append({kind:'well', text, well, n, hash16, prevHash16})` | `append({kind:'well', route:'wellperf', text:"Well '<name>' (<id>): survey replaced by plan <hash8> (<n> stations)"})` (undo: "… survey restored <hash8>"), default journal (`'job'` and `'project'` are the one key `wts_audit_journal`, 5.5 W0-C3); looked up at call time and never failing the action (absent / NOT_BUILT / a refusal ignored — the 29-multiwell `_journal` pattern) | `WTS_audit.append` stores only `seq, at, kind, route, text (≤ 200 characters), prev, hash` (PS6); extra fields are dropped silently |
| W0-C4 | §3.5 `M.plan` "null without the key"; §9 wp-plan-identity "`M.plan` null" | `M.plan = null` always | `M.plan` **present only when the record has `plan`** (as `M.dyn`, `M.integrity`, `M.wcd`); `validate()` adds no `plan` key to a record without one; readers test `M.plan`; `resHtml()` returns `''` when it is absent; `M.planOpts` from `DEFAULTS.planOpts` as planned | lead choice on the shipped precedent of the object keys added after v1 (`dyn`, `integrity`, `wcd`; WCD-ID-1 asserts `!/"wcd"/.test(read())`) — `empty()`'s own `lab` / `pump` are `null`, but those are v1 keys; a record without `plan` then reads deep-equal except `planOpts`. A search for `Object.keys(…)` forms found no test or frozen fixture pinning the key lists of `TABLE_KEYS`, `SCALARS`, `DEFAULTS` or `M` (the full `read()` shape is left to L1's identity run, wp-plan-identity); `wcd-page` WCP5 pins `wcd` right after `integrity`, which `plan` appended after `wcd` keeps |
| W0-C5 | §3.5 schematic `o.targets`, §7 L2 edits of 49-calc-wellperf.js | `o.targets` reaches the schematic | L2 also adds **one** `_ext('targets')` line beside `_ext('marks').forEach(…)` in the schematic options (concatenating into `o.targets` only when an extension returns targets; absent → the SVG is byte-identical) | the page passes only extension `marks` into `WTS_wp_view.schematic`; nothing carries targets from an extension |
| W0-C6 | §1 59-prism-dfit-ui row "`_clampInputs` (56: …)" | `_clampInputs` in 56 | `_clampInputs` is in **59** (l. 129); the survey range `R(0, 2000, …)` (rows) is in 56's input table — the 2,000-row cap (`DFIT_SURVEY_CAP`) stands | anchor only; no contract change |
| W0-C7 | §7 lane rule "L2 … calls only the frozen §3.2 / §3.5 API, which the lead stubs at Wave 0" | the lead stubs the §3.5 additions too | the lead stubs only the three new namespaces; `WTS_wellbore.mc`, `WTS_wp_model.toDfitSurvey` / `plan` key / `wp_pl_*` and `WTS_wp_view` `pointXY` / `equalScale` / `o.targets` stay in their lanes' files (48 / wp-model = L1, wp-view = L2). While L1 is unmerged, L2's tests use a lane-owned contract double through `sourceOverrides` (the 5.3 `_v53-hyd-double.js` rule: override only while the shipped file is the stub, assert only frozen fields and fixture values, so the same tests run on L1's engine after the merge). The double must cover the **model side** too, not only the wp-plan stub: the shipped `WTS_wp_model.write({plan})` answers `NO_KEYS` (`plan` is not in `TABLE_KEYS` yet) and `validate()` drops the key | a Wave-0 edit of lane files would create merge conflicts in the files the lanes own (§7); the 5.3 precedent |

Re-checks of §1 on the 5.5 tree:

| Anchor | Result |
|---|---|
| `48-calc-wellbore.js` | **Pass.** `surveyMC(rows)` as §1 (stations with `md, inc, azi, tvd, n, e, dep, hd, dogleg, dls`, `at(md)`, `tdMd`, `maxInc`, `maxDls`, `warnings`); the surface tie-in `[0, 0, azi]` is prepended when the first row is below 0 ft, with `SURVEY_TIE_IN` (info) only when that row is inclined (PL-F6 naive list); `_mcTan`, `_mcDogleg`, `_mcArc`, `_mcAngles` private with the §3.5 signatures; no `mc` export yet; namespace merge `G.WTS_wellbore = G.WTS_wellbore || {}`, `W.version '3.4a-1'` |
| `49-calc-wp-well.js` | **Pass.** `build(well, o)`, `survey:{kind, tdMd, maxInc, maxDls, aziKnown, vsAzi}`, `kind 'vertical'` with info `NO_SURVEY`, `HIGH_DLS = 10`, `schematic(W, R, o)` (the third argument is new since 4.7, additive) |
| `49-calc-wp-model.js` | **Pass with W0-C4.** `TABLE_KEYS` ends `… dyn, integrity, wcd` (comment "5.4 'plan' follows"); `MAX_SURVEY 2000`, `decimate()`, `dfitTests()`, `fromDfit()`; `wp_datum` → `well.datum` (RKB / GL / MSL), `wp_datumOff` → `well.datumOffset_ft` — still read by no engine (PS7 scans every source file); `write()` stores the validated record (scalars are page values), so `planOpts` defaults never reach the stored bytes |
| `49-calc-wellperf.js` | **Pass with W0-C2 / C5.** Step ③ ends with the Flow segments card and `</section>`; `_ext('stepHtml', n)` exists for n = 1 (5.0), 4, 5; `_exts()` sorts the extension keys (`plan` after `integrity`); the hooks called are `act, change, comp, csv, handle, input, marks, notes, render, resHtml, reset, resize, stepHtml, studies, sysPlot, trPlot`; the `wts:wellperf-model-changed` listener re-solves and re-renders only `geo` / `hlayers` |
| `49-calc-wp-view.js` | **Pass.** Handle kinds `point`, `railY`, `railX`, `pointX`, `lineX`; `_handleValue` returns a scalar; no `pointXY` / `equalScale`; schematic mark kinds incl. `tick`, `esp`, `mandrel`; `o.deviation` draws KOP and horizontal brackets |
| `49-calc-wp-batch.js` | **Pass.** `sources(o)` (injected `o.wells` for tests), `readWell(src, o)`; a parked well through `WTS_wells.captureWell`, which reads the blob from localStorage or, after the 5.0 migration, from the `WTS_store` mirror (`getSync('well/<id>')`) — PS5 reads a parked well's survey in both modes |
| `29-multiwell.js` (5.5) | **Pass.** `siblings(id)` = the other wells of the pad (or of the field for a well placed directly in a field), `list()` entries carry `parent` and the `pad` / `field` **names** only when set, `tree()`; 5.4 reads them at call time (P-O5: scan the active well's siblings, all wells with `wp_pl_allWells` or when there is no pad) |
| `32-wts-3d.js` | **Pass.** `WTS_3d.isSupported`, `loadThree`, `loadInfo` (read only) |
| `59-prism-dfit-ui.js` | **Pass with W0-C6.** Survey card textarea `#prism_dfit_survey` "Survey (MD TVD per line, ft)", `_btn('prism_dfit_survey_apply', 'Apply survey', 'survey')`, action `survey` → parse → `_clampInputs` → `T.inputs.survey`, `logEntry(T, 'inputs.survey', …)`, `prism:dfit-updated` |
| `wellperf-validate.js` | **Corrected (W0-C1).** Table vocabulary `pinned` / `pending` / `verified` / `format`; `{kind:'well', key:'minCurvature', status:'pinned', …, test:"wellperf-well.test.js WW1"}` lives in wp-vlp |
| 5.0 `WTS_methods` | **Pass with W0-C1.** R-M1 collects `WTS_wp_vlp.METHOD_TABLE` at read time; `methods-register` MR2 already probes an appended pinned `planGeometry` row ("the 5.4 append rule") |
| 5.0 / 5.5 `WTS_audit` | **Pass with W0-C3.** `KINDS` includes `well` (5.5), `append(entry, opts)`, `opts.journal` → the one job journal |
| 5.2 `loads` reads the survey DLS (§2 item 9) | **Pass (run, PS4).** `loads()` builds the well with `WTS_wp_well.build` and takes the DLS of the station interval at each point (`_dlsAt`); a build-hold survey written through `WTS_wp_model.write` (what adopt does) gives σ_b = 4,581.49 psi on the 7" production casing in the build only (DLS 3), `BENDING_ON`; the fixture's vertical well has none. 5.4 edits no 5.2 file (XR-2) |

Help budget (P-O1; measured on the 5.5 tip; no cap changed at Wave 0):
- Headroom: text 402,978 B raw of the 402.98 kB `SUM_CAP` (**2 B left**), 139,917 B gzip of 139.92 kB (3 B left); per file production 69,469 / 69,470
  (1 left), start 25,432 / 25,440 (8 left).
- Need, measured on a draft written to the §12 scope (a "Well path plan" part in the wellperf guide, 1,602 B; the task "Plan a deviated well", 420 B;
  inserted into copies of the two files and measured with the cap test's own `stripSelfTest` + gzip level 9): **+2,027 B raw / +790 B gzip**
  (production +1,605, start +422) — inside the plan's ≈ 2.4 kB / 1.0 kB. Images: 0 B (227 shots, 8,211,530 B of 8.27 MB).
- Two limits P-O1 does not name, flagged for the integrator (same owner decision, raise by the measured need): the **wellperf serialised guide cap**
  (`GUIDE_CAP_KB.wellperf` 23.9 kB; 24,459 B used, 14 B left; the draft adds 1,597 B → ≈ 26,056 B) and the **task count** (21 of the 10–21 limit in
  `help-content.test.js`; the new task makes 22).
- Shots that may go stale for their fingerprint once L2's card renders its summary line on step ③ (the stub renders nothing): any wellperf shot of
  step ③; no shot is planned.

Gates at Wave 0 (one process at a time, 4096 MB; help-content 6144 MB):
- `node --check` of the extracted main script; smoke **367 / 367** (the 5.0 stub warning lists the three 5.4 stubs); `rebuild-check.js` ok.
- `accept-test --sources`: wp-plan-shapes 7 / 7, v5-shapes 11 / 11, v5-names 1 / 1; regressions calc-registry 6, methods-register 6, d17-sprint 4,
  wcd-page 5, wellperf-identity 10, wellperf-v5 7, wellperf-page 14, v5-review 6, help-content 8 — all green; wp-plan-shapes and v5-shapes also
  green with `--html`. `int-v5` 4 / 5: IV1 ("no Wave-0 stub left") is **red by design** until both 5.4 lanes merge (release gate).
- Hash pins: V5S1 (5.0), V5S6 (5.1), V5S8 (5.2), V5S9 (5.3), V5S10 (5.5) unchanged; V5S11 (5.4) new; `git diff --name-only e079fc7` lists no file
  under `tests/_wp-v42/`, `tests/_wts-*`, `tests/_v5-l*`, `tests/_v5x-*`, `tests/_v53-frozen/`, `tests/_v55-frozen/` or the other frozen fixtures.
- Not run at Wave 0 (lane / integrator gates): the full `accept-test --html --integration`, `wellperf-validate`, `welldyn-validate`,
  `dfit-validate --quick / --perf`, `help-shots --check`, `gui-sweep`, `ux-layout-check`, `wts3d-test`, `wts-calc-golden`, `wts-sim-perf`, server
  tests (no server change); budgets (§10) are the lanes' to measure.

##### 5.4/L1 — Engine, model (lane, 2026-12-11, branch `v54/L1` from `v54/w0`)

Built as planned (§3.1, §3.2, §3.5 L1 part, §4, §5, §6, §7 L1 row with W0-C1 … C4); P-O1 … P-O10 at their defaults; fixture `v5x-54-1` untouched
(PS1 / V5S11 green). Files: `48-calc-wellbore.js`, `49-calc-wp-model.js`, `49-calc-wp-vlp.js`, `49-calc-wp-plan.js` (replaces the Wave-0 stub),
`wellperf-validate.js`, `tests/d17-sprint.test.js`, new tests `wp-plan-engine` (PE1–PE14), `wp-plan-unc` (PU1–PU9), `wp-plan-model` (PM1–PM6),
`wp-plan-integrity` (PI1–PI3); `wp-plan-shapes` (Wave 0) passes in its built branch. No page, view, 3D or 59 edit (L2).
- **`48-calc-wellbore.js`**: `W.mc = {tan, dogleg, arc, angles}` = the four private helpers, the same function objects `surveyMC` uses; `W.version`
  unchanged. dfit-wellbore 29 / 29, dfit-ui 20 / 20, dfit-integration 17 / 17.
- **`49-calc-wp-plan.js`** (`WTS_wp_plan` 1.0.0, leaves `__V5_STUBS`): the eleven §3.2 functions, `templates.buildHold / sWell`, `METHODS` (exactly the
  three D17 rows), plus three helpers `reference(M, o)` (the plan or survey of a model as a separation track), `datumCheck(M)` (rule V1 on the live
  datum) and `planOptions(M)` (M.planOpts with the defaults for blanks). Every minimum-curvature step uses `WTS_wellbore.mc`; the rows of a design are
  evaluated by `WTS_wellbore.surveyMC` (`D.mc`), so leg ends, the target check and the adopted survey share one geometry. Check severities: `'error'`
  (✗: `TARGET_MISSED`, `TARGET_INSIDE_TURN`, `NOT_IN_PLANE`, `TVD_UNREACHED`, `TIE_BELOW_SURVEY`) / `'warn'` (⚠: `DLS_OVER`, `DLS_EQUIP`); a failing leg
  stops the design (`ok:false`, `code`, partial legs / rows), and **any ✗ check makes the design `ok:false`** (a missed target included), so
  `adoptRows` refuses it (`PLAN_NOT_OK`) — the card shows the checks; it cannot adopt a plan with a ✗. A constant-toolface arc is designed in
  sub-arcs of ≤ 90° (each piece's dogleg comes from its end tangents, so a turn of 180° or more stays exact; `LARGE_TURN` note); a `toTarget` whose
  solution needs a turn above 180° (target behind the start) is refused with `TARGET_MISSED` ✗ "lies behind the start" (PE14). One queue push
  `wp.dlsLimits` (assumption, `isDefault:true`).
- **Numbers against the fixture** (closed form / through surveyMC of the designed rows): PL-F1 EOB 2,816.384 / 2,791.749 / 171.844, TD 9,638.469 MD,
  TVD 9,000.000, hit 3e-11 ft; PL-F2 deltas 97.7975 / 13.9206 / 15.4122 (curve leg by end angles: 100.000 ft at 4.12922); PL-F3 EOB 2,500.907 /
  2,469.391 / 215.110, SOD 7,267.131 / 6,788.261 / 2,231.112, TD 8,518.265 / 8,000.000 / 2,500.000, DLS 2.5 / 0 / 2.0; PL-F4 curve 381.322 ft,
  toolface 50.470°, EOC 41.2537° / 62.9222° at (125.378, 180.416, 310.290), hold to (800, 1,500, 2,000); PL-F5 dlsMin 16.852, R_max 340; PL-F6 tie
  1,954.930 / 255.873, end 2,820.955 / 755.873; PL-U1 σ 1.0000 / 9.3989 / 3.4907, 2σ east 18.7978; PL-SF 1.4324 / 2.3873 (SF3 the same with
  `UNC_FROM_REF`); PL-B1 4,581.49 psi on the 7" casing in the adopted build (5.2 loads) and 6,272.28 psi for 2-7/8" at 10 °/100 ft.
- **Extra cases beyond the fixture** (closed forms written in the tests): S-well from an inclined in-plane start with incEnd 20° (PE9, hit ±0.001,
  hold θ and L = solveTangent2), hold to TVD after a 60° build (PE7), constant toolface 90° from 40° / 10° against the hand rotation (PE8), the
  closest approach against a 0.1 ft brute-force scan on a curved offset (PU4, ≤ 0.01 ft), rule V1 with RKB 100 ft / GL 20 ft elevations (PU7).
- **Budgets** (built HTML, vm harness): design of 20 legs 0.25 ms (≤ 5 ms); separation of 20 wells × 150 stations 32 ms median (≤ 50 ms;
  PU8 fails only above 2 × the budget, the rule of the repo's `--time` gates, since the vm and a parallel process vary 32–47 ms).
- **Gates**: smoke 367 / 367 (the 5.4 `WTS_wp_plan` check now in its built branch; `__V5_STUBS` = the two L2 stubs); `node --check` of the extracted
  script; `rebuild-check` ok; Round 9 rebuilt (LF checkout), www synced. `wellperf-validate --html --gate --check --time`: D17 PASS (planGeometry
  verified / pinned, posUncertainty and separationFactor provisional / pending), **63 / 63** checks with X-PL1 (worst 6.6e-4 ft against the fixture's
  rounded values, tol 0.01), every E budget ok (3 "ms over cap" rows as before, not `--strict`). `accept-test --sources`, file by file, 87 files
  (wellperf-*, wp-*, integ-*, wcd-*, welldyn-*, methods-register, d17-sprint, v5-shapes, v5-names, v5x-5*, int-v51 / v52, calc-registry, dfit-wellbore
  / -shapes, wells-*): all green except `int-v5` IV1 (`__V5_STUBS` still lists `WTS_wp_plan3d`, `WTS_wellperf_ext.plan` — red by design until L2
  merges). The new files and the touched ones also pass with `--html`. Each new test fails on the Wave-0 tree (the stub engine, no `plan` key).
  Consumers of the register / model / wellbore exports, `--html --integration` file by file: acct-admin, acct-insight, async-identity, autoreport,
  dfit-closure / -designer / -leakoff / -preclosure / -triage / -ui / -integration, explain, hydr-circ / -rheology, prism-design / -matbal /
  -rtatc, runsnap, safety-f481, testcost-engine, testlog-engine / -handoff, uncert-engine, units-f47, v53-shapes, wk-dynamic, wk-v53, shell-v5,
  report-v5, calcapi-engine / -batch, verify, wellperf-page, wellperf-identity, wcd-page, methods-register, d17-sprint, help-content (6144 MB) —
  all green. `welldyn-validate --html --gate` ok (D17 PASS); `dfit-validate --quick` ok (replay / spread / multiStart; the quick-set target line as
  before). Not run in the lane: `dfit-validate --perf` (48 changed only by an additive export, no code path changed), the full `accept-test --html
  --integration`, `help-shots --check`, gui-sweep (integrator).
- **Deviations / records:**
  - **M.planOpts only with a plan** (extends W0-C4): `integ-identity` ID2 (5.2, not a lane file) pins the hash of the **whole** `read()` of a record
    without plan, so `planOpts` is not in `_defaults()`; `read()` adds `M.planOpts` (the defaults, then the `wp_pl_*` scalars) only when the record has
    a plan or a `wp_pl_*` scalar with a value is stored (PM6: the live page without a plan has neither). A model without the planner therefore reads byte-identically (not "except planOpts" as §9 wp-plan-identity
    says — L2's identity test should assert `!('planOpts' in M)`); `DEFAULTS.planOpts` carries the defaults; engines use `WTS_wp_plan.planOptions(M)`.
  - **Rule V1 split**: `validate()` never sees the page scalars, so `_planClean` checks only the record (`datumAt` MSL with a slot elevation ≠ 0 →
    `DATUM_MISMATCH` warning, plan kept); the live-datum checks (`DATUM_MISMATCH` against `wp_datum`, `NO_DATUM`, `DATUM_CHANGED`) are
    `WTS_wp_plan.datumCheck(M)`, used by `offsets()` and `reference()` and available to the card. `datumAt` reads `null` when not recorded (no check).
  - **The cleaner is exported** as `WTS_wp_model.planClean(plan) → {rec, warnings}` (plus `PLAN_CAP`); `_planClean` in the text is this function.
    Its caps (20 legs, 10 targets, ids ≤ 16 and labels ≤ 40 characters) keep the largest plan near 4 kB, so `PLAN_TOO_BIG` (16 kB) is a guard only
    (PM2 measures the largest plan).
  - **Adopted rows** are rounded to 0.001 ft / 0.0001° (the fixture's rounded-rows rule); the closed-form EOB MD 2,816.38446 rounds to 2,816.384,
    while the fixture key row carries 2,816.385 — both inside ±0.001 ft; the rounded rows move the TD by < 0.01 ft. `adoptRows` refuses a design
    with `ok:false` (`PLAN_NOT_OK`) and returns `hash16` (two 32-bit FNV / djb hashes of the rows) and `planFromIdx`.
  - **Vertical plan rows** carry the azimuth of the next inclined row (the fixture key rows `[0, 0, 45]`); minimum curvature ignores it.
  - **`doglegAt`** reads an MD·Inc·Azi survey with `WTS_wellbore.surveyMC` (the stations `WTS_wp_well` would build — the well builder refuses a
    model without strings); an MD·TVD survey through `WTS_wp_well.build` with a placeholder casing when the model has none; with no survey the
    designed plan (`source:'plan'`); the interval convention (md_{k−1}, md_k] of 5.2's `_dlsAt`. `bendingAt` OD order: argument, `wp_pl_od`, the
    deepest tubing string. The engine text holds no copy of 218.166 (PI3).
  - **`offsets()`** depth of a vertical offset = the deepest of the designed plan **TVD** (not MD: the offset is a vertical line), the string
    bottoms and the mid-perforations; scope: `o.siblings` (tests), else `WTS_wells.siblings(ref)` when the active well has a pad or field (5.5),
    else every well; `allWells` takes every well. A well whose inputs cannot be read is excluded as `NO_INPUTS`. `separation()` returns excluded
    entries as rows `{id, name, excluded, reason}`, `verdict` 'fail' | 'warn' | 'ok' | null, `label` "screening, not an anti-collision approval";
    a ladder row where r_ref + r_off = 0 (both at an exact surface position with σ_s 0) has no SF.
  - **The task text said "every method provisional"**: the frozen fixture, PS2 and the smoke check pin `planGeometry` **pinned** (closed-form
    geometry, the `minCurvature` precedent; register `verified` with its test `wp-plan-engine.test.js PE1`); `posUncertainty` and `separationFactor`
    are pending → provisional, off by default, never defaults (D17). The fixture wins.
  - `wellperf-validate.js` prints a space after five-character check ids (X-PL1); no test pins the check count (now 63).

##### Lane 5.4/L2 — Page, view, 3D, feeds (2026-12-11, branch `v54/L2` from `v54/w0`)

Owner decisions at their defaults (P-O1 … P-O10; P-O6 3D on both platforms, P-O9 °/30 m on the card only). Built against the frozen §3.2 / §3.5
API only. 5.4/L1 is not merged on this branch, so every L2 test runs on the lane contract double `tests/_v54-plan-double.js` (W0-C7, the 5.3
`_v53-hyd-double.js` rule): it replaces `49-calc-wp-plan.js` only while that file is the Wave-0 stub and patches the shipped `49-calc-wp-model.js`
text (six additive anchored edits: `'plan'` appended to `TABLE_KEYS`, `wp_pl_*` → `planOpts.*`, `DEFAULTS.planOpts`, an object `plan` ≤ 16 kB kept
by `validate()`, `M.plan` only with the key (W0-C4), `toDfitSurvey`) only while the shipped model has no `'plan'`; after the L1 merge
`overrides()` returns nothing and the same tests run on L1's files. The double's geometry is the plan's closed forms on the shipped
`WTS_wellbore.surveyMC` and reproduces PL-F1 (EOB 2,816.384 / 2,791.749, TD 9,638.469 / 9,000.000), PL-F3 (EOB 2,500.907 / 2,469.391 / 215.110,
SOD 7,267.131 / 6,788.261 / 2,231.112, TD 8,518.265), PL-F4 (curve 381.322 ft, toolface 50.470°, EOC 41.2537° / 62.9222° at 125.378 / 180.416 /
310.290) and PL-F6 (tie 1,954.930 / 255.873, end 2,820.955 / 755.873) to the fixture tolerances; its offsets / separation are centre-to-centre only
and `uncertainty` answers `DOUBLE` (no L1 arithmetic is claimed).

Delivered (§7 L2 row):
- `49-calc-wp-planui.js` — `WTS_wellperf_ext.plan`: the no-plan card (`.rp-skip`, `data-no-persist`, summary + two template buttons, no id'd
  control); with a plan the `wp_pl_*` scalars (outside `data-no-persist`, autosaved by the page; `wp_pl_step` / `wp_pl_od` tagged `length` /
  `lengthSmall` through `WTS_units.tagInput`), the tie-in / slot / datum-elevation / targets / legs / uncertainty editors (`wpv_pl_*`, inside
  `data-no-persist`, one edited field → `WTS_wp_model.write({plan})`), the actions of §3.3 (+ `wpv_pl_tgt_add` / `_tgt_del` / `_leg_add` /
  `_leg_del` / `_clear` / `_tab`), the views Plan · Vertical section · DLS · Ladder (after a scan) · 3D on one canvas (`equalScale`, a `pointXY`
  handle per target; a drag re-designs in memory on `move` and writes once on `end`; the section drag keeps the target's azimuth from the slot),
  the rbox "Well path plan" in `#wp_res` (mounted before `#wp_valid` like the 5.3 WCD box; TD, maximum DLS (+ °/30 m in Metric), VS azimuth,
  tie-in, legs, targets, checks with ✓ / ⚠ / ✗, datum lines, the survey chip, the comparison, the offset scan), adopt (PLAN_SHORT over string
  bottoms, restrictions, perforations, gas-lift valves, packer, pump; confirm when a survey exists or the plan is short; one
  `write({survey, plan})` with `plan.adopted {at, hash16, n, prevHash16}` — hash16 = `PRiSM_autoInterp.hash16` of the survey as `validate()`
  stores it, so the chip reads "survey = plan" right after; `WTS_audit.append({kind:'well', route:'wellperf', text})` with the W0-C3 text, the
  well name shortened so the hash stays inside 200 characters), Undo (in memory; restores the rows bit for bit, journal "… survey restored
  <hash8>"), Compare (max 3-D distance of the survey stations to the plan polyline), Scan (`offsets()` → `separation()`), Keep targets in place,
  CSV (Quantity / Number / Unit rows + the station table), `marks()` (EOB / SOD / EOD `tick` only while the survey is the adopted plan),
  `targets()` (W0-C5 hook), `notes()`, `reset()`, `resize()`.
- `49-calc-wp-plan3d.js` — `WTS_wp_plan3d.mount`: the orthographic 2D fallback drawn synchronously (orbit drag, wheel / + / − zoom, double click /
  0 / Home reset), upgraded to WebGL when `WTS_3d.isSupported()` and `loadThree()` resolves (lines + target spheres, orthographic camera; the
  WebGL canvas replaces the fallback); one `requestAnimationFrame` per input burst, none when idle; `dispose()` cancels a pending frame, frees the
  renderer (+ `forceContextLoss`), geometries and materials and removes the canvas; a dispose before the loader resolves creates no renderer;
  `canvas.__h2oilSnapshot()`.
- `49-calc-wellperf.js` — the three sanctioned one-liners: `_ext('stepHtml', 3).join('')` before the step ③ `</section>`, `_ext('targets')` beside
  `_ext('marks')` (W0-C5), and `'survey'` in the `wts:wellperf-model-changed` rule (`_renderTable('survey')` + `_renderSvMode()` unless the survey
  table is being edited); plus one data line (L2-D11) `wp_pl_step: 'length', wp_pl_od: 'lengthSmall'` in the page `UNITS` map.
- `49-calc-wp-view.js` — `pointXY` (draw like `point`, `_handleValue` → `{x, y}` with per-axis step / min / max, `_emitHandle` sets `h.x` /
  `h.value`, the move test, the end value, keyboard: arrows → y, Shift + arrows → x, Enter commits `{x, y}`), `spec.equalScale` (`_equal()` refits
  both ranges about their centres from the laid-out plot size on every draw, so it holds after a zoom, a pan and under the drag axis lock),
  `o.targets` in `schematic` (section + plan view; extents include them only when present).
- `59-prism-dfit-ui.js` — one button "From the well model (MD / TVD below <datum>)" beside "Apply survey" and its action `surveyFromModel`
  (fills the textarea with point-decimal MD / TVD rows from `WTS_wp_model.toDfitSurvey()` and runs the existing `survey` action; the status names
  the datum and that it is not converted).
- Tests (30, each red on the base — run with the five v54/w0 lane files swapped back: 27 / 27 FAIL for VX / PG1–PG10 / P3D / FD / PI; PG11–PG13
  red on the lane's own previous commit d74c29a, the three review fixes below; green after): `wp-view-xy` VX1–VX4, `wp-plan-page` PG1–PG13,
  `wp-plan-3d` P3D1–P3D5, `wp-plan-feed` FD1–FD5, `wp-plan-identity` PI1–PI3.

Numbers against the fixture (through the page / feeds, double engine): PG3 TD 9,638.47 ft MD / 9,000.000 ft TVD (PL-F1 ±0.001), max DLS 3, DLS_OVER
2,000–2,816 ft at `wp_pl_dlsMax` 2.5 (= `F1.dlsMax25`); FD1 the solve's well build after adopting: TVD 9,000 ft at the plan TD and 2,791.749 ft at
EOB (±0.01 ft), max DLS 3; FD4 `bendingAt` 7" in the build = 4,581.49 psi = `WTS_wp_integrity.bendingStress(7, 3)` (PL-B1); PG7 compare 0 ft after
adopting; scan 100 ft centre-to-centre to a vertical offset 100 ft east (the PL-SF geometry; SF itself is L1's arithmetic); PG9 Metric TD 2,938 m
MD (9,638.47 × 0.3048) and DLS 3 °/100 ft = 2.95 °/30 m.

Deviations and decisions (the shipped code wins; record for the integrator and L1):
- L2-D1 **Card with the engine stub.** `stepHtml(3)` / `resHtml()` return nothing while `WTS_wp_plan` is `NOT_BUILT` (the 5.3 wcdui `_C()`
  precedent), so this branch's built HTML renders no card; the help shots / guide sync stay as they are until the L1 merge.
- L2-D2 **`separation(ref, offsets, o)` / `offsets(o)` shapes** — §3.2 does not freeze the argument shapes. L2 calls `offsets({wells, allWells})`
  and reads `{ok, wells:[{id, name, kind, pts:[{md, n, e, tvd}], unc, slot}], excluded:[{id, name, code}]}`, then `separation({pts:[{md, n, e, tvd}]
  (N / E from the project grid = slot + station), slot, datum, unc}, offsets.wells, {unc, k, sfWarn})` and reads the §3.2 row fields (`ccMin_ft`,
  `sfMin`, `atMd`, `offMd`, `ladder`, `uncFrom`). L1 to match, or the integrator adapts `_scan()` in planui (one function). `o.wells` is injected
  only by tests (`WTS_wellperf_ext.plan._test.wells`), like `WTS_wp_batch.sources(o)`.
- L2-D3 **3D dispose on a route change.** The host has no leave hook and the page none for a step change: planui disposes on a step button other
  than ③ (one document click listener), a tab switch, `reset()` (well switch / project open), every remount and the next `mount()`; after a plain
  route change the GL context is freed at the next of these (no frame runs meanwhile — rendering is on input only).
- L2-D4 **Undo is in memory** (rows + hash), cleared by `reset()`, so it is lost on a reload or a well switch (stated in the confirm text).
- L2-D5 **Keep targets in place** shifts each target TVD by `datumOffset_ft(new) − datumOffset_ft(datumAt)` (the "entered elevation
  difference"; `wp_datumOff` keeps no other meaning, §2 item 14) and rewrites `datumAt`. *(Extended at the integration review, I-11: after a change of the datum type the shift is Z_d(new) − Z_d(old) — z = TVD − Z_d kept, rule V1 — with both elevations asked for (the old one offered from the slot; MSL is 0) and the new one written to the slot; with no answer the targets stay and the warning stays.)*
- L2-D6 **marks()** shows EOB / SOD / EOD only while the survey is the adopted plan (chip "survey = plan"): on another survey the planned MDs
  would mark the wrong path. Targets are shown whenever a plan exists.
- L2-D7 **Extra action names** beyond §3.3: `wpv_pl_tgt_add`, `wpv_pl_tgt_del`, `wpv_pl_leg_add`, `wpv_pl_leg_del`, `wpv_pl_clear`, `wpv_pl_tab`
  (the editors need them; all `wpv_pl_*`, W0-C2).
- L2-D8 **wp-view-xy VX4 identity** uses SHA-256 pins of the canvas operations, handle values and schematic SVG recorded by running the same
  scenario on the v54/w0 `49-calc-wp-view.js` (CI checks out one commit, so the old file cannot be loaded there); the schematic's clip-path
  counter is normalised for the second call.
- L2-D9 **Test counts** 27 against the plan's ≈ 32 for these five files: wp-plan-identity has 3 (the plan's `read()` / `write()` byte identity and
  `surveyMC` / DFIT `column` after the `mc` export are L1's model / engine identity, in `wp-plan-model` / `wp-plan-shapes` / L1's run of
  wp-plan-identity after the merge); feed has 5 (the `fromDfit(toDfitSurvey)` round trip is L1's `wp-plan-model`).
- L2-D10 **59 button only with `toDfitSurvey`** (like the card): on this branch the DFIT survey card is unchanged (dfit-ui 21 / 21,
  dfit-integration 17 / 17 green, also with the model patch applied in place, i.e. as after the L1 merge).
- L2-D11 **`wp_pl_step` / `wp_pl_od` tagged in the page `UNITS` map** (one data line in 49-calc-wellperf.js, the B WP25 `wp_gld_*` precedent): the
  page tags only its `UNITS` ids before the host restore and calls no extension hook in between, so a tag from the extension came too late (a
  Metric reload read 30.48 as 30.48 ft — PG13). The card renders these two in canonical ft / in and `tagInput` shows them once.
- L2-D12 **Self-review fixes** (lane review before hand-off): a keyboard nudge of a target is committed at once (a blur sends no `end`; before, the
  card stopped re-designing — PG11); `stepHtml` / `render` dispose a 3D view whose host a page render replaced (PG12); severity ✗ / ⚠ also from
  the check code (§8 list), EOB / SOD / EOD from the inclination trend of each leg (not from `type === 'curve'`), and `adoptRows` may answer an
  array or `{rows}` — so the page does not rely on double-chosen shapes beyond L2-D2.
- `ios-app/ios-additions/ios-styles.css`: no edit needed (no `position:fixed` element).

Gates (one process at a time, 4096 MB; help-content 6144, help-shots --check 8192):
- smoke 367 / 367; `node --check` of the extracted main script; `rebuild-check.js` ok (Rounds 8 and 9 rebuilt, LF checkout, www synced).
- New files `--sources` and `--html`: wp-view-xy 4 / 4, wp-plan-page 13 / 13, wp-plan-3d 5 / 5, wp-plan-feed 5 / 5, wp-plan-identity 3 / 3.
- Source-scan and format tests `--html`: acct-ios 10, acct-lswrite-scan 2, acct-thirdparty 4, privacy-analytics 6, wp7-ui 25, units-f47 12,
  fmt-f47 8, units-sweep 8, wellperf-names 1 — green.
- `wellperf-validate.js --html --gate --check --time`: D17 gate PASS, ok (14 s; the "ms over cap" rows as recorded since 4.6.1).
  `dfit-validate.js --quick`: replay / spread / multiStart ok, "targets missed" on the 12-case set and `--perf` analyseFast over its budget as
  recorded since 3.4a (59 changed in its UI only; engines untouched).
- Regressions `--sources --integration` (each file alone): every `wellperf-*` (43 files) green, wp-plan-shapes 7 / 7 (also `--html`), v5-shapes 11,
  v5-names 1, wcd-page 5, welldyn-page 24, welldyn-view 15, integ-page 5, integ-identity 3, dfit-ui 21, dfit-integration 17, dfit-hooks 14,
  calc-registry 6, methods-register 6, v5-review 6, help-page 11; with the L1 model patch written in place (simulating the merge) dfit-ui,
  dfit-integration, wellperf-identity, wellperf-page, wcd-page, wp-plan-feed, wp-plan-identity green too.
- `int-v5` IV1 red by design (the `WTS_wp_plan` stub stays until L1 merges; this lane removes the other two stubs).
- `help-content` 7 / 8: HELP content fails only on the `reviewedSrc` stamps of the prism and wellperf guides (59 and 49-calc-wellperf changed) —
  the integrator restamps with the 5.4 guide edit (P-O1; not a lane file). `build-user-guide --check`, `publish-site --check` ok;
  `help-shots --check` 227 / 227, 8,211,530 B (run alone at 8192 MB).
- Budgets: fallback first frame 3.5–7.3 ms for 21 lines × 151 stations in the harness and 4.8 ms in Chromium (≤ 100 ms); 3D in Chromium
  (/opt/pw-browsers, SwiftShader WebGL, the built HTML, three.js r170 served from ios-additions/libs through the simulator loader): first WebGL
  frame 108 ms including the load and hash check, cached 28 ms (≤ 1.5 s), snapshot a PNG data URL, nothing left in the host after dispose;
  design (20 legs) and separation (20 wells × 150 stations) are L1's engine budgets.
- Not run (integrator / L1): the full `accept-test --html --integration`, `welldyn-validate` (no Well Dynamics file changed), `wts3d-test`
  (32 read only), gui-sweep / ux-layout-check.


##### Integration (5.4, integrator, 2026-12-11, branch `v54/int` from `e079fc7`)

Merges `v54/w0`, `v54/L1`, `v54/L2` (`--no-ff`, this order); conflicts only in PROJECT-NOTES and this record (union). Every lane source and test file
equals its lane copy; the three Wave-0 stubs are replaced by the lane files. Round 8 (59) and Round 9 rebuilt, no host patch (X-D8: 5.4 adds none),
www synced, `rebuild-check` ok. Owner decisions P-O1 … P-O10 at their defaults.

Seam findings (L2 ran only on its contract double, W0-C7) and fixes:

| # | Finding | Fix |
|---|---|---|
| I-1 | L2-D2: L1's `offsets()` returns `{offsets:[…]}` with the exclusions inline (`excluded` code) and `separation(ref, offs, o)` needs the `reference(M)` track (`kind`, `rows` or `depth`, `slot`, `Zd`, `unc`) and `o.unc === true`; the card read `{wells, excluded}` and passed `{pts}` — the scan answered "the reference well has no path" | `_scan()` in 49-calc-wp-planui.js adapts to both shapes (L1 when `offsets` is an array, the double otherwise): `reference(M, {D})`, offsets split into tracks and exclusions, drawing points of each offset from `surveyMC` (or the slot line of a vertical well) in the reference datum, `NO_PATH` rows moved to the exclusion lines, the active well (SAME_WELL) not listed |
| I-2 | PG5 compared the adopted TD with the fixture at ±0.001 ft; L1 rounds the adopted rows (TD 9,638.469 vs 9,638.470) | PG5 uses the round-trip tolerance (±0.01 ft) |
| I-3 | PI3 expected `M.planOpts` on a no-plan model; L1 adds it only with a plan (integ-identity ID2) | PI3 asserts no key and reads the defaults through `WTS_wp_plan.planOptions(M)` |
| I-5 | the card's editors were never run on the real model cleaner: a slot N alone was dropped (the model keeps a slot only with N and E), a curve switched to end angles vanished until both were typed, a cleared hold length dropped the leg | the card fills a missing slot N / E with 0, starts the other end angle at the leg's designed end (toolface: the designed length), and refuses an edit the cleaner would drop ("Not saved: leg N is incomplete …"); int-v54 I54-5 |
| I-6 | the scan showed "centre-to-centre only" with no reason when uncertainty was on without coefficients | `S.scan.unc` follows the engine, UNC_INPUTS shown |
| I-7 | browser pass on the built HTML (1280 / 390 px, Metric): the legs table was stacked on phones, its settings column one character wide | `data-no-stack` (it scrolls sideways); no page or console error |
| I-4 | no seam test on the real engine | `int-v54.test.js` I54-1 … I54-4 (card → 5.2 loads σ_b 4,581.49 psi; scan SF 1.43 with UNC_FROM_REF and exclusions; a ✗ plan is not adopted; DATUM_MISMATCH / NO_DATUM) |
| I-8 | review: `separation()` took the closest approach only at the reference samples (every `step`): an exact crossing between two stations read 43.3 ft / SF 2.79 ✓ instead of ≈ 0 ✗ | the reference MD is refined too: golden-section (0.01 ft) around every local minimum of the coarse ladder, for the distance and (uncertainty on) the SF; a refined point is kept only when strictly lower and is added to the ladder (ccMin = ladder minimum still holds, PU4); int-v54r R1 (crossing < 0.1 ft, SF < 1; a curved pair = a 1 ft × 1 ft brute force over both MDs) |
| I-9 | review: Scan offset wells ran with this well at slot (0, 0) / Z_d 0 when it had no slot or no datum elevation (rule V1 excludes offsets for the same defects) | `_scan()` refuses NO_SLOT, NO_DATUM (RKB / GL without an elevation; MSL is Z_d 0), DATUM_MISMATCH and DATUM_CHANGED with ✗ and the reason, no Ladder tab; `reference()` unchanged (job() and the engine tests keep their contract); R4 |
| I-10 | review (a gap in §3.2, recorded as a deviation): an offset with no survey but a plan was screened as a vertical line (3,000 ft between two plans meeting at one point) | `offsets()` screens it on its designed plan (`D.rows`, kind 'mc', `source:'plan'`, as `reference()` does for this well); a plan that does not design is excluded `PLAN_NOT_OK`, not taken as vertical; every offset carries `source` survey / plan / vertical; legs-less plans (PU3, PU5, I54-2) stay vertical; the card marks such a well "(plan)" with an ℹ line; R2, R4 |
| I-11 | review: Keep targets in place moved nothing after a datum-type change (RKB → GL with the offset 0) but cleared the warning; slot.datumElev_ft kept the old datum | L2-D5 extended: the same type → the datumOffset_ft shift as before (PG8); another type → z = TVD − Z_d kept: shift Z_d(new) − Z_d(old) with Z_d(MSL) = 0; both elevations asked for (prompt; the old one offered from the slot, never taken silently — the user may already have set it to 0 as the ✗ line said), MSL not asked; the slot elevation rewritten in the same write; no slot or no answer → ⚠, no write, warning kept; while DATUM_CHANGED is pending the DATUM_MISMATCH texts point to Keep first; R5 |
| I-12 | review: TARGET_MISSED for a target behind the start carried the turn in degrees but the card printed it as a length | the check carries `kind:'turn'` (value in °) or `kind:'behind'` (the hold case); the card says "a turn of N° would be needed" / "lies behind the start of the leg"; the code stays TARGET_MISSED (frozen API); R3 |
| I-13 | review: after a unit switch with the card open the editor captions stayed in ft over metre values | the display system is part of the card signature (`_sigOf`), so a switch rebuilds the card; PG9 asserts the editor captions; R8 |
| I-14 | review: the plan CSV stayed in ft in Metric | lengths (TD rows, MD / TVD / N / E columns) in the display unit, DLS stays deg/100ft (P-O9); imperial bytes unchanged; R8 |
| I-15 | review: a ✗ DATUM_MISMATCH did not stop Use the plan as the survey (release note, help and CLAUDE.md say a plan with a ✗ is never adopted) | `_adopt()` refuses when the card's datum state has a ✗; R7 |
| I-16 | review: a blank datum offset showed DATUM_CHANGED on every new plan and Keep could not clear it (null vs 0) | the card compares offsets as the engine and the cleaner do (blank = 0); new plans store the cleaned offset; R6 |

Help (P-O1 default, raise by the measured need, no shots): part "Well path plan" in the wellperf guide and the task "Plan a deviated well"; raw
+2,079 B (405,057), gzip +806 B (140,723 after the shot re-take); SUM_CAP 405.06 kB, GZIP_CAP 140.73 kB, production 71.13 kB, start 25.86 kB.
Two limits that P-O1 does not name were raised by the measured need under the same default, **owner sign-off pending** (as O53-1): the wellperf
serialised guide cap 23.9 → 25.5 kB (26,107 B) and the task limit 10–21 → 10–22. `^wpv?_pl_` in the wellperf `notDocumented` (W0-C2). prism and
wellperf `reviewedSrc` restamped. releasenotes view shots re-taken (fingerprint; images 8,207,028 B).

Release: RELEASE_NOTES v5.4 (2026-12-11), versions 5.4 (label fallback, both MARKETING_VERSION, both VERSION_BASE). **Open for the owner:** 5.4
ships after 5.5, so once 5.5 has been uploaded to the App Store a 5.4 upload is refused (ITMS-90062); the store number is the owner's call.

Gates (built HTML, one heavy process at a time): smoke 367/367; accept-test --html --integration --workers 1 (6144 MB) 3274 unique, 3265 passed in
32.3 min (before I-5 … I-7; the touched files re-run green after them, 3275 unique), help-shots.test.js run split (8/8 at 6144 MB + `--check` alone at 8192 MB ok); wellperf-validate D17 PASS 63/63 (X-PL1 6.55e-4 ft);
welldyn-validate D17 PASS, G1–G7, 24/24; dfit-validate --quick ok, --perf ok except analyseFast 88.8 / 50 ms (recorded since 3.4a);
wts-calc-golden ok (2.89 / 2.96); wts-sim-perf pooled median 1.058 / 1.061 on two runs (machine noise as at 5.2 / 5.3 / 5.5, no simulator file changed); wts3d 147/149
(LF); help-shots / build-user-guide / publish-site --check ok; ux-layout-check --web ok (137); build-live + --check ok (306 files); no server change,
no DB migration, account block hash unchanged. GUI sweep: see PROJECT-NOTES 5.4.

After the review fixes I-8 … I-16 (int-v54r R1–R8): smoke 367/367; accept-test --html --integration --workers 1 (6144 MB) 3283 unique, 3274 passed
(33.7 min; again 35.0 min on the final build) + help-shots.test.js split 8/8 and --check ok; wellperf-validate D17 PASS 63/63; welldyn-validate D17 PASS, 24/24; dfit-validate --quick ok;
wts-calc-golden ok (2.91 / 2.74); wts-sim-perf FAIL as measured — pooled median 1.084 (both 1.610 > 1.6) and 1.070 on a re-run (gate 1.05; machine noise as at 5.2 / 5.3 / 5.5 and the first 5.4 run, no simulator file changed); help-shots / build-user-guide / publish-site
--check ok; perf-budget ok; build-live + --check ok (306 files).

---

### 5.5: "Test programme time & cost, well hierarchy, calculation API, explain panel" (implementation plan)

> **Assembler note (cross-release consistency, §3.0):** XR-4: 5.3 edits the `JOB_KEYS` line of `29-multiwell.js` before 5.5; the frozen copy `29-multiwell-v53.js` contains it. XR-6: `PRiSM_percentile` is the shared percentile from 5.5 on; 5.3 keeps its tested `_pct` copy. XR-11: kind `well` is also used by 5.4 for plan adopt / undo.

> Status: revised draft for owner review (2026-12-04, branch `v5/plan`). Nothing is built yet.
>
> **Builds on:**
> - the **shipped 5.0**. Its contracts in docs/V5-PLAN.md §3 are taken as given: L1 `WTS_testlog`, L3 `PRiSM_design`, L5 `WTS_methods`, L6 `WTS_store` / `PRiSM_runAsync`, L7 `WTS_audit` and the report model, L8 page status.
> - 5.1: `WTS_runSnap`, `WTS_xlsx`, `WTS_zip`.
>
> **Release order.** The default order is 5.1 → 5.2 → 5.3 → **5.5** → 5.4 (docs/WELL-DESIGN-PLAN.md §5 item 5).
> - 5.5 depends on 5.1–5.3 only where this plan names the dependency, and never on 5.4.
> - 5.4 may read and edit 5.5 files. Its draft reads a well's pad "at call time, no 5.5 file edit"; §5.5-3 C55-2 gives it `WTS_wells.siblings` and the `pad` field for that.
> - Anything 5.5 needs that 5.0–5.3 did not freeze is a named Wave-0 re-check (§5.5-9) with a fallback. It is never an assumption.
>
> **Owner rule (2026-12-04): "merge into other modules we already have where the overlaps are".** So **5.5 adds no sidebar row, no route and no hub member.** This rule supersedes WELL-DESIGN-PLAN §5 decision 2 (a `testcost` row in Well Test & Flowlines).
>
> **Naming and runtime rules:**
> - No company, product, vendor, site or domain names anywhere: code, help, tests, fixtures, commits and this plan.
> - Methods are cited by author, title and year.
> - File types are written ".json", ".csv", ".xlsx workbook".
> - No new runtime dependency. No timers, polling or function wrapping.
> - Field units inside every engine; `WTS_units` outside.
>
> **Revision log** (critic round 1). All changes are recorded in the sections they affect:
> - TC-CORR is now pinned twice: the analytic value and the sampled value.
> - The case schema gains an `object` type. This covers the flare composition `y` and the `prog` object.
> - Pairing of concepts uses the max-M draw rule, with a new fixture TC-CMP-UNEQ.
> - `pCheaper` is a matrix.
> - `allowSmallN` is frozen in the options.
> - Mobilisation is counted only once the resource's first step starts.
> - The gas-basis rule reads the units layer at call time.
> - `tol` moves to the case level.
> - The parse error codes are frozen.
> - H6 is reworded.
> - Node ids are monotonic (`tree.next`).
> - `has(route)` is redefined.
> - The hash precision is documented.
> - Percentiles come from 05-regression, exposed once as `PRiSM_percentile`.
> - Explain visibility is driven from the existing header sync point.
> - Build-up explain items reuse the review's own evidence check and withheld text.

**Release summary**

- **Release:** 5.5, both platforms (web and iOS). Nothing is web-only. There is no accounts change: ACCT blocks are untouched. *(Corrected at the integration, §5.5-12: after W0-C2 the grouping lives inside the `wells` module, and the 5.0 cloud split in 67-cloud-sync keeps only id / name / created per well, so a cloud version opens flat; project files keep the grouping. Recorded as a limitation and a web-only release-note item; the fix is a later accounts change.)*
- **Theme:**
  - A costed test programme with P10 / P50 / P90 and a concept comparison, placed next to the test design and the test data sheet.
  - Field / pad / well grouping, with a journal entry for each well action.
  - A documented case-file format and a Batch run over registered pure engines.
  - An "Explain this result" panel built from the app's own rule-based narratives and checks.
- **New sidebar rows, routes and hub members:** **none**.
  - Cost is a step of the 5.0 Test Data Sheet, plus a button in the 5.0 test design tool.
  - The hierarchy and Batch run are cards on the existing `wells` page.
  - Explain is a header button next to `#pgHelpBtn` that opens a dialog.
- **New files:**
  - Round 9: `49-calc-testcost.js` (`WTS_testcost`, engine), `49-calc-testcost-ui.js` (`WTS_testcostUi`, card), `49-calc-api.js` (`WTS_calcApi`, engine), `49-calc-batch-ui.js` (`WTS_batchUi`, card), `49-calc-explain.js` (`WTS_explain`, providers and dialog).
  - Host patch `prism-build/v55-host-patch.js`.
  - Docs `docs/CASE-FORMAT.md`.
  - Fixture `prism-build/tests/_v5x-55-shapes.js` (made by the lead at Wave 0, then frozen and hash-pinned).
  - Frozen copy `prism-build/tests/_v55-frozen/29-multiwell-v53.js`: 29-multiwell as on the 5.3 tag, self-test stripped, never edited.
- **Earlier-release files edited:**
  - 5.0: `49-calc-testlog.js` (L1), `39-prism-design.js` (L3), `49-calc-audit.js` (L7), `29-multiwell.js` (owned by L6 in 5.0).
  - 4.x: `05-regression.js` (one exposed alias, `PRiSM_percentile`; phase 3+4 rebuild), `ios-app/ios-additions/ios-styles.css` (one safe-area rule).
  - Integrator: help modules and the `help-content.test.js` CAPS, `smoke-test.js`, `tests/v5-shapes.test.js`, `tests/v5-patches.test.js`, `tests/v5-names.test.js`, `RELEASE_NOTES`, version files.
- **Lanes:** **5.5/L1** Time & cost, **5.5/L2** Hierarchy and per-event audit, **5.5/L3** Calculation API and Explain (§5.5-6). Their file sets are disjoint.
- **Tests:**
  - About +98 acceptance tests: 5.5/L1 about 36, 5.5/L2 about 27, 5.5/L3 about 30, lead about 5.
  - Smoke: +3 namespace checks (`WTS_testcost`, `WTS_calcApi`, `WTS_explain`) and +1 function check (`PRiSM_percentile`).

---

#### 5.5-0 Decisions at a glance

**55-D1. Cost lives with the programme it costs.**
- The engine `WTS_testcost` is pure: no DOM, storage or timers.
- Its card mounts as step ⑦ "Programme & cost" of the 5.0 Test Data Sheet (`testlog`). That page is the job backbone: planned vs actual, cost to date.
- The card is also opened from the 5.0 PRiSM test design tool (`39-prism-design.js`, Tools → "Test programme"). A "Cost this programme" button there hands over the current `PLAN`.
- Both mounts read and write one key, `wts_testcost`. It is JSON, well-scoped, and travels in project files.
- If 5.0 shipped `testlog` without a route (V5-PLAN O5 fallback), the card mounts in the design tool only (R55-C3).

**55-D2. Durations come from the shipped plan, never from a second planner.**
- Flow and shut-in steps are built from the `PRiSM_design.plan()` periods and the objective P10 / P50 / P90 times (rule R-TC-PLAN).
- Actual durations come from `WTS_testlog.periods()` as `t1 − t0` (rule R-TC-ACT).
- Rig-up, clean-up, sampling, rig-down and standby durations come from a rule set. The user can edit it. One built-in example rule set holds durations only.

**55-D3. No money numbers ship.**
- The example rule set carries durations and resource names only.
- Every day rate, mobilisation and fixed cost is 0 until the user enters it (owner decision OD55-2).
- Fixture rates live only in the test fixture.
- Every result carries the label "estimate from your rates and durations — not a quotation".

**55-D4. Sampling.**
- Random numbers: `PRiSM_rng` (mulberry32, 05-regression l. 892 / 2497). Each sample draws M values in step-index order.
- Percentiles: `PRiSM_percentile`, a new alias of the existing type-7 `_percentile` in 05-regression (l. 881, used by the LM bootstrap). Not a copy.
- Concepts are paired.
- Frozen rules R-TC-DRAW / R-TC-PCT / R-TC-PAIR make every P10 / P50 / P90 reproducible to the last digit for a given seed (fixture TC-MC-*).
- P10 is the low value, as in `_v5-l3-shapes.js` L3-SWEEP-1.

**55-D5. The hierarchy extends the one well registry.**
- Field and pad nodes are an additive `tree` in `wts_wells`.
- A well's place is the additive `parent` field, written through the 5.0 Wave-0 `WTS_wells.meta(id, patch)`. There is no parallel store.
- If no tree is created, nothing is written: single-well and flat projects stay byte-equal to 5.3.

**55-D6. Per-event audit goes through `WTS_audit`, into one project journal.**
- `29-multiwell.js` appends well-registry actions at call time. `wts:well-changed` carries no action, so the events cannot be reconstructed from it.
- Three new kinds are added (`well`, `batch`, `estimate`), frozen in `_v5x-55-shapes.js`.
- The journal must be job-level, not parked with a well. R55-C1 decides whether that is the 5.0 key or a new `wts_audit_project`.

**55-D7. Batch run uses a central allow-list, not a reflection API.**
- `WTS_calcApi.ENGINES` maps an engine key to a function name, a version and a hand-written input schema.
- Each schema is taken from that engine's own header comment and validation, and pinned by the API-SCHEMA source test.
- A case file can only name a key in that table (never `window[name]`).
- 5.5 ships the five engines whose inputs were read for this plan. More are added only with a schema and an identity test each (§5.5-6, 5.5/L3).
- Runs go as a Job through `PRiSM_autoInterp.drive`. The frozen 5.0 `PRiSM_runAsync` kinds are not extended.

**55-D8. Identity and hashes use numbers only.**
- Engine message text depends on the unit system (`_rngText` / `_u` in the engines).
- So case results are hashed over numbers, booleans and enum strings only.
- Message text is kept in the results file but never hashed or compared.

**55-D9. Explain collects; it never composes numbers.** `WTS_explain` gathers existing outputs:
- page verdict banners and Notes;
- `WTS_state[route]` warnings;
- `PRiSM_interpretCurrentFit()` (14);
- Build-up review findings, passed through the review's own `check` (as `WTS_buildup.review.ask` does);
- `WTS_wp_check` items;
- DFIT `WTS_state.dfit.labelNote`;
- `WTS_methods` badges;
- defaulted inputs (C1 `PRiSM_getWell().defaulted`);
- 5.0 L8 stale state.

Rule X-NUM: an explain item may contain a number only when it is copied verbatim from a source text, or is a `Value` with a `ref` that the source's own evidence check accepts. No language model and no network (OD55-7).

**55-D10. Header button by patch.**
- `v55-host-patch.js` adds `<button id="pgExplainBtn" class="pg-help pg-explain" hidden>` after `#pgHelpBtn`, plus one CSS rule.
- It also adds one call `WTS_explain.syncHeader(page)` next to the existing help-host-patch H3 call `WTS_help.syncHeader(page)` (host l. ≈ 2264). So the button's visibility follows the same per-page sync point as `?`, with no new listeners.
- The patch is applied after every earlier patch and tested in both orders with the 5.x patches (`v5-patches.test.js`).
- The dialog `#wts_explain_dlg` is a modal `<dialog class="rp-skip" data-rp-nosnap>` (precedent: `49-calc-cheminj-info.js`), with an `html.ios-app` safe-area rule.

**55-D11. Legacy behaviour is unchanged by default.**
- No `wts_testcost` key: the card shows only an empty programme.
- No `tree`: flat well list, a switcher without groups, and the `wells` module byte-equal.
- Batch run and Explain only read.
- Identity tests pin each of these (§5.5-7).

---

#### 5.5-1 Scope (user stories → test file)

| # | Story | Test file |
|---|---|---|
| U1 | On the Test Data Sheet I open ⑦ Programme & cost and press "From the test design". I get steps from rig-up to rig-down, with the planned flow / shut-in durations and their spread. I add resources with day rates on the steps where they are used, plus mobilisation / demobilisation and fixed costs. I get most-likely, mean and P10 / P50 / P90 time and cost, with cost per step and per resource. | testcost-engine, testcost-ui, testcost-plan |
| U2 | I copy the programme to up to four concepts (for example with and without a downhole shut-in tool). I see them ranked by P50 cost, with ΔP50 and "cheaper in x % of samples". | testcost-engine, testcost-ui |
| U3 | During the job, finished periods replace their sampled durations, and the open period is sampled beyond its elapsed time. I see cost to date and the estimate at completion (P10 / P50 / P90). | testcost-engine, testcost-plan |
| U4 | In PRiSM Tools → Test programme I press "Cost this programme" and land on the cost card with the plan's periods. | testcost-plan |
| U5 | On Wells I group wells into fields and pads, or let "Group by Client & Well Info field" build fields from the names already typed. The header well switcher shows the groups. Old projects still open as a flat list. | wells-tree, wells-compat |
| U6 | Every well action is a journal entry with a verifiable chain: new, duplicate, rename, delete, move, field / pad change, copy inputs from a well. So is every Batch run and every recorded estimate. | wells-audit |
| U7 | On Wells → Batch run I open a .json case file and run every case without changing any page. I check results against the expected values in the file and download the results as .json / .csv / .xlsx workbook. "Format" shows the fields, units and an example for each listed calculation. | calcapi-engine, calcapi-batch |
| U8 | On any page with a result I press "Explain" and read why: verdicts, findings, actions, cautions, warnings, method status, defaulted inputs and stale inputs, with the source of each line. | explain |

**Not in 5.5:**
- a server calculation endpoint (owner decision OD55-3; it would be an accounts release, web only);
- a language-model assistant (OD55-7);
- offset-well databases or benchmarking;
- currency conversion;
- cost of the well-design items of 5.2–5.4;
- resource levelling or a Gantt editor;
- per-well rights or roles in the hierarchy;
- Batch run of PRiSM fits, Well Performance solves or Well Dynamics runs. These are not `*_compute`-style pure engines; they come later, through `PRiSM_runAsync`;
- sharing a hierarchy between projects.

---

#### 5.5-2 Merge decisions (what goes where; every overlap was read in the code)

| Capability | Goes into (real hook) | New row? |
|---|---|---|
| Time & cost engine | New data module `49-calc-testcost.js` (`WTS_testcost`). At call time it reads `PRiSM_rng` (05, `G.PRiSM_rng(seed)` → mulberry32 `_makeRng`) and `PRiSM_percentile` (05, a new one-line alias next to `PRiSM_rng`: `G.PRiSM_percentile = function (sorted, q) { return _percentile(sorted, q); }`). The LM bootstrap is unchanged; the 5.0 L3 sweep may switch to it in a later release. | no |
| Cost card, planned vs actual | 5.0 `testlog` page (`49-calc-testlog.js`): one new step ⑦ after ⑥ hand-offs, mounted through a small ext hook `G.WTS_testlog_ext` that 5.5/L1 adds to that file. Data comes from `WTS_testlog.periods()` (PERIOD of `_v5-l1-shapes.js`: `id, kind 'cleanup'\|'flow'\|'shutin', t0, t1`). | no |
| Plan → cost hand-off | 5.0 test design tool `39-prism-design.js` (`PRiSM_renderDesignTool`, Tools entry `design`). A "Cost this programme" button under the plan result passes `PRiSM_design.plan()`'s `PLAN` (`periods[{kind, dur_h, objectivesMet}]`, `objectives[{kind, P10_h, P50_h, P90_h, met}]`) to `WTS_testcostUi.fromPlan(plan)` and navigates to `testlog` (or opens the card in the tool, R55-C3). | no |
| Cost report blocks | Generic classes inside the card (`.card`, `.rbox`, `table.dtable`, verdict lines, Notes) give the page report, Quick Report and 5.1 workbook with no extra code. The PRiSM design tool gets one block through `PRiSM_reportSectionsExtra` (`{id:'testcost', …}`). | no |
| Field / pad / well tree | `29-multiwell.js` registry `wts_wells` (`_readReg`, `_writeReg`, module `wells` `read` / `write`, `list()`), via the 5.0 Wave-0 `WTS_wells.meta(id, patch)`. | no |
| Tree view and switcher groups | `wells` page `renderPage(body)` (title "Well Comparison", root `#mw_root`) gets a new card "Fields and pads". The header switcher (`renderSwitcher` / `_paintSwitcher`) gets one `<optgroup>` per field / pad in `#wts_well_select`. | no |
| Field name vs Client & Well Info | `h2oil_client_info.field` ("Field / Block", `#ci_field`) stays the report text; the tree is the grouping source. The sync rule copies the existing rename rule (`rename()` updates `ci.well` only when it still shows the old name): moving a well into a field sets its `ci.field` only when it is empty or equal to the previous field's name. | no |
| Per-event audit | 5.0 `49-calc-audit.js` (`WTS_audit.append / list / verify / chainHash`, Build-up recipe) gets new kinds and a `{journal}` option. It is called from `29-multiwell.js` (`create`, `rename`, `remove`, `copyPage`, `move`, the node functions), from `49-calc-batch-ui.js` (run) and from `49-calc-testcost-ui.js` ("Record estimate"). | no |
| Shared ZIP / workbook for results | 5.1 `WTS_xlsx` / `WTS_zip`, looked up at call time; if absent, there is no workbook button. 5.1 already merged the historian `exportXLSX` and 65's stored-ZIP writer (51-D2 / 51-D6), so 5.5 adds no writer. | no |
| Hashes | 5.1 `WTS_runSnap.sha256` plus `PRiSM_autoInterp.canon(x, 'inputs')` (53). Fallback: `WTS_buildup.review.sha256` (an existing synchronous SHA-256). | no |
| Percentiles | 05-regression `_percentile` (type 7), exposed once as `PRiSM_percentile`. Not copied into testcost. | no |
| Calculation API engine | New data module `49-calc-api.js` (`WTS_calcApi`): an allow-list over existing `WTS_*_compute` functions (files 41–49 and 27). | no |
| Batch run UI | `wells` page card "Batch run from a case file", mounted through the Wave-0 hook `G.WTS_wellsPageExt` in `renderPage` (the project page; Overview keeps 5 rows). | no |
| Explain | `49-calc-explain.js` over existing narratives: `PRiSM_interpretCurrentFit` / `st.interp` (14); `WTS_buildup.review.run` plus `review.check` and the withheld text of `review.ask` (49-calc-buildup-review l. 2327–2351); `WTS_wp_check` (49-calc-wp-system); `WTS_state.dfit.labelNote` (59); `WTS_methods.list / badge` (5.0 L5); `window.collectPageReport(root)` verdicts / Notes (host l. 3232); L8 `WTS_calcRegistry.<key>.status()`. | no |
| Explain button | Header `.pg-head` next to `#pgHelpBtn` (help-host-patch H3), via `v55-host-patch.js`. Visibility is set by `WTS_explain.syncHeader(page)`, called from the same host line as `WTS_help.syncHeader`. F1 stays Help. | no |
| 5.0 L8 palette | Optional action "Explain this result", only if 5.0 exposes a palette registration API (R55-C8); otherwise none. | no |
| Worst-case discharge / Monte Carlo overlap | Not used. 5.3 owns K1; 5.5 shares only the seeded generator `PRiSM_rng` and the percentile. | — |

**Overlaps rejected:**
- **A `testcost` page.** The owner rule forbids it, and the card has a natural home.
- **Cost inside the PRiSM workspace only.** PRiSM is field-units only, it is not where the operations planner works, and PRiSM state is not where money belongs.
- **Hierarchy in Client & Well Info.** That is per-well text inherited by new wells, not a grouping structure.
- **Batch run in the File menu of `29-project-save.js`.** A file of cases is not a project, and the project file path must stay byte-stable.
- **Batch run over `WTS_wp_batch`.** That is Well Performance only and model-based, not engine-based. It stays as it is and is listed in Format as "see Well Performance → Run all wells".
- **A testcost-local percentile function.** Considered and rejected: 05 already has the same type-7 function.
- **New `h2oil:pagechange` / `wts:autosaved` listeners for the Explain button.** Considered and rejected in favour of the existing header sync point. The R55-C11 fallback is one listener.

---

#### 5.5-3 Frozen contracts (fixture `prism-build/tests/_v5x-55-shapes.js`, VERSION `'v5x-55-2'` since the Wave 0 — the corrections W0-C1 … C4 of §5.5-12 win over the text below)

##### C55-1 Time & cost: `WTS_testcost` (49-calc-testcost.js)

```
WTS_testcost = {
  VERSION: '1.0.0',
  estimate(prog, opts?) → EST          // opts {keepSamples:false, asOf_h?: number (testlog clock), actuals?: ACT,
                                       //       allowSmallN?: boolean (tests only; the page never sets it; lets n < 100 through)}
  compare(progs[], opts?) → CMP        // ≤ 4 programmes, same seed, n and corr (taken from progs[0].sim)
  fromPlan(plan, ruleSet?) → {ok, errors, warnings, steps[]}
  actualsFrom(periods, prog, asOf_h) → ACT
  rules(id?) → RULESET | [RULESET]     // built-in: 'example-1'
  tri(lo, ml, hi, u) → number          // inverse CDF (R-TC-TRI); exposed for tests
  triCdf(lo, ml, hi, x) → number
  pct(sortedAsc, p) → number           // = G.PRiSM_percentile at call time (type 7, R-TC-PCT); null when absent
}
PROG = {v:1, name ≤ 40, currency: text ≤ 8 (label only, '' → "cost"),
  steps: [{id /^s\d{1,3}$/, kind 'rigup'|'cleanup'|'flow'|'shutin'|'sampling'|'rigdown'|'standby'|'other', label ≤ 60,
           dur:{lo, ml, hi} (h, 0 ≤ lo ≤ ml ≤ hi ≤ 2,000), src 'user'|'plan'|'rule', periodId: testlog period id | null,
           actual_h: number | null (typed actual), perHour ≥ 0 (consumables per h), fixed ≥ 0 (one-off at the step start)}] (1–40),
  resources: [{id /^r\d{1,3}$/, name ≤ 60, kind 'equipment'|'crew'|'service'|'other', rate_day ≥ 0, from: step id, to: step id,
               mob ≥ 0, demob ≥ 0}] (0–30),
  sim: {n 100–20,000 (default 4,000), seed integer (default 1), corr 'independent' (default) | 'full'}}
EST = {ok, errors[], warnings[{code, msg}], v:1, n, seed, corr,
  ml:{time_h, cost}, mean:{time_h, cost}, sd:{time_h, cost},
  p:{P10:{time_h, cost}, P50:{…}, P90:{…}},
  byStep:[{id, label, kind, dur_ml, rate_h, cost_ml, cost_mean, share_mean}], byResource:[{id, name, days_ml, cost_ml}],
  fixed:{mob, demob, steps}, toDate: null | {asOf_h, elapsed_h, cost}, eac: null | {ml, mean, P10, P50, P90},
  samples?: {time_h: Float64Array, cost: Float64Array}, methods:['testcost.costModel', 'testcost.triangular', 'testcost.independence'],
  label: 'estimate from your rates and durations — not a quotation'}
CMP = {ok, errors, warnings, rows:[{name, ml, mean, P10, P50, P90 (cost), time_P50, rank (1 = lowest P50 cost),
                                    dP50 = P50 of this concept − P50 of concept 0 (the first listed; negative = cheaper)}],
       pCheaper: k×k matrix, pCheaper[i][j] = #{s : C_j,s < C_i,s} / n (fraction of paired samples in which concept j is cheaper
                 than concept i), null on the diagonal,
       n, seed, M}
ACT = {steps:{<stepId>: {state 'done'|'open'|'future', actual_h?, elapsed_h?}}, asOf_h}
RULESET = {id, name, label 'example — replace with your own', kinds:{rigup:{lo,ml,hi}, cleanup, sampling, rigdown, standby},
           spreadNoObjective:{lo:0.9, hi:1.3}, resources:[{name, kind}] (names only, rate_day 0)}
```

**Frozen rules** (each pinned by a fixture case):

**R-TC-COST (linear model).**
- Rate on step j: `c_j = Σ_{r active on j} rate_day_r / 24 + perHour_j`. A resource is active on every step from `from` to `to` inclusive, in step order.
- One-off costs: `F = Σ_r (mob_r + demob_r) + Σ_j fixed_j`.
- Cost of a sample: `C = F + Σ_j c_j · d_j`. Time: `T = Σ_j d_j`.
- Steps are sequential; overlapping operations are not modelled (stated in Notes).

**R-TC-TRI.** Triangle (lo, ml, hi):
- `F_c = (ml − lo)/(hi − lo)`.
- `Q(u) = lo + √(u·(hi − lo)·(ml − lo))` for `u < F_c`, else `hi − √((1 − u)·(hi − lo)·(hi − ml))`. If `lo = hi`, `Q = lo`.
- Mean `(lo + ml + hi)/3`; variance `(lo² + ml² + hi² − lo·ml − lo·hi − ml·hi)/18`.

**R-TC-DRAW.**
- `rng = G.PRiSM_rng(seed)`. Let `M` = the step count of the programme, or, inside `compare`, the largest step count among the concepts.
- For sample `i = 0 … n−1`, draw `u_0 … u_{M−1}` in index order. Step j (0-based, in step order) uses `u_j`. A programme with m < M steps ignores `u_m … u_{M−1}`, so every concept stays aligned on every sample.
- Draws are taken also for a degenerate step and for a done step. This keeps samples aligned between concepts and before / after actuals.
- `corr:'full'` draws one `u` per sample and uses it for every step. This is comonotonic, but only the analytic quantile sum equals the sum of the step quantiles; the sampled percentiles carry sampling error (TC-CORR pins both).
- If `PRiSM_rng` or `PRiSM_percentile` is missing: warning `NO_RNG`; the `p` / `sd` / `eac` percentiles are null; `ml` and `mean` are still exact.

**R-TC-PCT.**
- Sort ascending; `h = (n − 1)·p`; `x = s[⌊h⌋] + (h − ⌊h⌋)·(s[⌊h⌋+1] − s[⌊h⌋])`. This is exactly 05's `_percentile`.
- P10 is the low value (a 10 % chance of less).
- Time and cost percentiles are taken independently: the P90-cost sample is not the P90-time sample (stated in Notes).

**R-TC-PAIR.**
- `compare` runs every programme with `progs[0].sim` (seed, n, corr) and with the shared M of R-TC-DRAW. So sample `s` of every concept uses the same `u_j` for step index `j`.
- Concepts with different step counts pair by index. Warning `STEPS_DIFFER` says that step j of one concept is paired with step j of the other whatever their kinds; fixture TC-CMP-UNEQ.

**R-TC-PLAN (`fromPlan`).** The PLAN is `_v5-l3-shapes.js` PLAN_FIELDS as frozen: `periods[{kind, dur_h, objectivesMet:[kind], t_rinv_h, rinv_ft}]`, `objectives[{kind, t_h, met, P10_h, P50_h, P90_h, method, verified}]`. The objective times are those "when met in the last period".
- One step per PLAN period: `kind` flow / shutin, `ml = dur_h`.
- Period i's candidate objectives are the kinds in `periods[i].objectivesMet` that have a `met:true` entry in `objectives`. The governing objective is the candidate with the largest `P50_h`.
- Spread: `lo = dur_h · P10_h / P50_h`, `hi = dur_h · P90_h / P50_h`.
- A kind listed in several periods uses the same (last-period) P10 / P50 / P90 ratios in each of them.
- Two choices here are assumptions (register entry `testcost.planSpread`): applying last-period ratios to an earlier period, and taking P10 / P90 as the triangle ends (narrower than the plan's own spread).
- A period with no candidate: `lo = 0.9·dur_h`, `hi = 1.3·dur_h` (`spreadNoObjective`, an assumption).
- An objective with `P50_h` null or ≤ 0 is skipped (warning `PLAN_NO_P50`).
- Rig-up and clean-up come before, sampling and rig-down after, from the rule set (`src:'rule'`).
- `PLAN.ok === false` or no periods: error `NO_PLAN`.

**R-TC-ACT (`actualsFrom` / `opts.actuals`).**
- **Done step.** A step linked to a closed testlog period (`periodId`, with `t1` set and `t1 ≤ asOf_h`) is done, with `d = t1 − t0` in every sample. A typed `actual_h` wins over the period.
- **Open step.** The step whose period is open at `asOf_h` has elapsed time `e = asOf_h − t0`. Its sample is `Q(F(e) + u·(1 − F(e)))`, with `F` the triangle CDF. If `e ≥ hi`, `d = e` and warning `OVERRUN`.
- **Cost to date:** `Σ_{r : step from_r started} mob_r + Σ_{started j} fixed_j + Σ_{done j} c_j·d_j + c_open·e`.
  - "Started" means done or open. A resource is mobilised only once its first step has started.
  - Demob is counted only at the end.
- **`eac`:** the percentiles of the full sample cost with actuals applied.

**Validation codes.** Nothing throws on user data.
- `BAD_DUR`: lo ≤ ml ≤ hi violated, a negative value, or more than 2,000 h.
- `BAD_RATE`: negative or non-finite money.
- `BAD_RANGE`: `from` / `to` unknown, or `from` after `to`.
- `TOO_MANY`: too many steps, resources or concepts.
- `N_SMALL`: n < 100 is raised to 100 with a warning, unless `allowSmallN`.
- Also: `NO_PLAN`, `NO_RNG`, `OVERRUN`, `STEPS_DIFFER`, `PLAN_NO_P50`.

**Storage.**
- `wts_testcost` = `{v:1, concepts:[PROG] (1–4), active: index, ruleSet: RULESET | null, recorded: [{at, name, P50, P90, hash16}] (≤ 20)}`.
- It is written through `WTS_lsSet`, up to 60 kB. A larger value is refused with a message.
- It is well-scoped: 29-multiwell's default rule parks it with the well, because it is a `wts_*` key and not a library or JOB key.
- It travels in project files (the `storage` module).
- Device pref `wtspref_testcost_rules` holds user rule sets (≤ 10, ≤ 20 kB).
- Neither key exists until the user saves, so projects without cost stay byte-equal (identity TC-ID-1).

**Events.**
- `document` event `wts:testcost-changed` `{wellId, concept, P50}` after an estimate.
- `WTS_state.testcost = {ok, P50, P90, ml, eac, ts}`.
- Registry: the card is not a route, so it publishes `status()` through the testlog entry only if 5.0 L1 delegates (R55-C3).

##### C55-2 Field / pad / well hierarchy: `WTS_wells` additions (29-multiwell.js)

```
wts_wells = {v:1, active, wells:[{id, name, created, modified, tz? (5.0), parent?: node id}],
             tree?: {next:{f: integer, p: integer}, nodes:[{id /^[fp][0-9]{1,4}$/, kind 'field'|'pad', name ≤ 60,
                                                            parent: field id | null (pads only; fields null)}]}}
WTS_wells.tree()            → {fields:[{id, name, pads:[{id, name, wells:[id]}], wells:[id]}], pads:[{id, name, wells}] (pads without a field),
                               unassigned:[id], empty: boolean}
WTS_wells.addNode(kind, name, parentId?) → {ok, id} | {ok:false, error:'name'|'parent'|'too many'}   (≤ 50 fields, ≤ 200 pads)
WTS_wells.renameNode(id, name) → {ok}      WTS_wells.removeNode(id) → {ok, moved:n}
WTS_wells.move(wellId, nodeId | null) → {ok}   WTS_wells.siblings(wellId) → [well ids on the same pad, else the same field, else []]
WTS_wells.groupByClientField() → {ok, created:[node ids], moved:n}   // one field node per distinct non-empty h2oil_client_info.field
list() rows gain parent, pad (name), field (name) — only when set
'wts:well-changed' detail gains action: 'create'|'duplicate'|'rename'|'remove'|'switch'|'move'|'tree'|'copy' (additive)
```

**Rules:**

**H1.** If there is no tree and no parent anywhere, `tree` and `parent` are never written. The virtual registry, and module `wells` `read → null` for one well, stay as in 5.3 (byte-equal).

**H2.** `_readReg` / `_writeReg` and module `read` / `write` keep `parent` and `tree`, on top of what the 5.0 Wave-0 `meta` kept (R55-C2).

**H3.** A `parent` that names no node is treated as unassigned and gets a `loadWarnings` entry. Nothing is rewritten until the next user change.

**H4.** `removeNode`:
- a pad's wells move to its field (or become unassigned);
- a field's pads become field-less, and its direct wells unassigned;
- wells are never removed.

**H5.** A new node id = `kind letter + tree.next[kind]`, then `next` is incremented. `next` starts at 1 and is never decreased, so a removed id is never reused and journal entries stay unambiguous. A tree without `next` (hand-edited) is repaired to `max existing number + 1` on the next write.

**H6. Compatibility.**
- A 4.x or 5.0–5.3 file (no `tree`) opens as a flat list, unchanged.
- On 4.7, `_readReg` / `_writeReg` (29-multiwell l. 146–166) rebuild entries as `{id, name, created, modified}` and drop extra fields. So opening a 5.5 project in an older version keeps every well and its data, but **the grouping is lost as soon as that version writes the well list**. That includes a plain well switch, a rename or a new well, not only a re-save.
- Release-note text: "projects grouped into fields and pads in 5.5 open in older versions with every well and its data; the grouping is lost once the older version changes or switches wells".
- 5.4 ships after 5.5 and keeps the hierarchy.

**H7.** Duplicate (`create(name, {duplicate:true})`) keeps the source's `parent`. A new well goes to the active well's pad when one is set (a project with a tree); otherwise it is unassigned.

**H8.** The client-field sync rule of §5.5-2. For the active well it uses `h2oil_client_info`. For a parked well it uses that well's blob `keys.h2oil_client_info`, the code path `rename()` already uses.

##### C55-3 Per-event audit: `WTS_audit` additions (49-calc-audit.js)

**New kinds.** These are frozen here; the 5.0 `_v5-l7-shapes.js` JOURNAL_FIELDS kinds stay valid and unchanged. 5.1's `append({kind:'report'})` is unchanged.
- `'well'`: create, duplicate, rename, remove, move, node add / rename / remove, copy inputs.
- `'batch'`: one entry per Batch run, with the file name, number of cases, engines and the results hash16.
- `'estimate'` ("Record estimate"): concept name, P50 / P90 cost and time, and the hash16 of the PROG.
- Well switches are **not** journalled, because they change no data (OD55-4).

**Journal option.** `WTS_audit.append(entry, opts?)` gains `opts.journal: 'job' (default) | 'project'`.
- Project events (`well`, `batch`) use `'project'`; `estimate` uses `'job'`.
- R55-C1 decides the mapping:
  - if the 5.0 key `wts_audit_journal` is already job-level (not parked with a well), `'project'` is that key (one journal);
  - if it is well-scoped, `'project'` is a new key `wts_audit_project`, added to `JOB_KEYS` in 29-multiwell, with the same entry shape, limits and `verify()`. The limits are ≤ 500 entries / 200 kB; the oldest entries are folded, keeping the chain hash.

**Entry text.**
- At most 200 characters, built from fixed templates plus escaped well / node names. These are user text, not personal names; O7 holds (no person names, no initials needed for these kinds).
- Every entry that names a node carries the node's kind and name, not only its id (for example "Well 'A-1' moved to pad 'Pad 1' (p1) in field 'Alpha' (f1)").
- Budget: about 120–180 B per entry; 500 entries ≈ 60–90 kB, under 200 kB.

**Listing.** `WTS_audit.list({journal, kind?})`. The 5.0 audit view shows both journals when two exist (tab "Project").

##### C55-4 Calculation API: `WTS_calcApi` (49-calc-api.js) and the case format (docs/CASE-FORMAT.md)

```
WTS_calcApi = {
  VERSION: '1.0.0', FORMAT: 'wts-cases', RESULTS: 'wts-results',
  ENGINES: {<key>: {fn: 'WTS_<x>_compute', module: file name, title, version: VERSION of the engine module or '1',
                    inputs: {<name>: FIELD}, outputs: [dot paths for the CSV], example: {input}, pure: true}},
  list() → [{key, title, module, inputs}],
  parse(text) → {ok, errors, warnings, cases:[CASE]}
  runCase(case) → RESULT                                         // synchronous; inside WTS_units.runCanonical
  job(cases, o?) → Job {step, done, progress, result, cancel}    // PRiSM_autoInterp.drive shape; one case per step
  toCsv(results) / toJson(results) → string; toWorkbook(results) → Uint8Array | null (5.1 WTS_xlsx at call time)
  formatDoc(key?) → plain-text description generated from ENGINES (the in-app "Format" view; no help bytes)
}
FIELD = {type 'number'|'text'|'bool'|'enum'|'object', cat: WTS_units category | null, unit: imperial unit id | null, req: boolean,
         values?: [enum values],
         fields?: {<name>: FIELD}       // type 'object' with a fixed sub-schema (e.g. flareghg y): each sub-field validated like a top-level one
         schema?: 'PROG'}               // type 'object' validated by the engine itself (testcost): no sub-field check, no unit conversion
CASE FILE = {"format":"wts-cases", "v":1, "units":"field",
             "cases":[{"id", "engine": ENGINES key, "input": {<name>: number | text | bool | object | {"value": number, "unit": unit id}},
                       "expect"?: {<output path>: number | text | bool}, "tol"?: number (absolute, default 1e-9, applies to every
                       numeric expect of the case)}]}
RESULTS FILE = {format:'wts-results', v:1, app:{ver}, at (ISO), source:{name, sha256},
                cases:[{id, engine, ok, errors[], warnings[], output, expect: null | {pass, fails:[{path, want, got, tol}]}, ms}],
                summary:{n, ok, failed, expectPass, expectFail}, hashes:{inputs, outputs}}
```

**Parse codes (frozen)** come from `parse`, file level or per case:
- `BAD_JSON`: not JSON.
- `BAD_FORMAT`: `format` is not `'wts-cases'`.
- `BAD_VERSION`: `v` > 1 or missing.
- `TOO_BIG`: text over 2 MB.
- `TOO_MANY`: more than 500 cases.
- `BAD_ID`: id not matching `/^[A-Za-z0-9_.-]{1,40}$/`.
- `DUP_ID`: repeated id.
- `BAD_TOL`: `tol` negative or non-finite.

**Run codes (frozen)** come from `runCase`: `UNKNOWN_ENGINE`, `MISSING_ENGINE`, `BAD_FIELD`, `BAD_UNIT`, `GAS_BASIS_UNIT`, plus the engine's own codes.

**Rules:**

**A1.** The engine key is looked up in `ENGINES`, and the function is `G[ENGINES[key].fn]`, resolved at call time. An unknown key gives `UNKNOWN_ENGINE`; a missing function gives `MISSING_ENGINE`.

**A2. Field checks** give `BAD_FIELD` in these cases; nothing is silently dropped:
- an input name not in the schema;
- a missing required input;
- a value of the wrong type.
- For `type:'object'` with `fields`, the same check applies to each sub-field.
- For `schema:'PROG'`, the value is passed through and the engine's own validation codes (`BAD_DUR`, `BAD_RATE`, …) come back as the case errors.

**A3. Units.**
- `{"value", "unit"}` is converted with `WTS_units.convertCategory(v, cat, 'metric', 'imperial')` only when `unit` equals the category's metric unit id. It passes unchanged when it equals the imperial unit id. Any other unit gives `BAD_UNIT`. (`convertCategory` is a pure factor / offset conversion, 22-units l. 427.)
- Gas basis: a category whose gas-basis sign is non-zero accepts the imperial unit only (`GAS_BASIS_UNIT`).
  - The sign is read at call time from `WTS_units.gasBasis.CATEGORIES`. That is 22-units `GAS_STD`, l. 2196: today gasVolume, gasRate, gasRateSmall, gasVolumeStd, gor, cgr, sandLoading and heatingValue.
  - It also counts any category with `CATEGORIES[cat].gasStd = ±1` (the `_gasSign` rule, l. 2199).
  - Reason: the meaning of a metric standard volume depends on the 4.7 basis preference `wts_metric_gas_basis`, so a case file could mean two things.
- `type:'object'` fields with `schema` are never converted. Sub-fields of a `fields` object follow A3 like top-level fields.

**A4.** Each call runs inside `WTS_units.runCanonical`. A test snapshots `localStorage` before and after a whole run (they must be equal), counts pending timers (0) and counts DOM writes (0).

**A5. Output and hashes.**
- `output` is the engine result with functions removed, `-0` → 0 and non-finite → null.
- `hashes.outputs = sha256(canon({id: output without errors / warnings / msg / text fields}))`, over all cases in id order. `canon` is `PRiSM_autoInterp.canon(x, 'inputs')`: 6 significant figures (`SF_INPUTS`, 53 l. 96) and keys ending in `_ms` rounded to the second.
- `hashes.inputs` is taken over the parsed, unit-converted inputs.
- The hashes are therefore a change detector at that precision, not exact equality. CASE-FORMAT.md says so. `expect` checks stay exact (A6).

**A6.** `expect` keys are dot paths into `output`. Numbers compare with `|got − want| ≤ tol`, where `tol` is the case-level value. Other values compare strictly. Because `tol` lives at case level, an output path named "tol" can be checked.

**A7.** A case that fails its engine validation gives `ok:false` with the engine's errors, and the run continues.

**Engines shipped in 5.5.** Their input lists come from each engine's header comment and validation, read for this plan. The lane completes the optional wellkill fields from the engine source.

**Gate API-SCHEMA:**
- For every shipped engine, the test extracts the top-level input keys the engine reads from its compute function's source text (`inp.<k>` / `i.<k>` / `input.<k>`).
- Every such key must be in the schema, and every schema key must be read. A key missing either way fails the test.
- For `fields` objects, a second check compares the sub-schema with the engine's own key list (flareghg: the `COMP` keys the engine iterates over `inp.y`, 43-calc-flareghg.js l. 153).

| Key | Function (file) | Inputs (field units) |
|---|---|---|
| `gradient` | `WTS_gradient_compute` (48-calc-wellkill.js l. 325) | `dir` 's2b'\|'b2s', `p` psig (pressureG), `tvd` ft, `gasLen` ft, `mixLen` ft, `hl` %, `rho` ppg (densityLiquid), `sg`, `t` °F, `z` |
| `wellkill` | `WTS_wellkill_compute` (48-calc-wellkill.js l. 118) | `pres` psi, `tvd` ft, `ob` psi, `kwo` ppg \| blank, `fg` / `sfg` / `wf` / `ann` ppg, `stvd` ft, `tub` / `cas` (`WTS_tubulars` keys, enum from the table), `pmd` / `ptvd` / `tmd` / `bmd` / `pbtd` / `tpmd` ft, `to` 'top'\|'bot'\|'pbtd', `od` %, `pump` bbl/stk, `spm`, `mu` cp, `rough` in |
| `flareghg` | `WTS_flareghg_compute` (43-calc-flareghg.js l. 125) | `qg` MMSCFD (gas basis: imperial only), `qo` BPD, `hrs` h, `ce` %, `gwp` (a key of the engine's `GWP` table, default 'ar5'), `tb` °F, `pbase` psia, `api`, `wc` %, `c7n`, `ox1` bool, **`y`** = object `{c1 … h2s}` mol % (`type:'object'`, `fields` generated from the engine's `COMP` list, each `number`, no category) |
| `h2sroe` | `WTS_h2sroe_compute` (44-calc-h2sroe.js l. 176) | `q`, `fq`, `sq` MMSCFD (imperial only), `ppm`, `fppm`, `sin`, `sout` ppm, `fce` %, `ratio` (volPerMass) |
| `testcost` | `WTS_testcost.estimate`, via a thin `WTS_testcost_compute(input) = estimate(input.prog, input.opts)` | `prog` (`type:'object'`, `schema:'PROG'`, validated by the engine, no unit conversion), `opts` (`type:'object'`, `fields` {`keepSamples` bool, `asOf_h` number}; `allowSmallN` and `actuals` are not accepted from files) |

**Candidate engines.** The 5.5/L3 lane may add any of these, each only with its schema read from the engine and an identity test (the `runCase` result deep-equal to the direct call on that page's default inputs): `orifice` (45), `gaspvt` (46), `proving` (49-calc-proving), `sepqc`, `scale`, `dispersion`, `chokeperf`, `lineheat`, `complfluids`, `oilipr` (42), `gasdeliv` (41), `sandErosion` (27). An engine that writes storage, touches the DOM or starts a timer in the A4 test is not added; this is recorded in §10 of the lane record.

##### C55-5 Explain: `WTS_explain` (49-calc-explain.js)

```
WTS_explain = {
  register(route, provider)            // queue pattern of WTS_methods: G.WTS_explain = G.WTS_explain || {queue:[]}; (register || push)(…)
  has(route) → boolean                 // see rule X-HAS
  syncHeader(page) → boolean           // shows / hides #pgExplainBtn; called by the v55 host patch next to WTS_help.syncHeader
  build(route) → EXPLAIN               // pure read; never recomputes a page
  open(route?)                         // the dialog; focus trap, Esc, returns focus to #pgExplainBtn
}
provider(ctx) → {items:[ITEM], sources:[name]}     ctx = {route, root: #pgBody, state: WTS_state[route], methods(list), fmt: _uFmt-like}
EXPLAIN = {ok, route, title, headline: text | null, items:[ITEM] (≤ 40, fixed order), sources:[names],
           note: 'Built from the app’s own rules and checks — no language model, no network.'}
ITEM = {kind 'verdict'|'finding'|'action'|'caution'|'warning'|'stale'|'input'|'method', sev 'ok'|'info'|'warn'|'bad', text ≤ 300,
        src: source name (e.g. 'PRiSM interpretation', 'Build-up review V12', 'Well Performance checks'), ref?: evidence path}
```

**Rule X-HAS.** `has(route)` is true when either:
- a provider is registered for the route and returns at least one item, or
- the cheap generic path finds at least one item: verdict divs or the Notes box under `#pgBody` `[id$="_res"]`, `WTS_state[route].warnings`, or an L8 stale status.

A Quick Report snapshot in `wts_report_snapshots` does **not** count, because almost every visited page has one. With no item, the button stays hidden (fixture: `units` page → false).

**Visibility timing.** `syncHeader` runs at the host's H3 sync point, on navigation. R55-C11 checks whether the autosave restore and the first calc run before that point. If they run after it, the fallback is exactly one `document` listener on the existing `wts:autosaved` event, which calls `syncHeader(current)`.

**Built-in providers.** They all live centrally in 49-calc-explain.js; no source file is edited.
- **generic** (every route):
  - `collectPageReport(root)` verdict items ✓ / ⚠ / ✗ and the Notes box text (or the direct DOM read, R55-C10);
  - `WTS_state[route].warnings[{code, msg}]`;
  - the 5.0 L8 `status()` stale text;
  - `WTS_methods.list({usedBy: route})` → `method` items with `WTS_methods.badge(key).label`.
- **prism**:
  - `st.interp` or `PRiSM_interpretCurrentFit()` → the `headline`, the `narrative` as one finding, then `actions`, `cautions` and `confidence`;
  - `PRiSM_getWell()` `defaulted[]` / `missing[]` → `input` items.
- **dfit**: prism, plus `WTS_state.dfit.labelsCalibrated` / `labelNote`.
- **buildup** (access per R55-C6):
  - the current analysis' `WTS_buildup.review.run(analysis)` findings with their rule ids;
  - each finding's values go through `WTS_buildup.review.check({values}, analysis)`, the same evidence check `review.ask` applies (l. 2347);
  - a finding that fails shows `review.ask`'s withheld template verbatim ("This answer failed its evidence check; the numbers are withheld."), with no numbers. The rule is not re-implemented.
- **wellperf**: `WTS_wp_check(M).items` `{code, sev, msg}` plus `WTS_state.wellperf.flags`.
- **welldyn**: `WTS_state.welldyn` state text.
- **testlog**: 5.0 `WTS_state.testlog.findings`.
- **testcost**: EST warnings plus the label.

**Order and duplicates.** Items are shown in this order: verdicts, findings, actions, cautions, warnings, stale, inputs, methods. Duplicates (same text) are collapsed.

**X-NUM test.** Rule X-NUM (55-D9) is tested by extracting every number from every item and finding it in the source text.

---

#### 5.5-4 Methods (D17)

| Key | What | Source | Status | Pinned by |
|---|---|---|---|---|
| `testcost.costModel` | R-TC-COST (sum of day rate × time plus one-off costs) | arithmetic | N/A (a definition; `kind:'assumption'` entry "steps sequential, no overlap") | TC-ML-A, TC-ML-B |
| `testcost.triangular` | triangular duration distribution, inverse CDF | definition of the triangular distribution | assumption ("your low / most likely / high — a judgement") | TC-TRI-1, TC-S1 |
| `testcost.independence` | step durations independent (or fully correlated on request) | — | assumption (correlation is not modelled; the "fully correlated" option bounds the spread) | TC-CORR |
| `testcost.planSpread` | R-TC-PLAN (P10 / P90 objective times as the triangle ends; last-period ratios reused for earlier periods; 0.9 / 1.3 without an objective) | — | assumption | TC-PLAN-1 |
| `testcost.percentile` | type-7 sample quantile (05 `_percentile`, shared) | Hyndman & Fan, "Sample quantiles in statistical packages" (1996) | definition, N/A (not an engineering method) | TC-PCT-5, TC-N5 |
| `testcost.rules.example-1` | example durations | none (illustrative) | assumption, label "example — replace with your own" | TC-RULE |
| hierarchy, audit, calcApi, explain | storage, journalling, file format, collection of existing texts | — | N/A. Explain shows each source's own badge, so provisional methods stay labelled provisional inside the panel | — |

- No 5.5 method is a default calculation method anywhere else, and nothing switches a default.
- All entries are registered from `49-calc-testcost.js` using the 5.0 queue pattern. The `methods-register` completeness test (5.0 R-M2) covers them.

---

#### 5.5-5 Fixture worked numbers (`_v5x-55-shapes.js`)

Every value was computed for this plan, and the arithmetic is shown. The sampled values were recomputed with mulberry32 as in 05-regression l. 892 and type-7 percentiles; one node script, run twice (draft and revision).

**Programme FIX-TC-A** uses the example rule-set durations plus fixture-only rates. Currency label: 'cost'.

| Step | kind | lo / ml / hi (h) | Source |
|---|---|---|---|
| s1 | rigup | 10 / 12 / 18 | rule set |
| s2 | cleanup | 6 / 8 / 14 | rule set |
| s3 | flow | 18 / 24 / 36 | plan: dur 24, governing objective P10 / P50 / P90 = 15 / 20 / 30 h → 24·15/20 = 18, 24·30/20 = 36 |
| s4 | shutin | 28.8 / 36 / 54 | plan: dur 36, objective 24 / 30 / 45 h → 36·24/30 = 28.8, 36·45/30 = 54 |
| s5 | sampling | 2 / 3 / 5 | rule set |
| s6 | rigdown | 8 / 10 / 14 | rule set |

Resources and one-off costs:
- r1 well-test package: 18,000 /day, s1–s6, mob 25,000, demob 15,000.
- r2 crew: 9,600 /day, s1–s6.
- r3 downhole gauge service: 6,000 /day, s3–s4 (s3 `fixed` 4,000).
- r4 sampling service: 3,500 /day, s5 (s5 `fixed` 8,000).
- s2 `perHour` 150 (clean-up chemicals).

**Rates per hour (R-TC-COST):**
- base = 18,000/24 + 9,600/24 = 750 + 400 = 1,150;
- c1 = 1,150; c2 = 1,150 + 150 = 1,300; c3 = c4 = 1,150 + 6,000/24 = 1,400; c5 = 1,150 + 3,500/24 = 1,295.8333; c6 = 1,150;
- F = 25,000 + 15,000 + 4,000 + 8,000 = 52,000.

**TC-ML-A** (most likely):
- T = 12 + 8 + 24 + 36 + 3 + 10 = **93 h**.
- C = 52,000 + 1,150·12 + 1,300·8 + 1,400·24 + 1,400·36 + 1,295.8333·3 + 1,150·10 = 52,000 + 13,800 + 10,400 + 33,600 + 50,400 + 3,887.5 + 11,500 = **175,587.5**.
- Cross-check by resource: r1 18,000·93/24 = 69,750; r2 9,600·93/24 = 37,200; r3 6,000·60/24 = 15,000; r4 3,500·3/24 = 437.5; plus 1,200 chemicals and 52,000 one-off = 175,587.5 ✓.

**TC-MEAN-A:**
- Step means: 40/3 = 13.3333, 28/3 = 9.3333, 78/3 = 26, 118.8/3 = 39.6, 10/3 = 3.3333, 32/3 = 10.6667 → T̄ = **102.2667 h**.
- C̄ = 52,000 + 1,150·13.3333 + 1,300·9.3333 + 1,400·26 + 1,400·39.6 + 1,295.8333·3.3333 + 1,150·10.6667 = 52,000 + 15,333.33 + 12,133.33 + 36,400 + 55,440 + 4,319.44 + 12,266.67 = **187,892.78**.
- Variances (R-TC-TRI):
  - s1: (100 + 144 + 324 − 120 − 180 − 216)/18 = 52/18 = 2.8889;
  - s2: 52/18 = 2.8889;
  - s3: (324 + 576 + 1,296 − 432 − 648 − 864)/18 = 252/18 = 14;
  - s4: (829.44 + 1,296 + 2,916 − 1,036.8 − 1,555.2 − 1,944)/18 = 505.44/18 = 28.08;
  - s5: 7/18 = 0.3889;
  - s6: 28/18 = 1.5556.
- σ_T = √49.8022 = **7.0571 h**; σ_C = √(Σ c_j²·var_j) = **9,689.68**.

**TC-TRI-1** (s1, u = 0.5): F_c = (12 − 10)/(18 − 10) = 0.25. Since u > F_c: 18 − √(0.5·8·6) = 18 − √24 = 18 − 4.89898 = **13.10102 h**.

**TC-CORR** (`corr:'full'`). Two pins, different paths:
- **TC-CORR-ANALYTIC**: the sums of step quantiles, checked through `tri()` per step plus R-TC-COST. These are exact for a comonotonic sum.
  - P10: steps 11.2649 + 7.2649 + 21.2863 + 33.0596 + 2.5477 + 9.0954 = **84.5189 h**, cost **164,244.50**.
  - P50: 13.1010 + 9.1010 + 25.6077 + 38.9401 + 3.2679 + 10.5359 = **100.5537 h**, cost **185,615.44**.
  - P90: 15.8091 + 11.8091 + 31.3524 + 47.2650 + 4.2254 + 12.4508 = **122.9119 h**, cost **215,390.58**.
  - Example, s1 P10: u = 0.1 < 0.25 → 10 + √(0.1·8·2) = 10 + 1.26491 = 11.26491.
- **TC-CORR-MC**: `estimate(A, {corr:'full'})` at n 4,000, seed 1 (one u per sample, type-7 sample percentiles).
  - T **84.3291 / 100.4743 / 122.3797 h**; C **163,991.35 / 185,509.64 / 214,681.84**; sample mean C 187,575.11.
  - Tolerance 0.01.
  - The difference from the analytic values is sampling error, about 0.1–0.6 %.

**TC-S1** (first sample, seed 1, independent):
- `PRiSM_rng(1)` gives u = 0.62707394, 0.00273572, 0.52744704, 0.98105097, 0.96837790, 0.28110350.
- s1: 18 − √((1 − 0.62707394)·8·6) = 18 − √17.90045 = 18 − 4.23089 = 13.76911.
- s2: u < 0.25 → 6 + √(0.00273572·8·2) = 6 + √0.0437715 = 6.20922.
- s3 25.8970; s4 51.0682; s5 4.5644; s6 9.8366.
- T₁ = **111.3446 h**.
- C₁ = 52,000 + 1,150·13.76911 + 1,300·6.20922 + 1,400·25.8970 + 1,400·51.0682 + 1,295.8333·4.5644 + 1,150·9.8366 = **200,884.58**.

**TC-N5** (n = 5, seed 1, full enumeration, `opts.allowSmallN:true`):
- Costs: 200,884.58, 205,654.39, 171,075.08, 176,784.50, 180,655.75.
- Sorted: 171,075.08, 176,784.50, 180,655.75, 200,884.58, 205,654.39.
- Type 7:
  - P10: h = 0.4 → 171,075.08 + 0.4·5,709.42 = **173,358.85**;
  - P50: h = 2 → **180,655.75**;
  - P90: h = 3.6 → 200,884.58 + 0.6·4,769.81 = **203,746.47**.
- Times 111.3446, 115.0481, 89.5544, 94.1581, 97.2735 → P10 **91.3959**, P50 **97.2735**, P90 **113.5667 h**.
- The same call without `allowSmallN` raises n to 100 and warns `N_SMALL`.

**TC-PCT-5**: `pct([1,2,3,4,5], p)` → P10 1.4, P50 3, P90 4.6. This is the same value as `PRiSM_percentile`.

**TC-MC-A** (n = 4,000, seed 1, independent; M = 6):
- T P10 / P50 / P90 = **93.571 / 101.763 / 111.358 h**.
- C = **176,043.17 / 187,252.09 / 200,456.60**.
- Sample mean C = 187,761.13 (analytic 187,892.78, −0.07 %).
- Normal approximation C̄ ± 1.2816·σ_C = 175,475 / 200,311. This is a sanity check, not a pin.
- Tolerance 0.01: the arithmetic is deterministic.

**Concept FIX-TC-B** = A with a downhole shut-in tool:
- s4: plan dur 24, objective 16 / 20 / 30 h → 24·16/20 = 19.2, 24, 24·30/20 = 36.
- r5 tool rental: 5,000 /day, s3–s4 (s3 `fixed` + 6,000).
- c3 = c4 = 1,400 + 5,000/24 = 1,608.3333; F = 58,000.

**TC-ML-B**: T = 12 + 8 + 24 + 24 + 3 + 10 = **81 h**; C = 58,000 + 13,800 + 10,400 + 1,608.3333·48 (= 77,200) + 3,887.5 + 11,500 = **174,787.5**. Mean T 89.0667 h; mean C **186,329.44**.

**TC-MC-B**: T **81.668 / 88.778 / 96.657 h**; C **175,090.26 / 185,817.65 / 197,868.62**.

**TC-CMP** (R-TC-PAIR, n 4,000, seed 1, M = 6):
- Rank: B 1 (P50 185,817.65), A 2.
- dP50 of B = 185,817.65 − 187,252.09 = **−1,434.44** (A is concept 0).
- `pCheaper[0][1]` = **0.77675** (B cheaper than A in 3,107 of 4,000 samples); `pCheaper[1][0]` = 0.22325; the diagonal is null.
- First paired sample: C_B,1 = 195,540.75 < C_A,1 = 200,884.58. For B's s4, u = 0.98105097 → 36 − √(0.01894903·16.8·12) = 36 − 1.95453 = 34.0455.

**TC-CMP-UNEQ** (unequal step counts; new).
- Concept FIX-TC-C = A without the sampling step s5 and without r4. C has steps s1, s2, s3, s4, s6 (5 steps). F = 25,000 + 15,000 + 4,000 = 44,000; c = 1,150 / 1,300 / 1,400 / 1,400 / 1,150.
- `compare([A, C])`: M = 6 draws per sample. Each concept uses its steps' indices 0 … m−1, so C's 5th step (s6) uses u_4, A's s5 draw. C ignores u_5. A's numbers are identical to TC-MC-A because M is unchanged. Warning `STEPS_DIFFER`.
- C ml: 44,000 + 13,800 + 10,400 + 33,600 + 50,400 + 11,500 = **163,700**, T 90 h. C mean **175,573.33**.
- First sample:
  - C's s6 = Q(8, 10, 14, 0.96837790) = 14 − √(0.0316221·6·4) = 14 − 0.87117 = **13.12883**;
  - C₁ = 44,000 + 1,150·13.76911 + 1,300·6.20922 + 1,400·25.8970 + 1,400·51.0682 + 1,150·13.12883 = **190,755.88**.
- n 4,000: C T **90.1341 / 98.5395 / 107.9520 h**; C cost **163,613.19 / 174,921.75 / 188,014.45**; sample mean 175,442.76.
- `pCheaper[0][1]` = **1** (C cheaper in 4,000 of 4,000); `pCheaper[1][0]` = 0. Rank: C 1, A 2.
- A wrong pairing, for example drawing C's 5 values and then a 6th (the draft rule), shifts C's samples from i = 1 on. The C percentiles above would then not match, so this case pins the alignment.

**Actuals FIX-TC-ACT** (programme A):
- Testlog periods: C1 cleanup t0 0 → t1 9; F1 flow 9 → 33; B1 shut-in from t0 33, open. asOf_h 45.
- s1 has a typed `actual_h` of 14. Links: s2 ↔ C1, s3 ↔ F1, s4 ↔ B1.
- Elapsed s4: e = 45 − 33 = 12 h. This is below lo 28.8, so F(e) = 0 and there is no truncation.
- Cost to date: mob 25,000 (r1, started at s1; r2 has no mob; r3 started at s3 with no mob; r4 not started) + s3 fixed 4,000 + 1,150·14 + 1,300·9 + 1,400·24 + 1,400·12 = 29,000 + 16,100 + 11,700 + 33,600 + 16,800 = **107,200**.
- EAC most likely = 107,200 + 1,400·(36 − 12) + 1,295.8333·3 + 8,000 + 1,150·10 + 15,000 = 107,200 + 33,600 + 3,887.5 + 8,000 + 11,500 + 15,000 = **179,187.5**.
- EAC mean = 107,200 + 1,400·(39.6 − 12) + 1,295.8333·3.3333 + 8,000 + 1,150·10.6667 + 15,000 = 107,200 + 38,640 + 4,319.44 + 8,000 + 12,266.67 + 15,000 = **185,426.11**.
- Mob variant TC-ACT-MOB: give r4 a mob of 2,000. Cost to date stays **107,200**, because s5 has not started. EAC ml becomes 181,187.5.

**Plan hand-off TC-PLAN-1:**
- PLAN = `{ok:true, periods:[{kind:'flow', dur_h:24, objectivesMet:['radial']}, {kind:'shutin', dur_h:36, objectivesMet:['wbsEnd','rinv']}], objectives:[{kind:'radial', met:true, P10_h:15, P50_h:20, P90_h:30}, {kind:'rinv', met:true, P10_h:24, P50_h:30, P90_h:45}, {kind:'wbsEnd', met:true, P10_h:2, P50_h:3, P90_h:5}]}`.
- Result: steps s1–s6 exactly as FIX-TC-A.
  - Period 0 is governed by `radial` (24·15/20 = 18, 24·30/20 = 36).
  - Period 1's candidates are `wbsEnd` (P50 3) and `rinv` (P50 30); `rinv` governs (36·24/30 = 28.8, 36·45/30 = 54).
- A third period `{kind:'flow', dur_h:10, objectivesMet:[]}` → lo 0.9·10 = 9, hi 1.3·10 = 13.
- A kind in two periods (`objectivesMet:['radial']` on periods 0 and 2, dur 24 and 12) → period 2: 12·15/20 = 9, 12, 12·30/20 = 18.

**Batch fixtures (C55-4):**
- **API-GRAD-1**: `gradient` `{dir:'s2b', p:0, tvd:10000, gasLen:0, mixLen:0, hl:100, rho:8.6, sg:0.65, t:150, z:0.9}` → `pBot` = 0.052·8.6·10,000 = **4,472 psig**. In the liquid section `b = 0`, so P = P0 + a·len and the atmospheric term cancels. tol 1e-9.
- **API-UNIT-1**: the same case with `p: {value:1000, unit:'kPa'}` (the pressureG metric unit): p = 1,000 / 6.89476 = **145.03768 psig** → `pBot` = 145.03768 + 4,472 = **4,617.03768 psig**, tol 1e-6.
  - `p: {value:10, unit:'atm'}` → `BAD_UNIT`.
  - `flareghg` `qg: {value:1, unit:'Mm3/d'}` → `GAS_BASIS_UNIT`.
  - A category added at run time with `gasStd: -1` → `GAS_BASIS_UNIT` (call-time read).
- **API-OBJ-1**: `flareghg` with `y` given flat (`c1` at top level) → `BAD_FIELD`. With `y: {c1: 'x'}` → `BAD_FIELD` on `y.c1`. With `y` as the page example → `ok:true`, and the output deep-equals the direct call.
- **API-ID-1**: for every shipped engine, the `runCase({engine, input: example})` `output` deep-equals the direct call (numbers). This is an identity check with no hand value.
- **API-HASH-1**: the same file run in Imperial and Metric display, with decimal comma on and off, gives equal `hashes` (equality).
- **API-EXPECT-1**: `"expect": {"pBot": 4472.5}, "tol": 0.1` on API-GRAD-1 → `pass:false`, `fails[0] = {path:'pBot', want:4472.5, got:4472, tol:0.1}`.
- **API-PARSE-1**: one file per frozen parse code (`BAD_JSON`, `BAD_FORMAT`, `BAD_VERSION` with v 2, `TOO_BIG` with 2 MB + 1 B, `TOO_MANY` with 501 cases, `BAD_ID`, `DUP_ID`, `BAD_TOL` with −1). Each gives exactly that code.

**Hierarchy fixtures (C55-2):**
- Wells w1 "A-1", w2 "B-2", w3 "C-3".
- `addNode('field','Alpha')` → `f1`; `addNode('pad','Pad 1','f1')` → `p1`; `move('w1','p1')`, `move('w2','p1')`.
- Then `tree()` = `{fields:[{id:'f1', name:'Alpha', pads:[{id:'p1', name:'Pad 1', wells:['w1','w2']}], wells:[]}], pads:[], unassigned:['w3'], empty:false}`, and `siblings('w1')` = `['w2']`.
- `removeNode('p1')` → `{moved:2}`; w1 and w2 now have parent `f1`. `list()[0]` = `{…, parent:'f1', field:'Alpha'}`.
- A following `addNode('pad','Pad 2','f1')` → **`p2`**, not `p1`: `tree.next.p` = 3 afterwards (H5).
- H1: a fresh project with three wells and no node → `wts_wells` has no `tree` key and no `parent` field (string equality with 5.3).
- CI sync: w1's `ci.field` goes from '' to 'Alpha' on the move. w3's `ci.field` 'Block 12' is unchanged when w3 is moved into `f1` (not empty, and not the previous node's name).
- H6: the frozen v53 module opens the 5.5 registry, then switches well → every well and blob is kept, and `tree` / `parent` are gone from `wts_wells`.

**Audit fixtures (C55-3):**
- Create w2, rename w2, addNode f1, move w2 → 4 `well` entries with seq 1–4 in the project journal, and `verify()` is ok. Entry 4's text names "field 'Alpha' (f1)".
- Editing entry 3's text → `brokenAt: 3`.
- 520 appended entries → 500 kept plus 1 fold summary. The fold summary keeps the chain hash of the last folded entry, seq 20 (the Build-up fold rule), and `verify()` stays ok.
- A well switch adds 0 entries.

**Explain fixtures:**
- PRiSM with the demo fit: items include `st.interp.headline` verbatim as `headline`, and every `actions[]` text as an `action` item. X-NUM over all items passes.
- Build-up demo: one `finding` per review finding, with its rule id in `src`. A finding whose `check` is forced to fail shows the withheld template and no digits.
- A page without providers or results (for example `units`): `has('units')` is false and the button is hidden. Also with a Quick Report snapshot of `units` present.

---

#### 5.5-6 Lanes (disjoint file sets; branch `v55/<lane>` from the 5.3 integration tip after the 5.5 Wave 0)

| Lane | Creates | Edits (owned in 5.5) |
|---|---|---|
| **5.5/L1 Time & cost** | `49-calc-testcost.js`, `49-calc-testcost-ui.js`; tests `testcost-engine`, `testcost-ui`, `testcost-plan` | `49-calc-testlog.js` (5.0 L1: the `G.WTS_testlog_ext` mount loop after step ⑥ and a status pass-through; nothing else); `39-prism-design.js` (5.0 L3: "Cost this programme" button and the `PRiSM_reportSectionsExtra` block `testcost`); `05-regression.js` (one line: `G.PRiSM_percentile` next to `G.PRiSM_rng`; phase 3+4 concat / inject) |
| **5.5/L2 Hierarchy + audit** | tests `wells-tree`, `wells-audit`, `wells-compat`. The frozen copy `tests/_v55-frozen/29-multiwell-v53.js` is taken by the lead at Wave 0 and never edited after. | `29-multiwell.js` (tree with `next`, `meta` field list, node API, `move`, `siblings`, `groupByClientField`, switcher `<optgroup>`s, "Fields and pads" card in `renderPage`, `WTS_audit.append` calls, `JOB_KEYS` and `wts_audit_project` if R55-C1 says so, `action` in `wts:well-changed`); `49-calc-audit.js` (5.0 L7: kinds, `opts.journal`, list filter, two-journal view tab) |
| **5.5/L3 API + Explain** | `49-calc-api.js`, `49-calc-batch-ui.js`, `49-calc-explain.js`, `prism-build/v55-host-patch.js`, `docs/CASE-FORMAT.md`; tests `calcapi-engine`, `calcapi-batch`, `explain` | `ios-app/ios-additions/ios-styles.css` (one `html.ios-app #wts_explain_dlg` safe-area rule, in a section after the 5.0 / 5.1 rules) |
| **Lead / integrator** | `tests/_v5x-55-shapes.js`, `tests/_v55-frozen/29-multiwell-v53.js` (Wave 0) | Wave 0: the 3-line `G.WTS_wellsPageExt` loop at the end of `renderPage` in `29-multiwell.js` (after that the file belongs to 5.5/L2). Also: `tests/v5-shapes.test.js` (hash pin), `tests/v5-patches.test.js` (+ `v55-host-patch.js` in the order and reverse test), `tests/v5-names.test.js` (file list), `smoke-test.js` (3 namespaces + `PRiSM_percentile`), help modules and `help-content.test.js` CAPS (OD55-1), `RELEASE_NOTES` 5.5, version files, CLAUDE.md, PROJECT-NOTES.md |

**Interfaces between lanes.** All are call-time only, so merge order does not matter.
- 5.5/L1 calls `WTS_audit.append({kind:'estimate', …})`, a 5.5/L2 kind. Before 5.5/L2 merges, 5.0 refuses an unknown kind, so the button shows "recorded in the card only". This is tested both ways.
- 5.5/L3's Batch card calls `WTS_audit.append({kind:'batch'}, {journal:'project'})` the same way.
- 5.5/L3 registers the `testcost` engine only when `G.WTS_testcost` exists (looked up in `ENGINES` resolution, A1).
- Merge order: 5.5/L2, 5.5/L1, 5.5/L3.

**Conflicts with other 5.x releases.**
- 5.1 only calls `49-calc-audit.js` (5.1 plan §5.1-4: "5.5 edits 49-calc-audit.js").
- 5.2 does not edit `29-multiwell.js`, `49-calc-testlog.js`, `39-prism-design.js`, `49-calc-audit.js` or `05-regression.js`; 5.3 edits only the `JOB_KEYS` line of `29-multiwell.js` (`wts_rheo_fluids`), which 5.5/L2 rebases on (XR-4).
  - 5.3 may ask the lead to list a key as project-level in 29-multiwell's `JOB_KEYS`. That is a one-line edit before 5.5, and 5.5/L2 rebases on it.
  - If 5.3 needs a percentile, it should call `PRiSM_percentile` after 5.5. Before that, it keeps its own; there is no conflict.
- 5.4 (after 5.5) reads `WTS_wells.siblings` / `list().pad`, and may edit `29-multiwell.js` or `49-calc-explain.js` (a planner provider). No 5.5 file depends on a 5.4 file.
- Host patch order after 5.5: `help-host-patch` → `wts-host-patch` → `v5-report` → `v5-shell` → `v5-calc` → `v51-xlsx` → `v51-tpl` → `v53` → **`v55`**. The `v55` anchors (the `#pgHelpBtn` button tag and the H3 `WTS_help.syncHeader(page)` line) are touched by no earlier patch (R55-C9).

##### 5.5/L1: Time & cost

**Engine (`49-calc-testcost.js`).**
- Implements C55-1 exactly and stays pure.
- Draws through `PRiSM_rng`; takes percentiles through `PRiSM_percentile`.
- Registers the `testcost.*` methods (queue pattern).
- Provides `WTS_testcost_compute`, a thin wrapper for the API.

**Card (`49-calc-testcost-ui.js`).** `WTS_testcostUi.mount(el, {host:'testlog'|'design'})`; ids `tc_*`.
- **Root and autosave.** Root `#tc_root` has `data-no-persist="1"`, so the testlog autosave does not capture it. The host autosave skips any control with a `[data-no-persist]` ancestor (`el.closest('[data-no-persist],[data-acct-skip]')`, host l. 1256). The card writes `wts_testcost` itself.
- **Concept tabs:** up to 4, with add / copy / rename / delete.
- **Steps table:** kind, label, lo / ml / hi in h (units layer `time` category), a source chip (plan / rule / user), the linked period, perHour, fixed.
- **Resources table:** name, kind, rate per day, from / to step selects, mob / demob.
- **Simulation row:** n, seed, independent / fully correlated.
- **Buttons:** From the test design, From the rule set, Estimate, Record estimate.
- **Results `#tc_res`:**
  - `.rbox` with most-likely, mean and P10 / P50 / P90 (time and cost);
  - by-step and by-resource `table.dtable`;
  - a cost S-curve canvas (cumulative P50 cost vs time, `drawLineChart` when present);
  - the concept comparison table, including the `pCheaper` matrix as "row cheaper than column in x %";
  - a to-date / EAC box when actuals exist;
  - Notes: "estimate from your rates and durations — not a quotation; steps are sequential; durations independent unless fully correlated; P10 / P90 objective times are used as the triangle ends".
- **Units.** Money is untagged (currency label only); durations tag `time`.
- **Testlog mount.** It re-estimates on `wts:testlog-changed` only when actuals change (event-driven; no timer).
- **Design-tool mount.** The button calls `fromPlan(plan)`. If the active concept already has user steps, it asks for confirmation before writing the steps into it. Then it opens the card.

**Tests** (about 36):
- **`testcost-engine`:** TC-TRI-1, TC-ML-A / B, TC-MEAN-A, σ, TC-CORR-ANALYTIC, TC-CORR-MC, TC-S1, TC-N5 (with and without `allowSmallN`), TC-PCT-5 (= `PRiSM_percentile`), TC-MC-A / B, TC-CMP, TC-CMP-UNEQ, TC-ACT, TC-ACT-MOB, validation codes, the NO_RNG path, determinism, the n floor, and an identity check that 05's LM bootstrap percentiles are unchanged.
- **`testcost-plan`:** TC-PLAN-1, the governing objective, the no-objective spread, a kind in two periods, NO_PLAN, the design-tool button hand-off, actuals from `WTS_testlog.periods()` on the 5.0 L1 fixture, OVERRUN.
- **`testcost-ui`:**
  - render in both hosts;
  - `wts_testcost` round trip and project file;
  - Metric display of durations; decimal comma;
  - report snapshot ≤ 60 kB; phone layout at 390 px;
  - Record estimate → journal entry;
  - TC-ID-1: no key written until a save, and the testlog page snapshot identical with the card closed and no `wts_testcost`.

**Budgets** (Chromium): estimate with n 4,000 × 40 steps ≤ 60 ms; compare 4 concepts ≤ 250 ms; card render ≤ 100 ms.

**Rebuild.** Phase 3+4 (05) and Round 9 are rebuilt. 05's edit is one line, which is why the phase 3+4 gate (`prism-*` regression tests) is in §5.5-7.

##### 5.5/L2: Hierarchy + per-event audit

**`29-multiwell.js`** gets C55-2 and the audit calls:
- `<optgroup label="Alpha · Pad 1">` groups in `#wts_well_select`. Wells without a node go under "Other wells", but only when a tree exists.
- A "Fields and pads" card on `wells`: a tree list with move selects (no drag-and-drop dependency) and the buttons Add field, Add pad, Rename, Remove, and Group by Client & Well Info field.
- The Key-results table (`table()`) gains a header row of field / pad names when a tree exists.

**`49-calc-audit.js`** gets C55-3.

Everything stays synchronous and quota-safe (`_set` / `WTS_lsSet`). A refused write leaves the registry unchanged and reports the 29-multiwell quota message.

**Tests** (about 27):
- **`wells-tree`:** the hierarchy fixtures, H3–H5 (including no id reuse), H7, H8 CI sync for active and parked wells, optgroups, `siblings`, and `groupByClientField` on three wells with two distinct fields.
- **`wells-audit`:**
  - the audit fixtures; project vs job journal per R55-C1;
  - fold and verify;
  - a switch adds 0 entries;
  - node names appear in the entry text;
  - the journal travels in the project file and through a well switch unchanged.
- **`wells-compat`:**
  - H1 byte equality of `wts_wells` and the `wells` module against the frozen copy `_v55-frozen/29-multiwell-v53.js` (loaded through `sourceOverrides`), for one and three wells;
  - a 4.7 project file and a 5.0 file open flat;
  - H6: a 5.5 registry read and then switched by the frozen 5.3 code keeps every well and blob and loses only `tree` / `parent`;
  - `platform-multiwell.test.js` unchanged and green.

**Budgets:** tree operations ≤ 5 ms; a well switch within ± 5 % of 5.3 (the audit call is not on the switch path).

##### 5.5/L3: Calculation API + Explain

**`49-calc-api.js`:** C55-4, including the `object` field type and the call-time gas-basis rule, the five engines and `formatDoc`.

**`49-calc-batch-ui.js`** (`G.WTS_wellsPageExt.push({id:'batch', order:20, render})`) renders the "Batch run from a case file" card:
- a file input (.json) and a paste box;
- Validate, which lists parse errors by case id with the frozen codes;
- Run: a Job with a progress line and Cancel;
- results: an `.rbox` summary and a `table.dtable` (id, engine, ok, expect, and key outputs, at most 6 columns from `outputs`);
- downloads: .json / .csv / .xlsx workbook (5.1);
- a "Format" `<details>` with `formatDoc()` per engine and a download of an example case file.
- Nothing is stored: results stay in memory, and `WTS_state.batch = {n, ok, failed, hash16, ts}`.

**`docs/CASE-FORMAT.md`** documents:
- the format and every rule A1–A7;
- the frozen parse and run codes;
- the field types, including `object`;
- the engine table;
- the hash precision note (A5);
- two examples;
- versioning: `v` bumps on a breaking change, and a v1 reader refuses `v > 1` with `BAD_VERSION`.

**`49-calc-explain.js`:** C55-5 and the dialog.
- Title "Explain this result"; sections by item kind; a source chip on each line.
- An "Open the guide" link to `WTS_help.open(route)`, and Copy as text.
- `syncHeader(page)` decides whether `#pgExplainBtn` is shown (X-HAS).

**`v55-host-patch.js`:**
- adds the button and its CSS (`.pg-explain` uses the `.pg-help` metrics; label "Why?" with `aria-label` "Explain this result");
- adds one line next to the H3 `WTS_help.syncHeader(page)` call: `try { if (window.WTS_explain && typeof window.WTS_explain.syncHeader === 'function') window.WTS_explain.syncHeader(page); } catch (e) {}`, with its own marker;
- is idempotent, with `--apply` / `--check`.

**Tests** (about 30):
- **`calcapi-engine`:**
  - API-SCHEMA, including the `y` sub-schema against `COMP`;
  - API-GRAD-1, API-UNIT-1, API-OBJ-1, API-PARSE-1;
  - BAD_UNIT; GAS_BASIS_UNIT, including sandLoading / heatingValue and a run-time `gasStd` category; BAD_FIELD; UNKNOWN_ENGINE;
  - API-ID-1 per engine, API-HASH-1, API-EXPECT-1, and an output named `tol`;
  - A4 purity: storage equal, 0 timers, 0 DOM writes.
- **`calcapi-batch`:**
  - card render on `wells`;
  - Job slicing ≤ 50 ms; cancel;
  - downloads; workbook absent → button hidden;
  - journal entry;
  - `wells` page report unchanged with the card idle.
- **`explain`:**
  - the explain fixtures; X-NUM; order; dedupe;
  - provisional badges shown;
  - Build-up withheld items;
  - X-HAS, including a snapshot-only page;
  - dialog focus trap and Esc;
  - `rp-skip`: not in reports or autosave;
  - button hidden without results;
  - patch idempotence; iOS rule present.

**Budgets** (Chromium): parse 500 cases ≤ 100 ms; a `gradient` case ≤ 1 ms; explain `build` ≤ 30 ms (PRiSM demo); `syncHeader` ≤ 5 ms.

---

#### 5.5-7 Gates

**Lane gates.** Smoke and the lane's own test files, plus:
- **5.5/L1:** the 5.0 `testlog-*` and `prism-design` tests unchanged, and the phase 3+4 PRiSM regression / bootstrap tests unchanged after the 05 alias.
- **5.5/L2:** `platform-multiwell`, `platform-export`, `acct-cloud` (vhash over the same content: a project without a tree has the same vhash), and the 5.0 `audit` and `store-project` tests.
- **5.5/L3:** the `help-*` page tests (the header changed), `v5-patches`, `calc-wellkill`, and the flare / H₂S tests unchanged.

**Release gates** (integrator, built HTML):
- The V5-PLAN §5.5 list, unchanged in kind:
  - smoke: 347 + the 5.0–5.3 checks + 4;
  - acceptance: about +98;
  - `wellperf-validate`, `welldyn-validate`, `dfit-validate --quick`, `wts-calc-golden --check --time` and `wts-sim-perf` unchanged, because none of their engines changes (05's alias adds a symbol and changes no result).
- `node server/test/run.js` (no server change; vhash path).
- `help-shots.js --check`, `build-user-guide.js --check`, `publish-site.js --check`.
- `ux-layout-check.js --web`: the header with the new button at 1280 × 800 and at 390 px.
- `gui-sweep.js`, desktop + `--mobile` + Metric + decimal comma, on `testlog`, `wells`, `prism` (Tools → Test programme) and the Explain dialog. No new errors.
- Forbidden-name check (`v5-names`) over every 5.5 file and this section.

---

#### 5.5-8 Help need (owner cap decision OD55-1; no screenshots)

**Measured** on draft strings (JSON-serialised, standalone gzip; the cap test's whole-file gzip grows by less):

| Content | Raw | Gzip |
|---|---|---|
| testlog guide additions for ⑦ Programme & cost (6 steps, 2 tips, results line) | 1,157 B | 611 B |
| `wells` guide additions (fields and pads, switcher, Batch run, Format) | 677 B | 413 B |
| Explain (one "what" paragraph in Getting started and one FAQ line) | 244 B | 200 B |
| **Total, standalone** | **2,107 B** | **1,081 B** |

**Budget asked:** **+2.3 kB raw, +1.1 kB gzip** (10 % margin for route lists and tokens). Images: **0 B**.

**Per file:**
- `48-calc-help-welltest.js` +1.3 kB. 5.2 / 5.3 also raise this file; caps are decided per release, in order.
- `48-calc-help-overview.js` +0.75 kB.
- `48-calc-help-start.js` +0.25 kB.

**Not in the help:**
- The case-file format is documented in `docs/CASE-FORMAT.md` (not shipped help) and in the generated Format view.
- The register and explain texts are code, not help (as V5-PLAN §7 item 4).

**Fallback if the owner declines:** on-page Notes only, no guide text. The features still work.

---

#### 5.5-9 Wave-0 re-checks (lead; recorded in the 5.5 record before lanes branch)

| # | Check | Fallback |
|---|---|---|
| R55-C1 | `WTS_wells._isWellKey('wts_audit_journal')` on the 5.3 tree: is the 5.0 journal parked with a well? On 4.7, `_isWellKey` is true for a project key that is not a library key, not a wells key and not in `JOB_KEYS` = {wts_report_templates, wts_base_conditions}. So a new `wts_*` key is well-scoped unless 5.0 listed it. | If false: `journal:'project'` = that key. If true: a new `wts_audit_project` in `JOB_KEYS` (5.5/L2), and the 5.0 journal stays per well for reports / sign-off. |
| R55-C2 | `WTS_wells.meta` keeps additive entry fields through `_readReg` / `_writeReg` / module `read` / `write` (5.0 Wave 0 `tz`). | 5.5/L2 extends the kept field list itself, in the same functions. |
| R55-C3 | `testlog` has a route (V5-PLAN O5), with page steps ①–⑥ and a mount point after ⑥. | No route: the card mounts in the design tool only (55-D1). `WTS_testlog.periods()` still feeds the actuals. |
| R55-C4 | The design tool's result container id in `39-prism-design.js`. The PLAN shape itself is the frozen `_v5-l3-shapes.js` PLAN_FIELDS, used by R-TC-PLAN. | The button goes into the tool's footer row, next to its print / report buttons. |
| R55-C5 | `WTS_audit.append` refuses unknown kinds and takes no options. | 5.5/L2 adds the kinds and the option (planned anyway). |
| R55-C6 | How the Build-up page exposes its current analysis / review. `WTS_state.buildup` is a summary only (`49-calc-buildup.js` l. 1520). | The provider reads the stored analysis through `WTS_buildup.store` for the latest test and runs `review.run` / `review.check` on it. Otherwise it shows the `WTS_state.buildup` summary lines only. |
| R55-C7 | The names 5.1 `WTS_runSnap.sha256` and `WTS_xlsx`. | Hashes through `WTS_buildup.review.sha256`; the workbook button is hidden. |
| R55-C8 | The 5.0 L8 palette has a registration API. | No palette action in 5.5. |
| R55-C9 | The `#pgHelpBtn` tag text and the H3 `WTS_help.syncHeader(page)` line after the 5.0–5.3 patches (the anchors of `v55-host-patch.js`). | Anchor on the `<!--help-host-patch:H3-->` comment instead. |
| R55-C10 | The `collectPageReport(root, opts)` option that skips canvases / images after 5.0 L7 and 5.1 (`charts:false` or equivalent). | Explain reads the verdict / Notes DOM nodes directly (`#<p>_res` `.rbox` verdict divs and the Notes box), without the report walk. |
| R55-C11 | Whether the host's autosave restore and the first `calc*` run before the H3 sync point in `nav()`, so that `syncHeader` sees results. | One `document` `wts:autosaved` listener in 49-calc-explain.js that calls `syncHeader(current)`; no other listener. |
| R55-C12 | 5.0 L3 / 5.3 have no own percentile helper on `window` named `PRiSM_percentile`. | Use that one if it is identical (type 7); otherwise 5.5/L1 names the alias `PRiSM_pct7`. |

---

#### 5.5-10 Risks

| Risk | Mitigation |
|---|---|
| A cost estimate read as a quotation or a benchmark | No money values ship (55-D3). The label is on every result; example durations are labelled "replace with your own"; the methods are `assumption` entries. |
| Independent durations understate P90 when delays are correlated (weather, equipment) | The "fully correlated" option is shown next to the result as the upper bound, and Notes say so. |
| Concepts of different lengths compared on misaligned draws | The max-M draw rule (R-TC-DRAW / R-TC-PAIR) and fixture TC-CMP-UNEQ. |
| Hierarchy fields dropped by an older build, or by a 5.0 `meta` that rebuilds entries | R55-C2. H6 behaviour is stated precisely in the release note. Tests use 4.7 / 5.0 / 5.3 files and the frozen 5.3 copy of 29-multiwell, including a switch. |
| Journal parked with a well → broken per-event chain | R55-C1 decides one job-level project journal before the lanes start. |
| Journal entries naming a node id that is later reused | Monotonic `tree.next` (H5), and node kind and name in the entry text. |
| Batch run used as a back door to arbitrary functions | Allow-list by key (A1), schema-checked inputs including nested objects (A2), no reflection, no network, no storage writes (A4 test). |
| Engine text in metric units makes results differ between devices | Hashes and comparisons on numbers only (55-D8). Case units are converted by category only, and the gas basis is imperial only, read at call time (A3). |
| A hash collision below 6 significant figures | The A5 hashes are documented as a change detector. `expect` checks are exact. |
| Explain shows a number the source never checked | The X-NUM test. Build-up items go through the review's own `check`, with its withheld text when it fails. |
| Explain button shown on pages with nothing to say | X-HAS ignores Quick Report snapshots; `units` fixture. |
| Help caps | 2.3 kB raw / 1.1 kB gzip asked; fallback is Notes only. |
| Header crowding on a phone | `.pg-explain` is the same size as `?`; `ux-layout-check` at 390 px; the button is hidden when there is nothing to explain. |

---

#### 5.5-11 Owner decisions (default in brackets)

| # | Decision | Default |
|---|---|---|
| OD55-1 | Help caps for 5.5 | [raise by the measured need, +2.3 kB raw / +1.1 kB gzip, 0 images; else Notes only] |
| OD55-2 | Ship example day rates | [no: example durations and resource names only, every rate 0] |
| OD55-3 | Calculation API on the accounts server | [not in 5.5; file-based Batch run only. A server endpoint would be a web-only accounts release with its own privacy text] |
| OD55-4 | Journal well switches | [no: only actions that change data] |
| OD55-5 | Metric units in case files | [yes, per field, by the field's category; gas-basis categories (as the units layer lists them) imperial only] |
| OD55-6 | Explain button in the page header next to `?` | [yes; label "Why?"] |
| OD55-7 | Language-model assistant | [not planned; it needs a server, cost and privacy decisions] |
| OD55-8 | Cost card home | [Test Data Sheet step ⑦ plus "Cost this programme" in the test design tool; design tool only if `testlog` has no route] |
| OD55-9 | Currency | [free label ≤ 8 characters, no conversion; '' shows "cost"] |
| OD55-10 | Concepts per programme | [4] |

---

#### 5.5-12 Records

##### Wave 0 (lead, 2026-12-10, branch `v55/w0` from `42d1cb5` = 5.3 as merged and live)

Owner decisions: OD55-1 … OD55-10 are taken at their defaults (§5.5-11). Shipping order 5.1 → 5.2 → 5.3 → **5.5** → 5.4: 5.5 branches from the 5.3
tip; where the plan assumed a shape that differs from the shipped code, the shipped code wins and the deviation is recorded here (W0-C1 … C4 and the
re-check table). Owner decision on memory (2026-12-10, as in 5.3): `help-shots.test.js` may be run split (its `--check` run alone at 8192 MB) when the
full run is killed by the container memory limit; the 5.5 gates record which form ran.

Delivered (§5.5-6 lead row, §5.5-9):
- **Fixture** `_v5x-55-shapes.js` **`v5x-55-1` → `v5x-55-2`**, SHA-256 (LF) `09430dd97b68db1b55af5f29e8a2adb787cb322bb9da39b9475a85169ec359f4`, pinned in
  `v55-shapes.test.js` X55-1 and `v5-shapes.test.js` V5S10. Every time & cost number of `v5x-55-1` was recomputed twice — by an independent scratch
  script (118 checks) and inside the repo by X55-2 (the frozen rules written out once, mulberry32 + type-7 percentiles, no engine) — and **all hold**,
  including `TC_MC_B.meanCost` 186,218.32 (not printed in §5.5-5) and the pairing counts (B cheaper in 3,107 of 4,000; C in 4,000 of 4,000); the draft
  pairing (C drawing only its own 5 values) misses the C pins, so TC-CMP-UNEQ bites. The hierarchy / audit / API values are checked against the shipped
  code in X55-3 … X55-5 (the API cases on the shipped `WTS_gradient_compute`: 4,472 psig and 4,617.037680789469 psig exactly; the 5.0 journal folds 520
  appended entries to 500 kept + one summary ending at seq 20 and verifies; an edited entry 3 reads `brokenAt: 3`). No number changed; the version bump
  carries only the four corrections below.
- **Frozen copy** `prism-build/tests/_v55-frozen/29-multiwell-v53.js` = `42d1cb5:prism-build/29-multiwell.js` with the self-test stripped by
  `concat-round6.js` `stripSelfTest` and a three-line header, SHA-256 `81784dfff094427acd8f880a3b73d4e17af5ab7815f18247d20d2b773699d496` (X55-1 checks the
  body against the tag file when git is available; pinned in X55-1 and V5S10). Taken before the Wave-0 edit of 29 below. Never edit.
- **`29-multiwell.js`** (Round 6; XR-4 order 5.0 → 5.3 → **5.5 lead** → 5.5/L2): `G.WTS_wellsPageExt = []` at load (kept if a later file set it) and
  the loop at the end of `renderPage`: entries with a `render` function, ascending `order`, each gets its own `<div data-mw-ext="<id>">` appended to
  `#mw_root` after the built-in cards and `render(el)` once; a throwing extension is logged and the rest still render. With an empty list the page is
  byte-equal to 5.3 (X55-7 against the frozen copy: page HTML and report model). `#mw_root` carries `data-no-persist`, so extension controls are not
  autosaved (the Batch card stores nothing anyway). After this edit the file belongs to 5.5/L2.
- **Stubs** (5.3 pattern, Round 9, helper-module header, nothing queued in the methods register, nothing registered in `WTS_calcRegistry`):
  `49-calc-testcost.js` (`WTS_testcost`: estimate, compare, fromPlan, actualsFrom, rules, tri, triCdf, pct; `METHODS: []`; no `WTS_testcost_compute`),
  `49-calc-testcost-ui.js` (`WTS_testcostUi.mount / fromPlan`, touch nothing), `49-calc-api.js` (`WTS_calcApi`, `ENGINES: {}`, the eight functions),
  `49-calc-batch-ui.js` (`WTS_batchUi.render`; pushes **nothing** into `WTS_wellsPageExt`), `49-calc-explain.js` (`WTS_explain.build / has / syncHeader /
  open`; `register` only queues on `WTS_explain.queue`, which a lane build loaded later takes over). Each answers `{ok:false, code:'NOT_BUILT'}` and its
  name is in `window.__V5_STUBS`. Smoke: three stub-aware 5.5 checks (`WTS_testcost`, `WTS_calcApi`, `WTS_explain`; **360 → 363**). The plan's fourth
  smoke check (`PRiSM_percentile` is a function) is **left to the integrator** when 5.5/L1 adds the alias to 05 (a check that passes on its absence
  would test nothing).
- **Host patch** `v55-host-patch.js` skeleton: `EDITS` empty, frozen anchors `ANCHOR_E1` (the `#pgHelpBtn` tag), `ANCHOR_E1_CSS` (the line
  `.pg-help[hidden] { display: none; }`) and `ANCHOR_E2` (the H3 `WTS_help.syncHeader(page)` line in `render()`), and `PLANNED` = the 55-D10 edits as
  text (E1: `<!--v55-host-patch:E1-->` + `<button type="button" id="pgExplainBtn" class="pg-help pg-explain" aria-label="Explain this result" title="Explain
  this result" hidden>Why?</button>` after the help button, plus one `.pg-help.pg-explain` CSS line (auto width, pill shape, 12 px — the 28 px circle of
  `.pg-help` cannot hold "Why?"); E2: the guarded `WTS_explain.syncHeader(page)` line after the H3 line, marker `/* v55-host-patch:E2 */`). Lane 5.5/L3
  sets `EDITS` from `PLANNED` (it may adjust the replacement text; the anchors are frozen). `patch(html, edits?)` / `patchReport(html, edits?)` take an
  optional edit list so tests apply `PLANNED` in memory. The HTML is not patched at Wave 0.
- **Harness / tests**: `'v55'` appended to `HOST_PATCH_ORDER` (after `v53`); `v53-patch` V53P2 now checks "v53 right after the v51 pair" instead of "v53
  last" (the 5.3 V5P4 precedent). New `v55-patch.test.js` V55P1–P3 (order and reverse order of the 5.x patches, idempotence, anchors once and owned by
  help H3 only; API, dry run, harness order; `PLANNED` in memory: idempotent, byte-exact reversal, every earlier patch a no-op reporting `already`, and
  with the stub the button exists, stays hidden on seven routes and the report models are unchanged), `v5-patches` V5P6 (the 5.x patches in reverse after
  the fixed five = the fixed order), `v55-shapes.test.js` X55-1–X55-9 (X55-7 asserts only its own probe extensions — one pushed at load by a probe Round-9 file — and keeps the
  byte-equal comparison with the frozen 5.3 page only while 29 has no L2 tree API, so the lanes' cards do not break it), `v5-shapes` V5S10, `v5-names` lists every new 5.5 file (lane files skipped until
  they exist).
- Rounds 6 and 9 rebuilt (LF checkout: no CRLF step), www synced, `rebuild-check.js` ok.

Corrections (each proven on the shipped tree; the fixture keys carry the same text):

| # | Contract / fixture key | Was | Now | Why |
|---|---|---|---|---|
| W0-C1 | R-TC-ACT; `TC_ACT.periods / periodsExplicit / states / asOf_h / links` (new keys, same numbers) | "a step linked to a closed testlog period (`t1` set and `t1 ≤ asOf_h`) is done with `d = t1 − t0`; the period open at `asOf_h` gives `e`" | period i is **done** when the next period (i+1, list order) has started by `asOf_h` (`t0_next ≤ asOf_h`), with `d = t0_next − t0_i`; the not-done period with `t0 ≤ asOf_h` is **open** (`e = asOf_h − t0`); `t0 > asOf_h` → future; `t1` is never used as an end; `asOf_h` defaults to the last reading's `t`; a typed `actual_h` still wins | the shipped `WTS_testlog.periods(rows, opts)` (also `WTS_state.testlog.periods` on the page) gives `t1` = the time of the period's **last reading**, never null, also for the last period: the fixture readings (hourly 0–45 h, open at 9, close at 33) segment into C1 0–8, F1 9–32, B1 33–45 (X55-4). The drafted rule would give 8 h and 23 h for C1 / F1 and close the running shut-in (`done:12`). The new rule gives the frozen states (C1 9 h, F1 24 h, B1 open 12 h) from both the shipped list and an explicit `opts.periods` list (`t1: null` stays null), so every TC_ACT number stands. Also: `periods` needs the rows (`periods(rows, {setup})`), not `periods()`; the card reads `WTS_state.testlog.periods` on the testlog page (set by `calcTestLog`, cleared on a well change) — the design-tool mount has no actuals (U3 is a testlog story) |
| W0-C2 | C55-2 "a well's place is the additive `parent` field, written through the 5.0 Wave-0 `WTS_wells.meta(id, patch)`"; new `HIER_STORE` | `parent` via `meta()` | `parent` on the `wts_wells` entry and `tree` in `wts_wells`, kept by `_readReg`, `_writeReg` and module `wells` `read` / `write` themselves (5.5/L2); `meta()` is not used for the hierarchy | **R55-C2 fails**: `meta()` writes the separate job key `wts_wells_meta` = `{<id>: {…}}` (the 5.0 `tz` table) and accepts any field name, so a `parent` written there never reaches `wts_wells`; and `_readReg` / `_writeReg` / module read / write rebuild each entry as `{id, name, created, modified}`, so a switch drops `parent` and `tree` (X55-5 on the frozen module = the H6 behaviour the fixture already states). C55-2's `tz? (5.0)` on the entry is likewise not where 5.0 keeps it (it is in `wts_wells_meta`) |
| W0-C3 | C55-3 journal option; R55-C1; new `AUDIT_1.journalKey` | open: either the 5.0 key or a new `wts_audit_project` | **one journal**: `opts.journal` `'job'` and `'project'` both write `wts_audit_journal`; `wts_audit_project` is never created; the audit view needs no second tab | **R55-C1 false**: `wts_audit_journal` is already in 29-multiwell `JOB_KEYS` (5.0 put it there for this check), so `_isWellKey` is false; `wts_audit_project` would be a well key on the 5.3 tree (X55-5). L2 still adds the `opts.journal` option (accepted, validated, both values → the one key) so callers written to the plan work |
| W0-C4 | C55-5 "Visibility timing" (R55-C11 fallback "exactly one `document` listener on `wts:autosaved`"); new `EXPLAIN_1.listeners` | one listener | four: `document` `wts:autosaved`, `document` `wts:job-done`, `window` `prism:fit-updated`, `window` `prism:dfit-updated`, each calling `syncHeader(current page)`; no other listener (X55-9) | **R55-C11**: `render()` runs `__restorePageState()` (synchronous, fires input + change) before the H3 line, so pages that calculate on render / restore have their results at H3 (wellkill, testlog, flareghg, wellperf measured); pages that calculate on a button (aga3, choke, sep) have none, and their results come with a click, which schedules the page autosave → `wts:autosaved` 300 ms later (measured). A Build-up analyse also ends in `wts:autosaved` (its result flushes the page record) and then `wts:job-done` (measured). A **PRiSM Analyse fires no `wts:autosaved`**: listening on both `document` and `window`, the only event measured after Analyse is `window` `prism:fit-updated` (33-pta-core `_dispatch` → `G.dispatchEvent`; ≈ 1 s wall in the harness; X55-9 runs it). Results of Well Performance jobs, Well Dynamics runs and a DFIT analyse end with the 5.1 C51-6 `document` `wts:job-done` (emitters in the four sources, X55-9; run live by `autoreport.test.js`); DFIT picks / overrides fire `window` `prism:dfit-updated` (59 `_emit` → `G.dispatchEvent`; not observed live at Wave 0, source only). With one listener the main providers' button would stay hidden after Analyse / a job |

Re-checks R55-C1 … C12 on the 5.3 tree:

| Re-check | Result | Consequence for the lanes |
|---|---|---|
| R55-C1 | `_isWellKey('wts_audit_journal')` = **false** (in `JOB_KEYS` since 5.0, comment "R55-C1"); `wts_audit_project` = true | W0-C3: one job-level journal |
| R55-C2 | **Fails** (W0-C2) | 5.5/L2 extends the four registry functions; H1 / H3 / H6 as frozen |
| R55-C3 | **Pass.** `testlog` is a route (Well Test & Flowlines row 7) with ① Set-up, the tolerances card, ② Readings, `#tl_res` (③ periods, ④ clean-up, ⑤ checks) and the ⑥ Hand-offs card (`.rp-skip`) last inside `#tl_root`; the mount point for ⑦ is after ⑥, before `#tl_root` closes. `calcRegistry.testlog.status()` exists (returns state / text / next) | step ⑦ on testlog through `G.WTS_testlog_ext` (5.5/L1); actuals per W0-C1 |
| R55-C4 | **Pass.** Result container `#prism_dz_res`, footer row `#prism_dz_foot` (Keep for the report, Clear); `PRiSM_design.plan()` periods `{kind, dur_h, q, objectivesMet, t_rinv_h, rinv_ft}`, objectives `{kind, t_h, met, P10_h, P50_h, P90_h, method, verified, notReached, …}` (X55-6). On the L3 test spec the shut-in's governing objective is `dpResolve` (P50 193 h for a 48 h period): R-TC-PLAN uses its ratios as frozen | "Cost this programme" goes into `#prism_dz_foot` |
| R55-C5 | `append(entry)` takes one argument and refuses unknown kinds (`UNKNOWN_KIND`); `list()` takes none; `KINDS` = the six 5.0 kinds | 5.5/L2 adds kinds `well` / `batch` / `estimate`, `opts.journal` (W0-C3) and the `list({kind})` filter as planned; L1 / L3 handle `UNKNOWN_KIND` until L2 merges |
| R55-C6 | Better than the fallback: `WTS_buildup.page.state()` returns the page state `{analysis, review, signoff, …}` (the review already run with the page's evidence index); `WTS_buildup.review.run / check / ask / sha256` are public; `check(obj, analysis, idx?, ctx?)` builds the index itself when none is given; `ask` sets the withheld template verbatim (`EXPLAIN_1.buildupWithheldText`) | the provider reads `page.state().analysis` / `.review`, runs `review.check({values}, analysis)` per finding; `WTS_state.buildup` summary only when no page state |
| R55-C7 | **Pass.** `WTS_runSnap.sha256`, `WTS_xlsx.build / exportPage / fromReportModel`, `WTS_zip` exist; `PRiSM_autoInterp.canon` exists | hashes through `WTS_runSnap.sha256` + `canon(x, 'inputs')`; the workbook button shows |
| R55-C8 | **No registration API**: the palette `ACTIONS` is a closed `const` list in `v5-shell-host-patch.js` (frozen in `_v5-l8-shapes.js`); `WTS_shell` exposes `ACTIONS` ids only | no palette action in 5.5 |
| R55-C9 | The three anchors occur once in the fully patched host, but they are **not** "touched by no earlier patch": all three are text that `help-host-patch.js` H3 itself writes; no later patch (wts, v5-report, v5-shell, v5-calc, v51-xlsx, v51-tpl, v53) has them in its find / replace text (V55P1). Consequence: with v55 applied, help H3 can be reversed only after v55 (`unpatchedHtml(['help', 'v55'])` works, `unpatchedHtml(['help'])` alone does not; no test reverses help today). The H3 sync line sits in `render()` (not `nav()`), after `__restorePageState()` and before the `h2oil:pagechange` event | anchors frozen in `v55-host-patch.js`; V55P1 / V55P3 |
| R55-C10 | **Pass.** `collectPageReport(root, opts)` has `opts.charts === false` (skips canvas / SVG capture) | the generic provider may use the report walk with `{charts:false}` |
| R55-C11 | See W0-C4 | four listeners |
| R55-C12 | **Pass.** No `PRiSM_percentile` / `PRiSM_pct7` anywhere; 05's `_percentile(sorted, q)` is type 7 (l. 883; `_makeRng` l. 894, `G.PRiSM_rng` l. 2499 — the plan's l. 881 / 892 / 2497 moved by two lines) | 5.5/L1 adds `G.PRiSM_percentile` next to `G.PRiSM_rng` |

Other observations for the lanes (no contract change):
- Units (A3): `WTS_units.gasBasis.CATEGORIES` now also lists `gasPI` (+1, Build-up gas PI, 5.0) besides the eight the plan names; it is read at call time,
  so no change. `pressureG` ids are `psig` / `kPa`, `gasRate` `MMSCFD` / `Mm3/d`; `convertCategory(1000, 'pressureG', 'metric', 'imperial')` =
  145.0376807894691 exactly (= `API_UNIT_1.p_psig`).
- The wells guide's `reviewedSrc` hashes the host `__renderWells` only, so the Wave-0 edit of 29 leaves it current; the testlog guide hashes
  `49-calc-testlog.js` (5.5/L1 makes it stale; the integrator re-stamps it with the help text).
- `WTS_wellsPageExt` extensions run inside `renderPage`, i.e. before the host restore; the Batch card has no autosaved control (`#mw_root` is
  `data-no-persist`).

Help budget (§5.5-8, measured on the 5.3 tip; no cap changed at Wave 0):
- Text: 401,527 B raw of the 401.53 kB `SUM_CAP` (**3 B left**), 139,391 B gzip of 139.4 kB (9 B left). Per file: welltest 42,237 / 42,240 (3 left),
  overview 9,997 / 10,000 (3), start 25,184 / 25,190 (6). So under OD55-1 the integrator raises `SUM_CAP` / `GZIP_CAP` and the three per-file caps by
  exactly the measured need of the written text (plan +2.3 kB raw / +1.1 kB gzip).
- Per-guide serialised caps (6 kB each): `testlog` 2,062 B, `wells` 1,390 B (`JSON.stringify` of `WTS_help.load().guides[route]`, the cap test's
  measure) — both have room for the §5.5-8 additions (≈ 1.16 / 0.68 kB raw).
- Images: 8,208,714 B in 227 shots of the 8.27 MB cap; 5.5 takes no shot. Shots that may go stale: the `wells` page shots once the Fields and pads
  / Batch cards exist, and any header shot once `#pgExplainBtn` can show (hidden when there is nothing to explain).

Gates at Wave 0:
- `node --check` of the extracted main script; smoke **363 / 363** (the 5.0 stub warning lists the five 5.5 stubs); `rebuild-check.js` ok.
- `accept-test --sources` (one process at a time, 4096 MB; help-content 6144 MB): v55-shapes 9 / 9, v55-patch 3 / 3, v5-shapes 10 / 10, v5-names 1 / 1,
  v5-patches 6 / 6, v53-patch 3 / 3; regressions platform-multiwell 12, v53-scope 3, store-project 5, calc-registry 6, audit 6, sidebar-nav 9, int-v51 7,
  int-v51r 9, int-v52 5, v53-shapes 6, v53-names 1, platform-export 6, acct-cloud 27, testlog-page 11, prism-design 10, methods-register 6,
  help-content 8 — all green; v55-shapes, v55-patch and v5-shapes also green with `--html`. `int-v5` 4 / 5: IV1 ("no Wave-0 stub left") is **red by
  design** until all three 5.5 lanes merge (release gate).
- Hash pins: V5S1 (5.0), V5S6 (5.1), V5S8 (5.2), V5S9 (5.3) unchanged; V5S10 (5.5) new; every other frozen fixture untouched (`git diff --name-only
  42d1cb5` lists no file under `tests/_wp-v42/`, `tests/_wts-*`, `tests/_v5-l*`, `tests/_v5x-5[1-4]*`, `tests/_v53-frozen/` or the other frozen fixtures).
- Not run at Wave 0 (integrator gates): the full `accept-test --html --integration`, `wellperf-validate`, `welldyn-validate`, `dfit-validate --quick`,
  `help-shots --check`, `gui-sweep`, `ux-layout-check`, `wts3d-test`, `wts-calc-golden`, server tests (no server change).

##### 5.5/L1 — Time & cost (lane, 2026-12-10, branch `v55/L1` from `v55/w0`)

Built as planned (§5.5-6 5.5/L1, C55-1 with W0-C1); OD55-1 … OD55-10 at their defaults; fixture `v5x-55-2` untouched (V5S10 / X55-1 green).
- **`05-regression.js`** (phase 3+4): one line, `G.PRiSM_percentile = function (sorted, q) { return _percentile(sorted, q); }` next to `G.PRiSM_rng`
  (R55-C12: no other name existed). The LM bootstrap is unchanged: TCE6 runs `PRiSM_bootstrap` in this build and in a build with the 5.3 tag file
  (`42d1cb5`) and compares the ci / percentiles as text (identical). The smoke check "`PRiSM_percentile` is a function" stays with the integrator.
- **`49-calc-testcost.js`** (`WTS_testcost` 1.0.0, replaces the Wave-0 stub, leaves `__V5_STUBS`): `estimate`, `compare`, `fromPlan`, `actualsFrom`,
  `rules`, `tri`, `triCdf`, `pct` plus the test helper `triMeanAbove`; `window.WTS_testcost_compute(input) = estimate(input.prog, {keepSamples, asOf_h})`
  (C55-4: `allowSmallN` and `actuals` are not taken from files). Six register rows (`testcost.costModel`, `.triangular`, `.independence`,
  `.planSpread`, `.percentile`, `.rules.example-1`), all `assumption`, `isDefault:false`, none verified (D17).
- **`49-calc-testcost-ui.js`** (`WTS_testcostUi` 1.0.0 `mount / fromPlan / read / estimateNow / reportBlocks / hasEstimate / state`): the card "⑦
  Programme & cost" (ids `tc_*`, root `#tc_root` `data-no-persist`), closed + `.rp-skip` / `data-rp-nosnap` until a `wts_testcost` key exists or the
  user presses Open; concept tabs (≤ 4: add / copy / delete, name in the card), steps table (kind, label, lo / ml / hi with the units-layer `time`
  label, source chip, test period select + typed actual on the testlog host, per hour, fixed), resources table, samples / seed / correlation, rule
  set select, From the test design (the kept PRiSM plan), From the rule set, Save durations as my rule set (`wtspref_testcost_rules`, ≤ 10 / 20 kB),
  Estimate, Record estimate; results `#tc_res` (estimate box, cost to date / EAC box, by step, by resource, S-curve canvas, comparison + "row cheaper
  than column" matrix, Notes). Text inputs parsed with `WTS_numFormat.parse` (decimal comma). Re-paints on `wts:number-format-changed` /
  `wts:unit-system-changed`; re-estimates on `wts:testlog-changed` only when its actuals change; on a well / project change the card on screen
  re-reads storage at once (also a rename or switch without a page re-render). Every change of the programme drops the shown estimate (result box,
  `WTS_state.testcost`, the status text) until Estimate; Record always estimates the programme it records. The action rows are `.rp-skip` but not
  `data-rp-nosnap`, so the Quick Report page snapshot taken after Estimate carries the estimate; the closed card keeps both.
- **`49-calc-testlog.js`**: `G.WTS_testlog_ext` (array, kept if set) and `_mountExt(root)` after `calcTestLog()` at the end of `render` (own
  `<div data-tl-ext="<id>">` after ⑥ inside `#tl_root`, ascending `order`, a throwing extension logged); `status()` = the 5.0 status plus
  ` · <ext text>` (≤ 80) when an extension returns one — the card returns "cost P50 …" only once it has a stored programme and an estimate.
- **`39-prism-design.js`**: `#prism_dz_cost` "Cost this programme" in `#prism_dz_foot` (R55-C4), enabled with Keep after a run, calls
  `WTS_testcostUi.fromPlan(lastPlan)` (confirm when the active concept has user steps; writes `wts_testcost`; `WTS_nav('testlog')`, the card opens with
  a one-time message); `PRiSM_reportSectionsExtra` entry `{id:'testcost', title:'Test programme cost', order:81}` (when a stored programme estimates).

Numbers (engine, n 4,000, seed 1, vs §5.5-5): TC-ML-A 93 h / **175,587.5**; TC-MEAN-A 102.2667 h / 187,892.78; σ 7.05707 h / 9,689.676; TC-TRI-1
13.101021; TC-CORR-MC 84.3291 / 100.4743 / 122.3797 h, 163,991.35 / 185,509.64 / 214,681.84 (mean 187,575.11); TC-S1 111.3446 h / 200,884.58; TC-N5
173,358.85 / 180,655.75 / 203,746.47 (times 91.3959 / 97.2735 / 113.5667); TC-MC-A 93.571 / 101.763 / 111.358 h, 176,043.17 / 187,252.09 / 200,456.60
(mean 187,761.13); TC-MC-B 175,090.26 / 185,817.65 / 197,868.62; TC-CMP rank B 1, dP50 −1,434.44, pCheaper 0.77675 / 0.22325 (3,107 of 4,000);
TC-CMP-UNEQ C 163,613.19 / 174,921.75 / 188,014.45, pCheaper 1 / 0, STEPS_DIFFER; TC-ACT states as frozen from both period lists, cost to date
**107,200**, EAC 179,187.5 / 185,426.11; TC-ACT-MOB 107,200 / 181,187.5; TC-PLAN-1 steps = FIX-TC-A, governing radial / rinv, 9 / 10 / 13 and
9 / 12 / 18 — every pin within the fixture tolerance (most to the last printed digit).

Deviations from the plan text (shipped code / honest closest):
- **σ** is the exact value, not a sample statistic: Σ c_j² var_j for independent durations (TC-SD-A 7.0571 h at 1e-3 is out of reach of a sample σ
  at n 4,000, standard error ≈ 0.08 h); for `corr:'full'` the comonotonic variance by a 4,096-point midpoint quadrature over u (TCE3 checks it with an
  independent Simpson). It is still null under NO_RNG, as the frozen rule says.
- **EAC** `ml` uses the mode of the open step's truncated triangle, max(ml, e) (e ≥ hi → e), and `mean` the conditional mean E[d | d ≥ e] in closed
  form (the fixture has e below lo, where both equal the plain values). `eac` also carries an additive `time_h {ml, mean, P10, P50, P90}`.
- **Typed actuals without a period list**: a typed `actual_h` alone makes `toDate` / `eac` non-null (the step is done); an unlinked step with no
  actual is `future` (its sampled duration), also when a later step has started.
- Additive codes **NO_STEPS** (empty programme / no concept) and **BAD_ID** (step / resource id outside `^s\d{1,3}$` / `^r\d{1,3}$` or used twice);
  errors and warnings are `{code, msg}` and a failed result carries `code` = the first error.
- `compare` warns STEPS_DIFFER when the step counts **or the kind sequences** differ; without the generator it ranks by the mean, `pCheaper` null.
- `fromPlan` clamps an inconsistent objective (P10 above P50) to lo ≤ ml ≤ hi, skips a period without a positive duration (PLAN_NO_P50 warning, NO_PLAN
  when none is left), returns an additive `governing[]`, labels the steps Rig-up / Clean-up / Flow n / Shut-in n / Sampling / Rig-down, and adds the
  rule set's resource names (rate 0, first to last step) only when the concept has no resources.
- The S-curve is the cumulative cost at the **most-likely durations** (mobilisation at a resource's first step, fixed costs at the step start,
  demobilisation at the end): a "cumulative P50" is not additive over steps. The rule-set editor is the steps table plus "Save durations as my rule
  set" (no separate editor).
- Record estimate: `WTS_audit.append({kind:'estimate', route, text}, {journal:'project'})`; the 5.0 journal answers UNKNOWN_KIND until 5.5/L2 merges,
  so the card says "recorded in the card only" (TCU7 tests both answers); `hash16` = `WTS_runSnap.sha256(canon(prog, 'inputs'))` first 16 hex.
- "From the test design" asks before replacing steps that are the user's: `src:'user'`, or any step with a period link, a typed actual, a cost per
  hour or a fixed cost (the plan said "user steps"; typed money on plan / rule steps counts too).

Tests (36; each fails on `v55/w0` — checked by putting the five owned sources back to the base and running the three files: 34 / 34 red, and
TCU10 / TCU11 red on the stub and on this lane's first card build): `testcost-engine` TCE1–TCE16, `testcost-plan` TCP1–TCP9, `testcost-ui` TCU1–TCU11 (TCU8 compares the testlog report model and `status()` with a
build that carries the Wave-0 stub of the card, `a110fd3`).

Gates (this branch; one process at a time, 4096 MB, help 6144 MB):
- Rounds phase 3+4, 8 and 9 rebuilt (LF), www synced; `node --check` of the extracted main script ok; smoke **363 / 363**; `rebuild-check.js` ok.
- `--html --integration` (and `--sources` for the lane files, testlog-page, prism-design): the three lane files 36 / 36; testlog-engine 10, testlog-handoff 5, testlog-page 11, testlog-report 3, prism-design 10;
  phase 3+4 / bootstrap users wp2-regression 20, async-identity 9, prism-refs 7, dfit-hooks 14, wp3-interpretation 15, wp12-rta-dca 20, wp9-report
  18, wcd-engine 8; v55-shapes 9 (X55-8 on the built branch for the two L1 namespaces), v55-patch 3, v5-shapes 10, v5-names 1, v5-patches 6,
  methods-register 6, calc-registry 6, audit 6, store-project 5, platform-multiwell 12, sidebar-nav 9, int-v51 7, int-v52 5, v53-shapes 6 — all green.
- Expected red, left to the integrator: `int-v5` IV1 (stubs `WTS_calcApi`, `WTS_batchUi`, `WTS_explain` until L3 merges); `help-content` 7 / 8 —
  the testlog guide's `reviewedSrc` is stale (49-calc-testlog.js changed, as the Wave-0 record foresaw) and the guide must list or `notDocumented`
  the card's controls (first reported: `#tc_open`) — help files are the integrator's (OD55-1 text).
- Budgets (vm harness): estimate n 4,000 × 40 steps 36 ms, compare of 4 concepts 112 ms, testlog render with the open card and an estimate 27 ms
  (Chromium budgets 60 / 250 / 100 ms not measured in a browser here).

##### 5.5/L2 — Hierarchy + per-event audit (lane, 2026-12-10, branch `v55/L2` from `v55/w0`)

Files: `prism-build/29-multiwell.js`, `prism-build/49-calc-audit.js` (owned); new tests `wells-tree.test.js` (WT1–WT10), `wells-audit.test.js`
(WA1–WA7), `wells-compat.test.js` (WC1–WC4); one edit outside the lane list: `tests/audit.test.js` AJ3 (a 5.0 test that asserted `well` / `batch` /
`estimate` are refused — the planned C55-3 change; it now refuses `wells` / `batches` / `cost` / '' / 'SAVE' and WA3 asserts the new kinds are
accepted). Rounds 6 and 9 rebuilt, www synced, smoke 363 / 363, `rebuild-check` ok. Fixture, frozen copy, help, RELEASE_NOTES untouched.

Built (C55-2, C55-3 as corrected by W0-C2 / W0-C3):
- Storage (HIER_STORE): `parent` on the `wts_wells` entry and `tree` = `{next:{f,p}, nodes:[{id, kind, name, parent}]}` on the registry, kept by
  `_readReg`, `_writeReg` and module `wells` read / write (appended after the 5.3 keys, written only when set — H1 / H2). `_cleanTree` validates ids /
  kinds / names / pad parents and the 50 / 200 caps and raises `next` to at least max existing number + 1 (H5, also for a hand-edited `next` below the
  ids in use). After the last node is removed `tree` stays as `{next, nodes:[]}` (no id reuse), and `tree().empty` is true.
- API: `tree()`, `addNode` (errors `name` / `parent` / `too many`, plus **`kind`** for an unknown kind and `quota` for a refused write — not in the
  frozen union; recorded), `renameNode`, `removeNode` (H4), `move`, `siblings`, `groupByClientField`; `list()` rows gain `parent` / `pad` / `field`
  only when the parent resolves (H3); `table()` gains `groups` (labels per well) only when a node exists; `wts:well-changed` detail gains `action`.
- UI: switcher `<optgroup>`s ("Alpha", "Alpha · Pad 1", field-less "Pad 2", then "Other wells"; empty groups left out; flat without nodes); the
  "Fields and pads" card on `wells` before the Notes card, `rp-skip` (a management card: the page report of a flat project stays equal to 5.3, WC1);
  the grouping reaches reports through a "Field / pad" row — the first **body** row of the Key results table and of the comparison snapshot (the
  host report walker takes the last `<thead>` row as the column heads and keeps body rows, so the well names stay the heads; WT9 checks the page
  report model). The card's pad-field
  select has no id (`data-mw-pad-field`), so the help page-control check stays green until the integrator documents the card (OD55-1).
- Audit: kinds appended (`KINDS` = the six 5.0 kinds, then `well`, `batch`, `estimate`), `append(entry, opts)` with `opts.journal` 'job' (default) /
  'project' → the one key (`JOURNALS`), any other value `BAD_JOURNAL` (nothing stored), `list({kind, journal})`, `VERSION` 1.1.0; no second key and no
  second view tab (W0-C3). Entries are written by 29 at call time (`G.WTS_audit`, guarded; a refusing 5.0 journal never fails the action) only after
  the registry write succeeded; route `wells`; names shortened to 40 characters inside the templates so every id survives the 200-character cap.

Decisions where the plan left room (tested):
- H3: a dangling `parent` is kept by `_readReg` / `_writeReg` (switches and project open rewrite nothing) and dropped by the next hierarchy change
  (`move`, node add / rename / remove, grouping); module `write` adds one `loadWarnings` string per such well ("<name>: field / pad <id> not found —
  shown as unassigned"), after the 5.3 "storage full — not loaded" warning so that console text stays true (WT2).
- H7: a new well inherits the active well's pad only (an active well placed directly in a field → the new well is unassigned); a duplicate keeps the
  source's pad or field (WT4).
- H8: applied on `move` only (the active well's `WTS_state.clientInfo.fieldName`, set only by an older file's in-memory copy, follows too); a move to unassigned or to a field-less pad leaves `ci.field` alone; `renameNode` does not touch `ci.field`; the parked
  well's copy is read and written through `_blob` / `_writeBlob` (store-aware) and a parked move is refused while the store is loading (WT5).
- `siblings`: the pad's other wells; for a well placed directly in a field, every other well of that field (direct or on its pads); else [].
- `groupByClientField`: unassigned wells only (placed wells stay), an existing field of the same name (ignoring case) is reused, idempotent; journal
  = one entry per new field + one summary entry (WT7, WA5).
- The automatic "Well N" → Client & Well Info name is journalled like a rename (no event, as in 5.3; WA7).
- Actions journalled: create, duplicate, rename, delete, move, node add / rename / remove, copy inputs, grouping (WA5); switches, project open and the
  rollback path are not (OD55-4; WA4: two switches leave the journal byte-equal).

Numbers against the fixture (all exact): HIER_1 `tree()` deep-equal, `siblings('w1')` = ['w2'], `removeNode('p1')` moved 2 → parent f1, next pad
`p2`, `tree.next.p` 3, H6 after the frozen 5.3 switch: 3 wells, `tree` false, every blob and each well's flare input kept (WC3); AUDIT_1 kinds
['well' ×4], seq 1–4, verify ok, entry 4 "Well 'B-2 renamed' (w2) moved to field 'Alpha' (f1)", edited entry 3 → brokenAt 3, fold 520 → 500 + one
summary ending at seq 20 (counts.well 20), a switch adds 0 entries, journal key `wts_audit_journal` (no `wts_audit_project`).

Deviations / findings (for the integrator and the owner):
- **Cloud history does not carry the grouping** (contradicts "the cloud history carries the new keys"): W0-C2 put `tree` / `parent` inside the
  `wells` module, and the 5.0 cloud split (`67-cloud-sync.js` `split`, an ACCT file outside this lane) keeps `{id, name, created}` per well and its
  `assemble` rebuilds the module without them. A cloud version therefore opens flat (like H6); the local registry and project files keep the
  grouping; a flat project's vhash is equal under 5.5 and 5.3 (WC4, the lane gate), and a grouping-only change does not change the vhash (a linked
  project looks saved). Only Open / history / revert apply a cloud payload, so nothing local is flattened by a Save. Minimal later fix (an accounts
  change): carry `parent` in the core well list and `tree` in the core, restore both in `assemble`. The release note should say cloud versions open
  without the fields and pads. Not fixed here (no ACCT edit in 5.5; no second store, 55-D5).
- Pre-existing (5.0, not changed): 67's own `JOB_KEYS` lacks `wts_audit_journal`, so in a cloud version the journal rides in the active well's part;
  opening a cloud version with another active well (`opts.activeWell`) leaves it in a parked blob where 29 never reads it back.
- `wts:well-changed` now also fires for `move` / `tree` / `copy` (frozen C55-2). Listeners that treat it as "the well changed" react as they do to a
  rename today: Well Dynamics discards a held run (49-calc-welldyn `gone`), Build-up Surveillance cancels a running analysis and resets its page memory
  (49-calc-buildup), the Test Data Sheet drops its cached rows; they can ignore `detail.action` 'move' / 'tree' in a later release (owners of those files).
- Each tree action on the card calls `renderPage`, which re-renders every `WTS_wellsPageExt` card: 5.5/L3's Batch card should keep its loaded file /
  results outside its container (or accept a re-render) — for L3 and the integrator.
- Well ids are still reused after a delete (`_newId` = max + 1, 5.3 rule), so "(w3)" in the journal can name two wells over time; the entries carry
  the names, and node ids never repeat (H5).
- Budgets: tree operations (vm harness, 11–12 wells) median addNode 1.03 ms / move 1.11 ms / tree() 0.05 ms / siblings 0.03 ms (WT10 asserts the
  median of the four ≤ 5 ms); a well switch, interleaved A/B against the frozen 5.3 module (6 wells, 40 switches each): median 22.76 ms (5.5, flat) /
  23.00 ms (5.3) / 23.34 ms (5.5, grouped) — ratios 0.989 / 1.015, inside ± 5 %.

Gates (one process at a time, 4096 MB; help-content 6144 MB), `--html` after the rebuild: wells-tree 10 / 10, wells-audit 7 / 7, wells-compat 4 / 4,
audit (incl. wells-audit) 13 / 13, platform-multiwell 12, platform-export 6, acct-cloud 27, store-project 5, v55-shapes 9, v5-shapes 10, v5-names 1,
v55-patch 3, sidebar-nav 9, calc-registry 6, acct-host 31, acct-fuzz 1, buildup-page 32, buildup-store 13, report-v5 13, runsnap 12, verify 10,
testlog-page 11, v5-w0-units 6, v53-scope 3, wcd-page 5, wellperf-review 24, autoreport 8, int-v51 7, help-content 8, help-page 11,
acct-lswrite-scan 2, calc-g5 19, fmt-f47 8, modbus-wellos 10, store-migrate 6, units-f47 12, units-sweep 8, v3-ux 16, v53-names 1, v53-shapes 6 — all green;
int-v5 4 / 5 (IV1 red by design until all three lanes merge). Every new test fails on the `v55/w0` sources (21 / 21 run with the base 29 and audit).
Not run: the full `--integration` suite, help-shots (the `wells` shots may be stale once the card shows — integrator), gui-sweep.
##### Lane 5.5/L3 — Calculation API + Explain (2026-12-11, branch `v55/L3` from `v55/w0`)

Delivered (§5.5-6 lane row): `49-calc-api.js` (`WTS_calcApi` 1.0.0, replaces the stub), `49-calc-batch-ui.js` (`WTS_batchUi`, pushes `{id:'batch',
order:20}` into `WTS_wellsPageExt`), `49-calc-explain.js` (`WTS_explain` 1.0.0, keeps the stub's object and `queue`), `v55-host-patch.js` (`EDITS =
PLANNED`, text unchanged), `docs/CASE-FORMAT.md`, `ios-styles.css` section 13 (`html.ios-app #wts_explain_dlg`), tests `calcapi-engine` CA1–CA11,
`calcapi-batch` CB1–CB5, `explain` EX1–EX8 (24 against the plan's ≈ 30 — the same coverage, bundled; the 23 of the first run fail on `v55/w0`, checked by running them with the Wave-0 stubs restored, and EX8 needs the built `WTS_explain` too). Round 9
rebuilt, www synced, `rebuild-check` ok. The host HTML is **not** patched with v55 on disk (as 5.3: the integrator runs `--apply`); the lane tests
apply it in memory (`hostPatches: ['v55']`). No candidate engine added (§5.5-3: optional). No D17 row (§5.5-4: N/A).

Numbers vs the fixture (all through `parse` + `runCase` on the shipped engines): API-GRAD-1 pBot **4,472** psig (tol 1e-9); API-UNIT-1 1,000 kPa →
145.0376807894691 psig → pBot **4,617.037680789469** (tol 1e-6); API-EXPECT-1 `fails[0] = {path:'pBot', want:4472.5, got:4472, tol:0.1}`; API-BAD-UNIT
`atm` → BAD_UNIT; API-GAS-BASIS `Mm3/d` → GAS_BASIS_UNIT (also sandLoading, heatingValue and a category added at run time with `gasStd: -1`);
API-OBJ-1 flat c1 → BAD_FIELD, `y.c1:'x'` → BAD_FIELD on `y.c1`, example = the direct call; API-PARSE-1 each of the eight codes alone; API-ID-1
deep-equal for the four loaded engines and equal to the page results on the page defaults (gradient / wellkill `WTS_state.*.result`, flareghg /
h2sroe page state); API-HASH-1 equal hashes Imperial / point vs Metric / comma while the message texts differ.

Deviations from the plan text (the shipped code wins):
- **wellkill reads `i.rheo`** (5.3/L2 K3d) — not in the C55-4 table. It is in the schema as an optional `object` with `schema:'RHEO'` (checked by the
  engine / `WTS_hydraulics`; absent = Newtonian), so API-SCHEMA holds both ways.
- **Unit ids** are the units layer's: `densityLiquid` `lb/gal` / `kg/L` (the plan wrote ppg), `temperature` `F` / `C`, `pressure` `psi` / `kPa`.
  A category whose two ids are the same (`%`, `hr`, `ppm`) takes the value unchanged.
- **flareghg `y` sub-schema**: `COMP` is file-local in 43, so the API holds the 12 keys (`WTS_calcApi.FLARE_COMP`) and CA1 compares them with the
  `COMP` array read from the source file (the plan's "generated from the engine's COMP list" is a source pin instead).
- **Error objects** are `{code, path?, msg}`; an engine's string message gets code `ENGINE`; an engine that throws gives `ENGINE_ERROR` (one
  run code added to the frozen list; nothing in the shipped engines throws on the fixtures). `ENGINES[k].version` is `'1'` (no engine module has a
  VERSION) and `list()` reports `WTS_testcost.VERSION` once 5.5/L1 is loaded.
- **Hash rule (A5 / 55-D8) made mechanical**: `hashes.outputs` takes numbers, booleans, null and identifier-like strings `^[A-Za-z0-9_.:-]{0,40}$`
  only; every other string and the keys `errors`, `warnings`, `msg`, `text` are left out (CASE-FORMAT.md §5). A cancelled run adds `cancelled` /
  `planned` to the results file; a finished one has exactly the C55-4 keys.
- **testcost** is listed and answers MISSING_ENGINE until 5.5/L1 adds `WTS_testcost_compute` (CA6 / CA11 take both branches; CA1 checks the wrapper
  reads only `input.prog` / `input.opts` once it exists). Its example has rates 0 (OD55-2).
- **Explain generic path** reads the verdict lines and the Notes box of `#pgBody [id$="_res"]` from the DOM directly (R55-C10 fallback):
  `collectPageReport` stamps `data-rp-note` on the page, so it is not called. `WTS_methods.list()` has no `usedBy` filter (5.1 record), so the
  provider filters the rows itself; method badges are capped at 12 (provisional / assumption first, "N more … in Settings → Methods register") and
  never count for X-HAS. The Notes box is a `caution` item. The Test Data Sheet provider also lists `WTS_state.testcost` warnings / label (5.5/L1).
  The dialog is appended to `document.body` (outside `#pgBody`), and `syncHeader` with a new page closes it. No palette action (R55-C8).
- **A PRiSM result = a fit** (`PRiSM_getLastFit()`): `PRiSM_interpretCurrentFit()` also interprets hand-set parameters without a fit, so the
  interpretation items (and the button) appear only once a fit exists (EX1 asserts hidden with no data and with the sample before Analyse);
  `st.interp` is read, `PRiSM_interpretCurrentFit` (pure) only when none is stored. The DFIT label note shows without a fit.
- **Well Performance** items are the page's own `WTS_wp_check` result (`WTS_wellperf_page.state().chk`, kept by the last solve) plus
  `WTS_state.wellperf.flags` — not a re-run of the check on `WTS_wp_model.read()`, which lacks the page scalars (EX8).
- **X-HAS on button-calculated pages**: AGA-3 shows numbers without a verdict, Notes or warning, so its button stays hidden after Calculate
  (method badges alone do not count); EX3 proves the `wts:autosaved` listener on Flare (hidden at the sync point and right after the click,
  shown after the autosave).

Gates (one process at a time, 4096 MB; help 6144 MB): smoke **363 / 363**; `node --check` of the extracted main script ok; `rebuild-check` ok;
`--html`: calcapi-engine 11 / 11, calcapi-batch 5 / 5, explain 8 / 8, v55-shapes 9 / 9 (X55-8 takes the built branch for the three L3 namespaces),
v55-patch 3 / 3, v5-patches 6 / 6, v5-names 1 / 1, calc-wellkill 8 / 8, calc-new3 7 / 7 and calc-new4 7 / 7 (flare / H2S), calc-p7-base 14 / 14,
platform-multiwell 12 / 12, int-v51 7 / 7, int-v52 5 / 5, calc-registry 6 / 6, methods-register 6 / 6, sidebar-nav 9 / 9, help-page 11 / 11,
help-guide-sync 6 / 6, acct-ios 10 / 10, cheminj-info 14 / 14, platform-reports 6 / 6, v3-ux 16 / 16, ios-native 5 / 5; `publish-site --check` ok.
With v55 applied on disk temporarily (`--apply`, then `git checkout`): explain 8 / 8, v55-patch 3 / 3, help-page 11 / 11, help-content the same single
failure as below (the header button is outside `#pgBody`, so it adds no help-control finding). **Red, for the integrator:** `help-content` 7 / 8 — the wells guide (48-calc-help-overview.js, integrator-owned, OD55-1)
must document the Batch card controls `bt_file`, `bt_text`, `bt_validate`, `bt_run`, `bt_cancel`, `bt_example` (inputs[] or notDocumented);
`int-v5` IV1 waits for 5.5/L1 (`__V5_STUBS` = WTS_testcost, WTS_testcostUi). Not run: help-shots (8192 MB, integrator), gui-sweep,
ux-layout-check (no browser run in the lane).
Budgets (vm harness, not Chromium): parse 500 cases ≈ 1.0 ms (budget 100), a gradient case ≈ 0.18 ms (1), `syncHeader` ≈ 0.8 ms (5),
`build('wellkill')` ≈ 2.2 ms; `build('prism')` on the demo fit asserted < 300 ms in EX1 (Chromium budget 30 ms, not measured in a browser).

---

##### Integration (integrator, 2026-12-10, branch `v55/int` from `42d1cb5`)
- Merges: v55/w0, v55/L1 (db9eaff), v55/L2 (c0a04ec), v55/L3 (a2df1bb), all --no-ff; conflicts only in PROJECT-NOTES and this file (union, every lane
  line checked present). Each lane source / test file equals its lane copy. Rounds 3+4 / 6 / 8 / 9 rebuilt (the merged combined files were already the
  build), v55-host-patch --apply after the eight earlier patches (E1, E2 applied), www synced, LF.
- Decisions: OD55-1 … OD55-10 at their defaults. Help caps raised by the measured need (OD55-1): welltest 42.24 → 42.87 kB, overview 10 → 10.57 kB, start
  25.19 → 25.44 kB, SUM_CAP 401.53 → 402.98 kB (measured 402,978), GZIP_CAP 139.4 → 139.92 kB (139,917) — below the asked +2.3 / +1.1 kB; no new shot,
  releasenotes / wells view shots re-taken for their fingerprint (images 8,211,530 B).
- Deviation from the release summary (L2 finding, recorded, not fixed): cloud versions carry no fields / pads (the 5.0 cloud split keeps id / name /
  created per well) — the release summary sentence is corrected above and a web-only release-note item says so. It sits outside the ACCT markers
  (platform:'web', hidden in the app) so the account block hash is unchanged (sha384-bje9GPPG…, the 5.3 value; acct-hash.js). Also recorded, 5.0 and
  unchanged: 67's own JOB_KEYS lacks wts_audit_journal, so a cloud version carries the journal inside the active well's part.
- Seams found and fixed: calcapi-batch CB2 (a run now writes its one batch journal entry), acct-lswrite-scan (testcost-ui fallback), units-f47 UA10
  (the Batch run Format view names imperial and metric unit ids on wells, by design); GUI sweep: Batch Cancel displayed while idle (.btn overrides
  [hidden]) and Example case file inert before a run; the Explain dialog doubled a verdict line's mark. New tests int-v55 I55-1 … I55-6.
- Gates (built HTML): smoke 364 (+ the PRiSM_percentile check); acceptance 3198 unique (3197 in the full run: 3186 passed, the rest fixed or run split —
  help-shots.test.js 8 tests by name + help-shots.js --check alone at 8192 MB, owner memory decision); validators, golden, server 286/286, live bundle,
  publish / guide / shots checks, ux-layout-check --web ok; wts-sim-perf pooled median 1.053–1.058 (gate 1.05; the 5.2 / 5.3 machine noise, no
  simulator change); wts3d 147/149 (LF). Budgets in Chromium not measured beyond the GUI sweep (lanes measured the vm harness only).

## 4. Owner decisions (defaults the lanes build with)

### 4.1 Cross-release decisions

| # | Decision | Default |
|---|---|---|
| XO-1 | 5.2 nav tables: host data edit or a tiny patch script (XR-10) | host data edit by the integrator, like `RELEASE_NOTES` |
| XO-2 | Release order | 5.1 → 5.2 → 5.3 → 5.5 → 5.4 (X-D2) |
| XO-3 | Hub name for `casing` + `integrity` (= O52-4) | "Casing & Integrity" |
| XO-4 | Bending in the 5.2 von Mises check (O52-7, absorbs P-O7) | on by default from the survey DLS; 5.4 adds no switch |
| XO-5 | Reference documents still missing (merged list, §4.3) | ship provisional; a D17 row flips only when the book answer is reproduced in a test |
| XO-6 | Scope: the drilling-side items listed as "Not planned" in docs/WELL-DESIGN-PLAN.md §3 (BHA editor and drilling torque & drag, casing wear, nozzle / bit hydraulics optimisation, heave surge / swab, compositional EoS thermal simulator, legacy drilling-database migration, organisational certifications) and the anti-collision page / geodetic CRS / industry error-model codes (§1 row 75) | out of 5.1 – 5.5; none has a lane, a file or a test here. Hole cleaning and heave surge / swab are also listed as 5.3 limitations |
| XO-7 | The two optional 5.0 hooks of docs/WELL-DESIGN-PLAN.md §4 | (1) run-snapshot fields in the 5.0 report model: **not needed in 5.0** — 5.1/L2 builds the snapshot from the shipped R-FP canonical model and adds only writers (51-D5, C51-5); (2) `planned` register entries for the 5.2 methods: **rejected** — the frozen 5.0 `WTS_methods` status enum is `verified` | `provisional` | `assumption` (`_v5-l5-shapes.js`), so each 5.x release registers its own entries when it ships (5.2 `integrity.*`, 5.3 `hydr.*` / `wcd.*` / `wk.*`, 5.4 `planGeometry` / `posUncertainty` / `separationFactor`, 5.5 `testcost.*`); 5.0 L5 and L7 take no 5.x work |

### 4.2 Help caps per release (merged: OD51-2, O52-1, O53-1, P-O1, OD55-1)

No screenshots in any release; release-notes shots are re-taken against the image cap at each integration with a short notes entry.

| Release | Text raw | Text gzip | Images | Files (main) | If declined |
|---|---|---|---|---|---|
| 5.1 | ≈ 1.07 kB | ≈ 0.48 kB | 0 | help-start, help-overview | trim (5.0 §7 method) or on-page hints |
| 5.2 | ≈ 9.35 kB | ≈ 3.47 kB | 0 | help-welltest (`integrity` guide, +8.9 kB per-file cap), help-start | short guide + Notes |
| 5.3 | ≈ 3.7 kB | ≈ 1.45 kB | 0 (phone `view-p` shots of three pages accepted stale; re-take ≈ ± 6 kB on request) | help-welltest, help-safety, help-production, help-start | Notes only |
| 5.5 | ≈ 2.3 kB | ≈ 1.1 kB | 0 | help-welltest, help-overview, help-start | Notes only |
| 5.4 | ≈ 2.4 kB | ≈ 1.0 kB | 0 | help-production, help-start | Notes only |
| **Total** | **≈ 18.8 kB** | **≈ 7.5 kB** | **0** | | |

Every figure except the 5.5 strings is an estimate; each Wave 0 measures against the caps left by the release before it, and the cap moves by
the measured need only.

### 4.3 Reference documents per release (merged: O52-2, O52-5, O53-4, P-O2; the Q9 pattern)

| Release | Documents wanted | Until provided |
|---|---|---|
| 5.1 | none (file formats and hashes follow published standards with test vectors in the fixture) | — |
| 5.2 | the casing / tubing collapse and performance-property standard (collapse regimes, table ratings); published worked examples of packer forces (piston / ballooning / buckling / temperature) and of trapped-annulus pressure; the source of the B_w validity range (O52-6) | collapse user-entered, null → "collapse rating needed"; Barlow burst an assumption; all rows provisional |
| 5.3 | the drilling-fluid rheology and hydraulics practice (2010 edition), a surge / swab worked example, a dynamic-kill worked example, a worst-case-discharge worked example; confirmation of every title marked "title to confirm" | provisional; unconfirmed titles stay author + year |
| 5.4 | Wolff and de Wardt, "Borehole Position Uncertainty – Analysis of Measuring Methods and Derivation of Systematic Error Model", 1981 | position uncertainty provisional, off by default, user coefficients, no values from memory |
| 5.5 | none (cost model, triangular distribution and percentiles are definitions; Hyndman & Fan 1996 for the quantile type) | — |

### 4.4 Release decisions (as in each section; listed for one-stop approval)

| Release | Decisions (default in each section) |
|---|---|
| 5.1 | **OD51-1 (blocking before Wave 0)** our .xlsx writer for the 5.0 result-table export — yes; OD51-2 help caps (§4.2); OD51-3 auto-report off per route, "keep", download opt-in web only; OD51-4 snapshot always in .xlsx, template section for .docx / PDF, device option for JSON; OD51-5 account-export zip not merged in 5.1; OD51-6 owner manual workbook check in two spreadsheet programs; OD51-7 retention 20 per well / 400 kB device, last 5 per well ≤ 150 kB project; OD51-8 historian native writer opt-in |
| 5.2 | O52-1 help caps (§4.2); O52-2 collapse standard (§4.3); O52-3 design factors 1.10 / 1.00 / 1.30 / 1.25 assumed, editable; O52-4 hub name (XO-3); O52-5 worked examples (§4.3); O52-6 B_w range 260 °F / 5,000 psia, warning outside; O52-7 bending on (XO-4); O52-8 "Use these U values" explicit button; **O52-9 approve amendment A52-1** (XR-8) |
| 5.3 | O53-1 help caps (§4.2); O53-2 commingled dynamic kill not in 5.3; O53-3 WCD conventions (exit 0 psig + sonic rule, restrictions dropped, failed samples = 0, weighted on means, P90 = low); O53-4 references (§4.3); O53-5 K_c 0.45, inner flow ignored (assumed); O53-6 circulation card on host `bottomsup` via the one-line patch (fallback `complfluids`); O53-7 MAASP comparison only with a 5.0 integrity result; O53-8 Dodge-Metzner non-Newtonian turbulent annulus, discontinuity shown |
| 5.5 | OD55-1 help caps (§4.2); OD55-2 no example day rates; OD55-3 no server calculation endpoint; OD55-4 well switches not journalled; OD55-5 metric case-file units per field, gas basis imperial only; OD55-6 "Why?" header button; OD55-7 no language-model assistant; OD55-8 cost card on Test Data Sheet ⑦ + design-tool button; OD55-9 free currency label; OD55-10 four concepts |
| 5.4 | P-O1 help caps (§4.2); P-O2 error-model reference (§4.3); P-O3 DLS limit 10 °/100 ft, equipment limit off; P-O4 slot + datum elevation in `plan.slot`, rule V1; P-O5 scan scope same pad + "all wells"; P-O6 3D on both platforms; P-O7 merged into O52-7 (XO-4); P-O8 SF bands 1.0 / 1.5 assumed; P-O9 metric DLS card display only; P-O10 offsets without uncertainty use this well's coefficients (`UNC_FROM_REF`) |

---

## 5. Build and release process (same pattern as 4.x)

Each release, in shipping order 5.1 → 5.2 → 5.3 → 5.5 → 5.4, on top of the previous release's merged tip:

1. **Wave 0 (lead).** Answer the blocking owner decisions (OD51-1; O52-9 before 5.2). Run the release's re-checks on the previous tip
   (R0-C*, W52-C*, W53-C*, the 5.4 Wave-0 reads, R55-C*), record them, write and hash-pin `_v5x-5N-shapes.js` (from the fixture values in §3, which
   are checked in this commit), add `NOT_BUILT` stubs listed in `__V5_STUBS`, stub-aware smoke checks, `v5-names` / patch-test entries, frozen
   copies where the section names them, and measure the help need.
2. **Lanes.** One branch per lane from the Wave-0 tip (`v5N/<lane>`), disjoint file sets (§2 and each section's lane table). Lanes test with
   `accept-test --sources --file <full name>.test.js` on a small heap, one node process at a time, ≤ 4096 MB.
3. **Integrator.** Merge lanes in the order the section names (`--no-ff`), rebuild the rounds the touched files belong to (Round 9 always;
   Round 8 for 59 / 36; Round 6 for 29; Round 4 for 22; phase 3+4 for 05), apply the host patches in the X-D8 order, re-normalise CRLF, sync
   www, then: `node --check`, smoke, `accept-test --html --integration --workers 1` (or 4 CI shards), `wellperf-validate --html --gate --check
   --time`, `welldyn-validate`, `dfit-validate --quick`, `wts-calc-golden --check --time`, `wts-sim-perf`, `help-shots --check`,
   `build-user-guide --check`, `publish-site --check`, `ux-layout-check --web`, `node server/test/run.js` (no server change in any 5.x release;
   the `acct-hash.js` value must not move), the release's GUI sweep routes (desktop, `--mobile`, Metric, decimal comma), and the names check.
4. **Three reviews.** Correctness (numbers against the fixture and the D17 table), contracts / identity (legacy byte-equality, frozen files
   untouched, earlier releases' gates), and UX / reports / help (phone 390 px, Metric, reports, Quick Report, workbook, help caps).
5. **Fix** the findings on the integration branch; re-run the gates that the fixes touch, then the full acceptance run.
6. **Release.** The integrator bumps `RELEASE_NOTES[0]` (version 5.N, both platforms, no product names; web-only items `platform:'web'`),
   `MARKETING_VERSION` and the `ci_post_clone.sh` fallback `VERSION_BASE` to 5.N (`tests/ios-native.test.js`), CLAUDE.md (file rows, shared
   engines, known limitations, test counts) and PROJECT-NOTES.md. Commit on `Dev`, push, merge `Dev` → `master` (generated www conflicts resolved
   with Dev's copy), live web deploy through the publish allow-list, App Store build 5.N via Xcode Cloud.
7. **Records.** Each section's record (date, branch, decisions at their defaults, measured numbers, deviations) is filled before the next
   release's Wave 0 starts.

---

## 6. Risks

| Risk | Release | Mitigation |
|---|---|---|
| A screening number read as a certification, quotation or regulatory figure (integrity verdicts, WCD, separation factor, cost estimate) | 5.2, 5.3, 5.4, 5.5 | fixed labels on every result ("screening — not a design certification", "engineering screening — not a regulatory submission", "screening, not an anti-collision approval", "estimate from your rates and durations — not a quotation"); provisional D17 labels; governing limits and run specs echoed; Explain shows each source's own badge |
| Five releases editing the same few files drift apart | all | §2 ownership and order; append-only edits re-anchored by function; each release runs every earlier release's identity tests |
| The 5.0 storage gap for `integrity` | 5.2 | XR-8 / A52-1 in 5.0; Wave-0 assertion blocks 5.2 |
| Hub relabel of the casing row breaks tests or help | 5.2 | Wave-0 grep list; `sidebar-nav` visible-row assertion |
| Help caps refused | all | per-release fallbacks (§4.2); features work with on-page Notes |
| Strict spreadsheet readers reject our workbooks | 5.1 | frozen part / element orders, whitelist test, owner manual check (OD51-6) |
| Rheology model switch changes the turbulent annulus correlation (non-conservative ECD / fracture margins) | 5.3 | stated on the cards, pinned by HYD-TURB-2, both values shown when available |
| Monte Carlo and scan run times on phones | 5.3, 5.4, 5.5 | Jobs with one unit per slice, cancel, default n from measured solve times |
| Older app versions drop new data (template v2 fields, hierarchy) | 5.1, 5.5 | stated in release notes; identity of old files; H6 wording |
| A reference never arrives, so rows stay provisional | 5.2, 5.3, 5.4 | §4.3; nothing provisional becomes a default |
| Bending applied twice or not at all | 5.2, 5.4 | XR-2: one formula, one switch, `wp-plan-integrity` test |
| Percentile or random-number copies diverge | 5.3, 5.5 | XR-6; one generator `PRiSM_rng`; source-text test |
| Merge order mistakes in the host patch chain | 5.1, 5.3, 5.5 | X-D8, XR-5, both-order tests, disjoint anchors re-checked at Wave 0 |
