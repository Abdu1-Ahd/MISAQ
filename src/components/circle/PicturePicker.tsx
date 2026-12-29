import { PICTURE_NAMES, type PictureName } from '../../core/config/constants'
import { cn } from '../../utils/cn'
import { AVATARS } from './avatars'

/** The pictures a person can choose: all twelve in a grid, or (`row`) the first six in one line. */
export function PicturePicker({ value, onChange, row }: { value?: PictureName; onChange: (picture: PictureName) => void; row?: boolean }) {
  return (
    <div role="group" aria-label="Pictures" className={row ? 'flex flex-wrap justify-between' : 'grid grid-cols-4 justify-items-center gap-y-3 pt-2 lg:grid-cols-6'}>
      {(row ? PICTURE_NAMES.slice(0, 6) : PICTURE_NAMES).map((option, index) => (
        <button
          key={option}
          type="button"
          aria-label={`Picture ${index + 1}`}
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn('relative shrink-0 rounded-full border-3 border-transparent', row ? 'size-12' : 'size-17 lg:size-12')}
        >
          {option === value && <span data-thumb="picture" aria-hidden className="absolute -inset-[3px] rounded-full border-3 border-turn" />}
          <img src={AVATARS[option]} alt="" className="size-full rounded-full" />
        </button>
      ))}
    </div>
  )
}
