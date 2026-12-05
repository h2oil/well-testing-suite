#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v5-calc-host-patch.js — release 5.0 host edits of lane L8: host calculator minors B1 / B3 / C41 (§4.8, §11.2).
// WAVE-0 SKELETON: EDITS is empty (the lane fills it). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v5-calc-host-patch:Cn */) so a second run changes nothing, keeps the file's line
// endings, and its anchors are disjoint from every other host patch (tests/v5-patches.test.js applies the five patches in the fixed
// order of docs/V5-PLAN.md §5.3 and the three v5 patches in reverse, and compares).
// Edit shape: { id: 'C1', marker: '/* v5-calc-host-patch:C1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v5-calc-host-patch.js            dry run (never writes)
//   node prism-build/v5-calc-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

// Each edit: one marker, one or more anchors (exact host text, found once), additive blocks + one-line hooks.
const L = (...a) => a.join('\n');
const EDITS = [
  // ── C1 Indirect Heater (process-48-01 / -02): a mixture J-T target (gas + liquid energy balance, provisional row; the verdict stays on
  //    the gas-only target, the conservative one), no J-T rows without gas, a warning above SG 1.0 (the hydrate correlation caps it) and
  //    near the pseudo-critical temperature.
  { id: 'C1', marker: '/* v5-calc-host-patch:C1 */', steps: [
    { find: 'window.calcHeater=function(){',
      replace: L(
        '/* v5-calc-host-patch:C1 */',
        '// 5.0 (audit process-48-01): heater outlet temperature whose ISENTHALPIC MIXTURE expansion (gas real-gas enthalpy, WTS_gaspvt_enthalpy,',
        '// plus the liquid sensible heat m·Cp·ΔT; liquid J-T heating and gas evolution ignored) to the downstream pressure arrives at the',
        '// hydrate temperature + margin. PROVISIONAL (D17: verified:false — not verified against a published example): shown beside the',
        '// gas-only target, which stays the verdict (the liquid takes heat out of the gas, so gas-only is the conservative bound).',
        'function _heaterJTmix(sg, pg, pdg, qg, mCpWperC, tgtF){',
        '    const H = window.WTS_gaspvt_enthalpy; if (typeof H !== \'function\' || !(qg > 0) || !(mCpWperC > 0)) return null;',
        '    const P1 = pg + 14.696, P2 = pdg + 14.696, bc = _baseCond(60, 14.696), Vm = 10.7316 * bc.Tb_R / bc.Pb_psia;',
        '    const molS = qg * 1e6 / Vm * 453.59237 / 86400, h = (p, t) => { const r = H({ sg, p, t }); return r && r.ok ? r.h_Jmol : NaN; };',
        '    const t2of = (t1) => { const h1 = h(P1, t1); if (!isFinite(h1)) return NaN; let lo = t1 - 100, hi = t1;',
        '        const f = (t2) => molS * (h(P2, t2) - h1) + mCpWperC * (t2 - t1) / 1.8;',
        '        if (!(f(lo) < 0)) { lo = t1 - 200; if (!(f(lo) < 0)) return NaN; }',
        '        for (let k = 0; k < 50; k++) { const m = 0.5 * (lo + hi); if (f(m) < 0) lo = m; else hi = m; } return 0.5 * (lo + hi); };',
        '    let lo = tgtF, hi = 400; if (!(t2of(hi) >= tgtF)) return { ok: false };',
        '    for (let k = 0; k < 40; k++) { const m = 0.5 * (lo + hi), t2 = t2of(m); if (!isFinite(t2)) return { ok: false }; if (t2 < tgtF) lo = m; else hi = m; }',
        '    return { ok: true, tOutMinF: hi, verified: false };',
        '}',
        'window.calcHeater=function(){') },
    { find: "    const jt=pdTxt!==''?_heaterJT(gsg,pc,pdn):null;",
      replace: L(
        "    // 5.0 (process-48-02): no gas through the coil — no J-T target (the rows read ✓ with no gas)",
        "    const jt=(pdTxt!==''&&qg>0)?_heaterJT(gsg,pc,pdn):null;",
        "    if(pdTxt!==''&&!(qg>0)) notes.push('No gas through the coil: the J-T target after the downstream choke is not evaluated.');",
        "    if((qg>0||pdTxt!=='')&&gsg>1) notes.push('Gas SG '+fmt(gsg,2)+' is above 1.0: the hydrate correlation (Towler &amp; Mokhatab) caps it at 1.0, so the hydrate temperature is not raised further — check with a composition.');",
        "    if(qg>0){ const Tpc=169.2+349.5*gsg-74*gsg*gsg, Tpr=(Ti*9/5+32+459.67)/Tpc; if(Tpr<1.15) notes.push('Inlet T_pr '+fmt(Tpr,2)+' is near the pseudo-critical temperature: real-gas properties change fast there, so the gas duty is uncertain.'); }") },
    { find: "    } else if(jt) notes.push('J-T target not evaluated: '+_sepEsc(jt.err)+'.');",
      replace: L(
        "    } else if(jt) notes.push('J-T target not evaluated: '+_sepEsc(jt.err)+'.');",
        "    if(jt&&jt.ok&&massFlow>0){",
        "        const mx=_heaterJTmix(gsg,pc,pdn,qg,massFlow*Cp_mix*1000,jt.targetF);",
        "        if(mx&&mx.ok){ jt.mix=mx; jtRows+=`<div class=\"rrow\"><span class=\"rl\">Minimum outlet with the liquid heat (gas + liquid energy balance — provisional, not verified against a published example; the gas-only value above is the verdict)</span><span class=\"rv\">${fmt((mx.tOutMinF-32)/1.8,1)} &deg;C</span></div>`; }",
        "    }") },
  ] },
  // ── C2 Separator Handling (process-48-05): the downstream pressure must be below the operating pressure (the gas PCV ΔP was
  //    clamped to 1 psi silently).
  { id: 'C2', marker: '/* v5-calc-host-patch:C2 */', steps: [
    { find: "    if (!isFinite(inp.Pd_psig)) shErr.push('Downstream pressure is required');",
      replace: L(
        "    if (!isFinite(inp.Pd_psig)) shErr.push('Downstream pressure is required');",
        "    else if (isFinite(inp.P_psig) && !(inp.Pd_psig < inp.P_psig)) shErr.push('Downstream pressure must be below the operating pressure (the gas PCV needs a pressure drop)'); /* v5-calc-host-patch:C2 */") },
  ] },
  // ── C3 Separator retention times (process-48-04): 2 decimals, and a failing time is floored so it never reads as the target
  //    ("3 min < target 3 min", "5 min … FAIL").
  { id: 'C3', marker: '/* v5-calc-host-patch:C3 */', steps: [
    { find: '// ── Separator Handling Estimator (enhanced) ──',
      replace: L(
        '/* v5-calc-host-patch:C3 */',
        'function _retMin(v, ok){ if(!isFinite(v)) return \'—\'; return fmt(ok ? v : Math.floor(v * 100) / 100, 2); }',
        '// ── Separator Handling Estimator (enhanced) ──') },
    { find: "${isFinite(retTime)?fmt(retTime,2)+' min':'— (no liquid flow)'} (target: ${retTarget} min)",
      replace: "${isFinite(retTime)?_retMin(retTime,retOK)+' min':'— (no liquid flow)'} (target: ${retTarget} min)" },
    { find: "    if (!r.oilRetOK) reasons.push(`${liqName} retention ${fmt(r.retOil_min,1)} min < target ${r.retTargets.oil} min`);\n    if (!r.watRetOK) reasons.push(`Water retention ${fmt(r.retWat_min,1)} min < target ${r.retTargets.water} min`);",
      replace: "    if (!r.oilRetOK) reasons.push(`${liqName} retention ${_retMin(r.retOil_min,false)} min < target ${r.retTargets.oil} min`);\n    if (!r.watRetOK) reasons.push(`Water retention ${_retMin(r.retWat_min,false)} min < target ${r.retTargets.water} min`);" },
    { find: "${isFinite(r.retOil_min)?fmt(r.retOil_min,1)+' min':'—'} (target ${r.retTargets.oil})",
      replace: "${isFinite(r.retOil_min)?_retMin(r.retOil_min,r.oilRetOK)+' min':'—'} (target ${r.retTargets.oil})" },
    { find: "${isFinite(r.retWat_min)?fmt(r.retWat_min,1)+' min':'—'} (target ${r.retTargets.water})",
      replace: "${isFinite(r.retWat_min)?_retMin(r.retWat_min,r.watRetOK)+' min':'—'} (target ${r.retTargets.water})" },
  ] },
  // ── C4 AGA-3 (metering-r03): the true pipe Reynolds number and a warning below 4,000 (the RG equation's low limit — Cd is still
  //    evaluated at 4,000, so the default numbers do not move), a warning at the Cd clamp, a viscosity range warning (0.005–0.1 cP)
  //    and a hard maximum of 1 cP.
  { id: 'C4', marker: '/* v5-calc-host-patch:C4 */', steps: [
    { find: "    if(inp.mu!==undefined&&inp.mu!==null&&inp.mu!==''&&!(Number(inp.mu)>0)) errors.push('Gas viscosity must be greater than zero');",
      replace: L(
        "    if(inp.mu!==undefined&&inp.mu!==null&&inp.mu!==''&&!(Number(inp.mu)>0)) errors.push('Gas viscosity must be greater than zero');",
        "    else if(Number(inp.mu)>1) errors.push('Gas viscosity must be no more than 1 cP (natural gas is about 0.01–0.03 cP)'); /* v5-calc-host-patch:C4 */") },
    { find: '    let Re_D=1e6, Cd=0.606;', replace: '    let Re_D=1e6, Cd=0.606, CdRawV5=0.606;' },
    { find: '        Cd=Math.max(0.58,Math.min(Cd,0.66));', replace: '        CdRawV5=Cd; Cd=Math.max(0.58,Math.min(Cd,0.66));' },
    { find: "    if(x_y>0.2) warnings.push('⚠ x1 = '",
      replace: L(
        "    const ReTrueV5=17.05*Qv*Pb*Gi/(Zb*Tb*D*mu_gas);",
        "    if(ReTrueV5<4000) warnings.push('⚠ Pipe Reynolds number '+fmt(ReTrueV5,0)+' is below 4,000, the low limit of the RG discharge-coefficient equation: Cd is evaluated at 4,000 (extrapolated) and the rate is not reliable.');",
        "    if(Math.abs(CdRawV5-Cd)>1e-12) warnings.push('⚠ The RG equation gives Cd '+fmt(CdRawV5,4)+', outside 0.58–0.66: Cd is held at '+fmt(Cd,4)+' — check β and the Reynolds number.');",
        "    if(inp.mu!==undefined&&inp.mu!==null&&inp.mu!==''&&(mu_gas<0.005||mu_gas>0.1)) warnings.push('Gas viscosity '+fmt(mu_gas,4)+' cP is outside the usual 0.005–0.1 cP of natural gas: check the entry (it sets the Reynolds number and Cd).');",
        "    if(x_y>0.2) warnings.push('⚠ x1 = '") },
    { find: '        Ev, x1:x_y, Y1, Fpb, Ftb, Ftf, Fgr, Fpv, Cd, Re_D, Fb, Qv, Qmscfd, Qmmscfd, rho_f, rhoR, notes, warnings};',
      replace: '        Ev, x1:x_y, Y1, Fpb, Ftb, Ftf, Fgr, Fpv, Cd, Re_D, Fb, Qv, Qmscfd, Qmmscfd, rho_f, rhoR, notes, warnings, ReD_raw:ReTrueV5, CdRaw:CdRawV5};' },
    { find: '<div class="rrow"><span class="rl">Pipe Reynolds No.</span><span class="rv">${fmt(Re_D,0)}</span></div>',
      replace: '<div class="rrow"><span class="rl">Pipe Reynolds No.</span><span class="rv">${r.ReD_raw<4000?fmt(r.ReD_raw,0)+\' (below 4,000: Cd at 4,000)\':fmt(Re_D,0)}</span></div>' },
  ] },
  // ── C5 site atmospheric pressure (metering-i05 page adoption; units-48-07): the host pages' local-atmosphere fields follow the job
  //    setting WTS_baseConditions.patm while they hold their page default (or the previous setting); a typed value still wins; with no
  //    setting nothing changes. The page then re-runs. Turbine keeps its 14.7 default (its pinned results), recorded in the plan.
  { id: 'C5', marker: '/* v5-calc-host-patch:C5 */', steps: [
    { find: '// ── Pipe Sizing ──',
      replace: L(
        '/* v5-calc-host-patch:C5 */',
        "const __V5_PATM = { aga3: ['a_Patm', 14.696, 'calcAGA3'], choke: ['c_patm', 14.696, 'calcChoke'], chokeflow: ['cf_patm', 14.696, 'calcChokeGas'], turbmeter: ['tm_patm', 14.7, 'calcTurbMeter'] };",
        'let __v5PatmLast = null; const __v5PatmSeen = [];   // site values adopted during this visit (an autosaved field holding one is not "typed")',
        'function __v5PatmAdopt(route, prevSite) {',
        '    const m = __V5_PATM[route], B = window.WTS_baseConditions; if (!m || !B || !B.patm || typeof B.patm.get !== \'function\') return false;',
        '    const el = $(m[0]); if (!el) return false;',
        '    const U = window.WTS_units, site = B.patm.get();',
        '    const cur = (U && U.runCanonical) ? U.runCanonical(() => parseFloat(el.value)) : parseFloat(el.value);',
        '    const near = (a, b) => isFinite(a) && isFinite(b) && Math.abs(a - b) < 5e-4;',
        '    const isDef = !isFinite(cur) || near(cur, m[1]) || (prevSite != null && near(cur, prevSite)) || __v5PatmSeen.some(v => near(cur, v));',
        '    const want = site == null ? m[1] : site;',
        '    if (!isDef || near(cur, want)) return false;',
        '    if (!(U && U.applyCanonical && U.applyCanonical(el, want) != null)) el.value = String(want);',
        '    if (site != null && !__v5PatmSeen.some(v => near(v, site))) __v5PatmSeen.push(site);',
        '    const f = window[m[2]]; if (typeof f === \'function\') { try { f(); } catch (e) {} }',
        '    return true;',
        '}',
        "document.addEventListener('h2oil:pagechange', e => { try { __v5PatmLast = window.WTS_baseConditions.patm.get(); } catch (x) {} __v5PatmAdopt(e && e.detail && e.detail.page); });",
        "document.addEventListener('wts:site-patm-changed', e => { const prev = __v5PatmLast; __v5PatmLast = e && e.detail ? e.detail.psia : null; __v5PatmAdopt(page, prev); });",
        'window.WTS_v5PatmAdopt = __v5PatmAdopt;',
        '// ── Pipe Sizing ──') },
  ] },
];

const count = (s, sub) => { let n = 0, i = 0; while ((i = s.indexOf(sub, i)) !== -1) { n++; i += sub.length; } return n; };
function patchReport(html) {
  const crlf = html.includes('\r\n');
  const eol = (s) => (crlf ? s.replace(/\r?\n/g, '\r\n') : s);
  let out = html;
  const report = [];
  for (const e of EDITS) {
    if (out.includes(e.marker)) { report.push({ id: e.id, status: 'already' }); continue; }
    const probs = [];
    for (const s of e.steps) { const n = count(out, eol(s.find)); if (n !== 1) probs.push('anchor found ' + n + '× : ' + s.find.split('\n')[0].slice(0, 70)); }
    if (probs.length) { report.push({ id: e.id, status: 'anchor', detail: probs.join(' | ') }); continue; }
    for (const s of e.steps) out = out.replace(eol(s.find), () => eol(s.replace));
    report.push({ id: e.id, status: 'applied' });
  }
  return { out, report };
}
function patch(html) {
  const r = patchReport(html);
  const bad = r.report.filter((x) => x.status === 'anchor');
  if (bad.length) throw new Error('[v5-calc-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v5-calc-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
