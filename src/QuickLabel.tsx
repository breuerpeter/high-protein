import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { asPrice, readNumber, start, type Draft } from './draft'
import { gramsFor, type Unit } from './label'
import { parsePrice } from './math'
import { other, type Settings } from './model'
import { places, type Currency } from './money'
import { CurrencySelect } from './Settings'
import './quick-label.css'

type Props = {
  packName: string
  capture?: Draft
  loading: boolean
  cancelLookup: () => void
  hasReference: boolean
  settings: Settings
  onCurrency: (value: Currency) => void
  onAccept: (draft: Draft) => void
  dirty: (edited: boolean) => void
}

export default function QuickLabel({
  packName,
  capture,
  loading,
  cancelLookup,
  hasReference,
  settings,
  onCurrency,
  onAccept,
  dirty,
}: Props) {
  const { currency, currencyPending } = settings
  const [basis, setBasis] = useState('Per pack')
  const [protein, setProtein] = useState('')
  const [quantity, setQuantity] = useState('')
  const [unit, setUnit] = useState<Unit>('g')
  const [price, setPrice] = useState('')
  const edited = !!(protein || quantity || price)
  useEffect(() => dirty(edited), [dirty, edited])

  const perServing = basis === 'Per serving'
  const weighed = basis === 'Per 100 g'
  const amount = readNumber(protein, weighed ? 100 : 50000)
  const count = perServing ? readNumber(quantity, 1e6) : 1
  const grams = weighed ? gramsFor(readNumber(quantity, Number.MAX_SAFE_INTEGER) ?? 0, unit) : 0
  const weightValid = !weighed || (grams > 0 && grams <= Number.MAX_SAFE_INTEGER)
  const priceCents = !currencyPending && price ? parsePrice(price, currency) : null
  const badProtein = !!protein && !amount
  const badQuantity = !!quantity && (!count || !weightValid)
  const badPrice = !!price && !priceCents
  const valid = !badProtein && !badQuantity && !badPrice
  const complete = valid && !!amount && !!count && weightValid

  function errorMessage() {
    if (badProtein) return weighed ? 'Enter up to 100 g, above zero.' : 'Enter a positive protein amount.'
    if (badQuantity) return perServing ? 'Check the number of servings.' : 'Check the pack weight.'
    if (badPrice)
      return places(currency) ? 'Positive price · up to 2 decimals' : 'Enter a positive whole price.'
    return ''
  }

  function finish(editing: boolean) {
    if (!valid || (!editing && !complete)) return
    const draft = capture ? { ...capture, p: { ...capture.p }, warning: undefined } : start()
    draft.p.priceCurrency = currency
    draft.p.priceCents = priceCents ?? 0
    draft.price = priceCents ? asPrice(draft.p) : ''
    draft.editing = editing
    draft.changed = editing && edited
    if (protein || quantity) {
      // Carry the printed basis through to Edit, even before a serving count is entered.
      draft.p = {
        ...draft.p,
        category: other.id,
        basis: other.basis,
        name: packName,
        grams,
        protein: amount ?? 0,
        origins: {
          ...(amount ? { protein: 'Edited' } : {}),
          ...(grams ? { grams: 'Edited' } : {}),
          ...(!weighed && count ? { servings: 'Edited' } : {}),
        },
        ...(weighed ? {} : { servings: count ?? 0 }),
      }
    }
    onAccept(draft)
  }

  return (
    <form
      className="quick-label"
      autoComplete="off"
      onChangeCapture={loading ? cancelLookup : undefined}
      onSubmit={(event) => {
        event.preventDefault()
        finish(false)
      }}
    >
      {capture && (
        <div className="captured-code line">
          <div>
            <small>Barcode {capture.p.barcode}</small>
            <small role="status">{loading ? 'Looking up barcode…' : capture.warning}</small>
          </div>
          {loading && (
            <Button
              type="button"
              variant="link"
              aria-label="Cancel lookup"
              className="text-active"
              onClick={cancelLookup}
            >
              Cancel
            </Button>
          )}
        </div>
      )}
      <label>
        Protein on the label
        <NativeSelect
          aria-label="Protein on the label"
          value={basis}
          onChange={(event) => {
            setBasis(event.target.value)
            setQuantity('')
          }}
        >
          {['Per pack', 'Per serving', 'Per 100 g'].map((option) => (
            <NativeSelectOption key={option}>{option}</NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <div className={perServing ? 'fields' : undefined}>
        <label>
          Protein (g)
          <Input
            inputMode="decimal"
            value={protein}
            placeholder="e.g. 20"
            aria-invalid={badProtein}
            onChange={(event) => setProtein(event.target.value)}
          />
        </label>
        {perServing && (
          <label>
            Servings in pack
            <Input
              inputMode="decimal"
              placeholder="e.g. 2"
              value={quantity}
              aria-invalid={badQuantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
        )}
      </div>
      {weighed && (
        <div className="fields">
          <label>
            Pack weight
            <Input
              inputMode="decimal"
              value={quantity}
              aria-invalid={badQuantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </label>
          <label>
            Weight unit
            <NativeSelect
              aria-label="Weight unit"
              value={unit}
              onChange={(event) => setUnit(event.target.value as Unit)}
            >
              {['g', 'kg', 'oz', 'lb'].map((value) => (
                <NativeSelectOption key={value}>{value}</NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        </div>
      )}
      {currencyPending && (
        <label>
          Currency
          <CurrencySelect onChange={onCurrency} />
        </label>
      )}
      <div>
        <label>
          Shelf price{!currencyPending && ' (' + currency + ')'}
          <Input
            inputMode={places(currency) ? 'decimal' : 'numeric'}
            value={price}
            disabled={currencyPending}
            placeholder={hasReference ? 'Leave blank to see what to pay' : 'Optional'}
            aria-invalid={badPrice}
            onChange={(event) => setPrice(event.target.value)}
          />
        </label>
        <small className="quick-error" role={valid ? undefined : 'alert'}>
          {errorMessage()}
        </small>
        <div className="line">
          <Button
            type="button"
            variant="link"
            className="text-active"
            disabled={!valid}
            onClick={() => finish(true)}
          >
            Full label
          </Button>
          <Button type="submit" className="grow" disabled={!complete}>
            Use label
          </Button>
        </div>
      </div>
    </form>
  )
}
