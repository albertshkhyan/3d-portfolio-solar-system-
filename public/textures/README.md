# Planet textures

Textures are **not committed**. `scripts/optimize-textures.ts` generates them into `optimized/`
(git-ignored) before every `npm run dev` / `npm run build`:

1. Downloads each original from a version-pinned jsDelivr URL (`src/data/textureSources.ts`),
   cached in `.texture-cache/` so it is fetched only once (CI caches it with `actions/cache`).
2. Resizes and encodes it to WebP with sharp; filenames are content-addressed
   (e.g. `mars.1a2b3c4d.webp`), so changing a source or its settings never serves a stale file.

Run it manually with `npm run textures` (`-- --strict` fails on download errors).
If a generated file is missing at runtime, the app falls back to the original CDN URL.

To add or swap a texture, edit `src/data/textureSources.ts` and reference it via `TEXTURE_URL`
from `src/data/textures.ts`.
