import { useCallback, useRef } from 'react'

// Returns fetchOnce(key, sendRequest). The first call with a key sends the request;
// later calls with the same key get the same result without sending it again.
// A request that fails is forgotten, so it can be tried again.
export default function useRequestCache() {
  const cache = useRef(new Map())

  return useCallback((key, sendRequest) => {
    if (!cache.current.has(key)) {
      const promise = sendRequest().catch((error) => {
        cache.current.delete(key)
        throw error
      })
      cache.current.set(key, promise)
    }
    return cache.current.get(key)
  }, [])
}
