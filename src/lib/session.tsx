"use client"

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CameraCapture } from "@/components/camera-capture"
import { Spinner } from "@/components/ui/spinner"
import type { Attendance, AttendanceType, LeaveRequest, User } from "@/lib/types"

interface SessionValue {
  user: User
  attendance: Attendance[] | null
  leaves: LeaveRequest[] | null
  reloadAttendance: () => Promise<void>
  reloadLeaves: () => Promise<void>
  openCamera: (type?: AttendanceType) => void
  logout: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error("useSession harus dipakai di dalam SessionProvider")
  return ctx
}

class Unauthorized extends Error {}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" })
  if (res.status === 401) throw new Unauthorized()
  if (!res.ok) throw new Error("Gagal memuat data")
  return res.json()
}

/** Next type absen yang disarankan berdasarkan absen terakhir hari ini. */
export function suggestedType(attendance: Attendance[] | null): AttendanceType {
  const last = attendance?.[0]
  if (!last) return "masuk"
  const hours = (Date.now() - new Date(last.createdAt).getTime()) / 3600_000
  // masuk terakhir < 20 jam lalu (termasuk shift malam) → saatnya pulang
  return last.type === "masuk" && hours < 20 ? "pulang" : "masuk"
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [attendance, setAttendance] = useState<Attendance[] | null>(null)
  const [leaves, setLeaves] = useState<LeaveRequest[] | null>(null)
  const [camera, setCamera] = useState<AttendanceType | null>(null)

  const handleError = useCallback(
    (e: unknown) => {
      if (e instanceof Unauthorized) router.replace("/login")
      else toast.error((e as Error).message)
    },
    [router]
  )

  const reloadAttendance = useCallback(
    () =>
      getJson<{ items: Attendance[] }>("/api/attendance")
        .then((d) => setAttendance(d.items))
        .catch(handleError),
    [handleError]
  )
  const reloadLeaves = useCallback(
    () =>
      getJson<{ items: LeaveRequest[] }>("/api/leave")
        .then((d) => setLeaves(d.items))
        .catch(handleError),
    [handleError]
  )

  useEffect(() => {
    getJson<{ user: User }>("/api/me")
      .then((d) => {
        setUser(d.user)
        return Promise.all([reloadAttendance(), reloadLeaves()])
      })
      .catch(handleError)
  }, [reloadAttendance, reloadLeaves, handleError])

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    router.replace("/login")
  }, [router])

  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    )
  }

  return (
    <SessionContext.Provider
      value={{
        user,
        attendance,
        leaves,
        reloadAttendance,
        reloadLeaves,
        openCamera: (type) => setCamera(type ?? suggestedType(attendance)),
        logout,
      }}
    >
      {children}
      {camera && (
        <CameraCapture
          user={user}
          initialType={camera}
          onClose={() => setCamera(null)}
          onSaved={() => {
            setCamera(null)
            reloadAttendance()
          }}
        />
      )}
    </SessionContext.Provider>
  )
}
