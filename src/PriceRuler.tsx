import { useRef, useLayoutEffect, useState, type PointerEvent } from 'react'
import { moneyFromCents, priceStep, priceFromCents, type Currency } from './money'
import { intervals, maximumPrice, movePrice, tickOffset, tickSpacing } from './ruler'
import './price-ruler.css'

type Props = {
  cents: number
  currency: Currency
  limit?: number
  readOnly?: boolean
  example?: boolean
  onCancel?: () => void
  onChange: (cents: number) => void
}

type Gesture = {
  id: number
  x: number
  y: number
  width: number
  center: number
  start: number
  last?: number
  moved: boolean
  onCancel?: () => void
}

const offsets = Array.from({ length: intervals + 1 }, (_, i) => i - intervals / 2)
const keys: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 10,
  PageDown: -10,
}

export default function PriceRuler({ cents, currency, limit, readOnly, example, onCancel, onChange }: Props) {
  const step = priceStep(currency)
  const max = maximumPrice(currency)
  const valid = Number.isSafeInteger(cents) && cents >= step && cents % step === 0
  const active = valid && !readOnly
  const drag = useRef<Gesture | null>(null)
  const scale = useRef<HTMLDivElement>(null)
  const [spacing, setSpacing] = useState(9)
  useLayoutEffect(() => {
    const el = scale.current!
    const measure = () => setSpacing(tickSpacing(el.clientWidth))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  function cancel(e: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current
    if (!gesture || gesture.id !== e.pointerId) return
    drag.current = null
    if (gesture.moved && gesture.last !== undefined) {
      // The parent can restore the original currency, raw digits and unsaved state.
      if (gesture.onCancel) gesture.onCancel()
      else onChange(gesture.start)
    }
  }

  function pointer(e: PointerEvent<HTMLDivElement>) {
    const g = drag.current
    if (!g || g.id !== e.pointerId || !active) return
    const release = e.type === 'pointerup'
    if (release) drag.current = null
    const dx = g.x - e.clientX
    const dy = Math.abs(g.y - e.clientY)
    if (!g.moved && dy >= 4 && dy >= Math.abs(dx)) {
      drag.current = null
      return
    }
    const ticks = tickOffset(dx, g.width)
    if (ticks) g.moved = true
    if (!g.moved && !release) return
    // Drag left to increase the price, or tap a graduation to select it directly.
    const delta = g.moved ? ticks : tickOffset(e.clientX - g.center, g.width)
    const next = movePrice(g.start, delta, currency)
    if (g.last !== next) {
      g.last = next
      onChange(next)
    }
  }

  return (
    <div
      ref={scale}
      className="price-ruler"
      role={valid ? 'slider' : undefined}
      aria-label={valid ? 'Adjust offer price' : undefined}
      aria-disabled={valid ? readOnly : undefined}
      aria-hidden={!valid}
      aria-valuemin={valid ? step / 100 : undefined}
      aria-valuemax={valid ? max / 100 : undefined}
      aria-valuenow={valid ? cents / 100 : undefined}
      aria-valuetext={valid ? (example ? 'Example ' : '') + moneyFromCents(cents, currency) : undefined}
      tabIndex={active ? 0 : undefined}
      onKeyDown={(e) => {
        if (!active || e.altKey || e.ctrlKey || e.metaKey) return
        const n = keys[e.key]
        if (!n && e.key !== 'Home' && e.key !== 'End') return
        e.preventDefault()
        const next = e.key === 'Home' ? step : e.key === 'End' ? max : movePrice(cents, n, currency)
        if (next !== cents || example) onChange(next)
      }}
      onPointerDown={(e) => {
        if (!active || !e.isPrimary || e.button !== 0) return
        const { left, width } = e.currentTarget.getBoundingClientRect()
        drag.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          width,
          center: left + width / 2,
          start: cents,
          last: example ? undefined : cents,
          onCancel,
          moved: false,
        }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={pointer}
      onPointerUp={pointer}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      <div className="ruler-ticks" aria-hidden="true">
        {offsets.map((offset) => {
          const value = (valid ? cents : 0) + offset * step
          if (valid && (value < step || value > max)) return null
          const major = value % (10 * step) === 0
          const mid = value % (5 * step) === 0
          const goal = valid && value === limit
          const label = valid && major && Math.abs(offset) > 2 ? priceFromCents(value, currency) : ''
          return (
            <i
              key={offset}
              style={{ left: 'calc(50% + ' + offset * spacing + 'px)' }}
              className={(major ? 'major' : mid ? 'mid' : '') + (goal ? ' goal' : '')}
            >
              {label && label.length <= 8 && Math.abs(offset) > label.length / 2 + 0.5 && (
                <span>{label}</span>
              )}
            </i>
          )
        })}
      </div>
    </div>
  )
}
