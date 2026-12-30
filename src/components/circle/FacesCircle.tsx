import mark from '../../assets/app-icon.webp'
import zain from '../../assets/zain.svg'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import { AVATARS } from './avatars'
import { Circle } from './Circle'

// In circle order from the front, as drawn (Figma I1).
// Decoration only: the glasses face is not one of the pictures to choose.
const FACES = [zain, AVATARS.noor, AVATARS.ali, AVATARS.hina, AVATARS.omar, AVATARS.sara, AVATARS.bilal]

/** `className` sizes the orbit on phones. */
export function FacesCircle({ withMark = true, className = '[--orbit-h:16.25rem]' }: { withMark?: boolean; className?: string }) {
  const wide = useIsDesktop()
  return (
    <Circle wide={wide} className={className} seats={FACES.map((picture) => ({ id: picture, state: 'member' as const, picture }))}>
      {withMark && <img data-morph="mark" src={mark} alt="" className="size-14 rounded-2xl border-[1.5px] border-mint-border lg:size-28 lg:rounded-3xl" />}
    </Circle>
  )
}
