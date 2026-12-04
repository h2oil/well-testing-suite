// 4.8 lane polish — phone layout.
// P1 header (crosscut-08): #pgMoreBtn toggles .ph-more on .page-header (aria-expanded follows), navigation closes it,
//    and the phone CSS hides the File / Units / Export hosts unless .ph-more (the button itself is hidden above 600 px).
// P2 Mini WellOS levels panel (livedata-13): at a 360 CSS px canvas the four groups are stacked in 4 rows of a
//    340 px canvas (drawn at about 1.06 ×, was 1200 px at 0.3 ×) and every label stays inside the canvas; at 520 px
//    2 rows of 640 px; the wide panel (1200 × 230) is unchanged from 600 px up.
// P3 Mini WellOS trend chart: below 480 CSS px drawn at its CSS width (was 1100 × 300 at about 0.28 ×), 72 px per
//    trended variable, every name / value / high / low label inside the canvas; 1100 × 300 from 480 px up (the desktop
//    chart is 588 CSS px wide at a 1280 px window and must not change).
'use strict';
const WP = 'POLISH48';
const navBtn = (app, key) => app.find('.nav-btn[data-p="' + key + '"]');

// fillText positions of the last draw (from the last clearRect), with translate / save / restore replayed
function textBoxes(cv) {
  const log = cv._log || [];
  let i0 = 0;
  for (let i = log.length - 1; i >= 0; i--) if (log[i].op === 'clearRect') { i0 = i; break; }
  let t = [0, 0]; const st = []; const out = [];
  for (let i = i0; i < log.length; i++) {
    const e = log[i];
    if (e.op === 'save') st.push(t.slice());
    else if (e.op === 'restore') t = st.pop() || [0, 0];
    else if (e.op === 'translate') t = [t[0] + e.args[0], t[1] + e.args[1]];
    else if (e.op === 'fillText') out.push({ s: String(e.args[0]), x: e.args[1] + t[0], y: e.args[2] + t[1] });
  }
  return out;
}

module.exports = [
  {
    name: 'P1 phone header: Tools button toggles the File / Units / Export rows, navigation closes them', wp: WP,
    run(app, assert) {
      const b = app.el('pgMoreBtn'), h = b && b.parentNode;
      assert.ok(b && h && /\bpage-header\b/.test(h.className), 'Tools button inside .page-header');
      // labelled Tools, not More: the help sends phone users to the simulator toolbar's More menu
      assert.ok(/Tools/.test(b.textContent) && !/More/.test(b.textContent), 'button text: ' + b.textContent);
      assert.strictEqual(b.getAttribute('aria-expanded'), 'false');
      app.click(b);
      assert.ok(h.classList.contains('ph-more'), 'opened');
      assert.strictEqual(b.getAttribute('aria-expanded'), 'true');
      app.click(b);
      assert.ok(!h.classList.contains('ph-more'), 'closed again');
      app.click(b);
      app.hook.nav('aga3');
      assert.ok(!h.classList.contains('ph-more'), 'navigation closes it');
      assert.strictEqual(b.getAttribute('aria-expanded'), 'false');
      // the stylesheet: hidden above 600 px; below, the three hosts hide unless .ph-more
      const css = Array.from(app.document.querySelectorAll('style')).map((s) => s.textContent).join('\n');
      assert.ok(/\.pg-more \{ display: none; \}/.test(css), 'hidden by default');
      const m = /@media \(max-width: 600px\) \{\s*\.page-header \{ padding: 8px[\s\S]*?\n {8}\}/.exec(css);
      assert.ok(m, 'phone header media block');
      ['#wts_project_toolbar_host', '#wts_unit_toggle_host', '#exportBtns'].forEach((id) =>
        assert.ok(m[0].indexOf('.page-header:not(.ph-more) ' + id) >= 0, id + ' collapsed on phones'));
      assert.ok(/\.pg-more \{ display: inline-flex;/.test(m[0]), 'shown on phones');
    },
  },
  {
    name: 'P2 Mini WellOS levels panel: 4 rows at 360 px, 2 rows at 520 px, wide at 700 px; labels inside the canvas', wp: WP,
    opts: { console: 'capture' },
    run(app, assert) {
      app.click(navBtn(app, 'wellos')); app.flush(1500);
      const cv = app.el('wos_lv');
      assert.ok(cv, 'levels canvas');
      const draw = (w) => { cv.style.width = w + 'px'; app.flush(2100); return textBoxes(cv); };
      const want = ['V-101 Separator', 'Oil bucket', 'T-201A Surge', 'T-201B Surge', 'LCV-201', 'T-301A Gauge', 'T-301B Gauge', 'P-201', 'ESD', 'Source'];
      const cases = [[360, 340, 840, 1.0], [520, 640, 440, 0.8], [700, 1200, 230, 0.58]];
      for (const [w, W, H, minScale] of cases) {
        const tx = draw(w);
        assert.strictEqual(cv.width, W, 'canvas width at ' + w + ' px');
        assert.strictEqual(cv.height, H, 'canvas height at ' + w + ' px');
        assert.ok(w / cv.width >= minScale, 'scale at ' + w + ' px: ' + (w / cv.width).toFixed(2));
        const s = tx.map((t) => t.s);
        want.forEach((x) => assert.ok(s.some((y) => y.indexOf(x) === 0), x + ' drawn at ' + w + ' px'));
        const out = tx.filter((t) => t.x < 0 || t.x > W - 30 || t.y < 0 || t.y > H);
        assert.deepStrictEqual(out.map((t) => t.s + '@' + Math.round(t.x) + ',' + Math.round(t.y)), [], 'labels inside the canvas at ' + w + ' px');
      }
      const css = Array.from(app.document.querySelectorAll('style')).map((x) => x.textContent).join('\n');
      assert.ok(css.indexOf('@media (max-width:600px){.wos-grid{grid-template-columns:minmax(0,1fr)}#wos_stage{overflow-x:auto;') >= 0 && /#wos_stage canvas#wts_cv\{width:900px;max-width:none\}/.test(css), '2D schematic pans on a phone');
      assert.deepStrictEqual(app.errors.map((e) => e.message), [], 'no handler errors');
      app.hook.nav('home'); app.flush(5000);
    },
  },
  {
    name: 'P3 Mini WellOS trend chart: drawn at its CSS width below 480 px, wide from 480 px up; labels inside', wp: WP,
    opts: { console: 'capture' },
    run(app, assert) {
      app.click(navBtn(app, 'wellos')); app.flush(1500);
      // tick two trend variables (if none are ticked by default)
      const boxes = app.findAll ? app.findAll('[data-trend]') : [];
      let ticked = boxes.filter((b) => b.checked).length;
      for (let i = 0; i < boxes.length && ticked < 2; i++) if (!boxes[i].checked) { app.click(boxes[i]); ticked++; }
      const cv = app.el('wos_trend');
      assert.ok(cv, 'trend canvas');
      const draw = (w) => { cv.style.width = w + 'px'; app.flush(2100); return textBoxes(cv); };
      let tx = draw(360);
      const n = Math.round((cv.height - 24) / 72);
      assert.strictEqual(cv.width, 360, 'canvas width at 360 px (was 1100)');
      assert.ok(n >= 1 && cv.height === n * 72 + 24, 'height = 72 px per variable + 24: ' + cv.height);
      assert.ok(tx.length >= 3, 'labels drawn: ' + tx.length);
      const outside = (W, H) => tx.filter((t) => t.x < 0 || t.x > W || t.y < 0 || t.y > H).map((t) => t.s + '@' + Math.round(t.x) + ',' + Math.round(t.y));
      assert.deepStrictEqual(outside(360, cv.height), [], 'labels inside at 360 px');
      tx = draw(300);
      assert.strictEqual(cv.width, 300, 'canvas width at 300 px');
      tx = draw(588);
      assert.strictEqual(cv.width, 1100, 'desktop chart (588 CSS px at a 1280 px window) unchanged');
      tx = draw(480);
      assert.strictEqual(cv.width, 1100, 'wide chart from 480 px up');
      assert.strictEqual(cv.height, 300, 'wide chart height');
      assert.deepStrictEqual(outside(1100, 300), [], 'labels inside the wide chart');
      assert.deepStrictEqual(app.errors.map((e) => e.message), [], 'no handler errors');
      app.hook.nav('home'); app.flush(5000);
    },
  },
];
