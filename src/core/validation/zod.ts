// The only import of zod. Its compiled parsers use Function(), which the Content-Security-Policy does not allow,
// and it decides that when a schema is built: this must run before any schema exists.
import { z } from 'zod'

z.config({ jitless: true })

export { z }
