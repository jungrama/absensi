"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { ChevronLeft, ChevronRight, Clock, Download, Search } from "lucide-react"
import { useAdminData } from "@/components/admin-data"
import { PageHeader } from "@/components/admin-shell"
import { DialogActions } from "@/components/admin-ui"
import { EditCellDialog, type EditTarget } from "@/components/edit-cell-dialog"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { isSunday } from "@/lib/recap"
import {
  addMonths,
  buildSchedule,
  currentMonthKey,
  monthLabel,
  PRESENT_MARK,
  type ScheduleCell,
} from "@/lib/schedule"
import type { ShiftDef } from "@/lib/types"
import { cn } from "@/lib/utils"

const fmtTime = (t: string) => (t === "00:00" ? "24.00" : t.replace(":", "."))

function ShiftSettingsDialog({
  open,
  onOpenChange,
  shifts,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  shifts: ShiftDef[]
  onSaved: () => void
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Jam Shift"
      description="Dipakai untuk menebak shift dari jam absen. Shift lewat tengah malam (mis. 21.00 – 08.00) didukung."
      className="sm:max-w-lg"
    >
      {open && (
        <ShiftSettingsForm
          shifts={shifts}
          onDone={() => {
            onOpenChange(false)
            onSaved()
          }}
        />
      )}
    </ResponsiveDialog>
  )
}

function ShiftSettingsForm({ shifts, onDone }: { shifts: ShiftDef[]; onDone: () => void }) {
  const [draft, setDraft] = useState(shifts)
  const [busy, setBusy] = useState(false)
  const update = (code: string, patch: Partial<ShiftDef>) =>
    setDraft((d) => d.map((s) => (s.code === code ? { ...s, ...patch } : s)))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await fetch("/api/admin/shifts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shifts: draft }),
    })
    setBusy(false)
    if (!res.ok) return toast.error((await res.json()).error ?? "Gagal menyimpan")
    toast.success("Jam shift disimpan")
    onDone()
  }

  return (
    <form onSubmit={save}>
      <div className="space-y-2">
        {draft.map((s) => (
          <div key={s.code} className="grid grid-cols-[2.75rem_1fr] items-center gap-2 rounded-lg border p-2 sm:grid-cols-[2.75rem_1fr_7.5rem_7.5rem]">
            <span className="row-span-2 flex size-10 items-center justify-center rounded-md bg-muted text-sm font-semibold sm:row-span-1">
              {s.code}
            </span>
            <Input aria-label={`Nama shift ${s.code}`} value={s.name} maxLength={30} onChange={(e) => update(s.code, { name: e.target.value })} />
            <div className="col-start-2 grid grid-cols-2 gap-2 sm:col-start-auto sm:contents">
              <Input aria-label={`Mulai ${s.code}`} type="time" value={s.start} onChange={(e) => update(s.code, { start: e.target.value })} />
              <Input aria-label={`Selesai ${s.code}`} type="time" value={s.end} onChange={(e) => update(s.code, { end: e.target.value })} />
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Format: nama, jam mulai, jam selesai. Untuk jam 24.00 isi 00:00.</p>
      </div>
      <DialogActions>
        <Button type="submit" disabled={busy}>
          {busy && <Spinner />} Simpan
        </Button>
      </DialogActions>
    </form>
  )
}

function RemarkInput({
  userId,
  month,
  initial,
  onSaved,
}: {
  userId: string
  month: string
  initial: string
  onSaved: () => void
}) {
  const [value, setValue] = useState(initial)
  async function save() {
    if (value.trim() === initial) return
    const res = await fetch("/api/admin/remark", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, month, remark: value }),
    })
    if (!res.ok) return toast.error("Gagal menyimpan remark")
    onSaved()
  }
  return (
    <input
      value={value}
      maxLength={200}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      placeholder="—"
      className="w-full bg-transparent px-2 py-1 text-xs outline-none focus:bg-muted"
    />
  )
}

function cellClass(cell: ScheduleCell) {
  const absent = cell.code === "OFF" || cell.code === "IZIN" || cell.code === "SAKIT"
  return cn(
    absent && "font-semibold text-red-600",
    cell.code === "IZIN" && "bg-amber-50 dark:bg-amber-900/20",
    cell.code === "SAKIT" && "bg-sky-50 dark:bg-sky-900/20",
    cell.code === PRESENT_MARK && "text-emerald-600",
    cell.recap.edited && "italic"
  )
}

export function AdminSchedule() {
  const { users, attendance, leaves, overrides, remarks, shifts, reload: onChanged } = useAdminData()
  const [month, setMonth] = useState(() => currentMonthKey())
  const [title, setTitle] = useState("Team Schedule")
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<EditTarget | null>(null)
  const [shiftOpen, setShiftOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  const schedule = useMemo(() => {
    const q = query.trim().toLowerCase()
    return buildSchedule({
      month,
      users: q ? users.filter((u) => u.name.toLowerCase().includes(q) || u.department.toLowerCase().includes(q)) : users,
      attendance,
      leaves,
      overrides,
      remarks,
      shifts,
    })
  }, [month, query, users, attendance, leaves, overrides, remarks, shifts])

  const totalCols = 1 + schedule.dates.length + 5

  async function exportExcel() {
    setExporting(true)
    try {
      const { exportScheduleExcel } = await import("@/lib/schedule-excel")
      await exportScheduleExcel(schedule, { title, shifts })
    } catch (e) {
      toast.error(`Gagal export: ${(e as Error).message}`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Jadwal Tim"
        description="Format Team Schedule bulanan per divisi."
        actions={
          <>
            <Button variant="outline" onClick={() => setShiftOpen(true)}>
              <Clock /> Jam Shift
            </Button>
            <Button onClick={exportExcel} disabled={exporting}>
              {exporting ? <Spinner /> : <Download />} Export Excel
            </Button>
          </>
        }
      />
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <ButtonGroup>
            <Button variant="outline" size="icon" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Bulan sebelumnya">
              <ChevronLeft />
            </Button>
            <Input
              aria-label="Bulan"
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="w-40"
            />
            <Button variant="outline" size="icon" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Bulan berikutnya">
              <ChevronRight />
            </Button>
          </ButtonGroup>
          <Button variant="ghost" onClick={() => setMonth(currentMonthKey())}>
            Bulan ini
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="min-w-48 flex-1">
            <InputGroupInput placeholder="Cari nama atau divisi…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>
          <Input
            aria-label="Judul laporan"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full sm:w-48"
            placeholder="Judul laporan"
          />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            <b className="text-emerald-600">{PRESENT_MARK}</b> = Presensi
          </span>
          {shifts.map((s) => (
            <span key={s.code}>
              <b className="text-foreground">{s.code}</b> = {s.name} ({fmtTime(s.start)} – {fmtTime(s.end)})
            </span>
          ))}
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardContent>
        <p className="mb-2 text-center font-semibold">
          {title} - {monthLabel(month)}
        </p>
        <div className="max-h-[70vh] overflow-auto rounded-md border">
          <table className="w-max border-collapse text-xs">
            <thead className="sticky top-0 z-20">
              <tr>
                <th rowSpan={2} className="sticky left-0 z-30 min-w-52 border bg-[#92d050] px-2 text-sm">
                  Nama
                </th>
                <th colSpan={schedule.dates.length} className="border bg-[#92d050] py-1 text-sm">
                  Tanggal
                </th>
                <th rowSpan={2} className="min-w-40 border bg-background px-2">
                  Remark
                </th>
                <th rowSpan={2} className="w-12 border bg-background px-1">
                  Off
                </th>
                <th rowSpan={2} className="w-12 border bg-background px-1">
                  Izin
                </th>
                <th rowSpan={2} className="w-12 border bg-background px-1">
                  Sakit
                </th>
                <th rowSpan={2} className="w-14 border bg-red-600 px-1 text-white">
                  Total Absen
                </th>
              </tr>
              <tr>
                {schedule.dates.map((d) => (
                  <th
                    key={d}
                    className={cn(
                      "w-11 min-w-11 border py-1 font-semibold",
                      isSunday(d) ? "bg-red-600 text-white" : "bg-[#92d050]"
                    )}
                  >
                    {Number(d.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {schedule.groups.length === 0 && (
                <tr>
                  <td colSpan={totalCols} className="py-8 text-center text-muted-foreground">
                    Tidak ada karyawan.
                  </td>
                </tr>
              )}
              {schedule.groups.map((g) => [
                <tr key={`g-${g.department}`}>
                  <td className="sticky left-0 z-10 border bg-[#ffc000] px-2 py-1 text-sm font-semibold text-black">
                    {g.department}
                  </td>
                  <td colSpan={totalCols - 1} className="border-y bg-muted/30" />
                </tr>,
                ...g.rows.map((row) => (
                  <tr key={row.user.id} className="hover:bg-muted/40">
                    <td className="sticky left-0 z-10 border bg-background px-2 py-1 text-sm whitespace-nowrap">
                      {row.user.name}
                      {row.user.hasShift && (
                        <span className="ml-1.5 rounded bg-muted px-1 text-[10px] text-muted-foreground">shift</span>
                      )}
                    </td>
                    {schedule.dates.map((d) => {
                      const cell = row.cells[d]
                      return (
                        <td
                          key={d}
                          onClick={() =>
                            setEditing({
                              userId: row.user.id,
                              name: row.user.name,
                              date: d,
                              cell: cell.recap,
                              hasShift: row.user.hasShift,
                            })
                          }
                          title={[
                            cell.recap.in || cell.recap.out
                              ? `Jam: ${cell.recap.in ?? "–"} – ${cell.recap.out ?? "–"}`
                              : null,
                            cell.autoShift ? "Shift ditebak dari jam absen" : null,
                            cell.recap.edited ? `Dikoreksi admin${cell.recap.note ? `: ${cell.recap.note}` : ""}` : null,
                            "Klik untuk edit",
                          ]
                            .filter(Boolean)
                            .join("\n")}
                          className={cn(
                            "relative cursor-pointer border px-1 py-1 text-center hover:outline-2 hover:-outline-offset-2 hover:outline-primary",
                            cellClass(cell)
                          )}
                        >
                          {cell.code}
                          {cell.recap.edited && (
                            <span className="absolute top-0 right-0 size-0 border-t-[6px] border-l-[6px] border-t-violet-500 border-l-transparent" />
                          )}
                        </td>
                      )
                    })}
                    <td className="border p-0">
                      <RemarkInput
                        key={`${row.user.id}|${month}|${row.remark}`}
                        userId={row.user.id}
                        month={month}
                        initial={row.remark}
                        onSaved={onChanged}
                      />
                    </td>
                    <td className="border px-2 text-right tabular-nums">{row.counts.off}</td>
                    <td className="border px-2 text-right tabular-nums">{row.counts.izin}</td>
                    <td className="border px-2 text-right tabular-nums">{row.counts.sakit}</td>
                    <td className="border px-2 text-right font-semibold text-red-600 tabular-nums">
                      {row.counts.total}
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Klik sel untuk mengedit. Shift karyawan ditebak otomatis dari jam absen (bisa diganti admin). Divisi & status
          shift karyawan diatur di menu Karyawan. Tanggal yang belum lewat dibiarkan kosong.
        </p>
      </CardContent>

    </Card>
      <EditCellDialog target={editing} shifts={shifts} onClose={() => setEditing(null)} onSaved={onChanged} />
      <ShiftSettingsDialog open={shiftOpen} onOpenChange={setShiftOpen} shifts={shifts} onSaved={onChanged} />
    </>
  )
}
