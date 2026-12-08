import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { config } from './app/core/config';

/*
 * Start-up sequence (the Luvana logo + spinner in index.html is already on screen):
 *  1. read /config.json to learn where the backend lives
 *  2. keep asking the backend if it is awake (a free Render server can take up to a minute to start)
 *  3. start the app behind the loading screen, then fade the loading screen away
 */

const BACKEND_WAIT_MS = 3 * 60 * 1000;

function setMessage(text: string): void {
  const el = document.getElementById('splash-msg');
  if (el) {
    el.textContent = text;
  }
}

async function loadConfig(): Promise<void> {
  try {
    const res = await fetch('/config.json', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      config.apiBase = String(json.apiBase ?? '').trim().replace(/\/+$/, '');
    }
  } catch {
    /* no config file: the backend is on the same website */
  }
}

/** Why the last health check failed (shown on the loading screen after a while, to help with setup). */
let lastProblem = '';

async function backendIsAwake(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  const where = config.apiBase || location.origin;
  try {
    const res = await fetch(config.apiBase + '/actuator/health', { cache: 'no-store', signal: controller.signal });
    let body: { status?: string } | null = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (body?.status === 'UP') {
      lastProblem = '';
      return true;
    }
    if (body?.status) {
      lastProblem = `The server at ${where} answered "${body.status}". Check its database settings (DATABASE_URL) in Render.`;
    } else if (!config.apiBase) {
      lastProblem = 'This website does not know where the server is. In Render, open the luvana-web service, set API_BASE to the luvana server address, and redeploy it.';
    } else {
      lastProblem = `${where} is not answering with a health report yet (HTTP ${res.status}). It may still be waking up.`;
    }
    return false;
  } catch {
    lastProblem = config.apiBase
      ? `The browser could not reach ${where}. If this keeps going, set CORS_ALLOWED_ORIGINS on the luvana server to exactly ${location.origin} (no slash at the end) and check that API_BASE is correct.`
      : 'Could not reach the server.';
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function showDetail(text: string): void {
  const splash = document.getElementById('splash');
  if (!splash || !text) {
    return;
  }
  let el = document.getElementById('splash-detail');
  if (!el) {
    el = document.createElement('p');
    el.id = 'splash-detail';
    el.style.cssText = 'max-width:340px;margin:0;font-size:12px;line-height:1.5;opacity:.75;word-break:break-word';
    splash.appendChild(el);
  }
  el.textContent = text;
}

async function waitForBackend(): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < BACKEND_WAIT_MS) {
    if (await backendIsAwake()) {
      return true;
    }
    if (Date.now() - started > 6_000) {
      setMessage('Waking up Luvana… this can take up to a minute the first time.');
    }
    if (Date.now() - started > 25_000) {
      showDetail(lastProblem);
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  return false;
}

function showRetry(): void {
  setMessage("Luvana is taking longer than usual to wake up.");
  showDetail(lastProblem);
  const splash = document.getElementById('splash');
  if (splash && !splash.querySelector('button')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Try again';
    button.addEventListener('click', () => location.reload());
    splash.appendChild(button);
  }
}

function revealApp(): void {
  const splash = document.getElementById('splash');
  if (splash) {
    splash.classList.add('hide'); // fades out
    setTimeout(() => splash.remove(), 600);
  }
}

async function start(): Promise<void> {
  await loadConfig();
  if (!(await waitForBackend())) {
    showRetry();
    return;
  }
  await bootstrapApplication(AppComponent, appConfig);
  revealApp();
}

start().catch((err) => {
  console.error(err);
  showRetry();
});

// Lets phones "Add to Home Screen" and reopen the app quickly. Only on HTTPS (the deployed site),
// so local `ng serve` development never serves stale files.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* the app works fine without it */
    });
  });
}
