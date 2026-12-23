import { Fragment, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  ListFilter,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { foodGroups, starterGroup, starters, type Data, type Product, type Sort } from './model'
import { rank, metrics } from './math'
import { money, quote } from './money'
import { useExchange } from './exchange'
import { visibleProducts } from './draft'
import { canonical, validGTIN } from './gtin'
import { searchOff, type Hit } from './lookup'
import './browse.css'
import {
  catName,
  Credit,
  day,
  deleteProduct,
  metric,
  packLabel,
  preferred,
  Preferred,
  SortPicker,
  type Write,
} from './ui'

type Props = {
  reference?: boolean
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
  reference = false,
  data,
  write,
  mine,
  online,
  choose,
  code,
  toggle,
}: Props) {
  const [catalog, setCatalog] = useState(false)
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const [filter, setFilter] = useState('')
  const [menuId, setMenuId] = useState<string>()
  const menuButton = useRef<HTMLButtonElement>(null)
  const [checked, setChecked] = useState<string>()
  const [pending, setPending] = useState(false)
  const [actionError, setActionError] = useState('')
  const [error, setError] = useState('')
  const [hits, setHits] = useState<Hit[]>()
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const [page, setPage] = useState(1)
  const { settings: s, products } = data
  const fx = useExchange()
  const text = query.trim()
  const terms = normalized(text).split(/\s+/)
  const empty = mine && !products.length
  // Filter visibility follows the collection, never the number of matches.
  const canFilter = !mine || products.length > 1
  const compare = !mine && !catalog
  const searchLabel = mine ? 'Search my products' : catalog ? 'Search examples' : 'Search products'
  const inventory = mine ? products : catalog ? starters : visibleProducts(data)
  const group = foodGroups.find((g) => g === filter)
  const members =
    group &&
    new Set(data.categories.filter((c) => (starterGroup(c.id) ?? c.group) === group).map((c) => c.id))
  const filtered = !canFilter
    ? products
    : inventory.filter(
        (p) =>
          (!reference || p.id === p.starterId) &&
          (!filter || (members?.has(p.category) ?? String(p.category) === filter)) &&
          (terms.every((t) =>
            normalized(
              [p.name, p.brand, p.barcode, catName(data, p.category), p.retailer].join(' '),
            ).includes(t),
          ) ||
            (validGTIN(text) && canonical(p.barcode) === canonical(text))),
      )
  function sortedProducts() {
    if (compare) return filtered
    const usesPrice = s.sort === 'cost' || (s.sort === 'balanced' && s.weights.price > 0)
    const available: Product[] = []
    const missing: Product[] = []
    for (const p of filtered) {
      if (usesPrice && !quote(p.priceCurrency, fx)) missing.push(p)
      else available.push(p)
    }
    return [...rank(available, null, s.sort, s.weights, fx, s.targetGrams).map((r) => r.product), ...missing]
  }
  const shown = sortedProducts()
  const firstStarter = shown.findIndex((p) => p.id === p.starterId)
  const mixed = compare && firstStarter > 0
  const packHeading =
    mixed || !shown.length ? 'Pack prices' : firstStarter === 0 ? 'Example pack prices' : 'Saved pack prices'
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
  async function saveAction(next: Data, failure: string) {
    setPending(true)
    setActionError('')
    const saved = await write(next)
    setPending(false)
    if (saved) setMenuId(undefined)
    else setActionError(failure)
    return saved
  }
  async function checkToday(product: Product) {
    const priceConfirmedAt = new Date().toISOString()
    const updated = products.map((p) => (p.id === product.id ? { ...p, priceConfirmedAt } : p))
    if (await saveAction({ ...data, products: updated }, 'Could not update the date.')) {
      setChecked(product.id)
      menuButton.current?.focus({ preventScroll: true })
    }
  }
  const isBarcode = /^\d+$/.test(text)
  const canSubmit = compare && (isBarcode || text.length >= 2)
  const metricLabel = s.sort === 'balanced' ? 'Balanced utility' : 'Per ' + s.targetGrams + ' g protein'
  return (
    <div className="product-picker">
      {canFilter && (
        <form
          className="search"
          onSubmit={(event) => {
            event.preventDefault()
            if (!text || loading) return
            searchInput.current?.blur()
            if (compare && isBarcode) useCode(text)
            else if (shown.length === 1 && (!canSubmit || !online)) choose(shown[0])
            else if (canSubmit) void search(1)
          }}
        >
          <input
            ref={searchInput}
            autoFocus={compare}
            aria-label={searchLabel}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={compare ? 'Name or barcode' : searchLabel}
            value={query}
            onChange={(e) => {
              clear()
              setQuery(e.target.value)
            }}
          />
          {query && (
            <button
              type="button"
              className="icon"
              aria-label="Clear search"
              onClick={() => {
                clear()
                setQuery('')
                searchInput.current?.focus()
              }}
            >
              <X size={18} />
            </button>
          )}
          {canSubmit && (isBarcode || online) && (
            <button
              type="submit"
              className="icon search-submit"
              disabled={loading}
              aria-label={isBarcode ? 'Use barcode' : 'Search Open Food Facts'}
            >
              <ArrowRight />
            </button>
          )}
        </form>
      )}
      {empty ? (
        <p>
          No products yet<small>Tap Add to get started.</small>
        </p>
      ) : (
        <>
          {!mine && (
            <div className="picker-links">
              <small>{catalog ? metricLabel : packHeading}</small>
              <button
                className="example-filter"
                aria-label={`Browse ${starters.length} examples`}
                aria-pressed={catalog}
                onClick={() => {
                  clear()
                  setFilter('')
                  setCatalog(!catalog)
                }}
              >
                {catalog ? <Check size={16} /> : <ListFilter size={16} />} Examples only
              </button>
            </div>
          )}
          {!compare && (
            <>
              <div className="picker-links">
                {canFilter ? (
                  <label className="picker filter">
                    {group ?? (filter ? catName(data, +filter) : 'All categories')}
                    <ChevronDown size={16} />
                    <select
                      aria-label="Filter products"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="">All categories</option>
                      {mine && (
                        <optgroup label="Food groups">
                          {foodGroups.map((g) => (
                            <option key={g}>{g}</option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Categories">
                        {data.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </label>
                ) : (
                  <small>{metricLabel}</small>
                )}
                <SortPicker label={canFilter ? 'Sort by' : 'Show'} sort={s.sort} change={setSort} />
              </div>
              {mine && canFilter && <small>{metricLabel}</small>}
            </>
          )}
          {shown.map((p, index) => {
            const m = compare ? null : metrics(p, s.targetGrams, s.weights, fx)
            const expanded = mine && p.id === menuId
            return (
              <Fragment key={p.id}>
                {mixed && index === firstStarter && <small>Examples</small>}
                {mixed && index === 0 && <small>Saved</small>}
                <div className="product-row">
                  <button className="item" onClick={() => choose(p)}>
                    <span className="grow">
                      {p.name} {!mine && <Preferred active={preferred(data, p)} />}
                      <small>
                        {p.brand && !p.name.includes(p.brand) ? p.brand + ' · ' : ''}
                        {catName(data, p.category)} · {p.grams} g{p.basis !== 'as sold' ? ' ' + p.basis : ''}
                      </small>
                      {mine && (
                        <small>
                          {packLabel(p, fx, expanded)} · {day(p.priceConfirmedAt)}
                          {checked === p.id && <span role="status"> · Checked today</span>}
                        </small>
                      )}
                    </span>
                    <span className="amount">
                      <b>{compare ? packLabel(p, fx) : metric(p, s, fx)}</b>
                      {m && (
                        <small>
                          {s.sort === 'cost' ? Math.round(m.calories) + ' kcal' : money(m.cost, fx.currency)}
                        </small>
                      )}
                    </span>
                  </button>
                  {mine && (
                    <>
                      <button
                        className="icon star"
                        aria-label={(preferred(data, p) ? 'Unset preferred ' : 'Make preferred ') + p.name}
                        onClick={() => toggle(p)}
                      >
                        <Star size={18} fill={preferred(data, p) ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        className="icon"
                        ref={expanded ? menuButton : undefined}
                        aria-label={'Manage ' + p.name}
                        aria-expanded={expanded}
                        aria-controls={expanded ? 'product-actions' : undefined}
                        aria-disabled={pending}
                        onClick={() => {
                          if (pending) return
                          setMenuId(expanded ? undefined : p.id)
                          setActionError('')
                          setChecked(undefined)
                        }}
                      >
                        {expanded ? <ChevronDown size={18} /> : <Ellipsis size={18} />}
                      </button>
                    </>
                  )}
                </div>
                {expanded && (
                  <div className="product-actions" id="product-actions" role="group" aria-label={p.name}>
                    <button disabled={pending} onClick={() => checkToday(p)}>
                      <Check size={16} /> Checked today
                    </button>
                    <button
                      disabled={pending}
                      className="danger"
                      aria-label="Delete product"
                      onClick={() =>
                        deleteProduct(data, p, (next) => saveAction(next, 'Could not delete the product.'))
                      }
                    >
                      <Trash2 size={16} /> Delete
                    </button>
                    {actionError && <small role="alert">{actionError} Close My Products for details.</small>}
                  </div>
                )}
              </Fragment>
            )
          })}
          {!shown.length && <p>No local matches.</p>}
        </>
      )}
      {text && compare && (
        <section className="remote">
          {loading && <button onClick={clear}>Searching… Cancel</button>}
          {hits && (
            <>
              <Credit />
              {hits.length === 0 && <p>No matches on this page.</p>}
              {hits.map((h) => (
                <button key={h.code} className="item" onClick={() => code(h.code)}>
                  <span>
                    <b>{h.name || 'Unnamed product'}</b>
                    <small>
                      {h.brand || 'Unknown brand'} · {h.quantity || 'Unknown size'} · {h.code}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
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
