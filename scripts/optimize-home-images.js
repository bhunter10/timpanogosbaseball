/* Next.js already supplies sharp. Regenerate these assets after replacing homepage JPGs. */
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

async function main() {
  const source = await fs.readFile('index.html', 'utf8');
  const names = [...new Set([...source.matchAll(/src="images\/home\/([^"/]+\.jpg)"/g)].map(match => match[1]))];
  const directory = path.join('public', 'images', 'home', 'optimized');
  await fs.mkdir(directory, { recursive: true });
  const manifest = {};
  for (const name of names) {
    const input = path.join('public', 'images', 'home', name);
    const metadata = await sharp(input).metadata();
    const widths = [...new Set([480, 800, 1200, metadata.width].filter(width => width <= metadata.width))].sort((a,b) => a-b);
    const variants = [];
    for (const width of widths) {
      const filename = name.replace(/\.jpg$/, `-${width}.webp`);
      await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toFile(path.join(directory, filename));
      const { size } = await fs.stat(path.join(directory, filename));
      variants.push({ src: `/images/home/optimized/${filename}`, width, bytes: size });
    }
    manifest[name] = { originalBytes: (await fs.stat(input)).size, variants };
  }
  await fs.mkdir('public/data', { recursive: true });
  await fs.writeFile('public/data/home-images.json', JSON.stringify(manifest, null, 2) + '\n');
  const original = Object.values(manifest).reduce((sum, item) => sum + item.originalBytes, 0);
  const full = Object.values(manifest).reduce((sum, item) => sum + item.variants.at(-1).bytes, 0);
  const mobile = Object.values(manifest).reduce((sum, item) => sum + item.variants[0].bytes, 0);
  console.log(JSON.stringify({ photos: names.length, originalBytes: original, fullSizeWebpBytes: full, mobile480Bytes: mobile, fullSizeReductionPercent: Math.round((1-full/original)*100) }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
