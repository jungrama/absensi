"use client"

import { formatCoord, formatDateTime } from "./format"

const TILE = 256
const ZOOM = 17

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save()
  ctx.fillStyle = "#ef4444"
  ctx.strokeStyle = "#fff"
  ctx.lineWidth = s * 0.15
  ctx.beginPath()
  ctx.arc(x, y - s, s * 0.7, Math.PI, 0)
  ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = "#fff"
  ctx.beginPath()
  ctx.arc(x, y - s, s * 0.28, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Render potongan peta OSM 256x256 dengan titik lokasi di tengah. */
export async function renderMap(lat: number, lng: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = TILE
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#e5e7eb"
  ctx.fillRect(0, 0, TILE, TILE)

  const n = 2 ** ZOOM
  const latRad = (lat * Math.PI) / 180
  const worldX = ((lng + 180) / 360) * n * TILE
  const worldY = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n * TILE
  const left = worldX - TILE / 2
  const top = worldY - TILE / 2

  const jobs: Promise<void>[] = []
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + TILE - 1) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + TILE - 1) / TILE); ty++) {
      jobs.push(
        loadImage(`/api/tile/${ZOOM}/${tx}/${ty}`)
          .then((img) => ctx.drawImage(img, tx * TILE - left, ty * TILE - top))
          .catch(() => {})
      )
    }
  }
  await Promise.all(jobs)
  drawPin(ctx, TILE / 2, TILE / 2, 18)
  ctx.font = "10px sans-serif"
  ctx.fillStyle = "rgba(0,0,0,.6)"
  ctx.fillText("© OpenStreetMap", 4, TILE - 4)
  return canvas
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ""
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = w
      if (lines.length === maxLines) break
    } else line = test
  }
  if (lines.length < maxLines && line) lines.push(line)
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…"
  }
  return lines
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export interface StampInfo {
  name: string
  type: string
  lat: number
  lng: number
  accuracy: number | null
  address: string
  time: Date
  map: HTMLCanvasElement | null
}

/**
 * Ambil frame dari video, tempel stempel ala MapCamera (peta + alamat + koordinat + waktu),
 * dan kembalikan sebagai JPEG blob.
 */
export async function captureWithStamp(video: HTMLVideoElement, info: StampInfo, mirror: boolean) {
  const maxW = 1280
  const scale = Math.min(1, maxW / video.videoWidth)
  const W = Math.round(video.videoWidth * scale)
  const H = Math.round(video.videoHeight * scale)
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")!

  ctx.save()
  if (mirror) {
    ctx.translate(W, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(video, 0, 0, W, H)
  ctx.restore()

  // Ukuran relatif terhadap sisi terpendek foto
  const unit = Math.min(W, H) / 100
  const pad = unit * 2.5
  const mapSize = unit * 26
  const panelH = mapSize
  const panelY = H - pad - panelH
  const panelX = pad + mapSize + pad * 0.6
  const panelW = W - panelX - pad

  if (info.map) {
    ctx.save()
    roundRect(ctx, pad, panelY, mapSize, mapSize, unit * 1.5)
    ctx.clip()
    ctx.drawImage(info.map, pad, panelY, mapSize, mapSize)
    ctx.restore()
    ctx.strokeStyle = "rgba(255,255,255,.9)"
    ctx.lineWidth = unit * 0.4
    roundRect(ctx, pad, panelY, mapSize, mapSize, unit * 1.5)
    ctx.stroke()
  }

  ctx.fillStyle = "rgba(0,0,0,.55)"
  roundRect(ctx, info.map ? panelX : pad, panelY, info.map ? panelW : W - pad * 2, panelH, unit * 1.5)
  ctx.fill()

  const tx = (info.map ? panelX : pad) + pad * 0.8
  const textW = (info.map ? panelW : W - pad * 2) - pad * 1.6
  let ty = panelY + pad * 0.8

  ctx.textBaseline = "top"
  ctx.fillStyle = "#fff"
  ctx.font = `bold ${unit * 3.6}px sans-serif`
  ctx.fillText(`${info.name} • ${info.type.toUpperCase()}`, tx, ty, textW)
  ty += unit * 5

  ctx.font = `${unit * 2.7}px sans-serif`
  const lines = wrapText(ctx, info.address || "Alamat tidak tersedia", textW, 3)
  for (const l of lines) {
    ctx.fillText(l, tx, ty)
    ty += unit * 3.4
  }

  ty = panelY + panelH - pad * 0.8 - unit * 2.7 * 2 - unit * 1
  ctx.fillStyle = "rgba(255,255,255,.85)"
  const acc = info.accuracy != null ? `  (±${Math.round(info.accuracy)} m)` : ""
  ctx.fillText(formatCoord(info.lat, info.lng) + acc, tx, ty, textW)
  ty += unit * 3.6
  ctx.fillText(formatDateTime(info.time), tx, ty, textW)

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal membuat foto"))), "image/jpeg", 0.85)
  )
}
