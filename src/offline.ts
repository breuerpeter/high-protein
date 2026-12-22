import { useEffect, useEffectEvent, useRef, useState } from 'react'

export function useOffline(isIdleHome: () => boolean) {
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending')
  // User input closes the launch window. Only reopening on an idle home screen can rearm it.
  const interacted = useRef(false)
  const canResume = useEffectEvent(isIdleHome)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
      setStatus('failed')
      return
    }

    const sw = navigator.serviceWorker
    const abort = new AbortController()
    const { signal } = abort
    const protectSession = () => {
      interacted.current = true
    }
    for (const event of ['pointerdown', 'keydown', 'focusin', 'input', 'click']) {
      window.addEventListener(event, protectSession, { signal, capture: true })
    }
    const canSwitch = () => !interacted.current && !document.hidden && !signal.aborted
    let upgrading: ServiceWorker | undefined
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
      // Input can start between asking for activation and getting control.
      if (active === upgrading && canSwitch()) {
        location.reload()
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

    sw.addEventListener('controllerchange', verify, { signal })

    // A cold offline launch must not wait on registration or a network update check.
    const setup = sw.controller ? sw.ready : sw.register('/sw.js', { updateViaCache: 'none' })
    setup
      .then((reg) => {
        if (signal.aborted) return
        const applyAtLaunch = () => {
          if (!canSwitch() || !sw.controller || !reg.waiting) return
          upgrading = reg.waiting
          upgrading.postMessage('APPLY_UPDATE')
        }
        const watch = () => {
          const worker = reg.installing
          worker?.addEventListener(
            'statechange',
            () => {
              if (worker.state === 'installed') applyAtLaunch()
              if (worker.state === 'redundant' && !reg.active) fail()
            },
            { signal },
          )
        }
        const check = () => {
          if (!canSwitch() || !sw.controller) return
          if (reg.waiting) applyAtLaunch()
          else if (!reg.installing && navigator.onLine) void reg.update().catch(() => {})
        }
        reg.addEventListener('updatefound', watch, { signal })
        document.addEventListener(
          'visibilitychange',
          () => {
            if (document.hidden || !canResume()) return
            interacted.current = false
            if (upgrading && sw.controller === upgrading) verify()
            else check()
          },
          { signal },
        )
        watch()
        verify()
        check()
      })
      .catch(fail)

    return () => {
      abort.abort()
      clearTimeout(timer)
      port?.close()
    }
  }, [attempt])

  return {
    ready: status === 'ready',
    failed: status === 'failed',
    retry: () => setAttempt((n) => n + 1),
  }
}
