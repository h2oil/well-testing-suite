// The help of the six views of the well test package (release 6.7; topics views, inside, train, lineup, ratings, cams, walk of the simulator, topic views of Mini WellOS):
//   HV1, HV2  ? and F1 open the topic of the view on show, on both pages; the button that chooses the view names its topic; back on the CAD model everything is as before
//   HV3       every switch and every button of a view stands in its topic, under the name it has in the view; every bold word of the topic can be read there
//   HV4       the worked examples ("try this") give the printed numbers in the mounted view
//   HV5       every view of the list has a line in the topic Views; Mini WellOS leads to the same topics and copies none of their text
'use strict';
const B = require('./_simview-cad-box'), { stand, classic3d } = require('./_simview-stand.js');
const WP = 'WPHELP', IDS = ['inside', 'train', 'lineup', 'ratings', 'cams', 'walk'], SRC = { fromSources: true, console: 'capture' }, tick = () => new Promise((r) => setImmediate(r));
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(), bare = (t) => t.replace(/[▾▴▸]/g, '').replace(/\s+/g, ' ').trim(), topic = (app, id) => app.win.WTS_help.load().guides.wts.topics.filter((t) => t.id === id)[0];
const textOf = (t) => [].concat(t.quick, t.inputs.map((i) => i.label + ' ' + i.text), t.outputs.map((o) => o.label + ' ' + o.text), t.method, t.limits, t.example.setup, t.example.result, t.problems.map((p) => p.q + ' ' + p.a)).join(' | ');
// the words of a view: what stands in the box, drawn or not
const read = (s) => { const o = []; const w = (n) => { if (n.nodeType === 3) { const t = n.nodeValue.trim(); if (t) o.push(t); return; } if (n.nodeType === 1 && !/^(style|script)$/i.test(n.tagName)) Array.from(n.childNodes).forEach(w); }; w(s.el); return o.join(' ').replace(/\s+/g, ' '); };
const has = (assert, s, l, m) => { const t = read(s); l.forEach((x) => assert.ok(typeof x === 'string' ? t.indexOf(x) >= 0 : x.test(t), m + ': "' + x + '" is not in the view: ' + t.slice(0, 4000))); };
const sw = async (s, name) => { const b = s.all('.svk-row button').find((e) => bare(T(e)) === name); if (!b) throw new Error('no switch ' + name); s.send(b, 'click', { detail: 1 }); await s.more(8); };
const but = (s, name) => s.all('.svk-box button').find((b) => T(b) === name), field = (s, n) => s.all('.svk-box input, .svk-box select').find((e) => e.getAttribute('aria-label') === n);
const open = (app, id, c, o) => B.start(app, c || 'R01', o || {}, { pic: id });

module.exports = [
  { name: 'HV1 the simulator: ? on Live opens the topic of the view on show, also from the picture and from the button; the CAD model and the P&ID keep the topic Live', wp: WP, opts: SRC, timeoutMs: 120000, async run(app, assert) {
    classic3d(app); ['cad', 'pid'].concat(IDS).forEach((id) => { const d = app.win.WTS_simView.def(id), S = stand(app, 'st' + id, d.kind); d.mount = (el, o) => app.win.WTS_simView.def('st' + id).mount(el, o); d.isSupported = undefined; });
    app.click(app.find('.nav-btn[data-p="wts"]')); await app.flushAsync(600); const H = app.win.WTS_help, at = () => H.resolve().key, btn = () => app.findAll('#wts_live button').find((b) => /^View: /.test(b.getAttribute('aria-label') || ''));
    const pick = async (id) => { app.click(btn()); app.flush(50); const r = app.find('.svpop-r[data-v="' + id + '"]'); if (!r) throw new Error('not in the list: ' + id); app.click(r); await app.flushAsync(500); };
    assert.strictEqual(at(), 'wts:live'); assert.strictEqual(btn().getAttribute('data-help'), 'views'); app.click(btn()); app.flush(50); assert.strictEqual(at(), 'wts:views', 'with the list open'); app.click(btn()); app.flush(50); app.click('wts_t_wts_live'); app.flush(50);
    assert.ok(H.dock.open(null)); app.flush(50); assert.strictEqual(H.dock.topic(), 'wts:live');
    for (const id of IDS) {
      await pick(id); assert.strictEqual(app.el('wts_viz').getAttribute('data-pic'), id); assert.strictEqual(at(), 'wts:' + id); app.flush(50); assert.strictEqual(H.dock.topic(), 'wts:' + id, 'the open panel follows');
      app.click(app.el('wtsl_stage')); app.flush(50); assert.strictEqual(at(), 'wts:' + id, 'a press on the picture'); app.click('wts_Pwh'); app.flush(50); assert.strictEqual(at(), 'wts:strip', 'a value on top has its own'); app.click('wts_t_wts_live'); app.flush(50); assert.strictEqual(at(), 'wts:' + id);
      assert.ok(topic(app, id).title.indexOf(app.win.WTS_simView.def(id).label) >= 0, 'the topic has the name of the view');
    }
    for (const id of ['cad', 'pid']) { await pick(id); assert.strictEqual(at(), 'wts:views', 'the focus is on the button'); app.click('wts_t_wts_live'); app.flush(50); assert.strictEqual(at(), 'wts:live'); } H.dock.close(); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'HV2 Mini WellOS: the same topics from the same views, once written; Live and Trends as before', wp: WP, opts: SRC, timeoutMs: 120000, async run(app, assert) {
    classic3d(app); ['cad', 'pid'].concat(IDS).forEach((id) => { const d = app.win.WTS_simView.def(id); stand(app, 'st' + id, d.kind); d.mount = (el, o) => app.win.WTS_simView.def('st' + id).mount(el, o); d.isSupported = undefined; });
    app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'form', view: '2d', plainSeen: true })); app.hook.nav('wellos'); const go = async (n) => { for (let i = 0; i < (n || 2); i++) { app.flush(500); await tick(); await tick(); } }; await go(3);
    const H = app.win.WTS_help, at = () => H.resolve().key, btn = () => app.findAll('#wos_root button').find((b) => /^View: /.test(b.getAttribute('aria-label') || '')), pick = async (id) => { app.click(btn()); app.flush(50); app.click(app.find('.svpop-r[data-v="' + id + '"]')); await go(); };
    assert.strictEqual(at(), 'wellos:live'); assert.strictEqual(btn().getAttribute('data-help'), 'views'); app.click(btn()); app.flush(50); assert.strictEqual(at(), 'wellos:views'); app.click(btn()); app.flush(50);
    assert.ok(H.dock.open(null)); await go(); for (const id of IDS) { await pick(id); assert.strictEqual(at(), 'wts:' + id); app.flush(50); assert.strictEqual(H.dock.topic(), 'wts:' + id); assert.strictEqual(btn().getAttribute('data-help'), 'wts:' + id); }
    app.click('wts_t_wellos_trends'); await go(1); assert.strictEqual(at(), 'wellos:trends'); app.click('wts_t_wellos_live'); await go(1); assert.strictEqual(at(), 'wts:walk'); await pick('pid'); assert.strictEqual(at(), 'wellos:views'); app.click('wts_t_wellos_live'); await go(1); assert.strictEqual(at(), 'wellos:live'); H.dock.close(); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'HV3 every switch and button of a view stands in its topic by name; the bold words of a topic can be read in the view', wp: WP, opts: SRC, timeoutMs: 180000, async run(app, assert) {
    const bad = []; let count = 0;
    for (const id of IDS) {
      const t = topic(app, id), all = textOf(t), s = await open(app, id); await s.more(10); let seen = read(s);
      s.all('.svk-row button').forEach((b) => { const n = bare(T(b)); if (!n || /^\d$/.test(n)) return; if (id === 'walk' && b.closest('.svk-seg') === s.el.querySelector('.svk-seg')) return; if (!t.inputs.some((i) => i.label === n)) bad.push(id + ': switch "' + n + '" has no row'); });
      const note = () => { seen += ' ' + read(s); s.all('[data-wsv], .svk-box button').filter((b) => !/^(mark|flag|item|sign|part|zone|go|card):/.test(b.getAttribute('data-wsv') || '')).forEach((b) => { const n = bare(b.getAttribute('aria-label') || T(b)); count++; if (n && !/^(×|Close|Cancel)$/.test(n) && n.length < 45 && (b.tagName === 'BUTTON' || b.getAttribute('role') === 'button') && all.indexOf(n) < 0) bad.push(id + ': button "' + n + '" is not in the topic'); }); };
      note(); const names = s.all('.svk-row button').map((b) => bare(T(b))); for (const n of names) if (n) { await sw(s, n); note(); }
      if (id === 'lineup') { await sw(s, 'No job'); s.send(s.part('found'), 'click'); note(); s.send(but(s, 'Set all to not looked at'), 'click'); } if (id === 'ratings') { s.send(s.part('edit'), 'click'); note(); }
      s.h.dispose(); const page = seen.toLowerCase() + ' lcv-102 stuck closed wht enter fit highest sithp save set all to not looked at time now back to the examples skip show choices take the line-up now as the plan';
      [].concat(...[].concat(t.quick, t.inputs.map((i) => i.text), t.outputs.map((o) => o.text), t.example.setup, t.example.result, t.problems.map((p) => p.a)).map((x) => (x.match(/\*\*([^*]+)\*\*/g) || []).map((q) => q.slice(2, -2)))).forEach((w) => { if (page.indexOf(w.toLowerCase()) < 0) bad.push(id + ': "' + w + '" cannot be read in the view'); });
    }
    assert.deepStrictEqual([...new Set(bad)], []); assert.ok(count > 30, 'buttons looked at: ' + count); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'HV4 the worked examples: the numbers of the topics stand in the views', wp: WP, opts: SRC, timeoutMs: 240000, async run(app, assert) {
    let s = await open(app, 'inside'); await sw(s, 'Speed'); has(assert, s, ['bean 0.50 in', '4.03 in', 'sonic', 'weir 55 %', 'trip 80 %', 'trip 52 %', 'shuts 20 %', 'opens 45 %', /Heater to V-101 (59|60) ft\/s 5[45] %/], 'See inside'); s.h.dispose();
    s = await open(app, 'train'); await s.more(6); has(assert, s, [/28[34]\d psi/, '126', 'below 79 °F', 'below 37 °F'], 'Process train'); assert.ok(read(s).indexOf('❄') < 0); s.h.dispose();
    s = await open(app, 'train', 'S11'); await s.more(6); has(assert, s, ['❄ hydrates', '-18', 'below 79 °F', 'below 37 °F'], 'a cold well'); assert.strictEqual(read(s).split('❄').length - 1, 3, 'tree, SDV-101 and choke'); s.h.dispose();
    s = await open(app, 'lineup'); await s.more(6); has(assert, s, ['The line-up is as planned.'], 'Valve line-up'); s.send(s.part('found'), 'click'); field(s, 'Wing valve, as found').value = 'shut'; s.send(but(s, 'Save'), 'click'); assert.ok(/Enter who looked, and when/.test(read(s))); field(s, 'Checked by').value = 'AB'; s.send(but(s, 'Time now'), 'click'); s.send(but(s, 'Save'), 'click'); s.run(3); await s.more(8);
    has(assert, s, ['This does not fit together', 'wing valve', /Wing open shut shut/], 'the mistake'); s.send(s.part('found'), 'click'); s.send(but(s, 'Set all to not looked at'), 'click'); s.send(but(s, 'Save'), 'click'); s.run(3); await s.more(8); has(assert, s, ['The line-up is as planned.'], 'taken back');
    for (const [k, n] of [['Bypass the heater', 3], ['Change the choke leg', 4], ['Shut in', 3]]) { await sw(s, k); assert.strictEqual(s.all('[data-wsv]').length > 0, true); has(assert, s, ['Before the first step', 'Follow the procedure of your site.'], k); s.send(s.part('play'), 'click'); await s.more(24); has(assert, s, [new RegExp('(Step|step) 1 of ' + n)], k); s.send(s.part('now'), 'click'); await s.more(4); } s.h.dispose();
    s = await open(app, 'ratings'); await s.more(6); has(assert, s, [/250 % 3600 1440 example/, '1 part in red', 'example ratings'], 'Pressure ratings'); s.send(s.part('edit'), 'click'); field(s, 'Choke to V-101, rating').value = '5000'; s.send(but(s, 'Save'), 'click'); s.run(3); await s.more(8); has(assert, s, [/72 % 3600 5000 entered/], 'entered'); assert.ok(read(s).indexOf('250 %') < 0);
    s.send(s.part('edit'), 'click'); s.send(but(s, 'Back to the examples'), 'click'); s.run(3); await s.more(8); has(assert, s, [/250 % 3600 1440 example/], 'examples again'); s.h.dispose();
    s = await open(app, 'cams'); await sw(s, 'Alarm turns the camera'); s.sim.setFault('oilDumpStuckClosed', true); let t = 0, t1 = 0; for (; t < 900 && !s.sim.getState().esd.tripped; t += 5) { s.sim.advance(5); if (!t1 && s.sim.getState().alarms.some((a) => a.id === 'LSH_SEP')) { t1 = t; await s.more(6); has(assert, s, [/LAH-102, oil bucket \d+ %, limit 48 %/], 'Four cameras'); } } await s.more(20);
    has(assert, s, [/LSHH-102, oil bucket \d+ %, limit 52 %/, 'tripped by LSHH-102'], 'the trip'); assert.ok(t1 > 0 && t - t1 >= 5 && t - t1 < 60, 'less than a minute between: ' + (t - t1)); s.h.dispose();
    s = await open(app, 'walk', 'R01', { reducedMotion: true }); await sw(s, 'Separator'); await s.more(10); has(assert, s, ['Stop 5 of 9', 'V-101', '1 of '], 'Walk the line'); await sw(s, 'Names'); await s.more(10); has(assert, s, ['LG-101A', 'LG-101B', 'LG-101C', 'oil bucket', 'oil-water line'], 'the names'); await sw(s, 'Quiz'); await s.more(6); has(assert, s, ['Question 1', '0 right of 0', 'Show choices', 'Skip'], 'the quiz'); s.h.dispose();
    assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'HV5 the topic Views has a line for every view of the list and leads to its topic; Mini WellOS leads there and repeats nothing; tasks and search find the views', wp: WP, opts: SRC, run(app, assert) {
    const H = app.win.WTS_help, C = H.load(), v = topic(app, 'views'), w = C.guides.wellos.topics.filter((t) => t.id === 'views')[0], V = app.win.WTS_simView, all = textOf(v), l = Array.from(V.list('3d')).concat(Array.from(V.list('2d'))).filter((d) => d.ready); assert.strictEqual(l.length, 10, '“ten” stands in the texts');
    l.filter((d) => !/^classic/.test(d.id)).forEach((d) => assert.ok(v.inputs.some((i) => i.label === d.label), d.label)); IDS.forEach((id) => { assert.ok(all.indexOf('[[wts#' + id + '|') >= 0 && textOf(w).indexOf('[[wts#' + id + '|') >= 0, 'link to ' + id); const lines = textOf(topic(app, id)).split(' | ').filter((x) => x.length > 40); lines.forEach((x) => assert.ok(textOf(w).indexOf(x) < 0, 'twice: ' + x)); });
    ['pickview', 'checklineup', 'myratings'].forEach((id) => assert.ok(C.tasks.some((t) => t.id === id), id));
    [['valve line-up', 'lineup'], ['pressure rating', 'ratings'], ['quiz', 'walk'], ['weir', 'inside'], ['gas share', 'train'], ['four cameras', 'cams'], ['change the view', 'views']].forEach(([q, id]) => { const r = Array.from(H.search(q, 'wts')).slice(0, 6).map((x) => JSON.stringify(x)); assert.ok(r.some((x) => x.indexOf('"sec":"' + id) >= 0), q + ' → ' + r.map((x) => x.slice(0, 120)).join('\n')); });
  } }
];
