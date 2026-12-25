// The simulator page and the pictures behind the door (38-wts-live.js; contract 1.4 to 1.9, 2.11): which picture stands, menus and keys from what
// it can do, both handles told, every way to fail, the finger rule and the questions, today's drawing never under a new sheet.
'use strict';
const { stand, coded, classic3d } = require('./_simview-stand.js');
const K = require('./_wts-frame.js');
const WP = 'SIMVIEW', eq = (a, x, y, m) => a.strictEqual(JSON.stringify(x), JSON.stringify(y), m);
const vis = (e) => !!e && !e.hidden && e.getAttribute('style') !== 'display:none';
function open(app, prefs) {
  app.storage.setItem('h2viz3d_prefs', JSON.stringify(Object.assign({ mode: '2d', speed: 1, picTest: true, pic2d: 'fa', pic3d: 'ga' }, prefs || {})));
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(500);
  const c = app.win.WTS_live._internals.ctl(); return { c, D: c._debug, viz: app.el('wts_viz'), tb: (a) => app.el('wtsl_tb').querySelector('[data-act="' + a + '"]'), S: app.win.WTS_live.getSim(),
    // the rows of View ▾: the picture's own part, up to "Readings"; a tick as *
    menu: () => { const p = K.panel(app, 'view'), out = []; for (const e of p.children) { if (e.classList.contains('wts-h')) { if (e.textContent === 'Readings') break; continue; } out.push(e.firstChild.textContent.replace(/^✓ /, '') + (e.getAttribute('aria-checked') === 'true' ? '*' : '')); } return out; },
    heads: () => Array.from(K.panel(app, 'view').querySelectorAll('.wts-h')).map((e) => e.textContent),
    item: (a, v) => K.row(app, 'view', a, v), toast: () => K.refused(app) || K.said(app),
    key: (k) => app.key ? app.key(app.document, k) : app.document.dispatchEvent(new app.win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), prefs: () => JSON.parse(app.storage.getItem('h2viz3d_prefs')) };
}
module.exports = [
  {
    name: 'SVH1 nobody sees a picture that is not ready: today\'s views, no Picture rows, the same menus; its choice and switches survive reading and writing', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      ['cad', 'pid'].forEach((id) => { app.win.WTS_simView.def(id).ready = false; });                      // both are ready since 6.4
      const log = []; classic3d(app, log); const A = stand(app, 'fa', '2d'); stand(app, 'ga', '3d'); const L = app.win.WTS_live;
      const x = open(app, { mode: '3d', picTest: false, picOpt: { section: true, n: 2, bad: { a: 1 }, 'no-key': 1, long: 'x'.repeat(50) }, pic2d: 'fa' }); await app.flushAsync(600);
      eq(assert, [x.D.pic('3d'), x.D.pic('2d'), log, L.picture('3d'), L.picture('2d'), x.viz.getAttribute('data-pic')], ['classic3d', 'classic2d', ['classic3d'], 'classic3d', 'classic2d', 'classic3d']);
      app.click(x.tb('viewmenu')); eq(assert, x.menu(), ['Overview', 'Wellhead & Choke', 'Separator', 'Tanks', 'Flare', 'Process', 'Auto-rotate', 'Phase*', 'Pressure', 'Temperature', 'Erosion', 'All*', 'Equipment', 'Off', 'Auto*', 'High', 'Medium', 'Low']); app.click(x.tb('viewmenu'));
      K.pic(app, '2d'); await app.flushAsync(300); K.open(app, 'view'); eq(assert, [x.viz.hasAttribute('data-sheet'), x.menu(), x.heads(), A.opts.length, x.D.handle2()], [false, [], ['Readings', 'More'], 0, null]); app.click(x.tb('viewmenu'));
      const p = x.prefs(); eq(assert, [p.pic2d, p.pic3d, p.picTest, p.picOpt], ['fa', 'ga', false, { section: true, n: 2 }]);
      app.storage.setItem('h2viz3d_prefs', '{"pic3d":"No Good","pic2d":7,"picTest":"yes","picOpt":[1]}'); const q = L._internals.readPrefs(); eq(assert, [q.pic3d, q.pic2d, q.picTest, q.picOpt], ['cad', 'pid', false, null]);
      assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH2 a new 2D picture: its box, options and life; the drawing of today and its rules stay out; both handles hear of a card, units, full screen and the end', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), x = open(app, { picOpt: { section: true } }); await app.flushAsync(400); const o = A.opts[0], W = app.win;
      eq(assert, [A.els, o.host, typeof o.onPick, typeof o.onAction, o.options, o.getState() === x.D.state(), o.units.system, x.viz.hasAttribute('data-sheet'), x.viz.getAttribute('data-pic')], [['wtsl_sheet'], 'sim', 'function', 'function', { section: true }, true, 'imperial', true, 'fa']);
      const n = app.canvasTexts('wts_cv').length; await app.flushAsync(1500); assert.strictEqual(app.canvasTexts('wts_cv').length, n, 'nothing painted on the hidden canvas'); assert.ok(A.last().frames.length > 5 && A.frame()[0] === x.D.state() && A.frame()[2] === null); assert.ok(app.el('wtsl_trends').hidden, 'no strip under a new sheet');
      assert.ok(/setInteraction\(obj\) setPaused\(false\)/.test(A.log())); K.pic(app, '3d'); await app.flushAsync(500); assert.ok(/setPaused\(true\)/.test(A.log())); assert.strictEqual(A.last().disposed, false, 'kept'); assert.ok(B.last() && B.els[0] === 'wtsl_view3d');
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
      app.click(x.tb('viewmenu')); eq(assert, x.menu().filter((t) => t !== 'P&ID'), ['Overview', 'Tank side', 'Zoom in', 'Zoom out', 'Fit the whole spread', 'Section', 'Sheet A*', 'Classic 2D', 'All*', 'Off']); eq(assert, x.heads(), ['Views', 'Picture', 'Labels', 'Readings', 'More'], 'no Colour by, no Quality: one entry each');
      app.click(x.item('zoom', '1.25')); app.click(x.item('zoom', '1.25')); app.click(x.item('fit')); if (!K.isOpen(app, 'view')) app.click(x.tb('viewmenu')); app.click(x.item('picopt', 'section')); assert.strictEqual(A.log(), 'zoomBy(1.25) zoomBy(1.25) fit() setOption(section,true)'); assert.strictEqual(x.prefs().picOpt.section, true);
      assert.ok(x.menu().indexOf('Section*') > 0, 'stays open, ticked'); app.click(x.tb('viewmenu')); ['3', '1', 'h', '+', '-', 'l', 'o'].forEach((k) => x.key(k)); assert.strictEqual(A.log(), 'view(tanks) view(overview) zoomBy(1.25) zoomBy(0.8) setLabels(off)', 'key 1 and O: the picture has no such view and does not turn');
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); await app.flushAsync(300); eq(assert, [A.last().disposed, x.D.pic('2d'), x.prefs().pic2d, x.viz.hasAttribute('data-sheet'), app.canvasTexts('wts_cv').length > 0], [true, 'classic2d', 'classic2d', false, true]);
      app.click(x.tb('viewmenu')); eq(assert, x.menu().filter((t) => t !== 'P&ID'), ['Sheet A', 'Classic 2D*']); app.click(x.item('picture', 'fa')); await app.flushAsync(300); eq(assert, [A.handles.length, x.viz.getAttribute('data-pic'), app.win.WTS_live.picture('2d')], [2, 'fa', 'fa']); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH4 legend: what the picture names, its own words for the ends of the scale; today\'s fixed list with today\'s pictures', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); stand(app, 'fa', '2d', { legend: { mode: 'pressure', min: 0, max: 3000, unit: 'psig', minText: '0 psig', maxText: '3,000 psig', stops: [{ t: 0, color: '#111111' }, { t: 1, color: '#222222' }], services: [{ label: 'Well <b>', color: '#abcdef' }], signs: [{ label: 'Dark valve: shut', sign: 'dark' }] } });
      const x = open(app, { legend: true }); await app.flushAsync(1500); const t = app.el('wtsl_legend'), h = t.innerHTML; assert.ok(/Lines/.test(t.textContent) && /Well <b>/.test(t.textContent) && !/<b>/.test(h.replace(/&lt;b&gt;/g, '')) && /Dark valve: shut/.test(t.textContent) && /3,000 psig/.test(t.textContent) && !/Emulsion/.test(t.textContent), t.textContent);
      app.click(x.tb('viewmenu')); app.click(x.item('picture', 'classic2d')); await app.flushAsync(1500); assert.ok(/Emulsion/.test(t.textContent) && !/Lines/.test(t.textContent)); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH5 what fails: incomplete = today\'s picture of the same kind; a 2D picture that cannot be built or breaks = today\'s drawing without a notice; 3D = 2D with a notice, Retry only where it helps', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const log = []; classic3d(app, log); let how = 'short'; const A = stand(app, 'fa', '2d', { mount: (el, o, h) => { if (how === 'build') return app.win.Promise.reject(coded('build')); return app.win.Promise.resolve(h(el)); } });
      const B = stand(app, 'ga', '3d', { mount: (el, o, h) => { const x = h(el); if (how === 'short') delete x.fit; if (how === 'offline') { x.dispose(); return app.win.Promise.reject(coded('offline')); } if (how === 'no-webgl') return app.win.Promise.reject(coded('no-webgl')); return app.win.Promise.resolve(x); } });
      let x = open(app, { mode: '3d' }); await app.flushAsync(600); eq(assert, [log, x.D.pic('3d'), x.D.loop().mode, vis(app.el('wtsl_notice')), x.prefs().pic3d, B.last().disposed], [['classic3d'], 'classic3d', '3d', false, 'ga', true]); assert.ok(app.consoleErrors().some((l) => /"ga" is not complete: fit/.test(l.text || JSON.stringify(l))));
      app.hook.nav('home'); app.flush(500); how = 'build'; x = open(app); await app.flushAsync(400); eq(assert, [x.D.pic('2d'), x.D.handle2(), vis(app.el('wtsl_notice')), x.prefs().pic2d], ['classic2d', null, false, 'fa']); assert.ok(app.canvasTexts('wts_cv').length > 0);
      app.hook.nav('home'); app.flush(500); how = 'ok'; x = open(app); await app.flushAsync(400); assert.strictEqual(x.D.pic('2d'), 'fa', 'forgotten with the page'); A.opts[A.opts.length - 1].onError(coded('build'), true); app.flush(100); eq(assert, [A.last().disposed, x.D.pic('2d'), x.viz.hasAttribute('data-sheet')], [true, 'classic2d', false]);
      for (const c of ['offline', 'no-webgl']) { app.hook.nav('home'); app.flush(500); how = c; x = open(app, { mode: '3d' }); await app.flushAsync(600); eq(assert, [x.D.loop().mode, x.D.pic('2d'), !!x.D.handle2(), vis(app.el('wtsl_notice')), !!app.el('wtsl_notice').querySelector('[data-act="retry"]')], ['2d', 'fa', true, true, c === 'offline'], c); }
      how = 'ok'; app.hook.nav('home'); app.flush(500); x = open(app, { mode: '3d' }); await app.flushAsync(600); B.opts[B.opts.length - 1].onStats({ quality: 'low' }); app.flush(6000); B.opts[B.opts.length - 1].onStats({ quality: 'low' }); assert.ok(!app.findAll('.wtsl-toast,.wtsl-msg').some((t) => /running slowly/.test(t.textContent)), 'no frame rate = nothing to say');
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
      K.pic(app, '2d'); await app.flushAsync(400); const n = A.last().frames.length; await app.flushAsync(400); eq(assert, [x.D.loop().loading, A.last().frames.length > n && n > 0, x.viz.hasAttribute('data-sheet')], [true, true, true]); x.S.tripESD('manual'); await app.flushAsync(300); assert.strictEqual(A.frame()[0].esd.tripped, true);
      assert.ok(require('fs').readFileSync(require('path').join(__dirname, '..', '38-wts-live.js'), 'utf8').indexOf('.wtsl-viz[data-sheet] .wtsl-loading{display:none}') > 0);
      go(); await app.flushAsync(400); assert.ok(/setPaused\(true\)/.test(B.log())); eq(assert, [B.last().frames.length, x.D.loop().mode], [0, '2d']); K.pic(app, '3d'); await app.flushAsync(400); assert.ok(B.last().frames.length > 0 && B.opts.length === 1); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVH10 a card and a tank box are never open together, whichever way the card is opened; the readings and today\'s drawing have names of their own', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d'), x = open(app); await app.flushAsync(400); const act = (a) => { A.opts[0].onAction(app.toWin(a)); app.flush(30); }, both = () => [!!app.el('wtsl_vin'), !app.el('wtsl_card').hidden];
      act({ type: 'valve', eq: 'surge', idx: 0, via: 'touch' }); eq(assert, both(), [true, false]); act({ type: 'ckleg', eq: 'choke', leg: 'fixed', via: 'touch' }); eq(assert, both(), [false, true]); assert.ok(isFinite(app.el('wtsl_card').querySelector('.wtsl-cb').scrollTop)); act({ type: 'valve', eq: 'surge', idx: 0, via: 'touch' }); eq(assert, both(), [true, false]); A.opts[0].onPick('separator'); app.flush(30); eq(assert, both(), [false, true]);
      const names = app.findAll('#wtsl_hud [data-act="tile"]').map((t) => t.getAttribute('aria-label')); assert.ok(names.length >= 5 && names.every((t) => t && t.length > 3), names.join('|')); assert.ok(app.findAll('#wts_strip .wts-now').every((t) => t.getAttribute('aria-hidden') === 'true' && t.tabIndex === -1), 'readings of the strip: View ▾ Readings and the status line are the way by key'); assert.strictEqual(app.el('wts_cv').getAttribute('aria-label'), 'Drawing of the well test spread'); assert.strictEqual(app.consoleErrors().length, 0);
    }
  }
];
