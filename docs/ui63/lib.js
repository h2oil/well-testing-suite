// helpers for the trials: serves the read-only 6.1.1 tree (or --root <dir>), loads kit-ref.js and shell-ref.js into the running page, writes pictures to ui/plan/
const S = (process.env.UI63_SCRATCH || '.');
const fs = require('fs'), P = require(__dirname + '/../../prism-build/pw-session.js');
const KIT = fs.readFileSync(__dirname + '/kit-ref.js', 'utf8'), REF = fs.readFileSync(__dirname + '/shell-ref.js', 'utf8');
const OUT = S + '/ui/plan/';
const SIZES = { d: { width: 1440, height: 900 }, l: { width: 1280, height: 720 }, a: { width: 1366, height: 633 }, t: { width: 820, height: 1180 }, T: { width: 1180, height: 820 }, p: { width: 390, height: 844 }, w: { width: 1920, height: 1080 }, n: { width: 1024, height: 768 }, s: { width: 844, height: 390 }, z: { width: 960, height: 540 }, x: { width: 320, height: 568 }, q: { width: 640, height: 360 }, b: { width: 1366, height: 768 } };
const TOUCH = 'tTpsx';
async function run(fn, ms, root) {
  const pw = P.loadPlaywright(), srv = await P.startServer({ root: root || S + '/' + (process.env.TREE || 'v611b') }), b = await P.launch(pw);
  const kill = setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, ms || 170000);
  try { await fn(b, srv.base); } catch (e) { console.log('ERR', e.stack.slice(0, 1200)); }
  clearTimeout(kill); await b.close(); await srv.close(); process.exit(0);
}
async function session(b, base, size, opt) { return P.freshSession(b, Object.assign({ base, viewport: SIZES[size] || size, phone: TOUCH.includes(size) }, opt || {})); }
const apply = p => p.evaluate(([k, s]) => { (0, eval)(k); __kitRef(); (0, eval)(s); __uiRef(); }, [KIT, REF]);
module.exports = { S, P, OUT, REF, KIT, SIZES, TOUCH, run, session, apply, fs };
