/**
 * Build-time texture pipeline: downloads the original planet textures (see
 * src/data/textureSources.ts), resizes them, and encodes WebP into public/textures/optimized/,
 * which Vite copies into the build. No images are committed to git.
 *
 *   npm run textures            (also runs automatically before `dev` and `build`)
 *
 * - Originals are cached in .texture-cache/ (and in CI via actions/cache), so they're downloaded once.
 * - Up-to-date outputs are skipped; outputs no longer referenced are deleted.
 * - Never fails the build on network errors: the app falls back to the original CDN URL.
 *   Pass --strict to fail instead (e.g. to verify a release).
 */
import { createHash } from 'node:crypto'
import { access, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {
  OPTIMIZED_TEXTURE_DIR,
  TEXTURE_SOURCES,
  optimizedTextureFileName,
  type TextureKey,
} from '../src/data/textureSources.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const DOWNLOAD_CACHE = path.join(ROOT, '.texture-cache')
const OUT_DIR = path.join(ROOT, 'public', OPTIMIZED_TEXTURE_DIR)
const STRICT = process.argv.includes('--strict')
const RETRIES = 3

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false
  )

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString('en-US')} KB`

/** Download an original once; later runs read it from .texture-cache/ */
async function downloadOriginal(url: string): Promise<Buffer> {
  const ext = path.extname(new URL(url).pathname)
  const cached = path.join(DOWNLOAD_CACHE, createHash('sha1').update(url).digest('hex').slice(0, 16) + ext)
  if (await exists(cached)) return readFile(cached)

  let lastError: unknown
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const buffer = Buffer.from(await response.arrayBuffer())
      await writeFile(cached, buffer)
      return buffer
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt))
    }
  }
  throw new Error(`Download failed after ${RETRIES} attempts: ${url} (${String(lastError)})`)
}

async function optimize(key: TextureKey): Promise<{ key: string; status: string; ok: boolean }> {
  const source = TEXTURE_SOURCES[key]
  const fileName = optimizedTextureFileName(key)
  const outFile = path.join(OUT_DIR, fileName)

  if (await exists(outFile)) {
    return { key, status: `up to date  ${kb((await stat(outFile)).size)}`, ok: true }
  }

  try {
    const original = await downloadOriginal(source.url)
    let image = sharp(original, { limitInputPixels: false }).resize({
      width: source.width,
      withoutEnlargement: true,
    })
    if ('flattenAlpha' in source && source.flattenAlpha) {
      // White clouds over transparent → luminance = coverage, opaque (alpha 1)
      image = image.flatten({ background: '#000000' }).grayscale()
    }
    const info = await image
      .webp({ quality: source.quality, alphaQuality: 90, effort: 5, smartSubsample: true })
      .toFile(outFile)
    return {
      key,
      status: `${kb(original.length)} → ${kb(info.size)}  (${info.width}×${info.height})`,
      ok: true,
    }
  } catch (error) {
    return { key, status: `FAILED: ${(error as Error).message} (app will use the CDN original)`, ok: false }
  }
}

async function main() {
  await mkdir(DOWNLOAD_CACHE, { recursive: true })
  await mkdir(OUT_DIR, { recursive: true })

  const keys = Object.keys(TEXTURE_SOURCES) as TextureKey[]
  const results = await Promise.all(keys.map(optimize))

  // Remove outputs that no longer correspond to a source (renamed key / changed settings)
  const expected = new Set(keys.map(optimizedTextureFileName))
  const stale = (await readdir(OUT_DIR)).filter((file) => !expected.has(file))
  await Promise.all(stale.map((file) => rm(path.join(OUT_DIR, file))))

  const total = (
    await Promise.all(
      [...expected].map((file) => stat(path.join(OUT_DIR, file)).then((s) => s.size, () => 0))
    )
  ).reduce((sum, size) => sum + size, 0)

  console.log(`[textures] ${path.relative(ROOT, OUT_DIR)}/`)
  for (const { key, status } of results) console.log(`  ${key.padEnd(15)} ${status}`)
  if (stale.length) console.log(`  removed ${stale.length} stale file(s)`)
  console.log(`  total ${kb(total)}`)

  const failures = results.filter((r) => !r.ok).length
  if (failures && STRICT) {
    console.error(`[textures] ${failures} texture(s) failed (--strict)`)
    process.exit(1)
  }
}

await main()
