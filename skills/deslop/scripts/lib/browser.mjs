// Drives the Chrome or Edge already on the computer, in a temporary profile, over its own debugging protocol.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const env = process.env, pf = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean);
const first = (l) => l.find((p) => p && fs.existsSync(p));
export const browserPath = () => first([env.CHROME_PATH, ...pf.flatMap((p) => [`${p}\\Google\\Chrome\\Application\\chrome.exe`, `${p}\\Microsoft\\Edge\\Application\\msedge.exe`]), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']);
export const officePath = () => first([...pf.map((p) => `${p}\\LibreOffice\\program\\soffice.exe`), '/Applications/LibreOffice.app/Contents/MacOS/soffice', '/usr/bin/soffice', '/usr/bin/libreoffice']);
export const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const within = async (promise, ms) => { let t; try { return await Promise.race([promise, new Promise((r) => { t = setTimeout(r, ms); })]); } finally { clearTimeout(t); } };

export async function launch() {
  const exe = browserPath(); if (!exe) throw new Error('No Chrome or Edge was found.');
  if (typeof WebSocket === 'undefined') throw new Error('This check needs Node.js 22 or newer.');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deslop-'));
  const p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--disable-gpu', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', `--user-data-dir=${tmp}`, 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => {
    let s = ''; const t = setTimeout(() => no(new Error('The browser did not start in time.')), 25000);
    p.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); ok(m[0]); } });
    p.on('exit', () => { clearTimeout(t); no(new Error('The browser closed before it was ready.')); });
  });
  const ws = new WebSocket(url), open = new Map(), hear = new Set(); let id = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Could not connect to the browser.')); });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const q = open.get(m.id); open.delete(m.id); m.error ? q?.no(new Error(m.error.message)) : q?.ok(m.result); } else for (const h of hear) h(m); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id, t = setTimeout(() => { open.delete(n); no(new Error(`The browser did not answer (${method}) within 40 seconds.`)); }, 40000), end = (f) => (v) => { clearTimeout(t); f(v); }; open.set(n, { ok: end(ok), no: end(no) }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

  async function page() {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (m, a) => send(m, a, sessionId), log = [], busy = new Set(); let loaded = false, last = Date.now();
    hear.add((m) => {
      if (m.sessionId !== sessionId) return; const q = m.params;
      if (m.method === 'Page.loadEventFired') loaded = true;
      if (m.method === 'Page.javascriptDialogOpening') { log.push(`a pop-up box opens by itself: "${q.message.slice(0, 100)}"`); call('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); }
      if (m.method === 'Network.requestWillBeSent') { busy.add(q.requestId); last = Date.now(); }
      if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') { busy.delete(q.requestId); last = Date.now(); }
      if (m.method === 'Network.responseReceived' && q.response.status >= 400) log.push(`${q.response.status} for ${q.response.url.slice(0, 140)}`);
      if (m.method === 'Runtime.exceptionThrown') log.push(`script error: ${(q.exceptionDetails.exception?.description ?? q.exceptionDetails.text).split('\n')[0].slice(0, 160)}`);
      if (m.method === 'Runtime.consoleAPICalled' && q.type === 'error') log.push(`console error: ${q.args.map((a) => a.value ?? a.description ?? '').join(' ').split('\n')[0].slice(0, 160)}`);
    });
    for (const d of ['Page', 'Runtime', 'Network']) await call(`${d}.enable`);
    return {
      call, log,
      size: (width, height, scale = 1, mobile = false) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile }),
      async go(to, max = 20000) {
        loaded = false; const r = await call('Page.navigate', { url: to }); if (r.errorText) throw new Error(`Could not open ${to}: ${r.errorText}`);
        const t = Date.now(); while (Date.now() - t < max && !(loaded && (busy.size === 0 || Date.now() - last > 1500))) await wait(100); await wait(400);
      },
      async run(fn, ...args) {
        const r = await call('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value;
      },
      async shot(file, clip) {
        let r; for (let i = 0; !r; i++) { await call('Page.bringToFront'); r = await within(call('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip }, captureBeyondViewport: true } : {}) }), 15000); if (!r && i) throw new Error('The browser could not take the picture. Try again.'); }
        fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); },
    };
  }
  async function close() {
    try { await within(send('Browser.close'), 2000); } catch { /* it is already gone */ }
    ws.close(); if (p.exitCode === null) await within(new Promise((r) => { p.once('exit', r); }), 3000); if (p.exitCode === null) p.kill();
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch { /* the system clears its temp folder */ }
  }
  return { page, close };
}
