// What Word, PowerPoint and Excel files have in common: a ZIP of XML parts, file properties, links and charts.
import fs from 'node:fs';
import path from 'node:path';
import { readZip, entryData, setEntry, writeZip } from './zip.mjs';
import { parse, write, encode, attr, walk, child, textOf } from './xml.mjs';
import { readChart, editChart } from './chart.mjs';

// Some programs write <x:sheet> where Excel writes <sheet>. Both are valid. The prefix comes off here and goes back on in save().
function plain(t) {
  const root = t.kids.find((k) => k.tag), p = root?.tag.match(/^([\w.-]+):/)?.[1];
  if (!p || !/spreadsheetml\/(2006\/)?main$/.test(attr(root, `xmlns:${p}`) ?? '')) return t;
  t.prefix = p; for (const n of walk(t)) if (n.tag.startsWith(`${p}:`)) { n.tag = n.tag.slice(p.length + 1); n.open = `<${n.open.slice(p.length + 2)}`; } else if (!n.tag.includes(':')) n.bare = true;
  return t;
}
const ROOT = { 'word/document.xml': 'w:document', 'ppt/presentation.xml': 'p:presentation', 'xl/workbook.xml': 'workbook' };

export class Package {
  constructor(file, main) {
    this.file = file; this.trees = {};
    this.entries = readZip(fs.readFileSync(file));
    if (!this.entry(main)) throw new Error(`No ${main} inside: this is not the kind of file its name says.`);
    const top = this.tree(main).kids.find((k) => k.tag)?.tag; if (top !== ROOT[main]) throw new Error(`This file is written in a way the tool cannot read (it starts with <${top}>). Open it in Office, save it as a new file, and use that.`);
  }
  entry(name) { return this.entries.find((e) => e.name === name); }
  tree(name) { const e = this.entry(name); return e ? (this.trees[name] ??= plain(parse(entryData(e).toString('utf8').replace(/^\uFEFF/, '')))) : null; }
  names(re) { return this.entries.map((e) => e.name).filter((n) => re.test(n)); }
  // Relationships of a part: id -> { type, target (full path inside the file, or a web address), external }
  rels(part) {
    const t = this.tree(`${path.posix.dirname(part)}/_rels/${path.posix.basename(part)}.rels`.replace(/^\.\//, '')), m = new Map();
    if (t) for (const n of walk(t)) if (n.tag === 'Relationship') {
      const ext = attr(n, 'TargetMode') === 'External', raw = attr(n, 'Target') ?? '';
      m.set(attr(n, 'Id'), { type: (attr(n, 'Type') ?? '').split('/').pop(), external: ext, target: ext ? raw : raw.startsWith('/') ? raw.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(part), raw)) });
    }
    return m;
  }
  properties() {
    const t = this.tree('docProps/core.xml'), o = {};
    if (t) for (const n of walk(t)) if (/^(dc|cp|dcterms):/.test(n.tag) && !n.kids.some((k) => k.tag) && textOf(n).trim()) o[n.tag.split(':')[1]] = textOf(n).trim();
    return o;
  }
  linkTargets() {
    return this.names(/_rels\/.*\.rels$/).flatMap((n) => [...walk(this.tree(n))])
      .filter((n) => n.tag === 'Relationship' && /\/hyperlink$/.test(attr(n, 'Type') ?? '') && attr(n, 'TargetMode') === 'External').map((n) => attr(n, 'Target'));
  }
  setMeta(e) {
    const TAG = { title: 'dc:title', subject: 'dc:subject', creator: 'dc:creator', description: 'dc:description', keywords: 'cp:keywords', lastModifiedBy: 'cp:lastModifiedBy' };
    const root = this.tree('docProps/core.xml')?.kids.find((k) => k.tag), keys = Object.keys(e.meta), was = [], now = [];
    if (!root || !keys.length || keys.some((k) => !TAG[k])) throw new Error(`only these properties can be set: ${Object.keys(TAG).join(', ')}.`);
    for (const k of keys) {
      let n = child(root, TAG[k]); was.push(`${k}: ${(n && textOf(n)) || '(empty)'}`); now.push(`${k}: ${e.meta[k] || '(empty)'}`);
      if (!n) { n = { tag: TAG[k], kids: [] }; root.kids.push(n); } n.open = `<${TAG[k]}>`; n.self = false; n.kids = [{ raw: encode(e.meta[k]) }];
    }
    return { where: 'File properties', before: was.join('; '), after: now.join('; '), why: e.why };
  }

  charts() { return this.names(/\/charts\/chart\d*\.xml$/).map((n) => ({ id: path.posix.basename(n, '.xml'), part: n, ...readChart(this.tree(n)) })); }
  applyChart(e) {
    const c = this.charts().find((x) => x.id === e.chart); if (!c) throw new Error(`there is no chart called ${e.chart}. Charts: ${this.charts().map((x) => x.id).join(', ') || 'none'}.`);
    const done = editChart(this.tree(c.part), e);
    return { where: `Chart ${c.id}${c.title ? `, "${c.title}"` : ''}`, before: done.map((d) => `${d.what}: ${d.before || 'none'}`).join('\n\n'), after: done.map((d) => `${d.what}: ${d.after}`).join('\n\n'), why: e.why };
  }

  // Runs every edit; nothing is saved unless all of them work.
  apply(edits) {
    const log = [], problems = [];
    for (const [i, e] of edits.entries()) {
      try { log.push(e.meta ? this.setMeta(e) : e.chart ? this.applyChart(e) : this.applyOne(e)); } catch (err) { problems.push(`Edit ${i + 1} (${e.id ?? e.cell ?? e.chart ?? e.shape ?? e.sheet ?? e.slide ?? 'properties'}): ${err.message}`); }
    }
    return { log, problems };
  }
  removePart(name) {
    this.entries = this.entries.filter((e) => e.name !== name); delete this.trees[name];
    const ct = this.tree('[Content_Types].xml')?.kids.find((k) => k.tag); if (ct) ct.kids = ct.kids.filter((k) => attr(k, 'PartName') !== `/${name}`);
  }
  save(out) {
    for (const [name, t] of Object.entries(this.trees)) {
      const e = this.entry(name); if (!e) continue;
      const now = write(t, t.prefix);
      if (now !== entryData(e).toString('utf8').replace(/^\uFEFF/, '')) { parse(now); setEntry(e, now); }
    }
    fs.writeFileSync(out, writeZip(this.entries));
  }
}
