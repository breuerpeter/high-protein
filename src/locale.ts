function localeOf(tag: string | undefined) {
  try {
    return tag ? new Intl.Locale(tag) : undefined
  } catch {
    return undefined
  }
}

// Bound language-specific lookups to two preferences and an English fallback.
export function lookupLanguages(codes: string[]) {
  const languages = new Set<string>()
  for (const code of codes) {
    if (/^[a-z]{2}$/.test(code)) languages.add(code)
    if (languages.size === 2) break
  }
  languages.add('en')
  return [...languages]
}

export function browserLocale() {
  const browser = globalThis.navigator
  const tags = browser?.languages?.length ? browser.languages : [browser?.language]
  const locales = tags.map(localeOf)
  const primary = locales[0]
  // Language alone cannot identify the country where the user shops.
  return {
    locale: primary?.toString(),
    region: primary?.region,
    languages: lookupLanguages(locales.map((locale) => locale?.language ?? '')),
  }
}
