"use client"

import { useState } from "react"
import { toast } from "sonner"
import { RotateCcw } from "lucide-react"
import { DialogActions, Segmented } from "@/components/admin-ui"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { dateHeader, STATUS_LABEL, weekdayLabel, type RecapCell } from "@/lib/recap"
import { detectShift } from "@/lib/shifts"
import type { DayStatus, ShiftCode, ShiftDef } from "@/lib/types"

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
const statusLabel = (s: DayStatus) => (s === "off" ? "OFF" : STATUS_LABEL[s].charAt(0) + STATUS_LABEL[s].slice(1).toLowerCase())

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
  const [shift, setShift] = useState<ShiftCode | "auto">(cell.shift ?? "auto")
  const autoShift = target.hasShift ? detectShift(shifts, cell.in, cell.out) : null
  const [status, setStatus] = useState<DayStatus>(cell.status)
  const [checkIn, setCheckIn] = useState(toInput(cell.in))
  const [checkOut, setCheckOut] = useState(toInput(cell.out))
  const [note, setNote] = useState(cell.note ?? "")
  const [busy, setBusy] = useState(false)
  const chosenShift = shift === "auto" ? null : shift

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (status === "hadir" && !checkIn && !checkOut && !chosenShift) {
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
        shift: status === "hadir" && target.hasShift ? chosenShift : null,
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
    const res = await fetch(`/api/admin/override?userId=${encodeURIComponent(target.userId)}&date=${target.date}`, {
      method: "DELETE",
    })
    setBusy(false)
    if (!res.ok) return toast.error("Gagal mengembalikan data")
    toast.success("Dikembalikan ke data absen asli")
    onDone(true)
  }

  return (
    <form onSubmit={save}>
      <FieldGroup>
        <div className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Data otomatis dari absen: <span className="font-medium text-foreground">{autoLabel(cell.auto)}</span>
        </div>

        <Field>
          <FieldLabel>Status</FieldLabel>
          <Segmented value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))} />
        </Field>

        {status === "hadir" && target.hasShift && (
          <Field>
            <FieldLabel>Shift</FieldLabel>
            <Segmented
              value={shift}
              onChange={setShift}
              itemClassName="px-1.5"
              options={[
                { value: "auto" as const, label: `Auto${autoShift ? ` (${autoShift})` : ""}`, title: "Tebak otomatis dari jam" },
                ...shifts.map((s) => ({ value: s.code, label: s.code, title: `${s.name} ${s.start}–${s.end}` })),
              ]}
            />
          </Field>
        )}

        {status === "hadir" && (
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="cin">Check In</FieldLabel>
              <Input id="cin" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="cout">Check Out</FieldLabel>
              <Input id="cout" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
            </Field>
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="note">Catatan</FieldLabel>
          <Input
            id="note"
            value={note}
            maxLength={300}
            placeholder="Mis. lupa absen pulang, dikonfirmasi atasan"
            onChange={(e) => setNote(e.target.value)}
          />
          <FieldDescription>Opsional. Muncul sebagai komentar sel di Excel.</FieldDescription>
        </Field>
      </FieldGroup>

      <DialogActions className="sm:justify-between">
        {cell.edited ? (
          <Button type="button" variant="ghost" onClick={reset} disabled={busy}>
            <RotateCcw /> Kembalikan ke data asli
          </Button>
        ) : (
          <span className="hidden sm:block" />
        )}
        <Button type="submit" disabled={busy}>
          {busy && <Spinner />} Simpan
        </Button>
      </DialogActions>
    </form>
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
    <ResponsiveDialog
      open={!!target}
      onOpenChange={(o) => !o && onClose()}
      title={target?.name ?? ""}
      description={target ? `${weekdayLabel(target.date)}, ${dateHeader(target.date)}` : undefined}
    >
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
    </ResponsiveDialog>
  )
}
