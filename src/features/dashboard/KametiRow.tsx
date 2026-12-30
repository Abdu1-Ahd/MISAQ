import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Badge, Roll } from '../../components'
import { canMove, EASE_IN_OUT, ROLL_MS } from '../../utils/motion'
import type { Row } from './homeModel'

/** A Kameti in the list: a ring with its number, its name, and how this turn stands. */
export function KametiRow({ row, chevron, action }: { row: Row; chevron?: boolean; action?: ReactNode }) {
  return (
    <li data-row className="flex items-center gap-2 border-b border-border-subtle last:border-b-0">
      <Link to={row.to} data-open={row.id} className="flex min-h-16 min-w-0 flex-1 flex-wrap items-center gap-x-3 py-2">
        <Ring id={`ring:${row.id}`} {...row.ring} />
        <span className="flex min-w-0 flex-1 basis-24 flex-col">
          <span data-morph={`kameti:${row.id}`} className="line-clamp-2 text-base font-bold wrap-anywhere">{row.name}</span>
          <span className="text-base text-ink-muted"><Roll id={`row:${row.id}`}>{row.subtitle}</Roll></span>
        </span>
        {row.badge && <Badge tone={row.badge.tone}><Roll id={`badge:${row.id}`}>{row.badge.text}</Roll></Badge>}
        {chevron && <ChevronRight className="size-5 shrink-0 text-primary" />}
      </Link>
      {action}
    </li>
  )
}

/** How full each ring was when last seen. */
const rings = new Map<string, number>()
const dashes = (share: number) => `${Math.min(1, share) * 100} 100`

export function Ring({ id, text, share }: { id?: string; text: string; share: number }) {
  const arc = useRef<SVGCircleElement>(null)
  const shown = useRef(id === undefined ? undefined : rings.get(id))
  useLayoutEffect(() => {
    const was = shown.current
    shown.current = share
    if (id !== undefined) rings.set(id, share)
    if (was === undefined || was === share || !canMove()) return
    arc.current?.animate([{ strokeDasharray: dashes(was) }, { strokeDasharray: dashes(share) }], { duration: ROLL_MS, easing: EASE_IN_OUT })
  }, [id, share])
  return (
    <span data-open-ring aria-hidden className="relative flex size-13 shrink-0 items-center justify-center text-sm font-bold text-primary">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.5" className="stroke-mint-border" />
        <circle ref={arc} cx="18" cy="18" r="16" fill="none" strokeWidth="2.5" pathLength="100" strokeDasharray={dashes(share)} className="stroke-primary" />
      </svg>
      <Roll id={id}>{text}</Roll>
    </span>
  )
}
