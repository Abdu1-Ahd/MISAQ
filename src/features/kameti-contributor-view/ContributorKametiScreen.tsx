import { useParams } from 'react-router-dom'
import { Badge, CalendarTile, RupeeAmount, Screen, SpeakButton, usePane, ButtonLink } from '../../components'
import { TurnList } from './TurnsScreen'
import { getCountdown, type TurnSummary } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { gate } from '../kameti-shared/gate'
import { HistoryList } from '../kameti-shared/HistoryList'
import { formatDayMonth, paymentSummary, turnAmount, turnLabel, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'
import type { Period } from '../../types/kameti'

type KametiData = ReturnType<typeof useKameti>

/** The countdown card's words, and the same thing as a sentence for read-aloud. */
function turnWords(turn: TurnSummary | undefined, now: Date) {
  if (!turn) return { headline: 'No turn', subline: 'You are not in the turn list', spoken: '' }
  if (turn.state === 'passed') return { headline: 'Done', subline: 'Turn passed', spoken: 'Your turn is done.' }
  const { totalDays } = getCountdown(turn.startDate, now)
  // A turn lasts a week or a month; "Today" is only true on its first day.
  if (turn.state === 'current') return { headline: totalDays === 0 ? 'Today' : 'Now', subline: 'It is your turn', spoken: 'It is your turn now.' }
  const days = `${totalDays} day${totalDays === 1 ? '' : 's'}`
  return { headline: days, subline: 'until your turn', spoken: `Your turn is in ${days}, on ${formatDayMonth(turn.startDate)}.` }
}

/** S-11 My turn (and "State: Turn passed"): when I get paid, whether my payment is recorded, and who else has paid (task T3). */
export default function ContributorKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const blocked = gate(data)
  if (blocked) return blocked
  const { kameti, periods } = data.detail!
  const back = '/dashboard'

  if (kameti.status === 'processing') {
    return (
      <Screen title={kameti.name} back={back}>
        <div className="rounded-2xl border-[1.5px] border-mint-border bg-mint-subtle p-5 text-center">
          <p className="text-lg font-bold text-ink">Waiting to start</p>
          <p className="text-base text-ink-muted">
            {kameti.memberIds.length} of {kameti.memberCap} have joined. The Manager will set the turn dates.
          </p>
        </div>
      </Screen>
    )
  }

  const turn = data.ownTurn
  const total = kameti.memberOrder.length
  // A turn already paid out keeps the amount it was paid at.
  const payout = turnAmount(kameti, periods.find((period) => period.periodIndex === turn?.periodIndex)) * total
  const { headline, subline, spoken } = turnWords(turn, data.now)
  const mine = data.uid ? data.period?.payments[data.uid] : undefined
  const youGet = turn?.state === 'passed' ? 'You got' : 'You get'
  const speech = [kameti.name, spoken, turn ? `${youGet} ${formatCurrency(payout)}.` : '', data.period ? `This turn you are ${mine?.status === 'paid' ? 'paid' : 'pending'}.` : ''].join(' ')

  return (
    <Screen
      title={kameti.name}
      back={back}
      actions={<SpeakButton text={speech} />}
      footer={
        !pane && <ButtonLink to={`/kameti/${kameti.id}/turns`} variant="tonal" className="w-full">All turns</ButtonLink>
      }
    >
      <section className="flex items-center justify-center gap-5 rounded-2xl border-[1.5px] border-mint-border bg-mint-subtle p-5" aria-label="Your turn">
        {turn && <CalendarTile date={turn.startDate} size="lg" />}
        <div>
          <p className="tnum text-3xl font-bold text-primary">{headline}</p>
          <p className="text-base text-ink-muted">{subline}</p>
        </div>
      </section>
      <div className="flex items-center justify-between gap-2">
        {turn && (
          <span className="rounded-full border border-border-subtle bg-card px-4 py-2.5 text-base font-medium text-ink">
            Turn {turn.periodIndex + 1} of {total}
          </span>
        )}
        {turn && (
          <div className="text-right">
            <p className="text-sm text-ink-muted">{youGet}</p>
            <RupeeAmount amount={payout} size="lg" className="text-primary" />
          </div>
        )}
      </div>
      {data.period && <MyPayment data={data} period={data.period} />}
      {data.period && <WhoPaid data={data} period={data.period} />}
      {pane && (
        <section className="flex flex-col gap-3 pt-2" aria-labelledby="all-turns">
          <h2 id="all-turns" className="text-lg font-bold text-ink">
            All turns
          </h2>
          <TurnList data={data} />
        </section>
      )}
    </Screen>
  )
}

function MyPayment({ data, period }: { data: KametiData; period: Period }) {
  const { kameti } = data.detail!
  const mine = data.uid ? period.payments[data.uid] : undefined
  const paid = mine?.status === 'paid'
  const detail = paid
    ? `Recorded by ${data.nameOf(mine.updatedBy ?? kameti.managerId)}${mine.updatedAt ? ` · ${formatDayMonth(mine.updatedAt)}` : ''}`
    : `Pay ${formatCurrency(turnAmount(kameti, period))} to ${data.nameOf(kameti.managerId)}`

  return (
    <section className={cn('flex flex-col gap-1 rounded-2xl border-[1.5px] p-4', paid ? 'border-success bg-success-light' : 'border-amber-accent bg-amber-light')} aria-label="Your payment this turn">
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold text-ink">{turnLabel(kameti, period.startDate)}</p>
        <Badge tone={paid ? 'paid' : 'pending'}>{paid ? 'Paid' : 'Pending'}</Badge>
      </div>
      <p className="text-base text-ink-muted">{detail}</p>
    </section>
  )
}

/** PRD F-22: everyone's status this turn, and the earlier turns. Read-only. */
function WhoPaid({ data, period }: { data: KametiData; period: Period }) {
  const { kameti, periods } = data.detail!
  const { paid, total, roster } = paymentSummary(kameti, period, data.now)

  return (
    <details className="rounded-2xl border border-border-subtle bg-card px-4">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 text-base font-semibold text-ink">
        Who paid
        <span className="tnum text-primary">
          {paid}/{total}
        </span>
      </summary>
      <ul className="flex flex-col pb-3">
        {roster.map((member) => {
          const done = period.payments[member]?.status === 'paid'
          return (
            <li key={member} className="flex min-h-11 items-center justify-between gap-2">
              <span className="min-w-0 text-base text-ink">{data.nameOf(member)}</span>
              <Badge tone={done ? 'paid' : 'pending'}>{done ? 'Paid' : 'Pending'}</Badge>
            </li>
          )
        })}
      </ul>
      <h2 className="pb-2 text-base font-semibold text-ink">History</h2>
      <div className="pb-4">
        <HistoryList kameti={kameti} periods={periods} now={data.now} nameOf={data.nameOf} />
      </div>
    </details>
  )
}
