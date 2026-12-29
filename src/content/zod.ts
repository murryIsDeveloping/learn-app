/**
 * Zod without code generation. By default it probes `new Function`, which the Content-Security-Policy
 * reports as a violation. App code must import `z` from here and not from 'zod'.
 */
import { z } from 'zod'

z.config({ jitless: true })

export { z }
