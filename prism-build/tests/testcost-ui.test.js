// Release 5.5 lane 5.5/L1 — the "⑦ Programme & cost" card (prism-build/49-calc-testcost-ui.js) on the Test Data Sheet and in the PRiSM
// test design tool (docs/V5X-PLAN.md §5.5-0 55-D1 / D3 / D11, §5.5-6 5.5/L1; frozen fixture tests/_v5x-55-shapes.js).
//   TCU1 built (no stub); testlog host closed (rp-skip, nothing written) → Open → controls; design host (no period columns); ext mount after ⑥
//   TCU2 edits through the card are stored in wts_testcost (decimal parse), survive a reload, travel in project files, are well-scoped
//   TCU3 FIX-TC-A stored → Estimate on the page = TC-ML-A / TC-MC-A; WTS_state.testcost + wts:testcost-changed; concepts add / copy / delete
//        (≤ 4) and the comparison table with "row cheaper than column" = TC-CMP
//   TCU4 Metric: the duration header uses the units-layer `time` label and the values are unchanged; decimal comma: "12,5" is 12.5, shown "12,5"
//   TCU5 the report snapshot of the open card ≤ 60 kB with the estimate, Notes and the label; the PRiSM report section 'testcost'
//   TCU6 phone 390 px: every table scrolls in its own wrapper; tabs wrap
//   TCU7 Record estimate: the 5.0 journal refuses the kind → "recorded in the card only"; an accepting journal gets {kind:'estimate'} with
//        journal 'project'; the recorded list keeps ≤ 20
//   TCU8 TC-ID-1: nothing is written until a save; the testlog page report and status() equal the Wave-0 build (card stub) with the card closed
//   TCU9 stored text is escaped; a refused write shows "Not saved"; registry status() pass-through after an estimate; render budget
//   TCU10 an edit drops the shown estimate (box, WTS_state, status) until Estimate; Record always records the estimate of the stored programme;
//         "From the test design" asks before replacing plan steps with typed money / links
//   TCU11 a well rename / switch without a page re-render: the card on screen re-reads storage and keeps working; the Quick Report page snapshot
//         after Estimate carries the estimate
//   TCU12 review fixes: a currency change repaints the Resources heading; a number the parser refuses is not stored (cell marked, message);
//         the Samples label uses the app number format (20000 with the decimal comma)
'use strict';

const path = require('path');
const { execFileSync } = require('child_process');
const F = require('./_v5x-55-shapes.js');

const WP = 'V55L1';
const near = (assert, got, want, m, tol) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const J = (o) => JSON.parse(JSON.stringify(o));
function openTestlog(app) { app.click(app.find('.nav-btn[data-p="testlog"]')); app.flush(50); if (!app.el('tl_root')) throw new Error('testlog did not render'); }
const store = (app) => { const s = app.win.localStorage.getItem('wts_testcost'); return s ? JSON.parse(s) : null; };
const progA = (name) => { const p = J(F.FIX_TC_A); p.name = name || 'Base'; p.currency = 'USD'; p.steps.forEach((s) => { s.label = s.kind; }); return p; };
function progB() { const B = progA('Shut-in tool'); B.steps[3].dur = J(F.TC_RATES_B.s4); B.steps[2].fixed += 6000; B.resources.push({ id: 'r5', name: 'tool rental', kind: 'equipment', rate_day: 5000, from: 's3', to: 's4', mob: 0, demob: 0 }); return B; }
const putStore = (app, concepts, active) => app.win.localStorage.setItem('wts_testcost', JSON.stringify({ v: 1, concepts, active: active || 0, ruleSet: null, recorded: [] }));
function snapshot(app) { const o = app.storage.__snapshot(); return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])); }
const gitShow = (rev, f) => { try { return execFileSync('git', ['show', rev + ':prism-build/' + f], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return null; } };

module.exports = [
  {
    name: 'TCU1 built; testlog host closed (rp-skip, nothing written) → Open → controls; design host without period columns; in the tab Programme & cost',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      assert.ok(W.WTS_testcostUi && !W.WTS_testcostUi.NOT_BUILT, 'card built (no Wave-0 stub)');
      assert.ok((W.__V5_STUBS || []).indexOf('WTS_testcostUi') === -1, 'not listed as a stub');
      assert.ok(Array.isArray(W.WTS_testlog_ext) && W.WTS_testlog_ext.some((x) => x.id === 'testcost'), 'registered in WTS_testlog_ext');
      const st0 = snapshot(app);
      openTestlog(app);
      const ext = app.find('#tl_root [data-tl-ext="testcost"]');
      assert.ok(ext, 'ext container inside #tl_root');
      assert.strictEqual(ext.getAttribute('data-wts-pane'), 'cost', 'in its own tab (6.6)');
      const root = app.el('tc_root');
      assert.ok(root && root.classList.contains('rp-skip') && root.hasAttribute('data-rp-nosnap') && root.getAttribute('data-no-persist') === '1', 'closed card: rp-skip, nosnap, no-persist');
      assert.ok(/⑦ Programme &? ?(&amp;)?\s?cost|⑦ Programme & cost/.test(root.textContent), 'title');
      assert.ok(/not a quotation/.test(root.textContent), 'label on the closed card');
      app.click('tc_open'); app.flush(20);
      const r2 = app.el('tc_root');
      assert.ok(!r2.classList.contains('rp-skip') && r2.getAttribute('data-no-persist') === '1', 'open card in reports, never autosaved');
      ['tc_cname', 'tc_cur', 'tc_n', 'tc_seed', 'tc_corr', 'tc_rules', 'tc_fromplan', 'tc_fromrules', 'tc_addstep', 'tc_addres', 'tc_est', 'tc_rec', 'tc_steps', 'tc_rtab', 'tc_res'].forEach((id) => assert.ok(app.el(id), id));
      assert.ok(/Test period/.test(app.el('tc_steps').textContent), 'testlog host: period column');
      app.flush(2000);
      assert.strictEqual(snapshot(app).indexOf('wts_testcost'), -1, 'Open writes nothing');
      assert.ok(!/wtspref_testcost/.test(snapshot(app)), 'no device pref');
      // design host
      const host = app.document.createElement('div'); app.document.body.appendChild(host);
      putStore(app, [progA()]);
      const m = W.WTS_testcostUi.mount(host, { host: 'design' });
      assert.ok(m.ok && m.open, 'design mount open (a stored programme)');
      assert.ok(!/Test period/.test(host.textContent) && host.querySelector('#tc_steps'), 'design host: no period column');
      assert.strictEqual(host.querySelectorAll('#tc_steps tbody tr[data-tc-row]').length, 6, 'six steps');
      assert.ok(st0 !== snapshot(app), 'sanity');
      assert.strictEqual(app.errors.length, 0, 'no page errors: ' + app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TCU2 card edits → wts_testcost (decimal parse), reload, project file round trip, well-scoped',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      openTestlog(app);
      app.click('tc_open'); app.flush(10);
      app.click('tc_fromrules'); app.flush(10);
      let S = store(app);
      assert.ok(S && S.concepts[0].steps.map((s) => s.kind).join() === 'rigup,cleanup,sampling,rigdown', 'rule steps: ' + (S && S.concepts[0].steps.map((s) => s.kind)));
      assert.ok(S.concepts[0].resources.length === 4 && S.concepts[0].resources.every((r) => r.rate_day === 0), 'example resources, rate 0');
      app.input('tc_cname', 'Base case'); app.input('tc_cur', 'USD');
      app.input(app.find('#tc_rtab input[data-tc-r="0"][data-k="rate_day"]'), '18000');
      app.input(app.find('#tc_steps input[data-tc-s="0"][data-k="ml"]'), '12.5');
      app.flush(10);
      S = store(app);
      assert.strictEqual(S.concepts[0].name, 'Base case'); assert.strictEqual(S.concepts[0].currency, 'USD');
      assert.strictEqual(S.concepts[0].resources[0].rate_day, 18000, 'rate stored as a number');
      assert.strictEqual(S.concepts[0].steps[0].dur.ml, 12.5, 'duration stored');
      assert.strictEqual(S.concepts[0].steps[0].src, 'user', 'an edited duration is the user\'s');
      const saved = JSON.stringify(S);
      const app2 = app.reload(); app2.flush(50);
      try {
        openTestlog(app2);
        assert.ok(!app2.el('tc_root').classList.contains('rp-skip'), 'opens directly after a reload (key present)');
        assert.strictEqual(app2.el('tc_cname').value, 'Base case', 'name back');
        assert.strictEqual(app2.win.localStorage.getItem('wts_testcost'), saved, 'unchanged by the reload');
      } finally { if (app2.dispose) app2.dispose(); }
      // project file and well scope
      const payload = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      W.WTS_project['new'](); app.flush(20);
      assert.strictEqual(W.localStorage.getItem('wts_testcost'), null, 'New clears it');
      W.WTS_project.loadFromObject(app.toWin(payload)); app.flush(20);
      assert.strictEqual(W.localStorage.getItem('wts_testcost'), saved, 'Open brings it back');
      const w1 = W.WTS_wells.active(), c = W.WTS_wells.create('Second well'), w2 = (c && (c.id || (c.well && c.well.id)));
      W.WTS_wells.switchTo(w2); app.flush(20);
      assert.strictEqual(W.localStorage.getItem('wts_testcost'), null, 'the second well has no programme');
      W.__WTS_TEST__.nav('testlog'); app.flush(20);
      assert.ok(app.el('tc_root').classList.contains('rp-skip'), 'closed on the second well');
      W.WTS_wells.switchTo(w1); app.flush(20);
      assert.strictEqual(W.localStorage.getItem('wts_testcost'), saved, 'back on the first well');
    },
  },
  {
    name: 'TCU3 FIX-TC-A on the page: Estimate = TC-ML-A / TC-MC-A, WTS_state.testcost, event; concepts (≤ 4) and the comparison = TC-CMP',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA()]);
      let ev = null; W.document.addEventListener('wts:testcost-changed', (x) => { ev = x.detail; });
      openTestlog(app);
      const tc = W.WTS_state.testcost;
      assert.ok(tc && tc.ok, 'estimated on mount (stored programme)');
      near(assert, tc.ml, F.TC_ML_A.cost, 'ml', 1e-6); near(assert, tc.P50, F.TC_MC_A.cost.P50, 'P50', 0.01); near(assert, tc.P90, F.TC_MC_A.cost.P90, 'P90', 0.01);
      assert.ok(ev && ev.concept === 0 && Math.abs(ev.P50 - F.TC_MC_A.cost.P50) < 0.01, 'event detail ' + JSON.stringify(ev));
      const txt = app.el('tc_res').textContent;
      assert.ok(/175[,.\s]?588/.test(txt) && /USD/.test(txt), 'ml cost shown (175,588 USD): ' + txt.slice(0, 200));
      assert.ok(/187[,.\s]?252/.test(txt), 'P50 shown');
      assert.ok(app.el('tc_bystep') && app.findAll('#tc_bystep tbody tr').length === 6 && app.el('tc_byres'), 'by step / by resource tables');
      assert.ok(app.find('#tc_res canvas#tc_chart'), 'S-curve canvas');
      assert.ok(/Notes/.test(txt) && /not a quotation/.test(txt) && /sequential/.test(txt), 'Notes');
      // concepts: copy → B's changes → compare
      app.click('tc_copyc'); app.flush(10);
      let S = store(app);
      assert.ok(S.concepts.length === 2 && S.active === 1 && /\(copy\)/.test(S.concepts[1].name), 'copy');
      putStore(app, [progA(), progB()], 1);
      W.__WTS_TEST__.nav('testlog'); app.flush(20);
      const cmp = app.el('tc_cmp');
      assert.ok(cmp, 'comparison table');
      const rows = Array.from(cmp.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.children).map((td) => td.textContent));
      assert.strictEqual(rows[1][0], '1', 'B ranks 1'); assert.strictEqual(rows[1][1], 'Shut-in tool');
      assert.ok(/1[,.\s]?434/.test(rows[1][7]), 'ΔP50 −1,434: ' + rows[1][7]);
      const pc = Array.from(app.el('tc_pcheap').querySelectorAll('tbody tr')).map((tr) => Array.from(tr.children).map((td) => td.textContent));
      assert.ok(/77[.,]7 %/.test(pc[1][1]) && /22[.,]3 %/.test(pc[0][2]) && pc[0][1] === '—', 'row cheaper than column: ' + JSON.stringify(pc));
      app.click('tc_addc'); app.flush(5); app.click('tc_addc'); app.flush(5);
      assert.strictEqual(store(app).concepts.length, 4, 'four concepts');
      assert.ok(!app.el('tc_addc') && !app.el('tc_copyc'), 'no add / copy at 4 (OD55-10)');
      W.confirm = () => true;
      app.click('tc_delc'); app.flush(5);
      S = store(app);
      assert.strictEqual(S.concepts.length, 3, 'deleted'); assert.strictEqual(S.active, 2, 'active moves back');
      app.click(app.find('#tc_tabs [data-tc-i="0"]')); app.flush(5);
      assert.strictEqual(store(app).active, 0, 'tab switch stored');
    },
  },
  {
    name: 'TCU4 Metric: `time` label from the units layer, values unchanged; decimal comma: "12,5" → 12.5, shown "12,5"',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA()]);
      openTestlog(app);
      const before = app.find('#tc_steps input[data-tc-s="3"][data-k="lo"]').value;
      assert.strictEqual(before, '28.8', 'imperial value');
      W.WTS_units.setSystem('metric'); app.flush(50);
      const lab = W.WTS_units.label('time');
      assert.ok(lab && app.find('#tc_steps thead').textContent.indexOf('Low (' + lab + ')') !== -1, 'header from the units layer: ' + lab);
      assert.strictEqual(app.find('#tc_steps input[data-tc-s="3"][data-k="lo"]').value, '28.8', 'hours are hours in Metric');
      near(assert, W.WTS_state.testcost.ml, F.TC_ML_A.cost, 'same result in Metric', 1e-6);
      assert.ok(!/NaN|undefined|Infinity/.test(app.el('tc_root').textContent), 'no NaN');
      W.WTS_a11y.decimalComma(true); app.flush(50);
      assert.strictEqual(app.find('#tc_steps input[data-tc-s="3"][data-k="lo"]').value, '28,8', 'shown with the decimal comma');
      app.input(app.find('#tc_steps input[data-tc-s="0"][data-k="ml"]'), '12,5'); app.flush(10);
      assert.strictEqual(store(app).concepts[0].steps[0].dur.ml, 12.5, '"12,5" stored as 12.5');
      app.click('tc_est'); app.flush(10);
      near(assert, W.WTS_state.testcost.ml, F.TC_ML_A.cost + 1150 * 0.5, 'ml + 0.5 h × 1,150', 1e-6);
      assert.ok(/175[.\s]?\d{3},\d|176[.\s]?163/.test(app.el('tc_res').textContent), 'result with the app number format');
      assert.strictEqual(app.errors.length, 0, 'no page errors: ' + app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TCU5 report: open card snapshot ≤ 60 kB with the estimate, label and Notes; the PRiSM report section testcost',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA(), progB()]);
      openTestlog(app);
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      const s = JSON.stringify(m);
      assert.ok(s.length <= 60000, 'report snapshot ' + s.length + ' B ≤ 60 kB');
      assert.ok(/Programme estimate/.test(s) && /not a quotation/.test(s), 'estimate box and label in the report');
      assert.ok(/Concepts compared/.test(s), 'comparison in the report');
      assert.ok(!/Open the programme/.test(s) && !/Record estimate/.test(s), 'buttons and the closed card are not in the report');
      app.seedSample();
      const pr = W.PRiSM_reportData();
      const sec = (pr.extra || []).filter((x) => x.id === 'testcost')[0];
      assert.ok(sec && sec.title === 'Test programme cost', 'PRiSM report section');
      assert.ok(sec.blocks.some((b) => b.kind === 'kv' && b.pairs.some((p) => p[0] === 'Most likely' && /175588/.test(p[1]))), 'most-likely cost in the section');
      assert.ok(sec.blocks.some((b) => b.kind === 'verdict' && /not a quotation/.test(b.text)), 'label');
      W.localStorage.removeItem('wts_testcost');
      assert.ok(!(W.PRiSM_reportData().extra || []).some((x) => x.id === 'testcost'), 'no section without a programme');
    },
  },
  {
    name: 'TCU6 phone 390 px: each table scrolls in its own wrapper, the button rows wrap, no NaN',
    wp: WP,
    opts: { viewport: { width: 390, height: 844 } },
    run(app, assert) {
      putStore(app, [progA(), progB()]);
      openTestlog(app);
      ['tc_steps', 'tc_rtab', 'tc_bystep', 'tc_byres', 'tc_cmp', 'tc_pcheap'].forEach((id) => {
        const t = app.el(id); assert.ok(t, id);
        const st = t.parentNode.getAttribute('style') || '';
        assert.ok(/overflow-x:\s*auto/.test(st) && /max-width:\s*100%/.test(st), id + ' in a scrolling wrapper');
      });
      assert.ok(/flex-wrap:\s*wrap/.test(app.el('tc_tabs').getAttribute('style') || ''), 'concept tabs wrap');
      assert.ok(!/NaN|undefined/.test(app.el('tc_root').textContent), 'no NaN');
    },
  },
  {
    name: 'TCU7 Record estimate: the 5.0 journal refuses the kind → card only; an accepting journal gets kind estimate / journal project; ≤ 20 kept',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA()]);
      openTestlog(app);
      const n0 = W.WTS_audit.list ? W.WTS_audit.list().length : 0;
      app.click('tc_rec'); app.flush(10);
      let S = store(app);
      assert.strictEqual(S.recorded.length, 1, 'recorded in the card');
      near(assert, S.recorded[0].P50, F.TC_MC_A.cost.P50, 'recorded P50', 0.01); near(assert, S.recorded[0].P90, F.TC_MC_A.cost.P90, 'recorded P90', 0.01);
      assert.ok(/^[0-9a-f]{16}$/.test(S.recorded[0].hash16), 'hash16 of the programme');
      const kinds = W.WTS_audit.KINDS || [];
      if (kinds.indexOf('estimate') === -1) {
        assert.ok(/recorded in the card only/.test(app.el('tc_msg').textContent), 'card-only message: ' + app.el('tc_msg').textContent);
        assert.strictEqual(W.WTS_audit.list ? W.WTS_audit.list().length : 0, n0, 'no journal entry');
      }
      let call = null;
      const keep = W.WTS_audit.append;
      W.WTS_audit.append = (e, o) => { call = { e: J(e), o: J(o || null) }; return { ok: true, entry: { seq: 7 } }; };
      try { app.click('tc_rec'); app.flush(10); } finally { W.WTS_audit.append = keep; }
      assert.ok(call && call.e.kind === 'estimate' && call.e.route === 'testlog' && call.o.journal === 'project', 'append call ' + JSON.stringify(call));
      assert.ok(/Estimate recorded: Base P50 187/.test(call.e.text) && /not a quotation/.test(call.e.text) && call.e.text.length <= 200, 'entry text');
      assert.ok(/project journal \(entry 7\)/.test(app.el('tc_msg').textContent), 'journal message');
      for (let i = 0; i < 22; i++) app.click('tc_rec');
      S = store(app);
      assert.strictEqual(S.recorded.length, 20, '≤ 20 kept');
    },
  },
  {
    name: 'TCU8 TC-ID-1: no key until a save; with the card closed the testlog report and status() equal the Wave-0 build (card stub)',
    wp: WP,
    timeoutMs: 240000,
    run(app, assert, ctx) {
      const W = app.win;
      const rows = [];
      for (let t = 0; t <= 6; t++) rows.push({ t, whp_psig: 1000 + t, period: t < 3 ? 'P1' : 'P2', event: t === 3 ? { type: 'close' } : undefined });
      const seed = (a) => a.win.localStorage.setItem('wts_testlog_rows', JSON.stringify({ v: 1, rows }));
      const look = (a) => {
        a.click(a.find('.nav-btn[data-p="testlog"]')); a.flush(2000);
        const m = J(a.win.collectPageReport(a.el('pgBody'), { charts: false }));
        const st = J(a.win.WTS_calcRegistry.testlog.status()); delete st.at;
        return { m: JSON.stringify(m).replace(/"(at|ts|date|time|generated)":"[^"]*"/g, ''), st: JSON.stringify(st), keys: Object.keys(a.storage.__snapshot()).filter((k) => /testcost/.test(k)) };
      };
      seed(app);
      const now = look(app);
      assert.ok(app.el('tc_root') && !W.WTS_testcostUi.NOT_BUILT, 'the built card is mounted (closed)');
      assert.deepStrictEqual(now.keys, [], 'no wts_testcost / wtspref_testcost key written');
      const stub = gitShow('a110fd3', '49-calc-testcost-ui.js');
      if (!stub) { assert.ok(true, 'git not available: comparison with the Wave-0 build skipped'); return; }
      assert.ok(/WAVE-0 STUB/.test(stub), 'the Wave-0 file is the stub');
      const base = ctx.loadApp({ fromSources: true, sourceOverrides: { '49-calc-testcost-ui.js': stub } });
      try {
        seed(base);
        const was = look(base);
        assert.ok(!base.el('tc_root'), 'the stub mounts nothing');
        assert.strictEqual(now.m, was.m, 'testlog report model identical with the card closed');
        assert.strictEqual(now.st, was.st, 'status() identical without a programme');
      } finally { if (base.dispose) base.dispose(); }
    },
  },
  {
    name: 'TCU9 stored text escaped; refused write → "Not saved"; status() pass-through after an estimate; render within budget',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const p = progA('<img src=x onerror=alert(1)>'); p.steps[0].label = '<b>x</b>'; p.currency = '<i>';
      putStore(app, [p]);
      const t0 = Date.now();
      openTestlog(app);
      const ms = Date.now() - t0;
      const root = app.el('tc_root');
      assert.ok(!root.querySelector('img') && !root.querySelector('i') && Array.from(root.querySelectorAll('b')).every((b) => b.textContent !== 'x'), 'no injected element');
      assert.ok(/<img src=x/.test(root.textContent), 'shown as text');
      const s = W.WTS_calcRegistry.testlog.status();
      assert.ok(/cost P50 187/.test(s.text) && s.text.length <= 80, 'status pass-through: ' + s.text);
      const keep = W.WTS_lsSet;
      W.WTS_lsSet = () => false;
      try { app.input('tc_cname', 'Other'); app.flush(5); } finally { W.WTS_lsSet = keep; }
      assert.ok(/Not saved/.test(app.el('tc_msg').textContent), 'refusal message');
      console.log('      [budget] testlog render with the open card and an estimate: ' + ms + ' ms');
      assert.ok(ms < 2000, 'render bound (' + ms + ' ms)');
    },
  },
  {
    name: 'TCU10 an edit drops the shown estimate until Estimate; Record records the stored programme\'s estimate; confirm before replacing typed money',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA()]);
      openTestlog(app);
      assert.ok(W.WTS_state.testcost && /Programme estimate/.test(app.el('tc_res').textContent), 'estimate shown on mount');
      app.input(app.find('#tc_rtab input[data-tc-r="0"][data-k="rate_day"]'), '20000'); app.flush(10);
      assert.strictEqual(W.WTS_state.testcost, null, 'WTS_state cleared');
      assert.ok(!/Programme estimate/.test(app.el('tc_res').textContent) && /Press Estimate/.test(app.el('tc_res').textContent), 'old numbers gone');
      assert.ok(!/cost P50/.test(W.WTS_calcRegistry.testlog.status().text), 'no stale status text');
      app.click('tc_rec'); app.flush(10);
      const S = store(app), want = W.WTS_testcost.estimate(app.toWin(S.concepts[0]));
      near(assert, S.recorded[0].P50, want.p.P50.cost, 'recorded P50 = the stored programme', 1e-9);
      near(assert, want.ml.cost, F.TC_ML_A.cost + 2000 * 93 / 24, 'ml with the new rate (+2,000/day × 93 h)', 1e-6);
      // plan steps with a typed fixed cost count as the user's: replacing them asks first
      W.PRiSM_state = W.PRiSM_state || {};
      W.PRiSM_state.design = app.toWin({ v: 1, plan: { ok: true, periods: [{ kind: 'flow', dur_h: 24, objectivesMet: [] }], objectives: [] } });
      let asked = 0; W.confirm = () => { asked++; return false; };
      app.click('tc_fromplan'); app.flush(10);
      assert.strictEqual(asked, 1, 'asked (s3 has a fixed cost, s5 too)');
      assert.strictEqual(store(app).concepts[0].steps.length, 6, 'cancel keeps the steps');
    },
  },
  {
    name: 'TCU11 well rename / switch without a re-render: the card re-reads storage; the page snapshot after Estimate carries the estimate',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA()]);
      openTestlog(app);
      const w1 = W.WTS_wells.active();
      W.WTS_wells.rename(w1, 'Renamed well'); app.flush(20);
      assert.ok(app.el('tc_root') && !app.el('tc_root').classList.contains('rp-skip'), 'card still open after a rename');
      app.click('tc_addstep'); app.flush(10);
      assert.strictEqual(store(app).concepts[0].steps.length, 7, 'clicks still handled after a rename');
      const c = W.WTS_wells.create('Second well'), w2 = (c && (c.id || (c.well && c.well.id)));
      W.WTS_wells.switchTo(w2); app.flush(20);
      assert.ok(app.el('tc_root') && app.el('tc_root').classList.contains('rp-skip'), 'the card shows the second well (closed)');
      W.WTS_wells.switchTo(w1); app.flush(20);
      W.__WTS_TEST__.nav('testlog'); app.flush(50);
      app.input('tc_cname', 'Snap'); app.flush(1500);
      app.click('tc_est'); app.flush(2500);
      const snaps = JSON.parse(W.localStorage.getItem('wts_report_snapshots') || '{}');
      const t = JSON.stringify(snaps.testlog || snaps);
      assert.ok(/Programme estimate — Snap/.test(t), 'the Quick Report snapshot has the estimate made by the click');
    },
  },
  {
    name: 'TCU12 review fixes: currency change repaints the Resources heading; a number the parser refuses is not stored (6.6: the old value comes back, the cell says why); Samples label in the app number format',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      putStore(app, [progA()]);
      openTestlog(app);
      const res = () => Array.from(app.findAll('#tc_root b')).find((b) => b.textContent === 'Resources').parentNode.textContent;
      assert.ok(/rate per day in USD/.test(res()), 'USD first: ' + res());
      app.change(app.el('tc_cur'), 'EUR'); app.flush(10);
      assert.ok(/rate per day in EUR/.test(res()), 'heading follows the currency: ' + res());
      assert.strictEqual(store(app).concepts[0].currency, 'EUR');
      // point format: "12,5" is not a number → not stored, cell marked, message names the entry
      const before = J(store(app).concepts[0].steps[0].dur);
      const cell = app.find('#tc_steps input[data-tc-s="0"][data-k="ml"]');
      app.change(cell, '12,5'); app.flush(10);
      assert.deepStrictEqual(store(app).concepts[0].steps[0].dur, before, 'stored durations unchanged');
      assert.ok(cell.classList.contains('input-err'), 'cell marked');
      assert.strictEqual(cell.value, String(before.ml), 'the value that counts stands there'); assert.match(app.el('wts_say').textContent, /^Most likely needs hours, or a time with its unit such as 90 min; “12,5” is not one\. It is still /);
      const rcell = app.find('#tc_res_tbl input[data-k="rate_day"], [data-tc-r="0"][data-k="rate_day"]');
      const r0 = store(app).concepts[0].resources[0].rate_day;
      app.change(rcell, 'abc'); app.flush(10);
      assert.strictEqual(store(app).concepts[0].resources[0].rate_day, r0, 'rate not replaced by NaN / 0');
      app.change(app.find('#tc_steps input[data-tc-s="0"][data-k="ml"]'), '12.5'); app.flush(10);
      assert.strictEqual(store(app).concepts[0].steps[0].dur.ml, 12.5, 'a valid entry is stored');
      assert.strictEqual(app.el('tc_msg').textContent, '', 'message cleared');
      assert.ok(!app.find('#tc_steps input[data-tc-s="0"][data-k="ml"]').classList.contains('input-err'), 'mark cleared');
      const lab = () => app.find('label[for="tc_n"]').textContent;
      assert.strictEqual(lab(), 'Samples (100 – 20,000)', 'point format label');
      W.WTS_a11y.decimalComma(true); app.flush(50);
      assert.strictEqual(lab(), 'Samples (100 – 20000)', 'decimal comma: no thousands separator');
      assert.strictEqual(app.errors.length, 0, 'no page errors');
    },
  },
  {
    name: 'TCU13 (6.6) limits and units at the cell: hours, samples, money; an emptied field gets its default back; the press that left a wrong cell does not estimate; the focus goes to the new step',
    wp: WP,
    run(app, assert) {
      putStore(app, [progA()]); openTestlog(app); const q = (k) => app.find('#tc_steps input[data-tc-s="0"][data-k="' + k + '"]'), P = () => store(app).concepts[0], set = (e, v) => { app.change(e, v); app.flush(5); return e.value; }, say = () => app.el('wts_say').textContent, d0 = J(P().steps[0].dur);
      set(q('lo'), '-5'); assert.match(say(), /^Low goes from 0 to 2,000 hr\. It is still /); assert.deepStrictEqual(J(P().steps[0].dur), d0); set(q('hi'), '2001'); assert.deepStrictEqual(J(P().steps[0].dur), d0);
      assert.strictEqual(set(q('lo'), '90 min'), '1.5'); assert.strictEqual(P().steps[0].dur.lo, 1.5); assert.strictEqual(set(q('lo'), '0:30'), '0.5'); assert.strictEqual(set(q('hi'), '20 d'), '480');
      const n0 = String(P().sim.n); assert.strictEqual(set(app.el('tc_n'), '5'), n0); assert.match(say(), /^Samples go from 100 to 20,000\. /); assert.strictEqual(set(app.el('tc_n'), ''), '4000'); assert.strictEqual(P().sim.n, 4000);
      const r = app.find('[data-tc-r="0"][data-k="rate_day"]'); set(r, '-1'); assert.match(say(), /^Rate per day cannot be below zero\./); assert.strictEqual(set(r, '1600 USD'), '1600'); assert.strictEqual(set(r, ''), '0');
      app.click('tc_est'); assert.ok(app.win.WTS_testcostUi.state().est.ok); app.click(app.find('#tc_tabs [role="tab"]')); set(q('ml'), '3'); assert.strictEqual(app.win.WTS_testcostUi.state().est, null);
      app.fire(app.el('tc_est'), 'pointerdown'); app.change(q('hi'), '9O'); app.click('tc_est'); assert.strictEqual(app.win.WTS_testcostUi.state().est, null, 'the wrong cell is said first'); assert.match(say(), /^High needs hours/); app.fire(app.el('tc_est'), 'pointerdown'); app.click('tc_est'); assert.ok(app.win.WTS_testcostUi.state().est.ok);
      app.click(app.find('#tc_tabs [role="tab"]')); q('hi').focus(); q('hi').value = '30'; app.fire(app.win, 'pagehide'); assert.strictEqual(P().steps[0].dur.hi, 30, 'an open cell counts when the browser goes'); app.el('tc_addstep').focus(); const n = P().steps.length; app.click('tc_addstep'); assert.strictEqual(app.document.activeElement, app.find('[data-tc-s="' + n + '"][data-k="kind"]')); assert.strictEqual(app.errors.length, 0);
    },
  },
];
