// Release 5.0 lane L7 — the .docx writer WTS_docx (docs/V5-PLAN.md §4.7, V5-D6; fixture _v5-l7-shapes.js L7-DOCX).
//
//   DX1  L7-DOCX: the package unzips (stored entries, CRC-32 checked), every XML part is well-formed, [Content_Types].xml is first and
//        declares every part; word/document.xml has the numbered headings (numPr), one w:tbl per period table, the title; the footer
//        carries the fingerprint, document number, revision and a PAGE field
//   DX2  a fixed date gives byte-identical output (5.1 pins this); pictures (PNG + JPEG data URLs) become media parts with their
//        content types; a page model (collectPageReport shape) is accepted; text with XML-illegal characters stays well-formed
//   DX3  the writer uses the shared stored-ZIP helper looked up at call time: without it the answer is MISSING_ENGINE (no throw)
'use strict';

const WP = 'V5L7';

function u16(b, p) { return b[p] | (b[p + 1] << 8); }
function u32(b, p) { return (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0; }
function crc32(b) {
  let c, x = 0xFFFFFFFF; const T = [];
  for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); T[n] = c >>> 0; }
  for (let i = 0; i < b.length; i++) x = T[(x ^ b[i]) & 0xFF] ^ (x >>> 8);
  return (x ^ 0xFFFFFFFF) >>> 0;
}
// stored ZIP reader → [{name, data(Buffer), crcOk}]
function unzip(bytes) {
  const b = Buffer.from(bytes), out = [];
  let p = 0;
  while (p + 30 <= b.length && u32(b, p) === 0x04034b50) {
    const method = u16(b, p + 8), crc = u32(b, p + 14), size = u32(b, p + 18), nlen = u16(b, p + 26), xlen = u16(b, p + 28);
    const name = b.slice(p + 30, p + 30 + nlen).toString('utf8'), data = b.slice(p + 30 + nlen + xlen, p + 30 + nlen + xlen + size);
    out.push({ name, method, data, crcOk: crc32(data) === crc });
    p += 30 + nlen + xlen + size;
  }
  return out;
}
// minimal XML well-formedness: balanced tags, one root, no stray '<' / '&'
function wellFormed(xml) {
  const s = xml.replace(/^<\?xml[^?]*\?>\s*/, '');
  const stack = []; let roots = 0, i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    const text = s.slice(i, lt === -1 ? s.length : lt);
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(text)) return 'bad entity in text';
    if (lt === -1) break;
    const gt = s.indexOf('>', lt);
    if (gt === -1) return 'unclosed tag';
    const tag = s.slice(lt + 1, gt);
    if (/</.test(tag)) return 'stray < in tag';
    if (tag[0] === '/') { const n = tag.slice(1).trim(); if (stack.pop() !== n) return 'mismatched </' + n + '>'; }
    else if (tag[tag.length - 1] !== '/') { const n = tag.split(/\s/)[0]; if (!stack.length) roots++; stack.push(n); }
    else if (!stack.length) roots++;
    i = gt + 1;
  }
  return stack.length ? 'unclosed ' + stack[stack.length - 1] : roots === 1 ? '' : 'roots ' + roots;
}
// 1×1 PNG (red) and a tiny JPEG header with a SOF0 of 2×3
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const JPG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x03, 0x00, 0x02, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9]).toString('base64');

function jobModel() {
  // the final template sections as the host builds them (flow periods = the L1 PERIOD shape)
  return {
    title: 'Final Well Test Report', subtitle: 'W-1 · Final well-test report',
    client: [{ label: 'Client', value: 'Operator Energy Ltd' }, { label: 'Well', value: 'W-1' }],
    sections: [
      { part: 'Flow periods and stabilised rates', title: 'Flow periods', items: [{ type: 'table', head: ['Period', 'Kind', 'Oil (STB/d)', 'Gas (Mscf/d)'], rows: [[{ t: 'F1' }, { t: 'flow' }, { t: '1117.2' }, { t: '850.0' }], [{ t: 'B1' }, { t: 'shutin' }, { t: '' }, { t: '' }]] }] },
      { part: 'Flow periods and stabilised rates', title: 'Cumulatives', items: [{ type: 'table', head: ['Period', 'Cum oil (STB)'], rows: [['F1', '279.3']] }] },
      { part: 'Data quality', title: 'Findings', items: [{ type: 'note', title: '⚠', text: 'TIME_GAP rows 4–5: 2.5 h without a reading <check> & "gauge"' }] },
      { part: 'Prepared / checked / approved', title: 'Sign-off', items: [{ type: 'kv', label: 'Prepared', value: 'AB · 2026-12-05' }] },
      { title: 'Chart', items: [{ type: 'chart', src: PNG }] },
    ],
  };
}

module.exports = [
  {
    name: 'DX1 L7-DOCX: unzips, well-formed parts, numbered headings, one table per period table, fingerprint footer',
    wp: WP,
    run(app, assert) {
      const D = app.win.WTS_docx;
      assert.ok(D && !D.NOT_BUILT && typeof D.build === 'function', 'WTS_docx built');
      const bytes = D.build(app.toWin(jobModel()), app.toWin({ date: '2026-12-05T12:00:00Z', fingerprint: { hex16: '0123456789abcdef', algo: 'sha256' },
        doc: { docNo: 'WT-2026-001', rev: 'B', company: 'Operator Energy Ltd', pageSize: 'A4', toc: true, numbered: true } }));
      assert.ok(bytes && typeof bytes.length === 'number' && bytes.length > 2000, 'bytes ' + (bytes && bytes.length));
      const parts = unzip(bytes);
      assert.strictEqual(parts[0].name, '[Content_Types].xml', 'content types first');
      const names = parts.map((p) => p.name);
      ['_rels/.rels', 'word/document.xml', 'word/_rels/document.xml.rels', 'word/styles.xml', 'word/numbering.xml', 'word/footer1.xml', 'word/settings.xml', 'word/media/image1.png']
        .forEach((n) => assert.ok(names.includes(n), 'part ' + n));
      parts.forEach((p) => { assert.ok(p.crcOk, 'CRC ' + p.name); assert.strictEqual(p.method, 0, 'stored ' + p.name); });
      parts.filter((p) => /\.(xml|rels)$/.test(p.name)).forEach((p) => assert.strictEqual(wellFormed(p.data.toString('utf8')), '', 'well-formed ' + p.name));
      const ct = parts[0].data.toString('utf8');
      ['/word/document.xml', '/word/styles.xml', '/word/numbering.xml', '/word/footer1.xml', '/word/settings.xml'].forEach((n) => assert.ok(ct.includes('PartName="' + n + '"'), 'declared ' + n));
      assert.ok(/Extension="png" ContentType="image\/png"/.test(ct));
      const doc = parts.find((p) => p.name === 'word/document.xml').data.toString('utf8');
      const h1 = (doc.match(/<w:pStyle w:val="Heading1"\/><w:numPr><w:ilvl w:val="0"\/><w:numId w:val="1"\/><\/w:numPr>/g) || []).length;
      assert.ok(h1 >= 4, 'numbered heading-1 parts: ' + h1);
      assert.ok((doc.match(/w:val="Heading2"\/><w:numPr><w:ilvl w:val="1"\/>/g) || []).length >= 3, 'numbered heading-2 sections');
      const tbls = (doc.match(/<w:tbl>/g) || []).length;
      assert.strictEqual(tbls, 1 /* client */ + 2 /* period tables */ + 1 /* sign-off kv */, 'one w:tbl per table (+ client + kv block)');
      assert.ok(doc.includes('Final Well Test Report') && doc.includes('WT-2026-001') && doc.includes('Revision B') && doc.includes('TOC \\o'), 'title, document number, revision, contents field');
      assert.ok(doc.includes('&lt;check&gt; &amp; &quot;gauge&quot;'), 'text escaped');
      assert.ok(doc.includes('<w:pgSz w:w="11906" w:h="16838"/>'), 'A4');
      const ft = parts.find((p) => p.name === 'word/footer1.xml').data.toString('utf8');
      assert.ok(ft.includes('Fingerprint 0123456789abcdef') && ft.includes('Document WT-2026-001') && ft.includes(' PAGE '), 'footer: fingerprint, document number, page');
      const rels = parts.find((p) => p.name === 'word/_rels/document.xml.rels').data.toString('utf8');
      assert.ok(/Target="footer1.xml"/.test(rels) && /Target="media\/image1.png"/.test(rels), 'relationships');
    },
  },
  {
    name: 'DX2 fixed date → identical bytes; PNG + JPEG pictures; page model accepted; illegal XML characters dropped; Letter',
    wp: WP,
    run(app, assert) {
      const D = app.win.WTS_docx, W = app.win;
      const opts = () => app.toWin({ date: '2026-01-02T03:04:06Z', fingerprint: { hex16: 'abcdefabcdefabcd', algo: 'hash16' }, doc: { logo: JPG, pageSize: 'Letter', numbered: false } });
      const a = D.build(app.toWin(jobModel()), opts()), b = D.build(app.toWin(jobModel()), opts());
      assert.ok(Buffer.from(a).equals(Buffer.from(b)), 'byte-identical for a fixed date');
      const c = D.build(app.toWin(jobModel()), app.toWin({ date: '2027-03-04T05:06:08Z', fingerprint: { hex16: 'abcdefabcdefabcd', algo: 'hash16' }, doc: { logo: JPG, pageSize: 'Letter', numbered: false } }));
      assert.ok(!Buffer.from(a).equals(Buffer.from(c)), 'another date gives other bytes (the date is used, not the clock)');
      const parts = unzip(a), names = parts.map((p) => p.name);
      assert.ok(names.includes('word/media/image1.jpeg') && names.includes('word/media/image2.png'), 'logo JPEG + chart PNG: ' + names.join(','));
      assert.ok(/Extension="jpeg" ContentType="image\/jpeg"/.test(parts[0].data.toString('utf8')), 'jpeg content type');
      const doc = parts.find((p) => p.name === 'word/document.xml').data.toString('utf8');
      assert.ok(!/<w:numPr>/.test(doc), 'numbering off when numbered:false');
      assert.ok(doc.includes('<w:pgSz w:w="12240" w:h="15840"/>'), 'Letter');
      assert.ok(parts.find((p) => p.name === 'word/footer1.xml').data.toString('utf8').includes('(hash16)'), 'fallback algorithm labelled');
      const page = { title: 'AGA-3 Gas Metering', subtitle: 'Orifice', client: [], inputs: [{ title: 'Pipe', items: [{ type: 'kv', label: 'Pipe ID (in)', value: '4.026' }] }],
        results: [{ title: 'Result', items: [{ type: 'kv', label: 'Gas rate', value: 'x\u0001y￾ z\ud800' }, { type: 'note', verdict: true, text: '✓ ok' }] }] };
      const pp = unzip(D.build(app.toWin(page), opts()));
      const pd = pp.find((p) => p.name === 'word/document.xml').data.toString('utf8');
      assert.strictEqual(wellFormed(pd), '');
      assert.ok(pd.includes('>Inputs<') && pd.includes('>Results<') && pd.includes('Pipe ID (in)') && pd.includes('xy z'), 'page model parts, illegal characters dropped');
    },
  },
  {
    name: 'DX3 the stored-ZIP helper is looked up at call time: missing → MISSING_ENGINE, no throw',
    wp: WP,
    run(app, assert) {
      // 5.1 (docs/V5X-PLAN.md 51-D2): the writer looks up WTS_zip first and the 65 delegate second, so "missing" means both are absent.
      const W = app.win, keep = W.WTS_modbusBridgeSetup, keepZ = W.WTS_zip;
      try {
        W.WTS_modbusBridgeSetup = undefined; W.WTS_zip = undefined;
        const r = W.WTS_docx.build(app.toWin(jobModel()), app.toWin({}));
        assert.ok(r && r.ok === false && r.code === 'MISSING_ENGINE', JSON.stringify(r && r.code));
        assert.strictEqual(W.WTS_docx.build(null, null).code, 'MISSING_ENGINE');
      } finally { W.WTS_modbusBridgeSetup = keep; W.WTS_zip = keepZ; }
      assert.strictEqual(W.WTS_docx.build(null, null).code, 'BAD_MODEL');
    },
  },
];
