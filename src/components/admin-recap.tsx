"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { id as localeId } from "date-fns/locale"
import { CalendarRange, ChevronLeft, ChevronRight, Download, Search } from "lucide-react"
import { useAdminData } from "@/components/admin-data"
import { PageHeader } from "@/components/admin-shell"
import { EditCellDialog, type EditTarget } from "@/components/edit-cell-dialog"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { Calendar } from "@/components/ui/calendar"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import {
  addDays,
  buildRecap,
  currentMonth,
  currentWeek,
  dateHeader,
  dateKey,
  datesBetween,
  isSunday,
  parseDateKey,
  periodLabel,
  STATUS_LABEL,
  weekdayLabel,
  type RecapCell,
} from "@/lib/recap"
import { cn } from "@/lib/utils"

const MAX_DAYS = 62

const STATUS_CLASS: Record<Exclude<RecapCell["status"], "hadir">, string> = {
  off: "text-red-600",
  izin: "bg-amber-100 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  sakit: "bg-sky-100 font-semibold text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
}

const shortDate = (k: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(parseDateKey(k))

function RangePicker({ range, onChange }: { range: { start: string; end: string }; onChange: (r: { start: string; end: string }) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<{ from?: Date; to?: Date } | undefined>()
  const selected = draft ?? { from: parseDateKey(range.start), to: parseDateKey(range.end) }
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        setDraft(undefined)
      }}
    >
      <PopoverTrigger render={<Button variant="outline" className="justify-start font-normal" />}>
        <CalendarRange className="text-muted-foreground" />
        {shortDate(range.start)} – {shortDate(range.end)}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          locale={localeId}
          numberOfMonths={2}
          defaultMonth={selected.from}
          selected={selected as { from: Date; to?: Date }}
          onSelect={(r) => {
            setDraft(r ?? undefined)
            if (r?.from && r.to && r.from.getTime() !== r.to.getTime()) {
              onChange({ start: dateKey(r.from), end: dateKey(r.to) })
              setOpen(false)
              setDraft(undefined)
            }
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

export function AdminRecap() {
  const { users, attendance, leaves, overrides, shifts, reload: onChanged } = useAdminData()
  const [editing, setEditing] = useState<EditTarget | null>(null)
  const [range, setRange] = useState(() => currentWeek())
  const [title, setTitle] = useState("Presensi")
  const [query, setQuery] = useState("")
  const [exporting, setExporting] = useState(false)

  const valid = range.start <= range.end && datesBetween(range.start, range.end).length <= MAX_DAYS

  const recap = useMemo(() => {
    if (!valid) return null
    const q = query.trim().toLowerCase()
    const filteredUsers = q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users
    return buildRecap(filteredUsers, attendance, range.start, range.end, { leaves, overrides })
  }, [users, attendance, leaves, overrides, range, query, valid])

  const shiftUsers = useMemo(() => new Set(users.filter((u) => u.hasShift).map((u) => u.id)), [users])
  const shift = (days: number) => setRange((r) => ({ start: addDays(r.start, days), end: addDays(r.end, days) }))
  const span = datesBetween(range.start, range.end).length

  async function exportExcel() {
    if (!recap) return
    setExporting(true)
    try {
      const { exportRecapExcel } = await import("@/lib/recap-excel")
      await exportRecapExcel(recap, { title, ...range })
    } catch (e) {
      toast.error(`Gagal export: ${(e as Error).message}`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Rekap Absensi"
        description="Jam masuk & pulang per hari. Klik sel untuk mengoreksi."
        actions={
          <Button onClick={exportExcel} disabled={!recap || exporting}>
            {exporting ? <Spinner /> : <Download />} Export Excel
          </Button>
        }
      />
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <RangePicker range={range} onChange={setRange} />
          <ButtonGroup>
            <Button variant="outline" size="icon" onClick={() => shift(-span)} aria-label="Periode sebelumnya">
              <ChevronLeft />
            </Button>
            <Button variant="outline" onClick={() => setRange(currentWeek())}>
              Minggu ini
            </Button>
            <Button variant="outline" onClick={() => setRange(currentMonth())}>
              Bulan ini
            </Button>
            <Button variant="outline" size="icon" onClick={() => shift(span)} aria-label="Periode berikutnya">
              <ChevronRight />
            </Button>
          </ButtonGroup>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="min-w-48 flex-1">
            <InputGroupInput placeholder="Cari nama karyawan…" value={query} onChange={(e) => setQuery(e.target.value)} />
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
        {!valid && (
          <p className="text-sm text-destructive">
            Rentang tanggal tidak valid (tanggal awal harus sebelum akhir, maksimal {MAX_DAYS} hari).
          </p>
        )}
      </CardContent>
    </Card>

      {recap && (
        <Card>
        <CardContent>
          <div className="mb-3 text-center">
            <p className="font-semibold uppercase">{title}</p>
            <p className="text-sm font-semibold">{periodLabel(range.start, range.end)}</p>
          </div>
          <div className="max-h-[70vh] overflow-auto rounded-md border">
            <table className="w-max border-collapse text-sm">
              <thead className="sticky top-0 z-20">
                <tr>
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-30 w-10 border bg-[#4a86e8] px-2 text-white"
                  >
                    No
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky left-10 z-30 min-w-44 border bg-[#4a86e8] px-2 text-left text-white"
                  >
                    Nama Karyawan
                  </th>
                  {recap.dates.map((d) => (
                    <th
                      key={d}
                      colSpan={2}
                      title={weekdayLabel(d)}
                      className={cn(
                        "border px-2 py-1 font-semibold whitespace-nowrap text-white",
                        isSunday(d) ? "bg-red-600" : "bg-[#4a86e8]"
                      )}
                    >
                      {dateHeader(d)}
                    </th>
                  ))}
                </tr>
                <tr>
                  {recap.dates.flatMap((d) =>
                    ["Check In", "Check Out"].map((label) => (
                      <th
                        key={d + label}
                        className={cn(
                          "border px-2 py-1 text-xs font-semibold whitespace-nowrap text-white",
                          isSunday(d) ? "bg-red-600" : "bg-[#4a86e8]"
                        )}
                      >
                        {label}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {recap.rows.length === 0 && (
                  <tr>
                    <td colSpan={2 + recap.dates.length * 2}>
                      <Empty>
                        <EmptyHeader>
                          <EmptyTitle>Tidak ada karyawan</EmptyTitle>
                          <EmptyDescription>Coba ubah kata kunci pencarian.</EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    </td>
                  </tr>
                )}
                {recap.rows.map((row) => (
                  <tr key={row.userId} className="hover:bg-muted/50">
                    <td className="sticky left-0 z-10 border bg-background px-2 text-center">{row.no}</td>
                    <td className="sticky left-10 z-10 border bg-background px-2 whitespace-nowrap">{row.name}</td>
                    {recap.dates.flatMap((d) => {
                      const cell = row.cells[d]
                      const open = () =>
                        setEditing({ userId: row.userId, name: row.name, date: d, cell, hasShift: shiftUsers.has(row.userId) })
                      const base = cn(
                        "relative cursor-pointer border px-3 py-1 text-center tabular-nums hover:outline-2 hover:-outline-offset-2 hover:outline-primary",
                        cell.edited && "italic"
                      )
                      const title = cell.edited
                        ? `Dikoreksi admin${cell.note ? `: ${cell.note}` : ""} — klik untuk edit`
                        : "Klik untuk edit"
                      const mark = cell.edited && (
                        <span className="absolute top-0 right-0 size-0 border-t-[7px] border-l-[7px] border-t-violet-500 border-l-transparent" />
                      )
                      if (cell.status !== "hadir") {
                        return [
                          <td key={d} colSpan={2} title={title} onClick={open} className={cn(base, STATUS_CLASS[cell.status])}>
                            {STATUS_LABEL[cell.status]}
                            {mark}
                          </td>,
                        ]
                      }
                      if (!cell.in && !cell.out) {
                        return [
                          <td key={d} colSpan={2} title={title} onClick={open} className={base}>
                            {cell.shift ?? "Hadir"}
                            {mark}
                          </td>,
                        ]
                      }
                      return [
                        <td key={d + "in"} title={title} onClick={open} className={base}>
                          {cell.in ?? ""}
                        </td>,
                        <td key={d + "out"} title={title} onClick={open} className={base}>
                          {cell.out ?? ""}
                          {mark}
                        </td>,
                      ]
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>Klik sel untuk mengedit.</span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-3 rounded-sm bg-amber-100 ring-1 ring-amber-300" /> Izin
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-3 rounded-sm bg-sky-100 ring-1 ring-sky-300" /> Sakit
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-0 border-t-[7px] border-l-[7px] border-t-violet-500 border-l-transparent" />
              Dikoreksi admin
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Check in = absen masuk pertama di hari itu. Check out = absen pulang terakhir; untuk shift malam, pulang
            ≤ 20 jam setelah masuk dicatat di tanggal masuk. Izin/sakit tampil kalau pengajuannya disetujui.
          </p>
        </CardContent>
        </Card>
      )}
      <EditCellDialog target={editing} shifts={shifts} onClose={() => setEditing(null)} onSaved={onChanged} />
    </>
  )
}
