import type { SVGProps } from 'react'

/** Alien head for the "Watch as an alien" button. The head takes the text colour. */
export function AlienIcon({ size = 18, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <path
        d="M16 3C9.6 3 5 7.6 5 13.4 5 20.6 11 27 16 29c5-2 11-8.4 11-15.6C27 7.6 22.4 3 16 3Z"
        fill="currentColor"
      />
      <path
        d="M9.2 14.2c2.6-.4 4.6.9 5.3 3.4-2.6.5-4.7-.8-5.3-3.4ZM22.8 14.2c-.6 2.6-2.7 3.9-5.3 3.4.7-2.5 2.7-3.8 5.3-3.4Z"
        fill="#141210"
      />
      <path d="M14 23.2c1.3.6 2.7.6 4 0" stroke="#141210" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
