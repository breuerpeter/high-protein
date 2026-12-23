import { priceStep, type Currency } from './money'

export const intervals = 44
export const tickSpacing = (width: number) => Math.max(6, Math.round(width / intervals))

// Measure from the start of the gesture, so polling frequency cannot change the price.
export function tickOffset(pixels: number, width: number) {
  const count = Math.round(Math.abs(pixels) / tickSpacing(width))
  return count && pixels < 0 ? -count : count
}

export function maximumPrice(currency: Currency) {
  const step = priceStep(currency)
  return Math.floor(Number.MAX_SAFE_INTEGER / step) * step
}

export function movePrice(cents: number, ticks: number, currency: Currency) {
  const step = priceStep(currency)
  return Math.max(step, Math.min(maximumPrice(currency), cents + ticks * step))
}
