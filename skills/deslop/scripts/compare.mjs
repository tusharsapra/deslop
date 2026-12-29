// Checks that a cleaned copy kept every fact and added none.
//   node compare.mjs <original> <clean copy>
// Exit code 1 means something needs a decision. It compares text only, so still look at the rendered result.
import path from 'node:path';
import { extract } from './lib/extract.mjs';
import { sentences, words, isTitleCase } from './lib/tells.mjs';
import { compareSheets } from './lib/xlsx-core.mjs';

const [a, b] = process.argv.slice(2);
if (!a || !b) { console.error('Usage: node compare.mjs <original> <clean copy>'); process.exit(2); }
let A, B; try { A = extract(a); B = extract(b); } catch (e) { console.error(e.message); process.exit(2); }

const plain = (d) => d.blocks.map((x) => x.text.replace(/\*\*/g, '').replace(/\\\*/g, '*')).join('\n').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\u00a0/g, ' ');
const ta = plain(A), tb = plain(B);
const count = (list) => list.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
const WORDNUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, hundred: 100, thousand: 1000, half: 0.5 };
const numbers = (t) => [...[...t.matchAll(/(?<![\p{L}\d])\d[\d,]*(?:\.\d+)?/gu)].map((m) => { const n = m[0].replace(/,/g, ''); return n.includes('.') ? n.replace(/0+$/, '').replace(/\.$/, '') : n.replace(/^0+(?=\d)/, ''); }), ...[...t.toLowerCase().matchAll(new RegExp(`\\b(${Object.keys(WORDNUM).join('|')})\\b`, 'g'))].map((m) => `w${WORDNUM[m[1]]}`)];
const bare = (x) => x.replace(/^w/, '');
const COMMON = new Set('i the a an and but or so if in on at to for of by with from as it is this that these those we you they he she our your their its there here what when where why how who which while after before because since not no yes also all any each every some many most more our one two three first second then now new please dear hi hello thanks regards'.split(' '));
function names(d) {
  const got = new Set();
  for (const x of d.blocks) {
    const t = x.text.replace(/\*\*/g, '').replace(/[’]/g, "'");
    const shout = !/\p{Ll}/u.test(t), titled = shout || ['heading', 'label', 'table'].includes(x.kind) || isTitleCase(t);
    for (const s of sentences(t)) for (const [i, w, all, first] of [...s.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'&.\-]*/gu)].map((m, n, l) => [n, m[0], l.map((y) => y[0]), n === 0 || /[:"“(•]\s*$/.test(s.slice(0, m.index))])) {
      const up = (n) => /^[\p{Lu}'\-]+$/u.test(all[n] ?? ''), caps = up(i) && (shout || (up(i - 1) && up(i + 1)) || (up(i - 1) && up(i - 2)) || (up(i + 1) && up(i + 2))); // three capitals in a row is shouting, not a name
      const c = w.replace(/'s$|[.'\-]+$/g, '');
      if (c.length < 2 || COMMON.has(c.toLowerCase())) continue;
      if (caps ? /(?=.*\d)(?=.*\p{Lu})/u.test(c) : /\p{Lu}.*\p{Lu}|\p{Ll}\p{Lu}|(?=.*\d)(?=.*\p{Lu})/u.test(c) || (/^\p{Lu}/u.test(c) && !first && !titled)) got.add(c);
    }
  }
  return got;
}
const has = (t, w) => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(t);
const ctx = (t, w) => { const i = t.search(new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u')); return i < 0 ? '' : `...${t.slice(Math.max(0, i - 50), i + w.length + 50).replace(/\s+/g, ' ').trim()}...`; };
const find = (t, n) => { const re = n.startsWith('w') ? new RegExp(`\\b(${Object.entries(WORDNUM).filter(([, v]) => String(v) === bare(n)).map(([k]) => k).join('|')})\\b`, 'i') : new RegExp(`(?<![\\d.])${n.replace('.', '\\.').replace(/\B(?=(\d{2,3})+(?!\d))/g, ',?')}(?!\\d)`); const m = t.match(re); return m ? ctx(t.slice(Math.max(0, m.index - 60)), m[0]) : ''; };

const lost = [], added = [], look = [];
const na = count(numbers(ta)), nb = count(numbers(tb)); const setA = new Set([...na.keys()].map(bare)), setB = new Set([...nb.keys()].map(bare));
for (const n of na.keys()) if (!setB.has(bare(n))) lost.push(`number ${bare(n)}  ${find(ta, n)}`); else if (!n.startsWith('w') && (nb.get(n) ?? 0) < na.get(n) && nb.has(n)) look.push(`number ${n} appears ${na.get(n)} times in the original and ${nb.get(n)} in the copy`);
for (const n of nb.keys()) if (!setA.has(bare(n))) added.push(`number ${bare(n)}  ${find(tb, n)}`);
const nmA = names(A), nmB = names(B);
for (const w of nmA) if (!has(tb, w)) lost.push(`name or term "${w}"  ${ctx(ta, w)}`);
for (const w of nmB) if (!has(ta, w)) added.push(`name or term "${w}"  ${ctx(tb, w)}`);
const links = (d, t) => new Set([...(d.links ?? []), ...(t.match(/\bhttps?:\/\/[^\s)>\]"]+|[\w.+-]+@[\w-]+\.[\w.]+/g) || [])].map((x) => x.replace(/[.,;]$/, '')));
const la = links(A, ta), lb = links(B, tb);
for (const l of la) if (!lb.has(l) && !tb.includes(l)) lost.push(`link or email ${l}`);
for (const l of lb) if (!la.has(l) && !ta.includes(l)) added.push(`link or email ${l}`);
const quotes = (t) => [...t.matchAll(/"([^"\n]{12,400})"/g)].map((m) => m[1].replace(/\s+/g, ' ').trim()).filter((q) => words(q).length >= 4);
for (const q of new Set(quotes(ta))) if (!tb.replace(/\s+/g, ' ').toLowerCase().includes(q.toLowerCase())) lost.push(`quotation changed or missing: "${q.slice(0, 110)}"`);

const LIMIT = /\b(not|never|no|without|unless|except|excluding|only|must|shall|may|should|cannot|can't|won't|don't|doesn't|isn't|aren't|subject to|up to|at least|at most|no more than|no less than|maximum|minimum|approximately|about|around|estimated|expected|provided that|if)\b/gi;
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), flatB = norm(tb);
const conditions = sentences(ta).filter((s) => LIMIT.test(s) && !(LIMIT.lastIndex = 0) && !flatB.includes(norm(s))); LIMIT.lastIndex = 0;
for (const [k, v] of Object.entries(A.counts ?? {})) if ((B.counts?.[k] ?? 0) !== v) (B.counts?.[k] < v ? lost : look).push(`${k}: ${v} in the original, ${B.counts?.[k] ?? 0} in the copy`);

if (A.format === 'xlsx' && B.format === 'xlsx') { const c = compareSheets(A.file, B.file); lost.push(...c.lost); look.push(...c.look); if (c.text) look.push(`${c.text} text cells changed`); }
const wa = words(ta).length, wb = words(tb).length;
console.log(`${path.basename(a)} -> ${path.basename(b)}: ${wa} words -> ${wb} (${wb >= wa ? '+' : ''}${wa ? Math.round(100 * (wb - wa) / wa) : 0}%)`);
const print = (title, l) => { if (l.length) console.log(`\n${title} (${l.length})\n${l.map((x) => `  - ${x}`).join('\n')}`); };
print('MISSING from the copy. Put back, or list as removed on purpose', lost);
print('NEW in the copy, not in the original. Remove unless the user supplied it', added);
print('Worth a look', look);
print('Reworded sentences that carry a condition or a limit. Read each against the copy: same meaning, same strength?', conditions.map((s) => s.replace(/\s+/g, ' ').slice(0, 260)));
if (!lost.length && !added.length) console.log('\nEvery number, name, link and quotation in the original is still there, and nothing new was added.');
process.exit(lost.length || added.length ? 1 : 0);
