// Opens a web page on desktop and phone, takes pictures, and lists what gives it away or is broken.
//   node page.mjs <page.html | http://localhost:3000 | https://...> <output folder> [--name home]
// Saves <name>-desktop.png, <name>-phone.png and <name>.html (the page as the visitor gets it; run check.mjs on that).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, wait } from './lib/browser.mjs';

const args = process.argv.slice(2), [input, dir] = args, name = args.includes('--name') ? args[args.indexOf('--name') + 1] : 'page';
if (!input || !dir) { console.error('Usage: page.mjs <page.html or address> <output folder> [--name home]'); process.exit(2); }
const web = /^https?:/i.test(input); if (!web && !fs.existsSync(input)) { console.error(`${input} does not exist.`); process.exit(2); }

// Runs inside the page
function inspect() {
  const out = { look: [], content: [], broken: [], facts: {} }, H = innerHeight, W = innerWidth;
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const all = [...document.body.querySelectorAll('*')].filter(vis), css = new Map(all.map((e) => [e, getComputedStyle(e)])), S = (e) => css.get(e) ?? getComputedStyle(e);
  const txt = (e) => (e.innerText ?? '').replace(/\s+/g, ' ').trim(), short = (t, n = 60) => (t.length > n ? `${t.slice(0, n)}...` : t), list = (l, n = 6) => [...new Set(l)].slice(0, n).map((x) => `"${short(x)}"`).join(', ') + (new Set(l).size > n ? '...' : '');
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1), textEls = all.filter(own);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true }), memo = {};
  const rgb = (c) => { if (memo[c]) return memo[c]; cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return (memo[c] = [d[0], d[1], d[2], d[3] / 255]); };
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const a = Math.max(r, g, b), i = Math.min(r, g, b), l = (a + i) / 2, d = a - i; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = a === r ? ((g - b) / d) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; };
  const colours = (t) => (t.match(/(?:rgba?|oklch|oklab|lab|lch|hsla?|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi) || []).map(rgb);
  const purple = (c) => { const [h, s, l] = hsl(c); return c[3] > 0.3 && h >= 235 && h <= 320 && s > 0.3 && l > 0.2 && l < 0.85; };
  const area = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; };

  // Look
  const grad = all.filter((e) => /gradient\(/.test(S(e).backgroundImage) && area(e) > 2500), pg = grad.filter((e) => colours(S(e).backgroundImage).filter(purple).length >= 1);
  if (pg.length) out.look.push(`Purple, violet or indigo gradient on ${pg.length} elements, the best-known AI look`);
  else { const b = all.filter((e) => area(e) > 1500 && purple(rgb(S(e).backgroundColor))); if (b.length >= 2) out.look.push(`Purple or indigo is the main colour (${b.length} elements)`); }
  if (grad.length >= 5) out.look.push(`${grad.length} gradients on the page`);
  const gt = textEls.filter((e) => /text/.test(S(e).webkitBackgroundClip || S(e).backgroundClip) && /gradient/.test(S(e).backgroundImage)); if (gt.length) out.look.push(`Gradient text: ${list(gt.map(txt))}`);
  const page = hsl(rgb(S(document.body).backgroundColor)); if (rgb(S(document.body).backgroundColor)[3] > 0 && page[2] > 0.9 && page[2] < 0.985 && page[0] > 20 && page[0] < 60 && page[1] > 0.15) { const warm = all.some((e) => { const c = rgb(S(e).backgroundColor), [h, s, l] = hsl(c); return c[3] > 0.5 && h > 5 && h < 30 && s > 0.35 && l > 0.35 && l < 0.7; }), serif = [...document.querySelectorAll('h1,h2')].some((e) => /serif|playfair|fraunces|garamond|lora|cormorant|instrument/i.test(S(e).fontFamily.split(',')[0])); if (warm || serif) out.look.push(`Cream background${serif ? ' with serif headings' : ''}${warm ? ' and a terracotta accent' : ''}, the newer AI look`); }
  const fam = {}; for (const e of textEls) { const f = S(e).fontFamily.split(',')[0].replace(/["']/g, '').trim(); fam[f] = (fam[f] ?? 0) + txt(e).length; }
  const fonts = Object.entries(fam).sort((a, b) => b[1] - a[1]).map(([f]) => f); out.facts.fonts = fonts.slice(0, 6);
  if (/^(inter|geist|space grotesk|poppins|instrument serif|playfair display|roboto|system-ui|-apple-system|segoe ui)$/i.test(fonts[0] ?? '')) out.look.push(`Main font is ${fonts[0]}, a default in AI-made pages (fine if it is the client's own font)`);
  const groups = []; for (const p of all) { const k = [...p.children].filter(vis); if (k.length < 3 || k.length > 12) continue; const sig = k.map((c) => [...c.children].map((x) => x.tagName).join('') + S(c).borderRadius), box = k.every((c) => { const s = S(c); return parseFloat(s.borderRadius) >= 6 || s.boxShadow !== 'none' || parseFloat(s.borderTopWidth) > 0 || rgb(s.backgroundColor)[3] > 0.05; }), h = k.map((c) => c.getBoundingClientRect()); if (box && new Set(sig).size === 1 && h[0].height > 90 && h[0].width < W * 0.6 && k.every((c) => c.querySelector('h2,h3,h4,h5,strong') && c.querySelector('p,span,li'))) groups.push(`${k.length} cards under "${short(txt(p.closest('section')?.querySelector('h1,h2,h3') ?? k[0]), 45)}"`); }
  if (groups.length) out.look.push(`Rows of identical cards: ${groups.slice(0, 6).join('; ')}`);
  const caps = textEls.filter((e) => { const t = txt(e), s = S(e); return t.length > 3 && t.length < 45 && parseFloat(s.fontSize) <= 15 && (s.textTransform === 'uppercase' || (t === t.toUpperCase() && /[A-Z]{3}/.test(t))) && parseFloat(s.letterSpacing) > 0.4 && !e.closest('nav,footer,button,th,label'); }); if (caps.length >= 2) out.look.push(`Small spaced capitals above headings: ${list(caps.map(txt))}`);
  const strip = all.filter((e) => { const s = S(e), w = ['Left', 'Top'].find((k) => parseFloat(s[`border${k}Width`]) >= 3 && parseFloat(s[`border${k === 'Left' ? 'Right' : 'Bottom'}Width`]) < 2); return w && s[`border${w}Style`] !== 'none' && rgb(s[`border${w}Color`])[3] > 0.2 && area(e) > 6000; }); if (strip.length >= 2) out.look.push(`Coloured stripe on one edge of ${strip.length} boxes`);
  const glass = all.filter((e) => /blur/.test(S(e).backdropFilter || '') && !/fixed|sticky/.test(S(e).position)); if (glass.length) out.look.push(`Frosted glass effect on ${glass.length} elements`);
  const glow = all.filter((e) => /\b(?:[3-9]\d|\d{3})px/.test(S(e).boxShadow) && colours(S(e).boxShadow).some((c) => c[3] > 0.1 && hsl(c)[1] > 0.4)); if (glow.length) out.look.push(`Coloured glow behind ${glow.length} elements`);
  const icon = all.filter((e) => /^(\p{Extended_Pictographic}\uFE0F?|[✓✔→★✦✨])$/u.test(txt(e)) && !e.children.length); if (icon.length >= 3) out.look.push(`Emoji or symbols used as icons (${icon.length}): ${[...new Set(icon.map(txt))].slice(0, 10).join(' ')}`);
  const pill = textEls.filter((e) => { const s = S(e), r = e.getBoundingClientRect(); return parseFloat(s.borderRadius) >= r.height / 2 - 1 && r.height < 44 && r.height > 14 && r.width > 50 && r.width < 420 && r.top < H && !e.closest('nav,button,a') && !/^(BUTTON|A|INPUT)$/.test(e.tagName) && (rgb(s.backgroundColor)[3] > 0.02 || parseFloat(s.borderTopWidth) > 0); }); if (pill.length) out.look.push(`Pill-shaped label near the top: ${list(pill.map(txt))}`);
  const rise = all.filter((e) => S(e).animationName !== 'none' && S(e).animationIterationCount === 'infinite'); if (rise.length) out.look.push(`Endless animation on ${rise.length} elements`);
  const stuck = [...document.body.querySelectorAll('h1,h2,h3,p,section,article,li')].filter((e) => (e.textContent ?? '').trim().length > 20 && +getComputedStyle(e).opacity < 0.1); if (stuck.length) out.broken.push(`${stuck.length} blocks stay invisible until scrolled to, and could stay blank: "${short((stuck[0].textContent ?? '').replace(/\s+/g, ' ').trim())}"`);
  const centre = [...document.querySelectorAll('h1,h2,h3,p')].filter((e) => vis(e) && txt(e).length > 40); if (centre.length > 6) { const c = centre.filter((e) => S(e).textAlign === 'center').length / centre.length; if (c > 0.6) out.look.push(`${Math.round(c * 100)}% of the text blocks are centred`); }

  // Content
  const btn = all.filter((e) => (e.tagName === 'BUTTON' || (e.tagName === 'A' && (rgb(S(e).backgroundColor)[3] > 0.3 || /gradient/.test(S(e).backgroundImage) || parseFloat(S(e).borderTopWidth) > 0) && parseFloat(S(e).paddingLeft) >= 10)) && txt(e) && !e.closest('nav ul')); const labels = btn.map(txt); out.facts.buttons = [...new Set(labels)].slice(0, 20);
  const heroBtn = btn.filter((e) => e.getBoundingClientRect().top < H * 1.05 && !e.closest('nav,header')); if (heroBtn.length === 2) out.content.push(`Two buttons side by side in the first screen: ${list(heroBtn.map(txt))}. One clear next step works better`);
  const stock = labels.filter((t) => /^(get started|learn more|start (your )?(free trial|now|today)|explore|discover( more)?|book a demo|watch demo|try (it )?(free|now)|sign up( now| free)?|unlock.*|join (now|us))\b/i.test(t)); if (stock.length >= 2) out.content.push(`Stock button labels: ${list(stock)}. Say what happens next`);
  const stats = textEls.filter((e) => { const t = txt(e); return /^[<>~+]?\s?[₹$€£]?\d[\d,.]*\s?(%|x|k|m|b|\+|k\+|m\+|ms|hrs?|\/7|\/5|million|crore|lakh)?\+?$/i.test(t) && parseFloat(S(e).fontSize) >= 22 && t.length < 14; }); if (stats.length >= 3) out.content.push(`Row of big numbers: ${list(stats.map(txt), 8)}. Ask the user for the source of each, or remove`);
  const steps = textEls.filter((e) => /^(0\d|step \d)$/i.test(txt(e))); if (steps.length >= 3) out.content.push(`Numbered labels (${steps.slice(0, 5).map(txt).join(', ')}). Keep only if the order matters`);
  const quote = [...document.querySelectorAll('blockquote,[class*="testimonial" i],[class*="review" i],[class*="quote" i]')].filter(vis).filter((e, i, l) => !l.some((o) => o !== e && e.contains(o))).map((e) => txt(e).replace(/["“”]/g, '')).filter((t) => t.length > 40 && t.length < 700); if (quote.length) out.content.push(`Customer quotes, which must be real and approved (ask): ${list(quote, 4)}`);
  const invented = document.body.innerText.match(/\b(Sarah (Johnson|Chen|Williams|Mitchell|Miller|Thompson)|Michael (Chen|Rodriguez|Johnson|Brown)|Emily (Rodriguez|Chen|Johnson|Davis)|David (Kim|Park|Chen|Rodriguez)|Marcus (Chen|Johnson|Rodriguez|Williams)|John (Doe|Smith)|Jane (Doe|Smith)|Alex (Johnson|Chen|Morgan)|Jessica (Chen|Lee)|Lisa (Chen|Wang|Thompson)|Priya (Sharma|Patel)|Acme( Corp| Inc)?|TechCorp|TechStart|InnovateCo|StartupX?YZ|GlobalTech|Lorem ipsum[^.]{0,30}|(?:\+?1[ -]?)?\(?555\)?[ -]?\d{3}[ -]?\d{0,4}|[\w.]+@(?:example|yourcompany|company|yourdomain)\.com|123 (?:Main|Business|Tech|Innovation)[^,\n]{0,20}|\[[A-Z][^\]\n]{2,30}\]|\{\{[^}]+\}\}|Your (?:Company|Brand|Name) Here|Company Name)/gi); if (invented) out.broken.push(`Placeholder or typical made-up names left in: ${list(invented, 10)}`);
  const rating = document.body.innerText.match(/(?:[⭐★]\uFE0F?\s?){3,}[^\n]{0,40}|\b[1-5]\.\d\s?(?:\/\s?5|out of 5|stars?)[^\n]{0,30}|\b\d[\d,.]*\s?(?:k|m)?\+?\s(?:reviews|ratings|happy (?:customers|clients)|customers|clients|downloads|projects (?:completed|delivered)|years of experience)\b/gi); if (rating) out.content.push(`Ratings and counts that need proof: ${list(rating.map((t) => t.trim()), 5)}`);
  const trust = document.body.innerText.match(/(trusted by|loved by|used by|join) (over |more than )?[^.\n]{0,60}(teams|companies|businesses|customers|users|brands|people|restaurants|developers|leaders)[^.\n]{0,20}/gi); if (trust) out.content.push(`Claims about customers that need proof: ${list(trust, 4)}`);
  const year = document.body.innerText.match(/(?:©|copyright)\s*(?:\(c\))?\s*(20\d\d)/i); if (year && +year[1] < new Date().getFullYear()) out.broken.push(`Copyright year is ${year[1]}`);
  const badge = document.querySelector('a[href*="lovable.dev"],a[href*="lovable.app"],a[href*="v0.dev"],a[href*="v0.app"],a[href*="bolt.new"],a[href*="framer.com"][class*="badge" i],[id*="lovable-badge" i],a[href*="base44"],a[href*="gamma.app"],a[href*="webflow.com?utm"]'); if (badge) out.broken.push(`Badge of the website builder is showing: ${badge.href || badge.id}`);
  const gen = document.querySelector('meta[name="generator"]')?.content; if (gen) out.facts.generator = gen;
  const heads = [...document.querySelectorAll('h1,h2,h3')].filter(vis).map((e) => `${e.tagName} ${short(txt(e), 90)}`); out.facts.headings = heads.slice(0, 40);

  // Broken or missing
  const dead = [...document.querySelectorAll('a')].filter((a) => { const h = a.getAttribute('href'); return vis(a) && (h === null || h === '' || h === '#' || /^javascript:(void|;)/.test(h) || (h.startsWith('#') && h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1))))); }); if (dead.length) out.broken.push(`${dead.length} links go nowhere: ${list(dead.map((a) => txt(a) || a.getAttribute('aria-label') || '(no text)'), 10)}`);
  const img = [...document.images]; const bad = img.filter((i) => i.complete && !i.naturalWidth && i.src); if (bad.length) out.broken.push(`${bad.length} pictures do not load: ${bad.slice(0, 4).map((i) => short(i.src, 80)).join(', ')}`);
  const ph = img.filter((i) => /placeholder|placehold\.|via\.placeholder|picsum|dummyimage|pravatar|ui-avatars|randomuser|unsplash\.com|pexels\.com/i.test(i.src)); if (ph.length) out.broken.push(`${ph.length} placeholder or stock pictures: ${[...new Set(ph.map((i) => { try { return new URL(i.src).hostname; } catch { return short(i.src); } }))].join(', ')}`);
  const alt = img.filter((i) => vis(i) && !i.hasAttribute('alt')); if (alt.length) out.broken.push(`${alt.length} pictures have no alt text`);
  const meta = (q) => document.querySelector(q)?.content?.trim(); out.facts.title = document.title; out.facts.description = meta('meta[name="description"]') ?? '(none)';
  if (!document.title || /^(vite|react app|next\.?js|create next app|untitled|document|home|my (app|site|website)|index|v0 app|lovable)/i.test(document.title)) out.broken.push(`Browser tab title is "${document.title || 'empty'}"`); if (!meta('meta[name="description"]')) out.broken.push('No description for search results'); if (!meta('meta[property="og:image"]')) out.broken.push('No preview picture when the link is shared (og:image)');
  if (!document.querySelector('link[rel~="icon"]')) out.broken.push('No icon for the browser tab'); if (!document.documentElement.lang) out.broken.push('The page does not say which language it is in'); if (!document.querySelector('meta[name="viewport"]')) out.broken.push('No viewport setting, so phones show a tiny desktop page');
  const h1 = document.querySelectorAll('h1').length; if (h1 !== 1) out.broken.push(`${h1} main headings (H1); there should be one`);
  const nolabel = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]),select,textarea')].filter((e) => vis(e) && !e.labels?.length && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')); if (nolabel.length) out.broken.push(`${nolabel.length} form fields have no label`);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const back = (e) => { for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c[3] > 0.95) return c; if (c[3] > 0.02) return null; } return [255, 255, 255, 1]; };
  const faint = []; for (const e of textEls) { if (/text/.test(S(e).webkitBackgroundClip || '')) continue; const b = back(e), c = rgb(S(e).color); if (!b || c[3] < 0.9) continue; const [x, y] = [lum(b), lum(c)].sort((p, q) => q - p), r = (x + 0.05) / (y + 0.05), px = parseFloat(S(e).fontSize), big = px >= 24 || (px >= 18.6 && +S(e).fontWeight >= 700); if (r < (big ? 3 : 4.5)) faint.push([r, txt(e)]); } faint.sort((a, b) => a[0] - b[0]); if (faint.length) out.broken.push(`${faint.length} texts are too faint to read easily: ${faint.slice(0, 5).map(([r, t]) => `"${short(t, 40)}" (${(Math.floor(r * 10) / 10).toFixed(1)}:1)`).join(', ')}. Aim for 4.5:1`);
  out.facts.links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => !/^(#|[a-z][a-z+.-]*:|\/\/)/i.test(h));
  out.facts.words = (document.body.innerText.match(/[\p{L}\p{N}'’-]+/gu) || []).length; out.facts.height = document.documentElement.scrollHeight;
  return out;
}
function phone() {
  const out = [], W = document.documentElement.clientWidth, vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const clipped = (e) => { for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) if (/hidden|auto|scroll|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
  if (document.documentElement.scrollWidth > W + 2) { const w = [...document.body.querySelectorAll('*')].filter((e) => vis(e) && e.getBoundingClientRect().right > W + 2 && !clipped(e)); out.push(`The page is wider than the phone screen (${document.documentElement.scrollWidth} of ${W} px). Causes: ${w.slice(0, 4).map((e) => `<${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? ` class="${e.className.slice(0, 40)}"` : ''}>`).join(', ')}`); }
  const tiny = [...document.body.querySelectorAll('p,li,a,span,td')].filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 12) && parseFloat(getComputedStyle(e).fontSize) < 12); if (tiny.length) out.push(`${tiny.length} texts are under 12 px on a phone`);
  const tap = [...document.querySelectorAll('button,a[class*="btn" i],a[class*="button" i],input[type=submit]')].filter((e) => vis(e) && e.getBoundingClientRect().height < 32); if (tap.length) out.push(`${tap.length} buttons are hard to tap (under 32 px tall)`);
  out.push(...[...document.body.querySelectorAll('h1,h2')].filter((e) => vis(e) && e.scrollWidth > e.clientWidth + 3).slice(0, 3).map((e) => `Heading cut off on a phone: "${e.innerText.slice(0, 60)}"`)); return out;
}
// Scroll to the end and back, so parts that appear on scroll are drawn before the picture is taken
const reveal = async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < Math.min(h, 25000); y += 600) { scrollTo(0, y); await new Promise((r) => { setTimeout(r, 60); }); } scrollTo(0, 0); await new Promise((r) => { setTimeout(r, 400); }); return document.documentElement.scrollHeight; };

let b;
try {
  fs.mkdirSync(dir, { recursive: true }); const to = (s) => path.join(dir, `${name}${s}`), url = web ? input : pathToFileURL(path.resolve(input)).href;
  b = await launch();
  const one = async (w, h, scale, mobile) => { const p = await b.page(); await p.size(w, h, scale, mobile); await p.go(url); const tall = Math.min(await p.run(reveal), 16000); return { p, tall }; };
  const [desk, tel] = await Promise.all([one(1366, 800, 1, false), one(390, 844, 2, true)]);
  const r = await desk.p.run(inspect), m = await tel.p.run(phone);
  await desk.p.shot(to('-desktop.png'), { x: 0, y: 0, width: 1366, height: desk.tall }); await tel.p.shot(to('-phone.png'), { x: 0, y: 0, width: 390, height: Math.min(tel.tall, 8000) });
  if (!web || !fs.existsSync(to('.html'))) fs.writeFileSync(to('.html'), `<!DOCTYPE html>\n${await desk.p.run(() => document.documentElement.outerHTML)}`, 'utf8'); else console.log(`(${to('.html')} already exists and was kept.)`);
  if (!web) { const gone = [...new Set(r.facts.links)].filter((h) => !fs.existsSync(path.join(path.dirname(path.resolve(input)), decodeURIComponent(h.split(/[?#]/)[0])))); if (gone.length) r.broken.unshift(`Links to pages that are not in this folder: ${gone.slice(0, 10).join(', ')}`); }
  const say = (t, l) => { if (l.length) console.log(`\n## ${t}\n${l.map((x) => `  - ${x}`).join('\n')}`); };
  console.log(`${input}: ${r.facts.words} words, ${r.facts.height} px tall\nTab title: ${r.facts.title || '(empty)'}\nSearch description: ${r.facts.description}\nFonts: ${r.facts.fonts.join(', ')}${r.facts.generator ? `\nBuilt with: ${r.facts.generator}` : ''}\nButtons: ${r.facts.buttons.join(' | ') || 'none'}`);
  say('Looks AI-made', r.look); say('Content to question', r.content); say('Broken or unfinished', [...r.broken, ...new Set(desk.p.log)].slice(0, 30)); say('On a phone', m); say('Headings in order', r.facts.headings);
  console.log(`\nSaved ${to('-desktop.png')}, ${to('-phone.png')} and ${to('.html')}. Look at both pictures, then run check.mjs on the .html file for the wording.`);
} catch (e) { console.error(e.message); process.exitCode = 2; } finally { await b?.close(); await wait(0); }
