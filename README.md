# Portfolio

Interactive 3D developer portfolio built as a solar system: planets represent sections (About, Skills, Experience, Projects, etc.) with smooth camera transitions and glassmorphism UI.

**Live:** [https://albertshkhyan.github.io/3d-portfolio-solar-system-/](https://albertshkhyan.github.io/3d-portfolio-solar-system-/)

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

**Textures:** no large images are committed. Before `dev` and `build`, `npm run textures` (`scripts/optimize-textures.ts`) downloads the originals from version-pinned [jsDelivr](https://www.jsdelivr.com/) URLs (cached in `.texture-cache/`) and writes resized, content-addressed WebP files to `public/textures/optimized/` (desktop plus smaller mobile variants for phones and low-memory devices; about 5.3 MB in total, versus about 30 MB of originals), so the site still deploys free on GitHub Pages. Sources live in `src/data/textureSources.ts`. At runtime each texture downloads once per browser and is then served from the [Cache Storage API](https://developer.mozilla.org/en-US/docs/Web/API/CacheStorage) (`src/lib/textureCache.ts`); if an optimized file is missing, the app falls back to the original CDN URL. Requires Node 22+.

Earth is rendered with layered maps (day, night lights, ocean specular, normal, clouds, atmosphere shader). Imagery credits: NASA Visible Earth / Blue Marble (via [three-globe](https://github.com/vasturiano/three-globe), [three.js](https://github.com/mrdoob/three.js) examples, and [globe.gl](https://github.com/vasturiano/globe.gl)); other planets from [artastra](https://www.npmjs.com/package/artastra).

The Milky Way (seen when zooming far out) is the ESA Gaia top-down render: [ESA/Gaia/DPAC, Stefan Payne-Wardenaar](https://www.cosmos.esa.int/web/gaia/milky-way), licensed [CC BY-SA 3.0 IGO](https://creativecommons.org/licenses/by-sa/3.0/igo/). It is downloaded and resized at build time, like the planet textures.

## Scripts

| Command       | Description              |
| ------------- | ------------------------ |
| `npm run dev` | Start dev server         |
| `npm run build` | Type-check & production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint               |

## Stack

- **React** + **TypeScript**
- **Vite**
- **Tailwind CSS**
- **React Three Fiber** + **Three.js** (3D scene)
- **Framer Motion** (animations)
- **Zustand** (state)

## Deploy

The app is deployed to **GitHub Pages** via GitHub Actions on push to `main`. Enable Pages in **Settings → Pages → Source: GitHub Actions**. Live: [albertshkhyan.github.io/3d-portfolio-solar-system-](https://albertshkhyan.github.io/3d-portfolio-solar-system-/).
