"use client"

import { useSyncExternalStore } from "react"

export interface LocalUser {
  id: string
  name: string
}

const KEY = "absensi_user"
const listeners = new Set<() => void>()
let cacheRaw: string | null | undefined
let cacheValue: LocalUser | null = null

function read(): LocalUser | null {
  const raw = localStorage.getItem(KEY)
  if (raw !== cacheRaw) {
    cacheRaw = raw
    try {
      cacheValue = raw ? (JSON.parse(raw) as LocalUser) : null
    } catch {
      cacheValue = null
    }
  }
  return cacheValue
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  window.addEventListener("storage", cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener("storage", cb)
  }
}

export function saveLocalUser(user: LocalUser | null) {
  if (user) localStorage.setItem(KEY, JSON.stringify(user))
  else localStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}

/** undefined = belum ter-load (SSR), null = belum ada nama */
export function useLocalUser(): LocalUser | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined)
}

export async function registerUser(user: LocalUser) {
  const res = await fetch("/api/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  })
  if (!res.ok) throw new Error("Gagal menyimpan user")
}
