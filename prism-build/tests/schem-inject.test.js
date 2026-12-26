// Release 6.1, lane L2 item 2.2 (docs/V61-PLAN.md section 7): an injection string (capillary) inside the tubing in the checks, the hand-off, the drawing and the form.
// Numbers by hand: area share d²/D², friction (1/(1 − d²/D²))² · D/(D − d).
//
//   JS1  the checks take the permanent branch, with their own words for the end; a job string keeps its own
//   JS2  the hand-off says what the string takes: 1.11, 1.18, 1.24, 1.46; a tapered tubing, a missing size, two units; the methods register
//   JS3  beside another string: refused with the way out, which works
//   JS4  the drawing: 2 px or more, the colour of a chemical line, a tick at the end, both views, both themes, the legend; without one byte for byte as in 6.0
//   JS5  the form: sizes of Chemical Injection, typed sizes, the valve setting, refusals, units; the change form; without the engine flag as in 6.0
//   JS6  the size and the valve setting of a strapped line (item 2.3): the three places that edit one, their texts, a line on a string that hangs below the
//        wellhead, both unit systems, the report
//   JS7  the coiled tubing lists of the add-string form (item 2.5) and the way to the load check, with a double of WTS_ctpipe; without it the form of 6.0
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4

const fs = require('fs'), path = require('path');
const B = require('./_schem-inner-base.js'), I = require('./_schem-inner.js');
const { plain, freeze } = require('./_schem-env.js');
const WP = 'V61-L2', T = I.TBG;
const BUILD = path.join(__dirname, '..');
const CAP = { kind: 'ct', od_in: 0.25, id_in: 0.152 };
const a1 = (E) => plain(E.L.SAMPLES.a1.build());
const spec = (p) => Object.assign({ in: T, kind: 'work', inject: { set_psi: 1500 }, pipe: CAP, top_ft: 0, bot_ft: 7000 }, p);
const must = (assert, r, m) => { assert.ok(r.ok, (m || '') + ' ' + JSON.stringify(r.error)); return r; };
const inn = (E, M, code) => plain(E.S.checks(M)).filter((c) => (code ? c.code === code : /^INNER_/.test(c.code)));
const share = (d, D) => (d * d) / (D * D), fric = (d, D) => Math.pow(1 / (1 - share(d, D)), 2) * D / (D - d);
// the page
const D = '#wsb_dlg ', q = (app, s) => app.win.document.querySelector(s), qa = (app, s) => Array.from(app.win.document.querySelectorAll(s)), P = (app) => app.win.WTS_schem_page;
const open = (app, M) => { app.win.WTS_schem.FEATURES.velocityTemplate = true; ['home', 'schematic'].forEach((r) => { app.win.WTS_nav(r); app.flush(300); }); P(app).load(plain(M), 't'); app.flush(20); };
const click = (app, el) => { if (!el) throw new Error('no such control'); el.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true })); app.flush(5); };
const act = (app, name, v, scope) => click(app, q(app, (scope || '#wsb_root ') + '[data-act="' + name + '"]' + (v == null ? '' : '[data-v="' + v + '"]')));
const type = (app, k, v) => { const e = q(app, D + '[data-k="' + k + '"]'); if (!e) throw new Error('no field ' + k); e.value = v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); app.flush(2); };
const pick = (app, k, v) => { const e = q(app, D + '[data-k="' + k + '"]'); if (!e) throw new Error('no list ' + k); e.value = v; if (e.value !== v) throw new Error('no option ' + v + ' in ' + k); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(2); };
const val = (app, k) => (q(app, D + '[data-k="' + k + '"]') || {}).value, live = (app) => q(app, D + '[data-wsb-live]').textContent, msg = (app) => q(app, '#wsb_msg').textContent;
const str = (app, name) => P(app).model().strings.filter((s) => s.name === name)[0];

module.exports = [
  { name: 'JS1 an injection string is a permanent string for the checks, with its own words for its end; a job string keeps the words of 6.0', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, add = (p) => must(assert, S.op.addInner(a1(E), spec(p))).M, c = inn(E, add({}));
    assert.deepStrictEqual(c.map((x) => x.sev + ' ' + x.code), ['warn INNER_VALVE', 'note INNER_END']);
    assert.strictEqual(c[0].text, 'Subsurface valve (tubing-retrievable) (Tubing, row 2) cannot close with Injection string through it: it does not shut the well in downhole. Hang the string below it, or show the valve that takes over.');
    assert.strictEqual(c[1].text, 'Injection string ends 2,850.00 ft above the top perforation: chemical enters the tubing there.');
    // 50 ft below the tubing, in the casing; below the top perforation, in the liner
    assert.strictEqual(inn(E, add({ bot_ft: 7650 }), 'INNER_END')[0].text, 'Injection string ends 50.00 ft below Tubing: chemical enters Production casing there. It ends 2,200.00 ft above the top perforation.');
    assert.strictEqual(inn(E, add({ bot_ft: 9900 }), 'INNER_END')[0].text, 'Injection string ends 2,300.00 ft below Tubing: chemical enters Liner there. It ends 50.00 ft below the top perforation.');
    // from 330 ft: below the valve, held by nothing; in a hang-off packer: said to be held
    assert.deepStrictEqual(inn(E, add({ top_ft: 330 })).map((x) => x.code).sort(), ['INNER_END', 'INNER_HANG']); assert.deepStrictEqual(inn(E, add({ top_ft: 330, hang: 'sealed' })).map((x) => x.code), ['INNER_END']);
    // the same string without the mark is a job
    const J = must(assert, S.op.addInner(a1(E), Object.assign(spec({ name: 'Job' }), { inject: null }))).M, j = inn(E, J); assert.deepStrictEqual(j.map((x) => x.sev + ' ' + x.code), ['note INNER_VALVE']); assert.ok(/^Hold .* open while Job is through it/.test(j[0].text));
    // a closed valve blocks both; no word of a job, of coiled tubing or of a flow up the string
    const X = add({}); I.rowOf(X, 'r15').state = 'closed'; assert.ok(inn(E, X, 'INNER_BLOCKED').length === 1);
    [add({}), add({ bot_ft: 7650 }), add({ top_ft: 330 }), X].forEach((M) => plain(S.checks(M)).forEach((x) => assert.ok(!/job|coiled|loading check|it stands in/.test(x.text), x.text)));
    // fit and volumes as for every string inside: 0.25 in OD, 0.152 in ID over 7,000 ft
    const v = plain(S.innerOf(X, X.strings.filter((s) => s.inject)[0].id)); assert.ok(Math.abs(v.vol.in_bbl - 0.000971426 * 0.152 * 0.152 * 7000) < 1e-3, 'the content of the string ' + v.vol.in_bbl);
  } },
  { name: 'JS2 the hand-off says how much of the flow area the string takes and what that does to the friction', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, said = (M, o) => { const x = plain(S.wp.exportTo(M, o)); assert.ok(x.ok, JSON.stringify(x)); return x.said.filter((t) => /Injection string/.test(t)); };
    [[0.25, 2.992, '1.11'], [0.375, 2.992, '1.18'], [0.25, 1.61, '1.24'], [0.375, 1.61, '1.46']].forEach(([d, w, f]) => {
      assert.strictEqual(fric(d, w).toFixed(2), f, 'the number of the plan'); const M = a1(E); M.strings.forEach((s) => { if (s.id === T) { s.pipe.id_in = w; s.rows.forEach((r) => { if (r.kind === 'tubing') r.id_in = w; }); } });
      const R = must(assert, S.op.addInner(M, spec({ pipe: { kind: 'ct', od_in: d, id_in: 0.1 } }))).M;
      [undefined, { flow: 'host' }].forEach((o) => assert.deepStrictEqual(said(R, o), ['Injection string is left out: the flow is up Tubing. It takes ' + (share(d, w) * 100).toFixed(1) + ' % of the flow area; the friction there is about ' + f + ' times higher than shown (estimate).']));
    });
    // a tapered tubing, 4-1/2" (3.958) over 3-1/2" (2.992): the narrower one counts; a size that is missing gives no number
    const t10 = I.models(E).IN10, h = plain(must(assert, S.op.removeString(t10, 's100')).M), R = must(assert, S.op.addInner(h, spec({}))).M; assert.ok(/It takes up to 0\.7 % of the flow area; the friction there is up to 1\.11 times higher/.test(said(R)[0]), said(R)[0]);
    assert.strictEqual(said(must(assert, S.op.addInner(a1(E), spec({ pipe: { kind: 'ct' } }))).M)[0], 'Injection string is left out: the flow is up Tubing. What it takes from the flow area is not worked out: a size is missing or does not fit.');
    // annulus flow; beside a velocity string above it
    assert.deepStrictEqual(said(must(assert, S.op.addInner(a1(E), spec({}))).M, { wp: { well: { path: 'annulus' } } }), ['The well model is set to annulus flow, between the casing and Tubing: Injection string is an injection string and is left out.']);
    const reg = plain((E.win.WTS_methods || {}).queue || []).filter((m) => /^schem\./.test(m.key)), m = reg.filter((x) => x.key === 'schem.inner_inject')[0]; assert.ok(m && m.status === 'assumption' && m.isDefault === false && reg.every((x) => x.status === 'assumption'), JSON.stringify(m));
  } },
  { name: 'JS3 at the depths of another string inside: refused with the way out, and the way out works', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, V = I.models(E).IN1, r = S.op.addInner(V, spec({})); assert.strictEqual(r.error.code, 'OVERLAP'); assert.strictEqual(r.error.text, 'Velocity string is already inside Tubing from 330.00 ft to 7,000.00 ft. Strap the line on Velocity string instead.');
    const l = must(assert, S.op.addLine(V, { kind: 'chem', sid: 's100', toRow: 'r105', od_in: 0.25, id_in: 0.152 })); assert.strictEqual(plain(S.injection(l.M))[0].how, 'strapped');
    assert.ok(!/Strap/.test(S.op.addInner(V, Object.assign(spec({}), { inject: null })).error.text), 'the words of 6.0 for every other string');
    assert.ok(!/Strap/.test(S.op.addInner(I.models(E).IN5, spec({})).error.text), 'nothing is strapped on a coiled tubing job');
    const two = must(assert, S.op.addInner(V, spec({ top_ft: 7000, bot_ft: 7500 }))).M, id = two.strings.filter((s) => s.inject)[0].id; assert.ok(/Strap the line on Velocity string/.test(S.op.updateString(two, id, { top_ft: 6000 }).error.text));
  } },
  { name: 'JS4 the drawing: a line of 2 px or more in the colour of a chemical line with a tick at its end, in both views and the legend; nothing changes without one', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, Q = E.D, M = freeze(must(assert, S.op.addInner(a1(E), spec({}))).M), id = M.strings.filter((s) => s.inject)[0].id, rid = M.strings.filter((s) => s.inject)[0].rows[0].id;
    const COL = { dark: '#3fb950', paper: '#1e7a34' }, group = (svg) => { const a = svg.indexOf('<g data-wsb="row" data-id="' + rid + '"'); assert.ok(a !== -1); return svg.slice(a, svg.indexOf('</g>', a)); };
    ['dark', 'paper'].forEach((theme) => [900, 390, 330].forEach((width) => {
      const g = group(Q.svg(M, S.ctxOf(M), { width, height: 700, theme }).svg), w = /<line [^>]*stroke="([^"]+)" stroke-width="([\d.]+)"/.exec(g); assert.ok(w && w[1] === COL[theme] && +w[2] >= 2 && +w[2] <= 3, theme + ' ' + width + ': ' + g); assert.strictEqual(g.split('data-part="inject-end"').length, 2, 'one tick'); assert.ok(!/#b83aa0|#cc4fb2/.test(g));
      const t = Q.trueView(M, S.ctxOf(M), { width, height: 700, theme }).svg, h = group(t), z = Array.from(h.matchAll(/stroke="(#[0-9a-f]{6})" stroke-width="([\d.]+)"/g)); assert.ok(z.some((x) => x[1] === COL[theme] && +x[2] >= 2), h); assert.strictEqual(t.split('data-part="inject-end"').length, 2);
    }));
    // no size: dashed, and no wider than the smallest one drawn
    const N = must(assert, S.op.addInner(a1(E), spec({ pipe: { kind: 'ct' } }))).M; assert.ok(/stroke-dasharray/.test(group(Q.svg(N, S.ctxOf(N), { width: 900 }).svg))); assert.ok(/stroke-dasharray/.test(group(Q.trueView(N, S.ctxOf(N), { width: 900 }).svg)));
    // the legend: a row of its own, not the one of a string inside the tubing; both when both are there
    let L = Q.legend(M, {}); assert.ok(L.inject === 1 && L.inside === true && /Injection string inside the tubing/.test(L.svg) && !/>String inside the tubing/.test(L.svg));
    const two = must(assert, S.op.addInner(must(assert, S.op.addInner(a1(E), { in: T, kind: 'tubing', pipe: { kind: 'tubing', od_in: 1.9, id_in: 1.61 }, top_ft: 330, bot_ft: 5000, hang: 'open', equip: false })).M, spec({ top_ft: 5000 }))).M; L = Q.legend(two, {}); assert.ok(L.inject === 1 && L.inside === true);
    assert.ok(!('inject' in Q.legend(I.models(E).IN5, {})) && /1\/4" in Tubing/.test(Q.svg(M, S.ctxOf(M), { width: 900 }).svg.replace(/&quot;/g, '"')), 'named with its size');
    // the engines of the drawing as they were before this item: the same picture for every example and fixture model without such a string
    const F = B.load({ edit: { '49-calc-schem-draw.js': (s) => s.replace(/S\.src\.inject/g, 'false'), '49-calc-schem-true.js': (s) => s.replace(/S\.src\.inject/g, 'false') } }), ms = B.models(E), im = I.models(E); Object.keys(im).forEach((k) => { ms['inner ' + k] = im[k]; }); assert.ok(Object.keys(ms).length >= 70);
    Object.keys(ms).filter((k) => /^inner|^sample/.test(k)).forEach((k) => { const c = (X) => [X.D.svg(ms[k], X.S.ctxOf(ms[k]), { width: 900 }).svg, X.D.trueView(ms[k], X.S.ctxOf(ms[k]), { width: 900 }).svg, X.D.legend(ms[k], {}).svg, JSON.stringify(X.D.layout(ms[k], X.S.ctxOf(ms[k]), { width: 900 }))].join(); assert.ok(c(E) === c(F), k); });
    assert.ok(id);
  } },
  { name: 'JS5 the form: the sizes of Chemical Injection, a typed size, the valve setting, refusals, Metric, the change form', wp: WP, run(app, assert) {
    app.win.WTS_ctpipe = undefined;      // the lists of coiled tubing sizes are JS7's
    const lib = app.win.WTS_schem_lib; open(app, lib.SAMPLES.a1.build()); const p = P(app), before = JSON.stringify(p.model());
    act(app, 'addstr', 'inner'); assert.deepStrictEqual(qa(app, D + '[data-k="what"] option').map((o) => o.textContent), ['Velocity string (permanent)', 'Coiled tubing (a job)', 'Injection string (small bore)']);
    pick(app, 'size', '1.9|2.9'); pick(app, 'what', 'inj'); assert.deepStrictEqual([val(app, 'size'), val(app, 'hang'), val(app, 'set')], ['', 'wellhead', '']); assert.ok(!q(app, D + '[data-k="eq"]') && !q(app, D + '[data-k="wt"]'));
    const caps = app.win.WTS_chemlib.capillary.map((c) => 'cap:' + c.key); assert.ok(caps.length >= 4); assert.deepStrictEqual(qa(app, D + '[data-k="size"] option').map((o) => o.value), [''].concat(caps, ['other', 'none']));
    act(app, 'addgo', null, D); assert.ok(/Pick a size/.test(msg(app))); pick(app, 'size', 'cap:c250_049'); assert.ok(/cannot close on it\./.test(live(app)) && /\u26a0/.test(live(app)), live(app));
    type(app, 'bot', '7000'); type(app, 'set', '-5'); act(app, 'addgo', null, D); assert.ok(/not a pressure above 0/.test(msg(app)), msg(app)); assert.strictEqual(JSON.stringify(p.model()), before, 'nothing is stored');
    type(app, 'set', '1500'); act(app, 'addgo', null, D); let s = plain(str(app, 'Injection string')); assert.ok(s, msg(app)); assert.deepStrictEqual([s.kind, s.in, s.inject, s.pipe.kind, s.pipe.od_in, s.pipe.id_in, s.rows.length], ['work', T, { set_psi: 1500 }, 'ct', 0.25, 0.152, 1]);
    // the quick list and the chips of such a string
    p.api().setSid(s.id); app.flush(5); const quick = qa(app, '[data-wsb-ext="lib"] .wsb-l-t').map((x) => x.getAttribute('data-v')); assert.ok(quick.includes('checkv') && !quick.includes('hangpack') && !quick.includes('tpl') && !quick.includes('packer'), quick.join());
    // the change form: the setting is there, is changed, is taken off; the string stays an injection string
    act(app, 'chstr'); assert.strictEqual(val(app, 'set'), '1500'); type(app, 'set', '2000'); act(app, 'addgo', null, D); assert.deepStrictEqual(plain(str(app, 'Injection string').inject), { set_psi: 2000 }, msg(app));
    act(app, 'chstr'); type(app, 'set', 'x'); act(app, 'addgo', null, D); assert.ok(/not a pressure/.test(msg(app))); type(app, 'set', ''); act(app, 'addgo', null, D); assert.deepStrictEqual(plain(str(app, 'Injection string').inject), { set_psi: null });
    act(app, 'chstr'); pick(app, 'in', ''); act(app, 'addgo', null, D); assert.ok(str(app, 'Injection string').in === T && /injection string is a job string inside/.test(msg(app)), msg(app)); p.api().close(); act(app, 'rmstr'); assert.ok(!str(app, 'Injection string'));
    // Metric, a typed size
    app.win.WTS_units.setSystem('metric'); app.flush(20); act(app, 'addstr', 'inner'); pick(app, 'what', 'inj'); assert.ok(!/ in\b|psi/.test(q(app, D + '.wsb-form').textContent.replace(/in the|inside/g, '')), q(app, D + '.wsb-form').textContent); pick(app, 'size', 'other'); act(app, 'addgo', null, D); assert.ok(/6\.35 mm/.test(msg(app)), msg(app));
    type(app, 'dia', '6.35'); type(app, 'idi', '4'); type(app, 'bot', '2100'); type(app, 'set', '10000'); act(app, 'addgo', null, D); s = str(app, 'Injection string'); assert.ok(s, msg(app)); [[s.pipe.od_in, 0.25], [s.pipe.id_in, 4 / 25.4], [s.inject.set_psi, 10000 / 6.89476]].forEach(([a, b]) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)); app.win.WTS_units.setSystem('imperial'); app.flush(20);
    // 0.25 x 0.152 in: 3.861 mm in the add form after a change of the unit, and in the change form; the stored value is not touched by it
    act(app, 'rmstr'); act(app, 'addstr', 'inner'); pick(app, 'what', 'inj'); pick(app, 'size', 'other'); type(app, 'dia', '0.375'); type(app, 'idi', '0.152'); type(app, 'bot', '7000'); app.win.WTS_units.setSystem('metric'); app.flush(20); assert.deepStrictEqual([val(app, 'dia'), val(app, 'idi')], ['9.525', '3.861']);
    act(app, 'addgo', null, D); assert.deepStrictEqual([str(app, 'Injection string').pipe.od_in, str(app, 'Injection string').pipe.id_in], [0.375, 0.152], msg(app)); act(app, 'chstr'); assert.deepStrictEqual([val(app, 'dia'), val(app, 'idi')], ['9.525', '3.861']); type(app, 'set', '9000'); app.win.WTS_units.setSystem('imperial'); app.flush(20); assert.deepStrictEqual([val(app, 'dia'), val(app, 'idi')], ['0.375', '0.152']); act(app, 'addgo', null, D); assert.deepStrictEqual([str(app, 'Injection string').pipe.od_in, str(app, 'Injection string').pipe.id_in], [0.375, 0.152], msg(app));
    // a job string has no such field; an engine without the flag offers nothing of it
    act(app, 'rmstr'); act(app, 'addstr', 'inner'); pick(app, 'what', 'ct'); assert.ok(!q(app, D + '[data-k="set"]') && q(app, D + '[data-k="wt"]')); p.api().close();
    app.win.WTS_schem.INJECT = undefined; act(app, 'addstr', 'inner'); assert.strictEqual(qa(app, D + '[data-k="what"] option').length, 2);
  } },
  { name: 'JS6 the size and the valve setting of a strapped line: well data, library pane, row panel, report; a line on a hung string says where it starts', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, W = '[data-wsb-view="well"] ', find = (k, scope) => q(app, scope + '[data-k="' + k + '"]'), set = (scope, k, v) => { const e = find(k, scope); if (!e) throw new Error('no field ' + k); if (e.tagName === 'SELECT') app.select(e, v); else app.input(e, v); app.flush(5); }, lines = () => plain(P(app).model().lines), last = () => lines()[lines().length - 1];
    const M = plain(must(assert, S.op.placeAt(app.win.WTS_schem_lib.SAMPLES.a1.build(), T, { kind: 'cim', len_ft: 6 }, 5000)).M); open(app, M); const n = lines().length, sec = () => { P(app).api().open('well', { sec: 'lines' }); app.flush(5); }, vt = () => q(app, W).textContent;
    sec(); assert.ok(find('nl.od_in', W) && !find('nl.set_psi', W), 'a hydraulic line has a size and no valve setting'); set(W, 'nl.kind', 'chem'); set(W, 'nl.name', 'CI line'); set(W, 'nl.od_in', '3/8'); set(W, 'nl.id_in', '0.277'); set(W, 'nl.set_psi', '0'); act(app, 'lnadd', null, W); assert.strictEqual(lines().length, n); assert.ok(/Valve opens at: Give the opening pressure as a number in psi/.test(vt()), vt());
    set(W, 'nl.set_psi', '1500'); act(app, 'lnadd', null, W); let l = last(); assert.deepStrictEqual([l.kind, l.od_in, l.id_in, l.set_psi], ['chem', 0.375, 0.277, 1500]); assert.ok(/5,000\.00 ft long, ends at 5,000\.00 ft/.test(vt()), vt());
    const k = 'ln.' + l.id + '.'; set(W, k + 'id_in', '0.4'); assert.ok(/must be smaller than its outside diameter/.test(vt())); app.key(find(k + 'id_in', W), 'Escape'); set(W, k + 'set_psi', ''); assert.ok(!('set_psi' in last())); set(W, k + 'set_psi', '900'); assert.strictEqual(last().set_psi, 900); set(W, k + 'od_in', '9.525 mm'); assert.ok(Math.abs(last().od_in - 0.375) < 1e-9);
    // the report names them
    app.win.calcSchematic(); app.flush(5); assert.ok(/OD 0\.375 in, ID 0\.277 in, valve opens at 900 psi/.test(q(app, '#wsb_res').textContent), 'report');
    // what was typed and is not stored yet follows the unit system
    set(W, 'nl.kind', 'chem'); set(W, 'nl.od_in', '0.25'); set(W, 'nl.set_psi', '1000'); app.win.WTS_units.setSystem('metric'); app.flush(20); sec(); assert.deepStrictEqual([find('nl.od_in', W).value, find(k + 'od_in', W).value], ['6.35', '9.525']); assert.ok(/^689[45]/.test(find('nl.set_psi', W).value), find('nl.set_psi', W).value); assert.ok(!/\bpsi\b| in\)/.test(vt()), vt()); app.win.WTS_units.setSystem('imperial'); app.flush(20); P(app).api().close(); app.flush(5);
    // the row panel
    P(app).api().setSid(T); P(app).api().select ? P(app).api().select([l.toRow]) : P(app).select([l.toRow]); app.flush(5); const R = '#wsb_root '; assert.ok(find('ln_od:' + l.id, R), 'the card of the line'); set(R, 'ln_set:' + l.id, '1200'); assert.strictEqual(last().set_psi, 1200); set(R, 'ln_id:' + l.id, '0'); assert.strictEqual(last().id_in, 0.277); set(R, 'ln_id:' + l.id, '0.25'); assert.strictEqual(last().id_in, 0.25);
    // the library pane
    const L = '[data-wsb-ext="lib"] '; P(app).api().setSid(T); act(app, 'libpane', 'line', L); set(L, 'ln_kind', 'chem'); set(L, 'ln_od', '0.25'); set(L, 'ln_id', 'abc'); act(app, 'liblinego', null, L); assert.ok(/ID: give a number above 0/.test(q(app, L + '[data-b="pane"]').textContent)); set(L, 'ln_id', '0.152'); set(L, 'ln_set', '10 MPa'); act(app, 'liblinego', null, L); l = last(); assert.deepStrictEqual([l.od_in, l.id_in], [0.25, 0.152]); assert.ok(Math.abs(l.set_psi - 10000 / 6.89476) < 1e-3, String(l.set_psi)); assert.strictEqual(lines().length, n + 2);
    // on a string that hangs from 330 ft: where the line starts and that the part above is not counted; injection() asks for its length
    const H = plain(must(assert, S.op.addLine(I.models({ S, L: app.win.WTS_schem_lib }).IN1, { kind: 'chem', sid: 's100', toRow: 'r103', od_in: 0.25, id_in: 0.152 })).M); P(app).load(H, 't'); app.flush(10); sec();
    assert.ok(/6,635\.00 ft long, from 330\.00 ft, where Velocity string hangs; the part above is not counted; it ends at 6,965\.00 ft/.test(vt()), vt()); assert.strictEqual(S.linePath(H, H.lines[H.lines.length - 1].id).hung, true); assert.ok(!('hung' in S.linePath(H, H.lines[0].id)), 'a line on the tubing has no such key'); assert.strictEqual(plain(S.injection(H))[0].runWhy, 'hung');
    // a wellhead on the seabed: every string starts there, so nothing hangs below it and the text of 6.0 stays
    const sea = plain(app.win.WTS_schem_lib.SAMPLES.a1.build()); sea.strings.forEach((s) => { s.top_ft += 1200; }); sea.lines = [{ id: 'l' + sea.next, kind: 'chem', name: '', sid: T, toRow: 'r17', side: 'L', clamp: 'none', ch: 1 }]; sea.next++; assert.ok(!('hung' in S.linePath(sea, sea.lines[0].id)));
    Object.keys(app.win.WTS_schem_lib.SAMPLES).forEach((k) => { const X = plain(app.win.WTS_schem_lib.SAMPLES[k].build()); X.lines.forEach((z) => assert.ok(!('hung' in S.linePath(X, z.id)), k)); });
    // an engine without the flag shows none of the fields
    S.INJECT = undefined; P(app).api().close(); sec(); assert.ok(!find('nl.od_in', W)); S.INJECT = 1;
  } },
  { name: 'JS7 coiled tubing by OD and wall: ID and weight are worked out; what cannot be is refused; the load check is one press away', wp: WP, run(app, assert) {
    // the contract of docs/V61-PLAN.md 3.6, written here so that this test does not depend on the file of the other lane
    const real = app.win.WTS_ctpipe, DBL = { ODS: [1, 1.25, 1.5, 1.75, 2, 2.375, 2.625, 2.875, 3.25, 3.5], WALLS: [0.080, 0.109, 0.134, 0.156, 0.250], props: (od, t) => (od - 2 * t > 0.8 ? { ok: true, id_in: od - 2 * t, wt_ppf: 0.2833 * 12 * Math.PI * t * (od - t) } : { ok: false, code: 'BAD_WALL' }) };
    app.win.WTS_ctpipe = undefined; open(app, app.win.WTS_schem_lib.SAMPLES.a1.build()); const p = P(app), hint = () => qa(app, D + '.wsb-hint').map((e) => e.textContent).join(' ');
    act(app, 'addstr', 'inner'); pick(app, 'what', 'ct'); assert.strictEqual(val(app, 'size'), 'other'); assert.ok(!q(app, D + '[data-k="cod"]') && /Coiled tubing sizes are not listed/.test(hint())); p.api().close();
    app.win.WTS_ctpipe = DBL; act(app, 'addstr', 'inner'); assert.ok(!qa(app, D + '[data-k="size"] option').some((o) => o.value === 'ctp')); pick(app, 'what', 'ct'); assert.strictEqual(val(app, 'size'), 'ctp'); assert.ok(!q(app, D + '[data-k="dia"]') && /certificate/.test(hint()) && !/not listed/.test(hint()));
    assert.deepStrictEqual(qa(app, D + '[data-k="cod"] option').map((o) => o.value), ['', '1', '1.25', '1.5', '1.75', '2', '2.375', '2.625'], 'only what passes 2.867 in');
    type(app, 'bot', '7000'); const before = JSON.stringify(p.model()); act(app, 'addgo', null, D); assert.ok(/Pick the OD/.test(msg(app))); pick(app, 'cod', '1'); act(app, 'addgo', null, D); assert.ok(/Pick the wall/.test(msg(app))); pick(app, 'cwl', '0.25'); act(app, 'addgo', null, D); assert.ok(/does not go with that OD/.test(msg(app))); assert.strictEqual(JSON.stringify(p.model()), before);
    pick(app, 'cod', '1.75'); pick(app, 'cwl', '0.134'); assert.ok(/ID 1\.482 in, 2\.31 lb\/ft \(worked out from OD and wall\)/.test(live(app)), live(app)); act(app, 'addgo', null, D);
    const s = plain(str(app, 'Coiled tubing')); assert.ok(s, msg(app)); assert.deepStrictEqual([s.kind, s.pipe.kind, s.pipe.od_in, 'inject' in s], ['work', 'ct', 1.75, false]); assert.ok(Math.abs(s.pipe.id_in - 1.482) < 1e-9 && Math.abs(s.pipe.wt_ppf - 2.3128) < 1e-3, JSON.stringify(s.pipe));
    // the row panel: the way to the load check, for coiled tubing inside the tubing only
    const R = '#wsb_root [data-act="rowloads"]'; p.select([s.rows[0].id]); app.flush(5); assert.ok(q(app, R)); p.select([str(app, 'Tubing').rows[0].id]); app.flush(5); assert.ok(!q(app, R)); p.select([s.rows[0].id]); app.flush(5); let went = ''; const nav = app.win.WTS_nav; app.win.WTS_nav = (r) => { went = r; }; click(app, q(app, R)); app.win.WTS_nav = nav; assert.strictEqual(went, 'integrity');
    app.win.WTS_ctpipe = real; click(app, q(app, R)); app.flush(50); app.win.WTS_ctpipe = DBL; assert.strictEqual(app.el('ig_tab_4').getAttribute('aria-selected'), 'true'); assert.ok(app.el('ig_ct_s0_od'), 'the card is open on its tab (review of 6.1, GUI61-5)'); app.hook.nav('schematic'); app.flush(50); P(app).select([s.rows[0].id]); app.flush(5);
    p.load(plain(I.models({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib }).IN1), 't'); p.select(['r102']); app.flush(5); assert.ok(!q(app, R), 'jointed pipe has no such check');
    // Metric; a size picked for another kind of string is not kept
    app.win.WTS_units.setSystem('metric'); app.flush(20); open(app, app.win.WTS_schem_lib.SAMPLES.a1.build()); act(app, 'addstr', 'inner'); pick(app, 'what', 'ct'); pick(app, 'cod', '1.75'); pick(app, 'cwl', '0.134'); assert.ok(/ID 37\.643 mm, 3\.44 kg\/m/.test(live(app)) && !/\d in\b|lb\/ft/.test(live(app)), live(app)); pick(app, 'what', 'vel'); assert.strictEqual(val(app, 'size'), ''); pick(app, 'what', 'inj'); assert.strictEqual(val(app, 'size'), ''); app.win.WTS_units.setSystem('imperial'); app.win.WTS_ctpipe = real;
  } },
  { name: 'JS8 an injection string needs no end of its own: checklist, offered lines and chips (review of 6.1, GUI61-3, GUI61-9)', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem; open(app, app.win.WTS_schem_lib.SAMPLES.a1.build()); const p = P(app), side = () => q(app, '#wsb_root').textContent, next = () => (/Next: an end on every inner string/.test(side()));
    assert.ok(!next()); const M = plain(must(assert, S.op.addInner(p.model(), app.toWin({ in: T, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, name: 'DHCI' }))).M); p.load(M, 't'); app.flush(10); assert.ok(!next(), 'the injection valve is its end');
    p.select([M.strings.filter((s) => s.inject)[0].rows[0].id]); app.flush(10); assert.ok(/DHCI to 6,?\d00 ft/.test(side()) && /pull the DHCI/.test(side()) && !/dHCI/.test(side()));
    // a coiled tubing string without an end is still open, and the line that is offered names it and reads
    const N = plain(must(assert, S.op.addInner(app.win.WTS_schem_lib.SAMPLES.a1.build(), app.toWin({ in: T, kind: 'work', pipe: { kind: 'ct', od_in: 1.5, id_in: 1.25 }, top_ft: 0, bot_ft: 7000, name: 'CT job' }))).M); p.load(N, 't'); app.flush(10);
    const b = qa(app, '#wsb_root [data-act="fill"]').filter((e) => /wireline entry guide/.test(e.getAttribute('data-v') || ''))[0]; assert.ok(next(), 'a bare string is still open'); { assert.ok(b && /^wireline entry guide at 7000 ft on string \d+$/.test(b.getAttribute('data-v')), b && b.getAttribute('data-v')); const r = plain(app.win.WTS_schem_cmd.plan(app.toWin(N), b.getAttribute('data-v'), app.toWin({ metric: false, sid: T }))); assert.ok(r.ok, JSON.stringify(r.lines)); assert.ok(r.M2.strings.filter((s) => s.name === 'CT job')[0].rows.some((x) => /guide/i.test(x.name)), JSON.stringify(r.lines)); }
  } }
];
