import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { z } from '../../src/core/validation/zod'

describe('zod under the Content-Security-Policy', () => {
  it('never compiles parsers with Function()', () => {
    expect(z.config().jitless).toBe(true)
  })

  it('is only imported through the module that turns that off', () => {
    const direct = readdirSync('src', { recursive: true, encoding: 'utf8' })
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => /\.tsx?$/.test(file) && /from 'zod/.test(readFileSync(`src/${file}`, 'utf8')))
    expect(direct).toEqual(['core/validation/zod.ts'])
  })
})
