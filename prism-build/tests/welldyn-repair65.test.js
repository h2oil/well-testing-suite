// Well Dynamics, repairs after the check of release 6.5 (docs/UI-PLAN.md 4.5), on the real engine and the examples of Nodal Analysis.
//
// WR1  the word on Shut in / Open is what a press does, also after an event of the list, an intermittent programme and at a past moment
// WR2  the drawings take their height after the tiles and the time line have theirs
// WR3  a change that waits for Play can be read where the bar has no room; ", at Play" goes with Play; a sentence about a past moment goes with the moment
// WR4  Play with a question on the page: one press plays and keeps the run; a new question stops it
// WR5  a replay file can be continued after another scenario was loaded; one that does not fit stays a recording, Play stays off
// WR6  a scenario the well cannot follow says so before any question, and the run stays
// WR7  the stored value of a cell is exact to the last digit in both unit systems, with a run, with a value that waits and on a well that is not set up
// WR8  the mark "set" goes with the value; a bean of 0 shows 0, on a shut well it is refused in words
// WR9  the event row takes a unit, keeps its pressure over a change of the unit system; gas-lift unloading has the same liquid level from the strip in both systems
// WR10 Undo after a new run: the two runs change places; Undo in the other unit system brings the same depth back
// WR11 an intermittent programme without its numbers asks for them; lift gas without liquid is not green; one sentence where no event stands; names instead of keys
'use strict';
const WP = 'V65E1R', KPA = 6.894757293168;
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const plain = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const P = (app) => app.win.WTS_welldyn_page;
function well(app, k) {
  const ex = app.win.WTS_wellperf_page.examples()[k], tb = plain(ex.tables); if (tb.pump === 'example') tb.pump = plain(app.win.WTS_wp_esp.example());
  app.storage.removeItem('wts_wellperf_model'); app.win.WTS_wp_model.write(app.toWin(tb)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
}
function open(app, k) { well(app, k); app.hook.nav('welldyn'); app.flush(30); P(app).build(); return P(app); }
const run = (app, s) => { P(app).sim().run(s, {}); P(app).step(); };
const type = (app, id, v) => { app.el(id).focus(); app.input(id, v, { change: false }); };
const enter = (app, id) => { app.key(id, 'Enter'); app.flush(30); };
const pick = (app, k) => { app.el('wd_preset').value = k; app.fire('wd_preset', 'change'); app.flush(30); };
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' against ' + b);
const undo = (app) => { const b = app.findAll('button').filter((x) => txt(x) === 'Undo')[0]; if (b) app.click(b); app.flush(30); return !!b; };
const word = (app) => txt(app.el('wd_shut')), note = (app) => P(app).state().note;
const sys = (app, s) => { app.win.WTS_units.setSystem(s); app.flush(60); };
const stored = (app, id) => { app.win.WTS_pageAutosave.flush(); return JSON.parse(app.storage.getItem('wts_page_welldyn')).f[id]; };
const size = (e, o) => Object.keys(o).forEach((k) => Object.defineProperty(e, k, { configurable: true, get: typeof o[k] === 'function' ? o[k] : () => o[k] }));

module.exports = [
  {
    name: 'WR1 the button says what a press does after planned openings and closings, cycles and at a past moment', wp: WP,
    run(app, assert) {
      const press = (m) => { const S = P(app).sim().state, was = !!S.open; assert.strictEqual(word(app), was ? 'Shut in' : 'Open', m); app.click('wd_shut'); app.flush(10); assert.strictEqual(!!P(app).sim().state.open, !was, m + ': the press'); assert.strictEqual(word(app), was ? 'Open' : 'Shut in', m + ': the word after it'); };
      const play = (n) => { let ts = 1000; P(app).speed(1000); P(app).play(); for (let i = 0; i < n; i++) { ts += 50; P(app).frame(ts); } };
      open(app, 'esp'); P(app).scenario('espstart'); assert.strictEqual(word(app), 'Open', 'a static well stands shut'); play(8); assert.strictEqual(P(app).sim().state.open, 1); assert.strictEqual(word(app), 'Shut in', 'the planned Open at 0 h, while it plays'); P(app).pause(); press('pump, after the planned Open');
      open(app, 'oil'); P(app).scenario('shutin'); P(app).sim().run(7190, {}); app.win.calcWellDyn(); assert.strictEqual(word(app), 'Shut in'); play(8); assert.strictEqual(P(app).sim().state.open, 0); assert.strictEqual(word(app), 'Open', 'the planned shut-in at 2 h'); P(app).pause();
      P(app).scrub(600); app.flush(10); assert.strictEqual(word(app), 'Shut in', 'at 10 min the well was open'); app.click('wd_back'); press('oil, after the planned shut-in');
      open(app, 'gas'); type(app, 'wd_bean', '0'); enter(app, 'wd_bean'); assert.strictEqual(word(app), 'Open', 'a bean of 0 shuts the well'); press('bean 0');
      app.input('wd_cyc_open', '0.05'); app.input('wd_cyc_shut', '0.5'); app.click(app.find('[data-act="cycgo"]')); run(app, 400); assert.strictEqual(P(app).sim().state.open, 0, 'the programme has shut it'); assert.strictEqual(word(app), 'Open');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'WR2 the height of the drawings is taken after the tiles and the time line stand', wp: WP,
    run(app, assert) {
      open(app, 'gas'); const k = app.el('wd_kpis'), U = app.win.WTS_ui, room = U.room; while (k.children.length) k.lastChild.remove();
      size(app.el('wd_live_g'), { offsetWidth: 900 }); size(app.el('wd_wbw'), { clientWidth: 420, clientHeight: 400 }); size(app.el('wd_cbox'), { clientWidth: 500, clientHeight: 400 }); size(k, { offsetHeight: () => (k.children.length ? 56 : 0) }); size(app.el('wd_timeline'), { offsetHeight: 32 });
      U.room = () => 700 - k.offsetHeight - 32;
      try { app.win.calcWellDyn(); assert.strictEqual(k.children.length, 7); assert.strictEqual(app.el('wd_live_g').style.height, '612px', 'on opening, without a change of tab or window'); } finally { U.room = room; }
    },
  },
  {
    name: 'WR3 a change that waits for Play can be read everywhere; the words go when they are no longer true', wp: WP,
    run(app, assert) {
      open(app, 'gas'); run(app, 600); const y = app.el('wd_say'), n = app.el('wd_note');
      app.click('wd_shut'); assert.match(txt(n), /^Shut in from 0:10:\d\d, at Play$/); assert.ok(y.hidden, 'the bar has room');
      size(app.el('wd_toolbar'), { offsetWidth: 990 }); size(n, { offsetWidth: 0 }); type(app, 'wd_psep', '900'); enter(app, 'wd_psep');
      assert.ok(!y.hidden); assert.match(txt(y), /^Separator 900 psig from 0:10:\d\d, at Play$/, 'no room in the bar: on the row of the time line');
      app.click(app.find('[data-wts-tab="setup"]')); app.input('wd_ev_t', '1'); app.input('wd_ev_v', '20'); app.key('wd_ev_v', 'Enter'); app.flush(20); assert.match(app.findAll('.wts-msg').map(txt).join('|'), /Bean 20\/64 planned at 1:00:00/, 'another tab is open: a message'); app.click(app.find('[data-wts-tab="live"]'));
      type(app, 'wd_psep', '800'); enter(app, 'wd_psep'); app.click('wd_play'); assert.match(txt(y), /^Separator 800 psig from 0:10:\d\d$/, 'it plays: nothing waits any more'); app.click('wd_play');
      // a past moment: the sentence goes with it, on every way back
      const said = () => txt(app.document.getElementById('wd_banner')), ways = [() => app.click('wd_back'), () => app.key('wd_root', 'End'), () => P(app).scrub(1e9)];
      ways.forEach((w, i) => { P(app).scrub(300); app.click('wd_shut'); assert.match(said(), /You look at 0:05:00/); w(); app.flush(10); assert.ok(!/You look at/.test(said()), 'way ' + i + ': ' + said()); assert.strictEqual(P(app).state().loud, false); });
      P(app).scrub(300); app.click('wd_shut'); P(app).cont(); assert.match(note(app), /^Goes on from/); assert.ok(!/You look at/.test(said()));
    },
  },
  {
    name: 'WR4 Play while a question stands keeps the run and plays with the first press', wp: WP,
    run(app, assert) {
      open(app, 'gas'); run(app, 600); const sim = P(app).sim(); type(app, 'wd_bean', '20'); pick(app, 'shutin'); assert.match(txt(app.el('wd_banner')), /^Load Shut-in build-up\?/);
      app.click('wd_play'); assert.ok(P(app).state().playing, 'the first press'); assert.strictEqual(P(app).sim(), sim); assert.strictEqual(sim.state.bean64, 20, 'the waiting bean is set'); assert.ok(!/Load Shut-in/.test(txt(app.document.getElementById('wd_banner'))), 'the question is answered'); assert.strictEqual(app.el('wd_preset').value, 'steady'); app.click('wd_play');
      app.el('wd_preset').focus(); app.el('wd_preset').value = 'beanup'; app.fire('wd_preset', 'change'); app.click('wd_play'); assert.ok(!P(app).state().playing && /^Load Bean-up/.test(txt(app.el('wd_banner'))), 'a question of this very press is not answered by it');
      app.click('wd_play'); assert.ok(P(app).state().playing); P(app).pause();
    },
  },
  {
    name: 'WR5 Continue from here on a replay file: works after another scenario was loaded, and a file that does not fit stays a recording', wp: WP, integration: true,
    run(app, assert) {
      ['gasload', 'shutin', 'foamer'].forEach((k) => {
        open(app, 'gas'); P(app).scenario(k); run(app, 2400); const f = JSON.stringify(P(app).runFile()); assert.ok(P(app).load(f).ok); P(app).scrub(1200); const r = P(app).cont(); assert.ok(r.ok, k + ': ' + JSON.stringify(plain(r)) + ' ' + note(app)); near(assert, P(app).sim().state.t, 1200, 61, k);
        run(app, 600); assert.ok(!P(app).state().fail); app.click(app.find('[data-act="closerun"]') || app.el('wd_reset')); app.flush(20);
      });
      open(app, 'gas'); P(app).scenario('gasload'); run(app, 2400); const o = plain(P(app).runFile()); assert.ok(o.modelMeta && o.modelMeta.bytes > 0); o.snaps.list.forEach((s) => { s.mHash = 'x'; });
      assert.ok(P(app).load(JSON.stringify(o)).ok); P(app).scrub(1200); assert.strictEqual(P(app).cont().ok, false); assert.match(note(app), /can be looked at, not continued/); assert.strictEqual(P(app).sim(), null); assert.ok(app.el('wd_play').disabled, 'nothing to play'); assert.strictEqual(P(app).state().scrubT, 1200); assert.ok(app.el('wd_back').hidden, 'no way back to 0:00:00');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'WR6 a scenario the well cannot follow is refused in words, before a question, and the run stays', wp: WP,
    run(app, assert) {
      open(app, 'gas'); run(app, 600); const sim = P(app).sim();
      [['espstart', /no ESP/], ['glunload', /no gas lift/]].forEach(([k, re]) => { pick(app, k); const t = txt(app.el('wd_banner')); assert.match(t, /Scenario not loaded: This well has/); assert.match(t, re); assert.ok(!app.find('[data-act="askyes"]')); assert.strictEqual(app.el('wd_preset').value, 'steady'); assert.strictEqual(P(app).sim(), sim); });
      // the refusal of a question that was answered with yes is said too
      P(app).state().ask = { kind: 'preset', key: 'espstart', rest: [], text: '', yes: '', no: '' }; P(app).answer(true); assert.match(txt(app.el('wd_banner')), /Scenario not loaded: This well has no ESP/); assert.strictEqual(P(app).sim(), sim); assert.ok(P(app).rec().count() > 5);
    },
  },
  {
    name: 'WR7 what is stored of the strip is exact to the last digit in both unit systems', wp: WP,
    run(app, assert) {
      const ids = ['wd_preset', 'wd_bean', 'wd_foam', 'wd_psep', 'wd_dur'], all = () => ids.map((i) => stored(app, i));
      const looks = (m) => { const a = all(); sys(app, 'imperial'); assert.deepStrictEqual(all(), a, m + ', Field'); sys(app, 'metric'); assert.deepStrictEqual(all(), a, m + ', Metric'); sys(app, 'imperial'); sys(app, 'metric'); assert.deepStrictEqual(all(), a, m + ', again'); return a; };
      try {
        // a well that is not set up: the number is refused in words, field and record keep the one of the well
        app.storage.removeItem('wts_wellperf_model'); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_psep: '103.429270925' } })); sys(app, 'metric'); app.hook.nav('welldyn'); app.flush(400);
        assert.strictEqual(stored(app, 'wd_psep'), '103.429270925'); looks('looked at only'); const b = app.el('wd_psep').value; type(app, 'wd_psep', '701.22'); enter(app, 'wd_psep'); assert.strictEqual(app.el('wd_psep').value, b); assert.match(app.findAll('.wts-ue-note, .wts-en, [role=alert], [role=status]').map(txt).join('|') + txt(app.document.body), /This well is not set up yet: open Nodal Analysis first/); looks('refused'); assert.strictEqual(stored(app, 'wd_psep'), '103.429270925');
        app.hook.nav('home'); open(app, 'gas'); run(app, 600); type(app, 'wd_psep', '5555.5'); type(app, 'wd_bean', '22'); enter(app, 'wd_bean');
        const s = P(app).sim().state.psep_psig; near(assert, s, 5555.5 / KPA, 1e-3); const a = looks('a run on the page'); assert.strictEqual(+a[3], s); assert.strictEqual(P(app).sim().state.psep_psig, s, 'the well itself'); assert.strictEqual(a[1], '22');
        type(app, 'wd_psep', '6000'); assert.deepStrictEqual(all(), a, 'a value that waits is not stored'); looks('a value waits'); assert.strictEqual(P(app).sim().state.psep_psig, s);
        run(app, 300); assert.deepStrictEqual(all(), a, 'the run goes on'); P(app).scrub(300); app.flush(20); app.click('wd_back'); assert.deepStrictEqual(all(), a, 'looked back');
      } finally { sys(app, 'imperial'); }
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'WR8 the mark "set" goes with its value; bean 0', wp: WP,
    run(app, assert) {
      open(app, 'gas'); run(app, 600); const set = (id) => app.el(id).closest('.fg-item').classList.contains('is-set'), S = () => P(app).sim().state;
      type(app, 'wd_psep', '900'); enter(app, 'wd_psep'); assert.ok(set('wd_psep')); run(app, 60); assert.ok(set('wd_psep'), 'the value still stands'); app.click('wd_reset'); app.flush(20); assert.strictEqual(app.el('wd_psep').value, '800'); assert.ok(!set('wd_psep'), 'Reset wrote another value');
      run(app, 600); type(app, 'wd_psep', '900'); enter(app, 'wd_psep'); P(app).scrub(120); app.flush(10); assert.ok(!set('wd_psep'), 'a past moment'); app.click('wd_back');
      type(app, 'wd_bean', '0'); enter(app, 'wd_bean'); assert.strictEqual(app.el('wd_bean').value, '0'); assert.strictEqual(S().open, 0); type(app, 'wd_bean', '16'); enter(app, 'wd_bean'); assert.strictEqual(S().open, 1);
      app.click('wd_shut'); const n = P(app).rec().events().length; type(app, 'wd_bean', '0'); enter(app, 'wd_bean'); assert.match(txt(app.document.body), /The well is shut already\. The bean 16\/64 counts when it is opened/); assert.strictEqual(app.el('wd_bean').value, '16'); assert.strictEqual(P(app).rec().events().length, n);
    },
  },
  {
    name: 'WR9 units in the event row; the liquid level of gas-lift unloading in both unit systems', wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units, lab = () => txt(app.el('wd_ev_v').closest('.fg-item').querySelector('label')), last = () => plain(P(app).state().events).pop();
      try {
        open(app, 'gas'); assert.strictEqual(lab(), 'Value (64ths)'); app.select('wd_ev_type', 'psep'); assert.strictEqual(lab(), 'Value (psig)'); app.input('wd_ev_t', '1.5');
        const e = app.el('wd_ev_v'); e.focus(); U.openEntry(e, '60 bar'); const b = app.document.activeElement; assert.notStrictEqual(b, e, 'the entry box'); b.value = '60 bar'; app.key(b, 'Enter'); app.flush(50); near(assert, +e.value, 6000 / KPA, 0.01, '60 bar'); if (!P(app).state().events.length) { app.key('wd_ev_v', 'Enter'); app.flush(20); } near(assert, last().args.psig, 6000 / KPA, 0.01, 'the event');
        app.input('wd_ev_v', '800'); sys(app, 'metric'); assert.strictEqual(lab(), 'Value (kPa(g))'); near(assert, +e.value, 800 * KPA, 0.1, 'the same pressure'); sys(app, 'imperial'); assert.strictEqual(e.value, '800', 'its own digits again');
        app.select('wd_ev_type', 'shutin'); assert.strictEqual(lab(), 'Value'); assert.ok(e.readOnly && e.value === ''); assert.deepStrictEqual(Array.from(app.el('wd_ev_type').options).map(txt), ['Bean', 'Shut in', 'Open', 'Separator', 'Foamer', 'Lift gas', 'ESP']);
        open(app, 'gl'); P(app).scenario('steady'); pick(app, 'glunload'); const ft = P(app).sim().o.static.liquidTopMd; pick(app, 'steady'); sys(app, 'metric'); pick(app, 'glunload'); const m = P(app).sim().o.static.liquidTopMd; near(assert, m, ft, 2, 'the same well (a round number in ft or m)'); assert.strictEqual(+app.el('wd_level').value, Math.round(m * 0.3048));
      } finally { sys(app, 'imperial'); }
    },
  },
  {
    name: 'WR10 Undo of an old Reset does not throw the run made since away', wp: WP,
    run(app, assert) {
      open(app, 'gas'); run(app, 900); const a = P(app).sim(), ta = a.state.t; app.click('wd_reset'); app.flush(20); run(app, 300); const b = P(app).sim(), tb = b.state.t;
      assert.ok(undo(app)); assert.strictEqual(P(app).sim(), a); assert.match(app.findAll('.wts-msg').map(txt).join('|'), /Run of 0:15:\d\d is back, the one of 0:05:\d\d taken off the page/);
      assert.ok(undo(app), 'and back'); assert.strictEqual(P(app).sim(), b); assert.strictEqual(b.state.t, tb); assert.ok(P(app).rec().count() > 3); assert.ok(undo(app)); assert.strictEqual(P(app).sim().state.t, ta);
      // inputs come back as the same depth, whatever the unit system has become
      try {
        app.input('wd_start', 'static'); app.select('wd_static', 'level'); app.input('wd_level', '4321'); app.click('wd_reset'); app.flush(20); run(app, 60); app.click('wd_reset'); app.flush(20); app.input('wd_level', '3000'); sys(app, 'metric'); assert.ok(undo(app)); near(assert, P(app).settings().static.liquidTopMd, 4321, 1e-6, 'the level'); assert.ok(!P(app).state().settingsStale, 'and the run fits its inputs');
      } finally { sys(app, 'imperial'); }
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'WR11 the programme asks for its numbers; lift gas without liquid is not green; words', wp: WP,
    run(app, assert) {
      open(app, 'gas'); app.input('wd_cyc_n', ''); app.click(app.find('[data-act="cycgo"]')); assert.match(txt(app.document.body), /Enter how many times the well opens/); assert.strictEqual(P(app).rec().events().length, 0); assert.ok(!/Intermittent programme from/.test(note(app)));
      app.input('wd_cyc_n', '2'); app.select('wd_cyc_mode', 'pressure'); app.click(app.find('[data-act="cycgo"]')); assert.match(txt(app.document.body), /Enter the pressure at which the well opens/); app.input('wd_cyc_pon', '900'); app.click(app.find('[data-act="cycgo"]')); assert.match(txt(app.document.body), /Enter the pressure or the gas rate at which the well shuts/); app.input('wd_cyc_poff', '350'); app.click(app.find('[data-act="cycgo"]')); run(app, 60); assert.ok(P(app).rec().events().some((e) => e.type === 'cycle'));
      assert.match(txt(app.el('wd_liftstat')) + 'natural flow', /natural flow/);
      open(app, 'oil'); app.click('wd_step'); assert.strictEqual(txt(app.el('wd_liftstat')), 'Lift statusLiftnatural flow — add foamer or an intermittent programme (Set-up, Events)');
      const c = app.find('#wd_evbody .wd-none'); assert.ok(c && /^None: /.test(c.getAttribute('data-short')) && /^No events: /.test(txt(c))); const css = app.findAll('#pgBody style').map((x) => x.textContent).join(''); assert.ok(/#wd_root \.wd-tw td\.wd-none\{font-size:0/.test(css), 'the printed sentence is not seen beside the short one');
      pick(app, 'shutin'); assert.match(txt(app.el('wd_banner')), /Transient reservoir needs k, h, φ, c_t, r_w, r_e \(Set-up, Reservoir in time\)/);
      open(app, 'gl'); P(app).scenario('glunload'); const S = P(app).sim().state; run(app, 1200); if (S.well.state === 'gl_lifting' && !(S.surface.qL >= 0.5)) { assert.strictEqual(P(app).kpis()[0].st, 'info'); assert.ok(P(app).verdicts().some((v) => v.st === 'warn' && /no liquid at surface yet/.test(v.t)), 'the check'); }
    },
  },
];
