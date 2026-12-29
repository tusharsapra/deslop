// Checks that the tools work on this computer: node test/run.mjs
// Makes small Word and PowerPoint files, edits copies of them, and deletes everything afterwards.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { entryData, readZip, setEntry, writeZip } from '../skills/deslop/scripts/lib/zip.mjs';
import { browserPath } from '../skills/deslop/scripts/lib/browser.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tools = path.join(root, 'skills', 'deslop', 'scripts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deslop-test-')), at = (n) => path.join(tmp, n);
const run = (tool, ...args) => new Promise((ok) => { execFile(process.execPath, [path.join(tools, tool), ...args], { timeout: 90000 }, (e, out, err) => ok({ code: e ? e.code ?? 1 : 0, out: out + err })); });
const put = (name, text) => { fs.writeFileSync(at(name), text); return at(name); };
const must = (yes, what) => { if (!yes) throw new Error(what); };
const pack = (name, parts) => { fs.writeFileSync(at(name), writeZip(Object.entries(parts).map(([n, xml]) => { const e = { name: n, time: 0x5c210000 }; setEntry(e, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`); return e; }))); return at(name); };

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', rels = (l) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id, type, target, out]) => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"${out ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;
const types = (l) => `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${l.map(([p, t]) => `<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}</Types>`;

function word() {
  const r = (t, b) => `<w:r>${b ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${t}</w:t></w:r>`;
  return pack('report.docx', {
    '[Content_Types].xml': types([['word/document.xml', 'wordprocessingml.document.main']]), '_rels/.rels': rels([['rId1', 'officeDocument', 'word/document.xml']]),
    'word/_rels/document.xml.rels': rels([['rId5', 'hyperlink', 'https://example.com/plan', true]]),
    'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${REL}"><w:body><w:p>${r('Our ')}${r('robust', true)}${r(' solution will facilitate a reduction of 12% in cost.')}</w:p><w:p>${r('Read ')}<w:hyperlink r:id="rId5">${r('the plan')}</w:hyperlink>${r(' before 4 May 2026.')}</w:p><w:p>${r('I hope this helps! Let me know if you need changes.')}</w:p></w:body></w:document>`,
  });
}
function deck() {
  const P = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"', slide = (title, body) => `<p:sld ${P} xmlns:r="${REL}"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${[['title', title], ['body', body]].map(([t, x], i) => `<p:sp><p:nvSpPr><p:cNvPr id="${i + 2}" name="${t}"/><p:cNvSpPr/><p:nvPr><p:ph type="${t}"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="en-GB"/><a:t>${x}</a:t></a:r></a:p></p:txBody></p:sp>`).join('')}</p:spTree></p:cSld></p:sld>`;
  return pack('deck.pptx', {
    '[Content_Types].xml': types([['ppt/presentation.xml', 'presentationml.presentation.main'], ['ppt/slides/slide1.xml', 'presentationml.slide'], ['ppt/slides/slide2.xml', 'presentationml.slide']]), '_rels/.rels': rels([['rId1', 'officeDocument', 'ppt/presentation.xml']]),
    'ppt/_rels/presentation.xml.rels': rels([['rId1', 'slide', 'slides/slide1.xml'], ['rId2', 'slide', 'slides/slide2.xml']]),
    'ppt/presentation.xml': `<p:presentation ${P} xmlns:r="${REL}"><p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
    'ppt/slides/slide1.xml': slide('Market Overview', 'Orders rose from 620 to 1,260.'), 'ppt/slides/slide2.xml': slide('Thank You', 'Questions?'),
  });
}
function lastRow(png) { // first pixels of the bottom line of an 8-bit PNG
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20), n = png[25] === 6 ? 4 : 3, data = []; for (let p = 8; p < png.length; p += 12 + png.readUInt32BE(p)) if (png.toString('latin1', p + 4, p + 8) === 'IDAT') data.push(png.subarray(p + 8, p + 8 + png.readUInt32BE(p)));
  const raw = zlib.inflateSync(Buffer.concat(data)), w = width * n; let up = Buffer.alloc(w);
  for (let y = 0; y < height; y++) { const kind = raw[y * (w + 1)], row = Buffer.from(raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1))); for (let x = 0; x < w; x++) { const a = x >= n ? row[x - n] : 0, b = up[x], c = x >= n ? up[x - n] : 0, q = a + b - c, d = [Math.abs(q - a), Math.abs(q - b), Math.abs(q - c)]; row[x] += [0, a, b, (a + b) >> 1, d[0] <= d[1] && d[0] <= d[2] ? a : d[1] <= d[2] ? b : c][kind]; } up = row; }
  return { width, height, row: up };
}
const edits = (name, l) => put(name, JSON.stringify({ questions: ['Who signs this off?'], edits: l.map((e) => ({ why: 'test', ...e })) }));

const tests = {
  async 'finds AI wording and leftovers'() {
    const f = put('bad.md', 'In today\'s fast-paced landscape, our robust platform seamlessly empowers teams \u2014 unlocking growth.\n\nPrepared by [Your Company]. I hope this helps!\n'), r = await run('check.mjs', f);
    must(/\[Your Company\]/.test(r.out), 'missed the placeholder'); must(/robust|seamless/i.test(r.out), 'missed stock words'); must(/dash/i.test(r.out), 'missed the em dash');
  },
  async 'leaves plain writing alone'() {
    const f = put('good.md', 'The bakery took 1,260 online orders in June. That is twice what it took in January, when the shop had just opened its website.\n'), r = await run('check.mjs', f);
    must(r.code === 0 && /Nothing found/.test(r.out), `flagged plain text:\n${r.out}`);
  },
  async 'points out lines a client does not need, once each'() {
    const f = put('notes.md', 'The bakery took 40 orders at £6 each.\n\nThe split by shop was not supplied.\n\nSource: shops.xlsx and tills.csv.\n\nSource: shops.xlsx and tills.csv.\n\nOpen the new shop, but only when the permits are complete.\n'), r = await run('check.mjs', f), part = r.out.split('## What the client may not need')[1]?.split('## Rhythm')[0] ?? '';
    must(/not supplied/.test(part) && /shops\.xlsx/.test(part) && /only when/.test(part), r.out); must(!/40 orders/.test(part), 'flagged a plain result'); must(part.match(/Source: shops/g).length === 1, 'listed the same line twice');
  },
  async 'finds empty columns, idle rows and dates that Google Sheets drops'() {
    const t = (ref, v) => `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`, n = (ref, v) => `<c r="${ref}"><v>${v}</v></c>`, row = (k, c) => `<row r="${k}">${c.join('')}</row>`, M = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const f = pack('shops.xlsx', { '[Content_Types].xml': types([['xl/workbook.xml', 'spreadsheetml.sheet.main'], ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet']]), '_rels/.rels': rels([['rId1', 'officeDocument', 'xl/workbook.xml']]), 'xl/_rels/workbook.xml.rels': rels([['rId1', 'worksheet', 'worksheets/sheet1.xml']]),
      'xl/workbook.xml': `<workbook ${M} xmlns:r="${REL}"><sheets><sheet name="Results" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/worksheets/sheet1.xml': `<worksheet ${M}><sheetData>${row(1, [t('A1', 'Month'), t('B1', 'Spend'), t('C1', 'Orders'), t('D1', 'Visits'), t('E1', 'Share')])}${row(2, [t('A2', 'November'), n('B2', 0), n('C2', 0), n('D2', 0)])}${row(3, ['<c r="A3" t="d"><v>2026-05-04T00:00:00.000Z</v></c>', n('B3', 240), n('C3', 40), n('D3', 500)])}</sheetData></worksheet>` });
    const r = await run('check.mjs', f); must(/nothing under it: Results!E1 "Share"(\n|$)/.test(r.out), r.out); must(/every figure is zero: Results, row 2(\n|$)/.test(r.out), r.out); must(/Google Sheets leaves blank[^\n]*Results!A3/.test(r.out), r.out);
  },
  async 'notices a lost number'() {
    const r = await run('compare.mjs', put('a.md', 'The fee is ₹4,500 and work starts on 4 May 2026 with Asha Rao.\n'), put('b.md', 'The fee is agreed and work starts in May with Asha Rao.\n'));
    must(/4,500/.test(r.out), `did not report ₹4,500:\n${r.out}`);
  },
  async 'edits a Word copy and keeps the link and the original'() {
    const f = word(), before = fs.readFileSync(f), e = edits('w.json', [{ id: '1', old: 'Our **robust** solution', text: 'It will cut costs by 12%.' }, { id: '3', old: 'I hope this helps!', delete: true }]);
    const r = await run('office.mjs', 'apply', f, e, at('report-clean.docx'), '--changes', at('report-changes.md')); must(r.code === 0, r.out);
    const o = (await run('office.mjs', 'read', at('report-clean.docx'))).out; must(/It will cut costs by 12%\./.test(o) && !/hope this helps/.test(o), o); must(/the plan/.test(o) && /4 May 2026/.test(o), 'the second paragraph changed');
    must(fs.readFileSync(f).equals(before), 'the original changed'); must(/Who signs this off\?/.test(fs.readFileSync(at('report-changes.md'), 'utf8')), 'the question is missing from the change list');
  },
  async 'gives a former bullet the spacing of a paragraph, and describes a picture'() {
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"', p = (pPr, t) => `<w:p><w:pPr>${pPr}</w:pPr><w:r>${t}</w:r></w:p>`, li = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:before="0" w:after="0"/><w:ind w:left="360"/><w:jc w:val="left"/>';
    const f = pack('list.docx', { '[Content_Types].xml': types([['word/document.xml', 'wordprocessingml.document.main']]), '_rels/.rels': rels([['rId1', 'officeDocument', 'word/document.xml']]), 'word/document.xml': `<w:document ${W}><w:body>${p('<w:spacing w:after="160"/>', '<w:t>An ordinary paragraph that is long enough to show the usual spacing here.</w:t>')}${p(li, '<w:t>The first bullet stays a bullet.</w:t>')}${p(li, '<w:t>The second bullet becomes a paragraph.</w:t>')}${p('', '<w:drawing><wp:inline><wp:docPr id="1" name="chart.png"/><a:graphic><a:graphicData><pic:pic/></a:graphicData></a:graphic></wp:inline></w:drawing>')}</w:body></w:document>` });
    const r = await run('office.mjs', 'apply', f, edits('l.json', [{ id: '3', old: 'The second bullet', text: 'Now it is a paragraph.', list: false }, { id: '4', old: '{{image1}}', alt: 'Bar chart: "orders" by month' }]), at('list-clean.docx')); must(r.code === 0, r.out);
    const x = entryData(readZip(fs.readFileSync(at('list-clean.docx'))).find((e) => e.name === 'word/document.xml')).toString('utf8'); must(/<w:pPr><w:spacing w:after="160" w:before="120"\/><w:jc w:val="left"\/><\/w:pPr><w:r><w:t[^>]*>Now it is a paragraph/.test(x), x); must(x.includes('descr="Bar chart: &quot;orders&quot; by month"'), x);
  },
  async 'refuses an edit in the wrong place'() {
    const f = word(), e = edits('x.json', [{ id: '1', old: 'Some other paragraph', text: 'No.' }]), r = await run('office.mjs', 'apply', f, e, at('no.docx'));
    must(r.code !== 0 && !fs.existsSync(at('no.docx')), 'it saved a wrong edit');
  },
  async 'edits a deck and removes a slide'() {
    const f = deck(), o = (await run('office.mjs', 'read', f)).out, id = o.match(/\[([\w.:]+)\][^\n]*Market Overview/)?.[1]; must(id, o);
    const r = await run('office.mjs', 'apply', f, edits('d.json', [{ id, old: 'Market Overview', text: 'Online orders doubled in six months' }, { slide: 2, old: 'Thank You', delete: true }]), at('deck-clean.pptx')); must(r.code === 0, r.out);
    const n = (await run('office.mjs', 'read', at('deck-clean.pptx'))).out; must(/doubled in six months/.test(n) && !/Thank You/.test(n) && /1,260/.test(n), n);
  },
  async 'finds the planted faults in the sample workbook'() {
    const r = await run('check.mjs', path.join(root, 'examples', 'spreadsheet', 'cafe-forecast.xlsx')); for (const x of ['H7', 'D5', 'F8', 'calc_tmp']) must(r.out.includes(x), `missed ${x}:\n${r.out}`);
  },
  async 'reads and edits a workbook whose tags carry a prefix'() { // some programs write <x:sheet> where Excel writes <sheet>
    const z = readZip(fs.readFileSync(path.join(root, 'examples', 'spreadsheet', 'cafe-forecast.xlsx')));
    for (const e of z) if (/^xl\/(workbook|styles|sharedStrings|worksheets\/\w+)\.xml$/.test(e.name)) setEntry(e, entryData(e).toString('utf8').replace(/ xmlns=/, ' xmlns:x=').replace(/<(\/?)([A-Za-z]\w*)(?=[\s/>])/g, '<$1x:$2'));
    fs.writeFileSync(at('x.xlsx'), writeZip(z)); const a = await run('office.mjs', 'read', path.join(root, 'examples', 'spreadsheet', 'cafe-forecast.xlsx')), b = await run('office.mjs', 'read', at('x.xlsx')); must(/calc_tmp/.test(a.out) && a.out.replaceAll('cafe-forecast', 'x') === b.out, b.out);
    const r = await run('office.mjs', 'apply', at('x.xlsx'), edits('p.json', [{ cell: 'Sheet1!H7', old: '8420000', formula: '=SUM(B7:G7)', approved: true }]), at('x2.xlsx')); must(r.code === 0, r.out);
    const s = entryData(readZip(fs.readFileSync(at('x2.xlsx'))).find((e) => e.name === 'xl/worksheets/sheet1.xml')).toString('utf8'); must(/<x:f>SUM\(B7:G7\)<\/x:f>/.test(s) && !/<(row|c|f|v)[\s>]/.test(s), 'the saved sheet mixes tags with and without the prefix');
  },
  async 'blocks a number change until it is approved'() {
    const f = path.join(root, 'examples', 'spreadsheet', 'cafe-forecast.xlsx'), one = { cell: 'Sheet1!H7', old: '8420000', formula: '=SUM(B7:G7)' };
    const no = await run('office.mjs', 'apply', f, edits('n.json', [one]), at('n.xlsx')); must(no.code !== 0 && !fs.existsSync(at('n.xlsx')), 'it changed a total without approval');
    const yes = await run('office.mjs', 'apply', f, edits('y.json', [{ ...one, approved: true }]), at('y.xlsx')); must(yes.code === 0, yes.out);
  },
  async 'makes a picture that is not cut off at the bottom'() {
    if (!browserPath()) return 'skipped: no Chrome or Edge found'; if (typeof WebSocket === 'undefined') return 'skipped: needs Node 22 or newer';
    const f = put('strip.html', '<!DOCTYPE html><html><body style="margin:0"><div style="height:380px"></div><div style="height:20px;background:#f00"></div></body></html>'), r = await run('render.mjs', f, at('strip.png'), '--width', '500', '--height', '400', '--scale', '1'); must(r.code === 0, r.out);
    const p = lastRow(fs.readFileSync(at('strip.png'))); must(p.width === 500 && p.height === 400, `${p.width} x ${p.height}`); must(p.row[0] === 255 && p.row[1] === 0 && p.row[2] === 0, `the last line is ${p.row.slice(0, 3)}, not red`);
  },
  async 'checks a web page in the browser'() {
    if (!browserPath()) return 'skipped: no Chrome or Edge found'; if (typeof WebSocket === 'undefined') return 'skipped: needs Node 22 or newer';
    const f = put('page.html', '<!DOCTYPE html><html lang="en"><head><title>Bakery</title></head><body><h1>Fresh bread by 7</h1><a href="#">Order</a></body></html>'), r = await run('page.mjs', f, at('shots'), '--name', 'p');
    must(/go(es)? nowhere/.test(r.out), r.out); must(fs.existsSync(at(path.join('shots', 'p-desktop.png'))), 'no picture was saved');
  },
};

let failed = 0; // all at once except the browser check, which runs last
const list = Object.entries(tests), one = async ([name, fn]) => { try { const note = await fn(); console.log(`${note ? '-' : 'ok'}  ${name}${note ? ` (${note})` : ''}`); } catch (e) { failed++; console.log(`FAILED  ${name}\n   ${e.message.slice(0, 600)}`); } };
for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(one));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `\n${failed} of ${list.length} failed.` : `\nAll ${list.length} checks done, none failed.`); process.exitCode = failed ? 1 : 0;
