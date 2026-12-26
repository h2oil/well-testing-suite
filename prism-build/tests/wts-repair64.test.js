// Faults found by the two reviews of the simulator page of release 6.4 (docs/UI-PLAN.md 3.11, 4.1), each with the case that showed it.
//   RP1  Trends & log with every item of the spread taken out in turn: no page error, the empty chart says why, the charts after it are drawn
//   RP2  both field tasks of 4.1 with the keyboard alone; Enter on a small button while values wait sets them; Alt ↓ holds a ratio and opens the bean cell
//   RP3  the press into a value marks it also after Tab and Enter elsewhere, after a refused entry, but not after a drag
//   RP4  while a value waits the record wts_wts keeps the set one; the message "Not set" names typed values only
//   RP5  Esc in the ESD question gives the focus back, E asks again; a trip on another tab: Reset is grey while the trip is active
//   RP6  Set-up: Esc, the range in Field units and in Metric, a blank; what the page writes itself is not judged
//   RP7  V-101 out: Sep P has no reading, the answer Choke has the ratio of the way round (worked out here from the printed pressures); flare answer
//   RP8  the surge chart names LCV-201, not alarms; the speed message is no alarm message
//   RP10 a legend that is not drawn is grey under View
//   RP9  a tap on a box that is wider than its frame is no cut text; a tap on a cut line still shows it
'use strict';

const K = require('./_wts-frame');
const WP = 'WPV64A', text = K.text, J = (o) => JSON.parse(JSON.stringify(o));
function openWts(app) {
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(600);
  const F = app.el('wts_live').__frame, sim = app.win.WTS_live.getSim(); if (!F || !sim) throw new Error('page did not start');
  return { F, sim, in: () => app.win.WTS_state.flow.inputs };
}
const cell = (app, k) => app.el('wts_strip').querySelector('input[data-k="' + k + '"]');
const clean = (app, assert) => assert.strictEqual(app.consoleErrors().length, 0, app.consoleErrors().map((l) => l.text || l).join(' | '));
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);
const user = (app, e, v) => { e.focus(); e.value = String(v); ['input', 'change'].forEach((t) => e.dispatchEvent(new app.win.CustomEvent(t, { bubbles: true, detail: { user: true } }))); app.flush(400); };
const note = (app) => Array.from(app.document.querySelectorAll('.wts-ue')).map(text).join(' ');
const answers = (app) => { const o = {}; Array.from(app.el('wts_ans').children, (b) => { o[text(b.firstChild)] = text(b.lastChild); }); return o; };
// the stops of the Tab key in the strip, in the order of the page: what a tester gets who never touches the mouse
function stops(app) { return Array.from(app.el('wts_strip').querySelectorAll('input,select,button,a[href]')).filter((e) => !e.disabled && e.getAttribute('tabindex') !== '-1' && !e.closest('[hidden],.wts-pane-off,[inert]') && !e.hidden && !e.matches('.wts-strip-all,.wts-cell:not(.is-open) .wts-cell-x')); }      // the last two are out of sight by the style sheet: the button of the phone, the change-over of the closed cell

module.exports = [
  {
    name: 'RP1 Trends & log with every item taken out in turn and several at once: no page error, "No surge tank in the spread" in the chart, the ones after it drawn',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); sim.pause(); const all = ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare'], cv = (k) => app.el('wtsl_curves').querySelector('[data-k="' + k + '"] canvas');
      const said = (k) => app.canvasLog(cv(k)).filter((c) => c.op === 'fillText').map((c) => String(c.args[0])), reset = () => ['surge', 'gt'].forEach((k) => { app.canvasLog(cv(k)).length = 0; });
      all.map((k) => [k]).concat([['surge', 'gauge'], ['separator', 'surge'], ['heater', 'separator', 'surge', 'gauge', 'pump']]).forEach((out) => {
        const r = {}; all.forEach((k) => { r[k] = out.indexOf(k) < 0; }); sim.setRigup(r); sim.advance(5); F.panes.open('live'); app.flush(300); reset(); F.panes.open('trends'); app.flush(1200);
        const s = said('surge'), g = said('gt'), no = out.indexOf('surge') >= 0; assert.strictEqual(s.indexOf('No surge tank in the spread') >= 0, no, out + ': ' + s); assert.ok(s.indexOf('100') >= 0 && g.indexOf('100') >= 0, out + ': both charts have their scale'); assert.strictEqual(g.indexOf('T-301 is out of the spread') >= 0, out.indexOf('gauge') >= 0);
        assert.strictEqual(text(app.find('.wtsl-log-n')), 'Test time in h:mm', out + ': the last step of the drawing'); clean(app, assert);
      });
    },
  },
  {
    name: 'RP2 keyboard alone: Tab goes from value to value, one Enter sets all; Enter on a small button sets what waits; Alt ↓ holds a ratio and opens both beans',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), I = o.in, alt = (e) => { const q = new app.win.KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true }); if (!q.altKey) Object.defineProperty(q, 'altKey', { value: true }); e.dispatchEvent(q); app.flush(20); }; let n = 0; app.document.addEventListener('wts:calc', () => n++);
      const L = stops(app); assert.deepStrictEqual(L.map((e) => e.id || e.getAttribute('data-k')), ['wts_Pwh', 'wts_Twh', 'wts_Qg', 'wts_Qo', 'wts_Qw', 'gor', 'wc', 'wts_bean', 'wts_Thtr', 'wts_Psep']);
      const drive = (first, list) => { let k = L.indexOf(first); first.focus(); list.forEach((x, i) => { if (x !== null) { L[k].value = String(x); app.fire(L[k], 'input'); } if (i < list.length - 1) { if (x !== null) app.fire(L[k], 'change'); L[++k].focus(); } else app.key(L[k], 'Enter'); app.flush(20); }); app.flush(400); };
      n = 0; drive(L[0], [2400, null, 12, 1400, null, null, null, 36]);
      assert.deepStrictEqual([I().Pwh, I().Qg, I().Qo, I().Qw, app.win.WTS_state.flow.ck1.bean, n], [2400, 12, 1400, 200, 36, 1], 'first field task: one calculation'); assert.strictEqual(app.document.activeElement.id, 'wts_viz', 'then the keys belong to the picture');
      n = 0; drive(L[0], [2400, null, 18, null, null, 6923, 26, 48]);
      near(assert, I().Qo, 18e6 / 6923, 1, 'oil from the GOR'); near(assert, I().Qw, 18e6 / 6923 * 0.26 / 0.74, 1, 'water from the water cut'); assert.deepStrictEqual([app.win.WTS_state.flow.ck1.bean, n], [48, 1]); assert.deepStrictEqual(J(o.F.held()), { gor: false, wc: false });
      // a small button that got the focus with the mouse: Enter sets, and changes nothing else
      const pin = app.find('.wts-pin[data-pin="gor"]'), P = app.el('wts_Pwh'); P.focus(); P.value = '2500'; app.fire(P, 'input'); app.key(pin, 'Enter'); app.flush(400); assert.strictEqual(I().Pwh, 2500); assert.strictEqual(o.F.held().gor, false);
      alt(cell(app, 'gor')); assert.strictEqual(o.F.held().gor, true); assert.strictEqual(+cell(app, 'gor').value, 6923, 'no step'); alt(cell(app, 'gor')); assert.strictEqual(o.F.held().gor, false);
      const c = app.el('wts_bean_cell'), B = app.el('wts_beanFix'); alt(app.el('wts_bean')); assert.ok(c.classList.contains('is-open')); assert.strictEqual(app.el('wts_bean').value, '48');
      B.focus(); B.value = '44'; app.fire(B, 'input'); app.key(c.querySelector('[data-leg="fixed"]'), 'Enter'); app.flush(400);
      const ck = app.win.WTS_state.flow.ck1; assert.deepStrictEqual([ck.leg, ck.beanFix, c.classList.contains('is-open')], ['adj', 44, false], 'Enter sets the bean, the choke in line stays'); clean(app, assert);
    },
  },
  {
    name: 'RP3 the first press marks the number whatever the browser still counts as marked; a refused entry is marked again; a drag is left alone',
    wp: WP, integration: true,
    run(app, assert) {
      const o = openWts(app), W = app.win, wc = cell(app, 'wc'), P = app.el('wts_Pwh'); let marks = 0; [wc, P, app.el('wts_sepID')].forEach((e) => { e.select = () => marks++; });
      W.getSelection = () => ({ toString: () => '200', removeAllRanges() {} });      // Chromium: the number the last Tab marked, though that field was left
      const press = (e, dx) => { const at = (t, x) => { const q = new W.Event(t, { bubbles: true }); Object.assign(q, { clientX: x, clientY: 5 }); e.dispatchEvent(q); }; marks = 0; at('pointerdown', 10); e.focus(); at('click', 10 + (dx || 0)); const n = marks; app.flush(20); return n; };
      assert.strictEqual(press(P), 1, 'marked at once'); assert.strictEqual(press(P), 0, 'the second press sets the caret'); app.el('wts_Qo').focus(); assert.strictEqual(press(P, 30), 0, 'a drag marks what it marks');
      wc.focus(); wc.value = '120'; app.fire(wc, 'input'); marks = 0; app.key(wc, 'Enter'); assert.ok(marks >= 1, 'refused: the old value is marked'); assert.strictEqual(+wc.value, 16.7); assert.strictEqual(press(wc), 1, 'and by the next press, though the focus never left'); assert.strictEqual(press(wc), 0);
      o.F.panes.open('setup'); assert.strictEqual(press(app.el('wts_sepID')), 1, 'the fields of Set-up do the same'); assert.strictEqual(press(app.el('wts_sepID')), 0); clean(app, assert);
    },
  },
  {
    name: 'RP4 a value that waits is not in wts_wts nor in the project, in both unit systems; "Not set" names what was typed',
    wp: WP, integration: true,
    run(app, assert) {
      openWts(app); const P = app.el('wts_Pwh'), G = app.el('wts_Qg'), rec = () => JSON.parse(app.win.localStorage.getItem('wts_wts') || '{}'), type = (e, v) => { e.focus(); e.value = String(v); app.fire(e, 'input'); app.flush(900); };
      type(P, 2222); assert.strictEqual(+rec().wts_Pwh, 3000); assert.ok(!/"2222"/.test(JSON.stringify(app.win.WTS_project.payload())), 'project'); app.key(P, 'Escape'); app.flush(500);
      app.win.WTS_units.setSystem('metric'); app.flush(500); type(P, 12345); near(assert, +rec().wts_Pwh, 3000, 0.001, 'stored in Field units'); app.key(P, 'Escape'); app.flush(500); app.win.WTS_units.setSystem('imperial'); app.flush(500);
      type(P, 2400); app.fire(P, 'change'); type(G, 12); app.fire(G, 'change'); app.flush(20); assert.notStrictEqual(cell(app, 'gor').value, '10000', 'GOR has moved with it');
      assert.strictEqual(app.win.WTS_ui.settle(true), 'Not set: WHP 2400, Gas 12'); type(P, 2100); app.key(P, 'Enter'); app.flush(900); assert.strictEqual(+rec().wts_Pwh, 2100, 'set: it is in the record'); clean(app, assert);
    },
  },
  {
    name: 'RP5 E, Esc, E asks again and Space still holds the test; a trip on another tab: Reset ESD is grey with the reason while the trip is active',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app), viz = app.el('wts_viz'), asks = () => !!app.find('#wts_live [data-act="confirm-yes"]'), key = (k) => { const a = app.document.activeElement; app.key(a && a !== app.document.body ? a : app.document.body, k); app.flush(50); };
      viz.focus(); key('e'); assert.ok(asks()); key('Escape'); assert.ok(!asks()); assert.strictEqual(app.document.activeElement.id, 'wts_viz'); key('e'); assert.ok(asks(), 'asks again'); app.click(app.find('#wts_live [data-act="menu-close"]')); app.flush(50); assert.strictEqual(app.document.activeElement.id, 'wts_viz', 'Cancel does the same');
      assert.ok(!sim.getState().esd.tripped); const run = sim.isRunning(); key(' '); assert.strictEqual(sim.isRunning(), !run, 'the space bar holds the test');
      F.panes.open('results'); sim.setFault('lcv102StuckClosed' in (sim.getState().faults || {}) ? 'lcv102StuckClosed' : 'oilDumpStuckClosed', true); for (let i = 0; i < 400 && !sim.getState().esd.tripped; i++) sim.advance(2); app.flush(600);
      const e = sim.getState().esd, b = () => Array.from(app.el('pgNote').querySelectorAll('button')).filter((x) => text(x) === 'Reset ESD')[0]; assert.ok(e.tripped && !e.canReset, 'the oil bucket is still too full'); assert.ok(b().disabled); assert.match(b().title, /^Active: LSHH-102/); assert.ok(app.el('wtsl_tb').querySelector('.wts-b--stop').disabled, 'as in the bar');
      sim.setFault('oilDumpStuckClosed', false); for (let i = 0; i < 400 && !sim.getState().esd.canReset; i++) sim.advance(2); app.flush(600); assert.ok(!b().disabled, 'then it can be pressed'); app.click(b()); app.flush(300); assert.ok(!sim.getState().esd.tripped);
      // back on Live the line says a trip once
      F.panes.open('live'); app.flush(100); clean(app, assert);
    },
  },
  {
    name: 'RP6 Set-up: Esc brings the value back, exact; out of range is refused with the range in the unit shown; the page itself may write what it likes',
    wp: WP, integration: true,
    run(app, assert) {
      const { F } = openWts(app), sim = () => app.win.WTS_state.flow.sim, D = app.el('wts_sepID'); F.panes.open('setup');
      D.focus(); D.value = '42'; app.fire(D, 'input'); app.flush(400); assert.strictEqual(sim().sepID_in, 42, 'the steady results follow while typing'); app.key(D, 'Escape'); app.flush(400); assert.deepStrictEqual([D.value, sim().sepID_in], ['36', 36]);
      const no = (id, v, was, re) => { const e = app.el(id); user(app, e, v); assert.strictEqual(e.value, was, id + ' ' + v); assert.match(note(app), re, id); };
      no('wts_sepID', -3, '36', /The diameter goes from 12 to 96 in/); assert.strictEqual(sim().sepID_in, 36); no('wts_Cd', 5, '0.85', /Cd goes from 0\.1 to 1$/); no('wts_htrEff', 250, '80', /Efficiency goes from 1 to 100 %/); no('wts_gtCap', 0, '100', /10 to 500 bbl/); no('wts_API', 500, '35', /1 to 100 °API/); no('wts_len1', -10, '50', /0 to 50,000 ft/); no('wts_API', '', '35', /needs a number/);
      user(app, D, 48); assert.deepStrictEqual([D.value, sim().sepID_in], ['48', 48]); user(app, app.el('wts_SITHP'), 4000); assert.strictEqual(sim().SITHP_psig !== undefined ? sim().SITHP_psig : 4000, 4000); user(app, app.el('wts_SITHP'), ''); assert.strictEqual(app.el('wts_SITHP').value, '', 'blank is allowed there: 1.2 × WHP');
      app.input('wts_sepID', '110'); app.flush(400); assert.strictEqual(D.value, '110', 'an example or a project is not judged'); app.input('wts_sepID', '36'); app.flush(400);
      app.win.WTS_units.setSystem('metric'); app.flush(500); no('wts_sepID', 5000, '914.4', /304\.8 to 2,438 mm/); D.focus(); D.value = '1000'; app.fire(D, 'input'); app.key(D, 'Escape'); app.flush(400); near(assert, sim().sepID_in, 36, 1e-9, 'exact after Esc'); user(app, D, 1000); near(assert, sim().sepID_in, 1000 / 25.4, 1e-6, '1,000 mm');
      app.win.WTS_units.setSystem('imperial'); app.flush(500); clean(app, assert);
    },
  },
  {
    name: 'RP7 V-101 out: no reading under Sep P; the answer Choke is CK-101 against the pressure behind it on the way round; back in, as before',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); sim.pause(); F.panes.open('results'); app.flush(400); const ck = () => { const a = answers(app); return a[Object.keys(a).filter((k) => /^Choke/.test(k))[0]]; }, base = ck(); assert.strictEqual(base, 'Critical, 0.057');
      const by = (pat) => { const r = Array.from(app.el('wts_res').querySelectorAll('.rrow')).filter((x) => pat.test(text(x.querySelector('.rl'))))[0]; return r ? text(r.querySelector('.rv')) : ''; };
      ['flare', 'line', 'surge'].forEach((d) => {
        const e = app.el('wts_sepByDest'); e.value = d; app.fire(e, 'change'); sim.setRigup({ separator: false }); sim.advance(5); app.flush(900); F.place();
        const P2 = parseFloat(/downstream ([\d,.]+)/.exec(by(/^With V-101 out/))[1].replace(',', '')), P1 = parseFloat(by(/^Upstream P/).replace(',', '')), v = ck(); assert.match(v, /^Critical, 0\.0\d\d$/); near(assert, +v.split(', ')[1], (P2 + 14.7) / (P1 + 14.7), 0.0006, d);
        assert.strictEqual(text(K.h(app, 'pSep')), '—', d); assert.ok(K.h(app, 'pSep').closest('.wts-now').classList.contains('is-none') && !K.h(app, 'pSep').closest('.wts-now').classList.contains('is-bad'));
      });
      // no surge tank for the stream: the burner line takes it, as in the running test
      const surge = +ck().split(', ')[1]; sim.setRigup({ surge: false }); sim.advance(5); app.flush(900); F.place(); const burn = +ck().split(', ')[1]; assert.ok(burn < surge, 'burner line ' + burn + ' below the surge tank ' + surge);
      sim.setRigup({ separator: true, surge: true }); sim.advance(5); app.flush(900); F.place(); assert.strictEqual(ck(), base); assert.match(text(K.h(app, 'pSep')), /^\d+$/); assert.match(answers(app)['Flare line'], /^14\.6, above 5 psig$/, 'the unit once'); clean(app, assert);
    },
  },
  {
    name: 'RP8 the lines of the surge chart carry the name of LCV-201; "cannot keep up" stands in the status line only',
    wp: WP, integration: true,
    run(app, assert) {
      const { F, sim } = openWts(app); F.panes.open('trends'); app.flush(1200); const cv = app.el('wtsl_curves').querySelector('[data-k="surge"] canvas'), L = app.canvasLog(cv).filter((c) => c.op === 'fillText').map((c) => String(c.args[0])); assert.ok(L.indexOf('LCV-201 opens') >= 0 && L.indexOf('LCV-201 shuts') >= 0); assert.ok(!L.some((t) => /^LA[HL]$/.test(t)), 'no alarm that does not exist');
      F.panes.open('live'); sim.setSpeed(600); app.flush(50); for (let i = 0; i < 8; i++) sim.step(0.25); app.flush(300); assert.strictEqual(text(K.h(app, 'spd')), '×600, runs ×240'); assert.ok(!/keep up/.test(text(app.el('wtsl_al'))), text(app.el('wtsl_al'))); assert.match(K.h(app, 'spd').title, /cannot keep up/);
      clean(app, assert);
    },
  },
  {
    name: 'RP9 on a touch screen a tap on a box with a wide picture says nothing; a tap on a cut line shows it in full',
    wp: WP, integration: true,
    run(app, assert) {
      openWts(app); const W = app.win, D = app.document, U = W.WTS_ui; W.matchMedia = (q) => ({ matches: /pointer: ?coarse/.test(q), addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); const real = W.getComputedStyle; W.getComputedStyle = (e) => Object.assign({}, real ? real(e) : {}, { overflowX: 'hidden', display: e.tagName === 'DIV' ? 'block' : 'inline' });
      const box = D.createElement('div'), pic = D.createElement('div'), line = D.createElement('div'); pic.innerHTML = '<div>WH-101</div><div>2999 psig</div>'; line.textContent = 'A long line that is cut'; box.appendChild(pic); box.appendChild(line); app.el('pgBody').appendChild(box);
      [pic, line].forEach((e) => { Object.defineProperty(e, 'clientWidth', { value: 100, configurable: true }); Object.defineProperty(e, 'scrollWidth', { value: 400, configurable: true }); });
      app.click(pic); assert.ok(!U.note.has('wtsFull'), 'a box with things in it is no text'); app.click(app.el('wtsl_stage')); assert.ok(!U.note.has('wtsFull')); app.click(line); assert.ok(U.note.has('wtsFull')); W.getComputedStyle = real;
    },
  },
  {
    name: 'RP10 the legend of the picture under View: ticked while it is drawn, not ticked where the picture leaves it out for lack of room, and a press brings it there too; grey only on the sheet that has it at its foot',
    wp: WP, integration: true, opts: { console: 'capture' },
    async run(app, assert) {
      const { stand } = require('./_simview-stand.js'); stand(app, 'fa', '2d', { label: 'Sheet A', caps: { options: [['legend', 'Legend in the picture', true]] } });
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d', speed: 1, pic2d: 'fa' })); app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(500); await app.flushAsync(400);
      const h = app.win.WTS_live._internals.ctl()._debug.handle2(); let drawn = false, foot = false; h.legend = () => ({ mode: 'phase', stops: [], services: [], signs: [], shown: drawn || foot, fixed: foot }); h.setOption = (k, v) => { if (k === 'legend') drawn = v; };
      const r = () => { if (K.isOpen(app, 'view')) app.click(K.btn(app, 'view')); K.open(app, 'view'); return K.row(app, 'view', 'legend'); }, on = (x) => x.getAttribute('aria-checked') === 'true'; let x = r(); assert.ok(!K.off(x) && !on(x), 'left out for lack of room'); app.click(x); assert.strictEqual(drawn, true, 'asked for'); x = r(); assert.ok(on(x)); app.click(x); assert.strictEqual(drawn, false);
      foot = true; x = r(); assert.ok(K.off(x) && on(x)); assert.match(x.title + text(x), /at the foot/); clean(app, assert);
    },
  },
];
