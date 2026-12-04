// 4.8 lane polish — health-01: leaving the Well Test Simulator while the 3D shaders are still compiling.
// three's renderer.compileAsync polls the compiled materials' programs every 10 ms; 32-wts-3d.js H.dispose used to
// dispose those materials and the renderer at once, so the next poll read `currentProgram.isReady` of a removed
// material and threw an uncaught TypeError ("Cannot read properties of undefined (reading 'isReady')").
// Since 4.8 every compile is tracked and the GPU teardown waits for it (whenCompiled).
//
// D1 (source, always runs): H.dispose and rebuildTier tear the scene down only through whenCompiled.
// D2 (browser, needs Playwright + Chromium; skipped with a note when absent): the built page; a 3D view mounted with
//    WTS_3d.mount, then the parallel shader-compile completion status held "not ready" and the quality tier changed,
//    so the rebuild's compileAsync stays pending deterministically; dispose, release the gate: no page error, and the
//    WebGL context is released only afterwards (teardown ran). Fails on the 4.7 build (isReady page errors).
'use strict';
const fs = require('fs');
const path = require('path');

const WP = 'POLISH48';
const BUILD = path.resolve(__dirname, '..');
const REPO = path.resolve(BUILD, '..');

function src32() { return fs.readFileSync(path.join(BUILD, '32-wts-3d.js'), 'utf8'); }
function fnBody(src, head) {
  const i = src.indexOf(head); if (i < 0) return '';
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } }
  return '';
}

module.exports = [
  {
    name: 'D1 3D teardown waits for a pending compileAsync (source)', wp: WP,
    run(app, assert) {
      const s = src32();
      const disp = fnBody(s, 'H.dispose = function');
      assert.ok(disp, 'H.dispose found');
      assert.ok(/whenCompiled\(teardown\)/.test(disp), 'H.dispose defers the teardown through whenCompiled');
      const td = fnBody(disp, 'var teardown = function');
      assert.ok(td.indexOf('disposeScene()') > 0 && td.indexOf('renderer.dispose()') > 0, 'disposeScene / renderer.dispose inside the teardown');
      const rest = disp.replace(td, '');
      assert.ok(rest.indexOf('disposeScene()') < 0 && rest.indexOf('renderer.dispose()') < 0, 'and nowhere else in H.dispose');
      assert.ok(/if \(lost\) \{[^}]*teardown\(\)/.test(disp), 'a lost context tears down at once (its compile never settles)');
      const rb = fnBody(s, 'function rebuildTier(');
      assert.ok(rb.indexOf('whenCompiled(') >= 0 && rb.indexOf('whenCompiled(') < rb.indexOf('disposeScene()'), 'rebuildTier waits too');
      const ca = fnBody(s, 'function compileAll(');
      assert.ok(/compiling\+\+/.test(ca) && /compileSettled/.test(ca), 'compileAll counts pending compiles');
    },
  },
  {
    name: 'D2 leaving the simulator during the shader compile throws nothing and releases the context (Chromium)', wp: WP,
    integration: true, timeoutMs: 180000,
    async run(app, assert, ctx) {
      const PW = require(path.join(BUILD, 'pw-session.js'));
      const pw = PW.loadPlaywright();
      const html = path.join(REPO, 'well-testing-app.html');
      if (!pw || !fs.existsSync(html)) { console.log('    [note] D2 browser part skipped: Playwright or the built page not available'); return; }
      let browser;
      try { browser = await PW.launch(pw); } catch (e) { console.log('    [note] D2 browser part skipped: Chromium did not start (' + String(e.message).slice(0, 80) + ')'); return; }
      const server = await PW.startServer({});
      try {
        const gate = () => {
          // Fake KHR_parallel_shader_compile whose completion status stays false until window.__compileGate is set,
          // so renderer.compileAsync polls until the test releases it. Record every WebGL2 context.
          window.__compileGate = false; window.__gl = []; window.__polls = 0;
          const C = window.WebGL2RenderingContext; if (!C) return;
          const gx = C.prototype.getExtension, gp = C.prototype.getProgramParameter;
          C.prototype.getExtension = function (n) {
            if (n === 'KHR_parallel_shader_compile') return { COMPLETION_STATUS_KHR: 0x91B1 };
            return gx.call(this, n);
          };
          C.prototype.getProgramParameter = function (p, k) {
            if (k === 0x91B1) { window.__polls++; return window.__compileGate === true; }
            return gp.call(this, p, k);
          };
          const gc = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (t, o) { const c = gc.call(this, t, o); if (t === 'webgl2' && c && window.__gl.indexOf(c) < 0) window.__gl.push(c); return c; };
        };
        const s = await PW.freshSession(browser, { base: server.base, initScripts: [gate] });
        try {
          // Mount a 3D view directly (WTS_3d.mount) with the gate open, so the first build completes.
          const mounted = await s.page.evaluate(async () => {
            if (!window.WTS_3d || typeof window.WTS_3d.mount !== 'function') return 'no WTS_3d.mount';
            const div = document.createElement('div'); div.id = '__d2view'; div.style.cssText = 'position:fixed;left:0;top:0;width:480px;height:320px;';
            document.body.appendChild(div);
            window.__compileGate = true;
            try { window.__h = await window.WTS_3d.mount(div, { quality: 'medium', autoLoop: false }); } catch (e) { return 'mount failed: ' + (e && (e.code || e.message)); }
            return window.__h ? 'ok' : 'no handle';
          });
          if (mounted !== 'ok') { console.log('    [note] D2 browser part skipped: ' + mounted); return; }
          // Hold the completion status "not ready", then change the quality tier: rebuildTier rebuilds the scene and
          // starts a new compileAsync that keeps polling.
          await s.page.evaluate(() => { window.__compileGate = false; window.__polls = 0; window.__h.setQuality('low'); });
          let polling = false;
          for (let i = 0; i < 100 && !polling; i++) { polling = await s.page.evaluate(() => window.__polls > 5 && window.__h.compilePending !== 0); if (!polling) await PW.sleep(50); }
          assert.ok(polling, 'compileAsync is polling after the tier change');
          // leave: dispose while the compile is pending, let the library poll for a while
          await s.page.evaluate(() => { window.__h.dispose(); });
          await PW.sleep(400);
          const lostBefore = await s.page.evaluate(() => window.__gl.slice(-1).map((g) => g.isContextLost()));
          await s.page.evaluate(() => { window.__compileGate = true; });
          await PW.sleep(400);
          // the renderer's context is the last one (an earlier one is the WebGL2 support probe)
          const lostAfter = await s.page.evaluate(() => window.__gl.slice(-1).map((g) => g.isContextLost()));
          const errs = s.errors.map((e) => e.message);
          assert.deepStrictEqual(errs.filter((m) => /isReady/.test(m)).slice(0, 1), [], 'no isReady page error');
          assert.deepStrictEqual(errs.slice(0, 3), [], 'no page error at all');
          assert.deepStrictEqual(lostBefore, [false], 'GPU teardown deferred while the compile is pending');
          assert.deepStrictEqual(lostAfter, [true], 'context released after the compile settled');
        } finally { await s.close(); }
      } finally { await browser.close(); await server.close(); }
    },
  },
];
