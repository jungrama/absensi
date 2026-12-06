"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { toast } from "sonner"
import type { Attendance, LeaveRequest, RecapOverride, ScheduleRemark, ShiftDef, User } from "@/lib/types"

export type AdminUser = User & { total: number; lastAt: string | null }

export interface AdminData {
  users: AdminUser[]
  attendance: Attendance[]
  leaves: LeaveRequest[]
  overrides: RecapOverride[]
  shifts: ShiftDef[]
  remarks: ScheduleRemark[]
}

type Status = "loading" | "login" | "ready"

interface AdminContextValue {
  status: Status
  data: AdminData | null
  refreshing: boolean
  /** muat ulang data tanpa indikator (dipakai setelah simpan) */
  reload: () => Promise<void>
  /** muat ulang dengan indikator berputar (tombol Refresh) */
  refresh: () => Promise<void>
  logout: () => Promise<void>
  onLoggedIn: () => Promise<void>
}

const AdminContext = createContext<AdminContextValue | null>(null)

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading")
  const [data, setData] = useState<AdminData | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const reload = useCallback(
    () =>
      fetch("/api/admin/data", { cache: "no-store" })
        .then(async (res) => {
          if (res.status === 401) {
            setData(null)
            setStatus("login")
            return
          }
          if (!res.ok) throw new Error()
          setData((await res.json()) as AdminData)
          setStatus("ready")
        })
        .catch(() => {
          toast.error("Gagal memuat data")
        }),
    []
  )

  const refresh = useCallback(async () => {
    setRefreshing(true)
    await reload()
    setRefreshing(false)
  }, [reload])

  const logout = useCallback(async () => {
    await fetch("/api/admin/logout", { method: "POST" })
    setData(null)
    setStatus("login")
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  const value = useMemo(
    () => ({ status, data, refreshing, reload, refresh, logout, onLoggedIn: reload }),
    [status, data, refreshing, reload, refresh, logout]
  )
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
}

export function useAdmin() {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error("useAdmin harus di dalam AdminDataProvider")
  return ctx
}

/** Data admin yang sudah pasti ter-load (dipakai di halaman di dalam shell). */
export function useAdminData() {
  const { data, reload } = useAdmin()
  if (!data) throw new Error("Data admin belum dimuat")
  return { ...data, reload }
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?"
