import crypto from 'node:crypto';
import dc from 'node:diagnostics_channel';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMixFetch, disconnectMixTunnel, setupMixTunnel } from '@nymproject/mix-fetch';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const echoUrl = 'https://api.ipify.org?format=json';
const startedAt = Date.now();
const connections = [];
let phase = 'setup';
let exitStatus = 0;
const reportLog = console.log.bind(console);
const originalConsoleMethods = {
  log: console.log,
  info: console.info,
  warn: console.warn,
  error: console.error,
  debug: console.debug,
};
for (const method of Object.keys(originalConsoleMethods)) console[method] = () => {};
const onSocket = ({ socket }) => {
  const openedIn = phase;
  let host;
  let recorded = false;
  socket.once('lookup', (_error, _address, _family, name) => { host = name; });
  socket.on('connectionAttempt', (ip, port) => {
    if (recorded) return;
    recorded = true;
    connections.push({ phase: openedIn, host: host ?? ip, port });
  });
};

function hash(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hashHosts(hosts) {
  return [...hosts].map((host) => hash(host)).sort();
}

async function readIp(fetchFn) {
  const response = await fetchFn(echoUrl, { signal: AbortSignal.timeout(45_000) });
  const body = await response.text();
  if (!response.ok) throw new Error(`echo returned HTTP ${response.status}`);
  const parsed = JSON.parse(body);
  if (typeof parsed.ip !== 'string' || parsed.ip.length < 3) throw new Error('echo did not return an IP');
  return parsed.ip;
}

async function timed(fetchFn) {
  const started = performance.now();
  const ip = await readIp(fetchFn);
  return { ip, elapsedMs: Math.round(performance.now() - started) };
}

if (process.versions.node.startsWith('22.') && Number(process.versions.node.split('.')[1]) < 17) {
  throw new Error(`Node ${process.versions.node} cannot run the complete socket bypass check`);
}
dc.subscribe('net.client.socket', onSocket);
let mixFetch;
try {
  await setupMixTunnel();
  mixFetch = (url, init) => import('@nymproject/mix-fetch').then(({ mixFetch: fetchThroughMixnet }) => fetchThroughMixnet(url, init));
  phase = 'app';
  const mixRuns = [];
  const directRuns = [];
  for (let i = 0; i < 3; i += 1) {
    mixRuns.push(await timed(mixFetch));
    phase = 'baseline';
    directRuns.push(await timed(fetch));
    phase = 'app';
  }
  const directIp = directRuns[0].ip;
  const mixIp = mixRuns[0].ip;
  const setupHosts = new Set(connections.filter((entry) => entry.phase === 'setup').map((entry) => entry.host));
  const bypassHosts = new Set(connections.filter((entry) => entry.phase === 'app' && !setupHosts.has(entry.host)).map((entry) => entry.host));
  const output = {
    report: 'nym-routing-report',
    status: mixIp !== directIp && bypassHosts.size === 0 ? 'pass' : 'fail',
    generatedAt: new Date().toISOString(),
    node: process.version,
    outboundFlows: [
      { flow: 'api.ipify source IP check', route: 'mixnet' },
      { flow: 'api.ipify direct baseline', route: 'clearnet', reason: 'redacted baseline comparison' },
      { flow: 'Nym topology and gateway', route: 'clearnet', reason: 'required by the tunnel itself' },
    ],
    sourceIpCheck: {
      mixnetIp: mixIp,
      directIpSha256: hash(directIp),
      mixnetIpSha256: hash(mixIp),
      differ: mixIp !== directIp,
    },
    bypassCheck: {
      setupHostCount: setupHosts.size,
      setupHostSha256: hashHosts(setupHosts),
      appBypassCount: bypassHosts.size,
      appBypassHostSha256: hashHosts(bypassHosts),
      pass: bypassHosts.size === 0,
    },
    latency: {
      mixnetMs: mixRuns.map((run) => run.elapsedMs),
      directMs: directRuns.map((run) => run.elapsedMs),
    },
    elapsedMs: Date.now() - startedAt,
    privacy: 'The direct IP is hashed. Nym hides the request source from the destination through the IPR, while the destination still sees the IPR address.',
  };
  for (const [method, logger] of Object.entries(originalConsoleMethods)) console[method] = logger;
  const reportJson = `${JSON.stringify(output, null, 2)}\n`;
  fs.writeFileSync(path.join(ROOT, 'evidence/phase-0/nym-routing-report.json'), reportJson);
  fs.writeFileSync(path.join(ROOT, 'web/evidence/nym-routing-report.json'), reportJson);
  reportLog(reportJson);
  if (output.status !== 'pass') process.exitCode = 1;
} catch {
  exitStatus = 1;
  for (const [method, logger] of Object.entries(originalConsoleMethods)) console[method] = logger;
  reportLog(JSON.stringify({ report: 'nym-routing-report', status: 'fail', error: 'Nym probe could not complete' }));
} finally {
  dc.unsubscribe('net.client.socket', onSocket);
  await disconnectMixTunnel();
  for (const [method, logger] of Object.entries(originalConsoleMethods)) console[method] = logger;
  setTimeout(() => process.exit(exitStatus || process.exitCode || 0), 250);
}
