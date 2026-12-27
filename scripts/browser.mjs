// Drives a Chrome of its own, with an empty profile, through the DevTools protocol. No packages.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function chrome() {
  const env = process.env;
  const windows = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean);
  const found = [
    env.CHROME_PATH,
    ...windows.map((d) => join(d, 'Google/Chrome/Application/chrome.exe')),
    ...windows.map((d) => join(d, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ...['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].map((n) => `/usr/bin/${n}`),
    '/snap/bin/chromium',
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome, Edge or Chromium is needed. Set CHROME_PATH if it is somewhere unusual.');
  return found;
}

/** Opens Chrome, gives the page to `work` and always closes it. */
export async function withPage(work) {
  const profile = mkdtempSync(join(tmpdir(), 'dsign-'));
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb'];
  // The machines that run the tests on GitHub don't allow the sandbox. Everywhere else it stays on.
  if (process.env.CI && process.platform === 'linux') args.push('--no-sandbox');
  const child = spawn(chrome(), [...args, 'about:blank'], { stdio: 'ignore' });
  const gone = new Promise((r) => child.once('exit', r));
  let socket;
  try {
    let port;
    for (let i = 0; i < 100 && !port; i++) {
      await wait(100);
      try {
        port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      } catch {}
    }
    if (!port) throw new Error('Chrome did not start.');
    const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    socket = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((yes, no) => ((socket.onopen = yes), (socket.onerror = () => no(new Error('No connection to Chrome.')))));
    const page = connect(socket);
    return await work(page);
  } finally {
    try {
      socket?.send(JSON.stringify({ id: 1e9, method: 'Browser.close' }));
    } catch {}
    await Promise.race([gone, wait(3000)]);
    child.kill();
    await Promise.race([gone, wait(2000)]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    } catch {}
  }
}

function connect(socket) {
  let last = 0;
  const open = new Map();
  const listeners = new Map();
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const p = open.get(m.id);
      open.delete(m.id);
      if (m.error) p?.no(new Error(`${p.method}: ${m.error.message}`));
      else p?.yes(m.result);
    } else for (const f of listeners.get(m.method) ?? []) f(m.params);
  };
  socket.onclose = () => {
    for (const p of open.values()) p.no(new Error('Chrome closed.'));
    open.clear();
  };
  const send = (method, params = {}) =>
    new Promise((yes, no) => {
      open.set(++last, { yes, no, method });
      socket.send(JSON.stringify({ id: last, method, params }));
    });
  const on = (method, f) => listeners.set(method, [...(listeners.get(method) ?? []), f]);
  return { send, on };
}
