// One person brought to the front by the organiser (Figma G1-G6): how they stand, their number, and Remove.
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ConfirmDialog, InlineError } from '../../components'
import { Seat } from '../../components/circle/Seat'
import { kametiRepository } from '../../core/repository/kametiRepository'
import { PersonSheet } from '../dashboard/PersonSheet'
import { nameIn, pictureIn, useDashboard } from '../dashboard/homeModel'
import { canRemove, personStatus, turnWords } from './managerModel'
import type { KametiData } from './KametiFrame'
import type { UserId } from '../../types/common'

export function PersonView({ data, person }: { data: KametiData; person: string }) {
  const { details } = useDashboard()
  const navigate = useNavigate()
  const [, setParams] = useSearchParams()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const detail = data.detail!
  const { kameti } = detail
  const uid = data.uid!
  const home = `/kameti/${kameti.id}/${!data.isManager ? 'contributor' : kameti.status === 'processing' ? 'members' : 'manager'}`
  const name = nameIn(detail, person, uid)
  const words = turnWords(detail, data.period, uid, data.now)
  const joined = kameti.status === 'processing'

  async function remove() {
    setError(null)
    try {
      const member = person as UserId
      const keep = (members: UserId[]) => members.filter((entry) => entry !== member)
      const started = kameti.status !== 'processing'
      // Once started, the name stays so past records still say who it was, and the turn list closes up.
      const memberNames = started ? kameti.memberNames : Object.fromEntries(Object.entries(kameti.memberNames ?? {}).filter(([entry]) => entry !== member))
      const next = { ...kameti, memberIds: keep(kameti.memberIds), memberOrder: keep(kameti.memberOrder), memberNames, updatedAt: new Date().toISOString(), version: kameti.version + 1 }
      await kametiRepository.saveWithSync(started ? { ...next, memberCap: next.memberOrder.length } : next, 'updateKameti', { [member]: null })
      navigate(home, { replace: true })
    } catch {
      setError('Not saved. Try again.')
      setAsking(false)
    }
  }

  return (
    <PersonSheet
      detail={detail}
      person={person}
      details={details ?? []}
      uid={uid}
      now={data.now}
      back={home}
      words={joined || !data.isManager ? undefined : words}
      status={personStatus(detail, data.period, person, data.now)}
      onMore={() => setParams({})}
    >
      {error && <InlineError message={error} />}
      {canRemove(detail, person, uid, data.now) && (
        <Button variant="danger" className="w-full" onClick={() => setAsking(true)}>
          Remove {name}
        </Button>
      )}
      <ConfirmDialog
        open={asking}
        face={<Seat state="member" size={56} picture={pictureIn(detail, person)} name={name} />}
        title={`Remove ${name}?`}
        message={joined ? 'Their seat opens again. The old invite link stops working.' : 'Later turns move up. Past payments stay.'}
        confirmLabel="Remove"
        cancelLabel={`Keep ${name}`}
        danger
        onConfirm={() => void remove()}
        onCancel={() => setAsking(false)}
      />
    </PersonSheet>
  )
}
