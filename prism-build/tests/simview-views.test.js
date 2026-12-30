// Every view of the well test spread keeps the same promises (docs/VIEWS-PLAN.md 2 and 4.9). One table: the views of the plan and the three small examples of _simview-demo.js. A view that is not
// ready yet passes by itself; as soon as its file says ready: true, everything here holds for it. What only one view does belongs into simview-<id>*.test.js.
'use strict';
const B = require('./_simview-cad-box'), C = require('./_simview-cases'), D = require('./_simview-demo'), WP = 'SIMVIEW';
const VIEWS = ['inside', 'train', 'lineup', 'ratings', 'cams', 'walk'], DEMOS = ['demolook', 'demoworld', 'demoflat'];
const BAD = /\bNaN\b|undefined|Infinity|\[object|\bnull\b|\bfalse\b|\btrue\b|<[a-z]/, OPTS = { fromSources: true, console: 'capture' };
// the view itself, or null while it is not built
function get(app, id) { if (DEMOS.indexOf(id) >= 0) { D.register(app.win); app.win.WTS_simView.def(id).ready = true; } const d = app.win.WTS_simView.def(id); if (!d) throw new Error(id + ' is not registered'); return d.ready ? d : null; }
// everything that can be read or heard: texts, spoken names, tool tips, fields
function said(el) { const out = []; Array.from(el.querySelectorAll('*')).forEach((e) => { if (!e.children.length && e.textContent && !/^(style|script)$/i.test(e.tagName)) out.push(e.textContent); ['aria-label', 'title', 'aria-valuetext'].forEach((a) => { const t = e.getAttribute && e.getAttribute(a); if (t) out.push(t); }); }); return out; }
function clean(assert, list, where) { const b = list.filter((t) => BAD.test(t)); assert.deepStrictEqual(b.slice(0, 5), [], where); }
// the groups of switches of the row, by their kept names
const row = (s) => Array.from(s.el.querySelectorAll('.svk-row .svk-seg, .svk-row .svk-one'));
// what the document and the window hear, so that a listener left behind is seen
function ears(app) { const n = {}, on = []; [[app.document, 'd'], [app.win, 'w']].forEach(([t, k]) => { const a = t.addEventListener, r = t.removeEventListener; t.addEventListener = function (e, f, o) { if (on[0]) (n[k + e] = n[k + e] || []).push(f); return a.apply(this, arguments); }; t.removeEventListener = function (e, f) { const L = n[k + e] || [], i = L.indexOf(f); if (i >= 0) L.splice(i, 1); return r.apply(this, arguments); }; }); on[0] = true; return { left: () => Object.keys(n).filter((k) => n[k].length) }; }
const store = (app) => { const o = {}; for (let i = 0; i < app.storage.length; i++) { const k = app.storage.key(i); o[k] = app.storage.getItem(k); } return JSON.stringify(o); };
const LIVE = (vars, al) => ({ at: 7, vars, alarms: al || [] }), good = (o) => { const v = {}; Object.keys(o).forEach((k) => { v[k] = { v: o[k], q: 'good', tag: k.toUpperCase(), ts: 1 }; }); return v; };

const TESTS = [
  ['1', 'complete at the door, a name for every control, at most three groups of switches, a report picture; in and out five times leaves nothing', async (app, assert, id, d) => {
    assert.ok(d.desc.length > 5 && d.desc.length < 100 && d.icon && !/<svg|<text|https?:/.test(d.icon), 'one line and a small drawing for the list'); let E = null, before = '', timers = 0;
    for (let i = 0; i < 5; i++) {
      const s = await B.start(app, i ? null : 'R01', {}, { pic: id }), h = s.h; s.run(20);
      if (!i) {
        assert.strictEqual(app.win.WTS_simView.check(h).length, 0); const g = row(s); assert.ok(g.length <= 3, g.length + ' groups of switches');
        Array.from(s.el.querySelectorAll('button,[role=button],[role=radio],input,select,textarea')).forEach((b) => assert.ok(String(b.getAttribute('aria-label') || b.textContent || b.title || '').trim(), 'a control without a name: ' + (b.className || b.tagName)));
        assert.strictEqual(typeof h.corner, 'function'); const c = h.corner(); assert.ok(c.right >= 0 && c.bottom >= 0); s.log.ink.length = 0; const png = h.snapshot(); assert.ok(/^data:image\/png/.test(png), 'report picture'); assert.ok(s.log.ink.some((t) => t.indexOf(d.label) >= 0), 'its head names the view'); clean(assert, s.log.ink, 'report');
        assert.strictEqual(s.el.querySelectorAll('.wsv-carrier').length, 1, 'one carrier for the report'); assert.ok(s.el.querySelector('.wsv.rp-skip'), 'the rest is not collected');
      }
      h.dispose(); h.dispose(); assert.strictEqual(s.el.children.length, 0, 'nothing in the box'); Object.keys(s.log.made).forEach((k) => assert.strictEqual(s.log.gone[k] || 0, s.log.made[k], k + ' thrown away')); app.win.WTS_simView.METHODS.forEach((m) => { h[m](null); }); if (!i) { E = ears(app); before = store(app); timers = app.pendingTimers(); }      // the first one opened the page as well, whose listeners stay
    }
    assert.deepStrictEqual(E.left(), [], 'listeners left'); assert.ok(app.pendingTimers() <= timers + 0, 'timers left'); assert.strictEqual(app.findAll('style').filter((e) => e.id === 'wsv-css').length, 0); assert.strictEqual(store(app), before, 'nothing written without a press'); assert.deepStrictEqual(app.consoleErrors(), []);
  }],
  ['2', 'all cases of the simulator, one after the other in the same picture: no throw, no empty number, no word of the program; the report of every tenth', async (app, assert, id) => {
    const env = C.open(app), s = await B.start(app, null, {}, { pic: id }); let n = 0;
    for (const c of C.CASES) { s.use(C.play(env, c)); await s.more(14); clean(assert, said(s.el), c.id + ' ' + c.name); assert.strictEqual(s.h.disposed, false, c.id); if (n++ % 10 === 0) { s.log.ink.length = 0; s.h.snapshot(); clean(assert, s.log.ink, c.id + ' report'); } }
    assert.deepStrictEqual(s.say.filter((q) => q[0] === 'error'), []); assert.deepStrictEqual(app.consoleErrors(), []); s.h.dispose();
  }],
  ['3', 'every switch, by mouse and by its kept name: draws, is kept under the name of the view, leaves no wrong word; a kept value that does not exist is the start value', async (app, assert, id) => {
    const kept = {}, s = await B.start(app, 'R05', { store: (k, v) => { kept[k] = v; } }, { pic: id }); s.run(20); assert.deepStrictEqual(kept, {}, 'nothing is kept by itself');
    const bs = Array.from(s.el.querySelectorAll('.svk-row button')).filter((b) => b.getAttribute('data-v') && b.getAttribute('aria-disabled') !== 'true'); for (const b of bs) { s.send(b, 'click', { detail: 1 }); await s.more(8); clean(assert, said(s.el), b.textContent); }
    Object.keys(kept).forEach((k) => assert.ok(typeof kept[k] === 'string' && kept[k].length <= 60, k + ': ' + kept[k])); assert.ok(!bs.length || Object.keys(kept).length > 0); s.h.dispose();
    const wild = {}; Object.keys(kept).forEach((k, i) => { wild[k] = ['<img src=x onerror=1>', 17, null, { a: 1 }, 'gone also'][i % 5]; }); const q = await B.start(app, 'R01', { options: wild, store: (k) => { throw new Error('written: ' + k); } }, { pic: id }); q.run(20); clean(assert, said(q.el), 'wild'); assert.strictEqual(q.el.querySelectorAll('img').length, 0); q.h.dispose(); assert.deepStrictEqual(app.consoleErrors(), []);
  }],
  ['4', 'metric units and 1,5 while it is open: no field unit and no decimal point stays, back again the same words', async (app, assert, id) => {
    const s = await B.start(app, 'R05', {}, { pic: id }), U = app.win.WTS_units; s.run(20); const a = said(s.el).join('|'); U.setSystem('metric'); s.h.refreshUnits(); await s.more(10); const m = said(s.el); clean(assert, m, 'metric'); const f = m.filter((t) => /\b(psig|psia|psi|°F|bbl|BPD|STB|MMSCFD|MSCFD|scf|ft\/s)\b|\d\s*°F/.test(t)); assert.deepStrictEqual(f.slice(0, 5), [], 'field units left');
    U.setSystem('imperial'); s.h.refreshUnits(); await s.more(10); assert.strictEqual(said(s.el).join('|').replace(/[\d:.,]+/g, '#'), a.replace(/[\d:.,]+/g, '#')); s.h.dispose();
    const q = await B.start(app, 'R05', {}, { pic: id }); q.run(20); app.win.WTS_a11y.decimalComma(true); q.h.refreshUnits(); await q.more(10); const p = said(q.el).filter((t) => /\d\.\d/.test(t)); assert.deepStrictEqual(p.slice(0, 5), [], 'decimal points with 1,5'); app.win.WTS_a11y.decimalComma(false); q.h.dispose(); assert.deepStrictEqual(app.consoleErrors(), []);
  }],
  ['5', 'Mini WellOS: Modbus data with many, few and no links and with alarms; no reading is made up and nothing looks operable; no history, no error', async (app, assert, id) => {
    for (const l of [LIVE(good({ whp: 2911, wht: 171, sep_p: 151, surge_p: 21, gas_rate: 9.4 })), LIVE(good({ whp: 849 })), LIVE({}), LIVE({ sep_p: { v: 171, q: 'stale', tag: '<b>x</b>', ts: 1 }, whp: { v: 9, q: 'bad', tag: 'W', ts: 1 } }, [{ key: 'sep_p', level: 'HIHI', tag: '<img src=x>', msg: '<b>', active: true }])]) {
      const s = await B.start(app, null, { host: 'wellos', history: undefined }, { pic: id, live: l }); s.run(20); clean(assert, said(s.el).filter((t) => !/<(b|img)/.test(t)), 'Modbus'); assert.strictEqual(s.el.querySelectorAll('img').length, 0, 'text of a tag is text'); assert.strictEqual(s.el.querySelectorAll('b').filter((b) => b.textContent === 'x').length, 0); assert.strictEqual(s.el.querySelectorAll('[data-wsv]').filter((e) => /^(esd|act:|trip)/.test(e.getAttribute('data-wsv')) && e.getAttribute('role') === 'button').length, 0, 'no action'); s.log.ink.length = 0; s.h.snapshot(); clean(assert, s.log.ink.filter((t) => !/<(b|img)/.test(t)), 'report'); s.h.dispose();
    }
    assert.deepStrictEqual(app.consoleErrors(), []);
  }],
  ['6', 'what a project file may bring under wts_simviews: anything at all is read as a clean record, shown as text, and not written back', async (app, assert, id) => {
    const X = '<img src=x onerror=alert(1)>', wild = ['{', '[]', '7', '"x"', 'null', JSON.stringify({ v: 1, [id]: X }), JSON.stringify({ v: 1, [id]: [X, 1] }), JSON.stringify({ v: 99, [id]: { seen: { lmv: X, umv: 1 }, valves: { lmv: { st: X, who: X, at: X } }, who: X, zones: { a: { p: 'NaN', test: -1, note: X } }, ok: X, job: { a: 1 }, at: { b: [] } } })];
    for (const t of wild) { app.storage.setItem('wts_simviews', t); const s = await B.start(app, 'R01', {}, { pic: id }); s.run(20); assert.strictEqual(s.el.querySelectorAll('img').length, 0, t); clean(assert, said(s.el).filter((q) => q.indexOf('<img') < 0), t); s.h.snapshot(); s.h.dispose(); assert.strictEqual(app.storage.getItem('wts_simviews'), t, 'not written back'); }
    app.storage.setItem('wts_simviews', JSON.stringify({ v: 1, [id]: {} })); app.document.dispatchEvent(new app.win.CustomEvent('wts:well-changed')); assert.deepStrictEqual(app.consoleErrors(), []);
  }],
  ['7', 'sizes: desktop, low window, tablet, phone and a box of no size; the switches stay reachable and the picture keeps its place', async (app, assert, id) => {
    const s = await B.start(app, 'R05', {}, { pic: id }); s.run(10); for (const z of [[1156, 637], [1084, 415], [0, 0], [788, 560], [364, 480], [640, 230], [1400, 800]]) { s.set(z[0], z[1]); s.h.resize(); s.h.setInsets(app.toWin({ top: 0, bottom: 0, left: 0, right: 0, card: null, keep: [{ x: z[0] - 190, y: z[1] - 40, w: 180, h: 32 }] })); await s.more(8); clean(assert, said(s.el), z.join('x')); if (!z[0]) continue; const st = s.el.querySelector('.svk-stage'); if (st) { const h = parseFloat(st.style.height); assert.ok(h >= z[1] * 0.4 && h <= z[1], z.join('x') + ': picture ' + h); } }
    s.h.dispose(); assert.deepStrictEqual(app.consoleErrors(), []);
  }]
];
module.exports = []; VIEWS.concat(DEMOS).forEach((id) => TESTS.forEach((t) => module.exports.push({ name: 'VW' + t[0] + ' ' + id + ': ' + t[1], wp: WP, opts: OPTS, async run(app, assert) { const d = get(app, id); if (d) await t[2](app, assert, id, d); else assert.notStrictEqual(app.win.WTS_simView.pick(app.win.WTS_simView.def(id).kind, id), id, 'not built yet: never shown'); } })));
