import { createContext, useContext, useEffect, useState } from 'react'
import { euros, quote, type Currency } from './money'
import { parseRates, readRates, saveRates } from './rates'

const feed = 'https://api.frankfurter.dev/v2/providers/ecb/rates'
export const ExchangeContext = createContext(euros)
export const useExchange = () => useContext(ExchangeContext)

// Fetch the same public table for everyone. Only the local app sees the amounts and currencies.
export function useRates(currency: Currency, sources: Currency[], online: boolean) {
  const [table, setTable] = useState(readRates)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'pending' | 'cached' | 'fresh'>('cached')
  const needed = sources.some((c) => c !== currency)
  useEffect(() => {
    if (!needed || !online) return
    let active = true
    let last = 0
    let controller: AbortController | undefined
    async function refresh() {
      if (Date.now() - last < 3600000) return
      last = Date.now()
      setStatus('pending')
      controller = new AbortController()
      const timeout = setTimeout(() => controller?.abort(), 10000)
      try {
        const response = await fetch(feed, {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        })
        if (!response.ok) throw new Error('Rates unavailable')
        const next = parseRates(await response.json())
        if (!active) return
        saveRates(next)
        setTable((current) => (current && current.date > next.date ? current : next))
        setStatus('fresh')
      } catch {
        if (active) setStatus('cached')
      } finally {
        clearTimeout(timeout)
      }
    }
    const resume = () => {
      if (!document.hidden) void refresh()
    }
    void refresh()
    document.addEventListener('visibilitychange', resume)
    return () => {
      active = false
      controller?.abort()
      document.removeEventListener('visibilitychange', resume)
    }
  }, [needed, online, attempt])
  const fx = { currency, rates: table?.rates ?? {} }
  const missing = sources.some((c) => !quote(c, fx))
  const date =
    table &&
    new Date(table.date).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  const busy = online && status === 'pending'
  const cached = !online || status !== 'fresh'
  const notice = needed && (
    <small className="rate-note" role="status">
      {date && (
        <>
          {cached && 'Cached '}ECB rates · {date} · via{' '}
          <a href="https://frankfurter.dev/" target="_blank" rel="noreferrer">
            Frankfurter
          </a>
        </>
      )}
      {missing && (
        <>
          {date && ' · '}
          {busy ? 'Getting rates…' : 'Rates unavailable for some prices'}
        </>
      )}
      {online && !busy && (missing || cached) && (
        <button className="link" onClick={() => setAttempt((n) => n + 1)}>
          Retry rates
        </button>
      )}
    </small>
  )
  return { fx, notice }
}
