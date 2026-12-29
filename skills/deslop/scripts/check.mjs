// Finds AI signs in a file and quotes the real text for each one.
//   node check.mjs <file> [--all]
// It gives no score. Read the findings, decide which matter, and leave the rest.
import path from 'node:path';
import { extract } from './lib/extract.mjs';
import { CUTS, FAMILIES, findCuts, findTells, rhythm, sentences, words, usSpellings, suggestUk, isTitleCase, EMOJI } from './lib/tells.mjs';

const file = process.argv[2], all = process.argv.includes('--all'), MAX = all ? Infinity : 8;
if (!file) { console.error('Usage: node check.mjs <file.txt|md|docx|pptx|xlsx|html|svg|srt> [--all]'); process.exit(2); }
let doc; try { doc = extract(file); } catch (e) { console.error(e.message); process.exit(2); }

const clean = (t) => t.replace(/\*\*/g, '').replace(/\\\*/g, '*');
const cut = (t, n = 170) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}...` : s; };
const around = (sentence, match) => { const s = sentence.replace(/\s+/g, ' '), i = s.indexOf(match.replace(/\s+/g, ' ')); return s.length <= 170 || i < 90 ? cut(s) : `...${cut(s.slice(i - 70))}`; };
const blocks = doc.blocks.filter((b) => b.kind !== 'code');
const own = blocks.filter((b) => b.kind !== 'quote');
const total = own.reduce((s, b) => s + words(b.text).length, 0);
console.log(`${path.basename(file)}: ${total} words in ${own.length} blocks${blocks.length > own.length ? `, plus ${blocks.length - own.length} quotation blocks (leave quotations as they are)` : ''}`);

// 1. Wording
const found = own.flatMap((b) => findTells(clean(b.text)).map((f) => ({ ...f, b })));
console.log('\n## Wording');
let shown = 0;
for (const f of FAMILIES) {
  const hits = found.filter((x) => x.family === f.id); if (!hits.length) continue; shown++;
  console.log(`\n${f.name}: ${hits.length}${f.weight === 2 ? '  [must not reach a client]' : ''}\n  Fix: ${f.fix}`);
  for (const h of hits.slice(0, MAX)) console.log(`  - ${h.b.id}: "${cut(h.match, 60)}" in: ${around(h.sentence, h.match)}`);
  if (hits.length > MAX) console.log(`  ... ${hits.length - MAX} more (use --all)`);
}
if (!shown) console.log('Nothing found.');
const rate = total ? 1000 * found.filter((f) => !['dash', 'triad', 'leftover'].includes(f.family)).length / total : 0;
if (total >= 150) console.log(`\nWording signs per 1,000 words (dashes, threes and leftovers not counted): ${rate.toFixed(1)}. Human blogs, news and papers: about 2, and 9 in 10 are under 9. AI text from 2025: about 6, and a quarter are over 12. Under 5 is enough; zero is not the goal.${total < 500 ? ' Short text, so one or two hits move this a lot.' : ''}`);

// 1b. What the client may not need
const extra = own.flatMap((b) => findCuts(clean(b.text)).map((f) => ({ ...f, b })));
if (extra.length) {
  console.log(`\n## What the client may not need\nLines about the data, the method or the doubts, not about the result: ${new Set(extra.map((x) => x.sentence)).size} different lines. Cut the whole line, row or sheet where you can. Do not cut law, safety, or a limit on a promise.`);
  for (const f of CUTS) {
    const hits = [...new Map(extra.filter((x) => x.family === f.id).reverse().map((x) => [x.sentence, x])).values()].reverse(); if (!hits.length) continue; // the same line in fifty rows counts once
    console.log(`\n${f.name}: ${hits.length}\n  Fix: ${f.fix}`);
    for (const h of hits.slice(0, MAX)) console.log(`  - ${h.b.id}: "${cut(h.match, 60)}" in: ${around(h.sentence, h.match)}`);
    if (hits.length > MAX) console.log(`  ... ${hits.length - MAX} more (use --all)`);
  }
}

// 2. Where they gather
const byBlock = new Map(); for (const f of found) (byBlock.get(f.b) ?? byBlock.set(f.b, new Set()).get(f.b)).add(f.family);
const dense = [...byBlock].filter(([, s]) => s.size >= 3).sort((a, b) => b[1].size - a[1].size);
if (dense.length) {
  console.log('\n## Rewrite these first (three or more kinds of sign together)');
  for (const [b, s] of dense.slice(0, all ? undefined : 10)) console.log(`  - ${b.id}: ${[...s].join(', ')}. "${cut(clean(b.text), 90)}"`);
}

// 3. Rhythm and plainness, on real paragraphs only
const prose = own.filter((b) => b.kind === 'para' && words(b.text).length >= 25).map((b) => clean(b.text)).join('\n');
console.log('\n## Rhythm and plainness');
if (sentences(prose).length < 8) console.log('Too little running text to measure. Judge by reading it aloud.');
else {
  const r = rhythm(prose);
  console.log(`  Average letters per word: ${r.letters.toFixed(1)}  (human blogs 4.2, news 4.7, academic papers 5.4; AI 5.3)${r.letters > 5 ? '  <- long words for business writing' : ''}`);
  console.log(`  Noun-heavy words (-tion, -ment, -ity) per 1,000: ${r.nouns.toFixed(0)}  (blogs 10, news 19, papers 59; AI 51)${r.nouns > 35 ? '  <- turn nouns back into verbs' : ''}`);
  console.log(`  Variation in sentence length: ${r.variation.toFixed(2)}  (blogs and news about 0.6, papers 0.4; AI 0.3 to 0.5)${r.variation < 0.4 ? '  <- even rhythm' : ''}`);
  console.log(`  Average sentence: ${r.average.toFixed(0)} words. Human and AI averages are alike, so do not simply shorten everything.`);
}
const open = [];
for (let i = 2; i < own.length; i++) { const w = [0, 1, 2].map((k) => words(clean(own[i - k].text))[0]?.toLowerCase()); if (w[0] && w[0] === w[1] && w[1] === w[2] && own[i].kind !== 'table' && own[i].kind !== 'label') open.push(`${own[i].id} ("${w[0]}")`); }
if (open.length) console.log(`  Three blocks in a row start with the same word: ${open.slice(0, 8).join(', ')}`);

// 4. Layout
const n = (k) => own.filter((b) => b.kind === k), out = [];
const list = [...n('bullet'), ...n('numbered')], heads = n('heading'), listWords = list.reduce((s, b) => s + words(b.text).length, 0);
if (total > 150 && listWords / total > 0.35) out.push(`${Math.round(100 * listWords / total)}% of the words are in lists. Turn reasoning back into paragraphs. Facts, actions and steps in a plan or report can stay as bullets.`);
const label = list.filter((b) => /^\*\*[^*]{2,70}\*\*\s*[:–—-]|^\*\*[^*]{2,70}[:.]\*\*/.test(b.text));
if (label.length > 2) out.push(`${label.length} of ${list.length} list items start with a bold label: ${label.slice(0, 4).map((b) => b.id).join(', ')}...`);
const bold = own.reduce((s, b) => s + (b.kind === 'heading' || b.kind === 'table' ? 0 : (b.text.match(/\*\*[^*]+\*\*/g) || []).length), 0);
if (bold > 3 && 1000 * bold / total > 5) out.push(`${bold} bold phrases (${(1000 * bold / total).toFixed(0)} per 1,000 words). Human writing has close to none in running text.`);
const tc = heads.filter((b) => isTitleCase(clean(b.text)));
if (tc.length) out.push(`${tc.length} of ${heads.length} headings in Title Case: ${tc.slice(0, 5).map((b) => `"${cut(clean(b.text), 50)}"`).join(', ')}. Use sentence case unless the client's own style is Title Case.`);
const colon = heads.filter((b) => /^[^:]{3,40}: \S/.test(clean(b.text))); if (colon.length > 2) out.push(`${colon.length} headings follow the "Label: explanation" pattern.`);
if (heads.length > 4 && total / heads.length < 90) out.push(`A heading every ${Math.round(total / heads.length)} words. Merge thin sections.`);
const formula = heads.filter((b) => /^(?:[\d.]+\s*)?(introduction|overview|key (?:takeaways|insights|findings|benefits|features)|challenges(?: and .*)?|future (?:outlook|directions|trends)|conclusion|final thoughts|why it matters|the bottom line|looking ahead|next steps)$/i.test(clean(b.text).trim()));
if (formula.length > 1) out.push(`Stock section names: ${formula.map((b) => `"${clean(b.text)}"`).join(', ')}`);
const emo = own.filter((b) => (b.text.match(EMOJI) || []).some((e) => !/[©®™\d#*]/.test(e))); if (emo.length) out.push(`Emoji in ${emo.length} blocks: ${emo.slice(0, 5).map((b) => b.id).join(', ')}`);
if (doc.format !== 'markdown') { const md = own.filter((b) => /(^|\s)(\*\*|\\\*\\\*|#{2,6} |__\w)|\\\*\\\*\w|`[^`]+`/.test(['docx', 'pptx', 'html'].includes(doc.format) ? b.text.replace(/(?<!\\)\*\*/g, '') : b.text)); if (md.length) out.push(`Markdown marks left in the text: ${md.slice(0, 6).map((b) => b.id).join(', ')}`); }
const typed = own.filter((b) => ['para', 'bullet'].includes(b.kind) && /^[-•–*] \S/.test(clean(b.text)) && doc.format !== 'markdown'); if (typed.length) out.push(`Typed dashes or dots standing in for real bullets: ${typed.slice(0, 6).map((b) => b.id).join(', ')}`);
if (doc.format === 'docx') {
  const fake = own.filter((b) => b.kind === 'para' && /^\*\*[^*]{3,80}\*\*$/.test(b.text.trim()) && words(b.text).length <= 12); if (fake.length) out.push(`Bold lines used as headings, without a heading style: ${fake.slice(0, 6).map((b) => `${b.id} "${cut(clean(b.text), 40)}"`).join(', ')}`);
}
{
  const p = doc.properties ?? {}; const odd = Object.entries(p).filter(([, v]) => /python-docx|chatgpt|openai|claude|gemini|copilot|generated by|docx\.js|pptxgenjs|openpyxl|xlsxwriter|gamma|beautiful\.ai|untitled|^un-named$|^powerpoint presentation$/i.test(v)); if (odd.length) out.push(`File properties the client can see: ${odd.map(([k, v]) => `${k} = "${v}"`).join(', ')}`);
}
console.log('\n## Layout'); console.log(out.length ? out.map((o) => `  - ${o}`).join('\n') : 'Nothing found.');
if (doc.issues?.length) console.log(`\n## ${{ xlsx: 'Workbook: logic, formats and charts', pptx: 'Slides and charts' }[doc.format] ?? 'Charts'}\n${doc.issues.map((o) => `  - ${o}`).join('\n')}`);

// 5. Spelling
const us = {}; for (const b of own) for (const w of usSpellings(clean(b.text))) us[w.toLowerCase()] = (us[w.toLowerCase()] ?? 0) + 1;
if (Object.keys(us).length) console.log(`\n## US spelling (use UK spelling, but not in names, quotations, links or code)\n  ${Object.entries(us).map(([w, c]) => `${w}${c > 1 ? ` x${c}` : ''} -> ${suggestUk(w)}...`).join('; ')}`);
