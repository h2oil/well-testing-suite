// Mounts the live P&ID through the door in a box of W x H px, with a clock of its own (s.t, ms) and a log of the messages to the page. For simview-pid-hand and simview-pid-use.
'use strict';
async function start(app, id, W, H, more) {
  const C = require('./_simview-cases.js'), env = C.open(app), V = app.win.WTS_simView, el = app.document.createElement('div'), L = app.win.WTS_live, log = [], s = { sim: C.play(env, C.CASES.find((c) => c.id === id)), t: 1000 }; app.document.body.appendChild(el); Object.defineProperty(el, 'clientWidth', { get: () => W }); Object.defineProperty(el, 'clientHeight', { get: () => H }); app.win.performance.now = () => s.t;
  let h = null, err = null; V.mount('pid', el, (Object.assign({ host: 'sim', fmt: L.fmtU, fmtParts: L.fmtParts, getState: () => s.sim.getState(), onPick: (i, d) => log.push(['pick', i, d && d.tag]), onAction: (a) => log.push([a.type, a.eq, a.idx === undefined ? a.leg : a.idx, a.via].filter((x) => x !== undefined)) }, more || {}))).then((x) => { h = x; }, (e) => { err = e; });
  for (let n = 0; n < 200 && !h && !err; n++) { app.flush(100); await new Promise((r) => setImmediate(r)); } if (!h) throw err || new Error('not mounted');
  const svg = el.querySelector('svg'), root = el.querySelector('.wsv'); svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: W, height: H, right: W, bottom: H });
  const ev = (n, x, o) => { const e = new app.win.Event(n, { bubbles: true, cancelable: true }); Object.assign(e, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x[0], clientY: x[1], deltaY: 0, deltaMode: 0, ctrlKey: false }, o || {}); (n === 'wheel' || n === 'keydown' ? root : svg).dispatchEvent(e); return e; };
  s.px = (X, Y) => { const w = h.window; return [(X - w.box[0]) * w.scale, (Y - w.box[1]) * w.scale]; }; s.mid = (id) => { const p = h.plan.picks.find((q) => q.id === id); return s.px(p.x + p.w / 2, p.y + p.h / 2); };
  s.click = (p, o) => { s.t += 1000; ev('pointerdown', p, o); ev('pointerup', p, o); return log.splice(0); }; s.key = (k, o) => { ev('keydown', [0, 0], Object.assign({ key: k }, o || {})); return log.splice(0); }; 
  s.move = (p, o) => { s.t += 100; ev('pointermove', p, o); }; s.tick = (ms, live) => { s.t += ms || 0; h.frame(live ? null : s.sim.getState(), 0.016, live || null); };                            // time goes by, one picture of the page
  s.parts = () => el.querySelectorAll('.pid-parts div').filter((q) => q.getAttribute('data-wsv')); s.told = () => { const id = root.getAttribute('aria-activedescendant'), e = s.parts().find((q) => q.id === id); return e ? e.getAttribute('aria-label') : ''; };
  // the list beside the pointer: [title, name, [[label, text], …], foot], or null
  s.pop = () => { const p = el.querySelector('.pid-pop'); if (!/ on/.test(p.getAttribute('class'))) return null; const t = (e) => e.firstChild.nodeValue, d = p.children; return [t(d[0].children[0]), t(d[0].children[1]), Array.from(d).slice(1, -1).filter((r) => /^r/.test(r.getAttribute('class'))).map((r) => [t(r.children[0]), t(r.children[1])]), t(d[d.length - 1])]; };
  return Object.assign(s, { h, el, svg, root, ev, log });
}
module.exports = start;
