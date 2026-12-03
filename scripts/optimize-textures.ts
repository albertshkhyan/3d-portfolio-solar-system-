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
  textureVariantWidth,
  textureVariants,
  type TextureKey,
  type TextureVariant,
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

/** Several outputs can share one original: download it once per run */
const downloads = new Map<string, Promise<Buffer>>()
function downloadOriginal(url: string): Promise<Buffer> {
  let pending = downloads.get(url)
  if (!pending) {
    pending = fetchOriginal(url)
    downloads.set(url, pending)
  }
  return pending
}

/** Download an original once; later runs read it from .texture-cache/ */
async function fetchOriginal(url: string): Promise<Buffer> {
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

interface Job {
  key: TextureKey
  variant: TextureVariant
}

async function optimize({ key, variant }: Job): Promise<{ key: string; status: string; ok: boolean }> {
  const source = TEXTURE_SOURCES[key]
  const label = variant === 'full' ? key : `${key} (${variant})`
  const fileName = optimizedTextureFileName(key, variant)
  const outFile = path.join(OUT_DIR, fileName)

  if (await exists(outFile)) {
    return { key: label, status: `up to date  ${kb((await stat(outFile)).size)}`, ok: true }
  }

  try {
    const original = await downloadOriginal(source.url)
    let image = sharp(original, { limitInputPixels: false }).resize({
      width: textureVariantWidth(key, variant),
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
      key: label,
      status: `${kb(original.length)} → ${kb(info.size)}  (${info.width}×${info.height})`,
      ok: true,
    }
  } catch (error) {
    return { key: label, status: `FAILED: ${(error as Error).message} (app will use the CDN original)`, ok: false }
  }
}

async function main() {
  await mkdir(DOWNLOAD_CACHE, { recursive: true })
  await mkdir(OUT_DIR, { recursive: true })

  const keys = Object.keys(TEXTURE_SOURCES) as TextureKey[]
  const jobs: Job[] = keys.flatMap((key) => textureVariants(key).map((variant) => ({ key, variant })))
  const results = await Promise.all(jobs.map(optimize))

  // Remove outputs that no longer correspond to a source (renamed key / changed settings)
  const expected = new Set(jobs.map(({ key, variant }) => optimizedTextureFileName(key, variant)))
  const stale = (await readdir(OUT_DIR)).filter((file) => !expected.has(file))
  await Promise.all(stale.map((file) => rm(path.join(OUT_DIR, file))))

  const total = (
    await Promise.all(
      [...expected].map((file) => stat(path.join(OUT_DIR, file)).then((s) => s.size, () => 0))
    )
  ).reduce((sum, size) => sum + size, 0)

  console.log(`[textures] ${path.relative(ROOT, OUT_DIR)}/`)
  for (const { key, status } of results) console.log(`  ${key.padEnd(24)} ${status}`)
  if (stale.length) console.log(`  removed ${stale.length} stale file(s)`)
  console.log(`  total ${kb(total)}`)

  const failures = results.filter((r) => !r.ok).length
  if (failures && STRICT) {
    console.error(`[textures] ${failures} texture(s) failed (--strict)`)
    process.exit(1)
  }
}

await main()
