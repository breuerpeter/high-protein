import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useEffect, useState, type ReactNode } from 'react'
import { currencies, isCurrency, type Currency } from './money'
import { Download, Upload } from 'lucide-react'
import { defaults, fresh, type Data, type Weights } from './model'
import { Credit, Sheet, type Write } from './ui'
import { exportFile, parseBackup } from './storage'

type Props = {
  rates: ReactNode
  retryOffline?: () => void
  data: Data
  close: () => void
  write: Write
  reset: () => void
  temporary: boolean
  failure: string
}
const names = new Intl.DisplayNames('en', { type: 'currency' })
export function CurrencySelect({
  value,
  onChange,
  id,
}: {
  value?: Currency
  onChange: (currency: Currency) => void
  id?: string
}) {
  return (
    <NativeSelect
      id={id}
      className="text-foreground"
      aria-label="Currency"
      value={value ?? ''}
      onChange={(e) => {
        const currency = e.target.value
        if (isCurrency(currency)) onChange(currency)
      }}
    >
      {!value && (
        <NativeSelectOption value="" disabled>
          Choose currency
        </NativeSelectOption>
      )}
      {currencies.map((code) => (
        <NativeSelectOption key={code} value={code}>
          {code} · {names.of(code)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}
const factors = ['price', 'calories', 'quality'] as const
export default function Settings({
  data,
  close,
  write,
  reset,
  temporary,
  failure,
  rates,
  retryOffline,
}: Props) {
  const [pending, setPending] = useState<Data['settings']>()
  const [saving, setSaving] = useState(false)
  const [closing, setClosing] = useState(false)
  const [allZero, setAllZero] = useState(false)
  const settings = pending ?? data.settings
  const weights = allZero ? { price: 0, calories: 0, quality: 0 } : settings.weights
  const [backup, setBackup] = useState<Data>()
  const [error, setError] = useState('')
  const installed = matchMedia('(display-mode: standalone)').matches
  function changeWeights(next: Weights) {
    const valid = factors.some((key) => next[key] > 0)
    setAllZero(!valid)
    if (valid) setPending({ ...settings, weights: next })
  }
  // Keep the last valid mix through an all-zero edit. A drag can outpace IndexedDB,
  // so finish one write before committing the latest values or closing the sheet.
  useEffect(() => {
    if (saving) return
    if (!pending) {
      if (closing) close()
      return
    }
    const save = async () => {
      setSaving(true)
      const ok = await write({ ...data, settings: pending })
      setPending((latest) => (ok && latest !== pending ? latest : undefined))
      if (!ok) {
        setClosing(false)
        setAllZero(false)
      }
      setSaving(false)
    }
    if (
      closing ||
      pending.currency !== data.settings.currency ||
      pending.currencyPending !== data.settings.currencyPending ||
      pending.weights === defaults
    ) {
      void save()
      return
    }
    const timer = setTimeout(save, 120)
    return () => clearTimeout(timer)
  }, [pending, saving, closing, data, write, close])
  async function replace(next: Data) {
    if (
      confirm(
        (backup === next
          ? 'Replace this collection with the backup?'
          : 'Reset all personal products and preferences?') + ' Any open drafts will be lost.',
      ) &&
      (await write(next))
    ) {
      reset()
    }
  }
  return (
    <Sheet title="Settings" close={() => (pending ? setClosing(true) : close())}>
      {failure && <p role="alert">{failure}</p>}
      {retryOffline && (
        <div className="notice">
          Offline setup incomplete.
          <button onClick={retryOffline}>Retry offline setup</button>
        </div>
      )}
      <section className="settings">
        <h3>
          <label htmlFor="currency">Currency</label>
        </h3>
        <CurrencySelect
          id="currency"
          value={settings.currencyPending ? undefined : settings.currency}
          onChange={(currency) => setPending({ ...settings, currency, currencyPending: false })}
        />
        <small>Saved prices keep their original currency.</small>
        {rates}
      </section>
      <section className="settings">
        <div className="line" style={{ minHeight: 44 }}>
          <h3>Balanced ranking</h3>
          {factors.some((key) => weights[key] !== defaults[key]) && (
            <button
              className="link"
              style={{ minWidth: 44 }}
              aria-label="Reset weights"
              onClick={() => changeWeights(defaults)}
            >
              Reset
            </button>
          )}
        </div>
        <small>Higher weights count more. Quality uses confidence-adjusted DIAAS.</small>
        {factors.map((key) => (
          <label key={key} className="slider">
            {key[0].toUpperCase() + key.slice(1)}
            <input
              type="range"
              min="0"
              max="100"
              value={weights[key]}
              onChange={(e) => changeWeights({ ...weights, [key]: +e.target.value })}
            />
            <span aria-hidden="true">{weights[key]}</span>
          </label>
        ))}
        {allZero && <p role="alert">Set at least one positive weight. Your previous weights still apply.</p>}
      </section>
      <section className="settings">
        <h3>Backup &amp; recovery</h3>
        <small>
          {temporary
            ? 'Temporary session. Export before closing.'
            : 'Saved on this device. Clearing site data or losing your device can erase products. Browser tabs and installed apps may use separate storage.'}{' '}
          Backups are unencrypted.
        </small>
        <div className="wrap">
          <Button variant="outline" disabled={!!pending} onClick={() => exportFile(data)}>
            <Download size={17} />
            Export backup
          </Button>
          <Button asChild variant="outline">
            <label className="picker">
              <Upload size={17} />
              Choose backup
              <input
                type="file"
                accept=".json,application/json"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setError('')
                  setBackup(undefined)
                  try {
                    setBackup(await parseBackup(file))
                  } catch (e) {
                    setError((e as Error).message)
                  }
                }}
              />
            </label>
          </Button>
        </div>
        {error && <p role="alert">{error}</p>}
        {backup && (
          <div className="notice">
            <b>
              {backup.products.length} products · {backup.categories.length} categories
            </b>
            <p>
              This replaces all products and settings. Export the current collection first to keep a copy.
            </p>
            <Button disabled={!!pending} onClick={() => replace(backup)}>
              Restore backup
            </Button>
          </div>
        )}
      </section>
      <section className="settings">
        <h3>Product data</h3>
        <small>
          Submitted searches and unknown barcodes go to <Credit inline /> when online. Camera images, prices
          and your collection stay on this device.
        </small>
      </section>
      {!installed && (
        <section className="settings">
          <h3>Install this app</h3>
          <small>
            <b>Android</b> · In Chrome, open the menu and tap Install app or Add to Home screen.
          </small>
          <small>
            <b>iPhone</b> · In Safari, tap Share → Add to Home Screen → Open as Web App.
          </small>
          <small>Open the app from its icon once online.</small>
        </section>
      )}
      <button className="danger" disabled={!!pending} onClick={() => replace(fresh())}>
        Reset personal data
      </button>
    </Sheet>
  )
}
