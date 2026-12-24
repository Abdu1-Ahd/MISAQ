import type { IsoDate, UserId } from './common'

export interface UserProfile {
  id: UserId
  displayName: string
  email: string
  phone: string
  photoUrl?: string
  onboardingComplete: boolean
  createdAt: IsoDate
  updatedAt: IsoDate
}
