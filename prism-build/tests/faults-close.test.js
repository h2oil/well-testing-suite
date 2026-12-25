// The last findings of the fault-fix release after 6.1.1.
//   FC1  1,5 on: a number with both marks ("1.500,5", "1,500.5") typed, pasted or typed with a unit is 1500.5 (6.1.1 stored 1.5005); one mark keeps
//        its meaning; three groups with the same mark are offered, "1.5.2" is refused. The same with 1,5 off
//   FC2  the box of a typed unit does not lie over the Calculate button when there is another place at the field
//   FC3  the box names a table column with its unit line apart: "Design P (kPa(g))"
//   FC4  simulator on a phone: "Edit inputs" scrolls the page body only; the toolbar shows the reached speed alone
//   FC5  2D drawing of the simulator: separator readings beside the liquid line, "Liquid" above the velocity
//   FC6  full live-data template: no cumulative gas before anything was added up; a total that was collected stays; zero flow counts as 0
//   FC7  Well Schematic: a message with a number in the old unit goes with the unit switch; ? opens the part of the open tab
//   FC8  Ctrl+Z after typing in Metric: the text from before stands for its exact value again (4.026 in, not 102.3 / 25.4), also after Tab and redo
//   FC9  1,5 on: a number typed over one with a comma is read by its own marks
//   FC10 a value typed in Metric keeps its exact value through a switch of the units and a reload, and never shows more than seven digits
'use strict';

const WP = 'V62FC';
const tick = () => new Promise((r) => setImmediate(r));
async function pump(app, n) { for (let i = 0; i < n; i++) { app.flush(1000); await tick(); await tick(); } }
const boxIn = (app) => app.find('.wts-ue input'), boxText = (app) => (app.find('.wts-ue-r') || {}).textContent || '';
const buttons = (app) => app.findAll('.wts-ue-u button').map((b) => b.textContent);
const open = (app, r) => { app.flush(5); app.hook.nav(r); app.flush(500); };
const clear = (app, el) => { const W = app.win, ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'deleteContentBackward'; ev.data = null; el.focus(); el.dispatchEvent(ev); el.value = ''; el.dispatchEvent(new W.InputEvent('input', { bubbles: true })); };
// keys as Chromium sends them: keydown, beforeinput, the character. A number field holds one point and no comma: a second mark is dropped, "1." reads ''
function type(app, el, text) {
  const W = app.win, NUM = /^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
  let raw = String(el.value);
  if (!Object.prototype.hasOwnProperty.call(el, 'validity')) Object.defineProperty(el, 'validity', { configurable: true, get: () => ({ badInput: el._bad === true }) });
  const put = (ch) => { if (/[.,]/.test(ch) && (ch === ',' || raw.indexOf('.') >= 0)) return; raw += ch; el._bad = !NUM.test(raw) || /\.$/.test(raw); el.value = el._bad ? '' : raw; el.dispatchEvent(new W.InputEvent('input', { bubbles: true })); };
  app.document.execCommand = (c, u, v) => { put(v); return true; };
  el.focus();
  for (const ch of text) {
    const b = boxIn(app), t = b || el;
    const k = new W.KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }); t.dispatchEvent(k);
    if (k.defaultPrevented) continue;
    const ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = ch; t.dispatchEvent(ev);
    if (ev.defaultPrevented) continue;
    if (b) { b.value += ch; b.dispatchEvent(new W.InputEvent('input', { bubbles: true })); } else put(ch);
  }
}
const canon = (app, id) => app.win.WTS_units.readInput(id);
// Ctrl+Z / Ctrl+Y as Chromium does it: beforeinput, the text changes, input
const hist = (app, el, kind, text) => { const W = app.win; el.focus(); ['beforeinput', 'input'].forEach((t) => { const ev = new W.InputEvent(t, { bubbles: true, cancelable: true }); ev.inputType = kind; ev.data = null; if (t === 'input') { Object.getOwnPropertyDescriptor(W.HTMLInputElement.prototype, 'value').set.call(el, text); el._bad = false; } el.dispatchEvent(ev); }); };

module.exports = [
  {
    name: 'FC1 a number with both marks is read as the paste reads it, or refused in words: never 1.5005 for 1.500,5',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); let P = null; const dc = (on) => { app.win.WTS_a11y.decimalComma(on); app.flush(50); P = app.el('c_P1'); };      // the page draws its fields again
      const key = (t) => { clear(app, P); type(app, P, t); const b = boxIn(app); const out = b ? b.value : null; if (b) app.key(b, 'Enter'); else app.change(P); return out; };
      dc(true);
      [['1.500,5', 1500.5], ['12.000,75', 12000.75], ['1,500.5', 1500.5], ['1.500,5 psi', 1500.5]].forEach(([t, v]) => { app.input('c_P1', '32'); assert.strictEqual(key(t), t, 'the text as typed is in the box: ' + t); assert.ok(!boxIn(app), t + ' set'); assert.strictEqual(canon(app, 'c_P1'), v, t); });
      [['1,5', 1.5], ['1.5', 1.5], ['1.500', 1.5], ['1,500', 1.5], ['1500', 1500]].forEach(([t, v]) => { assert.strictEqual(key(t), null, 'one mark or none: no box for ' + t); assert.strictEqual(canon(app, 'c_P1'), v, t); });
      [['1.500,5', '1500.5'], ['12.000,75', '12000.75'], ['1,500.5', '1500.5']].forEach(([t, v]) => { let put = null; app.document.execCommand = (c, u, x) => { put = x; return true; }; P.focus(); const ev = new app.win.Event('paste', { bubbles: true, cancelable: true }); ev.clipboardData = { getData: () => t }; P.dispatchEvent(ev); assert.strictEqual(put, v, 'pasted ' + t); });
      const ask = (t) => { app.input('c_P1', '32'); app.change(P); clear(app, P); type(app, P, t); app.key(boxIn(app), 'Enter'); assert.ok(boxIn(app), t + ' refused'); };
      const none = () => { app.key(boxIn(app), 'Escape'); assert.strictEqual(canon(app, 'c_P1'), 32, 'the old value stays'); };
      ask('1.5.2'); assert.match(boxText(app), /“1\.5\.2” is not one number\./); none();
      ask('1.500.000'); assert.match(boxText(app), /does not fit the number format 1234,5\./); assert.deepStrictEqual(Array.from(buttons(app)), ['Take it as 1500000']); none();
      ask('1,500,000'); assert.deepStrictEqual(Array.from(buttons(app)), ['Take it as 1500000']); app.findAll('.wts-ue-u button')[0].click(); assert.strictEqual(canon(app, 'c_P1'), 1500000);
      dc(false);
      ask('1.500.000'); assert.match(boxText(app), /does not fit the number format 1,234\.5\./); assert.deepStrictEqual(Array.from(buttons(app)), ['Take it as 1500000']); none();
      ask('1.500,5'); assert.deepStrictEqual(Array.from(buttons(app)), ['Take it as 1500.5']); none();
      assert.strictEqual(key('1,500.5'), '1,500.5'); assert.strictEqual(canon(app, 'c_P1'), 1500.5); assert.strictEqual(key('1.5'), null); assert.strictEqual(canon(app, 'c_P1'), 1.5);
    },
  },
  {
    name: 'FC2 the box keeps off the Calculate button: above the field, or beside it, when below would cover it',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); app.resize(1440, 900); const U = app.win.WTS_units, el = app.el('c_s1'), btn = app.find('[onclick*="calcChoke("]'), R = (l, t, w, h) => () => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h });
      const at = (f, b) => { el.getBoundingClientRect = R(...f); btn.getBoundingClientRect = R(...b); U.openEntry(el, '1,500'); const o = app.find('.wts-ue'); o.getBoundingClientRect = R(0, 0, 300, 200); app.document.dispatchEvent(new app.win.Event('scroll')); const p = ['--ue-x', '--ue-y'].map((k) => parseFloat(o.style.getPropertyValue(k))); app.key(boxIn(app), 'Escape'); return p; };
      assert.deepStrictEqual(at([400, 300, 280, 36], [900, 420, 120, 36]), [400, 340], 'not covered: below, as before');
      assert.deepStrictEqual(at([400, 300, 280, 36], [420, 420, 120, 36]), [400, 96], 'above');
      assert.deepStrictEqual(at([400, 120, 280, 36], [420, 240, 120, 36]), [688, 120], 'no room above: right of it');
      assert.deepStrictEqual(at([1130, 120, 280, 36], [1150, 240, 120, 36]), [822, 120], 'at the right edge: left of it');
    },
  },
  {
    name: 'FC3 the entry box writes the unit line of a table heading in brackets',
    wp: WP,
    run(app, assert) {
      open(app, 'pipelife'); app.win.WTS_units.setSystem('metric'); app.flush(500);
      const T = app.find('table.pl-tbl'), i = Array.from(T.rows[0].cells).findIndex((c) => /^Design P/.test(c.textContent)), el = T.rows[2].cells[i].querySelector('input');
      app.win.WTS_units.openEntry(el, '345 bar'); assert.strictEqual(app.find('.wts-ue-l').textContent, 'Design P (kPa(g))'); assert.match(boxText(app), /^= 34,500 kPa\(g\)/); app.key(boxIn(app), 'Escape');
    },
  },
  {
    name: 'FC4 simulator on a phone: "Edit inputs" moves the page body only; one toolbar row, with the reached speed alone',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d' })); open(app, 'wts');
      const W = app.win, L = W.WTS_live, pg = app.el('pgBody'), card = app.el('wts_Psep').closest('.card'), root = app.document.scrollingElement || app.document.documentElement; let into = 0, to = null;
      card.scrollIntoView = () => { into++; }; pg.scrollTo = (o) => { to = o; }; pg.scrollTop = 100; root.scrollTop = 93;
      Object.defineProperty(pg, 'clientHeight', { configurable: true, get: () => 700 }); pg.getBoundingClientRect = () => ({ top: 93, bottom: 793, left: 0, right: 390, width: 390, height: 700 }); card.getBoundingClientRect = () => ({ top: 1693, bottom: 1893, left: 0, right: 390, width: 390, height: 200 });
      L._internals.ctl()._debug.openCard('separator'); app.flush(50); app.click(app.find('[data-act="card-edit"]')); app.flush(50);
      assert.strictEqual(into, 0, 'no scrollIntoView'); assert.strictEqual(to && to.top, 1450, '100 + 1693 − 93 − (700 − 200) / 2'); assert.strictEqual(root.scrollTop, 0, 'the app itself back at its top');
      app.flush(3000);
      const chip = app.el('wtsl_tb').querySelector('[data-act="speedcycle"]'), viz = app.el('wts_viz'), s = L.getSim(), g = s.getState;
      s.getState = function () { const x = g.apply(s, arguments); return Object.assign({}, x, { running: true, speed: 10, health: Object.assign({}, x.health, { speedLag: true, achievedSpeed: 7 }) }); };
      const see = (bp) => { viz.setAttribute('data-bp', bp); app.flush(400); return chip.textContent; };
      assert.strictEqual(see('lg'), '×10 → ×7'); assert.strictEqual(see('sm'), '×7'); assert.ok(chip.classList.contains('wtsl-lag')); assert.match(chip.getAttribute('title'), /runs at about ×7/);
      s.getState = g; app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'FC5 2D drawing: the separator readings stand left of the liquid line, "Liquid" stands clear of the velocity',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d' })); open(app, 'wts'); const W = app.win, L = W.WTS_DIAG_LAYOUT, s = W.WTS_live.getSim().getState(), n0 = app.canvasLog('wts_cv').length;
      W.wtsDrawDiag(W.WTS_live.liveNodes(s), W.WTS_live.liveSegs(s));
      let al = '', font = ''; const T = []; app.canvasLog('wts_cv').slice(n0).forEach((o) => { if (o.op === 'set') { if (o.prop === 'textAlign') al = o.value; if (o.prop === 'font') font = o.value; } else if (o.op === 'fillText') T.push({ t: String(o.args[0]), x: o.args[1], y: o.args[2], al, px: +/(\d+)px/.exec(font)[1] }); });
      const near = T.filter((o) => (o.y === L.cy + 50 || o.y === L.cy + 63) && Math.abs(o.x - L.tx[4]) < 40); assert.strictEqual(near.length, 2, JSON.stringify(near));
      near.forEach((o) => { assert.strictEqual(o.al, 'right'); assert.ok(o.x <= L.tx[4] - 5, 'left of the 4 px line and its arrow'); });
      assert.ok(T.some((o) => o.t === 'Oil/Water' && o.x > L.tx[4] && o.al === 'left'));
      const liq = T.find((o) => o.t === 'Liquid'), vel = T.find((o) => /ft\/s$/.test(o.t) && o.y > L.cy + 40); assert.ok(liq && vel); assert.ok(vel.y - liq.y >= vel.px, 'a line apart: ' + liq.y + ' / ' + vel.y);
      app.hook.nav('home'); app.flush(5000);
    },
  },
  {
    name: 'FC6 full template: no gas total before anything was added up; the rate and the total of a real meter entry come; a collected total stays; zero flow counts',
    wp: WP, timeoutMs: 120000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread; assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok);
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: 'spread', spreadSeen: true })); open(app, 'wellos'); const c = M.wellos.controller(), V = W.WTS_wellosExt.viewer; await pump(app, 5); V.open(c); await pump(app, 1);
      const tile = () => { const e = app.findAll('#wos_kpis .kpi').find((x) => /^Cumulative gas/.test(x.querySelector('.kpi-l').textContent)); return [e.querySelector('.kpi-v').textContent.trim(), /q-unmapped/.test(e.className)]; };
      const cum = () => M.station().derived().CALC_GAS_CUM, row = () => app.findAll('#wos_sp_res .rrow').find((x) => /^Cumulative gas/.test(x.textContent)).textContent;
      assert.strictEqual(cum().v, null); assert.match(tile()[0], /^—/); assert.strictEqual(tile()[1], true, 'grey'); assert.match(row(), /— No orifice plate \/ gas SG entered$/); assert.strictEqual(W.WTS_state.liveSpread.cum_mscf, null);
      const vt = V.element().querySelector('[data-calc="calc:CALC_GAS_CUM"]'); assert.match(vt.className, /q-unmapped/); assert.match(vt.querySelector('.wosv-ft').textContent, /No orifice plate \/ gas SG entered/);
      assert.ok(app.canvasTexts('wos_sp').filter((t) => /^Σ/.test(t)).every((t) => /^Σ —$/.test(t.trim())), 'drawing'); V.close();
      assert.ok(L.saveSkid({ bore_in: 1.5, pipeId_in: 2.9, sg: 0.7 }).ok); await pump(app, 5); const got = cum().v; assert.ok(got > 0); assert.strictEqual(tile()[1], false);
      const S = L.demoSlave(), h = S.handlePdu; S.handlePdu = () => new Uint8Array([0x83, 4]); await pump(app, 6); assert.ok(cum().v >= got, 'kept with the meter lost'); assert.ok(!/^—/.test(tile()[0])); S.handlePdu = h;
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'FC7 Well Schematic: a message in the old unit goes with the unit switch, one without a number stays; ? opens the part of the open tab',
    wp: WP, opts: { console: 'capture' },
    run(app, assert) {
      open(app, 'schematic'); const W = app.win, P = W.WTS_schem_page, U = W.WTS_units; { const b = app.find('#wsb_tb_menus [data-act="sample"][data-v="a1"]'); app.click(b); app.flush(100); }
      const a = P.api(); a.flash('The length of Production packer (6.00 ft) is a placeholder: enter the real length when it is known.', 'warn'); assert.match(app.el('wsb_msg').textContent, /6\.00 ft/);
      U.setSystem('metric'); app.flush(500); assert.ok(!/6\.00 ft/.test(app.el('wsb_msg').textContent), 'gone'); assert.strictEqual(P.state().message, null);
      a.flash('There is nothing to clear.', 'info'); U.setSystem('imperial'); app.flush(500); assert.match(app.el('wsb_msg').textContent, /There is nothing to clear/);
      [['tally', 'tally'], ['sheet', 'sheet'], ['assemblies', 'assemblies'], ['drawing', '']].forEach(([v, sec]) => { open(app, 'schematic'); P.view(v); app.flush(50); assert.strictEqual(P.view(), v); app.key(app.el('pgBody'), 'F1'); const D = W.WTS_help.dock; assert.strictEqual(D.topic(), 'schematic' + (sec ? ':' + sec : ''), v); assert.ok(D.secs(D.topic()).length > 3, 'the part and the guide are there'); D.close(); });      // 6.3: the panel beside the page
    },
  },
  {
    name: 'FC8 undo and redo bring the exact value back together with its text, in both unit systems; a typed number stays the typed one',
    wp: WP,
    run(app, assert) {
      open(app, 'aga3'); const U = app.win.WTS_units; assert.strictEqual(canon(app, 'a_pD'), 4.026); U.setSystem('metric'); app.flush(500);
      const el = app.el('a_pD'), t0 = el.value; assert.strictEqual(canon(app, 'a_pD'), 4.026); assert.notStrictEqual(parseFloat(t0) / 25.4, 4.026, 'the shown text is rounded');
      // the browser writes into the field itself, not through the page's setter (which takes a text set by code as the value)
      const D = Object.getOwnPropertyDescriptor(app.win.HTMLInputElement.prototype, 'value');
      const keys = (e, t) => { const W = app.win; e.focus(); [['deleteContentBackward', null, ''], ['insertText', t, t]].forEach(([k, d, v]) => { ['beforeinput', 'input'].forEach((n) => { const ev = new W.InputEvent(n, { bubbles: true, cancelable: true }); ev.inputType = k; ev.data = d; if (n === 'input') D.set.call(e, v); e.dispatchEvent(ev); }); }); };
      const over = (t) => keys(el, t);
      over('250'); assert.ok(Math.abs(canon(app, 'a_pD') - 250 / 25.4) < 1e-9); hist(app, el, 'historyUndo', t0); assert.strictEqual(canon(app, 'a_pD'), 4.026, 'within the edit'); app.change(el); assert.strictEqual(canon(app, 'a_pD'), 4.026);
      over('250'); app.change(el); el.blur(); hist(app, el, 'historyUndo', t0); assert.strictEqual(canon(app, 'a_pD'), 4.026, 'after Tab');
      hist(app, el, 'historyRedo', '250'); assert.ok(Math.abs(canon(app, 'a_pD') - 250 / 25.4) < 1e-9, 'redo'); hist(app, el, 'historyUndo', t0); assert.strictEqual(canon(app, 'a_pD'), 4.026, 'and back');
      over(t0); app.change(el); assert.ok(Math.abs(canon(app, 'a_pD') - parseFloat(t0) / 25.4) < 1e-9, 'the same number typed by hand is the typed one');
      open(app, 'choke'); const P = app.el('c_P1'); U.openEntry(P, '15000'); app.key(boxIn(app), 'Enter'); U.setSystem('imperial'); app.flush(500); const v = canon(app, 'c_P1'), t1 = P.value; assert.ok(Math.abs(v - 2175.56521184) < 1e-6 && t1 !== String(v), t1 + ' stands for ' + v);
      keys(P, '99'); assert.strictEqual(canon(app, 'c_P1'), 99); hist(app, P, 'historyUndo', t1); assert.strictEqual(canon(app, 'c_P1'), v, 'Imperial');
      keys(P, '99'); app.change(P); U.setSystem('metric'); app.flush(500); hist(app, P, 'historyUndo', t1); assert.ok(Math.abs(canon(app, 'c_P1') - U.convertCategory(parseFloat(t1), 'pressureG', 'metric', 'imperial')) < 1e-6, 'the text of the other system means what it says now');
    },
  },
  {
    name: 'FC9 1,5 on: a number typed over one with a comma is read by its own marks',
    wp: WP,
    run(app, assert) {
      open(app, 'choke'); app.win.WTS_a11y.decimalComma(true); app.flush(50); const P = app.el('c_P1');
      const all = (t) => { app.win.getSelection = () => ({ toString: () => String(P.value) }); type1(t); };
      const type1 = (t) => { const first = t[0], W = app.win, ev = new W.InputEvent('beforeinput', { bubbles: true, cancelable: true }); ev.inputType = 'insertText'; ev.data = first; P.focus(); P.dispatchEvent(ev); app.win.getSelection = () => ({ toString: () => '' }); P.value = first; P._bad = false; P.dispatchEvent(new W.InputEvent('input', { bubbles: true })); type(app, P, t.slice(1)); };
      clear(app, P); type(app, P, '1,5'); assert.strictEqual(canon(app, 'c_P1'), 1.5);
      all('1.234.567'); assert.ok(boxIn(app)); assert.strictEqual(boxIn(app).value, '1.234.567', 'the text as typed'); assert.deepStrictEqual(Array.from(buttons(app)), ['Take it as 1234567']); app.key(boxIn(app), 'Escape');
      clear(app, P); type(app, P, '1,5'); all('1.500,5'); assert.strictEqual(boxIn(app).value, '1.500,5'); app.key(boxIn(app), 'Enter'); assert.strictEqual(canon(app, 'c_P1'), 1500.5);
      clear(app, P); type(app, P, '1,5'); all('2,75'); assert.ok(!boxIn(app)); assert.strictEqual(canon(app, 'c_P1'), 2.75, 'a comma number over a comma number');
    },
  },
  {
    name: 'FC10 a value typed in Metric: exact after the switch and after a reload, at most seven digits on the screen; a typed Imperial number stays as typed',
    wp: WP,
    run(app, assert) {
      [['choke', 'c_P1', '15000', '2175.6', '2175.565'], ['choke', 'c_P1', '150000', '21755.7', '21755.65'], ['choke', 'c_P1', '7.5', '1.0878', '1.087783'], ['aga3', 'a_pD', '102.26', '4.026', '4.025984']].forEach(([page, id, v, sw, re]) => {
        const U = app.win.WTS_units; U.setSystem('imperial'); open(app, page); U.setSystem('metric'); app.flush(100); app.input(id, v); app.change(app.el(id)); app.flush(50);
        const c = canon(app, id); U.setSystem('imperial'); app.flush(100); assert.strictEqual(app.el(id).value, sw, v + ' after the switch'); assert.strictEqual(canon(app, id), c);
        app.win.WTS_pageAutosave.flush(); app.flush(2000); app = app.reload(); open(app, page); assert.strictEqual(app.el(id).value, re, v + ' after a reload'); assert.strictEqual(canon(app, id), c, 'exact');
        app.win.WTS_units.setSystem('metric'); app.flush(100); assert.ok(Math.abs(parseFloat(app.el(id).value) / parseFloat(v) - 1) < 1e-3, 'and in Metric again, rounded for the screen: ' + app.el(id).value); assert.strictEqual(canon(app, id), c);
        app.win.WTS_units.setSystem('imperial'); app.flush(100); assert.strictEqual(canon(app, id), c); });
      ['2175.565', '123456.789', '0.00015', '1450.3768'].forEach((v) => { app.win.WTS_units.setSystem('imperial'); open(app, 'choke'); app.input('c_P1', v); app.change(app.el('c_P1')); app.win.WTS_pageAutosave.flush(); app.flush(2000); app = app.reload(); open(app, 'choke'); assert.strictEqual(app.el('c_P1').value, v, 'as typed'); assert.strictEqual(canon(app, 'c_P1'), parseFloat(v)); });
    },
  },
];
