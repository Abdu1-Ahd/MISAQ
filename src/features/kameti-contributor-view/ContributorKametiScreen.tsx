import { Link, useParams } from 'react-router-dom'
import { Badge, Button, CalendarTile, RupeeAmount, Screen, SpeakButton, usePane } from '../../components'
import { TurnList } from './TurnsScreen'
import { getCountdown } from '../../core/engine/kametiEngine'
import { formatCurrency } from '../../core/currency/formatCurrency'
import { gate } from '../kameti-shared/gate'
import { formatDayMonth, formatMonth, useKameti } from '../kameti-shared/useKameti'
import { cn } from '../../utils/cn'

/** S-11 My turn (and "State: Turn passed"): when I get paid and whether my payment this turn is recorded (task T3). */
export default function ContributorKametiScreen() {
  const { id } = useParams()
  const data = useKameti(id)
  const pane = usePane()
  const blocked = gate(data)
  if (blocked) return blocked
  const { kameti } = data.detail!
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
  const payout = kameti.amount * total
  const countdown = turn && getCountdown(turn.startDate, data.now)
  const mine = data.uid ? data.period?.payments[data.uid] : undefined
  const recorder = mine?.updatedBy ? data.nameOf(mine.updatedBy) : data.nameOf(kameti.managerId)
  const headline =
    !turn || !countdown ? 'No turn' : turn.state === 'passed' ? 'Done' : turn.state === 'current' ? 'Today' : `${countdown.totalDays} day${countdown.totalDays === 1 ? '' : 's'}`
  const subline = !turn ? 'You are not in the turn list' : turn.state === 'passed' ? 'Turn passed' : turn.state === 'current' ? 'It is your turn' : 'until your turn'
  const speech = `${kameti.name}. ${turn ? `Your turn is ${turn.state === 'upcoming' ? `in ${countdown!.totalDays} days, on ${formatDayMonth(turn.startDate)}` : turn.state === 'current' ? 'now' : 'done'}. You get ${formatCurrency(payout)}.` : ''} ${data.period ? `This month you are ${mine?.status === 'paid' ? 'paid' : 'pending'}.` : ''}`

  return (
    <Screen
      title={kameti.name}
      back={back}
      actions={<SpeakButton text={speech} />}
      footer={
        !pane && <Link to={`/kameti/${kameti.id}/turns`} className="contents">
          <Button variant="tonal" className="w-full" tabIndex={-1}>
            All turns
          </Button>
        </Link>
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
        <RupeeAmount amount={payout} size="lg" className="text-primary" />
      </div>
      {data.period && (
        <section
          className={cn(
            'flex flex-col gap-1 rounded-2xl border-[1.5px] p-4',
            mine?.status === 'paid' ? 'border-success bg-success-light' : 'border-amber-accent bg-amber-light',
          )}
          aria-label="Your payment this turn"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-lg font-semibold text-ink">{formatMonth(data.period.startDate)}</p>
            <Badge tone={mine?.status === 'paid' ? 'paid' : 'pending'}>{mine?.status === 'paid' ? 'Paid' : 'Pending'}</Badge>
          </div>
          <p className="text-base text-ink-muted">
            {mine?.status === 'paid'
              ? `Recorded by ${recorder}${mine.updatedAt ? ` · ${formatDayMonth(mine.updatedAt)}` : ''}`
              : `Pay ${formatCurrency(kameti.amount)} to ${data.nameOf(kameti.managerId)}`}
          </p>
        </section>
      )}
      {pane && (
        <section className="flex flex-col gap-3 pt-2" aria-labelledby="all-turns">
          <h2 id="all-turns" className="text-lg font-bold text-ink">
            All turns
          </h2>
          <TurnList data={data} payout={payout} />
        </section>
      )}
    </Screen>
  )
}
