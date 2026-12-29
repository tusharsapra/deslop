// Turns a file into blocks of text: { id, kind, text, level }.
// kind: heading, para, bullet, numbered, table, quote, caption, label, code, toc
import fs from 'node:fs';
import path from 'node:path';
import { Docx } from './docx-core.mjs';
import { Pptx, deckIssues } from './pptx-core.mjs';
import { Xlsx, sheetIssues } from './xlsx-core.mjs';
import { chartIssues } from './chart.mjs';
import { decode } from './xml.mjs';

export function openOffice(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.docx') return new Docx(file);
  if (ext === '.pptx') return new Pptx(file);
  if (ext === '.xlsx') return new Xlsx(file);
  throw new Error(`${ext || 'This file'} cannot be opened here. It takes .docx, .pptx and .xlsx.${['.doc', '.ppt', '.xls'].includes(ext) ? ' Save the file in the newer format first.' : ''}`);
}

export function extract(file) {
  const ext = path.extname(file).toLowerCase();
  if (['.docx', '.pptx', '.xlsx'].includes(ext)) return fromOffice(openOffice(file), ext.slice(1));
  if (['.html', '.htm', '.svg'].includes(ext)) return fromHtml(fs.readFileSync(file, 'utf8'), ext === '.svg');
  if (['.jsx', '.tsx', '.vue', '.svelte', '.astro', '.php', '.js', '.ts'].includes(ext)) return fromCode(fs.readFileSync(file, 'utf8'));
  if (['.srt', '.vtt'].includes(ext)) return fromCaptions(fs.readFileSync(file, 'utf8'));
  if (['.txt', '.md', '.markdown', ''].includes(ext)) return { format: ext === '.txt' ? 'text' : 'markdown', blocks: fromText(fs.readFileSync(file, 'utf8')), counts: {} };
  throw new Error(`${ext} files cannot be read by this script. It reads .txt, .md, .docx, .pptx, .xlsx, .html, .svg, .srt, .vtt and website source files. For pictures and video use look.mjs.`);
}

export function fromText(raw) {
  const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'), blocks = [];
  let cur = null, code = false;
  const add = (kind, text, i, level = 0) => { cur = { id: `line ${i + 1}`, kind, text, level }; blocks.push(cur); };
  let i = 0;
  if (lines[0] === '---') { const e = lines.indexOf('---', 1); if (e > 0) i = e + 1; }
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(```|~~~)/.test(l)) { code = !code; cur = null; continue; }
    if (code) { add('code', l, i); cur = null; continue; }
    if (!l.trim() || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { cur = null; continue; }
    let m;
    if ((m = l.match(/^\s{0,3}(#{1,6})\s+(.*?)#*\s*$/))) { add('heading', m[2].trim(), i, m[1].length); cur = null; } else if ((m = l.match(/^\s*(?:[-*•▪◦●]|[\u2705\u2714]\uFE0F?)\s+(.*)$/u))) add('bullet', m[1], i);
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) add('numbered', m[1], i);
    else if (/^\s*\|.*\|\s*$/.test(l)) { if (!/^[\s|:\-]+$/.test(l)) add('table', l.split('|').map((x) => x.trim()).filter(Boolean).join(' | '), i); cur = null; } else if ((m = l.match(/^\s*>\s?(.*)$/))) add('quote', m[1], i);
    else if (cur && cur.kind !== 'heading') cur.text += (/[.!?:]["”’)*]*$/.test(cur.text) ? '\n' : ' ') + l.trim();
    else add('para', l.trim(), i);
  }
  return blocks;
}

function fromOffice(d, format) {
  const tidy = (t) => t.replace(/\{\{(tab|br)\}\}/g, ' ').replace(/\{\{\w+\}\}/g, '');
  const NAME = { docx: 'paragraph', pptx: 'slide text' }, charts = d.charts();
  const blocks = d.sheets
    ? d.sheets.flatMap((s) => [...s.cells.values()].filter((c) => typeof c.value === 'string' && c.formula === undefined && c.type !== 'e').map((c) => ({ id: `${s.name}!${c.ref}`, kind: c.value.split(/\s+/).length > 14 ? 'para' : 'table', level: 0, text: c.value })))
    : d.paras.filter((p) => p.kind !== 'toc').map((p) => ({ id: `${NAME[format]} ${p.id}`, level: p.level, box: p.box, kind: p.kind === 'note' ? 'para' : p.cell && p.kind === 'para' ? 'table' : p.kind, text: tidy(p.text) }));
  for (const c of charts) for (const [what, text] of [['heading', c.title], ...c.axes.map((a) => [`${a.kind} axis name`, a.title])]) if (text) blocks.push({ id: `${c.id} ${what}`, kind: 'label', level: 0, text });
  const issues = d.sheets ? sheetIssues(d) : d.slides ? deckIssues(d) : charts.flatMap((c) => chartIssues(c).map((i) => `${c.id}: ${i}`));
  return { format, file: d, issues, blocks: blocks.filter((b) => b.text.trim()), counts: d.counts(), properties: d.properties(), links: d.linkTargets() };
}

// Website source files: text between tags, plus sentences held in quotes. Rendering the page (page.mjs) is more reliable.
function fromCode(raw) {
  const s = raw.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$|^\s*import\b.*$/gm, (m) => m.replace(/[^\n]/g, ' '));
  const d = fromHtml(s.replace(/=>/g, '= ').replace(/\{\s*(["'`])((?:(?!\1)[^\\{}])*)\1\s*\}/g, '$2'), false), had = new Set(d.blocks.map((b) => b.text));
  for (const m of s.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) { const t = m[2].replace(/\\(.)/g, '$1').trim(); if (/^\p{Lu}[^<>{};=]*\s[^<>{};=]*\s[^<>{};=]*$/u.test(t) && !had.has(t)) d.blocks.push({ id: `line ${s.slice(0, m.index).split('\n').length}`, kind: 'para', level: 0, text: t }); }
  d.blocks = d.blocks.filter((b) => !/[{}]|=>|&&|\bconst\b/.test(b.text)).sort((a, b) => +a.id.slice(5) - +b.id.slice(5));
  return { ...d, format: 'code' };
}
function fromCaptions(raw) {
  const blocks = [];
  for (const cue of raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) { const l = cue.split('\n'), i = l.findIndex((x) => x.includes('-->')); if (i < 0) continue; const text = l.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim(); if (text) blocks.push({ id: l[i].split('-->')[0].trim(), kind: 'para', level: 0, text }); }
  return { format: 'captions', blocks, counts: { captions: blocks.length } };
}

function fromHtml(raw, svg) {
  const blocks = [], links = [...raw.matchAll(/\bhref\s*=\s*["']([^"'#][^"']*)["']/gi)].map((m) => decode(m[1]));
  const line = (at) => raw.slice(0, at).split('\n').length;
  const s = raw.replace(/<!--[\s\S]*?-->|<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, ' '));
  const plain = (h) => decode(h.replace(/<(b|strong)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**').replace(/<br\s*\/?>|<\/tspan>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const counts = { images: (s.match(/<(img|image|picture)\b/gi) || []).length, tables: (s.match(/<table\b/gi) || []).length, links: links.length };
  if (svg) {
    for (const m of s.matchAll(/<(text|title|desc)\b[^>]*>([\s\S]*?)<\/\1>/gi)) { const t = plain(m[2]); if (t) blocks.push({ id: `line ${line(m.index)}`, kind: 'label', text: t, level: 0 }); }
    return { format: 'svg', blocks, counts, links };
  }
  const KIND = { h: 'heading', li: 'bullet', td: 'table', th: 'table', blockquote: 'quote', figcaption: 'caption', caption: 'caption', text: 'label' };
  const re = /<(title|h[1-6]|p|li|td|th|blockquote|figcaption|caption|button|label|summary|dt|dd|text)\b[^>]*>((?:(?!<(?:h[1-6]|p|li|td|th|ul|ol|table|div|section)\b)[\s\S])*?)(?=<\/\1>|<(?:h[1-6]|p|li|td|th|ul|ol|table|div|section)\b)/gi;
  const seen = [];
  for (const m of s.matchAll(re)) { const t = plain(m[2]); seen.push([m.index, m.index + m[0].length]); if (t) blocks.push({ id: `line ${line(m.index)}`, kind: /^h\d/i.test(m[1]) ? 'heading' : KIND[m[1].toLowerCase()] ?? 'para', level: +(m[1].match(/\d/)?.[0] ?? 0), text: t }); }
  // Text sitting directly in div, span or a tags, which the pass above does not cover
  for (const m of s.matchAll(/<(?:div|span|a|section|strong|b|em)\b[^>]*>([^<]*\S[^<]*)</gi)) if (!seen.some(([a, b]) => m.index >= a && m.index < b)) blocks.push({ id: `line ${line(m.index)}`, kind: 'para', level: 0, text: plain(m[1]) });
  for (const m of s.matchAll(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']+)["']/gi)) blocks.push({ id: `line ${line(m.index)}`, kind: 'para', level: 0, text: decode(m[1]) });
  for (const m of s.matchAll(/<img\b[^>]*\balt\s*=\s*["']([^"']+)["']/gi)) blocks.push({ id: `line ${line(m.index)}`, kind: 'caption', level: 0, text: decode(m[1]) });
  blocks.sort((a, b) => +a.id.slice(5) - +b.id.slice(5));
  return { format: 'html', blocks, counts, links };
}
