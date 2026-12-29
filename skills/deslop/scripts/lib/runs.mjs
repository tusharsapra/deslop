// Rewrites the text of one paragraph while its fonts, links, notes and other objects stay as they are.
// Word and PowerPoint store text in the same way with different tag names, so both use this file.
import { attr, child, encode, textOf } from './xml.mjs';

const SIMPLE = new Set(['tab', 'br']);
const onOff = (v) => v !== undefined && !/^(0|false|off|none)$/i.test(v);
const TOKEN = /\{\{\w+\}\}|\s+|[\p{L}\p{N}'’]+|[^\s]/gu;

const WORD = {
  run: 'w:r', rPr: 'w:rPr', t: 'w:t', tOpen: '<w:t xml:space="preserve">', pPr: 'w:pPr', last: null,
  wrappers: new Set(['w:hyperlink', 'w:ins', 'w:smartTag', 'w:customXml', 'w:moveTo']),
  silent: new Set(['w:bookmarkStart', 'w:bookmarkEnd', 'w:commentRangeStart', 'w:commentRangeEnd', 'w:permStart', 'w:permEnd']),
  drop: new Set(['w:proofErr', 'w:lastRenderedPageBreak']),
  obj: { 'w:tab': 'tab', 'w:br': 'br', 'w:cr': 'br', 'w:drawing': 'image', 'w:pict': 'image', 'w:object': 'object', 'mc:AlternateContent': 'image', 'w:footnoteReference': 'note', 'w:endnoteReference': 'note', 'w:footnoteRef': 'note', 'w:endnoteRef': 'note', 'w:commentReference': 'comment', 'w:fldChar': 'field', 'w:instrText': 'field', 'w:sym': 'symbol', 'w:noBreakHyphen': 'hyphen', 'w:del': 'deleted', 'w:moveFrom': 'deleted', 'w:sdt': 'field', 'w:fldSimple': 'field' },
  isBold: (rPr) => { const b = child(rPr, 'w:b'); return !!b && onOff(attr(b, 'w:val') ?? '1'); },
  link: () => undefined,
  bold(rPr, on) {
    const rest = (rPr?.kids ?? []).filter((x) => x.tag !== 'w:b' && x.tag !== 'w:bCs');
    const b = on ? [{ tag: 'w:b', open: '<w:b/>', self: true, kids: [] }] : [];
    const at = rest.findIndex((x) => x.tag && !['w:rStyle', 'w:rFonts'].includes(x.tag)); // the file format fixes this order
    const kids = at < 0 ? [...rest, ...b] : [...rest.slice(0, at), ...b, ...rest.slice(at)];
    return kids.length ? { tag: 'w:rPr', open: '<w:rPr>', kids } : undefined;
  },
  make: (kind) => ({ tag: `w:${kind}`, open: `<w:${kind}/>`, self: true, kids: [] }),
};
const SLIDE = {
  run: 'a:r', rPr: 'a:rPr', t: 'a:t', tOpen: '<a:t>', pPr: 'a:pPr', last: 'a:endParaRPr',
  wrappers: new Set(), silent: new Set(), drop: new Set(),
  obj: { 'a:br': 'br', 'a:fld': 'field', 'mc:AlternateContent': 'object' },
  isBold: (rPr) => onOff(attr(rPr, 'b')),
  link: (rPr) => attr(child(rPr, 'a:hlinkClick'), 'r:id'),
  bold(rPr, on) {
    const open = (rPr?.open ?? '<a:rPr/>').replace(/\s+b\s*=\s*("[^"]*"|'[^']*')/, '');
    return { tag: 'a:rPr', self: rPr?.self ?? true, kids: rPr?.kids ?? [], open: open.replace(/^<a:rPr/, `<a:rPr b="${on ? 1 : 0}"`) };
  },
  make: (kind) => (kind === 'br' ? { tag: 'a:br', open: '<a:br/>', self: true, kids: [] } : null),
};

export function engine(kind) {
  const D = kind === 'slide' ? SLIDE : WORD;

  function flatten(p) {
    const items = [];
    const go = (kids, wrap) => {
      for (const k of kids) {
        if (!k.tag || k.tag === D.pPr || k.tag === D.last || D.drop.has(k.tag)) continue;
        if (D.silent.has(k.tag)) items.push({ silent: true, node: k, fmt: { wrap } });
        else if (D.wrappers.has(k.tag)) go(k.kids, [...wrap, k]);
        else if (k.tag === D.run) {
          const rPr = child(k, D.rPr), fmt = { rPr, wrap, link: D.link(rPr) };
          for (const c of k.kids) {
            if (!c.tag || c.tag === D.rPr || D.drop.has(c.tag)) continue;
            if (c.tag === D.t) for (const ch of textOf(c)) items.push({ ch, fmt });
            else items.push({ obj: D.obj[c.tag] ?? 'object', node: c, fmt });
          }
        } else items.push({ obj: D.obj[k.tag] ?? 'object', node: k, block: true, fmt: { wrap, rPr: child(k, D.rPr) } });
      }
    };
    go(p.kids, []);
    return number(items);
  }
  // Give each fixed object a name such as {{image1}}; neighbouring field codes count as one object.
  function number(items) {
    const n = {}; let last = null;
    for (const it of items) {
      if (it.silent) continue;
      if (!it.obj) { last = null; continue; }
      if (SIMPLE.has(it.obj)) { it.label = `{{${it.obj}}}`; last = null; continue; }
      if (it.obj === 'field' && last?.obj === 'field') { it.label = last.label; it.joined = true; } else it.label = `{{${it.obj}${(n[it.obj] = (n[it.obj] ?? 0) + 1)}}}`;
      last = it;
    }
    return items;
  }
  function show(items) {
    let s = '', bold = false;
    for (const it of items) {
      if (it.silent || it.joined) continue;
      const b = it.ch !== undefined && (it.ch.trim() ? D.isBold(it.fmt.rPr) : bold);
      if (it.ch !== undefined && b !== bold) { s = b ? `${s}**` : s.replace(/\s*$/, (w) => `**${w}`); bold = b; }
      s += it.ch === undefined ? it.label : it.ch === '*' ? '\\*' : it.ch;
    }
    return bold ? s.replace(/\s*$/, (w) => `**${w}`) : s;
  }

  function tokensOf(text) { // "**" switches bold on and off, "\*" is a real asterisk
    const out = []; let bold = false;
    for (const part of text.split(/(\*\*|\\\*)/)) {
      if (part === '**') { bold = !bold; continue; }
      if (part === '\\*') { out.push({ s: '*', bold }); continue; }
      for (const m of part.match(TOKEN) ?? []) out.push({ s: m, bold });
    }
    if (bold) throw new Error('"text" has an unclosed ** marker.');
    return out;
  }
  function oldTokens(items) {
    const out = []; let cur = null, silent = [];
    const cls = (c) => (/\s/.test(c) ? 's' : /[\p{L}\p{N}'’]/u.test(c) ? 'w' : 'p');
    for (const it of items) {
      if (it.silent) { silent.push(it); cur = null; continue; }
      if (it.joined) { out[out.length - 1].items.push(it); continue; }
      if (it.obj) { out.push({ s: it.label, items: [it], silent }); silent = []; cur = null; continue; }
      const c = cls(it.ch), b = c !== 's' && D.isBold(it.fmt.rPr);
      if (cur && c === cur.c && b === cur.b && c !== 'p') { cur.s += it.ch; cur.items.push(it); } else { cur = { s: it.ch, c, b, items: [it], silent }; silent = []; out.push(cur); }
    }
    return { tokens: out, tail: silent };
  }

  // Text that was bold from end to end is a style, so it stays bold unless "plain" is set.
  function rebuild(items, text, baseRPr, plain) {
    const neu = tokensOf(text), { tokens: old, tail } = oldTokens(items), seen = items.filter((x) => x.ch?.trim());
    if (!plain && !text.includes('**') && seen.length && seen.every((x) => D.isBold(x.fmt.rPr))) for (const t of neu) t.bold = true;
    const must = old.filter((t) => /^\{\{/.test(t.s) && !SIMPLE.has(t.s.slice(2, -2))).map((t) => t.s);
    for (const m of must) if (neu.filter((x) => x.s === m).length !== 1) throw new Error(`"text" must keep ${m} exactly once; it stands for a real object in the file.`);
    const n = old.length, m = neu.length, L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = old[i].s === neu[j].s ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const fmtOf = (t) => t?.items[t.items.length - 1].fmt, free = (f) => f && !f.wrap.length && !f.link;
    const same = (x, y) => x && y && x.link === y.link && x.wrap.length === y.wrap.length && x.wrap.every((w, k) => w === y.wrap[k]);
    const out = []; let i = 0, j = 0, dropped = null, prev = null;
    const pushSilent = (t) => { for (const s of t.silent) out.push({ silent: s }); };
    while (i < n || j < m) {
      if (i < n && j < m && old[i].s === neu[j].s) {
        pushSilent(old[i]);
        for (const it of old[i].items) out.push({ it, bold: old[i].c === 's' ? undefined : neu[j].bold });
        prev = old[i]; dropped = null; i++; j++;
      } else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { pushSilent(old[i]); if (!old[i].items[0].obj) dropped ??= old[i]; i++; } else {
        const t = neu[j++];
        if (/^\{\{/.test(t.s)) {
          const simple = t.s.slice(2, -2), node = SIMPLE.has(simple) ? D.make(simple) : null;
          if (!node) throw new Error(old.some((o) => o.s === t.s) ? `keep ${t.s} in the same order as in the original.` : `${t.s} is not in this paragraph.`);
          out.push({ it: { obj: simple, node, block: D === SLIDE, fmt: fmtOf(prev) ?? { wrap: [] } } });
          continue;
        }
        const next = old.slice(i).find((o) => !o.items[0].obj), a = fmtOf(prev && !prev.items[0].obj ? prev : null), b = fmtOf(next);
        let fmt = dropped ? fmtOf(dropped) : same(a, b) ? a : [a, b].find(free) ?? a ?? b;
        fmt ??= { rPr: baseRPr, wrap: [] };
        for (const ch of t.s) out.push({ it: { ch, fmt }, bold: t.bold });
      }
    }
    for (const s of tail) out.push({ silent: s });
    return toRuns(out);
  }

  function toRuns(list) {
    const root = []; let path = [], run = null, key = null, txt = null;
    const cache = new Map();
    const withBold = (rPr, bold) => {
      if (bold === undefined || D.isBold(rPr) === !!bold) return rPr;
      const k = rPr ?? 'none'; if (!cache.has(k)) cache.set(k, D.bold(rPr, bold)); return cache.get(k);
    };
    const place = (wrap) => {
      let k = 0; while (k < path.length && k < wrap.length && path[k].src === wrap[k]) k++;
      if (k < path.length || k < wrap.length) run = null;
      path = path.slice(0, k);
      for (const w of wrap.slice(k)) { const node = { tag: w.tag, open: w.open.replace(/\s*\/>$/, '>'), kids: [] }; (path.at(-1)?.node.kids ?? root).push(node); path.push({ src: w, node }); }
      return path.at(-1)?.node.kids ?? root;
    };
    for (const { it, bold, silent } of list) {
      if (silent) { place(silent.fmt.wrap).push(silent.node); run = null; continue; }
      const into = place(it.fmt.wrap);
      if (it.block) { into.push(it.node); run = null; continue; }
      const rPr = it.ch === undefined ? it.fmt.rPr : withBold(it.fmt.rPr, bold);
      if (!run || key !== rPr) { run = { tag: D.run, open: `<${D.run}>`, kids: rPr ? [rPr] : [] }; key = rPr; txt = null; into.push(run); }
      if (it.ch === undefined) { run.kids.push(it.node); txt = null; } else {
        if (!txt) { txt = { raw: '' }; run.kids.push({ tag: D.t, open: D.tOpen, kids: [txt] }); }
        txt.raw += encode(it.ch);
      }
    }
    return root;
  }

  // Put new text into a paragraph node, keeping its paragraph settings.
  // A second copy of the settings, which some deck-making libraries write, is dropped: only the first is valid.
  function setText(node, items, text, baseRPr, plain) {
    const head = node.kids.filter((k) => k.tag === D.pPr).slice(0, 1), end = node.kids.filter((k) => D.last && k.tag === D.last);
    const runs = rebuild(items, text, baseRPr, plain);
    if (node.self) { node.self = false; node.open = node.open.replace(/\s*\/>$/, '>'); }
    node.kids = [...head, ...runs, ...end];
  }
  return { flatten, show, rebuild, setText, SIMPLE };
}

export const squash = (s) => (s ?? '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
export function checkOld(edit, text) {
  const want = squash(edit.old), have = squash(text);
  if (want === '' ? have !== '' : !(have === want || (want.length >= 15 && have.startsWith(want)))) throw new Error(`"old" does not match. It reads: "${text.slice(0, 120)}"`);
}
