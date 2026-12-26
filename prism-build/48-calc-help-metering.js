// Help content: Metering & Chokes. Rows: input 'label~id~cat~default~text', verdict 'mark~match~text[~x]'
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'metering', routes: ['chokeperf'], build: function () {
var K = { p: 'pressureG', P: 'pressure', A: 'pressureA', b: 'pressureBase', d: 'pressureSmall60', t: 'temperature', L: 'lengthSmall', q: 'gasRateSmall', Q: 'liquidRate',
v: 'volume', r: 'volumeReading', '%': 'percent', s: 'sg', a: 'api', g: 'gor', n: 'count', x: 'dimensionless', u: 'viscosity', m: 'timeMin' };
function sp(s) { return s.split('~'); }
function I(s) { var a = sp(s), c = K[a[2]], o = { label: a[0], id: a[1] }; if (c) o.cat = c; if (a[3]) o.def = c ? '{{' + a[3] + '|' + c + '}}' : a[3]; if (a[4]) o.text = a[4]; return o; }
function O(s) { var a = sp(s); return { label: a[0], text: a[1] }; }
function V(s) { var a = sp(s), o = { mark: a[0], match: a[1], text: a[2] }; if (a[3]) o.exact = true; return o; }
function C(s) { var a = sp(s); return { sel: a[0], n: +a[1] }; }
function Sh(id, view, alt, cap, co, x) { var o = { id: id, view: view, alt: alt, caption: cap || 'The page as it opens', callouts: co.map(C) }; return Object.assign(o, x); }
function Sv(alt, co) { return Sh('view', 'both', alt, '', co); }
function Sr(alt, co, x) { return Sh('res', 'desktop', alt, RES, co, x); }
function B(id, n) { return { id: id, why: 'button, described in step ' + n }; }
function Gd(r, src, g) {
  g.route = r; g.reviewed = 'v3.3.2'; g.reviewedSrc = src; g.units = g.units || 'dual';
  ['inputs', 'outputs', 'verdicts'].forEach(function (k, i) { if (g[k]) g[k] = g[k].map([I, O, V][i]); });
  g.steps = g.steps.map(function (x, i) { return typeof x === 'string' ? (i ? { t: x } : { t: x, shot: 'view' }) : x; });
  if (g.verdictCases) g.verdictCases = g.verdictCases.map(function (x) { return { set: x }; });
  return g;
}
var MC = ' in **Metering & Chokes**.';
function M(x) { return 'Select **' + x + '**' + MC; }
function H(x) { return M('Chokes').slice(0, -1) + ', then **' + x + '**.'; }
var DEF = 'The default inputs', RES = 'Results for the default inputs';
var BTN = '#pgBody .btn-primary', CALC = { click: BTN };
function W(r) { return [CALC, { waitFor: '#' + r + ' .rbox' }]; }
return { guides: {
chokeperf: Gd('chokeperf', '017c8b74', {
notDocumented: [{ id: 'ck_calc', why: 'Calculate button: optional, the page updates on every change (step 6)' }, { id: 'ck_patm', why: 'site atmosphere, blank = 14.696' }],
purpose: 'Critical-flow check, gas and multiphase rate through a [[glossary#bean|bean]], and a bean-up plan.',
what: ['Gas: nozzle equation, k and Z from [[gaspvt]]. Oil wells: four correlations. The [[glossary#sithp|SITHP]] gives the next beans.'],
when: ['Planning the next bean change.', 'Checking the bean flows critical.'],
steps: [H('Choke Performance'), 'Choose **Flow through the bean** ①.', 'Enter the **Bean size** ② and both pressures (upstream: the [[glossary#fwhp|WHP]]).',
'Gas: enter temperature and gravity. Oil well: gas–liquid ratio and water cut.',
'For bean-up, enter the **Shut-in wellhead pressure** and any measured rate.', { t: 'The page updates on every change. Read the **Checks** ③.', shot: 'res' }],
inputs: ['Flow through the bean~ck_fluid~~Dry gas', 'Bean size~ck_size~~24', 'Bean size in~ck_sunit~~64ths of an inch', 'Upstream pressure, WHP~ck_p1~p~1500',
'Downstream pressure~ck_p2~p~400~Optional for an oil well.', 'Discharge coefficient Cd~ck_cd~~0.85', 'Bean correlation~ck_corr~~Gilbert (1954)~For bean-up.',
'Upstream temperature~ck_t~t~120', 'Gas gravity~ck_sg~s~0.7', 'CO2~ck_co2~%~0', 'H2S~ck_h2s~%~0', 'N2~ck_n2~%~0', 'Cp/Cv k~ck_k~~~Blank: Gas PVT.',
'Z at upstream~ck_z~~~Blank: Gas PVT.', 'Gas–liquid ratio~ck_glr~g~800', 'Water cut~ck_wc~%~0', 'Shut-in wellhead pressure~ck_pws~p~2500~Blank holds the WHP.',
'Measured gas rate now, optional~ck_qmg~q~~Tunes the equation.', 'Measured liquid rate now, optional~ck_qml~Q', 'Back-pressure exponent n~ck_n~~1'],
outputs: ['Gas Flow Through the Bean~k, Z, regime, rate.', 'Bean-up Planning~The next four beans.'],
verdicts: ['✓~Critical (sonic) flow~The downstream pressure has no effect.', '⚠~Subcritical flow~The downstream pressure sets the rate.',
'✓~Critical flow: p2/p1~The correlations apply.', '⚠~Not critical~The correlations read high.', '⚠~Downstream pressure not given~Critical flow assumed.',
'⚠~Measured rate is~Over 30 % off: check bean, Cd and wear.', '⚠~Shut-in WHP not given~Bean-up rates read high.',
'⚠~largest standard size~No bean-up rows.', '⚠~not in critical flow~WHP below 1.7 × downstream: those rates read high.', '⚠~rows are subcritical~The downstream pressure sets those.'],
verdictCases: [{ ck_p2: '1000' }, { ck_p2: '800' }, { ck_fluid: 'liquid' }, { ck_fluid: 'liquid', ck_p2: '' }, { ck_fluid: 'liquid', ck_p2: '1000' }, { ck_qmg: '9000' }, { ck_pws: '' }, { ck_size: '128' }],
example: { title: DEF + ' (gas)', setup: ['24/64, {{1500|pressureG}} to {{400|pressureG}}, shut-in {{2500|pressureG}}.'],
result: ['✓ Critical, p2/p1 0.274 below 0.556; {{4496|gasRateSmall}}.', '26/64: {{4860|gasRateSmall}} at {{1388|pressureG}}.'],
check: { kind: 'compute', fn: 'WTS_chokeperf_compute', tol: 0.001, input: { fluid: 'gas', s64: 24, p1: 1500, p2: 400, t: 120, sg: 0.7, cd: 0.85, pws: 2500, n: 1 },
expect: { critical: true, q: 4496.26, rc: 0.55637, 'beanUp.0.q': 4860.44, 'beanUp.0.pwh': 1388.13 } } },
tips: ['Step up one bean at a time and re-test.'],
refs: [{ std: 'Gilbert, Ros, Baxendell, Achong', note: 'bean correlations' }],
related: ['choke', 'gaspvt', 'wts'],
shots: [Sv('Choke Performance page, default inputs', ['#ck_fluid~1', '#ck_size~2']),
Sr('Checks box', ['#ck_res .rbox:nth-child(3) > div:nth-child(2)~3'], { target: '#ck_res .rbox:nth-child(3)' })]
})
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
