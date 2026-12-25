// Release 6.3, W0b (docs/UI-PLAN.md 3.9): the unit button in the fields of every page, and the label that keeps its text.
//   UB1  it stands at the fields that take more than one unit and nowhere else; out of the Tab order, not in reports
//   UB2  the text of every label is what it was, on all pages, in both unit systems and after the way back
//   UB3  a press opens the entry box; 150 bar typed there is stored as 2175.66 psig, in Field units and Metric
//   UB4  the label writer: help marks stay, a page's own unit element, a unit split over parts, "(psig, 0–30)"
//   UB5  a cell of a strip: grey unit when there is only one; the word of the page for a field with a fixed unit
'use strict';

const WP = 'V63W0B', K = require('./_ui63-frame.js');
const btn = (app, id) => { const n = app.$(id).nextElementSibling; return n && n.classList.contains('wts-u') ? n : null; };
const lab = (app, id) => app.$(id).closest('.fg-item').querySelector('label');

module.exports = [
  {
    name: 'UB1 the unit button stands at the fields with more than one unit, in the unit on the screen, and leaves the report as it was',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_units; K.go(app, 'aga3');
      const want = { a_pD: ['in', 'mm'], a_Ps: ['psig', 'kPa(g)'], a_dP: ['inH2O', 'mbar'], a_Tf: ['°F', '°C'], a_Patm: ['psia', 'kPa(a)'], a_mu: ['cp', 'mPa·s'] };
      ['imperial', 'metric'].forEach((sys, i) => {
        U.setSystem(sys);
        Object.keys(want).forEach((id) => { const b = btn(app, id); assert.ok(b, id + ' has a button'); assert.strictEqual(b.textContent, want[id][i], id); assert.strictEqual(b.getAttribute('aria-label'), 'Unit ' + want[id][i] + ', press to type another unit'); assert.strictEqual(b.getAttribute('tabindex'), '-1'); assert.ok(b.classList.contains('rp-skip') && b.hasAttribute('data-rp-nosnap')); assert.ok(lab(app, id).classList.contains('has-u')); });
      });
      ['a_SG', 'a_k', 'a_CO2'].forEach((id) => { assert.ok(!btn(app, id), id + ' has one unit or none'); });
      const n = app.findAll('#pgBody .wts-u').length; U.unitButtons(); U.unitButtons(app.$('pgBody')); assert.strictEqual(app.findAll('#pgBody .wts-u').length, n, 'asked again: no second button');
      const rows = JSON.stringify(app.win.WTS_reportModel.page({})); assert.match(rows, /Static Pressure \(kPa\(g\)\)/); assert.ok(!/press to type/.test(rows));
      U.setSystem('imperial');
    },
  },
  {
    name: 'UB2 the text of every label is what it was: on all pages, in Metric and back, and it names the unit of its button',
    wp: WP, integration: true,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_units, routes = Array.from(new Set(app.findAll('#sidebar .nav-btn[data-p]').map((b) => b.getAttribute('data-p')))).filter((r) => !/^(account|admin|help|historian|modbus|wellos)$/.test(r)); let n = 0;
      routes.forEach((r) => {
        K.go(app, r); const L = Array.from(app.$('pgBody').querySelectorAll('.fg-item')).map((f) => [f.querySelector('label'), f.querySelector('input[type="number"]')]).filter((x) => x[0] && x[1]);
        const t0 = L.map((x) => x[0].textContent);
        U.setSystem('metric'); L.forEach(([l, i]) => { const b = i.nextElementSibling; if (i.isConnected === false || !b || !b.classList.contains('wts-u') || /^(|count)$/.test(i.getAttribute('data-wts-unit-cat') || '')) return; n++; assert.ok(l.textContent.indexOf('(' + b.textContent + ')') !== -1, r + ' ' + i.id + ': "' + l.textContent + '" names ' + b.textContent); });
        U.setSystem('imperial'); L.forEach(([l, i], k) => { if (i.isConnected !== false) assert.strictEqual(l.textContent.replace(/\s+/g, ' ').trim(), t0[k].replace(/\s+/g, ' ').trim(), r + ' ' + i.id); });
      });
      assert.ok(n > 380, n + ' buttons looked at');
    },
  },
  {
    name: 'UB3 a press on the unit opens the entry box; "150 bar" is stored as 2175.66 psig in both unit systems, Esc leaves the value',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units;
      ['imperial', 'metric'].forEach((sys) => {
        U.setSystem(sys); K.go(app, 'flowline'); const el = app.$('fl_pwh'), was = K.stored(app, el), press = () => { btn(app, 'fl_pwh').dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true })); return app.find('.wts-ue input'); };
        press().dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); app.flush(20); assert.ok(!app.find('.wts-ue')); assert.strictEqual(K.stored(app, el), was, 'Esc');
        const box = press(); assert.ok(box, 'the box is open'); box.value = '150 bar'; box.dispatchEvent(new W.InputEvent('input', { bubbles: true })); box.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); app.flush(50);
        assert.ok(Math.abs(parseFloat(K.stored(app, el)) - 2175.566) < 0.1, sys + ' ' + K.stored(app, el)); assert.strictEqual(btn(app, 'fl_pwh').textContent, sys === 'metric' ? 'kPa(g)' : 'psig');
        if (sys === 'metric') assert.strictEqual(parseFloat(U.displayValue(el)), 15000);
      });
      U.setSystem('imperial');
    },
  },
  {
    name: 'UB4 the label writer keeps the other parts of a label and its whole text',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_units, D = app.win.document; K.go(app, 'units'); const g = app.$('pgBody');
      const put = (html, cat, extra) => { const f = K.mk(app, 'div', 'fg-item', '<label>' + html + '</label><input type="number" id="ub_x" value="10"' + (extra || '') + '>'); g.appendChild(f); const i = f.querySelector('input'); if (cat) U.tagInput('ub_x', cat); else U.unitButtons(f); return { f, l: f.querySelector('label'), i }; };
      const off = (x) => { const c = x.l.cloneNode(true), s = c.querySelector('.wts-lu'); if (s) s.remove(); return c.textContent.replace(/\s+/g, ' ').trim(); };
      let x = put('Tubing pressure (psig) <span class="wts-help-icon">?</span>', 'pressureG'); assert.strictEqual(off(x), 'Tubing pressure ?'); U.setSystem('metric'); assert.strictEqual(x.l.textContent, 'Tubing pressure (kPa(g)) ?'); assert.ok(x.l.querySelector('.wts-help-icon'), 'the help mark is still there'); U.setSystem('imperial'); assert.strictEqual(x.l.textContent, 'Tubing pressure (psig) ?'); x.f.remove();
      x = put('Gas rate <span class="u">(MMSCFD)</span>', 'gasRate'); assert.strictEqual(off(x), 'Gas rate'); U.setSystem('metric'); assert.strictEqual(x.l.textContent, 'Gas rate (10³ Sm³/d)'); U.setSystem('imperial'); assert.strictEqual(x.l.textContent, 'Gas rate (MMSCFD)'); x.f.remove();
      x = put('Tank (<span class="u">bbl</span>), usable', 'volume'); assert.strictEqual(off(x), 'Tank, usable'); assert.strictEqual(x.l.textContent, 'Tank (bbl), usable'); U.setSystem('metric'); assert.strictEqual(x.l.textContent, 'Tank (m³), usable'); U.setSystem('imperial'); x.f.remove();
      x = put('Depth', 'length'); assert.strictEqual(x.l.textContent, 'Depth (ft)'); assert.strictEqual(off(x), 'Depth'); x.f.remove();
      x = put('Surge pressure (psig, 0–30)', null, ' data-wts-entry="pressureG|psig"'); assert.strictEqual(x.l.textContent, 'Surge pressure (psig, 0–30)'); assert.strictEqual(off(x), 'Surge pressure (0–30)'); x.f.remove();
      x = put('Pack-off (landed)', 'pressureG'); assert.strictEqual(x.l.textContent, 'Pack-off (psig)', 'as ever: the first group gives way'); x.f.remove(); assert.ok(D);
    },
  },
  {
    name: 'UB5 a strip cell with one unit shows it in grey; a field with a fixed unit shows the word of its page',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; K.go(app, 'units'); const g = app.$('pgBody');
      const s = K.mk(app, 'div', 'card wts-strip', '<div class="fg-item"><label data-short="Water cut">Water cut (%)</label><input type="number" id="ub_wc" value="10"></div><div class="fg-item"><label data-short="Liquid">Total liquid rate (STB/d)</label><input type="number" id="ub_q" value="700" data-wts-entry="liquidRate|bbl/d|STB/d"></div><div class="fg-item"><label data-short="n">Exponent n</label><input type="number" id="ub_n" value="1"></div>');
      g.appendChild(s); W.WTS_ui.strip(s, { keys: ['ub_wc'] });
      const wc = app.$('ub_wc').nextElementSibling, q = app.$('ub_q').nextElementSibling, n = app.$('ub_n').nextElementSibling;
      assert.strictEqual(wc.className.split(' ')[0], 'wts-u0'); assert.strictEqual(wc.textContent, '%'); assert.strictEqual(wc.tagName, 'SPAN');
      assert.strictEqual(q.className.split(' ')[0], 'wts-u'); assert.strictEqual(q.textContent, 'STB/d'); assert.ok(!q.classList.contains('wts-u--in'), 'the look of the strip'); assert.ok(!n, 'no unit, no mark');
      q.dispatchEvent(new W.MouseEvent('click', { bubbles: true })); const box = app.find('.wts-ue input'); assert.ok(box, 'opens there too'); box.value = '100 m3/d'; box.dispatchEvent(new W.InputEvent('input', { bubbles: true })); box.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); app.flush(50); assert.ok(Math.abs(parseFloat(app.$('ub_q').value) - 628.98) < 0.1, app.$('ub_q').value);
    },
  },
];
