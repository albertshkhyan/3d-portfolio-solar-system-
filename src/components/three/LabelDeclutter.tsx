import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { Camera } from 'three'
import type { SectionId } from '../../types'
import { PLANETS } from '../../data/portfolio'
import { SECTION_META } from '../../data/sections'
import { planetPositions } from '../../store/usePlanetPositions'
import { useAppStore } from '../../store'
import { LABEL_OFFSET, hiddenLabels, labelShifts } from '../../lib/labelLayout'
import { sunScreenUniforms } from '../../lib/sunScreen'

/** Approximate label box (11px text pill with a colour dot): no DOM measuring per frame */
const LABEL_HEIGHT_PX = 22
const LABEL_CHROME_PX = 30
const LABEL_CHAR_PX = 6.4
const LABEL_GAP_PX = 4

interface LabelBox {
  id: SectionId
  x: number
  y: number
  width: number
}

const _anchor = new Vector3()
const _sun = new Vector3()

function toScreen(x: number, y: number, z: number, camera: Camera, width: number, height: number) {
  _anchor.set(x, y, z).project(camera)
  return { x: ((_anchor.x + 1) / 2) * width, y: ((1 - _anchor.y) / 2) * height, behind: _anchor.z > 1 }
}

/**
 * Greedy declutter, nearest planet first (it's the largest on screen). Each name tries below the
 * planet, then above, right and left of it; if none fits it fades out (hovering the planet still
 * shows the name). Planets hidden behind the Sun's disc get no label.
 */
export function LabelDeclutter() {
  useFrame(({ camera, size, gl }) => {
    hiddenLabels.clear()
    labelShifts.clear()
    if (useAppStore.getState().activeSection !== 'overview') return

    // Sun's disc in CSS px (published in drawing-buffer px, y up)
    const dpr = gl.getPixelRatio()
    const sunX = sunScreenUniforms.uSunPx.value.x / dpr
    const sunY = size.height - sunScreenUniforms.uSunPx.value.y / dpr
    const sunRadius = sunScreenUniforms.uSunRadiusPx.value / dpr
    _sun.set(0, 0, 0)
    const sunDepth = _sun.distanceToSquared(camera.position)

    const planets = PLANETS.flatMap((planet) => {
      const position = planetPositions.getPosition(planet.id)
      if (!position) return []
      const center = toScreen(position.x, position.y, position.z, camera, size.width, size.height)
      if (center.behind) return []
      const below = toScreen(
        position.x,
        position.y - (planet.size + LABEL_OFFSET),
        position.z,
        camera,
        size.width,
        size.height
      )
      _anchor.set(position.x, position.y, position.z)
      const depth = _anchor.distanceToSquared(camera.position)
      const behindSun =
        depth > sunDepth && Math.hypot(center.x - sunX, center.y - sunY) < sunRadius
      return [{ planet, center, below, depth, behindSun }]
    })
    planets.sort((a, b) => a.depth - b.depth)

    const placed: LabelBox[] = []
    const fits = (box: LabelBox) =>
      !placed.some(
        (other) =>
          Math.abs(other.x - box.x) < (other.width + box.width) / 2 + LABEL_GAP_PX &&
          Math.abs(other.y - box.y) < LABEL_HEIGHT_PX + LABEL_GAP_PX
      )

    for (const { planet, center, below, behindSun } of planets) {
      if (behindSun) {
        hiddenLabels.add(planet.id)
        continue
      }
      const width = LABEL_CHROME_PX + SECTION_META[planet.id].label.length * LABEL_CHAR_PX
      // Distance from the planet's centre to the default (below) label centre
      const reach = below.y - center.y
      const side = reach - LABEL_HEIGHT_PX / 2 + width / 2
      const candidates = [
        { x: below.x, y: below.y },
        { x: center.x, y: center.y - reach },
        { x: center.x + side, y: center.y },
        { x: center.x - side, y: center.y },
      ]
      const choice = candidates.find(({ x, y }) => fits({ id: planet.id, x, y, width }))
      if (!choice) {
        hiddenLabels.add(planet.id)
        continue
      }
      placed.push({ id: planet.id, x: choice.x, y: choice.y, width })
      if (choice !== candidates[0]) {
        labelShifts.set(planet.id, { x: choice.x - below.x, y: choice.y - below.y })
      }
    }
  })

  return null
}
