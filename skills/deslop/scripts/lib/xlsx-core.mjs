// Reads an .xlsx, finds weak spots in its logic, and edits labels, formats and approved formulas.
import { Package } from './ooxml.mjs';
import { attr, child, encode, walk, textOf } from './xml.mjs';
import { chartIssues } from './chart.mjs';

export const colNo = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
export const colName = (n) => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const split = (ref) => { const m = ref.match(/^([A-Z]+)(\d+)$/); if (!m) throw new Error(`"${ref}" is not a cell address.`); return { c: colNo(m[1]), r: +m[2] }; };
const BUILTIN = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 11: '0.00E+00', 14: 'dd/mm/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 22: 'dd/mm/yyyy hh:mm', 37: '#,##0;(#,##0)', 38: '#,##0;[Red](#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;[Red](#,##0.00)', 44: 'accounting', 49: '@' };
const setA = (n, name, v) => { const re = new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*')`), a = v === null ? '' : ` ${name}="${encode(String(v)).replace(/"/g, '&quot;')}"`; n.open = re.test(n.open) ? n.open.replace(re, () => a) : n.open.replace(/\s*(\/?>)$/, (m, e) => a + e); };
const openUp = (n) => { if (n.self) { n.self = false; n.open = n.open.replace(/\s*\/>$/, '>'); } };
const leaf = (tag, attrs = '') => ({ tag, open: `<${tag}${attrs}/>`, self: true, kids: [] });
const full = (tag, text, attrs = '') => ({ tag, open: `<${tag}${attrs}>`, kids: [{ raw: encode(text) }] });

// Apply fn to cell references outside quotes
const REF = /("(?:[^"]|"")*"|'(?:[^']|'')*'!?|\[[^\]]*\])|(?<![\w.$])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w(])/g;
const mapRefs = (f, fn) => f.replace(REF, (m, q, dc, c, dr, r) => (q ? m : fn(dc, c, dr, r)));
const shift = (f, dr, dc) => mapRefs(f, (ac, c, ar, r) => `${ac}${ac ? c : colName(colNo(c) + dc)}${ar}${ar ? r : +r + dr}`);
const relative = (f, at) => mapRefs(f, (ac, c, ar, r) => `R${ar ? r : `[${+r - at.r}]`}C${ac ? colNo(c) : `[${colNo(c) - at.c}]`}`);

export class Xlsx extends Package {
  constructor(file) {
    super(file, 'xl/workbook.xml');
    this.wb = this.tree('xl/workbook.xml').kids.find((k) => k.tag);
    const rel = this.rels('xl/workbook.xml');
    this.sst = [...rel.values()].find((r) => r.type === 'sharedStrings')?.target; this.stylePart = [...rel.values()].find((r) => r.type === 'styles')?.target;
    const si = this.sst ? this.tree(this.sst).kids.find((k) => k.tag).kids.filter((k) => k.tag === 'si') : [];
    this.strings = si.map((s) => [...walk({ kids: s.kids.filter((k) => k.tag !== 'rPh') })].filter((x) => x.tag === 't').map(textOf).join(''));
    this.loadStyles();
    this.sheets = (child(this.wb, 'sheets')?.kids ?? []).filter((k) => k.tag === 'sheet').map((n) => ({ node: n, name: attr(n, 'name'), state: attr(n, 'state') ?? 'visible', part: rel.get(attr(n, 'r:id'))?.target })).filter((s) => /worksheets\//.test(s.part ?? '') && this.entry(s.part)).map((s) => this.readSheet(s));
    const there = this.names(/\/worksheets\/[^/]+\.xml$/).length; if (there && !this.sheets.length) throw new Error(`The workbook has ${there} sheets, but the tool could not read them. Open it in Excel, save it as a new file, and use that.`);
  }
  loadStyles() {
    const root = this.stylePart ? this.tree(this.stylePart).kids.find((k) => k.tag) : null, fm = {}; this.styleRoot = root;
    for (const n of child(root, 'numFmts')?.kids ?? []) if (n.tag) fm[attr(n, 'numFmtId')] = attr(n, 'formatCode');
    const fonts = (child(root, 'fonts')?.kids ?? []).filter((k) => k.tag), fills = (child(root, 'fills')?.kids ?? []).filter((k) => k.tag);
    const col = (n) => attr(n, 'rgb') ?? (attr(n, 'theme') !== undefined ? `theme ${attr(n, 'theme')}` : '');
    this.xf = (child(root, 'cellXfs')?.kids ?? []).filter((k) => k.tag === 'xf').map((x) => ({ node: x, format: fm[attr(x, 'numFmtId')] ?? BUILTIN[attr(x, 'numFmtId')] ?? 'General', bold: !!child(fonts[attr(x, 'fontId')], 'b'), color: col(child(fonts[attr(x, 'fontId')], 'color')), fill: col(child(child(fills[attr(x, 'fillId')], 'patternFill'), 'fgColor')) }));
  }
  readSheet(s) {
    s.root = this.tree(s.part).kids.find((k) => k.tag); s.cells = new Map(); s.shared = {};
    s.data = child(s.root, 'sheetData'); s.hiddenRows = [];
    for (const row of s.data?.kids ?? []) if (row.tag === 'row') {
      if (attr(row, 'hidden') === '1') s.hiddenRows.push(attr(row, 'r'));
      for (const c of row.kids) if (c.tag === 'c' && attr(c, 'r')) {
        const ref = attr(c, 'r'), at = split(ref), t = attr(c, 't') ?? 'n', v = child(c, 'v'), f = child(c, 'f'), raw = v ? textOf(v) : undefined;
        const x = { ref, ...at, node: c, row, type: t, style: this.xf[attr(c, 's') ?? 0] ?? { format: 'General' } };
        if (t === 's') x.value = this.strings[+raw] ?? ''; else if (t === 'inlineStr') x.value = [...walk(c)].filter((y) => y.tag === 't').map(textOf).join(''); else if (t === 'n') x.value = raw === undefined || raw === '' ? undefined : +raw; else x.value = raw;
        if (f) { const txt = textOf(f), sid = attr(f, 'si'); if (attr(f, 't') === 'shared' && sid !== undefined) { if (txt) { s.shared[sid] = { txt, at }; x.master = true; } const m = s.shared[sid]; x.formula = txt || (m ? shift(m.txt, at.r - m.at.r, at.c - m.at.c) : ''); x.sharedId = sid; } else x.formula = txt; if (attr(f, 't') === 'array') x.array = true; }
        if (x.value !== undefined || x.formula !== undefined) s.cells.set(ref, x);
      }
    }
    s.cols = (child(s.root, 'cols')?.kids ?? []).filter((k) => k.tag === 'col').map((k) => ({ min: +attr(k, 'min'), max: +attr(k, 'max'), width: +attr(k, 'width'), hidden: attr(k, 'hidden') === '1' }));
    s.merged = (child(s.root, 'mergeCells')?.kids ?? []).filter((k) => k.tag).length;
    s.frozen = [...walk(child(s.root, 'sheetViews') ?? { kids: [] })].some((k) => k.tag === 'pane' && /frozen/.test(attr(k, 'state') ?? ''));
    s.tables = [...this.rels(s.part).values()].filter((r) => r.type === 'table').map((r) => r.target);
    return s;
  }
  find(address) {
    const m = String(address).match(/^(?:'((?:[^']|'')+)'|([^!']+))!(.+)$/); if (!m) throw new Error('write the cell as Sheet!B4.');
    const name = (m[1] ?? m[2]).replace(/''/g, "'"), s = this.sheets.find((x) => x.name === name); if (!s) throw new Error(`there is no sheet called "${name}". Sheets: ${this.sheets.map((x) => x.name).join(', ')}.`);
    return { s, ref: m[3].replace(/\$/g, '') };
  }
  counts() { return { sheets: this.sheets.length, charts: this.charts().length, tables: this.sheets.reduce((n, s) => n + s.tables.length, 0), formulas: this.sheets.reduce((n, s) => n + [...s.cells.values()].filter((c) => c.formula !== undefined).length, 0) }; }
  formulas() { return this.known ??= this.sheets.flatMap((s) => [...s.cells.values()].filter((c) => c.formula).map((c) => c.formula)); }

  applyOne(e) {
    if (e.sheet !== undefined) return this.editSheet(e);
    const { s, ref } = this.find(e.cell);
    if (e.format) return this.setFormat(s, ref, e);
    if (e.align) return this.setAlign(s, ref, e);
    const c = s.cells.get(ref), now = c ? (c.formula !== undefined ? `=${c.formula}` : String(c.value ?? '')) : '', where = `${s.name}, cell ${ref}`;
    if ((e.old ?? '') !== now) throw new Error(`"old" does not match. The cell holds: ${now || '(empty)'}`);
    if (c?.done) throw new Error('it is edited twice.');
    if (e.text !== undefined) {
      if (c && (c.formula !== undefined || typeof c.value === 'number')) throw new Error('it holds a number or formula; use "formula" or "value" with "approved": true.');
      if (c && now !== e.text) { this.guardLabel(s, c, now, e); this.renameHeader(s, c, now, e.text); }
      const cell = c?.node ?? this.newCell(s, ref); this.putText(cell, e.text); if (c) c.done = true;
      return { where, before: now, after: e.text, why: e.why };
    }
    if (e.formula === undefined && e.value === undefined) throw new Error('nothing to do: give "text", "format", "align", or "formula"/"value" with "approved": true.');
    if (e.approved !== true) throw new Error('numbers and formulas change only after the user has said yes. List it as a question, or add "approved": true once they have.');
    if (c?.array || (c?.master && this.sheets.some((x) => [...x.cells.values()].some((y) => x === s && y !== c && y.sharedId === c.sharedId)))) this.unshare(s, c);
    const cell = c?.node ?? this.newCell(s, ref); setA(cell, 't', null); openUp(cell);
    cell.kids = e.formula !== undefined ? [full('f', e.formula.replace(/^=/, ''))] : [full('v', String(e.value))]; if (c) c.done = true;
    this.recalc(); return { where, before: now || '(empty)', after: e.formula ?? String(e.value), why: e.why, note: 'approved by you' };
  }
  twins(text) { this.labels ??= this.sheets.flatMap((s) => [...s.cells.values()].filter((c) => typeof c.value === 'string' && c.formula === undefined).map((c) => ({ s, c }))).reduce((m, x) => (m.get(x.c.value)?.push(x) ?? m.set(x.c.value, [x]), m), new Map()); return this.labels.get(text) ?? []; }
  // Labels can be used by formulas elsewhere, so changing one may break a lookup without any warning.
  guardLabel(s, c, now, e) {
    if (e.force) return; const all = this.formulas(), lit = `"${now.replace(/"/g, '""')}"`;
    if (now && all.some((f) => f.includes(lit))) throw new Error(`a formula looks for the exact text "${now}"; changing it would break that formula.`);
    if (now && all.some((f) => /\b(V|H|X)?LOOKUP|\bMATCH|(SUM|COUNT|AVERAGE)IFS?\b|\bFILTER|INDIRECT/i.test(f))) { const twin = this.twins(now).filter((y) => y.c !== c).map((y) => `${y.s.name}!${y.c.ref}`); if (twin.length) throw new Error(`the same label is in ${twin.slice(0, 4).join(', ')} and the file uses lookups. Change all of them in one go with "force": true, or leave them.`); }
    if (this.names(/pivotCacheDefinition/).length) throw new Error('the file has pivot tables that may use this label. Add "force": true only if you have checked.');
  }
  renameHeader(s, c, now, text) { // a table header must match the name stored with the table, or Excel reports damage
    for (const part of s.tables) {
      const t = this.tree(part).kids.find((k) => k.tag), [a, b] = (attr(t, 'ref') ?? '').split(':').map(split), hdr = attr(t, 'headerRowCount') !== '0';
      if (!hdr || c.r !== a.r || c.c < a.c || c.c > (b ?? a).c) continue;
      const col = child(t, 'tableColumns').kids.filter((k) => k.tag === 'tableColumn')[c.c - a.c];
      if (this.formulas().some((f) => f.includes(`[${now}]`))) throw new Error(`formulas refer to the table column "${now}" by name.`);
      if (!text) throw new Error('a table header cannot be empty.'); setA(col, 'name', text);
    }
  }
  putText(cell, text) {
    if (text === '') { setA(cell, 't', null); cell.kids = []; return; }
    if (!this.sst) { setA(cell, 't', 'inlineStr'); openUp(cell); cell.kids = [{ tag: 'is', open: '<is>', kids: [full('t', text, ' xml:space="preserve"')] }]; return; }
    const root = this.tree(this.sst).kids.find((k) => k.tag); let i = this.strings.indexOf(text, this.firstNew ?? this.strings.length);
    if (i < 0) { this.firstNew ??= this.strings.length; i = this.strings.push(text) - 1; openUp(root); root.kids.push({ tag: 'si', open: '<si>', kids: [full('t', text, ' xml:space="preserve"')] }); setA(root, 'uniqueCount', this.strings.length); }
    setA(cell, 't', 's'); openUp(cell); cell.kids = [full('v', String(i))];
  }
  newCell(s, ref) {
    const at = split(ref); let row = s.data.kids.find((k) => k.tag === 'row' && +attr(k, 'r') === at.r);
    if (!row) { row = { tag: 'row', open: `<row r="${at.r}">`, kids: [] }; openUp(s.data); const i = s.data.kids.findIndex((k) => k.tag === 'row' && +attr(k, 'r') > at.r); s.data.kids.splice(i < 0 ? s.data.kids.length : i, 0, row); }
    openUp(row); const hit = row.kids.find((k) => k.tag === 'c' && attr(k, 'r') === ref); if (hit) return hit;
    const cell = leaf('c', ` r="${ref}"`), i = row.kids.findIndex((k) => k.tag === 'c' && split(attr(k, 'r')).c > at.c); row.kids.splice(i < 0 ? row.kids.length : i, 0, cell); return cell;
  }
  unshare(s, c) {
    if (c.array) throw new Error('it is part of an array formula; change it in Excel.');
    for (const y of s.cells.values()) if (y.sharedId === c.sharedId) { const f = child(y.node, 'f'); y.node.kids[y.node.kids.indexOf(f)] = full('f', y.formula); }
  }
  recalc() { // Excel works everything out again when the file is opened. Old results are cleared, so nobody sees a stale figure before that.
    for (const s of this.sheets) for (const c of s.cells.values()) if (c.formula !== undefined && !c.done) { c.node.kids = c.node.kids.filter((k) => k.tag !== 'v'); if (c.type !== 'n') setA(c.node, 't', null); }
    let p = child(this.wb, 'calcPr'); if (!p) { p = leaf('calcPr'); const i = this.wb.kids.findIndex((k) => /^(oleSize|customWorkbookViews|pivotCaches|smartTagPr|smartTagTypes|webPublishing|fileRecoveryPr|webPublishObjects|extLst)$/.test(k.tag ?? '')); this.wb.kids.splice(i < 0 ? this.wb.kids.length : i, 0, p); } setA(p, 'fullCalcOnLoad', '1');
    if (this.entry('xl/calcChain.xml')) { this.removePart('xl/calcChain.xml'); const r = this.tree('xl/_rels/workbook.xml.rels').kids.find((k) => k.tag); r.kids = r.kids.filter((k) => !/calcChain/.test(attr(k, 'Target') ?? '')); }
  }
  setFormat(s, ref, e) {
    if (!child(this.styleRoot, 'cellXfs')) throw new Error('the file has no cell styles to build on; set the format in Excel.');
    const [a, b] = ref.split(':').map(split), to = b ?? a, xfs = child(this.styleRoot, 'cellXfs'); let n = 0; const old = new Set(), made = new Map();
    let id = Object.keys(BUILTIN).find((k) => BUILTIN[k] === e.format);
    if (id === undefined) {
      let nf = child(this.styleRoot, 'numFmts'); if (!nf) { nf = { tag: 'numFmts', open: '<numFmts count="0">', kids: [] }; this.styleRoot.kids.splice(this.styleRoot.kids.findIndex((k) => k.tag), 0, nf); } openUp(nf);
      const hit = nf.kids.find((k) => attr(k, 'formatCode') === e.format); id = hit ? attr(hit, 'numFmtId') : String(Math.max(163, ...nf.kids.filter((k) => k.tag).map((k) => +attr(k, 'numFmtId'))) + 1);
      if (!hit) { const x = leaf('numFmt', ` numFmtId="${id}"`); setA(x, 'formatCode', e.format); nf.kids.push(x); setA(nf, 'count', nf.kids.filter((k) => k.tag).length); }
    }
    for (const c of s.cells.values()) if (c.r >= a.r && c.r <= to.r && c.c >= a.c && c.c <= to.c && typeof c.value === 'number') {
      const k = attr(c.node, 's') ?? '0'; old.add(c.style.format);
      if (!made.has(k)) { const src = this.xf[k]?.node ?? leaf('xf', ' numFmtId="0" fontId="0" fillId="0" borderId="0"'), x = { ...src }; setA(x, 'numFmtId', id); setA(x, 'applyNumberFormat', '1'); xfs.kids.push(x); this.xf.push({ ...this.xf[k], node: x, format: e.format }); made.set(k, xfs.kids.filter((y) => y.tag === 'xf').length - 1); setA(xfs, 'count', made.get(k) + 1); }
      setA(c.node, 's', made.get(k)); n++;
    }
    if (!n) throw new Error('there are no numbers in that range.');
    return { where: `${s.name}, ${ref}`, before: `Number format: ${[...old].join(', ')}`, after: `Number format: ${e.format} (${n} cells; values unchanged)`, why: e.why };
  }
  setAlign(s, ref, e) {
    if (!['left', 'right', 'center'].includes(e.align)) throw new Error('"align" must be left, right or center.');
    const xfs = child(this.styleRoot, 'cellXfs'), [a, b] = ref.split(':').map(split), to = b ?? a, made = new Map(), was = new Set(); if (!xfs) throw new Error('the file has no cell styles to build on; align it in Excel.');
    for (const c of s.cells.values()) if (c.r >= a.r && c.r <= to.r && c.c >= a.c && c.c <= to.c) {
      const k = attr(c.node, 's') ?? '0';
      if (!made.has(k)) { const src = this.xf[k]?.node ?? leaf('xf', ' numFmtId="0" fontId="0" fillId="0" borderId="0"'), old = child(src, 'alignment'), al = old ? { ...old } : leaf('alignment'), x = { ...src, self: false, open: src.open.replace(/\s*\/>$/, '>') }; was.add(attr(old, 'horizontal') ?? 'automatic'); setA(al, 'horizontal', e.align); setA(x, 'applyAlignment', '1'); x.kids = [al, ...src.kids.filter((y) => y.tag && y.tag !== 'alignment')]; xfs.kids.push(x); this.xf.push({ ...this.xf[k], node: x }); made.set(k, xfs.kids.filter((y) => y.tag === 'xf').length - 1); setA(xfs, 'count', made.get(k) + 1); }
      setA(c.node, 's', made.get(k));
    }
    if (!made.size) throw new Error('there is nothing in that range.'); return { where: `${s.name}, ${ref}`, before: `Alignment: ${[...was].join(', ')}`, after: `Alignment: ${e.align}`, why: e.why };
  }
  fitPage(s, e) { // whole width on one page when printed or saved as PDF
    const root = s.root; let pr = child(root, 'sheetPr'); if (!pr) { pr = leaf('sheetPr'); root.kids.splice(root.kids.findIndex((k) => k.tag), 0, pr); }
    openUp(pr); let f = child(pr, 'pageSetUpPr'); if (!f) { f = leaf('pageSetUpPr'); pr.kids.push(f); } setA(f, 'fitToPage', '1');
    let p = child(root, 'pageSetup'); if (!p) { p = leaf('pageSetup'); const after = ['pageMargins', 'printOptions', 'hyperlinks', 'dataValidations', 'conditionalFormatting', 'phoneticPr', 'mergeCells', 'customSheetViews', 'dataConsolidate', 'sortState', 'autoFilter', 'scenarios', 'protectedRanges', 'sheetProtection', 'sheetCalcPr', 'sheetData'].map((t) => root.kids.findLastIndex((k) => k.tag === t)).reduce((x, y) => Math.max(x, y), -1); root.kids.splice(after + 1, 0, p); }
    const was = attr(p, 'orientation') ?? 'portrait'; setA(p, 'orientation', e.fitPage); setA(p, 'scale', null); setA(p, 'fitToWidth', '1'); setA(p, 'fitToHeight', '0');
    return { where: `${s.name}, page setup`, before: `Prints ${was}, columns may run onto a second page`, after: `Prints ${e.fitPage}, all columns on one page`, why: e.why };
  }
  editSheet(e) {
    const s = this.sheets.find((x) => x.name === e.sheet); if (!s) throw new Error('there is no sheet with this name.');
    if (e.rename) return this.renameSheet(s, e);
    if (e.fitPage) { if (!['landscape', 'portrait'].includes(e.fitPage)) throw new Error('"fitPage" must be landscape or portrait.'); return this.fitPage(s, e); }
    if (e.freeze) {
      const at = split(e.freeze); let v = child(child(s.root, 'sheetViews'), 'sheetView');
      if (!v) { v = leaf('sheetView', ' workbookViewId="0"'); s.root.kids = s.root.kids.filter((k) => k.tag !== 'sheetViews'); const i = s.root.kids.findIndex((k) => k.tag && !['sheetPr', 'dimension'].includes(k.tag)); s.root.kids.splice(i, 0, { tag: 'sheetViews', open: '<sheetViews>', kids: [v] }); } openUp(v);
      v.kids = [leaf('pane', `${at.c > 1 ? ` xSplit="${at.c - 1}"` : ''}${at.r > 1 ? ` ySplit="${at.r - 1}"` : ''} topLeftCell="${e.freeze}" activePane="${at.c > 1 && at.r > 1 ? 'bottomRight' : at.r > 1 ? 'bottomLeft' : 'topRight'}" state="frozen"`), ...v.kids.filter((k) => k.tag && !['pane', 'selection'].includes(k.tag))];
      return { where: s.name, before: s.frozen ? 'Other rows or columns frozen' : 'Headings scroll away', after: `Rows and columns above and left of ${e.freeze} stay in view`, why: e.why };
    }
    if (e.width) {
      let cols = child(s.root, 'cols'); if (!cols) { cols = { tag: 'cols', open: '<cols>', kids: [] }; s.root.kids.splice(s.root.kids.indexOf(s.data), 0, cols); }
      const each = cols.kids.filter((k) => k.tag === 'col').flatMap((k) => { const lo = +attr(k, 'min'), hi = +attr(k, 'max'), cut = Object.keys(e.width).map(colNo).filter((n) => n >= lo && n <= hi).sort((x, y) => x - y), out = []; let at = lo; for (const n of cut) { if (n > at) out.push([at, n - 1, k]); out.push([n, n, k]); at = n + 1; } if (at <= hi) out.push([at, hi, k]); return out.map(([p, q, src]) => { const x = { ...src }; setA(x, 'min', p); setA(x, 'max', q); return x; }); });
      for (const [l, w] of Object.entries(e.width)) { const n = colNo(l); let x = each.find((k) => +attr(k, 'min') === n); if (!x) { x = leaf('col', ` min="${n}" max="${n}"`); each.push(x); } setA(x, 'width', w); setA(x, 'customWidth', '1'); }
      cols.kids = each.sort((x, y) => attr(x, 'min') - attr(y, 'min')); openUp(cols);
      return { where: s.name, before: 'Column widths', after: Object.entries(e.width).map(([l, w]) => `${l}: ${w}`).join(', '), why: e.why };
    }
    throw new Error('nothing to do: give "rename", "freeze", "width" or "fitPage".');
  }
  renameSheet(s, e) {
    const to = e.rename; if (to.length > 31 || /[\\/?*[\]:]/.test(to) || this.sheets.some((x) => x !== s && x.name.toLowerCase() === to.toLowerCase())) throw new Error('that sheet name is not allowed or already used.');
    if (this.names(/pivotCacheDefinition/).length || this.formulas().some((f) => /INDIRECT/i.test(f))) throw new Error('pivot tables or INDIRECT may use the old name; rename it in Excel.');
    const from = s.name, q = (n) => (/^[A-Za-z_][\w.]*$/.test(n) && !/^[A-Z]{1,3}\d+$/i.test(n) ? n : `'${n.replace(/'/g, "''")}'`), esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`("(?:[^"]|"")*")|'${esc(from.replace(/'/g, "''"))}'!|(?<![\\w.'\\]])${esc(from)}!`, 'g');
    for (const part of this.names(/^xl\/(?:.+\/)?(?:workbook|worksheets\/[^/]+|charts\/[^/]+|tables\/[^/]+)\.xml$/)) for (const n of walk(this.tree(part))) {
      if (/^(f|c:f|definedName|formula|formula1|formula2|xm:f|calculatedColumnFormula)$/.test(n.tag)) { const t = textOf(n), u = t.replace(re, (m, str) => str ?? `${q(to)}!`); if (u !== t) n.kids = [{ raw: encode(u) }]; }
      if (n.tag === 'hyperlink' && attr(n, 'location')) setA(n, 'location', attr(n, 'location').replace(re, () => `${q(to)}!`));
    }
    setA(s.node, 'name', to); return { where: 'Sheet name', before: from, after: to, why: e.why };
  }
}

const isDate = (f) => /[dy]|mmm|hh/i.test((f ?? '').replace(/"[^"]*"|\[[^\]]*\]/g, '')) && f !== 'General';
export function sheetIssues(d) {
  const out = [], add = (t, l, n = 8) => { if (l.length) out.push(`${t}: ${l.slice(0, n).join('; ')}${l.length > n ? `; and ${l.length - n} more` : ''}`); };
  const all = d.sheets.flatMap((s) => [...s.cells.values()].map((c) => ({ s, ...c, at: `${s.name}!${c.ref}` }))), form = all.filter((c) => c.formula !== undefined), typed = all.filter((c) => c.formula === undefined && typeof c.value === 'number');
  add('Error values', all.filter((c) => c.type === 'e').map((c) => `${c.at} ${c.value}`));
  if (!form.length && typed.length > 15) out.push(`All ${typed.length} numbers are typed in. There is not one formula, so nothing updates when an input changes.`);
  const OK = new Set(['0', '1', '2', '4', '7', '12', '24', '52', '60', '100', '360', '365', '1000', '100000', '1000000', '10000000']);
  add('Numbers buried inside formulas (they belong in a labelled input cell)', form.filter((c) => { const f = mapRefs(c.formula, () => 'X').replace(/"[^"]*"|'[^']*'!/g, ''); return [...f.matchAll(/(?<=[*/+\-^]\s*)\d+(?:\.\d+)?%?(?![\w.])|(?<![\w.\[])\d+(?:\.\d+)?%?(?=\s*[*/+\-^])/g)].some((m) => !OK.has(m[0])); }).map((c) => `${c.at} =${c.formula.slice(0, 50)}`));
  const odd = [];
  for (const s of d.sheets) for (const c of s.cells.values()) {
    if (c.formula === undefined && typeof c.value !== 'number') continue;
    for (const [dr, dc, way] of [[0, 1, 'row'], [1, 0, 'column']]) {
      const a = s.cells.get(colName(c.c - dc) + (c.r - dr)), b = s.cells.get(colName(c.c + dc) + (c.r + dr)); if (c.c - dc < 1 || !a?.formula || !b?.formula) continue;
      const ra = relative(a.formula, a); if (ra !== relative(b.formula, b)) continue;
      if (c.formula === undefined) { odd.push(`${s.name}!${c.ref} is a typed ${c.value} between formulas in its ${way}`); break; } if (relative(c.formula, c) !== ra) { odd.push(`${s.name}!${c.ref} =${c.formula.slice(0, 40)} breaks the pattern of its ${way}`); break; }
    }
  }
  add('Pattern breaks', odd);
  const totals = [], wrong = [];
  for (const s of d.sheets) for (const c of s.cells.values()) if (c.formula === undefined && typeof c.value === 'number') {
    const TOTAL = /\b(sub)?total\b|\bsum\b/i, near = (dr, dc) => { for (let k = 1, r = c.r - dr, q = c.c - dc; k < 40 && r > 0 && q > 0; k++, r -= dr, q -= dc) { const x = s.cells.get(colName(q) + r); if (typeof x?.value === 'string') return x.value; } return ''; };
    const run = (dr, dc) => { const l = []; for (let r = c.r - dr, q = c.c - dc; r > 0 && q > 0; r -= dr, q -= dc) { const x = s.cells.get(colName(q) + r); if (typeof x?.value !== 'number') break; l.push(x.value); } return l; };
    const side = near(0, 1), top = near(1, 0), across = !TOTAL.test(side) && TOTAL.test(top); if (!across && !TOTAL.test(side)) continue;
    const lab = across ? `${side}, ${top}` : side, up = run(across ? 0 : 1, across ? 1 : 0); if (up.length < 2 || isDate(c.style.format)) continue; const sum = up.reduce((x, y) => x + y, 0); (Math.abs(sum - c.value) > Math.max(0.01, Math.abs(sum) * 1e-6) ? wrong : totals).push(Math.abs(sum - c.value) > 0.01 ? `${s.name}!${c.ref} "${lab}" says ${c.value}, but the cells ${across ? 'to its left' : 'above'} add up to ${+sum.toFixed(2)}` : `${s.name}!${c.ref}`);
  }
  add('Totals that do not match their cells (ask the user which is right)', wrong); add('Totals typed as numbers, not formulas', totals);
  add('Numbers stored as text (Excel will not add them up)', all.filter((c) => c.formula === undefined && typeof c.value === 'string' && /^\s*[₹$€£]?\s?-?\d[\d,]*(\.\d+)?\s?%?\s*$/.test(c.value) && !/^0\d/.test(c.value) && !/^(19|20)\d\d$/.test(c.value.trim())).map((c) => `${c.at} "${c.value}"`));
  add('Long decimals with no number format', all.filter((c) => typeof c.value === 'number' && c.style.format === 'General' && /\.\d{3,}/.test(String(c.value))).map((c) => `${c.at} ${c.value}`));
  add('Hidden parts the client can unhide', d.sheets.flatMap((s) => [s.state !== 'visible' && `sheet "${s.name}"`, s.hiddenRows.length && `${s.name}: ${s.hiddenRows.length} rows`, s.cols.some((c) => c.hidden) && `${s.name}: columns ${s.cols.filter((c) => c.hidden).map((c) => colName(c.min) + (c.max > c.min ? `-${colName(Math.min(c.max, 16384))}` : '')).join(', ')}`].filter(Boolean)));
  if (d.names(/^xl\/externalLinks\/externalLink\d+\.xml$/).length) out.push('Links to other workbooks, which will break or show a warning on the client\'s computer');
  add('Default sheet names', d.sheets.filter((s) => /^(sheet|tabelle|feuil)\s?\d+$/i.test(s.name)).map((s) => `"${s.name}"`));
  const wide = (s, c) => s.cols.find((k) => c >= k.min && c <= k.max)?.width ?? 8.43;
  add('Columns too narrow, so numbers may show as ####', [...new Set(all.filter((c) => typeof c.value === 'number' && Math.round(Math.abs(c.value)).toString().length * (/#,#/.test(c.style.format) ? 1.33 : 1) + (/0\.00/.test(c.style.format) ? 3 : 0) + (/[₹$€£]/.test(c.style.format) ? 1 : 0) > wide(c.s, c.c) + 0.5 && !isDate(c.style.format)).map((c) => `${c.s.name}!${colName(c.c)}`))]);
  add('Long tables whose headings scroll away', d.sheets.filter((s) => !s.frozen && new Set([...s.cells.values()].map((c) => c.r)).size > 30).map((s) => s.name));
  add('Many merged cells (they break sorting and filtering)', d.sheets.filter((s) => s.merged > 5).map((s) => `${s.name}: ${s.merged}`));
  const fills = new Set(all.map((c) => c.style.fill).filter(Boolean)); if (fills.size > 6) out.push(`${fills.size} different background colours`);
  if (form.length > 10 && typed.length > 5) { const f = new Set(form.map((c) => c.style.color)), t = new Set(typed.map((c) => c.style.color)); if (f.size === 1 && t.size === 1 && [...f][0] === [...t][0] && new Set([...form, ...typed].map((c) => c.style.fill)).size <= 1) out.push('Typed inputs and formulas look the same, so nobody can see which cells are safe to change'); }
  const none = (c) => !c || (c.formula === undefined && (c.value === undefined || c.value === '')), blank = [], idle = []; // headed columns with nothing under them, and rows where nothing happened
  for (const s of d.sheets) {
    const rows = new Map(); for (const c of s.cells.values()) if (!none(c)) (rows.get(c.r) ?? rows.set(c.r, []).get(c.r)).push(c);
    for (const [r, head] of rows) {
      const names = head.filter((c) => typeof c.value === 'string' && c.formula === undefined), figures = (k) => (rows.get(k) ?? []).filter((c) => typeof c.value === 'number' || c.formula !== undefined);
      if (names.length < 4 || names.length < head.length || figures(r + 1).length < 3) continue; let end = r + 1; while (rows.has(end + 1)) end++;
      for (const h of names) { let empty = true; for (let k = r + 1; k <= end; k++) if (!none(s.cells.get(colName(h.c) + k))) empty = false; if (empty) blank.push(`${s.name}!${h.ref} "${h.value}"`); }
      for (let k = r + 1; k <= end; k++) { const f = figures(k); if (f.length >= 3 && f.every((c) => c.value === 0 || /^(n\.?\/?a\.?|-|)$/i.test(String(c.value ?? '')))) idle.push(`${s.name}, row ${k}`); }
    }
  }
  add('Columns with a heading and nothing under it', blank); add('Rows where every figure is zero', idle);
  add('Dates stored in a form that Google Sheets leaves blank (retype them as ordinary dates)', all.filter((c) => c.type === 'd').map((c) => c.at), 4);
  for (const c of d.charts()) for (const i of chartIssues(c)) out.push(`${c.id}: ${i}`);
  return out;
}

export function compareSheets(A, B) {
  const lost = [], look = [], val = (c) => (c?.formula !== undefined ? `=${c.formula}` : c?.value);
  if (A.sheets.length !== B.sheets.length) lost.push(`sheets: ${A.sheets.length} in the original, ${B.sheets.length} in the copy`);
  let text = 0; A.sheets.forEach((s, i) => { const t = B.sheets[i]; if (!t) return; if (s.name !== t.name) look.push(`sheet "${s.name}" is now "${t.name}"`); for (const ref of new Set([...s.cells.keys(), ...t.cells.keys()])) { const a = s.cells.get(ref), b = t.cells.get(ref), x = val(a), y = val(b); if (x === y) continue; if (typeof (a?.value ?? '') === 'string' && a?.formula === undefined && typeof (b?.value ?? '') === 'string' && b?.formula === undefined) { text++; continue; } if (a?.formula !== undefined && b?.formula !== undefined && s.name !== t.name) { look.push(`${t.name}!${ref}: ${x} -> ${y}`); continue; } lost.push(`${t.name}!${ref}: ${x ?? '(empty)'} -> ${y ?? '(empty)'}  (number or formula changed; needs the user's approval)`); } });
  return { lost, look, text };
}
