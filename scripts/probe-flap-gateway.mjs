import fs from 'node:fs/promises';
import crypto from 'node:crypto';

const config = JSON.parse(await fs.readFile(new URL('../config/testnet-97.json', import.meta.url), 'utf8'));
const cid = config.flapMetadata.verifiedMetadataCid;
const imageCid = config.flapMetadata.verifiedImageCid;
const observations = [];
for (const baseUrl of config.flapMetadata.gatewayUrls) {
  for (const path of [cid, imageCid]) {
    const url = baseUrl.replace('<CID>', path);
    const response = await fetch(url);
    const bytes = Buffer.from(await response.arrayBuffer());
    observations.push({ url, status: response.status, contentType: response.headers.get('content-type'), bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
    if (!response.ok) throw new Error(`Flap gateway returned HTTP ${response.status} for ${url}`);
  }
}
console.log(JSON.stringify({ probe: 'flap-gateway-readback', status: 'pass', metadataCid: cid, imageCid, observations }, null, 2));
