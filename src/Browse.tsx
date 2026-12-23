import { Fragment, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Barcode,
  Check,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  PenLine,
  Plus,
  ScanBarcode,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { foodGroups, starterGroup, starters, type Data, type Product, type Sort } from './model'
import { rank, metrics } from './math'
import { money, quote } from './money'
import { useExchange } from './exchange'
import { remove, visibleProducts } from './draft'
import { canonical, validGTIN } from './gtin'
import { searchOff, type Hit } from './lookup'
import Scanner from './Scanner'
import './browse.css'
import {
  catName,
  Credit,
  day,
  metric,
  packLabel,
  preferred,
  Preferred,
  Sheet,
  SortPicker,
  type Write,
} from './ui'

type Props = {
  catalog?: boolean
  onCatalog: (open: boolean) => void
  data: Data
  write: Write
  mine: boolean
  picker?: 'usual'
  online: boolean
  choose: (item?: Product, edit?: boolean) => void
  code: (code: string) => void
  cancel: () => void
  toggle: (p: Product) => void
}
function normalized(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
export default function Browse({
  onCatalog,
  catalog = false,
  data,
  write,
  mine,
  picker,
  online,
  choose,
  code,
  cancel,
  toggle,
}: Props) {
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const [filter, setFilter] = useState('')
  const [menuId, setMenuId] = useState<string>()
  const [checked, setChecked] = useState<string>()
  const [checking, setChecking] = useState<'pending' | 'failed'>()
  const [scan, setScan] = useState<'camera' | 'type'>()
  const [digits, setDigits] = useState('')
  const [error, setError] = useState('')
  const [hits, setHits] = useState<Hit[]>()
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const [page, setPage] = useState(1)
  const { settings: s, products } = data
  const menu = products.find((p) => p.id === menuId)
  const fx = useExchange()
  const text = query.trim()
  const terms = normalized(text).split(/\s+/)
  const empty = mine && !products.length
  const compare = !mine && !catalog
  const searchLabel = mine ? 'Search my products' : catalog ? 'Search examples' : 'Search products'
  const inventory = mine ? products : catalog ? starters : visibleProducts(data)
  const group = foodGroups.find((g) => g === filter)
  const members =
    group &&
    new Set(data.categories.filter((c) => (starterGroup(c.id) ?? c.group) === group).map((c) => c.id))
  const filtered = inventory.filter(
    (p) =>
      (!filter || (members?.has(p.category) ?? String(p.category) === filter)) &&
      (terms.every((t) =>
        normalized([p.name, p.brand, p.barcode, catName(data, p.category), p.retailer].join(' ')).includes(t),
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
    setScan(undefined)
    code(value)
  }
  async function checkToday(product: Product) {
    setChecking('pending')
    const priceConfirmedAt = new Date().toISOString()
    const updated = products.map((p) => (p.id === product.id ? { ...p, priceConfirmedAt } : p))
    if (await write({ ...data, products: updated })) {
      setChecked(product.id)
      setMenuId(undefined)
      setChecking(undefined)
    } else {
      setChecking('failed')
    }
  }
  function showCatalog(open: boolean) {
    setQuery('')
    onCatalog(open)
    setFilter('')
    clear()
    searchInput.current?.closest('dialog')?.scrollTo(0, 0)
  }
  const isBarcode = /^\d+$/.test(text)
  const canSubmit = compare && (isBarcode || text.length >= 2)
  return (
    <div className="product-picker">
      {!empty && (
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
            aria-label={searchLabel}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder={searchLabel}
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
      {compare && (
        <>
          <div className="picker-capture">
            <button
              className="primary"
              aria-label="Scan barcode"
              onClick={() => {
                clear()
                setScan('camera')
              }}
            >
              <ScanBarcode size={22} /> Scan
            </button>
            <button className="secondary" aria-label="Enter manually" onClick={() => choose()}>
              <Plus size={22} /> Manual
            </button>
          </div>
          <div className="picker-links">
            <button
              className="link"
              onClick={() => {
                clear()
                setDigits(isBarcode ? text : '')
                setScan('type')
              }}
            >
              <Barcode size={17} /> Type barcode
            </button>
            <button className="link" onClick={() => showCatalog(true)}>
              Browse 33 examples <ArrowRight size={17} />
            </button>
          </div>
        </>
      )}
      {empty ? (
        <p>
          No products yet<small>Use Add on the comparison screen to get started.</small>
        </p>
      ) : (
        <>
          {!compare && (
            <>
              <div className="picker-links">
                {catalog && (
                  <button className="link" onClick={() => showCatalog(false)}>
                    <ArrowLeft size={17} /> Back
                  </button>
                )}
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
                <SortPicker sort={s.sort} change={setSort} />
              </div>
              <small>
                {mine ? 'Saved' : 'Example prices'} ·{' '}
                {s.sort === 'balanced' ? 'Balanced utility' : 'Per ' + s.targetGrams + ' g protein'}
              </small>
            </>
          )}
          {shown.map((p, index) => {
            const m = compare ? null : metrics(p, s.targetGrams, s.weights, fx)
            return (
              <Fragment key={p.id}>
                {compare && index === firstStarter && <small>Starters · Example prices</small>}
                {compare && index === 0 && firstStarter !== 0 && <small>Saved</small>}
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
                          {packLabel(p, fx)} · {day(p.priceConfirmedAt)}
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
                        aria-label={'Manage ' + p.name}
                        onClick={() => {
                          setMenuId(p.id)
                          setChecking(undefined)
                          setChecked(undefined)
                        }}
                      >
                        <Ellipsis size={18} />
                      </button>
                    </>
                  )}
                </div>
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
          {error && !scan && <p role="alert">{error}</p>}
        </section>
      )}
      {picker && compare && (
        <button className="link" onClick={cancel}>
          <ArrowLeft size={17} /> Cancel
        </button>
      )}
      {scan && (
        <Sheet title={scan === 'camera' ? 'Scan barcode' : 'Type barcode'} close={() => setScan(undefined)}>
          {scan === 'camera' ? (
            <Scanner onCode={useCode} onClose={() => setScan(undefined)} />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                useCode(digits.trim())
              }}
            >
              <label>
                Barcode
                <input
                  autoFocus
                  inputMode="numeric"
                  value={digits}
                  onChange={(e) => setDigits(e.target.value)}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="primary">Use barcode</button>
            </form>
          )}
        </Sheet>
      )}
      {menu && (
        <Sheet title={menu.name} close={() => setMenuId(undefined)}>
          <p>
            {catName(data, menu.category)} · {menu.grams} g {menu.basis}
          </p>
          <div className="checked-price">
            <span>
              <strong>{packLabel(menu, fx, true)}</strong>
              <small>{day(menu.priceConfirmedAt)}</small>
            </span>
            <button
              type="button"
              className="secondary"
              disabled={checking === 'pending'}
              onClick={() => checkToday(menu)}
            >
              <Check size={17} /> Checked today
            </button>
          </div>
          {checking === 'failed' && (
            <p role="alert">Could not update the date. Close My Products to review the error.</p>
          )}
          <button className="full secondary" onClick={() => choose(menu, true)}>
            <PenLine />
            Edit product
          </button>
          <button
            className="full danger"
            onClick={async () => {
              if (
                confirm('Delete ' + menu.name + ' from this device?') &&
                (await write(remove(data, menu.id)))
              )
                setMenuId(undefined)
            }}
          >
            <Trash2 />
            Delete product
          </button>
        </Sheet>
      )}
    </div>
  )
}
