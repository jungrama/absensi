import type { Attendance, User } from "./types"

export interface RecapCell {
  in?: string
  out?: string
}

export interface RecapRow {
  no: number
  userId: string
  name: string
  cells: Record<string, RecapCell> // key: YYYY-MM-DD
}

export interface Recap {
  dates: string[]
  rows: RecapRow[]
}

/** Shift malam: absen pulang <= 20 jam setelah masuk dicatat di tanggal masuk. */
const MAX_SHIFT_MS = 20 * 60 * 60 * 1000

const pad = (n: number) => String(n).padStart(2, "0")

/** Tanggal lokal (zona waktu browser) dalam format YYYY-MM-DD. */
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number) {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + days)
  return dateKey(d)
}

export function datesBetween(start: string, end: string) {
  const out: string[] = []
  for (let k = start; k <= end; k = addDays(k, 1)) out.push(k)
  return out
}

/** Format jam seperti di spreadsheet: 9:20, 17:05 */
export function timeLabel(d: Date) {
  return `${d.getHours()}:${pad(d.getMinutes())}`
}

export const isSunday = (key: string) => parseDateKey(key).getDay() === 0

export function dateHeader(key: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" }).format(
    parseDateKey(key)
  )
}

export function weekdayLabel(key: string) {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(parseDateKey(key))
}

/** "PERIODE 1 - 8 FEBRUARI 2026" atau "PERIODE 23 FEBRUARI - 1 MARET 2026" */
export function periodLabel(start: string, end: string) {
  const s = parseDateKey(start)
  const e = parseDateKey(end)
  const month = (d: Date) => new Intl.DateTimeFormat("id-ID", { month: "long" }).format(d).toUpperCase()
  let label: string
  if (s.getFullYear() !== e.getFullYear()) {
    label = `${s.getDate()} ${month(s)} ${s.getFullYear()} - ${e.getDate()} ${month(e)} ${e.getFullYear()}`
  } else if (s.getMonth() !== e.getMonth()) {
    label = `${s.getDate()} ${month(s)} - ${e.getDate()} ${month(e)} ${e.getFullYear()}`
  } else {
    label = `${s.getDate()} - ${e.getDate()} ${month(e)} ${e.getFullYear()}`
  }
  return `PERIODE ${label}`
}

export function buildRecap(users: User[], attendance: Attendance[], start: string, end: string): Recap {
  const dates = datesBetween(start, end)
  const byUser = new Map<string, Attendance[]>()
  for (const a of attendance) {
    const list = byUser.get(a.userId) ?? []
    list.push(a)
    byUser.set(a.userId, list)
  }

  const rows = [...users]
    .sort((a, b) => a.name.localeCompare(b.name, "id"))
    .map((u, i): RecapRow => {
      const cells: Record<string, RecapCell> = {}
      const events = (byUser.get(u.id) ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      let lastIn: { day: string; at: number } | null = null

      for (const ev of events) {
        const at = new Date(ev.createdAt)
        if (ev.type === "masuk") {
          const day = dateKey(at)
          const cell = (cells[day] ??= {})
          cell.in ??= timeLabel(at) // pakai check-in pertama di hari itu
          lastIn = { day, at: at.getTime() }
        } else {
          const day =
            lastIn && at.getTime() - lastIn.at <= MAX_SHIFT_MS && at.getTime() >= lastIn.at
              ? lastIn.day
              : dateKey(at)
          ;(cells[day] ??= {}).out = timeLabel(at) // pakai check-out terakhir
        }
      }
      return { no: i + 1, userId: u.id, name: u.name, cells }
    })

  return { dates, rows }
}

/** Senin minggu berjalan s/d Minggu. */
export function currentWeek(today = new Date()) {
  const key = dateKey(today)
  const offset = (today.getDay() + 6) % 7 // Senin = 0
  const start = addDays(key, -offset)
  return { start, end: addDays(start, 6) }
}

export function currentMonth(today = new Date()) {
  const start = dateKey(new Date(today.getFullYear(), today.getMonth(), 1))
  const end = dateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0))
  return { start, end }
}
