// Makes a picture or PDF of a file, so the result can be looked at.
//   node render.mjs <page.html|drawing.svg> <out.png> [--width 1200] [--height 1600] [--scale 2]
//   node render.mjs <page.html|drawing.svg> <out.pdf>
//   node render.mjs <file.docx|pptx|xlsx> <out.pdf> [--pages 1-8]
// Uses the Chrome, Edge or LibreOffice already on the computer, with a temporary profile.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { browserPath, launch, officePath } from './lib/browser.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const [input, output] = args;
const stop = (m) => { console.error(m); process.exit(2); };
if (!input || !output) stop('Usage: render.mjs <file.html|svg|docx> <out.png|pdf> [--width 1200] [--height 1600] [--scale 2]');
if (!fs.existsSync(input)) stop(`${input} does not exist.`);
const src = path.resolve(input), out = path.resolve(output), office = /\.(docx?|odt|rtf|pptx?|xlsx?)$/i.test(src), pdf = /\.pdf$/i.test(out);
if (src.toLowerCase() === out.toLowerCase()) stop('The output must have a different name.');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deslop-'));
try {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (office) {
    if (!pdf) stop('Office files are rendered to PDF. Give an output name ending in .pdf.');
    const exe = officePath(); if (!exe) stop('LibreOffice was not found, so the page look could not be checked. Say so in the hand-over.');
    const r = spawnSync(exe, [`-env:UserInstallation=${pathToFileURL(path.join(tmp, 'profile'))}`, '--headless', '--convert-to', opt('--pages') ? `pdf:${/ppt/i.test(src.slice(-4)) ? 'impress' : /xls/i.test(src.slice(-4)) ? 'calc' : 'writer'}_pdf_Export:{"PageRange":{"type":"string","value":"${opt('--pages').replace(/[^\d,-]/g, '')}"}}` : 'pdf', '--outdir', tmp, src], { timeout: 110000, windowsHide: true });
    const made = path.join(tmp, `${path.basename(src).replace(/\.\w+$/, '')}.pdf`);
    if (!fs.existsSync(made)) stop(`LibreOffice could not convert the file. ${r.stderr ?? ''}${r.error?.message ?? ''}`);
    fs.copyFileSync(made, out);
  } else if (pdf) {
    const exe = browserPath(); if (!exe) stop('No Chrome or Edge was found.');
    const r = spawnSync(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${path.join(tmp, 'profile')}`, '--virtual-time-budget=4000', `--print-to-pdf=${out}`, '--no-pdf-header-footer', pathToFileURL(src).href], { timeout: 60000, windowsHide: true });
    if (!fs.existsSync(out)) stop(`The browser made no PDF. ${r.stderr ?? ''}${r.error?.message ?? ''}`);
  } else {
    const b = await launch(); // the browser's own --screenshot option can cut off the bottom of the picture
    try { const p = await b.page(); await p.size(+opt('--width', 1200), +opt('--height', 1600), +opt('--scale', 2)); await p.go(pathToFileURL(src).href); await p.run(() => document.fonts?.ready.then(() => true)); await p.shot(out); } finally { await b.close(); }
  }
  console.log(`Saved ${out} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
} catch (e) { console.error(e.message); process.exitCode = 2; } finally { try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temp folder */ } }
