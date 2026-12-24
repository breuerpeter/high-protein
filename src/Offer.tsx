import CategoryField from './CategoryField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, PenLine, Star, Undo2, Trash2, WifiOff, Settings, Copy } from 'lucide-react'
import { labelUnit, packSize, nextPackName } from './label'
import { CurrencySelect } from './Settings'
import QuickLabel from './QuickLabel'
import { nutrients, type Data, type Product, type Quality } from './model'
import {
  asPrice,
  exampleComparison,
  findMatch,
  hasChanges,
  readNumber,
  type Draft,
  type Action,
  start,
  withTrial,
} from './draft'
import { costChangePercent, packPrice, parsePrice, threshold, validPrice } from './math'
import {
  decimalText,
  type Currency,
  priceFromCents,
  moneyFromCents,
  places,
  symbol,
  priceText,
  type Exchange,
} from './money'
import { sourceUrl } from './storage'
import { kjOrigin } from './lookup'
import { useExchange } from './exchange'
import { validGTIN } from './gtin'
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
  trip: Product[]
  capture?: Draft
  cancelLookup: () => void
  quickDirty: (dirty: boolean) => void
  newLabel: (next: Draft) => void
  replaceLabel: (match: Product) => void
  fullLabel: boolean
  mode?: AddMode
  camera: (available: boolean) => void
  openUnpriced: (id: string) => void
  switchAdd: (mode?: AddMode) => void
  choose: (p: Product) => void
  draft: Draft
  setTarget: (targetGrams: number) => void
  data: Data
  write: Write
  set: (d: Draft) => void
  finish: () => void
  navigate: () => void
  settings: () => void
  code: (barcode: string) => void
  submit: (action: Action) => void
  busy: boolean
  make: (p: Product) => void
  lookup: () => void
  loading: boolean
  online: boolean
}
const qualityMax = { diaas: 300, diaasConfidence: 100, leucineMgPerG: 1000, leucineConfidence: 100 }
type NumberKey = keyof Quality | (typeof nutrients)[number] | 'protein' | 'grams' | 'kcal' | 'servings'
const nutrientPairs = [
  ['fat', 'saturatedFat'],
  ['carbohydrate', 'sugars'],
  ['fiber', 'salt'],
] as const
const qualityPairs = [
  ['diaas', 'diaasConfidence'],
  ['leucineMgPerG', 'leucineConfidence'],
] as const
// Reveal the message once on entry into an invalid state, preserving input focus.
function FieldError({ id, children }: { id: string; children: ReactNode }) {
  const error = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (document.activeElement?.getAttribute('aria-describedby') === id) {
      error.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [id])
  return (
    <small role="alert" id={id} ref={error}>
      {children}
    </small>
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
function priceView(
  d: Draft,
  old: Product | undefined,
  fx: Exchange,
  finishingPrice: boolean,
  blankCaption: string,
) {
  const { p } = d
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
  const context = d.example
    ? 'Example'
    : showingSaved
      ? 'Saved'
      : old
        ? 'From ' + packLabel(old, fx, true)
        : priceValid
          ? 'This trip'
          : blankCaption
  const entered = converted && !showingSaved ? 'Entered ' + moneyFromCents(p.priceCents, p.priceCurrency) : ''
  const caption = [context, entered].filter(Boolean).join(' · ')
  const placeholder = '—'
  return {
    priceValid,
    changedPrice,
    partial,
    unit,
    converted,
    digits,
    inputPrice,
    caption,
    placeholder,
    scaleValue: inputPrice,
    amount: inputPrice || placeholder,
    sign: symbol(unit),
  }
}

export default function Offer({
  draft: d,
  setTarget,
  trip,
  capture,
  cancelLookup,
  quickDirty,
  newLabel,
  fullLabel,
  replaceLabel,
  problem,
  idle,
  mode,
  switchAdd,
  camera,
  openUnpriced,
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
  const fx = useExchange()
  const products = [...data.products, ...trip]
  const hasReference =
    (mode === 'manual' || editing) &&
    products.some(
      (row) => (!editing || row.id !== p.id) && row.priceCents && Number.isFinite(packPrice(row, fx)),
    )
  const snapshot = d.example
    ? exampleComparison(data)
    : { ...data, products: products.map((row) => (d.peerTrial?.id === row.id ? d.peerTrial : row)) }
  const settings = data.settings
  const old = data.products.find((o) => o.id === p.id)
  const alternatives = products.filter((row) => row.id !== p.id)
  const hasAlternative = alternatives.length > 0
  const other = findMatch({ ...data, products: alternatives }, { barcode: p.barcode, starterId: p.starterId })
  const counted = p.servings !== undefined
  const maxNutrient = counted ? 50000 : 100
  const impossibleWeight = !!(p.grams && p.servings && p.servings * p.protein > p.grams + 1e-9)
  const pendingCurrency = !!settings.currencyPending && !d.example
  const changeCurrency = (currency: Currency) =>
    void write({ ...data, settings: { ...settings, currency, currencyPending: false } })
  const otherOnTrip = other && trip.some((row) => row.id === other.id)
  const otherSize = !!old?.grams && !!p.grams && p.grams !== old.grams
  const [choice, decide] = useState<'correct' | ''>('')
  const [validation, setValidation] = useState<'name' | 'url'>()
  const badCode = !!p.barcode && !validGTIN(p.barcode)
  const codeFirst = d.fromScan && !p.importedAt
  const custom = d.custom
  const selected = custom?.category ?? snapshot.categories.find((c) => c.id === p.category)
  const labelChanged =
    old &&
    Object.keys(p).some(
      (key) =>
        key !== 'priceCents' &&
        key !== 'priceCurrency' &&
        key !== 'priceConfirmedAt' &&
        key !== 'origins' &&
        p[key as keyof Product] !== old[key as keyof Product],
    )
  const reference = referenceFor(snapshot, p, d.peer)
  const max = reference ? threshold(p, reference, fx).max : NaN
  const blankCaption = !hasAlternative
    ? 'This trip'
    : validPrice(max)
      ? 'Shelf price · optional'
      : 'Enter shelf price'
  const [finishingPrice, setFinishingPrice] = useState(false)
  const {
    priceValid,
    changedPrice,
    unit,
    converted,
    inputPrice,
    digits,
    placeholder,
    amount,
    sign,
    caption,
    scaleValue,
    partial,
  } = priceView(d, old, fx, finishingPrice, blankCaption)
  const valid = !!(
    (counted ? p.servings : p.grams) &&
    !impossibleWeight &&
    p.protein &&
    selected?.name.trim() &&
    p.basis.trim() &&
    !d.invalid.length &&
    !badCode
  )
  const sameSize = d.copiedGrams !== undefined && d.copiedGrams === p.grams
  const canUseLabel =
    valid && (d.copiedGrams === undefined || !!p.grams) && !sameSize && (!other || other.id === p.id)
  const category = selected?.name || (custom ? 'New category' : 'Choose category')
  useEffect(() => {
    if (!idle && !editing && valid) focusPriceOnDesktop()
  }, [editing, valid, p.id])
  function edit(patch: Partial<Product>, fields = d.fields, invalid = d.invalid) {
    if (validation && validation in patch) setValidation(undefined)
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
    price(priceFromCents(cents, unit))
  }
  function number(key: NumberKey, label: string, max: number, optional = false) {
    const previousWeight = key === 'grams' ? d.copiedGrams : undefined
    const missing = key === 'grams' || key === 'kcal' || key === 'servings'
    const value = p[key]
    const raw =
      d.fields[key] ??
      (typeof value === 'number' && (value || (optional && !missing))
        ? decimalText(value)
        : typeof value === 'string'
          ? '<' + decimalText(Number(value.slice(1)))
          : '')
    const update = (s: string) => {
      const bound = nutrients.some((k) => k === key) && s.startsWith('<')
      const parsed = readNumber(
        bound ? s.slice(1) : s,
        max,
        !missing && optional && key !== 'diaas' && !bound,
      )
      const errors = d.invalid.filter((k) => k !== key)
      if (parsed === null && (!optional || s.trim())) errors.push(key)
      if (key === 'grams') decide('')
      edit(
        { [key]: parsed === null ? (optional && !missing ? null : 0) : bound ? '<' + parsed : parsed },
        { ...d.fields, [key]: s },
        errors,
      )
    }
    const invalid = d.invalid.includes(key)
    return (
      <label key={key}>
        <span>{key.endsWith('Confidence') ? 'Confidence (%)' : label}</span>
        <Input
          inputMode={nutrients.some((k) => k === key) ? 'text' : 'decimal'}
          value={raw}
          onChange={(e) => update(e.target.value)}
          aria-label={label}
          aria-invalid={invalid || (key === 'grams' && sameSize)}
          aria-describedby={invalid ? key + '-error' : key === 'grams' && sameSize ? 'size-error' : undefined}
          autoFocus={!!previousWeight}
          placeholder={previousWeight ? 'Was ' + previousWeight + ' g' : optional ? '—' : '0'}
        />
        {invalid && (
          <FieldError id={key + '-error'}>
            {key === 'grams'
              ? 'Enter a positive weight.'
              : optional && key !== 'diaas'
                ? 'Use 0–' + max + '.'
                : 'Use a positive value up to ' + max + '.'}
          </FieldError>
        )}
      </label>
    )
  }
  function text(
    key: 'barcode' | 'name' | 'brand' | 'url' | 'notes' | 'retailer',
    label: string,
    error?: string,
  ) {
    const invalid = key === validation || (key === 'barcode' && badCode)
    return (
      <label>
        <span>{label}</span>
        <Input
          maxLength={key === 'notes' ? 5000 : key === 'url' ? 2048 : 500}
          inputMode={key === 'barcode' ? 'numeric' : 'text'}
          value={p[key]}
          id={'label-' + key}
          aria-label={label}
          aria-invalid={invalid}
          aria-describedby={invalid ? key + '-error' : undefined}
          onChange={(e) => edit({ [key]: e.target.value })}
        />
        {invalid && <FieldError id={key + '-error'}>{error}</FieldError>}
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
    if (copiedGrams) {
      next.grams = 0
      if (counted) next.servings = 0
    }
    set({ ...start(next, true), copiedGrams, custom: d.custom, changed: true })
  }
  function check(action: Action) {
    const issue = !p.name.trim() ? 'name' : !sourceUrl(p.url) ? 'url' : undefined
    if (issue) {
      set({ ...d, editing: true })
      setValidation(issue)
      requestAnimationFrame(() => {
        document.getElementById('label-' + issue)?.focus()
      })
      return
    }
    if (
      (action === 'new' || action === 'label' || (!old && action === 'prefer')) &&
      p.kcal > 0 &&
      p.kcal < 3.8 * p.protein &&
      !confirm(
        'Energy looks low for this protein content. Have you checked that both values use the same portion?',
      )
    )
      return
    submit(action)
  }
  const barcode = editing && (
    <div className="barcode-field">
      {text('barcode', 'Barcode', 'Check the barcode length and digits.')}
      {loading ? (
        <button className="link" onClick={() => set({ ...d })}>
          Cancel lookup
        </button>
      ) : (
        !old &&
        !counted &&
        !p.importedAt &&
        validGTIN(p.barcode) &&
        !other &&
        online && (
          <button className="link" onClick={lookup}>
            Look up barcode online
          </button>
        )
      )}
      {d.warning && !p.importedAt && <p role="status">{d.warning}</p>}
      {other && other.id !== p.id && (
        <div className="notice">
          <p role="alert">
            {other.barcode ? 'Barcode' : 'Starter'} {otherOnTrip ? 'on this trip' : 'saved'} for {other.name}{' '}
            · {packSize(other)}.
          </p>
          <button
            onClick={() => {
              if (
                !confirm(
                  otherOnTrip
                    ? 'Open the pack from this trip and discard these edits?'
                    : 'Replace this label with the saved product? The offer price will be kept.',
                )
              )
                return
              replaceLabel(other)
            }}
          >
            {otherOnTrip ? 'Open trip product' : 'Open saved product'}
          </button>
          {!old && <button onClick={variant}>New variant without the old barcode</button>}
        </div>
      )}
    </div>
  )
  const invalidLabel = busy || !canUseLabel || (otherSize && !choice)
  const disabled = pendingCurrency || invalidLabel || !priceValid || !inputPrice || !!d.example
  const change = reference ? costChangePercent(p, reference, fx, settings.targetGrams) : NaN
  const limit = unit === fx.currency && validPrice(max) ? max : undefined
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
    if (old) set({ ...start(old), peer: d.peer, peerTrial: d.peerTrial })
    focusPriceOnDesktop()
  }
  function closeLabel() {
    setValidation(undefined)
    if (!old && canUseLabel && !sourceUrl(d.p.url)) {
      setValidation('url')
      document.getElementById('label-url')?.focus()
      return
    }
    if (old) {
      set(withTrial(old, d))
    } else if (canUseLabel) {
      set({ ...d, p: d.p.name.trim() ? d.p : { ...d.p, name: nextPackName(products) }, editing: false })
    } else if (!hasChanges(d) || confirm('Discard this incomplete label?')) finish()
    window.scrollTo(0, 0)
  }
  const PriceField = editing ? Input : 'input'
  const priceInput = (
    <PriceField
      id="offer-price"
      aria-label="Offer price"
      aria-description={editing ? undefined : caption || undefined}
      disabled={pendingCurrency}
      value={inputPrice}
      placeholder={editing && hasReference ? 'Leave blank to see what to pay' : placeholder}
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
  const star = hasAlternative && (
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
  const labelActions = editing && (
    <div className="label-actions">
      {old ? (
        <>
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
        </>
      ) : (
        <>
          <Button variant="outline" disabled={invalidLabel} onClick={closeLabel}>
            Use label
          </Button>
          {!d.example && (
            <>
              {star}
              <Button disabled={disabled} onClick={() => check('new')}>
                Save product
              </Button>
            </>
          )}
        </>
      )}
    </div>
  )
  const actions = (
    <nav className="offer-actions" aria-label="Offer actions">
      {hasAlternative && (
        <button className="library" onClick={navigate}>
          <ToolIcon name="products" /> My Products
        </button>
      )}
      {!d.example && (
        <>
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
        </>
      )}
      <button
        className="scan-offer"
        aria-label={products.length ? 'Add product' : undefined}
        onClick={() => switchAdd('scan')}
      >
        <ToolIcon name="scan" /> {products.length ? 'Add' : 'Add first product'}
      </button>
    </nav>
  )
  return (
    <>
      {!editing && problem}
      <OfferGrid key={p.id} change={change} referenceId={reference?.id} editing={editing}>
        <div className="offer-body">
          <div className="dial">
            {editing ? (
              <div className="product-title">
                <h1>{p.name || 'New product'}</h1>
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
                  {p.grams ? packSize(p) + (p.basis === 'as sold' ? ' pack' : '') + ' · ' : ''}
                  {decimalText(p.protein)} g protein
                  {p.kcal > 0
                    ? ', ' +
                      decimalText(p.origins.kcal === kjOrigin ? Number(p.kcal.toFixed(2)) : p.kcal) +
                      ' kcal'
                    : ''}
                  {counted
                    ? p.servings === 1
                      ? ' per pack'
                      : ' × ' + decimalText(p.servings!) + ' servings'
                    : ' / 100 g'}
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
                  {pendingCurrency ? '' : sign}
                </span>
                <div className="price-group">
                  <div className="digits">
                    <span aria-hidden="true">{amount}</span>
                    {editing ? <b>{amount}</b> : priceInput}
                  </div>
                  {!editing && !d.example && (old ? changedPrice : priceValid) && (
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
              <div className="price-caption" data-compact={caption.length > 20 || undefined}>
                {pendingCurrency ? (
                  <CurrencySelect onChange={changeCurrency} />
                ) : d.price && !priceValid ? (
                  <small role="alert">
                    {partial
                      ? 'Finish in ' + unit + ' or clear to switch'
                      : digits
                        ? 'Positive price · up to 2 decimals'
                        : 'Enter a positive whole amount'}
                  </small>
                ) : (
                  caption && <label htmlFor={editing ? undefined : 'offer-price'}>{caption}</label>
                )}
              </div>
            </div>
            <PriceRuler
              cents={parsePrice(scaleValue, unit) ?? 0}
              currency={unit}
              limit={limit}
              readOnly={unit !== fx.currency}
              example={!!d.example}
              onCancel={() => set(d)}
              onChange={selectPrice}
            />
          </div>
        </div>
        <div className="offer-summary">
          {p.category >= 0 && (
            <Results
              p={p}
              data={{
                ...snapshot,
                settings,
                categories: d.custom ? [...snapshot.categories, d.custom.category] : snapshot.categories,
              }}
              peer={d.peer}
              trip={trip}
              setTarget={setTarget}
              trial={d.peerTrial?.id}
              setPeer={(peer) => {
                if (peer && trip.some((row) => row.id === peer && !row.priceCents)) openUnpriced(peer)
                else set({ ...d, peer })
              }}
              sortBy={(sort) => write({ ...data, settings: { ...settings, sort } })}
            />
          )}
          {!editing && actions}
        </div>
      </OfferGrid>
      {(mode || editing) && (
        <Sheet
          title={
            mode
              ? 'Add product'
              : d.copiedGrams
                ? 'Copy for another size'
                : !p.name || loading
                  ? heading
                  : 'Edit label'
          }
          close={editing ? closeLabel : () => switchAdd()}
          footer={labelActions}
        >
          {mode && (
            <div className="add-panel" data-mode={mode}>
              <div className="segments" role="group" aria-label="Add method">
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
                  <Scanner onCamera={camera} onClose={() => switchAdd()} onCode={code} />
                </div>
              )}
              {mode === 'manual' && !fullLabel && (
                <QuickLabel
                  hasReference={hasReference}
                  packName={nextPackName(products)}
                  capture={capture}
                  loading={loading}
                  cancelLookup={cancelLookup}
                  settings={settings}
                  dirty={quickDirty}
                  onAccept={newLabel}
                  onCurrency={changeCurrency}
                />
              )}
              {mode === 'scan' && old && !!old.grams && (
                <div className="capture-options">
                  <button className="link" onClick={variant}>
                    <Copy size={16} /> Copy for another size
                  </button>
                </div>
              )}
              {mode === 'search' && (
                <Browse
                  data={data}
                  write={write}
                  mine={false}
                  trip={trip}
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
              {d.warning && p.importedAt && <p role="status">{d.warning}</p>}
              {(p.starterId === 'p19' || p.starterId === 'p20') && (
                <small>Variable pack weight. Check this pack’s grams.</small>
              )}
              {p.starterId === 'p08' && (
                <small>Source labels differ. Check the energy and salt on this pack.</small>
              )}
              <div
                className="editor"
                onFocus={({ target }) => {
                  // Reveal the input's label on backward Tab. Scrolling a native picker can dismiss it.
                  if (target instanceof HTMLInputElement)
                    target.closest('label')?.scrollIntoView({ block: 'nearest' })
                }}
              >
                {codeFirst && <div className="label-core">{barcode}</div>}
                <div className="label-core">
                  {text('name', 'Name', 'Enter a name before saving.')}
                  <CategoryField draft={d} categories={snapshot.categories} set={set} />
                  <div className="fields pack-fields">
                    {number(
                      'grams',
                      'Usable grams',
                      Number.MAX_SAFE_INTEGER,
                      counted && d.copiedGrams === undefined,
                    )}
                    <label>
                      <span>Weight basis</span>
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
                </div>
                {impossibleWeight && (
                  <FieldError id="mass-error">Protein cannot exceed the pack weight.</FieldError>
                )}
                {sameSize && <FieldError id="size-error">Enter a different pack weight.</FieldError>}
                {otherSize && (!other || other.id === p.id) && (
                  <div className="notice">
                    <b>Different size from the saved pack</b>
                    <button onClick={() => decide('correct')}>
                      {choice ? '✓ ' : ''}Correct existing pack
                    </button>
                    <small>For another size, use Add → Scan → Copy for another size.</small>
                  </div>
                )}
                {pendingCurrency && <CurrencySelect onChange={changeCurrency} />}
                {!old && !pendingCurrency && (
                  <div className="edit-price">
                    <div className="price-label">
                      <label htmlFor="offer-price">Offer price ({sign})</label>
                      {d.price && !priceValid ? (
                        <span role="alert">
                          {digits ? 'Positive · up to 2 decimals' : 'Positive whole amount'}
                        </span>
                      ) : (
                        <span>{priceValid || hasReference ? '' : 'Optional'}</span>
                      )}
                    </div>
                    {priceInput}
                  </div>
                )}
                <div className="label-facts" role="group" aria-labelledby="label-unit">
                  <small id="label-unit">{labelUnit(p)}</small>
                  {counted && number('servings', 'Servings in pack', 1e6)}
                  <div className="label-core">
                    <div className="fields">
                      {number('protein', 'Protein (g)', maxNutrient)}
                      {number('kcal', 'Energy (kcal)', maxNutrient * 10, true)}
                    </div>
                    {nutrientPairs.map(([left, right]) => (
                      <div className="fields" key={left}>
                        {number(left, labels[left] + ' (g)', maxNutrient, true)}
                        {number(right, labels[right] + ' (g)', maxNutrient, true)}
                      </div>
                    ))}
                  </div>
                  <small>Leave unknowns blank. Enter limits like &lt;0.1.</small>
                </div>
                <div className="label-facts" role="group" aria-labelledby="quality-title">
                  <small id="quality-title">Quality estimates · {category}</small>
                  <div className="label-core">
                    {qualityPairs.map(([key, confidence]) => (
                      <div className="fields" key={key}>
                        {number(key, labels[key], qualityMax[key], true)}
                        {number(confidence, labels[confidence], qualityMax[confidence], true)}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="label-core">
                  {!codeFirst && barcode}
                  <div className="fields">
                    {text('brand', 'Brand')}
                    {text('retailer', 'Retailer')}
                  </div>
                  {text('url', 'Source URL (HTTPS)', 'Enter a valid HTTPS link without credentials.')}
                  {text('notes', 'Notes')}
                </div>
              </div>
              {!old && canUseLabel && (!d.example || hasChanges(d)) && (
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
