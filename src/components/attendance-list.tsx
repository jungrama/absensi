"use client"

import { useState } from "react"
import { MapPin } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { formatCoord, formatDateTime, osmLink } from "@/lib/format"
import type { Attendance } from "@/lib/types"

export function TypeBadge({ type }: { type: Attendance["type"] }) {
  return (
    <Badge className={type === "masuk" ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}>
      {type === "masuk" ? "Masuk" : "Pulang"}
    </Badge>
  )
}

export function PhotoDialog({ item, onClose }: { item: Attendance | null; onClose: () => void }) {
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        {item && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {item.userName} <TypeBadge type={item.type} />
              </DialogTitle>
              <DialogDescription>{formatDateTime(item.createdAt)}</DialogDescription>
            </DialogHeader>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${item.photo}`} alt="Foto absen" className="w-full rounded-lg" />
            <div className="space-y-1 text-sm">
              <p>{item.address || "Alamat tidak tersedia"}</p>
              <a
                href={osmLink(item.lat, item.lng)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:underline"
              >
                <MapPin className="size-3" /> {formatCoord(item.lat, item.lng)}
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function AttendanceList({ items }: { items: Attendance[] }) {
  const [selected, setSelected] = useState<Attendance | null>(null)
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Belum ada absensi.</p>
  }
  return (
    <>
      <ul className="divide-y">
        {items.map((a) => (
          <li key={a.id}>
            <button
              onClick={() => setSelected(a)}
              className="flex w-full gap-3 py-3 text-left transition hover:bg-muted/50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/photos/${a.photo}`}
                alt=""
                loading="lazy"
                className="size-16 shrink-0 rounded-md bg-muted object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <TypeBadge type={a.type} />
                  <span className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                </div>
                <p className="line-clamp-2 text-sm">{a.address || formatCoord(a.lat, a.lng)}</p>
              </div>
            </button>
          </li>
        ))}
      </ul>
      <PhotoDialog item={selected} onClose={() => setSelected(null)} />
    </>
  )
}
