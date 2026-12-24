import { afterEach, expect, it, vi } from 'vitest'
import { browserLocale } from './locale'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('keeps script and region for formatting and sends distinct base languages to search', () => {
  vi.stubGlobal('navigator', { languages: ['zh-Hant-HK', 'zh', 'fr-CA', 'de-DE'] })
  expect(browserLocale()).toEqual({ locale: 'zh-Hant-HK', region: 'HK', languages: ['zh', 'fr', 'en'] })
})

it('never guesses the shopping country from language or a secondary preference', () => {
  vi.stubGlobal('navigator', { languages: ['fr', 'de-CH'] })
  expect(browserLocale()).toEqual({ locale: 'fr', region: undefined, languages: ['fr', 'de', 'en'] })
})

it('uses the single language fallback but handles a malformed preference without a region', () => {
  vi.stubGlobal('navigator', { language: 'de-ch' })
  expect(browserLocale()).toEqual({ locale: 'de-CH', region: 'CH', languages: ['de', 'en'] })
  vi.stubGlobal('navigator', { languages: ['invalid_locale'] })
  expect(browserLocale()).toEqual({ locale: undefined, region: undefined, languages: ['en'] })
})
