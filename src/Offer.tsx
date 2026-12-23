import CategoryField from './CategoryField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, PenLine, Star, Undo2, Trash2, WifiOff, Settings, Copy } from 'lucide-react'
import { starters, nutrients, type Data, type Product, type Quality } from './model'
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
import { costChangePercent, packPrice, parsePrice, threshold } from './math'
import { money, places, symbol, priceText, type Exchange } from './money'
import { sourceUrl } from './storage'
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

function LabelSection({
  title,
  issue,
  reveal,
  children,
}: {
  title: string
  issue?: string
  reveal?: boolean
  children: ReactNode
}) {
  const section = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (reveal) section.current!.open = true
  }, [reveal])
  return (
    <details ref={section}>
      <summary>
        {title}
        {issue && <span className="section-issue">Check {issue}</span>}
        <ChevronDown />
      </summary>
      <div className="optional-fields">{children}</div>
    </details>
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
  const [validation, setValidation] = useState<'name' | 'url'>()
  const badCode = !!p.barcode && !validGTIN(p.barcode)
  const invalidNutrient = [...nutrients, ...qualityKeys].find((key) => d.invalid.includes(key))
  const showCode = loading || (!old && !!p.barcode && !p.importedAt)
  const codeIssue = badCode || (other && other.id !== p.id && other.barcode) ? 'barcode' : undefined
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
    !badCode
  )
  const sameSize = d.copiedGrams !== undefined && d.copiedGrams === p.grams
  const sameOffer =
    held &&
    editing &&
    ((p.starterId && p.starterId === held.p.starterId) ||
      (validGTIN(p.barcode) && canonical(p.barcode) === canonical(held.p.barcode)))
  const canCompare = valid && !sameSize && !sameOffer && (!other || other.id === p.id)
  const category = selected?.name || (custom ? 'New category' : 'Choose category')
  useEffect(() => {
    if (!idle && !editing && valid) focusPriceOnDesktop()
  }, [editing, valid, p.id])
  useEffect(() => {
    if (!held || !editing || !valid || (!p.starterId && !p.importedAt)) return
    focusPriceOnDesktop()
    input.current?.closest('dialog')?.querySelector('.label-actions')?.scrollIntoView({ block: 'nearest' })
  }, [p.id, p.importedAt])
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
    // A deliberate ruler or threshold choice belongs to the displayed currency.
    const raw = digits
      ? String(Math.floor(cents / 100)) + '.' + String(cents % 100).padStart(2, '0')
      : String(cents / 100)
    price(raw)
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
    const invalid = d.invalid.includes(key)
    return (
      <label key={key}>
        <span>{label}</span>
        <Input
          inputMode={nutrients.some((k) => k === key) ? 'text' : 'decimal'}
          value={raw}
          onChange={(e) => update(e.target.value)}
          aria-label={label}
          aria-invalid={invalid || (key === 'grams' && sameSize)}
          aria-describedby={invalid ? key + '-error' : key === 'grams' && sameSize ? 'size-error' : undefined}
          autoFocus={!!previousWeight}
          placeholder={previousWeight ? 'Was ' + previousWeight + ' g' : optional ? 'Unknown' : '0'}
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
  function text(key: 'barcode' | 'name' | 'brand' | 'url' | 'notes' | 'retailer', label: string) {
    const invalid = key === validation || (key === 'barcode' && badCode)
    return (
      <label>
        <span>{label}</span>
        <Input
          maxLength={key === 'notes' ? 5000 : key === 'url' ? 2048 : 500}
          inputMode={key === 'barcode' ? 'numeric' : 'text'}
          value={p[key]}
          id={'label-' + key}
          aria-invalid={invalid}
          aria-describedby={invalid ? key + '-error' : undefined}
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
    const issue = !p.name.trim() ? 'name' : !sourceUrl(p.url) ? 'url' : undefined
    if (issue) {
      set({ ...d, editing: true })
      setValidation(issue)
      requestAnimationFrame(() => {
        const input = document.getElementById('label-' + issue)
        const section = input?.closest('details')
        if (section) section.open = true
        input?.focus()
      })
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
    setValidation(undefined)
    if (old) {
      set(withTrial(old, d))
    } else if (canCompare) {
      set({ ...d, editing: false })
    } else if (!hasChanges(d) || confirm('Discard this incomplete label?')) finish()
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
                categories: dial.custom
                  ? [...snapshot.categories, dial.custom.category]
                  : snapshot.categories,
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
                <div className="label-core">
                  {text('name', 'Name')}
                  {validation === 'name' && (
                    <FieldError id="name-error">Enter a name before saving.</FieldError>
                  )}
                  <CategoryField
                    draft={d}
                    categories={snapshot.categories}
                    heldId={held?.custom?.category.id}
                    set={set}
                  />
                  <div className="fields pack-fields">
                    {number('grams', 'Usable grams', Number.MAX_SAFE_INTEGER)}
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
                {sameSize && <FieldError id="size-error">Enter a different pack weight.</FieldError>}
                <div className="label-facts" role="group" aria-labelledby="label-unit">
                  <small id="label-unit">Per 100 g</small>
                  <div className="label-core">
                    <div className="fields">
                      {number('protein', 'Protein (g)', 100)}
                      {number('kcal', 'Energy (kcal)', 1000)}
                    </div>
                  </div>
                </div>
                {!old && (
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
                )}
                <div className="label-extras" key={p.id}>
                  <LabelSection
                    title="Barcode &amp; details"
                    issue={codeIssue || (validation === 'url' ? 'source URL' : undefined)}
                    reveal={showCode || !!codeIssue}
                  >
                    {text('barcode', 'Barcode')}
                    {badCode && (
                      <FieldError id="barcode-error">Check the barcode length and digits.</FieldError>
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
                    <div className="fields">
                      {text('brand', 'Brand')}
                      {text('retailer', 'Retailer')}
                    </div>
                    {text('url', 'Source URL (HTTPS)')}
                    {validation === 'url' && (
                      <FieldError id="url-error">Enter a valid HTTPS link without credentials.</FieldError>
                    )}
                    {text('notes', 'Notes')}
                  </LabelSection>
                  <LabelSection
                    title="Nutrients &amp; quality"
                    issue={invalidNutrient && labels[invalidNutrient]}
                    reveal={!!invalidNutrient}
                  >
                    <small>Grams per 100 g · Use &lt; for an upper bound.</small>
                    <div className="fields">{nutrients.map((k) => number(k, labels[k], 100, true))}</div>
                    <small>Quality estimates · {category}</small>
                    <div className="fields">
                      {qualityKeys.map((k) => number(k, labels[k], qualityMax[k], true))}
                    </div>
                  </LabelSection>
                </div>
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
              )}
              {!old && !held && canCompare && (!d.example || hasChanges(d) || d.peer) && (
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
