'use strict';
// Release 6.5: a box that covers the whole window keeps clear of the status bar and the home bar in the iPhone app.
const fs = require('fs'), path = require('path');
const PB = path.join(__dirname, '..'), REPO = path.join(PB, '..');

module.exports = [
  {
    name: 'IB1 every box over the whole window has its insets for the iPhone app', wp: 'UI65',
    run(app, assert) {
      const ios = fs.readFileSync(path.join(REPO, 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const html = fs.readFileSync(path.join(REPO, 'well-testing-app.html'), 'utf8'), css = html.slice(0, html.indexOf('WELL TESTING SUITE', html.indexOf('</style>')));
      const src = fs.readdirSync(PB).filter((f) => /^\d.*\.js$/.test(f)).map((f) => fs.readFileSync(path.join(PB, f), 'utf8')).concat(css).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
      const re = /([#.][\w .#>:-]+)\{([^{}]*position:\s*fixed[^{}]*)\}/g, seen = {}, bad = []; let m;
      while ((m = re.exec(src))) {
        if (!/inset:\s*0/.test(m[2])) continue;
        const names = m[1].match(/[#.][\w-]+/g), own = names.filter((n) => !/^\.is-/.test(n)).pop(); if (seen[own] || own === '.sidebar-overlay') continue; seen[own] = 1;      // the shade behind the menu holds nothing
        if (/safe-area-inset-top/.test(m[2])) continue;                       // its own rule has them
        const rules = ios.split('}').filter((r) => { const i = r.indexOf('{'); return i > 0 && r.slice(0, i).includes('html.ios-app') && new RegExp(own.replace(/[.#]/, '\\$&') + '(-[\\w-]+)?(?![\\w-])').test(r.slice(0, i)); }).join('}');      // its own rule, or those of its head and foot
        if (!/safe-area-inset-top/.test(rules) || !/safe-area-inset-bottom/.test(rules)) bad.push(own);
      }
      assert.ok(Object.keys(seen).length >= 10, 'boxes found: ' + Object.keys(seen).join(' '));
      assert.deepStrictEqual(bad, [], 'boxes without a rule in ios-styles.css (html.ios-app …, env(safe-area-inset-top) and -bottom)');
    },
  },
];
