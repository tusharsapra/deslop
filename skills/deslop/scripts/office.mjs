// Read a Word, PowerPoint or Excel file as numbered text, or apply a list of edits to a copy of it.
//   node office.mjs read  <file.docx|pptx|xlsx> [--all] [--sheet <name>]
//   node office.mjs apply <file> <edits.json> <copy> [--changes <list.md>] [--overwrite]
import fs from 'node:fs';
import path from 'node:path';
import { openOffice } from './lib/extract.mjs';
import { describeChart } from './lib/chart.mjs';

const [cmd, ...rest] = process.argv.slice(2), VALUES = ['--changes', '--sheet'];
const flag = (n) => rest.includes(n), opt = (n) => { const i = rest.indexOf(n); return i < 0 ? undefined : rest[i + 1]; };
const pos = rest.filter((a, i) => !a.startsWith('--') && !VALUES.includes(rest[i - 1]));
const stop = (m) => { console.error(m); process.exit(2); };

try {
  if (cmd === 'read' && pos[0]) read(pos[0]);
  else if (cmd === 'apply' && pos.length === 3) apply(...pos);
  else stop('Usage: office.mjs read <file> [--all] [--sheet <name>]  |  office.mjs apply <file> <edits.json> <copy> [--changes <list.md>] [--overwrite]');
} catch (e) { stop(e.code === 'ENOENT' ? `File not found: ${e.path}` : e.message); }

function read(file) {
  const d = openOffice(file), c = d.counts();
  console.log(`File properties: ${Object.entries(d.properties()).map(([k, v]) => `${k}=${v}`).join('; ') || 'none'}`);
  console.log(`Contains: ${Object.entries(c).map(([k, v]) => `${v} ${k}`).join(', ')}`);
  if (c.tracked) console.log('Warning: the file has tracked changes. Ask the user whether to accept them first; text marked as deleted is not shown here.');
  if (d.sheets) return sheets(d);
  console.log('Markers: ** is bold, {{...}} is a real object in the file and must be kept.');
  if (d.slides) slides(d); else paragraphs(d);
  for (const x of d.charts()) console.log(`\n[${x.id}] ${describeChart(x)}`);
}
function paragraphs(d) {
  let part = '';
  for (const p of d.paras) {
    if (!p.text.trim()) continue;
    const here = p.id.includes(':') ? p.id.split(':')[0] : '';
    if (here !== part) { console.log(`\n== ${here}`); part = here; }
    const tag = [p.kind === 'para' ? p.style && p.style !== 'Normal' && p.style : p.kind === 'heading' ? p.style : p.level ? `${p.kind} level ${p.level + 1}` : p.kind, p.cell, p.box && 'text box'].filter(Boolean).join('; ');
    const alt = d.descriptions(p); console.log(`[${p.id}]${tag ? ` (${tag})` : ''} ${p.text}${alt.length ? ` (picture description: ${alt.map((x) => `"${x}"`).join(', ')})` : ''}`);
  }
}
function slides(d) {
  console.log(`Slide size ${d.size.w} x ${d.size.h} in. Shape positions are left, top, width x height.`);
  for (const s of d.slides) {
    console.log(`\n== Slide ${s.no}${s.hidden ? ' (hidden)' : ''}, layout "${s.layout}"`);
    for (const x of s.shapes) {
      const b = x.box ? ` at ${x.box.x}, ${x.box.y}, ${x.box.w} x ${x.box.h}` : '', has = x.paras.some((p) => p.text.trim());
      console.log(`[${x.id}] ${x.ph && x.kind === 'text' ? `${x.ph} ` : ''}${x.kind}${x.kind === 'shape' ? ` ${x.geom ?? ''}${x.fill ? ` #${x.fill}` : ''}` : ''}${x.chart ? ` ${x.chart}` : ''}${b}${['picture', 'chart'].includes(x.kind) ? `, description "${x.alt || 'none'}"` : ''}${x.pt ? `, ${x.pt} pt` : ''}`);
      if (has) for (const p of x.paras) if (p.text.trim()) console.log(`    [${p.id}]${['para', 'table'].includes(p.kind) ? '' : ` (${p.kind === 'heading' ? 'title' : p.level ? `${p.kind} level ${p.level + 1}` : p.kind})`} ${p.text}`);
    }
    for (const p of s.notes) if (p.text.trim()) console.log(`    [${p.id}] (speaker note) ${p.text}`);
  }
}
function sheets(d) {
  const only = opt('--sheet'), max = flag('--all') || only ? Infinity : 60;
  for (const s of d.sheets) {
    if (only && s.name !== only) continue;
    const rows = new Map(); for (const c of s.cells.values()) (rows.get(c.r) ?? rows.set(c.r, []).get(c.r)).push(c);
    console.log(`\n== ${s.name}${s.state !== 'visible' ? ` (${s.state})` : ''}: ${rows.size} rows with content`);
    let n = 0;
    for (const [, l] of [...rows].sort((a, b) => a[0] - b[0])) {
      if (++n > max) { console.log(`... ${rows.size - max} more rows (use --sheet "${s.name}" or --all)`); break; }
      console.log(l.map((c) => `[${c.ref}] ${c.formula !== undefined ? `=${c.formula} -> ${c.value ?? '(not calculated)'}` : typeof c.value === 'string' ? `"${c.value}"` : c.value}${typeof c.value === 'number' && c.style.format !== 'General' ? ` {${c.style.format}}` : ''}`).join(' | '));
    }
  }
  for (const x of d.charts()) console.log(`\n[${x.id}] ${describeChart(x)}`);
}

function apply(file, editsFile, out) {
  if (path.resolve(file).toLowerCase() === path.resolve(out).toLowerCase()) stop('The copy must have a different name. The original is never changed.');
  if (path.extname(file).toLowerCase() !== path.extname(out).toLowerCase()) stop('The copy must be the same kind of file as the original.');
  if (fs.existsSync(out) && !flag('--overwrite')) stop(`${out} already exists. Use another name, or --overwrite if it is an earlier copy made by this tool.`);
  const spec = JSON.parse(fs.readFileSync(editsFile, 'utf8').replace(/^\uFEFF/, ''));
  const edits = Array.isArray(spec) ? spec : spec.edits ?? [];
  const noWhy = edits.filter((e) => !e.why).length; if (noWhy) stop(`${noWhy} edit(s) have no "why". The change list needs a reason for each.`);
  const d = openOffice(file), { log, problems } = d.apply(edits);
  if (problems.length) stop(`Nothing was saved. Fix these edits first:\n- ${problems.join('\n- ')}`);
  d.save(out); openOffice(out); // reading it back proves the file is intact
  console.log(`Saved ${out} with ${log.length} changes.`);
  const list = opt('--changes'); if (!list) return;
  const q = spec.questions ?? [], t = (s) => String(s).replace(/\{\{(tab|br)\}\}/g, ' ').replace(/\n+/g, '\n>\n> ');
  // Three or more edits with the same reason become one entry
  const groups = []; for (const l of log) { const g = groups.find((x) => x[0].why === l.why); if (g && log.filter((x) => x.why === l.why).length > 2) g.push(l); else groups.push([l]); }
  const line = (x) => t(x).replace(/\n>\n> |\n/g, ' / ').slice(0, 220), entry = (g, i) => (g.length === 1
    ? [`### ${i + 1}. ${cap(g[0].where)}`, '', '**Before**', '', `> ${t(g[0].before) || '(empty)'}`, '', '**After**', '', g[0].after === null ? '> Removed.' : `> ${t(g[0].after) || '(empty)'}`, '', `**Why:** ${g[0].why}${g[0].note ? ` (${g[0].note})` : ''}`, '']
    : [`### ${i + 1}. In ${g.length} places`, '', `**Why:** ${g[0].why}`, '', ...g.map((l) => `- ${cap(l.where)}: ${line(l.before) || '(empty)'} → ${l.after === null ? '**removed**' : line(l.after) || '(empty)'}`), '']);
  const cap = (x) => x[0].toUpperCase() + x.slice(1);
  const md = [`# Changes to ${path.basename(file)}`, '', `Clean copy: ${path.basename(out)}. The original file has not been changed.`, '',
    ...(q.length ? ['## Needs your answer', '', ...q.map((x, i) => `${i + 1}. ${x}`), ''] : []),
    `## What changed (${log.length})`, '',
    ...groups.flatMap(entry)];
  fs.writeFileSync(list, md.join('\n'), 'utf8'); console.log(`Saved ${list}.`);
}
