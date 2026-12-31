// Release 6.3, W0a (docs/UI-PLAN.md 3.5, 3.11): the strip of the page kit and what counts as set, on the real inputs of the Flowline page.
//   US1  simple strip: no calculation while typing, one 'change' per finished entry, the three looks, Esc exact, steps; both unit systems
//   US2  together: cells wait, Enter or the button sends all at once to onSet; no 'change' reaches the page; a cell moved by another one
//   US3  committed: what is saved and printed during an open entry is the value that is set; a reload brings it back
//   US4  settle: a page change, a well change and a unit change finish or take back; its sentence; the value is the old one to the last digit
//   US5  refuse: the value from before comes back, the reason stands at the field, the tab is marked until the field is changed again
//   US6  a cell with two fields; the entry box in a cell that waits
//   US7  answers, old results (three signs in the page, the reason for the chip)
//   US8  take: rows, unknown values, ticks, one calculation, undo exact; WTS_takeFrom greys a source without a result
'use strict';

const F = require('./_ui63-frame');
const WP = 'V63W0A';
const CELLS = [['fl_pwh', 'WHP', 25], ['fl_qg', 'Gas', 0.5], ['fl_qo', 'Oil', 50], ['fl_psep', 'Sep P', 5]];
const both = (app, f) => ['imperial', 'metric'].forEach((s) => { app.win.WTS_units.setSystem(s); f(s); });
function watch(app, ids) { const n = { change: 0, input: 0 }; const L = ids.map((id) => { const e = app.$(id), c = () => n.change++, i = () => n.input++; e.addEventListener('change', c); e.addEventListener('input', i); return () => { e.removeEventListener('change', c); e.removeEventListener('input', i); }; }); n.off = () => L.forEach((f) => f()); return n; }
const cell = (app, id) => app.$(id).closest('.fg-item');
const look = (app, id) => (cell(app, id).classList.contains('is-pending') ? 'waiting' : cell(app, id).classList.contains('is-set') ? 'set' : '');
const shown = (app, id) => app.win.WTS_units.displayValue(app.$(id));

module.exports = [
  {
    name: 'US1 simple strip: nothing reaches the page while typing, one change per finished entry, Esc gives the exact value back, arrows step',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      both(app, (sys) => {
        const X = F.frame(app, { strip: CELLS }); app.win.WTS_ui.strip(X.strip, { keys: ['fl_pwh', 'fl_qg', 'fl_psep'] }); const el = app.$('fl_pwh'), n = watch(app, ['fl_pwh']), was = F.stored(app, el), txt = shown(app, 'fl_pwh'), res = X.res.textContent;
        F.type(app, el, '2000'); F.type(app, el, '2100'); assert.deepStrictEqual([n.input, n.change], [0, 0], sys + ': held back'); assert.strictEqual(look(app, 'fl_pwh'), 'waiting'); assert.match(cell(app, 'fl_pwh').getAttribute('data-say'), /Enter/); assert.strictEqual(X.res.textContent, res, 'no calculation while typing');
        F.key(app, el, 'Escape'); assert.strictEqual(shown(app, 'fl_pwh'), txt); assert.strictEqual(F.stored(app, el), was, sys + ': exact'); assert.strictEqual(look(app, 'fl_pwh'), ''); assert.strictEqual(n.change, 0);
        F.type(app, el, sys === 'metric' ? '15000' : '2200'); F.key(app, el, 'Enter'); app.flush(400); assert.strictEqual(n.change, 1, sys + ': one change'); assert.strictEqual(look(app, 'fl_pwh'), 'set'); assert.notStrictEqual(X.res.textContent, res, 'calculated'); assert.strictEqual(app.win.document.activeElement.id, 'fl_pwh', 'the focus stays');
        assert.ok(Math.abs(parseFloat(F.stored(app, app.$('fl_pwh'))) - (sys === 'metric' ? 2175.566 : 2200)) < 0.001);
        F.key(app, el, 'ArrowUp'); assert.strictEqual(n.change, 2); assert.strictEqual(shown(app, 'fl_pwh'), sys === 'metric' ? '15200' : '2225', 'step 25 psi, in Metric the nearest of 1, 2, 5');
        n.off();
      });
    },
  },
  {
    name: 'US2 together: finished entries wait, one Set sends them in one go, moved cells go with auto; no change reaches the page',
    wp: WP,
    run(app, assert) {
      app.flush(5); const D = app.win.document;
      both(app, (sys) => {
        const X = F.frame(app, { strip: CELLS }), sent = [], ids = CELLS.map((c) => c[0]); let S = null;
        S = app.win.WTS_ui.strip(X.strip, { together: true, after: () => app.$('kit_tool'), onSet: (l) => sent.push(l), derive: (k, s) => { if (k === 'fl_qg') s.set('fl_qo', s.num('fl_qg') * 100, 'was before'); } });
        const n = watch(app, ids), p0 = shown(app, 'fl_pwh'), btn = X.top.querySelector('.wts-setbox button');
        F.type(app, app.$('fl_pwh'), '2000'); app.$('fl_pwh').dispatchEvent(new app.win.Event('change', { bubbles: true })); assert.strictEqual(look(app, 'fl_pwh'), 'waiting'); assert.strictEqual(btn.textContent, 'Set 1 value');
        F.type(app, app.$('fl_qg'), sys === 'metric' ? '300000' : '12'); app.$('fl_qg').dispatchEvent(new app.win.Event('change', { bubbles: true })); assert.deepStrictEqual(Array.from(S.waiting()), ['fl_pwh', 'fl_qg', 'fl_qo']); assert.strictEqual(cell(app, 'fl_qo').getAttribute('data-say'), 'was before'); assert.strictEqual(btn.textContent, 'Set 2 values', 'what was typed is counted');
        assert.strictEqual(sent.length, 0); assert.deepStrictEqual([n.input, n.change], [0, 0]);
        F.key(app, app.$('fl_qg'), 'Enter'); assert.strictEqual(sent.length, 1); const l = sent[0]; assert.deepStrictEqual(Array.from(l, (x) => x.key + ' ' + x.auto), ['fl_pwh false', 'fl_qg false', 'fl_qo true']); assert.strictEqual(l[0].from, p0); assert.strictEqual(l[0].to, '2000');
        assert.strictEqual(n.change, 0, 'no change reaches the page'); assert.strictEqual(D.activeElement.id, 'kit_tool', 'the keys of the running model work at once'); assert.deepStrictEqual(ids.slice(0, 3).map((i) => look(app, i)), ['set', 'set', 'set']); assert.strictEqual(S.waiting().length, 0);
        // one waiting value taken back with Esc, also when the cell was left
        const g = F.stored(app, app.$('fl_qg')); F.type(app, app.$('fl_qg'), '9'); app.$('fl_psep').focus(); app.$('fl_qg').focus(); F.key(app, app.$('fl_qg'), 'Escape'); assert.strictEqual(F.stored(app, app.$('fl_qg')), g); assert.strictEqual(S.waiting().length, 0);
        n.off();
      });
    },
  },
  {
    name: 'US3 while an entry is open the page saves and prints the value that is set; a reload brings it back',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      both(app, (sys) => {
        [false, true].forEach((together) => {
          const X = F.frame(app, { strip: CELLS }), U = app.win.WTS_ui; U.strip(X.strip, { together, onSet() {} }); const el = app.$('fl_pwh'), before = F.saved(app, 'flowline').fl_pwh, row = () => JSON.stringify(app.win.WTS_reportModel.page({ charts: false }).inputs), rows = row();
          F.type(app, el, '1234'); assert.strictEqual(shown(app, 'fl_pwh'), '1234'); assert.strictEqual(U.committed(el).v !== '1234', true); assert.strictEqual(U.committed(app.$('fl_qg')), null);
          assert.strictEqual(F.saved(app, 'flowline').fl_pwh, before, sys + ' saved'); assert.strictEqual(row(), rows, sys + ' printed'); app.flush(1000); assert.strictEqual(F.saved(app, 'flowline').fl_pwh, before);
          F.key(app, el, 'Enter'); app.flush(400); const v = parseFloat(F.saved(app, 'flowline').fl_pwh); assert.ok(Math.abs(v - (sys === 'metric' ? 1234 / 6.894757293 : 1234)) < 0.01, sys + ' after Enter: ' + v); assert.strictEqual(U.committed(el), null);
          F.type(app, el, sys === 'metric' ? '20684.3' : '3000'); F.key(app, el, 'Enter');
        });
      });
    },
  },
  {
    name: 'US4 settle: a simple strip sets its open entry; waiting cells are taken back on leaving, exact, with the sentence "Not set: …"',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      both(app, (sys) => {
        const U = app.win.WTS_ui; let X = F.frame(app, { strip: CELLS }), n; U.strip(X.strip, {}); n = watch(app, ['fl_pwh']);
        F.type(app, app.$('fl_pwh'), '1500'); assert.strictEqual(U.settle(true), null); assert.strictEqual(n.change, 1, 'set as if Enter was pressed'); assert.strictEqual(shown(app, 'fl_pwh'), '1500'); assert.strictEqual(U.settle(true), null); assert.strictEqual(n.change, 1); n.off();
        F.type(app, app.$('fl_pwh'), sys === 'metric' ? '20684.3' : '3000'); F.key(app, app.$('fl_pwh'), 'Enter');
        X = F.frame(app, { strip: CELLS }); const S = U.strip(X.strip, { together: true, onSet() {} }), a = ['fl_pwh', 'fl_qg'].map((i) => F.stored(app, app.$(i)));
        F.type(app, app.$('fl_pwh'), '2400'); F.type(app, app.$('fl_qg'), '12.5'); assert.strictEqual(U.settle(), null, 'exports and Save: the waiting cells stay'); assert.strictEqual(S.waiting().length, 2);
        const dc = app.win.WTS_a11y; assert.strictEqual(U.settle(true), 'Not set: WHP 2400, Gas 12.5'); assert.deepStrictEqual(['fl_pwh', 'fl_qg'].map((i) => F.stored(app, app.$(i))), a, sys + ': exact'); assert.strictEqual(S.waiting().length, 0); assert.strictEqual(look(app, 'fl_pwh'), ''); assert.ok(dc);
        const f = F.saved(app, 'flowline'); assert.strictEqual(parseFloat(f.fl_pwh), parseFloat(a[0]), 'saved'); assert.strictEqual(app.win.WTS_ui.settle(true), null);
      });
    },
  },
  {
    name: 'US5 a refused entry: the old value is back, exact, the reason stands at the field and on its tab until the next change',
    wp: WP,
    run(app, assert) {
      app.flush(5);
      both(app, (sys) => {
        const U = app.win.WTS_ui, X = F.frame(app, { strip: CELLS }), P = app.win.WTS_panes(X.root, { key: 'kitref' + sys, host: X.bar, tabs: [{ id: 'well', label: 'Well line' }, { id: 'fluid', label: 'Fluid' }, { id: 'flare', label: 'Flare' }], first: 'fluid' });
        U.strip(X.strip, {}); const el = app.$('fl_pwh'), was = F.stored(app, el), no = (e) => { if (parseFloat(F.stored(app, e.target)) > 10000) U.refuse(e.target, 'At most 10,000 psig'); }; el.addEventListener('change', no);
        F.type(app, el, '99999999'); F.key(app, el, 'Enter'); assert.strictEqual(F.stored(app, el), was, sys); assert.match(app.find('.wts-ue[role=alert]').textContent, /At most 10,000/); assert.strictEqual(look(app, 'fl_pwh'), ''); el.removeEventListener('change', no); app.$('kit_tool').dispatchEvent(new app.win.MouseEvent('mousedown', { bubbles: true }));
        // a field of a pane, no strip
        const f = Array.from(X.cards[0].querySelectorAll('input[type=number]')).filter((e) => e.id && F.stored(app, e) !== '')[0], w0 = F.stored(app, f); f.focus(); F.type(app, f, '5'); const h = (e) => U.refuse(e.target, 'Not here'); f.addEventListener('change', h); f.dispatchEvent(new app.win.Event('change', { bubbles: true })); f.removeEventListener('change', h);
        assert.strictEqual(F.stored(app, f), w0, f.id); const t = app.$('wts_t_kitref' + sys + '_fluid'); assert.match(t.textContent, /^✗Fluid, Not here/); F.type(app, f, w0); f.dispatchEvent(new app.win.Event('change', { bubbles: true })); assert.strictEqual(t.textContent, 'Fluid'); assert.ok(P);
      });
    },
  },
  {
    name: 'US6 a cell with two fields shows one, opens as a box, Esc closes it; 150 bar typed in a cell waits like a typed number',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, X = F.frame(app, { strip: CELLS }), w = F.mk(app, 'div', 'wts-cell'); X.strip.appendChild(w); w.appendChild(cell(app, 'fl_qo')); w.appendChild(cell(app, 'fl_psep')); const u = F.mk(app, 'button', 'wts-u', 'psig'); cell(app, 'fl_psep').appendChild(u);
      const sent = [], S = W.WTS_ui.strip(X.strip, { together: true, onSet: (l) => sent.push(l) }); S.pick(w, 'fl_psep'); assert.ok(cell(app, 'fl_qo').classList.contains('wts-pane-off')); assert.ok(!cell(app, 'fl_psep').classList.contains('wts-pane-off'));
      app.click(u); assert.ok(w.classList.contains('is-open')); assert.ok(!cell(app, 'fl_qo').classList.contains('wts-pane-off'), 'open: every field'); F.type(app, app.$('fl_qo'), '777'); F.key(app, app.$('fl_qo'), 'Escape'); assert.ok(w.classList.contains('is-open'), 'the first Esc takes the entry back'); F.key(app, app.$('fl_qo'), 'Escape'); assert.ok(!w.classList.contains('is-open')); assert.strictEqual(app.$('fl_qo').closest('.wts-strip'), X.strip, 'the inputs never leave the strip');
      assert.ok(W.WTS_units.openEntry(app.$('fl_pwh'), '150 bar')); F.key(app, app.find('.wts-ue input'), 'Tab'); app.flush(50); assert.strictEqual(look(app, 'fl_pwh'), 'waiting'); assert.deepStrictEqual(Array.from(S.waiting()), ['fl_pwh']); S.send(); assert.match(sent[0][0].to, /^2175\.[56]/); assert.ok(Math.abs(parseFloat(F.stored(app, app.$('fl_pwh'))) - 2175.566) < 0.001, 'exact behind the shown text');
    },
  },
  {
    name: 'US7 answers are written in place; an old result has its signs and its reason, one call takes them away',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_ui, X = F.frame(app, { strip: CELLS }), a = F.mk(app, 'div', 'wts-ans rp-skip'), picked = []; X.top.appendChild(a); const L = [{ label: 'P after choke', value: '512 psig', st: 'ok', open: 'well' }, { label: 'Erosion', value: '1.2', st: 'bad', open: 'flare' }];
      U.answers(a, L, (o) => picked.push(o)); const first = a.firstChild; assert.strictEqual(a.children[1].getAttribute('aria-label'), 'Erosion 1.2, not right'); app.click(a.children[1]); assert.deepStrictEqual(picked, ['flare']);
      U.answers(a, [{ label: 'P after choke', value: '520 psig' }]); assert.strictEqual(a.children.length, 1); assert.strictEqual(a.firstChild, first, 'the same element'); assert.strictEqual(first.textContent, 'P after choke520 psig');
      const bx = X.res.querySelector('.rbox'), run = app.$('kit_tool'), before = JSON.stringify(app.win.WTS_reportModel.page({ charts: false }).results); U.stale(true, { why: 'WHP 3000 to 2000 psig', boxes: [bx], answers: a, run });
      assert.ok(bx.classList.contains('wts-old') && /Inputs changed/.test(bx.querySelector('.wts-oldchip').textContent)); assert.ok(first.classList.contains('is-old')); assert.ok(run.classList.contains('wts-b--main')); assert.strictEqual(U.staleWhy(), 'WHP 3000 to 2000 psig'); assert.strictEqual(JSON.stringify(app.win.WTS_reportModel.page({ charts: false }).results), before, 'the chip is not in the report');
      U.stale(false, { boxes: [bx], answers: a, run }); assert.ok(!bx.classList.contains('wts-old') && !bx.querySelector('.wts-oldchip') && !first.classList.contains('is-old') && !run.classList.contains('wts-b--main')); assert.strictEqual(U.staleWhy(), null);
    },
  },
  {
    name: 'US8 take: equal rows are left out, an unknown value is never written, one calculation, Undo gives the exact values back',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win;
      both(app, (sys) => {
        F.frame(app, { strip: CELLS }); const was = ['fl_pwh', 'fl_qg', 'fl_qo'].map((i) => F.stored(app, app.$(i))), n = watch(app, ['fl_pwh', 'fl_qg', 'fl_qo']);
        W.WTS_takeFrom.register({ id: 'kit', label: 'Nodal Analysis', hint: 'rates, WHP', to: ['flowline'], ready: () => ({ ok: true, when: '21:36' }), rows: () => [{ id: 'fl_pwh', label: 'WHP', now: 'a', next: 'b', value: 1111.125 }, { id: 'fl_qg', label: 'Gas', now: 'a', next: 'b', value: 7.5 }, { id: 'fl_qo', label: 'Oil', now: '1', next: '?', value: null }, { id: 'fl_psep', label: 'Sep P', now: 'same', next: 'same', value: 1 }] });
        W.WTS_takeFrom.register({ id: 'kit2', label: 'Hydrate Management', hint: 'x', to: ['flowline'], ready: () => ({ ok: false, why: 'no result yet' }) });
        const m = W.WTS_takeFrom.menu('flowline'); assert.deepStrictEqual(Array.from(m, (r) => [r.label, r.hint, r.why].join('|')), ['Gas composition|from Gas PVT|No composition for this well yet', 'Nodal Analysis|rates, WHP · 21:36|', 'Hydrate Management|x|no result yet']); assert.deepStrictEqual(Array.from(W.WTS_takeFrom.menu('aga3'), (r) => r.label), ['Gas composition']);      // 6.8: the composition of the well
        m[1].run(); const b = app.find('.wts-take'); assert.strictEqual(b.getAttribute('aria-modal'), 'true'); assert.strictEqual(b.querySelectorAll('.wts-take-r').length, 3); assert.match(b.querySelectorAll('.wts-take-r')[2].textContent, /not known there/); const go = b.querySelector('.wts-b--main'); assert.strictEqual(go.textContent, 'Take 2 values'); assert.strictEqual(W.document.activeElement, go); assert.ok(!b.closest('#pgBody'));
        app.click(go); assert.ok(!app.find('.wts-take')); assert.strictEqual(parseFloat(F.stored(app, app.$('fl_pwh'))), 1111.125, sys); assert.strictEqual(parseFloat(F.stored(app, app.$('fl_qg'))), 7.5); assert.strictEqual(F.stored(app, app.$('fl_qo')), was[2]); assert.strictEqual(n.change, 1, 'one calculation');
        const msg = app.find('.wts-msg'); assert.match(msg.textContent, /^2 values taken from Nodal Analysis/); app.click(msg.querySelectorAll('button')[0]); assert.deepStrictEqual(['fl_pwh', 'fl_qg', 'fl_qo'].map((i) => F.stored(app, app.$(i))), was, sys + ': undo'); assert.ok(!app.find('.wts-msg')); n.off();
        m[1].run(); F.key(app, app.find('.wts-take .wts-b--main'), 'Escape'); assert.ok(!app.find('.wts-take')); assert.strictEqual(F.stored(app, app.$('fl_pwh')), was[0], 'Esc takes nothing');
      });
    },
  },
];
