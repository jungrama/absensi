"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { Download, Loader2, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  addDays,
  buildRecap,
  currentMonth,
  currentWeek,
  dateHeader,
  datesBetween,
  isSunday,
  periodLabel,
  weekdayLabel,
} from "@/lib/recap"
import type { Attendance, User } from "@/lib/types"
import { cn } from "@/lib/utils"

const MAX_DAYS = 62

export function AdminRecap({ users, attendance }: { users: User[]; attendance: Attendance[] }) {
  const [range, setRange] = useState(() => currentWeek())
  const [title, setTitle] = useState("Presensi")
  const [query, setQuery] = useState("")
  const [exporting, setExporting] = useState(false)

  const valid = range.start <= range.end && datesBetween(range.start, range.end).length <= MAX_DAYS

  const recap = useMemo(() => {
    if (!valid) return null
    const q = query.trim().toLowerCase()
    const filteredUsers = q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users
    return buildRecap(filteredUsers, attendance, range.start, range.end)
  }, [users, attendance, range, query, valid])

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
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="start">Dari</Label>
            <Input
              id="start"
              type="date"
              value={range.start}
              onChange={(e) => e.target.value && setRange((r) => ({ ...r, start: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="end">Sampai</Label>
            <Input
              id="end"
              type="date"
              value={range.end}
              onChange={(e) => e.target.value && setRange((r) => ({ ...r, end: e.target.value }))}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button variant="outline" onClick={() => shift(-span)} aria-label="Periode sebelumnya">
              ‹
            </Button>
            <Button variant="outline" onClick={() => setRange(currentWeek())}>
              Minggu ini
            </Button>
            <Button variant="outline" onClick={() => setRange(currentMonth())}>
              Bulan ini
            </Button>
            <Button variant="outline" onClick={() => shift(span)} aria-label="Periode berikutnya">
              ›
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative min-w-48 flex-1">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari nama karyawan…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="title">Judul</Label>
            <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-48" />
          </div>
          <Button onClick={exportExcel} disabled={!recap || exporting}>
            {exporting ? <Loader2 className="animate-spin" /> : <Download />} Export Excel
          </Button>
        </div>
        {!valid && (
          <p className="text-sm text-destructive">
            Rentang tanggal tidak valid (tanggal awal harus sebelum akhir, maksimal {MAX_DAYS} hari).
          </p>
        )}
      </CardHeader>

      {recap && (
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
                    <td colSpan={2 + recap.dates.length * 2} className="py-8 text-center text-muted-foreground">
                      Tidak ada karyawan.
                    </td>
                  </tr>
                )}
                {recap.rows.map((row) => (
                  <tr key={row.userId} className="hover:bg-muted/50">
                    <td className="sticky left-0 z-10 border bg-background px-2 text-center">{row.no}</td>
                    <td className="sticky left-10 z-10 border bg-background px-2 whitespace-nowrap">{row.name}</td>
                    {recap.dates.flatMap((d) => {
                      const cell = row.cells[d]
                      if (!cell?.in && !cell?.out) {
                        return [
                          <td key={d} colSpan={2} className="border px-2 py-1 text-center text-red-600">
                            OFF
                          </td>,
                        ]
                      }
                      return [
                        <td key={d + "in"} className="border px-3 py-1 text-center tabular-nums">
                          {cell.in ?? ""}
                        </td>,
                        <td key={d + "out"} className="border px-3 py-1 text-center tabular-nums">
                          {cell.out ?? ""}
                        </td>,
                      ]
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Check in = absen masuk pertama di hari itu. Check out = absen pulang terakhir; untuk shift malam, pulang
            ≤ 20 jam setelah masuk dicatat di tanggal masuk.
          </p>
        </CardContent>
      )}
    </Card>
  )
}
