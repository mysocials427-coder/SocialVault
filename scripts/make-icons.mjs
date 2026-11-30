import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const INPUT = path.resolve('public/logo-source.jpg.png');
const PUBLIC_DIR = path.resolve('public');

const OUTPUTS = [
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
];

async function run() {
  if (!fs.existsSync(INPUT)) {
    throw new Error(`Input image not found at ${INPUT}`);
  }

  const meta = await sharp(INPUT).metadata();
  if (!meta.width || !meta.height) {
    throw new Error('Could not read image dimensions.');
  }

  const cropSize = Math.round(Math.min(meta.height * 0.61, meta.width * 0.41));
  const left = Math.max(0, Math.round(meta.width * 0.205 - cropSize / 2));
  const top = Math.max(0, Math.round(meta.height * 0.45 - cropSize / 2));

  const croppedSquare = await sharp(INPUT)
    .extract({ left, top, width: cropSize, height: cropSize })
    .png()
    .toBuffer();

  for (const { name, size } of OUTPUTS) {
    const outPath = path.join(PUBLIC_DIR, name);
    await sharp(croppedSquare)
      .resize(size, size, {
        fit: 'cover',
        position: 'center',
      })
      .png({ compressionLevel: 9 })
      .toFile(outPath);

    console.log(`Wrote ${outPath} (${size}x${size})`);
  }
}

run().catch((err) => {
console.error(err);
process.exit(1);
});
