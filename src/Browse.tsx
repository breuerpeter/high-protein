import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Item, ItemActions } from '@/components/ui/item'
import { Fragment, useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, ChevronDown, Star, X } from 'lucide-react'
import { packSize } from './label'
import { type Category, type Data, type Product, type Sort } from './model'
import { rank, metrics } from './math'
import { money } from './money'
import { useExchange } from './exchange'
import { canonical, validGTIN } from './gtin'
import { searchOff, type Hit } from './lookup'
import './browse.css'
import { catName, Credit, day, metric, packLabel, preferred, Preferred, SortPicker, type Write } from './ui'

type Props = {
  trip: Product[]
  tripCategories?: Category[]
  activeId?: string
  data: Data
  write: Write
  mine: boolean
  online: boolean
  choose: (item: Product) => void
  code: (code: string) => void
  toggle: (p: Product) => void
}
function normalized(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
export default function Browse({
  trip,
  tripCategories = [],
  activeId,
  data,
  write,
  mine,
  online,
  choose,
  code,
  toggle,
}: Props) {
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const [hits, setHits] = useState<Hit[]>()
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const [page, setPage] = useState(1)
  const { settings: s } = data
  const products = [...trip, ...data.products]
  const temporary = new Set(trip.map((row) => row.id))
  const fx = useExchange()
  const text = query.trim()
  const terms = normalized(text).split(/\s+/)
  const empty = mine && !products.length
  const canSearch = !mine || products.length > 1
  // Count categories across the whole collection before search. Trip-only categories stay local.
  const used = new Set(products.map((p) => p.category))
  const categories = [...data.categories, ...tripCategories].filter((c) => used.has(c.id))
  const catalog = { ...data, categories }
  const canFilter = categories.length > 1
  const searchMode = !mine
  const searchLabel = mine ? 'Search my products' : 'Search products'
  const filtered = products.filter((p) => {
    if (canFilter && filter && String(p.category) !== filter) return false
    if (!text) return true
    const fields = [p.name, p.brand, p.barcode, catName(catalog, p.category), p.retailer]
    const haystack = normalized(fields.join(' '))
    return (
      terms.every((t) => haystack.includes(t)) ||
      (validGTIN(text) && canonical(p.barcode) === canonical(text))
    )
  })
  function sortedProducts() {
    if (searchMode) return filtered
    const rows = rank(filtered, null, s.sort, s.weights, fx, s.targetGrams).map((r) => r.product)
    const ranked = new Set(rows.map((row) => row.id))
    return [...rows, ...filtered.filter((row) => !ranked.has(row.id))]
  }
  const sorted = sortedProducts()
  const recent = sorted.filter((p) => temporary.has(p.id))
  const shown = [...recent, ...sorted.filter((p) => !temporary.has(p.id))]
  const setSort = (sort: Sort) => write({ ...data, settings: { ...s, sort } })
  function clear() {
    request.current?.abort()
    setError('')
    setHits(undefined)
    setLoading(false)
  }
  useEffect(() => () => request.current?.abort(), [])
  async function search(page: number) {
    if (!online) {
      setError('Offline. Search saved products or enter the label.')
      return
    }
    clear()
    const r = new AbortController()
    request.current = r
    setLoading(true)
    try {
      const found = await searchOff(text, page, r.signal)
      if (!r.signal.aborted) {
        setHits(found)
        setPage(page)
      }
    } catch (e) {
      if (!r.signal.aborted) setError((e as Error).message)
    } finally {
      if (!r.signal.aborted) setLoading(false)
    }
  }
  const useCode = (value: string) => {
    if (!validGTIN(value)) {
      setError('Check the barcode length and digits.')
      return
    }
    code(value)
  }
  const isBarcode = /^\d+$/.test(text)
  const canSubmit = searchMode && (isBarcode || text.length >= 2)
  const metricLabel = s.sort === 'balanced' ? 'Balanced utility' : 'Per ' + s.targetGrams + ' g protein'
  return (
    <div className="product-picker">
      {canSearch && (
        <form
          className="search"
          onSubmit={(event) => {
            event.preventDefault()
            if (!text || loading) return
            searchInput.current?.blur()
            if (searchMode && isBarcode) useCode(text)
            else if (shown.length === 1 && (!canSubmit || !online)) choose(shown[0])
            else if (canSubmit) void search(1)
          }}
        >
          <Input
            ref={searchInput}
            autoFocus={searchMode}
            aria-label={searchLabel}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={searchMode ? 'Name or barcode' : searchLabel}
            value={query}
            onChange={(e) => {
              clear()
              setQuery(e.target.value)
            }}
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear search"
              onClick={() => {
                clear()
                setQuery('')
                searchInput.current?.focus()
              }}
            >
              <X size={18} />
            </Button>
          )}
          {canSubmit && (isBarcode || online) && (
            <Button
              type="submit"
              size="icon"
              disabled={loading}
              aria-label={isBarcode ? 'Use barcode' : 'Search Open Food Facts'}
            >
              <ArrowRight />
            </Button>
          )}
        </form>
      )}
      {empty ? (
        <p>
          No products yet<small>Tap Add to get started.</small>
        </p>
      ) : (
        <>
          {!mine && shown.length > 0 && <small>Pack prices</small>}
          {!searchMode && (
            <>
              <div className="picker-links">
                {canFilter ? (
                  <label className="picker filter">
                    {filter ? catName(catalog, +filter) : 'All categories'}
                    <ChevronDown size={16} />
                    <select
                      aria-label="Filter products"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="">All categories</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <small>{metricLabel}</small>
                )}
                <SortPicker sort={s.sort} change={setSort} />
              </div>
              {canFilter && <small>{metricLabel}</small>}
            </>
          )}
          {shown.map((p, index) => {
            const isTrip = temporary.has(p.id)
            const active = mine && p.id === activeId
            const m = searchMode ? null : metrics(p, s.targetGrams, s.weights, fx)
            return (
              <Fragment key={p.id}>
                {recent.length > 0 && index === 0 && (
                  <>
                    <h3>This trip</h3>
                    {mine && <small>Clears after 24 hours of inactivity. Save to keep.</small>}
                  </>
                )}
                {recent.length > 0 && index === recent.length && <h3>Saved</h3>}
                <Item className="product-row" size="split" variant={active ? 'muted' : 'default'}>
                  <button className="item" aria-current={active || undefined} onClick={() => choose(p)}>
                    <span className="grow">
                      {p.name} {!mine && <Preferred active={preferred(data, p)} />}
                      <small>
                        {p.brand && !p.name.includes(p.brand) ? p.brand + ' · ' : ''}
                        {isTrip ? '' : catName(data, p.category) + ' · '}
                        {packSize(p)}
                      </small>
                      {mine && (
                        <small>
                          {packLabel(p, fx, true)}
                          {!isTrip && ' · ' + day(p.priceConfirmedAt)}
                        </small>
                      )}
                    </span>
                    <span className="amount">
                      <b>{searchMode ? packLabel(p, fx) : metric(p, s, fx)}</b>
                      {m && (s.sort !== 'cost' || Number.isFinite(m.calories)) && (
                        <small>
                          {s.sort === 'cost' ? Math.round(m.calories) + ' kcal' : money(m.cost, fx.currency)}
                        </small>
                      )}
                    </span>
                  </button>
                  {mine && !isTrip && (
                    <ItemActions>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="star"
                        aria-label={(preferred(data, p) ? 'Unset preferred ' : 'Make preferred ') + p.name}
                        onClick={() => toggle(p)}
                      >
                        <Star size={18} fill={preferred(data, p) ? 'currentColor' : 'none'} />
                      </Button>
                    </ItemActions>
                  )}
                </Item>
              </Fragment>
            )
          })}
          {products.length > 0 && !shown.length && (mine || !!text) && <p>No local matches.</p>}
        </>
      )}
      {text && searchMode && (
        <section className="remote">
          {loading && <button onClick={clear}>Searching… Cancel</button>}
          {hits && (
            <>
              <Credit />
              {hits.length === 0 && <p>No matches on this page.</p>}
              {hits.map((h) => (
                <Item asChild key={h.code}>
                  <button className="item" onClick={() => code(h.code)}>
                    <span>
                      <b>{h.name || 'Unnamed product'}</b>
                      <small>
                        {h.brand || 'Unknown brand'} · {h.quantity || 'Unknown size'} · {h.code}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                </Item>
              ))}
              {page > 1 && <button onClick={() => search(page - 1)}>Previous</button>}
              {hits.length > 0 && page < 100 && <button onClick={() => search(page + 1)}>Next page</button>}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
      )}
    </div>
  )
}
