import { NavLink } from 'react-router-dom'
import { Home, Archive } from 'lucide-react'
import { cn } from '../../utils/cn'

const items = [
  { key: 'dashboard', label: 'Home', to: '/dashboard', Icon: Home },
  { key: 'archive', label: 'Archive', to: '/archive', Icon: Archive },
] as const

/** Config-driven bottom navigation; every item meets the 48px touch target. */
export function BottomNav() {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-card"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex w-full max-w-[480px] items-stretch justify-around px-2">
        {items.map((item) => (
          <NavLink
            key={item.key}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'touch-target flex flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-semibold',
                isActive ? 'text-primary' : 'text-ink-muted',
              )
            }
          >
            <item.Icon className="size-5" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
