import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'
import { errMsg } from '@/lib/errors'

interface CacheEntry<T> {
  data: T
  updatedAt: number
}

const CACHE_TTL_MS = 15_000
const MAX_CACHE_ENTRIES = 80
const memoryCache = new Map<string, CacheEntry<unknown>>()
const inFlight = new Map<string, Promise<unknown>>()

function buildCacheKey(fn: () => Promise<unknown>, deps: unknown[]): string {
  // Usa el cuerpo de la función + los deps serializados para distinguir consultas sin cambiar llamadas existentes
  const fnSig = fn.toString().replace(/\s+/g, ' ').slice(0, 180)
  let depsSig = ''
  try {
    depsSig = JSON.stringify(deps)
  } catch {
    depsSig = String(deps.length)
  }
  return `${fnSig}::${depsSig}`
}

function writeCache<T>(key: string, data: T) {
  if (memoryCache.size >= MAX_CACHE_ENTRIES && !memoryCache.has(key)) {
    const oldestKey = memoryCache.keys().next().value
    if (oldestKey !== undefined) memoryCache.delete(oldestKey)
  }
  memoryCache.set(key, { data, updatedAt: Date.now() })
}

export function clearDataCache(prefix?: string) {
  if (!prefix) {
    memoryCache.clear()
    return
  }
  for (const key of memoryCache.keys()) {
    if (key.includes(prefix)) memoryCache.delete(key)
  }
}

export function useData<T>(fn: () => Promise<T>, deps: unknown[]) {
  const key = buildCacheKey(fn, deps)
  const cached = memoryCache.get(key) as CacheEntry<T> | undefined

  const [data, setDataState] = useState<T | null>(() => cached?.data ?? null)
  const [loading, setLoading] = useState<boolean>(() => !cached)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  const fnRef = useRef(fn)
  fnRef.current = fn

  // Sincroniza estado si cambian las deps (ej. cambio de restaurante)
  const prevKeyRef = useRef(key)
  if (prevKeyRef.current !== key) {
    prevKeyRef.current = key
    const nextCached = memoryCache.get(key) as CacheEntry<T> | undefined
    setDataState(nextCached?.data ?? null)
    setLoading(!nextCached)
    setError(null)
  }

  useEffect(() => {
    let alive = true
    const entry = memoryCache.get(key) as CacheEntry<T> | undefined
    const isForced = tick > 0
    const isFresh = entry && Date.now() - entry.updatedAt < CACHE_TTL_MS

    if (entry) {
      setDataState(entry.data)
      setLoading(false)
      // Si el caché está fresco y no se pidió reload manual, evitamos golpear Supabase otra vez
      if (isFresh && !isForced) return
    } else {
      setLoading(true)
    }

    setError(null)

    let request = !isForced ? (inFlight.get(key) as Promise<T> | undefined) : undefined
    if (!request) {
      request = fnRef.current().finally(() => {
        if (inFlight.get(key) === request) inFlight.delete(key)
      })
      inFlight.set(key, request)
    }

    request
      .then((d) => {
        if (!alive) return
        writeCache(key, d)
        setDataState(d)
        setLoading(false)
      })
      .catch((e) => {
        if (!alive) return
        // Si ya teníamos datos en caché, no rompemos la vista con pantalla de error
        if (!entry) setError(errMsg(e))
        setLoading(false)
      })

    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick])

  const setData = useCallback(
    (updater: SetStateAction<T | null>) => {
      setDataState((prev) => {
        const next = typeof updater === 'function' ? (updater as (p: T | null) => T | null)(prev) : updater
        if (next !== null) writeCache(key, next)
        return next
      })
    },
    [key]
  )

  const reload = useCallback(() => setTick((t) => t + 1), [])

  return { data, loading, error, reload, setData }
}