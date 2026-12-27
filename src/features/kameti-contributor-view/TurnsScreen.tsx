import { Link, useLocation, useParams } from 'react-router-dom'
import { Check, Star } from 'lucide-react'
import { Badge } from '../../components'
import { Circle } from '../../components/circle/Circle'
import { CircleScreen } from '../../components/circle/CircleScreen'
import { Seat } from '../../components/circle/Seat'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { circleOf, headline, personIn, turnRows } from '../dashboard/homeModel'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, turnAmount, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'

type KametiData = ReturnType<typeof useKameti>

/** All turns (Figma V2): one row per person with their date; a tap opens that person. */
export default function TurnsScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const desktop = useIsDesktop()
  const from = (useLocation().state as { from?: string } | null)?.from
  const blocked = gate(data)
  if (blocked) return blocked
  const detail = data.detail!
  const { kameti } = detail
  const uid = data.uid!
  const words = headline(detail, uid, data.now)
  const me = personIn(detail, uid, uid, data.now)

  return (
    <CircleScreen
      back={from ?? `/kameti/${kameti.id}/${data.isManager ? 'manager' : 'contributor'}`}
      title={kameti.name}
      subtitle="All turns"
      circleClassName="h-36 flex-none lg:h-auto lg:flex-1"
      socket={desktop && <Seat state="member" size={72} picture={me.picture} name={me.name} />}
      circle={
        desktop && (
          <Circle wide seats={circleOf(detail, uid, uid, data.now)}>
            <p className="text-[min(2.25rem,12vw)] leading-tight font-extrabold lg:text-4xl">{words.big}</p>
            <p className="text-[min(1rem,5.5vw)] leading-snug lg:text-base">{words.small}</p>
          </Circle>
        )
      }
    >
      <ol>
        {turnRows(detail, uid, data.now).map((row) => (
          <li key={row.id}>
            <Link to={`/dashboard?kameti=${kameti.id}&person=${row.id}`} className="flex min-h-13 items-center gap-3">
              <Seat state={row.state === 'turn' ? 'turn' : row.state} size={32} picture={row.picture} name={row.name} />
              <span className="min-w-0 flex-1 text-base font-bold wrap-anywhere">{row.name}</span>
              <Badge tone={row.badge.tone} icon={<></>}>{row.badge.text}</Badge>
            </Link>
          </li>
        ))}
      </ol>
    </CircleScreen>
  )
}

export function TurnList({ data }: { data: KametiData }) {
  const { kameti, periods } = data.detail!
  // A turn already recorded keeps the amount it was paid at.
  const payout = (index: number) => turnAmount(kameti, periods.find((period) => period.periodIndex === index)) * kameti.memberOrder.length
  return (
      <ol className="flex flex-col">
        {data.timeline.map((turn, index) => {
          const mine = turn.userId === data.uid
          const passed = turn.state === 'passed'
          const last = index === data.timeline.length - 1
          return (
            <li key={turn.periodIndex} className="relative flex items-center gap-3 pb-3" aria-current={turn.state === 'current' ? 'step' : undefined}>
              {!last && <span aria-hidden className="absolute top-8 bottom-0 left-[15px] w-0.5 bg-mint-border" />}
              <span aria-hidden className="relative z-10 flex size-8 shrink-0 items-center justify-center">
                {passed || mine || turn.state === 'current' ? (
                  <span className="flex size-8 items-center justify-center rounded-full bg-primary text-on-primary">
                    {passed ? <Check className="size-4" strokeWidth={3} /> : mine ? <Star className="size-4" /> : <span className="size-2 rounded-full bg-on-primary" />}
                  </span>
                ) : (
                  <span className="size-3.5 rounded-full border-2 border-border-cool bg-canvas" />
                )}
              </span>
              <div className={cn('flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-3', mine && 'bg-mint-subtle')}>
                <span className={cn('tnum w-16 text-base font-semibold', passed || mine ? 'text-ink' : 'text-ink-muted')}>{formatDayMonth(turn.startDate)}</span>
                {/* A large payout drops under the name when the row is too narrow for both. */}
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
                  <span className={cn('min-w-0 flex-1 basis-16 text-base font-semibold', mine ? 'text-primary' : 'text-ink')}>{data.nameOf(turn.userId)}</span>
                  {mine && <span className="tnum text-base font-semibold whitespace-nowrap text-primary">{formatCurrency(payout(turn.periodIndex))}</span>}
                </span>
              </div>
              <span className="sr-only">{passed ? 'Passed' : turn.state === 'current' ? 'Current turn' : 'Upcoming'}</span>
            </li>
          )
        })}
      </ol>
  )
}
