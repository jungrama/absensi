"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Camera, Loader2, MapPin, RefreshCw, RotateCcw, Send, SwitchCamera, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { captureWithStamp, renderMap } from "@/lib/stamp"
import { formatCoord, formatDateTime } from "@/lib/format"
import type { AttendanceType } from "@/lib/types"
import { cn } from "@/lib/utils"

interface Position {
  lat: number
  lng: number
  accuracy: number | null
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms))])
}

function distanceM(a: Position, b: Position) {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function CameraCapture({
  user,
  initialType = "masuk",
  onClose,
  onSaved,
}: {
  user: { name: string }
  initialType?: AttendanceType
  onClose: () => void
  onSaved: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cameraSupported = !!navigator.mediaDevices?.getUserMedia
  const geoSupported = !!navigator.geolocation
  const [facing, setFacing] = useState<"user" | "environment">("user")
  const [cameraErrorState, setCameraError] = useState<string | null>(null)
  const cameraError = cameraSupported
    ? cameraErrorState
    : "Browser tidak mendukung kamera. Pastikan membuka lewat HTTPS atau localhost."
  const [cameraReady, setCameraReady] = useState(false)

  const [pos, setPos] = useState<Position | null>(null)
  const [geoErrorState, setGeoError] = useState<string | null>(null)
  const geoError = geoSupported ? geoErrorState : "Browser tidak mendukung GPS."
  const [address, setAddress] = useState("")
  const [map, setMap] = useState<HTMLCanvasElement | null>(null)
  const lastGeocoded = useRef<Position | null>(null)
  const mapUrl = useMemo(() => map?.toDataURL(), [map])

  const [now, setNow] = useState(() => new Date())
  const [type, setType] = useState<AttendanceType>(initialType)
  const [shot, setShot] = useState<{ blob: Blob; url: string; pos: Position; address: string } | null>(null)
  const [busy, setBusy] = useState(false)

  // Kamera
  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    if (!cameraSupported) return
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        stream = s
        setCameraError(null)
        if (videoRef.current) {
          videoRef.current.srcObject = s
          videoRef.current.play().catch(() => {})
        }
      })
      .catch((e: Error) => setCameraError(`Tidak bisa mengakses kamera: ${e.message}`))
    return () => {
      cancelled = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [facing, cameraSupported])

  // Lokasi (live)
  useEffect(() => {
    if (!geoSupported) return
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGeoError(null)
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? null })
      },
      (e) => setGeoError(`Tidak bisa mengambil lokasi: ${e.message}`),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [geoSupported])

  // Alamat + peta: update kalau berpindah > 25 m.
  // GPS di HP mengirim posisi baru tiap beberapa detik, jadi request TIDAK dibatalkan saat pos berubah;
  // hasil hanya diabaikan kalau sudah ada request yang lebih baru.
  const geoRequest = useRef(0)
  useEffect(() => {
    if (!pos) return
    if (lastGeocoded.current && distanceM(lastGeocoded.current, pos) < 25) return
    lastGeocoded.current = pos
    const id = ++geoRequest.current
    fetch(`/api/geocode?lat=${pos.lat}&lng=${pos.lng}`)
      .then((r) => r.json())
      .then((d: { address?: string }) => {
        if (geoRequest.current !== id) return
        if (d.address) setAddress(d.address)
        else lastGeocoded.current = null // gagal → coba lagi di update posisi berikutnya
      })
      .catch(() => {
        if (geoRequest.current === id) lastGeocoded.current = null
      })
    renderMap(pos.lat, pos.lng).then((c) => {
      if (geoRequest.current === id) setMap(c)
    })
  }, [pos])

  // Jam
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => () => {
    if (shot) URL.revokeObjectURL(shot.url)
  }, [shot])

  const capture = useCallback(async () => {
    const video = videoRef.current
    if (!video || !pos || !video.videoWidth) return
    setBusy(true)
    try {
      // Kalau alamat/peta belum siap, ambil dulu (maks ~6 detik) supaya stempel lengkap.
      const [addr, mapCanvas] = await Promise.all([
        address ||
          withTimeout(
            fetch(`/api/geocode?lat=${pos.lat}&lng=${pos.lng}`)
              .then((r) => r.json())
              .then((d: { address?: string }) => d.address ?? ""),
            6000,
            ""
          ),
        map ?? withTimeout(renderMap(pos.lat, pos.lng), 6000, null),
      ])
      if (addr && !address) setAddress(addr)
      if (mapCanvas && !map) setMap(mapCanvas)
      const blob = await captureWithStamp(
        video,
        {
          name: user.name,
          type,
          lat: pos.lat,
          lng: pos.lng,
          accuracy: pos.accuracy,
          address: addr,
          time: new Date(),
          map: mapCanvas,
        },
        facing === "user"
      )
      setShot({ blob, url: URL.createObjectURL(blob), pos, address: addr })
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }, [pos, user.name, type, address, map, facing])

  const submit = useCallback(async () => {
    if (!shot) return
    setBusy(true)
    try {
      const fd = new FormData()
      fd.set("type", type)
      fd.set("lat", String(shot.pos.lat))
      fd.set("lng", String(shot.pos.lng))
      if (shot.pos.accuracy != null) fd.set("accuracy", String(shot.pos.accuracy))
      fd.set("address", shot.address)
      fd.set("photo", shot.blob, "absen.jpg")
      const res = await fetch("/api/attendance", { method: "POST", body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan absensi")
      toast.success(`Absen ${type} berhasil disimpan`)
      onSaved()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }, [shot, type, onSaved])

  return (
    <div className="fixed inset-0 z-50 flex h-dvh flex-col bg-black text-white">
      <div className="flex items-center justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" onClick={onClose}>
          <X />
        </Button>
        <div className="flex rounded-full bg-white/10 p-1 text-sm">
          {(["masuk", "pulang"] as const).map((t) => (
            <button
              key={t}
              disabled={!!shot}
              onClick={() => setType(t)}
              className={cn(
                "rounded-full px-4 py-1 capitalize transition",
                type === t ? "bg-white text-black" : "text-white/80"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/10 hover:text-white"
          disabled={!!shot}
          onClick={() => {
            setCameraReady(false)
            setFacing((f) => (f === "user" ? "environment" : "user"))
          }}
        >
          <SwitchCamera />
        </Button>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt="Hasil foto" className="max-h-full max-w-full object-contain" />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              onLoadedData={() => setCameraReady(true)}
              className={cn("max-h-full max-w-full object-contain", facing === "user" && "-scale-x-100")}
            />
            {cameraError && <p className="absolute max-w-sm px-6 text-center text-sm">{cameraError}</p>}

            {/* Preview stempel */}
            <div className="absolute inset-x-3 bottom-3 flex gap-2 sm:mx-auto sm:max-w-xl">
              {mapUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mapUrl}
                  alt="Peta"
                  className="size-24 shrink-0 rounded-lg border-2 border-white/90 object-cover"
                />
              )}
              <div className="min-w-0 flex-1 rounded-lg bg-black/55 p-2 text-xs leading-snug">
                <p className="truncate font-semibold">
                  {user.name} • {type.toUpperCase()}
                </p>
                {geoError ? (
                  <p className="text-red-300">{geoError}</p>
                ) : pos ? (
                  <>
                    <p className="line-clamp-2 text-white/90">{address || "Mencari alamat…"}</p>
                    <p className="text-white/75">
                      {formatCoord(pos.lat, pos.lng)}
                      {pos.accuracy != null && ` (±${Math.round(pos.accuracy)} m)`}
                    </p>
                  </>
                ) : (
                  <p className="flex items-center gap-1 text-white/80">
                    <MapPin className="size-3" /> Mencari lokasi GPS…
                  </p>
                )}
                <p className="text-white/75">{formatDateTime(now)}</p>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center justify-center gap-6 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {shot ? (
          <>
            <Button variant="secondary" size="lg" disabled={busy} onClick={() => setShot(null)}>
              <RotateCcw /> Ulangi
            </Button>
            <Button size="lg" disabled={busy} onClick={submit} className="bg-emerald-500 text-white hover:bg-emerald-600">
              {busy ? <Loader2 className="animate-spin" /> : <Send />} Kirim Absen
            </Button>
          </>
        ) : (
          <button
            aria-label="Ambil foto"
            onClick={capture}
            disabled={!cameraReady || !pos || busy}
            className="flex size-18 items-center justify-center rounded-full border-4 border-white bg-white/20 transition active:scale-95 disabled:opacity-40"
          >
            {busy ? <RefreshCw className="size-7 animate-spin" /> : <Camera className="size-7" />}
          </button>
        )}
      </div>
    </div>
  )
}
