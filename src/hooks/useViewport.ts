import { useState, useEffect } from 'react'
import { getLayout } from '../lib/layout'
import type { Layout } from '../lib/layout'

const read = (): Layout =>
  typeof window === 'undefined'
    ? { isMobile: false, isLandscapePhone: false, isShort: false }
    : getLayout(window.innerWidth, window.innerHeight)

export function useViewport() {
  const [layout, setLayout] = useState<Layout>(read)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    const update = () => {
      const next = read()
      // Keep the same object while nothing changed, so resizes don't re-render every user
      setLayout((prev) =>
        prev.isMobile === next.isMobile &&
        prev.isLandscapePhone === next.isLandscapePhone &&
        prev.isShort === next.isShort
          ? prev
          : next
      )
    }

    update()
    queueMicrotask(() => setIsLoaded(true))

    window.addEventListener('resize', update)
    // Some mobile browsers report the new size only after the rotation settles
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])

  return { ...layout, isLoaded }
}
