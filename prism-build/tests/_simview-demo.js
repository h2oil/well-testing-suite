// _simview-demo.js — three small views that use every piece of the common base (docs/VIEWS-PLAN.md section 4). They are not part of the page: tests load them with register(window), the bench with
// --pic demolook | demoworld | demoflat. Read them as examples; each is about as short as a view can be.
'use strict';
function register(G) {
  var V = G.WTS_simView, K = V.kit; if (V.def('demolook')) return;
  var GROUPS = [{ key: 'cut', label: 'Vessels', values: [['shut', 'Closed'], ['open', 'Cut open'], ['glass', 'Glass']], def: 'open' }, { key: 'parts', label: 'Parts', multi: true, values: [['vessels', 'Vessels'], ['pipes', 'Pipes'], ['heater', 'Heater']], def: ['vessels', 'pipes', 'heater'] },
    { key: 'show', label: 'Content', values: [['levels', 'Levels'], ['sand', 'Sand']], def: 'levels', why: function (v) { return v === 'sand' ? 'No sand in the well stream' : ''; } }];
  // ── 1 a look of the CAD model: vessels open or of glass, pipes of glass with their content, a sign at every valve, one flag of its own, a panel, a record per well ──
  var FOOT = { title: 'Levels and valves', cols: [
    { name: 'V-101 from bottom to top', w: 1.2, min: 260, draw: function (w, c, view, cx) {
      var l = view.levels.v101 || {}, T = K.T, D = [T.head(0, 0, 'V-101 from bottom to top')], f = cx.o.fmt, wa = l.water, li = l.liquid, trip = (l.marks || []).filter(function (m) { return m.does === 'trip'; })[0], b; if (li == null) return { D: D.concat([T.text(0, 24, view.items.separator.draw === 'in' ? 'No level reading' : 'V-101 is out of the spread')]), h: 44 };
      b = T.bar({ x: 0, y: 26, w: w, h: 28, parts: [{ from: 0, to: (wa || 0) * 100, col: '#3f8460', text: f((wa || 0) * 100, 'percent') }, { from: (wa || 0) * 100, to: li * 100, col: '#6d4a2e', text: 'oil' }, { from: li * 100, to: 100, col: '#cf9f2f', text: 'gas', ink: '#14191d' }], marks: [{ at: l.weir == null ? null : l.weir * 100, text: 'weir' }, trip ? { at: trip.at * 100, text: 'trip', col: '#c62828' } : {}] }, c.measure); return { D: D.concat(b.D), h: 26 + b.h };
    } },
    { name: 'Separator pressure', w: 1, min: 220, draw: function (w, c, view, cx) { var T = K.T, P = K.thin(K.past(cx.o, 'sep.p', 3600), 200), r = view.reads['sep.p'], q; q = P.length ? T.curve({ x: 0, y: 30, w: w - 8, h: 46, pts: P, t0: -3600, t1: 0 }) : T.para(0, 30, 'Nothing is kept of this reading yet', w, c.measure); return { D: [T.head(0, 0, 'Separator, last hour, ' + G.WTS_simRig.readText(r, cx.o.fmt))].concat(q.D), h: 82 }; } },
    { name: 'Check list', w: 1, min: 220, draw: function (w, c, view, cx) { var T = K.T, n = Object.keys(cx.rec.get().seen).length, D = [T.head(0, 0, 'Check list'), T.text(0, 24, n + ' of ' + 5 + ' hand valves seen')]; if (!c.report) D.push(['b', 0, 46, Math.min(w, 150), c.button, '#1b5fa6', 'Open the check list', 12, 'list']); return { D: D, h: 50 + c.button }; } }] };
  function clean(r) { var o = { seen: {}, who: '' }; if (r) { o.who = K.words(r.who, 60); ['lmv', 'umv', 'wing', 'killwing', 'swab'].forEach(function (k) { if (r.seen && (r.seen[k] === 'open' || r.seen[k] === 'shut')) o.seen[k] = r.seen[k]; }); } return o; }
  V.register({ id: 'demolook', kind: '3d', label: 'Demo look', ready: false, needs: ['webgl2'], desc: 'For tests', icon: '<path d="M4 4h9v9H4z"/>',
    mount: function (el, o) {
      var L = K.cad(), rec = K.record('demo', clean), off = null;
      return K.mount(el, o, { id: 'demo', name: 'Demo look', groups: GROUPS, foot: FOOT, options: { acts: o.host === 'sim' }, say: function (view) { return view.page.clock || (view.src === 'live' ? 'Modbus data' : ''); },
        press: function (id, via, cx) { if (id === 'list') checks(cx); },
        look: function (cx) {
          cx.rec = rec; off = rec.on(function () { cx.api.relabel(); cx.F.refresh(); });
          var open = function (id) { return cx.val.cut === 'open' && (id === 'heater' ? cx.val.parts.heater : cx.val.parts.vessels); }, glass = function (q) { return (q.role === 'pipe' && q.line && cx.val.parts.pipes) || (cx.val.cut === 'glass' && /^(shell|head|wall|roof)$/.test(q.role) && (q.eq === 'heater' ? cx.val.parts.heater : cx.val.parts.vessels)); };
          return { start: { az: -23, el: 21 }, fit: function () { return ['choke', 'heater', 'separator', 'surge', 'surge2', 'gauge']; }, legend: false,
            section: function (id) { return open(id); }, key: function (view) { return view.lines.sep_flare ? view.lines.sep_flare.st : ''; },
            // what runs in the pipes: a thinner pipe inside the one of glass, only where something flows
            add: function (m, view) { L.routes(view).forEach(function (r) { var id = r[0].split(' ')[0], l = view.lines[id]; if (!l) return; m.part({ role: 'core', core: id, col: G.WTS_simRig.COLOURS.services[l.service].light }).sweep(r[1], L.pipeR(L.wideOf(view, r[0])) * 0.72, 10, 3, false); }); m.part({ role: 'post', col: '#1b5fa6', press: 'post' }).cyl([-13, 0, 2], [-13, 1.4, 2], 0.08, 12); },
            drop: function (q) { return q.role === 'guy'; },
            paint: function (q, view, base) { if (q.role === 'core') { var l = view.lines[q.core]; return { a: cx.val.parts.pipes && l && l.st === 'flow' ? 1 : 0, lw: 0 }; } return glass(q) ? { c: '#dfe8ee', a: 0.26, lw: 0.6 } : null; },
            flags: function (list, view, how) { return list.filter(function (f) { return /^(heater|separator|surge|gauge|choke)$/.test(f.id); }).concat([{ id: 'demo:weir', at: [7.15, 1.7, 0.2], tag: 'Weir', cells: [{ pre: '', v: 'oil runs over it', u: '', small: true }], say: 'The weir of V-101' }]); },
            marks: function (view) { return L.lay(view).valves.filter(function (q) { var v = view.valves[q[0]]; return v && view.lines[q[2].split(' ')[0]]; }).map(function (q) { var v = view.valves[q[0]], s = v.x === null ? '' : v.x > 0 ? 'open' : 'shut'; return { id: q[0], at: q[3], w: 20, h: 20, round: true, draw: L.bow(10, s), col: s === 'open' ? '#1f8a4c' : s ? '#c0222b' : '#6d767d', say: (v.tag || G.WTS_simRig.TABLE.valves[q[0]].name) + ', ' + (s || 'not known'), press: true, valve: q[0] }; }); },
            press: function (w, via, api) { cx.last = w; if (w.press === 'post') { api.tell('the post'); return true; } return !!w.mark; } };
        }, over: function (base) { return { dispose: function () { if (off) off(); } }; } });
      function checks(cx) {
        cx.F.box({ title: 'Hand valves as found', make: function (body, done) {
          var doc = body.ownerDocument, r = rec.get(), t = doc.createElement('table'), who = doc.createElement('input'), b = doc.createElement('button'); ['lmv', 'umv', 'wing', 'killwing', 'swab'].forEach(function (k) { var tr = doc.createElement('tr'), a = doc.createElement('td'), c = doc.createElement('td'), s = doc.createElement('select'); a.textContent = G.WTS_simRig.TABLE.valves[k].name; ['', 'open', 'shut'].forEach(function (v) { var o1 = doc.createElement('option'); o1.value = v; o1.textContent = v || 'not looked at'; s.appendChild(o1); }); s.value = r.seen[k] || ''; s.setAttribute('aria-label', a.textContent); s.addEventListener('change', function () { r.seen[k] = s.value; }); c.appendChild(s); tr.appendChild(a); tr.appendChild(c); t.appendChild(tr); });
          who.value = r.who; who.setAttribute('aria-label', 'Checked by'); b.className = 'svk-b is-main'; b.type = 'button'; b.textContent = 'Save'; b.addEventListener('click', function () { r.who = who.value; var s = rec.set(r); if (s.ok) { cx.F.refresh(); done(); } else cx.api.tell(s.error); }); body.appendChild(t); body.appendChild(who); body.appendChild(b);
        } });
      }
    } });
  // ── 2 the spread with perspective in several windows of one canvas ──
  V.register({ id: 'demoworld', kind: '3d', label: 'Demo world', ready: false, needs: ['webgl2'], desc: 'For tests', icon: '<path d="M4 4h9v9H4z"/>',
    mount: function (el, o) {
      return K.mount(el, o, { id: 'demow', name: 'Demo world', groups: [{ key: 'n', label: 'Pictures', values: [['1', '1'], ['4', '4']], def: '4' }], change: function (k, v, cx) { cx.own.size(cx.F.stageSize()); },
        own: function (cx) {
          var L = K.cad(), doc = el.ownerDocument, cv = doc.createElement('canvas'), w = null, S = { w: 0, h: 0 }, again = true, hit = null; cv.className = 'wts3d-canvas'; cx.F.stage.appendChild(cv);
          return L.world(cv, { getState: o.getState, getLive: o.getLive, fmt: o.fmt, fmtParts: o.fmtParts, units: o.units, onError: o.onError, section: function (id) { return id !== 'choke'; } }).then(function (x) {
            w = x; w.onBuilt = function () { again = true; };
            function wins() { if (cx.val.n === '1') return [{ id: 'eye', x: 0, y: 0, w: S.w, h: S.h, cam: w.toward([3.2, 1.7, 5.4], [6.2, 1.6, 0], 62) }]; var a = Math.floor(S.w / 2), b = Math.floor(S.h / 2); return [['tree', ['wellhead', 'esd', 'choke'], -28, 17], ['sep', ['heater', 'separator'], -20, 15], ['tanks', ['surge', 'gauge'], -20, 17], ['flare', ['flare'], -36, 8]].map(function (q, i) { var P = []; q[1].forEach(function (id) { P = P.concat(w.placeOf(id)); }); return { id: q[0], x: (i % 2) * a, y: i > 1 ? b : 0, w: a - 2, h: b - 2, cam: w.around(P, q[2], q[3], 24, a - 2, b - 2, { x0: 14, y0: 20, x1: a - 16, y1: b - 16 }) }; }); }
            cv.addEventListener('click', function (e) { var r = cv.getBoundingClientRect(), q = wins()[0], h = w.hit(q.cam, q.w, q.h, e.clientX - r.left, e.clientY - r.top); hit = h && (h.part.eq || h.part.line); cx.hit = hit; });
            return { caps: { zoom: false }, peek: function () { return w; }, size: function (s) { S = s; if (s.w > 1) { w.size(s.w, s.h, 1.5); again = true; } }, frame: function (view, seconds, d, state, live) { if (d && w.take(state, live, view)) again = true; if (again && !w.busy && S.w > 1) { w.draw(wins()); again = false; } }, refreshUnits: function () { again = true; },
              report: function (x2, b) { var was = S; S = { w: 1560, h: 900 }; var c = w.still(wins(), 1560, 900, 1.5); S = was; again = true; if (c) x2.drawImage(c, 20, 10, 1560, 900); }, dispose: function () { w.end(); if (cv.parentNode) cv.parentNode.removeChild(cv); } };
          });
        } });
    } });
  // ── 3 a flat view that draws by itself ──
  V.register({ id: 'demoflat', kind: '2d', label: 'Demo flat', ready: false, needs: [], desc: 'For tests', icon: '<path d="M4 4h9v9H4z"/>',
    mount: function (el, o) {
      return K.mount(el, o, { id: 'demof', name: 'Demo flat', groups: [{ key: 'row', label: 'Order', values: [['row', 'In one row'], ['true', 'As it stands']], def: 'row' }],
        own: function (cx) {
          var L = K.cad(), doc = el.ownerDocument, svg = doc.createElementNS(L.NS, 'svg'), g = doc.createElementNS(L.NS, 'g'), S = { w: 0, h: 0 }; svg.appendChild(g); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', 'Items in a row'); cx.F.stage.appendChild(svg);
          function shapes(w, view) { var ids = Object.keys(view.items).filter(function (k) { return view.items[k].draw !== 'absent'; }); return ids.reduce(function (D, k, i) { var x = 10 + i * (w - 20) / ids.length, it = view.items[k], r = G.WTS_simRig.TABLE.items[k].main[0], t = r.slice(0, 2) === 'v:' ? G.WTS_simRig.valveText(view.valves[r.slice(2)], o.fmt) : G.WTS_simRig.readText(view.reads[r], o.fmt); return D.concat([['r', x, 30, (w - 20) / ids.length - 6, 60, it.draw === 'in' ? '#fff' : '#eee', '#20262b', 1.2], K.T.text(x + 4, 36, it.tag, { size: 11, weight: 600 }), K.T.text(x + 4, 56, it.draw === 'in' ? t : 'out', { size: 11 })]); }, []); }
          function paint() { if (cx.view() && S.w > 1) L.svgPaint(g, shapes(S.w, cx.view())); }
          return { size: function (s) { S = s; svg.setAttribute('width', Math.max(1, s.w)); svg.setAttribute('height', Math.max(1, s.h)); paint(); }, frame: function (view, s, d) { if (d) paint(); }, refreshUnits: paint, report: function (x, b, view) { L.inkPaint(x, shapes(b.w, view)); }, dispose: function () { if (svg.parentNode) svg.parentNode.removeChild(svg); } };
        } });
    } });
}
module.exports = { register };
