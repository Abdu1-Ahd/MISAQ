import { Spinner } from '../ui/Spinner'

export function LoadingState({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-ink-muted">
      <Spinner />
      <p className="text-sm font-medium">{label ?? 'Loading...'}</p>
    </div>
  )
}
