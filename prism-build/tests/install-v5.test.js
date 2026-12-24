// Release 5.0 lane L8 — installable web app (docs/V5-PLAN.md §3.8 / §4.8; fixture cases L8-IOS-STRIP, L8-PUBLISH; §11.3 L8 re-check:
// the service worker never caches the account API, its provider callback, redirects or JSON answers; frame policy kept; the manifest
// link is stripped from the iOS bundle). Every test fails on v5/w0 (no manifest / icons, no strip, no API rule, empty shell patch).
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const vm = require('vm');

const WP = 'V5L8I';
const REPO = path.join(__dirname, '..', '..');
const SYNC = path.join(REPO, 'ios-app', 'scripts', 'sync-from-main.js');
const FIX = require('./_v5-l8-shapes');

function pngSize(buf) {   // IHDR width / height
  return { ok: buf.slice(1, 4).toString('latin1') === 'PNG', w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}
function patchedHtml() {
  const P = require(path.join(REPO, 'prism-build', 'v5-shell-host-patch.js'));
  return P.patch(fs.readFileSync(path.join(REPO, 'well-testing-app.html'), 'utf8'));
}
function runSync(html) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'install-v5-'));
  try {
    const src = path.join(tmp, 'main.html'); fs.writeFileSync(src, html);
    const dir = path.join(tmp, 'www'); fs.mkdirSync(dir);
    const r = cp.spawnSync(process.execPath, [SYNC], { encoding: 'utf8', timeout: 120000,
      env: Object.assign({}, process.env, { WTS_SYNC_MAIN_HTML: src, WTS_SYNC_OUT_DIR: dir, WTS_SYNC_HELP_DIR: path.join(tmp, 'no-help') }) });
    const f = path.join(dir, 'index.html');
    return { status: r.status, log: r.stdout + r.stderr, html: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
function loadSw() {
  const src = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  const self = { addEventListener() {}, registration: { scope: 'https://welltest.h2oil.co.uk/' }, location: { href: 'https://welltest.h2oil.co.uk/sw.js' } };
  const sb = { self, URL, Response: function () {}, caches: {}, fetch() {}, console };
  vm.createContext(sb); vm.runInContext(src, sb);
  return self.WTS_SW;
}
function hdrs(map) { return { get: (k) => map[String(k).toLowerCase()] || null }; }

module.exports = [
  {
    name: 'IN1 manifest.webmanifest (§3.8): name, short_name, start_url ./well-testing-app.html, display standalone, icons 192 / 512 / maskable 512 that exist with those sizes, file handlers .h2oilproj / .wdrun',
    wp: WP,
    run(app, assert) {
      const m = JSON.parse(fs.readFileSync(path.join(REPO, 'manifest.webmanifest'), 'utf8'));
      assert.ok(m.name && m.short_name, 'names');
      assert.strictEqual(m.start_url, './well-testing-app.html'); assert.strictEqual(m.display, 'standalone');
      const want = [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']];
      want.forEach(([sz, pu]) => {
        const ic = m.icons.find((i) => i.sizes === sz && i.purpose === pu);
        assert.ok(ic, 'icon ' + sz + ' ' + pu);
        const p = pngSize(fs.readFileSync(path.join(REPO, ic.src)));
        assert.ok(p.ok, ic.src + ' is a PNG'); assert.strictEqual(p.w + 'x' + p.h, sz, ic.src + ' size');
      });
      const exts = [].concat(...m.file_handlers.map((h) => [].concat(...Object.values(h.accept))));
      assert.deepStrictEqual(exts.sort(), ['.h2oilproj', '.wdrun']);
      assert.ok(!/https?:\/\//.test(JSON.stringify(m)), 'relative URLs only');
    },
  },
  {
    name: 'IN2 publish (L8-PUBLISH): the allow-list carries the manifest and the three icons, publish-site.js --check passes, _headers serves the manifest as application/manifest+json and keeps the frame policy',
    wp: WP,
    run(app, assert) {
      const P = require(path.join(REPO, 'prism-build', 'publish-site.js'));
      const rel = P.collect(REPO).map((e) => e.rel);
      ['manifest.webmanifest', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'].forEach((f) => assert.ok(rel.indexOf(f) >= 0, f));
      const chk = P.checkSet(P.collect(REPO));
      assert.ok(chk.ok, JSON.stringify(chk.errors || []).slice(0, 300));
      const h = P.headersFile({});
      assert.ok(/\/manifest\.webmanifest\n  Content-Type: application\/manifest\+json/.test(h), 'manifest type');
      assert.ok(/frame-ancestors 'none'|X-Frame-Options: DENY/.test(h), 'frame policy kept');
    },
  },
  {
    name: 'IN2b site icon: the app page links favicon.ico / favicon.svg / apple-touch-icon.png and each linked file exists',
    wp: WP,
    run(app, assert) {
      ['well-testing-app.html'].forEach((f) => {
        const head = fs.readFileSync(path.join(REPO, f), 'utf8').slice(0, 4000);
        const hrefs = (head.match(/<link rel="(?:icon|apple-touch-icon)" href="[^"]+"/g) || []).map((x) => /href="([^"]+)"/.exec(x)[1]);
        assert.deepStrictEqual(hrefs, ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'], f);
        hrefs.forEach((h) => assert.ok(fs.statSync(path.join(REPO, h)).size > 200, h));
      });
    },
  },
  {
    name: 'IN3 iOS strip (L8-IOS-STRIP): the shell patch puts the manifest link in a MANIFEST block, sync-from-main.js removes it (and the web-only workbench blocks); a stray manifest link fails the sync',
    wp: WP, integration: true, timeoutMs: 180000,
    run(app, assert) {
      const html = patchedHtml();
      assert.ok(/<!-- MANIFEST:START[\s\S]*?<link rel="manifest" href="manifest\.webmanifest">[\s\S]*?MANIFEST:END -->/.test(html), 'link in the block');
      const r = runSync(html);
      assert.strictEqual(r.status, 0, r.log.slice(-400));
      assert.ok(r.html && !/rel=["']?manifest/i.test(r.html), 'no manifest link in www');
      assert.ok(!/rel=["']?(?:icon|apple-touch-icon)/i.test(r.html), 'no favicon link in www');
      assert.ok(!/WEB:START/.test(r.html), 'web-only blocks stripped');
      assert.ok(/WTS_shell/.test(r.html), 'the workbench itself ships on iOS');
      const bad = runSync(html.replace('<!-- MANIFEST:END -->', '<!-- MANIFEST:END -->\n<link rel="manifest" href="x.webmanifest">'));
      assert.notStrictEqual(bad.status, 0, 'a stray link fails');
    },
  },
  {
    name: 'IN4 service worker (§11.3 L8): api/… (provider callback included) bypassed even with a static-looking name; redirects and JSON answers never cached; the manifest is; WTS_SW_STATUS answered',
    wp: WP,
    run(app, assert) {
      const S = loadSw(), B = 'https://welltest.h2oil.co.uk/';
      const r = (u, o) => S.route(Object.assign({ method: 'GET', url: u, mode: 'cors', headers: hdrs({}) }, o || {}));
      ['api/v1/me', 'api/v1/auth/oauth/callback?code=x', 'api/v1/logo.png', 'api/v1/x.js'].forEach((p) => {
        const k = r(B + p, /callback/.test(p) ? { mode: 'navigate' } : null);
        assert.strictEqual(k.kind, 'bypass', p); assert.strictEqual(k.api, true, p + ' (api rule)');
      });
      assert.strictEqual(r(B + 'manifest.webmanifest').kind, 'static', 'manifest cached as a static asset');
      assert.strictEqual(r(B + 'icons/icon-192.png').kind, 'static');
      const ok = { status: 200, type: 'basic', headers: hdrs({ 'content-type': 'image/png' }) };
      assert.strictEqual(S.cacheable(ok, 'static'), true);
      assert.strictEqual(S.cacheable(Object.assign({}, ok, { redirected: true }), 'static'), false, 'redirected');
      assert.strictEqual(S.cacheable({ status: 200, type: 'basic', headers: hdrs({ 'content-type': 'application/json; charset=utf-8' }) }, 'static'), false, 'JSON');
      assert.strictEqual(S.cacheable({ status: 200, type: 'basic', headers: hdrs({ 'content-type': 'application/manifest+json' }) }, 'static'), true, 'manifest JSON type');
      assert.strictEqual(S.cacheable({ status: 303, type: 'basic', headers: hdrs({}) }, 'static'), false, '303');
      assert.strictEqual(r(B + 'help/img/manifest.json').help, true, 'help JSON is a help asset');
      assert.strictEqual(S.cacheable({ status: 200, type: 'basic', headers: hdrs({ 'content-type': 'application/json' }) }, 'static', true), true, 'help/ JSON stays cacheable (offline Help)');
      assert.ok(/WTS_SW_STATUS/.test(fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8')), 'status message');
    },
  },
  {
    name: 'IN5 file launch and persistence: a launched .h2oilproj loads through WTS_project.load, a .wdrun opens Well Dynamics; storage persist() only on the Settings button; the backup nudge writes wtspref_backup_nudge_at only when shown and answered',
    wp: WP, opts: { hostPatches: ['v5-shell'] },
    run(app, assert) {
      const w = app.win, S = w.WTS_shell;
      let loaded = null; const P = w.WTS_project, oldLoad = P.load;
      P.load = (t) => { loaded = t; return null; };
      S.launchFile('job.h2oilproj', '{"format":"h2oilproj"}'); P.load = oldLoad;
      assert.strictEqual(loaded, '{"format":"h2oilproj"}', '.h2oilproj → WTS_project.load');
      assert.strictEqual(S.launchFile('note.txt', 'x'), null, 'other files ignored');
      S.launchFile('run.wdrun', '{}'); app.flush(5);
      assert.strictEqual(app.hook.page(), 'welldyn', '.wdrun → Well Dynamics');
      // nudge: nothing without results; shown with a result; "Later" writes the device key
      app.storage.removeItem('wtspref_backup_nudge_at');
      assert.strictEqual(S.nudge(), false, 'no result: no nudge');
      app.hook.nav('aga3'); app.flush(5); w.calcAGA3(); w.WTS_snapshotNow();
      assert.strictEqual(S.nudge(), true, 'shown');
      assert.strictEqual(app.storage.getItem('wtspref_backup_nudge_at'), null, 'nothing written before an answer');
      app.click('wtsNudgeLater');
      assert.ok(app.storage.getItem('wtspref_backup_nudge_at'), 'answered: written');
      assert.strictEqual(S.nudge(), false, 'not again within a week');
      const src = fs.readFileSync(path.join(REPO, 'prism-build', 'v5-shell-host-patch.js'), 'utf8');
      assert.strictEqual((src.match(/\.persist\(\)/g) || []).length, 1, 'persist() appears once (the button handler)');
      assert.ok(FIX.SETTINGS_KEYS.new[0].indexOf('wtspref_backup_nudge_at') === 0);
    },
  },
];
