// Release 6.0 wave 1, lane L2 — the catalogue entries of WTS_schem_lib (docs/WELL-SCHEMATIC-PLAN.md sections 5 and 14 L2; lane fixture
// _schem-l2.js; frozen fixture _schem-shapes.js SYMBOL_KEYS / SHAPE.enums).
//
//   CL1  the synonym rule: every name and synonym, in the matcher's normal form and with its spaces taken out, belongs to exactly one
//        entry; a plural that folds to a form of another entry is refused too; no listed plural of a listed form (the matcher folds
//        plurals); abbreviations unique, so the per-string codes are unique
//   CL2  family words, short forms and the grammar: the plain family word names the most common entry; the short forms the wave-0 tests
//        read are exact; the grammar's own phrases (and their singulars) are never a whole name or synonym; no word starts pap / wag / shoo
//   CL3  symbols: every frozen symbol key is used; an entry ends a string as its symbol says (the two hangers part-way down a string
//        excepted); states are states the symbol draws; the rule-2 end items and float equipment
//   CL4  lines and surface items: tools a line ends at, one line entry per line kind, surface entries set M.surface and are not rows
//   CL5  categories in depth: the well-testing category holds the plan's list; the row panels carry the plan's example fields; pipe
//        entries name the pipe table that sizes them; every category has entries
//   CL6  find and search: plurals fold to their singular, sizes come back as hints, a typo is fuzzy, search word starts and its detail
'use strict';

const WP = 'WSB-L2';
const FX = require('./_schem-shapes.js');
const L2 = require('./_schem-l2.js');
const { engines, FILES, plain } = require('./_schem-env.js');

const SYM_FILES = FILES.concat(['49-calc-schem-sym.js', '49-calc-schem-sym2.js']);
// the matcher's normal form (the rule written in the catalogue's header): lower case, quotes out, - _ / . , ( ) as spaces
const norm = (s) => String(s).toLowerCase().replace(/[\u2018\u2019'"`]/g, '').replace(/[-_/.,()]+/g, ' ').replace(/\s+/g, ' ').trim();
// the plural rule the catalogue states: the last word of four letters or more, not ending ss / us / is
function sing(w) {
  if (w.length < 4 || !/s$/.test(w) || /(?:ss|us|is)$/.test(w)) return null;
  if (/ies$/.test(w)) return w.slice(0, -3) + 'y';
  if (/(?:ches|shes|xes|zes|sses)$/.test(w)) return w.slice(0, -2);
  return w.slice(0, -1);
}
const fold = (q) => { const ws = q.split(' '), l = sing(ws[ws.length - 1]); return l ? ws.slice(0, -1).concat([l]).join(' ') : null; };
const forms = (e) => [...new Set([e.name].concat(e.syn).map(norm))];
const keys = (r) => plain(r).map((x) => x.key);
// the words a later grammar starts with (49-calc-schem-cmd.js LATER, wave 0) and the grammar words of plan section 6
const GRAMMAR = ['formation', 'top', 'bottom', 'bridge plug', 'cement plug', 'cement top', 'pbtd', 'mark', 'perforate', 'perforation', 'perforations', 'perfs', 'perf',
  'open hole', 'td', 'line', 'cable', 'control line', 'datum', 'space out', 'sample', 'layout', 'template', 'select', 'row', 'rows', 'duplicate', 'copy', 'zoom',
  'whole well', 'labels', 'label', 'tally', 'drawing', 'paper', 'change', 'pressure', 'length', 'od', 'grade', 'name', 'note', 'joint', 'joints', 'jt', 'jts', 'spf',
  'string', 'at', 'above', 'below', 'to', 'from', 'and', 'of', 'on'];

module.exports = [
  {
    name: 'CL1 the synonym rule: one owner per name and synonym (normal form and without spaces), no plural that folds onto another entry, no listed plural, unique abbreviations',
    wp: WP, opts: false,
    run(app, assert) {
      const L = engines({ files: ['40-calc-schem-lib.js'] }).L, all = Object.keys(L.ENTRIES), owner = {}, spaceless = {}, clash = [];
      all.forEach((k) => forms(L.ENTRIES[k]).forEach((f) => {
        if (owner[f] && owner[f] !== k) clash.push(f + ': ' + owner[f] + ' / ' + k); owner[f] = k;
        const s = f.replace(/ /g, ''); if (spaceless[s] && spaceless[s] !== k) clash.push(s + ' (no spaces): ' + spaceless[s] + ' / ' + k); spaceless[s] = k;
      }));
      assert.deepStrictEqual(clash, [], 'every synonym belongs to one entry');
      // a listed plural whose singular is another entry's form would split one word between two entries
      const split = [];
      all.forEach((k) => forms(L.ENTRIES[k]).forEach((f) => { const g = fold(f); if (g && owner[g] && owner[g] !== k) split.push(f + ' → ' + g + ' (' + owner[g] + ')'); }));
      assert.deepStrictEqual(split, [], 'no listed form folds onto another entry');
      // plurals are not listed (the matcher folds them): no synonym whose singular is another form of the same entry
      const plurals = [];
      all.forEach((k) => { const e = L.ENTRIES[k], F = new Set(forms(e)); e.syn.forEach((s) => { const g = fold(norm(s)); if (g && F.has(g)) plurals.push(k + ': ' + s); }); });
      assert.deepStrictEqual(plurals, [], 'no listed plural of a listed form');
      // within an entry: no synonym listed twice in the same normal form (the name may repeat as a synonym)
      all.forEach((k) => { const n = L.ENTRIES[k].syn.map(norm); assert.strictEqual(new Set(n).size, n.length, k + ': a synonym listed twice: ' + n.join(' | ')); });
      // the matcher agrees: every form finds its own entry exact and alone
      all.forEach((k) => forms(L.ENTRIES[k]).forEach((f) => assert.deepStrictEqual(plain(L.find(f)).map((x) => [x.key, x.how]), [[k, 'exact']], f)));
      // abbreviations: unique, so the codes (abbreviation + ordinal in its string) are unique; the wave-0 entries keep their initials
      const ab = all.map((k) => L.ENTRIES[k].abbr);
      assert.strictEqual(new Set(ab).size, ab.length, 'unique abbreviations: ' + ab.filter((a, i) => ab.indexOf(a) !== i).join(','));
      Object.keys(L2.ABBR_W0).forEach((k) => assert.strictEqual(L.ENTRIES[k].abbr, L2.ABBR_W0[k], k + ' keeps the code it was shown with'));
      // an abbreviation reads back as the entry it labels: never another entry's name or synonym (verify V-L2-6: GLM)
      const crossAb = []; all.forEach((k) => { const a = norm(L.ENTRIES[k].abbr); if (owner[a] && owner[a] !== k) crossAb.push(L.ENTRIES[k].abbr + ' of ' + k + ' is a form of ' + owner[a]); });
      assert.deepStrictEqual(crossAb, [], 'no abbreviation names another entry'); assert.strictEqual(L.ENTRIES.convglm.abbr, 'CGLM');
      // names: own wording, short enough for a row panel and the legend, no product marks
      all.forEach((k) => { const e = L.ENTRIES[k]; assert.ok(/^[A-Z]/.test(e.name) && e.name.length <= 40 && !/[\u00ae\u2122\u00a9]/.test(e.name + e.syn.join(' ')), k + ': ' + e.name); });
      const names = all.map((k) => norm(L.ENTRIES[k].name)); assert.strictEqual(new Set(names).size, names.length, 'no two entries share a name');
    },
  },
  {
    name: 'CL2 family words, the wave-0 short forms and the grammar: family word → the common entry, short forms exact, grammar phrases (and singulars) never a name, no word starts pap / wag / shoo',
    wp: WP, opts: false,
    run(app, assert) {
      const L = engines({ files: ['40-calc-schem-lib.js'] }).L, all = Object.keys(L.ENTRIES);
      Object.keys(L2.FAMILY).forEach((w) => assert.deepStrictEqual(plain(L.find(w)).map((x) => [x.key, x.how]), [[L2.FAMILY[w], 'exact']], 'family word ' + w));
      L2.SHORT.forEach(([t, k]) => assert.deepStrictEqual(plain(L.find(t)).map((x) => [x.key, x.how]), [[k, 'exact']], 'short form ' + t));
      const every = new Set(); all.forEach((k) => forms(L.ENTRIES[k]).forEach((f) => { every.add(f); every.add(f.replace(/ /g, '')); }));
      L2.NOT_EXACT.concat(GRAMMAR).forEach((p) => {
        assert.ok(!every.has(norm(p)) && !every.has(norm(p).replace(/ /g, '')), JSON.stringify(p) + ' is the grammar\u2019s, not a catalogue name');
        const g = fold(norm(p)); if (g) assert.ok(!every.has(g), JSON.stringify(p) + ': its singular ' + g + ' is not a catalogue name either');
        assert.ok(!plain(L.find(p)).some((x) => x.how === 'exact'), JSON.stringify(p) + ' finds no exact entry');
      });
      L2.NO_WORD_START.forEach((w) => {
        all.forEach((k) => forms(L.ENTRIES[k]).forEach((f) => f.split(' ').forEach((x) => assert.ok(x.indexOf(w) !== 0, k + ': ' + f + ' starts a word with ' + w))));
        assert.deepStrictEqual(plain(L.find(w)), [], w + ' finds nothing');
      });
      // the wave-0 pinned readings still hold (schem-cmd CM6, schem-lib LB2)
      assert.deepStrictEqual(keys(L.find('production pack')), ['packer']); assert.deepStrictEqual(keys(L.find('wireline entry')), ['guide']);
      assert.strictEqual(plain(L.find('packet'))[0].how, 'fuzzy'); assert.strictEqual(keys(L.find('tub'))[0], 'tubing');
    },
  },
  {
    name: 'CL3 symbols: every frozen key used; ends and states as the symbol draws them; end items and float equipment',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: SYM_FILES }), L = E.L, info = E.D.symbolInfo, all = Object.keys(L.ENTRIES);
      assert.ok(info && Object.keys(info).length >= FX.SYMBOL_KEYS.length, 'the symbol files are loaded');
      const used = new Set(all.map((k) => L.ENTRIES[k].sym));
      assert.deepStrictEqual(FX.SYMBOL_KEYS.filter((s) => !used.has(s)), [], 'every symbol key is used by an entry');
      const MID = ['fluted', 'mudline'];   // hangers part-way down a string: the hanger symbol, no end
      all.forEach((k) => {
        const e = L.ENTRIES[k], i = info[e.sym];
        assert.ok(i, k + ': symbol ' + e.sym + ' is drawn');
        const want = i.end || null, got = e.end || null;
        // what holds a string inside the tubing (plan section 19): the retrievable packer and the anchor symbols, at the top of their string
        if (k === 'hangpack' || k === 'hangslip') { assert.deepStrictEqual([got, want], ['top', null], k + ' starts a string'); return; }
        if (MID.includes(k)) { assert.strictEqual(got, null, k + ' is not a string end'); assert.strictEqual(want, 'top', k + ': the hanger symbol'); return; }
        if (want === 'both') assert.ok(got === 'bot' || got === 'top', k + ': a symbol that ends either way: the entry says which (' + got + ')');
        else assert.strictEqual(got, want, k + ': end as the symbol ' + e.sym + ' draws it');
        if (e.states) {
          assert.ok(Array.isArray(i.states), k + ': the symbol has states');
          plain(e.states).forEach((s) => assert.ok(i.states.includes(s), k + ': state ' + s + ' is drawn by ' + e.sym));
        }
      });
      // the end items of rule 2 (plan 17.2 (9)): the shoe track, the guide family and the bull plug end at the bottom; float equipment is casing
      ['shoe', 'guide', 'muleshoe', 'bullplug', 'guideshoe', 'reamshoe'].forEach((k) => assert.strictEqual(L.ENTRIES[k].end, 'bot', k + ' ends a string'));
      const flt = all.filter((k) => L.ENTRIES[k].floatEq);
      assert.deepStrictEqual(flt.sort(), ['collar', 'guideshoe', 'landcollar', 'reamshoe', 'shoe'], 'float equipment');
      flt.forEach((k) => assert.ok(plain(L.ENTRIES[k].roles).includes('casing'), k + ' sits on casing'));
      // the top ends: hangers and the rope socket start a string
      ['thanger', 'changer', 'linerhanger', 'ropesocket'].forEach((k) => assert.strictEqual(L.ENTRIES[k].end, 'top', k + ' starts a string'));
      // the wave-0 slice draws as before
      Object.keys(FX.LIB_W0.sym).forEach((k) => assert.strictEqual(L.ENTRIES[k].sym, FX.LIB_W0.sym[k]));
    },
  },
  {
    name: 'CL4 lines and surface items: the tools a line ends at, one line entry per kind, surface entries set M.surface and are no rows',
    wp: WP, opts: false,
    run(app, assert) {
      const L = engines({ files: ['40-calc-schem-lib.js'] }).L, all = Object.keys(L.ENTRIES);
      const ends = {}; all.forEach((k) => { if (L.ENTRIES[k].endOfLine) ends[k] = L.ENTRIES[k].endOfLine; });
      assert.deepStrictEqual(ends, L2.LINE_ENDS, 'the tools a line ends at, by kind');
      const lines = all.filter((k) => L.ENTRIES[k].line);
      assert.deepStrictEqual(lines.map((k) => L.ENTRIES[k].line).sort(), FX.SHAPE.enums.lineKinds.slice().sort(), 'one line entry per line kind');
      lines.forEach((k) => { const e = L.ENTRIES[k]; assert.strictEqual(e.cat, 'lines'); assert.deepStrictEqual(plain(e.roles), []); assert.ok(!('len_ft' in e) && !e.endOfLine && !e.pipe); });
      const surf = all.filter((k) => L.ENTRIES[k].surface);
      assert.deepStrictEqual(surf.map((k) => L.ENTRIES[k].surface).sort(), FX.SHAPE.enums.surfaceKind.slice().sort(), 'one surface entry per surface kind');
      surf.forEach((k) => { const e = L.ENTRIES[k]; assert.deepStrictEqual(plain(e.roles), [], k + ' is not a row'); assert.ok(!('len_ft' in e) && !e.pipe, k); });
      assert.strictEqual(L.ENTRIES.flowhead.cat, 'testing', 'the surface test tree is a well-testing item');
      // a line never ends at a pipe run or a surface item; every line kind has a tool to end at
      FX.SHAPE.enums.lineKinds.forEach((kind) => assert.ok(Object.keys(ends).some((k) => ends[k] === kind), 'a tool for ' + kind));
      Object.keys(ends).forEach((k) => assert.ok(!L.ENTRIES[k].pipe && L.ENTRIES[k].roles.length, k + ' is a tool row'));
    },
  },
  {
    name: 'CL5 categories in depth: the well-testing list of the plan, the example fields of the row panels, pipe entries and their table, every category filled',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, all = Object.keys(L.ENTRIES);
      L2.TESTING.forEach((k) => assert.ok(L.ENTRIES[k] && (L.ENTRIES[k].cat === 'testing' || plain(L.ENTRIES[k].also || []).includes('testing')), k + ' is listed under well testing'));
      assert.ok(L.byCat('testing').length >= 20, 'the well-testing category in depth (' + L.byCat('testing').length + ')');
      // plan 14 L2: packer — setting method, setting range, feed-throughs, rating; valve — type, rating; nipple — profile, seal bore;
      // mandrel — valve type, port size; screen — gauge text; pump — stages / power; test tools — operating method
      const has = (k, f) => f.forEach((x) => assert.ok(plain(L.ENTRIES[k].fields).includes(x), k + ' shows ' + x));
      ['packer', 'permpkr', 'dualpkr', 'testpkr'].forEach((k) => has(k, ['setMethod', 'setMin_in', 'setMax_in', 'pen', 'rating_psi']));
      has('sssv', ['valveType', 'rating_psi']); has('nipple', ['profile', 'sealBore_in']); has('spm', ['valveType', 'portSize']); has('screen', ['gaugeText']);
      has('espump', ['stages', 'power']); ['tester', 'circval', 'jar', 'testpkr'].forEach((k) => has(k, ['opMethod']));
      // a row panel field never asks for a size the catalogue would then hold (D7): numbers are typed by the user, with their unit category
      Object.keys(L.FIELDS).forEach((f) => { const d = L.FIELDS[f]; if (d.type === 'num' && !/phasing/.test(f)) assert.ok(d.cat, f + ' carries its unit category'); });
      // pipe entries: the WTS_tubulars list that sizes them, and only these are pipe
      const pipes = all.filter((k) => L.ENTRIES[k].pipe);
      assert.deepStrictEqual(pipes.sort(), ['casing', 'ct', 'dc', 'dp', 'hwdp', 'liner', 'rods', 'slotliner', 'tubing'], 'the pipe entries');
      [['tubing', 'tubing'], ['casing', 'casing'], ['liner', 'liner'], ['slotliner', 'liner'], ['dp', 'drillpipe']].forEach(([k, t]) => {
        assert.strictEqual(L.ENTRIES[k].table, t, k + ' is sized from the ' + t + ' table'); assert.ok(E.T.list(t).length > 0, t + ' rows exist');
      });
      ['hwdp', 'dc', 'ct', 'rods'].forEach((k) => assert.ok(!L.ENTRIES[k].table, k + ': no table row in the app, so no size is offered (D7)'));
      L.CATS.forEach((c) => assert.ok(all.some((k) => L.ENTRIES[k].cat === c.key), c.key + ' has entries of its own'));
      assert.ok(all.length >= 140, 'about 150 entries (' + all.length + ')');
      // opts defaults are words, never dimensions or ratings (D7)
      all.forEach((k) => { const o = plain(L.ENTRIES[k].opts || {}); Object.keys(o).forEach((f) => assert.ok(typeof o[f] !== 'number', k + '.' + f + ' is not a number')); });
    },
  },
  {
    name: 'CL6 find and search: plurals fold to the singular, sizes come back as hints, a typo is fuzzy; search starts of words, its detail and the size hint',
    wp: WP, opts: false,
    run(app, assert) {
      const L = engines({ files: ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js'] }).L;
      const one = (t, k, how) => assert.deepStrictEqual(plain(L.find(t)).map((x) => [x.key, x.how]), [[k, how]], t);
      // a bare number after a name is a count or an unmarked size, not a typo: no fuzzy match (verify V-L2-5); a marked size is a hint
      ['packer 2', 'tubing 2', 'sssv 3', 'casing 7', 'xo 2', 'packer 9.625'].forEach((t) => assert.deepStrictEqual(plain(L.find(t)), [], t));
      one('packr', 'packer', 'fuzzy'); one('GLM', 'spm', 'exact');
      [['jars', 'jar'], ['packers', 'packer'], ['drill collar', 'dc'], ['blast joints', 'blast'], ['tubing joints', 'tubing'], ['firing heads', 'firinghead'],
        ['production packers', 'packer'], ['valves', 'sssv'], ['shoes', 'shoe'], ['latches', 'latch'], ['guns', 'tcp'], ['side pocket mandrels', 'spm']].forEach(([t, k]) => one(t, k, 'exact'));
      // the size hint: a marked size is taken out of the name; a bare number is not a size to find (the command box asks for its mark)
      assert.deepStrictEqual(plain(L.find('7" packer')), [{ key: 'packer', score: 1, how: 'exact', size_in: 7 }]);
      assert.deepStrictEqual(plain(L.find('3-1/2 landing nipple')).map((x) => [x.key, x.size_in]), [['nipple', 3.5]]);
      assert.deepStrictEqual(plain(L.find('landing nipple 88.9 mm')).map((x) => [x.key, Math.round(x.size_in * 1000) / 1000]), [['nipple', 3.5]]);
      [['paker', 'packer'], ['sliding sleve', 'sleeve'], ['side-pocket mandrell', 'spm'], ['seal assembley', 'seal']].forEach(([t, k]) => one(t, k, 'fuzzy'));
      ['jar', 'gun', 'gas', 'pass', 'pup', 'sub'].forEach((t) => assert.ok(plain(L.find(t)).length >= 1, t + ' finds something'));
      // search: every word starts a word of the name, a synonym, the category or the abbreviation, or its singular
      const S = (t) => keys(L.search(t));
      assert.ok(S('jars').includes('jar') && S('jars').includes('wljars'), 'a plural word finds the singular');
      assert.ok(S('test').includes('tester') && S('test').includes('testpkr') && S('test').includes('flowhead'), 'the start of a word');
      assert.deepStrictEqual(S('well testing').slice(0, 1).length, 1); assert.ok(S('well testing').includes('tester'), 'the category name');
      const d = plain(L.search('9-5/8 packer', { detail: true }));
      assert.strictEqual(d.size_in, 9.625); assert.strictEqual(d.how, 'words'); assert.strictEqual(d.list[0].key, 'packer', 'the size is a hint, the packers are listed');
      const d2 = plain(L.search('packer 7', { detail: true }));
      assert.strictEqual(d2.size_in, 7, 'a bare number equal to a listed pipe OD is a size in the library search'); assert.strictEqual(d2.list[0].key, 'packer');
      const d3 = plain(L.search('mandrell', { detail: true })); assert.strictEqual(d3.how, 'fuzzy'); assert.ok(d3.list.some((e) => e.key === 'spm'));
      assert.deepStrictEqual(plain(L.search('qqqq', { detail: true })), { list: [], size_in: null, how: 'none' });
      assert.strictEqual(plain(L.search('', { detail: true })).how, 'all');
      assert.strictEqual(L.search('').length, Object.keys(L.ENTRIES).length);
    },
  },
];
