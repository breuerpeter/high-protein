import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, PenLine, Star, RotateCcw } from 'lucide-react'
import {
  foodGroups,
  starterGroup,
  starters,
  nutrients,
  unknown,
  withGroup,
  type Category,
  type Data,
  type FoodGroup,
  type Product,
  type Quality,
} from './model'
import { asPrice, changeCategory, findMatch, readNumber, type Draft, type Action, start } from './draft'
import { packPrice, parsePrice } from './math'
import { money, places, symbol, priceText } from './money'
import { useExchange } from './exchange'
import { validGTIN } from './gtin'
import { catName, Credit, day, Mark, packLabel, Sheet, TargetPicker, type Write } from './ui'
import Results, { labels } from './Results'

type Props = {
  draft: Draft
  data: Data
  write: Write
  set: (d: Draft) => void
  finish: () => void
  submit: (action: Action) => void
  busy: boolean
  picker?: 'add' | 'usual'
  add: () => void
  make: (p: Product) => void
  lookup: () => void
  loading: boolean
  online: boolean
}
const qualityMax = { diaas: 300, diaasConfidence: 100, leucineMgPerG: 1000, leucineConfidence: 100 }
type NumberKey = keyof Quality | (typeof nutrients)[number] | 'protein' | 'grams' | 'kcal'
const qualityKeys = Object.keys(qualityMax) as (keyof Quality)[]
function GroupPicker({ group, change }: { group?: FoodGroup; change: (group?: FoodGroup) => void }) {
  return (
    <label>
      Food group
      <select value={group ?? ''} onChange={(e) => change(foodGroups.find((g) => g === e.target.value))}>
        <option value="">Ungrouped</option>
        {foodGroups.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
    </label>
  )
}
export default function Offer({
  draft: d,
  data,
  write,
  set,
  finish,
  submit,
  busy,
  picker,
  add,
  make,
  lookup,
  loading,
  online,
}: Props) {
  const { p, receipt, editing } = d
  const usual = picker === 'usual'
  const [custom, setCustom] = useState(false)
  const [name, setName] = useState('')
  const [newGroup, setNewGroup] = useState<FoodGroup>()
  const input = useRef<HTMLInputElement>(null)
  // Move once on keyboard resize. Price edits must never trigger scrolling.
  useEffect(() => {
    const viewport = window.visualViewport
    const reveal = () => {
      if (
        input.current !== document.activeElement ||
        !viewport ||
        viewport.height > 550 ||
        viewport.scale !== 1
      )
        return
      input.current?.closest('.price')?.scrollIntoView({ block: 'start' })
    }
    viewport?.addEventListener('resize', reveal)
    return () => viewport?.removeEventListener('resize', reveal)
  }, [])
  const snapshot = receipt?.before ?? data
  const settings = data.settings
  const old = snapshot.products.find((o) => o.id === p.id)
  const starter = starters.find((o) => o.id === p.starterId)
  const other = findMatch(snapshot, { barcode: p.barcode, starterId: p.starterId })
  const otherSize = !!old && !!p.grams && p.grams !== old.grams
  const [choice, decide] = useState<'correct' | ''>('')
  const [validation, setValidation] = useState('')
  const savedCategory = snapshot.categories.find((c) => c.id === p.category)
  const selected = d.custom?.id === p.category ? d.custom : savedCategory
  const fixedGroup = starterGroup(p.category)
  const labelChanged =
    old &&
    (selected?.group !== savedCategory?.group ||
      Object.keys(p).some(
        (key) =>
          key !== 'priceCents' &&
          key !== 'priceCurrency' &&
          key !== 'origins' &&
          p[key as keyof Product] !== old[key as keyof Product],
      ))
  const priceValid = !!p.priceCents
  const fx = useExchange()
  const changedPrice = !!old && (old.priceCents !== p.priceCents || old.priceCurrency !== p.priceCurrency)
  // The field projects the original amount until the shopper actually types a new price.
  const [finishingPrice, setFinishingPrice] = useState(false)
  const partial = !!d.price && !priceValid && p.priceCurrency !== fx.currency
  const unit = partial || finishingPrice ? p.priceCurrency : fx.currency
  const converted = priceValid && p.priceCurrency !== unit
  const displayPrice = packPrice(p, fx)
  const digits = places(fx.currency)
  const inputPrice = converted
    ? Number.isFinite(displayPrice)
      ? priceText(displayPrice, fx.currency)
      : ''
    : d.price
  const valid = !!(
    p.grams &&
    p.protein &&
    p.kcal &&
    p.category >= 0 &&
    p.basis.trim() &&
    !d.invalid.length &&
    (!p.barcode || validGTIN(p.barcode))
  )
  const category = d.custom?.id === p.category ? d.custom.name : catName(snapshot, p.category)
  useEffect(() => {
    if (!editing && valid && !receipt) input.current?.focus({ preventScroll: true })
  }, [editing, receipt, valid])
  function edit(patch: Partial<Product>, fields = d.fields, invalid = d.invalid) {
    setValidation('')
    const origins = { ...p.origins }
    for (const key of Object.keys(patch)) origins[key] = 'Edited'
    set({ ...d, p: { ...p, ...patch, origins }, fields, invalid, changed: true })
  }
  function price(raw: string) {
    setFinishingPrice(!!raw && unit !== fx.currency)
    set({
      ...d,
      price: raw,
      p: { ...p, priceCurrency: unit, priceCents: parsePrice(raw, unit) ?? 0 },
      changed: true,
    })
  }
  function setCat(c: Category, isNew = false) {
    const keep = (key: string) => !qualityKeys.includes(key as keyof Quality)
    set({
      ...d,
      p: changeCategory(p, c),
      custom: isNew ? c : undefined,
      fields: Object.fromEntries(Object.entries(d.fields).filter(([k]) => keep(k))),
      invalid: d.invalid.filter(keep),
      changed: true,
      peer: undefined,
    })
  }
  function number(key: NumberKey, label: string, max: number, optional = false) {
    const raw = d.fields[key] ?? (optional ? String(p[key] ?? '') : String(p[key] || ''))
    const update = (s: string) => {
      const bound = nutrients.some((k) => k === key) && s.startsWith('<')
      const parsed = readNumber(bound ? s.slice(1) : s, max, optional && key !== 'diaas' && !bound)
      const errors = d.invalid.filter((k) => k !== key)
      if (parsed === null && (!optional || s.trim())) errors.push(key)
      if (key === 'grams') decide('')
      edit(
        { [key]: parsed === null ? (optional ? null : 0) : bound ? '<' + parsed : parsed },
        { ...d.fields, [key]: s },
        errors,
      )
    }
    return (
      <label key={key}>
        {label}
        <input
          inputMode={nutrients.some((k) => k === key) ? 'text' : 'decimal'}
          value={raw}
          onChange={(e) => update(e.target.value)}
          aria-invalid={d.invalid.includes(key)}
          placeholder={optional ? 'Unknown' : '0'}
        />
      </label>
    )
  }
  function text(key: 'barcode' | 'name' | 'brand' | 'url' | 'notes' | 'retailer', label: string) {
    return (
      <label>
        {label}
        <input
          maxLength={key === 'notes' ? 5000 : key === 'url' ? 2048 : 500}
          inputMode={key === 'barcode' ? 'numeric' : 'text'}
          value={p[key]}
          onChange={(e) => edit({ [key]: e.target.value })}
        />
      </label>
    )
  }
  function variant() {
    const c = data.categories.find((c) => c.id === p.category) ?? d.custom
    const next = {
      ...p,
      id: crypto.randomUUID(),
      priceCents: 0,
      barcode: '',
      starterId: null,
      priceConfirmedAt: null,
      importedAt: null,
      url: '',
      origins: { label: 'Copied variant' },
    }
    const pack = c ? changeCategory(next, c) : next
    set({ ...start(pack, true), custom: d.custom, changed: true })
  }
  function check(action: Action) {
    if (!p.name.trim()) {
      set({ ...d, editing: true })
      setValidation('Enter a name before saving.')
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.editor input')?.focus())
      return
    }
    if (
      (action === 'new' || action === 'label' || (!old && action === 'prefer')) &&
      p.kcal < 3.8 * p.protein &&
      !confirm('Energy looks low for this protein content. Have you checked that both values are per 100 g?')
    )
      return
    if (
      action === 'price' &&
      old &&
      !confirm(
        'Update saved price from ' +
          packLabel(old, fx, true) +
          ' to ' +
          packLabel(p, fx, true) +
          '? Only the price and date will change.',
      )
    )
      return
    submit(action)
  }
  const disabled = busy || !valid || !priceValid || !!(other && other.id !== p.id) || (otherSize && !choice)
  const locked = !!receipt
  const info = old
    ? 'Saved price ' + packLabel(old, fx, true) + ' · ' + day(old.priceConfirmedAt)
    : starter
      ? 'Example price ' + packLabel(starter, fx)
      : 'Total for the usable pack'
  const includesCustom = d.custom && !snapshot.categories.some((c) => c.id === d.custom?.id)
  const categories = includesCustom ? [...snapshot.categories, d.custom!] : snapshot.categories
  return (
    <>
      <div className="line offer-top">
        <button
          className="back"
          aria-label={picker === 'add' ? 'Back to My Products' : undefined}
          onClick={() => {
            if (locked || !d.changed || confirm('Leave this offer and discard your changes?')) finish()
          }}
        >
          <ChevronLeft size={18} />
          {usual ? 'Usual product' : picker === 'add' ? 'My Products' : 'Compare'}
        </button>
        <TargetPicker
          target={settings.targetGrams}
          change={(targetGrams) => write({ ...data, settings: { ...settings, targetGrams } })}
        />
      </div>
      {locked && (
        <div className="notice line">
          <span>
            <Check size={16} /> {receipt.action} · Pre-save comparison
          </span>
          <button className="secondary" onClick={finish}>
            Done
          </button>
        </div>
      )}
      <div className="offer-grid">
        <div className="offer-body">
          <div className="product-title">
            <Mark category={p.category} />
            <div className="grow">
              <h1 aria-live="polite">
                {p.name ||
                  (loading
                    ? 'Looking up barcode…'
                    : p.barcode
                      ? 'Not saved yet — enter label'
                      : 'Enter product label')}
              </h1>
              {!editing && (
                <>
                  <small>
                    {p.brand && !p.name.includes(p.brand) ? p.brand + ' · ' : ''}
                    {category} · {p.grams} g {p.basis}
                  </small>
                  <small>
                    {p.protein} g protein · {p.kcal} kcal per 100 g
                  </small>
                </>
              )}
            </div>
            {!locked && (
              <button
                className="link"
                aria-label={editing ? 'Close label' : 'Edit label'}
                disabled={editing && (!valid || !!(other && other.id !== p.id))}
                onClick={() => set({ ...d, editing: !editing })}
              >
                {editing ? <Check size={16} /> : <PenLine size={15} />}
                {editing ? 'Done' : 'Edit label'}
              </button>
            )}
          </div>
          {(p.starterId === 'p19' || p.starterId === 'p20') && (
            <small>Variable pack weight. Check this pack’s grams.</small>
          )}
          {p.starterId === 'p08' && (
            <small>Source labels differ. Check the energy and salt on this pack.</small>
          )}
          {d.warning && <p role="status">{d.warning}</p>}
          {p.importedAt && <Credit url={p.url} />}
          {!locked && editing && (
            <div className="editor">
              {text('name', 'Name')}
              {validation && <small role="alert">{validation}</small>}
              <label>
                Category
                <select
                  aria-label="Category"
                  value={p.category}
                  onChange={(e) => {
                    if (e.target.value === 'new') {
                      setName('')
                      setNewGroup(undefined)
                      setCustom(true)
                    } else {
                      const c = categories.find((c) => String(c.id) === e.target.value)
                      if (c) setCat(c, c === d.custom)
                    }
                  }}
                >
                  <option disabled value={-1}>
                    Choose category
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="new">+ New category</option>
                </select>
              </label>
              {selected && !fixedGroup && (
                <GroupPicker
                  group={selected.group}
                  change={(group) =>
                    set({
                      ...d,
                      changed: true,
                      custom:
                        savedCategory && savedCategory.group === group
                          ? undefined
                          : withGroup(selected, group),
                    })
                  }
                />
              )}
              {selected && (
                <small>
                  {fixedGroup
                    ? 'Food group · ' + fixedGroup + '. '
                    : 'Group changes apply to the whole category. '}
                  One favorite per category.
                </small>
              )}
              <div className="fields">
                {number('grams', 'Usable grams', Number.MAX_SAFE_INTEGER)}
                <label>
                  Weight basis
                  <select value={p.basis} onChange={(e) => edit({ basis: e.target.value })}>
                    <option value="" disabled>
                      Choose basis
                    </option>
                    {[
                      'as sold',
                      'dry',
                      'drained',
                      'powder',
                      'raw',
                      'shelled',
                      'edible',
                      'variable weight',
                    ].map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </label>
              </div>
              <small>Per 100 g on the same basis</small>
              <div className="fields">
                {number('protein', 'Protein (g)', 100)}
                {number('kcal', 'Energy (kcal)', 1000)}
              </div>
              {text('barcode', 'Barcode')}
              {!!p.barcode && !validGTIN(p.barcode) && (
                <small role="alert">Check the barcode length and digits.</small>
              )}
              {loading ? (
                <button className="link" onClick={() => set({ ...d })}>
                  Cancel lookup
                </button>
              ) : (
                !old &&
                !p.importedAt &&
                validGTIN(p.barcode) &&
                !other &&
                online && (
                  <button className="link" onClick={lookup}>
                    Look up barcode online
                  </button>
                )
              )}
              <details>
                <summary>
                  More label fields
                  <ChevronDown />
                </summary>
                <div className="fields">
                  {text('brand', 'Brand')}
                  {text('retailer', 'Retailer')}
                </div>
                {text('url', 'Source URL (HTTPS)')}
                {text('notes', 'Notes')}
                <p>Nutrients in g per 100 g. Use &lt; for an upper bound.</p>
                <div className="fields">{nutrients.map((k) => number(k, labels[k], 100, true))}</div>
                <p>Quality estimates · {category}</p>
                <div className="fields">
                  {qualityKeys.map((k) => number(k, labels[k], qualityMax[k], true))}
                </div>
              </details>
              {d.invalid.length > 0 && (
                <small role="alert">
                  Check the highlighted values. Use positive grams, up to 100 g protein and 1,000 kcal per 100
                  g.
                </small>
              )}
            </div>
          )}
          {!locked && other && other.id !== p.id && (
            <div className="notice">
              <p role="alert">
                {other.barcode ? 'Barcode' : 'Starter'} saved for {other.name} · {other.grams} g. Use the
                saved label or create a separate variant.
              </p>
              <button
                onClick={() => {
                  if (!confirm('Replace this label with the saved product? The offer price will be kept.'))
                    return
                  const next = start(other)
                  set({
                    ...next,
                    changed: true,
                    price: d.price,
                    p: { ...other, priceCents: p.priceCents, priceCurrency: p.priceCurrency },
                  })
                }}
              >
                Open saved product
              </button>
              <button onClick={variant}>New variant without the old barcode</button>
            </div>
          )}
          {!locked && otherSize && (!other || other.id === p.id) && (
            <div className="notice">
              <b>Different size from the saved pack</b>
              <button onClick={() => decide('correct')}>{choice ? '✓ ' : ''}Correct existing pack</button>
              <button onClick={variant}>New variant without the old barcode</button>
            </div>
          )}
          <div className="price">
            <div className="grow">
              <label htmlFor="offer-price">Offer price</label>
              <small>{info}</small>
              {converted && (!old || changedPrice) && (
                <small>Entered {money(p.priceCents / 100, p.priceCurrency)}</small>
              )}
            </div>
            <div className={unit === 'EUR' ? 'price-box' : 'price-box multicurrency'}>
              <span>{symbol(unit)}</span>
              <input
                id="offer-price"
                value={inputPrice}
                placeholder={digits ? '0.00' : '0'}
                inputMode={places(unit) ? 'decimal' : 'numeric'}
                autoComplete="off"
                ref={input}
                readOnly={locked}
                onInput={(e) => price(e.currentTarget.value)}
                onFocus={(e) => e.target.select()}
                onBlur={() => {
                  setFinishingPrice(false)
                  if (priceValid && !locked && !converted && d.price !== asPrice(p))
                    set({ ...d, price: asPrice(p) })
                }}
              />
            </div>
          </div>
          {d.price && !priceValid && (
            <small role="alert">
              {partial
                ? 'Finish this price in ' + unit + ' or clear it to use ' + fx.currency + '.'
                : digits
                  ? 'Enter a positive price with up to two decimals.'
                  : 'Enter a positive whole amount.'}
            </small>
          )}
          {old && !locked && (
            <button
              className="link reset"
              onClick={() => {
                set({
                  ...d,
                  price: asPrice(old),
                  p: { ...p, priceCurrency: old.priceCurrency, priceCents: old.priceCents },
                })
                input.current?.focus()
              }}
            >
              <RotateCcw size={14} />
              Reset price
            </button>
          )}
        </div>
        {p.category >= 0 && (
          <Results
            p={p}
            data={{ ...snapshot, settings, categories }}
            peer={d.peer}
            setPeer={(peer) => set({ ...d, peer })}
            sortBy={(sort) => write({ ...data, settings: { ...settings, sort } })}
            add={picker || locked ? undefined : add}
            make={locked ? undefined : make}
          />
        )}
      </div>
      {!locked && (
        <>
          {old && labelChanged && (
            <small>Update product keeps the saved price. Update saved price keeps the saved label.</small>
          )}
          {old && changedPrice && (
            <small>Making this preferred keeps {packLabel(old, fx, true)} as its saved price.</small>
          )}
          <div className="actions">
            {old && labelChanged && (
              <button className="primary" disabled={disabled} onClick={() => check('label')}>
                Update product
              </button>
            )}
            {(!old || !labelChanged || changedPrice) && (
              <button
                className={usual ? 'secondary' : 'primary'}
                disabled={disabled}
                onClick={() => check(old ? 'price' : 'new')}
              >
                {old
                  ? !changedPrice
                    ? 'Confirm saved price'
                    : 'Update saved price · ' + packLabel(old, fx, true) + ' → ' + packLabel(p, fx, true)
                  : 'Save product'}
              </button>
            )}
            {(!old || snapshot.preferred[old.category] !== old.id) && (
              <button
                className={usual ? 'primary' : 'secondary'}
                disabled={disabled || !!(old && labelChanged)}
                onClick={() => check('prefer')}
              >
                <Star size={16} />
                Make preferred
              </button>
            )}
            <button onClick={finish}>Discard</button>
          </div>
        </>
      )}
      {custom && (
        <Sheet title="New category" close={() => setCustom(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!name.trim()) return
              // Avoid reusing a category ID from a draft held while adding a reference.
              let id: number
              do {
                id = 13 + crypto.getRandomValues(new Uint32Array(1))[0]
              } while (data.categories.some((c) => c.id === id))
              setCat(withGroup({ ...unknown, id, name: name.trim(), basis: 'as sold' }, newGroup), true)
              setCustom(false)
            }}
          >
            <label>
              Category name
              <input
                autoFocus
                maxLength={500}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <GroupPicker group={newGroup} change={setNewGroup} />
            <small>Food groups filter My Products.</small>
            <button className="primary">Use category</button>
          </form>
        </Sheet>
      )}
    </>
  )
}
