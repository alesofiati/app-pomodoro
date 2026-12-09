/** Ícones do canvas, em SVG inline com currentColor. */
import type { SVGProps } from 'react'

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

type IconProps = SVGProps<SVGSVGElement>

const base = (size: number): IconProps => ({
  width: size,
  height: size,
  viewBox: `0 0 ${size} ${size}`,
  'aria-hidden': true,
  focusable: false,
})

export const BadgeIcon = () => (
  <svg {...base(20)} {...stroke}>
    <rect x="2.5" y="4" width="15" height="12" rx="2" />
    <rect x="10" y="10" width="5.5" height="4" rx="1.2" fill="currentColor" />
  </svg>
)

export const StatsIcon = () => (
  <svg {...base(20)} {...stroke}>
    <path d="M4 17V11M10 17V5M16 17V9" />
  </svg>
)

export const SettingsIcon = () => (
  <svg {...base(20)} {...stroke}>
    <circle cx="10" cy="10" r="2.6" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </svg>
)

export const ResetIcon = () => (
  <svg {...base(20)} {...stroke}>
    <path d="M4 10a6 6 0 1 0 1.8-4.3" />
    <path d="M4 3v3.5h3.5" />
  </svg>
)

export const SkipIcon = () => (
  <svg {...base(20)} {...stroke}>
    <path d="M4 4l8 6-8 6z" />
    <path d="M16 4v12" />
  </svg>
)

export const PlayIcon = () => (
  <svg {...base(18)} fill="currentColor">
    <path d="M4 2.5v13l11-6.5z" />
  </svg>
)

export const PauseIcon = () => (
  <svg {...base(18)} fill="currentColor">
    <rect x="3" y="2" width="4" height="14" rx="1.2" />
    <rect x="11" y="2" width="4" height="14" rx="1.2" />
  </svg>
)

export const BackIcon = () => (
  <svg {...base(20)} {...stroke}>
    <path d="M12.5 4l-6 6 6 6" />
  </svg>
)

export const DragHandleIcon = () => (
  <svg {...base(20)} fill="currentColor">
    <circle cx="7" cy="5" r="1.5" />
    <circle cx="13" cy="5" r="1.5" />
    <circle cx="7" cy="10" r="1.5" />
    <circle cx="13" cy="10" r="1.5" />
    <circle cx="7" cy="15" r="1.5" />
    <circle cx="13" cy="15" r="1.5" />
  </svg>
)

export const SmallPauseIcon = () => (
  <svg {...base(16)} fill="currentColor">
    <rect x="3" y="2" width="3.5" height="12" rx="1" />
    <rect x="9.5" y="2" width="3.5" height="12" rx="1" />
  </svg>
)

export const SmallPlayIcon = () => (
  <svg {...base(16)} fill="currentColor">
    <path d="M4 2v12l10-6z" />
  </svg>
)

export const SmallSkipIcon = () => (
  <svg {...base(16)} {...stroke}>
    <path d="M3 3l7 5-7 5z" />
    <path d="M13 3v10" />
  </svg>
)

export const ExpandIcon = () => (
  <svg {...base(16)} {...stroke}>
    <path d="M9.5 2.5h4v4M13.5 2.5L8.5 7.5M6.5 13.5h-4v-4M2.5 13.5l5-5" />
  </svg>
)
