import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB_ROOT = path.join(ROOT, 'web');
const EVIDENCE_DIR = path.join(ROOT, 'evidence/phase-6/browser');
const RESULTS_PATH = path.join(ROOT, 'evidence/phase-6/browser-results.json');
const ROUTES = ['/', '/privacy', '/vault', '/judge', '/404.html'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];
const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

const vercelConfig = JSON.parse(fs.readFileSync(path.join(WEB_ROOT, 'vercel.json'), 'utf8'));
const securityHeaders = vercelConfig.headers.find((rule) => rule.source === '/(.*)').headers;
const csp = securityHeaders.find((header) => header.key === 'Content-Security-Policy').value;
const liveStateResponse = await fetch('https://foglaunchpad.tech/api/state', {
  signal: AbortSignal.timeout(10_000),
});
assert.equal(liveStateResponse.status, 200, 'Live BSC 97 state API is required for browser verification');
const liveState = await liveStateResponse.json();
assert.equal(liveState.ok, true);
assert.equal(liveState.chainId, 97);

const routingReport = JSON.parse(fs.readFileSync(path.join(WEB_ROOT, 'evidence/nym-routing-report.json'), 'utf8'));
const evidenceReport = {
  ok: true,
  chainId: 97,
  bscRead: JSON.parse(fs.readFileSync(path.join(WEB_ROOT, 'evidence/bsc-read.json'), 'utf8')),
  flapGateway: JSON.parse(fs.readFileSync(path.join(WEB_ROOT, 'evidence/flap-gateway.json'), 'utf8')),
  nymRoutingReport: routingReport,
};

function formatVaultBalance(wei) {
  const amount = BigInt(wei);
  const whole = amount / 10n ** 18n;
  const fraction = (amount % 10n ** 18n).toString().padStart(18, '0').slice(0, 4);
  return `${whole}.${fraction} tBNB`;
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

const staticServer = http.createServer((request, response) => {
  const url = new URL(request.url || '/', 'http://127.0.0.1');
  const relative = path.posix.normalize(decodeURIComponent(url.pathname)).replace(/^\/+/, '');
  let target = path.join(WEB_ROOT, relative || 'index.html');
  if (!target.startsWith(`${WEB_ROOT}${path.sep}`) && target !== path.join(WEB_ROOT, 'index.html')) {
    sendJson(response, 400, { ok: false, error: 'INVALID_PATH' });
    return;
  }
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }

  const headers = Object.fromEntries(securityHeaders.map(({ key, value }) => [key.toLowerCase(), value]));
  headers['content-type'] = CONTENT_TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream';
  headers['cache-control'] = 'no-store';
  response.writeHead(200, headers);
  fs.createReadStream(target).pipe(response);
});

await new Promise((resolve) => staticServer.listen(0, '127.0.0.1', resolve));
const address = staticServer.address();
const localPreviewOrigin = `http://127.0.0.1:${address.port}`;
const requestedBrowserOrigin = process.env.FOGLAUNCH_BROWSER_ORIGIN?.trim();
if (requestedBrowserOrigin) {
  const parsedOrigin = new URL(requestedBrowserOrigin);
  assert.equal(parsedOrigin.protocol, 'https:', 'Browser target must use HTTPS');
  assert.equal(parsedOrigin.hostname, 'foglaunchpad.tech', 'Browser target must be the authorized production hostname');
  assert.equal(parsedOrigin.pathname, '/', 'Browser target must be an origin URL');
}
const origin = requestedBrowserOrigin || localPreviewOrigin;
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--headless=new'],
});
const results = [];

try {
  for (const route of ROUTES) {
    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 2,
        permissions: ['clipboard-read', 'clipboard-write'],
      });
      await context.addInitScript(() => {
        window.__foglaunchRafRequests = 0;
        window.__foglaunchStyleMutations = [];
        const observer = new MutationObserver((records) => {
          for (const record of records) {
            window.__foglaunchStyleMutations.push({
              target: record.target.tagName,
              oldValue: record.oldValue,
              value: record.target.getAttribute('style'),
            });
          }
        });
        observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['style'], attributeOldValue: true });
        const requestAnimationFrame = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (callback) => {
          window.__foglaunchRafRequests += 1;
          return requestAnimationFrame(callback);
        };
      });

      const page = await context.newPage();
      const consoleErrors = [];
      const pageErrors = [];
      const failedRequests = [];
      const badResponses = [];
      let visibleAnimationFramesPerSecond = null;
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text());
      });
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('requestfailed', (request) => {
        const error = request.failure()?.errorText;
        if (error !== 'net::ERR_ABORTED') failedRequests.push({ url: request.url(), error });
      });
      page.on('response', (response) => {
        if (response.status() >= 400) badResponses.push({ url: response.url(), status: response.status() });
      });
      await page.route('**/api/**', async (intercepted) => {
        const pathname = new URL(intercepted.request().url()).pathname;
        if (pathname === '/api/state') {
          await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(liveState) });
        } else if (pathname === '/api/routing-report') {
          await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(routingReport) });
        } else if (pathname === '/api/evidence') {
          await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(evidenceReport) });
        } else {
          await intercepted.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ ok: false }) });
        }
      });

      const response = await page.goto(`${origin}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
      await page.waitForTimeout(1200);
      const initial = await page.evaluate(() => ({
        title: document.title,
        lang: document.documentElement.lang,
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        inlineStyles: document.querySelectorAll('style, [style]').length,
        svgCount: document.querySelectorAll('svg').length,
        codeCount: document.querySelectorAll('code').length,
        unlabeledControls: [...document.querySelectorAll('button, input, select, textarea, [role="button"]')]
          .filter((control) => {
            const name = control.getAttribute('aria-label') || control.innerText || (control.labels?.length ? control.labels[0].innerText : '') || control.title;
            return !control.disabled && !String(name || '').trim();
          })
          .map((control) => control.outerHTML.slice(0, 160)),
        smallTouchTargets: [...document.querySelectorAll('a, button, input, select, textarea, [role="button"]')]
          .filter((control) => {
            const rect = control.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && (rect.width < 44 || rect.height < 44);
          })
          .map((control) => ({ tag: control.tagName, id: control.id, className: control.className, html: control.outerHTML.slice(0, 180), label: (control.innerText || control.getAttribute('aria-label') || '').trim(), width: Math.round(control.getBoundingClientRect().width), height: Math.round(control.getBoundingClientRect().height), computedHeight: getComputedStyle(control).height }))
          .slice(0, 20),
      }));
      assert.equal(response?.status(), 200, `${route} should return HTTP 200`);
      assert.ok(initial.title, `${route} requires a document title`);
      assert.ok(initial.lang.startsWith('en'), `${route} should start in English`);
      assert.equal(initial.inlineStyles, 0, `${route} should have no runtime inline style before screenshots`);
      assert.equal(initial.svgCount, 0, `${route} must render ZERO <svg> elements (strict no-SVG policy)`);
      if (route === '/') assert.equal((await page.locator('#nym-exit-ip').innerText()).trim(), routingReport.sourceIpCheck.mixnetIp);
      if (route === '/privacy') assert.equal((await page.locator('#nym-report-exit').innerText()).trim(), routingReport.sourceIpCheck.mixnetIp);

      await page.keyboard.press('Tab');
      const keyboardFocus = await page.evaluate(() => ({
        name: document.activeElement?.getAttribute('aria-label') || document.activeElement?.innerText || document.activeElement?.textContent,
        outline: getComputedStyle(document.activeElement).outlineStyle,
      }));
      assert.match(String(keyboardFocus.name).toLowerCase(), /skip to main content/);
      assert.notEqual(keyboardFocus.outline, 'none', `${route} needs a visible keyboard focus indicator`);
      await page.locator('#language').focus();

      const screenshotBase = `${route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')}-${viewport.width}`;
      const screenshotPaths = {};
      await page.screenshot({ path: path.join(EVIDENCE_DIR, `${screenshotBase}-en.jpg`), type: 'jpeg', quality: 72 });
      await clearScreenshotStyleAttributes(page);

      const languageToggle = page.locator('#language');
      assert.equal(await languageToggle.count(), 1, `${route} needs a language toggle`);
      const codeBefore = await page.locator('code').count();
      await languageToggle.click();
      await page.waitForFunction(() => document.documentElement.lang.startsWith('zh'));
      const chineseState = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        codeCount: document.querySelectorAll('code').length,
        scrollWidth: document.documentElement.scrollWidth,
        width: document.documentElement.clientWidth,
        height: document.documentElement.scrollHeight,
      }));
      assert.equal(chineseState.codeCount, codeBefore, `${route} should preserve code nodes in Chinese`);
      assert.equal(chineseState.scrollWidth, chineseState.width, `${route} should not overflow horizontally in Chinese`);
      if (route === '/privacy') {
        assert.equal((await page.locator('#nym-report-exit').innerText()).trim(), routingReport.sourceIpCheck.mixnetIp);
      }
      await page.screenshot({ path: path.join(EVIDENCE_DIR, `${screenshotBase}-zh.jpg`), type: 'jpeg', quality: 72 });
      await clearScreenshotStyleAttributes(page);

      await languageToggle.click();
      await page.waitForFunction(() => document.documentElement.lang.startsWith('en'));
      assert.equal(await page.locator('code').count(), codeBefore, `${route} should restore code nodes in English`);

      if (route === '/') {
        assert.match((await page.locator('#arena .eyebrow').innerText()).toLowerCase(), /synthetic|simulation/);
        assert.equal(await page.locator('#demo-cinema-video source').getAttribute('src'), '/media/foglaunch-cinema.mp4');
        await page.locator('.planet-pill[data-planet="fog-r1"]').click();
        const activePlanet = await page.evaluate(() => ({
          tag: document.getElementById('pi-tag').textContent,
          vote: document.getElementById('pi-vote').textContent,
          vault: document.getElementById('pi-vault').textContent,
        }));
        assert.match(activePlanet.tag, /LIVE BSC 97|BSC 97 实网/);
        assert.match(activePlanet.vote, /encrypted bids|密文出价/);
        assert.equal(activePlanet.vault, formatVaultBalance(liveState.campaign.vaultBalanceWei));
        await page.locator('.planet-pill[data-planet="fog-r3"]').click();
        assert.equal((await page.locator('#pi-vault').innerText()).trim(), '—');

        if (viewport.width === 1440) {
          await page.evaluate(() => document.getElementById('governance').scrollIntoView({ block: 'start', behavior: 'instant' }));
          await page.waitForTimeout(1050);
          const offscreenStart = await page.evaluate(() => window.__foglaunchRafRequests);
          await page.waitForTimeout(500);
          const offscreenEnd = await page.evaluate(() => window.__foglaunchRafRequests);
          assert.ok(offscreenEnd - offscreenStart <= 2, `Offscreen canvas animations should pause (got ${offscreenEnd - offscreenStart} rAF)`);

          await page.evaluate(() => document.getElementById('planetMapCanvas').scrollIntoView({ block: 'center', behavior: 'instant' }));
          await page.waitForTimeout(120);
          const visibleStart = await page.evaluate(() => window.__foglaunchRafRequests);
          await page.waitForTimeout(1000);
          const visibleEnd = await page.evaluate(() => window.__foglaunchRafRequests);
          visibleAnimationFramesPerSecond = visibleEnd - visibleStart;
          assert.ok(visibleAnimationFramesPerSecond >= 20, `Visible canvas animation should render at least 20 frames per second (got ${visibleAnimationFramesPerSecond})`);

          await page.evaluate(() => document.getElementById('governance').scrollIntoView({ block: 'start', behavior: 'instant' }));
          await page.waitForTimeout(500);
          const pausedStart = await page.evaluate(() => window.__foglaunchRafRequests);
          await page.waitForTimeout(500);
          const pausedEnd = await page.evaluate(() => window.__foglaunchRafRequests);
          assert.ok(pausedEnd - pausedStart <= 2, `Canvas animation should pause after leaving the viewport (got ${pausedEnd - pausedStart} rAF)`);

          await page.evaluate(() => window.scrollTo(0, 0));
          await page.waitForTimeout(200);
          await page.locator('#hero-sim-reveal-btn').click();
          await page.waitForTimeout(250);
          await page.locator('#arena-btn-whale').click();
          await page.waitForTimeout(120);

          const coreCanvas = page.locator('#cipher-core-3d');
          const beforeResize = await coreCanvas.evaluate((canvas) => ({
            cssWidth: canvas.getBoundingClientRect().width,
            pixelWidth: canvas.width,
          }));
          assert.ok(beforeResize.pixelWidth >= beforeResize.cssWidth * 1.9, 'Cipher Core canvas should use HiDPI backing pixels');

          await page.setViewportSize({ width: 390, height: 844 });
          await page.waitForTimeout(150);
          const afterResize = await coreCanvas.evaluate((canvas) => ({
            cssWidth: canvas.getBoundingClientRect().width,
            pixelWidth: canvas.width,
          }));
          assert.ok(afterResize.pixelWidth >= afterResize.cssWidth * 1.9, 'Canvas backing pixels should follow responsive resize');
          await page.setViewportSize({ width: 1440, height: 900 });
          await page.waitForTimeout(150);

          const pointerEvents = await page.evaluate(() => {
            const canvas = document.getElementById('cipher-core-3d');
            const events = [];
            canvas.addEventListener('pointerdown', (event) => events.push(`${event.type}:${event.pointerType}`));
            window.addEventListener('pointermove', (event) => events.push(`${event.type}:${event.pointerType}`));
            window.addEventListener('pointerup', (event) => events.push(`${event.type}:${event.pointerType}`));
            canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: 10, clientY: 10 }));
            window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch', clientX: 28, clientY: 24 }));
            window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', clientX: 28, clientY: 24 }));
            return events;
          });
          assert.deepEqual(pointerEvents, ['pointerdown:touch', 'pointermove:touch', 'pointerup:touch']);
        }
      }

      if (route === '/vault' && viewport.width === 1440) {
        await page.locator('#gen-stealth-btn').click();
        const illustration = JSON.parse(await page.locator('#stealth-output').innerText());
        assert.equal(illustration.illustrationOnly, true);
        assert.match(illustration.note, /not a valid ERC-5564 payload/);
        await page.locator('#scan-stealth-btn').click();
        assert.equal(await page.locator('#scan-results .scan-item').count(), 8);
        assert.equal(await page.locator('#scan-results .match strong').innerText(), 'SAMPLE MATCH · NOT A CLAIM');
      }

      for (let y = 0; y < initial.height; y += viewport.height) {
        await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
        await page.waitForTimeout(80);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);

      const last = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        inlineStyles: document.querySelectorAll('style, [style]').length,
        svgCount: document.querySelectorAll('svg').length,
        inlineStyleNodes: [...document.querySelectorAll('style, [style]')].map((node) => node.outerHTML.slice(0, 240)),
        inlineStyleMutations: window.__foglaunchStyleMutations,
      }));
      assert.equal(last.scrollWidth, last.width, `${route} should not overflow horizontally`);
      assert.equal(last.inlineStyles, 0, `${route} inline style nodes: ${JSON.stringify(last.inlineStyleNodes)} mutations: ${JSON.stringify(last.inlineStyleMutations)}`);
      assert.equal(last.svgCount, 0, `${route} must have ZERO <svg> elements after interactions`);
      if (viewport.width === 390) {
        assert.ok(last.height <= viewport.height * 12, `${route} exceeds twelve mobile screens`);
        assert.equal(initial.unlabeledControls.length, 0, `${route} has controls without accessible names`);
        assert.deepEqual(initial.smallTouchTargets, [], `${route} has touch targets smaller than 44 × 44 CSS pixels`);
      }
      assert.deepEqual(pageErrors, [], `${route} emitted page errors`);
      assert.deepEqual(consoleErrors, [], `${route} emitted console errors`);
      assert.deepEqual(failedRequests, [], `${route} had failed network requests`);
      assert.deepEqual(badResponses, [], `${route} had HTTP error responses`);

      screenshotPaths.en = `evidence/phase-6/browser/${screenshotBase}-en.jpg`;
      screenshotPaths.zh = `evidence/phase-6/browser/${screenshotBase}-zh.jpg`;
      results.push({
        route,
        viewport,
        httpStatus: response.status(),
        title: initial.title,
        documentHeight: last.height,
        horizontalOverflow: false,
        inlineStyles: last.inlineStyles,
        codePreservedAcrossLanguages: chineseState.codeCount === codeBefore,
        accessibleControlNames: initial.unlabeledControls.length === 0,
        smallTouchTargets: viewport.width === 390 ? initial.smallTouchTargets : [],
        visibleAnimationFramesPerSecond,
        screenshots: screenshotPaths,
        consoleErrors,
        pageErrors,
        failedRequests,
        badResponses,
      });

      await context.close();
    }
  }

  const reducedMotionContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  });
  await reducedMotionContext.addInitScript(() => {
    window.__foglaunchRafRequests = 0;
    const requestAnimationFrame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      window.__foglaunchRafRequests += 1;
      return requestAnimationFrame(callback);
    };
  });
  const reducedMotionPage = await reducedMotionContext.newPage();
  await reducedMotionPage.route('**/api/**', async (intercepted) => {
    const pathname = new URL(intercepted.request().url()).pathname;
    if (pathname === '/api/state') {
      await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(liveState) });
    } else {
      await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(routingReport) });
    }
  });
  await reducedMotionPage.goto(`${origin}/`, { waitUntil: 'networkidle' });
  await reducedMotionPage.waitForTimeout(500);
  const reducedMotionRafStart = await reducedMotionPage.evaluate(() => window.__foglaunchRafRequests);
  await reducedMotionPage.waitForTimeout(500);
  const reducedMotionRafIdle = await reducedMotionPage.evaluate(() => window.__foglaunchRafRequests);
  assert.ok(reducedMotionRafIdle - reducedMotionRafStart <= 2, 'Reduced motion should keep canvas frames idle');
  await reducedMotionPage.locator('#cipher-core-3d').hover();
  await reducedMotionPage.mouse.move(560, 440);
  await reducedMotionPage.waitForTimeout(100);
  const reducedMotionRafInteraction = await reducedMotionPage.evaluate(() => window.__foglaunchRafRequests);
  assert.ok(reducedMotionRafInteraction > reducedMotionRafIdle, 'Reduced motion canvas should redraw after pointer interaction');
  await reducedMotionContext.close();

  const judgeContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const judgePage = await judgeContext.newPage();
  await judgePage.route('**/api/**', async (intercepted) => {
    const pathname = new URL(intercepted.request().url()).pathname;
    if (pathname === '/api/state') {
      await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(liveState) });
    } else if (pathname === '/api/routing-report') {
      await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(routingReport) });
    } else {
      await intercepted.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(evidenceReport) });
    }
  });
  await judgePage.goto(`${origin}/judge`, { waitUntil: 'networkidle' });
  await judgePage.locator('#run-live-probe-btn').click();
  await judgePage.waitForFunction(() => [...document.querySelectorAll('.probe-status')].every((node) => node.textContent.includes('VERIFIED')),
    { timeout: 30_000 });
  const probes = await judgePage.locator('.probe-status').allTextContents();
  assert.ok(probes.some((text) => text.includes('v1.2.2')));
  assert.ok(probes.some((text) => text.includes('v1.2.1')));

  await judgePage.locator('[data-copy="0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90"]').click();
  const copiedAddress = await judgePage.evaluate(() => navigator.clipboard.readText());
  assert.equal(copiedAddress, '0x1a230C54F7EeE104e34AA24f2313AA555A7C3D90');
  await judgeContext.close();

  const report = {
    browser: await browser.version(),
    headless: true,
    launchArgument: '--headless=new',
    deviceScaleFactor: 2,
    origin: requestedBrowserOrigin ? 'https://foglaunchpad.tech' : 'local headless preview',
    createdAt: new Date().toISOString(),
    liveChainId: liveState.chainId,
    liveBlockNumber: liveState.blockNumber,
    judgeProbeResults: probes,
    observedCanvasFps: results.find((item) => item.route === '/' && item.viewport.width === 1440)?.visibleAnimationFramesPerSecond,
    reducedMotionIdleFrames: reducedMotionRafIdle - reducedMotionRafStart,
    reducedMotionInteractionFrames: reducedMotionRafInteraction - reducedMotionRafIdle,
    results,
  };
  fs.writeFileSync(RESULTS_PATH, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({
    routes: results.length,
    screenshots: results.length * 2,
    liveChainId: report.liveChainId,
    liveBlockNumber: report.liveBlockNumber,
    judgeProbeResults: probes,
    observedCanvasFps: results.find((item) => item.route === '/' && item.viewport.width === 1440)?.visibleAnimationFramesPerSecond,
    reducedMotionIdleFrames: reducedMotionRafIdle - reducedMotionRafStart,
    reducedMotionInteractionFrames: reducedMotionRafInteraction - reducedMotionRafIdle,
    undersizedMobileTargets: results.filter((item) => item.viewport.width === 390).flatMap((item) => item.smallTouchTargets),
    resultsPath: 'evidence/phase-6/browser-results.json',
  }, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => staticServer.close(resolve));
}

async function clearScreenshotStyleAttributes(page) {
  const inlineDeclarations = await page.evaluate(() => {
    const elements = [...document.querySelectorAll('[style]')];
    const declarations = elements.map((element) => element.getAttribute('style')).filter(Boolean);
    for (const element of elements) {
      if (!element.getAttribute('style')) element.removeAttribute('style');
    }
    return declarations;
  });
  assert.deepEqual(inlineDeclarations, [], 'Screenshot harness introduced unexpected inline declarations');
}
