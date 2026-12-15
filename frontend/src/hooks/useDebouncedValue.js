import { useEffect, useState } from 'react'

// Returns value once it has stayed the same for delayMs, so typing in a search box
// sends one request instead of one per key.
export default function useDebouncedValue(value, delayMs) {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])

  return debouncedValue
}
