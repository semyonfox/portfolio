#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import zlib from 'node:zlib';

const ROOT_DIR = path.resolve(import.meta.dirname, '../..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DEFAULT_OUT = path.join(ROOT_DIR, 'tools/bench/results/latest.json');

const HTTP_ROUTES = [
  { slug: 'home', path: '/' },
  { slug: 'projects', path: '/projects/' },
  { slug: 'blog', path: '/blog/' },
  { slug: 'cv', path: '/cv/' },
  { slug: 'gallery', path: '/gallery/' },
  { slug: 'people', path: '/people/' },
  { slug: 'games', path: '/games/' },
  { slug: 'index_md', path: '/index.md' },
];

const BROWSER_ROUTES = [
  { slug: 'home', path: '/' },
  { slug: 'projects', path: '/projects/' },
  { slug: 'blog', path: '/blog/' },
  { slug: 'cv', path: '/cv/' },
  { slug: 'gallery', path: '/gallery/' },
  { slug: 'people', path: '/people/' },
];

function parseArgs(argv) {
  const opts = {
    out: DEFAULT_OUT,
    tag: 'default',
    skipBuild: false,
    skipBrowser: false,
    runs: 10,
    browserRuns: 3,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out' && argv[i + 1]) {
      opts.out = path.resolve(argv[++i]);
    } else if ((arg === '--tag' || arg === '--variant') && argv[i + 1]) {
      opts.tag = argv[++i];
    } else if (arg === '--skip-build') {
      opts.skipBuild = true;
    } else if (arg === '--skip-browser') {
      opts.skipBrowser = true;
    } else if (arg === '--runs' && argv[i + 1]) {
      opts.runs = Math.max(1, Number.parseInt(argv[++i], 10) || 10);
    } else if (arg === '--browser-runs' && argv[i + 1]) {
      opts.browserRuns = Math.max(1, Number.parseInt(argv[++i], 10) || 3);
    } else if (arg === '--help' || arg === '-h') {
      console.log(`Usage: tools/bench/run.sh [options]

Options:
  --out <path>         Write JSON report to <path> (default: tools/bench/results/latest.json)
  --tag <name>         Label/variant name for this run (alias: --variant, default: default)
  --skip-build         Skip 'pnpm run build' and measure existing dist/
  --skip-browser       Skip headless Chromium Web Vitals collection
  --runs <n>           HTTP latency iterations per route (default: 10)
  --browser-runs <n>   Chromium page loads per route, taking median (default: 3)
  -h, --help           Show this help
`);
      process.exit(0);
    }
  }
  return opts;
}

function gitInfo() {
  const run = (args) => {
    try {
      return execFileSync('git', args, {
        cwd: ROOT_DIR,
        encoding: 'utf8',
      }).trim();
    } catch {
      return '';
    }
  };
  return {
    commit: run(['rev-parse', 'HEAD']) || 'unknown',
    commitShort: run(['rev-parse', '--short', 'HEAD']) || 'unknown',
    branch: run(['rev-parse', '--abbrev-ref', 'HEAD']) || 'unknown',
    dirty: run(['status', '--porcelain']).length > 0,
  };
}

function round(n, decimals = 2) {
  if (!Number.isFinite(n)) return 0;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.ceil((p / 100) * sorted.length) - 1,
  );
  return sorted[Math.max(0, idx)];
}

function summarizeMs(values) {
  if (values.length === 0) {
    return { min: 0, p50: 0, p95: 0, max: 0, mean: 0, n: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  return {
    min: round(sorted[0], 2),
    p50: round(percentile(sorted, 50), 2),
    p95: round(percentile(sorted, 95), 2),
    max: round(sorted[sorted.length - 1], 2),
    mean: round(sum / sorted.length, 2),
    n: sorted.length,
  };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function runBuild() {
  const start = performance.now();
  const gnuTime = '/usr/bin/time';
  let peakRssMb = null;

  if (fs.existsSync(gnuTime)) {
    const rssFile = path.join(
      os.tmpdir(),
      `portfolio-bench-rss-${process.pid}-${Date.now()}.txt`,
    );
    try {
      execFileSync(
        gnuTime,
        ['-f', '%M', '-o', rssFile, 'pnpm', 'run', 'build'],
        {
          cwd: ROOT_DIR,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      );
      if (fs.existsSync(rssFile)) {
        const kb = Number.parseInt(fs.readFileSync(rssFile, 'utf8').trim(), 10);
        if (Number.isFinite(kb) && kb > 0) {
          peakRssMb = round(kb / 1024, 2);
        }
      }
    } finally {
      try {
        fs.rmSync(rssFile, { force: true });
      } catch {
        // ignore cleanup error
      }
    }
  } else {
    execFileSync('pnpm', ['run', 'build'], {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }

  const durationMs = performance.now() - start;
  const result = {
    duration_ms: round(durationMs, 1),
  };
  if (peakRssMb !== null) {
    result.build_peak_rss_mb = peakRssMb;
  }
  return result;
}

function classifyAsset(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.html' || ext === '.htm') return 'html';
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return 'js';
  if (ext === '.css') return 'css';
  if (
    [
      '.png',
      '.jpg',
      '.jpeg',
      '.webp',
      '.avif',
      '.gif',
      '.svg',
      '.ico',
    ].includes(ext)
  )
    return 'image';
  if (['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(ext)) return 'font';
  return 'other';
}

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function measureBundle() {
  const files = walkFiles(DIST_DIR);
  const metrics = {
    total_files: files.length,
    total_raw_bytes: 0,
    total_gzip_bytes: 0,
    html_raw_bytes: 0,
    html_gzip_bytes: 0,
    js_raw_bytes: 0,
    js_gzip_bytes: 0,
    css_raw_bytes: 0,
    css_gzip_bytes: 0,
    image_raw_bytes: 0,
    image_gzip_bytes: 0,
    font_raw_bytes: 0,
    font_gzip_bytes: 0,
    other_raw_bytes: 0,
    other_gzip_bytes: 0,
    largest_asset_bytes: 0,
    largest_js_bytes: 0,
    largest_css_bytes: 0,
  };

  for (const file of files) {
    const buf = fs.readFileSync(file);
    const raw = buf.byteLength;
    const gz = zlib.gzipSync(buf, { level: 6 }).byteLength;
    const cat = classifyAsset(file);

    metrics.total_raw_bytes += raw;
    metrics.total_gzip_bytes += gz;
    metrics[`${cat}_raw_bytes`] += raw;
    metrics[`${cat}_gzip_bytes`] += gz;

    if (raw > metrics.largest_asset_bytes) metrics.largest_asset_bytes = raw;
    if (cat === 'js' && raw > metrics.largest_js_bytes)
      metrics.largest_js_bytes = raw;
    if (cat === 'css' && raw > metrics.largest_css_bytes)
      metrics.largest_css_bytes = raw;
  }

  return metrics;
}

function httpGetTimed(urlStr) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    let ttfb = 0;
    let bytes = 0;
    const req = http.get(urlStr, (res) => {
      ttfb = performance.now() - start;
      res.on('data', (chunk) => {
        bytes += chunk.byteLength;
      });
      res.on('end', () => {
        resolve({
          status: res.statusCode ?? 0,
          rawBytes: bytes,
          ttfbMs: ttfb,
          totalMs: performance.now() - start,
        });
      });
    });
    req.on('error', reject);
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.pdf': 'application/pdf',
};

function startStaticServer(rootDir, port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(rootDir, safePath);

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      } else if (
        !fs.existsSync(filePath) &&
        fs.existsSync(`${filePath}.html`)
      ) {
        filePath = `${filePath}.html`;
      }

      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        const notFound = path.join(rootDir, '404.html');
        if (fs.existsSync(notFound)) {
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          fs.createReadStream(notFound).pipe(res);
        } else {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
        }
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

async function measureHttpRoute(baseUrl, routePath, runs) {
  const url = `${baseUrl}${routePath}`;
  // Warmup
  await httpGetTimed(url);
  await httpGetTimed(url);

  const ttfbs = [];
  const totals = [];
  let status = 0;
  let rawBytes = 0;

  for (let i = 0; i < runs; i++) {
    const res = await httpGetTimed(url);
    status = res.status;
    rawBytes = res.rawBytes;
    ttfbs.push(res.ttfbMs);
    totals.push(res.totalMs);
  }

  const ttfbStats = summarizeMs(ttfbs);
  const totalStats = summarizeMs(totals);

  return {
    status,
    raw_bytes: rawBytes,
    n: totalStats.n,
    min_ms: totalStats.min,
    p50_ms: totalStats.p50,
    p95_ms: totalStats.p95,
    max_ms: totalStats.max,
    mean_ms: totalStats.mean,
    ttfb_min_ms: ttfbStats.min,
    ttfb_p50_ms: ttfbStats.p50,
    ttfb_p95_ms: ttfbStats.p95,
    ttfb_max_ms: ttfbStats.max,
    ttfb_mean_ms: ttfbStats.mean,
    total_p50_ms: totalStats.p50,
    total_p95_ms: totalStats.p95,
  };
}

function findChromeBinary() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      const found = execFileSync('which', [bin], { encoding: 'utf8' }).trim();
      if (found) return found;
    } catch {
      // continue
    }
  }
  const pwRoot = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(pwRoot)) {
    const dirs = fs
      .readdirSync(pwRoot)
      .filter((d) => d.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const d of dirs) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const candidate = path.join(pwRoot, d, sub);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
      this.ws.addEventListener('message', (event) => {
        const msg = JSON.parse(String(event.data));
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message || 'CDP error'));
          else res(msg.result);
        } else if (msg.method && this.listeners.has(msg.method)) {
          for (const fn of this.listeners.get(msg.method)) {
            fn(msg.params);
          }
        }
      });
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function waitForCdpTarget(port, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find(
          (t) => t.type === 'page' && t.webSocketDebuggerUrl,
        );
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Timed out waiting for Chromium CDP target');
}

async function measureBrowserVitals(
  chromePath,
  baseUrl,
  routes,
  browserRuns = 3,
) {
  const debugPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'portfolio-bench-chrome-'),
  );
  const chrome = spawn(
    chromePath,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      '--window-size=1280,800',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  const results = {};
  let client;

  try {
    const wsUrl = await waitForCdpTarget(debugPort);
    client = new CdpClient(wsUrl);
    await client.connect();

    await client.send('Page.enable');
    await client.send('Network.enable');
    await client.send('Runtime.enable');
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });

    // Inject PerformanceObserver for LCP & CLS before any document script runs
    await client.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__benchVitals = { lcp: 0, cls: 0 };
        try {
          new PerformanceObserver((list) => {
            const entries = list.getEntries();
            if (entries.length) {
              window.__benchVitals.lcp = entries[entries.length - 1].startTime;
            }
          }).observe({ type: 'largest-contentful-paint', buffered: true });
        } catch {}
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) {
                window.__benchVitals.cls += entry.value;
              }
            }
          }).observe({ type: 'layout-shift', buffered: true });
        } catch {}
      `,
    });

    // Warm up the renderer/font/GPU pipeline before measuring routes
    await client.send('Page.navigate', { url: `${baseUrl}/` });
    await new Promise((r) => setTimeout(r, 800));

    for (const route of routes) {
      const samples = {
        ttfb_ms: [],
        fcp_ms: [],
        lcp_ms: [],
        cls: [],
        dom_content_loaded_ms: [],
        load_ms: [],
        transfer_bytes: [],
        resource_count: [],
      };

      for (let runIdx = 0; runIdx < browserRuns; runIdx++) {
        // Navigate to about:blank between runs so navigation timing & paint entries reset cleanly
        await client.send('Page.navigate', { url: 'about:blank' });
        await new Promise((r) => setTimeout(r, 80));

        let transferBytes = 0;
        let resourceCount = 0;
        const onLoadingFinished = (params) => {
          transferBytes += params.encodedDataLength || 0;
          resourceCount += 1;
        };
        client.listeners.set('Network.loadingFinished', [onLoadingFinished]);

        let loadResolve;
        const loadPromise = new Promise((r) => {
          loadResolve = r;
        });
        client.listeners.set('Page.loadEventFired', [() => loadResolve()]);

        await client.send('Page.navigate', { url: `${baseUrl}${route.path}` });
        await Promise.race([
          loadPromise,
          new Promise((r) => setTimeout(r, 15000)),
        ]);
        // Allow LCP/CLS observers to settle
        await new Promise((r) => setTimeout(r, 350));

        const evalRes = await client.send('Runtime.evaluate', {
          returnByValue: true,
          expression: `(() => {
            const nav = performance.getEntriesByType('navigation')[0];
            const paints = performance.getEntriesByType('paint');
            const fcp = paints.find((p) => p.name === 'first-contentful-paint');
            const v = window.__benchVitals || { lcp: 0, cls: 0 };
            return {
              ttfb_ms: nav ? nav.responseStart - nav.requestStart : 0,
              fcp_ms: fcp ? fcp.startTime : 0,
              lcp_ms: v.lcp || (fcp ? fcp.startTime : 0),
              cls: v.cls || 0,
              dom_content_loaded_ms: nav ? nav.domContentLoadedEventEnd : 0,
              load_ms: nav ? nav.loadEventEnd : 0,
            };
          })()`,
        });

        const val = evalRes.result?.value || {};
        samples.ttfb_ms.push(val.ttfb_ms ?? 0);
        samples.fcp_ms.push(val.fcp_ms ?? 0);
        samples.lcp_ms.push(val.lcp_ms ?? 0);
        samples.cls.push(val.cls ?? 0);
        samples.dom_content_loaded_ms.push(val.dom_content_loaded_ms ?? 0);
        samples.load_ms.push(val.load_ms ?? 0);
        samples.transfer_bytes.push(transferBytes);
        samples.resource_count.push(resourceCount);
      }

      const loadStats = summarizeMs(samples.load_ms);
      const fcpStats = summarizeMs(samples.fcp_ms);
      const lcpStats = summarizeMs(samples.lcp_ms);

      results[`vitals_${route.slug}`] = {
        n: loadStats.n,
        min_ms: loadStats.min,
        p50_ms: loadStats.p50,
        p95_ms: loadStats.p95,
        max_ms: loadStats.max,
        mean_ms: loadStats.mean,
        ttfb_ms: round(percentile(samples.ttfb_ms, 50), 2),
        fcp_ms: fcpStats.p50,
        fcp_min_ms: fcpStats.min,
        lcp_ms: lcpStats.p50,
        lcp_min_ms: lcpStats.min,
        cls: round(percentile(samples.cls, 50), 4),
        dom_content_loaded_ms: round(
          percentile(samples.dom_content_loaded_ms, 50),
          2,
        ),
        load_ms: loadStats.p50,
        transfer_bytes: Math.round(percentile(samples.transfer_bytes, 50)),
        resource_count: Math.round(percentile(samples.resource_count, 50)),
      };
    }
  } finally {
    if (client) client.close();
    chrome.kill('SIGTERM');
    await new Promise((r) => {
      const t = setTimeout(r, 2000);
      chrome.once('exit', () => {
        clearTimeout(t);
        r();
      });
    });
    try {
      fs.rmSync(userDataDir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
    } catch {
      // ignore temp profile cleanup races
    }
  }

  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const load1Start = round(os.loadavg()[0], 2);
  const git = gitInfo();
  const scenarios = {};

  if (!opts.skipBuild) {
    console.error('[bench] Running production build...');
    scenarios.build = runBuild();
  }

  console.error('[bench] Measuring bundle & asset sizes in dist/...');
  scenarios.bundle = measureBundle();

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.error(`[bench] Starting static preview server on ${baseUrl}...`);
  const server = await startStaticServer(DIST_DIR, port);

  try {
    console.error(
      `[bench] Measuring HTTP route latency (${opts.runs} runs/route)...`,
    );
    for (const route of HTTP_ROUTES) {
      scenarios[`route_http_${route.slug}`] = await measureHttpRoute(
        baseUrl,
        route.path,
        opts.runs,
      );
    }

    if (!opts.skipBrowser) {
      const chromePath = findChromeBinary();
      if (chromePath) {
        console.error(
          `[bench] Measuring headless Chromium Web Vitals (${opts.browserRuns} runs/route, ${chromePath})...`,
        );
        const vitals = await measureBrowserVitals(
          chromePath,
          baseUrl,
          BROWSER_ROUTES,
          opts.browserRuns,
        );
        Object.assign(scenarios, vitals);
      } else {
        console.error(
          '[bench] Skipping browser Web Vitals (no Chromium/Chrome binary found).',
        );
      }
    }
  } finally {
    await new Promise((r) => server.close(r));
  }

  const load1End = round(os.loadavg()[0], 2);
  const report = {
    commit: git.commit,
    commitShort: git.commitShort,
    branch: git.branch,
    dirty: git.dirty,
    variant: opts.tag,
    tag: opts.tag,
    timestamp: new Date().toISOString(),
    host: {
      cores: os.cpus().length,
      load1_start: load1Start,
      load1_end: load1End,
      kernel: `${os.type()} ${os.release()}`,
      runtime: `node ${process.version}`,
    },
    nodeVersion: process.version,
    scenarios,
  };

  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(opts.out, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.error(`[bench] Wrote benchmark report to ${opts.out}`);
  console.log(opts.out);
}

main().catch((err) => {
  console.error('[bench] Fatal error:', err);
  process.exit(1);
});
