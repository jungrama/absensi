"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Loader2, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { dateHeader, STATUS_LABEL, weekdayLabel, type RecapCell } from "@/lib/recap"
import { detectShift } from "@/lib/shifts"
import type { DayStatus, ShiftCode, ShiftDef } from "@/lib/types"
import { cn } from "@/lib/utils"

export interface EditTarget {
  userId: string
  name: string
  date: string
  cell: RecapCell
  /** karyawan shift: tampilkan pilihan P / MDL / S / M */
  hasShift?: boolean
}

const STATUSES: DayStatus[] = ["hadir", "off", "izin", "sakit"]
const toInput = (t?: string) => (t ? t.padStart(5, "0") : "") // "9:05" → "09:05"

function autoLabel(auto: RecapCell["auto"]) {
  if (auto.status !== "hadir") return STATUS_LABEL[auto.status]
  return `Hadir ${auto.in ?? "–"} s/d ${auto.out ?? "–"}`
}

function EditForm({
  target,
  shifts,
  onDone,
}: {
  target: EditTarget
  shifts: ShiftDef[]
  onDone: (changed: boolean) => void
}) {
  const { cell } = target
  const [shift, setShift] = useState<ShiftCode | null>(cell.shift ?? null)
  const autoShift = target.hasShift ? detectShift(shifts, cell.in, cell.out) : null
  const [status, setStatus] = useState<DayStatus>(cell.status)
  const [checkIn, setCheckIn] = useState(toInput(cell.in))
  const [checkOut, setCheckOut] = useState(toInput(cell.out))
  const [note, setNote] = useState(cell.note ?? "")
  const [busy, setBusy] = useState(false)

  async function save() {
    if (status === "hadir" && !checkIn && !checkOut && !shift) {
      toast.error(target.hasShift ? "Isi jam masuk/pulang atau pilih shift" : "Isi minimal jam masuk atau jam pulang")
      return
    }
    setBusy(true)
    const res = await fetch("/api/admin/override", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: target.userId,
        date: target.date,
        status,
        checkIn: status === "hadir" ? checkIn || null : null,
        checkOut: status === "hadir" ? checkOut || null : null,
        shift: status === "hadir" && target.hasShift ? shift : null,
        note,
      }),
    })
    setBusy(false)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal menyimpan")
    toast.success("Rekap diperbarui")
    onDone(true)
  }

  async function reset() {
    setBusy(true)
    const res = await fetch(
      `/api/admin/override?userId=${encodeURIComponent(target.userId)}&date=${target.date}`,
      { method: "DELETE" }
    )
    setBusy(false)
    if (!res.ok) return toast.error("Gagal mengembalikan data")
    toast.success("Dikembalikan ke data absen asli")
    onDone(true)
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{target.name}</DialogTitle>
        <DialogDescription>
          {weekdayLabel(target.date)}, {dateHeader(target.date)}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Data otomatis dari absen: <span className="font-medium text-foreground">{autoLabel(cell.auto)}</span>
        </div>

        <div className="space-y-1.5">
          <Label>Status</Label>
          <div className="grid grid-cols-4 gap-1.5">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={cn(
                  "rounded-md border px-2 py-1.5 text-sm transition",
                  status === s ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
                )}
              >
                {s === "off" ? "OFF" : STATUS_LABEL[s].charAt(0) + STATUS_LABEL[s].slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {status === "hadir" && target.hasShift && (
          <div className="space-y-1.5">
            <Label>Shift</Label>
            <div className="grid grid-cols-5 gap-1.5">
              {([null, ...shifts.map((s) => s.code)] as (ShiftCode | null)[]).map((code) => {
                const def = shifts.find((s) => s.code === code)
                return (
                  <button
                    key={code ?? "auto"}
                    type="button"
                    onClick={() => setShift(code)}
                    title={def ? `${def.name} ${def.start}–${def.end}` : "Tebak otomatis dari jam"}
                    className={cn(
                      "rounded-md border px-1 py-1.5 text-sm transition",
                      shift === code ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
                    )}
                  >
                    {code ?? `Auto${autoShift ? ` (${autoShift})` : ""}`}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {status === "hadir" && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cin">Check In</Label>
              <Input id="cin" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cout">Check Out</Label>
              <Input id="cout" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="note">Catatan (opsional)</Label>
          <Input
            id="note"
            value={note}
            maxLength={300}
            placeholder="Mis. lupa absen pulang, dikonfirmasi atasan"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </div>

      <DialogFooter className="gap-2 sm:justify-between">
        {cell.edited ? (
          <Button variant="ghost" onClick={reset} disabled={busy}>
            <RotateCcw /> Kembalikan ke data asli
          </Button>
        ) : (
          <span />
        )}
        <Button onClick={save} disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Simpan
        </Button>
      </DialogFooter>
    </>
  )
}

export function EditCellDialog({
  target,
  shifts = [],
  onClose,
  onSaved,
}: {
  target: EditTarget | null
  shifts?: ShiftDef[]
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {target && (
          <EditForm
            key={`${target.userId}|${target.date}`}
            target={target}
            shifts={shifts}
            onDone={(changed) => {
              onClose()
              if (changed) onSaved()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
