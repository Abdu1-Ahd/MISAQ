import { APP_TIMEZONE } from '../config/constants'

// en-US short months are 3 letters ("Sep"); en-GB gives "Sept".
export const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: APP_TIMEZONE })
export const dayOfMonth = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: APP_TIMEZONE })

const isoDay = new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE })
export const todayInPakistan = (date = new Date()): string => isoDay.format(date)
