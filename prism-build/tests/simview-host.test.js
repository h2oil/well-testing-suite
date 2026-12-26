// The simulator page and the pictures behind the door (38-wts-live.js; contract 1.4 to 1.9, 2.11): today's views open, the new ones are a preview in the
// View menu; which picture stands, menus and keys from what it can do, one legend, both handles told, every way to fail, the finger rule and the questions.
'use strict';
const { stand, coded, classic3d } = require('./_simview-stand.js');
const WP = 'SIMVIEW', eq = (a, x, y, m) => a.strictEqual(JSON.stringify(x), JSON.stringify(y), m);
const vis = (e) => !!e && !e.hidden && e.getAttribute('style') !== 'display:none';
function open(app, prefs) {
  app.storage.setItem('h2viz3d_prefs', JSON.stringify(Object.assign({ mode: '2d', speed: 1, pic2d: 'fa', pic3d: 'ga' }, prefs || {})));
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(500);
  const c = app.win.WTS_live._internals.ctl(); return { c, D: c._debug, viz: app.el('wts_viz'), tb: (a) => app.el('wtsl_tb').querySelector('[data-act="' + a + '"]'), S: app.win.WTS_live.getSim(),
    menu: () => app.findAll('.wtsl-menu button').map((b) => b.querySelector('span:nth-child(2)') ? b.querySelectorAll('span')[1].textContent + (b.getAttribute('aria-checked') === 'true' ? '*' : '') : b.textContent),
    item: (a, v) => app.findAll('.wtsl-menu [data-act="' + a + '"]').find((b) => v === undefined || b.getAttribute('data-v') === v), toast: () => { const t = app.findAll('.wtsl-toast span'); return t.length ? t[t.length - 1].textContent : ''; },
    key: (k) => app.key ? app.key(app.document, k) : app.document.dispatchEvent(new app.win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), prefs: () => JSON.parse(app.storage.getItem('h2viz3d_prefs')) };
}
const off = (e) => e.classList.contains('wtsl-nocap'), src = () => require('fs').readFileSync(require('path').join(__dirname, '..', '38-wts-live.js'), 'utf8');
const NONE = { pic2d: undefined, pic3d: undefined };                       // nobody has chosen a picture
const pics = (x) => Object.keys(x.prefs()).filter((k) => /^pic/.test(k)).map((k) => k + '=' + x.prefs()[k]).join();
module.exports = [
  {
    name: 'SVH1 no stored choice = the standard of this release, today\'s views; the View menu offers both pictures of the kind in 3D and in 2D; only a choice is stored, and it is kept', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const log = []; classic3d(app, log); const A = stand(app, 'fa', '2d', { label: 'Sheet' }), B = stand(app, 'ga', '3d', { label: 'Model' }), L = app.win.WTS_live, TODAY3 = 'Today\'s 3D view', TODAY2 = 'Today\'s drawing';
      let x = open(app, Object.assign({ mode: '3d' }, NONE)); await app.flushAsync(600);
      eq(assert, [x.D.pic('3d'), x.D.pic('2d'), log, L.picture('3d'), L.picture('2d'), x.viz.getAttribute('data-pic'), pics(x)], ['classic3d', 'classic2d', ['classic3d'], 'classic3d', 'classic2d', 'classic3d', '']);
      app.click(x.tb('viewmenu')); eq(assert, x.menu(), ['Overview', 'Wellhead & Choke', 'Separator', 'Tanks', 'Flare', 'Process', 'Auto-rotate', TODAY3 + '*', 'CAD model (preview)', 'Model (preview)']); assert.strictEqual(app.findAll('.wtsl-menu .wtsl-mh').map((e) => e.textContent).pop(), 'Picture');
      app.click(x.item('picture', 'classic3d')); app.click(x.tb('legend')); eq(assert, [pics(x), x.prefs().legend, log.length], ['', true, 1], 'the row that is on already is no choice, and a write of the page stores none');
      app.click(x.tb('mode2d')); await app.flushAsync(300); eq(assert, [x.viz.hasAttribute('data-sheet'), ['viewmenu', 'colour', 'labels', 'quality'].map((a) => off(x.tb(a))).join(), A.opts.length, x.D.handle2()], [false, 'false,true,true,true', 0, null]);
      app.click(x.tb('viewmenu')); eq(assert, x.menu(), [TODAY2 + '*', 'P&ID (preview)', 'Sheet (preview)']); app.click(x.tb('mode3d')); await app.flushAsync(200);
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'ga')); await app.flushAsync(400); eq(assert, [pics(x), L.picture('3d'), L.picture('2d'), B.handles.length, x.viz.getAttribute('data-pic')], ['pic3d=ga', 'ga', 'classic2d', 1, 'ga'], 'one choice per kind');
      app.hook.nav('home'); app.flush(500); app.click(app.find('.nav-btn[data-p="wts"]')); await app.flushAsync(600); x = open(app, x.prefs()); await app.flushAsync(400); eq(assert, [x.D.pic('3d'), x.D.pic('2d')], ['ga', 'fa']);
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic3d')); await app.flushAsync(400); eq(assert, [x.prefs().pic3d, x.D.pic('3d')], ['classic3d', 'classic3d'], 'today\'s view, chosen by hand, stays in the next release too'); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH1b old stored values do no harm: what a test build wrote by itself is no choice, what cannot be read is none; the switches of the pictures are cleaned', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const L = app.win.WTS_live, read = (o) => { app.storage.setItem('h2viz3d_prefs', typeof o === 'string' ? o : JSON.stringify(o)); const q = L._internals.readPrefs(); return [q.pic3d, q.pic2d, q.picOpt, L.picture('3d'), L.picture('2d')]; }, SET = { section: true, n: 2, bad: { a: 1 }, 'no-key': 1, long: 'x'.repeat(50) };
      eq(assert, read({ picTest: false, pic3d: 'cad', pic2d: 'pid' }), ['', '', null, 'classic3d', 'classic2d']); eq(assert, read({ picTest: true, pic3d: 'cad', pic2d: 'pid', picOpt: SET }), ['cad', 'pid', { section: true, n: 2 }, 'cad', 'pid']); eq(assert, read({ pic3d: 'cad' }), ['cad', '', null, 'cad', 'classic2d']);
      eq(assert, read('{"pic3d":"No Good","pic2d":7,"picTest":"yes","picOpt":[1]}'), ['', '', null, 'classic3d', 'classic2d']); eq(assert, read({ pic3d: 'gone', pic2d: 'cad' }), ['gone', 'cad', null, 'classic3d', 'classic2d'], 'a name nobody has, a name of the other kind'); eq(assert, read('no json'), ['', '', null, 'classic3d', 'classic2d']);
      const x = open(app, Object.assign({ picTest: false, picOpt: SET, legend: true }, NONE, { pic3d: 'cad', pic2d: 'pid' })); await app.flushAsync(300); app.click(x.tb('legend')); eq(assert, [pics(x).split(',').filter((k) => !/^picOpt/.test(k)).join(), x.prefs().picOpt, x.prefs().legend], ['', { section: true, n: 2 }, false], 'and it goes with the next write');
      // shared with Mini WellOS: read, chosen and switched through WTS_live
      L.pickPicture('nothing'); assert.strictEqual(L.picture('3d'), 'classic3d'); L.pickPicture('cad'); L.setPictureOption('legend', false); eq(assert, [L.picture('3d'), L.pictures('3d').map((p) => p.id + (p.standard ? '*' : '')), L.pictures('2d').map((p) => p.label), L.pictureOptions()], ['cad', ['classic3d*', 'cad'], ['Today\'s drawing', 'P&ID (preview)'], { section: true, n: 2, legend: false }]); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH2 a new 2D picture: its box, options and life; the drawing of today and its rules stay out; both handles hear of a card, units, full screen and the end', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), x = open(app, { picOpt: { section: true } }); await app.flushAsync(400); const o = A.opts[0], W = app.win;
      eq(assert, [A.els, o.host, typeof o.onPick, typeof o.onAction, o.options, o.getState() === x.D.state(), o.units.system, x.viz.hasAttribute('data-sheet'), x.viz.getAttribute('data-pic')], [['wtsl_sheet'], 'sim', 'function', 'function', { section: true }, true, 'imperial', true, 'fa']);
      const n = app.canvasTexts('wts_cv').length; await app.flushAsync(1500); assert.strictEqual(app.canvasTexts('wts_cv').length, n, 'nothing painted on the hidden canvas'); assert.ok(A.last().frames.length > 5 && A.frame()[0] === x.D.state() && A.frame()[2] === null); assert.ok(!app.el('wtsl_trends').classList.contains('inflow'));
      assert.ok(/setInteraction\(obj\) setPaused\(false\)/.test(A.log())); app.click(x.tb('mode3d')); await app.flushAsync(500); assert.ok(/setPaused\(true\)/.test(A.log())); assert.strictEqual(A.last().disposed, false, 'kept'); assert.ok(B.last() && B.els[0] === 'wtsl_view3d');
      const f = A.last().frames.length; await app.flushAsync(400); assert.strictEqual(A.last().frames.length, f, 'the hidden one gets no frames'); A.log(); B.log();
      x.D.openCard('separator'); assert.ok(/select\(separator\)/.test(A.log()) && /select\(separator\)/.test(B.log())); x.D.closeCard(); assert.ok(/select\(null\)/.test(A.log()) && /select\(null\)/.test(B.log()));
      W.WTS_units.setSystem('metric'); app.flush(50); assert.ok(/refreshUnits/.test(A.log()) && /refreshUnits/.test(B.log())); W.WTS_units.setSystem('imperial'); app.flush(50); A.log(); B.log();
      app.click(x.tb('max')); app.flush(100); assert.ok(/setInteraction\(obj\) resize\(\)/.test(A.log()) && /setInteraction\(obj\) resize\(\)/.test(B.log())); app.click(x.tb('max')); app.flush(100);
      const a = A.last(), b = B.last(); app.hook.nav('home'); app.flush(3000); eq(assert, [a.disposed, b.disposed, app.pendingTimers(), app.consoleErrors().length], [true, true, 0, 0]);
    }
  },
  {
    name: 'SVH3 menus and keys come from the picture: views by their keys, zoom, fit, its switches, no entry for an empty list; the choice of the picture is stored and used at once', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d', { label: 'Sheet A', caps: { overlays: ['phase'], quality: ['auto'] } }), x = open(app); await app.flushAsync(400); A.log(); app.click(x.tb('max')); app.flush(100); A.log();
      eq(assert, ['viewmenu', 'colour', 'labels', 'quality'].map((a) => off(x.tb(a))), [false, true, false, true]);
      app.click(x.tb('viewmenu')); eq(assert, x.menu(), ['Overview', 'Tank side', 'Zoom in', 'Zoom out', 'Fit the whole spread', 'Section', 'Today\'s drawing', 'P&ID (preview)', 'Sheet A (preview)*']);
      app.click(x.item('zoom', '1.25')); app.click(x.item('zoom', '1.25')); app.click(x.item('fit')); app.click(x.tb('viewmenu')); app.click(x.item('picopt', 'section')); assert.strictEqual(A.log(), 'zoomBy(1.25) zoomBy(1.25) fit() setOption(section,true)'); assert.strictEqual(x.prefs().picOpt.section, true);
      app.click(x.tb('viewmenu')); assert.ok(x.menu().indexOf('Section*') > 0); app.click(x.tb('viewmenu')); ['3', '1', 'h', '+', '-', 'l', 'o'].forEach((k) => x.key(k)); assert.strictEqual(A.log(), 'view(tanks) view(overview) zoomBy(1.25) zoomBy(0.8) setLabels(off)', 'key 1 and O: the picture has no such view and does not turn');
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); await app.flushAsync(300); eq(assert, [A.last().disposed, x.D.pic('2d'), x.prefs().pic2d, x.viz.hasAttribute('data-sheet'), app.canvasTexts('wts_cv').length > 0], [true, 'classic2d', 'classic2d', false, true]);
      app.click(x.tb('viewmenu')); eq(assert, x.menu(), ['Today\'s drawing*', 'P&ID (preview)', 'Sheet A (preview)']); app.click(x.item('picture', 'fa')); await app.flushAsync(300); eq(assert, [A.handles.length, x.viz.getAttribute('data-pic'), app.win.WTS_live.picture('2d')], [2, 'fa', 'fa']); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH4 the box of the page with a picture that has no legend of its own: its lines and signs, the title of the scale and the marks on it; today\'s fixed list with today\'s pictures', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); stand(app, 'fa', '2d', { legend: { mode: 'pressure', title: 'Pressure, logarithmic <i>', min: 0, max: 3000, unit: 'psig', minText: '0 psig', maxText: '3,000 psig', marks: [[0.25, '10'], [0.5, '100'], [2, 'off'], [NaN, 'x'], ['0.75" onclick="', '<u>']], stops: [{ t: 0, color: '#111111' }, { t: 1, color: '#222222' }], services: [{ label: 'Well <b>', color: '#abcdef' }], signs: [{ label: 'Dark valve: shut', sign: 'dark' }, { label: 'Violet edge: valve moving', sign: '▣' }] } });
      const x = open(app, { legend: true }); await app.flushAsync(1500); const t = app.el('wtsl_legend'), h = t.innerHTML; assert.ok(/Lines/.test(t.textContent) && /Well <b>/.test(t.textContent) && !/<b>|<i>|<u>|onclick/.test(h.replace(/&lt;(b|i|u)&gt;/g, '')) && /Dark valve: shut/.test(t.textContent) && /3,000 psig/.test(t.textContent) && !/Emulsion/.test(t.textContent), h);
      assert.ok(t.textContent.indexOf('Pressure, logarithmic <i>') >= 0 && !/logarithmic scale/.test(t.textContent)); eq(assert, Array.from(t.querySelectorAll('.cbm i')).map((e) => parseFloat(/left: *([\d.]+)%/.exec(e.getAttribute('style'))[1]) + ' ' + e.textContent), ['25 10', '50 100'], 'marks at their place, nothing outside the bar'); assert.ok(/#6a4fb3/.test(h) && h.indexOf('▣') < 0, 'the violet edge as a swatch, not as a letter');
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); await app.flushAsync(1500); assert.ok(/Emulsion/.test(t.textContent) && !/Lines/.test(t.textContent)); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH5 what fails: a picture that is incomplete or cannot be built or breaks = today\'s one of the same kind for this visit, with a line that says so; no graphics at all = 2D with a notice, Retry only where it helps; the stored choice stays', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const log = [], said = () => (vis(app.el('wtsl_notice')) ? app.el('wtsl_notice').querySelector('span').textContent : ''); classic3d(app, log); let how = 'short'; const A = stand(app, 'fa', '2d', { label: 'Sheet', mount: (el, o, h) => { if (how === 'build') return app.win.Promise.reject(coded('build')); return app.win.Promise.resolve(h(el)); } });
      const B = stand(app, 'ga', '3d', { label: 'Model', mount: (el, o, h) => { if (how === 'late') return app.win.Promise.reject(coded('timeout')); const x = h(el); if (how === 'short') delete x.fit; if (how === 'offline') { x.dispose(); return app.win.Promise.reject(coded('offline')); } if (how === 'no-webgl') return app.win.Promise.reject(coded('no-webgl')); return app.win.Promise.resolve(x); } });
      let x = open(app, { mode: '3d' }); await app.flushAsync(600); eq(assert, [log, x.D.pic('3d'), x.D.loop().mode, said(), x.prefs().pic3d, B.last().disposed], [['classic3d'], 'classic3d', '3d', 'The Model (preview) could not start. Today\'s 3D view is used instead.', 'ga', true]); assert.ok(app.consoleErrors().some((l) => /"ga" is not complete: fit/.test(l.text || JSON.stringify(l))));
      app.click(x.tb('viewmenu')); eq(assert, x.menu().slice(-3), ['Today\'s 3D view*', 'CAD model (preview)', 'Model (preview)'], 'the menu says what is on show and offers the other one again'); how = 'ok'; app.click(x.item('picture', 'ga')); await app.flushAsync(400); eq(assert, [x.D.pic('3d'), said(), x.D.handle() === B.last()], ['ga', '', true]);
      app.hook.nav('home'); app.flush(500); how = 'late'; x = open(app, { mode: '3d' }); await app.flushAsync(400); eq(assert, [x.D.pic('3d'), x.D.loop().mode, /could not start/.test(said())], ['classic3d', '3d', true], 'not built within 15 s'); app.click(app.el('wtsl_notice').querySelector('[data-act="notice-close"]')); assert.strictEqual(said(), '');
      app.hook.nav('home'); app.flush(500); how = 'build'; x = open(app); await app.flushAsync(400); eq(assert, [x.D.pic('2d'), x.D.handle2(), said(), x.prefs().pic2d], ['classic2d', null, 'The Sheet (preview) could not start. Today\'s drawing is used instead.', 'fa']); assert.ok(app.canvasTexts('wts_cv').length > 0);
      app.hook.nav('home'); app.flush(500); how = 'ok'; x = open(app); await app.flushAsync(400); assert.strictEqual(x.D.pic('2d'), 'fa', 'forgotten with the page'); A.opts[A.opts.length - 1].onError(coded('build'), true); app.flush(100); eq(assert, [A.last().disposed, x.D.pic('2d'), x.viz.hasAttribute('data-sheet'), said()], [true, 'classic2d', false, 'The Sheet (preview) stopped. Today\'s drawing is used instead.']);
      for (const c of ['offline', 'no-webgl']) { app.hook.nav('home'); app.flush(500); how = c; x = open(app, { mode: '3d' }); await app.flushAsync(600); eq(assert, [x.D.loop().mode, x.D.pic('2d'), !!x.D.handle2(), /showing 2D schematic/.test(said()), !!app.el('wtsl_notice').querySelector('[data-act="retry"]')], ['2d', 'fa', true, true, c === 'offline'], c);
        const half = () => x.viz.hasAttribute('data-share'), alone = half(); x.S.tripESD('manual'); await app.flushAsync(300); const both = half(); x.S.resetESD(); await app.flushAsync(6000); eq(assert, [alone, both, half(), /showing 2D schematic/.test(said())], [false, true, false, true], 'the notice has the whole band, and half of it beside the alarm line');
        app.click(x.tb('viewmenu')); const m = x.menu(); assert.ok(m.indexOf('Sheet (preview)*') > 0 && m.indexOf('Today\'s 3D view') > 0 && m.indexOf('Model (preview)*') > 0, '3D has given up: its pictures stand in the menu too ' + m); if (c === 'no-webgl') { how = 'ok'; app.click(x.item('picture', 'classic3d')); await app.flushAsync(400); eq(assert, [x.D.loop().mode, x.D.pic('3d'), said(), x.prefs().pic3d], ['3d', 'classic3d', '', 'classic3d']); } else app.click(x.tb('viewmenu')); }
      how = 'ok'; app.hook.nav('home'); app.flush(500); x = open(app, { mode: '3d' }); await app.flushAsync(600); B.opts[B.opts.length - 1].onStats({ quality: 'low' }); app.flush(6000); B.opts[B.opts.length - 1].onStats({ quality: 'low' }); assert.ok(!app.findAll('.wtsl-toast').some((t) => /running slowly/.test(t.textContent)), 'no frame rate = nothing to say');
    }
  },
  {
    name: 'SVH6 a page left, or another picture chosen, while one is mounting: the late one is ended', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); let go; const late = []; const A = stand(app, 'fa', '2d', { mount: (el, o, h) => new app.win.Promise((r) => { go = () => { late.push(h(el)); r(late[late.length - 1]); }; }) });
      let x = open(app); await app.flushAsync(100); app.hook.nav('home'); app.flush(500); go(); await app.flushAsync(100); eq(assert, [late[0].disposed, app.findAll('.wsv').length], [true, 0]);
      x = open(app); await app.flushAsync(100); app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); go(); await app.flushAsync(200); eq(assert, [late[1].disposed, x.D.handle2(), x.D.pic('2d'), A.opts.length], [true, null, 'classic2d', 2]); app.hook.nav('home'); app.flush(3000); eq(assert, [app.pendingTimers(), app.consoleErrors().length], [0, 0]);
    }
  },
  {
    name: 'SVH7 worked in the picture: a finger opens the box with the large buttons, the choke leg asks, a valve moves; what is out of the rig-up is refused by name', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d', { focus: (id) => id !== 'surge2' }), x = open(app); await app.flushAsync(400); const act = (a) => { A.opts[0].onAction(app.toWin(a)); app.flush(30); }, inlet = () => x.D.state().surge.comps.map((c) => c.inlet).join(), leg = app.el('wts_ckLeg'), was = inlet();
      act({ type: 'valve', eq: 'surge', idx: 1, via: 'touch' }); assert.ok(app.el('wtsl_vin') && /T-201/.test(app.el('wtsl_vin').textContent)); assert.strictEqual(inlet(), was, 'nothing moved'); x.D.closeVin(); act({ type: 'valve', eq: 'surge', idx: 1, via: 'mouse' }); assert.notStrictEqual(inlet(), was);
      act({ type: 'ckleg', eq: 'choke', leg: 'fixed', via: 'mouse' }); assert.strictEqual(leg.value, 'adj'); assert.ok(/Change CK-101 to the positive leg, \d+\/64″\?/.test(app.find('.wtsl-menu').textContent)); app.click(app.find('.wtsl-menu [data-act="menu-close"]')); assert.strictEqual(leg.value, 'adj'); act({ type: 'ckleg', eq: 'choke', leg: 'fixed', via: 'key' }); app.click(app.find('.wtsl-menu [data-act="confirm-yes"]')); app.flush(100); assert.strictEqual(leg.value, 'fixed');
      act({ type: 'ckleg', eq: 'choke', leg: 'adj', via: 'touch' }); eq(assert, [leg.value, !app.el('wtsl_card').hidden, !!app.el('wtsl_card').querySelector('[data-act="ckleg"][data-v="adj"]')], ['fixed', true, true]); x.D.closeCard();
      act({ type: 'esd-trip', via: 'touch' }); assert.ok(/Trip ESD\?/.test(app.find('.wtsl-menu').textContent)); assert.strictEqual(x.D.state().esd.tripped, false); app.click(app.find('.wtsl-menu [data-act="confirm-yes"]')); app.flush(200); assert.strictEqual(x.D.state().esd.tripped, true); act({ type: 'esd-reset', via: 'mouse' }); assert.strictEqual(x.D.state().esd.tripped, false, 'taken back like with the toolbar button');
      act({ type: 'bypass', eq: 'desander', via: 'touch' }); assert.strictEqual(x.toast(), 'DS-101 is not in the rig-up');
      x.S.setRigup(app.toWin({ gauge: false })); app.flush(100); const g = JSON.stringify(x.D.state().gauge.tanks.map((t) => t.inlet)); act({ type: 'valve', eq: 'gauge', idx: 0, via: 'mouse' }); assert.strictEqual(x.toast(), 'XV-301A: T-301 is not in the rig-up'); assert.strictEqual(JSON.stringify(x.D.state().gauge.tanks.map((t) => t.inlet)), g);
      x.S.setRigup(app.toWin({ gauge: true, surge2: true })); x.S.setRigup(app.toWin({ surge: false })); app.flush(100); if (x.D.state().rigup.surge === false) { act({ type: 'valve', eq: 'surge', idx: 0, via: 'mouse' }); assert.strictEqual(x.toast(), 'XV-201A: T-201 is not in the rig-up'); act({ type: 'suction', eq: 'surge', idx: 0, via: 'mouse' }); assert.strictEqual(x.toast(), 'LCV-201 suction: T-201 is not in the rig-up'); } else assert.ok(false, 'T-201 did not leave the rig-up');
      assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH8 numbers follow the decimal mark of the app: a comma, no groups; nothing else changes; the words for a screen reader', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const L = app.win.WTS_live, I = L._internals, row = () => [L.fmtU(1.25, 'gasRate'), L.fmtU(10057.2, 'gor'), L.fmtU(12345.6, 'volume', 1), L.fmtU(-0.04, 'pressureG', 1), L.fmtParts(23.8, 'pressureG').v, I.lpCutTxt(0.05), L.fmtU(NaN, 'pressureG')];
      const pt = row(); assert.strictEqual(pt.slice(0, 5).join('|'), '1.25 MMSCFD|10,057 scf/STB|12,345.6 bbl|0.0 psig|23.8'); app.win.WTS_a11y.decimalComma(true); eq(assert, row(), pt.map((t, i) => (i === 6 ? t : t.replace(/,/g, '').replace('.', ',')))); app.win.WTS_a11y.decimalComma(false); eq(assert, row(), pt);
      classic3d(app); stand(app, 'fa', '2d'); const x = open(app); await app.flushAsync(300); x.S.setRigup(app.toWin({ gauge: false, desander: true })); x.S.tripESD('manual'); await app.flushAsync(11000); const t = app.el('wtsl_sr').textContent; assert.ok(/^Out of the rig-up: T-301.*\. With DS-101\. ESD tripped by hand, SDV-101 shut\. .*Separator .* psig/.test(t), t);
    }
  },
  {
    name: 'SVH9 2D pressed while 3D is loading: the 2D picture runs on at once and shows the ESD; the loading card stays out of its way; 3D is there when it is chosen again', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); let go; const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d', { mount: (el, o, h) => new app.win.Promise((r) => { go = () => r(h(el)); }) }), x = open(app, { mode: '3d' }); await app.flushAsync(400); assert.strictEqual(x.D.loop().loading, true); assert.ok(vis(app.el('wtsl_loading')));
      app.click(x.tb('mode2d')); await app.flushAsync(400); const n = A.last().frames.length; await app.flushAsync(400); eq(assert, [x.D.loop().loading, A.last().frames.length > n && n > 0, x.viz.hasAttribute('data-sheet')], [true, true, true]); x.S.tripESD('manual'); await app.flushAsync(300); assert.strictEqual(A.frame()[0].esd.tripped, true);
      assert.ok(require('fs').readFileSync(require('path').join(__dirname, '..', '38-wts-live.js'), 'utf8').indexOf('.wtsl-viz[data-sheet] .wtsl-loading{display:none}') > 0);
      go(); await app.flushAsync(400); assert.ok(/setPaused\(true\)/.test(B.log())); eq(assert, [B.last().frames.length, x.D.loop().mode], [0, '2d']); app.click(x.tb('mode3d')); await app.flushAsync(400); assert.ok(B.last().frames.length > 0 && B.opts.length === 1); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH10 a card and a tank box are never open together, whichever way the card is opened; the tiles of the status line and today\'s drawing have names of their own', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d'), x = open(app); await app.flushAsync(400); const act = (a) => { A.opts[0].onAction(app.toWin(a)); app.flush(30); }, both = () => [!!app.el('wtsl_vin'), !app.el('wtsl_card').hidden];
      act({ type: 'valve', eq: 'surge', idx: 0, via: 'touch' }); eq(assert, both(), [true, false]); act({ type: 'ckleg', eq: 'choke', leg: 'fixed', via: 'touch' }); eq(assert, both(), [false, true]); assert.ok(isFinite(app.el('wtsl_card').querySelector('.wtsl-cb').scrollTop)); act({ type: 'valve', eq: 'surge', idx: 0, via: 'touch' }); eq(assert, both(), [true, false]); A.opts[0].onPick('separator'); app.flush(30); eq(assert, both(), [false, true]);
      eq(assert, app.findAll('.wtsl-tile').map((t) => t.getAttribute('aria-label')), ['Time and speed', 'Pressures', 'Rates', 'Water', 'Tanks', 'Alarms'].map((t) => t + ': details')); assert.strictEqual(app.el('wts_cv').getAttribute('aria-label'), 'Drawing of the well test spread'); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH11 never two legends: a new picture brings its own, the Legend button works that one and the box of the page stays away; the sheet that has it at its foot switches the button off; today\'s pictures as before', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const own = (at) => { const l = { on: true, fixed: false }; return Object.assign(l, { caps: { options: [['section', 'Section'], ['legend', 'Legend in the picture', true]] }, mount: (el, o, h) => { const x = h(el), was = x.setOption; if (o.options.legend !== undefined) l.on = o.options.legend; x.legend = () => ({ mode: 'phase', stops: [], services: [], signs: [], shown: l.on || l.fixed, fixed: l.fixed }); x.setOption = (k, v) => { if (k === 'legend') l.on = v; return was(k, v); }; return app.win.Promise.resolve(x); } }); };
      const a = own(), b = own(), A = stand(app, 'fa', '2d', a), B = stand(app, 'ga', '3d', b), x = open(app, { mode: '3d', legend: true }), box = app.el('wtsl_legend'), btn = x.tb('legend'), now = () => [box.hidden, btn.getAttribute('aria-pressed'), btn.disabled]; await app.flushAsync(600);
      eq(assert, now(), [true, 'true', false]); B.log(); app.click(btn); eq(assert, [now(), B.log(), x.prefs().picOpt, x.prefs().legend], [[true, 'false', false], 'setOption(legend,false)', { legend: false }, true], 'the switch of the picture, not the one of the page');
      app.click(x.tb('viewmenu')); assert.ok(x.menu().indexOf('Section') > 0 && !x.menu().some((t) => /Legend/.test(t)), 'one switch for it, not two'); app.click(x.tb('viewmenu')); app.click(btn); eq(assert, now(), [true, 'true', false]);
      a.fixed = true; app.click(x.tb('mode2d')); await app.flushAsync(400); eq(assert, now(), [true, 'true', true]); assert.ok(/at the foot/.test(btn.getAttribute('title'))); A.log(); app.click(btn); assert.strictEqual(A.log(), ''); a.fixed = false; await app.flushAsync(600); eq(assert, [now()[2], btn.getAttribute('title')], [false, 'Legend']);
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); await app.flushAsync(400); eq(assert, now(), [false, 'true', false]); app.click(btn); eq(assert, [now(), x.prefs().legend], [[true, 'false', false], false]); app.click(btn); eq(assert, now(), [false, 'true', false]); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH12 room for a new picture: taller from 769 px on, today\'s heights for today\'s pictures, on a phone and in full screen; what comes and goes stands in the band above it, one message at a time, an open menu above all of it; it ends above the trends', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const css = src(), NEW = '.wtsl-viz[data-pic]:not([data-pic^=classic])'; assert.ok(css.indexOf('@media (min-width:769px){' + NEW + ':not(.is-max){height:clamp(560px,calc(100vh - 84px - var(--wts-it,0px) - var(--wts-ib,0px)),900px)}') > 0, 'the taller box'); assert.strictEqual(css.split('100vh - 84px').length, 2, 'and nowhere else');
      ['.wtsl-alarm{left:10px;transform:none', '.wtsl-toasts{left:auto;right:10px;bottom:auto', '.wtsl-trends{left:10px;grid-template-columns:repeat(4,'].forEach((r) => assert.ok(css.indexOf(NEW + ':not([data-bp=sm]) ' + r) > 0, r)); assert.ok(css.indexOf('.wtsl-viz[data-menu] .wtsl-toasts{z-index:19}.wtsl-viz[data-menu] .wtsl-notice{z-index:19}') > 0 && /\.wtsl-menu,\.wtsl-pop\{position:absolute;z-index:20;/.test(css), 'an open menu lies above the messages');
      classic3d(app); const A = stand(app, 'fa', '2d'), x = open(app), I = A.opts, ins = () => { const f = A.last().ins; return f && f.bottom; }; await app.flushAsync(300); const own = A.last().setInsets; A.last().setInsets = function (i) { A.last().ins = i; return own.apply(this, arguments); };
      const tr = app.el('wtsl_trends'); Object.defineProperty(tr, 'offsetHeight', { configurable: true, get: () => 70 }); app.click(x.tb('trends')); const more = ins(); app.click(x.tb('trends')); assert.strictEqual(more - ins(), 74, 'the height of the trends and a gap'); eq(assert, [I.length, tr.hidden], [1, true]);
      const say = () => { x.D.handle2() && I[0].onAction(app.toWin({ type: 'bypass', eq: 'desander', via: 'touch' })); app.flush(20); }; say(); say(); say(); assert.strictEqual(app.findAll('.wtsl-toast').length, 1, 'the newest message only'); assert.strictEqual(x.viz.hasAttribute('data-paused'), false); x.S.pause(); await app.flushAsync(400); assert.strictEqual(x.viz.hasAttribute('data-paused'), true); x.S.play(); await app.flushAsync(400); assert.strictEqual(x.viz.hasAttribute('data-paused'), false);
      const trip = async () => { app.flush(6000); x.S.tripESD('manual'); await app.flushAsync(400); const a = app.findAll('.wtsl-alarm')[0], r = [a.hidden, /ESD CLOSED/.test(a.textContent), app.findAll('.wtsl-toast').length, x.viz.hasAttribute('data-share')]; x.S.resetESD(); await app.flushAsync(400); return r; };
      eq(assert, await trip(), [false, true, 0, false], 'the alarm line tells of the trip, no second message beside it'); x.S.tripESD('manual'); await app.flushAsync(300); say(); await app.flushAsync(300); assert.strictEqual(x.viz.hasAttribute('data-share'), true, 'another message shares the band with it'); x.S.resetESD(); await app.flushAsync(6000);
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); await app.flushAsync(400); assert.ok(app.el('wtsl_trends').classList.contains('inflow'), 'today\'s drawing keeps its strip'); eq(assert, (await trip()).slice(0, 3), [false, true, 1], 'and its message'); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH13 numbers of the status line: 9.998 reads 10.0 as in the pictures, the plain texts of the app stay as they are; a speed that is nearly reached is not "×1 → ×1"', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const L = app.win.WTS_live; classic3d(app); const x = open(app, NONE); await app.flushAsync(400); const st = x.D.state(), hud = () => app.el('wtsl_hud').textContent, keep = st.rates.gas_mmscfd; assert.ok(keep > 0);
      const show = (v) => { const s = JSON.parse(JSON.stringify(st)); s.rates.gas_mmscfd = v; x.D.hud(app.toWin(s)); return hud(); }; assert.ok(/10\.0(?!\d)/.test(show(9.998)) && !/10\.00/.test(hud()), hud()); assert.ok(/9\.99/.test(show(9.99)) && /0\.52/.test(show(0.52)) && /12\.3/.test(show(12.34)), hud()); assert.strictEqual(L.fmtU(9.998, 'gasRate'), '10.00 MMSCFD', 'cards and reports as in 6.2.2');
      const lag = (sp, a) => { const l = L.speedLagOf(app.toWin({ running: true, speed: sp, health: { speedLag: true, achievedSpeed: a } })); return l && l.txt + '|' + l.msg.replace(/^.*?×(\S+): .*?×(\S+) .*$/, '$1 $2'); }; eq(assert, [lag(1, 0.62), lag(10, 9.96), lag(60, 43.7), lag(600, 0)], ['0.6|1 0.6', '10|10 10', '44|60 44', '0|600 0']); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH14 the toolbar takes a second row only when nothing else helps: words, then the chip LIVE 2D go in the 2D view, below 1000 px the buttons move closer together; on a phone the trends stand two by two at the foot, uncut, and the picture keeps its height, also below a notice', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); stand(app, 'fa', '2d'); stand(app, 'ga', '3d', { mount: () => app.win.Promise.reject(coded('no-webgl')) }); const x = open(app); await app.flushAsync(300); const tb = app.el('wtsl_tb'), W = app.win, gcs = W.getComputedStyle; let need = '', w = 1200; W.getComputedStyle = (e) => (e === tb ? { minHeight: '40px' } : gcs ? gcs.call(W, e) : {});
      // one row as soon as the box has the marks in `need`
      Object.defineProperty(tb, 'offsetHeight', { configurable: true, get: () => (need === 'never' || !(need === '' || (need === 'short' ? x.viz.hasAttribute('data-short') || x.viz.hasAttribute('data-tight') : +x.viz.getAttribute('data-tight') >= +need)) ? 76 : 40) }); Object.defineProperty(x.viz, 'clientWidth', { configurable: true, get: () => w });
      const at = (width, n) => { w = width; need = n; app.click(x.tb('trends')); app.click(x.tb('trends')); return [x.viz.getAttribute('data-bp'), x.viz.hasAttribute('data-short'), x.viz.getAttribute('data-tight')].join(); }, size = (width) => { w = width; app.click(x.tb('max')); app.flush(100); app.click(x.tb('max')); app.flush(100); };
      size(1200); eq(assert, ['', 'short', '1', '2'].map((n) => at(1200, n)), ['lg,false,', 'lg,true,', 'lg,false,1', 'lg,false,2']); size(900); eq(assert, ['', '1', 'never'].map((n) => at(900, n)), ['md,false,', 'md,false,1', 'md,false,'], 'closer together where that is enough'); size(380); eq(assert, [at(380, '1'), at(380, 'never')], ['sm,false,1', 'sm,false,']); need = '';
      const css = src(); assert.ok(css.indexOf(".wtsl-viz[data-tight=\"2\"] .wtsl-brand{display:none}") > 0 && css.indexOf('.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]):not(.is-max) .wtsl-stage{height:calc(clamp(320px,58vh,480px) + var(--trh,0px))}') > 0); [' .wtsl-trends{grid-template-columns:repeat(2,minmax(0,1fr))}', ' .wtsl-tr .l span{display:block}'].forEach((r) => assert.ok(css.indexOf('.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic])' + r) > 0, r)); assert.ok(css.indexOf('.wtsl-viz[data-bp=sm][data-pic]:not([data-pic^=classic]):not([data-sheet]) .wtsl-toasts{top:10px;bottom:auto}') > 0, 'a message on a phone: over the sky of the 3D picture, over the foot of the sheet');
      const tr = app.el('wtsl_trends'), extra = () => x.viz.style.getPropertyValue('--trh'); Object.defineProperty(tr, 'offsetHeight', { configurable: true, get: () => 72 }); app.click(x.tb('trends')); assert.strictEqual(extra(), '76px'); app.click(x.tb('trends')); assert.strictEqual(extra(), '0px');
      const no = app.el('wtsl_notice'), at2 = () => { let t = null; x.D.handle2().setInsets = (i) => { t = i.top; }; app.click(x.tb('trends')); app.click(x.tb('trends')); return t; }, free = at2(); Object.defineProperty(no, 'offsetHeight', { configurable: true, get: () => 44 }); app.click(x.tb('mode3d')); await app.flushAsync(600);
      eq(assert, [x.D.loop().mode, vis(no), extra(), at2() - free], ['2d', true, '50px', 50], 'the sheet begins below the notice'); app.click(no.querySelector('[data-act="notice-close"]')); eq(assert, [extra(), at2()], ['0px', free]); W.getComputedStyle = gcs; assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH15 ten changes of the picture leave one picture, one loop and no timer more than before', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const log = []; classic3d(app, log); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), x = open(app, { mode: '3d' }); await app.flushAsync(6000); const t0 = app.pendingTimers(); let i;
      for (i = 0; i < 10; i++) { app.click(x.tb('viewmenu')); app.click(x.item('picture', i % 2 ? 'ga' : 'classic3d')); await app.flushAsync(300); } await app.flushAsync(6000); eq(assert, [B.handles.length, B.handles.filter((h) => !h.disposed).length, log.length, app.findAll('.wsv').length, app.pendingTimers()], [6, 1, 5, 1, t0]);
      app.click(x.tb('mode2d')); await app.flushAsync(300); for (i = 0; i < 10; i++) { app.click(x.tb('viewmenu')); app.click(x.item('picture', i % 2 ? 'fa' : 'classic2d')); await app.flushAsync(300); } await app.flushAsync(6000); eq(assert, [A.handles.length, A.handles.filter((h) => !h.disposed).length, app.findAll('.wsv').length, app.pendingTimers()], [6, 1, 2, t0]);
      const f = A.last().frames.length; await app.flushAsync(1000); const n = A.last().frames.length - f; assert.ok(n > 0 && n < 70, n + ' frames in a second: one loop'); app.hook.nav('home'); app.flush(3000); eq(assert, [app.pendingTimers(), app.findAll('.wsv').length, app.consoleErrors().length], [0, 0, 0]);
    }
  }
];
