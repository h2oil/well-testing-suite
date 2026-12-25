// Stand-in pictures for the tests of the two hosts (simview-host, simview-wellos, simview-report): complete handles that write down every call
'use strict';
const METHODS = 'frame setPaused resize setInsets setInteraction select focus view fit zoomBy setOverlay setLabels setQuality setAutoOrbit setOption setReducedMotion refreshUnits legend snapshot dispose'.split(' ');
const plain = (x) => (x && typeof x === 'object' ? 'obj' : String(x));
// stand(app, id, kind, {caps, ready (yes unless false), mount(el, o, handle) → handle | throw, legend, focus}) → {opts[], handles[], calls() of the last handle}
function stand(app, id, kind, more) {
  more = more || {}; const S = { opts: [], handles: [], els: [] };
  const caps = Object.assign({ live: true, views: [['overview', 'Overview', '0'], ['tanks', 'Tank side', '3']], overlays: ['phase', 'pressure'], labels: ['all', 'off'], quality: ['auto', 'low'], orbit: false, zoom: true, options: [['section', 'Section']], shows: [] }, more.caps || {});
  function handle(el) {
    const h = { disposed: false, compilePending: 0, stats: {}, caps, log: [], frames: [] };
    METHODS.forEach((m) => { h[m] = function () { const a = Array.from(arguments); if (m === 'frame') h.frames.push(a); else h.log.push(m + '(' + a.map(plain).join() + ')'); return true; }; });
    h.legend = () => more.legend || { mode: 'phase', min: 0, max: 0, unit: '', stops: [], services: [], signs: [] };
    if (more.focus) h.focus = (x) => { h.log.push('focus(' + x + ')'); return more.focus(x); };
    h.dispose = () => { h.log.push('dispose()'); h.disposed = true; if (h.root && h.root.parentNode) h.root.parentNode.removeChild(h.root); };
    const r = app.document.createElement('div'); r.className = 'wsv stand-' + id; el.appendChild(r); h.root = r; S.handles.push(h); return h;
  }
  app.win.WTS_simView.register({ id, kind, label: more.label || id, ready: more.ready !== false, needs: [], mount(el, o) { S.opts.push(o); S.els.push(el.id); return more.mount ? more.mount(el, o, handle) : app.win.Promise.resolve(handle(el)); } });
  S.last = () => S.handles[S.handles.length - 1]; S.log = () => (S.last() ? S.last().log.splice(0).join(' ') : ''); S.frame = () => { const f = S.last().frames; return f[f.length - 1]; };
  return S;
}
const coded = (c) => Object.assign(new Error(c), { code: c });
// the classic 3D view without WebGL parts
function classic3d(app, log) { app.win.WTS_3d = Object.assign({}, app.win.WTS_3d, { isSupported: () => true, loadThree: () => app.win.Promise.resolve({}), hasLocalCopy: () => app.win.Promise.resolve(true), mount: () => { if (log) log.push('classic3d'); return app.win.Promise.resolve({ stats: {}, frame() {}, setPaused() {}, dispose() {}, select() {}, legend: () => null }); } }); }
module.exports = { stand, coded, classic3d, METHODS };
