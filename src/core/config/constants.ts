export const APP_TIMEZONE = 'Asia/Karachi'
export const CURRENCY_CODE = 'PKR'
export const MIN_MEMBER_CAP = 2
export const MAX_MEMBER_CAP = 100
export const LOCAL_SCHEMA_VERSION = 1
export const SYNC_RETRY_BASE_DELAY_MS = 1_000
export const SYNC_RETRY_MAX_DELAY_MS = 300_000

/** The pictures a person can choose, in picker order. Rules list the same names. */
export const PICTURE_NAMES = ['ayesha', 'sara', 'hina', 'noor', 'rabia', 'saima', 'bilal', 'ali', 'hamza', 'omar', 'usman', 'tariq'] as const
export type PictureName = (typeof PICTURE_NAMES)[number]
