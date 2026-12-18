import { createMixFetch, disconnectMixTunnel } from '@nymproject/mix-fetch';

const started = Date.now();
let mixFetch;
try {
  mixFetch = await createMixFetch({ disableCoverTraffic: true });
  const response = await mixFetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(45_000) });
  const body = await response.text();
  if (!response.ok) throw new Error(`Nym echo returned HTTP ${response.status}`);
  let parsed;
  try { parsed = JSON.parse(body); } catch { throw new Error('Nym echo did not return JSON'); }
  if (typeof parsed.ip !== 'string' || parsed.ip.length < 3) throw new Error('Nym echo response did not contain an IP address');
  console.log(JSON.stringify({ probe: 'nym-mix-fetch-ip-echo', status: 'pass', viaMixnet: parsed.ip, elapsedMs: Date.now() - started, routingReport: 'pending', source: 'api.ipify.org' }, null, 2));
} finally {
  if (mixFetch) await disconnectMixTunnel();
}
