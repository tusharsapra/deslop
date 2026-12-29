// Reads, checks and repairs real (editable) charts in Word, PowerPoint and Excel files.
import { attr, child, encode, walk, textOf } from './xml.mjs';

const val = (n, tag) => attr(child(n, tag), 'val');
const kidsOf = (n, tag) => (n?.kids ?? []).filter((k) => k.tag === tag);
const rich = (n) => (n ? [...walk(n)].filter((x) => x.tag === 'a:t' || x.tag === 'c:v').map(textOf).join('') : '');
const points = (n) => { const c = [...walk(n ?? { kids: [] })].filter((x) => x.tag === 'c:pt'); return c.sort((a, b) => attr(a, 'idx') - attr(b, 'idx')).map((p) => textOf(child(p, 'c:v') ?? { kids: [] })); };
const TYPES = { 'c:barChart': 'bar', 'c:bar3DChart': 'bar 3D', 'c:lineChart': 'line', 'c:line3DChart': 'line 3D', 'c:pieChart': 'pie', 'c:pie3DChart': 'pie 3D', 'c:doughnutChart': 'doughnut', 'c:areaChart': 'area', 'c:area3DChart': 'area 3D', 'c:scatterChart': 'scatter', 'c:bubbleChart': 'bubble', 'c:radarChart': 'radar', 'c:stockChart': 'stock', 'c:surfaceChart': 'surface', 'c:ofPieChart': 'pie of pie' };
const AXES = ['c:catAx', 'c:dateAx', 'c:valAx', 'c:serAx'];
const chartOf = (tree) => child(tree.kids.find((k) => k.tag === 'c:chartSpace'), 'c:chart');
const shown = (n, tag) => { const c = child(n, tag); return !!c && attr(c, 'val') !== '0'; };

export function readChart(tree) {
  const c = chartOf(tree), plot = child(c, 'c:plotArea'); if (!plot) return { types: [], series: [], axes: [] };
  const groups = plot.kids.filter((k) => TYPES[k.tag]);
  const series = groups.flatMap((g) => kidsOf(g, 'c:ser').map((s) => ({ name: rich(child(s, 'c:tx')), cats: points(child(s, 'c:cat') ?? child(s, 'c:xVal')), vals: points(child(s, 'c:val') ?? child(s, 'c:yVal')).map(Number) })));
  const lab = [...groups, ...groups.flatMap((g) => kidsOf(g, 'c:ser'))].map((x) => child(x, 'c:dLbls')).filter(Boolean);
  const axes = plot.kids.filter((k) => AXES.includes(k.tag)).map((a) => ({
    kind: a.tag === 'c:valAx' ? 'value' : 'category', hidden: val(a, 'c:delete') === '1' || (child(a, 'c:delete') && val(a, 'c:delete') === undefined), pos: val(a, 'c:axPos'),
    title: rich(child(child(a, 'c:title'), 'c:tx')), hasTitle: !!child(a, 'c:title'), min: val(child(a, 'c:scaling'), 'c:min'), format: attr(child(a, 'c:numFmt'), 'formatCode'), grid: !!child(a, 'c:majorGridlines'),
  }));
  const title = child(c, 'c:title');
  return { types: groups.map((g) => TYPES[g.tag]), title: rich(child(title, 'c:tx')), autoTitle: !!title && !child(title, 'c:tx'), axes, legend: child(c, 'c:legend') ? val(child(c, 'c:legend'), 'c:legendPos') ?? 'r' : '', labels: lab.some((l) => ['c:showVal', 'c:showPercent'].some((t) => shown(l, t))), names: lab.some((l) => ['c:showCatName', 'c:showSerName'].some((t) => shown(l, t))), series };
}

export function chartIssues(c) {
  const out = [], round = c.types.some((t) => /pie|doughnut/.test(t)), sc = c.types.some((t) => /scatter|bubble/.test(t)), vis = c.axes.filter((a) => !a.hidden);
  const title = c.title || (c.autoTitle && c.series.length === 1 ? c.series[0].name : '');
  if (!title) out.push('no heading inside the chart (fine if the slide, sheet or caption right above says it)');
  else if (title.split(/\s+/).length <= 5 && !/\b(is|are|was|were|rose|fell|grew|grow|grows|doubled|halved|lead|leads|led|cut|beat|up|down|more|less|most|fewer|higher|lower|than|drop|dropped|drive|drives)\b|\d/i.test(title)) out.push(`heading "${title}" names a topic; say what the chart shows`);
  if (!round && !(c.labels && vis.every((a) => a.kind !== 'value'))) for (const a of vis) {
    const unit = /[%$€£₹]|"[^"]+"/.test(a.format ?? '');
    if (a.kind === 'value' && !a.title && !unit) out.push(`${sc && a.pos !== 'l' ? 'x' : 'y'} (value) axis has no name or unit`);
    if (sc && a.kind === 'value' && a.title === '' && unit) out.push(`${a.pos !== 'l' ? 'x' : 'y'} axis has a unit but no name`);
  }
  if (!c.legend && !c.names && (c.series.length > 1 || round)) out.push(round ? 'no legend and no names on the slices' : `no legend for ${c.series.length} series`);
  if (c.legend && c.series.length === 1 && !round) out.push('legend with a single series says nothing; remove it');
  if (c.types.some((t) => /bar|area/.test(t)) && c.axes.some((a) => a.kind === 'value' && +a.min > 0)) out.push(`bars start at ${c.axes.find((a) => +a.min > 0).min}, not zero, so their lengths mislead`);
  if (c.types.some((t) => /3D/.test(t))) out.push('3D distorts the sizes');
  if (c.axes.filter((a) => a.kind === 'value' && !a.hidden).length > 1 && !sc) out.push('two value axes; readers cannot tell which line belongs to which');
  if (round) for (const s of c.series) { const v = s.vals.filter(Number.isFinite), sum = v.reduce((x, y) => x + y, 0); if (v.length > 6) out.push(`${v.length} slices are too many to compare; a sorted bar chart reads better`); if (v.length && Math.abs(sum - 100) > 0.6 && sum > 80 && sum < 120) out.push(`slices add up to ${+sum.toFixed(2)}, not 100`); }
  const ph = [...c.series.map((s) => s.name), ...(c.series[0]?.cats ?? [])].filter((x) => /^(series|category|item|label|data) ?\d+$/i.test(x)); if (ph.length) out.push(`placeholder names left in: ${[...new Set(ph)].slice(0, 5).join(', ')}`);
  if (!c.series.length || c.series.every((s) => !s.vals.length)) out.push('no data stored in the chart');
  return out;
}
export const describeChart = (c) => `${c.types.join(' + ') || 'unknown'} chart; heading "${c.title || (c.autoTitle ? '(automatic)' : 'none')}"; ${c.axes.filter((a) => !a.hidden).map((a) => `${a.kind} axis "${a.title || 'no name'}"${a.format && a.format !== 'General' ? ` [${a.format}]` : ''}`).join(', ') || 'no axes'}; legend ${c.legend || 'none'}; values ${c.labels ? 'shown' : 'not shown'}; ${c.series.slice(0, 6).map((s) => `${s.name || 'unnamed'}: ${s.vals.slice(0, 12).map((v, i) => `${s.cats[i] ? `${s.cats[i]}=` : ''}${v}`).join(', ')}${s.vals.length > 12 ? '...' : ''}`).join(' | ')}`;

const el = (tag, attrs = '', kids = []) => ({ tag, open: `<${tag}${attrs}${kids.length ? '>' : '/>'}`, self: !kids.length, kids });
const titleNode = (text, like) => el('c:title', '', [
  el('c:tx', '', [el('c:rich', '', [el('a:bodyPr'), el('a:lstStyle'), el('a:p', '', [el('a:r', '', [el('a:rPr', ` lang="en-GB"${attr(like, 'sz') ? ` sz="${attr(like, 'sz')}"` : ''} b="0"`, (like?.kids ?? []).filter((k) => ['a:solidFill', 'a:latin'].includes(k.tag))), { tag: 'a:t', open: '<a:t>', kids: [{ raw: encode(text) }] }])])])]), el('c:overlay', ' val="0"')]);
function setTitle(parent, text, before) { // reuse the existing title so its font and colour stay
  const old = child(parent, 'c:title'), t = child(old, 'c:tx');
  const was = rich(t);
  if (text === '') { parent.kids = parent.kids.filter((k) => k !== old); return was; }
  const runs = t ? [...walk(t)].filter((x) => x.tag === 'a:t') : [];
  if (runs.length) { runs.forEach((r, i) => { r.kids = [{ raw: i ? '' : encode(text) }]; r.self = false; r.open = '<a:t>'; }); return was; }
  const node = titleNode(text, [...walk(child(parent, 'c:txPr') ?? { kids: [] })].find((k) => k.tag === 'a:defRPr')); // look like the labels beside it
  if (old) { const keep = old.kids.filter((k) => ['c:layout', 'c:spPr'].includes(k.tag)); node.kids = [node.kids[0], ...keep.filter((k) => k.tag === 'c:layout'), node.kids[1], ...keep.filter((k) => k.tag === 'c:spPr')]; parent.kids[parent.kids.indexOf(old)] = node; } else {
    const at = parent.kids.findIndex((k) => k.tag && !before.includes(k.tag)); parent.kids.splice(at < 0 ? parent.kids.length : at, 0, node); // the file format fixes this order
  }
  return was;
}
const LEGEND = { top: 't', bottom: 'b', left: 'l', right: 'r', none: '' };

export function editChart(tree, e) {
  const c = chartOf(tree), plot = child(c, 'c:plotArea'), done = [];
  const note = (what, before, after) => done.push({ what, before, after: after || 'removed' });
  if (e.title !== undefined) {
    note('heading', setTitle(c, e.title, []), e.title);
    const auto = child(c, 'c:autoTitleDeleted'), v = e.title === '' ? 1 : 0;
    if (auto) auto.open = `<c:autoTitleDeleted val="${v}"/>`; else if (v) c.kids.splice(0, 0, el('c:autoTitleDeleted', ' val="1"'));
  }
  const axes = plot.kids.filter((k) => AXES.includes(k.tag) && val(k, 'c:delete') !== '1'), vals = axes.filter((a) => a.tag === 'c:valAx');
  const cat = axes.find((a) => a.tag !== 'c:valAx') ?? vals.find((a) => ['b', 't'].includes(val(a, 'c:axPos')));
  const value = vals.find((a) => a !== cat);
  for (const [key, a, what] of [['categoryAxis', cat, 'category axis name'], ['valueAxis', value, 'value axis name']]) if (e[key] !== undefined) {
    if (!a) throw new Error(`this chart has no visible ${what.replace(' name', '')}.`);
    note(what, setTitle(a, e[key], ['c:axId', 'c:scaling', 'c:delete', 'c:axPos', 'c:majorGridlines', 'c:minorGridlines']), e[key]);
  }
  if (e.startAtZero) {
    if (!value) throw new Error('this chart has no value axis.');
    const s = child(value, 'c:scaling'), m = child(s, 'c:min'); note('value axis starts at', m ? attr(m, 'val') : 'automatic', '0');
    if (m) m.open = '<c:min val="0"/>'; else { s.self = false; s.open = '<c:scaling>'; s.kids.push(el('c:min', ' val="0"')); }
  }
  if (e.legend !== undefined) {
    if (!(e.legend in LEGEND)) throw new Error('"legend" must be top, bottom, left, right or none.');
    const old = child(c, 'c:legend'), pos = LEGEND[e.legend];
    note('legend', old ? Object.keys(LEGEND).find((k) => LEGEND[k] === (val(old, 'c:legendPos') ?? 'r')) ?? 'shown' : 'none', pos ? e.legend : '');
    if (!pos) c.kids = c.kids.filter((k) => k !== old);
    else if (old) { const p = child(old, 'c:legendPos'); if (p) p.open = `<c:legendPos val="${pos}"/>`; else { old.self = false; old.open = '<c:legend>'; old.kids.unshift(el('c:legendPos', ` val="${pos}"`)); } old.kids = old.kids.filter((k) => k.tag !== 'c:layout'); } else c.kids.splice(c.kids.indexOf(plot) + 1, 0, el('c:legend', '', [el('c:legendPos', ` val="${pos}"`), el('c:overlay', ' val="0"')]));
  }
  if (!done.length) throw new Error('nothing to do: give "title", "categoryAxis", "valueAxis", "legend" or "startAtZero".');
  return done;
}
