import { useEffect, useRef, type ReactNode } from 'react'
import {
  Bean,
  CookingPot,
  PillBottle,
  Soup,
  ChevronDown,
  Drumstick,
  Fish,
  Leaf,
  Milk,
  Cheese,
  Nut,
  Package,
  Salad,
  Star,
  Target,
  Wheat,
  X,
} from 'lucide-react'
import type { Data, Product, Settings, Sort } from './model'
import { metrics, packPrice } from './math'
import { money, type Exchange } from './money'

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="line">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function Mark({ category }: { category: number }) {
  const Icon =
    [Milk, Soup, Cheese, Bean, PillBottle, Leaf, PillBottle, Drumstick, Salad, Fish, Wheat, CookingPot, Nut][
      category
    ] ?? Package
  return (
    <span className="mark">
      <Icon size={22} strokeWidth={1.75} />
    </span>
  )
}
export function TargetPicker({ target, change }: { target: number; change: (n: number) => void }) {
  return (
    <label className="picker target">
      <Target size={17} />
      {target} g protein
      <ChevronDown size={15} />
      <select aria-label="Protein target" value={target} onChange={(e) => change(Number(e.target.value))}>
        {Array.from({ length: 11 }, (_, i) => (
          <option key={i} value={10 + i * 5}>
            {10 + i * 5} g protein
          </option>
        ))}
      </select>
    </label>
  )
}
export const sorts = { cost: 'Cost', calories: 'Calories', balanced: 'Balanced' }
export function SortPicker({
  sort,
  change,
  label = 'Sort by',
}: {
  sort: Sort
  change: (sort: Sort) => void
  label?: string
}) {
  return (
    <label className="picker">
      {label} <strong>{sorts[sort]}</strong>
      <ChevronDown size={16} />
      <select aria-label={label} value={sort} onChange={(e) => change(e.target.value as Sort)}>
        {Object.entries(sorts).map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Preferred({ active }: { active: boolean }) {
  return active ? (
    <Star size={15} className="star" fill="currentColor" aria-label="Preferred" role="img" />
  ) : null
}
export const day = (date: string | null) =>
  date
    ? new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Date unknown'
export const catName = (data: Data, id: number) =>
  data.categories.find((c) => c.id === id)?.name ?? 'Choose category'
export const decimal = (n: number, digits = 1) => (Number.isFinite(n) ? n.toFixed(digits) : '—')
export const metric = (p: Product, s: Settings, fx: Exchange) => {
  const m = metrics(p, s.targetGrams, s.weights, fx)
  return s.sort === 'cost'
    ? money(m.cost, fx.currency)
    : s.sort === 'calories'
      ? decimal(m.calories, 0) + ' kcal'
      : decimal(m.utility, 2)
}
export function packLabel(p: Product, fx: Exchange, includeOriginal = false) {
  const original = money(p.priceCents / 100, p.priceCurrency)
  const amount = packPrice(p, fx)
  if (!p.priceCents) return '—'
  if (p.priceCurrency === fx.currency || !Number.isFinite(amount)) return original
  const converted = '≈' + money(amount, fx.currency)
  return includeOriginal ? converted + ' (' + original + ')' : converted
}
export const preferred = (data: Data, p: Product) => data.preferred[p.category] === p.id
export type Write = (data: Data) => Promise<boolean>
export const isOffProduct = (url: string) => /^https:\/\/world\.openfoodfacts\.org\/product\/\d+$/.test(url)
export function Credit({ url = '', inline = false }: { url?: string; inline?: boolean }) {
  const Tag = inline ? 'span' : 'small'
  return (
    <Tag>
      <a href={isOffProduct(url) ? url : 'https://world.openfoodfacts.org/'} target="_blank" rel="noreferrer">
        Open Food Facts
      </a>{' '}
      (
      <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">
        ODbL
      </a>
      )
    </Tag>
  )
}
