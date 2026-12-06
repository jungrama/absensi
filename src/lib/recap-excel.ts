import { dateHeader, isSunday, periodLabel, STATUS_LABEL, type Recap } from "./recap"

const RED = "FFFF0000"
const BLUE = "FF4A86E8"
const WHITE = "FFFFFFFF"
const STATUS_STYLE = {
  off: { font: RED, fill: null },
  izin: { font: "FF7F6000", fill: "FFFFF2CC" },
  sakit: { font: "FF1C4587", fill: "FFCFE2F3" },
} as const

/** Buat file .xlsx dengan format rekap ala spreadsheet presensi, lalu download. */
export async function exportRecapExcel(recap: Recap, opts: { title: string; start: string; end: string }) {
  const ExcelJS = (await import("exceljs")).default
  const wb = new ExcelJS.Workbook()
  wb.created = new Date()
  const ws = wb.addWorksheet("Rekap", { views: [{ state: "frozen", xSplit: 2, ySplit: 4 }] })

  const lastCol = 2 + recap.dates.length * 2
  const thin = { style: "thin" as const, color: { argb: "FF999999" } }
  const border = { top: thin, left: thin, bottom: thin, right: thin }
  const center = { horizontal: "center" as const, vertical: "middle" as const }
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } })

  ws.getColumn(1).width = 5
  ws.getColumn(2).width = 28
  for (let c = 3; c <= lastCol; c++) ws.getColumn(c).width = 11

  // Judul
  ws.mergeCells(1, 3, 1, lastCol)
  ws.mergeCells(2, 3, 2, lastCol)
  Object.assign(ws.getCell(1, 3), { value: opts.title.toUpperCase(), alignment: center, font: { bold: true, size: 14 } })
  Object.assign(ws.getCell(2, 3), {
    value: periodLabel(opts.start, opts.end),
    alignment: center,
    font: { bold: true, size: 12 },
  })

  // Header No / Nama
  ws.mergeCells(3, 1, 4, 1)
  ws.mergeCells(3, 2, 4, 2)
  for (const [col, text] of [
    [1, "No"],
    [2, "Nama Karyawan"],
  ] as const) {
    Object.assign(ws.getCell(3, col), { value: text, alignment: center, font: { bold: true }, fill: fill(BLUE), border })
    ws.getCell(4, col).border = border
  }

  // Header tanggal
  recap.dates.forEach((d, i) => {
    const col = 3 + i * 2
    const color = isSunday(d) ? RED : BLUE
    ws.mergeCells(3, col, 3, col + 1)
    Object.assign(ws.getCell(3, col), {
      value: dateHeader(d),
      alignment: center,
      font: { bold: true, color: { argb: WHITE } },
      fill: fill(color),
      border,
    })
    ;(["Check In", "Check Out"] as const).forEach((label, j) => {
      Object.assign(ws.getCell(4, col + j), {
        value: label,
        alignment: center,
        font: { bold: true, color: { argb: WHITE } },
        fill: fill(color),
        border,
      })
    })
  })
  ws.getRow(3).height = 20
  ws.getRow(4).height = 20

  // Data
  recap.rows.forEach((row, r) => {
    const excelRow = 5 + r
    Object.assign(ws.getCell(excelRow, 1), { value: row.no, alignment: center, border })
    Object.assign(ws.getCell(excelRow, 2), { value: row.name, border })
    recap.dates.forEach((d, i) => {
      const col = 3 + i * 2
      const cell = row.cells[d]
      const first = ws.getCell(excelRow, col)
      if (cell.status !== "hadir") {
        const style = STATUS_STYLE[cell.status]
        ws.mergeCells(excelRow, col, excelRow, col + 1)
        Object.assign(first, {
          value: STATUS_LABEL[cell.status],
          alignment: center,
          font: { bold: cell.status !== "off", color: { argb: style.font } },
          border,
          ...(style.fill ? { fill: fill(style.fill) } : {}),
        })
      } else if (!cell.in && !cell.out) {
        ws.mergeCells(excelRow, col, excelRow, col + 1)
        Object.assign(first, { value: cell.shift ?? "Hadir", alignment: center, border })
      } else {
        Object.assign(first, { value: cell.in ?? "", alignment: center, border })
        Object.assign(ws.getCell(excelRow, col + 1), { value: cell.out ?? "", alignment: center, border })
      }
      if (cell.edited) first.note = `Dikoreksi admin${cell.note ? `: ${cell.note}` : ""}`
    })
  })

  const buf = await wb.xlsx.writeBuffer()
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `rekap-absensi_${opts.start}_${opts.end}.xlsx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
