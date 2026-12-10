import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { admin, ApiError, student, type Api, newKey } from './api'
import type { Entry, Me } from './model'

export function usePageTransition<T extends HTMLElement>(pathname: string) {
  const page = useRef<T>(null)
  const previousPath = useRef(pathname)

  useLayoutEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preference.matches) return

    const animation = page.current?.animate([{ opacity: 0.55 }, { opacity: 1 }], {
      duration: 180,
      easing: 'ease-out',
    })
    if (!animation) return

    const stop = () => animation.cancel()
    preference.addEventListener('change', stop)
    return () => {
      stop()
      preference.removeEventListener('change', stop)
    }
  }, [pathname])

  return page
}

export function useSession(api: Api = student) {
  return useSyncExternalStore(api.subscribe, api.get)
}

export function useResource<T>(path: string | null, api: Api = student, poll = 0) {
  const active = Boolean(useSession(api))
  const [epoch, setEpoch] = useState(0)
  const [state, setState] = useState<{ key: string; data?: T; error?: Error }>()
  const key = path ? active + ':' + path : ''
  const reload = useCallback(() => setEpoch((value) => value + 1), [])
  useEffect(() => {
    if (!path) return
    let controller: AbortController | undefined
    const run = () => {
      controller?.abort()
      const request = new AbortController()
      controller = request
      void api
        .getJson<T>(path, { signal: request.signal })
        .then((data) => {
          if (!request.signal.aborted) setState({ key, data })
        })
        .catch((error: Error) => {
          if (request.signal.aborted) return
          const denied = error instanceof ApiError && [401, 403, 404].includes(error.status)
          setState((previous) => ({
            key,
            data: !denied && previous?.key === key ? previous.data : undefined,
            error,
          }))
        })
    }
    const visible = () => {
      if (!document.hidden) run()
    }
    run()
    const timer = poll ? window.setInterval(visible, poll) : undefined
    if (poll) document.addEventListener('visibilitychange', visible)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [api, path, key, epoch, poll])

  const current = key && state?.key === key ? state : undefined
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current), reload }
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error>()
  const lock = useRef(false)
  async function run(operation: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await operation()
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error('请稍后重试'))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const clear = () => setError(undefined)
  return { run, busy, error, clear }
}

export function useCommand(api: Api = student) {
  const previous = useRef<{ signature: string; key: string } | null>(null)
  return async function command<T>(path: string, body: unknown = {}, method = 'POST') {
    const signature = JSON.stringify([path, method, body])
    if (previous.current?.signature !== signature) previous.current = { signature, key: newKey() }
    const key = previous.current.key
    const result = await api.getJson<T>(path, { method, body, key })
    if (previous.current?.key === key) previous.current = null
    return result
  }
}

export const useAdminSession = () => useSession(admin)

export function useCampusLabel(me?: Me) {
  const identity = me?.verification.identity
  const schools = useResource<Entry[]>(identity ? '/schools' : null)
  const campuses = useResource<Entry[]>(identity ? '/schools/' + identity.school_id + '/campuses' : null)
  return [
    schools.data?.find((item) => item.id === identity?.school_id)?.name,
    campuses.data?.find((item) => item.id === identity?.campus_id)?.name,
  ]
    .filter(Boolean)
    .join(' · ')
}
