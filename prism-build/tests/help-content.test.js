// Help content validator (docs/HELP-GUIDE-PLAN.md §7.1, WP-H milestone H0).
//
// Validates every guide and the other Help content against the live app: coverage of the live route
// set (per content file present, then all), sections, DOM drift (ids, labels, unit categories, shot
// selectors), reverse coverage (page → guide), verdict coverage, bold phrases, worked examples,
// reviewedSrc (page changed since review), markup subset, links, glossary first use, names and
// addresses, text limits and the byte caps of §3.6. The model guide (tests/_help-model.js) passes the
// same checks, and negative cases prove each check bites.
//
//   node prism-build/tests/help-content.test.js --hash <route>[,<route>…]   print reviewedSrc values
//
// Optional: WTS_HELP_DENYLIST=<file outside the repository> — one name per line, matched as words.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const MODEL = require('./_help-model');

const WP = 'HELP';
const BUILD = path.resolve(__dirname, '..');
const REPO = path.resolve(BUILD, '..');
const GROUP_LABEL = {
  overview: 'Overview', metering: 'Metering & Chokes', welltest: 'Well Test & Flowlines', production: 'Production & Reservoir',
  livedata: 'Live Data', safety: 'Test System Safety', process: 'Separation & Process', flare: 'Flare & Relief', utilities: 'Fluids & Utilities',
};
const CONTENT_FILES = ['start', 'overview', 'metering', 'welltest', 'simcourse', 'wpcourse', 'livedata', 'safety', 'process', 'flare', 'utilities']
  .map((g) => '48-calc-help-' + g + '.js');
const KB = 1000;
const CAPS = {
  '49-calc-help.js': 59.25, '49-calc-help-dock.js': 42.25, '49-calc-help-print.js': 15.9, '48-calc-help-start.js': 28.75, '48-calc-help-overview.js': 7.65, '48-calc-help-simcourse.js': 42.15,
  '48-calc-help-wpcourse.js': 9.95, '48-calc-help-manifest.js': 9.55, '48-calc-help-t-start.js': 16.25, '48-calc-help-t-process.js': 3.45, '48-calc-help-t-wells.js': 15.6, '48-calc-help-t-wts.js': 81.9,
  '48-calc-help-t-schematic.js': 57.95, '48-calc-help-t-prism.js': 151.3, '48-calc-help-t-gaslift.js': 24.45, '48-calc-help-t-gasdeliv.js': 11.8, '48-calc-help-t-oilipr.js': 10.35,
  '48-calc-help-t-buildup.js': 43.56, '48-calc-help-t-wellperf.js': 117, '48-calc-help-t-welldyn.js': 42, '48-calc-help-t-testlog.js': 34.7, '48-calc-help-t-wellpages.js': 12.25,
  '48-calc-help-t-flowline.js': 43.9, '48-calc-help-t-hydrate.js': 27.75, '48-calc-help-t-cheminj.js': 35.5, '48-calc-help-t-gasmeter.js': 16.91, '48-calc-help-t-oilmeter.js': 20.99, '48-calc-help-t-noise.js': 21.4,
  '48-calc-help-t-proving.js': 17.45, '48-calc-help-t-sepqc.js': 18.5, '48-calc-help-t-modbus.js': 31.65, '48-calc-help-t-wellos.js': 26.6, '48-calc-help-t-historian.js': 14.7,
  '48-calc-help-t-choke.js': 26.6, '48-calc-help-t-esd.js': 21.4, '48-calc-help-t-h2sroe.js': 9.35, '48-calc-help-t-separation.js': 26.9, '48-calc-help-t-flare.js': 33.6,
  '48-calc-help-t-emissions.js': 12.33, '48-calc-help-t-wellkill.js': 31.35, '48-calc-help-t-integrity.js': 31.9, '48-calc-help-t-wellfluids.js': 19.2, '48-calc-help-t-fluids.js': 34.2,
  '48-calc-help-t-sizing.js': 23.6, '48-calc-help-t-electrical.js': 21.75, '48-calc-help-t-leak.js': 24, '48-calc-help-t-gascloud.js': 12.7,
};
// Owner decision (Q13, option 1, 2026-11-06): the v3.3.2 Help allocation is 345 kB raw and 120 kB gzip (was 330 / 90). Every
// per-file cap rises by about 5 %; welltest (+4 kB) and simcourse (+1 kB) also carry the v3.3.1 DS-101 / T-202 content. The caps
// sum to 345 kB. WP-I review round (2026-11-06): 2.5 kB moved from start, process and utilities (unused headroom) to 49-calc-help
// (+2: shot prefixes, unit re-render, scroll margins) and production (+0.5: glossary links); the sum is unchanged.
// Simulator follow-up WP-HC (lead, 2026-11-07): 4.3 kB of unused headroom moved from metering (1.3), safety (1.4), livedata, process,
// flare and utilities (0.4 each) to welltest (+2.3: CK-102, destination and cushion inputs, verdicts, two parts) and simcourse (+1.8:
// FS-1 / FS-2 proper procedures, FS-4 staging, exercise 11) and the manifest module (+0.2: three shots); the sum stays 345 kB.
// Review round (lead, WP-I): 0.7 kB of welltest's unused headroom to simcourse (FS-1 values as measured and the velocity alarms after
// breakthrough, FS-2 PSHH-104 line limit, exercise 11 pair-capacity value and the expected PAH-102 / blocked-in warnings); sum unchanged.
// DFIT 3.4a help (WP7, 2026-11-07): 3.95 kB of unused headroom to production (+2.52: the PRiSM guide's DFIT parts and four shots),
// start (+1.38: two tasks, 13 glossary terms, one FAQ) and the manifest module (+0.05: four shots; help-shots moduleBytes 8.75 too)
// from welltest (1.9), print (0.6), overview (0.45), 49-calc-help (0.4), simcourse (0.2), safety (0.15) and metering, livedata,
// process, flare and utilities (0.05 each); the sum stays 345 kB.
// DFIT release review (2026-11-07): 0.4 kB of unused headroom to production (the DFIT steps as the app runs them, the step names,
// the p_i bracket in the example, water hammer and the shut-in caveat) from welltest (0.1), process (0.08), flare (0.07), overview
// (0.07), utilities (0.05) and safety (0.03); the sum stays 345 kB.
// Simulator 3.4.1 (2026-11-08): 0.05 kB of livedata's unused headroom to welltest (the CK-101 legs, the T-201 A / B filling, the
// toolbar Rig-up menu); the sum stays 345 kB.
// Simulator 4.1 (host lane, 2026-11-09): 0.18 kB of unused headroom from print (0.07), metering (0.04), start (0.03), safety (0.02),
// utilities (0.01) and production (0.01) to simcourse (+0.1: exercise 10 for the two T-202 compartments, FS-5 clean-up to the tanks, the
// exercise 3 variant, the flow-back row, the ck3d shot), welltest (+0.06: T-202 like T-201, the LP flare line and GOR2, the rig-up chain,
// the surge tank destination, the CK-101 legs in 3D, the LP inputs) and livedata (+0.02: the Mini WellOS GOR tiles); both files were
// tightened (about 2.1 kB) to fit, and the sum stays 345 kB.
// Simulator 4.1 integration (2026-11-09): 0.31 kB of welltest's unused headroom to simcourse (FS-5 re-measured on the final engine:
// the low-gas well, the cushion start before V-101 goes out, the PCV-201 rate, the water in T-301, the PSHH-201 time; the three 3D
// course shots cropped to the simulator view so the image total stays under 8 MB); sum unchanged.
// Release 4.1 review fixes (host lane, 2026-11-09): 0.02 kB of welltest's unused headroom to simcourse (+0.01: the Surge Tank
// Pressure row for V-101 out to the tank, the FS-5 steady PSHH-201 TRIP verdict) and livedata (+0.01: tank gas / total GOR are form
// data only); welltest lists the LP flare line inputs instead of exempting them; the files were tightened to fit; sum unchanged.
// Release 4.1 review round 2 (host lane, 2026-11-09): the round-1 wording trims are restored (welltest: the desander sand sources,
// the 3D Colour overlay list; simcourse: CUSH_BURNER and the cushion column answer) and the LP inputs carry the page labels with unit
// tokens; no file had 10 bytes of unused headroom to move, so short entries were joined onto one line (layout only); caps unchanged.
// Well Performance WP0 (lead, 2026-11-11): owner question Q15 of docs/WELL-PERFORMANCE-PLAN.md taken at its proposed default (owner
// "go and continue all"): wellperf is a PART route and the allocation rises by 12 kB raw / 4 kB gzip to 357 kB / 124 kB. 0.8 kB goes
// to production now (the wellperf route stub); the other 11.2 kB stay unallocated for WP10's guide and the A2 course (WP19), which
// set the final per-file caps from the measured draft. wellperf is in MANUAL_OK only while the page is the WP0 stub (WP10 removes it).
// Well Performance WP5 (2026-11-11): 0.15 kB of the unallocated pool to production — the wellperf stub's two verdicts (the page now
// shows the real system solver's ✓ / ✗ checks at the defaults); 11.05 kB stay unallocated for WP10 / WP19.
// Well Performance WP10 (2026-11-11): the wellperf guide measured as drafted (9.2 kB serialised; Q15 default, final numbers from the
// draft): 8.05 kB of the pool to production (the guide, its two shots, the hub note on the oilipr / gasdeliv / gaslift guides, Q19)
// and 0.89 kB to start (the two "How do I…" tasks, 12 → 14); 2.11 kB raw stay unallocated for WP19. wellperf leaves MANUAL_OK (its
// example is a compute check of WTS_wp_system.solve; a dotted fn is called on its namespace). Gzip after WP10: about 122.9 of 124 kB.
// Well Performance WP19 (A2, 2026-11-12): the Well performance course and the A2 guide parts measured as drafted (Q15 default, final
// numbers from the draft): the allocation rises by 12 kB raw / 4 kB gzip to 369 kB / 128 kB. New file wpcourse 9.83 kB (three
// exercises); production +2.26 (seven guide parts: PVT families, correlations and flow regimes, flowing temperature, choke, gas lift,
// two variables and tubing size, VLP tuning), 49-calc-help +0.92 (a course list per course), print +0.35 (a course chapter and
// worksheets per course), start +0.06 (the training FAQ); the 2.11 kB WP10 left unallocated are used. Measured: 367,974 raw, 127,744 gzip.
// Q21 (owner approved, 2026-11-13: "do Q21 now"): the Well Performance B help completed from the measured draft. production 47.67 → 57.6
// (measured 57,009: B correlations and per-section rows, PVT lab match, Rv / emulsion, enthalpy U layers, the B inflow models and the
// Build-up hand-off, lift-curve / PVT tables, Studies, Run all wells, gas-lift design and ESP parts, six shot recipes), start 19.8 → 20.55
// (measured 20,333: the artificial-lift task, 14 → 15); SUM_CAP 369 → 381 kB (measured 378,001), GZIP_CAP 128 → 133 kB (measured
// 131,598); the wellperf guide's serialised cap 14 → 21.75 kB (GUIDE_CAP_KB; measured 21,920 bytes). Other files unchanged.
// Q21 review fixes (2026-11-13): production 57.6 → 59.2 (measured 58,824: the Lift screening part, the full gas-lift design and ESP
// input tables, the U-layers wording, five B keywords, the two-well shot recipe); the wellperf guide 21.75 → 23.5 kB (measured 23,892).
// Well Dynamics WD6 (integrator, 2026-11-14): the Well Dynamics plan's question Q4 (help caps) — APPROVED by the owner on 2026-11-16 (Q21 covered
// the Well Performance help only).
// The caps rise by the measured need plus a small margin. The welldyn guide (a PART route,
// 9.8 kB serialised) and its three shots: production 47.67 → 57.95 kB (measured 57,859); start 19.8 → 21.75 kB (measured 21,705: the
// tasks wdload and wdgl, five glossary terms); sum 369 → 381.3 kB raw (measured 380,169) and 128 → 132 kB gzip (measured 131,736);
// help-shots totalBytes 8.0 → 8.12 MB (measured 8,105,852) and moduleBytes 8.8 → 8.9 kB (measured 8,860). Tasks 10–15 → 10–16.
// Release 4.6 (integrator, 2026-11-14): the Q21 line (4.5.1) and Well Dynamics merged, so the caps are both sides' measured need together
// plus a small margin (the Well Dynamics share approved under Q4, 2026-11-16): production 69.25 kB (measured 69,040), start 22.45 kB (measured 22,241: 17 tasks), sum 392.5 kB raw (measured
// 392,027) and 136.5 kB gzip (measured 136,245); help-shots images 8.27 MB (measured 8,254,838) and module 9.1 kB (measured 9,001).
// Tasks 10–16 → 10–17.
// Release 5.0 (integrator, 2026-12-05; docs/V5-PLAN.md §7, owner decision O1 default — fit inside the caps, per-file caps moved with
// the sums unchanged): the testlog guide (2.1 kB raw: the Test Data Sheet route, plan O5) and the 5.0 page entries (proving / sepqc
// Rate Uncertainty notDocumented patterns and verdicts, chokeperf ck_patm, buildup bu_so_ack, orifice op_patm basis, the home job
// overview verdict) are paid for by removing the comment lines of the help files (line 1 kept; 3.8 kB raw / 1.8 kB gzip). 2.2 kB of
// unused headroom moved from 49-calc-help (1.07), print (0.98) and production (0.15) to welltest (+1.88), metering (+0.30) and overview
// (+0.02); SUM_CAP / GZIP_CAP unchanged. Measured: see PROJECT-NOTES 5.0.
// 5.0 review: the module header / contract lines of 49-calc-help.js and 49-calc-help-print.js are restored (+251 / +216 B), paid for
// by unused headroom moved from start (0.25), safety (0.19) and utilities (0.03) to 49-calc-help (+0.25) and print (+0.22); sums
// unchanged. The other removed inline comments stay out (owner sign-off on that reading of O1 pending, PROJECT-NOTES 5.0).
// Release 5.1 (integrator, 2026-12-05; docs/V5X-PLAN.md §5.1-9, owner decision OD51-2 default — raise by the measured need, no shots):
// the workbook task (tasks 17 → 18, limit 10–18) and two Reports lines in start (+891 B raw / +317 B gzip measured). start 22.2 → 23.1 kB
// (measured 23,090); SUM_CAP 392.5 → 393.2 kB (measured 393,191; 200 B of the 891 were free); GZIP_CAP unchanged (measured 136,412 of
// 136,500). Images unchanged (8.27 MB).
// Release 5.2 (integrator, 2026-12-05; docs/V5X-PLAN.md §5.2.11, owner decision O52-1 default — raise by the measured need, no shots):
// the integrity guide + the casing step through the hub (welltest +4,475 B: 37,232 → 41,707; cap 37.26 → 41.74 kB), two tasks (18 → 20, limit
// 10–20) and four glossary terms (start +1,236 B: 23,097 → 24,333; cap 23.1 → 24.34 kB); SUM_CAP 393.2 → 398.92 kB (measured 398,908),
// GZIP_CAP 136.5 → 138.45 kB (measured 138,361). Below the plan estimate (+9.35 / +3.47 kB). Images unchanged (8.27 MB).
// Release 5.3 (integrator, 2026-12-05; docs/V5X-PLAN.md §5.3.11, owner decision O53-1 default — raise by the measured need, no shots): the
// bottomsup circulation card (welltest, measured 42,237), the wellkill dynamic kill / rheology select and the complfluids rheology card
// (safety, measured 35,967), the wellperf worst-case discharge part (production, measured 69,469) and the dkill task (20 → 21,
// limit 10–21) with four glossary terms (start, measured 25,184); per-file caps to the measured sizes; SUM_CAP 398.92 → 401.53 kB
// (measured 401,527), GZIP_CAP 138.45 → 139.4 kB (measured 139,399); serialised guide caps wellperf 23.5 → 23.9 kB (measured 24,459 B) and
// wellkill 6 → 6.54 kB (measured 6,693 B). Below the plan estimate (+3.7 / +1.45 kB). Images unchanged (8.27 MB).
// Release 5.5 (integrator, 2026-12-10; docs/V5X-PLAN.md §5.5-8, owner decision OD55-1 default — raise by the measured need, no shots): the
// testlog guide step ⑦ Programme & cost (welltest, measured 42,868), the wells guide fields and pads + Batch run (overview, measured 10,569)
// and the Why? line + one FAQ entry (start, measured 25,432); per-file caps to the measured sizes; SUM_CAP 401.53 → 402.98 kB (measured
// 402,978), GZIP_CAP 139.4 → 139.92 kB (measured 139,917 after the shot re-take). Below the plan estimate (+2.3 / +1.1 kB). Images cap unchanged (8.27 MB).
// 5.4 (owner decision P-O1, docs/V5X-PLAN.md section 5.4 §12, §15 integration record: raise by the measured need, no shots): the wellperf
// part "Well path plan" (production, measured 71,126) and the task "Plan a deviated well" (start, measured 25,854; the task limit 10–21 →
// 10–22, Wave-0 flag); per-file caps to the measured sizes; SUM_CAP 402.98 → 405.06 kB (measured 405,057), GZIP_CAP 139.92 → 140.73 kB
// (measured 140,723 after the releasenotes shot re-take); serialised guide cap wellperf 23.9 → 25.5 kB (measured 26,107 B). The guide cap and the task limit are not named by
// P-O1: raised by the measured need under the same default, owner sign-off pending (as O53-1). Images cap unchanged (8.27 MB).
// 5.6.1 (owner 2026-12-11: "increase help guides where needed"; raise by the measured need): Live Data guides (Mini WellOS cumulative
// volumes / Alarms CSV / FLAT, Modbus gas base / flat-line / Live values / Reset totals, Historian Values in / native .xlsx tick; livedata
// 16.03 → 17.61 kB, measured 17,602), Dispersion calm-wind / floor / mixing-height / not-assessed verdicts (flare 11.98 → 12.32, measured
// 12,314), Well Dynamics run-stopped and k·h verdicts (production 71.13 → 71.37, measured 71,367), the Sm³ basis line (start 25.86 → 26.09,
// measured 26,082); SUM_CAP 405.06 → 407.44 kB (measured 407,435), GZIP_CAP 140.73 → 141.66 kB (measured 141,652); serialised guide cap
// historian 6 → 6.1 kB (measured 6,238 B). Images: releasenotes shots re-taken only (8,197,306 B, cap unchanged).
// 5.6.1 review fix: the Well Dynamics run-stopped verdict fix says what the page does (Continue from here resumes before the preceding
// event without it; otherwise change the settings and Reset): production 71.37 → 71.46 kB (measured 71,454); SUM_CAP 407.44 → 407.53 kB
// (measured 407,522), GZIP_CAP 141.66 → 141.69 kB (measured 141,687).
// 5.6.1 integration with the Surge tank template (same owner authority, measured need): Modbus part Templates, the Mini WellOS
// Spread view step / output / shot and the reviewedSrc restamps after a re-review (livedata 17.61 → 20.46 kB, measured 20,454), the task
// "Set up a surge tank, gauge tank and low gas skid" (start 26.09 → 26.53, measured 26,522; task limit 10–22 → 10–23), one shot row
// (manifest module 8.75 → 8.77, measured 8,764); SUM_CAP 407.53 → 410.84 kB (measured 410,840), GZIP_CAP 141.69 → 142.87 kB (measured
// 142,870). Images: the wellos Spread shot (7,834 B) + help / releasenotes re-takes, 8,219,958 B — inside the 8.27 MB cap (unchanged).
// 5.6.2 (owner 2026-12-11: "increase help guides where needed"; raise by the measured need): the plain "Surge tank" template in the
// Modbus Templates part (six channels, registers, word order, units, links) with the full template's point list restored, the Spread
// view step and the surgetank task naming the full template (livedata 20.46 → 20.72 kB, measured 20,712; start 26.53 → 26.56, measured
// 26,555); SUM_CAP 410.84 → 411.14 kB (measured 411,131), GZIP_CAP 142.87 → 143.02 kB (measured 143,014). Images: releasenotes shots
// re-taken only, 8,221,826 B — inside the 8.27 MB cap (unchanged).
// 5.6.3 (owner 2026-12-11: "increase help guides where needed"; raise by the measured need): the Mini WellOS Viewer (tiles step),
// the annulus pressure / surge tank temperature and differential output, the Link them to Mini WellOS offer and four keywords (livedata
// 20.72 → 21.14 kB, measured 21,139); SUM_CAP 411.14 → 411.56 kB (measured 411,558), GZIP_CAP 143.02 → 143.16 kB (measured 143,157).
// Images: releasenotes shots re-taken only, 8,212,434 B — inside the 8.27 MB cap (unchanged).
// 5.6.5: GZIP_CAP 143.16 → 143.17 kB (measured 143,161 — the restamped modbus reviewedSrc / version strings).
// 5.6.6 (owner 2026-12-11: "increase help guides where needed"; raise by the measured need): the Mini WellOS surge tank orifice card
// (one step), the surge tank / annulus tiles output and the Tank gas tile in Modbus data; two speed / view steps merged to stay within 12
// steps and the 6 kB guide cap (livedata 21.14 → 21.35 kB, measured 21,346); SUM_CAP 411.56 → 411.77 kB (measured 411,765), GZIP_CAP
// 143.17 → 143.25 kB (measured 143,243 after the release round). No new shot; releasenotes shots re-taken, images 8,207,610 B —
// inside the 8.27 MB cap (unchanged).
// 5.6.7 (the same owner direction of 2026-12-11, raise by the measured need): the wellos guide names the Viewer's Edit layout / Add module
// and the plain Surge tank template's 2D spread (Generic) — livedata 21.35 → 21.51 kB (measured 21,502), the wellos serialised guide cap
// 6 → 6.14 kB (measured 6,285 B); SUM_CAP 411.77 → 411.93 kB (measured 411,921), GZIP_CAP 143.25 → 143.32 kB (measured 143,313). No new shot; wellos spread-d and releasenotes
// shots re-taken, images 8,210,640 B — inside the 8.27 MB cap (unchanged).
// 6.0 (docs/WELL-SCHEMATIC-PLAN.md section 16 — raise by the measured need): the Well Schematic Builder guide (a PART route, 14 kB serialised cap;
// production 71.46 → 85.92 kB), three tasks (limit 10–23 → 10–26) and three glossary terms (start 26.56 → 28.51), six shot rows (manifest module
// 8.77 → 8.94, measured 8,933); SUM_CAP 411.93 → 428.51 kB, GZIP_CAP 143.32 → 149.2 kB (measured values: docs/HELP-GUIDE-PLAN.md Appendix D). Images
// 8,203,836 before, 8,501,124 B after the six shots: cap 8.27 → 8.53 MB (help-shots.js).
// 6.0, a string inside the tubing (docs/WELL-SCHEMATIC-PLAN.md section 19.16, the same rule): one part of the schematic guide and the content code — the
// guide 14 → 15 kB (measured 15,332 B), production 85.92 → 86.95 kB (measured 86,941); SUM_CAP 428.51 → 429.53 kB (measured 429,526), GZIP_CAP
// 149.2 → 149.55 kB (measured 149,534). No new shot: sheet-d and rec-d re-taken, images 8,499,052 B — inside the 8.53 MB cap (unchanged).
// 6.0, help of section 19.13 (the same rule): the part "A string inside the tubing" completed after the reviews, five search words and the task "Add a
// velocity string" (limit 10–26 → 10–27) — the guide 15 → 15.83 kB (measured 16,207 B), production 86.95 → 87.85 kB (measured 87,847), start 28.51 → 29.42
// (measured 29,419); SUM_CAP 429.53 → 431.35 kB (measured 431,347), GZIP_CAP 149.55 → 150.09 kB (measured 150,083). No new shot: images 8,499,138 B.
// 6.1 (docs/V61-PLAN.md section 14.4, the same rule — raise by the measured need, owner sign-off pending): the schematic guide with injection strings and line sizes,
// ditto marks, serial numbers, X / R / XN / RN nipples, the comparison of revisions and the searchable PDF (15.83 → 18.05 kB, measured 18,477 B); the survey draft
// (wellperf guide 25.5 → 25.57 kB, 26,179 B) and the PRiSM units (production 87.85 → 90.46 kB, measured 90,459); pasted headings, historian fill, circulation from the
// schematic and the coiled tubing check (welltest 42.87 → 44.25, measured 44,245); the downhole injection point (safety 35.97 → 36.57, measured 36,567). SUM_CAP 431.35 →
// 435.95 kB (measured 435,937), GZIP_CAP 150.09 → 151.85 kB (measured 151,792 before the shots). No new shot: PRiSM shots re-taken, images 8,518,086 B, cap 8.53 MB.
// 6.1, fix round after the four checks (the same rule): older releases and the downhole point, the coiled tubing check, a unit they do not know, the annulus of a
// tubing inside another: production 90.54, welltest 44.43, safety 36.68; SUM_CAP 435.95 → 436.31 kB, GZIP_CAP 151.85 → 151.95 kB (measured 436,308 / 151,938).
// 6.2 (docs/V62-PLAN.md section 12 step 4, the same rule — raise by the measured need, owner sign-off pending): Well Kill from the schematic, the Dynamic Kill path and
// lists (safety 38.25, wellkill guide 6.54 → 8.23 kB, measured 8,426 B), the casing programme part and the tally cells of the schematic guide (production 92.04; guide 18.05 → 19.31 kB,
// measured 19,772 B), cumulatives and the gas fields of Pipe Sizing (welltest 45.41), the site atmospheric pressure (start 30.28, process 20.16, flare 12.42) and the task "Bullhead a well with a
// tapered tubing" (limit 10–27 → 10–28). SUM_CAP 436.31 → 441.52 kB (measured 441,509), GZIP_CAP 151.95 → 153.95 kB (measured 153,877 before the shots). No new shot.
// 6.2, release step: the line for a well that climbs through its perforations (review fix 764e618) and the guides of the file read again: safety 38.36, wellkill guide
// 8.36 kB (measured 8,560 B); SUM_CAP 441.52 → 441.62 kB (measured 441,614), GZIP_CAP unchanged.
// 6.2.1 (fault fixes merged onto 6.2): text caps unchanged; the pictures of both sides together 8.53 -> 8.55 MB (measured 8,541,444 B; help-shots.js), owner sign-off pending.
// 6.3 (docs/UI-PLAN.md 6.4, lane H; raise by the measured need, limit of the plan 650 / 230 kB): the help panel (49-calc-help-dock.js, new), topics in 49-calc-help.js
// (47.7 → 58) and on paper (print 14.92 → 15.9), Getting started and ten pages of daily work rewritten as topics (four files 48-calc-help-t-*.js; the old
// chapters and guides left start, metering, production, welltest, process and utilities, their caps went down), the help page's own guide and the new dashboard (overview 10.57 → 11.45).
// SUM_CAP 441.62 → 521 kB (measured 518,525), GZIP_CAP 153.95 → 179.9 kB (measured 178,729). No new shot.
// 6.3, repair after the check of the panel (same rule): the values an example replaced are kept per well and page and go back by themselves (dock 37.5 → 43.6), the facts of the old
// help that were missing and the corrected choke advice (t-start 15.8, t-metering 29.8, t-wells 6.65, t-process 5.35). SUM_CAP 521 → 528.2 kB, GZIP_CAP 179.9 → 182.3 kB. No new shot.
// 6.3, preview of the two new simulator pictures (same rule): where to choose them and how today's views come back, in the guides of the simulator (welltest 42.6 → 42.9 kB,
// measured 42,880 B) and of Mini WellOS (livedata 21.51 → 21.69 kB, measured 21,676 B). SUM_CAP 528.2 → 528.7 kB (measured 528,604), GZIP_CAP 182.3 → 182.5 kB (182,410). No new shot.
// 6.3, join: the phone picture of the dashboard with its step (overview 11.45 → 11.7), one picture more in the list (manifest 8.94 → 9). SUM_CAP 528.7 → 529.2 kB, GZIP_CAP 182.5 → 182.7 kB.
// 6.4, lane A (docs/UI-PLAN.md 6.2, 6.4; raise by the measured need, limit of the plan 650 / 230 kB): the 16 topics of the Well Test Simulator by tab, menu and equipment card
// (48-calc-help-t-wts.js, new, 51.75; over the 45 kB of one module, to be confirmed by the lead), its old chapter left welltest (42.6 → 27.4), the course on the new places of the controls
// (simcourse 41.72 → 42.15), the picture list of the new shots (manifest 8.94 → 8.95). SUM_CAP 528.2 → 565 kB (measured 564,760), GZIP_CAP 182.3 → 194.7 kB. TOPIC_CAP_KB: the guide wts 60 kB serialised.
// 6.4, join of lane A with the preview of 6.3 (same rule): both needs together, the names Classic 3D and Classic 2D in the topic Live (t-wts 51.75 → 51.9), dock 43.95 (43,910 B).
// SUM_CAP 566.1 kB (measured 566,022), GZIP_CAP 195 kB.
// 6.4, lane D (docs/UI-PLAN.md 6.2, 6.4): the Well Schematic Builder in 15 topics, one per tab and panel (new file 48-calc-help-t-schematic.js, measured 57,098 B; the old guide left
// production, 86.7 → 66.8, measured 66,591 B). Raised by the measured need: SUM_CAP 528.2 → 565.2 kB, GZIP_CAP 182.3 → 194.6 kB. The file is over the 45 kB of 6.4 for one module: the lead's word is asked for.
// Repair after the check: steps for a narrow page, the survey and the release (schematic 57.3 → 57.7, SUM_CAP 565.2 → 565.6 kB).
// 6.4, join of lane D (same rule): both needs together. SUM_CAP 603.6 kB (measured 603,535), GZIP_CAP 207.7 kB (207,644).
// 6.4, PRiSM (docs/UI-PLAN.md 6.2, 6.4; the same rule): 27 topics of pressure tests and tools, one per small tab, with every field, result and mark; rate data and DFIT keep their
// old text as five topics until lane B2 writes them. New file t-prism 79.4 kB (80.1 with the repairs: typed rates in use, trim, typical PVT values); the old guide left production (86.7 → 75.8). Serialised guide 91 kB (GUIDE_CAP_KB). Over the 45 kB
// a module may have without the lead's word: reported in the hand-over. SUM_CAP 528.2 → 597 kB, GZIP_CAP 182.3 → 206.5 kB. No new shot.
// 6.4, rate data and DFIT (lane B2; docs/UI-PLAN.md 6.2): 20 topics in the place of five (rate-transient, type curves, material balance, forecast; twelve of the DFIT; its four tools), every field,
// result and mark, worked examples read from the page (help-prism HP8, HP9). t-prism 80.1 → 123.9 kB, serialised guide 91 → 147.5 kB, SUM_CAP 597 → 640.5 kB, GZIP_CAP 206.5 → 220 kB (plan: at most 740 / 260 for 6.4). No new shot.
// 6.4, join of PRiSM (same rule): the needs of the three modules together. Production without the guides of PRiSM and the schematic 55.7 kB; the panel without its tables for the old
// pages of the simulator, PRiSM and the schematic 42.65 kB. SUM_CAP 671.3 kB (measured 671,239), GZIP_CAP 230.4 kB (230,317); the plan's estimate for 6.4 is 740 / 260.
// 6.4, help of rate data and DFIT in depth (lane B2, after the join; same rule): 21 topics (results column of a DFIT new), each with where a value comes from, which way it moves the result
// (numbers read from the page: help-prism HP9), all 21 checks, the unit cards and re-pump rules, two examples where one does not show the range. t-prism 123.9 → 150.9 kB, topics of the
// guide 91 → 174.6 KiB, SUM_CAP 671.3 → 742.2 kB (measured 742,199), GZIP_CAP 230.4 → 254.5 kB (254,440). 2 kB over the plan's "about 740": for the lead. No new shot.
// 6.4, the numbers of rate data and DFIT (lead): the match that does not follow the record, the source of p_r, a closure set by hand in the report. t-prism 151.3 kB (measured 151,202), topics of the
// guide 174.9 KiB, SUM_CAP 742.6 kB (742,530), GZIP_CAP 254.7 kB (254,603). All raises of 6.4 stand for the owner's sign-off.
// 6.5, lane C2 (docs/UI-PLAN.md 6.2; the same rule): Gas Lift in four topics, Gas Deliverability & AOF and Oil Well IPR in one each (three new files), their guides left production
// (55.7 → 43.75 kB). SUM_CAP 742.6 → 757.1 kB (measured 757,016), GZIP_CAP 254.7 → 259.5 kB.
// 6.5, lane E2 (docs/UI-PLAN.md 6.2; the same rule): Build-up Surveillance in seven topics, one per tab and one for limits and settings (new file t-buildup, 31 kB); its guide left production
// (55.7 → 48.6 kB). Guide 35.1 KiB. SUM_CAP 742.6 → 766.6 kB, GZIP_CAP 254.7 → 262.9 kB. Together with the other lanes the lead adds the differences.
// 6.5, lane E2, help in depth: every field with where it comes from, its effect (help-buildup HB1, HB2) and the usual wrong entry, findings and marks with what to do. t-buildup 31 → 42.4 kB (measured 42,335),
// guide 35.1 → 47 KiB, SUM_CAP 781.1 → 792.4 kB, GZIP_CAP 267.7 → 271.8 kB (this lane alone: +11.3 / +4.1 kB; the lead adds the differences of the other lanes).
// Repair after the check: the marks of a read that failed, of no build-up found and of a test taken out, PI ratio and PI check apart. t-buildup 42.4 → 43.56 kB (measured 43,554), guide 47 → 48.4 KiB,
// SUM_CAP 792.4 → 793.6 kB (793,516), GZIP_CAP 271.8 → 272.1 kB (272,067): +1.2 / +0.3 kB.
// 6.5, lane C2, the help step: the three pages in depth (where a value comes from, what it moves with numbers of the engine, every row, line and mark, by hand checks, problems). Measured: gaslift 13.5 → 24.25 kB
// (guide 17 → 28.3 KiB), gasdeliv 7 → 11.78, oilipr 5.95 → 10.33. SUM_CAP 781.1 → 801.1 kB, GZIP_CAP 267.7 → 274.2 kB. No new shot. Repair: gaslift 24.45 (valves of a deviated well, marks of the injection point).
// 6.5, the join of the repaired lanes: the differences added (E2 +12.5 / +4.4 kB, C2 +20 / +6.5 kB)
// 6.5, lane C1 (docs/UI-PLAN.md 6.2; the same rule): Nodal Analysis in 40 topics, one per small tab, study and view, each with a worked example that the test does on the page (new file t-wellperf,
// 117 kB; over the 45 kB of one module, the lead's word is asked for as for PRiSM). Its old guide left production (36.65 → 12.3), its tables left the panel (42.65 → 41.7); the tasks and the course name
// the new places (start 24.3 → 24.7, wpcourse 9.83 → 9.95). Topics 135 KiB. SUM_CAP 781.1 → 872.5 kB, GZIP_CAP 267.7 → 297 kB. No new picture.
// 6.5, Nodal Analysis (C1) joined: +91.4 / +29.3 kB
// 6.5, lane E1, help of Well Dynamics (docs/UI-PLAN.md 6.2; the same rule): ten topics, one per tab, chart group and box, with worked examples done on the page (new file t-welldyn, 41.6 kB); its guide
// left production (36.65 → 26.25 kB). Guide 45.5 KiB. SUM_CAP 781.1 → 812.1 kB, GZIP_CAP 267.7 → 278.3 kB. No new shot. For the owner's sign-off with the other raises.
// Repair of lane E1 (what Undo, the event row and a replay file do; the same rule): t-welldyn 41.6 → 42 kB (measured 41,932), guide 45.5 → 45.8 KiB (46,856 B), SUM_CAP 812.1 → 812.4 kB (812,387), GZIP_CAP 278.3 → 278.4 kB (278,347).
// 6.5, Well Dynamics (E1) joined: with it the last guide left 48-calc-help-production.js, so that file is gone
// 6.6, lane T1 (docs/UI-PLAN.md 6.3; the same rule): the Test Data Sheet in six topics (new file t-testlog), Well Comparison in three and Client & Well Info in one (new file t-wellpages);
// their guides left welltest (27.4 → 23.55) and overview (11.7 → 7.65). Raised by the measured need of this lane alone; together with the other lanes the lead adds the differences. No new shot.
// 6.6, lane T1 joined with 6.5: +36.3 / +13.7 kB
// 6.6, lane F1 (docs/UI-PLAN.md 6.3; the same rule): Flowline (3 topics + driving values), Line Heat Loss (2 +), Pipe Sizing (1), Hydrate Management (1 +), Pipe Service Life (2 +) and Chemical Injection (5 +)
// in three new files (t-flowline 37.3, t-hydrate 21.75, t-cheminj 34.3 kB); their guides left welltest (27.4 → 11.75) and safety (38.36 → 23.44). Topics of a guide: flowline 21.7, lineheat 14.6, cheminj 39.9 KiB.
// SUM_CAP 781.1 → 843.8 kB (measured 843,625), GZIP_CAP 267.7 → 288.1 kB (287,986). Together with the other lanes the lead adds the differences. No new shot.
// Repairs after the check of F1: the dose, the walls and the choke drop in words (t-flowline 37.4, t-hydrate 21.9, t-cheminj 34.4 kB); SUM_CAP 843.8 → 844 kB (measured 843,945), GZIP_CAP 288.1 → 288.25 kB.
// 6.6, lane M1 (docs/UI-PLAN.md 6.3; the same rule): the metering pages in 14 topics (four new files; AGA-3, Oil & Gas Rate, MCF & Shrinkage, Solution GOR and Turbine Meter written again for the
// new pages, Meter Proving and Sampling & GOR QC in one topic per tab). Their old texts left metering (19.05 → 6.05) and t-metering (29.8 → 11.3). Guides proving 20.5 and sepqc 22.2 KiB.
// SUM_CAP 781.1 → 819.8 kB (measured 819,763), GZIP_CAP 267.7 → 279 kB (278,903). No new shot. Together with the other lanes the lead adds the differences.
// 6.6, the join of T1, F1, M1 (lead): links to the glossary in t-flowline and t-cheminj, the panel lights a field of a later table row and leaves room for a box: +0.7 kB
// 6.6, lane V (docs/UI-PLAN.md 6.3; the same rule): live data in topics: Modbus 8 (seven tabs and the template box), Mini WellOS 7 (six tabs and the Viewer), Historian 4. Three new
// files (31.6, 23.1 and 14.7 kB), the old file of the three (21.69 kB) is gone. SUM_CAP 781.1 -> 828.5 kB (measured 828,397), GZIP_CAP 267.7 -> 283.4 kB (after the repair of the lane). Together with the other lanes the lead adds the differences.
// 6.6, lane M2 (docs/UI-PLAN.md 6.3; the same rule): the four choke pages in five topics (new file t-choke), ESD Hi-Pilot, ESD Lo-Pilot and Liquid Line / RO in one each (t-esd), H2S Safety in
// three (t-h2sroe), written again for the new pages. Their old texts left metering (19.05 → 15.6), t-metering (29.8 → 19.7) and safety (38.36 → 27.2). No new shot. SUM_CAP 781.1 → 810.4 kB,
// GZIP_CAP 267.7 → 275.8 kB. Together with the other lanes the lead adds the differences.
// 6.6, repair of lane M2: highest setting of the hi-pilot, limits rounded to the safe side, bore too large, beans as a fraction. t-choke 25.7, t-esd 20.4 kB,
// SUM_CAP 810.4 → 811.2 kB, GZIP_CAP 275.8 → 276.1 kB.
// 6.6, lane P1 (docs/UI-PLAN.md 6.3; the same rule): Separator Handling (4 topics), Separator Rating, Indirect Heater (t-separation), Flare Simulation (3), PRV (4), Flame Arrestor (t-flare),
// Dispersion, Flare Emissions (t-emissions), Separator Retention written again for its new page (t-process). Their old texts left process (18.55 → 9.95); the file flare is gone (12.42 → 0).
// Guide sephand 18.2 KiB. SUM_CAP 781.1 → 822.9 kB (measured 822,8), GZIP_CAP 267.7 → 280.9 kB; the last 0.8 / 0.2 kB are the new marks of PRV and Flare Simulation. The dock 42.65 → 42.8: its example button opens a tab that is not drawn yet. No new shot. Together with the other lanes the lead adds the differences.
// 6.6, lane T2 (docs/UI-PLAN.md 6.6; the same rule): Well Kill in six topics, Integrity in six, Cement & Fluids and Bottoms Up in three each, Casing & Tubing and Chemical & Dosage in one each (new files
// t-wellkill, t-integrity, t-wellfluids; bottomsup in t-wells); their old guides left safety, welltest and utilities. SUM_CAP 781.1 → 846 kB (measured 845,921),
// GZIP_CAP 267.7 → 287.1 kB (287,036); topics of the guides 33.3 (wellkill), 33.3 (integrity) and 18.9 KiB (bottomsup). No new shot. Together with the other lanes the lead adds the differences. The raises stand for the owner's sign-off.
// 6.6, lane P2 (docs/UI-PLAN.md 6.3; the same rule): one topic for each of fifteen pages: Gas Calculations, Fluid Properties, Gas PVT, Scale (new file t-fluids), Vessel, Tank, Pump Sizing, ARC
// Valve, Air Compressor (t-sizing), Generator, Cable, Voltage Drop, Electrical & Pumps, Unit Conversions, Analog Signal (t-electrical). Their old texts left utilities (18.8 -> 3.1), process
// (18.55 -> 10) and t-process (5.35 -> 3.2). No new shot. SUM_CAP 781.1 -> 819 kB, GZIP_CAP 267.7 -> 280.9 kB. Together with the other lanes the lead adds the differences.
// 6.6, repair of lane P2: a line of help for each new line of the engineering corrections (vapour pressure, return pressure, steels, cable current, set above the list …): 819 -> 822.6, packed 280.9 -> 282 (measured 822.0 and 281.7)
// 6.6, lane E3 (engineering check): Pipe Service Life says what the pressure, wall and gas lines mean, Pipe Sizing what a sand rate does: t-flowline 37.5 → 37.7, t-hydrate 21.9 → 22.85 kB, guide
// pipelife 15.25 → 16.3 KiB (measured 37,652, 22,821 and 16,671 B). The sums hold.
// 6.6, lane E6 (engineering check): nine new message lines of Flowline, Line Heat Loss and Pipe Sizing with what to do: t-flowline 37.5 → 40.3 kB (measured 40,247 B), flowline 24.7 → 26.2, lineheat 16.3 → 17.4 kB. The two sums hold. Second check of the lane: the choke line without the cold oil and the run per choke: 40.3 → 40.6 kB (measured 40,504 B), flowline 26.2 → 26.4.
// 6.6, lane E1 (engineering check): the new lines of Integrity and what to do about them, one new field. t-integrity 28.15 → 30.85 kB (measured 30,844; second look: fluids no well holds), its topics 33.3 → 36.5 kB,
// SUM_CAP + 2.6 kB, GZIP_CAP + 0.9 kB (848,493 / 287,888 with this lane alone). Together with the other lanes the lead adds the differences.
// 6.6, engineering check, lane E4 (flare at most, choked tip, orifice passes, steam above 3,200 psia, tank vents, thick oil, open end, leak at the ground): t-flare 26 → 27.5 (measured 27,498),
// t-emissions 12.2 → 12.33 (12,326); SUM_CAP 822.9 → 824.6 kB (measured 824,563), GZIP_CAP 280.9 → 281.45 kB (measured 281,422). The lead adds the differences of the lanes.
// 6.6, corrections of the engineering check (lane E8): the new lines of the safety and choke pages in the help. t-esd 20.4 → 21.1, t-choke 25.7 → 26.5, t-hydrate 21.9 → 22.1, t-cheminj 34.5 → 34.8 kB
// (measured 21,028, 26,480, 22,034 and 34,748 B), guide cheminj 47.2 → 47.5 kB (48,541 B). The sums stay inside their caps.
// Second check of lane E8: a verdict row for a discharge pressure above the flowhead class: t-cheminj 34.8 → 34.9 kB (34,867 B), guide cheminj 47.5 → 47.6 kB (48,687 B).
// 6.6, corrections of lane E2 (the same rule): the new lines of Well Kill, Circulate, Trip, brines and chlorides. t-wellkill 28.95 → 30.6, t-wells 14.5 → 15.4, t-wellfluids 18.55 → 19.2 kB; topics of
// wellkill 33.3 → 35.2, bottomsup 18.9 → 20 KiB. SUM_CAP 1259.1 → 1261.9, GZIP_CAP 421.3 → 422.3 kB. The lead adds the differences of the lanes.
// 6.6, corrections of the engineering check, lane E7: what the new lines of the metering pages mean (gasmeter + 0.59, oilmeter + 0.69, proving + 0.52, sepqc + 0.12, testlog + 0.91, utilities + 0.38 kB); the sums stay (1,193.6 / 401.5 kB)
// 6.6, lane E5 (engineering check): the new lines of the separator pages and the heater explained: t-separation 24.6 → 26.6 kB, t-process 5.4 → 5.55, guide sephand 18.2 → 19.5. The sums hold (they grew by 2.1 kB raw).
// 6.6, repairs after the review by seven users, shared parts (R1): results of an older release, key result, Clear on AGA-3, why an example has no button, search in the panel: t-start 15.8 → 16.25,
// t-gasmeter 16.64 → 16.8, t-wellpages 12.2 → 12.25, 49-calc-help.js 58.1 → 59.25 kB (measured 16,200, 16,760, 12,229 and 59,206 B). SUM_CAP 1311.5 → 1312.2 kB (1,312,061 B); GZIP_CAP holds.
// 6.6, repairs after the review by seven users, group R2 (new messages of the simulator and the surface pages, with what to do): t-wts 51.9 → 52 kB (measured 51,979 B), t-hydrate 23.05 → 24 (23,997), t-cheminj 34.9 → 35.3 (35,254),
// t-esd 21.1 → 21.4 (21,329), t-h2sroe 9.3 → 9.35 (9,309), t-separation 26.6 → 26.75 (26,710), t-flare 27.5 → 27.6 (27,587); guides cheminj 47.6 → 48 KiB (49,128 B), prv 14.82 → 14.95 (15,263 B), pipelife 16.3 → 16.9 (17,266 B). The two sums hold.
// 6.6, repairs of the user test, group R3 (well pages): what the new marks and lines mean (case without a pressure, one annulus verdict, grade of the tubing, Take again, what goes along with the strings):
// t-integrity 30.85 → 31.9 (measured 31,865 B), t-wellkill 30.6 → 31.35 (31,301), t-schematic 57.7 → 57.95 (57,939), t-wells 15.4 → 15.6 (15,593); topics integrity 36.5 → 37.6, wellkill 35.2 → 36,
// schematic 65 → 65.3, bottomsup 20 → 20.2 KiB; SUM_CAP 1311.5 → 1311.65 (measured 1,311,617 with this group alone). GZIP_CAP holds. Together with the other groups the lead adds the differences.
// 6.6, repairs R4 (the same rule): the Readings table, the whole test, example tabs, Enter along the run: t-testlog + 0.75, t-gasmeter + 0.11, t-proving + 0.43, t-sepqc + 0.35, t-choke + 0.1 kB, guide testlog 38 → 38.9 KiB.
// 6.6, repair R5 (people used the finished app): cables together, wall you have, vapour pressure, plunger pump, Rate: start / end, Find a tag. t-sizing 22.6 → 23.6 kB, t-electrical 21.3 → 21.75,
// t-wellos 23.1 → 23.35, t-modbus 31.6 → 31.65 (measured 23,587, 21,723, 23,320 and 31,602 B). SUM_CAP 1311.5 → 1313.2, GZIP_CAP 438.6 → 441.8 kB.
// 6.7, the six views of the well test package (docs/VIEWS-PLAN.md 4.10; the same rule, measured need): seven topics in t-wts (52 → 81.8 kB, measured 81,716 B; guide 60 → 87.9 KiB), one in t-wellos
// (23.35 → 26.6, 26,564 B; guide 25.5 → 28.2 KiB), three tasks (start 24.7 → 26.35; 28 → 31 tasks), seven pictures in the list (manifest 9 → 9.2). SUM_CAP 1321.5 → 1354.9 kB (measured 1,354,823),
// GZIP_CAP 441.8 → 453.0 kB. Images 9.75 → 10.05 MB (10,036,008 B, 240 files). For the owner's sign-off with the other raises.
// 6.8, group D (docs: the gas composition; the same rule, measured need of this group alone): Gas PVT in three topics (t-fluids 24.5 -> 33.7 kB, guide 14 -> 16.6 KiB), the curves of Hydrate Management
// (t-hydrate 24 -> 27.75, guide 14 -> 16 KiB), the composition on Chemical Injection (35.3 -> 35.5), one mark more on the pages that keep the gravity curve (t-flowline 41.1, t-separation 26.9,
// t-wts 81.9), the task "Use the gas analysis on every page" (start 26.5). SUM_CAP 1355.3 -> 1369.3, GZIP_CAP 453.0 -> 457.9 kB. No new picture. Together with the other groups the lead adds the differences.
// 6.8, group A (Leak Rate, Well Depths): a new topic file (measured 22,9), two tasks (31 → 33) and three glossary terms (start 26.35 → 27.95, 27,944 B), guide leakrate 20.6 KiB. SUM_CAP + 24.6 kB, GZIP_CAP + 8.4 kB.
// No new shot. Together with the other groups the lead adds the differences.
// 6.8, group B (docs/UI-PLAN.md 6.3; the same rule): Flammable Gas Cloud in three topics (new file t-gascloud), the oil burner on Flare Simulation (t-flare 27.6 → 33.3 kB, guide 18.6 KiB),
// one task (start 26.35 → 26.9; 31 → 32 tasks). Measured with this group alone; the lead adds the differences of the groups. No new shot.
// 6.8, the four groups together with the joint checks, four new pages in pictures (measured 1,438,459 B raw, 481,577 B packed; eleven pictures, images 10.05 -> 10.8 MB). For the owner's sign-off with the other raises.
const SUM_CAP = 1439 * KB, GZIP_CAP = 482 * KB;
const NOT_ROUTES = ['gaevents', 'dca', 'pta'];
// 6.4: modules whose topics belong to their tabs. tests/help-topics.test.js opens every tab of them and checks labels, fields, bold words, marks and examples; here they
// are read as texts only (their page opens empty, without the fields).
const BYTAB = require('./_help63-keys.js');
// 5.0 Wave 0 (docs/V5-PLAN.md §3.9 item 6, §7): routes that may go without a guide until the integrator writes it at Wave 3 (§7 step 2,
// funded by trimming; L1 owns no help file). The release gate (§5.5) needs this list EMPTY — remove the route when its guide ships.
// 5.2 Wave 0 (docs/V5X-PLAN.md §5.2.9 item 6, §5.2.14 W0-8): the integrity route ships its guide at the 5.2 integration (owner decision O52-1:
// caps raised by the measured need then); a stub guide does not fit the caps at Wave 0, so the route waits here. Empty again at the 5.2 gate.
const GUIDE_PENDING = [];   // 6.0: the schematic guide shipped   // 5.2: the integrity guide shipped   // 5.0: the testlog guide shipped
const guidePending = (app, r) => GUIDE_PENDING.includes(r);
const OVERVIEW = ['home', 'help', 'clientinfo', 'wells', 'privacy', 'releasenotes'];
// §4.1: manual examples only for the simulator, PRiSM fits, Live Data and Overview (buildup and cheminj have pure engines)
const MANUAL_OK = ['wts', 'prism', 'wellos', 'modbus', 'historian'].concat(OVERVIEW);
const PARTS = ['prism', 'wts', 'buildup', 'cheminj', 'wellperf', 'welldyn', 'schematic'];
// serialised guide cap in kB (1024 bytes): 14 for a parts route, 6 otherwise; wellperf 23.5 since Q21 (owner, 2026-11-13)
// 5.4 (P-O1): wellperf measured 26,107 B; 5.3 (O53-1): measured 24,459 / 6,693 B
// 5.4 (P-O1): wellperf measured 26,107 B; 5.3 (O53-1): measured 24,459 / 6,693 B
// 5.4 (P-O1): wellperf measured 26,107 B; 5.3 (O53-1): measured 24,459 / 6,693 B
const GUIDE_CAP_KB = { wts: 20.4 };   // 6.4 (its picture waits for the model): wellos measured 6,486 B   // 6.3 (the two simulator pictures): wellos measured 6,471 B   // 5.6.7: wellos measured 6,285 B   // 5.6.1: historian measured 6,238 B
const TOPIC_CAP_KB = { wts: 88, schematic: 65.3, prism: 174.9, gaslift: 28.3, buildup: 48.4, wellperf: 135, welldyn: 45.8, testlog: 38.9, wells: 14, flowline: 30.8, lineheat: 17.5, pipelife: 16.9, cheminj: 48.2, gaspvt: 17, hydrate: 16, proving: 21.65, sepqc: 22.83, modbus: 36, wellos: 28.2, historian: 17, sephand: 19.5, wellkill: 36, integrity: 37.6, bottomsup: 20.2, prv: 14.95, leakrate: 21.4, noise: 24.4, flare: 18.8, gascloud: 14.2 };   // topics by tab, menu and card; measured in the join of 6.6: flowline 25,162 B, cheminj 48,2xx B
// 6.4: PRiSM has one topic per small tab, and its fields stand on different tabs: labels, coverage, marks and examples are compared view by view in
// the test file named here; this file keeps texts, links, sizes and pictures.
const OWN_PAGE_TEST = { prism: 'help-prism.test.js' };
const guideCap = (r) => GUIDE_CAP_KB[r] || (PARTS.indexOf(r) !== -1 ? 14 : 6);
const SRC_OVERRIDE = { wts: ['31-wts-sim.js', '32-wts-3d.js', '38-wts-live.js', '40-calc-simrig.js', '49-calc-simview.js', '49-calc-simview-cad.js', '49-calc-simview-pid.js',
  '49-calc-simview-kit.js', '49-calc-simview-inside.js', '49-calc-simview-train.js', '49-calc-simview-lineup.js', '49-calc-simview-ratings.js', '49-calc-simview-cams.js', '49-calc-simview-walk.js'] };   // 6.7: the topics explain the six views too
const SEC_KEYS = ['top', 'what', 'when', 'steps', 'inputs', 'results', 'example', 'tips', 'refs', 'related'];

// ── names and addresses (§7.1): patterns built from character codes, so no literal is in the repository ──
const cc = (a) => String.fromCharCode.apply(null, a);
const FORBIDDEN = new RegExp('\\b' + cc([80, 73, 69]) + '\\b');
const BROWSERS = [[67, 104, 114, 111, 109, 101], [67, 104, 114, 111, 109, 105, 117, 109], [83, 97, 102, 97, 114, 105], [70, 105, 114, 101, 102, 111, 120],
  [79, 112, 101, 114, 97], [73, 110, 116, 101, 114, 110, 101, 116, 32, 69, 120, 112, 108, 111, 114, 101, 114], [77, 105, 99, 114, 111, 115, 111, 102, 116, 32, 69, 100, 103, 101],
  [65, 110, 100, 114, 111, 105, 100]].map((a) => new RegExp('\\b' + cc(a) + '\\b'));
const URL_RE = /https?:\/\/|\bwww\./i;
const DOMAIN_RE = /\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|co\.uk|uk|gov|edu|info|biz|app|dev|ai|example)\b/i;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
let DENY = null;
function denylist() {
  if (DENY) return DENY;
  DENY = [];
  const f = process.env.WTS_HELP_DENYLIST;
  if (f && fs.existsSync(f)) {
    fs.readFileSync(f, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'))
      .forEach((s) => DENY.push(new RegExp('\\b' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i')));
  }
  return DENY;
}

// a number followed by a unit (inches as `in` only before punctuation or the end, so "step 3 in the course" passes)
const BARE_UNIT = new RegExp('(?:^|[^\\w.,])\\d+(?:[.,]\\d+)?\\s*(?:"|°\\s?[FC]\\b|in(?=\\s*(?:$|[^\\sA-Za-z]))|(?:inch(?:es)?|ft|psi[ga]?|MSCFD|MMSCFD|[Mm]{1,2}scf\\/d|' +
  'bbls?(?:\\/d)?|BPD|BOPD|BWPD|STB(?:\\/d)?|lbm?|gpm|cP|mm|bar[ga]?|kPa)\\b)');
const UNIT_ALLOW = ['0.125" plate', '0.125" bore'];   // the page's own plate-size wording
// ── text checks ─────────────────────────────────────────────────────────
// ctx: { cats: {category: 1}, routes: Set, glossary: {}, tasks: Set, fs: Set, course: Set, start: Set, guides: {} }
function textIssues(s, where, ctx) {
  const out = [];
  const e = (m) => out.push(where + ': ' + m);
  if (typeof s !== 'string') return out;
  if (/[<>]/.test(s)) e('raw < or > (content is plain text; markup subset only)');
  if (/&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i.test(s)) e('HTML entity (write the character itself)');
  if (/[™®]/.test(s)) e('™ / ® not allowed');
  if (FORBIDDEN.test(s)) e('forbidden product name (CLAUDE.md)');
  BROWSERS.forEach((re) => { if (re.test(s)) e('browser / platform name not allowed (write "your browser")'); });
  if (URL_RE.test(s) || DOMAIN_RE.test(s)) e('URL or domain (use {{site}})');
  if (EMAIL_RE.test(s)) e('e-mail address (use {{email}})');
  denylist().forEach((re) => { if (re.test(s)) e('name from the external denylist'); });
  const open = (s.match(/\{\{/g) || []).length, close = (s.match(/\}\}/g) || []).length;
  if (open !== close) e('unbalanced {{ }}');
  (s.match(/\{\{([^{}]*)\}\}/g) || []).forEach((t) => {
    const b = t.slice(2, -2);
    if (b === 'site' || b === 'email') return;
    const m = /^(-?\d+(?:\.\d+)?)\|([A-Za-z0-9]+)(?:\|(\d)?(?:\|imp)?)?$/.exec(b);
    if (!m || /\|$/.test(b)) e('malformed unit token ' + t + ' (write {{value|category[|dp][|imp]}})');
    else if (ctx && ctx.cats && !ctx.cats[m[2]]) e('unknown unit category in ' + t);
  });
  if (ctx && ctx.dual) {
    // §4.4 / D13: a measured value in a 'dual' guide is a unit token, so Metric mode converts it. Page wording such as
    // a plate size name, **bold page text** and “quoted page text” are exempt.
    let t = s.replace(/\{\{[^{}]*\}\}/g, ' ').replace(/\*\*[^*]+\*\*/g, ' ').replace(/“[^”]*”/g, ' ');
    UNIT_ALLOW.forEach((a) => { t = t.split(a).join(' '); });
    const m = BARE_UNIT.exec(t);
    if (m) e('bare measurement "' + m[0].trim() + '" in a units:"dual" guide (write a unit token {{value|category}})');
  }
  const lo = (s.match(/\[\[/g) || []).length, lc = (s.match(/\]\]/g) || []).length;
  if (lo !== lc) e('unbalanced [[ ]]');
  (s.match(/\[\[([^\]]*)\]\]/g) || []).forEach((t) => {
    const body = t.slice(2, -2), target = body.split('|')[0], i = target.indexOf('#');
    const r = i === -1 ? target : target.slice(0, i), sec = i === -1 ? '' : target.slice(i + 1);
    if (!ctx) return;
    if (r === 'glossary') { if (!ctx.glossary[sec]) e('link to unknown glossary term ' + t); return; }
    if (r === 'task') { if (!ctx.tasks.has(sec)) e('link to unknown task ' + t); return; }
    if (r === 'fs') { if (!ctx.fs.has(sec)) e('link to unknown field scenario ' + t); return; }
    if (r === 'course') { if (sec && !ctx.course.has(sec)) e('link to unknown exercise ' + t); return; }
    if (r === 'start') { if (sec && !ctx.start.has(sec)) e('link to unknown Getting started chapter ' + t); return; }
    if (['tasks', 'scenarios', 'faq', 'landing', 'wpcourse'].indexOf(r) !== -1) return;
    const rr = r === 'dca' || r === 'pta' ? 'prism' : r;
    if (!ctx.routes.has(rr)) { e('link to unknown route ' + t); return; }
    const g = ctx.guides[rr];
    if (sec && g && SEC_KEYS.indexOf(sec) === -1 && !(flat(g).parts || []).some((p) => p && (p.id === sec || (p.alias || []).indexOf(sec) !== -1))) e('link to unknown section ' + t);
  });
  return out;
}
// Every string of a content object, with its path. Keys holding code (checks, cases, selectors) are skipped.
const SKIP_KEYS = new Set(['set', 'check', 'verdictCases', 'shots', 'reviewedSrc', 'boldExempt', 'match']);
function strings(v, p, cb) {
  if (typeof v === 'string') { cb(v, p); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => strings(x, p + '[' + i + ']', cb)); return; }
  if (v && typeof v === 'object') Object.keys(v).forEach((k) => { if (!SKIP_KEYS.has(k)) strings(v[k], p + '.' + k, cb); });
}
function sentences(s) { return String(s).replace(/\{\{[^}]*\}\}/g, 'x').split(/(?<=[.!?])\s+/).filter(Boolean); }
function words(s) { return s.trim().split(/\s+/).filter(Boolean).length; }

// ── structure and limits (§4.1, §4.6) ────────────────────────────────────
// Limits shared by a guide and each of its parts: input / output labels and text, example.check, tips and pitfalls.
function bodyIssues(r, g, e, isOverview) {
  const A = (x) => (Array.isArray(x) ? x : []);
  const len = (s) => String(s || '').length;
  A(g.inputs).concat(A(g.outputs)).forEach((x, i) => {
    if (!x || !x.label) e('inputs/outputs[' + i + '] label missing');
    else if (len(x.label) > 60) e('label over 60: ' + x.label);
    if (x && len(x.text) > 300) e('text over 300: ' + x.label);
  });
  if (g.example && g.example.check) {
    const k = g.example.check.kind;
    if (['compute', 'page', 'manual'].indexOf(k) === -1 && !(k === 'flow' && BYTAB[r] && BYTAB[r].flows[g.example.check.name])) e('example.check.kind must be compute | page | manual, or flow with a name of tests/_help63-keys.js');
    if (k === 'manual' && MANUAL_OK.indexOf(r) === -1) e('example.check manual is allowed only for the simulator, PRiSM, Live Data and Overview pages');
    if (k === 'manual' && !g.example.check.reason) e('example.check manual needs a reason');
  } else if (g.example && !isOverview) e('example.check missing');
  A(g.tips).concat(A(g.pitfalls)).forEach((x, i) => { if (len(x) > 300) e('tips/pitfalls[' + i + '] over 300'); });
}
// 6.3 (docs/UI-PLAN.md 6.1): a guide made of topics. flat() gives it the shape of a guide with parts, so labels, reverse coverage, verdicts,
// examples, bold words and glossary links are checked by the same code; topicIssues() holds what the new form asks for.
function flat(g) {
  if (!g || !g.topics) return g;
  const A = (x) => (Array.isArray(x) ? x : []);
  return Object.assign({}, g, { topics: undefined, parts: g.topics.map((t) => ({ id: t.id, title: t.title, alias: t.alias, steps: t.quick, inputs: t.inputs, outputs: t.outputs, verdicts: t.verdicts, what: A(t.method).concat(A(t.limits)), example: t.example, tips: A(t.problems).map((p) => p.q + ': ' + p.a) })) });
}
const shownLen = (s) => String(s).replace(/\{\{([^|}]+)\|[^}]*\}\}/g, '$1 unit').replace(/\[\[[^\]|]*\|([^\]]+)\]\]/g, '$1').replace(/\[\[|\]\]|\*\*/g, '').length;
function topicIssues(where, t, e, route) {
  const A = (x) => (Array.isArray(x) ? x : []);
  if (!t.id || !/^[a-z0-9-]+$/.test(t.id)) e(where + ': id must be [a-z0-9-]'); if (!t.title) e(where + ': title missing');
  const q = A(t.quick); if (q.length < 3 || q.length > 6) e(where + ': quick start of 3 to 6 lines, has ' + q.length);
  q.forEach((x, i) => { if (shownLen(x) > 140) e(where + ' quick[' + i + '] is ' + shownLen(x) + ' characters (140)'); });
  A(t.inputs).forEach((i) => { if (!i.label) e(where + ': input without a label'); if (!i.text) e(where + ': input ' + i.label + ' has no text'); else if (i.text.replace(/[^a-z]/gi, '').toLowerCase() === i.label.replace(/[^a-z]/gi, '').toLowerCase()) e(where + ': the text of ' + i.label + ' repeats the label'); });
  A(t.outputs).forEach((x) => { if (!x.text) e(where + ': result ' + x.label + ' has no text'); });
  A(t.verdicts).forEach((v) => { if ('✓⚠✗'.indexOf(v.mark) < 0 || !v.text) e(where + ': verdict without a mark or a text'); });
  A(t.problems).forEach((p) => { if (!p.q || !p.a) e(where + ': problem without question or answer'); });
  if (route && t.example && !t.example.set && !t.example.noLoad && t.example.check && t.example.check.kind !== 'manual') e(where + ': example without set (the button Load this example)');
}
function limitIssues(r, g, warn) {
  if (g.topics) {
    const out = [], e = (m) => out.push(r + ': ' + m), len = (s) => String(s || '').length;
    if (!g.purpose) e('purpose missing'); else if (len(g.purpose) > 160) e('purpose over 160 characters');
    if (!g.topics.length) e('no topics');
    g.topics.forEach((t) => { topicIssues('topic ' + t.id, t, e, r); bodyIssues(r, flat({ topics: [t] }).parts[0], (m) => e('topic ' + t.id + ' ' + m), false); });
    if (!g.topics[0].example) e('the first topic needs an example');
    if (!(g.refs || []).length && !g.noRefs) e('refs missing (or noRefs: "<reason>")');
    if (!(g.related || []).length) e('related: at least one route');
    if (!/^v\d+\.\d+(\.\d+)?$/.test(String(g.reviewed))) e('reviewed must be a version string like v6.3');
    if (!/^[0-9a-f]{8}$/.test(String(g.reviewedSrc || ''))) e('reviewedSrc must be 8 hex characters');
    if (['dual', 'field', 'none'].indexOf(g.units) === -1) e('units must be dual | field | none');
    const cap = TOPIC_CAP_KB[r] || 14, size = Buffer.byteLength(JSON.stringify(g), 'utf8'); if (size > cap * 1024) e('guide is ' + size + ' bytes serialised (cap ' + cap + ' kB)');
    if (warn) g.topics.forEach((t) => [].concat(t.quick || [], (t.inputs || []).map((x) => x.text), (t.verdicts || []).map((x) => x.text), t.method || [], t.limits || [], (t.problems || []).map((x) => x.a)).forEach((x) => sentences(x || '').forEach((q) => { if (words(q) > 25) warn(r + '.' + t.id + ': sentence of ' + words(q) + ' words'); })));
    return out;
  }
  const out = [], e = (m) => out.push(r + ': ' + m);
  const A = (x) => (Array.isArray(x) ? x : []);
  const len = (s) => String(s || '').length;
  if (!g.purpose) e('purpose missing'); else if (len(g.purpose) > 160) e('purpose over 160 characters');
  const parts = A(g.parts);
  const isOverview = OVERVIEW.indexOf(r) !== -1;
  if (!A(g.what).length) e('what missing'); else if (g.what.length > 3) e('what: more than 3 paragraphs');
  if (A(g.when).length < 2 || g.when.length > 5) e('when: 2–5 items'); A(g.when).forEach((x, i) => { if (len(x) > 200) e('when[' + i + '] over 200'); });
  const st = A(g.steps);
  if (st.length < 3 || st.length > 12) e('steps: 3–12 items');
  st.forEach((s, i) => { const t = typeof s === 'string' ? s : s && s.t; if (!t) e('steps[' + i + '] empty'); else if (len(t) > 300) e('steps[' + i + '] over 300'); });
  // A parts guide (§4.1) may hold inputs, outputs and the example in its parts: at least one of the top level or a part
  // must have each, except where `manual` is allowed (simulator, PRiSM, Live Data, Overview).
  const some = (k) => !!(k === 'example' ? g.example : A(g[k]).length) || parts.some((p) => p && (k === 'example' ? p.example : A(p[k]).length));
  const need = !isOverview && !(parts.length && MANUAL_OK.indexOf(r) !== -1);
  if (!some('inputs') && g.units !== 'none' && need) e('inputs missing (set units:"none" for a page without inputs)');
  if (!some('outputs') && need) e('outputs missing');
  if (!some('example') && need) e('example missing');
  bodyIssues(r, g, e, isOverview);
  const tp = A(g.tips).concat(A(g.pitfalls));
  if (tp.length < 1 || tp.length > 10) e('tips + pitfalls: 1–10 items');
  if (!A(g.refs).length && !g.noRefs) e('refs missing (or noRefs: "<reason>")');
  if (!A(g.related).length) e('related: at least one route');
  if (typeof g.reviewed !== 'string' || !/^v\d+\.\d+(\.\d+)?$/.test(g.reviewed)) e('reviewed must be a version string like v3.3.2');
  if (!/^[0-9a-f]{8}$/.test(String(g.reviewedSrc || ''))) e('reviewedSrc must be 8 hex characters');
  if (['dual', 'field', 'none'].indexOf(g.units) === -1) e('units must be dual | field | none');
  A(g.shots).forEach((s, i) => {
    if (!s || !s.id) e('shots[' + i + '] id missing');
    if (!s || !s.alt) e('shots[' + i + '] alt missing'); else if (len(s.alt) > 200) e('shots[' + i + '] alt over 200');
    if (!s || !s.caption) e('shots[' + i + '] caption missing'); else if (len(s.caption) > 160) e('shots[' + i + '] caption over 160');
    if (s && ['desktop', 'phone', 'both', undefined].indexOf(s.view) === -1) e('shots[' + i + '] view must be desktop | phone | both');
  });
  st.forEach((s, i) => { if (s && s.shot && !A(g.shots).some((x) => x.id === s.shot)) e('steps[' + i + '] names unknown shot ' + s.shot); });
  const size = Buffer.byteLength(JSON.stringify(g), 'utf8');
  if (size > guideCap(r) * 1024) e('guide is ' + size + ' bytes serialised (cap ' + guideCap(r) + ' kB)');
  parts.forEach((p, i) => {
    if (!p || !p.id || !/^[a-z0-9-]+$/.test(p.id)) e('parts[' + i + '] id must be [a-z0-9-]');
    if (!p || typeof p !== 'object') return;
    const pe = (m) => e('parts[' + (p.id || i) + '] ' + m);
    if (A(p.what).length > 3) pe('what: more than 3 paragraphs');
    if (p.when !== undefined && (A(p.when).length < 2 || A(p.when).length > 5)) pe('when: 2–5 items');
    A(p.when).forEach((x, j) => { if (len(x) > 200) pe('when[' + j + '] over 200'); });
    const ps = A(p.steps);
    if (p.steps !== undefined && (ps.length < 3 || ps.length > 12)) pe('steps: 3–12 items');
    ps.forEach((s, j) => { const t = typeof s === 'string' ? s : s && s.t; if (!t) pe('steps[' + j + '] empty'); else if (len(t) > 300) pe('steps[' + j + '] over 300'); });
    ps.forEach((s, j) => { if (s && s.shot && !A(g.shots).some((x) => x.id === s.shot)) pe('steps[' + j + '] names unknown shot ' + s.shot); });
    if (A(p.tips).concat(A(p.pitfalls)).length > 10) pe('tips + pitfalls: at most 10 items');
    bodyIssues(r, p, pe, isOverview);
  });
  if (warn) {
    const lint = (arr, f) => A(arr).forEach((x) => { const t = typeof x === 'string' ? x : x && (x.t || x.text); if (t) sentences(t).forEach((s) => { if (words(s) > 25) warn(r + '.' + f + ': sentence of ' + words(s) + ' words'); }); });
    [g].concat(parts.filter((p) => p && typeof p === 'object')).forEach((x, i) => {
      const w = i ? 'parts[' + x.id + '].' : '';
      lint(x.steps, w + 'steps'); lint(x.tips, w + 'tips'); lint(x.pitfalls, w + 'pitfalls'); lint(x.verdicts, w + 'verdicts');
    });
  }
  return out;
}

// ── glossary first use (§4.5) ─────────────────────────────────────────────
function glossaryIssues(r, g, glossary) {
  g = flat(g);
  const out = [];
  const keys = Object.keys(glossary || {});
  if (!keys.length) return out;
  const texts = [];
  strings({ purpose: g.purpose, what: g.what, when: g.when, steps: g.steps, inputs: g.inputs, outputs: g.outputs, verdicts: g.verdicts, example: g.example,
    tips: g.tips, pitfalls: g.pitfalls, parts: g.parts }, r, (s, p) => { if (!/\.(cat|id|mark)$/.test(p)) texts.push(s); });   // a unit category key ('gor') or an id is not prose
  keys.forEach((k) => {
    const e = glossary[k] || {}, forms = [e.term || k].concat(e.variants || []);
    const re = new RegExp('(^|[^A-Za-z0-9])(' + forms.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9])', 'i');
    for (const s of texts) {
      const plainStr = s.replace(/\{\{[^}]*\}\}/g, ' ').replace(/\*\*/g, '  ');   // bold markup is not a p*
      const m = re.exec(plainStr);
      if (!m) continue;
      const at = m.index + m[1].length;
      const links = [...plainStr.matchAll(/\[\[([^\]]*)\]\]/g)];
      const inLink = links.find((l) => at >= l.index && at < l.index + l[0].length);
      if (!inLink || inLink[1].split('|')[0] !== 'glossary#' + k) out.push(r + ': first use of glossary term "' + (e.term || k) + '" must be [[glossary#' + k + '|…]]');
      break;
    }
  });
  return out;
}

// ── source hashes (reviewedSrc) ──────────────────────────────────────────
let _hostHtml = null;
function hostHtml() { if (_hostHtml == null) _hostHtml = fs.readFileSync(path.join(REPO, 'well-testing-app.html'), 'utf8').replace(/\r\n/g, '\n'); return _hostHtml; }
const SRC_FILES = () => fs.readdirSync(BUILD).filter((f) => /^\d\d-.*\.js$/.test(f) && !/^combined/.test(f)).sort();
function readSrc(f) { return fs.readFileSync(path.join(BUILD, f), 'utf8').replace(/\r\n/g, '\n'); }
function hostFn(name) {
  const h = hostHtml();
  let a = h.indexOf('\nfunction ' + name + '(');
  if (a === -1) { const m = new RegExp('\\nwindow\\.' + name.replace(/\$/g, '\\$') + '\\s*=\\s*function').exec(h); a = m ? m.index : -1; }   // window.calcX=function too
  if (a === -1) return null;
  const b = h.indexOf('\n}', a + 1);
  return h.slice(a + 1, b === -1 ? h.length : b + 2);
}
// cheminj registers with `key: PG_KEY` (a variable), and the hydrate page function is also matched in 40-calc-chemlib.js,
// so both page files are named here (kept apart from the SRC_OVERRIDE line so other overrides merge cleanly)
SRC_OVERRIDE.cheminj = ['49-calc-cheminj.js'];
SRC_OVERRIDE.hydrate = ['25-hydrate.js'];
// welldyn registers with `key: KEY` (a variable): the page file is named here (v4.6)
SRC_OVERRIDE.welldyn = ['49-calc-welldyn.js'];
// 6.6 (lane T1): the topics of the Test Data Sheet explain the cost card too, those of Well Comparison the batch run
SRC_OVERRIDE.testlog = ['49-calc-testlog.js', '49-calc-testcost-ui.js'];
SRC_OVERRIDE.wells = ['29-multiwell.js', '49-calc-batch-ui.js'];
SRC_OVERRIDE.leakrate = ['49-calc-leakrate.js', '48-calc-leak.js'];      // 6.8
SRC_OVERRIDE.welldepth = ['49-calc-welldepth.js'];
// 6.0: the Well Schematic Builder: the page shell and its view modules (library, row, tally, well data, sheet, assembly records)
SRC_OVERRIDE.schematic = ['49-calc-schem.js'].concat(fs.readdirSync(BUILD).filter((f) => /^49-calc-schem-ui-.*\.js$/.test(f)).sort());
// PRiSM: the files that render or wire the steps the guide documents; buildup (key: PG_KEY): the page and its engines
SRC_OVERRIDE.prism = ['01-foundation.js', '04-ui-wiring.js', '07-data-enhancements.js', '12-data-crop.js', '16-pvt.js', '33-pta-core.js',
  '34-semilog-skin.js', '36-report.js', '37-prism-workflow.js', '39-prism-fieldtools.js', '54-prism-skin.js', '59-prism-dfit-ui.js',
  // 6.4: the topics also explain the line tools, the overlays, the tide, stored data, deconvolution, the tools of the drawer, saved fits and the gas cards
  '11-polish.js', '14-interpretation.js', '15-diagnostic-annotations.js', '17-deconvolution.js', '18-tide-analysis.js', '19-data-managers.js', '20-plt-inverse.js', '39-prism-design.js', '51-prism-workspace.js', '52-prism-gas.js'];
SRC_OVERRIDE.buildup = fs.readdirSync(BUILD).filter((f) => /^49-calc-buildup.*\.js$/.test(f)).sort();
function srcTexts(route) {
  if (SRC_OVERRIDE[route]) return SRC_OVERRIDE[route].map((f) => ({ name: f, text: readSrc(f) }));
  const reg = SRC_FILES().filter((f) => /^4\d-calc-|^6\d-/.test(f) && new RegExp("key:\\s*['\"]" + route + "['\"]").test(readSrc(f)));
  if (reg.length) return reg.map((f) => ({ name: f, text: readSrc(f) }));
  const line = (hostHtml().match(/const pages = \{[^\n]*\};/) || [''])[0];
  const m = new RegExp('[{,]\\s*' + route + ':\\s*(window\\.)?([A-Za-z0-9_$]+)').exec(line);
  if (!m) return [];
  const name = m[2];
  if (m[1]) {
    const files = SRC_FILES().filter((f) => !/^4\d-|^6\d-/.test(f) && new RegExp('\\b' + name.replace(/\$/g, '\\$') + '\\s*=\\s*function|function\\s+' + name + '\\s*\\(').test(readSrc(f)));
    return files.map((f) => ({ name: f, text: readSrc(f) }));
  }
  const out = [];
  const t = hostFn(name);
  if (t) out.push({ name: 'host:' + name, text: t });
  const calc = name.replace(/^render/, 'calc'), tc = calc !== name ? hostFn(calc) : null;
  if (tc) out.push({ name: 'host:' + calc, text: tc });
  if (!out.length) {
    const f = SRC_FILES().filter((x) => new RegExp('function\\s+' + name + '\\s*\\(').test(readSrc(x)));
    f.forEach((x) => out.push({ name: x, text: readSrc(x) }));
  }
  return out;
}
function srcHash(route) {
  const t = srcTexts(route);
  if (!t.length) return null;
  return crypto.createHash('sha256').update(t.map((x) => x.text).join('\n'), 'utf8').digest('hex').slice(0, 8);
}

// ── page checks (DOM drift, reverse coverage, verdicts, bold, examples) ──
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
function stripUnit(s) { return String(s).replace(/\s+/g, ' ').trim().replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, '').trim(); }
function labelOf(root, el) {
  let l = null;
  try { l = root.querySelector('label[for="' + el.id + '"]'); } catch (e) { l = null; }
  if (!l && el.closest) { const fi = el.closest('.fg-item'); l = fi && fi.querySelector('label'); }
  if (!l && el.closest) l = el.closest('label');
  if (!l && String(el.localName).toLowerCase() === 'button') return txt(el);
  return l ? txt(l) : null;
}
function pageRoot(app) {
  const body = app.el('pgBody');
  const r = body && Array.from(body.querySelectorAll('[id$="_root"]'))[0];
  return r || body;
}
function goFresh(app, r) {
  app.hook.nav('home');
  app.storage.removeItem('wts_page_' + r);
  app.hook.nav(r);
  app.flush(300);
}
function verdictLines(root) {
  const out = [];
  Array.from(root.querySelectorAll('*')).forEach((e) => {
    const tag = String(e.localName).toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'option' || tag === 'select' || (e.closest && e.closest('button'))) return;      // 6.6: "✓ 3 checks passed" and the result in sight on the phone are buttons
    const t = txt(e);
    // a mark on its own (a status cell of the cheminj line summary, a tile icon on home) is not a verdict sentence
    if (!/^[✓⚠✗]/.test(t) || t.length > 600 || /^[✓⚠✗]\uFE0F?$/.test(t)) return;
    if (Array.from(e.children).some((c) => txt(c) === t)) return;
    if (out.indexOf(t) === -1) out.push(t);
  });
  return out;
}
function verdictKey(v) { return v.match || String(v.text || '').split(/\s+/).slice(0, 4).join(' '); }
function setInputs(app, set) {
  Object.keys(set || {}).forEach((id) => {
    const el = app.el(id);
    if (!el) throw new Error('no #' + id);
    if (String(el.localName).toLowerCase() === 'select') app.select(el, String(set[id]));
    else if (el.type === 'checkbox') app.check(el, !!set[id]);
    else { app.input(el, String(set[id])); app.change(el, String(set[id])); }
  });
}
function getPath(o, p) { return String(p).split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function near(a, b, tol) { return typeof b === 'number' ? (typeof a === 'number' && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b))) : a === b; }
function firstNum(s) { const m = /-?\d[\d,]*(?:\.\d+)?/.exec(String(s)); return m ? parseFloat(m[0].replace(/,/g, '')) : NaN; }

// g: the guide or one of its parts; r: the label in messages (route, or route.parts[id]); route: the guide's route.
function checkExample(app, r, g, route0) {
  const out = [], ck = g.example && g.example.check;
  if (!ck || ck.kind === 'manual' || ck.kind === 'flow') return out;
  const tol = ck.tol == null ? 0.005 : ck.tol, W = app.win;
  if (ck.kind === 'compute') {
    // fn may be a dotted path to a namespace method ('WTS_wp_system.solve'): called with its namespace as `this`
    const fp = String(ck.fn).split('.'), name = fp.pop(), owner = fp.reduce((a, k) => (a == null ? a : a[k]), W);
    if (!owner || typeof owner[name] !== 'function') return [r + ': example.check fn ' + ck.fn + ' is not a function'];
    let res;
    // 6.0: args = a list of arguments instead of the one input object (WTS_schem_cmd.plan(model, text))
    try { res = Array.isArray(ck.args) ? owner[name].apply(owner, ck.args.map((x) => (x && typeof x === 'object' ? app.toWin(x) : x))) : owner[name](app.toWin(ck.input || {})); } catch (e) { return [r + ': example.check ' + ck.fn + ' threw ' + e.message]; }
    Object.keys(ck.expect || {}).forEach((k) => { const v = getPath(res, k); if (!near(v, ck.expect[k], tol)) out.push(r + ': example ' + k + ' = ' + v + ', guide says ' + ck.expect[k]); });
    return out;
  }
  // page
  const route = ck.route || route0 || r;
  goFresh(app, route);
  try { setInputs(app, ck.set); } catch (e) { return [r + ': example.check ' + e.message]; }
  if (ck.calc) { if (typeof W[ck.calc] !== 'function') return [r + ': example.check calc ' + ck.calc + ' missing']; W[ck.calc](); }
  app.flush(300);
  Object.keys(ck.expectIds || {}).forEach((id) => {
    const el = app.el(id), want = ck.expectIds[id];
    const got = el ? (typeof want === 'number' ? firstNum(txt(el)) : txt(el)) : undefined;
    if (!near(got, want, tol)) out.push(r + ': example #' + id + ' = ' + got + ', guide says ' + want);
  });
  // expectValues: an input's value (a converter fills its other boxes)
  Object.keys(ck.expectValues || {}).forEach((id) => {
    const el = app.el(id), want = ck.expectValues[id], got = el ? String(el.value) : undefined;
    if (got !== String(want)) out.push(r + ': example #' + id + ' value = ' + got + ', guide says ' + want);
  });
  Object.keys(ck.expectState || {}).forEach((k) => { const v = getPath(W.WTS_state, k); if (!near(v, ck.expectState[k], tol)) out.push(r + ': example WTS_state.' + k + ' = ' + v + ', guide says ' + ck.expectState[k]); });
  const body = txt(app.el('pgBody'));
  (ck.expectText || []).forEach((t) => { if (body.indexOf(t) === -1) out.push(r + ': example: page does not show "' + t + '"'); });
  (ck.absentText || []).forEach((t) => { if (body.indexOf(t) !== -1) out.push(r + ': example: page still shows "' + t + '"'); });
  return out;
}

// opts.skipSelectors: true for the simulator HMI until Round 7 is in the harness (§7.1)
function pageIssues(app, r, g) {
  g = flat(g);
  const out = [], e = (m) => out.push(r + ': ' + m);
  goFresh(app, r);
  const root = pageRoot(app);
  if (!root) return [r + ': page did not render'];
  if (OWN_PAGE_TEST[r] && fs.existsSync(path.join(__dirname, OWN_PAGE_TEST[r]))) return out;
  const A = (x) => (Array.isArray(x) ? x : []);
  const all = A(g.inputs).concat([].concat.apply([], A(g.parts).map((p) => A(p && p.inputs))));
  const ids = new Set(all.filter((i) => i.id).map((i) => i.id));
  all.forEach((i) => {
    if (!i.id) return;
    const el = app.el(i.id);
    if (!el) { e('input #' + i.id + ' is not on the page'); return; }
    const l = labelOf(root, el);
    if (l == null) e('input #' + i.id + ' has no label on the page');
    else if (stripUnit(l) !== String(i.label).replace(/\s+/g, ' ').trim()) e('label of #' + i.id + ' is "' + stripUnit(l) + '" on the page, "' + i.label + '" in the guide');
    const pc = el.getAttribute('data-wts-unit-cat');
    if (i.cat && pc && pc !== i.cat) e('#' + i.id + ' is tagged ' + pc + ' on the page, cat ' + i.cat + ' in the guide');
  });
  const nd = A(g.notDocumented);
  nd.forEach((x) => { if (!x || !x.why) e('notDocumented entry without a reason'); });
  const ndId = new Set(nd.filter((x) => x && x.id).map((x) => x.id)), ndRe = nd.filter((x) => x && x.pattern).map((x) => new RegExp(x.pattern));
  Array.from(root.querySelectorAll('input[id], select[id], textarea[id], button[id]')).forEach((el) => {
    const id = el.id;
    if (/^pgk_/.test(id) || ids.has(id) || ndId.has(id) || ndRe.some((re) => re.test(id))) return;      // pgk_: the menus of the page frame
    e('control #' + id + ' is on the page but not in inputs[] or notDocumented (page → guide)');
  });
  // shot selectors (recipes that open menus are checked by the shots tool)
  if (g._skipSelectors) console.log('[help-content] ' + r + ': ' + A(g.shots).length + ' shot selector check(s) skipped — ' + (typeof g._skipSelectors === 'string' ? g._skipSelectors : 'no reason given'));
  else A(g.shots).forEach((s) => {
    if (A(s.setup).some((op) => op && (op.click || op.action || op.press || op.hover))) return;
    const sels = (s.target && s.target !== 'viewport' ? [s.target] : []).concat(A(s.callouts).map((c) => c.sel));
    sels.forEach((sel) => {
      let hit = null;
      try { hit = app.document.querySelector(sel); } catch (x) { e('shot ' + s.id + ': bad selector ' + sel); return; }
      if (!hit) e('shot ' + s.id + ': selector ' + sel + ' matches nothing');
    });
  });
  // bold phrases in steps must be visible text (§7.1)
  const vis = [txt(app.el('pgTitle')), txt(app.el('pgSub')), txt(app.el('pgBody')), txt(app.el('hubTabs')),
    Array.from(app.document.querySelectorAll('#sidebar .nav-group-label, #sidebar .nav-btn')).map(txt).join(' | ')].join(' | ').toLowerCase();
  const exempt = new Set(A(g.boldExempt).map((x) => String(x).toLowerCase()));
  A(g.steps).concat([].concat.apply([], A(g.parts).map((p) => A(p && p.steps)))).forEach((s) => {
    const t = typeof s === 'string' ? s : s && s.t;
    (String(t || '').match(/\*\*([^*]+)\*\*/g) || []).forEach((b) => {
      const p = b.slice(2, -2).replace(/\s+/g, ' ').trim();
      if (p.indexOf('→') !== -1 || exempt.has(p.toLowerCase())) return;
      if (vis.indexOf(p.toLowerCase()) === -1) e('bold phrase "' + p + '" is not visible text on the page');
    });
  });
  // verdict coverage: defaults + verdictCases
  const vs = A(g.verdicts).concat([].concat.apply([], A(g.parts).map((p) => A(p && p.verdicts))));
  const cover = (lines, label) => lines.forEach((l) => {
    const mark = l[0];
    // exact: the match is the whole line (a table cell), not a substring
    if (!vs.some((v) => v.mark === mark && (v.exact ? l === verdictKey(v) : l.indexOf(verdictKey(v)) !== -1))) e('verdict "' + l.slice(0, 90) + '" (' + label + ') matches no verdicts[] entry');
  });
  cover(verdictLines(root), 'defaults');
  A(g.verdictCases).forEach((c, i) => {
    goFresh(app, r);
    try { setInputs(app, c.set); } catch (x) { e('verdictCases[' + i + ']: ' + x.message); return; }
    if (c.calc && typeof app.win[c.calc] === 'function') app.win[c.calc]();
    app.flush(300);
    const lines = verdictLines(pageRoot(app));
    if (!lines.length) e('verdictCases[' + i + '] shows no verdict');
    cover(lines, 'case ' + i);
  });
  // worked examples of the guide and of every part reproduce; a page example's state is a verdict case too (§7.1)
  [g].concat(A(g.parts).filter((p) => p && typeof p === 'object')).forEach((x, i) => {
    const ck = x.example && x.example.check;
    if (!ck) return;
    checkExample(app, i ? r + '.parts[' + x.id + ']' : r, x, r).forEach((m) => out.push(m));
    if (ck.kind === 'page' && (ck.route || r) === r) cover(verdictLines(pageRoot(app)), 'example' + (i ? ' of part ' + x.id : ''));
  });
  return out;
}

// ── context from the live app ─────────────────────────────────────────────
function liveRoutes(app) {
  const s = new Set();
  const line = (app.html.match(/const pages = \{[^\n]*\};/) || [''])[0];
  (line.match(/[{,]\s*([a-z][a-z0-9_]*)\s*:/g) || []).forEach((m) => s.add(m.replace(/[{,:\s]/g, '')));
  Object.keys(app.win.WTS_calcRegistry || {}).forEach((k) => s.add(k));
  app.findAll('#sidebar .nav-btn[data-p]').forEach((b) => s.add(b.getAttribute('data-p')));
  NOT_ROUTES.forEach((k) => s.delete(k));
  return s;
}
function sidebarGroupOf(app) {
  const m = {};
  app.findAll('#sidebar .nav-group').forEach((g) => {
    const l = txt(g.querySelector('.nav-group-label'));
    Array.from(g.querySelectorAll('.nav-btn[data-p]')).forEach((b) => { m[b.getAttribute('data-p')] = l; });
  });
  return m;
}
function makeCtx(app, C) {
  return {
    cats: app.win.WTS_units ? app.win.WTS_units.CATEGORIES : {},
    routes: liveRoutes(app), guides: C.guides || {}, glossary: C.glossary || {},
    tasks: new Set((C.tasks || []).map((t) => t.id)), fs: new Set((C.scenarios || []).map((t) => t.id)),
    course: new Set((C.course || []).map((t) => t.id)), start: new Set([].concat.apply([], (C.start || []).map((t) => [t.id].concat(t.alias || [])))),
  };
}
function guideIssues(app, r, g, ctx, warn) {
  let out = limitIssues(r, g, warn);
  const tctx = Object.assign({}, ctx, { dual: g.units === 'dual' });
  strings(g, r, (s, p) => { out = out.concat(textIssues(s, p, tctx)); });
  (g.shots || []).forEach((s, i) => ['alt', 'caption'].forEach((k) => { out = out.concat(textIssues(s && s[k], r + '.shots[' + i + '].' + k, tctx)); }));
  (g.related || []).forEach((x) => { if (!ctx.routes.has(x)) out.push(r + ': related route ' + x + ' is not live'); });
  out = out.concat(glossaryIssues(r, g, ctx.glossary));
  const h = srcHash(r);
  if (!h) out.push(r + ': no source file found for reviewedSrc');
  else if (g.reviewedSrc !== h) out.push('guide ' + r + ' not re-reviewed since its page changed (reviewedSrc ' + g.reviewedSrc + ', page source now ' + h + ')');
  return BYTAB[r] && g.topics ? out : out.concat(pageIssues(app, r, g));      // the model guide of the tests has the old form: it is always held against its page
}
function otherIssues(C, ctx) {
  let out = [];
  const size = (x) => Buffer.byteLength(JSON.stringify(x), 'utf8');
  (C.tasks || []).forEach((t, i) => {
    const w = 'tasks[' + i + ']';
    if (!t.id || !t.title) out.push(w + ': id and title required');
    if (size(t) > 1024) out.push(w + ': over 1 kB');
    (t.steps || []).forEach((s, j) => { if (s.route && !ctx.routes.has(s.route)) out.push(w + '.steps[' + j + ']: route ' + s.route + ' is not live'); });
  });
  if ((C.factories || []).some((f) => f && f.group === 'start') && ((C.tasks || []).length < 10 || C.tasks.length > 35)) out.push('tasks: 10–35 "How do I…" tasks expected');   // 6.0: four Well Schematic Builder tasks (23 → 27)   // 5.6.1: the surge tank task (22 → 23, measured need)
  (C.start || []).filter((t) => t.quick).forEach((t) => topicIssues('start ' + t.id, t, (m) => out.push(m), ''));
  const CK = new Set((C.COURSES || [['sim'], ['wellperf']]).map((c) => c[0]));
  (C.course || []).forEach((x, i) => {
    if (size(x) > 4096) out.push('course[' + i + ']: over 4 kB');
    if (x.course != null && !CK.has(x.course)) out.push('course[' + i + ']: unknown course ' + x.course);   // course ids per course (WP19)
    if (x.course && x.course !== 'sim' && x._group === 'simcourse') out.push('course[' + i + ']: the simulator file holds only simulator exercises');
  });
  (C.scenarios || []).forEach((x, i) => { if (size(x) > 5120) out.push('scenarios[' + i + ']: over 5 kB'); if (!/^FS-\d+$/.test(String(x.id))) out.push('scenarios[' + i + ']: id FS-n'); });
  ['start', 'tasks', 'course', 'scenarios', 'faq'].forEach((k) => (C[k] || []).forEach((x, i) => {
    const seen = (C[k] || []).filter((y) => y.id === x.id).length;
    if (seen > 1) out.push(k + '[' + i + ']: duplicate id ' + x.id);
    strings(x, k + '[' + i + ']', (s, p) => { out = out.concat(textIssues(s, p, ctx)); });
  }));
  strings(C.glossary || {}, 'glossary', (s, p) => { out = out.concat(textIssues(s, p, ctx)); });
  return out;
}
function helpFiles() { return fs.readdirSync(BUILD).filter((f) => /^4[89]-calc-help.*\.js$/.test(f)).sort(); }
function sizeIssues() {
  const { stripSelfTest } = require(path.join(BUILD, 'concat-round9.js'));
  const quiet = { log() {}, warn() {} };
  const out = [], rows = [];
  let all = '';
  helpFiles().forEach((f) => {
    const s = stripSelfTest(fs.readFileSync(path.join(BUILD, f), 'utf8'), f, quiet);
    const n = Buffer.byteLength(s, 'utf8');
    all += s;
    rows.push([f, n]);
    if (!CAPS[f]) out.push(f + ': help file without a byte cap in §3.6');
    else if (n > CAPS[f] * KB) out.push(f + ': ' + n + ' bytes, cap ' + CAPS[f] + ' kB');
  });
  const raw = Buffer.byteLength(all, 'utf8'), gz = zlib.gzipSync(Buffer.from(all, 'utf8'), { level: 9 }).length;
  if (raw > SUM_CAP) out.push('help files: ' + raw + ' bytes raw, cap ' + SUM_CAP);
  if (gz > GZIP_CAP) out.push('help files: ' + gz + ' bytes gzip, cap ' + GZIP_CAP);
  return { out, rows, raw, gz };
}
const fail = (assert, list, what) => assert.ok(!list.length, what + ':\n  ' + list.slice(0, 40).join('\n  ') + (list.length > 40 ? '\n  … ' + (list.length - 40) + ' more' : ''));
const clone = (o) => JSON.parse(JSON.stringify(o));

// A unit token right after the label of an input the page leaves in field units (no units-layer tag) must be {{v|cat|dp|imp}}:
// Metric mode would otherwise tell the user to type a converted value into a psig-only field (review: Surge Tank Pressure).
// The clause after the label (to the sentence end, a ';' or the next bold label, ≤ 90 characters) is checked.
function inputsOf(g) { g = flat(g); return [].concat(g.inputs || [], ...(g.parts || []).map((p) => (p && p.inputs) || [])).filter((x) => x && x.id && x.label && x.label.length >= 4); }
function untaggedTokenIssues(app, C, only) {
  const W = app.win, U = W.WTS_units, out = [];
  const tagged = (id) => { const el = app.el(id); if (el && el.getAttribute && (el.getAttribute('data-wts-unit-cat') || el.getAttribute('data-wts-unit-cat-out'))) return true;
    const M = (U && U.MANIFEST) || {}; return Object.keys(M).some((r) => M[r] && M[r].inputs && M[r].inputs[id]); };
  const texts = (r) => { const t = []; strings(C.guides[r], r, (x, p) => t.push([x, p])); if (r === 'wts') ['course', 'scenarios'].forEach((k) => strings(C[k] || [], k, (x, p) => t.push([x, p]))); return t; };
  const tokRe = /\{\{([^{}]*)\}\}/g;
  Object.keys(C.guides).filter((r) => !only || only.includes(r)).forEach((r) => {
    const ins = inputsOf(C.guides[r]), tx = texts(r);
    const cand = ins.filter((i) => tx.some(([x]) => clauseTokens(x, i.label).length));
    if (!cand.length) return;
    try { app.hook.nav(r); app.flush(200); } catch (e) { out.push(r + ': cannot open the page (' + e.message + ')'); return; }
    cand.filter((i) => { const el = app.el(i.id); return el && String(el.localName).toLowerCase() === 'input' && !tagged(i.id); }).forEach((i) => tx.forEach(([x, p]) => clauseTokens(x, i.label).forEach((b) => {
      if (b.split('|')[3] !== 'imp') out.push(p + ': {{' + b + '}} follows "' + i.label + '" (#' + i.id + ' has no unit tag, so the field stays in field units): write {{value|category|dp|imp}}');
    })));
  });
  return out;
  function clauseTokens(x, label) {
    const res = [];
    let i = x.indexOf(label);
    while (i !== -1) {
      let rest = x.slice(i + label.length).replace(/^\*\*/, '');
      const cut = rest.search(/[.;!?](\s|$)|\*\*/);
      rest = (cut === -1 ? rest : rest.slice(0, cut)).slice(0, 90);
      let m; tokRe.lastIndex = 0;
      while ((m = tokRe.exec(rest))) if (m[1] !== 'site' && m[1] !== 'email') res.push(m[1]);
      i = x.indexOf(label, i + label.length);
    }
    return res;
  }
}

const LIB = { checkExample, flat, topicIssues, untaggedTokenIssues, textIssues, limitIssues, guideIssues, pageIssues, otherIssues, glossaryIssues, makeCtx, liveRoutes, srcHash, srcTexts, stripUnit, sizeIssues, verdictLines };

const TESTS = [
  {
    name: 'HELP content H0: the model guide (orifice) passes every content check against the live page',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_help.load();
      const ctx = makeCtx(app, { guides: { orifice: MODEL.ORIFICE }, glossary: C.glossary, tasks: C.tasks, scenarios: C.scenarios, course: C.course, start: C.start });
      const warns = [];
      const issues = guideIssues(app, 'orifice', MODEL.ORIFICE, ctx, (w) => warns.push(w));
      fail(assert, issues, 'model guide');
      assert.deepStrictEqual(warns, [], 'model guide has no sentence over 25 words');
      assert.strictEqual(srcHash('orifice'), MODEL.ORIFICE.reviewedSrc);
    },
  },
  {
    name: 'HELP content: a content file in the documented format loads through Round 9; load() merges it once and reports duplicates',
    wp: WP,
    opts: { sourceOverrides: {
      '48-calc-help-t-gasmeter.js': null,      // a guide made of topics would replace both of them
      '48-calc-help-zza.js': MODEL.FILE_TEMPLATE.replace("group: '<group>'", "group: 'zzmodel'").replace('routes: [/* every route below */]', "routes: ['orifice']")
        .replace('{ /* route: { …schema… } */ }', '{ orifice: ' + JSON.stringify(MODEL.ORIFICE) + ' }'),
      '48-calc-help-zzb.js': MODEL.FILE_TEMPLATE.replace("group: '<group>'", "group: 'zzdup'").replace('routes: [/* every route below */]', "routes: ['orifice']")
        .replace('{ /* route: { …schema… } */ }', "{ orifice: { route: 'orifice' } }"),
    } },
    run(app, assert) {
      const W = app.win, C = W.WTS_helpContent;
      assert.ok(C.factories.length >= 2, 'factories registered at load');
      assert.ok(C.factories.every((f) => !f._done), 'no factory runs at load (D3)');
      assert.ok(W.WTS_help.hasGuide('orifice'), 'hasGuide from the routes list, before load');
      assert.ok(!C._loaded, 'hasGuide did not run the factories');
      W.WTS_help.load();
      assert.strictEqual(C.guides.orifice.purpose, MODEL.ORIFICE.purpose);
      assert.ok(W.WTS_help.loadErrors.some((m) => /duplicate guide "orifice"/.test(m)), 'duplicate reported: ' + W.WTS_help.loadErrors.join('; '));
      const html = W.WTS_help.renderGuide('orifice');
      ['what', 'when', 'steps', 'inputs', 'results', 'example', 'tips', 'refs', 'related'].forEach((s) => assert.ok(html.indexOf('id="help-orifice-' + s + '"') !== -1, 'section ' + s));
      assert.ok(/Reviewed for v3\.3\.2/.test(html));
    },
  },
  {
    name: 'HELP content: every shipped guide and the other content pass the checks; coverage per content file present (all routes once every file is in)',
    wp: WP,
    timeoutMs: 600000,
    run(app, assert) {
      const H = app.win.WTS_help, C = H.load();
      fail(assert, H.loadErrors.slice(), 'load errors');
      const ctx = makeCtx(app, C), groupOf = sidebarGroupOf(app), issues = [], warns = [];
      // factories: known group, routes list = guides built
      const present = new Set();
      C.factories.forEach((f, i) => {
        if (!f || !f.group) { issues.push('factory ' + i + ': group missing'); return; }
        present.add(f.group);
        if (!GROUP_LABEL[f.group] && ['start', 'simcourse', 'wpcourse'].indexOf(f.group) === -1 && !/^t-/.test(f.group)) issues.push('factory ' + i + ': unknown group ' + f.group);
        const built = Object.keys(C.guides).filter((r) => C.guides[r]._group === f.group).sort();
        if (JSON.stringify((f.routes || []).slice().sort()) !== JSON.stringify(built)) issues.push('factory ' + f.group + ': routes [' + (f.routes || []) + '] differ from the guides it builds [' + built + ']');
      });
      Object.keys(C.guides).forEach((r) => {
        const g = C.guides[r];
        if (!ctx.routes.has(r)) { issues.push('guide for unknown route ' + r); return; }
        if (g.route !== r) issues.push(r + ': route field is ' + g.route);
        const want = GROUP_LABEL[g._group];
        if (want && groupOf[r] && groupOf[r] !== want) issues.push(r + ': in ' + g._group + ' but the sidebar puts it in ' + groupOf[r]);
      });
      Object.keys(GROUP_LABEL).forEach((k) => {
        if (!present.has(k)) return;
        Object.keys(groupOf).filter((r) => groupOf[r] === GROUP_LABEL[k] && !NOT_ROUTES.includes(r) && !guidePending(app, r)).forEach((r) => { if (!C.guides[r]) issues.push(GROUP_LABEL[k] + ': no guide for ' + r); });
      });
      if (CONTENT_FILES.every((f) => fs.existsSync(path.join(BUILD, f)))) ctx.routes.forEach((r) => { if (!C.guides[r] && !guidePending(app, r)) issues.push('no guide for live route ' + r); });
      Object.keys(C.guides).forEach((r) => {
        if (!ctx.routes.has(r)) return;
        const g = Object.assign({}, C.guides[r]);
        guideIssues(app, r, g, ctx, (w) => warns.push(w)).forEach((x) => issues.push(x));
      });
      otherIssues(Object.assign({ COURSES: H.COURSES }, C), ctx).forEach((x) => issues.push(x));
      if (warns.length) console.log('[help-content] ' + warns.length + ' readability warning(s):\n  ' + warns.slice(0, 20).join('\n  '));
      fail(assert, issues, 'content');
    },
  },
  {
    name: 'HELP content: help files within their byte caps (§3.6); sums within SUM_CAP and GZIP_CAP',
    wp: WP,
    opts: false,
    run(app, assert) {
      const r = sizeIssues();
      assert.ok(r.rows.some((x) => x[0] === '49-calc-help.js'), '49-calc-help.js present');
      fail(assert, r.out, 'sizes');
    },
  },
  {
    name: 'HELP content: every course / scenario screenshot in the manifest is referenced by the page and by help/user-guide.html (item-id prefix)',
    wp: WP,
    run(app, assert) {
      const W = app.win, H = W.WTS_help;
      H.load();
      const M = W.WTS_helpManifest && W.WTS_helpManifest.files;
      assert.ok(M && typeof M === 'object', 'manifest files map');
      const files = Object.keys(M).filter((f) => /^(course|scenarios)\//.test(f));
      assert.ok(files.length >= 17, files.length + ' course / scenario files');
      const page = H.renderList('course') + H.renderList('scenarios');
      const guide = fs.readFileSync(path.join(REPO, 'help', 'user-guide.html'), 'utf8');
      const miss = files.filter((f) => page.indexOf('help/img/' + f + '?v=') === -1);
      assert.deepStrictEqual(miss, [], 'page references every file');
      const mains = files.filter((f) => /-d\.webp$/.test(f) || !M[f.replace(/-p\.webp$/, '-d.webp')]);
      assert.deepStrictEqual(mains.filter((f) => guide.indexOf('img/' + f + '?v=') === -1), [], 'the printable guide references every main image');
      assert.strictEqual((page.match(/help-shot-missing/g) || []).length, 0, 'no missing-image box on the course and scenarios pages');
      assert.ok(page.indexOf('scenarios/fs-1-rigup-d.webp') !== -1 && page.indexOf('scenarios/fs-3-rigup-d.webp') !== -1, 'FS-1 and FS-3 "rigup" do not collide');
    },
  },
  {
    name: 'HELP content: a unit token after the label of an untagged (field-units) input is {{v|cat|dp|imp}}; the check bites; imp renders imperial in Metric mode',
    wp: WP,
    timeoutMs: 300000,
    run(app, assert) {
      const W = app.win, H = W.WTS_help, C = H.load();
      fail(assert, untaggedTokenIssues(app, C), 'untagged-input tokens');
      const fake = { guides: { wts: { inputs: [{ label: 'Surge Tank Pressure', id: 'wts_Psurge' }, { label: 'Operating Pressure', id: 'wts_Psep' }],
        what: ['Set **Surge Tank Pressure** to {{5|pressureG}} and **Operating Pressure** to {{15|pressureG}}.', 'Surge Tank Pressure {{25|pressureG||imp}}.'] } }, course: [], scenarios: [] };
      const got = untaggedTokenIssues(app, fake, ['wts']);
      assert.strictEqual(got.length, 1, 'one issue (the tagged Operating Pressure and the |imp token pass): ' + got.join(' | '));
      assert.ok(/\{\{5\|pressureG\}\} follows "Surge Tank Pressure"/.test(got[0]), got[0]);
      W.WTS_units.setSystem('metric');
      try {
        assert.ok(/5 psig/.test(H.md('{{5|pressureG||imp}}')) && !/kPa/.test(H.md('{{5|pressureG||imp}}')), 'imp stays psig: ' + H.md('{{5|pressureG||imp}}'));
        assert.ok(/kPa/.test(H.md('{{150|pressureG}}')), 'a normal token converts');
        assert.ok(/^5 psig$/.test(H.md('{{5|pressureG||imp}}', { units: 'both' })), 'print: no metric twin for imp');
      } finally { W.WTS_units.setSystem('imperial'); }
      assert.ok(textIssues('{{5|pressureG||imp}} {{5.5|pressureG|1|imp}}', 'x', makeCtx(app, C)).length === 0, 'imp accepted by the validator');
      assert.ok(textIssues('{{5|pressureG|imp}}', 'x', makeCtx(app, C)).length > 0, '{{v|cat|imp}} (no dp slot) rejected');
    },
  },
  {
    name: 'HELP content: the validator rejects markup, entities, addresses, forbidden names, bad tokens and dangling links',
    wp: WP,
    run(app, assert) {
      const ctx = makeCtx(app, { guides: { orifice: MODEL.ORIFICE }, glossary: { bean: { term: 'bean' } } });
      const bad = (s) => assert.ok(textIssues(s, 'x', ctx).length > 0, 'rejected: ' + s);
      const good = (s) => assert.deepStrictEqual(textIssues(s, 'x', ctx), [], 'accepted: ' + s);
      bad('<img src=x onerror=alert(1)>');
      bad('a &amp; b'); bad('x &#60; y');
      bad('see https://example.org'); bad('see www.example.com'); bad('mail name@company.example'); bad('name-' + 'x.co' + '.uk'); bad('operator-energy.example');
      bad('Brand™'); bad('Brand®');
      bad('Uses the ' + cc([80, 73, 69]) + ' method');
      bad('open it in ' + cc([67, 104, 114, 111, 109, 101]));
      bad('{{150|psiG}}'); bad('{{150|pressureG'); bad('{{abc|pressureG}}');
      bad('[[nosuchroute]]'); bad('[[glossary#nope|x]]'); bad('[[fs#FS-9|x]]'); bad('[[orifice#nosection|x]]');
      good('Metering & Chokes: set {{150|pressureG}} and {{10|gasRate|1}} — see [[orifice]], [[aga3#inputs|AGA-3 inputs]], [[glossary#bean|bean]], {{site}}, {{email}} ① ✓ ⚠ ✗');
      good('A ' + cc([112, 105, 101]) + ' chart is not a name.');
      // bare measurements in a units:'dual' guide (D13, §4.4)
      const dual = Object.assign({}, ctx, { dual: true });
      const badD = (s) => assert.ok(textIssues(s, 'x', dual).some((m) => /bare measurement/.test(m)), 'bare unit rejected: ' + s);
      const goodD = (s) => assert.deepStrictEqual(textIssues(s, 'x', dual), [], 'accepted (dual): ' + s);
      ['Tube bore 4.026 in.', 'at least 2 in', 'a 1.875" plate', 'set 500 psig', 'at 80 °F', '5000 MSCFD', '120 bbl/d', 'below 2 in: estimate'].forEach(badD);
      ['Tube bore {{4.026|lengthSmall}}.', 'No 0.125" plate fits.', 'Step 3 in the course', 'Select **Line 2 in**.', '48.6 % of range, β 0.466', 'H2S and CO2'].forEach(goodD);
      assert.deepStrictEqual(textIssues('set 500 psig', 'x', ctx), [], 'only dual guides are checked');
      const g = clone(MODEL.ORIFICE); g.purpose = 'x'.repeat(161); g.when = ['one'];
      const li = limitIssues('orifice', g);
      assert.ok(li.some((m) => /purpose over 160/.test(m)) && li.some((m) => /when: 2–5/.test(m)), li.join('; '));
      // parts (§4.1): each part has the text limits; inputs / outputs / example may sit in a part, not nowhere
      const pg = clone(MODEL.ORIFICE), keep = { inputs: pg.inputs, outputs: pg.outputs, example: pg.example };
      delete pg.inputs; delete pg.outputs; delete pg.example;
      pg.parts = [{ id: 'a', title: 'A', what: ['x'] }];
      let pl = limitIssues('cheminj', pg);
      ['inputs missing', 'outputs missing', 'example missing'].forEach((m) => assert.ok(pl.some((x) => x.indexOf(m) !== -1), m + ': ' + pl.join('; ')));
      assert.ok(!limitIssues('prism', pg).some((x) => /missing/.test(x) && !/reviewedSrc|refs/.test(x)), 'PRiSM parts may go without (manual allowed)');
      Object.assign(pg.parts[0], clone(keep));
      pl = limitIssues('cheminj', pg);
      assert.ok(!pl.some((x) => /(inputs|outputs|example) missing/.test(x)), 'satisfied by a part: ' + pl.join('; '));
      pg.parts[0].steps = ['one', 'x'.repeat(301)];
      pg.parts[0].inputs[0].label = 'y'.repeat(61);
      pg.parts[0].example.check = { kind: 'manual', reason: 'r' };
      pl = limitIssues('cheminj', pg);
      [/parts\[a\] steps: 3–12/, /parts\[a\] steps\[1\] over 300/, /parts\[a\] label over 60/, /parts\[a\] example\.check manual is allowed only/].forEach((re) => assert.ok(pl.some((x) => re.test(x)), re + ': ' + pl.join('; ')));
      assert.ok(limitIssues('buildup', pg).some((x) => /example\.check manual is allowed only/.test(x)), 'buildup has a pure engine: no manual example');
    },
  },
  {
    name: 'HELP content: drift checks bite — renamed label, undocumented control, uncovered verdict, stale review, bold text not on the page, wrong example',
    wp: WP,
    run(app, assert) {
      const ctx = makeCtx(app, { guides: {}, glossary: {} });
      const run = (mut) => { const g = clone(MODEL.ORIFICE); mut(g); return guideIssues(app, 'orifice', g, ctx); };
      const has = (list, re, what) => assert.ok(list.some((m) => re.test(m)), what + ': ' + list.join(' | '));
      has(run((g) => { g.inputs[0].label = 'Gas rate target'; }), /label of #op_q/, 'renamed label');
      has(run((g) => { g.inputs = g.inputs.filter((i) => i.id !== 'op_N2'); }), /control #op_N2 .*page → guide/, 'reverse coverage');
      has(run((g) => { g.verdicts = g.verdicts.filter((v) => v.match !== 'below the AGA-3 minimum'); }), /verdict "⚠ Meter run ID/, 'verdict coverage');
      has(run((g) => { g.reviewedSrc = '00000000'; }), /not re-reviewed since its page changed/, 'stale review');
      has(run((g) => { g.steps[1].t = 'Enter the **Rate of gas** ①.'; }), /bold phrase "Rate of gas"/, 'bold phrase');
      has(run((g) => { g.example.check.expect['chosen.d'] = 2; }), /example chosen\.d/, 'worked example');
      has(run((g) => { const ex = g.example; ex.check.expect['chosen.d'] = 2; delete g.example; g.parts = [{ id: 'p1', title: 'Part', what: ['x'], example: ex }]; }),
        /orifice\.parts\[p1\]: example chosen\.d = 1\.875, guide says 2/, 'worked example inside a part');
      const okPart = run((g) => { const ex = g.example; delete g.example; g.parts = [{ id: 'p1', title: 'Part', what: ['x'], example: ex }]; });
      assert.ok(!okPart.some((m) => /example/.test(m)), 'a correct part example passes: ' + okPart.join(' | '));
      has(run((g) => { g.example = { title: 'Page', setup: ['x'], result: ['y'], check: { kind: 'page', set: { op_q: '50000' }, expectText: ['✗'] } }; g.verdicts = g.verdicts.filter((v) => v.match !== 'Even the largest plate'); }),
        /verdict "✗ .*" \(example\) matches no verdicts/, 'example page state is verdict-covered');
      has(run((g) => { g.inputs[1].text = 'Tube bore, 4.026 in.'; }), /bare measurement "4\.026 in"/, 'bare unit in the model guide');
      has(run((g) => { g.inputs[0].cat = 'gasRate'; }), /tagged gasRateSmall/, 'unit category');
      has(run((g) => { g.shots[1].callouts[0].sel = '#op_nothing'; }), /selector #op_nothing matches nothing/, 'shot selector');
    },
  },
];

module.exports = TESTS;
module.exports.lib = LIB;

if (require.main === module) {
  const i = process.argv.indexOf('--hash');
  if (i === -1) { console.log('usage: node prism-build/tests/help-content.test.js --hash <route>[,<route>…]'); process.exit(0); }
  String(process.argv[i + 1] || '').split(',').filter(Boolean).forEach((r) => {
    const t = srcTexts(r);
    console.log(r + '  reviewedSrc: ' + (srcHash(r) || '(no source found)') + (t.length ? '   from ' + t.map((x) => x.name).join(', ') : ''));
  });
}
