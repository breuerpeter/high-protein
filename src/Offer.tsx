import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { type ReactNode, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, PenLine, Star, Undo2, Trash2, WifiOff, Settings, Copy } from 'lucide-react'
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
import {
  asPrice,
  exampleComparison,
  changeCategory,
  findMatch,
  readNumber,
  type Draft,
  type Action,
  start,
  withTrial,
} from './draft'
import { costChangePercent, packPrice, parsePrice, threshold } from './math'
import { money, places, symbol, priceText, type Exchange } from './money'
import { kjOrigin } from './lookup'
import { useExchange } from './exchange'
import { canonical, validGTIN } from './gtin'
import { deleteProduct, packLabel, Sheet, type Write } from './ui'
import Results, { labels, referenceFor } from './Results'
import PriceRuler from './PriceRuler'
import Scanner from './Scanner'
import Browse from './Browse'
import './offer.css'

// Original Vernier toolbar paths, at the same stroke and size as the dial.
const symbols = {
  products: 'm2 8 10-5 10 5-10 5zM2 12.5l10 5 10-5M2 17l10 5 10-5',
  scan: 'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M7 8v8m3-8v8m4-8v8m3-8v8',
}
function ToolIcon({ name }: { name: keyof typeof symbols }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={symbols[name]} />
    </svg>
  )
}

const addMethods = [
  ['scan', 'Scan', 'Scan barcode'],
  ['search', 'Search', 'Search products'],
  ['manual', 'Manual', 'Enter manually'],
] as const
export type AddMode = (typeof addMethods)[number][0]
type Props = {
  problem: ReactNode
  idle: boolean
  mode?: AddMode
  switchAdd: (mode?: AddMode) => void
  choose: (p: Product) => void
  draft: Draft
  data: Data
  write: Write
  set: (d: Draft) => void
  finish: () => void
  navigate: () => void
  settings: () => void
  code: (barcode: string) => void
  submit: (action: Action) => void
  busy: boolean
  held?: Draft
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
      <NativeSelect
        value={group ?? ''}
        onChange={(e) => change(foodGroups.find((g) => g === e.target.value))}
      >
        <NativeSelectOption value="">Ungrouped</NativeSelectOption>
        {foodGroups.map((g) => (
          <NativeSelectOption key={g}>{g}</NativeSelectOption>
        ))}
      </NativeSelect>
    </label>
  )
}
function OfferGrid({
  change,
  referenceId,
  editing,
  children,
}: {
  change: number
  referenceId?: string
  editing: boolean
  children: ReactNode
}) {
  // A tie keeps the last directional shade for this offer and reference only.
  const [last, remember] = useState({ referenceId, shade: 0 })
  const previous = last.referenceId === referenceId ? last.shade : 0
  const shade = Number.isFinite(change) && change !== 0 ? Math.max(-1, Math.min(1, change / 25)) : previous
  if (!editing && (last.referenceId !== referenceId || last.shade !== shade)) {
    remember({ referenceId, shade })
  }
  const tone = Number.isFinite(change) ? shade : 0
  return (
    <div
      className="offer-grid"
      data-tone={tone < 0 ? 'teal' : tone > 0 ? 'raspberry' : 'cobalt'}
      style={{ '--dial-depth': Math.abs(tone) } as CSSProperties}
      inert={editing}
      aria-hidden={editing || undefined}
    >
      {children}
    </div>
  )
}
function priceView(d: Draft, old: Product | undefined, fx: Exchange, finishingPrice = false) {
  const { p } = d
  const starter = starters.find((o) => o.id === p.starterId)
  const priceValid = !!p.priceCents
  const changedPrice = !!old && (old.priceCents !== p.priceCents || old.priceCurrency !== p.priceCurrency)
  // The field projects the original amount until the shopper actually types a new price.
  const partial = !!d.price && !priceValid && p.priceCurrency !== fx.currency
  const unit = partial || finishingPrice ? p.priceCurrency : fx.currency
  const converted = priceValid && p.priceCurrency !== unit
  const displayPrice = packPrice(p, fx)
  const digits = places(unit)
  const inputPrice = converted
    ? Number.isFinite(displayPrice)
      ? priceText(displayPrice, fx.currency)
      : ''
    : d.price
  const showingSaved = old && !changedPrice && !!inputPrice
  const caption = d.example ? 'Example offer' : showingSaved ? 'Saved' : 'Offer'
  const info = old
    ? 'Saved ' + packLabel(old, fx, true)
    : starter && !d.price && !d.example
      ? 'Example ' + packLabel(starter, fx)
      : ''
  const example = !d.price && !old && starter ? packPrice(starter, fx) : NaN
  const placeholder = digits ? '0.00' : '0'
  const scaleValue = Number.isFinite(example) ? priceText(example, unit) : inputPrice
  return {
    priceValid,
    changedPrice,
    partial,
    unit,
    converted,
    digits,
    inputPrice,
    showingSaved,
    caption,
    info,
    example,
    placeholder,
    scaleValue,
    amount: inputPrice || placeholder,
    sign: symbol(unit),
  }
}

export default function Offer({
  draft: d,
  problem,
  idle,
  mode,
  switchAdd,
  choose,
  data,
  write,
  set,
  finish,
  navigate,
  settings: openSettings,
  code,
  submit,
  busy,
  held,
  add,
  make,
  lookup,
  loading,
  online,
}: Props) {
  const { p, editing } = d
  const [offlineInfo, setOfflineInfo] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  function focusPriceOnDesktop() {
    // On touch, leave the comparison visible until the shopper taps the amount.
    if (matchMedia('(pointer: fine) and (hover: hover)').matches)
      input.current?.focus({ preventScroll: true })
  }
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
      input.current?.closest('.price-box')?.scrollIntoView({ block: 'start' })
    }
    viewport?.addEventListener('resize', reveal)
    return () => viewport?.removeEventListener('resize', reveal)
  }, [])
  const exampleOffer = d.example && !data.products.length
  const snapshot = exampleOffer ? exampleComparison(data) : data
  const settings = data.settings
  const old = snapshot.products.find((o) => o.id === p.id)
  const showShortcuts = !held && (d.example || old || !idle)
  const other = findMatch(data, { barcode: p.barcode, starterId: p.starterId })
  const otherSize = !!old && !!p.grams && p.grams !== old.grams
  const [choice, decide] = useState<'correct' | ''>('')
  const [validation, setValidation] = useState('')
  const savedCategory = snapshot.categories.find((c) => c.id === p.category)
  const selected = d.custom?.id === p.category ? d.custom : savedCategory
  const newCategory = savedCategory ? undefined : selected
  const fixedGroup = starterGroup(p.category)
  const labelChanged =
    old &&
    (selected?.group !== savedCategory?.group ||
      Object.keys(p).some(
        (key) =>
          key !== 'priceCents' &&
          key !== 'priceCurrency' &&
          key !== 'priceConfirmedAt' &&
          key !== 'origins' &&
          p[key as keyof Product] !== old[key as keyof Product],
      ))
  const fx = useExchange()
  const [finishingPrice, setFinishingPrice] = useState(false)
  const field = priceView(d, old, fx, finishingPrice)
  const { priceValid, changedPrice, unit, converted, inputPrice, digits, placeholder } = field
  const valid = !!(
    p.grams &&
    p.protein &&
    p.kcal &&
    selected?.name.trim() &&
    p.basis.trim() &&
    !d.invalid.length &&
    (!p.barcode || validGTIN(p.barcode))
  )
  const sameSize = d.copiedGrams !== undefined && d.copiedGrams === p.grams
  const sameOffer =
    held &&
    editing &&
    ((p.starterId && p.starterId === held.p.starterId) ||
      (validGTIN(p.barcode) && canonical(p.barcode) === canonical(held.p.barcode)))
  const canCompare = valid && !sameSize && !sameOffer && (!other || other.id === p.id)
  const category = selected?.name || (newCategory ? 'New category' : 'Choose category')
  useEffect(() => {
    if (!idle && !editing && valid) focusPriceOnDesktop()
  }, [editing, valid, p.id])
  useEffect(() => {
    if (!held || !editing || !valid || (!p.starterId && !p.importedAt)) return
    focusPriceOnDesktop()
    input.current?.closest('dialog')?.querySelector('.label-actions')?.scrollIntoView({ block: 'nearest' })
  }, [p.id, p.importedAt])
  function edit(patch: Partial<Product>, fields = d.fields, invalid = d.invalid) {
    setValidation('')
    const origins = { ...p.origins }
    for (const key of Object.keys(patch)) origins[key] = 'Edited'
    set({ ...d, p: { ...p, ...patch, origins }, fields, invalid, changed: true })
  }
  function price(raw: string) {
    const priceCents = parsePrice(raw, unit) ?? 0
    setFinishingPrice(!!raw && unit !== fx.currency)
    set({
      ...d,
      price: raw,
      p: { ...p, priceCurrency: unit, priceCents },
      changed: !d.base || priceCents !== d.base.priceCents || unit !== d.base.priceCurrency,
    })
  }
  function selectPrice(cents: number) {
    // A deliberate ruler or threshold choice belongs to the displayed currency.
    const raw = digits
      ? String(Math.floor(cents / 100)) + '.' + String(cents % 100).padStart(2, '0')
      : String(cents / 100)
    price(raw)
  }
  function selectCategory(value: string) {
    let c: Category | undefined
    if (value === 'new') {
      // Avoid reusing a category ID from a draft held while adding a reference.
      let id: number
      do {
        id = 13 + crypto.getRandomValues(new Uint32Array(1))[0]
      } while (data.categories.some((c) => c.id === id))
      c = { ...unknown, id, name: '', basis: 'as sold' }
    } else {
      c = snapshot.categories.find((c) => String(c.id) === value)
      if (!c) return
    }
    const keep = (key: string) => !qualityKeys.includes(key as keyof Quality)
    set({
      ...d,
      p: changeCategory(p, c),
      custom: value === 'new' ? c : undefined,
      fields: Object.fromEntries(Object.entries(d.fields).filter(([k]) => keep(k))),
      invalid: d.invalid.filter(keep),
      changed: true,
      peer: old ? d.peer : undefined,
    })
  }
  function number(key: NumberKey, label: string, max: number, optional = false) {
    const previousWeight = key === 'grams' ? d.copiedGrams : undefined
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
        <Input
          inputMode={nutrients.some((k) => k === key) ? 'text' : 'decimal'}
          value={raw}
          onChange={(e) => update(e.target.value)}
          aria-invalid={d.invalid.includes(key) || (key === 'grams' && sameSize)}
          autoFocus={!!previousWeight}
          placeholder={previousWeight ? 'Was ' + previousWeight + ' g' : optional ? 'Unknown' : '0'}
        />
      </label>
    )
  }
  function text(key: 'barcode' | 'name' | 'brand' | 'url' | 'notes' | 'retailer', label: string) {
    return (
      <label>
        {label}
        <Input
          maxLength={key === 'notes' ? 5000 : key === 'url' ? 2048 : 500}
          inputMode={key === 'barcode' ? 'numeric' : 'text'}
          value={p[key]}
          aria-invalid={key === 'barcode' && !!p.barcode && !validGTIN(p.barcode)}
          onChange={(e) => edit({ [key]: e.target.value })}
        />
      </label>
    )
  }
  function variant() {
    if (old && changedPrice && !confirm('Discard the trial price to start a new size?')) return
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
    const copiedGrams = old?.grams ?? d.copiedGrams
    if (copiedGrams) next.grams = 0
    set({ ...start(next, true), copiedGrams, custom: d.custom, changed: true })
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
    submit(action)
  }
  const invalidLabel = busy || !canCompare || (otherSize && !choice)
  const disabled = invalidLabel || !priceValid || !inputPrice || !!d.example
  // A reference gets its own price field. The dial still belongs to the original offer.
  const dial = held ?? d
  const display = held && editing ? priceView(held, held.base, fx) : field
  const { amount, sign, caption, info, showingSaved, scaleValue, example } = display
  const reference = referenceFor(snapshot, dial.p, dial.peer)
  const change = reference ? costChangePercent(dial.p, reference, fx, settings.targetGrams) : NaN
  const limit =
    reference && display.unit === fx.currency
      ? threshold(dial.p, reference, fx, settings.targetGrams).max
      : undefined
  const preferred = old && snapshot.preferred[p.category] === old.id
  const updatePrice =
    old && priceValid
      ? 'Update saved price · ' + packLabel(old, fx, true) + ' → ' + packLabel(p, fx, true)
      : 'Update saved price'
  const resetLabel = old ? 'Reset to ' + packLabel(old, fx, true) : ''
  const heading =
    p.name ||
    (loading ? 'Looking up barcode…' : p.barcode ? 'Not saved yet — enter label' : 'Enter product label')
  const reset = () => {
    setFinishingPrice(false)
    if (old) set({ ...start(old), peer: d.peer })
    focusPriceOnDesktop()
  }
  function closeLabel() {
    if (old) {
      set(withTrial(old, d))
    } else if (canCompare) {
      set({ ...d, editing: false })
    } else if (!d.changed || confirm('Discard this incomplete label?')) finish()
    window.scrollTo(0, 0)
  }
  const PriceField = editing ? Input : 'input'
  const priceInput = (
    <PriceField
      id="offer-price"
      aria-label="Offer price"
      aria-description={editing ? undefined : showingSaved || d.example ? caption : info || undefined}
      value={inputPrice}
      placeholder={placeholder}
      inputMode={digits ? 'decimal' : 'numeric'}
      autoComplete="off"
      ref={input}
      onInput={(e) => price(e.currentTarget.value)}
      aria-invalid={!!d.price && !priceValid}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onFocus={({ currentTarget: field }) => {
        const { value } = field
        field.select()
        // Touch WebKit places the caret after the tap. Leave later taps and typing alone.
        if (value && matchMedia('(pointer: coarse)').matches) {
          setTimeout(() => {
            if (document.activeElement === field && field.value === value) field.select()
          }, 0)
        }
      }}
      onBlur={() => {
        setFinishingPrice(false)
        if (priceValid && !converted && d.price !== asPrice(p)) set({ ...d, price: asPrice(p) })
      }}
    />
  )
  const star = (
    <button
      className="favorite"
      aria-pressed={!!preferred}
      aria-label={preferred ? 'Unset preferred' : 'Make preferred'}
      title={preferred ? 'Unset preferred' : old ? 'Make preferred' : 'Save as preferred'}
      disabled={old ? busy : disabled}
      onClick={() => (old ? make(old) : check('prefer'))}
    >
      <Star fill={preferred ? 'currentColor' : 'none'} />
    </button>
  )
  const actions = (
    <nav className="offer-actions" aria-label="Offer actions">
      <button className="library" onClick={navigate}>
        <ToolIcon name="products" /> My Products
      </button>
      {star}
      <button
        className="edit-offer"
        aria-label="Edit label"
        onClick={() => {
          set({ ...d, editing: true })
          window.scrollTo(0, 0)
        }}
      >
        <PenLine /> Edit
      </button>
      <button className="scan-offer" aria-label="Add product" onClick={() => switchAdd('scan')}>
        <ToolIcon name="scan" /> Add
      </button>
    </nav>
  )
  return (
    <>
      {!editing && problem}
      <OfferGrid key={dial.p.id} change={change} referenceId={reference?.id} editing={editing}>
        <div className="offer-body">
          <div className="dial">
            {editing ? (
              <div className="product-title">
                <h1>{dial.p.name || 'New product'}</h1>
              </div>
            ) : (
              <div className="product-title">
                <h1>{heading}</h1>
                {!online && (
                  <button
                    className="offline-info"
                    aria-haspopup="dialog"
                    aria-label="Offline"
                    title="Offline"
                    onClick={() => setOfflineInfo(true)}
                  >
                    <WifiOff size={20} aria-hidden="true" />
                  </button>
                )}
                <button className="gear" aria-label="Settings" title="Settings" onClick={openSettings}>
                  <Settings size={22} />
                </button>
                <small>
                  {p.brand && !p.name.includes(p.brand) ? p.brand + ' · ' : ''}
                  {p.grams} g {p.basis === 'as sold' ? 'pack' : p.basis} · {p.protein} g protein,{' '}
                  {p.origins.kcal === kjOrigin ? Number(p.kcal.toFixed(2)) : p.kcal} kcal / 100 g
                </small>
                {d.warning && <small role="status">{d.warning}</small>}
                {(p.starterId === 'p19' || p.starterId === 'p20') && (
                  <small>Variable pack weight. Check this pack’s grams.</small>
                )}
                {p.starterId === 'p08' && (
                  <small>Source labels differ. Check the energy and salt on this pack.</small>
                )}
              </div>
            )}
            <div className="price">
              <div
                className="price-box"
                style={
                  {
                    '--units': Math.max(2, amount.length * 0.55 + (sign.length === 1 ? 0.5 : 1.28)),
                  } as CSSProperties
                }
              >
                <span aria-hidden="true" className={sign.length > 1 ? 'code' : ''}>
                  {sign}
                </span>
                <div className="price-group">
                  <div className="digits">
                    <span aria-hidden="true">{amount}</span>
                    {editing ? <b>{amount}</b> : priceInput}
                  </div>
                  {!editing && !d.example && (!old || changedPrice) && (
                    <div
                      className="price-actions"
                      onPointerDown={(event) => {
                        // A blur here would expand “2” to “2.00” and move the button before pointer up.
                        if (document.activeElement === input.current) event.preventDefault()
                      }}
                    >
                      {old && (
                        <button
                          aria-label="Reset price"
                          aria-description={resetLabel}
                          title={resetLabel}
                          onClick={reset}
                        >
                          <Undo2 size={21} />
                        </button>
                      )}
                      <button
                        className="commit-price"
                        aria-label={old ? updatePrice : 'Save product'}
                        title={old ? 'Save price' : 'Save product'}
                        disabled={disabled}
                        onClick={() => check(old ? 'price' : 'new')}
                      >
                        {old ? <Check size={21} /> : 'Save'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="price-caption" data-compact={(!showingSaved && info.length > 20) || undefined}>
                {dial.price && !display.priceValid ? (
                  <small role="alert">
                    {display.partial
                      ? 'Finish in ' + display.unit + ' or clear to switch'
                      : display.digits
                        ? 'Positive price · up to 2 decimals'
                        : 'Enter a positive whole amount'}
                  </small>
                ) : (
                  <>
                    <label htmlFor={editing ? undefined : 'offer-price'}>{caption}</label>
                    {!showingSaved && info && <span>{info}</span>}
                    {display.converted && !showingSaved && (
                      <span>Entered {money(dial.p.priceCents / 100, dial.p.priceCurrency)}</span>
                    )}
                  </>
                )}
              </div>
            </div>
            <PriceRuler
              cents={parsePrice(scaleValue, display.unit) ?? 0}
              currency={display.unit}
              limit={limit}
              readOnly={display.unit !== fx.currency}
              example={Number.isFinite(example)}
              onCancel={() => set(d)}
              onChange={selectPrice}
            />
          </div>
        </div>
        <div className="offer-summary">
          {dial.p.category >= 0 && (
            <Results
              p={dial.p}
              data={{
                ...snapshot,
                settings,
                categories: dial.custom ? [...snapshot.categories, dial.custom] : snapshot.categories,
              }}
              peer={dial.peer}
              tryPrice={display.unit !== fx.currency ? undefined : selectPrice}
              setTarget={(targetGrams) => write({ ...data, settings: { ...settings, targetGrams } })}
              setPeer={(peer) => set({ ...d, peer })}
              sortBy={(sort) => write({ ...data, settings: { ...settings, sort } })}
              make={exampleOffer ? undefined : make}
            />
          )}
          {!editing && actions}
        </div>
      </OfferGrid>
      {(mode || editing) && (
        <Sheet
          title={
            mode
              ? held
                ? 'Add comparison'
                : 'Add product'
              : d.copiedGrams
                ? 'Copy for another size'
                : !p.name || loading
                  ? heading
                  : 'Edit label'
          }
          close={editing && !held ? closeLabel : () => switchAdd()}
        >
          {mode && (
            <div className="add-panel" data-mode={mode}>
              <div className="add-modes" role="group" aria-label="Add method">
                {addMethods.map(([id, text, label]) => (
                  <button
                    key={id}
                    aria-pressed={mode === id}
                    aria-label={label}
                    onClick={() => switchAdd(id)}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {mode === 'scan' && (
                <div className="product-picker">
                  <Scanner onClose={() => switchAdd()} onCode={code} />
                </div>
              )}
              {mode === 'scan' && showShortcuts && (
                <div className="capture-options">
                  {d.example && (
                    <button
                      className="link"
                      onClick={() => set({ ...d, example: undefined, peer: undefined })}
                    >
                      Use this example
                    </button>
                  )}
                  {old && (
                    <button className="link" onClick={variant}>
                      <Copy size={16} /> Copy for another size
                    </button>
                  )}
                  {!d.example && (
                    <button className="link" onClick={add}>
                      Add comparison
                    </button>
                  )}
                </div>
              )}
              {mode === 'search' && (
                <Browse
                  reference={!!held}
                  data={data}
                  write={write}
                  mine={false}
                  online={online}
                  choose={choose}
                  code={code}
                  toggle={make}
                />
              )}
            </div>
          )}
          {editing && (
            <>
              {problem}
              {d.warning && <p role="status">{d.warning}</p>}
              {(p.starterId === 'p19' || p.starterId === 'p20') && (
                <small>Variable pack weight. Check this pack’s grams.</small>
              )}
              {p.starterId === 'p08' && (
                <small>Source labels differ. Check the energy and salt on this pack.</small>
              )}
              <div className="editor">
                {text('name', 'Name')}
                {validation && <small role="alert">{validation}</small>}
                <label>
                  Category
                  <NativeSelect
                    aria-label="Category"
                    value={newCategory ? 'new' : p.category}
                    onChange={(e) => selectCategory(e.target.value)}
                  >
                    <NativeSelectOption disabled value={-1}>
                      Choose category
                    </NativeSelectOption>
                    {snapshot.categories.map((c) => (
                      <NativeSelectOption key={c.id} value={c.id}>
                        {c.name}
                      </NativeSelectOption>
                    ))}
                    <NativeSelectOption value="new">+ New category</NativeSelectOption>
                  </NativeSelect>
                </label>
                {newCategory && (
                  <label>
                    Category name
                    <Input
                      autoFocus
                      maxLength={500}
                      required
                      defaultValue={newCategory.name}
                      aria-invalid={!newCategory.name}
                      onChange={(e) => set({ ...d, custom: { ...newCategory, name: e.target.value.trim() } })}
                    />
                  </label>
                )}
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
                {fixedGroup && <small>Food group · {fixedGroup}</small>}
                {savedCategory && !fixedGroup && <small>Group changes apply to the whole category.</small>}
                <div className="fields pack-fields">
                  {number('grams', 'Usable grams', Number.MAX_SAFE_INTEGER)}
                  <label>
                    Weight basis
                    <NativeSelect value={p.basis} onChange={(e) => edit({ basis: e.target.value })}>
                      <NativeSelectOption value="" disabled>
                        Choose basis
                      </NativeSelectOption>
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
                        <NativeSelectOption key={b}>{b}</NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </label>
                </div>
                {sameSize && <small role="alert">Enter a different pack weight.</small>}
                <small>Per 100 g</small>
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
                    Check the highlighted values. Use positive grams, up to 100 g protein and 1,000 kcal per
                    100 g.
                  </small>
                )}
              </div>
              {sameOffer && <p role="alert">This is the current offer. Choose a different product.</p>}
              {other && other.id !== p.id && (
                <div className="notice">
                  <p role="alert">
                    {other.barcode ? 'Barcode' : 'Starter'} saved for {other.name} · {other.grams} g. Use the
                    saved label or create a separate variant.
                  </p>
                  <button
                    onClick={() => {
                      if (held) return choose(other)
                      if (
                        !confirm('Replace this label with the saved product? The offer price will be kept.')
                      )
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
                    {held ? 'Compare with saved product' : 'Open saved product'}
                  </button>
                  {!old && <button onClick={variant}>New variant without the old barcode</button>}
                </div>
              )}
              {otherSize && (!other || other.id === p.id) && (
                <div className="notice">
                  <b>Different size from the saved pack</b>
                  <button onClick={() => decide('correct')}>{choice ? '✓ ' : ''}Correct existing pack</button>
                  <small>For another size, use Add → Copy for another size.</small>
                </div>
              )}
              {old ? (
                <div className="label-actions">
                  <Button disabled={invalidLabel || !labelChanged} onClick={() => check('label')}>
                    Save details
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="danger"
                    aria-label="Delete product"
                    title="Delete product"
                    disabled={busy}
                    onClick={() => deleteProduct(data, old, write)}
                  >
                    <Trash2 size={20} />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="edit-price">
                    <div className="price-label">
                      <label htmlFor="offer-price">Offer price ({field.sign})</label>
                      {d.price && !priceValid ? (
                        <span role="alert">
                          {digits ? 'Positive · up to 2 decimals' : 'Positive whole amount'}
                        </span>
                      ) : (
                        <span>{field.info}</span>
                      )}
                    </div>
                    {priceInput}
                  </div>
                  <div className="label-actions">
                    {!held && (
                      <Button variant="outline" disabled={invalidLabel} onClick={closeLabel}>
                        Compare
                      </Button>
                    )}
                    {!d.example && (
                      <>
                        {star}
                        <Button disabled={disabled} onClick={() => check('new')}>
                          {held ? 'Save & compare' : 'Save product'}
                        </Button>
                      </>
                    )}
                  </div>
                </>
              )}
              {!old && !held && canCompare && (!d.example || d.changed || d.peer) && (
                <div className="offer-exit">
                  <button onClick={() => finish()}>Discard offer</button>
                </div>
              )}
            </>
          )}
        </Sheet>
      )}
      {offlineInfo && (
        <Sheet title="Offline" close={() => setOfflineInfo(false)}>
          <p>
            Compare saved products, scan known barcodes or enter labels manually. Online lookup needs a
            connection.
          </p>
        </Sheet>
      )}
    </>
  )
}
