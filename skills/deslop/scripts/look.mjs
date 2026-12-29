// Looks closely at a picture or a video: file facts, hidden data, zoomed parts and frames.
//   node look.mjs <picture> <output folder> [--grid 3]                  facts and enlarged tiles
//   node look.mjs <picture> <output folder> --crop x,y,w,h [--zoom 3]   one part, enlarged (pixels of the picture)
//   node look.mjs <video or gif> <output folder> [--frames 16] [--from 2 --to 4]   facts and a sheet of frames
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { launch } from './lib/browser.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; }, [file, dir] = args;
const stop = (m) => { console.error(m); process.exit(2); };
if (!file || !dir || file.startsWith('--')) stop('Usage: look.mjs <picture or video> <output folder> [--crop x,y,w,h] [--grid 3] [--frames 16] [--from s --to s]');
if (!fs.existsSync(file)) stop(`${file} does not exist.`);
const ext = path.extname(file).slice(1).toLowerCase(), TYPE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm' }[ext];
if (!TYPE) stop(`.${ext} files cannot be opened here. It takes PNG, JPG, WebP, AVIF, GIF, MP4, MOV and WebM.`);
const size = fs.statSync(file).size, base = path.basename(file).replace(/\.\w+$/, ''), moving = TYPE.startsWith('video') || ext === 'gif';

// Hidden data: only the first and last parts of large videos are read, because that is where it sits
function hidden() {
  const fd = fs.openSync(file, 'r'), part = 6e6, a = Buffer.alloc(Math.min(size, part)); fs.readSync(fd, a, 0, a.length, 0); let b = Buffer.alloc(0); if (size > part) { b = Buffer.alloc(Math.min(size - part, part)); fs.readSync(fd, b, 0, b.length, size - b.length); } fs.closeSync(fd);
  const raw = Buffer.concat([a, b]), t = raw.toString('latin1'), out = [];
  if (/c2pa|jumb.{0,40}c2pa|contentauth/i.test(t)) out.push('Content Credentials (C2PA) are inside. They record how the file was made. Keep them; some platforms and laws require the label.');
  const src = t.match(/(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia)/); if (src) out.push(`Marked as AI-made in its own data (${src[1]}). Keep the mark.`);
  if (ext === 'png') for (let i = 8; i + 12 < raw.length;) { const n = raw.readUInt32BE(i), k = raw.toString('latin1', i + 4, i + 8); if (n > raw.length) break; if (k === 'tEXt' || k === 'iTXt') { const s = raw.toString(k === 'tEXt' ? 'latin1' : 'utf8', i + 8, i + 8 + Math.min(n, 1200)).replace(/\0+/g, ': '); out.push(`Text stored in the file: ${s.slice(0, 260)}`); } i += 12 + n; }
  const tool = t.match(/\b(Midjourney|DALL[·\-. ]?E|Stable Diffusion|ComfyUI|Adobe Firefly|OpenAI|ChatGPT|Google AI|Imagen|Gemini|Leonardo\.?Ai|Ideogram|Runway|Sora|Kling|Pika|Luma|Synthesia|HeyGen|InVideo|CapCut|Canva|Photoshop|Lavf[\d.]+)\b/g); if (tool) out.push(`Tools named inside: ${[...new Set(tool)].join(', ')}`);
  if (/Exif\0\0/.test(t)) { const gps = /GPSLatitude|GPS\0/.test(t); out.push(`Camera data (EXIF) present${gps ? ', including a location. Ask before sending it to a client' : ''}`); }
  return out;
}
// Runs inside the browser: shows the file and hands back facts
const still = async (src) => { const i = new Image(); i.src = src; await i.decode(); document.body.style.margin = '0'; document.body.replaceChildren(i); window.pic = i; const c = document.createElement('canvas'), k = Math.min(1, 400 / Math.max(i.naturalWidth, i.naturalHeight)); c.width = Math.max(1, i.naturalWidth * k); c.height = Math.max(1, i.naturalHeight * k); const x = c.getContext('2d'); x.drawImage(i, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; let warm = 0, dark = 0, sat = 0, n = 0; for (let p = 0; p < d.length; p += 4) { const [r, g, b] = [d[p], d[p + 1], d[p + 2]], m = Math.max(r, g, b), l = Math.min(r, g, b); n++; if (r > b * 1.25 && r > 90 && g > b) warm++; if (m < 50) dark++; sat += m ? (m - l) / m : 0; } return { w: i.naturalWidth, h: i.naturalHeight, warm: warm / n, dark: dark / n, sat: sat / n }; };
const view = (x, y, w, h, z) => { const c = document.createElement('canvas'); c.width = Math.round(w * z); c.height = Math.round(h * z); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(window.pic, x, y, w, h, 0, 0, c.width, c.height); c.style.display = 'block'; document.body.replaceChildren(c); return [c.width, c.height]; };
const film = async (src, n, from, to) => {
  const cells = [], add = (img, w, h, t) => { const c = document.createElement('canvas'), k = 360 / w; c.width = 360; c.height = Math.round(h * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cells.push([c, t]); }, out = { gaps: [] };
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = src; const wait = (e, ms = 8000) => new Promise((ok, no) => { v.addEventListener(e, ok, { once: true }); v.addEventListener('error', () => no(new Error('The browser cannot play this file.')), { once: true }); setTimeout(() => no(new Error(`Timed out waiting for the video (${e}).`)), ms); });
  await wait('loadeddata'); Object.assign(out, { w: v.videoWidth, h: v.videoHeight, s: v.duration, sound: !!(v.webkitAudioDecodedByteCount || v.mozHasAudio) });
  const a = from ?? 0, z = Math.min(to ?? v.duration, v.duration - 0.02), at = Array.from({ length: n }, (_, i) => a + ((z - a) * i) / Math.max(1, n - 1)); let last;
  for (const t of at) { const d = wait('seeked'); v.currentTime = Math.max(0.001, t); await d; add(v, v.videoWidth, v.videoHeight, t); const c = document.createElement('canvas'); c.width = 32; c.height = 18; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 32, 18); const p = g.getImageData(0, 0, 32, 18).data; if (last) { let s = 0; for (let i = 0; i < p.length; i += 4) s += Math.abs(p[i] - last[i]) + Math.abs(p[i + 1] - last[i + 1]) + Math.abs(p[i + 2] - last[i + 2]); out.gaps.push([+t.toFixed(2), Math.round(s / (p.length / 4) / 3)]); } last = p; }
  if (!out.sound) { v.currentTime = 0; try { await v.play(); await new Promise((r) => { setTimeout(r, 700); }); } catch { /* it plays without sound or not at all */ } v.pause(); out.sound = (v.webkitAudioDecodedByteCount ?? 0) > 0; }
  return Object.assign(out, window.sheet(cells));
};
const gif = async (src, n) => {
  if (!window.ImageDecoder) throw new Error('This browser is too old to read GIF frames.'); const d = new ImageDecoder({ data: await (await fetch(src)).arrayBuffer(), type: 'image/gif' }); await d.tracks.ready; await d.completed; const c = d.tracks.selectedTrack.frameCount, cells = []; let w, h, s = 0;
  const pick = new Set(Array.from({ length: Math.min(n, c) }, (_, i) => Math.round((i * (c - 1)) / Math.max(1, Math.min(n, c) - 1)))); for (let i = 0; i < c; i++) { const { image } = await d.decode({ frameIndex: i }); w = image.displayWidth; h = image.displayHeight; if (pick.has(i)) { const k = document.createElement('canvas'); k.width = 360; k.height = Math.round((h * 360) / w); k.getContext('2d').drawImage(image, 0, 0, k.width, k.height); cells.push([k, s]); } s += (image.duration ?? 100000) / 1e6; image.close(); } return { w, h, s, frames: c, sound: false, gaps: [], ...window.sheet(cells) };
};
const sheet = () => { window.sheet = (cells) => { const b = document.body; b.style.cssText = 'margin:0;background:#fff;font:14px sans-serif;width:1480px'; b.replaceChildren(); const g = document.createElement('div'); g.style.cssText = 'display:grid;grid-template-columns:repeat(4,360px);gap:8px;padding:8px'; for (const [c, t] of cells) { const f = document.createElement('div'); f.append(c); const l = document.createElement('div'); l.textContent = `${t.toFixed(2)} s`; f.append(l); g.append(f); } b.append(g); return { height: Math.ceil(g.getBoundingClientRect().height) }; }; };

// The browser may only read the file through a small server on this computer, open to it alone
const server = http.createServer((q, r) => {
  if (q.url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<!DOCTYPE html><body></body>'); } if (q.url !== '/file') { r.writeHead(404); return r.end(); }
  const m = /bytes=(\d*)-(\d*)/.exec(q.headers.range ?? ''), a = m?.[1] ? +m[1] : 0, z = m?.[2] ? Math.min(+m[2], size - 1) : size - 1; r.writeHead(m ? 206 : 200, { 'Content-Type': TYPE, 'Accept-Ranges': 'bytes', 'Content-Length': z - a + 1, ...(m ? { 'Content-Range': `bytes ${a}-${z}/${size}` } : {}) }); fs.createReadStream(file, { start: a, end: z }).on('error', () => r.destroy()).pipe(r);
});
let b;
try {
  await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); }); fs.mkdirSync(dir, { recursive: true }); b = await launch(); const p = await b.page(); await p.size(1480, 1000); await p.go(`http://127.0.0.1:${server.address().port}/`);
  const save = async (n, w, h) => { const f = path.join(dir, n); await p.shot(f, { x: 0, y: 0, width: w, height: h }); console.log(`Saved ${f}`); };
  if (moving) {
    await p.run(sheet); const n = Math.min(48, +opt('--frames', 16)), num = (k) => (opt(k) === undefined ? undefined : +opt(k)), r = await p.run(ext === 'gif' ? gif : film, '/file', n, num('--from'), num('--to'));
    console.log(`${path.basename(file)}: ${r.w} x ${r.h}, ${r.s.toFixed(2)} seconds${r.frames ? `, ${r.frames} frames` : ''}, ${(size / 1e6).toFixed(1)} MB, ${r.sound ? 'has sound' : 'no sound found'}`);
    const g = r.gaps.map((x) => x[1]).sort((x, y) => x - y), mid = g[Math.floor(g.length / 2)] ?? 0, cut = r.gaps.filter((x) => x[1] > Math.max(18, mid * 3)); if (cut.length) console.log(`Cuts or sudden jumps before: ${cut.map((x) => `${x[0]} s`).join(', ')}`); await save(`${base}-frames.png`, 1480, r.height);
  } else {
    const r = await p.run(still, '/file'); console.log(`${path.basename(file)}: ${r.w} x ${r.h} px, ${Math.round(size / 1024)} KB. Prints sharply up to ${((r.w / 300) * 2.54).toFixed(0)} x ${((r.h / 300) * 2.54).toFixed(0)} cm.`);
    if (r.warm > 0.6 && r.sat > 0.25) console.log(`Warm orange tint over ${Math.round(r.warm * 100)}% of the picture, common in AI pictures; check that whites look white.`);
    if (opt('--crop')) { const [x, y, w, h] = opt('--crop').split(',').map(Number); if (![x, y, w, h].every(Number.isFinite)) throw new Error('Write the crop as x,y,w,h.'); const [a, c] = await p.run(view, x, y, w, h, +opt('--zoom', Math.min(4, 1400 / w))); await save(`${base}-crop-${x}-${y}.png`, a, c); } else { const n = Math.min(5, +opt('--grid', 3)), w = Math.ceil(r.w / n), h = Math.ceil(r.h / n), z = Math.min(4, 1100 / w); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [a, c] = await p.run(view, i * w, j * h, w, h, z); await save(`${base}-tile-${j + 1}-${i + 1}.png`, a, c); } }
  }
  const h = hidden(); console.log(h.length ? `Hidden data:\n${h.map((x) => `  - ${x}`).join('\n')}` : 'No hidden data about how it was made.');
} catch (e) { console.error(e.message.split('\n')[0]); process.exitCode = 2; } finally { await b?.close(); server.close(); server.closeAllConnections?.(); }
