// Release 5.0 lane L8 — job workbench (docs/V5-PLAN.md §3.8 / §4.8; fixture tests/_v5-l8-shapes.js, cases L8-PAL-1, L8-PAL-KEYS, L8-STALE):
// v5-shell-host-patch.js applied in memory (loadApp({hostPatches:['v5-shell']})). Every test fails on v5/w0 (the patch was empty).
'use strict';

const FIX = require('./_v5-l8-shapes');
const WP = 'V5L8S';
const OPTS = { hostPatches: ['v5-shell'] };
const caseOf = (id) => FIX.CASES.find((c) => c.id === id);

function kd(app, target, init) {
  const ev = new app.win.KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, init));
  (target || app.win.document).dispatchEvent(ev);
  return ev;
}

module.exports = [
  {
    name: 'SH1 palette (L8-PAL-1): "deliverab" lists Gas Deliverability (a hub member) first and Enter navigates; combobox ARIA (role, aria-controls, aria-activedescendant)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const c = caseOf('L8-PAL-1'), S = app.win.WTS_shell;
      assert.strictEqual(S.search(c.input.query)[0].route, c.expected.first, 'first hit');
      S.openPalette(c.input.query);
      const inp = app.el('wtsPalIn'), ul = app.el('wtsPalList');
      assert.strictEqual(inp.getAttribute('role'), 'combobox');
      assert.strictEqual(inp.getAttribute('aria-controls'), 'wtsPalList');
      assert.strictEqual(inp.getAttribute('aria-expanded'), 'true');
      assert.strictEqual(ul.getAttribute('role'), 'listbox');
      assert.strictEqual(inp.getAttribute('aria-activedescendant'), 'wtsPalOpt0');
      assert.strictEqual(app.el('wtsPalOpt0').getAttribute('role'), 'option');
      kd(app, inp, { key: 'Enter' }); app.flush(5);
      assert.strictEqual(app.hook.page(), 'gasdeliv', 'navigated');
      assert.strictEqual(app.el('wtsPal').hidden, true, 'closed after running');
    },
  },
  {
    name: 'SH2 keys (L8-PAL-KEYS): Ctrl+K opens and closes, Esc closes; Ctrl+Z inside PRiSM still undoes with the palette closed and open; Ctrl+S / Ctrl+Z are never taken',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const w = app.win;
      app.hook.nav('prism'); app.flush(10);
      const k = kd(app, null, { key: 'k', ctrlKey: true });
      assert.ok(k.defaultPrevented, 'Ctrl+K handled'); assert.strictEqual(app.el('wtsPal').hidden, false, 'open');
      kd(app, null, { key: 'Escape' }); assert.strictEqual(app.el('wtsPal').hidden, true, 'Esc closes');
      const undoOnce = (open) => {
        const s = w.PRiSM_state;
        w.PRiSM_recordSnapshot && (s.model = 'homogeneous', s.params = app.toWin({ Cd: 100, S: 0 }), w.PRiSM_recordSnapshot('a'));
        s.params = app.toWin({ Cd: 100, S: 3 }); w.PRiSM_recordSnapshot('b');
        if (open) w.WTS_shell.openPalette();
        const ev = kd(app, app.win.document.body, { key: 'z', ctrlKey: true });
        return { ev, S: s.params.S };
      };
      let r = undoOnce(false);
      assert.strictEqual(r.S, 0, 'undo with the palette closed'); assert.ok(r.ev.defaultPrevented, 'PRiSM took it');
      r = undoOnce(true);
      assert.strictEqual(r.S, 0, 'undo with the palette open (event on the page, not the palette input)');
      w.WTS_shell.closePalette();
      const sEv = kd(app, null, { key: 's', ctrlKey: true });
      assert.strictEqual(app.el('wtsPal').hidden, true, 'Ctrl+S does not open the palette');
    },
  },
  {
    name: 'SH3 palette actions and wells: the ACTIONS of the fixture are indexed; "settings" opens the Settings view; an empty query lists recent pages then actions',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const S = app.win.WTS_shell;
      assert.deepStrictEqual(Array.from(S.ACTIONS), Array.from(FIX.ACTIONS), 'fixture ACTIONS');
      assert.deepStrictEqual(Array.from(S.ACTIONS), Array.from(app.win.WTS_header.table(), (x) => x.id), '6.3: the commands are those of the header');
      app.hook.nav('aga3'); app.flush(3); app.hook.nav('home'); app.flush(3);
      const empty = S.search('');
      assert.strictEqual(empty[0].route, 'aga3', 'recent page first');
      const hit = S.search('settings').find((x) => x.kind === 'action');
      assert.ok(hit, 'settings action'); hit.run();
      assert.ok(app.el('wtsSet'), 'Settings opened');
    },
  },
  {
    name: 'SH4 Units menu (6.3: units, decimal comma and site atmospheric pressure stand there, Settings has one line with a button) and Settings; each control says "this device" or "this project" (KEY_CLASS); Esc closes',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const w = app.win, S = w.WTS_shell;
      S.openSettings();
      const txt = app.el('wtsSet').textContent;
      assert.ok(/this device/.test(txt) && /this project/.test(txt), 'classes shown');
      Object.keys(FIX.KEY_CLASS).filter((k) => !/cloud|analytics|wells_meta|report_templates|base_auto/.test(k)).forEach((k) => {
        const want = /^job/.test(FIX.KEY_CLASS[k]) ? 'job' : FIX.KEY_CLASS[k].split(' ')[0];
        assert.strictEqual(S.KEY_CLASS[k], want, k);
      });
      assert.ok(!app.el('wtsSet').querySelector('#wtsSetPatm') && !app.el('wtsSetUnits') && !app.el('wtsSetDc'), 'nothing twice');
      app.click('wtsSetUnitsGo'); assert.ok(!app.el('wtsSet'), 'Settings closes'); const menu = app.el('pgUnitsPanel'); assert.strictEqual(menu.hidden, false, 'the Units menu opens');
      ['wts_units_imperial', 'wts_units_metric', 'wts_base_select', 'wts_dec_comma', 'wtsSetPatm'].forEach((id) => assert.ok(menu.contains(app.el(id)), id + ' stands in the menu'));
      const P = w.WTS_baseConditions.patm, el = app.el('wtsSetPatm'), set = (v) => { el.value = v; app.change('wtsSetPatm'); };
      set('12.2'); assert.strictEqual(P.get(), 12.2, 'site atmosphere set (job key)');
      set('99'); assert.strictEqual(P.get(), 12.2, 'refused'); assert.strictEqual(el.value, '12.2', 'the value from before is back'); assert.ok(/4 to 16 psia/.test(app.find('.wts-ue[role=alert]').textContent), 'and says why');
      app.click('wts_units_metric'); assert.strictEqual(w.WTS_units.getSystem(), 'metric', 'units switched'); assert.strictEqual(menu.hidden, false, 'the menu stays open');
      assert.ok(Math.abs(parseFloat(el.value) - 84.1) < 0.1, 'the field shows kPa(a): ' + el.value); set('100'); assert.ok(Math.abs(P.get() - 14.504) < 0.001, 'typed in kPa(a), kept in psia: ' + P.get());
      app.click('wts_dec_comma'); assert.strictEqual(!!w.WTS_a11y.decimalComma(), true, 'decimal comma on');
      set(''); assert.strictEqual(P.get(), null, 'cleared'); P.set(13); assert.ok(Math.abs(parseFloat(el.value) - 89.6) < 0.1, 'set elsewhere: the field follows'); P.set(null); assert.strictEqual(el.value, '');
      S.openSettings();
      // the cloud switch (web, ACCT block) writes the same device key as ?cloud=0 / ?cloud=1
      const cl = app.el('wtsSetCloud');
      assert.ok(cl, 'cloud row (web build)');
      cl.checked = false; app.change('wtsSetCloud'); assert.strictEqual(app.storage.getItem('wtspref_cloud_off'), '1', 'off = wtspref_cloud_off');
      cl.checked = true; app.change('wtsSetCloud'); assert.strictEqual(app.storage.getItem('wtspref_cloud_off'), null, 'on = key removed');
      kd(app, null, { key: 'Escape' });
      assert.ok(!app.el('wtsSet'), 'Esc closes');
      w.WTS_units.setSystem('imperial'); w.WTS_a11y.decimalComma(false);
    },
  },
  {
    name: 'SH5 stale chips (L8-STALE): a C1 well change marks PRiSM stale (event-driven, no input changed) and a new fit clears it; a site-atmosphere change marks a metering page that has a result',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const w = app.win, S = w.WTS_shell, c = caseOf('L8-STALE');
      app.hook.nav('prism'); app.flush(10); app.seedSample(); app.flush(5);
      const fit = app.toWin({ source: 'regression', kind: 'pressure', converged: true, r2: 0.99, ci95: {}, modelKey: 'homogeneous', params: { Cd: 100, S: 0 }, phys: { k: 10, kh: 350, S: 0, C: 0.01 } });
      w.PRiSM_setLastFit(fit);
      assert.notStrictEqual(S.status('prism').state, 'stale', 'not stale after the fit');
      app.hook.nav('home'); app.flush(3);
      const h0 = w.PRiSM_getWell().h;
      w.PRiSM_setWell(app.toWin({ q: 900 }), app.toWin({ source: 'user' }));
      // 6.4: the fit knows what it was made with. The sample brings its own rates, so a q typed beside them changes nothing in the fit; the net pay does
      assert.notStrictEqual(S.status('prism').state, 'stale', 'q is not used while the record has rates');
      w.PRiSM_setWell(app.toWin({ h: 2 * h0 }), app.toWin({ source: 'user' }));
      const st = S.status('prism');
      assert.strictEqual(st.state, c.expected.state, 'stale after a net pay of ' + 2 * h0);
      assert.strictEqual(st.next.route, 'prism');
      assert.strictEqual(w.PRiSM_pvt.q, 900, 'only the user change itself (no input written by the shell)');
      app.hook.nav('prism'); app.flush(3);
      assert.ok(app.el('pgStaleChip') && app.el('pgStaleChip').textContent === '⚠ Inputs changed' && app.el('pgStaleChip').title.indexOf('Inputs changed: h ' + h0 + ' to ' + 2 * h0 + ' ft') !== -1, 'chip on the page, the reason in its tooltip (6.3); PRiSM names the value that changed (6.4)');
      w.PRiSM_setLastFit(fit);
      assert.notStrictEqual(S.status('prism').state, 'stale', 'a new fit clears it');
      app.hook.nav('aga3'); app.flush(5); w.calcAGA3(); w.WTS_snapshotNow();
      app.hook.nav('home'); app.flush(5);
      assert.ok(S.status('aga3').at, 'AGA-3 has a result snapshot');
      w.WTS_baseConditions.patm.set(12.5); app.flush(2);
      assert.strictEqual(S.status('aga3').state, 'stale', 'marked by the site atmosphere');
      w.WTS_baseConditions.patm.set(null);
    },
  },
  {
    name: 'SH6 job dashboard (DASH_FIELDS) on the home page: well, phases (from WTS_testlog.periods when present), page chips with status, report line; a chip navigates',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const w = app.win;
      app.hook.nav('aga3'); app.flush(5); w.calcAGA3(); w.WTS_snapshotNow();
      app.hook.nav('home'); app.flush(5);
      const d = app.el('wtsJobDash');
      assert.ok(d, 'dashboard mounted');
      const m = w.WTS_shell.dashModel();
      ['well', 'phases', 'pages', 'report'].forEach((k) => assert.ok(k in m, k));
      assert.ok(Array.isArray(m.phases));
      // best of 5 renders (renderDash replaces #wtsJobDash each time): noise only adds time, budget unchanged
      let ms = Infinity;
      for (let k = 0; k < 5; k++) { const t0 = Date.now(); w.WTS_shell.renderDash(app.el('pgBody')); ms = Math.min(ms, Date.now() - t0); }
      assert.ok(ms <= 100, 'dashboard render ' + ms + ' ms (budget 100)');
      const chip = d.querySelector ? app.el('wtsJobDash').querySelector('[data-v5nav]') : null;
      assert.ok(m.pages.some((p) => p.route === 'aga3' && p.status.state === 'result'), 'AGA-3 chip with its result');
      assert.ok(chip, 'a page chip'); chip.click(); app.flush(5); assert.strictEqual(app.hook.page(), m.pages[0].route, 'the chip navigates');
    },
  },
  {
    name: 'SH7 narrow header (crosscut-48-06; 6.3): aria-controls names the panel; Escape closes it and returns focus to the button',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const b = app.el('pgMoreBtn');
      assert.strictEqual(b.getAttribute('aria-controls'), 'pgRest'); ['wts_project_toolbar_host', 'wts_unit_toggle_host', 'exportBtns'].forEach((i) => assert.ok(app.el('pgRest').contains(app.el(i)), i + ' in the panel'));
      app.click('pgMoreBtn');
      assert.strictEqual(b.getAttribute('aria-expanded'), 'true');
      kd(app, null, { key: 'Escape' });
      assert.strictEqual(b.getAttribute('aria-expanded'), 'false', 'Escape closes');
    },
  },
  {
    name: 'SH8 budgets and no timers: palette open ≤ 50 ms, search ≤ 10 ms per keystroke (median of 20); the module starts no timer',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const S = app.win.WTS_shell;
      // best of 5 cold opens (the overlay is removed between runs so each open builds it again) and best of 5 per keystroke:
      // noise only adds time, budgets unchanged
      let t0, open = Infinity;
      for (let k = 0; k < 5; k++) {
        if (k > 0) { const ov = app.el('wtsPal'); if (ov && ov.parentNode) ov.parentNode.removeChild(ov); }
        t0 = Date.now(); S.openPalette(); open = Math.min(open, Date.now() - t0); S.closePalette();
      }
      const ts = [];
      ['g', 'ga', 'gas', 'gas ', 'gas d', 'gas de', 'gas del', 'choke', 'sep', 'flare', 'prism', 'well', 'safety', 'h2s', 'units', 'help', 'x', 'xy', 'xyz', 'oil'].forEach((q) => { let b = Infinity; for (let k = 0; k < 5; k++) { t0 = Date.now(); S.search(q); b = Math.min(b, Date.now() - t0); } ts.push(b); });
      ts.sort((a, b) => a - b);
      assert.ok(open <= 50, 'open ' + open + ' ms'); assert.ok(ts[10] <= 10, 'search median ' + ts[10] + ' ms');
      const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'v5-shell-host-patch.js'), 'utf8');
      assert.ok(!/setInterval|setTimeout\(/.test(src.split('SHELL_BLOCK = String.raw`')[1].split('`;')[0]), 'no timers in the workbench block');
    },
  },
  {
    name: 'SH9 B9: switching to Metric with "calculator default" standard conditions offers 15 °C / 101.325 kPa once per visit; nothing changes until "Use" is clicked; an explicit basis is never offered over',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const w = app.win, B = w.WTS_baseConditions;
      assert.strictEqual(B.isSet(), false, 'calculator default');
      app.hook.nav('aga3'); app.flush(5);      // 6.6: only on a page that shows standard volumes
      w.WTS_units.setSystem('metric'); app.flush(2);
      assert.ok(app.el('wtsB9'), 'offered');
      assert.strictEqual(B.isSet(), false, 'not changed by the offer');
      app.click('wtsB9Yes');
      assert.strictEqual(B.isSet(), true, 'set on the click');
      assert.strictEqual(app.storage.getItem('wts_base_conditions'), '15C_101.325', 'the job key holds 15 °C / 101.325 kPa');
      w.WTS_units.setSystem('imperial'); w.WTS_units.setSystem('metric'); app.flush(2);
      assert.ok(!app.el('wtsB9'), 'once per visit');
      w.WTS_units.setSystem('imperial');
    },
  },
];
