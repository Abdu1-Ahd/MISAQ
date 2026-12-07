import { Card } from '../ui/Card'

/**
 * Shared Phase 0 route placeholder: every feature route is a real lazy chunk wired
 * through the shell so the architecture is navigable before feature work begins.
 */
export function FeaturePlaceholder({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex flex-col gap-3 py-6">
      <p className="text-xs font-extrabold uppercase tracking-widest text-amber-accent">Phase 0</p>
      <h1 className="text-2xl font-extrabold text-primary">{title}</h1>
      <p className="max-w-[44ch] text-base leading-7 text-ink-muted">{detail}</p>
      <Card variant="tinted">
        <p className="text-sm font-medium text-on-primary-container">
          This screen ships in the next phase — the shell, tokens, components, and data layer are ready for it.
        </p>
      </Card>
    </div>
  )
}
