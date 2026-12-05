// Release 5.3 naming rule (docs/V5X-PLAN.md §5.3.4 lead row, §5.3.10 "Names check"; lead, Wave 0).
//
// Every 5.3 file (new and edited, plan §2.2 and the §5.3.4 lane table), the fixture and the frozen copies are scanned with the banned-name
// lists of tests/wellperf-names.test.js — READ from that file, never copied — plus a 5.3 list of instrument makers (character codes; no
// name is written here), all matched as WORDS, so the friction-factor name "Fanning" stays legal. The instrument is "rotational
// viscometer" and its inputs "dial readings θ600 … θ3". Web addresses: only the app's own host. A listed file that does not exist yet is
// skipped (the lanes create them).
//
//   V53N1 no banned name and no foreign address in any 5.3 file; the rotational-viscometer wording; the check bites (word-bounded).
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'V53W0';
const REPO = path.join(__dirname, '..', '..');
const FILES = [
  // new (plan §2.2)
  'prism-build/49-calc-hydraulics.js', 'prism-build/49-calc-circ.js', 'prism-build/v53-host-patch.js', 'prism-build/48-calc-wk-dynamic.js',
  'prism-build/49-calc-wp-wcd.js', 'prism-build/49-calc-wp-wcdui.js', 'prism-build/tests/_v5x-53-shapes.js',
  'prism-build/tests/_v53-frozen/48-calc-wellkill.js', 'prism-build/tests/_v53-frozen/49-calc-fluids.js',
  'prism-build/tests/v53-shapes.test.js', 'prism-build/tests/v53-patch.test.js', 'prism-build/tests/v53-names.test.js', 'prism-build/tests/v53-scope.test.js',
  'prism-build/tests/hydr-rheology.test.js', 'prism-build/tests/hydr-flow.test.js', 'prism-build/tests/hydr-circ.test.js', 'prism-build/tests/hydr-surge.test.js',
  'prism-build/tests/fluids-rheo.test.js', 'prism-build/tests/wcd-engine.test.js', 'prism-build/tests/wcd-page.test.js', 'prism-build/tests/wk-dynamic.test.js',
  'prism-build/tests/wk-v53.test.js',
  // edited by 5.3 (lanes and lead)
  'prism-build/48-calc-wellkill.js', 'prism-build/49-calc-fluids.js', 'prism-build/49-calc-wp-model.js', 'prism-build/29-multiwell.js', 'prism-build/22-units.js',
];
// instrument makers (rotational viscometers / rheometers): 5.3 addition, character codes, matched as words in any case
const MAKERS = [[70, 97, 110, 110], [79, 70, 73, 84, 69], [79, 70, 73, 32, 84, 101, 115, 116, 105, 110, 103]];
function lists() {
  const src = fs.readFileSync(path.join(__dirname, 'wellperf-names.test.js'), 'utf8');
  const grab = (name) => {
    const m = src.match(new RegExp('const ' + name + ' = (\\[[\\s\\S]*?\\]);\\n'));
    if (!m) throw new Error('list ' + name + ' not found in wellperf-names.test.js');
    return JSON.parse(m[1].replace(/\s+/g, '').replace(/,\]/g, ']'));
  };
  return { CI: grab('CI').concat(MAKERS), CS: grab('CS') };
}
const cc = (a) => String.fromCharCode.apply(null, a);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const patterns = (L) => [new RegExp('\\b(' + L.CI.map(cc).map(esc).join('|') + ')\\b', 'gi'), new RegExp('\\b(' + L.CS.map(cc).map(esc).join('|') + ')\\b', 'g')];
function scan(text, res) { const hits = []; res.forEach((re) => { re.lastIndex = 0; let m; while ((m = re.exec(text))) hits.push(m[1]); }); return hits; }
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s'"`)<>\]]+/gi;
const OWN = /^(?:https?:\/\/)?(?:www\.)?welltest\.h2oil\.co\.uk(?:[/?#]|$)/i;

module.exports = [
  {
    name: 'V53N1 names: no company, product or instrument-maker name and no foreign web address in any 5.3 file; word-bounded; the check bites',
    wp: WP,
    opts: false,
    run(app, assert) {
      const L = lists(), res = patterns(L), bad = [];
      const present = FILES.filter((f) => fs.existsSync(path.join(REPO, f)));
      assert.ok(present.length >= 15, 'files scanned: ' + present.length);
      present.forEach((f) => {
        fs.readFileSync(path.join(REPO, f), 'utf8').split('\n').forEach((ln, i) => {
          const h = scan(ln, res);
          (ln.match(URL_RE) || []).forEach((u) => { if (!OWN.test(u)) h.push('address ' + u); });
          if (h.length) bad.push(f + ':' + (i + 1) + ' ' + h.join(', '));
        });
      });
      assert.strictEqual(bad.length, 0, 'banned names / addresses:\n  ' + bad.slice(0, 30).join('\n  '));
      // the wording: the hydraulics stub / engine and the plan say "rotational viscometer", never a maker's instrument name
      const plan = fs.readFileSync(path.join(REPO, 'docs', 'V5X-PLAN.md'), 'utf8');
      assert.ok(/rotational viscometer/.test(plan) && /rotational[ -]viscometer/.test(fs.readFileSync(path.join(REPO, 'prism-build/49-calc-hydraulics.js'), 'utf8')), 'rotational viscometer wording');
      assert.strictEqual(scan(plan, [patterns({ CI: MAKERS, CS: [] })[0]]).length, 0, 'no instrument maker in the plan');
      // the check bites, word-bounded
      const mk = cc(MAKERS[0]);
      assert.strictEqual(scan('a ' + mk + ' 35 viscometer', res).length, 1, 'a maker name is found');
      assert.strictEqual(scan('the ' + mk + 'ing friction factor', res).length, 0, 'Fanning stays legal (word-bounded)');
      assert.strictEqual(scan('see ' + cc(L.CI[0]) + ' for it', res).length, 1, 'shared list in any case');
      const other = 'https:' + '//other.example/x';
      assert.ok((other.match(URL_RE) || []).length === 1 && !OWN.test(other), 'address rule bites');
    },
  },
];
