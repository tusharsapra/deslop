// Reads slides out of a .pptx and rewrites chosen paragraphs, shapes and charts.
import { Package } from './ooxml.mjs';
import { attr, child, encode, walk, setAttr } from './xml.mjs';
import { engine, checkOld } from './runs.mjs';
import { chartIssues } from './chart.mjs';

const { flatten, show, rebuild, setText, SIMPLE } = engine('slide');
const inch = (v) => Math.round((+v / 914400) * 100) / 100;

export class Pptx extends Package {
  constructor(file) {
    super(file, 'ppt/presentation.xml');
    const pres = 'ppt/presentation.xml'; this.pres = this.tree(pres).kids.find((k) => k.tag);
    const rel = this.rels(pres), size = child(this.pres, 'p:sldSz');
    this.size = { w: inch(attr(size, 'cx') ?? 12192000), h: inch(attr(size, 'cy') ?? 6858000) };
    this.slides = (child(this.pres, 'p:sldIdLst')?.kids ?? []).filter((k) => k.tag === 'p:sldId').map((node, i) => this.readSlide(i + 1, rel.get(attr(node, 'r:id'))?.target, node)).filter(Boolean);
    this.paras = this.slides.flatMap((s) => [...s.shapes.flatMap((x) => x.paras), ...s.notes]);
    this.byId = new Map(this.paras.map((p) => [p.id, p]));
    this.shapeById = new Map(this.slides.flatMap((s) => s.shapes).map((x) => [x.id, x]));
  }

  readSlide(no, part, node) {
    const t = part && this.tree(part); if (!t) return null;
    const rel = this.rels(part), root = t.kids.find((k) => k.tag), layout = [...rel.values()].find((r) => r.type === 'slideLayout')?.target, notes = [...rel.values()].find((r) => r.type === 'notesSlide')?.target;
    const s = { no, part, node, notesPart: notes, hidden: attr(root, 'show') === '0', layout: attr(child(this.tree(layout)?.kids.find((k) => k.tag), 'p:cSld'), 'name') ?? '', shapes: [], notes: [] };
    let n = 0;
    const visit = (parent, group) => {
      for (const k of parent.kids ?? []) {
        if (k.tag === 'mc:AlternateContent') { const c = child(k, 'mc:Choice'); if (c) visit(c, group); continue; }
        if (k.tag === 'p:grpSp') { visit(k, true); continue; }
        if (!['p:sp', 'p:pic', 'p:graphicFrame', 'p:cxnSp'].includes(k.tag)) continue;
        s.shapes.push(this.readShape(k, parent, `${no}.${++n}`, s, rel, group));
      }
    };
    visit(child(child(root, 'p:cSld'), 'p:spTree'));
    if (notes && this.tree(notes)) { let i = 0; for (const sp of walk(this.tree(notes))) if (sp.tag === 'p:sp' && [...walk(sp)].some((x) => x.tag === 'p:ph' && attr(x, 'type') === 'body')) for (const p of child(sp, 'p:txBody')?.kids ?? []) if (p.tag === 'a:p') s.notes.push(this.para(p, child(sp, 'p:txBody'), `${no}.notes.${++i}`, { slide: s, kind: 'note' })); }
    const ph = s.shapes.find((x) => /^(title|ctrTitle)$/.test(x.ph ?? '') && x.text.trim());
    const guess = ph ?? s.shapes.filter((x) => x.kind === 'text' && x.text.trim() && x.text.split(/\s+/).length <= 25 && (x.box?.y ?? 0) < this.size.h * 0.55).sort((a, b) => b.pt - a.pt || (a.box?.y ?? 0) - (b.box?.y ?? 0))[0];
    s.title = guess?.text.replace(/\*\*/g, '').replace(/\{\{br\}\}/g, ' ').trim() ?? ''; s.titleShape = guess; s.realTitle = !!ph;
    for (const p of guess?.paras ?? []) { p.kind = 'heading'; p.level = 1; }
    return s;
  }

  readShape(k, parent, id, slide, rel, group) {
    const nv = k.kids.find((x) => /^p:nv/.test(x.tag ?? '')), c = child(nv, 'p:cNvPr'), ph = child(child(nv, 'p:nvPr'), 'p:ph'), sp = child(k, 'p:spPr');
    const xf = child(sp, 'a:xfrm') ?? child(k, 'p:xfrm'), off = child(xf, 'a:off'), ext = child(xf, 'a:ext');
    const x = { id, node: k, parent, slide, group, name: attr(c, 'name') ?? '', alt: attr(c, 'descr') ?? '', ph: ph ? attr(ph, 'type') ?? 'body' : undefined, geom: attr(child(sp, 'a:prstGeom'), 'prst'), fill: attr(child(child(sp, 'a:solidFill'), 'a:srgbClr'), 'val'), gradient: !!child(sp, 'a:gradFill'), paras: [], pt: 0 };
    if (off && ext) x.box = { x: inch(attr(off, 'x')), y: inch(attr(off, 'y')), w: inch(attr(ext, 'cx')), h: inch(attr(ext, 'cy')) };
    const add = (body, base, kind) => { let i = 0; for (const p of body?.kids ?? []) if (p.tag === 'a:p') { i++; x.paras.push(this.para(p, body, base(i), { slide, shape: x, kind })); } };
    if (k.tag === 'p:pic') x.kind = 'picture';
    else if (k.tag === 'p:cxnSp') x.kind = 'line';
    else if (k.tag === 'p:graphicFrame') {
      const all = [...walk(k)], tbl = all.find((y) => y.tag === 'a:tbl'), ch = all.find((y) => y.tag === 'c:chart');
      if (tbl) { x.kind = 'table'; tbl.kids.filter((y) => y.tag === 'a:tr').forEach((tr, r) => tr.kids.filter((y) => y.tag === 'a:tc').forEach((tc, q) => add(child(tc, 'a:txBody'), (i) => `${id}.r${r + 1}c${q + 1}${i > 1 ? `.${i}` : ''}`, 'table'))); } else if (ch) { x.kind = 'chart'; x.chart = rel.get(attr(ch, 'r:id'))?.target?.split('/').pop().replace('.xml', ''); } else x.kind = 'diagram';
    } else { x.kind = 'text'; add(child(k, 'p:txBody'), (i) => `${id}.${i}`); if (!x.paras.some((p) => p.text.trim())) x.kind = x.ph ? 'empty placeholder' : 'shape'; }
    x.text = x.paras.map((p) => p.text).filter((y) => y.trim()).join('\n'); x.pt = Math.max(0, ...x.paras.map((p) => p.pt));
    return x;
  }

  para(node, body, id, ctx) {
    const pPr = child(node, 'a:pPr'), items = flatten(node), ph = ctx.shape?.ph, bu = pPr?.kids.find((k) => /^a:bu(Char|AutoNum|None|Blip)$/.test(k.tag ?? ''))?.tag;
    const inherits = ph && !/^(title|ctrTitle|subTitle|dt|ftr|sldNum)$/.test(ph);
    const kind = ctx.kind ?? (bu === 'a:buAutoNum' ? 'numbered' : bu === 'a:buNone' ? 'para' : bu || inherits ? 'bullet' : 'para');
    const sizes = [...walk(node)].filter((x) => x.tag === 'a:rPr').map((x) => +attr(x, 'sz') / 100).filter(Boolean);
    return { ...ctx, id, node, body, items, kind, level: +(attr(pPr, 'lvl') ?? 0), text: show(items), pt: Math.max(0, ...sizes), minPt: sizes.length ? Math.min(...sizes) : 0, spaced: [...walk(node)].some((x) => x.tag === 'a:rPr' && +attr(x, 'spc') >= 100), fonts: [...walk(node)].filter((x) => x.tag === 'a:latin').map((x) => attr(x, 'typeface')) };
  }

  counts() {
    const all = this.slides.flatMap((s) => s.shapes), n = (k) => all.filter((x) => x.kind === k).length;
    return { slides: this.slides.length, pictures: n('picture'), charts: n('chart'), tables: n('table'), diagrams: n('diagram'), 'slides with notes': this.slides.filter((s) => s.notes.some((p) => p.text.trim())).length };
  }

  applyOne(e) {
    if (e.slide !== undefined) return this.editSlide(e);
    if (e.shape !== undefined) return this.editShape(e);
    const p = this.byId.get(String(e.id));
    if (!p) throw new Error('there is no paragraph with this number.');
    if (p.done) throw new Error('it is edited twice; put both changes in one edit.');
    checkOld(e, p.text);
    if (e.text === undefined && !e.delete && e.bullet === undefined && !e.after) throw new Error('nothing to do: give "text", "delete", "bullet" or "after".');
    p.done = true; const before = p.text, where = this.where(p);
    if (e.delete) {
      const objs = p.items.filter((x) => x.obj && !SIMPLE.has(x.obj)); if (objs.length && !e.force) throw new Error('it holds a field or object; add "force": true only if that should go too.');
      if (p.body.kids.filter((k) => k.tag === 'a:p').length === 1) p.node.kids = p.node.kids.filter((k) => ['a:pPr', 'a:endParaRPr'].includes(k.tag)); else p.body.kids = p.body.kids.filter((k) => k !== p.node);
      return { where, before, after: null, why: e.why };
    }
    if (e.text !== undefined) setText(p.node, p.items, e.text, undefined, e.bold === false);
    if (e.bullet === false) {
      let pPr = child(p.node, 'a:pPr'); if (!pPr) { pPr = { tag: 'a:pPr', open: '<a:pPr>', kids: [] }; p.node.kids.unshift(pPr); }
      const tail = pPr.kids.filter((k) => /^a:(tabLst|defRPr|extLst)$/.test(k.tag ?? '')), front = pPr.kids.filter((k) => k.tag && !/^a:bu/.test(k.tag) && !tail.includes(k));
      pPr.self = false; pPr.open = pPr.open.replace(/\s*\/>$/, '>'); pPr.kids = [...front, { tag: 'a:buNone', open: '<a:buNone/>', self: true, kids: [] }, ...tail]; setAttr(pPr, 'marL', '0'); setAttr(pPr, 'indent', '0');
    }
    if (e.after?.length) {
      const base = p.items.find((x) => x.ch !== undefined && !x.fmt.link)?.fmt.rPr, pPr = child(p.node, 'a:pPr'), at = p.body.kids.indexOf(p.node);
      p.body.kids.splice(at + 1, 0, ...e.after.map((t) => ({ tag: 'a:p', open: '<a:p>', kids: [...(pPr ? [pPr] : []), ...rebuild([], t, base)] })));
    }
    return { where, before, after: [e.text ?? before, ...(e.after ?? [])].join('\n\n'), why: e.why, note: e.bullet === false ? 'bullet removed' : '' };
  }

  editShape(e) {
    const x = this.shapeById.get(String(e.shape)); if (!x) throw new Error('there is no shape with this number.');
    const where = `Slide ${x.slide.no}, ${x.kind} "${x.name}"`;
    if (e.alt !== undefined) { setAttr(child(x.node.kids.find((k) => /^p:nv/.test(k.tag ?? '')), 'p:cNvPr'), 'descr', e.alt); return { where: `${where}, description for screen readers`, before: x.alt || '(none)', after: e.alt, why: e.why }; }
    if (!e.delete) throw new Error('nothing to do: give "delete" or "alt".');
    if (x.text.trim()) checkOld(e, x.text.split('\n')[0]);
    if (['picture', 'chart', 'table', 'diagram'].includes(x.kind) && !e.force) throw new Error(`it is a ${x.kind}; add "force": true only if that should go.`);
    x.parent.kids = x.parent.kids.filter((k) => k !== x.node);
    return { where, before: x.text || `${x.geom ?? x.kind}${x.fill ? `, colour #${x.fill}` : ''}`, after: null, why: e.why };
  }

  editSlide(e) {
    const s = this.slides.find((x) => x.no === +e.slide), list = child(this.pres, 'p:sldIdLst'); if (!s) throw new Error('there is no slide with this number.');
    if (e.moveTo) {
      const ids = list.kids.filter((k) => k.tag === 'p:sldId' && k !== s.node); ids.splice(e.moveTo - 1, 0, s.node); list.kids = [...ids, ...list.kids.filter((k) => k.tag && k.tag !== 'p:sldId')];
      return { where: `Slide ${s.no}, "${s.title}"`, before: `Position ${s.no}`, after: `Moved to position ${e.moveTo}`, why: e.why };
    }
    if (!e.delete) throw new Error('nothing to do: give "delete" or "moveTo".');
    checkOld(e, s.title);
    const heavy = s.shapes.filter((x) => ['picture', 'chart', 'table'].includes(x.kind)); if (heavy.length && !e.force) throw new Error(`it holds ${heavy.map((x) => x.kind).join(', ')}; add "force": true only if that should go too.`);
    const linked = this.slides.find((o) => o !== s && [...this.rels(o.part).values()].some((r) => r.target === s.part)); if (linked) throw new Error(`slide ${linked.no} links to it.`);
    list.kids = list.kids.filter((k) => k !== s.node); const num = attr(s.node, 'id'), rid = attr(s.node, 'r:id');
    const drop = (n) => { if (n.kids) { n.kids = n.kids.filter((k) => !(k.tag === 'p14:sldId' && attr(k, 'id') === num)); n.kids.forEach(drop); } }; drop(this.pres);
    const rels = this.tree('ppt/_rels/presentation.xml.rels').kids.find((k) => k.tag); rels.kids = rels.kids.filter((k) => attr(k, 'Id') !== rid);
    for (const part of [s.part, s.notesPart].filter(Boolean)) { this.removePart(part); this.removePart(part.replace(/([^/]+)$/, '_rels/$1.rels')); }
    return { where: `Slide ${s.no}`, before: [s.title, ...s.shapes.filter((x) => x !== s.titleShape && x.text.trim()).map((x) => x.text)].join('\n\n'), after: null, why: e.why };
  }
  where(p) { return `Slide ${p.slide.no}${p.kind === 'heading' ? ', title' : p.slide.title ? ` ("${p.slide.title.slice(0, 60)}")` : ''}${p.kind === 'note' ? ', speaker notes' : p.kind === 'table' ? ', table' : ''}`; }
}

// Signs that show in the deck itself, beyond its wording
export function deckIssues(d) {
  const out = [], S = d.slides, body = S.filter((s) => s.no > 1), wc = (t) => (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || []).length, on = (l) => l.slice(0, 8).map((s) => s.no ?? s).join(', ') + (l.length > 8 ? '...' : '');
  const VERB = /\b(is|are|was|were|be|has|have|had|can|will|must|should|needs?|rose|rises?|fell|falls?|grew|grows?|doubled|halved|leads?|led|cuts?|beats?|costs?|saves?|saved|drives?|drove|makes?|made|takes?|took|wins?|won|loses?|lost|gives?|gets?|keeps?|adds?|stops?|starts?|pays?|works?|shows?|means?|let|lets|move|build|use|reduce|increase|launch|choose|fix|open|switch|hire|expand|enter)\b|\d/i;
  const topic = body.filter((s) => s.title && s.title.split(/\s+/).length <= 6 && !VERB.test(s.title)); if (topic.length > 1) out.push(`${topic.length} of ${body.length} titles name a topic and make no point: ${topic.slice(0, 6).map((s) => `${s.no} "${s.title}"`).join(', ')}`);
  const none = S.filter((s) => !s.title); if (none.length) out.push(`No title found on slide ${on(none)}`);
  const fake = S.filter((s) => s.title && !s.realTitle); if (fake.length) out.push(`Titles on slide ${on(fake)} are plain text boxes, not title placeholders, so the outline view and screen readers miss them. Tell the user; only PowerPoint can convert them safely.`);
  const seen = {}; for (const s of S) if (s.title) (seen[s.title.toLowerCase()] ??= []).push(s.no); for (const [t, l] of Object.entries(seen)) if (l.length > 1) out.push(`Same title "${t}" on slides ${l.join(', ')}`);
  const stock = S.filter((s) => /^(agenda|outline|table of contents|overview|introduction|deep dive|key (takeaways|insights|findings|benefits)|conclusion|summary|next steps|thank you.*|questions\??|q ?& ?a|any questions\??|why (choose )?us\??|our (approach|solution|vision|mission))[!.?]*$/i.test(s.title)); if (stock.length > 1) out.push(`Stock slides: ${stock.map((s) => `${s.no} "${s.title}"`).join(', ')}`);
  const words = S.map((s) => wc(s.shapes.map((x) => x.text).join(' '))), full = S.filter((s, i) => words[i] > 100); if (full.length) out.push(`Too much text (over 100 words) on slide ${on(full)}`);
  const bl = body.map((s) => s.shapes.flatMap((x) => x.paras).filter((p) => (p.kind === 'bullet' || p.kind === 'numbered') && p.text.trim()).length).filter((n) => n > 1); if (bl.length >= 4 && Math.max(...bl.map((n) => bl.filter((m) => m === n).length)) / bl.length >= 0.7) out.push(`Most slides have exactly ${bl.sort((a, b) => bl.filter((m) => m === b).length - bl.filter((m) => m === a).length)[0]} bullets; let the content set the number`);
  const all = S.flatMap((s) => s.shapes), thin = all.filter((x) => x.kind === 'shape' && x.box && ((x.box.w <= 0.15 && x.box.h >= 0.3) || (x.box.h <= 0.1 && x.box.w >= 0.5))); if (thin.length >= 4) out.push(`${thin.length} thin coloured bars used as decoration: ${thin.slice(0, 8).map((x) => x.id).join(', ')}`);
  const cards = S.filter((s) => { const m = {}; for (const x of s.shapes) if (/^(round|rect)/i.test(x.geom ?? '') && x.box && x.box.w > 1 && x.box.h > 0.8) { const k = `${x.box.w.toFixed(1)}x${x.box.h.toFixed(1)}`; m[k] = (m[k] ?? 0) + 1; } return Object.values(m).some((n) => n >= 3); }); if (cards.length >= 2) out.push(`Rows of identical cards on slide ${on(cards)}`);
  const caps = S.filter((s) => s.shapes.some((x) => x !== s.titleShape && x.kind === 'text' && /\p{L}{3}/u.test(x.text) && !/\p{Ll}/u.test(x.text) && wc(x.text) <= 6 && (x.pt <= 14 || x.paras.some((p) => p.spaced)) && s.titleShape?.box && x.box && x.box.y < s.titleShape.box.y)); if (caps.length >= 2) out.push(`Small capitals label above the title on slide ${on(caps)}`);
  const tiny = S.filter((s) => s.shapes.some((x) => (x.box?.y ?? 0) < d.size.h * 0.88 && x.paras.some((p) => p.minPt && p.minPt < 11 && wc(p.text) > 3))); if (tiny.length) out.push(`Text under 11 pt on slide ${on(tiny)}`);
  const fonts = [...new Set(S.flatMap((s) => s.shapes.flatMap((x) => x.paras.flatMap((p) => p.fonts))).filter((f) => f && !f.startsWith('+')))]; if (fonts.length > 3) out.push(`${fonts.length} fonts: ${fonts.slice(0, 8).join(', ')}`);
  const off = all.filter((x) => x.box && !x.group && x.kind !== 'line' && (x.box.x < -0.05 || x.box.y < -0.05 || x.box.x + x.box.w > d.size.w + 0.05 || x.box.y + x.box.h > d.size.h + 0.05) && x.text.trim()); if (off.length) out.push(`Text runs off the slide: ${off.slice(0, 6).map((x) => x.id).join(', ')}`);
  const over = []; for (const s of S) { const t = s.shapes.filter((x) => x.box && !x.group && ['text', 'chart', 'table', 'picture'].includes(x.kind)); for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const a = t[i].box, b = t[j].box, w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), small = Math.min(a.w * a.h, b.w * b.h); if (w > 0.1 && h > 0.1 && w * h > 0.15 * small && w * h < 0.9 * small) over.push(`${t[i].id} and ${t[j].id}`); } } if (over.length) out.push(`May overlap (look at the slide): ${over.slice(0, 6).join('; ')}`);
  const ph = all.filter((x) => x.kind === 'empty placeholder' && !/^(dt|ftr|sldNum)$/.test(x.ph)); if (ph.length) out.push(`Empty placeholders ("Click to add text"): ${ph.slice(0, 8).map((x) => x.id).join(', ')}`);
  const alt = all.filter((x) => (x.kind === 'picture' || x.kind === 'chart') && !x.alt.trim()); if (alt.length) out.push(`No description for screen readers: ${alt.slice(0, 8).map((x) => `${x.id} (${x.kind})`).join(', ')}`);
  const nums = S.filter((s) => s.no > 1 && s.shapes.some((x) => x.kind === 'text' && /\d+(\.\d+)?\s?(%|x\b|bn|billion|m\b|million|crore|lakh)/i.test(x.text)) && !s.shapes.some((x) => /\b(source|sources|note|based on|n ?=)\b/i.test(x.text))); if (nums.length) out.push(`Figures without a source line on slide ${on(nums)}`);
  if (S.some((s) => s.hidden)) out.push(`Hidden slides: ${on(S.filter((s) => s.hidden))}`);
  const map = new Map(all.filter((x) => x.chart).map((x) => [x.chart, x])); for (const c of d.charts()) for (const i of chartIssues(c)) out.push(`${c.id}${map.get(c.id) ? ` on slide ${map.get(c.id).slide.no}` : ''}: ${i}`);
  return out;
}
