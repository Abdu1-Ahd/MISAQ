import { Navigate, useParams } from 'react-router-dom'
import { Check, Star } from 'lucide-react'
import { Screen, SpeakButton, usePane } from '../../components'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, turnAmount, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'

type KametiData = ReturnType<typeof useKameti>

/** S-12 Turns: the whole payout order as a timeline; passed turns ticked, my turn highlighted. */
export default function TurnsScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const blocked = gate(data)
  if (blocked) return blocked
  const { kameti } = data.detail!
  const back = data.isManager ? `/kameti/${kameti.id}/manager` : `/kameti/${kameti.id}/contributor`
  // Desktop pane: My turn already shows the whole list beside it.
  if (pane && !data.isManager) return <Navigate to={`/kameti/${kameti.id}/contributor`} replace />

  return (
    <Screen
      title="Turns"
      back={back}
      actions={<SpeakButton text={data.timeline.map((turn) => `${formatDayMonth(turn.startDate)}, ${data.nameOf(turn.userId)}`).join('. ')} />}
    >
      <TurnList data={data} />
    </Screen>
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
