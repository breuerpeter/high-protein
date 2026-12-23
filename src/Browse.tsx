import { useEffect, useRef, useState, type Ref } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Barcode,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  PenLine,
  Plus,
  ScanBarcode,
  Search,
  SlidersHorizontal,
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
  Mark,
  metric,
  packLabel,
  preferred,
  Preferred,
  Sheet,
  SortPicker,
  TargetPicker,
  type Write,
} from './ui'

type Props = {
  idleHome: Ref<HTMLFormElement>
  data: Data
  write: Write
  mine: boolean
  picker?: 'add' | 'usual'
  online: boolean
  choose: (item?: Product, edit?: boolean) => void
  code: (code: string) => void
  add: () => void
  cancel: () => void
  toggle: (p: Product) => void
}
function normalized(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
export default function Browse({
  idleHome,
  data,
  write,
  mine,
  picker,
  online,
  choose,
  code,
  add,
  cancel,
  toggle,
}: Props) {
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const [filter, setFilter] = useState('')
  const [catalog, setCatalog] = useState(false)
  const [menu, setMenu] = useState<Product>()
  const [scan, setScan] = useState<'camera' | 'type'>()
  const [digits, setDigits] = useState('')
  const [error, setError] = useState('')
  const [hits, setHits] = useState<Hit[]>()
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const [page, setPage] = useState(1)
  const { settings: s, products } = data
  const fx = useExchange()
  const text = query.trim()
  const terms = normalized(text).split(/\s+/)
  const all = visibleProducts(data)
  const empty = mine && !products.length
  const compare = !mine && !catalog
  const preview = compare && !text
  const savedPreview = preview && products.length > 0
  const inventory = mine
    ? products
    : catalog
      ? starters
      : text
        ? all
        : savedPreview
          ? products
          : [starters[0], starters[3], starters[10], starters[17], starters[23]]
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
    if (preview) return filtered.slice(0, 5)
    const usesPrice = s.sort === 'cost' || (s.sort === 'balanced' && s.weights.price > 0)
    const available: Product[] = []
    const missing: Product[] = []
    for (const p of filtered) {
      if (usesPrice && !quote(p.priceCurrency, fx)) missing.push(p)
      else available.push(p)
    }
    return [...rank(available, null, s.sort, s.weights, fx).map((r) => r.product), ...missing]
  }
  const shown = sortedProducts()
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
  function showCatalog(open: boolean) {
    setQuery('')
    setCatalog(open)
    setFilter('')
    clear()
    window.scrollTo(0, 0)
  }
  const browse = (
    <button className="link" onClick={() => showCatalog(true)}>
      Browse 33 examples <ArrowRight size={17} />
    </button>
  )
  const isBarcode = /^\d+$/.test(text)
  const canSubmit = compare && (isBarcode || text.length >= 2)
  const title = mine
    ? 'My Products'
    : catalog
      ? 'Starter catalog'
      : picker === 'usual'
        ? 'Add your usual product'
        : picker === 'add'
          ? 'Add product'
          : 'Compare an offer'
  return (
    <>
      <section className="browse-top">
        <h1>{title}</h1>
        {!empty && (
          <div className="capture">
            <form
              ref={preview && !picker && !scan && !query ? idleHome : undefined}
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
              <Search size={21} />
              <input
                ref={searchInput}
                aria-label="Search products"
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                placeholder={
                  mine ? 'Search my products' : catalog ? 'Search examples' : 'Search products or barcode'
                }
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
            {compare && (
              <button
                className="primary scan"
                onClick={() => {
                  clear()
                  setScan('camera')
                }}
              >
                <ScanBarcode size={23} /> Scan barcode
              </button>
            )}
            {mine && (
              <button className="primary add-item" onClick={add}>
                <Plus size={19} /> Add product
              </button>
            )}
          </div>
        )}
        {compare && (
          <div className="entry-actions">
            <button onClick={() => choose()}>
              <PenLine size={17} />
              Enter manually
            </button>
            <i />
            <button
              onClick={() => {
                clear()
                setDigits(isBarcode ? text : '')
                setScan('type')
              }}
            >
              <Barcode size={19} />
              Type barcode
            </button>
          </div>
        )}
      </section>
      <div className="browse-results">
        {(picker || catalog) && (
          <button className="link leave-picker" onClick={() => (catalog ? showCatalog(false) : cancel())}>
            <ArrowLeft size={17} />
            {catalog ? 'Back' : 'Cancel'}
          </button>
        )}
        {preview && !savedPreview && !picker && (
          <button className="usual" onClick={add}>
            <span className="mark">
              <Star size={21} />
            </span>
            <span>
              <b>Add your usual product</b>
              <small>Compare offers against a favorite.</small>
            </span>
            <ChevronRight size={20} />
          </button>
        )}
        {empty ? (
          <div className="empty">
            <Star />
            <h2>No products yet</h2>
            <p>Save a product to compare future offers.</p>
            <button className="primary" onClick={add}>
              <Plus size={19} /> Add product
            </button>
          </div>
        ) : (
          <>
            <div className="line browse-title">
              <div>
                <h2>
                  {mine
                    ? 'Saved on this device'
                    : catalog
                      ? 'Example prices'
                      : text
                        ? 'Search results'
                        : savedPreview
                          ? 'My products'
                          : 'Example prices'}
                </h2>
                {compare && !picker ? (
                  <small className="browse-unit">
                    Per{' '}
                    <TargetPicker
                      target={s.targetGrams}
                      change={(targetGrams) => write({ ...data, settings: { ...s, targetGrams } })}
                    />
                  </small>
                ) : (
                  <small>
                    {!preview && s.sort === 'balanced'
                      ? 'Balanced utility'
                      : 'Per ' + s.targetGrams + ' g protein'}
                  </small>
                )}
              </div>
              {preview ? browse : <SortPicker sort={s.sort} change={setSort} />}
            </div>
            {(mine || catalog) && (
              <label className="picker filter">
                <SlidersHorizontal size={16} />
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
            )}
            <div className="list">
              {shown.map((p) => {
                const saved = p.starterId !== p.id
                const m = metrics(p, s.targetGrams, s.weights, fx)
                return (
                  <div key={p.id} className="product-row">
                    <button className="item" onClick={() => choose(p)}>
                      <Mark category={p.category} />
                      <span className="grow">
                        <b>
                          {p.name} {!mine && <Preferred active={preferred(data, p)} />}
                        </b>
                        <small>
                          {text && !mine && (saved ? 'Saved · ' : 'Starter · ')}
                          {p.brand && !p.name.includes(p.brand) ? p.brand + ' · ' : ''}
                          {catName(data, p.category)} · {p.grams} g
                          {p.basis !== 'as sold' ? ' ' + p.basis : ''}
                        </small>
                        {mine && (
                          <small>
                            {packLabel(p, fx)} · {day(p.priceConfirmedAt)}
                          </small>
                        )}
                      </span>
                      <span className="amount">
                        <b>{preview ? money(m.cost, fx.currency) : metric(p, s, fx)}</b>
                        <small>
                          {preview || s.sort === 'cost'
                            ? Math.round(m.calories) + ' kcal'
                            : money(m.cost, fx.currency)}
                        </small>
                      </span>
                      {!mine && <ChevronRight className="next" size={18} />}
                    </button>
                    {mine && (
                      <>
                        <button
                          className={preferred(data, p) ? 'icon star' : 'icon'}
                          aria-label={(preferred(data, p) ? 'Unset preferred ' : 'Make preferred ') + p.name}
                          onClick={() => toggle(p)}
                        >
                          <Star size={19} fill={preferred(data, p) ? 'currentColor' : 'none'} />
                        </button>
                        <button className="icon" aria-label={'Manage ' + p.name} onClick={() => setMenu(p)}>
                          <Ellipsis size={20} />
                        </button>
                      </>
                    )}
                  </div>
                )
              })}
              {!shown.length && <p>No local matches.</p>}
            </div>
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
      </div>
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
        <Sheet title={menu.name} close={() => setMenu(undefined)}>
          <p>
            {catName(data, menu.category)} · {menu.grams} g {menu.basis}
          </p>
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
                setMenu(undefined)
            }}
          >
            <Trash2 />
            Delete product
          </button>
        </Sheet>
      )}
    </>
  )
}
