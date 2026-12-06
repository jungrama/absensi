"use client"

import { useMemo, useState } from "react"
import { ExternalLink, MapPin } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { formatCoord, formatDateTime, osmLink } from "@/lib/format"
import type { Attendance } from "@/lib/types"

export function TypeBadge({ type }: { type: Attendance["type"] }) {
  return (
    <Badge
      className={
        type === "masuk"
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
      }
    >
      {type === "masuk" ? "Masuk" : "Pulang"}
    </Badge>
  )
}

export function PhotoDialog({ item, onClose }: { item: Attendance | null; onClose: () => void }) {
  return (
    <ResponsiveDialog
      open={!!item}
      onOpenChange={(o) => !o && onClose()}
      className="sm:max-w-xl"
      title={
        item && (
          <span className="flex items-center gap-2">
            {item.userName} <TypeBadge type={item.type} />
          </span>
        )
      }
      description={item && formatDateTime(item.createdAt)}
    >
      {item && (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photos/${item.photo}`} alt="Foto absen" className="w-full rounded-xl bg-muted" />
          <div className="space-y-2 text-sm">
            <p className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {item.address || "Alamat tidak tersedia"}
            </p>
            <Button
              variant="outline"
              className="w-full"
              nativeButton={false}
              render={<a href={osmLink(item.lat, item.lng)} target="_blank" rel="noreferrer" />}
            >
              <ExternalLink /> Buka peta ({formatCoord(item.lat, item.lng)})
            </Button>
          </div>
        </div>
      )}
    </ResponsiveDialog>
  )
}

const dayLabel = (d: Date) => {
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return "Hari ini"
  if (d.toDateString() === yesterday.toDateString()) return "Kemarin"
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d)
}
const time = (d: string) =>
  new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(d)).replace(".", ":")

/** Daftar absensi dikelompokkan per hari. */
export function AttendanceList({ items }: { items: Attendance[] }) {
  const [selected, setSelected] = useState<Attendance | null>(null)
  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: Attendance[] }>()
    for (const a of items) {
      const d = new Date(a.createdAt)
      const key = d.toDateString()
      if (!map.has(key)) map.set(key, { label: dayLabel(d), items: [] })
      map.get(key)!.items.push(a)
    }
    return [...map.entries()]
  }, [items])

  return (
    <>
      <div className="space-y-5">
        {groups.map(([key, g]) => (
          <section key={key} className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.label}</h3>
            <ItemGroup className="gap-2">
              {g.items.map((a) => (
                <Item
                  key={a.id}
                  variant="outline"
                  className="bg-card"
                  render={<button onClick={() => setSelected(a)} />}
                >
                  <ItemMedia variant="image" className="size-14 rounded-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photos/${a.photo}`} alt="" loading="lazy" />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="gap-2">
                      <TypeBadge type={a.type} />
                      <span className="text-base tabular-nums">{time(a.createdAt)}</span>
                    </ItemTitle>
                    <ItemDescription className="line-clamp-2">{a.address || formatCoord(a.lat, a.lng)}</ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </section>
        ))}
      </div>
      <PhotoDialog item={selected} onClose={() => setSelected(null)} />
    </>
  )
}
