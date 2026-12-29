// Small XML tree that writes back exactly what it read, apart from the nodes that were changed.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
export const encode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Node: { tag, open, kids, self } for elements, { raw } for text, comments and declarations.
export function parse(xml) {
  const root = { tag: '#root', kids: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|[^<]+/g;
  let m, at = 0;
  while ((m = re.exec(xml))) {
    if (m.index !== at) throw new Error(`Unreadable XML near position ${at}.`);
    at = re.lastIndex;
    const top = stack[stack.length - 1];
    if (m[1]) {
      if (top.tag !== m[1]) throw new Error(`Unbalanced XML: expected </${top.tag}>, found </${m[1]}>.`);
      stack.pop();
    } else if (m[2]) {
      const n = { tag: m[2], open: m[0], kids: [], self: !!m[4] };
      top.kids.push(n);
      if (!n.self) stack.push(n);
    } else top.kids.push({ raw: m[0] });
  }
  if (at !== xml.length || stack.length !== 1) throw new Error('Unbalanced XML.');
  return root;
}

// p: a prefix to put back on every tag that has none (see plain() in ooxml.mjs)
export function write(n, p) {
  if (n.raw !== undefined) return n.raw;
  const inner = n.kids.map((k) => write(k, p)).join('');
  if (n.tag === '#root') return inner;
  const add = typeof p === 'string' && !n.bare && !n.tag.includes(':'), tag = add ? `${p}:${n.tag}` : n.tag, open = add ? `<${p}:${n.open.slice(1)}` : n.open;
  if (n.self && !n.kids.length) return open;
  return `${n.self ? open.replace(/\s*\/>$/, '>') : open}${inner}</${tag}>`;
}

export const attr = (n, name) => {
  const m = n?.open?.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
  return m ? decode(m[1] ?? m[2]) : undefined;
};
export const setAttr = (n, name, value) => { const v = ` ${name}="${encode(value).replace(/"/g, '&quot;')}"`, re = new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*')`); n.open = re.test(n.open) ? n.open.replace(re, () => v) : n.open.replace(/\s*(\/?>)$/, (m, e) => v + e); };
export const child = (n, tag) => n?.kids?.find((k) => k.tag === tag);
export function* walk(n) { for (const k of n.kids ?? []) if (k.tag) { yield k; yield* walk(k); } }
export const textOf = (n) => (n.raw !== undefined ? decode(n.raw) : (n.kids ?? []).map(textOf).join(''));
