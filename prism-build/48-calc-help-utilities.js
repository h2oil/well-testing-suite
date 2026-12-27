// Help: Fluids & Utilities (Chemical & Dosage; the other pages have topics).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'utilities', routes: ['chem'], build: function () {
var FU = ' in **Fluids & Utilities**.';
function I(l, id, t) { var o = { label: l }; if (id) o.id = id; if (t) o.text = t; return o; }
function O(l, t) { return { label: l, text: t }; }
function L(s) { return s.split(';').map(function (x) { var i = x.indexOf('='), j = x.indexOf('|'); return j < 0 ? I(x.slice(i + 1), x.slice(0, i)) : I(x.slice(i + 1, j), x.slice(0, i), x.slice(j + 1)); }); }
function S(alt, co, crop) {
var c = function (l, k) { return l.map(function (s, i) { return { sel: s, n: k + i + 1 }; }); };
var a = [{ id: 'view', view: 'both', alt: alt, caption: 'The page as it opens', callouts: c(co, 0) }];
if (crop) a.push({ id: 'card', view: 'both', target: crop[0], alt: crop[1], caption: crop[1], callouts: c(crop[2], co.length) });
return a;
}
function P(fn, set, txt, x) { var c = { kind: 'page', set: set || {}, expectText: txt }; if (fn) c.calc = fn; for (var k in x || {}) c[k] = x[k]; return c; }
function G0(r, src, kw, o) { o.route = r; o.reviewed = 'v3.3.2'; o.reviewedSrc = src; o.units = o.units || 'dual'; o.keywords = kw; return o; }
function sel(t) { return 'Select **' + t + '**' + FU; }
return { guides: {
chem: G0('chem', 'f3bb581d', ['dosage', 'ppm', 'chloride'], {
purpose: 'Chemical injection rates in cc/min from flow and ppm dosage, and chlorides by silver-nitrate titration.',
what: ['Rate = flow × ppm × 0.0001104. For injection points and pumps use [[cheminj]].'],
when: ['Setting antifoam or demulsifier pump rates.', 'Checking water salinity.'],
steps: [{ t: sel('Chemical & Dosage'), shot: 'view' },
{ t: 'Enter the **Flow Rate** ①. Type a **Product** and **Dosage**, then select **+ Add**; ✕ removes a row.' },
{ t: 'Select **Calculate All** to refresh the rates.' },
{ t: 'For chlorides, enter A, B, N and D and select **Calculate**.' }],
inputs: L('ch_q=Flow Rate;ch_prod=Product|Name only.;ch_ppm=Dosage|ppm by volume.;cl_a=A: Silver Nitrate Used|ml, at least B.;cl_b=B: Blank Titration;cl_n=N: AgNO₃ Strength|Normality.;cl_d=D: Sample Volume'),
outputs: [O('Rate (cc/min)', 'Per row.'), O('Chloride Results', 'Chlorides, NaCl, rough brine gradient.')],
example: { title: 'Defaults', setup: ['{{12000|liquidRate}}; 1, 10, 30 ppm; 29.3 ml of 0.1 N on 1 ml.'], result: ['1.32, 13.25, 39.75 cc/min; 103,868.5 ppm.'],
check: P('calcChloride', {}, ['Antifoam11.32', 'Chlorides (ppm Cl⁻)103,868.5']) },
pitfalls: ['Dosage is ppm by volume, not by weight.'],
refs: [{ std: 'Standard Methods 4500-Cl⁻ B', note: 'chloride' }], related: ['cheminj', 'scale'],
shots: S('Chemical & Dosage', ['#ch_q']) }),
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
