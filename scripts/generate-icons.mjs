import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Renders public/icons/*.png from public/favicon.svg (plan WP-8): Android
// installability needs 192/512 PNGs; the maskable variant pads the glyph into
// the safe zone. Run: npm run icons
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'public/favicon.svg')
const outDir = resolve(root, 'public/icons')
mkdirSync(outDir, { recursive: true })

const sizes = [
  { name: 'icon-192.png', size: 192, pad: 0 },
  { name: 'icon-512.png', size: 512, pad: 0 },
  // Maskable: keep the mark within the inner ~80% safe zone.
  { name: 'maskable-512.png', size: 512, pad: 56 },
  { name: 'apple-touch-icon.png', size: 180, pad: 0 },
]

for (const { name, size, pad } of sizes) {
  const content = size - pad * 2
  await sharp(source, { density: 300 })
    .resize(content, content)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 17, g: 75, b: 71, alpha: 1 } })
    .png()
    .toFile(resolve(outDir, name))
  console.log(`icons: wrote ${name} (${size}x${size})`)
}
