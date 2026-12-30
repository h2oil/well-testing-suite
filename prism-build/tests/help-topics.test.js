// Help topics against the page (docs/UI-PLAN.md 6.5, tests 1 to 5, 7, 8) — for every module that stands in _help63-keys.js; the others stand in _help63-open.js.
//   HT1 every tab, panel and dialog names a topic, and every topic is named somewhere on the page
//   HT2 every field of a pane stands in the topic of that pane, under the label it has on the page; what does not stand there names its reason
//   HT3 every bold word of a quick start can be read on the page; every mark the page shows has a line that says what to do
//   HT4 the worked example of every topic gives the printed numbers through the page
//   HT5 the report, the page state and the project do not know the help panel; the panel follows the page and lights the field in use; no timer
//       (moves: a page whose readings run on by themselves is compared without its digits)
//   HT6 the button Load this example and Put my values back
//   HT7 no help text names the step of another module; no old link of the route is lost
// The modules stand in parts, one file each (help-topics-b.test.js …), so that the runner works on them side by side: PART below. This file holds part a and the check of the lists.
'use strict';
const KEYS = require('./_help63-keys.js'), OPEN = require('./_help63-open.js'), LIB = require('./help-content.test.js').lib;
// WTS_HELP_ROUTE=<route>: only that module (to work on one)
const PART = { b: ['wellperf'], c: ['welldyn', 'schematic', 'cheminj'] };      // the slow ones; every other module is in part a
const WP = 'WPHELP', ALL = Object.keys(KEYS), J = (o) => JSON.parse(JSON.stringify(o));
const shown = (e) => { for (let x = e; x && x.nodeType === 1; x = x.parentNode) { if (x.style && x.style.display === 'none') return false; if (x.classList && (x.classList.contains('wts-pane-off') || x.classList.contains('wp-off')) || x.hidden) return false; } return true; };
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
// what can be read: no closed pane, no closed menu; options and the words of the header count
function read(root) { let o = ''; const w = (n) => { if (n.nodeType === 3) { o += n.nodeValue; return; } if (n.nodeType !== 1 || /^(script|style)$/i.test(n.tagName) || !shown(n)) return; if (/^(button|div|p|li|td|th|tr|option|label|summary|h\d)$/i.test(n.tagName)) o += ' '; const sh = n.getAttribute('data-short'); if (sh) { o += sh + ' '; return; } Array.from(n.childNodes).forEach(w); }; w(root); return o.replace(/\s+/g, ' ').trim(); }
const go = (app, r) => { app.hook.nav('home'); app.hook.nav(r); app.flush(300); };
const fields = (app) => app.findAll('#pgBody input, #pgBody select, #pgBody textarea').filter((e) => e.id && shown(e));
const names = (e) => { const l = e.closest('label'), out = [e.getAttribute('aria-label') || '', T(e.ownerDocument.getElementById(e.getAttribute('aria-labelledby') || 'none'))], at = (x) => { if (x && x.getAttribute('data-short')) out.push(x.getAttribute('data-short')); }; if (l) { const c = Array.from(l.childNodes).filter((n) => n.nodeType === 3 || !/^(input|select|textarea)$/i.test(n.tagName))[0]; if (c) out.push(T(c)); out.push(T(l)); at(l); } const f = e.id && e.ownerDocument.querySelector('label[for="' + e.id + '"]'); if (f) { out.push(T(f)); at(f); } else at(e.parentNode && e.parentNode.querySelector('label')); const al = e.getAttribute('aria-label') || ''; out.push(al.split(', ').pop(), al.replace(/^[^,]*, /, ''));      // a cell of a table: "1, Elevation change, out − in (ft)"
  return out.map(LIB.stripUnit).filter(Boolean); };
const one = (id) => id.replace(/_?\d+$/, (m) => m.replace(/\d+/, '1'));      // the first of a list stands for all, as in the panel
const marks = (root, skip) => { const out = []; Array.from(root.querySelectorAll('*')).forEach((e) => { if (!shown(e) || /^(script|style|option|select|button)$/i.test(e.tagName) || e.closest('button,svg' + (skip ? ',' + skip : ''))) return; const t = T(e); if (!/^[✓⚠✗]/.test(t) || t.length > 600 || /^[✓⚠✗]$/.test(t) || Array.from(e.children).some((c) => T(c) === t)) return; if (!out.includes(t)) out.push(t); }); return out; };
function each(app, r, fn) { go(app, r); KEYS[r].states.forEach(([id, bring, only], i) => { try { bring(app); if (KEYS[r].after) KEYS[r].after(app); } catch (x) { throw new Error(r + ' ' + id + ' (state ' + i + '): ' + x.message); } fn(id, only); }); }
// what HT1 to HT3 look at, taken in one walk through the module: the first of them that runs opens every state, the others read the notes
const NOTES = {};
function notes(app, r) {
  if (NOTES[r]) return NOTES[r]; const l = []; each(app, r, (id, only) => l.push({ id, only, at: app.win.WTS_help.resolve().key, tabs: app.findAll('#pgBody [role="tab"]').filter(shown).map((t) => [T(t), t.getAttribute('data-help')]), keys: [...new Set(app.findAll('#pgBody [data-help]').filter(shown).map((e) => e.getAttribute('data-help')))],
    fields: only ? [] : fields(app).map((e) => [e.id, names(e)]), read: read(app.el('pgBody')), marks: marks(app.el('pgBody'), KEYS[r].said) }));
  return (NOTES[r] = { l, head: read(app.find('.page-header') || app.el('pgTitle')) });
}
// WTS_HELP_OUT=<file>: the whole list of findings goes there, the runner prints only its first lines
const none = (assert, bad, r) => { if (process.env.WTS_HELP_OUT) require('fs').appendFileSync(process.env.WTS_HELP_OUT, r + ': ' + [...bad].length + '\n' + [...bad].join('\n') + '\n'); assert.ok(![...bad].length, r + ': ' + [...bad].length + '\n  ' + [...bad].slice(0, 90).join('\n  ')); };
const quiet = (app, assert) => { app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), []); };

const part = (P) => { const here = (r) => (P === 'a' ? !Object.keys(PART).some((k) => PART[k].includes(r)) : PART[P].includes(r)), ROUTES = ALL.filter((r) => here(r) && (!process.env.WTS_HELP_ROUTE || r === process.env.WTS_HELP_ROUTE)), first = P === 'a'; return [
  { name: 'HT1 every tab, panel and dialog of a rebuilt module names a topic, every topic is named on the page; the list of pages without topics by tab only gets shorter', wp: WP, opts: { console: 'capture' }, timeoutMs: 900000, run(app, assert) {
    const C = app.win.WTS_help.load(), H = app.win.WTS_help, live = Array.from(LIB.liveRoutes(app)).filter((r) => !ALL.includes(r)).sort();
    if (first) assert.deepStrictEqual(J(OPEN).sort(), live, 'every page stands in one of the two lists: ' + JSON.stringify(live));
    ROUTES.forEach((r) => {
      const g = C.guides[r], seen = new Set(), bad = []; assert.deepStrictEqual(J(g.topics.map((t) => t.id)), KEYS[r].topics, r + ': topics of 6.2');
      notes(app, r).l.forEach(({ id, only, tabs, keys, at }) => {
        tabs.forEach(([t, k]) => { if (!k) bad.push(id + ': tab "' + t + '" without data-help'); });
        keys.forEach((k) => { if (!H.topicOfKey(g, k)) bad.push('no topic ' + k); else seen.add(H.topicOfKey(g, k).id); });
        if (!only && at !== r + ':' + id) bad.push('? on ' + id + ' opens ' + at);
      });
      none(assert, new Set(bad), r); assert.deepStrictEqual(KEYS[r].topics.filter((t) => !seen.has(t) && !(KEYS[r].elsewhere || []).includes(t)), [], r + ': topics no tab leads to');
    }); quiet(app, assert);
  } },
  { name: 'HT2 every field of a pane stands in its topic under the label of the page; every row of a topic has its field', wp: WP, opts: { console: 'capture' }, timeoutMs: 900000, run(app, assert) {
    const C = app.win.WTS_help.load();
    ROUTES.forEach((r) => {
      const g = C.guides[r], K = KEYS[r], bad = new Set(), met = {}, rows = {}; g.topics.forEach((t) => t.inputs.filter((i) => i.id).forEach((i) => { rows[t.id + '|' + i.id] = i; }));
      const free = J(g.notDocumented || []).map((x) => { if (!x.why) bad.add('an exception without a reason'); return x.id ? new RegExp('^' + x.id + '$') : new RegExp(x.pattern); });
      notes(app, r).l.forEach(({ id, only, fields: l }) => !only && l.forEach(([eid, nm]) => {
        const p = K.fields[id]; if (!p || !p.test(eid)) { if (!Object.keys(K.fields).some((t) => K.fields[t].test(eid)) && !free.some((x) => x.test(eid))) bad.add('#' + eid + ' belongs to no topic'); return; }
        const row = rows[id + '|' + eid] || rows[id + '|' + one(eid)];
        if (!row) { if (!free.some((x) => x.test(eid))) bad.add(id + ': #' + eid + ' (' + nm[0] + ') is not in the topic'); return; }
        met[id + '|' + row.id] = 1; if (eid === row.id && !nm.some((n) => n.toLowerCase().indexOf(row.label.toLowerCase()) === 0)) bad.add(id + ': #' + eid + ' is "' + nm.join('" / "') + '" on the page, "' + row.label + '" in the help');
      }));
      Object.keys(rows).forEach((k) => { if (!met[k]) bad.add(k + ': no such field was on the page'); });
      none(assert, bad, r);
    }); quiet(app, assert);
  } },
  { name: 'HT3 bold words of the quick starts and of the marks can be read on the page; every mark on the page has a line that says what to do', wp: WP, opts: { console: 'capture' }, timeoutMs: 900000, run(app, assert) {
    const C = app.win.WTS_help.load();
    ROUTES.forEach((r) => {
      const g = C.guides[r], page = {}, bad = new Set(), lines = {}, vs = [].concat(...g.topics.map((t) => t.verdicts));
      const N = notes(app, r); N.l.forEach(({ id, read: p, marks: l }) => { page[id] = (page[id] || '') + ' | ' + p; l.forEach((x) => { lines[x] = id; }); });
      const all = Object.keys(page).map((k) => page[k]).join(' | ') + ' | ' + N.head + ' | ' + (KEYS[r].menus || []).join(' | '), ex = g.boldExempt || [];      // ex: words of a state the test does not open
      g.topics.filter((t) => !(KEYS[r].elsewhere || []).includes(t.id)).forEach((t) => {
        const own = ((page[t.id] || '') + ' | ' + (KEYS[r].menus || []).join(' | ')).toLowerCase();
        const words = (l) => [].concat(...l.map((s) => (String(s).match(/\*\*([^*]+)\*\*/g) || []).map((b) => b.slice(2, -2))));
        words(t.quick).forEach((b) => { if (own.indexOf(b.toLowerCase()) < 0 && all.toLowerCase().indexOf(b.toLowerCase()) < 0 && !ex.includes(b)) bad.add(t.id + ': quick start names "' + b + '"'); });
        words(t.inputs.map((i) => i.text).concat(t.verdicts.map((v) => v.text), t.outputs.map((o) => o.label + ' ' + o.text), t.problems.map((p) => p.a), t.method, (t.example || {}).setup || [])).forEach((b) => { if (all.toLowerCase().indexOf(b.toLowerCase()) < 0 && !ex.includes(b)) bad.add(t.id + ': "' + b + '" is not on the page'); });
      });
      Object.keys(lines).forEach((l) => { if (!vs.some((v) => v.mark === l[0] && l.toLowerCase().indexOf(String(v.match).toLowerCase()) >= 0)) bad.add('no line for the mark: ' + l.slice(0, 110) + ' (' + lines[l] + ')'); });
      none(assert, bad, r);
    }); quiet(app, assert);
  } },
  { name: 'HT4 the worked examples give the printed numbers through the page', wp: WP, opts: { console: 'capture' }, timeoutMs: 900000, run(app, assert) {
    const W = app.win, C = W.WTS_help.load(); let n = 0;
    ROUTES.forEach((r) => C.guides[r].topics.forEach((t) => {
      assert.ok(t.example && (t.example.result || []).length, r + ':' + t.id + ' has a worked example'); const k = t.example.check; if (k.kind !== 'flow') { if (KEYS[r].reset) KEYS[r].reset(app); LIB.checkExample(app, r, t, r).forEach((m) => assert.fail(m)); n++; return; }
      const f = KEYS[r].flows[k.name]; assert.ok(f, 'flow ' + k.name); go(app, r); n++;
      let last = ''; const heard = () => { const p = T(app.el('pgBody')) + ' ' + ((app.el('wsb_msg') && app.el('wsb_msg').firstChild && app.el('wsb_msg').firstChild.title) || '') + (KEYS[r].more ? KEYS[r].more(app) : ''); last = p; return p; };
      if (KEYS[r].reset) KEYS[r].reset(app); f(app, (x) => assert.ok(typeof x === 'string' ? heard().indexOf(x) >= 0 : x.test(heard()), r + ':' + t.id + ' the page does not say "' + x + '": ' + last.slice(-1500)));
    }));
    assert.ok(!first || n >= 15 || process.env.WTS_HELP_ROUTE, n + ' examples'); quiet(app, assert);
  } },
  { name: 'HT5 the panel beside the page: the topic of the open tab, the field in use lit; report, record and project the same with it', wp: WP, opts: { console: 'capture' }, timeoutMs: 900000, run(app, assert) {
    const W = app.win, H = W.WTS_help, D = H.dock, C = H.load(), lit = () => { const l = app.find('#help_dock .is-lit'); return l && l.getAttribute('data-help-f'); };
    ROUTES.forEach((r) => {
      // a page with one topic: the panel names the page alone
      const K = KEYS[r], key = (id) => (K.topics.length > 1 ? r + ':' + id : r), lean = () => { const m = J(W.collectPageReport(app.el('pgBody'), { charts: false })); delete m.date; return K.moves ? JSON.stringify(m).replace(/\d[\d.,]*/g, '#') : JSON.stringify(m); }, state = () => { const p = Object.keys(J(W.WTS_project.payload ? W.WTS_project.payload() : {})).join(); return JSON.stringify(app.storage.getItem('wts_page_' + r)).replace(/\\"t\\":\d+/, '') + p; };      // the project writes the page first; t = when
      go(app, r); K.states.filter((x) => !x[2]).forEach(([id, bring]) => { D.close(); bring(app); if (K.after) K.after(app); const a = lean(), s = state(); assert.ok(D.open(null)); app.flush(50); assert.strictEqual(D.topic(), key(id), id); assert.strictEqual(lean(), a, id + ': report'); assert.strictEqual(state(), s, id + ': state');
        assert.ok(!/help_/.test(s), 'nothing of the help is stored'); const dl = app.findAll('#pgBody [role="dialog"][data-help]').filter(shown).pop();      // a box over the page: only its own fields can be used
        const first = fields(app).filter((e) => (!dl || dl.contains(e)) && K.fields[id] && K.fields[id].test(e.id) && !e.disabled && (C.guides[r].topics.filter((t) => t.id === id)[0].inputs || []).some((i) => i.id === one(e.id) || i.id === e.id))[0];
        if (first) { const own = first.id; app.focus ? app.focus(first) : first.focus(); app.click(first); app.flush(50); assert.strictEqual(D.topic(), key(id)); assert.ok(lit() === own || lit() === one(own), id + ': ' + own + ' is lit, not ' + lit()); } });
      D.close();
    }); quiet(app, assert);
  } },
  { name: 'HT6 Load this example puts its values into the fields of the page, Put my values back restores every one; a field that was only looked at before does not wait', wp: WP, opts: { console: 'capture' }, timeoutMs: 900000, run(app, assert) {
    const D = app.win.WTS_help.dock, C = app.win.WTS_help.load();
    ROUTES.forEach((r) => C.guides[r].topics.filter((t) => t.example && t.example.set && Object.keys(t.example.set).length).forEach((t) => {
      go(app, r); if (KEYS[r].open) KEYS[r].open(app, t.id); const canon = (e) => { let v; app.win.WTS_units.runCanonical(() => { v = e.type === 'checkbox' ? e.checked : e.value; }); return v; }, ids = Object.keys(t.example.set), val = () => J(fields(app).map((e) => e.id + '=' + (e.type === 'checkbox' ? e.checked : e.value)).sort()), a = val(), dock = () => app.el('help_dock');
      assert.ok(ids.every((id) => app.el(id)), r + ':' + t.id + ' names fields of the page'); const first = app.el(ids[0]); if (shown(first) && !first.disabled) { first.focus(); first.blur(); } assert.ok(D.open(r + ':' + t.id)); app.flush(50); const b = () => dock().querySelector('[data-help-ex]'); assert.strictEqual(T(b()), 'Load this example');
      app.click(b()); app.flush(400); ids.forEach((id) => { const e = app.el(id), w = String(t.example.set[id]); let c; if (e.type === 'checkbox') { assert.strictEqual(e.checked, !!t.example.set[id], r + ':' + t.id + ' ' + id); return; } app.win.WTS_units.runCanonical(() => { c = e.value; }); assert.ok(String(e.value) === w || String(c) === w, r + ':' + t.id + ' ' + id + ' is ' + e.value + ' (stored ' + c + '), the example says ' + w); }); assert.ok(!app.findAll('.wts-setbox > div').filter((e) => !e.hidden).length, r + ':' + t.id + ': the example counts at once, no value waits for Enter'); assert.strictEqual(T(b()), 'Put my values back'); app.click(b()); app.flush(400); assert.deepStrictEqual(val(), a, r + ':' + t.id + ': every field as before'); D.close();
    })); quiet(app, assert);
  } },
  { name: 'HT7 no help text of a rebuilt module names the step of another module; quick starts, texts and old links are in the form of 6.1', wp: WP, run(app, assert) {
    const H = app.win.WTS_help, C = H.load(), bad = [];
    ROUTES.forEach((r) => {
      const g = C.guides[r]; g.topics.forEach((t) => LIB.topicIssues(r + ':' + t.id, t, (m) => bad.push(m), r));
      const say = (s, p) => { if (/[①-⑨]|\bstep [0-9]\b/i.test(s)) bad.push(p + ' names a step: ' + s.slice(0, 80)); s.replace(/\{\{[^}]*\}\}/g, 'x').split(/(?<=[.!?:;])\s+/).forEach((q) => { const n = q.replace(/“[^”]*”/g, 'x').trim().split(/\s+/).length; if (n > 20) bad.push(p + ' has ' + n + ' words in one sentence: ' + q.slice(0, 90)); }); };
      g.topics.forEach((t) => { t.quick.forEach((s) => say(s, t.id + '.quick')); t.inputs.forEach((i) => say(i.text, t.id + '.' + i.label)); t.outputs.forEach((o) => say(o.text, t.id + '.' + o.label)); t.verdicts.forEach((v) => say(v.text, t.id + '.' + v.match)); t.method.concat(t.limits).forEach((s) => say(s, t.id + '.method')); t.problems.forEach((p) => say(p.a, t.id + '.' + p.q)); });
    });
    if (C.guides.schematic && C.guides.schematic.topics) ['typing', 'library', 'tally', 'programme', 'keep', 'views', 'checks', 'sheet', 'assemblies', 'inside', 'injection', 'wp'].forEach((k) => { if (!H.topicOfKey(C.guides.schematic, k)) bad.push('schematic: the old link ' + k + ' leads nowhere'); });
    ROUTES.forEach((r) => (KEYS[r].old || []).forEach((k) => { if (!H.topicOfKey(C.guides[r], k)) bad.push(r + ': the old link ' + k + ' leads nowhere'); }));
    none(assert, bad, 'texts');
  } }
].map((t) => (first ? t : Object.assign(t, { name: t.name + ' [' + P + ': ' + PART[P].join(', ') + ']' }))); };
module.exports = part('a');
module.exports.part = part;
