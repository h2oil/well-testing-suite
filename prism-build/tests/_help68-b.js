// Help topics of Flammable Gas Cloud (release 6.8, group B), read by _help63-keys.js: states, fields and worked examples. A state starts from the example of its topic (in the units the
// page stores) and types only what it changes. The topic of the oil burner stands with its page in _help66-p1.js.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const topic = (app, id) => app.win.WTS_help.load().guides.gascloud.topics.filter((x) => x.id === id)[0].example.set;
const canon = (app, e) => { let v; app.win.WTS_units.runCanonical(() => { v = e.type === 'checkbox' ? e.checked : e.value; }); return v; };
const dress = (app) => { const F = app.win.WTS_pageKit.get('gascloud'); if (F && app.el('pgBody').contains(F.root)) F.after(); };
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (e.type === 'checkbox') { if (e.checked !== !!o[id]) app.click(e); return; } const c = canon(app, e); if (String(c) === String(o[id]) || (o[id] !== '' && c !== '' && +c === +o[id])) return;
  if (/select/i.test(e.tagName)) { app.select(e, String(o[id])); return; } if (o[id] === '' || app.win.WTS_units.applyCanonical(e, +o[id]) === null) e.value = String(o[id]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.flush(300); dress(app); };
const LEAK = { gc_src: 'leak', gc_h: 3.3, gc_dir: 'level' }, GAS = { gc_block: false, gc_gas: 'comp' };
const tab = (app, t) => { app.click('wts_t_gascloud_' + t); app.flush(100); app.win.WTS_a11y.apply(app.el('pgBody')); };
const st = (id, o, field) => (app) => { put(app, Object.assign({}, GAS, topic(app, 'cloud'), id === 'weather' ? topic(app, id) : {}, o)); tab(app, id); dress(app); if (field) { app.click(field); app.flush(30); } };
const tile = (app, v) => { const t = app.findAll('.wts-a').map(T).join(' | '); if (t.indexOf(v) < 0) throw new Error('the tiles say ' + t + ', the help says ' + v); };
const cl = (o) => ['cloud', st('cloud', o, 'gc_src')];
module.exports = { gascloud: {
  topics: ['cloud', 'weather', 'method'], menus: ['Take from \u25be', 'Send to \u25be', 'More \u25be'], old: ['gascloud', 'page'],
  after: (app) => { dress(app); app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); },
  states: [cl({}), cl({ gc_x: 100, gc_xh: 110 }), cl(Object.assign({ gc_p: 2500, gc_x: 60, gc_xh: 6 }, LEAK)), cl(Object.assign({ gc_block: true, gc_x: 60, gc_xh: 6 }, LEAK)), cl({ gc_src: 'prv', gc_d: 4, gc_w: 60000 }), cl({ gc_h2s: 5, gc_c1: 70, gc_x: 5000, gc_xh: 6 }), cl({ gc_n2: 60, gc_c1: 26.5, gc_h: 10 }),
    cl({ gc_gas: 'typed', gc_sg: 1.8, gc_lfl: 1.6, gc_h: 5, gc_q: 1, gc_d: 12 }), cl({ gc_u: 3, gc_cls: 'A' }), ['weather', st('weather', {})], ['method', st('method', {})]],
  fields: { cloud: /^gc_/, weather: /^$/, method: /^$/ },
  flows: {
    cloud(app, say) { st('cloud', {})(app); tile(app, 'burn out to132 ft'); tile(app, 'entered102 ft'); tile(app, 'gradenot reached'); say('| 286'.slice(2)); put(app, { gc_q: 20 }); tile(app, 'out to151 ft'); put(app, { gc_q: 10, gc_d: 6 }); tile(app, 'out to44 ft'); put(app, { gc_d: 19.7, gc_dir: 'level' }); tile(app, 'out to215 ft'); put(app, { gc_dir: 'up', gc_t: -40 }); tile(app, 'out to189 ft'); put(app, { gc_t: 60 }); },
    weather(app, say) { st('weather', {})(app); tile(app, 'burn out to930 ft'); tile(app, 'gradeout to 930 ft'); say(/class F \(farthest\)/); put(app, { gc_block: false }); tile(app, 'burn out to84 ft'); put(app, { gc_p: 2000 }); tile(app, 'burn out to128 ft'); put(app, { gc_p: 1000, gc_hole: 0.75 }); tile(app, 'burn out to181 ft'); put(app, { gc_hole: 0.375 }); },
    method(app, say) { st('method', {})(app); say('3.91 vol %'); say('21,650 lb/hr'); say('55 ft/s, Mach 0.04'); say('20 ppm'); put(app, { gc_set: 'usbm' }); tile(app, 'burn out to117 ft'); put(app, { gc_set: 'low' }); }
  }
} };
