// 4.8 lane polish — crosscut-05: keyboard focus on the sidebar group headers (WCAG 2.4.7).
// 4.7 had `.nav-group-label:hover, .nav-group-label:focus-visible { color: var(--text2); outline: none; }`, which
// out-ranked the global `:focus-visible` outline: a focused group header only changed its text colour (contrast ≈ 1.1
// between the two states). Since 4.8 the focused header has the same 2 px focus outline as a focused .nav-btn.
//
// F1 (source, always runs): the built page's .nav-group-label:focus-visible rule has a 2 px outline, never outline:none.
// F2 (browser, needs Playwright + Chromium; skipped with a note when absent): Tab onto a group header in the built page,
//    computed outline is 2 px solid (was 'none' at 4.7).
'use strict';
const fs = require('fs');
const path = require('path');

const WP = 'POLISH48';
const BUILD = path.resolve(__dirname, '..');
const REPO = path.resolve(BUILD, '..');

function focusRules(css) {
  const out = [];
  const re = /([^{}]*\.nav-group-label:focus-visible[^{}]*)\{([^}]*)\}/g;
  let m; while ((m = re.exec(css))) out.push({ sel: m[1].trim(), body: m[2] });
  return out;
}

module.exports = [
  {
    name: 'F1 sidebar group header focus has a visible outline (source)', wp: WP,
    run(app, assert) {
      const html = fs.readFileSync(path.join(REPO, 'well-testing-app.html'), 'utf8');
      const rules = focusRules(html);
      assert.ok(rules.length >= 1, 'a .nav-group-label:focus-visible rule exists');
      rules.forEach((r) => assert.ok(!/outline\s*:\s*none/.test(r.body), 'no outline:none in "' + r.sel + '"'));
      assert.ok(rules.some((r) => /outline\s*:\s*2px solid var\(--focus\)/.test(r.body)), 'a 2 px focus outline');
    },
  },
  {
    name: 'F2 Tab onto a sidebar group header shows a 2 px outline (Chromium)', wp: WP,
    integration: true, timeoutMs: 120000,
    async run(app, assert) {
      const PW = require(path.join(BUILD, 'pw-session.js'));
      const pw = PW.loadPlaywright();
      const html = path.join(REPO, 'well-testing-app.html');
      if (!pw || !fs.existsSync(html)) { console.log('    [note] F2 browser part skipped: Playwright or the built page not available'); return; }
      let browser;
      try { browser = await PW.launch(pw); } catch (e) { console.log('    [note] F2 browser part skipped: Chromium did not start (' + String(e.message).slice(0, 80) + ')'); return; }
      const server = await PW.startServer({});
      try {
        const s = await PW.freshSession(browser, { base: server.base });
        try {
          // Tab from the sidebar search box until a group header has focus (keyboard focus → :focus-visible)
          const ok = await s.page.evaluate(() => { const i = document.querySelector('.sb-search input'); if (!i) return false; i.focus(); return true; });
          assert.ok(ok, 'sidebar search box present');
          let st = null;
          for (let i = 0; i < 40 && !st; i++) {
            await s.page.keyboard.press('Tab');
            st = await s.page.evaluate(() => {
              const a = document.activeElement;
              if (!a || !a.classList || !a.classList.contains('nav-group-label')) return null;
              const c = getComputedStyle(a);
              return { style: c.outlineStyle, width: c.outlineWidth, fv: a.matches(':focus-visible') };
            });
          }
          assert.ok(st, 'a group header took keyboard focus');
          assert.ok(st.fv, 'it matches :focus-visible');
          assert.strictEqual(st.style, 'solid', 'outline style');
          assert.strictEqual(st.width, '2px', 'outline width');
        } finally { await s.close(); }
      } finally { await browser.close(); await server.close(); }
    },
  },
];
