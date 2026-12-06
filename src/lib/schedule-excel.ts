import { isSunday } from "./recap"
import { monthLabel, type Schedule } from "./schedule"
import type { ShiftDef } from "./types"

const YELLOW = "FFFFD966"
const GREEN = "FF92D050"
const ORANGE = "FFFFC000"
const RED = "FFFF0000"
const WHITE = "FFFFFFFF"

/** Export jadwal tim bulanan ke .xlsx dengan format ala "Team Schedule". */
export async function exportScheduleExcel(schedule: Schedule, opts: { title: string; shifts: ShiftDef[] }) {
  const ExcelJS = (await import("exceljs")).default
  const wb = new ExcelJS.Workbook()
  wb.created = new Date()
  const ws = wb.addWorksheet(monthLabel(schedule.month), { views: [{ state: "frozen", xSplit: 1, ySplit: 4 }] })

  const nDays = schedule.dates.length
  const firstDay = 2
  const lastDay = firstDay + nDays - 1
  const cRemark = lastDay + 1
  const cOff = lastDay + 2
  const cIzin = lastDay + 3
  const cSakit = lastDay + 4
  const cTotal = lastDay + 5

  const thin = { style: "thin" as const, color: { argb: "FF000000" } }
  const border = { top: thin, left: thin, bottom: thin, right: thin }
  const center = { horizontal: "center" as const, vertical: "middle" as const, wrapText: true }
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } })

  ws.getColumn(1).width = 32
  for (let c = firstDay; c <= lastDay; c++) ws.getColumn(c).width = 6.5
  ws.getColumn(cRemark).width = 22
  for (const c of [cOff, cIzin, cSakit, cTotal]) ws.getColumn(c).width = 8

  // Judul
  ws.mergeCells(1, 1, 1, lastDay)
  ws.mergeCells(2, 1, 2, lastDay)
  Object.assign(ws.getCell(1, 1), {
    value: `${opts.title} - ${monthLabel(schedule.month)}`,
    alignment: center,
    font: { bold: true, size: 14 },
    fill: fill(YELLOW),
  })
  ws.getCell(2, 1).fill = fill(YELLOW)

  // Header
  ws.mergeCells(3, 1, 4, 1)
  Object.assign(ws.getCell(3, 1), { value: "Nama", alignment: center, font: { bold: true }, fill: fill(GREEN), border })
  ws.mergeCells(3, firstDay, 3, lastDay)
  Object.assign(ws.getCell(3, firstDay), {
    value: "Tanggal",
    alignment: center,
    font: { bold: true },
    fill: fill(GREEN),
    border,
  })
  schedule.dates.forEach((d, i) => {
    const sunday = isSunday(d)
    Object.assign(ws.getCell(4, firstDay + i), {
      value: Number(d.slice(8)),
      alignment: center,
      font: { bold: true, color: { argb: sunday ? WHITE : "FF000000" } },
      fill: fill(sunday ? RED : GREEN),
      border,
    })
  })
  for (const [col, label, color] of [
    [cRemark, "Remark", null],
    [cOff, "Off", null],
    [cIzin, "Izin", null],
    [cSakit, "Sakit", null],
    [cTotal, "Total Absen", RED],
  ] as const) {
    ws.mergeCells(3, col, 4, col)
    Object.assign(ws.getCell(3, col), {
      value: label,
      alignment: center,
      font: { bold: true, color: { argb: color ? WHITE : "FF000000" } },
      ...(color ? { fill: fill(color) } : {}),
    })
  }
  ws.getRow(3).height = 22
  ws.getRow(4).height = 22

  // Data per divisi
  let r = 5
  for (const group of schedule.groups) {
    Object.assign(ws.getCell(r, 1), { value: group.department, font: { bold: true }, fill: fill(ORANGE) })
    r++
    for (const row of group.rows) {
      Object.assign(ws.getCell(r, 1), { value: row.user.name, border })
      schedule.dates.forEach((d, i) => {
        const cell = row.cells[d]
        const absent = cell.code === "OFF" || cell.code === "IZIN" || cell.code === "SAKIT"
        const excelCell = ws.getCell(r, firstDay + i)
        Object.assign(excelCell, {
          value: cell.code,
          alignment: { horizontal: cell.code === "✓" ? "center" : "left", vertical: "middle" },
          font: absent ? { bold: true, color: { argb: RED } } : {},
          border,
        })
        if (cell.recap.edited && cell.recap.note) excelCell.note = cell.recap.note
      })
      ws.getCell(r, cRemark).value = row.remark
      ws.getCell(r, cOff).value = row.counts.off
      ws.getCell(r, cIzin).value = row.counts.izin
      ws.getCell(r, cSakit).value = row.counts.sakit
      Object.assign(ws.getCell(r, cTotal), {
        value: row.counts.total,
        font: { bold: true, color: { argb: RED } },
      })
      for (const c of [cOff, cIzin, cSakit, cTotal]) ws.getCell(r, c).alignment = { horizontal: "right" }
      r++
    }
    r++ // baris kosong antar divisi
  }

  // Keterangan shift
  r++
  ws.getCell(r, 1).value = "Keterangan:"
  ws.getCell(r, 1).font = { bold: true }
  r++
  ws.getCell(r++, 1).value = "✓ = Presensi (karyawan non-shift)"
  for (const s of opts.shifts) {
    ws.getCell(r++, 1).value = `${s.code} = ${s.name} (${s.start.replace(":", ".")} - ${s.end === "00:00" ? "24.00" : s.end.replace(":", ".")})`
  }

  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `jadwal-tim_${schedule.month}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
