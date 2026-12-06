"use client"

import { useEffect, useState } from "react"

/** Waktu sekarang yang diperbarui berkala (hanya dipakai di komponen client setelah mount). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
