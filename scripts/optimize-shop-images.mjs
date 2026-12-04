import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { fetchCatalog, getDisplayProduct } from '../app/lib/printify-catalog.mjs';

const saved = JSON.parse(await fs.readFile('app/data/printify-catalog.json', 'utf8'));
let products = saved;
try { products = await fetchCatalog(); }
catch (error) { console.warn('Using saved catalog:', error.message); }
const output = 'public/images/shop';
const manifestPath = 'app/data/shop-images.json';
await fs.mkdir(output, { recursive: true });
let manifest = {};
try {
  const existing = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  manifest = Object.fromEntries(Object.values(existing).map(entry => [entry.source, entry]));
} catch {}
let completed = 0;
const previews = [...new Map([...saved, ...products].map(item => [getDisplayProduct(item).image, item])).values()];
const queue = [...previews];
const failures = [];
async function optimize(item) {
  const product = getDisplayProduct(item);
  const source = product.image;
  const existing = manifest[source];
  if (!source.startsWith('/') && existing?.source === source && (await Promise.all(existing.variants.map(v => fs.access('public' + v.src).then(() => true).catch(() => false)))).every(Boolean)) return;
  // Failed regeneration must fall back to the original, not a missing cache file.
  delete manifest[source];
  let buffer;
  if (source.startsWith('/images/')) buffer = await fs.readFile('public' + source);
  else {
    const url = new URL(source);
    if (url.protocol !== 'https:' || !['images-api.printify.com','d123s6f1z9g2wk.cloudfront.net'].includes(url.hostname)) throw new Error('Unexpected image host');
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Image HTTP ${response.status}`);
    buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > 25 * 1024 * 1024) throw new Error('Image exceeds size limit');
  }
  const metadata = await sharp(buffer).metadata();
  const widths = [...new Set([480, 800, 1200, Math.min(1200, metadata.width)].filter(w => w <= metadata.width))].sort((a,b) => a-b);
  const revision = createHash('sha256').update(source).update(source.startsWith('/') ? buffer : '').digest('hex').slice(0,12);
  const variants = [];
  for (const width of widths) {
    const filename = `${product.id}-${revision}-${width}.webp`;
    const result = await sharp(buffer).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 82, effort: 5 }).toFile(path.join(output, filename));
    variants.push({ src: '/images/shop/' + filename, width: result.width, bytes: result.size });
  }
  manifest[source] = { source, originalBytes: buffer.length, variants };
}
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const product = queue.shift();
    try { await optimize(product); console.log(`Cached ${++completed}/${previews.length}: ${product.id}`); }
    catch(error) { failures.push({ id: product.id, error: error.message }); console.warn(`Kept remote fallback for ${product.id}: ${error.message}`); }
  }
}));
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
const current = products.map(p => manifest[getDisplayProduct(p).image]).filter(Boolean);
console.log(JSON.stringify({ cachedPreviews: completed, failures, originalBytes: current.reduce((sum,p)=>sum+p.originalBytes,0), webp800Bytes: current.reduce((sum,p)=>sum+(p.variants.find(v=>v.width>=800)||p.variants.at(-1)).bytes,0) }, null, 2));
if (products.length && !current.length) console.warn('No local previews available; the shop will use original image URLs.');
