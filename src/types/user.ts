import type { PictureName } from '../core/config/constants'
import type { IsoDate, UserId } from './common'

export interface UserProfile {
  id: UserId
  displayName: string
  email: string
  phone: string
  photoUrl?: string
  picture?: PictureName
  phoneShared?: boolean
  onboardingComplete: boolean
  createdAt: IsoDate
  updatedAt: IsoDate
}
