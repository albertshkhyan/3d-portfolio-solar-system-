import type { ReactNode } from 'react'

interface GlassPanelProps {
  children: ReactNode
  className?: string
}

/** The floating surface every section panel sits on (flattened inside the mobile bottom sheet). */
export function GlassPanel({ children, className = '' }: GlassPanelProps) {
  return (
    <div data-panel className={`glass-panel ${className}`}>
      {children}
    </div>
  )
}
