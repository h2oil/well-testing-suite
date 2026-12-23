// Release 6.0 Wave 0 — Well Schematic Builder typed commands, WTS_schem_cmd (docs/WELL-SCHEMATIC-PLAN.md section 8; fixture
// _schem-shapes.js PHRASES / DESCRIBE / SHAPE.cmdArgs / CODES.cmdErrors).
//
// Expected values come from the fixture (written by hand) or are hand values written here; none is engine output. Wording is never
// compared: only codes, operation names, keys, numbers and the kind of a preview line. Every model handed to plan() is deep-frozen.
//   CM1  the command file alone in a smoke-shaped context: loads, self-test silent, the API table; without the helper modules parse and
//        plan answer "not ready" instead of throwing; all five engine files load in file-name order in the smoke shape
//   CM2  every PHRASES case, parse(): the commands and their pinned arguments (depths to 1e-9 ft), or the error codes, their positions
//        and candidates; result shapes; error text is plain
//   CM3  every PHRASES case, plan(): the pinned dry runs (line kinds, ask, page, tops of the selected rows, string bottom, whole row
//        lists, fields of a row) and, for every case, the general rules: the input model is never changed, a failed plan applies nothing
//        and shows only error lines, a good plan answers a normal model, preview text is plain, under 300 characters and in display units
//   CM4  EXAMPLES and HELP: every example reads in both unit systems and with the 1,5 option, and runs on a well; shapes
//   CM5  a description typed on a blank model builds the whole tubing string (DESCRIBE): tools on their round metres, the string bottom
//        on 3000 m, nothing invented (blank bores, placeholder lengths flagged); the same from the command list; it draws
//   CM6  names: exact, start of a name, one letter off (only ever a question), several candidates (listed, never applied), unknown
//   CM7  units in a depth: the assumed-unit note once per entry and only when no unit was typed, units inherited in a list, a true
//        vertical depth through a survey double, depth limits
//   CM8  env: the active string, an unknown one, a casing string as the target, the caller's number format in every text
//   CM9  nothing throws: hostile and odd inputs answer a code; user text never becomes markup; one bad line applies nothing
//   CM10 (app) the same PHRASES and the description with the real units layer and number format; preview text in ft, m and with 1,5
//   CM12 the wave-0 review: labels cut at a word, the inch mark kept in an echo, "move <name>" explained, a reserved word gives way to an
//        exact catalogue name, below the total depth / below the end tool said, line and moved-row notes in the preview
//   CM11 the rest of the plan's grammar is never misread: a phrase of a later wave reads, or it answers UNKNOWN_VERB (true in every wave)
//   CM13 plan v2 (schem-3): the entry's mode (env.mode, else the model's view.keep: Keep depths or tally), every moved row named in the
//        preview however many there are, asked and achieved depths both said
'use strict';

const WP = 'WSB-W0';
const FX = require('./_schem-shapes.js');
const env = require('./_schem-env.js');
const { engines, errors, plain, freeze, canon } = env;

const IMPERIAL_TOKEN = /(^|[^A-Za-z0-9_])(psig|psia|psi|\u00b0F|ft|feet|bbl|lb|lbm|inH2O)(?![A-Za-z0-9_])/;   // the metric sweep gate's tokens, plus the word
const UNIT_SAID = { m: /metres|(^|[^A-Za-z])m([^A-Za-z]|$)/, ft: /feet|(^|[^A-Za-z])ft([^A-Za-z]|$)/ };
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const unquoted = (t) => t.replace(/"[^"]*"/g, '""');          // what the user typed is quoted back; the rule is about our own words
const codesOf = (errs) => errs.map((e) => e.code);

function plainText(assert, t, what) {
  assert.ok(typeof t === 'string' && t.length > 0 && t.length < 300, what + ': text under 300 characters');
  assert.ok(!/[<>]/.test(t), what + ': no markup (' + t + ')');
  assert.ok(!/NaN|undefined|\[object|null|Infinity/.test(unquoted(t)), what + ': plain text (' + t + ')');
}
// the model a case runs on, deep-frozen
function modelOn(E, on) {
  if (on === 'blank') return freeze(plain(E.S.blank()));
  if (on === 'A' || on === 'B') return freeze(JSON.parse(JSON.stringify(FX.FIX[on === 'A' ? 'wellA' : 'wellB'])));
  return freeze(env.baseModel(E.S, E.L, FX, on));
}
const targetId = (M2, on) => ((on === 'A' || on === 'B') ? 's5' : (M2.strings[0] || {}).id);
const stringOf = (M, sid) => M.strings.filter((s) => s.id === sid)[0];
function envOf(c) {
  const e = { metric: c.m };
  if (c.tvd) e.ctx = { tvdAt: (md) => c.tvd * md };
  return e;
}
// one context per display setting; set(c) switches a shared one (the app) instead
function bareContexts() {
  const made = {};
  return (c) => { const k = (c.m ? 'm' : 'i') + (c.dc ? 'c' : 'p'); if (!made[k]) made[k] = engines({ metric: c.m, dc: c.dc }); return made[k]; };
}

// ── the checks shared by the bare run and the app run ──
function checkParse(assert, C, c) {
  const P = plain(C.parse(c.t, envOf(c))), tol = c.tvd ? 1e-6 : 1e-9, what = c.id + ' ' + JSON.stringify(c.t);
  assert.deepStrictEqual(Object.keys(P), FX.SHAPE.parse, what + ': parse result keys');
  P.cmds.forEach((cmd) => {
    FX.SHAPE.cmd.forEach((k) => assert.ok(k in cmd, what + ': cmd.' + k));
    assert.ok(FX.SHAPE.cmdOps0.includes(cmd.op), what + ': a wave-0 op (' + cmd.op + ')');
    FX.SHAPE.cmdArgs[cmd.op].forEach((k) => assert.ok(k in cmd.args, what + ': ' + cmd.op + ' carries ' + k));
    assert.ok(typeof cmd.src === 'string' && cmd.src.length > 0 && c.t.indexOf(cmd.src) !== -1, what + ': src is the text of that command');
  });
  P.errors.forEach((e) => {
    FX.SHAPE.cmdError.forEach((k) => assert.ok(k in e, what + ': error.' + k));
    assert.ok(Array.isArray(e.candidates) && Number.isInteger(e.at) && e.at >= 0, what + ': error at / candidates');
    plainText(assert, e.text, what + ' error');
  });
  if (c.err) {
    assert.strictEqual(P.ok, false, what + ': not read');
    assert.deepStrictEqual(codesOf(P.errors), c.err, what + ': error codes');
    assert.deepStrictEqual(P.errors.map((e) => e.at), c.at, what + ': the command each error belongs to');
    c.err.forEach((code) => assert.ok(FX.CODES.cmdErrors.includes(code), what + ': a command code'));
    (c.cand || []).forEach((k) => assert.ok(P.errors[0].candidates.includes(k), what + ': candidates include ' + k + ' (' + P.errors[0].candidates.join(', ') + ')'));
    if (c.cand) assert.ok(P.errors[0].candidates.length >= 2, what + ': several candidates');
    return P;
  }
  assert.strictEqual(P.ok, true, what + ': read (' + P.errors.map((e) => e.code + ' ' + e.text).join(' | ') + ')');
  assert.deepStrictEqual(P.errors, [], what + ': no error');
  assert.deepStrictEqual(P.cmds.map((x) => x.op), c.cmds.map((x) => x[0]), what + ': the commands');
  c.cmds.forEach((want, i) => {
    const args = P.cmds[i].args;
    Object.keys(want[1]).forEach((k) => {
      const w = want[1][k], g = args[k], at = what + ': ' + want[0] + '.' + k;
      if (Array.isArray(w) && k === 'mds') { assert.strictEqual(g.length, w.length, at + ' count'); w.forEach((v, j) => near(assert, g[j], v, tol, at + '[' + j + ']')); }
      else if (k === 'md') near(assert, g, w, tol, at);
      else assert.deepStrictEqual(g, w, at);
    });
  });
  return P;
}
function checkPlan(assert, E, c, set) {
  const C = E.C, S = E.S, x = c.plan || { on: c.m ? 'B' : 'A' }, what = c.id + ' ' + JSON.stringify(c.t) + ' on ' + x.on;
  if (set) set(c);
  const M = modelOn(E, x.on), before = canon(M);
  const R = plain(C.plan(M, c.t, envOf(c)));
  assert.strictEqual(canon(M), before, what + ': the input model is unchanged');
  FX.SHAPE.plan.concat(FX.SHAPE.planMore).forEach((k) => assert.ok(k in R, what + ': plan result has ' + k));
  assert.ok(R.lines.length >= 1, what + ': at least one preview line');
  R.lines.forEach((l) => {
    assert.deepStrictEqual(Object.keys(l), FX.SHAPE.planLine, what + ': line keys');
    assert.ok(FX.SHAPE.planLineKinds.includes(l.kind), what + ': line kind ' + l.kind);
    plainText(assert, l.text, what + ' line');
    if (c.m) assert.ok(!IMPERIAL_TOKEN.test(unquoted(l.text)), what + ': no imperial unit in a Metric preview (' + l.text + ')');
  });
  const wantOk = c.err ? false : (c.plan ? c.plan.ok : null);      // null = not pinned: either answer is fine, the rules below still hold
  if (wantOk !== null) assert.strictEqual(R.ok, wantOk, what + ': ok (' + R.errors.map((e) => e.code + ' ' + e.text).join(' | ') + ')');
  if (!R.ok) {
    assert.strictEqual(R.M2, null, what + ': nothing is applied'); assert.deepStrictEqual(R.sel, [], what + ': no selection'); assert.strictEqual(R.label, '', what + ': no label');
    assert.strictEqual(R.ask, false); assert.strictEqual(R.page, null);
    assert.ok(R.errors.length >= 1 && R.lines.every((l) => l.kind === 'error'), what + ': a failed plan shows only error lines');
    const want = c.err || (c.plan && c.plan.err);
    if (want) assert.deepStrictEqual(codesOf(R.errors), want, what + ': error codes');
    R.errors.forEach((e) => { FX.SHAPE.cmdError.forEach((k) => assert.ok(k in e, what + ': error.' + k)); plainText(assert, e.text, what + ' error'); });
    return R;
  }
  assert.deepStrictEqual(R.errors, [], what + ': no error'); assert.ok(R.lines.every((l) => l.kind !== 'error'), what + ': no error line');
  assert.ok(typeof R.label === 'string' && R.label.length > 0 && R.label.length <= 60, what + ': a label of at most 60 characters (' + R.label + ')');
  assert.strictEqual(R.ask, R.lines.some((l) => l.kind === 'ask'), what + ': ask = an ask line is shown');
  const n = plain(S.normalize(R.M2));
  assert.deepStrictEqual(n.fixes, [], what + ': the result needs no repair'); assert.strictEqual(canon(n.M), canon(R.M2), what + ': the result is in normal form');
  R.sel.forEach((id) => assert.ok(S.find(R.M2, id), what + ': the selected id ' + id + ' exists'));
  if (R.page) assert.strictEqual(canon(R.M2), before, what + ': a page command leaves the model as it is');
  if (!c.plan) return R;
  // the pinned dry run
  const sid = targetId(R.M2, x.on), str = stringOf(R.M2, sid), dep = S.depths(R.M2).byString[sid];
  (x.kinds || []).forEach((k) => assert.ok(R.lines.some((l) => l.kind === k), what + ': a ' + k + ' line'));
  if ('ask' in x) assert.strictEqual(R.ask, x.ask, what + ': ask');
  assert.strictEqual(R.page, x.page || null, what + ': page');
  if (x.says) {      // found without reading the wording: exactly one line more than the same entry with the unit typed, a note that names the unit
    const twin = plain(C.plan(M, c.t + ' ' + x.says, envOf(c))), seen = twin.lines.map((l) => l.kind + ':' + l.text);
    const extra = R.lines.filter((l) => seen.indexOf(l.kind + ':' + l.text) === -1);
    assert.ok(twin.ok && canon(twin.M2) === canon(R.M2), what + ': the same model as with the unit typed');
    assert.ok(extra.length === 1 && extra[0].kind === 'note' && UNIT_SAID[x.says].test(extra[0].text), what + ': one note more than with the unit typed, and it names the unit');
  }
  if (x.tops) {
    assert.strictEqual(R.sel.length, x.tops.length, what + ': one selected row per depth');
    x.tops.forEach((top, i) => { const d = dep.rows.filter((r) => r.id === R.sel[i])[0]; assert.ok(d, what + ': selected row in the target string'); near(assert, d.top, top, c.tvd ? 1e-6 : 1e-9, what + ': top of the placed row ' + i); });
  }
  if ('bot' in x) near(assert, dep.bot, x.bot, 1e-9, what + ': string bottom');
  if (x.rows) {
    assert.deepStrictEqual(str.rows.map((r) => r.kind), x.rows.map((r) => r[0]), what + ': row kinds');
    x.rows.forEach((r, i) => { if (r[1] !== null) near(assert, str.rows[i].len_ft, r[1], 1e-9, what + ': length of row ' + (i + 1)); else assert.ok(str.rows[i].len_ft > 0, what + ': row ' + (i + 1) + ' has a length'); });
  }
  const fields = (row, want, label) => Object.keys(want).forEach((k) => {
    if (k === 'blank') want.blank.forEach((b) => assert.ok(!(b in row), what + ': ' + label + '.' + b + ' stays blank'));
    else assert.deepStrictEqual(row[k], want[k], what + ': ' + label + '.' + k);
  });
  if (x.last) fields(str.rows[str.rows.length - 1], x.last, 'last row');
  if (x.row) fields(S.find(R.M2, R.sel[0]).obj, x.row, 'placed row');
  return R;
}

module.exports = [
  {
    name: 'CM1 cmd alone in a smoke-shaped context: loads, self-test silent, API; "not ready" without the helpers; all five files load in order',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ['49-calc-schem-cmd.js'], smoke: true }), C = E.C;
      assert.deepStrictEqual(errors(E), [], 'no console.error at load (self-test)');
      assert.ok(C && E.ctx.WTS_schem_cmd === undefined, 'the namespace sits on window, not on the global');
      FX.API.WTS_schem_cmd.fn.w0.forEach((n) => assert.strictEqual(typeof C[n], 'function', 'WTS_schem_cmd.' + n));
      Object.keys(FX.API.WTS_schem_cmd.val.w0).forEach((n) => assert.ok(Array.isArray(C[n]), 'WTS_schem_cmd.' + n + ' is an array'));
      let P = plain(C.parse('packer at 2500 m', {}));
      assert.strictEqual(P.ok, false, 'no helpers: not read'); assert.strictEqual(P.errors.length, 1); assert.ok(FX.CODES.cmdErrors.includes(P.errors[0].code));
      P = plain(C.plan(null, 'packer at 2500 m', {}));
      assert.strictEqual(P.ok, false); assert.strictEqual(P.M2, null); assert.strictEqual(P.lines[0].kind, 'error');
      // the five engine files (and the pipe table) in Round-9 order, window a separate object: nothing reads another module at load
      const all = engines({ smoke: true });
      assert.deepStrictEqual(errors(all), [], 'no console.error with every file loaded'); assert.deepStrictEqual(all.files, env.FILES, 'the six files in file-name order');
      assert.strictEqual(plain(all.C.parse('packer at 2500 m', { metric: true })).cmds[0].args.mds[0], 2500 / 0.3048, 'ready once the helpers are there');
      // and as the build loads it (self-test cut by the concat)
      const built = engines({ strip: true, smoke: true });
      assert.deepStrictEqual(errors(built), []); assert.strictEqual(typeof built.C.plan, 'function');
    },
  },
  {
    name: 'CM2 every PHRASES case, parse(): commands and pinned arguments (depths to 1e-9 ft) or error codes, positions and candidates',
    wp: WP, opts: false,
    run(app, assert) {
      assert.ok(FX.PHRASES.length >= 40, 'at least 40 phrases'); assert.strictEqual(new Set(FX.PHRASES.map((c) => c.id)).size, FX.PHRASES.length, 'ids unique');
      const ctx = bareContexts();
      FX.PHRASES.forEach((c) => { assert.ok((c.cmds || c.err) && !(c.cmds && c.err), c.id + ': either cmds or err'); checkParse(assert, ctx(c).C, c); });
      // the fixture covers what the task asks for
      const has = (f) => assert.ok(FX.PHRASES.some(f), 'PHRASES covers: ' + f);
      has((c) => c.m && c.cmds); has((c) => !c.m && c.cmds); has((c) => c.dc && c.cmds); has((c) => /\d(m|ft)\b/.test(c.t)); has((c) => /\d\/\d/.test(c.t));
      has((c) => c.plan && c.plan.ask === true); has((c) => c.err && c.err[0] === 'AMBIGUOUS');
      FX.CODES.cmdErrors.forEach((code) => assert.ok(FX.PHRASES.some((c) => (c.err || (c.plan && c.plan.err) || []).includes(code)), 'a failing phrase for ' + code));
      ['OUT_ABOVE', 'NO_PIPE', 'WOULD_CUT'].forEach((code) => assert.ok(FX.PHRASES.some((c) => c.plan && (c.plan.err || []).includes(code)), 'an engine refusal: ' + code));
      FX.SHAPE.cmdOps0.forEach((op) => assert.ok(FX.PHRASES.some((c) => (c.cmds || []).some((x) => x[0] === op)), 'a phrase for the op ' + op));
      // parse is pure: the same text twice gives the same answer, and the env object is not written to
      const C = ctx({ m: true, dc: false }).C, e = Object.freeze({ metric: true });
      assert.strictEqual(canon(plain(C.parse('sliding sleeve at 1900 m and 1920 m', e))), canon(plain(C.parse('sliding sleeve at 1900 m and 1920 m', e))));
    },
  },
  {
    name: 'CM3 every PHRASES case, plan(): pinned dry runs; the input never changes; a failed plan applies nothing; text plain and in display units',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = bareContexts();
      let pinned = 0;
      FX.PHRASES.forEach((c) => { if (c.plan) pinned++; checkPlan(assert, ctx(c), c); });
      assert.ok(pinned >= 30, 'at least 30 pinned dry runs (' + pinned + ')');
      // the bases the pinned runs use are normal models
      const E = ctx({ m: false, dc: false });
      ['P1', 'P3', 'P4', 'P8', 'A', 'B', 'blank'].forEach((on) => assert.deepStrictEqual(plain(E.S.normalize(modelOn(E, on)).fixes), [], 'base ' + on + ' is a normal model'));
      // the command list of parse() runs to the same result as the text
      const M = modelOn(E, 'A'), env1 = { metric: false }, t = 'production packer at 7000 ft; landing nipple at 7100 ft; delete row 2';
      const a = plain(E.C.plan(M, t, env1)), b = plain(E.C.plan(M, E.C.parse(t, env1).cmds, env1));
      assert.ok(a.ok && b.ok); assert.strictEqual(canon(a.M2), canon(b.M2), 'text and command list give the same model'); assert.deepStrictEqual(a.lines, b.lines); assert.strictEqual(a.label, '3 commands');
    },
  },
  {
    name: 'CM4 EXAMPLES and HELP: every example reads in both unit systems and with the 1,5 option and runs on a well; shapes',
    wp: WP, opts: false,
    run(app, assert) {
      const ctx = bareContexts(), C0 = ctx({ m: true, dc: false }).C;
      assert.ok(C0.EXAMPLES.length >= 5 && C0.EXAMPLES.every((t) => typeof t === 'string' && t.length > 0 && t.length < 60), 'examples are short phrases');
      [{ m: true, dc: false }, { m: false, dc: false }, { m: true, dc: true }, { m: false, dc: true }].forEach((k) => {
        const E = ctx(k);
        E.C.EXAMPLES.forEach((t) => {
          const P = plain(E.C.parse(t, { metric: k.m }));
          assert.ok(P.ok, 'example ' + JSON.stringify(t) + ' reads (' + JSON.stringify(k) + ')');
          const R = plain(E.C.plan(modelOn(E, 'B'), t, { metric: k.m }));
          assert.ok(R.ok, 'example ' + JSON.stringify(t) + ' runs on well B: ' + R.errors.map((e) => e.code).join(','));
        });
      });
      // the examples carry their unit, so they mean the same in either system
      const d = (k) => plain(ctx(k).C.parse('packer at 2500 m', { metric: k.m })).cmds[0].args.mds[0];
      assert.strictEqual(d({ m: true, dc: false }), 2500 / 0.3048); assert.strictEqual(d({ m: false, dc: false }), 2500 / 0.3048);
      assert.ok(!C0.EXAMPLES.some((t) => IMPERIAL_TOKEN.test(t)), 'no imperial unit in an example (they show in Metric too)');
      assert.ok(C0.HELP.length >= 4, 'help sections');
      plain(C0.HELP).forEach((h) => {
        assert.deepStrictEqual(Object.keys(h), ['title', 'lines']); assert.ok(typeof h.title === 'string' && h.title.length > 0 && Array.isArray(h.lines) && h.lines.length > 0);
        h.lines.forEach((l) => { plainText(assert, l, 'help line'); assert.ok(!IMPERIAL_TOKEN.test(l), 'no imperial unit in a help line (' + l + ')'); });
      });
    },
  },
  {
    name: 'CM5 a description typed on a blank model builds the tubing string: tools on round metres, bottom on 3000 m, nothing invented; it draws',
    wp: WP, opts: false,
    run(app, assert) {
      const X = FX.DESCRIBE, E = engines({ metric: X.m, dc: X.dc }), C = E.C, S = E.S;
      const M = freeze(plain(S.blank())), before = canon(M), P = plain(C.parse(X.t, { metric: X.m }));
      assert.ok(P.ok); assert.deepStrictEqual(P.cmds.map((c) => c.op), X.ops, 'six commands, one per line');
      const R = plain(C.plan(M, X.t, { metric: X.m }));
      assert.ok(R.ok, 'the description runs: ' + R.errors.map((e) => e.code + ' ' + e.text).join(' | ')); assert.strictEqual(canon(M), before, 'the blank model is unchanged');
      assert.strictEqual(R.label, '6 commands'); assert.strictEqual(R.ask, false);
      const W = R.M2;
      assert.strictEqual(W.strings.length, 1, 'one string, no casing'); const str = W.strings[0];
      assert.strictEqual(str.role, 'tubing'); assert.strictEqual(str.top_ft, 0); assert.strictEqual(str.pipe.od_in, X.od_in); assert.strictEqual(str.pipe.id_in, null, 'the weight was not typed: no bore from memory');
      assert.deepStrictEqual(str.rows.map((r) => r.kind), X.kinds, 'rows top to bottom');
      const dep = S.depths(W).byString[str.id];
      near(assert, dep.bot, X.bot_m / 0.3048, 1e-9, 'the string still ends at 3000 m');
      Object.keys(X.tops_m).forEach((kind) => { const i = X.kinds.indexOf(kind); near(assert, dep.rows[i].top, X.tops_m[kind] / 0.3048, 1e-9, kind + ' top'); assert.strictEqual(E.F.depth(dep.rows[i].top), E.F.fmt(X.tops_m[kind], 2, 2) + ' m', kind + ' shows on its round metre'); });
      const tools = str.rows.filter((r) => r.kind !== 'tubing'), runs = str.rows.filter((r) => r.kind === 'tubing');
      assert.strictEqual(tools.length, X.tools); assert.strictEqual(S.stats(W).tools, X.tools);
      tools.forEach((r) => { assert.strictEqual(r.lenNom, true, r.kind + ': the length is a flagged placeholder'); ['od_in', 'id_in', 'rating_psi'].forEach((k) => assert.ok(!(k in r), r.kind + '.' + k + ' is not invented')); });
      runs.forEach((r) => { assert.strictEqual(r.od_in, X.od_in); assert.ok(!('id_in' in r) && !('wt_ppf' in r), 'pipe bore and weight stay blank'); });
      assert.deepStrictEqual(R.sel, tools.map((r) => r.id), 'the selection = the rows the entry placed, in order');
      assert.deepStrictEqual(plain(S.normalize(W).fixes), [], 'a normal model'); assert.ok(S.validate(W).ok);
      // the same from the command list, and from one line with separators
      assert.strictEqual(canon(plain(C.plan(M, C.parse(X.t, { metric: true }).cmds, { metric: true })).M2), canon(W));
      assert.strictEqual(canon(plain(C.plan(M, X.t.split('\n').join(' ; '), { metric: true })).M2), canon(W)); assert.strictEqual(canon(plain(C.plan(M, X.t.split('\n').join(' then '), { metric: true })).M2), canon(W));
      // a second entry works on what the first one made; the first result is not touched by it
      const w1 = canon(W), R2 = plain(C.plan(freeze(W), 'move row 6 to 2300 m\ndelete row 2\ntubing to 3100 m', { metric: true }));
      assert.ok(R2.ok, R2.errors.map((e) => e.code + ' ' + e.text).join(' | ')); assert.strictEqual(canon(W), w1);
      const s2 = R2.M2.strings[0], d2 = S.depths(R2.M2).byString[s2.id];
      assert.deepStrictEqual(s2.rows.map((r) => r.kind), ['tubing', 'packer', 'tubing', 'sleeve', 'tubing', 'nipple', 'tubing', 'guide', 'tubing']);
      near(assert, d2.bot, 3100 / 0.3048, 1e-9, 'the bottom is where the last command put it');
      // (schem-3, 2026-12-21: plan v2 Keep depths — the run below the deleted valve takes up its length, so the packer stays at 2300 m;
      // in tally mode it moves up by the valve's length, as the wave-0 rule did)
      near(assert, d2.rows[1].top, 2300 / 0.3048, 1e-9, 'the packer went to 2300 m and stays there when the valve above it goes');
      const R3 = plain(C.plan(freeze(W), 'move row 6 to 2300 m\ndelete row 2\ntubing to 3100 m', { metric: true, mode: 'push' }));
      near(assert, S.depths(R3.M2).byString[s2.id].rows[1].top, 2300 / 0.3048 - tools[0].len_ft, 1e-9, 'tally mode: the packer moved up by the length of the deleted valve');
      // the drawing engine takes the result as it is
      const svg = E.D.svg(W, null, { fmt: E.F, theme: 'paper' });
      assert.ok(svg && typeof svg.svg === 'string' && !/NaN|undefined/.test(svg.svg)); str.rows.forEach((r) => assert.ok(svg.svg.indexOf('data-id="' + r.id + '"') !== -1, 'row ' + r.id + ' is drawn'));
    },
  },
  {
    name: 'CM6 names: exact, start of a name, one letter off as a question only, several candidates listed and never applied, unknown',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), C = E.C, e = { metric: true }, M = modelOn(E, 'B');
      const arg = (t) => { const P = plain(C.parse(t, e)); assert.ok(P.ok, t + ': ' + P.errors.map((x) => x.code).join()); return P.cmds[0].args; };
      assert.strictEqual(arg('production packer at 2000 m').how, 'exact'); assert.strictEqual(arg('Production  Packer at 2000 m').how, 'exact', 'case and spacing do not matter');
      assert.strictEqual(arg('the production packer at 2000 m').key, 'packer', 'filler words are dropped'); assert.strictEqual(arg('add a new landing nipple at 2000 m').key, 'nipple');
      let a = arg('production pack at 2000 m'); assert.strictEqual(a.key, 'packer'); assert.strictEqual(a.how, 'prefix', 'the start of one name');
      a = arg('wireline entry at 2000 m'); assert.strictEqual(a.key, 'guide'); assert.strictEqual(a.how, 'prefix');
      // one letter off: read, but the plan only asks
      a = arg('packet at 2000 m'); assert.strictEqual(a.key, 'packer'); assert.strictEqual(a.how, 'fuzzy'); assert.strictEqual(a.typed, 'packet');
      let R = plain(C.plan(M, 'packet at 2000 m', e));
      assert.ok(R.ok && R.ask === true); const asks = R.lines.filter((l) => l.kind === 'ask');
      assert.strictEqual(asks.length, 1, 'one question'); assert.ok(asks[0].text.indexOf(E.L.entry('packer').name) !== -1 && asks[0].text.indexOf('packet') !== -1, 'it names the item and what was typed');
      R = plain(C.plan(M, 'production packer at 2000 m', e)); assert.strictEqual(R.ask, false, 'an exact name is not asked about'); assert.ok(!R.lines.some((l) => l.kind === 'ask'));
      R = plain(C.plan(M, 'production packer at 2000 m; packet at 2100 m', e)); assert.strictEqual(R.ask, true, 'one doubtful name makes the whole entry a question');
      // the short forms of the wave-0 catalogue (owned by the catalogue lane, so checked here and not frozen in the fixture)
      [['pkr', 'packer'], ['sssv', 'sssv'], ['scssv', 'sssv'], ['ssd', 'sleeve'], ['weg', 'guide'], ['gl mandrel', 'spm'], ['pup', 'pup'], ['x-over', 'xover']].forEach(([t, key]) => {
        a = arg(t + ' at 100 m'); assert.strictEqual(a.key, key, t); assert.strictEqual(a.how, 'exact', t + ' is a synonym');
      });
      // words under five letters are never guessed
      ['pap at 100 m', 'wag at 100 m', 'shoo at 100 m'].forEach((t) => assert.strictEqual(plain(C.parse(t, e)).errors[0].code, 'UNKNOWN_ITEM', t + ': too short to guess'));
      // several candidates: all listed by name, nothing applied
      const P = plain(C.parse('tub at 2000 m', e)), err = P.errors[0];
      assert.strictEqual(err.code, 'AMBIGUOUS'); assert.ok(err.candidates.length >= 2 && err.candidates.every((k) => !!E.L.entry(k)), 'candidates are catalogue keys');
      err.candidates.slice(0, 6).forEach((k) => assert.ok(err.text.indexOf(E.L.entry(k).name) !== -1, 'the text names ' + k));
      R = plain(C.plan(M, 'tub at 2000 m', e)); assert.strictEqual(R.ok, false); assert.strictEqual(R.M2, null); assert.deepStrictEqual(R.errors[0].candidates, err.candidates);
      assert.strictEqual(plain(C.parse('thingamajig at 2000 m', e)).errors[0].code, 'UNKNOWN_ITEM');
      // a size needs its mark (plan v1: a slash, an inch mark or a size unit): a bare number after a name is never "unknown item" — it is
      // refused as a number that needs its mark, or (once a later wave reads listed pipe sizes) read as that size
      const bareSize = plain(C.parse('production packer 9.625 at 2000 m', e));
      assert.ok(bareSize.ok ? bareSize.cmds[0].args.size_in === 9.625 : bareSize.errors[0].code === 'BAD_NUMBER', 'a bare size: ' + JSON.stringify(bareSize.errors));
      assert.strictEqual(arg('production packer 9.625" at 2000 m').size_in, 9.625); assert.strictEqual(arg('9-5/8" production packer at 2000 m').size_in, 9.625, 'the size may come first');
      assert.strictEqual(arg('production packer 7 in at 2000 m').size_in, 7);
    },
  },
  {
    name: 'CM7 units in a depth: the assumed-unit note once and only without a unit, units inherited in a list, TVD through a survey, limits',
    wp: WP, opts: false,
    run(app, assert) {
      const Em = engines({ metric: true, dc: false }), Ei = engines({ metric: false, dc: false });
      // the note is found without reading its wording: the lines of the entry without units, minus the lines of the same entry with them
      const extra = (E, on, bare, withUnit, metric) => {
        const a = plain(E.C.plan(modelOn(E, on), bare, { metric })), b = plain(E.C.plan(modelOn(E, on), withUnit, { metric }));
        assert.ok(a.ok && b.ok, 'both entries run'); assert.strictEqual(canon(a.M2), canon(b.M2), 'the same model with and without the unit typed');
        const seen = b.lines.map((l) => l.kind + ':' + l.text);
        return a.lines.filter((l) => seen.indexOf(l.kind + ':' + l.text) === -1);
      };
      let x = extra(Em, 'B', 'landing nipple at 1950\nsliding sleeve at 1900\nmove row 2 to 100', 'landing nipple at 1950 m\nsliding sleeve at 1900 m\nmove row 2 to 100 m', true);
      assert.strictEqual(x.length, 1, 'said once for the whole entry'); assert.strictEqual(x[0].kind, 'note'); assert.ok(UNIT_SAID.m.test(x[0].text) && !UNIT_SAID.ft.test(x[0].text), 'Metric: metres (' + x[0].text + ')');
      x = extra(Ei, 'A', 'landing nipple at 6950', 'landing nipple at 6950 ft', false);
      assert.strictEqual(x.length, 1); assert.ok(x[0].kind === 'note' && UNIT_SAID.ft.test(x[0].text), 'Imperial: feet (' + x[0].text + ')');
      let R = plain(Ei.C.plan(modelOn(Ei, 'A'), 'landing nipple at 6950', { metric: false }));
      near(assert, Ei.S.depths(R.M2).byString.s5.rows.filter((r) => r.id === R.sel[0])[0].top, 6950, 1e-9, 'read in feet');
      // env.metric decides the assumed unit (the page passes its display system)
      assert.strictEqual(plain(Em.C.parse('landing nipple at 1950', { metric: false })).cmds[0].args.mds[0], 1950); assert.strictEqual(plain(Ei.C.parse('landing nipple at 1950', { metric: true })).cmds[0].args.mds[0], 1950 / 0.3048);
      assert.strictEqual(plain(Em.C.parse('landing nipple at 1950', {})).cmds[0].args.assumed, 'm', 'no env.metric: the display system');
      // a list: a depth without a unit takes the unit of the next one that has it, else of the one before; mixed units are read as typed
      const mds = (t) => plain(Em.C.parse(t, { metric: true })).cmds[0].args.mds;
      const list = (t, want) => { const g = mds(t); assert.strictEqual(g.length, want.length, t); want.forEach((v, i) => near(assert, g[i], v, 1e-9, t + ' [' + i + ']')); };
      list('sliding sleeve at 6000 and 6100 ft', [6000, 6100]); list('sliding sleeve at 6000 ft and 6100', [6000, 6100]);
      list('sliding sleeve at 1000 m and 6100 ft', [1000 / 0.3048, 6100]); list('sliding sleeve at 1000 and 1100 and 1200 m', [1000 / 0.3048, 1100 / 0.3048, 1200 / 0.3048]);
      // true vertical depth: through the survey of env.ctx (here a straight 60° slant: tvd = md / 2)
      const ctx = { tvdAt: (md) => md / 2 };
      let P = plain(Em.C.parse('production packer at 1000 m tvd', { metric: true, ctx })); assert.ok(P.ok); near(assert, P.cmds[0].args.mds[0], 2000 / 0.3048, 1e-6, '1000 m TVD = 2000 m MD');
      P = plain(Em.C.parse('production packer at 1000 m md', { metric: true, ctx })); near(assert, P.cmds[0].args.mds[0], 1000 / 0.3048, 1e-9, 'md is the default reference');
      assert.strictEqual(plain(Em.C.parse('production packer at 1000 m tvd', { metric: true })).errors[0].code, 'TVD_NO_SURVEY');
      assert.strictEqual(plain(Em.C.parse('production packer at 1000 m tvd', { metric: true, ctx: { tvdAt: () => NaN } })).errors[0].code, 'OUT_OF_RANGE', 'a survey that cannot answer');
      assert.strictEqual(plain(Em.C.parse('production packer at 1000 m tvd', { metric: true, ctx: { tvdAt: () => { throw new Error('x'); } } })).errors[0].code, 'OUT_OF_RANGE');
      assert.strictEqual(plain(Em.C.parse('production packer at 9000 m tvd', { metric: true, ctx: { tvdAt: (md) => Math.min(md, 5000) } })).errors[0].code, 'OUT_OF_RANGE', 'deeper than the survey reaches');
      // limits: 0 is a depth, 60,000 ft is the deepest, a negative depth is not one
      assert.strictEqual(mds('production packer at 0 m')[0], 0); assert.strictEqual(plain(Em.C.parse('production packer at 60000 ft', {})).ok, true);
      ['production packer at 60001 ft', 'production packer at -1 m', 'production packer at \u22121 m'].forEach((t) => assert.strictEqual(plain(Em.C.parse(t, {})).errors[0].code, 'OUT_OF_RANGE', t));
      // only a length is a depth
      ['350 bar', '5000 psi', '47 lb/ft', '20 mm', '12 in', '3 jts'].forEach((d) => assert.strictEqual(plain(Em.C.parse('production packer at ' + d, {})).errors[0].code, 'BAD_UNIT', d));
    },
  },
  {
    name: 'CM8 env: the active string, an unknown one, a casing string as target, the caller\'s number format in every text',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), C = E.C, S = E.S, M = modelOn(E, 'A');
      // no env.sid: the first tubing string
      let R = plain(C.plan(M, 'landing nipple at 5000 ft', { metric: false }));
      assert.ok(R.ok && S.find(R.M2, R.sel[0]).sid === 's5', 'default target: the tubing');
      // env.sid: that string, also a casing string
      R = plain(C.plan(M, 'landing nipple at 5000 ft', { metric: false, sid: 's3' }));
      // (review words-02: a tool whose catalogue roles do not fit the active casing goes on the only string they fit; "on STRING" is obeyed)
      assert.ok(R.ok && S.find(R.M2, R.sel[0]).sid === 's5', 'a tubing tool with a casing string active: the tubing');
      R = plain(C.plan(M, 'landing nipple at 5000 ft on string 3', { metric: false, sid: 's5' }));
      assert.ok(R.ok && S.find(R.M2, R.sel[0]).sid === 's3', 'the named string is the target'); assert.strictEqual(canon(R.M2.strings[4]), canon(M.strings[4]), 'the tubing is untouched');
      R = plain(C.plan(M, 'delete row 2', { metric: false, sid: 's3' })); assert.ok(R.ok); assert.deepStrictEqual(R.M2.strings[2].rows.map((r) => r.kind), ['casing'], 'row numbers count in the active string');
      R = plain(C.plan(M, 'landing nipple at 5000 ft', { metric: false, sid: 's99' })); assert.ok(R.ok && S.find(R.M2, R.sel[0]).sid === 's5', 'an unknown active string falls back to the tubing');
      // a string command always works on tubing, never on the active casing string
      R = plain(C.plan(M, 'tubing to 7700 ft', { metric: false, sid: 's3' })); assert.ok(R.ok); near(assert, S.depths(R.M2).byString.s5.bot, 7700, 1e-9, 'the tubing bottom moved'); near(assert, S.depths(R.M2).byString.s3.bot, 8000, 1e-9, 'the casing did not');
      // a well with casing only: nothing to place on, and a string command starts the tubing
      const casingOnly = JSON.parse(JSON.stringify(FX.FIX.wellA)); casingOnly.strings.pop(); casingOnly.lines = []; freeze(casingOnly);
      assert.deepStrictEqual(codesOf(plain(C.plan(casingOnly, 'landing nipple at 5000 ft', { metric: false })).errors), ['NO_TARGET']);
      R = plain(C.plan(casingOnly, 'tubing 3-1/2" to 7600 ft\nproduction packer at 7500 ft', { metric: false })); assert.ok(R.ok);
      const t = R.M2.strings.filter((s) => s.role === 'tubing'); assert.strictEqual(t.length, 1); assert.strictEqual(R.M2.strings.length, 5); near(assert, S.depths(R.M2).byString[t[0].id].bot, 7600, 1e-9, 'new tubing to 7600 ft');
      assert.deepStrictEqual(R.M2.strings.slice(0, 4).map((s) => s.id), ['s1', 's2', 's3', 's4'], 'casing strings keep their order');
      // every number in the preview comes through env.fmt when the caller gives one
      const fmt = { depth: (v) => 'D[' + Math.round(v) + ']', len: (v) => 'L[' + Math.round(v) + ']', sizeName: (v) => 'S[' + v + ']', fmt: (v) => 'N[' + v + ']' };
      R = plain(C.plan(modelOn(E, 'P1'), 'landing nipple at 1600 ft; production packer 9-5/8" at 400 ft; tubing 2-7/8" to 1900 ft', { metric: false, fmt }));
      assert.ok(R.ok); const all = R.lines.map((l) => l.text).join('\n');
      ['D[1600]', 'D[400]', 'D[1900]', 'S[9.625]', 'S[2.875]', 'L[100]'].forEach((x) => assert.ok(all.indexOf(x) !== -1, 'the preview uses the given format: ' + x + '\n' + all));
      assert.ok(!/\d\.\d\d ft/.test(all), 'no number printed another way');
      R = plain(C.plan(modelOn(E, 'P8'), 'landing nipple at 4000 ft', { metric: false, fmt })); assert.ok(/D\[4000\]/.test(R.errors[0].text), 'engine refusals too: ' + R.errors[0].text);
      // env.sel is not needed and a bad env is ignored
      [null, undefined, 7, 'x', []].forEach((bad) => assert.strictEqual(plain(C.plan(M, 'landing nipple at 5000 ft', bad)).ok, true, 'env ' + JSON.stringify(bad)));
    },
  },
  {
    name: 'CM9 nothing throws: odd inputs answer a code, user text never becomes markup, one bad line applies nothing, engine refusals pass through',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), C = E.C, e = { metric: true }, M = modelOn(E, 'B'), before = canon(M);
      const hostile = '<img src=x onerror=alert(1)>';
      const odd = [null, undefined, 0, 42, {}, [], true, '\u0000', '\t', hostile + ' at 2000 m', 'production packer at ' + hostile, 'add ' + hostile, hostile, 'packer at 2000 m ' + hostile,
        'a'.repeat(20000), 'packer at ' + '9'.repeat(400) + ' m', 'packer at 1e999 m', 'packer at NaN', 'packer at Infinity m', '; ; ;', 'at', '@', 'at at at', 'tubing to', 'tubing to to to', 'move row', 'move row 1 to',
        'delete row', 'delete rows -', 'delete rows 3-', 'delete rows 1-99999', 'move row 99999999 to 5 m', 'tubing 9999 mm to 100 m', '\ud83d\ude00 at 5 m', 'packer at 5 \ud83d\ude00', 'undo undo', 'redo 3'];
      odd.forEach((t) => {
        let P, R;
        assert.doesNotThrow(() => { P = plain(C.parse(t, e)); R = plain(C.plan(M, t, e)); }, 'no throw for ' + JSON.stringify(String(t).slice(0, 40)));
        assert.strictEqual(typeof P.ok, 'boolean'); assert.strictEqual(typeof R.ok, 'boolean');
        P.errors.concat(R.errors).forEach((x) => { assert.ok(typeof x.code === 'string' && /^[A-Z_]+$/.test(x.code), 'a code'); plainText(assert, x.text, 'error text for ' + JSON.stringify(String(t).slice(0, 30))); });
        R.lines.forEach((l) => plainText(assert, l.text, 'line for ' + JSON.stringify(String(t).slice(0, 30))));
        if (!R.ok) assert.strictEqual(R.M2, null);
      });
      assert.strictEqual(canon(M), before, 'the model survived all of it');
      // plan() with something that is not a model starts from a blank one; with a command list that is not one, EMPTY / UNKNOWN_VERB
      [null, undefined, 7, 'x', [], {}, { strings: 5 }].forEach((bad) => { const R = plain(C.plan(bad, 'tubing to 1000 m', e)); assert.ok(R.ok && R.M2.strings.length === 1, 'a blank start for ' + JSON.stringify(bad)); });
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [], e)).errors), ['EMPTY']); assert.deepStrictEqual(codesOf(plain(C.plan(M, [null, 5, 'x'], e)).errors), ['EMPTY']);
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'explode', args: {} }], e)).errors), ['UNKNOWN_VERB']);
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'place', args: { key: 'nope', mds: [100] } }], e)).errors), ['UNKNOWN_ITEM']);
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'place', args: { key: 'packer', mds: ['deep'] } }], e)).errors), ['BAD_DEPTH'], 'the engine refuses a depth that is not a number');
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'moveRow', args: { row: 2 } }], e)).errors), ['BAD_DEPTH']);
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'place', args: { key: 'packer', mds: [] } }], e)).errors), ['NO_DEPTH'], 'a place command without a depth does nothing quietly');
      [2.5, '2', null, -1, 0, 1e9].forEach((row) => {
        assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'deleteRows', args: { rows: [row] } }], e)).errors), ['OUT_OF_RANGE'], 'delete row ' + JSON.stringify(row));
        assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'moveRow', args: { row, md: 100 } }], e)).errors), ['OUT_OF_RANGE'], 'move row ' + JSON.stringify(row));
      });
      // a command list where a later command cannot run applies nothing of the earlier ones
      const half = plain(C.plan(M, [{ op: 'place', args: { key: 'packer', mds: [6000] } }, { op: 'deleteRows', args: { rows: [2.5] } }], e));
      assert.strictEqual(half.ok, false); assert.strictEqual(half.M2, null);
      assert.deepStrictEqual(codesOf(plain(C.plan(M, [{ op: 'undo', args: {} }, { op: 'redo', args: {} }], e)).errors), ['UNKNOWN_VERB'], 'undo and redo stand alone');
      // too many commands in one entry
      assert.deepStrictEqual(codesOf(plain(C.parse(new Array(202).join('undo;'), e)).errors), ['OUT_OF_RANGE']);
      // a long entry where one line is wrong: nothing is applied, and the bad line is named
      const R = plain(C.plan(M, 'production packer at 2000 m\nlanding nipple at 2050 m\nthingamajig at 2100 m\ndelete row 2', e));
      assert.strictEqual(R.ok, false); assert.strictEqual(R.M2, null); assert.deepStrictEqual(R.errors.map((x) => [x.code, x.at]), [['UNKNOWN_ITEM', 2]]); assert.ok(R.lines[0].text.indexOf('thingamajig at 2100 m') !== -1, 'the line is quoted');
      // … and when the model refuses the third command, the first two are not applied either
      const R3 = plain(C.plan(M, 'production packer at 2000 m\nlanding nipple at 2050 m\ntubing to 1000 m', e));
      assert.strictEqual(R3.ok, false); assert.strictEqual(R3.M2, null); assert.deepStrictEqual(R3.errors.map((x) => [x.code, x.at]), [['WOULD_CUT', 2]]); assert.strictEqual(canon(M), before);
      // every error code this module makes itself is one of the plan's ten
      const mine = new Set(); odd.forEach((t) => plain(C.parse(t, e)).errors.forEach((x) => mine.add(x.code)));
      mine.forEach((code) => assert.ok(FX.CODES.cmdErrors.includes(code), 'parse code ' + code + ' is in the plan list'));
    },
  },
  {
    name: 'CM11 the rest of the plan\'s grammar is never misread: a phrase of a later wave reads, or it answers UNKNOWN_VERB — no other code',
    wp: WP, opts: false,
    run(app, assert) {
      // phrases of plan section 8 that wave 0 does not implement. The rule holds in every wave: once a later wave reads one, it is ok.
      const LATER = ['landing nipple 30 m above the packer', 'landing nipple 30 m below row 2', '10 jts of 3-1/2" below row 2', '3 joints above bottom', '9-5/8" casing to 2600 m',
        '7" liner from 2500 m to 3200 m', 'open hole 8-1/2" to 3300 m', 'td 3300 m', 'cement top 1800 m', 'cement top 1800 m on production casing', 'perforate 3050 to 3080 m',
        'perfs 3050 - 3080 m 6 spf', 'formation Example sand at 3040 m', 'top Cap shale at 2950 m to 3040 m', 'bridge plug at 3100 m', 'cement plug from 3100 m to 3150 m', 'pbtd at 3170 m',
        'mark Liner top at 2500 m', 'control line to row 2', 'cable to row 2', 'move row 2 up', 'move row 3 down 2', 'move the packer to 2450 m', 'delete the packer', 'duplicate row 2', 'row 3',
        'select the packer', 'set length of row 2 to 9.6 m', 'change name of row 2 to Upper packer', 'pressure 5000 psi', 'length 9.6 m', 'od 5.5 in', 'grade L80', 'name Upper packer',
        'note check the drift', 'datum rkb 25 ft', 'space out to 2480 m', 'zoom in', 'whole well', 'labels off', 'tally', 'drawing', 'paper a3 landscape', 'sample a1', 'layout land4', 'template natflow'];
      const E = engines({ metric: true, dc: false }), M = modelOn(E, 'B'), before = canon(M);
      LATER.forEach((t) => {
        const P = plain(E.C.parse(t, { metric: true }));
        assert.ok(P.ok || (P.errors.length === 1 && P.errors[0].code === 'UNKNOWN_VERB'), JSON.stringify(t) + ': reads, or UNKNOWN_VERB (got ' + P.errors.map((e) => e.code).join() + ')');
        const R = plain(E.C.plan(M, t, { metric: true }));
        if (!P.ok) { assert.strictEqual(R.ok, false); assert.strictEqual(R.M2, null); assert.deepStrictEqual(codesOf(R.errors), ['UNKNOWN_VERB']); }
        R.lines.forEach((l) => plainText(assert, l.text, t));
      });
      assert.strictEqual(canon(M), before);
      // in a longer entry such a line stops the whole entry and is named
      const R = plain(E.C.plan(M, 'production packer at 2000 m\n' + LATER[7] + '\nlanding nipple at 2050 m', { metric: true }));
      if (!plain(E.C.parse(LATER[7], { metric: true })).ok) { assert.strictEqual(R.ok, false); assert.strictEqual(R.M2, null); assert.deepStrictEqual(R.errors.map((e) => [e.code, e.at]), [['UNKNOWN_VERB', 1]]); assert.ok(R.lines[0].text.indexOf(LATER[7]) !== -1); }
    },
  },
  {
    name: 'CM12 wave-0 review (wave-1 grammar): labels cut at a word, the inch mark kept in an echo, "move <name>" read, a command word and an exact catalogue name asked, total depth and end tool said, line and moved-row notes reach the preview',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), C = E.C, e = { metric: false }, A = modelOn(E, 'A');
      // a long single command: the label is at most 60 characters, cut at a word, ending in an ellipsis without a full stop after it
      let R = plain(C.plan(A, 'tubing-retrievable subsurface valve at 7000 ft', e));
      assert.ok(R.ok && R.label.length <= 60 && /\u2026$/.test(R.label) && !/\u2026\./.test(R.label) && !/\s\u2026$/.test(R.label), 'label: ' + R.label);
      assert.ok(R.lines.some((l) => l.kind === 'do' && l.text.length > 60), 'the full line is still in the preview');
      // a pasted line that fails is quoted with its inch mark (as the double prime: the quotes are the message's own)
      // (wave 1, L5, 2026-12-21: the casing line of wave 0 is a command now, so an unknown item with a size carries the inch mark here)
      R = plain(C.plan(A, '9-5/8" widget at 2400 m\nproduction packer at 7000 ft', e));
      assert.strictEqual(R.ok, false); assert.ok(R.lines.some((l) => l.text.indexOf('9-5/8\u2033 widget') !== -1), 'the echo keeps the inch mark: ' + R.lines.map((l) => l.text).join(' | '));
      // (wave 1, L5, 2026-12-21) "move <name> to <depth>" is read now: the packer moves, the preview names it
      let P = plain(C.parse('move the packer to 2200 m', e));
      assert.ok(P.ok && P.cmds[0].op === 'moveRef', JSON.stringify(P.errors));
      R = plain(C.plan(A, 'move the packer to 2200 m', e));
      assert.ok(R.ok && R.lines.some((l) => l.kind === 'do' && /Production packer \(row 6\)/.test(l.text)), R.lines.map((l) => l.text).join(' | '));
      near(assert, E.S.depths(R.M2).byString.s5.rows.filter((r) => r.id === R.sel[0])[0].top, 2200 / 0.3048, 1e-9, 'the packer is at 2200 m');
      // a command word that is also the start of an exact catalogue name asks which is meant; "add" always means the item
      // (wave 1, L5, 2026-12-21: "top NAME at" is the formation-top command and "pressure …" a setter now, so the wave-0 catalogue reads
      // the first as a formation and the second as an item it does not know)
      assert.ok(/equipment/.test(plain(C.parse('top sub at 2400 ft', e)).errors[0].text), 'a formation called sub, or the tool: a question since rule R-CLOSED (plan section 17.9)'); assert.strictEqual(plain(C.parse('top "sub" at 2400 ft', e)).cmds[0].op, 'form');
      assert.deepStrictEqual(codesOf(plain(C.parse('pressure gauge at 2400 ft', e)).errors), ['UNKNOWN_ITEM'], 'not in the wave-0 catalogue');
      const E2 = engines({ metric: false, dc: false });
      E2.L.ENTRIES.topsub = { key: 'topsub', cat: 'tubulars', name: 'Top sub', syn: ['top sub'], sym: 'generic', len_ft: 2, roles: ['tubing'], fields: [] };
      E2.L.ENTRIES.pgauge = { key: 'pgauge', cat: 'monitor', name: 'Pressure gauge', syn: ['pressure gauge', 'gauge'], sym: 'generic', len_ft: 4, roles: ['tubing'], fields: [] };
      P = plain(E2.C.parse('top sub at 2400 ft', e));
      assert.deepStrictEqual(codesOf(P.errors), ['AMBIGUOUS'], 'a formation top or the item: asked'); assert.deepStrictEqual(P.errors[0].candidates, ['topsub']);
      assert.strictEqual(plain(E2.C.parse('add top sub at 2400 ft', e)).cmds[0].args.key, 'topsub', '"add" places the item');
      assert.strictEqual(plain(E2.C.parse('pressure gauge at 2400 ft', e)).cmds[0].args.key, 'pgauge');
      assert.deepStrictEqual(codesOf(plain(E2.C.parse('top at 2400 ft', e)).errors), ['UNKNOWN_VERB'], 'a reserved word alone stays reserved');
      // below the total depth (A: 10,400 ft) and pipe added below the end tool: both said in the preview
      R = plain(C.plan(A, 'production packer at 11000 ft', e));
      assert.ok(R.ok && R.lines.some((l) => l.kind === 'note' && /below the total depth/.test(l.text) && /10,400\.00 ft/.test(l.text)), 'below TD: ' + R.lines.map((l) => l.text).join(' | '));
      // (wave-1 merge, 2026-12-22: plan 17.2 (9) — the pipe and the packer go in above the entry guide, which stays the last row and is named)
      assert.ok(R.lines.some((l) => l.kind === 'note' && /Wireline entry guide \(row \d+\)/.test(l.text) && /down/.test(l.text)) && !R.lines.some((l) => /below Wireline entry guide/.test(l.text)), 'the guide is named as moved: ' + R.lines.map((l) => l.text).join(' | '));
      { const t = R.M2.strings.filter((s) => s.role === 'tubing')[0].rows; assert.deepStrictEqual(t.slice(-3).map((r) => r.kind), ['tubing', 'packer', 'guide'], 'the pipe and the packer above the guide'); }
      R = plain(C.plan(A, 'production packer at 7000 ft', e)); assert.ok(!R.lines.some((l) => /total depth/.test(l.text)), 'inside the well: nothing about the total depth');
      // the engine's notes reach the preview: a removed line and the rows that moved
      // (schem-3, 2026-12-21: plan v2 — in Keep depths the run below takes up the valve's 6 ft, so nothing moves; in tally mode the rows
      // below move up and are named)
      R = plain(C.plan(A, 'delete row 2', e));
      assert.ok(R.ok && R.lines.some((l) => l.kind === 'note' && /Control line/.test(l.text)) && !R.lines.some((l) => /moved up|slid up/.test(l.text)), R.lines.map((l) => l.text).join(' | '));
      R = plain(C.plan(A, 'delete row 2', { metric: false, mode: 'push' }));
      assert.ok(R.ok && R.lines.some((l) => l.kind === 'note' && /Control line/.test(l.text)) && R.lines.some((l) => l.kind === 'note' && /moved up by 6\.00 ft/.test(l.text)), R.lines.map((l) => l.text).join(' | '));
      R = plain(C.plan(modelOn(E, 'P1'), 'move row 3 to 200 ft', e)); assert.deepStrictEqual(codesOf(R.errors), ['BAD_KIND'], 'a run of pipe is not moved to a depth');
      R = plain(C.plan(A, 'tubing to 9000 ft', e));
      assert.ok(R.ok && R.lines.some((l) => l.kind === 'note' && /Wireline entry guide \(row \d+\) now at/.test(l.text)), 'the rows that move with the bottom are named: ' + R.lines.map((l) => l.text).join(' | '));
      assert.deepStrictEqual(errors(E), [], 'no console error'); assert.deepStrictEqual(errors(E2), []);
    },
  },
  {
    name: 'CM13 plan v2 (schem-3): the mode of an entry (env.mode, else view.keep), every moved row named in the preview, asked and achieved depths',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), C = E.C, S = E.S, P1 = modelOn(E, 'P1');
      const lens = (R) => R.M2.strings[0].rows.map((r) => r.len_ft);
      // Keep depths by default (view.keep), tally mode when the page says so or the model's view.keep is off
      let R = plain(C.plan(P1, 'landing nipple at 1010 ft', { metric: false }));
      assert.deepStrictEqual(lens(R), [1000, 10, 2, 488], 'fit: the run below gives the placeholder length');
      R = plain(C.plan(P1, 'landing nipple at 1010 ft', { metric: false, mode: 'push' })); assert.deepStrictEqual(lens(R), [1000, 10, 2, 490], 'env.mode push');
      const tally = freeze(plain(S.op.setView(P1, { keep: false }).M));
      R = plain(C.plan(tally, 'landing nipple at 1010 ft', { metric: false })); assert.deepStrictEqual(lens(R), [1000, 10, 2, 490], 'view.keep off');
      R = plain(C.plan(tally, 'landing nipple at 1010 ft', { metric: false, mode: 'fit' })); assert.deepStrictEqual(lens(R), [1000, 10, 2, 488], 'env.mode wins');
      R = plain(C.plan(P1, 'delete row 2', { metric: false, mode: 'push' })); assert.deepStrictEqual(lens(R), [1490]);
      assert.ok(R.lines.every((l) => !/move up/.test(l.text) || l.kind === 'note'), 'the delete line does not claim what moves');
      // the preview names every row that moved: a packer in a string of 60 tools with no free run below
      const many = plain(S.blank()), rows = [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 100, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30, count: 3 }];
      for (let i = 0; i < 60; i++) rows.push({ id: 'r' + (i + 3), kind: 'nipple', name: 'Landing nipple ' + (i + 1), len_ft: 2 });
      many.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, FX.PLACE.PIPE), hole_in: null, toc_ft: null, rows }); many.next = 100; freeze(many);
      R = plain(C.plan(many, 'production packer at 100 ft', { metric: false }));
      assert.ok(R.ok, R.errors.map((x) => x.code).join());
      const text = R.lines.filter((l) => l.kind === 'note').map((l) => l.text).join('\n');
      for (let i = 1; i <= 60; i++) assert.ok(text.indexOf('Landing nipple ' + i + ' (row ') !== -1, 'nipple ' + i + ' is named in the preview');
      R.lines.forEach((l) => plainText(assert, l.text, 'line'));
      // asked and achieved depth: inside a tool the preview says both
      R = plain(C.plan(P1, 'landing nipple at 1004 ft', { metric: false }));
      assert.ok(R.lines.some((l) => l.kind === 'note' && /1,004\.00 ft/.test(l.text) && /1,010\.00 ft/.test(l.text)), 'both depths: ' + R.lines.map((l) => l.text).join(' | '));
      assert.deepStrictEqual(errors(E), [], 'no console error');
    },
  },
  {
    name: 'CM10 (app) the PHRASES and the description with the real units layer and number format; preview text in ft, m and with the 1,5 option',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units, E = { C: W.WTS_schem_cmd, S: W.WTS_schem, L: W.WTS_schem_lib, F: W.WTS_schem_fmt, D: W.WTS_schem_draw };
      assert.ok(E.C && typeof E.C.plan === 'function', 'WTS_schem_cmd is in the app build');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error at load');
      let now = '';
      const set = (c) => { const k = (c.m ? 'm' : 'i') + (c.dc ? 'c' : 'p'); if (k === now) return; now = k; U.setSystem(c.m ? 'metric' : 'imperial'); W.WTS_a11y.decimalComma(!!c.dc); };
      FX.PHRASES.forEach((c) => { set(c); checkParse(assert, E.C, c); checkPlan(assert, E, c, set); });
      // preview text in each display setting (the app's own printer)
      const X = FX.DESCRIBE, text = (R) => R.lines.map((l) => l.text).join('\n');
      set({ m: true, dc: false });
      let R = plain(E.C.plan(E.S.blank(), X.t, {}));
      assert.ok(R.ok, R.errors.map((e) => e.code).join()); assert.ok(text(R).indexOf('2,440.00 m') !== -1 && text(R).indexOf('3,000.00 m') !== -1 && text(R).indexOf('3-1/2"') !== -1, text(R));
      assert.ok(!IMPERIAL_TOKEN.test(unquoted(text(R))), 'Metric: no imperial unit');
      near(assert, E.S.depths(R.M2).byString[R.M2.strings[0].id].bot, X.bot_m / 0.3048, 1e-9, 'bottom on 3000 m in the app too');
      set({ m: true, dc: true });
      R = plain(E.C.plan(E.S.blank(), X.t, {})); assert.ok(R.ok); assert.ok(text(R).indexOf('2440,00 m') !== -1 && text(R).indexOf('3000,00 m') !== -1, 'the 1,5 option: ' + text(R));
      R = plain(E.C.plan(E.S.blank(), 'tubing 3-1/2" to 3000,5 m', {})); assert.ok(R.ok && text(R).indexOf('3000,50 m') !== -1, text(R));
      set({ m: false, dc: false });
      R = plain(E.C.plan(E.S.blank(), X.t, {})); assert.ok(R.ok); assert.ok(text(R).indexOf('8,005.25 ft') !== -1 && text(R).indexOf('9,842.52 ft') !== -1, 'Imperial shows feet: ' + text(R));
      R = plain(E.C.plan(JSON.parse(JSON.stringify(FX.FIX.wellA)), 'production packer at 7000', {})); assert.ok(R.ok && /feet/.test(text(R)) && text(R).indexOf('7,000.00 ft') !== -1, text(R));
      app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left by the engines'); assert.deepStrictEqual(app.consoleErrors(), [], 'no console error');
    },
  },
];
