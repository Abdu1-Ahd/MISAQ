import type { IsoDate, UserId } from './common'

export type UserRole = 'manager' | 'contributor'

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
