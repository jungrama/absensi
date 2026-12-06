import type { ShiftCode, ShiftDef } from "./types"

export const DEFAULT_SHIFTS: ShiftDef[] = [
  { code: "P", name: "Pagi", start: "06:00", end: "17:00" },
  { code: "MDL", name: "Siang", start: "11:00", end: "21:00" },
  { code: "S", name: "Sore", start: "14:00", end: "00:00" },
  { code: "M", name: "Malam", start: "21:00", end: "08:00" },
]

export const SHIFT_CODES: ShiftCode[] = ["P", "MDL", "S", "M"]

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}

const fromMin = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440
  return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`
}

/**
 * Tebak shift dari jam masuk/pulang: pilih shift dengan irisan waktu kerja terbesar.
 * Kalau hanya ada salah satu jam, diasumsikan durasi kerja 8 jam.
 */
export function detectShift(shifts: ShiftDef[], checkIn?: string, checkOut?: string): ShiftCode | null {
  if (!checkIn && !checkOut) return null
  const inT = checkIn ?? fromMin(toMin(checkOut!) - 8 * 60)
  const outT = checkOut ?? fromMin(toMin(checkIn!) + 8 * 60)
  const a = toMin(inT)
  let b = toMin(outT)
  if (b <= a) b += 24 * 60

  let best: { code: ShiftCode; score: number } | null = null
  for (const s of shifts) {
    const start = toMin(s.start)
    let end = toMin(s.end)
    if (end <= start) end += 24 * 60 // lewat tengah malam
    // cek juga versi shift digeser 1 hari (mis. masuk 00:30 untuk shift malam)
    for (const off of [-1440, 0, 1440]) {
      const overlap = Math.min(b, end + off) - Math.max(a, start + off)
      if (!best || overlap > best.score) best = { code: s.code, score: overlap }
    }
  }
  return best && best.score > 0 ? best.code : null
}
