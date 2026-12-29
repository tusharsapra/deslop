// Reads paragraphs out of a .docx and rewrites chosen ones.
import { Package } from './ooxml.mjs';
import { encode, attr, setAttr, child, walk, write } from './xml.mjs';
import { engine, checkOld } from './runs.mjs';

const { flatten, show, rebuild, setText, SIMPLE } = engine('word');
const PTAG = 'w:p';
const find = (n, re) => [...walk(n)].find((x) => re.test(x.tag));
const pictures = (node) => [...walk(node)].filter((x) => x.tag === 'w:drawing' && find(x, /^(pic:pic|c:chart)$/)).map((x) => find(x, /^wp:docPr$/)).filter(Boolean);
const AFTER_SPACING = /^w:(ind|contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)$/;

export class Docx extends Package {
  constructor(file) {
    super(file, 'word/document.xml');
    this.loadStyles();
    this.parts = this.names(/^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/).sort((a, b) => (b.includes('document') - a.includes('document')) || a.localeCompare(b));
    this.paras = this.parts.flatMap((p) => this.listParas(p));
    this.byId = new Map(this.paras.map((p) => [p.id, p]));
  }

  loadStyles() {
    this.styles = new Map(); this.numFmt = new Map();
    const st = this.tree('word/styles.xml'), nu = this.tree('word/numbering.xml');
    if (st) for (const s of walk(st)) if (s.tag === 'w:style') {
      const pPr = child(s, 'w:pPr');
      this.styles.set(attr(s, 'w:styleId'), { id: attr(s, 'w:styleId'), type: attr(s, 'w:type'), name: attr(child(s, 'w:name'), 'w:val') ?? '', base: attr(child(s, 'w:basedOn'), 'w:val'), num: child(pPr, 'w:numPr') });
    }
    if (nu) {
      const abs = new Map();
      for (const a of walk(nu)) if (a.tag === 'w:abstractNum') abs.set(attr(a, 'w:abstractNumId'), Object.fromEntries(a.kids.filter((k) => k.tag === 'w:lvl').map((l) => [attr(l, 'w:ilvl'), attr(child(l, 'w:numFmt'), 'w:val')])));
      for (const n of walk(nu)) if (n.tag === 'w:num') this.numFmt.set(attr(n, 'w:numId'), abs.get(attr(child(n, 'w:abstractNumId'), 'w:val')) ?? {});
    }
  }
  styleChain(id) { const c = []; for (let s = this.styles.get(id); s && c.length < 12; s = this.styles.get(s.base)) c.push(s); return c; }

  describe(p) {
    const pPr = child(p, 'w:pPr'), sid = attr(child(pPr, 'w:pStyle'), 'w:val'), chain = this.styleChain(sid);
    const name = chain[0]?.name ?? '';
    const h = chain.map((s) => s.name.match(/^heading (\d)/i)).find(Boolean);
    const numPr = child(pPr, 'w:numPr') ?? chain.map((s) => s.num).find(Boolean);
    let kind = 'para', level = 0;
    if (h) { kind = 'heading'; level = +h[1]; } else if (/^(title|subtitle)$/i.test(name)) { kind = 'heading'; level = 0; } else if (/^toc /i.test(name)) kind = 'toc';
    else if (/quote/i.test(name)) kind = 'quote'; else if (/caption/i.test(name)) kind = 'caption';
    else if (numPr) {
      const id = attr(child(numPr, 'w:numId'), 'w:val'), lv = attr(child(numPr, 'w:ilvl'), 'w:val') ?? '0';
      if (id !== '0') { const f = this.numFmt.get(id)?.[lv]; kind = f && f !== 'bullet' ? 'numbered' : 'bullet'; level = +lv; }
    } else if (/^list/i.test(name)) kind = /number/i.test(name) ? 'numbered' : 'bullet';
    return { style: name, kind, level };
  }

  listParas(part) {
    const root = this.tree(part), out = [], short = part.replace(/^word\/|\.xml$/g, '');
    let i = 0, table = 0;
    const visit = (n, ctx) => {
      for (const k of n.kids ?? []) {
        if (!k.tag) continue;
        if (k.tag === 'w:del' || k.tag === 'w:moveFrom') continue;
        if (k.tag === 'mc:AlternateContent') { // text boxes are stored twice; keep the two in step
          const a = child(k, 'mc:Choice'), b = child(k, 'mc:Fallback');
          const from = out.length;
          if (a) visit(a, { ...ctx, box: true });
          const mine = out.slice(from), twin = b ? [...walk(b)].filter((x) => x.tag === PTAG) : [];
          if (mine.length && twin.length === mine.length) mine.forEach((p, j) => { p.twin = twin[j]; });
          else if (!mine.length && b) visit(b, { ...ctx, box: true });
          continue;
        }
        if (k.tag === 'w:tbl') { const t = ++table; let r = 0; for (const row of k.kids.filter((x) => x.tag === 'w:tr')) { r++; let c = 0; for (const cell of row.kids.filter((x) => x.tag === 'w:tc')) { c++; visit(cell, { ...ctx, cell: `table ${t}, row ${r}, column ${c}` }); } } continue; }
        if (k.tag === PTAG) {
          i++;
          const p = { id: short === 'document' ? String(i) : `${short}:${i}`, node: k, parent: n, ...ctx, ...this.describe(k) };
          p.items = flatten(k); p.text = show(p.items); out.push(p);
        }
        visit(k, ctx);
      }
    };
    visit(root, {});
    return out;
  }

  counts() {
    const c = { images: 0, tables: 0, notes: 0, links: 0, comments: 0, tracked: 0, charts: this.names(/\/charts\/chart\d*\.xml$/).length };
    for (const part of this.parts) for (const n of walk(this.tree(part))) {
      if (n.tag === 'w:drawing' || n.tag === 'w:pict') c.images++; else if (n.tag === 'w:tbl') c.tables++; else if (/^w:(foot|end)noteReference$/.test(n.tag)) c.notes++;
      else if (n.tag === 'w:hyperlink') c.links++; else if (n.tag === 'w:commentReference') c.comments++; else if (/^w:(ins|del|moveFrom|moveTo)$/.test(n.tag)) c.tracked++;
    }
    return c;
  }
  applyOne(e) {
    const p = this.byId.get(String(e.id));
    if (!p) throw new Error('there is no paragraph with this number.');
    if (p.done) throw new Error('it is edited twice; put both changes in one edit.');
    checkOld(e, p.text);
    if (e.text === undefined && !e.delete && e.list === undefined && !e.style && !e.after && e.alt === undefined) throw new Error('nothing to do: give "text", "delete", "list", "style", "alt" or "after".');
    const before = p.text, where = this.where(p), alts = e.alt === undefined ? [] : [].concat(e.alt), pics = pictures(p.node);
    if (alts.length && alts.length !== pics.length) throw new Error(`"alt" has ${alts.length} description(s) but the paragraph has ${pics.length} picture(s).`);
    p.done = true;
    if (e.delete) { this.remove(p, e); return { where, before, after: null, why: e.why }; }
    const old = pics.map((x) => attr(x, 'descr') || 'none'); alts.forEach((t, i) => setAttr(pics[i], 'descr', t));
    if (alts.length && e.text === undefined && !e.after && !e.style && e.list === undefined) return { where: `${where}, picture description for screen readers`, before: old.join('\n\n'), after: alts.join('\n\n'), why: e.why };
    for (const node of [p.node, p.twin].filter(Boolean)) {
      const items = node === p.node ? p.items : flatten(node);
      if (e.list === false) this.plain(node, p);
      if (e.style) this.setStyle(node, e.style);
      if (e.text !== undefined) setText(node, items, e.text, undefined, e.bold === false || e.style !== undefined);
      if (e.after?.length) {
        const at = this.parentOf(p, node); const idx = at.kids.indexOf(node);
        const base = items.find((x) => x.ch !== undefined && !x.fmt.wrap.length)?.fmt.rPr ?? items.find((x) => x.ch !== undefined)?.fmt.rPr;
        at.kids.splice(idx + 1, 0, ...e.after.map((t) => this.clone(node, t, base)));
      }
    }
    return { where, before, after: [e.text ?? before, ...(e.after ?? [])].join('\n\n'), why: e.why, note: [e.list === false && 'bullet turned into a normal paragraph', e.style && `style set to ${e.style}`].filter(Boolean).join('; ') };
  }
  parentOf(p, node) {
    if (node === p.node) return p.parent;
    for (const part of this.parts) for (const n of walk(this.tree(part))) if (n.kids?.includes(node)) return n;
    throw new Error('could not place the new paragraph.');
  }
  clone(node, text, rPr) {
    const pPr = child(node, 'w:pPr');
    const kids = pPr ? [{ ...pPr, kids: pPr.kids.filter((k) => k.tag !== 'w:sectPr') }] : [];
    return { tag: PTAG, open: '<w:p>', kids: [...kids, ...rebuild([], text, rPr)] };
  }
  remove(p, e) {
    const keep = p.items.filter((x) => x.silent).map((x) => x.node);
    if (child(child(p.node, 'w:pPr'), 'w:sectPr')) throw new Error('it holds a section break, so empty it with "text": "" and do not delete it.');
    const objs = p.items.filter((x) => x.obj && !SIMPLE.has(x.obj)).map((x) => x.obj);
    if (objs.length && !e.force) throw new Error(`it holds ${[...new Set(objs)].join(', ')}; add "force": true only if that should go too.`);
    for (const node of [p.node, p.twin].filter(Boolean)) {
      const par = this.parentOf(p, node), i = par.kids.indexOf(node);
      const paras = par.kids.filter((k) => k.tag === PTAG).length;
      if (paras === 1 && /^w:(tc|txbxContent|footnote|endnote|hdr|ftr)$/.test(par.tag)) node.kids = node.kids.filter((k) => k.tag === 'w:pPr');
      else par.kids.splice(i, 1, ...(node === p.node ? keep : []));
    }
  }
  // The space above and below that most ordinary paragraphs in this document use
  bodySpacing() {
    if (this.space === undefined) {
      const n = new Map(); for (const p of this.paras) if (p.kind === 'para' && !p.cell && !p.box && !p.id.includes(':') && p.text.length > 60) { const s = child(child(p.node, 'w:pPr'), 'w:spacing'), k = s ? write(s) : ''; n.set(k, (n.get(k) ?? 0) + 1); }
      this.space = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    }
    return this.space;
  }
  isList(node) { const pPr = child(node, 'w:pPr'); return !!pPr && (!!child(pPr, 'w:numPr') || this.styleChain(attr(child(pPr, 'w:pStyle'), 'w:val')).some((s) => s.num || /^list/i.test(s.name))); }
  plain(node, p) {
    const pPr = child(node, 'w:pPr'); if (!pPr) return;
    const sid = attr(child(pPr, 'w:pStyle'), 'w:val');
    const listStyle = this.styleChain(sid).some((s) => s.num || /^list/i.test(s.name));
    pPr.kids = pPr.kids.filter((k) => !['w:numPr', 'w:ind', 'w:contextualSpacing'].includes(k.tag) && !(listStyle && k.tag === 'w:pStyle'));
    const body = this.bodySpacing(); if (body === null || p.cell || p.box || p.id.includes(':')) return;
    const kids = this.parentOf(p, node).kids, prev = kids.slice(0, kids.indexOf(node)).reverse().find((k) => k.tag), sp = { tag: 'w:spacing', open: body || '<w:spacing/>', self: true, kids: [] };
    if (prev?.tag === PTAG && this.isList(prev) && !(+attr(sp, 'w:before') >= 120)) setAttr(sp, 'w:before', '120');
    pPr.kids = pPr.kids.filter((k) => k.tag !== 'w:spacing'); if (sp.open === '<w:spacing/>') return;
    const at = pPr.kids.findIndex((k) => AFTER_SPACING.test(k.tag ?? '')); pPr.kids.splice(at < 0 ? pPr.kids.length : at, 0, sp);
  }
  descriptions(p) { return pictures(p.node).map((x) => attr(x, 'descr') || 'none'); }
  setStyle(node, name) {
    const s = [...this.styles.values()].find((x) => x.type !== 'character' && (x.name.toLowerCase() === name.toLowerCase() || x.id === name));
    if (!s) throw new Error(`the document has no style called "${name}". It has: ${[...this.styles.values()].filter((x) => x.type === 'paragraph').map((x) => x.name).slice(0, 25).join(', ')}.`);
    let pPr = child(node, 'w:pPr');
    if (!pPr) { pPr = { tag: 'w:pPr', open: '<w:pPr>', kids: [] }; node.kids.unshift(pPr); }
    if (pPr.self) { pPr.self = false; pPr.open = '<w:pPr>'; }
    pPr.kids = [{ tag: 'w:pStyle', open: `<w:pStyle w:val="${encode(s.id)}"/>`, self: true, kids: [] }, ...pPr.kids.filter((k) => k.tag !== 'w:pStyle')];
  }
  where(p) {
    const i = this.paras.indexOf(p); let h = '';
    if (!p.id.includes(':')) for (let j = p.kind === 'heading' ? -1 : i; j >= 0; j--) if (this.paras[j].kind === 'heading') { h = this.paras[j].text.replace(/\*\*/g, ''); break; }
    const part = p.id.includes(':') ? p.id.split(':')[0].replace(/\d+$/, '') : '';
    return [part, p.kind === 'heading' ? 'heading' : h && `under "${h}"`, p.cell, p.box && 'text box', `paragraph ${p.id}`].filter(Boolean).join(', ');
  }
}
