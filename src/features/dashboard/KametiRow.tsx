import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Badge } from '../../components'
import type { Row } from './homeModel'

/** A Kameti in the list: a ring with its number, its name, and how this turn stands. */
export function KametiRow({ row, chevron, action }: { row: Omit<Row, 'id'>; chevron?: boolean; action?: ReactNode }) {
  return (
    <li className="flex items-center gap-2 border-b border-border-subtle last:border-b-0">
      <Link to={row.to} className="flex min-h-16 min-w-0 flex-1 flex-wrap items-center gap-x-3 py-2 active:opacity-70">
        <Ring {...row.ring} />
        <span className="flex min-w-0 flex-1 basis-24 flex-col">
          <span className="line-clamp-2 text-base font-bold wrap-anywhere">{row.name}</span>
          <span className="text-base text-ink-muted">{row.subtitle}</span>
        </span>
        {row.badge && <Badge tone={row.badge.tone}>{row.badge.text}</Badge>}
        {chevron && <ChevronRight className="size-5 shrink-0 text-primary" />}
      </Link>
      {action}
    </li>
  )
}

export function Ring({ text, share }: { text: string; share: number }) {
  return (
    <span aria-hidden className="relative flex size-13 shrink-0 items-center justify-center text-sm font-bold text-primary">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.5" className="stroke-mint-border" />
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.5" pathLength="100" strokeDasharray={`${Math.min(1, share) * 100} 100`} className="stroke-primary" />
      </svg>
      {text}
    </span>
  )
}
