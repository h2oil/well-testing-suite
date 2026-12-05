#!/usr/bin/env node
// prism-build/rebuild-check.js — rebuild-and-diff gate (5.0 Wave 0, audit health-10).
//
// Rebuilds the whole main script IN MEMORY from the prism-build/ sources (tests/_harness.js buildFromSources: every round incl. the
// Round-7 sources, exactly as the acceptance harness does — nothing is written) and compares it with the committed
// well-testing-app.html (line endings normalised). A source edit that was never concatenated / injected fails here, where every other
// check (which loads the built HTML) passes. A source that does not compile is reported (the harness would fall back to its git HEAD copy).
//   node prism-build/rebuild-check.js        exit 0 = the built HTML is the build of its sources; 1 = stale (first difference printed)
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('./tests/_harness');

const b = H.buildFromSources({ silent: true, noCache: true });
const disk = fs.readFileSync(path.join(__dirname, '..', 'well-testing-app.html'), 'utf8');
const n = (s) => s.replace(/\r\n/g, '\n');
const a = n(b.html), c = n(disk);
if (b.fallbacks && b.fallbacks.length) {
  console.error('[rebuild-check] sources that do not compile (the build used their git HEAD copy): ' + b.fallbacks.map((f) => f.file || f).join(', '));
  process.exit(1);
}
if (a === c) { console.log('[rebuild-check] ok — well-testing-app.html is the build of the current sources (' + a.length + ' chars)'); process.exit(0); }
let i = 0;
while (i < a.length && a[i] === c[i]) i++;
const line = c.slice(0, i).split('\n').length;
console.error('[rebuild-check] STALE: the committed HTML differs from a rebuild of the sources at line ' + line + ':');
console.error('  rebuilt:   ' + JSON.stringify(a.slice(Math.max(0, i - 80), i + 120)));
console.error('  committed: ' + JSON.stringify(c.slice(Math.max(0, i - 80), i + 120)));
console.error('  → run the concat / inject scripts of the rounds you changed (CLAUDE.md "Build pipeline"), then sync-from-main.js');
process.exit(1);
