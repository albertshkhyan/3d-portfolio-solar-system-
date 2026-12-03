import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { SectionId } from '../../types'
import { PLANETS } from '../../data/portfolio'
import { SECTION_META } from '../../data/sections'
import { planetPositions } from '../../store/usePlanetPositions'
import { useAppStore } from '../../store'
import { LABEL_OFFSET, hiddenLabels } from '../../lib/labelLayout'

/** Approximate label box (11px text pill with a colour dot): no DOM measuring per frame */
const LABEL_HEIGHT_PX = 22
const LABEL_CHROME_PX = 30
const LABEL_CHAR_PX = 6.4
const LABEL_GAP_PX = 4

interface LabelBox {
  id: SectionId
  depth: number
  x: number
  y: number
  width: number
}

const _anchor = new Vector3()

/** Greedy declutter: nearest planets (largest on screen) keep their label; overlapped ones fade. */
export function LabelDeclutter() {
  useFrame(({ camera, size }) => {
    hiddenLabels.clear()
    if (useAppStore.getState().activeSection !== 'overview') return

    const boxes: LabelBox[] = []
    for (const planet of PLANETS) {
      const position = planetPositions.getPosition(planet.id)
      if (!position) continue
      _anchor.set(position.x, position.y - (planet.size + LABEL_OFFSET), position.z)
      const depth = _anchor.distanceToSquared(camera.position)
      _anchor.project(camera)
      if (_anchor.z > 1) continue // behind the camera
      boxes.push({
        id: planet.id,
        depth,
        x: ((_anchor.x + 1) / 2) * size.width,
        y: ((1 - _anchor.y) / 2) * size.height,
        width: LABEL_CHROME_PX + SECTION_META[planet.id].label.length * LABEL_CHAR_PX,
      })
    }
    boxes.sort((a, b) => a.depth - b.depth)

    const placed: LabelBox[] = []
    for (const box of boxes) {
      const overlaps = placed.some(
        (other) =>
          Math.abs(other.x - box.x) < (other.width + box.width) / 2 + LABEL_GAP_PX &&
          Math.abs(other.y - box.y) < LABEL_HEIGHT_PX + LABEL_GAP_PX
      )
      if (overlaps) hiddenLabels.add(box.id)
      else placed.push(box)
    }
  })

  return null
}
