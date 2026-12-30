import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '../../components'
import { Seat, type SeatState } from '../../components/circle/Seat'
import { personIn, turnRows } from '../dashboard/homeModel'
import type { KametiDetail } from '../../core/repository/kametiRepository'

/** One row per person with their date; a tap opens that person. */
export function TurnRows({ detail, uid, now, to }: { detail: KametiDetail; uid: string; now: Date; to: (person: string) => string }) {
  const rows: { id: string; name: string; picture?: string; state: SeatState; badge?: { tone: BadgeTone; text: string } }[] =
    detail.kameti.status === 'processing' ? detail.kameti.memberIds.map((id) => personIn(detail, id, uid, now)) : turnRows(detail, uid, now)
  return (
    <ol>
      {rows.map((row) => (
        <li key={row.id} data-row>
          <Link to={to(row.id)} className="flex min-h-13 items-center gap-3">
            <Seat face={row.id} state={row.state === 'turn' ? 'turn' : row.state} size={32} picture={row.picture} name={row.name} />
            <span data-morph={`person:${row.id}`} className="min-w-0 flex-1 text-base font-bold wrap-anywhere">{row.name}</span>
            {row.badge && <Badge tone={row.badge.tone} icon={<></>}>{row.badge.text}</Badge>}
          </Link>
        </li>
      ))}
    </ol>
  )
}
