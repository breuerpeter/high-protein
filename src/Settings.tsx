import { useState, type ReactNode } from 'react'
import { currencies, isCurrency } from './money'
import { Download, Upload } from 'lucide-react'
import { defaults, fresh, type Data } from './model'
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
  const [weights, setWeights] = useState(data.settings.weights)
  const [backup, setBackup] = useState<Data>()
  const [error, setError] = useState('')
  const total = weights.price + weights.calories + weights.quality
  const installed = matchMedia('(display-mode: standalone)').matches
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
    <Sheet title="Settings" close={close}>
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
        <select
          id="currency"
          value={data.settings.currency}
          onChange={(e) => {
            const currency = e.target.value
            if (isCurrency(currency)) void write({ ...data, settings: { ...data.settings, currency } })
          }}
        >
          {currencies.map((code) => (
            <option key={code} value={code}>
              {code} · {names.of(code)}
            </option>
          ))}
        </select>
        <small>New prices use this currency. Saved prices keep their original currency.</small>
        {rates}
      </section>
      <section className="settings">
        <h3>Balanced ranking</h3>
        <small>Higher weights give a factor more influence. Quality uses confidence-adjusted DIAAS.</small>
        {(['price', 'calories', 'quality'] as const).map((key) => (
          <label key={key} className="slider">
            {key[0].toUpperCase() + key.slice(1)}
            <input
              type="range"
              min="0"
              max="100"
              value={weights[key]}
              onChange={(e) => setWeights({ ...weights, [key]: +e.target.value })}
            />
            <span aria-hidden="true">{weights[key]}</span>
          </label>
        ))}
        {!total && <p role="alert">Set at least one positive weight.</p>}
        <div className="line">
          <button
            className="secondary"
            disabled={!total}
            onClick={async () => {
              if (await write({ ...data, settings: { ...data.settings, weights } })) close()
            }}
          >
            Apply weights
          </button>
          <button onClick={() => setWeights(defaults)}>Reset weights</button>
        </div>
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
          <button className="secondary" onClick={() => exportFile(data)}>
            <Download size={17} />
            Export backup
          </button>
          <label className="picker secondary">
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
            <button className="primary" onClick={() => replace(backup)}>
              Restore backup
            </button>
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
      <button className="danger" onClick={() => replace(fresh())}>
        Reset personal data
      </button>
    </Sheet>
  )
}
