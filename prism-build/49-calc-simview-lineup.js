/* ═══════════════════════════════════════
 * 49-calc-simview-lineup.js — Valve line-up: picture 'lineup' behind the 3D button (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * What it shows: open and shut valves with a sign at each, the way of the flow in colour, dead legs, a job in numbered steps, the check sheet.
 * Registers with the door (49-calc-simview.js), which loads after it; the frame and the shared pieces come from the kit (49-calc-simview-kit.js),
 * the model from the CAD file (49-calc-simview-cad.js). How a view is built: docs/VIEWS-PLAN.md, section 4.
 * NOT BUILT YET: with ready false neither the simulator nor Mini WellOS offers it.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var DOOR = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
DOOR.register({ id: 'lineup', kind: '3d', label: 'Valve line-up', ready: false, needs: ['webgl2'],
  desc: 'Which valve is open and which is shut, the way of the flow, dead legs, and the steps of a job',
  icon: '<path d="M4 28h24l10-10h30" fill="none" stroke="#8a3f74" stroke-width="3"/><path d="M28 28h20l8-10" fill="none" stroke="#c3c8cc" stroke-width="3"/><circle cx="16" cy="28" r="8" fill="#fff" stroke="#1f8a4c" stroke-width="1.6"/><path d="M11.5 25v6l9-6v6z" fill="none" stroke="#1f8a4c" stroke-width="1.6"/><circle cx="42" cy="33" r="8" fill="#fff" stroke="#c0222b" stroke-width="1.6"/><path d="M37.5 30v6l9-6v6z" fill="#c0222b" stroke="#c0222b" stroke-width="1.6"/><circle cx="57" cy="12" r="6.5" fill="#1b5fa6"/><path d="M55.5 10l2-1.5V16" fill="none" stroke="#fff" stroke-width="1.6"/>',
  mount: function () { return Promise.reject(new Error('Valve line-up is not built yet')); } });
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, d = V.def ? V.def('lineup') : V._q.filter(function (q) { return q.id === 'lineup'; })[0];
  if (!d || d.kind !== '3d' || !d.desc || !d.icon) console.error('[49-calc-simview-lineup] self-test FAILED: not registered'); else console.log('[49-calc-simview-lineup] self-test passed');
})();
