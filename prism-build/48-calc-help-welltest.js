// prism-build/48-calc-help-welltest.js — Help content: Well Test & Flowlines (docs/HELP-GUIDE-PLAN.md §4, WP-C3).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'welltest', routes: ['casing', 'integrity'], build: function () {
var V = 'v3.3.2';
return { guides: {

casing: {
  route: 'casing', reviewed: V, reviewedSrc: '4dac2cfe', units: 'dual',
  keywords: ['annulus', 'capacity', 'drift', 'tubular'],
  purpose: 'Capacity and volume of casing, tubing and the annulus, from the shared tubular table.',
  what: ['Pick each string by OD and weight. The page gives ID, drift, capacity per foot and total volume, and the annulus.'],
  when: ['Plan a kill, a circulation or a [[glossary#cushion|cushion]].', 'Get the tubing volume for [[bottomsup]].'],
  steps: [
    { t: 'Select **Casing & Integrity** in **Well Test & Flowlines**; this page is its first tab.', shot: 'view' },
    { t: 'Choose the **Casing** ① and the **Tubing** ②.' },
    { t: 'Enter the **Casing Length** ③ and the **Tubing Length**.' },
    { t: 'Select **Calculate** ④.' },
  ],
  inputs: [
    { label: 'Casing', id: 'ct_cas', text: 'OD and weight; the list shows the ID.' },
    { label: 'Tubing', id: 'ct_tub', text: 'Must fit inside the casing ID.' },
    { label: 'Casing Length', id: 'ct_cl', def: '{{10000|length}}' },
    { label: 'Tubing Length', id: 'ct_tl', def: '{{9800|length}}', text: 'The annulus runs over the shorter length.' },
  ],
  outputs: [{ label: 'ID, API drift, Capacity, Total Volume', text: 'Per string; the annulus uses casing ID² less tubing OD².' }],
  example: { title: 'Casing “7" OD — 29 lb/ft”, tubing “2.875" OD — 6.5 lb/ft”',
    setup: ['Lengths {{10000|length}} and {{9800|length}}.'],
    result: ['Tubing {{0.005788|capacity|6}}, {{56.72|volume|2}}.', 'Annulus {{0.02912|capacity|5}}, {{285.37|volume|2}}.'],
    check: { kind: 'page', calc: 'calcCasing', set: { ct_cas: '14', ct_tub: '2', ct_cl: '10000', ct_tl: '9800' }, expectText: ['0.005788', '56.72', '0.02912', '285.37'] } },
  tips: ['“does not fit inside the casing ID”: choose a smaller tubing or a larger casing.'],
  pitfalls: ['Plain pipe: no allowance for couplings or packers.'],
  refs: [{ std: 'API Spec 5CT', note: 'sizes, weights, drift' }],
  related: ['integrity', 'bottomsup', 'wellkill', 'complfluids'],
  shots: [{ id: 'view', view: 'both', alt: 'Casing and Tubing Size page', caption: 'The page as it opens',
    callouts: [{ sel: '#ct_cas', n: 1 }, { sel: '#ct_tub', n: 2 }, { sel: '#ct_cl', n: 3 }, { sel: '#pgBody .btn-primary', n: 4 }] }],
},

integrity: {
  route: 'integrity', reviewed: 'v6.1', reviewedSrc: '53d78c29', units: 'dual',
  keywords: ['burst', 'collapse', 'triaxial', 'von Mises', 'packer force', 'tubing movement', 'space-out', 'APB', 'MAASP', 'coiled tubing', 'stretch', 'free point'],
  notDocumented: [{ pattern: '^ig_', why: 'model-backed inputs on tabs ① to ⑤, labelled on the page and in the Notes' }],
  purpose: 'Screening checks of the casing and the test string for the well of [[wellperf]]: load cases, packer forces and annulus pressure.',
  what: ['Strings, survey and temperatures come from the Well Performance model; grades, packer and steps are saved with it. Every method is provisional: a screening check, not a design certification.'],
  when: ['Before a test: will the tubing and casing take the test pressures?', 'Packer forces and the seal length for the operating steps.', 'Annulus pressure when the well heats up.'],
  steps: [
    { t: 'Describe the well on [[wellperf]] ③ (survey, tubing, casing).' },
    { t: 'Select **Casing & Integrity** in **Well Test & Flowlines**, then the **Integrity** tab.' },
    { t: 'On **① Well & pipe** give each string a grade or ratings, the packer and the fluids.' },
    { t: '**② Load cases**: tick the cases, the test and injection pressures and the design factors.' },
    { t: '**④ Test string**: add the steps (a set step first) or **Steps from the Test Data Sheet** (②).' },
    { t: 'Also on ④, **Coiled tubing or velocity string**: enter one string or copy it from [[schematic]] or the well model. Two pulls and the stretch between them give the free length.' },
    { t: '**⑤ Annulus pressure**: tick the annuli and add heating, bleed or top-up steps.' },
    { t: 'Read the boxes and the **Integrity summary**; **③ Limit plot** shows the triaxial envelope.' },
  ],
  inputs: [
    { label: 'Ratings', text: 'Burst: Barlow on 87.5 % of the wall unless entered. Collapse only as entered: without it the check reads "collapse rating needed".' },
    { label: 'Load cases', text: 'Tubing leak, annulus test, gas to surface, injection, shut-in on oil, full evacuation, tubing evacuated. [[glossary#sithp|SITHP]]: entered, Test Data Sheet, shut-in solve or p̄r less a column; the source is shown.' },
    { label: 'Steps', text: 'Tubing and casing pressures, temperature and rate per step, each relative to the set step. [[glossary#slackoff|Slack-off]] needs a landed packer.' },
    { label: 'Annuli', text: 'Volume from the strings or entered; water and brine properties from the B_w correlation, others entered; gas cap, [[glossary#ballooning|ballooning]].' },
  ],
  outputs: [
    { label: 'Load cases, Triaxial check', text: 'Safety factor per case and string with the governing depth; positive axial load = tension; dogleg bending included.' },
    { label: 'Test-string movement, Packer forces', text: 'Piston, ballooning, buckling and temperature; packer force, [[glossary#fictitious|fictitious force]]; [[glossary#sealtravel|seal travel]] over all steps + {{2|length}} margin (assumed): Space-out.' },
    { label: 'Coiled tubing check', text: 'Weight at the injector, balance depth, safety factors and pull left, also above the stripper; stretch. Collapse only against the rating you enter. No fatigue, reel bending, friction, buckling or lock-up.' },
    { label: 'Annulus temperatures, Annulus pressure build-up', text: 'Conduction-only annulus temperatures; pressure per step against MAASP and the burst / collapse ratings.' },
  ],
  verdicts: [
    { mark: '✓', match: 'every load case is within', text: 'All cases at or above their design factors.' },
    { mark: '✗', match: 'below its design factor', text: 'A case fails: see the governing row.' },
    { mark: '⚠', match: 'collapse rating needed', text: 'A check is open, never passed: enter the rating.' },
    { mark: '⚠', match: 'has no tubing string', text: 'Add the tubing on Well Performance ③.' },
    { mark: '✗', match: 'no volume', text: 'Enter the annulus volume or add the strings.' },
    { mark: '⚠', match: 'not a design certification', text: 'The provisional label of every block.' },
  ],
  example: { title: 'Burst rating of the L80 production casing',
    setup: ['OD {{7|lengthSmall}}, wall {{0.362|lengthSmall|3}}, minimum yield {{80000|pressure|0}}.'],
    result: ['Barlow burst {{7240|pressure|0}}.'],
    check: { kind: 'compute', fn: 'WTS_wp_integrity.ratings', tol: 1e-6, input: { od_in: 7, wall_in: 0.362, Yp_psi: 80000 }, expect: { burst_psi: 7240 } } },
  tips: ['Use the Casing & Tubing selection on ① to fill the strings from the casing page.'],
  pitfalls: ['Steady temperatures: early heat-up is not modelled. Outer casings are rated, not loaded.', 'Release 6.0 and older do not show the coiled tubing check.'],
  noRefs: 'Barlow, Lamé, von Mises, Lubinski 1962, Hammerlindl 1977 and Halal & Mitchell 1994: provisional, own arithmetic.',
  related: ['wellperf', 'casing', 'testlog'],
},

} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
