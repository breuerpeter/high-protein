import { useEffect, useRef, useState } from 'react'

export function useOffline() {
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending')
  const [update, setUpdate] = useState(false)
  const registration = useRef<ServiceWorkerRegistration | null>(null)
  const applying = useRef(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
      setStatus('failed')
      return
    }

    const sw = navigator.serviceWorker
    const abort = new AbortController()
    const { signal } = abort
    let port: MessagePort | undefined
    const fail = () => {
      if (!signal.aborted) setStatus('failed')
    }
    const timer = setTimeout(fail, 20_000)
    setStatus('pending')

    function verify() {
      const active = sw.controller
      if (!active || signal.aborted) return
      if (active.state !== 'activated') {
        active.addEventListener('statechange', verify, { once: true, signal })
        return
      }
      const channel = new MessageChannel()
      port?.close()
      port = channel.port1
      port.onmessage = ({ data }) => {
        if (signal.aborted || active !== sw.controller) return
        clearTimeout(timer)
        setStatus(data === true ? 'ready' : 'failed')
        port?.close()
      }
      active.postMessage('CHECK_SHELL', [channel.port2])
    }

    sw.addEventListener(
      'controllerchange',
      () => {
        setUpdate(false)
        if (applying.current) location.reload()
        else verify()
      },
      { signal },
    )

    // A cold offline launch must not wait on registration or a network update check.
    const setup = sw.controller ? sw.ready : sw.register('/sw.js', { updateViaCache: 'none' })
    setup
      .then((reg) => {
        if (signal.aborted) return
        registration.current = reg
        const watch = () => {
          const worker = reg.installing
          if (reg.waiting && sw.controller) setUpdate(true)
          worker?.addEventListener(
            'statechange',
            () => {
              if (worker.state === 'installed' && sw.controller) setUpdate(true)
              if (worker.state === 'redundant' && !reg.active) fail()
            },
            { signal },
          )
        }
        reg.addEventListener('updatefound', watch, { signal })
        watch()
        verify()
      })
      .catch(fail)

    return () => {
      abort.abort()
      clearTimeout(timer)
      port?.close()
    }
  }, [attempt])

  function apply() {
    const waiting = registration.current?.waiting
    if (!waiting) return
    applying.current = true
    waiting.postMessage('APPLY_UPDATE')
  }

  return {
    ready: status === 'ready',
    failed: status === 'failed',
    update,
    retry: () => setAttempt((n) => n + 1),
    apply,
  }
}
