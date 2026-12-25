// _simview-pid-clash.js — what is wrong with a laid out sheet of the live P&ID: a list of texts, empty when nothing touches. Shared by simview-pid-layout.test.js and tools.
//   check(P, T, drawn)   P = the parts of the picture, T = WTS_simRig.TABLE, drawn = {layers, A, w, h, f}; f = letters larger by this factor
// Texts are measured with the letter widths of the picture (Arial). OUT = outside the sheet, TT = two texts, TS = text on a symbol, SS = two symbols, SV = symbol on a vessel,
// SLANT = a line that is not at a right angle, TL = a line through a text, LS = a line through a symbol it does not belong to, NAN = a broken number.
'use strict';
const VESSEL = { separator: 1, heater: 1, surge: 1, surge2: 1, gauge: 1 }, LOOSE = { choke: 1, desander: 1, wellhead: 1, flare: 1 };
const hit = (a, b, g) => a.x + a.w > b.x + g && b.x + b.w > a.x + g && a.y + a.h > b.y + g && b.y + b.h > a.y + g;
function texts(P, d) {
  const out = [];
  d.layers.forEach((l, n) => l.forEach((q) => { if (q[0] !== 't' || !q[5]) return; const t = P.TYPE[q[1]], f = d.f || 1, w = P.tw(q[5], t[0] * f, t[1] === 700); out.push({ s: q[5], cls: q[1], size: t[0] * f, layer: n, w, h: t[0] * 0.78 * f, x: q[2] === 'l' ? q[3] : q[2] === 'm' ? q[3] - w / 2 : q[3] - w, y: q[4] - t[0] * 0.74 * f }); }));
  return out;
}
function check(P, T, d) {
  const out = [], W = texts(P, d), A = d.A, at = (b) => ' @' + Math.round(b.x) + ',' + Math.round(b.y);
  d.layers.forEach((l) => l.forEach((q) => { if (/NaN|undefined|Infinity/.test(q.join(' '))) out.push('NAN ' + q.join(' ').slice(0, 80)); }));
  W.forEach((a, i) => { if (a.x < 1 || a.y < 1 || a.x + a.w > d.w - 1 || a.y + a.h > d.h - 1) out.push('OUT "' + a.s + '"' + at(a)); for (let j = i + 1; j < W.length; j++) if (hit(a, W[j], 0.8)) out.push('TT "' + a.s + '" / "' + W[j].s + '"' + at(a)); });
  const big = (b) => VESSEL[b.id] || b.id.slice(0, 4) === 'out:', small = A.boxes.filter((b) => !big(b) && !LOOSE[b.id]), ves = A.boxes.filter(big), circle = (b) => b.w === 40 && b.h === 40;
  W.filter((t) => t.layer === 7 || t.layer === 5).forEach((t) => small.forEach((b) => { if (hit(t, b, circle(b) ? 3 : 1.2)) out.push('TS "' + t.s + '" / ' + b.id + at(t)); }));
  A.boxes.filter((b) => b.id === 'flare').forEach((b) => W.forEach((t) => { if (hit(t, b, 1.5)) out.push('TS "' + t.s + '" / flare' + at(t)); }));
  small.forEach((a, i) => { for (let j = i + 1; j < small.length; j++) { const b = small[j]; if (hit(a, b, circle(a) && circle(b) ? 2.5 : 1.5)) out.push('SS ' + a.id + ' / ' + b.id + at(a)); } ves.forEach((v) => { if (hit(a, v, 3)) out.push('SV ' + a.id + ' / ' + v.id + at(a)); }); });
  // the thin lines from the circles to what they measure
  d.layers[4].forEach((q) => { if (q[0] !== 'p' || q[1] !== 'tap' || !q[2]) return; const p = q[2].slice(1).split('L').map((t) => t.split(' ').map(Number)); for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], s = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) };
    W.forEach((t) => { if (t.layer !== 7) return; const x = Math.min(s.x + s.w, t.x + t.w) - Math.max(s.x, t.x), y = Math.min(s.y + s.h, t.y + t.h) - Math.max(s.y, t.y); if (s.w > s.h ? x > 6 && s.y > t.y + 1 && s.y < t.y + t.h - 1 : y > 3 && s.x > t.x + 1.5 && s.x < t.x + t.w - 1.5) out.push('TL "' + t.s + '" / tap' + at(t)); }); } });
  Object.keys(A.route).forEach((id) => { const p = A.route[id]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i]; if (Math.abs(a[0] - b[0]) > 0.05 && Math.abs(a[1] - b[1]) > 0.05) out.push('SLANT ' + id);
    const s = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) || 0.1, h: Math.abs(a[1] - b[1]) || 0.1 };
    // a text may stand over the crossing of a line (it has a white rim), but no line runs along it or cuts off its end
    W.forEach((t) => { if (t.layer !== 7) return; const flat = s.w > s.h, x = Math.min(s.x + s.w, t.x + t.w) - Math.max(s.x, t.x), y = Math.min(s.y + s.h, t.y + t.h) - Math.max(s.y, t.y); if (flat ? x > 6 && s.y > t.y + 1 && s.y < t.y + t.h - 1 : y > 3 && s.x > t.x + 1.5 && s.x < t.x + t.w - 1.5) out.push('TL "' + t.s + '" / ' + id + at(t)); });
    small.forEach((q) => { const v = T.valves[q.id]; if (q.id === 'meter' || /^no\d/.test(q.id) || (v && (v.line === id || v.item === 'choke' || q.id === 'sdv101'))) return; if (hit(s, q, 2.2)) out.push('LS ' + id + ' / ' + q.id + at(q)); });
    ves.forEach((q) => { const x = Math.min(s.x + s.w, q.x + q.w) - Math.max(s.x, q.x), y = Math.min(s.y + s.h, q.y + q.h) - Math.max(s.y, q.y); if (x > 0 && y > 0 && Math.max(x, y) > 24) out.push('LS ' + id + ' / ' + q.id + at(q)); }); } });
  return out;
}
module.exports = { check, texts };
